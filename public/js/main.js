// Boot + screen state machine: start → nickname → playing ⇄ paused → gameover.

import { MAX_SCORE, ZONES } from './config.js';
import { World } from './world.js';
import { GameLoop } from './loop.js';
import { Renderer } from './renderer.js';
import { Input } from './input.js';
import { Sfx } from './audio.js';
import { UI, validateNickname } from './ui.js';
import { loadSpriteOverrides, loadBackdrops } from './sprites.js';
import { STR } from './strings.js';

// ---- local storage (may be unavailable, e.g. some private modes) -------------------
const store = {
  get(key) {
    try { return localStorage.getItem(key); } catch { return null; }
  },
  set(key, value) {
    try { localStorage.setItem(key, value); } catch { /* ignore */ }
  },
};
const NICK_KEY = 'mj.nickname';
const BEST_KEY = 'mj.best';

// ---- modules ------------------------------------------------------------------------
const stage = document.getElementById('stage');
const canvas = document.getElementById('game');
const ui = new UI();
const world = new World();
const renderer = new Renderer(canvas);
const input = new Input(stage);
const sfx = new Sfx();
const loop = new GameLoop(
  (dt) => world.step(dt, input),
  (alpha) => {
    renderer.render(world, alpha);
    ui.setScore(world.meters);
  },
);

let screen = 'start';
let pendingPlay = false;
let nickname = validateNickname(store.get(NICK_KEY)).value || '';
let best = Math.max(0, Math.min(MAX_SCORE, parseInt(store.get(BEST_KEY), 10) || 0));

// Firebase state: fb = module (or null when offline), remote = this player's stored doc.
let fb = null;
let fbReady = null;          // Promise resolved when we know whether Firebase works
let remote = undefined;      // undefined: unknown, null: no doc yet, { nickname, score }
let syncChain = Promise.resolve();

// ---- rendering of the backdrop (menus) ----------------------------------------------
function renderStill() {
  renderer.render(world, 1);
}

function resetBackdrop() {
  world.reset((Math.random() * 2 ** 32) >>> 0);
  world.player.vy = 0;
  renderer.resetScenery();
  renderStill();
}

function resize() {
  const r = stage.getBoundingClientRect();
  if (!r.width || !r.height) return;
  renderer.resize(r.width, r.height);
  world.setViewHeight(renderer.viewH);
  input.setCssWidth(r.width);
  if (screen !== 'playing') renderStill();
}

// ---- screens ------------------------------------------------------------------------
function showStart() {
  screen = 'start';
  pendingPlay = false;
  ui.showHud(false);
  ui.setNickname(nickname);
  ui.show('start');
  ui.paintIcons();
  resetBackdrop();
}

function requestPlay() {
  sfx.unlock();
  if (!nickname) {
    pendingPlay = true;
    openNickname();
    return;
  }
  startGame();
}

function openNickname() {
  screen = 'nickname';
  ui.openNickname(nickname, true);
}

function submitNickname() {
  const res = validateNickname(document.getElementById('nick-input').value);
  if (res.error) {
    ui.showNicknameError(res.error);
    return;
  }
  nickname = res.value;
  store.set(NICK_KEY, nickname);
  ui.setNickname(nickname);
  ui.blurNickname();
  syncScore();
  if (pendingPlay) {
    pendingPlay = false;
    startGame();
  } else {
    showStart();
  }
}

let steerHintShown = false;

function startGame() {
  world.reset((Math.random() * 2 ** 32) >>> 0);
  renderer.resetScenery();
  input.reset();
  input.enabled = true;
  ui.show(null);
  ui.showHud(true);
  ui.setScore(0);
  screen = 'playing';
  loop.start();
  if (!steerHintShown) {
    steerHintShown = true;
    ui.showSteerHint(coarsePointer.matches);
  }
}

function pauseGame() {
  if (screen !== 'playing') return;
  loop.stop();
  input.reset();
  input.enabled = false;
  screen = 'paused';
  ui.hideSteerHint();
  ui.show('pause');
}

function resumeGame() {
  if (screen !== 'paused' || isLandscapePhone()) return;
  sfx.unlock();
  input.reset();
  input.enabled = true;
  ui.show(null);
  screen = 'playing';
  loop.start(); // resets the clock: no time jump after a pause
}

function onGameOver() {
  loop.stop();
  input.enabled = false;
  input.reset();
  screen = 'gameover';
  ui.showHud(false);
  renderStill();

  const score = Math.min(world.meters, MAX_SCORE);
  const newBest = score > best && score > 0;
  if (newBest) {
    best = score;
    store.set(BEST_KEY, String(best));
  }
  ui.showGameOver({ score, best, newBest, reason: world.caughtBy ? 'husky' : 'fell' });
  sfx.play('gameover');
  refreshBoard('go', true);
}

function showLeaderboard() {
  screen = 'leaderboard';
  ui.show('leaderboard');
  refreshBoard('lb', false);
}

// ---- Firebase / leaderboard ---------------------------------------------------------
function initFirebase() {
  fbReady = import('./firebase.js')
    .then((mod) => {
      mod.initFirebase();
      fb = mod;
      return mod.loadMyScore().then((doc) => {
        remote = doc;
        if (doc && doc.score > best) {
          best = doc.score;
          store.set(BEST_KEY, String(best));
        }
        return syncScore();
      });
    })
    .catch((err) => {
      if (String(err && err.message).includes('not-configured')) {
        console.warn('Firebase is not configured yet (public/js/firebase-config.js). Running offline.');
      } else {
        console.warn('Firebase unavailable, running offline:', err);
      }
    });
  return fbReady;
}

// Saves the best score / new nickname when needed. Calls are serialized.
function syncScore() {
  syncChain = syncChain.then(async () => {
    if (!fb || remote === undefined || !nickname) return;
    const remoteScore = remote ? remote.score : -1;
    const needsScore = best > remoteScore && best > 0;
    const needsName = remote && remote.nickname !== nickname;
    if (!needsScore && !needsName) return;
    const score = Math.max(best, remoteScore, 0);
    try {
      await fb.saveMyScore(nickname, score);
      remote = { nickname, score };
    } catch (err) {
      console.warn('Could not save the score:', err);
    }
  });
  return syncChain;
}

async function refreshBoard(which, afterGame) {
  ui.renderBoard(which, { status: 'loading' });
  if (!fb && fbReady) await fbReady;
  if (!fb) {
    ui.renderBoard(which, { status: 'offline' });
    return;
  }
  if (remote === undefined) {
    // The first load failed (e.g. offline at boot): try again.
    try {
      remote = await fb.loadMyScore();
    } catch { /* still offline */ }
  }
  if (afterGame) await syncScore();
  try {
    const rows = await fb.loadTop10();
    if (screen !== (which === 'go' ? 'gameover' : 'leaderboard')) return;
    ui.renderBoard(which, { status: 'ok', rows, myUid: fb.currentUid(), myBest: best, myNickname: nickname });
  } catch (err) {
    console.warn('Could not load the leaderboard:', err);
    if (screen === (which === 'go' ? 'gameover' : 'leaderboard')) ui.renderBoard(which, { status: 'error' });
  }
}

// ---- world events → sound / UI -------------------------------------------------------
world.onEvent = (type) => {
  switch (type) {
    case 'bounce': sfx.play('bounce'); break;
    case 'crack': sfx.play('crack'); break;
    case 'boost': sfx.play('boost'); break;
    case 'husky': sfx.play('husky'); break;
    case 'fall': sfx.play('fall'); break;
    case 'summit':
      sfx.play('summit');
      ui.showSummitBanner();
      break;
    case 'gameover': onGameOver(); break;
  }
};

// ---- wiring ---------------------------------------------------------------------------
const on = (id, fn) => document.getElementById(id).addEventListener('click', fn);
on('btn-play', requestPlay);
on('btn-change-nick', () => { pendingPlay = false; openNickname(); });
on('btn-leaderboard', showLeaderboard);
on('btn-help', () => {
  screen = 'help';
  ui.show('help');
  ui.paintIcons(); // icons can only be painted once their screen is visible
});
on('help-back', showStart);
on('lb-back', showStart);
on('btn-pause', pauseGame);
on('btn-resume', resumeGame);
on('btn-pause-menu', showStart);
on('btn-again', () => { sfx.unlock(); startGame(); });
on('btn-home', showStart);
on('lb-retry', () => refreshBoard('lb', false));
on('nick-cancel', () => { ui.blurNickname(); showStart(); });
document.getElementById('nick-form').addEventListener('submit', (e) => {
  e.preventDefault();
  submitNickname();
});
document.getElementById('nick-input').addEventListener('blur', () => setTimeout(() => window.scrollTo(0, 0), 60));
for (const btn of document.querySelectorAll('.mute-btn')) {
  btn.addEventListener('click', () => {
    sfx.unlock();
    sfx.setMuted(!sfx.muted);
    ui.setMuted(sfx.muted);
  });
}
input.onPauseKey = () => {
  if (screen === 'playing') pauseGame();
  else if (screen === 'paused') resumeGame();
};

// iOS needs audio to be started from a user gesture.
window.addEventListener('pointerdown', () => sfx.unlock(), { capture: true, passive: true });
window.addEventListener('keydown', () => sfx.unlock(), { capture: true, passive: true });

// ---- mobile guards: no zoom, no scroll / rubber-band, no callouts -------------------------
document.addEventListener('touchmove', (e) => {
  if (!(e.target instanceof Element) || !e.target.closest('.scrollable')) e.preventDefault();
}, { passive: false });
for (const type of ['gesturestart', 'gesturechange', 'gestureend']) {
  document.addEventListener(type, (e) => e.preventDefault(), { passive: false });
}
document.addEventListener('dblclick', (e) => e.preventDefault(), { passive: false });
document.addEventListener('contextmenu', (e) => {
  if (!(e.target instanceof Element) || !e.target.closest('input')) e.preventDefault();
});

// Pause when the app goes to the background or loses focus.
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    pauseGame();
    sfx.suspend();
  }
});
window.addEventListener('pagehide', pauseGame);
window.addEventListener('blur', () => {
  input.reset();
  pauseGame();
});

// Portrait only on phones. We use the *device* orientation, not the viewport shape:
// on a small phone the on-screen keyboard can make the viewport wider than tall.
const coarsePointer = window.matchMedia('(pointer: coarse)');
function isLandscapePhone() {
  if (!coarsePointer.matches) return false;
  const scr = window.screen;
  if (Math.min(scr.width, scr.height) > 540) return false; // tablets may play either way
  const type = scr.orientation && scr.orientation.type;
  if (type) return type.startsWith('landscape');
  if (typeof window.orientation === 'number') return Math.abs(window.orientation) === 90;
  const active = document.activeElement;
  if (active && active.tagName === 'INPUT') return false; // keyboard open
  return window.innerWidth > window.innerHeight;
}
function updateOrientation() {
  const landscape = isLandscapePhone();
  document.documentElement.classList.toggle('landscape-phone', landscape);
  if (landscape) pauseGame();
}
if (window.screen.orientation) window.screen.orientation.addEventListener('change', updateOrientation);
window.addEventListener('orientationchange', () => {
  updateOrientation();
  setTimeout(resize, 250);
});

new ResizeObserver(() => {
  resize();
  updateOrientation();
}).observe(stage);

// ---- boot ----------------------------------------------------------------------------------
// ?debug exposes the game state for automated tests (no effect otherwise).
if (new URLSearchParams(location.search).has('debug')) {
  window.__mj = { world, renderer, input, ui, get screen() { return screen; } };
}
ui.setMuted(sfx.muted);
resize();
updateOrientation();
showStart();
initFirebase();
function rebuildSprites() {
  renderer.cache = null;
  resize();
  ui.paintIcons();
}
// Scene backgrounds: the first zone right away, the rest in the background.
loadBackdrops(ZONES.map((z) => z.id), () => {
  if (screen !== 'playing') renderStill();
});
loadSpriteOverrides().then((loaded) => {
  if (loaded) rebuildSprites(); // custom images were configured
});
// The mountain signs are drawn with the game font into the sprite cache: redraw them
// once the font (with its Hebrew glyphs) has loaded.
if (document.fonts && document.fonts.load) {
  document.fonts.load('700 16px "Playpen Sans Hebrew"', STR.signMosque + STR.signDeli)
    .then((faces) => { if (faces.length) rebuildSprites(); })
    .catch(() => {});
}
