import test from 'node:test';
import assert from 'node:assert/strict';
import { config, generateValue, PoolGame, radiusFor } from '../src/game.js';
import { maxEvolution, roster, loadDiscoveries, saveDiscoveries } from '../src/roster.js';

function settle(game) {
  for (let step = 0; step < 120 * 20 && game.phase === 'moving'; step++) {
    game.step();
  }
  assert.notEqual(game.phase, 'moving', 'all motion must settle within 20 simulated seconds');
}

test('a fresh game loads a 2 at the fixed spawn and previews an accurate next 2', () => {
  const game = new PoolGame();
  assert.equal(game.phase, 'ready');
  assert.equal(game.balls.length, 1);
  assert.equal(game.currentBall.value, 2);
  assert.equal(game.currentBall.z, config.spawnZ);
  assert.equal(game.score, 0);
  assert.equal(game.nextValue, 2);
  assert.equal(game.shoot(0, -1, 0), false);
  assert.equal(game.phase, 'ready');
});

test('two actual shots merge, score 4, and load the shown next ball only after settling', () => {
  const game = new PoolGame({ random: () => 0.99 });
  assert.equal(game.shoot(0, -1, 0.26), true);
  assert.equal(game.phase, 'moving');
  assert.equal(game.balls.length, 1);
  assert.equal(game.shoot(0, -1, 0.2), false);
  settle(game);
  assert.equal(game.phase, 'ready');
  assert.equal(game.balls.length, 2);
  assert.equal(game.currentBall.value, 2);

  assert.equal(game.shoot(0, -1, 0.26), true);
  settle(game);
  assert.equal(game.score, 4);
  assert.equal(game.highest, 4);
  assert.equal(game.balls.filter(ball => ball.value === 4).length, 1);
  assert.equal(game.currentBall.value, 2);
  assert.equal(game.nextValue, 2);
});

test('newly enlarged collision chains merge immediately and score each intermediate tier', () => {
  const game = new PoolGame({ random: () => 0.999 });
  game.balls = [
    game.createBall(2, -0.3, 0, 0.2, 0),
    game.createBall(2, 0.3, 0, -0.2, 0),
    game.createBall(4, 0, 0.72),
  ];
  game.currentId = null;
  game.phase = 'moving';
  game.highest = 4;
  const expectedNext = game.nextValue;
  game.step();
  assert.equal(game.balls.length, 1);
  assert.equal(game.balls[0].value, 8);
  assert.ok(game.balls[0].radius > radiusFor(4));
  assert.equal(game.score, 4 + 8);
  assert.deepEqual(game.mergeEvents.map(event => event.value), [4, 8]);
  assert.notEqual(game.mergeEvents[0].id, game.mergeEvents[1].id);
  assert.equal(game.mergeEvents[1].id, game.balls[0].id);
  assert.equal(game.highest, 8);
  assert.equal(game.nextValue, expectedNext, 'preview does not change during a shot');
  settle(game);
  assert.equal(game.currentBall.value, expectedNext);
  assert.equal(game.nextValue, 4, 'new preview can use newly available lower tiers');
});

test('generation only selects unlocked tiers smaller than the largest, except startup 2', () => {
  assert.equal(generateValue(2, () => 0.9999), 2);
  assert.equal(generateValue(4, () => 0.9999), 2);
  assert.deepEqual([0, 0.4, 0.8].map(n => generateValue(16, () => n)), [2, 4, 8]);
  assert.equal(generateValue(32, () => 0.9999), 16);
  for (let value = 2; value < 4096; value *= 2) {
    assert.ok(radiusFor(value * 2) > radiusFor(value));
  }
});

test('side and end cushions rebound with reduced speed and keep balls enclosed', () => {
  for (const [dx, dz, axis, velocityAxis, extent] of [
    [1, 0, 'x', 'vx', config.halfWidth],
    [0, -1, 'z', 'vz', config.halfLength],
  ]) {
    const game = new PoolGame();
    const ball = game.currentBall;
    game.shoot(dx, dz, 1);
    const sign = Math.sign(dx || dz);
    let bounced = false;
    for (let step = 0; step < 240; step++) {
      const before = ball[velocityAxis];
      game.step();
      assert.ok(Math.abs(ball[axis]) <= extent - ball.radius + 1e-8);
      if (sign * ball[velocityAxis] < 0) {
        assert.ok(Math.abs(ball[velocityAxis]) < Math.abs(before));
        bounced = true;
        break;
      }
    }
    assert.ok(bounced);
  }
});

test('unequal balls exchange momentum without merging', () => {
  const game = new PoolGame();
  const a = game.createBall(2, -0.4, 0, 3, 0);
  const b = game.createBall(4, 0.4, 0);
  game.balls = [a, b];
  game.currentId = null;
  game.phase = 'moving';
  game.step();
  assert.equal(game.balls.length, 2);
  assert.equal(game.score, 0);
  assert.ok(a.vx < 3);
  assert.ok(b.vx > 0);
});

test('spawn uses the actual upcoming footprint and blocked spawn triggers game over and restart', () => {
  const game = new PoolGame();
  game.highest = 16;
  game.nextValue = 8;
  const gap = radiusFor(2) + (radiusFor(2) + radiusFor(8)) / 2 + config.spawnGap;
  game.balls = [game.createBall(2, gap, config.spawnZ)];
  game.currentId = null;
  game.phase = 'moving';
  game.score = 24;
  assert.equal(game.isSpawnBlocked(2), false);
  assert.equal(game.isSpawnBlocked(8), true);
  settle(game);
  assert.equal(game.phase, 'gameover');
  assert.equal(game.balls.length, 1);
  assert.equal(game.currentBall, undefined);
  assert.equal(game.nextValue, 8);
  assert.equal(game.shoot(0, -1, 1), false);
  game.reset();
  assert.equal(game.phase, 'ready');
  assert.equal(game.score, 0);
  assert.equal(game.highest, 2);
  assert.equal(game.balls.length, 1);
  assert.equal(game.currentBall.value, 2);
  assert.equal(game.nextValue, 2);
});

function seedMerge(game, sourceValue, neighbors = []) {
  const radius = radiusFor(sourceValue);
  game.balls = [
    game.createBall(sourceValue, 0, -radius * 0.86),
    game.createBall(sourceValue, 0, radius * 0.86),
    ...neighbors,
  ];
  game.currentId = null;
  game.phase = 'moving';
  game.highest = sourceValue;
}

test('small merges stay local while high-tier waves wait before the next spawn', () => {
  const small = new PoolGame();
  const neighbor = small.createBall(2, 1.4, 0);
  seedMerge(small, 2, [neighbor]);
  small.step();
  assert.equal(small.score, 4);
  assert.equal(small.shockwaves.length, 0);
  assert.equal(neighbor.vx, 0);
  assert.equal(small.mergeEvents[0].shockwave, null);

  const large = new PoolGame();
  seedMerge(large, 16);
  for (let i = 0; i < 30; i++) large.step();
  assert.equal(large.score, 32);
  assert.equal(large.phase, 'moving', 'wave prevents a new spawn even while all balls are still');
  assert.equal(large.balls.length, 1);
  assert.ok(large.shockwaves.length > 0);
  settle(large);
  assert.equal(large.phase, 'ready');
  assert.equal(large.shockwaves.length, 0);
});

test('a high-tier shockwave pushes outward once, with distance and mass falloff', () => {
  const game = new PoolGame();
  const near = game.createBall(2, 1.4, 0);
  const far = game.createBall(2, 0, 2.2);
  const heavy = game.createBall(128, -(1.4 - near.radius + radiusFor(128)), 0);
  const outside = game.createBall(2, 0, -4.5);
  seedMerge(game, 16, [near, far, heavy, outside]);
  game.step();
  const source = game.balls.find(ball => ball.value === 32);
  const wave = game.shockwaves[0];
  const speeds = new Map();
  while (game.shockwaves.length) {
    game.step();
    for (const ball of [near, far, heavy]) {
      if (wave.hitIds.has(ball.id) && !speeds.has(ball.id)) speeds.set(ball.id, Math.hypot(ball.vx, ball.vz));
    }
  }
  assert.ok(near.vx > 0 && far.vz > 0 && heavy.vx < 0);
  assert.ok(speeds.get(near.id) > speeds.get(far.id), 'farther edge receives a weaker kick');
  assert.ok(speeds.get(near.id) > speeds.get(heavy.id), 'heavier ball at the same edge receives a weaker kick');
  assert.equal(outside.vx, 0);
  assert.equal(outside.vz, 0);
  assert.equal(source.vx, 0);
  assert.equal(source.vz, 0);
  assert.equal(wave.hitIds.size, 4);
  assert.ok(Math.hypot(near.vx, near.vz) < speeds.get(near.id), 'friction slows the ball after its one kick');
});

test('shockwave-driven contact can merge another pair before the next spawn', () => {
  const game = new PoolGame();
  seedMerge(game, 16, [game.createBall(2, 1.35, 0), game.createBall(2, 2.25, 0)]);
  game.step();
  assert.equal(game.score, 32);
  settle(game);
  assert.equal(game.score, 36);
  assert.deepEqual(game.mergeEvents.map(event => event.value), [32, 4]);
  assert.equal(game.phase, 'ready');
  assert.equal(game.shockwaves.length, 0);
});

test('all eleven discoveries persist independently of run progression', () => {
  const saved = new Map();
  const storage = { getItem: key => saved.get(key), setItem: (key, value) => saved.set(key, value) };
  const game = new PoolGame({ onDiscover: discoveries => saveDiscoveries(storage, discoveries) });
  assert.equal(roster.length, 11);
  for (const { value } of roster.slice(0, -1)) {
    seedMerge(game, value);
    game.step();
    assert.ok(game.discovered.has(value * 2));
  }
  assert.equal(game.highest, maxEvolution);
  assert.equal(game.discovered.size, 11);
  game.reset();
  assert.equal(game.highest, 2);
  assert.equal(game.nextValue, 2);
  assert.equal(game.discovered.size, 11);
  const reloaded = new PoolGame({ discovered: loadDiscoveries(storage) });
  assert.equal(reloaded.discovered.size, 11);
  assert.equal(reloaded.highest, 2);
  assert.equal(generateValue(maxEvolution, () => .999), 1024);
});

test('two final evolutions vanish, score 4096 and send an arena-wide wave before endless play continues', () => {
  const game = new PoolGame();
  const far = game.createBall(2, 2.8, -5.7);
  const near = game.createBall(8, 1.8, 0);
  seedMerge(game, maxEvolution, [far, near]);
  game.step();
  const event = game.mergeEvents[0];
  assert.equal(event.ultimate, true);
  assert.equal(game.score, 4096);
  assert.equal(game.highest, maxEvolution);
  assert.equal(game.balls.length, 2);
  assert.ok(game.balls.every(ball => ball.value < maxEvolution));
  assert.ok(!game.discovered.has(4096));
  assert.ok(event.shockwave.reach > Math.hypot(config.halfWidth, config.halfLength));
  for (let i = 0; i < 80; i++) game.step();
  assert.equal(game.phase, 'moving');
  while (game.shockwaves.length) game.step();
  assert.ok(event.shockwave.hitIds.has(far.id), 'arena corner gets a physical hit');
  assert.ok(event.shockwave.hitIds.has(near.id));
  assert.ok(Math.hypot(far.vx, far.vz) > 0);
  assert.equal(far.reaction, 'terror');
  settle(game);
  assert.equal(game.phase, 'ready');
  assert.ok(game.currentBall.value <= 1024);
});

test('real collision and shockwave create transient surprise and terror reactions', () => {
  const game = new PoolGame();
  const a = game.createBall(2, -.4, 0, 2, 0);
  const b = game.createBall(4, .4, 0);
  game.balls = [a, b];
  game.phase = 'moving';
  game.currentId = null;
  game.step();
  assert.equal(a.reaction, 'surprise');
  assert.equal(b.reaction, 'surprise');
  assert.ok(a.reactionFor > 0);
  settle(game);
  for (let i = 0; i < 100; i++) game.step();
  assert.equal(a.reactionFor, 0);
});
