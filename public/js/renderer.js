// Canvas renderer: DPR-aware sizing, Galilee scenery (sky zones, parallax), entities.
// Everything is drawn in world units through one setTransform. No shadows, no filters,
// no per-frame gradients or allocations: sprites and sky layers are pre-rendered.

import { WORLD_W, UNITS_PER_METER, ZONES, ZONE_BLEND_METERS, MAX_DPR, PLATFORM, TIRAMISU, PLAYER, POOLS } from './config.js';
import { buildSpriteCache, drawSprite, crackSplit, groundSurface, backdrops } from './sprites.js';
import { ROCK, CRACKED, HUSKY, GROUND, SUMMIT, VILLAGE, DELI, PARTICLE_DEBRIS } from './world.js';

const DECOR_PARALLAX = 0.45;
const HILLS_PARALLAX = 0.1;
const STARS_PARALLAX = 0.04;
const BACKDROP_WASH = 'rgba(16, 20, 40, 0.2)';
const BACKDROP_OVERSCAN = 1.15; // the picture is 15% taller than the screen, so it can pan

const ROCK_KEYS = ['rock0', 'rock1', 'rock2'];
const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

function makeDecor() {
  return { active: false, key: 'bush', x: 0, y: 0, w: 0, h: 0, alpha: 1, flip: false };
}

function zoneAt(meters) {
  let i = 0;
  while (i < ZONES.length - 1 && meters >= ZONES[i + 1].from) i++;
  return i;
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.ppu = 1;          // device pixels per world unit
    this.viewH = 640;      // visible height in world units
    this.cache = null;
    this.skies = [];
    this.decor = Array.from({ length: POOLS.decor }, makeDecor);
    this.nextDecorY = 0;
  }

  // cssW/cssH: the canvas size in CSS pixels.
  resize(cssW, cssH) {
    const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
    const pw = Math.max(1, Math.round(cssW * dpr));
    const ph = Math.max(1, Math.round(cssH * dpr));
    if (pw === this.canvas.width && ph === this.canvas.height && this.cache) return false;
    this.canvas.width = pw;
    this.canvas.height = ph;
    this.ppu = pw / WORLD_W;
    this.viewH = ph / this.ppu;
    this.cache = buildSpriteCache(this.ppu);
    this.buildSkies();
    return true;
  }

  buildSkies() {
    this.skies = ZONES.map((z) => {
      const c = document.createElement('canvas');
      c.width = 2;
      c.height = 256;
      const g = c.getContext('2d');
      const grad = g.createLinearGradient(0, 0, 0, 256);
      grad.addColorStop(0, z.sky[0]);
      grad.addColorStop(1, z.sky[1]);
      g.fillStyle = grad;
      g.fillRect(0, 0, 2, 256);
      return c;
    });
  }

  resetScenery() {
    for (const d of this.decor) d.active = false;
    this.nextDecorY = 30;
  }

  // ---- scenery decor (visual only; Math.random is fine here) ---------------------
  spawnDecor(cam) {
    const top = cam * DECOR_PARALLAX + this.viewH + 120;
    while (this.nextDecorY < top) {
      const y = this.nextDecorY;
      const meters = Math.max(0, (y - this.viewH * 0.5) / DECOR_PARALLAX / UNITS_PER_METER);
      const zone = ZONES[zoneAt(meters)].id;
      let key, gap, alpha = 0.92, anywhere = false;
      const r = Math.random();
      if (backdrops[zone] && zone !== 'clouds' && zone !== 'night') {
        // The painting already shows the slopes: only an occasional cloud drifts by.
        key = 'cloud_small'; gap = 380 + Math.random() * 220; alpha = 0.4; anywhere = true;
      } else if (zone === 'valley') { key = r < 0.6 ? 'olive' : 'bush'; gap = 70 + Math.random() * 70; }
      else if (zone === 'oak') { key = r < 0.5 ? 'oak' : r < 0.75 && !backdrops.oak ? 'terrace' : 'bush'; gap = 70 + Math.random() * 70; }
      else if (zone === 'rocky') { key = r < 0.5 ? 'boulder' : r < 0.75 ? 'olive' : 'bush'; gap = 80 + Math.random() * 80; }
      else if (zone === 'clouds') { key = r < 0.5 ? 'cloud' : 'cloud_small'; gap = 90 + Math.random() * 80; alpha = 0.55; anywhere = true; }
      else { key = 'cloud_small'; gap = 220 + Math.random() * 120; alpha = 0.18; anywhere = true; }
      this.nextDecorY += gap;

      let d = null;
      for (const o of this.decor) if (!o.active) { d = o; break; }
      if (!d) continue;
      const s = this.cache[key];
      d.active = true;
      d.key = key;
      d.w = s.w;
      d.h = s.h;
      d.alpha = alpha;
      d.flip = Math.random() < 0.5;
      d.y = y;
      if (anywhere) d.x = -40 + Math.random() * (WORLD_W + 80 - d.w);
      else d.x = Math.random() < 0.5 ? -d.w * 0.35 + Math.random() * 30 : WORLD_W - d.w * 0.65 - Math.random() * 30;
    }
  }

  // ---- frame ---------------------------------------------------------------------
  render(world, alpha) {
    const ctx = this.ctx;
    const c = this.cache;
    const vh = this.viewH;
    ctx.setTransform(this.ppu, 0, 0, this.ppu, 0, 0);
    ctx.globalAlpha = 1;

    const cam = world.prevCamY + (world.camY - world.prevCamY) * alpha;
    const meters = Math.max(0, cam / UNITS_PER_METER);

    // Scene: the current zone's painted background (or the drawn sky as a fallback),
    // blended into the next zone's near the boundary.
    const zi = zoneAt(meters);
    this.drawZone(zi, meters, vh);
    if (zi < ZONES.length - 1) {
      const t = smooth((meters - (ZONES[zi + 1].from - ZONE_BLEND_METERS)) / ZONE_BLEND_METERS);
      if (t > 0) {
        ctx.globalAlpha = t;
        this.drawZone(zi + 1, meters, vh);
        ctx.globalAlpha = 1;
      }
    }

    // A light dark wash over painted backgrounds so the pale rocks stand out.
    if (backdrops[ZONES[zi].id]) {
      ctx.fillStyle = BACKDROP_WASH;
      ctx.fillRect(0, 0, WORLD_W, vh);
    }

    // Drawn extras, only when the current zone has no painted background.
    if (!backdrops[ZONES[zi].id]) {
      const night = smooth((meters - 1500) / 600);
      if (night > 0) {
        ctx.globalAlpha = night;
        const off = (cam * STARS_PARALLAX) % 360;
        for (let y = -360 + off; y < vh; y += 360) drawSprite(ctx, c, 'stars', 0, y, 360, 360);
        drawSprite(ctx, c, 'moon', 56, vh * 0.12, 48, 48);
        ctx.globalAlpha = 1;
      }
      const sunAlpha = 1 - smooth((meters - 900) / 200);
      if (sunAlpha > 0) {
        const t = smooth(meters / 1000);
        ctx.globalAlpha = sunAlpha;
        drawSprite(ctx, c, 'sun', 250, vh * (0.06 + 0.55 * t), 80, 80);
        ctx.globalAlpha = 1;
      }
      const hillsY = vh - 200 + Math.max(0, cam) * HILLS_PARALLAX + 40;
      if (hillsY < vh) drawSprite(ctx, c, 'hills', 0, hillsY, 360, 200);
    }

    // Side scenery (trees, terraces, clouds) with parallax.
    this.spawnDecor(cam);
    const dcam = cam * DECOR_PARALLAX;
    for (const d of this.decor) {
      if (!d.active) continue;
      const by = vh - (d.y - dcam);
      if (by - d.h > vh + 20) {
        d.active = false;
        continue;
      }
      if (by < -10) continue;
      ctx.globalAlpha = d.alpha;
      if (d.flip) {
        ctx.save();
        ctx.translate(d.x + d.w, 0);
        ctx.scale(-1, 1);
        drawSprite(ctx, c, d.key, 0, by - d.h, d.w, d.h);
        ctx.restore();
      } else {
        drawSprite(ctx, c, d.key, d.x, by - d.h, d.w, d.h);
      }
    }
    ctx.globalAlpha = 1;

    // Landmark buildings stand on their ledges and are drawn behind all rocks.
    for (const p of world.platforms) {
      if (!p.active || (p.type !== VILLAGE && p.type !== SUMMIT && p.type !== DELI)) continue;
      const sy = vh - (p.y - cam);
      if (sy > vh + 160 || sy < -20) continue;
      if (p.type === VILLAGE) {
        drawSprite(ctx, c, 'mosque', p.x + 50, sy + 4 - 116, 120, 116);
        drawSprite(ctx, c, 'village_sign', p.x + 4, sy + 4 - 48, 56, 48);
      } else if (p.type === DELI) {
        drawSprite(ctx, c, 'deli', p.x + (p.w - 100) / 2, sy + 4 - 88, 100, 88);
      } else {
        drawSprite(ctx, c, 'flag', p.x + (p.w - 36) / 2, sy - 56, 36, 60);
      }
    }

    // Platforms.
    for (const p of world.platforms) {
      if (!p.active) continue;
      const sy = vh - (p.y - cam);
      if (sy > vh + 100 || sy < -80) continue;
      switch (p.type) {
        case GROUND:
          if (backdrops.valley) {
            // Trees and rocks standing on the starting meadow, behind its flowers.
            drawSprite(ctx, c, 'olive', -22, sy + 6 - 84, 90, 84);
            drawSprite(ctx, c, 'bush', 58, sy + 6 - 34, 60, 34);
            drawSprite(ctx, c, 'boulder', 232, sy + 6 - 36, 58, 36);
            drawSprite(ctx, c, 'oak', 282, sy + 6 - 98, 96, 98);
          }
          drawSprite(ctx, c, 'ground', 0, sy - groundSurface() * 150, 360, 150);
          break;
        case SUMMIT:
        case VILLAGE:
        case DELI:
          drawSprite(ctx, c, 'summit_rock', p.x, sy, p.w, 30);
          break;
        case ROCK:
          drawSprite(ctx, c, ROCK_KEYS[p.variant], p.x, sy, p.w, PLATFORM.h);
          break;
        case CRACKED:
          if (!p.broken) drawSprite(ctx, c, 'rock_cracked', p.x, sy, p.w, PLATFORM.h);
          else this.drawBrokenRock(p, sy);
          break;
        case HUSKY:
          drawSprite(ctx, c, 'rock0', p.x, sy, p.w, PLATFORM.h);
          drawSprite(ctx, c, p.awake ? 'husky_awake' : 'husky_sleep', p.x, sy + 4 - 48, 76, 48);
          break;
      }
    }

    // Tiramisus.
    for (const t of world.tiramisus) {
      if (!t.active) continue;
      const ty = t.y + Math.sin(world.time * 3 + t.phase) * TIRAMISU.bob;
      const sy = vh - (ty - cam);
      if (sy > vh + 60 || sy < -60) continue;
      ctx.globalAlpha = 0.65 + 0.35 * Math.sin(world.time * 5 + t.phase);
      drawSprite(ctx, c, 'glow', t.x - 34, sy - 34, 68, 68);
      ctx.globalAlpha = 1;
      drawSprite(ctx, c, 'tiramisu', t.x - TIRAMISU.w / 2, sy - TIRAMISU.h / 2, TIRAMISU.w, TIRAMISU.h);
    }

    // Particles.
    for (const q of world.particles) {
      if (!q.active) continue;
      const sy = vh - (q.y - cam);
      const life = q.life / q.maxLife;
      ctx.globalAlpha = life < 0.4 ? life / 0.4 : 1;
      ctx.save();
      ctx.translate(q.x, sy);
      ctx.rotate(q.rot);
      if (q.kind === PARTICLE_DEBRIS) drawSprite(ctx, c, 'debris', -5 * q.size, -4 * q.size, 10 * q.size, 8 * q.size);
      else drawSprite(ctx, c, 'sparkle', -6 * q.size, -6 * q.size, 12 * q.size, 12 * q.size);
      ctx.restore();
    }
    ctx.globalAlpha = 1;

    // The strawberry (drawn twice while crossing a side edge).
    const pl = world.player;
    let px = pl.prevX + (pl.x - pl.prevX) * alpha;
    if (px < 0) px += WORLD_W;
    else if (px >= WORLD_W) px -= WORLD_W;
    const py = pl.prevY + (pl.y - pl.prevY) * alpha;
    const sy = vh - (py - cam);
    this.drawPlayer(pl, px, sy);
    if (px < PLAYER.w / 2) this.drawPlayer(pl, px + WORLD_W, sy);
    else if (px > WORLD_W - PLAYER.w / 2) this.drawPlayer(pl, px - WORLD_W, sy);
  }

  // A zone's painted background covers the screen and pans up through the picture as
  // the player climbs through the zone; without one, the zone's drawn sky gradient.
  drawZone(zi, meters, vh) {
    const ctx = this.ctx;
    const img = backdrops[ZONES[zi].id];
    if (!img) {
      ctx.drawImage(this.skies[zi], 0, 0, WORLD_W, vh);
      return;
    }
    const from = ZONES[zi].from;
    const span = zi < ZONES.length - 1 ? ZONES[zi + 1].from - from : 2000;
    const t = Math.min(1, Math.max(0, (meters - from) / span));
    const k = Math.max(WORLD_W / img.naturalWidth, (vh * BACKDROP_OVERSCAN) / img.naturalHeight);
    const w = img.naturalWidth * k, h = img.naturalHeight * k;
    ctx.drawImage(img, (WORLD_W - w) / 2, -(h - vh) * (1 - t), w, h);
  }

  drawPlayer(pl, x, feetY) {
    const ctx = this.ctx;
    const s = pl.squash * pl.squash;
    const sx = 1 + 0.2 * s;
    const sy = 1 - 0.2 * s;
    const tilt = pl.hurt ? 0 : Math.max(-0.3, Math.min(0.3, pl.vx * 0.0007));
    ctx.save();
    ctx.translate(x, feetY);
    ctx.rotate(tilt);
    ctx.scale(sx, sy);
    drawSprite(this.ctx, this.cache, pl.hurt ? 'strawberry_hurt' : 'strawberry', -PLAYER.w / 2, -PLAYER.h, PLAYER.w, PLAYER.h);
    ctx.restore();
  }

  drawBrokenRock(p, sy) {
    const ctx = this.ctx;
    const c = this.cache.rock_cracked;
    const t = p.breakT;
    const fall = 300 * t * t;
    const k = this.ppu;
    const half = p.w * crackSplit(); // break along the drawn crack
    ctx.globalAlpha = Math.max(0, 1 - t / 0.9);
    for (let side = 0; side < 2; side++) {
      const dir = side === 0 ? -1 : 1;
      ctx.save();
      ctx.translate(p.x + (side === 0 ? half / 2 : half + (p.w - half) / 2) + dir * 22 * t, sy + 12 + fall);
      ctx.rotate(dir * 1.6 * t);
      const srcX = (c.pad + (side === 0 ? 0 : half)) * k;
      const srcW = (side === 0 ? half : p.w - half) * k;
      const w = side === 0 ? half : p.w - half;
      ctx.drawImage(c.canvas, srcX, c.pad * k, srcW, PLATFORM.h * k, -w / 2, -12, w, PLATFORM.h);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }
}
