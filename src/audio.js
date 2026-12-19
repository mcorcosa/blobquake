import { mergeStrength } from './feedback.js';

const muteKey = 'merge-pool-muted';

export class MergeAudio {
  constructor() {
    this.context = null;
    this.active = new Set();
    this.nextStart = 0;
    this.muted = false;
    try {
      this.muted = globalThis.window?.localStorage.getItem(muteKey) === 'true';
    } catch {}
  }

  unlock() {
    if (this.muted) return;
    if (!this.context) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      try {
        this.context = new AudioContext();
        const compressor = this.context.createDynamicsCompressor();
        compressor.threshold.value = -12;
        this.master = this.context.createGain();
        this.master.gain.value = 0.65;
        this.master.connect(compressor).connect(this.context.destination);
      } catch {
        this.context = null;
        return;
      }
    }
    if (this.context.state !== 'running' && this.context.state !== 'closed') this.context.resume().catch(() => {});
  }

  setMuted(muted) {
    this.muted = muted;
    if (muted) this.stop();
    try {
      globalThis.window?.localStorage.setItem(muteKey, String(muted));
    } catch {}
  }

  stop() {
    for (const oscillator of this.active) {
      try { oscillator.stop(); } catch {}
    }
    this.active.clear();
    this.nextStart = 0;
  }

  playMerges(events) {
    if (this.muted || this.context?.state !== 'running') return;

    for (const { value, ultimate } of events) {
      const start = Math.max(this.context.currentTime + 0.008, this.nextStart);
      if (ultimate) {
        this.tone('triangle', 120, 45, start, .40, .15);
        this.tone('sine', 210, 80, start + .02, .35, .10);
        this.tone('triangle', 440, 660, start + .05, .26, .07);
        this.tone('sine', 660, 880, start + .11, .33, .065);
        this.tone('sine', 880, 1320, start + .20, .38, .045);
        this.nextStart = start + .18;
        continue;
      }
      const strength = mergeStrength(value);
      const tier = Math.min(7, Math.log2(value) - 2);
      const pitch = 420 * 2 ** (tier / 6);
      this.tone('triangle', pitch * 0.72, pitch, start, 0.13 + 0.04 * strength, 0.11);
      this.tone('sine', pitch * 1.5, pitch * 1.5, start + 0.025, 0.20 + 0.05 * strength, 0.075);
      if (strength >= 0.4) {
        this.tone('sine', pitch * 0.5, pitch * 0.24, start, 0.13, 0.045);
      }
      if (strength >= 0.8) {
        this.tone('sine', pitch * 2, pitch * 2, start + 0.045, 0.22, 0.035);
      }
      // Short stagger lets each merge in a chain resolve as a distinct chime.
      this.nextStart = start + 0.065 + 0.025 * strength;
    }
  }

  tone(type, from, to, start, duration, volume) {
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(from, start);
    oscillator.frequency.exponentialRampToValueAtTime(to, start + 0.045);
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.013);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    oscillator.connect(gain).connect(this.master);
    this.active.add(oscillator);
    oscillator.onended = () => {
      this.active.delete(oscillator);
      oscillator.disconnect();
      gain.disconnect();
    };
    oscillator.start(start);
    oscillator.stop(start + duration + 0.01);
  }
}
