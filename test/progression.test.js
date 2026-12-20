import test from 'node:test';
import assert from 'node:assert/strict';
import { achievements, levelThresholds, playerLevel, PlayerProgression, progressionKey } from '../src/progression.js';
import { arenas } from '../src/arenas.js';
import { PoolGame, radiusFor } from '../src/game.js';
import { predictShot } from '../src/aim-prediction.js';
import { loadDiscoveries, saveDiscoveries } from '../src/roster.js';

const memoryStorage=()=>{const map=new Map();return {getItem:key=>map.get(key),setItem:(key,value)=>map.set(key,value)};};
const settle=game=>{
  for(let i=0;i<2400&&game.phase==='moving';i++) game.step();
  assert.notEqual(game.phase,'moving');
};
function fixture(table='classic',discovered=[]) {
  const storage=memoryStorage(),rewards=[],events=[];
  saveDiscoveries(storage,discovered);
  const progress=new PlayerProgression(storage,r=>rewards.push(r));
  const game=new PoolGame({table,random:()=>0,discovered:loadDiscoveries(storage),onDiscover:d=>saveDiscoveries(storage,d),
    onProgress:e=>{events.push(e);progress.record(e);}});
  progress.record({type:'discovery',count:game.discovered.size});
  return {game,progress,storage,rewards,events};
}

test('approved achievement catalog totals 6000 XP and each level/unlock boundary is exact',()=>{
  assert.equal(achievements.length,60);
  assert.equal(new Set(achievements.map(a=>a.id)).size,60);
  assert.equal(achievements.reduce((n,a)=>n+a.xp,0),6000);
  assert.deepEqual(levelThresholds,[0,50,125,225,325,450,575,725,875,1050,1225,1425,1625,1850,2075,2325,2600,2900,3200,3500]);
  for(let i=1;i<levelThresholds.length;i++) {
    assert.equal(playerLevel(levelThresholds[i]-1),i);
    assert.equal(playerLevel(levelThresholds[i]),i+1);
  }
  assert.equal(playerLevel(6000),20);
  assert.deepEqual(arenas.map(a=>a.level),[1,2,4,6,9,12,16,20]);
  const p=new PlayerProgression(memoryStorage());
  assert.equal(p.select('crystal'),false);
  assert.equal(p.select('made-up'),false);
});

test('real two-merge chain and launch escape earn 125 XP once, unlock Crystal, persist and reset cleanly',()=>{
  const {game,progress,storage,rewards}=fixture('classic',[2,4]);
  game.highest=4;
  game.balls.push(game.createBall(2,0,3.8),game.createBall(4,0,3.02));
  const saveBefore=storage.getItem(progressionKey);
  predictShot(game,{dx:0,dz:-1,power:.44});
  assert.equal(storage.getItem(progressionKey),saveBefore);
  assert.equal(progress.xp,0);
  assert.equal(game.shoot(0,-1,.44),true);settle(game);
  assert.equal(game.score,12);assert.equal(progress.xp,125);assert.equal(progress.level,3);
  assert.deepEqual(rewards.flatMap(r=>r.achievements.map(a=>a.name)),['First Contact','Meet the Family','Double Trouble','Close Call']);
  assert.deepEqual(rewards.flatMap(r=>r.tables.map(a=>a.id)),['crystal']);
  assert.equal(progress.select('crystal'),true);
  const saved=new PlayerProgression(storage);
  assert.equal(saved.xp,125);assert.equal(saved.selectedTable,'crystal');assert.deepEqual(loadDiscoveries(storage),[2,4,8]);
  game.setTable('crystal');assert.equal(game.score,0);assert.equal(game.highest,2);assert.equal(progress.xp,125);assert.equal(game.tableId,'crystal');
  saved.record({type:'discovery',count:3});assert.equal(saved.xp,125,'one-time credit');
});

test('three actual Pinball bumper contacts earn Pinball Wizard without counting them as cushions',()=>{
  const {game,progress,events}=fixture('pinball');
  game.currentBall.x=0;game.currentBall.z=-3.35;
  game.balls.push(game.createBall(2,-.6,-4.6));
  game.shoot(1,-.01,1);settle(game);
  const merge=events.find(e=>e.type==='merge');
  assert.ok(merge.bumpers>=3);assert.equal(merge.cushions,0);
  assert.ok(progress.earned.has('pinballHits-3'));
  assert.equal(progress.stats.bankMerges,0);
});

test('actual bank, deflection, shockwave and independent-pair events come from solver contacts',()=>{
  const bank=fixture();
  // Shoot right from a legal displaced ready position, then bounce back into the matching blob.
  bank.game.currentBall.x=2.3;bank.game.currentBall.z=1;
  bank.game.balls.push(bank.game.createBall(2,1.3,1));
  bank.game.shoot(1,0,.7);settle(bank.game);
  assert.ok(bank.events.some(e=>e.type==='merge'&&e.cushions>=1));
  assert.equal(bank.progress.stats.bankMerges,1);

  const deflection=fixture();
  const g=deflection.game;g.currentBall.x=0;g.currentBall.z=3;
  // A light shooter bounces backward from a much heavier blob into its match.
  g.balls.push(g.createBall(128,0,1.5),g.createBall(2,0,4.35));
  g.shoot(0,-1,1);settle(g);
  assert.ok(deflection.events.some(e=>e.type==='merge'&&e.deflected));

  const shock=fixture();const s=shock.game;
  s.currentBall.value=16;s.currentBall.radius=radiusFor(16);s.currentBall.z=1.65;
  s.balls.push(s.createBall(16,0,.45),s.createBall(2,1.5,.9),s.createBall(2,2.1,.9),s.createBall(8,-1.7,.9));
  s.shoot(0,-1,.07);settle(s);
  assert.ok(shock.events.some(e=>e.type==='merge'&&e.wave));
  assert.ok(shock.events.some(e=>e.type==='wave-end'&&e.pushed>=1));
  assert.ok(shock.progress.stats.independentPairs>=2);
  assert.equal(shock.progress.stats.gentleWave,1);
});

test('run-specific counters restart while lifetime totals, single-shot escapes and per-table high scores carry forward',()=>{
  const p=new PlayerProgression(memoryStorage());
  const merge={type:'merge',value:32,award:48,score:1050,cushions:2,bumpers:3,deflected:true,waveInduced:true,wave:true,ultimate:false,power:.3,z:-2,shotWaves:1,shotMerges:3,independentPairs:2};
  for(const a of arenas) {
    p.record({type:'run',table:a.id});
    p.record(merge);
    p.record({...merge,z:2,score:1100});
    p.record({type:'shot-end',merges:1,escaped:true});
    p.record({type:'shot-end',merges:0,escaped:false});
    assert.equal(p.run.streak,0);
  }
  assert.equal(p.stats.worldTour,8);assert.equal(p.stats.totalScore,16*48);assert.equal(p.stats.escapes,8);
  assert.equal(p.stats.hourglassHalves,2);assert.equal(p.stats.crystalBanks,2);assert.equal(p.stats.volcanoWaves,2);
  p.record({type:'run',table:'crystal'});p.record(merge);assert.equal(p.stats.crystalBanks,2);
  assert.equal(p.run.banks,1);
  p.record({type:'run',table:'volcano'});p.record(merge);assert.equal(p.stats.volcanoWaves,2);
  p.record({type:'board',values:[512,1024,2048]});assert.equal(p.stats.bigThree,1);
  p.record({...merge,shotWaves:4,power:.05,z:3,panicWave:true});assert.equal(p.stats.shotWaves,4);assert.equal(p.stats.panicWave,1);
});

test('Wild Blob credits actual merge points, and only its sufficiently large result counts a normal physical wave',()=>{
  for(const [target,expectedWaves] of [[4,0],[16,1]]){
    const {game,progress,events}=fixture();game.charge=5;game.currentBall.z=.71;
    game.balls.push(game.createBall(target,0,0));
    game.shoot(0,-1,.3);settle(game);
    assert.equal(events.filter(e=>e.type==='merge').length,1);
    assert.equal(events.filter(e=>e.type==='wave-end').length,expectedWaves);
    assert.equal(progress.stats.waves,expectedWaves);assert.equal(progress.stats.merges,1);
    assert.equal(progress.stats.totalScore,target*4);assert.equal(game.score,target*4);
    assert.equal(progress.earned.has('waves-1'),Boolean(expectedWaves));
    assert.ok(progress.earned.has('merges-1'));
  }
});

test('all sixty milestone reducers can award their exact XP once and preserve the max level on reload',()=>{
  // Synthetic domain events exercise long-run thresholds without pretending to
  // simulate a thousand ordinary player shots in the browser.
  const storage=memoryStorage();let received=0;
  const p=new PlayerProgression(storage,r=>received+=r.achievements.reduce((sum,a)=>sum+a.xp,0));
  p.record({type:'discovery',count:11});p.record({type:'board',values:[2,4,8,16,32,512,1024,2048]});
  const merge={type:'merge',value:1024,award:1024,score:25000,cushions:4,bumpers:3,deflected:true,waveInduced:true,wave:true,ultimate:false,power:.05,z:-2,shotWaves:4,shotMerges:5,independentPairs:2,panicWave:true};
  for(let i=0;i<1000;i++)p.record({...merge,ultimate:i<2});
  for(let i=0;i<50;i++)p.record({type:'shot-end',merges:1,escaped:true});
  p.record({type:'wave-end',pushed:10});
  for(const a of arenas) {
    p.record({type:'run',table:a.id});
    for(let i=0;i<10;i++)p.record({...merge,z:i%2?2:-2});
  }
  assert.equal(p.earned.size,60);assert.equal(p.xp,6000);assert.equal(received,6000);assert.equal(p.level,20);
  assert.equal(p.select('infinity'),true);
  p.record(merge);assert.equal(received,6000);
  const reload=new PlayerProgression(storage);assert.equal(reload.xp,6000);assert.equal(reload.selectedTable,'infinity');
});

test('bad save data and inaccessible local storage do not grant duplicate rewards or crash',()=>{
  const storage=memoryStorage();storage.setItem(progressionKey,JSON.stringify({stats:{merges:-3},earned:['merges-1','merges-1','unknown'],selectedTable:'infinity'}));
  const p=new PlayerProgression(storage);assert.equal(p.xp,25);assert.equal(p.stats.merges,0);assert.equal(p.selectedTable,'classic');
  p.record({type:'discovery',count:3});assert.equal(p.xp,50);
  const blocked=new PlayerProgression({getItem(){throw Error('denied');},setItem(){throw Error('denied');}});
  blocked.record({type:'discovery',count:3});assert.equal(blocked.xp,25);
});

test('unchanged progress reports skip redundant storage writes while a real milestone persists',()=>{
  let writes=0;const memory=memoryStorage();
  const storage={getItem:memory.getItem,setItem(key,value){writes++;memory.setItem(key,value);}};
  const progress=new PlayerProgression(storage);
  progress.record({type:'discovery',count:1});
  const before=writes;
  progress.record({type:'board',values:[]});progress.record({type:'discovery',count:1});
  assert.equal(writes,before);
  progress.record({type:'discovery',count:3});assert.equal(writes,before+1);
  assert.equal(new PlayerProgression(storage).xp,25);
});
