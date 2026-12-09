// Game world: level generation, pools, collisions, camera and score. No DOM (testable in Node).

import {
  WORLD_W, UNITS_PER_METER, PHYSICS, PLAYER, PLATFORM, TIRAMISU, POOLS,
  DIFFICULTY, SUMMIT_METERS, VILLAGE_METERS, DELI_METERS, TIMING, MAX_SAFE_GAP,
} from './config.js';
import { Player } from './player.js';

export const ROCK = 0;
export const CRACKED = 1;
export const HUSKY = 2;
export const GROUND = 3;
export const SUMMIT = 4;
export const VILLAGE = 5;   // landmark ledge with the mosque
export const DELI = 6;      // landmark ledge with the deli

export const PARTICLE_DEBRIS = 0;
export const PARTICLE_SPARKLE = 1;

// Small, fast, seedable PRNG (mulberry32).
export function makeRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (t) => (t < 0 ? 0 : t > 1 ? 1 : t);

// Horizontal overlap of [cx - half, cx + half] with [left, left + w], including wrap-around copies.
function overlapsX(cx, half, left, w) {
  const right = left + w;
  return (cx + half > left && cx - half < right)
    || (cx - WORLD_W + half > left && cx - WORLD_W - half < right)
    || (cx + WORLD_W + half > left && cx + WORLD_W - half < right);
}

// Horizontal ranges intersect (with a margin), wrap-aware.
function rangesClose(l1, w1, l2, w2, margin) {
  for (let off = -WORLD_W; off <= WORLD_W; off += WORLD_W) {
    if (l1 + off < l2 + w2 + margin && l1 + off + w1 + margin > l2) return true;
  }
  return false;
}

function makePlatform() {
  return { active: false, type: ROCK, x: 0, y: 0, w: PLATFORM.w, variant: 0, broken: false, breakT: 0, awake: false };
}
function makeTiramisu() {
  return { active: false, x: 0, y: 0, phase: 0 };
}
function makeParticle() {
  return { active: false, kind: PARTICLE_DEBRIS, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, rot: 0, vr: 0, size: 1 };
}

export class World {
  constructor() {
    this.player = new Player();
    this.platforms = Array.from({ length: POOLS.platforms }, makePlatform);
    this.tiramisus = Array.from({ length: POOLS.tiramisus }, makeTiramisu);
    this.particles = Array.from({ length: POOLS.particles }, makeParticle);
    this.viewH = 640;           // logical visible height (set by the renderer)
    this.onEvent = null;        // (type: string) => void  — 'bounce' | 'crack' | 'boost' | 'husky' | 'fall' | 'summit' | 'gameover'
    this.reset(1);
  }

  setViewHeight(h) {
    this.viewH = h;
  }

  reset(seed) {
    this.rng = makeRng(seed);
    for (const p of this.platforms) p.active = false;
    for (const t of this.tiramisus) t.active = false;
    for (const q of this.particles) q.active = false;

    this.time = 0;
    this.state = 'playing';     // 'playing' | 'caught' | 'fell' | 'over'
    this.stateTime = 0;
    this.maxY = 0;
    this.meters = 0;
    this.summitReached = false;
    this.summitPlaced = false;
    this.villagePlaced = false;
    this.deliPlaced = false;
    this.caughtBy = null;

    // Starting ground, full width.
    this.spawnPlatform(GROUND, 0, 0, WORLD_W);
    this.lastSafeY = 0;
    this.lastSafeX = WORLD_W / 2 - PLATFORM.w / 2;
    this.lastSafeW = PLATFORM.w;
    this.lastRowHusky = false;

    this.player.reset(WORLD_W / 2, 0);
    this.player.vy = PHYSICS.jumpV;

    this.camY = -this.viewH * 0.12;
    this.prevCamY = this.camY;
    this.generate();
  }

  // ---- events ---------------------------------------------------------------
  emit(type) {
    if (this.onEvent) this.onEvent(type);
  }

  // ---- pools ----------------------------------------------------------------
  spawnPlatform(type, x, y, w = PLATFORM.w) {
    for (const p of this.platforms) {
      if (!p.active) {
        p.active = true;
        p.type = type;
        p.x = x;
        p.y = y;
        p.w = w;
        p.variant = Math.floor(this.rng() * 3);
        p.broken = false;
        p.breakT = 0;
        p.awake = false;
        return p;
      }
    }
    return null;
  }

  spawnTiramisu(x, y) {
    for (const t of this.tiramisus) {
      if (!t.active) {
        t.active = true;
        t.x = x;
        t.y = y;
        t.phase = this.rng() * Math.PI * 2;
        return t;
      }
    }
    return null;
  }

  spawnParticle(kind, x, y, vx, vy, life, size) {
    for (const q of this.particles) {
      if (!q.active) {
        q.active = true;
        q.kind = kind;
        q.x = x;
        q.y = y;
        q.vx = vx;
        q.vy = vy;
        q.life = life;
        q.maxLife = life;
        q.rot = this.rng() * Math.PI * 2;
        q.vr = (this.rng() - 0.5) * 10;
        q.size = size;
        return q;
      }
    }
    return null;
  }

  freePlatformSlots() {
    let n = 0;
    for (const p of this.platforms) if (!p.active) n++;
    return n;
  }

  // ---- difficulty -----------------------------------------------------------
  difficultyAt(y) {
    return clamp01(y / UNITS_PER_METER / DIFFICULTY.fullAtMeters);
  }

  // ---- generation -----------------------------------------------------------
  generate() {
    const limit = this.camY + this.viewH + 260;
    // Keep a few slots spare so the safe path can always be spawned.
    while (this.lastSafeY < limit && this.freePlatformSlots() > 3) {
      this.generateRow();
    }
  }

  generateRow() {
    const rng = this.rng;
    const D = DIFFICULTY;
    const d = this.difficultyAt(this.lastSafeY);
    const meters = this.lastSafeY / UNITS_PER_METER;

    let gap = lerp(lerp(D.gapMin[0], D.gapMin[1], d), lerp(D.gapMax[0], D.gapMax[1], d), rng());
    if (gap > MAX_SAFE_GAP) gap = MAX_SAFE_GAP;
    const y = this.lastSafeY + gap;
    const prevX = this.lastSafeX;
    const prevW = this.lastSafeW;

    // Village ledge: one wide, safe rock with the mosque, near one side of the screen.
    if (!this.villagePlaced && y >= VILLAGE_METERS * UNITS_PER_METER) {
      this.villagePlaced = true;
      const x = rng() < 0.5 ? 10 : WORLD_W - PLATFORM.villageW - 10;
      this.spawnPlatform(VILLAGE, x, y, PLATFORM.villageW);
      this.lastSafeY = y;
      this.lastSafeX = x;
      this.lastSafeW = PLATFORM.villageW;
      this.lastRowHusky = false;
      return;
    }

    // Deli ledge: one wide, safe rock with the deli, near one side of the screen.
    if (!this.deliPlaced && y >= DELI_METERS * UNITS_PER_METER) {
      this.deliPlaced = true;
      const x = rng() < 0.5 ? 10 : WORLD_W - PLATFORM.deliW - 10;
      this.spawnPlatform(DELI, x, y, PLATFORM.deliW);
      this.lastSafeY = y;
      this.lastSafeX = x;
      this.lastSafeW = PLATFORM.deliW;
      this.lastRowHusky = false;
      return;
    }

    // Summit plateau: one wide, safe rock at the summit height (with the flag).
    if (!this.summitPlaced && y >= SUMMIT_METERS * UNITS_PER_METER) {
      this.summitPlaced = true;
      const x = (WORLD_W - PLATFORM.summitW) / 2;
      this.spawnPlatform(SUMMIT, x, y, PLATFORM.summitW);
      this.lastSafeY = y;
      this.lastSafeX = x;
      this.lastSafeW = PLATFORM.summitW;
      this.lastRowHusky = false;
      return;
    }

    // The safe-path rock for this row.
    const cracked = meters > D.crackedFromMeters && rng() < lerp(D.crackedChance[0], D.crackedChance[1], d);
    const x = rng() * (WORLD_W - PLATFORM.w);
    this.spawnPlatform(cracked ? CRACKED : ROCK, x, y);

    // At most one extra rock between the previous and this safe rock.
    const midY = this.lastSafeY + gap * lerp(0.35, 0.65, rng());
    let huskyPlaced = false;
    if (!this.lastRowHusky && meters > D.huskyFromMeters && rng() < lerp(D.huskyChance[0], D.huskyChance[1], d)) {
      // A husky is only ever an extra rock (the safe path never needs it), it sits below the
      // next safe rock, and never right above the previous one, so bouncing in place is safe.
      for (let tries = 0; tries < 8 && !huskyPlaced; tries++) {
        const hx = rng() * (WORLD_W - PLATFORM.w);
        if (!rangesClose(hx, PLATFORM.w, prevX, prevW, 16)) {
          this.spawnPlatform(HUSKY, hx, midY);
          huskyPlaced = true;
        }
      }
    }
    if (!huskyPlaced && rng() < lerp(D.extraChance[0], D.extraChance[1], d)) {
      for (let tries = 0; tries < 4; tries++) {
        const ex = rng() * (WORLD_W - PLATFORM.w);
        if (!rangesClose(ex, PLATFORM.w, x, PLATFORM.w, 12) && !rangesClose(ex, PLATFORM.w, prevX, prevW, 12)) {
          const extraCracked = meters > D.crackedFromMeters && rng() < lerp(D.extraCrackedChance[0], D.extraCrackedChance[1], d);
          this.spawnPlatform(extraCracked ? CRACKED : ROCK, ex, midY);
          break;
        }
      }
    }
    this.lastRowHusky = huskyPlaced;

    // Floating tiramisu.
    if (meters > D.tiramisuFromMeters && rng() < lerp(D.tiramisuChance[0], D.tiramisuChance[1], d)) {
      this.spawnTiramisu(TIRAMISU.w / 2 + rng() * (WORLD_W - TIRAMISU.w), y + 50 + rng() * 60);
    }

    this.lastSafeY = y;
    this.lastSafeX = x;
    this.lastSafeW = PLATFORM.w;
  }

  recycle() {
    const bottom = this.camY - 120;
    for (const p of this.platforms) {
      if (p.active && (p.y < bottom - (p.type === GROUND ? 200 : 0) || (p.broken && p.breakT > 1.2))) p.active = false;
    }
    for (const t of this.tiramisus) {
      if (t.active && t.y < bottom) t.active = false;
    }
  }

  // ---- simulation -----------------------------------------------------------
  step(dt, input) {
    this.time += dt;
    this.stateTime += dt;
    this.prevCamY = this.camY;
    const player = this.player;

    if (this.state === 'playing') {
      player.step(dt, input);
      if (player.vy <= 0) this.checkLanding();
      if (this.state === 'playing') this.checkTiramisu();
      this.updateCamera();
      this.updateScore();
      if (this.state === 'playing' && player.y < this.camY - PLAYER.h) {
        this.setState('fell');
        this.emit('fall');
      }
    } else if (this.state === 'fell') {
      player.step(dt, NO_INPUT);
      if (this.stateTime >= TIMING.fallToGameOver) this.finish();
    } else if (this.state === 'caught') {
      player.prevX = player.x;
      player.prevY = player.y;
      if (this.stateTime >= TIMING.huskyToGameOver) this.finish();
    }

    this.updatePlatforms(dt);
    this.updateParticles(dt);
    if (player.boostTime > 0 && this.state === 'playing' && this.rng() < dt * 40) {
      this.spawnParticle(PARTICLE_SPARKLE, player.x + (this.rng() - 0.5) * 30, player.y + this.rng() * 20,
        (this.rng() - 0.5) * 60, -60 - this.rng() * 80, 0.6, 0.6 + this.rng() * 0.6);
    }
    this.recycle();
    this.generate();
  }

  setState(s) {
    this.state = s;
    this.stateTime = 0;
  }

  finish() {
    this.setState('over');
    this.emit('gameover');
  }

  checkLanding() {
    const p = this.player;
    let best = null;
    let bestTop = -Infinity;
    for (const pl of this.platforms) {
      if (!pl.active || pl.broken) continue;
      const top = pl.type === HUSKY ? pl.y + PLATFORM.huskyTop : pl.y;
      if (p.prevY >= top && p.y <= top && top > bestTop && overlapsX(p.x, PLAYER.footHalfW, pl.x, pl.w)) {
        best = pl;
        bestTop = top;
      }
    }
    if (!best) return;

    if (best.type === HUSKY) {
      best.awake = true;
      p.y = bestTop;
      p.vy = 0;
      p.vx = 0;
      p.hurt = true;
      p.squash = 1;
      this.caughtBy = best;
      this.setState('caught');
      this.emit('husky');
      return;
    }

    p.bounce(bestTop, PHYSICS.jumpV);
    this.emit('bounce');
    if (best.type === CRACKED) {
      best.broken = true;
      best.breakT = 0;
      for (let i = 0; i < 6; i++) {
        this.spawnParticle(PARTICLE_DEBRIS, best.x + 8 + this.rng() * (best.w - 16), best.y - 6 - this.rng() * 10,
          (this.rng() - 0.5) * 160, -40 - this.rng() * 120, 1.0, 0.7 + this.rng() * 0.6);
      }
      this.emit('crack');
    }
  }

  checkTiramisu() {
    const p = this.player;
    const halfW = PLAYER.bodyHalfW + TIRAMISU.w / 2 - 6;
    for (const t of this.tiramisus) {
      if (!t.active) continue;
      const ty = t.y + Math.sin(this.time * 3 + t.phase) * TIRAMISU.bob;
      let dx = Math.abs(p.x - t.x);
      if (dx > WORLD_W / 2) dx = WORLD_W - dx;
      if (dx < halfW && p.y < ty + TIRAMISU.h / 2 && p.y + PLAYER.h > ty - TIRAMISU.h / 2) {
        t.active = false;
        p.boost(PHYSICS.boostV);
        for (let i = 0; i < 10; i++) {
          this.spawnParticle(PARTICLE_SPARKLE, t.x, ty, (this.rng() - 0.5) * 260, (this.rng() - 0.5) * 260, 0.7, 0.6 + this.rng() * 0.8);
        }
        this.emit('boost');
      }
    }
  }

  updateCamera() {
    const target = this.player.y - this.viewH * PLAYER.cameraAnchor;
    if (target > this.camY) this.camY = target;
  }

  updateScore() {
    const p = this.player;
    if (p.y > this.maxY) {
      this.maxY = p.y;
      this.meters = Math.floor(this.maxY / UNITS_PER_METER);
      if (!this.summitReached && this.meters >= SUMMIT_METERS) {
        this.summitReached = true;
        this.emit('summit');
      }
    }
  }

  updatePlatforms(dt) {
    for (const pl of this.platforms) {
      if (pl.active && pl.broken) pl.breakT += dt;
    }
  }

  updateParticles(dt) {
    for (const q of this.particles) {
      if (!q.active) continue;
      q.life -= dt;
      if (q.life <= 0) {
        q.active = false;
        continue;
      }
      if (q.kind === PARTICLE_DEBRIS) q.vy -= PHYSICS.gravity * 0.6 * dt;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      q.rot += q.vr * dt;
    }
  }
}

const NO_INPUT = { dir: 0, takeDrag: () => 0 };
