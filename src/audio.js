import { mergeStrength } from './feedback.js';

const muteKey = 'merge-pool-muted';
const maxVoices = 28;

export class MergeAudio {
  constructor() {
    this.context = null;
    this.active = new Set();
    this.nextStart = 0;
    this.nextImpact = 0;
    this.lastMergePitch = 0;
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
    this.nextImpact = 0;
    this.lastMergePitch = 0;
  }

  playLaunch(power) {
    if (this.muted || this.context?.state !== 'running' || power <= 0) return;
    const now=this.context.currentTime;
    this.tone('triangle',180+power*130,390+power*240,now+.004,.10,.045+power*.035);
    this.tone('sine',115+power*60,55,now+.008,.12,.028+power*.035);
  }

  playImpact(strength, bank = false) {
    if (this.muted || this.context?.state !== 'running' || strength <= 0) return;
    const now = this.context.currentTime;
    if (now < this.nextImpact || now + .025 < this.nextStart) return;
    this.nextImpact = now + .095;
    this.tone('triangle', 155 + strength * 100, 59, now + .004, .11, .035 + strength * .052);
    this.tone('sine',bank?640+strength*190:275+strength*165,bank?290:115,now+.012,.075,.020+strength*.027);
  }

  playMerges(events) {
    if (this.muted || this.context?.state !== 'running') return;

    for (const { value, ultimate, chain = 1 } of events) {
      const now = this.context.currentTime;
      const start = Math.max(now + .008, Math.min(this.nextStart, now + .22));
      const rise = 2 ** (Math.min(4, Math.max(0, chain - 1)) / 6);
      if (chain === 1) this.lastMergePitch = 0;
      if (ultimate) {
        this.tone('triangle', 116, 40, start, .48, .16);
        this.tone('sine', 185, 56, start + .02, .42, .11);
        this.tone('triangle', 250, 85, start + .012, .21, .075);
        this.tone('triangle', 440 * rise, 660 * rise, start + .05, .26, .065);
        this.tone('sine', 660 * rise, 880 * rise, start + .11, .33, .055);
        this.tone('sine', 880 * rise, 1320 * rise, start + .20, .38, .04);
        this.nextStart = start + .18;
        continue;
      }
      const strength = mergeStrength(value);
      const tier = Math.min(7, Math.log2(value) - 2);
      // Lower-tier merges triggered by a large wave must still sound like the
      // next step in the same chain. The melodic pitch floor climbs until cap.
      const pitch = Math.min(1500, Math.max(420 * 2 ** (tier / 6) * rise, this.lastMergePitch * 2 ** (.125)));
      this.lastMergePitch = pitch;
      this.tone('triangle', pitch * .62, pitch, start, .15 + .04 * strength, .105);
      this.tone('sine', pitch * 1.5, pitch * 1.5, start + .025, .23 + .05 * strength, .067);
      if (strength >= 0.4) {
        this.tone('triangle', 155, 48, start, .24 + strength * .10, .09 + strength * .025);
      }
      if (strength >= 0.8) {
        this.tone('sine', pitch * 2, pitch * 2, start + 0.045, 0.22, 0.035);
      }
      if(chain>=2&&chain<=4) {
        // A short second/third/fourth accent makes the crescendo distinct
        // without adding a new voice to every later simultaneous merge.
        this.tone('triangle',pitch*(chain===2?1.26:1.50),pitch*(chain===2?1.5:2),start+.020,.13,.025+chain*.004);
      }
      // Short stagger lets each merge in a chain resolve as a distinct chime.
      this.nextStart = start + .065 + .025 * strength;
    }
  }

  tone(type, from, to, start, duration, volume) {
    if (this.active.size >= maxVoices) return;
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
