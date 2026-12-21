import test from 'node:test';
import assert from 'node:assert/strict';
import {PoolGame,config,ultimateRadiusScale} from '../src/game.js';
import {arenas,fitsArena} from '../src/arenas.js';
import {PlayerProgression} from '../src/progression.js';
import {gradeRun} from '../src/run-report.js';
import {predictShotTrace} from '../src/aim-prediction.js';
const advance=(g,phase='ready')=>{for(let i=0;i<3200&&g.phase==='moving';i++)g.step();assert.equal(g.phase,phase);};
function seedUltimate(g){g.balls=[[2048,0,g.settings.spawnZ],[2048,0,1.25],[4,2.4,3.8],[8,-2.2,2.1],[16,1.7,-2.2],[32,-1.7,-4.1],[2,0,-.8]].map(([v,x,z])=>g.createBall(v,x,z));g.currentId=g.balls[0].id;g.highest=2048;}

test('real Ultimate waits through both settles, carries largest three identities, preserves queue and cumulative run, and visits a locked board',()=>{
 let draws=0;const p=new PlayerProgression();const g=new PoolGame({random:()=>{draws++;return .99;},onJourney:()=>true,onProgress:e=>p.record(e)});seedUltimate(g);g.nextValue=16;g.secondNextValue=64;g.charge=4;
 assert.ok(g.shoot(0,-1,.65));advance(g,'transition');assert.equal(g.tableId,'classic');assert.equal(g.ultimateTipAngle,0);assert.equal(g.shockwaves.length,0);assert.equal(g.ultimateGrowth,null);
 assert.equal(g.launchCandidate(),null);assert.equal(g.swapNext(),false);const old=g.balls.slice().sort((a,b)=>b.value-a.value||a.id-b.id).slice(0,3);assert.deepEqual(g.journey.carry.map(c=>c.id),old.map(b=>b.id));
 const score=g.score,charge=g.charge,shotCount=g.shotCount;assert.equal(draws,0);assert.deepEqual([g.nextValue,g.secondNextValue],[16,64]);
 assert.ok(g.commitJourney());assert.equal(g.tableId,'crystal');assert.equal(g.boardsReached,2);assert.equal(p.run.table,'crystal');assert.equal(p.selectedTable,'classic');assert.equal(g.journey.committed,true);
 assert.deepEqual(g.balls,old);assert.equal(g.score,score);assert.equal(g.charge,charge);assert.equal(g.shotCount,shotCount);assert.equal(g.ultimateCount,1);assert.deepEqual([g.nextValue,g.secondNextValue],[16,64]);
 for(const b of g.balls)assert.ok(fitsArena(g.settings.arena,b.x,b.z,b.radius));
 assert.ok(g.finishJourney());assert.equal(g.currentBall.value,16);assert.equal(g.nextValue,64);assert.equal(draws,1);assert.equal(g.score,score);
 g.reset();assert.equal(g.tableId,'classic');assert.equal(g.boardsReached,1);assert.equal(g.ultimateCount,0);assert.equal(g.score,0);assert.deepEqual([g.nextValue,g.secondNextValue],[2,2]);
});

test('all carry paths accept three maximum-radius heroes, retain positive separation and protect launch circle',()=>{
 for(const a of arenas)for(const count of [1,11,19,100]){
  const g=new PoolGame({table:a.id,onJourney:()=>true});g.ultimateCount=count;g.radiusScale=ultimateRadiusScale(count);g.balls=[g.createBall(2048,0,-4),g.createBall(2048,-2,0),g.createBall(2048,2,0)];g.pendingJourney=1;g.beginJourney();
  const {arena,carry}=g.journey;assert.equal(carry.length,3);assert.deepEqual(carry.map(c=>c.id),g.balls.map(b=>b.id));
  for(const c of carry){assert.ok(fitsArena(arena,c.to.x,c.to.z,c.ball.radius));assert.ok(Math.hypot(c.to.x,c.to.z-arena.spawnZ)>c.ball.radius+config.spawnZoneRadius);for(const d of carry)if(c.id<d.id)assert.ok(Math.hypot(c.to.x-d.to.x,c.to.z-d.to.z)>c.ball.radius+d.ball.radius+.001);}
  g.commitJourney();assert.ok(g.finishJourney());assert.equal(g.phase,'ready');
 }
});

test('simultaneous Ultimates advance two stages, Infinity wraps to Classic II, starting Infinity is only one board',()=>{
 const g=new PoolGame({table:'infinity',onJourney:()=>true});assert.equal(gradeRun(g).board,'D');
 g.balls=[g.createBall(2048,-1,-4),g.createBall(2048,1,-4),g.createBall(2048,-1,2),g.createBall(2048,1,2)];g.currentId=null;g.phase='moving';g.highest=2048;g.merge(0,1,2048);g.merge(0,1,2048);assert.equal(g.pendingJourney,2);
 advance(g,'transition');assert.equal(g.journey.name,'Crystal II');g.commitJourney();assert.equal(g.boardsReached,3);assert.equal(g.boardName,'Crystal II');g.finishJourney();assert.equal(g.balls.length,1);
 g.reset();assert.equal(g.tableId,'infinity');assert.equal(g.boardName,'Infinity');assert.equal(g.boardsReached,1);
 g.pendingJourney=1;g.balls=[];g.beginJourney();assert.equal(g.journey.name,'Classic II');
});

test('two locked NEXTs swap without RNG or discovery, including flow ghost; fallback only uses fitting second',()=>{
 let draws=0;const g=new PoolGame({random:()=>{draws++;return 0;}});g.highest=2048;g.nextValue=8;g.secondNextValue=2;const id=g.currentBall.id,known=[...g.tierDiscovered];
 assert.ok(g.swapNext());assert.deepEqual([g.nextValue,g.secondNextValue],[2,8]);assert.equal(g.currentBall.id,id);assert.equal(draws,0);assert.deepEqual([...g.tierDiscovered],known);
 g.balls.push(g.createBall(2048,0,config.spawnZ));g.currentBall.x=1.52;g.shoot(0,-1,.27);g.step();assert.ok(g.swapNext());assert.equal(g.nextValue,8);assert.equal(g.launchCandidate(),null);assert.ok(g.swapNext());
 for(let i=0;i<120&&!g.launchCandidate();i++)g.step();assert.equal(g.launchCandidate().value,2);predictShotTrace(g,{dx:0,dz:-1,power:.4});assert.equal(draws,0);
 g.swapNext();advance(g);assert.equal(g.currentBall.value,2);assert.equal(g.nextValue,8);assert.equal(draws,1);
 g.reset();g.nextValue=8;g.secondNextValue=16;g.balls=[g.createBall(2048,0,config.spawnZ)];g.currentId=null;g.phase='moving';assert.equal(g.spawnNext(),false);assert.equal(g.phase,'gameover');
});

test('real points are attributed to active board, global points/XP and starting selection survive a journey',()=>{
 const p=new PlayerProgression();const g=new PoolGame({random:()=>0,onProgress:e=>p.record(e)});seedUltimate(g);g.shoot(0,-1,.65);advance(g);assert.equal(g.tableId,'crystal');const before=g.score;
 assert.equal(p.tableScores.classic,before);assert.equal(p.tableScores.crystal,0);assert.equal(p.selectedTable,'classic');
 const b=g.currentBall;g.balls=[b,g.createBall(2,b.x,b.z-.9)];g.shoot(0,-1,.3);advance(g);assert.equal(g.score,before+4);assert.equal(p.tableScores.crystal,4);assert.equal(p.stats.highScore,before+4);assert.equal(p.stats.totalScore,before+4);
 assert.deepEqual(gradeRun({score:6420,highest:256,shotCount:64,runBanks:13,runChainBonuses:20,boardsReached:3}).overall,'A');
});
