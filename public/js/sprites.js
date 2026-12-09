import { STR } from './strings.js';
import { ASSET_FILES, IMAGE_META, BACKDROP_FILES } from '../assets/sprite-meta.js';

// Sprites: every game graphic is drawn in code once, then cached on an offscreen canvas
// at the exact device-pixel scale. Each frame only calls drawImage (fast on mobile).
//
// ── Using your own art ──────────────────────────────────────────────────────────────
// Usual way: put generated images (flat magenta background) in art-src/ and run
// tools/prepare_sprites.py. It writes public/assets/<key>.webp and sprite-meta.js
// (ASSET_FILES + IMAGE_META), which this module picks up automatically.
// Manual way: put a transparent PNG/SVG/WebP in public/assets/ and set its path below
// (relative to index.html); a path here wins over ASSET_FILES.
// Images are scaled to fit the sprite's box (sizes in SPRITES below, in world units),
// keeping their aspect ratio, centered and bottom-aligned. null = generated asset or,
// if there is none, the built-in drawing. Sign text is always drawn in code (STR).
export const SPRITE_FILES = {
  strawberry: null,        // 44 × 52
  strawberry_hurt: null,   // 44 × 52
  rock0: null,             // 76 × 24 (top edge = landing surface)
  rock1: null,             // 76 × 24
  rock2: null,             // 76 × 24
  rock_cracked: null,      // 76 × 24 (split in half when it breaks)
  husky_sleep: null,       // 76 × 48 (drawn on top of a rock)
  husky_awake: null,       // 76 × 48
  tiramisu: null,          // 40 × 36
  mosque: null,            // 120 × 116 (landmark at 800 m)
  village_sign: null,      // 56 × 48 (its text comes from strings.js: STR.signMosque)
  deli: null,              // 100 × 88 (summit; its sign text: STR.signDeli)
};

// ── helpers ────────────────────────────────────────────────────────────────────────
function ellipse(ctx, cx, cy, rx, ry, rot = 0) {
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, rot, 0, Math.PI * 2);
}

function fillEllipse(ctx, color, cx, cy, rx, ry, rot = 0) {
  ellipse(ctx, cx, cy, rx, ry, rot);
  ctx.fillStyle = color;
  ctx.fill();
}

// Deterministic pseudo-random numbers for decoration placement inside sprites.
function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// ── strawberry ─────────────────────────────────────────────────────────────────────
function strawberryBody(ctx) {
  ctx.beginPath();
  ctx.moveTo(22, 50.5);
  ctx.bezierCurveTo(9, 46, 1.5, 34, 2.5, 23);
  ctx.bezierCurveTo(3.5, 14, 13, 11, 22, 13);
  ctx.bezierCurveTo(31, 11, 40.5, 14, 41.5, 23);
  ctx.bezierCurveTo(42.5, 34, 35, 46, 22, 50.5);
  ctx.closePath();
}

function drawStrawberry(ctx, hurt) {
  strawberryBody(ctx);
  const g = ctx.createLinearGradient(6, 14, 38, 50);
  g.addColorStop(0, '#ff6f73');
  g.addColorStop(0.55, '#f0334a');
  g.addColorStop(1, '#c81d3a');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = '#9b1430';
  ctx.stroke();

  // shine
  fillEllipse(ctx, 'rgba(255,255,255,0.33)', 11.5, 23, 3.6, 6.5, -0.35);

  // seeds (around the face)
  const seeds = [[8, 21], [36, 21], [6.5, 29], [37.5, 29], [10, 37], [34, 37], [15, 43], [29, 43], [22, 46], [12, 17.5], [32, 17.5], [22, 39.5]];
  for (const [x, y] of seeds) fillEllipse(ctx, '#ffe07a', x, y, 1.05, 1.6);

  // face
  if (hurt) {
    ctx.strokeStyle = '#3a1a1a';
    ctx.lineWidth = 1.7;
    ctx.lineCap = 'round';
    for (const ex of [16, 28]) {
      ctx.beginPath();
      ctx.moveTo(ex - 2.4, 25);
      ctx.lineTo(ex + 2.4, 29.5);
      ctx.moveTo(ex + 2.4, 25);
      ctx.lineTo(ex - 2.4, 29.5);
      ctx.stroke();
    }
    fillEllipse(ctx, '#3a1a1a', 22, 34.5, 2.6, 3.2);
  } else {
    fillEllipse(ctx, '#2b1717', 16, 27, 2.6, 3.3);
    fillEllipse(ctx, '#2b1717', 28, 27, 2.6, 3.3);
    fillEllipse(ctx, '#ffffff', 16.9, 25.8, 0.95, 1.1);
    fillEllipse(ctx, '#ffffff', 28.9, 25.8, 0.95, 1.1);
    ctx.beginPath();
    ctx.arc(22, 30.5, 4, 0.18 * Math.PI, 0.82 * Math.PI);
    ctx.strokeStyle = '#2b1717';
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    ctx.stroke();
  }
  fillEllipse(ctx, 'rgba(255,176,196,0.75)', 10.5, 32, 3, 1.8);
  fillEllipse(ctx, 'rgba(255,176,196,0.75)', 33.5, 32, 3, 1.8);

  // leafy crown
  const leaves = [[5, 15], [10, 6], [19, 2.5], [25, 2.5], [34, 6], [39, 15], [13, 18.5], [31, 18.5]];
  for (const [tx, ty] of leaves) {
    const cx = 22, cy = 12.5;
    const mx = (cx + tx) / 2, my = (cy + ty) / 2;
    const nx = -(ty - cy) * 0.28, ny = (tx - cx) * 0.28;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.quadraticCurveTo(mx + nx, my + ny, tx, ty);
    ctx.quadraticCurveTo(mx - nx, my - ny, cx, cy);
    ctx.fillStyle = '#43a84f';
    ctx.fill();
    ctx.strokeStyle = '#25712f';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(22, 12);
  ctx.quadraticCurveTo(21, 5, 24, 0.8);
  ctx.strokeStyle = '#4c7f25';
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.stroke();
}

// ── rocks ──────────────────────────────────────────────────────────────────────────
function rockPath(ctx, w = 76, h = 24) {
  const sx = w / 76, sy = h / 24;
  ctx.beginPath();
  ctx.moveTo(6 * sx, 2.4 * sy);
  ctx.lineTo(70 * sx, 2 * sy);
  ctx.quadraticCurveTo(75.5 * sx, 3.5 * sy, 75 * sx, 10.5 * sy);
  ctx.quadraticCurveTo(74 * sx, 20 * sy, 65 * sx, 22.5 * sy);
  ctx.lineTo(40 * sx, 23.6 * sy);
  ctx.lineTo(12 * sx, 22.5 * sy);
  ctx.quadraticCurveTo(2 * sx, 21 * sy, 1.2 * sx, 12 * sy);
  ctx.quadraticCurveTo(0.8 * sx, 3.5 * sy, 6 * sx, 2.4 * sy);
  ctx.closePath();
}

function drawRockBase(ctx, w, h, base, seed, outline = '#76675a') {
  rockPath(ctx, w, h);
  ctx.fillStyle = base;
  ctx.fill();
  ctx.save();
  rockPath(ctx, w, h);
  ctx.clip();
  ctx.fillStyle = 'rgba(80,60,40,0.28)';
  ctx.fillRect(0, h * 0.55, w, h);
  ctx.fillStyle = 'rgba(255,255,255,0.38)';
  ctx.fillRect(0, 0, w, h * 0.22);
  const r = seeded(seed);
  for (let i = 0; i < w / 6; i++) {
    fillEllipse(ctx, 'rgba(90,72,55,0.35)', r() * w, h * 0.3 + r() * h * 0.6, 0.6 + r() * 1.1, 0.5 + r() * 0.8);
  }
  ctx.restore();
  rockPath(ctx, w, h);
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function drawRock(ctx, variant) {
  const bases = ['#cdbfa8', '#c2b59f', '#d5cab6'];
  drawRockBase(ctx, 76, 24, bases[variant], 11 + variant * 7);
  if (variant === 1) {
    // moss
    for (const [x, r] of [[12, 3.4], [17, 2.6], [58, 3]]) {
      ctx.beginPath();
      ctx.arc(x, 3, r, Math.PI, 0);
      ctx.fillStyle = '#79a94c';
      ctx.fill();
    }
  } else if (variant === 2) {
    // a red anemone (כלנית), common on Galilee hills
    ctx.beginPath();
    ctx.moveTo(60, 3);
    ctx.quadraticCurveTo(61, -1, 60.5, -3);
    ctx.strokeStyle = '#4f8a2e';
    ctx.lineWidth = 1.1;
    ctx.stroke();
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      fillEllipse(ctx, '#e3262f', 60.5 + Math.cos(a) * 2, -4 + Math.sin(a) * 2, 1.8, 1.8);
    }
    fillEllipse(ctx, '#2a1b2e', 60.5, -4, 1.1, 1.1);
  }
}

function drawCrackedRock(ctx) {
  drawRockBase(ctx, 76, 24, '#b9a68b', 5, '#5f4f3e');
  ctx.strokeStyle = '#3f3226';
  ctx.lineWidth = 1.7;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(36, 2);
  ctx.lineTo(39, 8);
  ctx.lineTo(34, 13);
  ctx.lineTo(39, 18);
  ctx.lineTo(37, 23.5);
  ctx.moveTo(34, 13);
  ctx.lineTo(27, 15);
  ctx.lineTo(22, 20);
  ctx.moveTo(39, 8);
  ctx.lineTo(47, 9);
  ctx.lineTo(52, 6);
  ctx.moveTo(14, 4);
  ctx.lineTo(17, 9);
  ctx.moveTo(62, 16);
  ctx.lineTo(66, 21);
  ctx.stroke();
}

// ── husky ──────────────────────────────────────────────────────────────────────────
function drawHusky(ctx, awake) {
  const grey = '#7f8c99', dark = '#5d6976', white = '#f3f6f8', line = '#3c4652';
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = line;

  // tail (curled over the back on the right)
  fillEllipse(ctx, grey, 63, 33, 10, 7.5, -0.4);
  ctx.stroke();
  fillEllipse(ctx, white, 69, 29.5, 5, 4, -0.4);

  // body
  fillEllipse(ctx, grey, 41, 35, 27, 12.5);
  ctx.stroke();
  fillEllipse(ctx, dark, 44, 28, 18, 5.5);
  fillEllipse(ctx, white, 41, 41.5, 22, 5.5);
  // front paws
  fillEllipse(ctx, white, 25, 45, 5.5, 3);
  ctx.stroke();
  fillEllipse(ctx, white, 34, 45.5, 5.5, 3);
  ctx.stroke();

  // head
  const hx = 15, hy = awake ? 27 : 35;
  // ears
  const earUp = awake ? 11 : 6;
  for (const ex of [-6, 5]) {
    ctx.beginPath();
    ctx.moveTo(hx + ex - 4, hy - 7);
    ctx.lineTo(hx + ex + (awake ? 0 : -3), hy - 7 - earUp);
    ctx.lineTo(hx + ex + 4, hy - 7);
    ctx.closePath();
    ctx.fillStyle = grey;
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(hx + ex - 2, hy - 7.5);
    ctx.lineTo(hx + ex + (awake ? 0 : -2), hy - 7 - earUp * 0.6);
    ctx.lineTo(hx + ex + 2, hy - 7.5);
    ctx.closePath();
    ctx.fillStyle = '#f2b8c0';
    ctx.fill();
  }
  ellipse(ctx, hx, hy, 11.5, 10.5);
  ctx.fillStyle = grey;
  ctx.fill();
  ctx.stroke();
  // white husky mask
  ctx.beginPath();
  ctx.moveTo(hx - 10.5, hy + 1);
  ctx.quadraticCurveTo(hx - 6, hy - 6, hx, hy - 2);
  ctx.quadraticCurveTo(hx + 6, hy - 6, hx + 10.5, hy + 1);
  ctx.quadraticCurveTo(hx + 9, hy + 10.5, hx, hy + 10.5);
  ctx.quadraticCurveTo(hx - 9, hy + 10.5, hx - 10.5, hy + 1);
  ctx.fillStyle = white;
  ctx.fill();
  fillEllipse(ctx, white, hx, hy - 6, 1.6, 3);
  // snout + nose
  fillEllipse(ctx, white, hx - 1, hy + 6, 6, 4.2);
  fillEllipse(ctx, '#222a33', hx - 1, hy + 3.8, 2.4, 1.7);

  if (awake) {
    for (const ex of [-5, 4]) {
      fillEllipse(ctx, '#ffffff', hx + ex, hy - 1, 2.8, 3);
      fillEllipse(ctx, '#3d9cf5', hx + ex, hy - 0.8, 1.9, 2.2);
      fillEllipse(ctx, '#10161d', hx + ex, hy - 0.6, 0.9, 1.1);
    }
    // barking mouth
    fillEllipse(ctx, '#7a2230', hx - 1, hy + 8.4, 2.6, 1.9);
    // "!" alert
    ctx.fillStyle = '#e53935';
    ctx.beginPath();
    ctx.moveTo(31, 2);
    ctx.lineTo(37, 2);
    ctx.lineTo(35.4, 13);
    ctx.lineTo(32.6, 13);
    ctx.closePath();
    ctx.fill();
    fillEllipse(ctx, '#e53935', 34, 16.8, 2.2, 2.2);
  } else {
    ctx.strokeStyle = '#222a33';
    ctx.lineWidth = 1.3;
    ctx.lineCap = 'round';
    for (const ex of [-5, 4]) {
      ctx.beginPath();
      ctx.arc(hx + ex, hy - 1.5, 2.4, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    }
    // Zzz (Latin letters drawn as shapes, no text direction involved)
    ctx.fillStyle = '#56709a';
    ctx.font = 'bold 9px sans-serif';
    ctx.fillText('z', 27, 21);
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText('Z', 33, 13);
  }
}

// ── tiramisu ───────────────────────────────────────────────────────────────────────
function drawTiramisu(ctx) {
  fillEllipse(ctx, '#f7f7f7', 20, 32, 18.5, 3.8);
  ctx.strokeStyle = '#c9c9c9';
  ctx.lineWidth = 1;
  ctx.stroke();

  const L = 6, R = 34;
  const layers = [
    [25, 30.5, '#a8693a'],
    [21, 25, '#fff1d2'],
    [16, 21, '#c48a52'],
    [12.5, 16, '#fff1d2'],
  ];
  for (const [y0, y1, c] of layers) {
    ctx.fillStyle = c;
    ctx.fillRect(L, y0, R - L, y1 - y0);
  }
  // cocoa top
  ctx.beginPath();
  ctx.moveTo(L, 12.5);
  ctx.lineTo(R, 12.5);
  ctx.lineTo(R - 3, 6.5);
  ctx.lineTo(L + 3, 6.5);
  ctx.closePath();
  ctx.fillStyle = '#6a3a22';
  ctx.fill();
  ctx.fillStyle = '#7b4a2e';
  ctx.fillRect(L, 10.8, R - L, 1.8);
  const r = seeded(3);
  for (let i = 0; i < 14; i++) fillEllipse(ctx, '#4a2614', L + 3 + r() * (R - L - 6), 7.5 + r() * 4.5, 0.6, 0.5);
  ctx.strokeStyle = '#5b3620';
  ctx.lineWidth = 1;
  ctx.strokeRect(L, 12.5, R - L, 18);
  // a little strawberry on top
  fillEllipse(ctx, '#ef3a4e', 20, 5, 3.4, 3.8);
  fillEllipse(ctx, '#4caf50', 20, 1.5, 2.6, 1.1);
}

// ── small effects ──────────────────────────────────────────────────────────────────
function drawGlow(ctx) {
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,236,160,0.85)');
  g.addColorStop(0.5, 'rgba(255,214,120,0.35)');
  g.addColorStop(1, 'rgba(255,214,120,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
}

function drawSparkle(ctx) {
  ctx.beginPath();
  ctx.moveTo(6, 0);
  ctx.quadraticCurveTo(7, 5, 12, 6);
  ctx.quadraticCurveTo(7, 7, 6, 12);
  ctx.quadraticCurveTo(5, 7, 0, 6);
  ctx.quadraticCurveTo(5, 5, 6, 0);
  ctx.fillStyle = '#fff3a6';
  ctx.fill();
  fillEllipse(ctx, '#ffffff', 6, 6, 1.5, 1.5);
}

function drawDebris(ctx) {
  ctx.beginPath();
  ctx.moveTo(1, 3);
  ctx.lineTo(5, 0.5);
  ctx.lineTo(9.5, 2.5);
  ctx.lineTo(8, 7.5);
  ctx.lineTo(2.5, 7);
  ctx.closePath();
  ctx.fillStyle = '#ab9a80';
  ctx.fill();
  ctx.strokeStyle = '#5f4f3e';
  ctx.lineWidth = 1;
  ctx.stroke();
}

// ── scenery ────────────────────────────────────────────────────────────────────────
function drawGround(ctx) {
  const g = ctx.createLinearGradient(0, 6, 0, 90);
  g.addColorStop(0, '#8a6a46');
  g.addColorStop(1, '#5a4330');
  ctx.fillStyle = g;
  ctx.fillRect(0, 8, 360, 82);
  ctx.fillStyle = '#69b94a';
  ctx.fillRect(0, 2, 360, 12);
  ctx.fillStyle = '#5aa63f';
  ctx.fillRect(0, 12, 360, 3);
  const r = seeded(21);
  ctx.fillStyle = '#7fcb5a';
  for (let x = 0; x < 360; x += 4) {
    const h = 2 + r() * 4;
    ctx.beginPath();
    ctx.moveTo(x, 3);
    ctx.lineTo(x + 2, 3 - h);
    ctx.lineTo(x + 4, 3);
    ctx.closePath();
    ctx.fill();
  }
  for (let i = 0; i < 18; i++) {
    fillEllipse(ctx, 'rgba(200,180,150,0.7)', r() * 360, 30 + r() * 55, 3 + r() * 5, 2 + r() * 3);
  }
  // anemones and daisies
  for (let i = 0; i < 16; i++) {
    const x = 6 + r() * 348, y = 4 + r() * 7;
    const red = r() < 0.6;
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      fillEllipse(ctx, red ? '#e3262f' : '#ffffff', x + Math.cos(a) * 1.8, y + Math.sin(a) * 1.8, 1.5, 1.5);
    }
    fillEllipse(ctx, red ? '#2a1b2e' : '#ffcc33', x, y, 1, 1);
  }
}

function drawSummitRock(ctx) {
  drawRockBase(ctx, 170, 30, '#d3c7b2', 77);
}

function drawFlag(ctx) {
  ctx.fillStyle = '#6d4c41';
  ctx.fillRect(4, 2, 3, 56);
  ctx.beginPath();
  ctx.moveTo(7, 4);
  ctx.quadraticCurveTo(22, 2, 34, 10);
  ctx.quadraticCurveTo(22, 16, 7, 20);
  ctx.closePath();
  ctx.fillStyle = '#e8364b';
  ctx.fill();
  ctx.strokeStyle = '#9b1430';
  ctx.lineWidth = 1;
  ctx.stroke();
  fillEllipse(ctx, '#ffffff', 17, 11, 3.2, 3.6);
  fillEllipse(ctx, '#43a84f', 17, 7.6, 2.4, 1);
  // stone cairn
  fillEllipse(ctx, '#b8ab95', 6, 56, 6.5, 3.5);
  fillEllipse(ctx, '#c9bda8', 6, 51.5, 5, 3);
}

function drawOlive(ctx) {
  ctx.fillStyle = '#7a6655';
  ctx.beginPath();
  ctx.moveTo(28, 60);
  ctx.quadraticCurveTo(26, 46, 31, 36);
  ctx.quadraticCurveTo(25, 30, 22, 26);
  ctx.lineTo(26, 25);
  ctx.quadraticCurveTo(31, 30, 34, 32);
  ctx.quadraticCurveTo(38, 27, 42, 24);
  ctx.lineTo(44, 26);
  ctx.quadraticCurveTo(38, 34, 37, 44);
  ctx.quadraticCurveTo(38, 54, 40, 60);
  ctx.closePath();
  ctx.fill();
  const blobs = [[16, 22, 14, 9], [32, 14, 16, 11], [48, 22, 14, 9], [24, 28, 11, 6], [42, 29, 11, 6]];
  for (const [x, y, rx, ry] of blobs) fillEllipse(ctx, '#8d9c5a', x, y, rx, ry);
  for (const [x, y, rx, ry] of blobs) fillEllipse(ctx, 'rgba(198,210,160,0.55)', x - 2, y - 3, rx * 0.55, ry * 0.45);
}

function drawOak(ctx) {
  ctx.fillStyle = '#6b4f3a';
  ctx.fillRect(31, 46, 9, 28);
  const blobs = [[22, 40, 16, 13], [50, 40, 16, 13], [36, 24, 20, 17], [36, 44, 18, 11], [18, 30, 11, 9], [54, 30, 11, 9]];
  for (const [x, y, rx, ry] of blobs) fillEllipse(ctx, '#4b7838', x, y, rx, ry);
  for (const [x, y, rx, ry] of blobs) fillEllipse(ctx, 'rgba(120,170,90,0.45)', x - 3, y - 4, rx * 0.5, ry * 0.45);
}

function drawBush(ctx) {
  for (const [x, y, rx, ry] of [[12, 15, 11, 8], [26, 11, 13, 10], [36, 16, 9, 7]]) fillEllipse(ctx, '#5f9a45', x, y, rx, ry);
  fillEllipse(ctx, 'rgba(160,210,120,0.5)', 23, 8, 6, 4);
}

function drawBoulder(ctx) {
  ellipse(ctx, 24, 18, 22, 12);
  ctx.fillStyle = '#b3a38c';
  ctx.fill();
  fillEllipse(ctx, 'rgba(255,255,255,0.3)', 18, 12, 10, 4);
  fillEllipse(ctx, 'rgba(70,55,40,0.2)', 26, 25, 18, 4);
}

function drawTerrace(ctx) {
  ctx.fillStyle = '#7c6a4f';
  ctx.fillRect(0, 10, 120, 20);
  const r = seeded(9);
  for (let row = 0; row < 3; row++) {
    for (let x = (row % 2) * 6; x < 120; x += 12) {
      fillEllipse(ctx, row === 0 ? '#cbbda4' : '#bcae95', x + 6, 13 + row * 6, 5.6, 2.8 + r() * 0.4);
    }
  }
  ctx.fillStyle = '#6aa64a';
  ctx.fillRect(0, 6, 120, 4);
}

function drawCloud(ctx, w, h) {
  const k = w / 140;
  const puffs = [[30, 34, 22], [58, 24, 26], [88, 28, 24], [112, 36, 18], [70, 40, 22]];
  for (const [x, y, r] of puffs) fillEllipse(ctx, '#e4e9f4', x * k, (y + 3) * (h / 56), r * k, r * k * 0.8);
  for (const [x, y, r] of puffs) fillEllipse(ctx, '#ffffff', x * k, y * (h / 56), r * k, r * k * 0.78);
}

function drawSun(ctx) {
  const g = ctx.createRadialGradient(40, 40, 10, 40, 40, 40);
  g.addColorStop(0, 'rgba(255,240,180,0.9)');
  g.addColorStop(0.45, 'rgba(255,220,140,0.35)');
  g.addColorStop(1, 'rgba(255,220,140,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 80, 80);
  fillEllipse(ctx, '#fff3bd', 40, 40, 14, 14);
}

function drawMoon(ctx) {
  const g = ctx.createRadialGradient(24, 24, 8, 24, 24, 24);
  g.addColorStop(0, 'rgba(255,250,220,0.5)');
  g.addColorStop(1, 'rgba(255,250,220,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 48, 48);
  fillEllipse(ctx, '#f6f1d8', 24, 24, 12, 12);
  fillEllipse(ctx, '#e3dcbd', 20, 21, 3, 3);
  fillEllipse(ctx, '#e3dcbd', 28, 28, 2.2, 2.2);
  fillEllipse(ctx, '#e3dcbd', 27, 18, 1.4, 1.4);
}

function drawHills(ctx) {
  // Far Galilee ridges with a small village and cypress trees.
  const layers = [
    { base: 70, amp: 18, freq: 0.021, phase: 1.2, color: '#a8c9cf' },
    { base: 104, amp: 16, freq: 0.03, phase: 0.2, color: '#86b391' },
    { base: 140, amp: 12, freq: 0.024, phase: 2.4, color: '#6aa070' },
  ];
  for (const L of layers) {
    ctx.beginPath();
    ctx.moveTo(0, 200);
    for (let x = 0; x <= 360; x += 6) {
      const y = L.base - L.amp * Math.sin(x * L.freq + L.phase) - L.amp * 0.5 * Math.sin(x * L.freq * 2.3 + L.phase * 1.7);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(360, 200);
    ctx.closePath();
    ctx.fillStyle = L.color;
    ctx.fill();
  }
  // village on the middle ridge
  const r = seeded(4);
  for (let i = 0; i < 7; i++) {
    const x = 220 + i * 11 + r() * 4, y = 96 + r() * 6;
    ctx.fillStyle = '#f4efe6';
    ctx.fillRect(x, y, 8, 6);
    ctx.fillStyle = '#c8553d';
    ctx.beginPath();
    ctx.moveTo(x - 1, y);
    ctx.lineTo(x + 4, y - 4);
    ctx.lineTo(x + 9, y);
    ctx.closePath();
    ctx.fill();
  }
  for (const x of [205, 214, 300]) fillEllipse(ctx, '#3f6b45', x, 96, 2.4, 8);
}

function drawStars(ctx) {
  const r = seeded(42);
  for (let i = 0; i < 110; i++) {
    const s = 0.5 + r() * 1.1;
    fillEllipse(ctx, `rgba(255,255,255,${(0.35 + r() * 0.65).toFixed(2)})`, r() * 360, r() * 360, s, s);
  }
}

// ── landmarks ──────────────────────────────────────────────────────────────────────
// Sign text is pure Hebrew from strings.js, drawn right-to-left once into the sprite cache
// (never per frame). main.js rebuilds the cache when the game font has loaded.
function drawSignText(ctx, text, cx, cy, maxW, size, color) {
  ctx.save();
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  const font = (px) => `700 ${px}px "Playpen Sans Hebrew", "Segoe UI", Arial, sans-serif`;
  let px = size;
  ctx.font = font(px);
  const w = ctx.measureText(text).width;
  if (w > maxW) {
    px = (px * maxW) / w;
    ctx.font = font(px);
  }
  ctx.fillText(text, cx, cy + px * 0.06);
  ctx.restore();
}

function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function archPath(ctx, cx, top, w, bottom) {
  const r = w / 2;
  ctx.beginPath();
  ctx.moveTo(cx - r, bottom);
  ctx.lineTo(cx - r, top + r);
  ctx.arc(cx, top + r, r, Math.PI, 0);
  ctx.lineTo(cx + r, bottom);
  ctx.closePath();
}

function crescent(ctx, cx, cy, r, color) {
  ctx.beginPath();
  ctx.arc(cx, cy, r, Math.PI * 0.25, Math.PI * 1.75, false);
  ctx.arc(cx + r * 0.45, cy, r * 0.8, Math.PI * 1.6, Math.PI * 0.4, true);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function drawMosque(ctx) {
  const wall = '#f4ecdc', edge = '#b9a98c', green = '#2f9e6e', gold = '#d9ad2b';
  ctx.lineWidth = 1.3;
  ctx.strokeStyle = edge;

  // minaret (behind the hall's right edge)
  ctx.fillStyle = wall;
  ctx.fillRect(97, 30, 10, 84);
  ctx.strokeRect(97, 30, 10, 84);
  ctx.fillRect(93, 100, 18, 14);
  ctx.strokeRect(93, 100, 18, 14);
  ctx.fillStyle = '#e6dac3';
  ctx.fillRect(92, 46, 20, 6);
  ctx.strokeRect(92, 46, 20, 6);
  ctx.fillStyle = green;
  ctx.fillRect(92, 52, 20, 2);
  ctx.fillStyle = wall;
  ctx.fillRect(98.5, 24, 7, 22);
  ctx.strokeRect(98.5, 24, 7, 22);
  ctx.beginPath();
  ctx.moveTo(97, 24.5);
  ctx.lineTo(102, 9);
  ctx.lineTo(107, 24.5);
  ctx.closePath();
  ctx.fillStyle = green;
  ctx.fill();
  ctx.fillStyle = gold;
  ctx.fillRect(101.4, 5, 1.2, 5);
  crescent(ctx, 102, 3.4, 2.6, gold);
  for (const y of [64, 82]) {
    archPath(ctx, 102, y, 4, y + 8);
    ctx.fillStyle = '#3c6e8f';
    ctx.fill();
  }

  // dome
  ctx.fillStyle = '#efe4cf';
  ctx.fillRect(27, 50, 38, 12);
  ctx.strokeRect(27, 50, 38, 12);
  ctx.beginPath();
  ctx.ellipse(46, 51, 22, 27, 0, Math.PI, Math.PI * 2);
  ctx.closePath();
  ctx.fillStyle = green;
  ctx.fill();
  ctx.strokeStyle = '#1f6e4b';
  ctx.stroke();
  fillEllipse(ctx, 'rgba(255,255,255,0.28)', 38, 36, 5, 10, -0.3);
  ctx.fillStyle = gold;
  ctx.fillRect(45.4, 17, 1.2, 8);
  crescent(ctx, 46, 14, 3.4, gold);

  // prayer hall
  ctx.strokeStyle = edge;
  ctx.fillStyle = wall;
  ctx.fillRect(6, 64, 80, 50);
  ctx.strokeRect(6, 64, 80, 50);
  ctx.strokeStyle = '#e4d8c1';
  ctx.lineWidth = 1;
  for (let y = 72; y < 114; y += 8) {
    ctx.beginPath();
    ctx.moveTo(7, y);
    ctx.lineTo(85, y);
    ctx.stroke();
  }
  ctx.fillStyle = '#e6dac3';
  ctx.fillRect(4, 60, 84, 5);
  ctx.fillStyle = green;
  ctx.fillRect(4, 65, 84, 2);
  // arched windows and door
  for (const x of [19, 73]) {
    archPath(ctx, x, 75, 10, 93);
    ctx.fillStyle = '#3c6e8f';
    ctx.fill();
    ctx.strokeStyle = '#c9b48f';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
  archPath(ctx, 46, 84, 18, 114);
  ctx.fillStyle = '#6b4330';
  ctx.fill();
  ctx.strokeStyle = '#c9b48f';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(46, 90);
  ctx.lineTo(46, 114);
  ctx.stroke();
}

function drawVillageSign(ctx) {
  ctx.fillStyle = '#7a5a3c';
  ctx.fillRect(9, 24, 3.5, 24);
  ctx.fillRect(43.5, 24, 3.5, 24);
  roundRectPath(ctx, 1.5, 3, 53, 25, 4);
  ctx.fillStyle = '#1f7a4d';
  ctx.fill();
  ctx.strokeStyle = '#145336';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  roundRectPath(ctx, 4, 5.5, 48, 20, 2.5);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.1;
  ctx.stroke();
  drawSignText(ctx, STR.signMosque, 28, 15.5, 42, 14, '#ffffff');
}

function drawDeli(ctx) {
  const edge = '#b98f5a';
  // walls + roof
  ctx.fillStyle = '#f7dcb0';
  ctx.fillRect(4, 22, 92, 64);
  ctx.strokeStyle = edge;
  ctx.lineWidth = 1.3;
  ctx.strokeRect(4, 22, 92, 64);
  ctx.fillStyle = '#c97b4a';
  ctx.fillRect(1, 17, 98, 6);
  // shop sign
  roundRectPath(ctx, 13, 25.5, 74, 18, 3);
  ctx.fillStyle = '#e8364b';
  ctx.fill();
  ctx.strokeStyle = '#9b1430';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  roundRectPath(ctx, 15.5, 27.5, 69, 14, 2);
  ctx.strokeStyle = '#ffd7dc';
  ctx.lineWidth = 0.9;
  ctx.stroke();
  drawSignText(ctx, STR.signDeli, 50, 34.6, 60, 13.5, '#ffffff');
  // striped awning with scalloped edge
  const ax = 7, aw = 86, stripes = 8, sw = aw / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 ? '#ffffff' : '#e8364b';
    ctx.beginPath();
    ctx.moveTo(ax + i * sw + 2, 46);
    ctx.lineTo(ax + (i + 1) * sw + 2, 46);
    ctx.lineTo(ax + (i + 1) * sw, 54);
    ctx.arc(ax + i * sw + sw / 2, 54, sw / 2, 0, Math.PI);
    ctx.closePath();
    ctx.fill();
  }
  // shop window with deli goods
  ctx.fillStyle = '#cfeaf5';
  ctx.fillRect(11, 60, 46, 22);
  ctx.strokeStyle = '#8a6a46';
  ctx.lineWidth = 1.4;
  ctx.strokeRect(11, 60, 46, 22);
  ctx.fillStyle = '#a07a52';
  ctx.fillRect(12, 72, 44, 1.6);
  ctx.fillRect(12, 80, 44, 1.6);
  // top shelf: salami rings, cheese wedge, jar
  for (const x of [17, 23]) { fillEllipse(ctx, '#b3343a', x, 68.5, 3, 3); fillEllipse(ctx, '#e88a8f', x, 68.5, 1.3, 1.3); }
  ctx.fillStyle = '#ffd54f';
  ctx.beginPath();
  ctx.moveTo(30, 71.5);
  ctx.lineTo(40, 71.5);
  ctx.lineTo(40, 65);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#7cb342';
  ctx.fillRect(45, 64, 6, 7.5);
  ctx.fillStyle = '#e8364b';
  ctx.fillRect(45, 63, 6, 2);
  // bottom shelf: bottles and a little strawberry
  for (const [x, c] of [[16, '#3f7f4f'], [21, '#8d3b2e'], [26, '#3f7f4f']]) {
    ctx.fillStyle = c;
    ctx.fillRect(x - 1.8, 74.5, 3.6, 5.5);
    ctx.fillRect(x - 0.8, 73, 1.6, 2);
  }
  fillEllipse(ctx, '#ef3a4e', 38, 77.5, 3, 3.2);
  fillEllipse(ctx, '#4caf50', 38, 74.6, 2, 0.9);
  fillEllipse(ctx, '#f3c27a', 48, 78, 5, 2.4);
  // door
  ctx.fillStyle = '#7a4a2e';
  ctx.fillRect(64, 58, 22, 28);
  ctx.strokeStyle = '#5a3520';
  ctx.strokeRect(64, 58, 22, 28);
  ctx.fillStyle = '#cfeaf5';
  ctx.fillRect(67, 61, 16, 10);
  fillEllipse(ctx, '#ffd54f', 82, 74, 1.3, 1.3);
  // potted plant
  ctx.fillStyle = '#c0703f';
  ctx.fillRect(89, 78, 8, 8);
  fillEllipse(ctx, '#5f9a45', 93, 75, 5, 4.5);
}

// ── registry ───────────────────────────────────────────────────────────────────────
export const SPRITES = {
  strawberry: { w: 44, h: 52, draw: (c) => drawStrawberry(c, false) },
  strawberry_hurt: { w: 44, h: 52, draw: (c) => drawStrawberry(c, true) },
  rock0: { w: 76, h: 24, pad: 8, draw: (c) => drawRock(c, 0) },
  rock1: { w: 76, h: 24, pad: 8, draw: (c) => drawRock(c, 1) },
  rock2: { w: 76, h: 24, pad: 8, draw: (c) => drawRock(c, 2) },
  rock_cracked: { w: 76, h: 24, draw: drawCrackedRock },
  husky_sleep: { w: 76, h: 48, draw: (c) => drawHusky(c, false) },
  husky_awake: { w: 76, h: 48, draw: (c) => drawHusky(c, true) },
  tiramisu: { w: 40, h: 36, draw: drawTiramisu },
  glow: { w: 64, h: 64, draw: drawGlow },
  sparkle: { w: 12, h: 12, draw: drawSparkle },
  debris: { w: 10, h: 8, draw: drawDebris },
  ground: { w: 360, h: 150, pad: 8, draw: (c) => { c.translate(0, 57); drawGround(c); } }, // grass line at 60
  summit_rock: { w: 170, h: 30, draw: drawSummitRock },
  flag: { w: 36, h: 60, draw: drawFlag },
  olive: { w: 64, h: 60, draw: drawOlive },
  oak: { w: 72, h: 74, draw: drawOak },
  bush: { w: 46, h: 26, draw: drawBush },
  boulder: { w: 48, h: 30, draw: drawBoulder },
  terrace: { w: 120, h: 30, draw: drawTerrace },
  cloud: { w: 140, h: 56, draw: (c) => drawCloud(c, 140, 56) },
  cloud_small: { w: 84, h: 34, draw: (c) => drawCloud(c, 84, 34) },
  sun: { w: 80, h: 80, draw: drawSun },
  moon: { w: 48, h: 48, draw: drawMoon },
  hills: { w: 360, h: 200, draw: drawHills },
  stars: { w: 360, h: 360, draw: drawStars },
  mosque: { w: 120, h: 116, draw: drawMosque },
  village_sign: { w: 56, h: 48, draw: drawVillageSign },
  deli: { w: 100, h: 88, draw: drawDeli },
};

const DEFAULT_PAD = 3;
const overrideImages = {};
const SIGN_TEXT = { village_sign: STR.signMosque, deli: STR.signDeli };

// Where the cracked rock splits when it breaks (fraction of its width): along the
// drawn crack of a generated image, or the crack of the built-in drawing.
export function hasImage(key) {
  return !!overrideImages[key];
}

// Where the ground's grass line is (fraction of the ground sprite's height).
export function groundSurface() {
  const m = overrideImages.ground && IMAGE_META.ground;
  return m && m.surface ? m.surface : 60 / 150;
}

// Full-screen scene backgrounds, keyed by zone id. The first zone loads first,
// the others after it, so the game starts fast. Missing ones fall back to the drawn sky.
export const backdrops = {};
export async function loadBackdrops(zoneIds, onEach) {
  for (const id of zoneIds) {
    const src = BACKDROP_FILES['bg_' + id];
    if (!src) continue;
    const img = new Image();
    img.src = src;
    try {
      await img.decode();
      backdrops[id] = img;
      if (onEach) onEach(id);
    } catch {
      console.warn(`Background image not found or invalid: ${src}`);
    }
  }
}

export function crackSplit() {
  const m = overrideImages.rock_cracked && IMAGE_META.rock_cracked;
  return m && m.split ? m.split : 36 / 76;
}

// Loads any images listed in SPRITE_FILES (missing files fall back to the drawings).
// Resolves to the number of images loaded.
export async function loadSpriteOverrides() {
  const jobs = [];
  for (const key of Object.keys(SPRITES)) {
    const src = SPRITE_FILES[key] || ASSET_FILES[key];
    if (!src) continue;
    const img = new Image();
    img.src = src;
    jobs.push(img.decode().then(() => { overrideImages[key] = img; }).catch(() => {
      console.warn(`Sprite image not found or invalid: ${src} (using the built-in drawing)`);
    }));
  }
  await Promise.all(jobs);
  return Object.keys(overrideImages).length;
}

// Draws sprite `key` with its top-left at (0,0) in the current transform (world units).
export function paintSprite(ctx, key) {
  const s = SPRITES[key];
  const img = overrideImages[key];
  if (img) {
    const k = Math.min(s.w / img.naturalWidth, s.h / img.naturalHeight);
    const w = img.naturalWidth * k, h = img.naturalHeight * k;
    const x = (s.w - w) / 2, y = s.h - h;
    ctx.drawImage(img, x, y, w, h);
    // Generated sign images have a blank board: write the Hebrew name on it.
    const board = SIGN_TEXT[key] && IMAGE_META[key] && IMAGE_META[key].board;
    if (board) {
      const [x0, y0, x1, y1] = board;
      drawSignText(ctx, SIGN_TEXT[key], x + ((x0 + x1) / 2) * w, y + ((y0 + y1) / 2) * h,
        (x1 - x0) * w * 0.84, (y1 - y0) * h * 0.8, '#ffffff');
    }
  } else {
    ctx.save();
    s.draw(ctx);
    ctx.restore();
  }
}

// Pre-renders every sprite at `scale` device pixels per world unit.
// Returns { key: { canvas, pad } }; draw with drawSprite() below.
export function buildSpriteCache(scale) {
  const cache = {};
  for (const key of Object.keys(SPRITES)) {
    const s = SPRITES[key];
    const pad = s.pad ?? DEFAULT_PAD;
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil((s.w + pad * 2) * scale);
    canvas.height = Math.ceil((s.h + pad * 2) * scale);
    const ctx = canvas.getContext('2d');
    ctx.setTransform(scale, 0, 0, scale, pad * scale, pad * scale);
    paintSprite(ctx, key);
    cache[key] = { canvas, pad, w: s.w, h: s.h };
  }
  return cache;
}

// Draws a cached sprite with its box top-left at (x, y), size (w, h) in world units.
export function drawSprite(ctx, cache, key, x, y, w, h) {
  const c = cache[key];
  const sx = w / c.w, sy = h / c.h;
  ctx.drawImage(c.canvas, x - c.pad * sx, y - c.pad * sy, (c.w + c.pad * 2) * sx, (c.h + c.pad * 2) * sy);
}
