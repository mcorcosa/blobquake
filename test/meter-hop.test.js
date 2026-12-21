import test from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera } from 'three';
import { arenas } from '../src/arenas.js';
import { fitPoolCamera, gaugeAnchor } from '../src/presentation.js';
import { createPressureMotion } from '../src/style-gauge.js';
import { fitMeterPose, fitTwinElbows, pipeTransform } from '../src/twin-elbows.js';

test('idle hops stay subtle and increasingly frequent with pressure, well below a gain', () => {
  const strengths = [.045, .075, .115, .19, .30, .41];
  let lastCount = 0, lastPeak = 0;
  for (let level = 0; level <= 5; level++) {
    const sample = createPressureMotion();
    const frames = Array.from({ length: 1800 }, (_, i) => sample(level, i / 30)).slice(30);
    const pause = 4.5 - .6 * level;
    const first = frames.find(f => f.pose.y !== 0).time - (level ? .9 : 0);
    assert.ok(first > pause * .9 && first < pause * 1.12);
    const peaks = frames.filter(({ pose }, i) => i && i + 1 < frames.length &&
      pose.y < 0 && pose.y < frames[i - 1].pose.y && pose.y <= frames[i + 1].pose.y);
    const hops = peaks.filter((_, i) => !(i % 2));
    const peak = Math.max(...hops.map(f => -f.pose.y));
    assert.ok(peak > lastPeak && hops.length > lastCount, 'amplitude and frequency rise together');
    assert.ok(peak < 3.5, 'even a full idle hop is less than half the gain');
    for (const [i, hop] of hops.entries()) {
      const ratio = -hop.pose.y / 7.7;
      assert.ok(Math.abs(ratio / strengths[level] - 1) < .1);
      assert.ok(Math.abs(hop.pose.flick) < .16 * ratio && Math.abs(hop.pose.flick) > .13 * ratio);
      if (i) assert.ok(hop.pose.tilt * hops[i-1].pose.tilt < 0);
      const rebound = peaks[2*i + 1];
      if (rebound) assert.ok(-rebound.pose.y < -.15 * hop.pose.y);
    }
    lastPeak = peak;
    lastCount = hops.length;
    assert.ok(frames.every(f => f.pose.lines === 0 && f.impact === 0));
    const intervals = hops.slice(1).map((hop,i) => Math.round((hop.time - hops[i].time) * 10));
    assert.ok(new Set(intervals).size > 3);
  }
});

test('a drain during a hop keeps its pose and waits before idling again', () => {
  const sample = createPressureMotion();
  sample(3, 0);
  sample(3, 4);
  const before = sample(3, 4.25);
  assert.ok(before.pose.y < 0);
  assert.deepEqual(sample(2, 4.25).pose, before.pose);
  for (let t = 5; t < 8.3; t += .05) assert.equal(sample(2, t).pose.y, 0);
  sample(2, 8.4);
  assert.ok(sample(2, 8.65).pose.y < 0);
});

test('gain winds back, springs past the tick, lands twice and settles even when retriggered midair', () => {
  const sample = createPressureMotion();
  sample(0, 0);
  sample(1, 0);
  assert.ok(sample(1, .08).needle < -.15);
  const firstPeak = sample(1, .32);
  assert.ok(firstPeak.pose.y < -7 && firstPeak.pose.lines > .8);
  assert.ok(sample(1, .4).needle > 1.2);
  const before = sample(1, .43);
  const chain = sample(4, .43);
  assert.deepEqual(chain.pose, before.pose);
  assert.ok(sample(4, .52).pose.y > 5);
  assert.ok(sample(4, .75).pose.y < firstPeak.pose.y);
  assert.ok(sample(4, .97).pose.y > 3);
  assert.ok(sample(4, 1.1).pose.y < -3);
  assert.ok(sample(4, 1.23).pose.y > 0);
  const settled = sample(4, 1.42);
  assert.equal(settled.pose.y, 0);
  assert.ok(Math.abs(settled.needle - 4) < .07);
});

test('meter clears the strip and rail while both flexible tubes stay attached on all eight tables', () => {
  const camera = new PerspectiveCamera();
  const sample = createPressureMotion();
  const poses = Array.from({ length: 105 }, (_, i) => sample(i < 35 ? 2 : 5, i / 30).pose);
  for (const arena of arenas) {
    for (const [w,h] of [[390,590], [320,374], [300,239], [320,850]]) {
      fitPoolCamera(camera, w, h, arena);
      const layout = fitTwinElbows(camera, arena, w, h, gaugeAnchor(arena).project(camera));
      for (const raw of poses) {
        const pose = fitMeterPose(layout, raw);
        const top = layout.edge + (layout.dialY + pose.y - pose.above) * layout.scale;
        const bottom = layout.edge + (layout.dialY + pose.y + pose.below) * layout.scale;
        assert.ok(top >= -1e-6 && bottom <= layout.dialBottom + 1e-6, arena.id);
        for (const side of [-1,1]) {
          const [a,b,,,tx,ty] = pipeTransform(layout, pose, side);
          assert.ok(Math.abs(a * layout.x + tx - layout.x) < 1e-6);
          assert.ok(Math.abs(b * layout.x + ty) < 1e-6);
          const cx = side * pose.x + layout.collarX * pose.sx * Math.cos(pose.tilt);
          const cy = pose.y + side * layout.collarX * pose.sx * Math.sin(pose.tilt);
          assert.ok(Math.abs(a * layout.collarX + tx - cx) < 1e-6);
          assert.ok(Math.abs(b * layout.collarX + ty - cy) < 1e-6);
        }
      }
    }
  }
});
