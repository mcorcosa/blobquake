import { cues, recordings, soundRandom } from './splashes.js';
import { transferTiming } from './wild-transfer.js';

const muteKey = 'merge-pool-muted';
const maxVoices = 28;
const chainSemitones = [0, 2, 4, 7, 9, 11, 12];
const rollGain = 10 ** (-3 / 20);
const ventGain = 10 ** (-5 / 20);
const hissGain = 10 ** (-4.5 / 20);
const liftNotes = [0, 4, 9];
const liftSlots = liftNotes.map((_, i) => 'lift' + i);
const meterRates = [.87, .976, 1.095, 1.23, 1.38];
const meterVolumes = [.21, .24, .27, .30, .335];
const rewardSounds = ['achievement', 'level'];
const bannerSounds = ['double', 'triple', 'havoc'];
const menuVolumes = { open: .19, close: .165, tap: .15, preview: .155, switch: .245 };

export class MergeAudio {
  constructor() {
    this.context = null;
    this.active = new Set();
    this.buffers = new Map();
    this.random = soundRandom(84711);
    this.rollVariant = -1;
    this.generation = 0;
    this.nextScore = this.nextWaveHit = 0;
    this.lossAge = null;
    this.warningAge = this.clearAge = this.dangerPeak = this.nextDanger = 0;
    this.liquid = new Map();
    this.pipes = new Map();
    this.nextGulp = 0;
    this.nextReward = this.nextDiscovery = 0;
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
    this.nextScore = this.nextWaveHit = 0;
    this.warningAge = this.clearAge = this.dangerPeak = this.nextDanger = 0;
    for (const source of this.active) {
      try { source.stop(); } catch {}
    }
    this.active.clear();
    this.liquid.clear();
    this.pipes.clear();
    this.discovery = false;
    this.reward = null;
    this.nextReward = this.nextDiscovery = 0;
    this.nextGulp = 0;
    this.nextMiss = this.nextShooter = this.nextRumble = 0;
    this.nextStart = 0;
    this.nextImpact = 0;
    this.nextRoll = 0;
  }

  playMenu(kind) {
    if (this.muted || globalThis.document?.hidden) return;
    this.unlock();
    if (!this.context || this.context.state === 'closed') return;
    // Let the settling splash take the place of the new shooter's blop.
    if (kind === 'switch') this.nextShooter = this.context.currentTime + .45;
    const generation = ++this.generation;
    const play = () => this.splash(kind, this.context.currentTime, menuVolumes[kind], 1, 0, 'menu');
    if (this.audible && !this.loading.has('details')) return play();
    // The menu can be the first gesture. Only the latest action may
    // finish loading, and never after stop, suspension or a long wait.
    const deadline = performance.now() + 200;
    return Promise.all([this.resuming, this.loading.get('details')]).then(() => {
      if (generation === this.generation && this.audible && performance.now() < deadline) play();
    });
  }

  playScore(model) {
    if (!this.audible || !model.moving || model.value <= 0) return;
    const now = this.context.currentTime;
    if (now < this.nextScore) return;
    this.nextScore = now + .30;
    this.splash('score', now + .052, .055, .96 + model.gainIntensity * .18);
  }

  playWaveHit(strength) {
    if (!this.audible || strength <= 0) return;
    const now = this.context.currentTime;
    if (now < this.nextWaveHit) return;
    this.nextWaveHit = now + .125;
    this.splash('waveHit', now, .077 + .083 * strength, 1.21 - .32 * strength);
  }

  updateGrowth({ ultimateGrowth, balls, radiusScale }) {
    if (!ultimateGrowth || this.growth === ultimateGrowth || radiusScale <= ultimateGrowth.from + 1e-9) return;
    this.growth = ultimateGrowth;
    if (this.audible && balls.length) this.splash('growth', this.context.currentTime, .245, 1);
  }

  playLaunch(power) {
    this.cancelLiquid('comet', 'bloom', 'spawn', 'ghost', 'menu', ...liftSlots);
    if (this.muted || !this.context || this.context.state === 'closed' || power <= 0) return;
    // A quick release supersedes any menu cue still awaiting first decode.
    const generation = ++this.generation;
    this.nextRoll = this.context.currentTime + .046;
    const play = () => this.splash('launch', this.context.currentTime + .004,
      .18 + power * .20, .87 + power * .22 + .04 * this.random());
    if (this.context.state === 'running' && !this.loading.has('launch')) return play();
    // Only a fast first release may wait for decoding. Never replay a
    // backlog of movement, or resurrect an action after mute or restart.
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

  playJourney(kind) {
    if(!this.audible)return;
    const now=this.context.currentTime;
    if(kind==='lift') {
      this.splash('comet',now,.235,1.05,0,'journey-lift');
      return;
    }
    if(kind==='reveal') {
      this.cancelLiquid('journey-lift');
      this.splash('board',now,.31,1.07,0,'journey-board');
      this.splash('bloom',now+.14,.20,1.12,0,'journey-bloom');
      return;
    }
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
      this.cancelLiquid('flight', 'gulp1', 'gulp2', 'gulp3', 'gulp4', 'gulp5', ...liftSlots);
      return;
    }
    if (this.muted || this.context?.state !== 'running' || globalThis.document?.hidden) return;
    const now = this.context.currentTime;
    if (kind === 'flight') {
      this.splash('flight', now, .055, .91 + .038 * charge);
    } else if (kind === 'drain') {
      this.cancelLiquid(...liftSlots);
      this.splash('drain', now, .205, .70);
    } else if (kind === 'gulp') {
      // Separate two-part glugs even if several letters land together.
      const start = Math.max(now, this.nextGulp);
      const rate = meterRates[charge - 1];
      this.splash('gulp', start, meterVolumes[charge - 1], rate, 0, 'gulp' + charge);
      this.nextGulp = start + .33 / rate;
      // Follow the last audible glug even when several gains arrive together.
      if (charge === 5 && this.lossAge === null) {
        liftNotes.forEach((semitones, i) => {
          this.splash('lift', start + .24 + i * .11, .185 + .025 * i, 2 ** (semitones / 12), 0, liftSlots[i]);
        });
      }
    }
  }

  updateSteam(state) {
    const now = this.context?.currentTime;
    if (!state || (!state.boiling && !state.steam) || this.muted || this.context?.state !== 'running' || globalThis.document?.hidden) {
      for (const { source, level } of this.pipes.values()) {
        level.setTargetAtTime(0, now, .012);
        source.stop(now + .06);
      }
      this.pipes.clear();
      return;
    }
    const buffer = this.buffers.get('pipes');
    if (!buffer) return;
    // Keep pipe rumble running while boiling; the same hiss voice is
    // silent between actual visible puffs. No independent hiss clock.
    const { boiling, hot, steam } = state;
    for (const kind of ['pipe', 'hiss']) {
      if (!this.pipes.has(kind)) {
        if(!(kind==='pipe'?boiling:steam))continue;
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
        level.setTargetAtTime(hiss * hissGain, now, .020);
      }
    }
  }

  get audible() {
    return !this.muted && this.context?.state === 'running' && !globalThis.document?.hidden;
  }

  queueDiscovery() {
    if (!this.audible) return;
    // Treat consecutive discoveries as one burst. Renew the quiet window
    // on every tier and never interrupt a queued or sounding reward.
    const now = this.context.currentTime;
    if (now >= this.nextDiscovery && !this.liquid.has('reward')) this.discovery = true;
    this.nextDiscovery = now + .9;
  }

  queueReward(batch) {
    // The notice accumulates unlocks through a shot. Announce only a
    // promotion, and let the strongest notice win within the same frame.
    const rank = batch.level > batch.fromLevel ? 1 : 0;
    if (this.notice === batch && rank <= this.noticeRank) return;
    this.notice = batch;
    this.noticeRank = rank;
    if (this.audible) this.reward = rewardSounds[rank];
  }

  updateRewards(events, tip, duration) {
    const opening = tip && this.tip !== tip;
    this.tip = tip;
    const { discovery, reward } = this;
    this.discovery = false;
    this.reward = null;
    if (!this.audible || this.lossAge !== null) return;
    const now = this.context.currentTime;
    if (opening && tip.age < duration) {
      // The return slosh is baked at 66% of the actual tilt cycle.
      this.splash('tip', now, .24, 1.05 / (duration - tip.age));
    }
    // The last event of the frame owns the visible banner. Higher
    // counts retain the Havoc title without repeating its accent.
    const chain = Math.min(4, events.at(-1)?.chain);
    if (chain >= 2 && events[0].chain <= 4) {
      this.splash(bannerSounds[chain - 2], now + .045, .12 + .025 * (chain - 2), 1, 0, 'banner');
    }
    if (!discovery && !reward) return;
    let start = Math.max(now + .065, this.nextStart + .09, Math.min(this.nextReward, now + .48));
    if (discovery) {
      this.splash('discovery', start, .20, 1);
      start += .48;
      this.nextReward = start;
    }
    if (reward) {
      const previous = this.liquid.get('reward');
      if (previous?.start > now) start = previous.start;
      this.splash(reward, start, .225, 1, 0, 'reward');
      this.nextReward = start + .43;
    }
  }

  updateVortex(loss, warning, dt) {
    const previous = this.lossAge;
    this.lossAge = loss.active ? loss.age : null;
    if (!this.audible) return;
    const now = this.context.currentTime;
    if (!loss.active) {
      // The warning can flicker as a rolling blob skims the circle. Only
      // announce sustained danger and meaningful increases in occupation.
      if (warning) {
        this.clearAge = 0;
        this.warningAge += dt;
        if (this.warningAge >= .18 && now >= this.nextDanger &&
            (!this.dangerPeak || loss.danger > this.dangerPeak + .24)) {
          this.dangerPeak = loss.danger;
          this.nextDanger = now + .95;
          this.splash('danger', now, .095 + .12 * loss.danger, .87 - .21 * loss.danger);
        }
      } else {
        this.warningAge = 0;
        if (this.dangerPeak && (this.clearAge += dt) >= .17) {
          this.cancelLiquid('danger');
          this.splash('relief', now, .16, 1.09);
          this.dangerPeak = 0;
        }
      }
      return;
    }

    if (previous === null) {
      this.cancelLiquid('danger', 'relief', 'ghost', 'banner', 'tip', 'discovery', 'reward', ...liftSlots);
      this.dangerPeak = this.warningAge = this.clearAge = this.nextDanger = 0;
      this.nextSlurp = 0;
      this.splash('vortex', now, loss.reduced ? .24 : .345, 1, loss.reduced ? 1 : 0);
    }
    if (previous === loss.age) return;
    // At 80% of its drain route the head reaches the hole and the body
    // has melted. Follow the accelerated visual clock in reduced motion.
    if (now >= this.nextSlurp) {
      for (const entry of loss.entries) {
        const swallowed = entry.start + .80 * entry.duration;
        if (swallowed <= previous || swallowed > loss.age) continue;
        const size = Math.min(1, entry.radius / 1.35);
        this.splash('slurp', now, .185 + .105 * size, 1.34 - .65 * size,
          entry.id % 2, 'slurp' + (entry.id % 3));
        this.nextSlurp = now + .112;
        break;
      }
    }
    if (previous < 2.60 && loss.age >= 2.60) this.splash('plop', now, .32, loss.reduced ? 1.18 : .90);
  }

  playLossPanel() {
    if (this.audible) this.splash('sad', this.context.currentTime + .025, .24, 1);
  }

  playAgain() {
    if (!this.audible) return;
    const now = this.context.currentTime;
    this.nextShooter = now + .35;
    this.splash('restart', now, .305, 1);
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
      this.splash('bloom', now, .275, clock.quick ? 1.22 : 1);
    } else if (before < flash && clock.age >= flash) {
      this.splash('comet', now, .21, clock.quick ? 1.19 : 1, clock.quick ? 1 : 0);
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
        this.cancelLiquid('flight', 'comet', 'bloom', ...liftSlots);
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
    const tracked = clip === 'liquid' || clip === 'pipes' || clip === 'vortex' || clip === 'rewards' || clip === 'details';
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
