import test from 'node:test';
import assert from 'node:assert/strict';
import {PoolGame,radiusFor} from '../src/game.js';
import {predictShotTrace,predictShot,sampleAimPath} from '../src/aim-prediction.js';
import {newAimThreat,updateAimThreat} from '../src/aim-threat.js';
const straight=power=>({dx:0,dz:-1,power});
const board=(targets=[])=>{const game=new PoolGame({random:()=>0});for(const [v,x,z] of targets)game.balls.push(game.createBall(v,x,z));return game;};
test('first reachable live target, including beyond guide, bank and wild; no live changes',()=>{
 for(const value of [2,16]){
  const g=board([[value,0,1.3],[32,0,-2]]);const before=JSON.stringify(g);
  assert.equal(predictShotTrace(g,straight(.8)).targetId,g.balls[1].id);
  assert.deepEqual(predictShotTrace(g,straight(.8)).path,predictShot(g,straight(.8)));
  assert.equal(predictShotTrace(g,straight(.03)).targetId,null);
  assert.equal(predictShotTrace(g,{dx:1,dz:0,power:.19}).targetId,null);
  assert.equal(JSON.stringify(g),before);
 }
 const far=board([[16,0,-1.8]]), trace=predictShotTrace(far,straight(1));
 assert.equal(trace.targetId,far.balls[1].id);assert.ok(sampleAimPath(trace.path,.54).every(p=>p.z>-1.8));
 const bank=board([[4,1.65,.3]]);const aim={dx:1,dz:-1,power:.85};
 assert.equal(predictShotTrace(bank,aim).targetId,bank.balls[1].id);
 bank.charge=5;assert.equal(predictShotTrace(bank,aim).targetId,bank.balls[1].id);assert.equal(predictShotTrace(bank,aim).path.at(-1).kind,'merge');
 const multi=board([[4,-1.66,1.33]]);multi.currentBall.x=2.8;multi.currentBall.z=4.2;
 assert.equal(predictShotTrace(multi,{dx:1,dz:-.3,power:1}).targetId,null);
});
test('moving ghost selects an existing moving target without spawning in live state',()=>{
 const g=board();g.currentBall.z=2;const prior=g.currentId;g.shoot(0,-1,.12);g.step();
 const before=JSON.stringify(g);assert.ok(g.launchCandidate().ghost);
 assert.equal(predictShotTrace(g,straight(.9)).targetId,prior);assert.equal(JSON.stringify(g),before);
});
test('fear eases on, rises with pull, relaxes after loss of aim, prioritizes physical reactions',()=>{
 const a=newAimThreat(1),b=newAimThreat(2);
 const advance=(state,seconds,power,physical=false,fps=60)=>{for(let i=0;i<seconds*fps;i++)updateAimThreat(state,1/fps,power,physical);};
 advance(a,.5,.28);assert.equal(a.face,'aim');const worry=a.level;assert.ok(worry>.3&&worry<.65);
 advance(a,.5,.9);assert.equal(a.face,'terror');assert.ok(a.level>worry+.3);
 assert.ok(Math.abs(a.x*a.y*a.z-1)<1e-10);
 updateAimThreat(a,1/60,.61);assert.equal(a.face,'terror');updateAimThreat(a,1/60,.56);assert.equal(a.face,'aim');
 advance(a,.5,null);advance(b,.5,.8);assert.equal(a.face,null);assert.equal(a.level,0);assert.deepEqual([a.x,a.y,a.z,a.swayX,a.swayZ],[1,1,1,0,0]);assert.equal(b.face,'terror');
 advance(b,.5,.8,true);assert.equal(b.face,null);assert.equal(b.level,0);
 const slow=newAimThreat(5),fast=newAimThreat(5);advance(slow,.5,.9,false,30);advance(fast,.5,.9,false,120);assert.ok(Math.abs(slow.level-fast.level)<.001);
});

test('held fear has short trembling bursts, genuine quiet gaps and a persistent face',()=>{
 const sample=(shooter,target,power=.95,fps=120)=>{
  const state=newAimThreat(21),s=radiusFor(shooter),r=radiusFor(target);
  let peak=0,bursts=0,quiet=0,maxQuiet=0,lastActive=false,run=0,maxRun=0;
  for(let i=0;i<8*fps;i++){
   updateAimThreat(state,1/fps,power,false,s/r);
   assert.equal(state.face,power>=.66?'terror':'aim');
   assert.ok(Math.abs(state.x*state.y*state.z-1)<1e-10);
   const active=state.burst>0;
   if(active&&!lastActive)bursts++;
   if(active){run+=1/fps;maxRun=Math.max(maxRun,run);quiet=0;}
   else{quiet+=1/fps;maxQuiet=Math.max(maxQuiet,quiet);run=0;assert.deepEqual([state.x,state.y,state.z,state.swayX,state.swayZ],[1,1,1,0,0]);}
   peak=Math.max(peak,r*Math.max(Math.abs(state.x-1),Math.abs(state.y-1),Math.abs(state.z-1),Math.hypot(state.swayX,state.swayZ)));
   lastActive=active;
  }
  return {peak,bursts,maxQuiet,maxRun};
 };
 const equal=sample(2,2),large=sample(2,128),largest=sample(2,2048),reverse=sample(2048,2),worried=sample(2,2,.28);
 assert.ok(equal.bursts>=5&&equal.maxQuiet>.5&&equal.maxRun<.42);
 assert.ok(large.peak<equal.peak*.65&&largest.peak<large.peak&&large.bursts<equal.bursts&&largest.bursts<=large.bursts);
 assert.ok(large.maxQuiet>equal.maxQuiet&&largest.maxQuiet>large.maxQuiet);
 assert.ok(reverse.peak<equal.peak*1.35&&reverse.bursts<=equal.bursts+2);
 assert.ok(worried.peak<equal.peak&&worried.maxRun<equal.maxRun);
 const half=sample(2,2,.95,60);assert.ok(Math.abs(half.bursts-equal.bursts)<=1&&Math.abs(half.peak-equal.peak)<.006);
});

test('retargeting and physical interruptions relax the ongoing burst with no new shiver',()=>{
 const old=newAimThreat(1),next=newAimThreat(2);
 for(let i=0;i<11;i++)updateAimThreat(old,1/60,.95,false,1);
 assert.ok(old.burst>.5);
 for(let i=0;i<30;i++){
  updateAimThreat(old,1/60,null);updateAimThreat(next,1/60,.95,false,.4);
 }
 assert.equal(old.burst,0);assert.equal(old.face,null);assert.equal(old.swayX,0);assert.equal(next.face,'terror');
 for(let i=0;i<30;i++)updateAimThreat(next,1/60,.95,true,.4);
 assert.equal(next.burst,0);assert.equal(next.face,null);assert.equal(next.swayX,0);
});
