import { mergeStrength } from './feedback.js';
import { makeSplash, soundRandom } from './splashes.js';

const muteKey = 'merge-pool-muted';
const maxVoices = 28;

export class MergeAudio {
  constructor() {
    this.context = null;
    this.active = new Set();
    this.buffers = new Map();
    this.random = soundRandom(84711);
    this.rollVariant = 0;
    this.nextStart = 0;
    this.nextImpact = 0;
    this.nextRoll = 0;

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
        this.master.gain.value = 0.52;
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
    for (const source of this.active) {
      try { source.stop(); } catch {}
    }
    this.active.clear();
    this.nextStart = 0;
    this.nextImpact = 0;
    this.nextRoll = 0;
  }

  playLaunch(power) {
    if (this.muted || this.context?.state !== 'running' || power <= 0) return;
    const start = this.context.currentTime + .004;
    this.nextRoll = start + .042;
    this.splash('launch', start, .09 + power * .105, .86 + power * .26 + .04 * this.random());
  }

  updateRoll(balls) {
    if (this.muted || this.context?.state !== 'running') return;
    const now = this.context.currentTime;
    if (now < this.nextRoll || now < this.nextStart || now < this.nextImpact) return;
    // A single trail for the whole table. Slow overlapping swells fade
    // naturally even if the frame loop stops or another shot begins.
    let fastestSq = 0;
    for (const { vx, vz } of balls) fastestSq = Math.max(fastestSq, vx * vx + vz * vz);
    if (fastestSq < .25) return;
    const speed = Math.min(1, Math.sqrt(fastestSq) / 18);
    this.rollVariant = (this.rollVariant + (this.random() < .5 ? 1 : 2)) % 3;
    this.splash('roll', now, .008 + .047 * Math.sqrt(speed),
      .82 + .21 * speed + .08 * this.random(), this.rollVariant);
    this.nextRoll = now + (.215 - .076 * speed) * (.83 + .34 * this.random());
  }

  playImpact(strength, bank = false) {
    if (this.muted || this.context?.state !== 'running' || strength <= 0) return;
    const now = this.context.currentTime;
    if (now < this.nextImpact || now + .025 < this.nextStart) return;
    this.nextImpact = now + .12;
    this.splash(bank ? 'bank' : 'hit', now + .004, .064 + strength * .125, .90 + .15 * this.random());
  }

  playMerges(events) {
    if (this.muted || this.context?.state !== 'running') return;
    for (const { value, ultimate, chain = 1 } of events) {
      const now = this.context.currentTime;
      // Avoid piling identical attacks onto the scheduling horizon in a burst.
      if (this.nextStart > now + .22 && !ultimate) continue;
      const start = Math.max(now + .008, Math.min(this.nextStart, now + .22));
      const strength = mergeStrength(value);
      const kind = ultimate ? 'ultimate' : strength >= .4 ? 'wave' : 'merge';
      // Each step lifts the outgoing bubble a whole tone. The lower, slower
      // compression of a big blob is baked into the gesture itself.
      const rise = 2 ** (Math.max(0, Math.min(4, chain - 1)) / 6);
      this.splash(kind, start, ultimate ? .34 : .22 + .075 * strength, ultimate ? .95 : rise);
      this.nextStart = start + (ultimate ? .18 : .069 + .022 * strength);
    }
  }

  splash(kind, start, volume, rate, variant = 0) {
    if (this.active.size >= maxVoices) return;
    const key = kind + variant;
    if (!this.buffers.has(key)) this.buffers.set(key, makeSplash(this.context, kind, variant));
    const source = this.context.createBufferSource();
    source.buffer = this.buffers.get(key);
    source.playbackRate.value = rate;
    const gain = this.context.createGain();
    gain.gain.value = volume;
    source.connect(gain).connect(this.master);
    this.active.add(source);
    source.onended = () => {
      this.active.delete(source);
      source.disconnect();
      gain.disconnect();
    };
    source.start(start);
  }
}
