// DOM screens, HUD, leaderboard, overlays. All text comes from strings.js.
// Nicknames and numbers are always inserted with textContent inside <bdi> elements.

import { STR } from './strings.js';
import { NICKNAME, MAX_DPR, TIMING } from './config.js';
import { SPRITES, paintSprite } from './sprites.js';

const nf = new Intl.NumberFormat('he-IL');
export const formatNumber = (n) => nf.format(n);

const $ = (sel) => document.querySelector(sel);

// Returns { value } or { error: key in STR }.
export function validateNickname(raw) {
  const value = String(raw ?? '').normalize('NFC').replace(/\s+/g, ' ').trim();
  const len = [...value].length;
  if (len < NICKNAME.min) return { error: 'errTooShort' };
  if (len > NICKNAME.max) return { error: 'errTooLong' };
  if (!NICKNAME.pattern.test(value)) return { error: 'errBadChars' };
  return { value };
}

export class UI {
  constructor() {
    this.screens = {};
    for (const el of document.querySelectorAll('.screen')) this.screens[el.dataset.screen] = el;
    this.current = null;
    this.hud = $('#hud');
    this.hudScore = $('#hud-score');
    this.lastScore = -1;
    this.banner = $('#summit-banner');
    this.bannerTimer = 0;
    this.nickInput = $('#nick-input');
    this.nickError = $('#nick-error');
    this.applyStrings();
  }

  applyStrings() {
    for (const el of document.querySelectorAll('[data-str]')) {
      const s = STR[el.dataset.str];
      if (s !== undefined) el.textContent = s;
    }
    for (const el of document.querySelectorAll('[data-str-label]')) {
      el.setAttribute('aria-label', STR[el.dataset.strLabel]);
    }
    this.nickInput.placeholder = STR.nicknamePlaceholder;
    $('#game').setAttribute('aria-label', STR.canvasLabel);
  }

  // Paints sprites into the small <canvas data-sprite="key"> icons (instructions screen).
  paintIcons() {
    const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
    for (const cv of document.querySelectorAll('canvas[data-sprite]')) {
      const keys = cv.dataset.sprite.split(' ');
      const cssW = cv.clientWidth, cssH = cv.clientHeight;
      if (!cssW || !cssH) continue;
      cv.width = Math.round(cssW * dpr);
      cv.height = Math.round(cssH * dpr);
      const ctx = cv.getContext('2d');
      ctx.clearRect(0, 0, cv.width, cv.height);
      // Several keys are stacked bottom-aligned (e.g. "rock0 husky_sleep").
      const boxW = Math.max(...keys.map((k) => SPRITES[k].w));
      const boxH = keys.length > 1 ? SPRITES[keys[0]].h + SPRITES[keys[1]].h - 4 : SPRITES[keys[0]].h;
      const k = Math.min(cv.width / boxW, cv.height / boxH) * 0.92;
      const ox = (cv.width - boxW * k) / 2, oy = (cv.height - boxH * k) / 2;
      if (keys.length > 1) {
        ctx.setTransform(k, 0, 0, k, ox, oy + (boxH - SPRITES[keys[0]].h) * k);
        paintSprite(ctx, keys[0]);
        ctx.setTransform(k, 0, 0, k, ox, oy);
        paintSprite(ctx, keys[1]);
      } else {
        ctx.setTransform(k, 0, 0, k, ox, oy);
        paintSprite(ctx, keys[0]);
      }
    }
  }

  show(name) {
    for (const [key, el] of Object.entries(this.screens)) el.hidden = key !== name;
    this.current = name;
  }

  showHud(visible) {
    this.hud.hidden = !visible;
    if (!visible) {
      this.hideSummitBanner();
      this.hideSteerHint();
    }
  }

  setScore(meters) {
    if (meters === this.lastScore) return;
    this.lastScore = meters;
    this.hudScore.textContent = formatNumber(meters);
  }

  setNickname(nickname) {
    const el = $('#start-nickname');
    el.textContent = nickname || STR.noNicknameYet;
    el.classList.toggle('muted-text', !nickname);
  }

  setMuted(muted) {
    for (const btn of document.querySelectorAll('.mute-btn')) {
      btn.classList.toggle('is-muted', muted);
      btn.setAttribute('aria-pressed', String(muted));
      btn.setAttribute('aria-label', muted ? STR.unmute : STR.mute);
    }
  }

  // ---- nickname -----------------------------------------------------------------
  openNickname(current, canCancel) {
    this.nickInput.value = current || '';
    this.nickError.textContent = '';
    $('#nick-cancel').hidden = !canCancel;
    this.show('nickname');
    // Focus synchronously inside the tap handler so iOS opens the keyboard.
    try { this.nickInput.focus({ preventScroll: true }); } catch { this.nickInput.focus(); }
  }

  showNicknameError(key) {
    this.nickError.textContent = STR[key];
  }

  blurNickname() {
    this.nickInput.blur();
    // iOS may leave the page scrolled after the keyboard closes.
    setTimeout(() => window.scrollTo(0, 0), 60);
  }

  // ---- summit banner ------------------------------------------------------------
  showSummitBanner() {
    this.banner.hidden = false;
    this.banner.classList.remove('show');
    void this.banner.offsetWidth; // restart the CSS animation
    this.banner.classList.add('show');
    clearTimeout(this.bannerTimer);
    this.bannerTimer = setTimeout(() => this.hideSummitBanner(), TIMING.summitBanner * 1000);
  }

  hideSummitBanner() {
    clearTimeout(this.bannerTimer);
    this.banner.hidden = true;
    this.banner.classList.remove('show');
  }

  // ---- game over ----------------------------------------------------------------
  showGameOver({ score, best, newBest, reason }) {
    $('#go-title').textContent = reason === 'husky' ? STR.reasonHusky : STR.reasonFell;
    $('#go-score').textContent = formatNumber(score);
    $('#go-best').textContent = formatNumber(best);
    $('#go-newbest').hidden = !newBest;
    $('#go-best-line').hidden = newBest;
    this.show('gameover');
  }

  // ---- steering hint (a few words, fades out by itself) --------------------------
  showSteerHint(touch) {
    const el = $('#steer-hint');
    el.textContent = touch ? STR.steerTouch : STR.steerKeys;
    el.hidden = false;
    el.classList.remove('show');
    void el.offsetWidth; // restart the CSS animation
    el.classList.add('show');
    clearTimeout(this.hintTimer);
    this.hintTimer = setTimeout(() => this.hideSteerHint(), 3000);
  }

  hideSteerHint() {
    clearTimeout(this.hintTimer);
    const el = $('#steer-hint');
    el.hidden = true;
    el.classList.remove('show');
  }

  // ---- leaderboard --------------------------------------------------------------
  // which: 'go' (game-over screen) or 'lb' (leaderboard screen)
  // state: { status: 'loading' | 'ok' | 'error' | 'offline', rows?, myUid?, myBest?, myNickname? }
  renderBoard(which, state) {
    const list = $(`#${which}-board`);
    const status = $(`#${which}-board-status`);
    const retry = $(`#${which}-retry`); // the game-over screen has none
    const mine = $(`#${which}-mine`);
    list.replaceChildren();
    mine.hidden = true;
    if (retry) retry.hidden = !(state.status === 'error' || state.status === 'offline');

    if (state.status === 'loading') {
      status.textContent = STR.loading;
      status.hidden = false;
      return;
    }
    if (state.status === 'error' || state.status === 'offline') {
      status.textContent = state.status === 'offline' ? STR.boardOffline : STR.boardError;
      status.hidden = false;
      return;
    }
    const rows = state.rows || [];
    status.hidden = rows.length > 0;
    status.textContent = rows.length ? '' : STR.boardEmpty;

    let meInTop = false;
    rows.forEach((row, i) => {
      const isMe = !!state.myUid && row.uid === state.myUid;
      if (isMe) meInTop = true;
      list.append(this.boardRow(i + 1, row.nickname, row.score, isMe));
    });

    if (!meInTop && state.myBest > 0 && state.myNickname) {
      mine.replaceChildren(this.boardRow(null, state.myNickname, state.myBest, true, 'div'));
      mine.hidden = false;
    }
  }

  boardRow(rank, nickname, score, isMe, tag = 'li') {
    const row = document.createElement(tag);
    row.className = 'board-row' + (isMe ? ' is-me' : '');
    const r = document.createElement('bdi');
    r.className = 'rank';
    r.textContent = rank === null ? '–' : formatNumber(rank);
    const n = document.createElement('bdi');
    n.className = 'nick';
    n.dir = 'auto';
    n.textContent = nickname;
    const s = document.createElement('bdi');
    s.className = 'score';
    s.textContent = formatNumber(score);
    const name = document.createElement('span');
    name.className = 'name';
    name.append(n);
    if (isMe) {
      const tagEl = document.createElement('span');
      tagEl.className = 'you-tag';
      tagEl.textContent = STR.you;
      name.append(tagEl);
    }
    row.append(r, name, s);
    return row;
  }
}
