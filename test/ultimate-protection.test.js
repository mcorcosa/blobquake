import test from 'node:test';
import assert from 'node:assert/strict';
import { PoolGame, config } from '../src/game.js';

function seedUltimate(duration = config.ultimateProtectionDuration) {
  let draws = 0;
  const game = new PoolGame({ settings: { ...config, ultimateProtectionDuration: duration }, random: () => { draws++; return .99; } });
  const a = game.createBall(2048, 0, -4.4);
  const b = game.createBall(2048, 0, -4.4);
  a.z -= a.radius * .86;
  b.z += b.radius * .86;
  const survivor = game.createBall(1024, 2, -2, 0, -3);
  game.balls = [a, b, survivor];
  game.currentId = null;
  game.phase = 'moving';
  game.highest = 2048;
  // Deliberately oversized test-only preview to stress the placement guard;
  // real generation now caps at 256 even after Ultimate.
  game.nextValue = 1024;
  return { game, survivor, draws: () => draws };
}

function settle(game) {
  let steps = 0;
  for (; steps < 2400 && game.phase === 'moving'; steps++) {
    game.step();
    for (const ball of game.balls) {
      assert.ok(Math.abs(ball.x) + ball.radius <= game.settings.halfWidth + 1e-8);
      assert.ok(Math.abs(ball.z) + ball.radius <= game.settings.halfLength + 1e-8);
      assert.ok(Number.isFinite(Math.hypot(ball.vx, ball.vz)));
    }
  }
  assert.notEqual(game.phase, 'moving', 'turn terminates within 20 simulated seconds');
  return steps;
}

test('ultimate repulsion rewards an otherwise blocked identical blast without removing a survivor or rerolling', () => {
  const before = seedUltimate(0);
  const after = seedUltimate();
  assert.equal(settle(before.game), 313);
  assert.equal(before.game.phase, 'gameover');
  assert.equal(before.game.nextValue, 1024);
  assert.equal(before.draws(), 0);
  assert.equal(settle(after.game), 375);
  assert.equal(after.game.phase, 'ready');
  assert.deepEqual([after.game.currentBall.value, after.game.currentBall.x, after.game.currentBall.z], [1024, 0, config.spawnZ]);
  assert.equal(after.draws(), 1, 'only ordinary next-preview generation occurs');
  assert.equal(after.game.balls.length, 2);
  assert.ok(after.game.balls.includes(after.survivor));
  assert.equal(after.game.score, before.game.score);
  assert.equal(after.game.score, 4096);
  assert.equal(after.game.ultimateProtectionFor, 0);
  const repeat = seedUltimate();
  settle(repeat.game);
  assert.deepEqual(repeat.game.balls, after.game.balls);
});

test('protection still steers late incoming, stationary and rear-wall blobs and a resulting chain merge', () => {
  const { game, survivor } = seedUltimate();
  do game.step(); while (game.shockwaves.length);
  assert.equal(game.phase, 'moving');
  assert.ok(game.ultimateProtectionFor > 0);
  survivor.x = 0; survivor.z = config.spawnZ; survivor.vx = 0; survivor.vz = 0;
  game.step();
  assert.equal(survivor.z, config.spawnZ, 'steering changes velocity, never teleports');
  assert.ok(survivor.vz < 0);
  survivor.z = config.halfLength - survivor.radius;
  survivor.vz = 4;
  game.step();
  assert.ok(survivor.z + survivor.radius <= config.halfLength + 1e-8);
  assert.ok(survivor.vz < 0 || Math.abs(survivor.vx) > 0);
  survivor.x = -2; survivor.z = 0; survivor.vx = survivor.vz = 0;
  game.balls.push(game.createBall(2, -.25, config.spawnZ), game.createBall(2, .25, config.spawnZ));
  game.step();
  const merged = game.balls.find(ball => ball.value === 4);
  assert.ok(merged);
  assert.equal(game.score, 4100);
  assert.ok(merged.vz < 0, 'chain replacement also receives the steering');
  settle(game);
  assert.equal(game.ultimateProtectionFor, 0);
});

test('a distant stationary blob remains completely still until the actual ultimate wave hits', () => {
  const game = new PoolGame();
  const a = game.createBall(2048, -1.1, -5);
  const b = game.createBall(2048, 1.1, -5);
  const stationary = game.createBall(16, .4, config.spawnZ);
  game.balls = [a, b, stationary];
  game.currentId = null; game.phase = 'moving'; game.highest = 2048;
  game.step();
  const wave = game.mergeEvents[0].shockwave;
  let preHitSteps = 0;
  while (!wave.hitIds.has(stationary.id)) {
    assert.deepEqual([stationary.x, stationary.z, stationary.vx, stationary.vz], [.4, config.spawnZ, 0, 0]);
    preHitSteps++;
    game.step();
  }
  assert.ok(preHitSteps > 30, 'fixture gives the distant wave time to travel');
  assert.ok(game.ultimateProtectionHitIds.has(stationary.id));
  assert.ok(Math.hypot(stationary.vx, stationary.vz) > 0);
  settle(game);
  assert.equal(game.ultimateProtectionFor, 0);
});

test('ordinary merge is identical with the protection setting on or off; expired ultimate can still lose', () => {
  function ordinary(duration) {
    const game = new PoolGame({ settings: { ...config, ultimateProtectionDuration: duration }, random: () => 0 });
    game.balls = [game.createBall(16, 0, -.4), game.createBall(16, 0, .4), game.createBall(64, 0, config.spawnZ)];
    game.currentId = null; game.phase = 'moving'; game.highest = 16;
    settle(game);
    assert.equal(game.ultimateProtectionFor, 0);
    return { balls: game.balls, score: game.score, phase: game.phase };
  }
  assert.deepEqual(ordinary(8), ordinary(0));
  const expired = seedUltimate(.01);
  settle(expired.game);
  assert.equal(expired.game.phase, 'gameover', 'normal no-fit loss rule is still authoritative');
  expired.game.reset();
  assert.equal(expired.game.ultimateProtectionFor, 0);
  assert.ok(expired.game.shoot(0, -1, .2));
  assert.equal(expired.game.ultimateProtectionFor, 0);
});

test('a crowded ultimate with chain contacts settles in bounded time', () => {
  const game = new PoolGame({ random: () => .99 });
  game.balls = [game.createBall(2048, -1.1, -5), game.createBall(2048, 1.1, -5)];
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 4; col++) {
      game.balls.push(game.createBall([16, 32, 64, 128][(row + col) % 4], -2.25 + col * 1.5, -1.1 + row * 1.5));
    }
  }
  game.currentId = null; game.phase = 'moving'; game.highest = 2048; game.nextValue = 1024; // test-only oversized footprint
  assert.equal(settle(game), 460);
  assert.equal(game.phase, 'ready');
  assert.equal(game.score, 4576);
  assert.equal(game.ultimateProtectionFor, 0);
  assert.equal(game.ultimateProtectionHitIds.size, 0);
});
