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

const previousFeel={...config,mergeFollowThrough:0,mergeCutAngle:0,ordinaryWaveReachBoost:0,ordinaryWaveKickBoost:0};

function feelShot(positions,aim,settings=config,reverse=false) {
  const game=new PoolGame({settings,random:()=>0});
  game.balls=positions.map(([value,x,z])=>game.createBall(value,x,z));
  game.currentId=game.balls[0].id;
  game.highest=Math.max(...game.balls.map(b=>b.value));
  game.nextValue=2;
  if(reverse) game.balls.reverse();
  assert.ok(game.shoot(...aim));
  let first;
  for(let i=0;i<2400&&game.phase==='moving';i++){
    game.step();
    if(!first&&game.mergeEvents.length) first={...game.balls.find(b=>b.id===game.mergeEvents[0].id)};
  }
  assert.equal(game.phase,'ready');
  return {game,first};
}

test('bounded follow-through opens actual secondary merges on matched direct and bank shots while soft placements remain local',()=>{
  const direct=[[2,0,4.98],[2,0,2.1],[4,-.8,-3.25]],bank=[[2,0,4.98],[2,1.65,.3],[4,-2,-3.4]];
  for(const [positions,aim] of [[direct,[0,-1,.68]],[bank,[1,-1,.85]]]){
    const before=feelShot(positions,aim,previousFeel),after=feelShot(positions,aim);
    assert.deepEqual(before.game.mergeEvents.map(e=>e.value),[4]);
    assert.deepEqual(after.game.mergeEvents.map(e=>e.value),[4,8]);
    assert.equal(after.game.score,12);
    assert.ok(Math.hypot(after.first.vx,after.first.vz)-Math.hypot(before.first.vx,before.first.vz)<=config.mergeFollowThroughCap+1e-8);
  }
  const soft=[[2,0,4.98],[2,0,3.55]],aim=[0,-1,.12];
  const before=feelShot(soft,aim,previousFeel),after=feelShot(soft,aim);
  assert.equal(before.game.score,4);assert.equal(after.game.score,4);
  assert.ok(Math.abs(before.game.balls[0].z-after.game.balls[0].z)<.12);
});

test('firm cut biases toward the actual target side without adding speed; mirrored and reversed arrays stay symmetric',()=>{
  for(const power of [.58,.86]){
    const aim=[0,-1,power],right=[[2,0,4.98],[2,.54,2.4]],left=[[2,0,4.98],[2,-.54,2.4]];
    const result=feelShot(right,aim),mirror=feelShot(left,aim),reverse=feelShot(right,aim,config,true);
    const straightVelocity=feelShot(right,aim,{...config,mergeCutAngle:0}).first;
    assert.ok(result.first.vx>.25);
    assert.ok(Math.abs(result.first.vx+mirror.first.vx)<1e-9);
    assert.ok(Math.abs(result.first.vz-mirror.first.vz)<1e-9);
    assert.ok(Math.abs(result.first.vx-reverse.first.vx)<1e-9);
    assert.ok(Math.abs(Math.hypot(result.first.vx,result.first.vz)-Math.hypot(straightVelocity.vx,straightVelocity.vz))<1e-9);
  }
  const straight=feelShot([[2,0,4.98],[2,0,2.4]],[0,-1,.86]);assert.equal(straight.first.vx,0);
  const game=new PoolGame();game.balls=[game.createBall(2,-.35,0,3,0),game.createBall(2,.35,0,-3,0)];
  game.resolveContacts();assert.equal(game.balls.length,1);assert.equal(game.balls[0].vx,0);assert.equal(game.balls[0].vz,0);
});

test('modest ordinary wave reach and impulse propagate a real secondary merge',()=>{
  const positions=[[16,0,4.98],[16,0,2.4],[2,1.658,3.908],[2,3.037,4.679]],aim=[0,-1,.48];
  const before=feelShot(positions,aim,previousFeel),after=feelShot(positions,aim);
  assert.deepEqual(before.game.mergeEvents.map(e=>e.value),[32]);
  assert.deepEqual(after.game.mergeEvents.map(e=>e.value),[32,4]);
  assert.equal(after.game.score,36);
  assert.equal(after.game.mergeEvents[0].shockwave.pushed,1);
  assert.ok(after.game.mergeEvents[0].shockwave.reach>before.game.mergeEvents[0].shockwave.reach);
});

test('a fresh game loads a 2 at the center of the shooting circle and previews an accurate next 2', () => {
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
  assert.equal(game.nextValue, 2, 'the second locked preview moves into first');
  assert.equal(game.secondNextValue, 4, 'new draw can use newly available lower tiers');
});

test('generation only selects unlocked weighted tiers smaller than the largest, except startup 2', () => {
  assert.equal(generateValue(2, () => 0.9999), 2);
  assert.equal(generateValue(4, () => 0.9999), 2);
  assert.deepEqual([0, 0.4, 0.8].map(n => generateValue(16, () => n)), [2, 4, 8]);
  assert.equal(generateValue(32, () => 0.9999), 16);
  for (let value = 2; value < 4096; value *= 2) {
    assert.ok(radiusFor(value * 2) > radiusFor(value));
  }
});

test('weighted generation has exact normalized boundaries and probabilities at every unlock', () => {
  const weights = [24, 20, 16, 13, 10, 8, 6, 3];
  let calls = 0;
  assert.equal(generateValue(2, () => { calls++; return 0; }), 2);
  assert.equal(calls, 0);
  for (let highest = 4; highest <= maxEvolution; highest *= 2) {
    const eligible = weights.slice(0, Math.log2(highest) - 1);
    const total = eligible.reduce((sum, weight) => sum + weight, 0);
    const counts = eligible.map(() => 0);
    const previousCalls = calls;
    for (let ticket = 0; ticket < total; ticket++) {
      const value = generateValue(highest, () => { calls++; return (ticket + .5) / total; });
      counts[Math.log2(value) - 1]++;
      assert.ok(value < highest && value <= 256);
    }
    assert.deepEqual(counts, eligible);
    assert.equal(calls - previousCalls, total, 'one random draw per generated preview');
    let cumulative = 0;
    for (let tier = 0; tier < eligible.length; tier++) {
      cumulative += eligible[tier];
      const boundary = cumulative / total;
      assert.equal(generateValue(highest, () => boundary - 1e-10), 2 ** (tier + 1));
      if (tier + 1 < eligible.length) assert.equal(generateValue(highest, () => boundary), 2 ** (tier + 2));
    }
  }
});

test('the three final tiers are formed by merges and never appear in the generated preview', () => {
  const game = new PoolGame({ random: () => .9999 });
  for (const predecessor of [256, 512, 1024]) {
    seedMerge(game, predecessor);
    game.step();
    assert.ok(game.balls.some(ball => ball.value === predecessor * 2));
    assert.ok(game.discovered.has(predecessor * 2));
    settle(game);
    assert.equal(game.secondNextValue, 256);
  }
  seedMerge(game, 2048);
  game.step();
  assert.ok(game.mergeEvents.at(-1).ultimate);
  settle(game);
  assert.equal(game.nextValue, 256);
  assert.equal(game.secondNextValue, 256);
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
  game.secondNextValue = 8;
  game.balls = [game.createBall(2048, 0, config.spawnZ)];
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
  assert.equal(generateValue(maxEvolution, () => .999), 256);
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
  assert.ok(game.currentBall.value <= 256);
  assert.ok(game.nextValue <= 256);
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
