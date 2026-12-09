// The strawberry: physics only, no DOM (testable in Node).

import { WORLD_W, PHYSICS, PLAYER } from './config.js';

export class Player {
  constructor() {
    this.reset(WORLD_W / 2, 0);
  }

  reset(x, y) {
    this.x = x;          // center
    this.y = y;          // feet (world units, up is positive)
    this.vx = 0;
    this.vy = 0;
    this.prevX = x;
    this.prevY = y;
    this.squash = 0;     // 1 right after a bounce, decays to 0
    this.boostTime = 0;  // > 0 while the tiramisu boost trail is shown
    this.hurt = false;
  }

  // input: { dir: -1 | 0 | 1, takeDrag(): number (world units to move now) }
  step(dt, input) {
    this.prevX = this.x;
    this.prevY = this.y;

    // Horizontal: keyboard acceleration + friction, plus direct drag movement.
    const dir = input.dir;
    if (dir !== 0) {
      // Turning around is snappier than speeding up.
      const a = (this.vx * dir < 0) ? PHYSICS.accel + PHYSICS.friction : PHYSICS.accel;
      this.vx += dir * a * dt;
    } else if (this.vx !== 0) {
      const dec = PHYSICS.friction * dt;
      if (Math.abs(this.vx) <= dec) this.vx = 0;
      else this.vx -= Math.sign(this.vx) * dec;
    }
    if (this.vx > PHYSICS.maxVx) this.vx = PHYSICS.maxVx;
    else if (this.vx < -PHYSICS.maxVx) this.vx = -PHYSICS.maxVx;

    this.x += this.vx * dt + input.takeDrag();

    // Horizontal wrap-around. Keep prevX on the same side for smooth interpolation.
    if (this.x < 0) {
      this.x += WORLD_W;
      this.prevX += WORLD_W;
    } else if (this.x >= WORLD_W) {
      this.x -= WORLD_W;
      this.prevX -= WORLD_W;
    }

    // Vertical: semi-implicit Euler.
    this.vy -= PHYSICS.gravity * dt;
    if (this.vy < -PHYSICS.maxFallV) this.vy = -PHYSICS.maxFallV;
    this.y += this.vy * dt;

    if (this.squash > 0) this.squash = Math.max(0, this.squash - dt * 4);
    if (this.boostTime > 0) this.boostTime = Math.max(0, this.boostTime - dt);
  }

  bounce(topY, velocity) {
    this.y = topY;
    this.vy = velocity;
    this.squash = 1;
  }

  boost(velocity) {
    if (this.vy < velocity) this.vy = velocity;
    this.boostTime = 0.9;
  }

  get footHalfW() { return PLAYER.footHalfW; }
}
