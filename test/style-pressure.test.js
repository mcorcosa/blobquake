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

function bank(charge, targetValue=2) {
  const game = new PoolGame();
  game.charge = charge;
  game.balls.push(game.createBall(targetValue, 1.65, .3));
  assert.ok(game.shoot(1, -1, .85));
  for (let i = 0; i < 120 && !game.shot.banked; i++) game.step();
  assert.ok(game.shot.banked);
  assert.equal(game.shot.discharged, false);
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
    const shooter=game.currentBall, radius=shooter.radius;
    assert.equal(game.wildBall,charge===5?shooter:undefined);
    game.shoot(1, 0, .85);
    settle(game);
    assert.equal(game.charge, result);
    assert.equal(game.score, 0);
    assert.equal(shooter.value,2);
    assert.equal(shooter.radius,radius);
    assert.equal(game.wildBall,undefined);
  }
});

test('one bank credit per shot, plus one per extra merge, capped for the NEXT launch', () => {
  const game = bank(3);
  game.recordBounce(game.balls[0], 'cushion');
  for (let i = 0; i < 60 && !game.mergeEvents.length; i++) game.step();
  assert.equal(game.charge, 4);
  assert.equal(game.score, 6);
  assert.deepEqual(game.mergeEvents[0].styleGain,{charge:4,kind:"bank"});
  // A subsequent pair and its follow-up merge still use the original ×1.6.
  game.balls.push(game.createBall(4, -1, -3), game.createBall(4, -1.6, -3), game.createBall(8, -1.3, -2.2));
  game.step();
  assert.equal(game.charge, 5);
  assert.equal(game.wildBall, undefined);
  assert.deepEqual(game.mergeEvents.map(e => e.award), [6, 13, 26]);
  assert.deepEqual(game.mergeEvents.map(e=>e.styleGain),[{charge:4,kind:"bank"},{charge:5,kind:"chain"},undefined]);
  settle(game);
  assert.equal(game.wildBall,game.currentBall);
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

test('Wild Blob first matches the target even when unequal, smaller or in either array order', () => {
  for (const [sourceValue,targetValue] of [[2,4],[256,2],[4,4]]) for (const reverse of [false,true]) {
    let draws=0;
    const game=new PoolGame({random:()=>{draws++;return .5;}});
    const shooter=game.createBall(sourceValue,0,2), target=game.createBall(targetValue,0,0);
    target.z=shooter.z-shooter.radius-target.radius-.07;
    const nearby=game.createBall(16,2,-1);
    game.balls=reverse?[target,shooter,nearby]:[shooter,target,nearby];
    game.currentId=shooter.id;
    game.highest=Math.max(sourceValue,targetValue,16);
    game.nextValue=8;
    game.charge=5;
    assert.equal(game.wildBall,shooter);
    const radius=shooter.radius;
    assert.equal(game.shoot(0,0,.4),false);
    assert.equal(game.wildBall,shooter);
    game.shoot(0,-1,.3);
    assert.equal(game.wildBall,shooter);
    assert.equal(shooter.radius,radius);
    for(let i=0;i<60&&!game.mergeEvents.length;i++) game.step();
    assert.deepEqual(game.mergeEvents.map(e=>[e.value,e.award,e.previousRadius]),[[targetValue*2,targetValue*4,target.radius]]);
    assert.equal(game.score,targetValue*4);
    assert.equal(game.charge,2);
    assert.equal(game.shot.charge,5);
    assert.equal(game.wildBall,undefined);
    assert.ok(!game.balls.includes(shooter)&&!game.balls.includes(target));
    assert.equal(nearby.vx,0);
    assert.equal(nearby.vz,0);
    assert.equal(game.shockwaves.length,0);
    assert.equal(game.ultimateProtectionFor,0);
    assert.equal(game.nextValue,8);
    assert.equal(draws,0);
    settle(game);
    assert.equal(game.currentBall.value,8);
    assert.equal(draws,1);
    assert.equal(game.charge,2);
  }
});

test('Wild Blob matches once and normal same-tier chain merges lock ×2 for the entire shot', () => {
  const game=new PoolGame();
  game.charge=5;
  game.currentBall.z=.71;
  game.balls.push(game.createBall(4,0,0),game.createBall(8,0,-.55),game.createBall(32,1.08,-.13));
  game.shoot(0,-1,.3);
  game.step();
  assert.deepEqual(game.mergeEvents.map(e=>[e.value,e.award]),[[8,16],[16,32]]);
  assert.equal(game.score,48);
  assert.equal(game.charge,2);
  assert.equal(game.shockwaves.length,0);
  assert.equal(game.wildBall,undefined);
  assert.ok(game.balls.some(b=>b.value===32));
  game.setTable('capsule');
  assert.equal(game.charge,0);
  assert.equal(game.wildBall,undefined);
  assert.equal(game.shot,null);
});

test('Joker rebounds from Quasar, including synthetic equal tiers in either order, without spending charge', () => {
  for (const value of [2,2048]) for (const reverse of [false,true]) {
    const game=new PoolGame({random:()=>0});
    const shooter=game.createBall(value,0,4.4),quasar=game.createBall(2048,0,4.4-shooter.radius-game.radiusFor(2048)-.01);
    game.balls=reverse?[quasar,shooter]:[shooter,quasar];game.currentId=shooter.id;game.charge=5;
    assert.ok(game.shoot(0,-1,.55));game.step();
    assert.equal(game.wildBall,shooter);assert.equal(game.shot.contacted,true);
    assert.equal(game.shot.discharged,false);assert.equal(game.charge,5);
    assert.equal(game.score,0);assert.equal(game.shockwaves.length,0);
    assert.equal(game.balls.length,2);assert.equal(game.launchCandidate(),null);
    assert.ok(shooter.vz>quasar.vz,'physical rebound separates the pair');
    game.recordBounce(shooter,'cushion','x+');assert.equal(game.shot.banked,false);
    settle(game);assert.equal(game.score,0);assert.equal(game.charge,4);assert.equal(game.wildBall,undefined);
  }
});

test('Joker glances off Quasar then matches a viable blob once at the original multiplier',()=>{
  const game=new PoolGame({random:()=>0});game.charge=5;
  const shooter=game.currentBall,quasar=game.createBall(2048,-1.4,2.1),target=game.createBall(4,1.9,-1.6);
  game.balls.push(quasar,target);assert.ok(game.shoot(0,-1,.8));
  for(let i=0;i<100&&!game.shot.contacted;i++)game.step();
  assert.equal(game.wildBall,shooter);assert.equal(game.charge,5);assert.equal(game.score,0);
  assert.equal(game.shot.discharged,false);assert.equal(game.shot.banked,false);assert.equal(game.launchCandidate(),null);
  for(let i=0;i<180&&!game.shot.discharged;i++)game.step();
  assert.deepEqual(game.mergeEvents.map(e=>[e.value,e.award]),[[8,16]]);
  assert.equal(game.charge,2);assert.equal(game.wildBall,undefined);assert.ok(game.balls.includes(quasar));assert.ok(!game.balls.includes(target));
  assert.equal(game.runBanks,0);assert.equal(game.ultimateCount,0);assert.equal(game.shockwaves.length,0);
});

test('Joker stays armed through repeated Quasar and rail rebounds until a missed shot settles',()=>{
  const game=new PoolGame({random:()=>0});game.charge=5;
  const shooter=game.currentBall;game.balls.push(game.createBall(2048,0,2.1));
  let contacts=0,rails=0;const rebound=game.rebound.bind(game),bounce=game.recordBounce.bind(game);
  game.rebound=(a,b,nx,nz,overlap)=>{
    if((a===shooter||b===shooter)&&(b.vx-a.vx)*nx+(b.vz-a.vz)*nz<-.1)contacts++;
    rebound(a,b,nx,nz,overlap);
  };
  game.recordBounce=(ball,...args)=>{if(ball===shooter)rails++;bounce(ball,...args);};
  assert.ok(game.shoot(0,-1,1));
  for(let i=0;i<2400&&game.phase==='moving';i++){
    assert.equal(game.wildBall,shooter);assert.equal(game.charge,5);assert.equal(game.launchCandidate(),null);game.step();
  }
  assert.ok(contacts>=3);assert.ok(rails>=2);assert.equal(game.phase,'ready');
  assert.equal(game.charge,4);assert.equal(game.score,0);assert.equal(game.wildBall,undefined);
});

test('Joker can match Nimbus into a normal Quasar chain Ultimate',()=>{
  const game=new PoolGame({random:()=>0,automaticJourney:false});game.charge=5;
  game.balls.push(game.createBall(1024,0,1.6),game.createBall(2048,0,-.7));
  assert.ok(game.shoot(0,-1,.65));
  for(let i=0;i<300&&!game.ultimateCount;i++)game.step();
  assert.deepEqual(game.mergeEvents.map(e=>[e.value,e.award]),[[2048,4096],[4096,8192]]);
  assert.ok(game.mergeEvents.at(-1).shockwave.ultimate);assert.equal(game.charge,2);assert.ok(game.ultimateProtectionFor>0);
  assert.equal(game.ultimateCount,1);settle(game);assert.equal(game.score,12288);
});

test('charged bank survives the rail, doubles even late Ultimate points and never recharges itself', () => {
  const game = bank(5,4);
  for (let i = 0; i < 120 && !game.shot.discharged; i++) game.step();
  assert.ok(game.shot.discharged);
  assert.equal(game.score, 16);
  advance(game, 50);
  assert.equal(game.charge, 2);
  game.balls.push(game.createBall(2048, -.9, -4), game.createBall(2048, .9, -4));
  game.step();
  const ultimate = game.mergeEvents.at(-1);
  assert.equal(ultimate.value, 4096);
  assert.equal(ultimate.award, 8192);
  assert.equal(game.score, 8208);
  settle(game);
  assert.equal(game.charge, 2);
  assert.ok(game.shoot(0, -1, .5));
  assert.equal(game.shot.setup, true);
  assert.equal(game.shot.charge, 0);
  settle(game);
  assert.equal(game.charge, 2);
  assert.ok(game.shoot(0, -1, .5));
  assert.equal(game.shot.charge, 2);
  game.reset();
  assert.equal(game.charge, 0);
  assert.equal(game.shot, null);
  assert.equal(game.wildBall, undefined);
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
