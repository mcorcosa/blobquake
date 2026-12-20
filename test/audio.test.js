import test from 'node:test';
import assert from 'node:assert/strict';
import { MergeAudio } from '../src/audio.js';

test('one layered chime per merge is staggered during a chain and respects mute', () => {
  const audio = new MergeAudio();
  const tones = [];
  audio.context = { state: 'running', currentTime: 10 };
  audio.tone = (...parameters) => tones.push(parameters);
  audio.playMerges([{ value: 4, chain: 1 }, { value: 4, chain: 2 }]);
  assert.equal(tones.length, 5, 'both merge chimes plus one short second-chain accent');
  assert.equal(tones[0][0], 'triangle');
  assert.equal(tones[1][0], 'sine');
  assert.ok(tones[2][1] > tones[0][1], 'even a same-tier chain climbs in pitch');
  assert.ok(Math.abs((tones[2][3] - tones[0][3]) - 0.065) < 1e-8);
  assert.ok(tones.reduce((sum, tone) => sum + tone[5], 0) < 1);
  audio.setMuted(true);
  audio.playMerges([{ value: 16 }]);
  assert.equal(tones.length, 5);
  assert.equal(audio.nextStart, 0);
  audio.setMuted(false);
  audio.context.state = 'suspended';
  audio.playMerges([{ value: 16 }]);
  assert.equal(tones.length, 5);
});

test('ordinary impacts use a quiet debounced pop and wave mergers a deeper boom', () => {
  const audio = new MergeAudio();
  const tones = [];
  audio.context = { state: 'running', currentTime: 0 };
  audio.tone = (...parameters) => tones.push(parameters);
  audio.playImpact(.8);
  audio.playImpact(.9);
  assert.equal(tones.length, 2);
  assert.ok(tones[0][1] > tones[0][2]);
  audio.context.currentTime = .12;
  audio.playMerges([{ value: 32 }]);
  assert.ok(tones[4][2] < tones[0][2] && tones[4][4] > tones[0][4] && tones[4][5] > tones[0][5]);
  audio.playImpact(1);
  assert.equal(tones.length, 5);
  audio.setMuted(true);
  audio.playImpact(1);
  assert.equal(tones.length, 5);
});

test('a later low-tier merge in the same wave chain still climbs melodically across frames', () => {
  const audio = new MergeAudio();
  const tones = [];
  audio.context = { state: 'running', currentTime: 0 };
  audio.tone = (...parameters) => tones.push(parameters);
  audio.playMerges([{ value: 32, chain: 1 }]);
  audio.context.currentTime = .2;
  audio.playMerges([{ value: 4, chain: 2 }]);
  assert.ok(tones[3][2] > tones[0][2]);
  audio.context.currentTime = 1;
  audio.playMerges([{ value: 4, chain: 1 }]);
  assert.equal(tones[6][2], 420);
});

test('large tiers add impact and harmonic layers while bounding overlapping chain gain', () => {
  const audio = new MergeAudio();
  audio.context = { state: 'running', currentTime: 10 };
  const tones = [];
  audio.tone = (...parameters) => tones.push(parameters);
  for (const value of [4, 32, 128, 4096]) audio.playMerges([{ value }]);
  assert.equal(tones.length, 2 + 3 + 4 + 4);
  assert.ok(tones[4][1] > tones[4][2], 'medium-tier downward impact');
  assert.ok(tones[8][1] > tones[6][1], 'large-tier upper harmonic');
  const peakBound = Math.max(...tones.map(tone => {
    const time = tone[3];
    return tones.filter(other => other[3] <= time && time < other[3] + other[4])
      .reduce((sum, other) => sum + other[5], 0);
  }));
  assert.ok(peakBound * 0.65 < 1);
});

test('ultimate merge schedules a distinct bounded six-tone boom', () => {
  const audio = new MergeAudio();
  audio.context = { state: 'running', currentTime: 0 };
  const tones = [];
  audio.tone = (...parameters) => tones.push(parameters);
  audio.playMerges([{ value: 4096, ultimate: true }]);
  assert.equal(tones.length, 6);
  assert.ok(tones[0][1] > tones[0][2]);
  assert.ok(tones.reduce((sum, tone) => sum + tone[5], 0) * .65 < 1);
});

test('launch has a power-sensitive snap; banks have a distinct debounced higher impact and respect mute',()=>{
  const audio=new MergeAudio(),tones=[];
  audio.context={state:'running',currentTime:0};audio.tone=(...args)=>tones.push(args);
  audio.playLaunch(.2);audio.playLaunch(.9);
  assert.equal(tones.length,4);assert.ok(tones[2][2]>tones[0][2]&&tones[2][5]>tones[0][5]);
  audio.playImpact(.7,false);audio.playImpact(.9,true);
  assert.equal(tones.length,6);
  audio.context.currentTime=.2;audio.playImpact(.7,true);
  assert.equal(tones.length,8);assert.ok(tones[7][1]>tones[5][1]);
  audio.setMuted(true);audio.playLaunch(1);audio.playImpact(1,true);
  assert.equal(tones.length,8);
});

test('very long chains cap scheduled start lag and active oscillator count', () => {
  const audio = new MergeAudio();
  audio.context = { state: 'running', currentTime: 10 };
  const tones = [];
  audio.tone = (...parameters) => tones.push(parameters);
  audio.playMerges(Array.from({ length: 20 }, (_, i) => ({ value: 4, chain: i + 1 })));
  assert.ok(tones.every(tone => tone[3] <= 10.245 + 1e-8));
  const real = new MergeAudio();
  real.context = { createOscillator() { throw Error('voice cap exceeded'); } };
  for (let i = 0; i < 28; i++) real.active.add({ stop() {} });
  real.tone('sine', 400, 800, 0, .1, .1);
  assert.equal(real.active.size, 28);
  real.stop();
  assert.equal(real.active.size, 0);
});
