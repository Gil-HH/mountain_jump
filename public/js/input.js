// Steering input: Pointer Events (touch / mouse drag, relative 1:1) + keyboard.
// Keyboard uses event.code (physical keys), so A/D also work with a Hebrew layout.
// No device tilt (iOS would need a permission prompt).

import { WORLD_W, PHYSICS } from './config.js';

const LEFT_CODES = new Set(['ArrowLeft', 'KeyA']);
const RIGHT_CODES = new Set(['ArrowRight', 'KeyD']);
const PAUSE_CODES = new Set(['Escape', 'KeyP']);

export class Input {
  constructor(surface) {
    this.surface = surface;
    this.enabled = false;
    this.left = false;
    this.right = false;
    this.pointerId = null;
    this.lastX = 0;
    this.dragAcc = 0;
    this.unitsPerPx = 1;
    this.onPauseKey = null;

    surface.addEventListener('pointerdown', (e) => this.pointerDown(e));
    surface.addEventListener('pointermove', (e) => this.pointerMove(e));
    surface.addEventListener('pointerup', (e) => this.pointerEnd(e));
    surface.addEventListener('pointercancel', (e) => this.pointerEnd(e));
    surface.addEventListener('lostpointercapture', (e) => this.pointerEnd(e));
    window.addEventListener('keydown', (e) => this.key(e, true));
    window.addEventListener('keyup', (e) => this.key(e, false));
  }

  // Width of the play area in CSS pixels (called on resize).
  setCssWidth(cssW) {
    this.unitsPerPx = (WORLD_W / Math.max(1, cssW)) * PHYSICS.dragSensitivity;
  }

  get dir() {
    return (this.right ? 1 : 0) - (this.left ? 1 : 0);
  }

  // Horizontal drag distance (world units) since the last call.
  takeDrag() {
    const d = this.dragAcc;
    this.dragAcc = 0;
    return d;
  }

  reset() {
    this.left = false;
    this.right = false;
    this.dragAcc = 0;
    if (this.pointerId !== null) {
      try { this.surface.releasePointerCapture(this.pointerId); } catch { /* already released */ }
    }
    this.pointerId = null;
  }

  pointerDown(e) {
    if (!this.enabled || this.pointerId !== null) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (e.target.closest('button, a, input')) return;
    this.pointerId = e.pointerId;
    this.lastX = e.clientX;
    try { this.surface.setPointerCapture(e.pointerId); } catch { /* not capturable */ }
    e.preventDefault();
  }

  pointerMove(e) {
    if (e.pointerId !== this.pointerId) return;
    const x = e.clientX;
    if (this.enabled) this.dragAcc += (x - this.lastX) * this.unitsPerPx;
    this.lastX = x;
  }

  pointerEnd(e) {
    if (e.pointerId === this.pointerId) this.pointerId = null;
  }

  key(e, down) {
    if (e.target && e.target.tagName === 'INPUT') return;
    const code = e.code;
    if (LEFT_CODES.has(code)) {
      this.left = down && this.enabled;
      e.preventDefault();
    } else if (RIGHT_CODES.has(code)) {
      this.right = down && this.enabled;
      e.preventDefault();
    } else if (down && !e.repeat && PAUSE_CODES.has(code) && this.onPauseKey) {
      this.onPauseKey();
    }
  }
}
