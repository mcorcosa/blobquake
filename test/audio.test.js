import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cues, recordings } from '../src/splashes.js';
import { TransferClock, transferTiming } from '../src/wild-transfer.js';
import { PoolView } from '../src/presentation.js';
import { newJellyMotion } from '../src/jelly-motion.js';
import { drainSchedule, lossDuration } from '../src/loss-vortex.js';
import { MergeAudio } from '../src/audio.js';
import { PoolGame } from '../src/game.js';
import { ScoreReels } from '../src/score-reels.js';
import { getArena } from '../src/arenas.js';

function recordCues(currentTime = 0) {
  const audio = new MergeAudio();
  const splashes = [], leads = [];
  audio.context = { state: 'running', currentTime };
  audio.splash = (...parameters) => {
    splashes.push(parameters);
    if (['merge', 'wave', 'ultimate'].includes(parameters[0])) leads.push(parameters);
  };
  return { audio, splashes, leads };
}

test('fresh board journey accents intake and reveal without landing sounds or playing while muted',()=>{
  const {audio,splashes}=recordCues();
  audio.playJourney('lift');audio.context.currentTime=.98;audio.playJourney('reveal');
  for(let i=0;i<3;i++){audio.context.currentTime=1.70+i*.13;audio.playJourney('land',i);}
  assert.deepEqual(splashes.map(cue=>cue[0]),['comet','board','bloom']);
  audio.setMuted(true);audio.playJourney('lift');assert.equal(splashes.length,3);
});

test('one distinct bloom per merge, rising even if the next tier drops', () => {
  const { audio, leads } = recordCues();
  audio.playMerges([{ value: 32, chain: 1 }, { value: 4, chain: 2 }]);
  audio.context.currentTime = .2;
  audio.playMerges([{ value: 4, chain: 3 }]);
  assert.deepEqual(leads.map(([kind]) => kind), ['wave', 'merge', 'merge']);
  assert.ok(leads[0][1] < leads[1][1] && leads[1][1] < leads[2][1]);
  assert.ok(leads[0][3] < leads[1][3] && leads[1][3] < leads[2][3]);
  audio.context.currentTime = 1;
  audio.playMerges([{ value: 4, chain: 1 }]);
  assert.equal(leads[3][3], leads[0][3]);
});

test('a merge takes priority over an impact and respects mute and suspension', () => {
  const { audio, splashes } = recordCues();
  audio.playMerges([{ value: 16 }]);
  audio.playImpact(1);
  audio.setMuted(true);
  assert.equal(audio.nextStart, 0);
  audio.playMerges([{ value: 4 }]);
  audio.setMuted(false);
  audio.context.state = 'suspended';
  audio.playMerges([{ value: 4 }]);
  assert.deepEqual(splashes.map(([kind]) => kind), ['wave', 'swash']);
});

test('all eleven tiers gain weight and duration, including the fallback if the surge is unavailable', () => {
  const { audio, splashes, leads } = recordCues(10);
  for (let value = 4; value <= 4096; value *= 2) {
    audio.playMerges([{ value, ultimate: value === 4096 }]);
    audio.context.currentTime += 1;
  }
  assert.equal(leads.length, 11);
  assert.equal(leads.at(-1)[0], 'ultimate');
  assert.equal(splashes.filter(([kind]) => kind === 'flourish').length, 1);
  const swashes = splashes.filter(([kind]) => kind === 'swash');
  assert.equal(swashes.length, 11);
  let previousDuration = 0, previousVolume = 0;
  for (const [kind, , volume, rate, tier] of swashes) {
    const [start, end] = cues[kind].cuts[tier];
    const duration = (end - start) / rate;
    assert.ok(volume > previousVolume && duration > previousDuration);
    previousDuration = duration;
    previousVolume = volume;
  }
});

test('mixed same-frame chain keeps all four glugs and the lead tops out at one octave', () => {
  const { audio, leads } = recordCues();
  audio.playMerges([4, 8, 16, 32].map((value, i) => ({ value, chain: i + 1 })));
  assert.equal(leads.length, 4);
  for (let chain = 5; chain <= 12; chain++) {
    audio.context.currentTime += .4;
    audio.playMerges([{ value: chain === 6 ? 4096 : 8, ultimate: chain === 6, chain }]);
  }
  assert.equal(leads.length, 12);
  const base = leads[0][3];
  leads.forEach(([kind, , , rate], i) => {
    assert.deepEqual(cues[kind].cuts[0], cues.merge.cuts[0]);
    assert.ok(rate <= 2 * base);
    if (i > 0) assert.ok(i <= 6 ? rate > leads[i - 1][3] : rate === leads[i - 1][3]);
  });
});

test('quick consecutive launches follow power, while contacts share one debounce', () => {
  const { audio, splashes } = recordCues();
  audio.playLaunch(.2);
  audio.playLaunch(.9);
  audio.playImpact(.7);
  audio.playImpact(.9, true);
  audio.context.currentTime = .2;
  audio.playImpact(.7, true);
  audio.setMuted(true);
  audio.playLaunch(1);
  audio.playImpact(1, true);
  assert.deepEqual(splashes.map(([kind]) => kind), ['launch', 'launch', 'hit', 'bank']);
  assert.ok(splashes[1][2] > splashes[0][2] && splashes[1][3] > splashes[0][3]);
});

test('long chains cap scheduled lag and active source count', () => {
  const { audio, leads } = recordCues(10);
  audio.playMerges(Array.from({ length: 20 }, (_, i) => ({ value: 4, chain: i + 1 })));
  assert.equal(leads.length, 4);
  assert.equal(new Set(leads.map(([, start]) => start)).size, leads.length);
  assert.ok(leads.every(([, start]) => start <= 10.22));
  const real = new MergeAudio();
  for (let i = 0; i < 28; i++) real.active.add({ stop() {} });
  real.splash('roll', 0, .1, 1);
  assert.equal(real.active.size, 28);
  real.stop();
  assert.equal(real.active.size, 0);
});

test('rolling follows the fastest blob, yields to impacts and goes quiet at rest', () => {
  const { audio, splashes } = recordCues();
  const fast = [{ vx: 3, vz: 0 }, { vx: 0, vz: -18 }];
  audio.updateRoll(fast);
  audio.updateRoll(fast);
  assert.equal(splashes.length, 1);
  assert.ok(Math.abs(20 * Math.log10(splashes[0][2] / .185) + 3) < .01);
  const fastInterval = audio.nextRoll;
  audio.context.currentTime = .2;
  audio.updateRoll([{ vx: 1, vz: 0 }]);
  assert.ok(audio.nextRoll - .2 > fastInterval);
  assert.ok(splashes[0][2] > splashes[1][2] && splashes[0][3] > splashes[1][3]);
  assert.notEqual(splashes[0][4], splashes[1][4]);
  audio.context.currentTime = .5;
  audio.updateRoll([]);
  audio.updateRoll([{ vx: .05, vz: .1 }]);
  audio.playImpact(.8);
  audio.updateRoll(fast);
  audio.stop();
  assert.equal(audio.nextRoll, 0);
  audio.context.state = 'suspended';
  audio.updateRoll(fast);
  audio.context.state = 'running';
  audio.setMuted(true);
  audio.updateRoll(fast);
  assert.deepEqual(splashes.map(([kind]) => kind), ['roll', 'roll', 'hit']);
});

test('one progression notice sounds once at its highest reward, with room for discovery', () => {
  const { audio, splashes } = recordCues();
  for (const kind of ['achievement', 'level', 'board']) {
    const batch = { tables: [], achievements: [{}, {}], fromLevel: 2, level: 2 };
    audio.queueReward(batch);
    if (kind !== 'achievement') {
      batch.level++;
      audio.queueReward(batch);
    }
    if (kind === 'board') {
      batch.tables.push({}, {});
      audio.queueReward(batch);
      audio.queueDiscovery();
    }
    audio.updateRewards([], null);
    batch.achievements.push({});
    audio.queueReward(batch);
    audio.updateRewards([], null);
    audio.context.currentTime += 2;
  }
  assert.deepEqual(splashes.map(x => x[0]), ['achievement', 'level', 'discovery', 'level']);
  assert.ok(splashes[3][1] > splashes[2][1] + .45);
});

test('a four-tier cascade shares one discovery until there has been a quiet gap', () => {
  const { audio, splashes } = recordCues();
  for (const time of [0, .28, .85, 1.24, 2.2]) {
    audio.context.currentTime = time;
    audio.queueDiscovery();
    audio.updateRewards([], null);
  }
  assert.deepEqual(splashes.map(x => x[0]), ['discovery', 'discovery']);
  assert.ok(splashes[0][1] < .1 && splashes[1][1] >= 2.2);
});

test('each visible banner gets one escalating accent, including a frame crossing Havoc', () => {
  const { audio, splashes } = recordCues();
  for (const chains of [[1], [2], [3], [4, 5], [6], [7]]) {
    audio.updateRewards(chains.map(chain => ({ chain })), null);
    audio.context.currentTime += .6;
  }
  assert.deepEqual(splashes.map(x => x[0]), ['double', 'triple', 'havoc']);
  assert.ok(splashes[0][2] < splashes[1][2] && splashes[1][2] < splashes[2][2]);
  audio.updateRewards([2, 3, 4].map(chain => ({ chain })), null);
  assert.equal(splashes.length, 4);
  assert.equal(splashes.at(-1)[0], 'havoc');
});

test('table return stays aligned to the real tilt, and mute and stop discard queued rewards', () => {
  const { audio, splashes } = recordCues();
  const tip = { age: .015 };
  audio.updateRewards([{ chain: 1, ultimate: true }], null, 1.05);
  assert.equal(splashes.length, 0);
  audio.updateRewards([], tip, 1.05);
  assert.ok(Math.abs(1.05 / splashes[0][3] + tip.age - 1.05) < .001);
  tip.age = .35;
  audio.updateRewards([], tip, 1.05);
  audio.queueDiscovery();
  audio.queueReward({ tables: [{}] });
  audio.stop();
  audio.updateRewards([], tip, 1.05);
  audio.setMuted(true);
  audio.queueDiscovery();
  audio.queueReward({ tables: [{}] });
  const quietTip = { age: .02 };
  audio.updateRewards([{ chain: 3 }], quietTip, 1.05);
  audio.setMuted(false);
  audio.updateRewards([], quietTip, 1.05);
  assert.deepEqual(splashes.map(x => x[0]), ['tip']);
});

test('moving score reels get short quiet microbubbles with a chain cooldown and no reset sound', () => {
  const { audio, splashes } = recordCues();
  const reels = new ScoreReels();
  for (const [time, score] of [[0, 0], [.05, 4], [.095, 8], [.16, 16], [.4, 1024], [1, 0]]) {
    audio.context.currentTime = time;
    reels.set(score);
    audio.playScore(reels);
    reels.tick(.02);
  }
  assert.deepEqual(splashes.map(x => x[0]), ['score', 'score']);
  assert.ok(splashes.every(x => x[2] < .08 && x[1] < .6));
});

test('ordinary and Ultimate wave contacts displace water once per burst, unrelated impacts stay out', () => {
  for (const ultimate of [false, true]) {
    const { audio, splashes } = recordCues();
    const game = new PoolGame();
    const balls = [game.createBall(4, .5, 0), game.createBall(4, -.5, 0)];
    game.balls = balls;
    const view = {
      arena: getArena('classic'), jellyEffects: { recordImpact() {} }, havoc: { impact() {} },
      recordImpactPuff() {}, onWaveHit: strength => audio.playWaveHit(strength),
      rollStates: new Map(balls.map(ball => [ball.id, { ...ball, motion: newJellyMotion() }])),
    };
    const track = () => PoolView.prototype.trackMotion.call(view, balls);
    balls[0].reaction = 'surprise';
    balls[0].vx = 2;
    track();
    assert.equal(splashes.length, 0);
    const wave = game.createShockwave({ ...game.createBall(ultimate ? 4096 : 128, 0, 0), ultimate });
    game.shockwaves.push(wave);
    game.advanceShockwaves(.05);
    assert.equal(wave.pushed, 2);
    track();
    audio.context.currentTime = .2;
    track();
    assert.deepEqual(splashes.map(x => x[0]), ['waveHit']);
  }
});

test('growth follows a real scale change once and skips empty or fully expanded boards', () => {
  for (const mode of ['growing', 'empty', 'capped', 'muted']) {
    const { audio, splashes } = recordCues();
    const game = new PoolGame();
    if (mode === 'empty') game.balls = [];
    if (mode === 'capped') {
      game.ultimateCount = 500;
      game.radiusScale = game.ultimateRadiusTarget;
    }
    game.balls.unshift(game.createBall(2048, 0, 0), game.createBall(2048, 0, 0));
    game.merge(0, 1);
    audio.updateGrowth(game);
    assert.equal(splashes.length, 0);
    if (mode === 'muted') audio.setMuted(true);
    for (let i = 0; i < 40; i++) {
      game.advanceUltimateGrowth(1 / 60);
      audio.updateGrowth(game);
      if (i === 6) audio.setMuted(false);
    }
    assert.deepEqual(splashes.map(x => x[0]), mode === 'growing' ? ['growth'] : []);
  }
});

test('all ten WAVs contain every selected cut', () => {
  const durations = {};
  for (const [clip, url] of Object.entries(recordings)) {
    const wav = readFileSync(url);
    assert.equal(wav.toString('ascii', 8, 12), 'WAVE');
    const format = wav.indexOf('fmt ') + 8;
    const byteRate = wav.readUInt32LE(format + 8);
    durations[clip] = wav.readUInt32LE(wav.indexOf('data') + 4) / byteRate;
  }
  assert.equal(Object.keys(durations).length, 10);
  for (const { clip, cuts } of Object.values(cues)) {
    for (const [start, end] of cuts) assert.ok(start >= 0 && end > start && end <= durations[clip]);
  }
});

test('warning waits for occupation, intensifies once and clears only after real relief', () => {
  const { audio, splashes } = recordCues();
  function tick(danger, dt) {
    audio.context.currentTime += dt;
    audio.updateVortex({ active: false, danger }, danger > 0, dt);
  }
  tick(.38, .08);
  tick(0, .3);
  assert.equal(splashes.length, 0);
  tick(.41, .2);
  tick(0, .08);
  tick(.42, 4);
  tick(.96, 1);
  tick(.96, 30);
  assert.deepEqual(splashes.map(x => x[0]), ['danger', 'danger']);
  assert.ok(splashes[1][2] > splashes[0][2] && splashes[1][3] < splashes[0][3]);
  tick(0, .2);
  tick(0, 3);
  assert.equal(splashes.at(-1)[0], 'relief');
  tick(.88, 1);
  audio.stop();
  tick(0, 2);
  assert.equal(splashes.at(-1)[0], 'danger');
});

test('loss follows the drain schedule and iris even with reduced motion, and never plays relief', () => {
  for (const reduced of [false, true]) {
    const { audio, splashes } = recordCues();
    const entries = drainSchedule(Array.from({ length: 20 }, (_, id) => ({
      id, value: 4, x: id / 5, z: 0, radius: .36 + id * .04,
    })), 0);
    audio.updateVortex({ active: false, danger: 1 }, true, .3);
    const speed = reduced ? 3.5 : 1;
    for (let frame = 0; frame < 200; frame++) {
      audio.context.currentTime = frame / 60;
      audio.updateVortex({ active: true, entries, age: Math.min(lossDuration, frame * speed / 60), reduced }, false, 1/60);
    }
    const slurps = splashes.filter(x => x[0] === 'slurp');
    assert.ok(slurps.length >= 2 && slurps.length <= (reduced ? 4 : 10));
    assert.ok(slurps[0][3] > slurps.at(-1)[3]);
    assert.ok(slurps.every((x, i) => !i || x[1] - slurps[i - 1][1] >= .112));
    assert.ok(Math.abs(slurps[0][1] - (entries[0].start + entries[0].duration * .8) / speed) < .017);
    assert.deepEqual(splashes.filter(x => x[0] !== 'slurp').map(x => x[0]), ['danger', 'vortex', 'plop']);
    assert.ok(Math.abs(splashes.at(-1)[1] - 2.60 / speed) < .017);
    audio.playLossPanel();
    audio.stop();
    audio.playAgain();
    audio.updateShooter({ id: 1 }, 0, false);
    assert.deepEqual(splashes.slice(-2).map(x => x[0]), ['sad', 'restart']);
  }
});

test('muting during loss prevents stale playback on return', () => {
  const { audio, splashes } = recordCues();
  const loss = { active: true, entries: [], age: .1 };
  audio.updateVortex(loss, false, .1);
  audio.setMuted(true);
  loss.age = lossDuration;
  audio.updateVortex(loss, false, .1);
  audio.playLossPanel();
  audio.playAgain();
  audio.setMuted(false);
  audio.updateVortex(loss, false, .1);
  assert.deepEqual(splashes.map(x => x[0]), ['vortex']);
});

test('a targeted blob shivers silently', () => {
  const { audio, splashes } = recordCues();
  assert.equal('shiver' in cues, false);
  audio.playReaction('shiver', 1);
  audio.playReaction('shiver', 2);
  assert.equal(splashes.length, 0);
});

test('shooters and ghosts announce only fresh appearances, never Wild reveals', () => {
  const { audio, splashes } = recordCues();
  const shooter = { id: 1 };
  audio.updateShooter(shooter, 0, false);
  audio.updateShooter(shooter, 0, false);
  audio.context.currentTime = .3;
  audio.updateShooter({ ghost: true }, 1, false);
  audio.updateShooter(null, 1, false);
  audio.context.currentTime = .8;
  audio.updateShooter({ ghost: true }, 1, false);
  audio.updateShooter({ ghost: true }, 2, false);
  audio.updateShooter({ ghost: true }, 3, false);
  audio.context.currentTime = 1.4;
  audio.updateShooter({ id: 4 }, 3, true);
  assert.deepEqual(splashes.map(x => x[0]), ['spawn', 'ghost', 'ghost']);
});

test('only a swept near miss flinches and sounds, with a cooldown for crowded play', () => {
  const { audio, splashes } = recordCues();
  function pass(x) {
    const balls = [{ id: 1, x: 0, z: 0, radius: .36 }, { id: 2, x, z: .075, radius: .36 }];
    const rollStates = new Map(balls.map(ball => [ball.id, {
      x: ball.x, z: ball.id === 1 ? 0 : -.075, motion: newJellyMotion(),
    }]));
    PoolView.prototype.detectNearMisses.call({ rollStates, onReaction: kind => audio.playReaction(kind) }, balls);
    return rollStates.get(1).motion.flinch;
  }
  assert.equal(pass(.7), 0);
  assert.equal(pass(1.3), 0);
  assert.equal(splashes.length, 0);
  assert.ok(pass(.86) > 0);
  pass(.86);
  assert.equal(splashes.length, 1);
  audio.context.currentTime = .6;
  pass(.86);
  assert.deepEqual(splashes.map(x => x[0]), ['nearMiss', 'nearMiss']);
});

test('actual overlapping rings share a rumble and Ultimate keeps its own explosion', () => {
  const { audio, splashes } = recordCues();
  const ring = { value: 128, shockwave: { duration: .47 } };
  const rumbles = () => splashes.filter(x => x[0] === 'rumble');
  audio.playMerges([{ value: 128 }]);
  assert.equal(rumbles().length, 0);
  audio.playMerges([{ value: 32, shockwave: { duration: .36 } }, ring]);
  audio.context.currentTime = .20;
  audio.playMerges([ring]);
  assert.equal(rumbles().length, 1);
  assert.equal(rumbles()[0][3], .50 / .47);
  audio.context.currentTime = .6;
  audio.playMerges([ring, { value: 4096, ultimate: true, shockwave: { ultimate: true } }]);
  assert.equal(rumbles().length, 1);
});

test('lettering cues follow visible travel and arrival, skipping a cancelled gain', () => {
  const { audio, splashes } = recordCues();
  const view = { styleShown: 3, viewWidth: 350, gaugeSocket: { dialBottom: 46 },
    onPressure: (kind, charge) => audio.playPressure(kind, charge) };
  const fly = charge => ({ charge, age: 0, x: 25, y: 200, node: { style: {}, children: [], remove() {} } });
  const tick = (charge, dt) => PoolView.prototype.updateStyleFlights.call(view, { charge }, dt);
  view.styleFlights = [fly(4)];
  tick(4, .14);
  assert.equal(splashes.length, 0);
  tick(4, .09);
  tick(4, .41);
  assert.deepEqual(splashes.map(x => x[0]), ['flight']);
  tick(4, .07);
  view.styleFlights.push(fly(5));
  tick(5, .25);
  tick(5, .46);
  tick(5, .08);
  assert.deepEqual(splashes.map(x => x[0]), ['flight', 'gulp', 'flight', 'gulp', 'lift', 'lift', 'lift']);
  assert.equal(splashes[0][2], .055);
  assert.ok(splashes[3][3] > splashes[1][3]);
  view.styleShown = 2;
  view.styleFlights.push(fly(3));
  tick(3, .22);
  tick(1, .49);
  assert.equal(splashes.length, 8);
});

test('one natural double glug rises through five levels and falls lower for a loss', () => {
  const { audio, splashes } = recordCues();
  for (let level = 1; level <= 5; level++) audio.playPressure('gulp', level);
  audio.context.currentTime = 3;
  audio.playPressure('drain', 4);
  assert.equal(cues.gulp, cues.drain);
  assert.deepEqual(cues.gulp.cuts, [[0, .419]]);
  const glugs = splashes.filter(x => x[0] !== 'lift');
  assert.deepEqual(glugs.map(x => x[2]), [.21, .24, .27, .30, .335, .205]);
  assert.deepEqual(glugs.map(x => x[3]), [.87, .976, 1.095, 1.23, 1.38, .70]);
  const lift = splashes.filter(x => x[0] === 'lift');
  assert.deepEqual(lift.map(x => Math.round(12 * Math.log2(x[3]))), [0, 4, 9]);
  assert.ok(lift[2][2] > lift[0][2]);
  lift.forEach((x, i) => assert.ok(Math.abs(x[1] - glugs[4][1] - .24 - i * .11) < 1e-6));
  for (let i = 1; i < 5; i++) {
    assert.ok(splashes[i][1] > splashes[i - 1][1] + .32 / splashes[i - 1][3]);
  }
});

test('one comet and bloom follow both transfer speeds, interrupted flights never bloom', () => {
  for (const quick of [false, true]) {
    const { audio, splashes } = recordCues();
    const game = { phase: 'ready', wildBall: {} };
    const clock = new TransferClock();
    const tick = dt => { clock.update(game, dt, quick); audio.updateTransfer(clock); };
    tick(0);
    tick(.16);
    assert.deepEqual(splashes.map(x => x[0]), ['comet']);
    tick(quick ? .11 : transferTiming.arrival - .16);
    tick(.05);
    assert.deepEqual(splashes.map(x => x[0]), ['comet', 'bloom']);
    game.wildBall = {};
    tick(0);
    tick(.15);
    game.phase = 'moving';
    tick(.15);
    tick(2);
    assert.equal(splashes.length, 3);
  }
});

test('a real one-level pressure loss drains once, unlike a delayed Wild discharge or a reset', () => {
  const { audio, splashes } = recordCues();
  const view = { styleShown: 4, styleFlights: [],
    onPressure: (kind, charge) => audio.playPressure(kind, charge) };
  const tick = charge => PoolView.prototype.updateStyleFlights.call(view, { charge }, .016);
  tick(4);
  tick(3);
  tick(3);
  tick(5);
  view.styleShown = 3;
  tick(2);
  view.previousPressure = view.styleShown = 0;
  tick(0);
  assert.deepEqual(splashes.map(x => x[0]), ['drain']);
});

test('steam uses one sustained pair of voices, follows vent power and stops when the meter cools', () => {
  const audio = new MergeAudio();
  audio.buffers.set('pipes', {});
  const sources = [];
  audio.context = {
    state: 'running', currentTime: 0,
    createBufferSource() {
      const source = { connect: gain => gain, start() {}, stop() { this.stopped = true; }, disconnect() {} };
      sources.push(source);
      return source;
    },
    createGain: () => ({ connect() {}, disconnect() {}, gain: {
      setTargetAtTime(target, time, smoothing) { this.target = target; this.smoothing = smoothing; },
    } }),
  };
  const steam = (steam, hot) => audio.updateSteam({ steam, hot, boiling: 1 });
  steam(0, 0);
  assert.equal(sources.length, 1);
  assert.ok(audio.pipes.has('pipe')&&!audio.pipes.has('hiss'));
  steam(.2, 0);
  const pipe = audio.pipes.get('pipe').level, hiss = audio.pipes.get('hiss').level;
  const low = pipe.target, quiet = hiss.target;
  assert.ok(Math.abs(20 * Math.log10(low / .042) + 5) < .01);
  const softer = 10 ** (-4.5 / 20);
  assert.ok(Math.abs(20 * Math.log10(quiet / (.2 * .072)) + 9.5) < .01);
  steam(.83, 0);
  assert.ok(hiss.target > quiet && pipe.target === low);
  assert.ok(Math.abs(hiss.target - .105 * softer) < .001);
  assert.equal(hiss.smoothing, .020);
  assert.equal(pipe.smoothing, .035);
  const puff = hiss.target;
  steam(.83, 1);
  assert.ok(hiss.target > puff && pipe.target > low);
  assert.ok(Math.abs(hiss.target - .16 * softer) < .001);
  assert.ok(Math.abs(20 * Math.log10(pipe.target / .086) + 5) < .01);
  steam(1.38, 1);
  assert.ok(hiss.target > .20 * softer && hiss.target <= .21 * softer);
  steam(.2, 0);
  assert.equal(hiss.target, quiet);
  steam(0,0);
  assert.equal(hiss.target,0);assert.equal(pipe.target,low);
  assert.equal(sources.length,2);
  steam(.83,0);assert.ok(hiss.target>0);
  assert.equal(sources.length, 2);
  assert.ok(sources.every(node => node.loop && node.loopEnd > node.loopStart));
  audio.updateSteam(null);
  assert.ok(sources.every(node => node.stopped));
  for (const source of sources) source.onended();
  assert.equal(audio.active.size, 0);
  steam(1, 1);
  audio.setMuted(true);
  steam(1, 1);
  assert.equal(sources.length, 4);
  assert.equal(audio.pipes.size, 0);
  assert.ok(sources.every(node => node.stopped));
});

test('visible steam survives drain and Wild recoil but never a reset or game over', () => {
  const frames = [];
  const view = {
    styleTime: 0, styleAura: [], transfer: { clock: {} },
    updateStyleFlights() {}, gauge: { draw: () => ({ steam: .6 }) },
    onSteam: state => frames.push(state?.steam ?? 0),
  };
  for (const charge of [4, 3, 5, 2, 0, 5]) {
    view.styleShown = charge;
    PoolView.prototype.updateStyle.call(view, { charge, phase: frames.length === 5 ? 'gameover' : 'ready' }, .016);
  }
  assert.deepEqual(frames, [.6, .6, .6, .6, 0, 0]);
});

test('only the merge using the discharged Wild launch ID gets a suction burst', () => {
  const { audio, splashes } = recordCues();
  audio.playMerges([1, 2, 3].map(id => ({ value: 4, sources: [{ id }, { id: id + 20 }] })), 22);
  assert.equal(splashes.filter(x => x[0] === 'suction').length, 1);
  audio.setMuted(true);
  const before = splashes.length;
  audio.playReaction('nearMiss');
  audio.updateShooter({ ghost: true }, 1, false);
  audio.playPressure('gulp', 5);
  audio.updateTransfer({ seen: {}, active: true, age: .21 });
  audio.playMerges([{ value: 4, sources: [{ id: 22 }] }], 22);
  assert.equal(splashes.length, before);
});

test('cancellation stops actual pressure, shortened transfer and pending reward nodes', () => {
  const audio = new MergeAudio();
  const nodes = [];
  audio.buffers.set('liquid', {});
  audio.buffers.set('pipes', {});
  audio.buffers.set('vortex', {});
  audio.buffers.set('rewards', {});
  audio.context = {
    currentTime: 0, state: 'running',
    createBufferSource() {
      const source = { connect: gain => gain, playbackRate: {},
        start(time, offset, duration) { this.time = time; this.duration = duration; },
        stop(time) { this.stopAt = time ?? 0; } };
      nodes.push(source);
      return source;
    },
    createGain: () => ({ connect() {}, gain: {
      setValueAtTime() {}, linearRampToValueAtTime() {}, cancelAndHoldAtTime() {},
    } }),
  };
  audio.playPressure('flight', 5);
  for (let i = 1; i <= 5; i++) audio.playPressure('gulp', i);
  const gulps = nodes.slice(1, 6);
  assert.ok(gulps.every(node => node.stopAt == null));
  for (let i = 1; i < gulps.length; i++) {
    assert.ok(gulps[i].time - gulps[i - 1].time > .17);
    assert.ok(gulps[i].playbackRate.value > gulps[i - 1].playbackRate.value);
  }
  audio.context.currentTime = .02;
  audio.playPressure('cancel');
  assert.equal(nodes.length, 9);
  assert.ok(nodes.every(n => n.stopAt <= .03));
  const clock = { active: true, quick: true, seen: {}, age: .22 };
  audio.updateTransfer(clock);
  assert.ok(nodes.at(-1).duration < .3);
  audio.context.currentTime = .08;
  audio.playLaunch(.9);
  assert.ok(nodes.at(-1).stopAt <= .09);
  audio.updateTransfer({ ...clock, age: transferTiming.end, active: false });
  assert.equal(nodes.length, 10);
  const notice = { fromLevel: 1, level: 1, tables: [] };
  audio.queueDiscovery();
  audio.queueReward(notice);
  audio.updateRewards([], null);
  const [discovery, achievement] = nodes.slice(-2);
  notice.tables.push({});notice.level=2;
  audio.queueDiscovery();
  audio.queueReward(notice);
  audio.updateRewards([], null);
  const promotion = nodes.at(-1);
  assert.equal(nodes.length, 13);
  assert.equal(achievement.stopAt, 0);
  assert.equal(promotion.time, achievement.time);
  assert.ok(discovery.stopAt == null && promotion.time - discovery.time > .45);
  audio.context.currentTime = 1.12;
  audio.queueDiscovery();
  audio.updateRewards([], null);
  assert.equal(nodes.at(-1), promotion, 'a sounding level reward keeps its space after the burst window');
  for (const interrupt of [
    () => audio.playLaunch(1),
    () => audio.playMerges([{ value: 4, sources: [{ id: 8 }] }], 8),
    () => audio.updateVortex({ active: true, entries: [], age: .02 }, false, .02),
  ]) {
    audio.playPressure('gulp', 5);
    const lift = nodes.slice(-3);
    assert.ok(lift.every(node => node.time > audio.context.currentTime && node.stopAt == null));
    interrupt();
    assert.ok(lift.every(node => node.stopAt === 0));
  }
  audio.playReaction('nearMiss');
  assert.equal(discovery.stopAt, audio.context.currentTime + .009);
  assert.equal(promotion.stopAt, audio.context.currentTime + .009);
  audio.stop();
  assert.equal(nodes.at(-1).stopAt, 0);
  assert.equal(audio.active.size, 0);
  assert.equal(audio.liquid.size, 0);
});

test('only Ultimate adds the stereo surge and it keeps the rising chain lead', () => {
  const { audio, splashes, leads } = recordCues();
  audio.buffers.set('surge', {});
  audio.playMerges([{ value: 2048, chain: 4 }, { value: 4096, chain: 5, ultimate: true }]);
  assert.deepEqual(splashes.map(([kind]) => kind), ['wave', 'swash', 'wobble', 'ultimate', 'surge']);
  assert.ok(leads[1][3] > leads[0][3]);
  assert.equal(splashes.at(-1)[1], leads[1][1]);
  const wav = readFileSync(recordings.surge);
  assert.equal(wav.readUInt16LE(22), 2);
  const rate = wav.readUInt32LE(24);
  const samples = wav.subarray(wav.indexOf('data') + 8);
  const monoEnergy = (from, to) => {
    let sum = 0;
    for (let i = Math.round(from * rate); i < Math.round(to * rate); i++) {
      const mono = (samples.readInt16LE(4 * i) + samples.readInt16LE(4 * i + 2)) / 65536;
      sum += mono * mono;
    }
    return sum / ((to - from) * rate);
  };
  const burst = monoEnergy(0, .35);
  const tails = monoEnergy(1, 2);
  const bloop = monoEnergy(2.54, 2.80);
  assert.ok(burst > tails && tails > bloop && bloop > .0001);
  assert.ok(monoEnergy(2.38, 2.50) < bloop / 4);
});

test('release waits for first decode, unrelated failures stay silent and mute cancels active clips', async () => {
  const storage = new Map(), nodes = [];
  globalThis.window = {
    localStorage: { getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value) },
    async fetch(url) {
      if (url === recordings.roll) throw Error('unavailable');
      return { ok: true, arrayBuffer: async () => url };
    },
    AudioContext: class {
      currentTime = 0;
      state = 'suspended';
      async resume() { this.state = 'running'; }
      async decodeAudioData(url) {
        if (url === recordings.hit) throw Error('invalid recording');
        return { url };
      }
      createDynamicsCompressor() { return { threshold: {}, connect() {} }; }
      createGain() {
        return {
          gain: { setValueAtTime() {}, linearRampToValueAtTime() {} },
          connect: next => next, disconnect() {},
        };
      }
      createBufferSource() {
        const node = {
          playbackRate: {}, connect: gain => gain, disconnect() {},
          start(time, offset, duration) { this.startAt = [time, offset, duration]; },
          stop() { this.stopped = true; },
        };
        nodes.push(node);
        return node;
      }
    },
  };
  try {
    const audio = new MergeAudio();
    audio.unlock();
    audio.playLaunch(1);
    assert.equal(nodes.length, 0);
    await audio.ready;
    assert.equal(nodes.length, 1);
    assert.equal(nodes[0].buffer.url, recordings.launch);
    assert.ok(nodes[0].startAt[1] > 0 && nodes[0].startAt[2] > 0);
    audio.context.currentTime = .2;
    audio.updateRoll([{ vx: 10, vz: 0 }]);
    audio.playImpact(.8);
    assert.equal(nodes.length, 1);
    audio.playMerges([{ value: 4, chain: 1 }, { value: 16, chain: 2 }]);
    assert.equal(nodes.length, 3);
    assert.equal(nodes[1].buffer, nodes[2].buffer);
    assert.equal(nodes[1].startAt[1], nodes[2].startAt[1]);
    assert.ok(nodes[2].playbackRate.value > nodes[1].playbackRate.value);
    nodes[0].onended();
    assert.equal(audio.active.size, 2);
    audio.playMerges([{ value: 4096, chain: 3, ultimate: true }]);
    assert.equal(nodes.at(-1).buffer.url, recordings.surge);
    assert.equal(nodes.at(-1).startAt[2], 2.86);
    audio.setMuted(true);
    assert.ok(nodes.slice(1).every(node => node.stopped));
    assert.equal(audio.active.size, 0);
    assert.equal(new MergeAudio().muted, true);
    audio.setMuted(false);
    const fresh = new MergeAudio();
    assert.equal(fresh.muted, false);
    fresh.unlock();
    fresh.playLaunch(.9);
    fresh.stop();
    await fresh.ready;
    assert.equal(nodes.length, 5, 'restart cancelled the pending launch');
    const menu = new MergeAudio();
    await menu.playMenu('open');
    assert.equal(nodes.length, 6);
    assert.equal(nodes.at(-1).buffer.url, recordings.details);
    assert.equal(nodes.at(-1).startAt[1], cues.open.cuts[0][0]);
    menu.playMenu('preview');
    assert.ok(nodes.at(-2).stopped);
    menu.stop();
    menu.playMenu('switch');
    menu.updateShooter({ id: 1 }, 0, false);
    assert.equal(nodes.length, 8);
    assert.equal(nodes.at(-1).startAt[1], cues.switch.cuts[0][0]);
    const quick = new MergeAudio();
    quick.playMenu('open');
    await quick.playMenu('close');
    assert.equal(nodes.length, 9);
    assert.equal(nodes.at(-1).startAt[1], cues.close.cuts[0][0]);
    const stopped = new MergeAudio();
    const opening = stopped.playMenu('open');
    stopped.setMuted(true);
    stopped.playMenu('tap');
    await opening;
    assert.equal(nodes.length, 9);
    stopped.setMuted(false);
    const resumed = new MergeAudio();
    const closing = resumed.playMenu('close');
    resumed.playLaunch(.6);
    await Promise.all([closing, resumed.ready]);
    assert.equal(nodes.length, 10);
    assert.equal(nodes.at(-1).buffer.url, recordings.launch);
  } finally {
    delete globalThis.window;
  }
});
