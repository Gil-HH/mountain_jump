// Tiny synthesized sound effects (Web Audio API, no audio files) with a persisted mute.
// iOS only allows audio after a user gesture: call unlock() from a tap/key handler.

const MUTE_KEY = 'mj.muted';

function readMuted() {
  try { return localStorage.getItem(MUTE_KEY) === '1'; } catch { return false; }
}

export class Sfx {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.noise = null;
    this.muted = readMuted();
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try {
        this.ctx = new AC();
      } catch {
        return;
      }
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
      // One shared white-noise buffer for the "crack" sound.
      const len = Math.floor(this.ctx.sampleRate * 0.25);
      this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
  }

  suspend() {
    if (this.ctx && this.ctx.state === 'running') this.ctx.suspend().catch(() => {});
  }

  setMuted(muted) {
    this.muted = muted;
    try { localStorage.setItem(MUTE_KEY, muted ? '1' : '0'); } catch { /* storage unavailable */ }
  }

  play(name) {
    if (this.muted || !this.ctx) return;
    if (this.ctx.state !== 'running') {
      this.ctx.resume().catch(() => {});
      return;
    }
    switch (name) {
      case 'bounce':
        this.tone('sine', 380, 760, 0.12, 0.22);
        break;
      case 'crack':
        this.noiseBurst(0.16, 0.35, 1100);
        this.tone('triangle', 220, 90, 0.14, 0.14);
        break;
      case 'boost':
        this.tone('sawtooth', 300, 1300, 0.45, 0.09);
        this.tone('sine', 600, 2000, 0.4, 0.12, 0.05);
        break;
      case 'husky':
        this.tone('square', 230, 140, 0.12, 0.12);
        this.tone('square', 250, 130, 0.15, 0.12, 0.18);
        break;
      case 'fall':
        this.tone('triangle', 700, 110, 0.65, 0.18);
        break;
      case 'gameover':
        this.tone('triangle', 440, 330, 0.22, 0.16);
        this.tone('triangle', 330, 196, 0.4, 0.16, 0.22);
        break;
      case 'summit':
        [523, 659, 784, 1047].forEach((f, i) => this.tone('sine', f, f, 0.18, 0.16, i * 0.11));
        break;
    }
  }

  tone(type, f0, f1, dur, vol, delay = 0) {
    const ctx = this.ctx;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(f1, t + dur);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.03);
  }

  noiseBurst(dur, vol, freq) {
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(t);
    src.stop(t + dur + 0.02);
  }
}
