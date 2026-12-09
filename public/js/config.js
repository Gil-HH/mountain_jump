// All tunable game constants live here.
// World units: the play area is WORLD_W units wide; y grows upward (height).
// 10 world units = 1 meter of score.

export const WORLD_W = 360;
export const UNITS_PER_METER = 10;

export const PHYSICS = {
  fixedDt: 1 / 120,      // simulation step (s): identical behaviour at 60/90/120 Hz
  maxFrameDt: 0.1,       // clamp long frames (tab switches, hiccups)
  maxStepsPerFrame: 16,
  gravity: 1800,         // u/s²
  jumpV: 900,            // bounce velocity → apex = jumpV² / (2·gravity) = 225 u
  boostV: 1700,          // tiramisu boost → ~800 u extra climb
  maxFallV: 1400,
  accel: 2600,           // keyboard acceleration (u/s²)
  friction: 2400,        // keyboard deceleration when no key is held (u/s²)
  maxVx: 420,            // keyboard max horizontal speed (u/s)
  dragSensitivity: 1.25, // world units moved per world unit of finger movement
};

export const JUMP_APEX = (PHYSICS.jumpV * PHYSICS.jumpV) / (2 * PHYSICS.gravity);
// Fairness: the vertical gap between consecutive safe rocks never exceeds this.
export const MAX_SAFE_GAP = JUMP_APEX * 0.8;

export const PLAYER = {
  w: 44,
  h: 52,
  footHalfW: 15,         // half-width of the landing hitbox
  bodyHalfW: 18,         // half-width of the body hitbox (tiramisu pickup)
  cameraAnchor: 0.55,    // the strawberry never rises above 55% of the screen height
};

export const PLATFORM = {
  w: 76,
  h: 24,
  huskyTop: 27,          // a husky lies on its rock: landing line is this far above the rock top (its back, measured by tools/prepare_sprites.py)
  summitW: 170,
  villageW: 170,
  deliW: 150,
};

export const TIRAMISU = { w: 40, h: 36, bob: 4 };

export const POOLS = { platforms: 96, tiramisus: 4, particles: 64, decor: 24 };

// Difficulty: d = clamp(meters / fullAtMeters, 0, 1); values lerp from [easy, hard].
export const DIFFICULTY = {
  fullAtMeters: 3000,
  gapMin: [60, 130],
  gapMax: [85, MAX_SAFE_GAP],
  crackedChance: [0.05, 0.35],
  crackedFromMeters: 15,
  extraChance: [0.55, 0.12],          // extra (non-path) rock per row
  extraCrackedChance: [0.15, 0.55],   // share of extras that are cracked
  huskyFromMeters: 100,
  huskyChance: [0.02, 0.15],
  tiramisuFromMeters: 30,
  tiramisuChance: [0.08, 0.015],
};

// Scenery zones (meters). The background blends between neighbouring zones.
export const SUMMIT_METERS = 1000;
// Landmark ledge on the way up: a mosque with a village sign (before the summit).
export const VILLAGE_METERS = 800;
// Ledge with the deli, above the summit.
export const DELI_METERS = 1200;
export const ZONES = [
  { id: 'valley', from: 0,    sky: ['#7ec8f2', '#dff3ff'] },
  { id: 'oak',    from: 250,  sky: ['#69aee6', '#ffe7b0'] },
  { id: 'rocky',  from: 700,  sky: ['#5868b0', '#ffaf78'] },
  { id: 'clouds', from: 1000, sky: ['#383c7c', '#c98bb5'] },
  { id: 'night',  from: 2000, sky: ['#070b2a', '#262c66'] },
];
export const ZONE_BLEND_METERS = 120;

// Timing of end-of-run animations (seconds of game time).
export const TIMING = { fallToGameOver: 0.7, huskyToGameOver: 1.0, summitBanner: 2.8 };

// Canvas resolution cap (performance on cheap Android phones).
export const MAX_DPR = 2;

// Nickname rules (keep in sync with firestore.rules).
export const NICKNAME = {
  min: 2,
  max: 16,
  pattern: /^[\p{L}\p{N} _.'-]{2,16}$/u,
};

export const MAX_SCORE = 1000000;
