import test from 'node:test';
import assert from 'node:assert/strict';
import {PoolGame,config} from '../src/game.js';
import {loadDiscoveries,saveDiscoveries,loadTierDiscoveries,saveTierDiscoveries,tierDiscoveryId} from '../src/roster.js';
import {predictShotTrace} from '../src/aim-prediction.js';
import {DiscoverySequence} from '../src/discovery-reveal.js';
import {gradeRun} from '../src/run-report.js';
const memory=()=>{const data=new Map();return {getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value)};};
const ids=entries=>entries.map(({value,stage})=>tierDiscoveryId(value,stage));
function settle(g){for(let i=0;i<2400&&g.phase==='moving';i++)g.step();assert.equal(g.phase,'ready');}

test('legacy species migrate as base only, later stage sightings survive reload without inventing their base',()=>{
  const storage=memory();saveDiscoveries(storage,[2,4,8]);
  const initial=loadTierDiscoveries(storage);assert.deepEqual([...initial],['2:0','4:0','8:0']);saveTierDiscoveries(storage,initial);
  const g=new PoolGame({discovered:loadDiscoveries(storage),tierDiscovered:initial,onDiscover:d=>saveDiscoveries(storage,d),onTierDiscover:d=>saveTierDiscoveries(storage,d)});
  g.ultimateCount=1;g.discover(16);g.discover(16);g.discover(4096);
  assert.deepEqual([...loadTierDiscoveries(storage)],['2:0','4:0','8:0','16:1']);assert.ok(loadDiscoveries(storage).includes(16));
  const repeat=new PoolGame({discovered:loadDiscoveries(storage),tierDiscovered:loadTierDiscoveries(storage)});
  assert.ok(repeat.discovered.has(16));assert.ok(!repeat.tierDiscovered.has('16:0'));
  repeat.discover(16);assert.ok(repeat.tierDiscovered.has('16:0'));
  assert.ok(!repeat.tierDiscovered.has('4096:1'));
});

test('actual base merge announces once; NEXT, candidate and prediction remain unearned',()=>{
  const batches=[];const g=new PoolGame({random:()=>0,onTierDiscover:(_,fresh)=>batches.push(ids(fresh))});
  assert.equal(batches.length,0);assert.deepEqual([...g.tierDiscovered],['2:0']);
  g.balls.push(g.createBall(2,0,3.8));g.nextValue=8;const before=[...g.tierDiscovered];
  assert.equal(predictShotTrace(g,{dx:0,dz:-1,power:.44}).path.at(-1).kind,'merge');assert.deepEqual([...g.tierDiscovered],before);
  g.nextValue=2;g.shoot(0,-1,.44);settle(g);assert.deepEqual(batches,[['4:0']]);
  assert.equal(g.discovered.size,2);g.reset();g.setTable('capsule');assert.deepEqual(batches,[['4:0']]);assert.ok(g.tierDiscovered.has('4:0'));
});

test('real Ultimate upgrades distinct survivors, excludes the consumed pair, then actual later spawn earns its exact stage',()=>{
  const batches=[],progress=[];const g=new PoolGame({random:()=>0,discovered:[2,4,8,2048],onTierDiscover:(_,fresh)=>batches.push(ids(fresh)),onProgress:event=>progress.push(event)});
  g.balls=[g.createBall(2048,-1.1,-5),g.createBall(2048,1.1,-5),g.createBall(2,-2,0),g.createBall(2,2,0),g.createBall(4,0,2),g.createBall(8,0,-1.5)];g.phase='moving';g.currentId=null;g.highest=2048;g.nextValue=16;
  g.step();assert.equal(g.ultimateCount,1);assert.deepEqual(batches,[['2:1','4:1','8:1']]);assert.ok(!g.tierDiscovered.has('2048:1'));assert.ok(!g.tierDiscovered.has('16:1'));
  assert.equal(progress.filter(e=>e.type==='discovery').length,0);
  settle(g);assert.equal(g.currentBall.value,16);assert.ok(g.tierDiscovered.has('16:1'));assert.ok(!g.tierDiscovered.has('16:0'));assert.equal(g.discovered.size,5);
  g.nextValue=32;g.currentBall.z=1.5;g.shoot(0,-1,.12);g.step();assert.ok(g.launchCandidate()?.ghost);g.launchCandidate();predictShotTrace(g,{dx:1,dz:0,power:.2});assert.ok(!g.tierDiscovered.has('32:1'));
  assert.ok(g.shoot(1,0,.2));assert.ok(g.tierDiscovered.has('32:1'));
  const snapshot=[...g.tierDiscovered];g.reset();assert.deepEqual([...g.tierDiscovered],snapshot);assert.equal(g.ultimateCount,0);
});

test('same-step double Ultimate records each exact surviving stage, including the second pair only at its prior stage',()=>{
  const batches=[];const g=new PoolGame({discovered:[2,2048],onTierDiscover:(_,fresh)=>batches.push(ids(fresh))});
  g.balls=[...[-2.8,1.3].flatMap(z=>[-1.1,1.1].map(x=>g.createBall(2048,x,z))),g.createBall(2,0,-5.7)];g.currentId=null;g.phase='moving';g.highest=2048;
  g.step();assert.equal(g.ultimateCount,2);assert.deepEqual(batches,[['2048:1','2:1'],['2:2']]);assert.ok(!g.tierDiscovered.has('2048:2'));assert.equal(g.discovered.size,2);
  assert.deepEqual([...g.runTierDiscovered],['2:0','2048:0','2048:1','2:1','2:2']);
});

test('run ledger counts already-known species and exact survivor tiers without loading lifetime history',()=>{
  const saved=new Set(Array.from({length:33},(_,i)=>tierDiscoveryId(2**(i%11+1),Math.floor(i/11))));
  const batches=[];const g=new PoolGame({random:()=>0,tierDiscovered:saved,onTierDiscover:(_,fresh)=>batches.push(ids(fresh))});
  assert.deepEqual([...g.runTierDiscovered],['2:0']);assert.equal(gradeRun(g).evolutions,1);
  // Represent creatures earned earlier in this run; their identities already
  // exist in the lifetime save, but must count once again in the new run.
  g.discoverTierValues([2,4,8,2048,4,4096]);
  g.balls=[g.createBall(2048,-1.1,-5),g.createBall(2048,1.1,-5),g.createBall(2,-2,0),g.createBall(4,2,0),g.createBall(8,0,2)];
  g.phase='moving';g.currentId=null;g.highest=2048;g.nextValue=16;g.secondNextValue=2;
  g.step();assert.equal(g.ultimateCount,1);
  assert.deepEqual([...g.runTierDiscovered],['2:0','4:0','8:0','2048:0','2:1','4:1','8:1']);
  assert.equal(gradeRun(g).tier,2);assert.equal(batches.length,0);
  settle(g);assert.equal(g.tableId,'crystal');assert.equal(g.currentBall.value,16);
  assert.ok(g.runTierDiscovered.has('16:1'));assert.ok(!g.runTierDiscovered.has('16:0'));
  g.discover(16);g.discover(4096);assert.equal(g.runTierDiscovered.size,8);assert.equal(batches.length,0);
  assert.ok(g.shoot(0,1,.2));g.step();const before=[...g.runTierDiscovered];
  g.swapNext();g.launchCandidate();predictShotTrace(g,{dx:0,dz:-1,power:.4});
  assert.deepEqual([...g.runTierDiscovered],before);
  g.reset();assert.equal(g.tableId,'classic');assert.deepEqual([...g.runTierDiscovered],['2:0']);
  assert.deepEqual(g.tierDiscovered,saved);assert.equal(batches.length,0);
});

test('reveal queue staggers across slots, preserves repeated slot stage order, and clear discards stale animation',()=>{
  const queue=new DiscoverySequence();const events=[{value:4,stage:0},{value:4,stage:1},{value:8,stage:1},{value:4,stage:2},{value:8,stage:2}];queue.enqueue(events);
  const seen=[];for(let i=0;i<260;i++){const {began}=queue.advance(.01);if(began)seen.push({...began,time:i/100});}
  assert.equal(seen.length,events.length);assert.deepEqual(seen.filter(e=>e.value===4).map(e=>e.stage),[0,1,2]);assert.ok(seen[1].time-seen[0].time>=.09);assert.ok(seen.find(e=>e.value===4&&e.stage===1).time-seen[0].time>=.8);
  queue.enqueue(events);queue.advance(.1);queue.clear();assert.deepEqual(queue.advance(1),{began:null,ended:[]});
});

test('Ultimate group waits .42s and later discoveries keep its ordering without delaying the game',()=>{
  const sequence=new DiscoverySequence();sequence.enqueue([{value:4,stage:1},{value:8,stage:1}],.42);sequence.enqueue([{value:16,stage:1}]);
  for(let i=0;i<41;i++)assert.equal(sequence.advance(.01).began,null);
  assert.equal(sequence.advance(.02).began.value,4);
  assert.equal(sequence.advance(.095).began.value,8);
  assert.equal(sequence.advance(.095).began.value,16);
});
