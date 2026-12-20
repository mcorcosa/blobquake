import test from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera } from 'three';
import { PoolGame } from '../src/game.js';
import { arenas } from '../src/arenas.js';
import { fitPoolCamera, gaugeAnchor } from '../src/presentation.js';
import { fitTwinElbows, liquidHeight } from '../src/twin-elbows.js';
import { createPressureMotion } from '../src/style-gauge.js';
import { TransferClock, positionAt, transferPath, transferTiming } from '../src/wild-transfer.js';

test('charging while rolling primes the next shooter, whose reveal plays once without altering the solver', () => {
  const clock = new TransferClock();
  const game = new PoolGame();
  game.charge = 4;
  game.shoot(1, -1, .85);
  game.charge = 5;
  clock.update(game, .5, false);
  assert.equal(clock.active, false);
  assert.equal(game.wildBall, undefined);
  game.shot.merges = 1;
  game.balls.length = 0;
  game.spawnNext();
  const snapshot = JSON.stringify(game.balls);
  clock.update(game, 0, false);
  assert.equal(clock.revealing, true);
  assert.equal(game.wildBall, game.currentBall);
  clock.update(game, transferTiming.arrival, false);
  assert.equal(clock.revealing, false);
  assert.ok(clock.squash > .25);
  clock.update(game, .12, false);
  assert.ok(clock.squash < 0);
  clock.update(game, 1, false);
  assert.equal(clock.active, false);
  clock.update(game, 30, false);
  assert.equal(clock.active, false);
  assert.equal(JSON.stringify(game.balls), snapshot);
  assert.equal(game.charge, 5);
  assert.equal(game.phase, 'ready');
});

test('grabbing early reveals the skin immediately and compresses the remaining trip without teleporting', () => {
  const game = new PoolGame();
  game.charge = 5;
  for (const grab of [0, .28, .71, 1.06]) {
    const clock = new TransferClock();
    clock.update(game, 0, false);
    clock.update(game, grab, false);
    clock.update(game, 0, true);
    assert.equal(clock.age, grab);
    assert.equal(clock.revealing, false);
    const duration = Math.min(.26, transferTiming.arrival - grab);
    clock.update(game, duration / 2, true);
    assert.ok(Math.abs(clock.age - (grab + transferTiming.arrival) / 2) < 1e-8);
    assert.equal(clock.squash, 0);
    clock.update(game, duration / 2 + .001, false);
    assert.ok(clock.age >= transferTiming.arrival && clock.active);
    assert.equal(clock.squash, 0);
    clock.update(game, .21, false);
    assert.equal(clock.active, false);
    clock.update(game, 3, true);
    assert.equal(clock.active, false);
  }
});

test('immediate fire clears compressed comets and never starts a transfer in flight', () => {
  const game = new PoolGame(), clock = new TransferClock();
  game.charge = 5;
  clock.update(game, 0, false);
  clock.update(game, .06, true);
  assert.equal(clock.quick, true);
  assert.equal(clock.revealing, false);
  assert.equal(clock.squash, 0);
  assert.ok(clock.active && clock.age < transferTiming.arrival);
  assert.ok(game.shoot(0, -1, .8));
  for (const visual of [clock, new TransferClock()]) {
    visual.update(game, .016, false);
    assert.ok(game.wildBall);
    assert.equal(visual.active, false);
    assert.equal(visual.revealing, false);
  }
  game.reset();
  clock.reset();
  clock.update(game, .016, false);
  assert.equal(clock.active, false);
  game.charge = 5;
  clock.update(game, 0, false);
  assert.equal(clock.age, 0);
});

test('both trails follow the actual projected rail and meet at the off-center shooter on all tables', () => {
  const camera = new PerspectiveCamera();
  for (const arena of arenas) {
    for (const [w, h] of [[390,590], [320,374], [300,239]]) {
      fitPoolCamera(camera, w, h, arena);
      const layout = fitTwinElbows(camera, arena, w, h, gaugeAnchor(arena).project(camera));
      const { scale, edge, x, y, dialY } = layout;
      const pipe = [{ x: 34, y: dialY }, { x, y }];
      for (const offset of [-.9, .8]) {
        const p = camera.position.clone().set(offset, .45, arena.spawnZ).project(camera);
        const target = { x: (1 + p.x) * w / 2, y: (1 - p.y) * h / 2 };
        for (const side of [-1, 1]) {
          const path = transferPath(layout, pipe, w, target, side);
          assert.equal(path[0].x, w / 2);
          const joint = positionAt(path, transferTiming.socket);
          assert.ok(Math.abs(joint.x - (w / 2 + side * x * scale)) < 1e-6);
          assert.ok(Math.abs(joint.y - (edge + y * scale)) < 1e-6);
          assert.ok(path.some(q => side * (q.x - w / 2) > x * scale + 1));
          assert.ok(path.every((q,i) => q.x >= 0 && q.x <= w && q.y >= 0 && q.y <= h && (!i || q.time > path[i-1].time)));
          assert.equal(path.at(-1).x, target.x);
          assert.equal(path.at(-1).y, target.y);
        }
      }
    }
  }
});

test('idle waves, glugs, steam and bulges keep cycling at constant pressure', () => {
  for (let level = 0; level <= 5; level++) {
    const sample = createPressureMotion();
    sample(level, 0);
    const frames = Array.from({ length: 60 }, (_, i) => sample(level, 2 + i / 30));
    const range = read => Math.max(...frames.map(read)) - Math.min(...frames.map(read));
    assert.ok(range(f => f.distance) > 40);
    if (level < 3) assert.ok(range(f => liquidHeight(f, .63, 1)) > .45);
    if (level >= 3) assert.ok(range(f => f.swelling) > .2);
    if (level >= 4) assert.ok(range(f => f.puff) > .9);
    if (level === 5) assert.ok(range(f => f.glow) > .5);
    assert.ok(frames.every(f => f.impact === 0 && f.recoil === 0 && f.level === level));
  }
});
