import test from 'node:test';
import assert from 'node:assert/strict';
import { PoolGame, config, styleMultiplier } from '../src/game.js';
import { PlayerProgression } from '../src/progression.js';

function advance(game, n) {
  for (let i = 0; i < n; i++) game.step();
}

function settle(game) {
  for (let i = 0; i < 2400 && game.phase === 'moving'; i++) game.step();
  assert.notEqual(game.phase, 'moving');
}

function bank(charge) {
  const game = new PoolGame();
  game.charge = charge;
  game.balls.push(game.createBall(2, 1.65, .3));
  assert.ok(game.shoot(1, -1, .85));
  for (let i = 0; i < 120 && !game.shot.banked; i++) game.step();
  assert.ok(game.shot.banked);
  assert.equal(game.implosion, null);
  assert.equal(game.charge, charge);
  return game;
}

test('direct holds, waiting never drains charge, and each miss loses just one level', () => {
  const game = new PoolGame();
  assert.deepEqual([0,1,2,3,4,5].map(styleMultiplier), [1,1.2,1.4,1.6,1.8,2]);
  game.charge = 3;
  game.balls.push(game.createBall(2, 0, 3));
  game.shoot(0, -1, .4);
  settle(game);
  assert.equal(game.score, 6);
  assert.equal(game.charge, 3);
  advance(game, 1200);
  assert.equal(game.charge, 3);
  for (const [charge, result] of [[5,4], [3,2], [0,0]]) {
    game.reset();
    game.charge = charge;
    game.shoot(1, 0, .85);
    settle(game);
    assert.equal(game.charge, result);
    assert.equal(game.score, 0);
  }
});

test('one bank credit per shot, plus one per extra merge, capped for the NEXT launch', () => {
  const game = bank(3);
  game.recordBounce(game.balls[0], 'cushion');
  for (let i = 0; i < 60 && !game.mergeEvents.length; i++) game.step();
  assert.equal(game.charge, 4);
  assert.equal(game.score, 6);
  // A subsequent pair and its follow-up merge still use the original ×1.6.
  game.balls.push(game.createBall(4, -1, -3), game.createBall(4, -1.6, -3), game.createBall(8, -1.3, -2.2));
  game.step();
  assert.equal(game.charge, 5);
  assert.equal(game.implosion, null);
  assert.deepEqual(game.mergeEvents.map(e => e.award), [6, 13, 26]);
  settle(game);
  assert.ok(game.shoot(0, -1, .5));
  assert.equal(game.shot.charge, 5);
});

test('a cushion after first contact or a bumper cannot earn bank credit', () => {
  const game = new PoolGame();
  const shooter = game.currentBall;
  game.balls.push(game.createBall(4, 0, shooter.z - .78));
  game.shoot(0, -1, .2);
  game.recordBounce(shooter, 'bumper');
  game.step();
  assert.ok(game.shot.contacted);
  game.recordBounce(shooter, 'cushion');
  game.balls.push(game.createBall(2, 1, -2), game.createBall(2, 1.6, -2));
  game.step();
  assert.equal(game.score, 4);
  assert.equal(game.charge, 0);
});

test('nonmatching impact pulls locally for .4 s, then blasts once and drops to ×1.4 without a merge', () => {
  const game = new PoolGame();
  game.charge = 5;
  game.currentBall.z = .71;
  const near = game.createBall(8, 1.8, .35);
  const far = game.createBall(16, 2.8, -1);
  game.balls.push(game.createBall(4, 0, 0), near, far);
  game.shoot(0, -1, .3);
  advance(game, 47);
  assert.ok(game.implosion);
  assert.equal(game.implosion.reach, config.halfWidth * 2 / 3);
  assert.ok(near.x < 1 && near.vx < 0);
  assert.equal(far.x, 2.8);
  assert.equal(game.charge, 5);
  game.step();
  assert.equal(game.implosion, null);
  assert.equal(game.charge, 2);
  assert.ok(game.shockwaves[0].style);
  assert.ok(game.ultimateProtectionFor > 0);
  advance(game, 5);
  assert.ok(near.vx > 6);
  assert.equal(far.vx, 0);
  assert.equal(game.shot.charge, 5);
  settle(game);
  assert.equal(game.charge, 2);
  assert.equal(game.score, 0);
});

test('blast steering clears the launch circle but leaves stationary distant blobs alone', () => {
  const game = new PoolGame();
  game.charge = 5;
  const shooter = game.currentBall;
  game.balls.push(game.createBall(4, 0, 3.8));
  game.shoot(0, -1, .3);
  settle(game);
  assert.equal(game.phase, 'ready');
  assert.equal(game.isNearSpawnZone(shooter), false);

  game.reset();
  game.charge = 5;
  game.currentBall.z = -3;
  const distant = game.createBall(8, 1, config.spawnZ);
  game.balls.push(game.createBall(2, 0, -4), distant);
  game.shoot(0, -1, .3);
  advance(game, 112);
  assert.equal(distant.x, 1);
  assert.equal(distant.z, config.spawnZ);
});

test('charged bank survives the rail, doubles even late Ultimate points and never recharges itself', () => {
  const game = bank(5);
  for (let i = 0; i < 120 && !game.implosion; i++) game.step();
  assert.ok(game.implosion);
  assert.equal(game.score, 8);
  advance(game, 50);
  assert.equal(game.charge, 2);
  game.balls.push(game.createBall(2048, -.9, -4), game.createBall(2048, .9, -4));
  game.step();
  const ultimate = game.mergeEvents.at(-1);
  assert.equal(ultimate.value, 4096);
  assert.equal(ultimate.award, 8192);
  assert.equal(game.score, 8200);
  settle(game);
  assert.equal(game.charge, 2);
  assert.ok(game.shoot(0, -1, .5));
  assert.equal(game.shot.charge, 2);
  game.reset();
  assert.equal(game.charge, 0);
  assert.equal(game.shot, null);
  assert.equal(game.implosion, null);
  assert.equal(game.shockwaves.length, 0);
});

test('progression, displayed awards and score use individually rounded points while tiers stay intact', () => {
  const progress = new PlayerProgression();
  const game = new PoolGame({ onProgress: event => progress.record(event) });
  game.charge = 2;
  game.currentBall.x = -.3;
  game.currentBall.z = 0;
  game.balls.push(game.createBall(2, .3, 0), game.createBall(4, 0, .72));
  game.shoot(1, 0, .2);
  game.step();
  assert.deepEqual(game.mergeEvents.map(e => [e.value, e.award]), [[4, 6], [8, 11]]);
  assert.equal(game.score, 17);
  assert.equal(game.charge, 3);
  assert.equal(progress.stats.totalScore, game.score);
  assert.equal(progress.stats.highScore, game.score);
  game.reset();
  assert.equal(progress.stats.totalScore, 17);
});
