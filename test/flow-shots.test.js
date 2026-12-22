import test from 'node:test';
import assert from 'node:assert/strict';
import { PoolGame, config } from '../src/game.js';
import { predictShot } from '../src/aim-prediction.js';

const advance = (game, steps) => { for (let i=0;i<steps;i++) game.step(); };
const settle = game => {
  for (let i=0;i<2400 && game.phase==='moving';i++) game.step();
  assert.equal(game.phase,'ready');
};

test('same-tick duplicate release is rejected, the first real step allows a legal ghost, and preview draws only on accepted releases',()=>{
  let draws=0;
  const events=[];
  const game=new PoolGame({random:()=>{draws++;return .99;},onProgress:event=>events.push(event)});
  game.highest=16;game.nextValue=4;
  assert.ok(game.shoot(0,-1,.38));
  const first=game.balls[0];
  assert.equal(game.launchCandidate(),null);
  assert.equal(game.shoot(1,0,.25),false);
  assert.equal(game.score,0);assert.equal(game.shotCount,1);
  advance(game,1);
  const ghost=game.launchCandidate();
  assert.equal(ghost.ghost,true);assert.equal(ghost.value,4);
  assert.ok(Math.hypot(first.x-ghost.x,first.z-ghost.z)>=first.radius+ghost.radius-1e-8);
  assert.equal(game.balls.length,1);assert.equal(draws,0);
  for(let i=0;i<5;i++) assert.deepEqual(game.launchCandidate(),ghost);
  assert.equal(game.shoot(0,0,.25),false);assert.equal(draws,0);
  assert.ok(game.shoot(1,0,.25));
  assert.equal(game.shotCount,2);assert.equal(draws,1);assert.equal(game.balls.length,2);
  assert.equal(game.balls.at(-1).value,4);assert.equal(game.balls.at(-1).x,ghost.x);assert.equal(game.balls.at(-1).z,ghost.z);
  assert.notEqual(first.vz,0);assert.equal(game.launchCandidate(),null);
  settle(game);
  assert.equal(events.filter(e=>e.type==='shot-end').length,2);
  assert.equal(draws,2);
});

test('moving target really merges with an immediate follow-up, and aim prediction is isolated and matches the actual contact',()=>{
  const game=new PoolGame({random:()=>0});
  game.currentBall.z=2;
  game.shoot(0,-1,.12);
  advance(game,1);
  const ghost=game.launchCandidate();
  const first=game.balls[0];
  assert.ok(first.vz<0);
  const origin={...first};const nextId=game.nextId;
  const aim={dx:0,dz:-1,power:1};
  const path=predictShot(game,aim);
  assert.equal(path.at(-1).kind,'merge');
  assert.deepEqual(first,origin);assert.equal(game.nextId,nextId);assert.equal(game.balls.length,1);
  assert.ok(game.shoot(aim.dx,aim.dz,aim.power));
  assert.equal(game.balls.at(-1).z,ghost.z);
  let tick=0;
  while(!game.mergeEvents.length&&tick<480){game.step();tick++;}
  assert.equal(game.mergeEvents[0].value,4);assert.equal(tick,path.at(-1).step);
  assert.equal(game.score,4);assert.equal(game.shot.merges,1);
});

test('geometric temporary blockage cannot end the run or reroll; settling loads the locked candidate',()=>{
  let draws=0;const game=new PoolGame({random:()=>{draws++;return 0;}});
  game.highest=2048;game.nextValue=256;game.secondNextValue=256;
  game.currentBall.z=1.5;
  const obstruction=game.createBall(2048,0,config.spawnZ,0,-.8);
  game.balls.push(obstruction);
  game.shoot(0,-1,.3);advance(game,1);
  assert.equal(game.launchCandidate(),null);assert.equal(game.shoot(1,0,.5),false);
  assert.equal(game.phase,'moving');assert.equal(game.nextValue,256);assert.equal(draws,0);
  obstruction.vz=-7;
  for(let i=0;i<120&&!game.launchCandidate();i++) game.step();
  assert.ok(game.launchCandidate()?.ghost);
  settle(game);
  assert.equal(game.currentBall.value,256);assert.equal(draws,1);
  assert.equal(game.shoot(0,-1,.2),true);assert.equal(game.balls.filter(b=>b.value===256).length,1);
});

test('an ordinary physical wave survives a flow shot while the new accounting window receives subsequent credits',()=>{
  const events=[];
  const game=new PoolGame({onProgress:e=>events.push(e)});
  game.currentBall.z=1.8;
  game.balls.push(game.createBall(16,-.5,-2),game.createBall(16,.5,-2));
  game.shoot(0,-1,.3);
  for(let i=0;i<120&&!game.shockwaves.length;i++) game.step();
  const wave=game.shockwaves[0];assert.ok(wave);assert.equal(wave.ultimate,false);
  const age=wave.age;assert.ok(game.launchCandidate()?.ghost);
  assert.ok(game.shoot(1,0,.5));assert.equal(game.shockwaves[0],wave);
  assert.equal(game.shot.merges,0);assert.equal(game.score,32);
  game.step();assert.ok(wave.age>age);assert.equal(events.filter(e=>e.type==='shot-end').length,1);
});

test('style awards only on real bank/chain gains; overlapping windows lock scores and misses debit once',()=>{
  const events=[];
  const game=new PoolGame({onProgress:e=>events.push(e)});game.charge=3;
  game.shoot(0,-1,.3);advance(game,35);
  assert.equal(game.launchCharge,2);
  assert.ok(game.shoot(0,-1,.7));assert.equal(game.shot.charge,2);assert.equal(game.charge,2);
  const shooter=game.balls.find(b=>b.id===game.launchId);
  game.recordBounce(shooter,'cushion');
  // An unrelated moving pair does not earn this shooter's bank feat.
  const a=game.createBall(2,-2,-3),b=game.createBall(2,-1.4,-3);
  game.balls.push(a,b);game.resolveContacts();
  assert.equal(game.mergeEvents[0].styleGain,undefined);assert.equal(game.charge,2);
  const target=game.createBall(2,shooter.x,shooter.z-.6);
  game.balls.push(target);game.resolveContacts();
  assert.deepEqual(game.mergeEvents.at(-1).styleGain,{charge:3,kind:'chain'});
  assert.equal(game.mergeEvents.at(-1).award,6);
  game.charge=5;
  game.balls.push(game.createBall(2,2,-3),game.createBall(2,2.6,-3));game.resolveContacts();
  assert.equal(game.mergeEvents.at(-1).styleGain,undefined);
  assert.equal(events.filter(e=>e.type==='shot-end').length,1);
  assert.equal(game.charge,5);
});

test('unresolved Wild and actual Ultimate aftermath suppress flow until their special handling ends',()=>{
  const game=new PoolGame();game.charge=5;game.shoot(0,-1,.4);advance(game,1);
  assert.equal(game.launchCandidate(),null);assert.equal(game.shoot(1,0,.5),false);
  game.shot.contacted=true;game.shot.discharged=true;game.charge=2;
  assert.ok(game.launchCandidate()?.ghost);
  game.shot.ultimate=true;assert.equal(game.launchCandidate(),null);
  game.reset();assert.equal(game.phase,'ready');assert.equal(game.wildBall,undefined);
});


