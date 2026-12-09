// Fixed-timestep game loop.
// The simulation always advances in PHYSICS.fixedDt steps, so the game plays at the
// same speed on 60 Hz, 90 Hz and 120 Hz screens. Rendering receives `alpha`
// (0..1) to interpolate between the last two simulation states.

import { PHYSICS } from './config.js';

// DOM-free accumulator (used by the loop and by tests).
export class FixedStepper {
  constructor(fixedDt = PHYSICS.fixedDt, maxFrameDt = PHYSICS.maxFrameDt, maxSteps = PHYSICS.maxStepsPerFrame) {
    this.fixedDt = fixedDt;
    this.maxFrameDt = maxFrameDt;
    this.maxSteps = maxSteps;
    this.acc = 0;
  }

  reset() {
    this.acc = 0;
  }

  // Advances by one rendered frame of length frameDt (seconds), calling step(fixedDt)
  // as many times as needed. Returns the interpolation factor for rendering.
  advance(frameDt, step) {
    if (!(frameDt > 0)) frameDt = 0;
    if (frameDt > this.maxFrameDt) frameDt = this.maxFrameDt;
    this.acc += frameDt;
    let steps = 0;
    while (this.acc >= this.fixedDt && steps < this.maxSteps) {
      step(this.fixedDt);
      this.acc -= this.fixedDt;
      steps++;
    }
    if (steps === this.maxSteps) this.acc = 0; // never spiral
    return this.acc / this.fixedDt;
  }
}

// requestAnimationFrame wrapper with clean pause/resume (no dt spike on resume).
export class GameLoop {
  constructor(step, render) {
    this.step = step;
    this.render = render;
    this.stepper = new FixedStepper();
    this.running = false;
    this.last = 0;
    this.rafId = 0;
    this.frame = this.frame.bind(this);
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.stepper.reset();
    this.last = performance.now();
    this.rafId = requestAnimationFrame(this.frame);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.rafId);
  }

  frame(now) {
    if (!this.running) return;
    this.rafId = requestAnimationFrame(this.frame);
    const dt = (now - this.last) / 1000;
    this.last = now;
    const alpha = this.stepper.advance(dt, this.step);
    if (this.running) this.render(alpha);
  }
}
