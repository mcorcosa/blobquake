import test from 'node:test';
import assert from 'node:assert/strict';
import { PoolGame, config } from '../src/game.js';
import { arenas, fitsArena } from '../src/arenas.js';

function seedUltimate(duration = config.ultimateProtectionDuration, tipDuration = 0) {
  let draws = 0;
  const game = new PoolGame({ automaticJourney:false,settings: { ...config, ultimateProtectionDuration: duration, ultimateTipDuration: tipDuration }, random: () => { draws++; return .99; } });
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
  game.secondNextValue = 1024;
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
  assert.equal(settle(after.game), 373);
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
  function ordinary(duration,tipDuration=config.ultimateTipDuration) {
    const game = new PoolGame({ settings: { ...config, ultimateProtectionDuration: duration, ultimateTipDuration:tipDuration }, random: () => 0 });
    game.balls = [game.createBall(16, 0, -.4), game.createBall(16, 0, .4), game.createBall(64, 0, config.spawnZ)];
    game.currentId = null; game.phase = 'moving'; game.highest = 16;
    settle(game);
    assert.equal(game.ultimateProtectionFor, 0);
    return { balls: game.balls, score: game.score, phase: game.phase };
  }
  assert.deepEqual(ordinary(8), ordinary(0));
  assert.deepEqual(ordinary(8), ordinary(8,0));
  const expired = seedUltimate(.01);
  settle(expired.game);
  assert.equal(expired.game.phase, 'gameover', 'normal no-fit loss rule is still authoritative');
  expired.game.reset();
  assert.equal(expired.game.ultimateProtectionFor, 0);
  assert.ok(expired.game.shoot(0, -1, .2));
  assert.equal(expired.game.ultimateProtectionFor, 0);
});

test('a crowded ultimate with chain contacts settles in bounded time', () => {
  const game = new PoolGame({ settings:{...config,ultimateTipDuration:0},random: () => .99 });
  game.balls = [game.createBall(2048, -1.1, -5), game.createBall(2048, 1.1, -5)];
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 4; col++) {
      game.balls.push(game.createBall([16, 32, 64, 128][(row + col) % 4], -2.25 + col * 1.5, -1.1 + row * 1.5));
    }
  }
  game.currentId = null; game.phase = 'moving'; game.highest = 2048; game.nextValue = 1024; // test-only oversized footprint
  assert.equal(settle(game), 987);
  assert.equal(game.phase, 'ready');
  assert.equal(game.score, 5024); // Larger survivors create additional physical chain contacts.
  assert.equal(game.ultimateProtectionFor, 0);
  assert.equal(game.ultimateProtectionHitIds.size, 0);
});

test('Ultimate tip starts at the same normal settlement gate as the original spawn and sends the survivor farther away',()=>{
  const before=seedUltimate(),after=seedUltimate(config.ultimateProtectionDuration,config.ultimateTipDuration);
  for(let i=0;i<2400&&before.game.phase==='moving';i++) {
    assert.equal(after.game.ultimateTip,null);
    before.game.step();after.game.step();
    assert.deepEqual(after.game.balls,before.game.balls.filter(b=>b.id!==before.game.currentId));
    assert.equal(after.game.ultimateTipAngle,0);
  }
  assert.equal(before.game.phase,'ready');
  assert.equal(after.game.phase,'moving');
  assert.equal(after.game.currentId,null);
  assert.deepEqual(after.game.ultimateTip,{age:0});
  assert.equal(after.game.shockwaves.length,0);
  assert.ok(after.game.balls.every(b=>b.vx===0&&b.vz===0));
  assert.equal(after.draws(),0);
  let peak=0;
  for(let i=0;i<2400&&after.game.phase==='moving';i++){
    after.game.step();peak=Math.max(peak,after.game.ultimateTipAngle);
    if(after.game.ultimateTipAngle>0) assert.equal(after.game.currentId,null);
  }
  assert.equal(peak,config.ultimateTipMaxAngle);
  assert.equal(after.game.phase,'ready');
  assert.ok(after.survivor.z<before.survivor.z-1.5);
  assert.equal(after.game.score,before.game.score);
  assert.equal(after.game.ultimateTipAngle,0);
  assert.equal(after.game.ultimateTipPending,false);
  assert.equal(after.game.ultimateTip,null);
  assert.equal(after.game.currentBall.z,config.spawnZ);
  assert.equal(after.draws(),1);
});

test('pending Ultimate tip waits through follow-on ordinary waves, rebounds and the full quiet window',()=>{
  const game=new PoolGame({random:()=>0});
  game.balls=[game.createBall(16,0,-.4),game.createBall(16,0,.4),game.createBall(4,1.3,1.4),game.createBall(8,.4,config.spawnZ)];
  game.currentId=null;game.phase='moving';game.highest=16;
  game.ultimateTipPending=true;game.ultimateProtectionFor=config.ultimateProtectionDuration;
  let quiet=0,waveSeen=false,motionSeen=false;
  for(let i=0;i<2400&&!game.ultimateTip;i++){
    game.step();
    const moving=game.shockwaves.length>0||game.balls.some(b=>b.vx!==0||b.vz!==0);
    waveSeen ||= game.shockwaves.length>0;
    motionSeen ||= moving;
    quiet=moving?0:quiet+config.fixedStep;
    if(moving){assert.equal(game.ultimateTip,null);assert.equal(game.ultimateTipAngle,0);}
  }
  assert.ok(waveSeen&&motionSeen);
  assert.deepEqual(game.ultimateTip,{age:0});
  assert.ok(quiet>=config.settleTime);
  assert.equal(game.currentId,null);
  settle(game);
});

test('a stopped or slowly reversing survivor rolls downhill during a tip on all eight table shapes',()=>{
  for(const arena of arenas)for(const z of [-2,1.2])for(const vz of [0,.3]){
    const game=new PoolGame({table:arena.id,random:()=>0});
    // The test body is inside each outline and away from any solid obstacle.
    const x=arena.id==='volcano'?1.8:arena.id==='pinball'&&z===-2?-.4:0;
    const ball=game.createBall(4,x,z,0,vz);
    assert.ok(fitsArena(arena,x,z,ball.radius),`${arena.id} initial fixture`);
    game.balls=[ball];game.currentId=null;game.phase='moving';game.ultimateTipPending=true;
    for(let i=0;i<240&&!game.ultimateTip;i++){
      game.step();assert.equal(game.ultimateTipAngle,0);
    }
    assert.deepEqual(game.ultimateTip,{age:0});
    let downhill=0,peak=0;
    for(let i=0;i<130;i++){
      game.step();peak=Math.max(peak,game.ultimateTipAngle);downhill=Math.max(downhill,-ball.vz);
      assert.ok(fitsArena(arena,ball.x,ball.z,ball.radius,1e-4),`${arena.id} bounds`);
    }
    assert.equal(peak,config.ultimateTipMaxAngle);
    assert.ok(downhill>.5,`${arena.id} accelerates from rest`);
    assert.ok(ball.z<z-.25,`${arena.id} moves toward far end`);
    assert.equal(game.ultimateTipAngle,0);
    settle(game);
  }
});

test('sequential Ultimates, including a Wild Nimbus chain, play separate tips and settle without duplicate wave credits',()=>{
  const events=[];
  const game=new PoolGame({random:()=>0,onProgress:e=>events.push(e)});
  game.charge=5;game.balls.push(game.createBall(1024,0,1.6),game.createBall(2048,0,-.7));
  assert.ok(game.shoot(0,-1,.65));
  for(let i=0;i<2400&&!game.ultimateTip;i++)game.step();
  assert.equal(game.score,12288);
  assert.ok(game.ultimateTip);
  // A second actual Ultimate occurs in the aftermath of the first.
  game.balls.push(game.createBall(2048,-1.1,-3),game.createBall(2048,1.1,-3));
  let starts=1,active=!!game.ultimateTip;
  for(let i=0;i<2400&&game.phase==='moving';i++){
    game.step();if(game.ultimateTip&&!active)starts++;active=!!game.ultimateTip;
    if(active)assert.equal(game.currentId,null);
  }
  assert.equal(starts,2);
  assert.equal(game.score,20480);
  assert.equal(events.filter(e=>e.type==='merge'&&e.ultimate).length,2);
  assert.equal(events.filter(e=>e.type==='wave-end').length,3);
  assert.equal(game.phase,'ready');
  assert.equal(game.ultimateTipAngle,0);
  assert.equal(game.ultimateTipPending,false);
  game.ultimateTipPending=true;game.ultimateTip={age:.4};
  game.setTable('crystal');
  assert.equal(game.ultimateTip,null);assert.equal(game.ultimateTipPending,false);
  game.ultimateTipPending=true;game.ultimateTip={age:.4};
  game.reset();
  assert.equal(game.ultimateTip,null);assert.equal(game.ultimateTipPending,false);
});

test('simultaneous Ultimates with no survivors share the finishing tilt and postpone the next draw',()=>{
  let draws=0;const progress=[];
  const game=new PoolGame({random:()=>{draws++;return 0;},onProgress:e=>progress.push(e)});
  game.balls=[game.createBall(2048,-1.1,-3),game.createBall(2048,1.1,-3),game.createBall(2048,-1.1,3),game.createBall(2048,1.1,3)];
  game.highest=2048;game.currentId=game.balls[0].id;
  assert.ok(game.shoot(0,-1,.1));
  let starts=0,active=false;
  for(let i=0;i<2400&&game.phase==='moving';i++){
    game.step();if(game.ultimateTip&&!active)starts++;active=!!game.ultimateTip;
    if(active){assert.equal(game.balls.length,0);assert.equal(draws,0);assert.equal(game.currentId,null);}
  }
  assert.equal(starts,1);
  assert.equal(game.phase,'ready');
  assert.equal(game.score,8192);
  assert.equal(progress.filter(e=>e.type==='merge'&&e.ultimate).length,2);
  assert.equal(progress.filter(e=>e.type==='wave-end').length,2);
  assert.equal(game.ultimateTipAngle,0);
  assert.equal(game.balls.length,1);
  assert.equal(draws,1);
});
