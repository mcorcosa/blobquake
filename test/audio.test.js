import test from 'node:test';
import assert from 'node:assert/strict';
import { MergeAudio } from '../src/audio.js';

function recordCues(currentTime = 0) {
  const audio = new MergeAudio();
  const splashes = [];
  audio.context = { state: 'running', currentTime };
  audio.splash = (...parameters) => splashes.push(parameters);
  return { audio, splashes };
}

test('one distinct bloom per merge, rising even if the next tier drops', () => {
  const { audio, splashes } = recordCues();
  audio.playMerges([{ value: 32, chain: 1 }, { value: 4, chain: 2 }]);
  audio.context.currentTime = .2;
  audio.playMerges([{ value: 4, chain: 3 }]);
  assert.deepEqual(splashes.map(([kind]) => kind), ['wave', 'merge', 'merge']);
  assert.ok(splashes[0][1] < splashes[1][1] && splashes[1][1] < splashes[2][1]);
  assert.ok(splashes[0][3] < splashes[1][3] && splashes[1][3] < splashes[2][3]);
  audio.context.currentTime = 1;
  audio.playMerges([{ value: 4, chain: 1 }]);
  assert.equal(splashes[3][3], splashes[0][3]);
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
  assert.equal(splashes.length, 1);
});

test('larger merges swell gently and Ultimate has its own sound', () => {
  const { audio, splashes } = recordCues(10);
  for (const value of [4, 32, 128, 4096]) {
    audio.playMerges([{ value, ultimate: value === 4096 }]);
    audio.context.currentTime += .025;
  }
  assert.deepEqual(splashes.map(([kind]) => kind), ['merge', 'wave', 'wave', 'ultimate']);
  const volumes = splashes.map(([, , volume]) => volume);
  assert.ok(volumes.every((v, i) => i === 0 || v > volumes[i - 1]));
  assert.ok(volumes.reduce((a, b) => a + b) * .52 < 1);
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
  const { audio, splashes } = recordCues(10);
  audio.playMerges(Array.from({ length: 20 }, (_, i) => ({ value: 4, chain: i + 1 })));
  assert.equal(splashes.length, 4);
  assert.equal(new Set(splashes.map(([, start]) => start)).size, splashes.length);
  assert.ok(splashes.every(([, start]) => start <= 10.22));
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

test('splash voices reuse bounded PCM with rounded attacks and stop on persistent mute', () => {
  const storage = new Map();
  globalThis.window = { localStorage: { getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value) } };
  try {
    const audio = new MergeAudio();
    const nodes = [];
    audio.context = {
      state: 'running', currentTime: 0,
      createBuffer(channels, size, rate) {
        assert.equal(channels, 1);
        assert.equal(rate, 24000);
        const samples = new Float32Array(size);
        return { getChannelData: () => samples };
      },
      createBufferSource() {
        const node = {
          playbackRate: {}, connect: gain => gain, disconnect() {},
          start() {}, stop() { this.stopped = true; },
        };
        nodes.push(node);
        return node;
      },
      createGain: () => ({ gain: {}, connect() {}, disconnect() {} }),
    };
    for (const kind of ['roll', 'roll', 'launch', 'hit', 'bank', 'merge', 'wave', 'ultimate']) {
      audio.splash(kind, 0, .1, 1);
    }
    audio.splash('roll', 0, .1, 1, 1);
    audio.splash('roll', 0, .1, 1, 2);
    assert.equal(audio.buffers.size, 9);
    assert.equal(new Set([nodes[0], nodes[8], nodes[9]].map(node => node.buffer.getChannelData(0).length)).size, 3);
    assert.equal(nodes[0].buffer, nodes[1].buffer);
    assert.equal(nodes[0].playbackRate.value, 1);
    for (const buffer of audio.buffers.values()) {
      const pcm = buffer.getChannelData(0);
      assert.ok(pcm.every(x => Math.abs(x) <= 1) && pcm.some(x => Math.abs(x) > .5));
      assert.ok(pcm[0] === 0 && Math.abs(pcm.at(-1)) < .001);
      assert.ok(pcm.subarray(0, 24).every(x => Math.abs(x) < .02), 'soft first millisecond');
      // Two cascaded 2 kHz high-passes distinguish clear water detail
      // from both the original scratchy splash and the muted revision.
      const k = 1 - Math.exp(-2 * Math.PI * 2000 / 24000);
      let energy = 0, highs = 0, low = 0, mid = 0;
      for (const x of pcm) {
        low += k * (x - low);
        mid += k * (x - low - mid);
        energy += x * x;
        highs += (x - low - mid) ** 2;
      }
      const trebleDb = 10 * Math.log10(highs / energy);
      assert.ok(trebleDb > -27 && trebleDb < -17, 'relative treble ' + trebleDb + ' dB');
    }
    nodes[0].onended();
    assert.equal(audio.active.size, 9);
    audio.setMuted(true);
    assert.ok(nodes.slice(1).every(node => node.stopped));
    assert.equal(audio.active.size, 0);
    assert.equal(new MergeAudio().muted, true);
    audio.setMuted(false);
    assert.equal(new MergeAudio().muted, false);
  } finally {
    delete globalThis.window;
  }
});
