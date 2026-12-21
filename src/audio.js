import { cues, recordings, soundRandom } from './splashes.js';
import { transferTiming } from './wild-transfer.js';

const muteKey = 'merge-pool-muted';
const maxVoices = 28;
const chainSemitones = [0, 2, 4, 7, 9, 11, 12];
const rollGain = 10 ** (-3 / 20);
const ventGain = 10 ** (-5 / 20);
const meterRates = [.87, .976, 1.095, 1.23, 1.38];
const meterVolumes = [.21, .24, .27, .30, .335];

export class MergeAudio {
  constructor() {
    this.context = null;
    this.active = new Set();
    this.buffers = new Map();
    this.random = soundRandom(84711);
    this.rollVariant = -1;
    this.generation = 0;
    this.liquid = new Map();
    this.pipes = new Map();
    this.nextGulp = 0;
    this.nextMiss = this.nextShooter = this.nextRumble = 0;
    this.loading = new Map();
    // Fetch during game startup. Decode on the first gesture with the same
    // context used for playback. Missing files silence only the affected cue.
    this.files = new Map();
    if (globalThis.window?.fetch) {
      for (const [key, url] of Object.entries(recordings)) {
        this.files.set(key, window.fetch(url).then(r => r.ok ? r.arrayBuffer() : null).catch(() => null));
      }
    }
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
        for (const [key, file] of this.files) {
          const task = file.then(async bytes => {
            if (bytes) this.buffers.set(key, await this.context.decodeAudioData(bytes));
          }).catch(() => {}).finally(() => this.loading.delete(key));
          this.loading.set(key, task);
        }
        this.files.clear();
        this.ready = Promise.all(this.loading.values());
      } catch {
        this.context = null;
        return;
      }
    }
    if (this.context.state !== 'running' && this.context.state !== 'closed') {
      this.resuming = this.context.resume().catch(() => {});
    }
  }

  setMuted(muted) {
    this.muted = muted;
    if (muted) this.stop();
    try {
      globalThis.window?.localStorage.setItem(muteKey, String(muted));
    } catch {}
  }

  stop() {
    this.generation++;
    for (const source of this.active) {
      try { source.stop(); } catch {}
    }
    this.active.clear();
    this.liquid.clear();
    this.pipes.clear();
    this.nextGulp = 0;
    this.nextMiss = this.nextShooter = this.nextRumble = 0;
    this.nextStart = 0;
    this.nextImpact = 0;
    this.nextRoll = 0;
  }

  playLaunch(power) {
    this.cancelLiquid('comet', 'bloom', 'spawn', 'ghost');
    if (this.muted || !this.context || this.context.state === 'closed' || power <= 0) return;
    this.nextRoll = this.context.currentTime + .046;
    const play = () => this.splash('launch', this.context.currentTime + .004,
      .18 + power * .20, .87 + power * .22 + .04 * this.random());
    if (this.context.state === 'running' && !this.loading.has('launch')) return play();
    // Only a fast first release may wait for decoding. Never replay a
    // backlog of movement, or resurrect an action after mute or restart.
    const generation = this.generation;
    const deadline = performance.now() + 120;
    Promise.all([this.resuming, this.loading.get('launch')]).then(() => {
      if (generation === this.generation && !this.muted && performance.now() < deadline &&
        this.context.state === 'running' && this.buffers.has('launch')) play();
    });
  }

  updateRoll(balls) {
    if (this.muted || this.context?.state !== 'running') return;
    const now = this.context.currentTime;
    if (now < this.nextRoll || now < this.nextStart || now < this.nextImpact) return;
    // A single trail for the whole table. Walk through successive wobbles
    // in the recording, with a shorter interval as the jelly speeds up.
    let fastestSq = 0;
    for (const { vx, vz } of balls) fastestSq = Math.max(fastestSq, vx * vx + vz * vz);
    if (fastestSq < .25) return;
    const speed = Math.min(1, Math.sqrt(fastestSq) / 18);
    this.rollVariant = (this.rollVariant + 1) % cues.roll.cuts.length;
    this.splash('roll', now, rollGain * (.025 + .16 * Math.sqrt(speed)),
      .82 + .21 * speed + .08 * this.random(), this.rollVariant);
    this.nextRoll = now + (.181 - .072 * speed) * (.92 + .16 * this.random());
  }

  playImpact(strength, bank = false) {
    if (this.muted || this.context?.state !== 'running' || strength <= 0) return;
    const now = this.context.currentTime;
    if (now < this.nextImpact || now + .025 < this.nextStart) return;
    this.nextImpact = now + .12;
    this.splash(bank ? 'bank' : 'hit', now + .004, .29 + strength * .61, .93 + .14 * this.random());
  }

  cancelLiquid(...kinds) {
    for (const kind of kinds) {
      const voice = this.liquid.get(kind);
      if (!voice) continue;
      const now = this.context.currentTime;
      if (voice.level.cancelAndHoldAtTime && now > voice.start) {
        voice.level.cancelAndHoldAtTime(now);
        voice.level.linearRampToValueAtTime(0, now + .009);
        voice.source.stop(now + .009);
      } else voice.source.stop();
      this.liquid.delete(kind);
    }
  }

  playReaction(kind) {
    if (this.muted || this.context?.state !== 'running' || globalThis.document?.hidden) return;
    const now = this.context.currentTime;
    if (kind === 'nearMiss' && now >= this.nextMiss) {
      this.nextMiss = now + .50;
      this.splash('nearMiss', now, .145, .98);
    }
  }

  updateShooter(candidate, shotCount, wild) {
    if (!candidate) return;
    // The preview is recreated every frame and can blink off if blocked.
    // A real shooter, in contrast, keeps its object through aim and resize.
    if (candidate.ghost) {
      if (shotCount === this.ghostShot) return;
      this.ghostShot = shotCount;
    } else {
      if (candidate === this.readyBall) return;
      this.readyBall = candidate;
      this.ghostShot = null;
      if (wild) return;
    }
    if (this.muted || this.context?.state !== 'running' || globalThis.document?.hidden) return;
    const now = this.context.currentTime;
    if (now < this.nextShooter) return;
    this.nextShooter = now + .25;
    if (candidate.ghost) this.splash('ghost', now + .045, .12, 1.18);
    else this.splash('spawn', now, .185, .91);
  }

  playPressure(kind, charge) {
    if (kind === 'cancel') {
      this.nextGulp = 0;
      this.cancelLiquid('flight', 'gulp1', 'gulp2', 'gulp3', 'gulp4', 'gulp5');
      return;
    }
    if (this.muted || this.context?.state !== 'running' || globalThis.document?.hidden) return;
    const now = this.context.currentTime;
    if (kind === 'flight') {
      this.splash('flight', now, .055, .91 + .038 * charge);
    } else if (kind === 'drain') {
      this.splash('drain', now, .205, .70);
    } else if (kind === 'gulp') {
      // Separate two-part glugs even if several letters land together.
      const start = Math.max(now, this.nextGulp);
      const rate = meterRates[charge - 1];
      this.splash('gulp', start, meterVolumes[charge - 1], rate, 0, 'gulp' + charge);
      this.nextGulp = start + .33 / rate;
    }
  }

  updateSteam(state) {
    const now = this.context?.currentTime;
    if (!state?.steam || this.muted || this.context?.state !== 'running' || globalThis.document?.hidden) {
      for (const { source, level } of this.pipes.values()) {
        level.setTargetAtTime(0, now, .012);
        source.stop(now + .06);
      }
      this.pipes.clear();
      return;
    }
    const buffer = this.buffers.get('pipes');
    if (!buffer) return;
    // Both loops follow the actual animated vent intensity, including
    // the brief entry puff. No independent clock or timer for the hiss.
    const { boiling, hot, steam } = state;
    for (const kind of ['pipe', 'hiss']) {
      if (!this.pipes.has(kind)) {
        if (this.active.size >= maxVoices) return;
        const source = this.context.createBufferSource();
        const gain = this.context.createGain();
        source.buffer = buffer;
        source.loop = true;
        [source.loopStart, source.loopEnd] = cues[kind].cuts[0];
        gain.gain.value = 0;
        source.connect(gain).connect(this.master);
        this.active.add(source);
        this.pipes.set(kind, { source, level: gain.gain });
        source.onended = () => {
          this.active.delete(source);
          source.disconnect();
          gain.disconnect();
        };
        source.start(now, source.loopStart);
      }
      const level = this.pipes.get(kind).level;
      if (kind === 'pipe') {
        level.setTargetAtTime(boiling * (.042 + .044 * hot) * ventGain, now, .035);
      } else {
        // Keep faint wisps quiet. Lift the visible puff, easing the
        // strongest jets toward a .21 ceiling during the pressure surge.
        const wisp = steam * (.072 + .068 * hot) * ventGain;
        const puff = wisp + Math.max(0, steam - .2) ** 1.5 * (.143 + .047 * hot);
        const hiss = puff <= .17 ? puff : .17 + .04 * Math.tanh((puff - .17) / .04);
        level.setTargetAtTime(hiss, now, .020);
      }
    }
  }

  updateTransfer(clock) {
    const { flash, arrival } = transferTiming;
    const before = clock.seen === this.shooter ? this.transferAge : 0;
    this.shooter = clock.seen;
    this.transferAge = clock.age;
    if (!clock.active) {
      if (this.liquid.size) this.cancelLiquid('comet', 'bloom');
      return;
    }
    if (this.muted || this.context?.state !== 'running' || globalThis.document?.hidden) return;
    const now = this.context.currentTime;
    if (before < arrival && clock.age >= arrival) {
      this.cancelLiquid('comet');
      this.splash('bloom', now, .24, clock.quick ? 1.22 : 1);
    } else if (before < flash && clock.age >= flash) {
      this.splash('comet', now, .145, clock.quick ? 1.19 : 1, clock.quick ? 1 : 0);
    }
  }

  playMerges(events, wildId) {
    if (this.muted || this.context?.state !== 'running') return;
    if (events.length) {
      const now = this.context.currentTime;
      if (events.some(event => event.ultimate)) {
        this.cancelLiquid('rumble');
        this.nextRumble = now + 1.65;
      } else if (now >= this.nextRumble) {
        // Simultaneous expanding rings share one rumble, timed to the
        // longest physical wave. Size alone never implies a shockwave.
        let duration = 0;
        for (const { shockwave } of events) {
          if (shockwave && !shockwave.ultimate) duration = Math.max(duration, shockwave.duration);
        }
        if (duration > 0) {
          this.nextRumble = now + duration;
          this.splash('rumble', now + .008, .22, .50 / duration);
        }
      }
    }
    for (const { value, ultimate, chain = 1, sources } of events) {
      const now = this.context.currentTime;
      if (wildId != null && sources?.some(source => source.id === wildId)) {
        this.cancelLiquid('flight', 'comet', 'bloom');
        this.splash('suction', now, .26, 1);
      }
      // Avoid piling identical attacks onto the scheduling horizon in a burst.
      if (this.nextStart > now + .22 && !ultimate) continue;
      const start = Math.max(now + .008, Math.min(this.nextStart, now + .22));
      // Size controls the weight and length of the water. Chain position
      // independently raises the pitch of the lead over a single octave.
      const tier = ultimate ? 10 : Math.max(0, Math.min(10, Math.log2(value) - 2));
      const size = tier / 10;
      const kind = ultimate ? 'ultimate' : tier >= 2 ? 'wave' : 'merge';
      const step = Math.min(chainSemitones.length - 1, Math.max(0, chain - 1));
      const rise = .78 * 2 ** (chainSemitones[step] / 12);
      this.splash(kind, start, .29 + .083 * size, rise);
      // The stereo burst and its whole bubble tail share one stoppable
      // source. Keep the smaller live layers as a fallback during loading.
      if (ultimate && this.buffers.has('surge')) {
        this.splash('surge', start, .50, 1);
        this.nextStart = start + .18;
        continue;
      }
      // Leave space between quick notes even when several merges land
      // in one frame. A crowded wash sits further behind the glug.
      const mix = this.nextStart > now && !ultimate ? .66 : 1;
      this.splash('swash', start, mix * (.40 + .36 * size), 1.12 - .47 * size, tier);
      if (tier >= 5) this.splash('wobble', start + .017, mix * (.12 + .25 * size), 1 - .30 * size, tier);
      if (ultimate) this.splash('flourish', start + .126, .225, 1.04);
      this.nextStart = start + (ultimate ? .18 : .069);
    }
  }

  splash(kind, start, volume, rate, variant = 0, slot = kind) {
    if (this.active.size >= maxVoices) return;
    const { clip, cuts, attack = .006, fade = .024 } = cues[kind];
    const buffer = this.buffers.get(clip);
    if (!buffer) return;
    const tracked = clip === 'liquid' || clip === 'pipes';
    if (tracked) this.cancelLiquid(slot);
    const [offset, end, correction = 1] = cuts[variant];
    const duration = end - offset;
    const source = this.context.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = rate;
    const gain = this.context.createGain();
    const finish = start + duration / rate;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume * correction, start + attack);
    gain.gain.setValueAtTime(volume * correction, finish - fade);
    gain.gain.linearRampToValueAtTime(0, finish);
    source.connect(gain).connect(this.master);
    this.active.add(source);
    if (tracked) this.liquid.set(slot, { source, level: gain.gain, start });
    source.onended = () => {
      if (this.liquid.get(slot)?.source === source) this.liquid.delete(slot);
      this.active.delete(source);
      source.disconnect();
      gain.disconnect();
    };
    source.start(start, offset, duration);
  }
}
