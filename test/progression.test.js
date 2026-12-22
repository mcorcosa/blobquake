import test from 'node:test';
import assert from 'node:assert/strict';
import { achievements, levelThresholds, playerLevel, PlayerProgression, progressionKey } from '../src/progression.js';
import { initializeAchievementRevision, achievementRevisionKey, discoveryKey, tierDiscoveryKey } from '../src/save.js';
import { arenas } from '../src/arenas.js';
import { PoolGame, radiusFor } from '../src/game.js';
import { predictShot } from '../src/aim-prediction.js';
import { loadDiscoveries, saveDiscoveries, tierDiscoveryId, saveTierDiscoveries, loadTierDiscoveries, roster } from '../src/roster.js';

const memoryStorage=()=>{const map=new Map();return {getItem:key=>map.get(key)??null,setItem:(key,value)=>map.set(key,value),removeItem:key=>map.delete(key)};};
const settle=game=>{
  for(let i=0;i<2400&&game.phase==='moving';i++) game.step();
  assert.notEqual(game.phase,'moving');
};
function fixture(table='classic',discovered=[]) {
  const storage=memoryStorage(),rewards=[],events=[];
  saveDiscoveries(storage,discovered);
  const progress=new PlayerProgression(storage,r=>rewards.push(r));
  const game=new PoolGame({table,random:()=>0,discovered:loadDiscoveries(storage),onDiscover:d=>saveDiscoveries(storage,d),onTierDiscover:d=>{saveTierDiscoveries(storage,d);progress.record({type:"tier-discovery",discoveries:d});},
    onProgress:e=>{events.push(e);progress.record(e);}});
  progress.record({type:'discovery',count:game.discovered.size});
  return {game,progress,storage,rewards,events};
}

test('approved catalog independently totals 80 awards, 5000 XP and exact level boundaries',()=>{
  assert.equal(new Set(achievements.map(a=>a.id)).size,80);
  const groups=Object.entries(Object.groupBy(achievements,a=>a.category)).map(([k,a])=>[k,a.length,a.reduce((s,b)=>s+b.xp,0)]);
  assert.deepEqual(groups,[['Journey',8,500],['Report cards',12,1270],['Discovery',12,855],
    ['Board scores and specials',24,1220],['Trick shots',14,470],['Career',10,685]]);
  assert.deepEqual(levelThresholds,[0,150,300,450,600,800,1000,1200,1400,1600,1800,2000,2200,2400,2600,2800,3000,3200,3400,3600]);
  for(let i=1;i<levelThresholds.length;i++) {
    assert.equal(playerLevel(levelThresholds[i]-1),i);
    assert.equal(playerLevel(levelThresholds[i]),i+1);
  }
  assert.equal(playerLevel(5000),20);
});

const merge=(extra={})=>({type:'merge',value:32,award:32,score:32,boardScore:32,shotMerges:1,shotWaves:0,cushions:0,bumpers:0,z:-2,...extra});
const allVariants=(stages=8)=>new Set(Array.from({length:stages},(_,stage)=>roster.map(b=>tierDiscoveryId(b.value,stage))).flat());
const perfectReport=()=>({type:'run-end',score:200000,shotCount:100,runBanks:35,runChainBonuses:40,
  runTierDiscovered:allVariants(),boardsReached:8,ultimateCount:7});

test('real chain accrues only approved combo XP; aim prediction cannot change progression or discoveries',()=>{
  const {game,progress,storage,rewards}=fixture('classic',[2,4]);
  game.highest=4;
  game.balls.push(game.createBall(2,0,3.8),game.createBall(4,0,3.02));
  const before=storage.getItem(progressionKey);
  predictShot(game,{dx:0,dz:-1,power:.44});
  assert.equal(storage.getItem(progressionKey),before);
  assert.equal(game.shoot(0,-1,.44),true);settle(game);
  assert.equal(game.score,12);assert.equal(progress.xp,5);
  assert.deepEqual(rewards.flatMap(r=>r.achievements.map(a=>a.id)),['shotMerges-2']);
  assert.deepEqual(loadDiscoveries(storage),[2,4,8]);
  assert.equal(new PlayerProgression(storage).xp,5);
  game.reset();assert.equal(progress.xp,5);
});

test('only committed journey grants all skipped stages, once per profile',()=>{
  const p=new PlayerProgression();const g=new PoolGame({onProgress:e=>p.record(e),onJourney:()=>true});
  g.balls=[];g.pendingJourney=3;g.beginJourney();
  assert.equal(p.xp,0);assert.equal(g.commitJourney(),true);
  assert.deepEqual([...p.earned],['stageReached-2','stageReached-3','stageReached-4']);
  assert.equal(p.xp,90);assert.equal(g.commitJourney(),false);
  g.finishJourney();g.reset();p.record({type:'journey',table:'classic',boardsReached:9});
  assert.equal(p.xp,500);p.record({type:'journey',table:'classic',boardsReached:17});assert.equal(p.xp,500);
});

test('report credit only after real loss; duplicate end, replay and abandoned run do not credit',()=>{
  const {game,progress,events}=fixture();
  const report=perfectReport();
  Object.assign(game,{score:report.score,shotCount:report.shotCount,runBanks:report.runBanks,
    runChainBonuses:report.runChainBonuses,runTierDiscovered:report.runTierDiscovered,boardsReached:8,ultimateCount:7});
  assert.equal(progress.xp,0);
  game.balls=[game.createBall(2048,0,game.settings.spawnZ)];game.currentId=null;
  game.nextValue=256;game.secondNextValue=256;game.phase='moving';
  assert.equal(game.spawnNext(),false);assert.equal(game.phase,'gameover');
  assert.equal(events.at(-1).type,'run-end');assert.equal(progress.xp,320);
  assert.equal(progress.stats.sStyle,1);assert.equal(progress.stats.sAll,1);
  game.spawnNext();assert.equal(progress.stats.sStyle,1);
  game.reset();assert.equal(progress.stats.sStyle,1);
  Object.assign(game,{score:200000,shotCount:100,runBanks:75});game.reset();
  assert.equal(progress.stats.sStyle,1);
  const below={...report,score:199999,runBanks:34,runTierDiscovered:new Set([...allVariants()].slice(0,69))};
  progress.record(below);assert.equal(progress.stats.sStyle,1);assert.equal(progress.stats.sScore,1);
  assert.equal(progress.stats.sEvolutions,1);assert.equal(progress.stats.sOverall,1);
});

test('exact tiers complete independently, dedup across reload, and ignore phantom preview',()=>{
  const storage=memoryStorage(),p=new PlayerProgression(storage),ids=allVariants(8);
  ids.delete('2048:1');p.record({type:'tier-discovery',discoveries:ids});
  assert.equal(p.stats.higherVariants,76);assert.equal(p.stats.completeTier2,10);
  assert.equal(p.earned.has('completeTier2-11'),false);
  for(const tier of [3,5,8])assert.ok(p.earned.has(`completeTier${tier}-11`));
  ids.add('2048:1');p.record({type:'tier-discovery',discoveries:ids});assert.equal(p.xp,855);
  const reload=new PlayerProgression(storage);reload.record({type:'tier-discovery',discoveries:ids});assert.equal(reload.xp,855);
  const f=fixture();f.game.highest=2048;f.game.nextValue=128;f.game.secondNextValue=256;
  f.game.swapNext();predictShot(f.game,{dx:0,dz:-1,power:.4});assert.equal(f.progress.stats.discovered,1);
  assert.equal(f.progress.stats.higherVariants,0);
});

test('real Ultimate credits exact-tier survivors and journey without crediting its unspawned preview',()=>{
  const f=fixture(),g=f.game;
  g.balls=[[2048,0,g.settings.spawnZ],[2048,0,1.25],[4,2.4,3.8],[8,-2.2,2.1],[16,1.7,-2.2]]
    .map(args=>g.createBall(...args));
  g.currentId=g.balls[0].id;g.highest=2048;g.nextValue=32;g.secondNextValue=256;
  assert.ok(g.shoot(0,-1,.65));settle(g);assert.equal(g.tableId,'crystal');
  assert.ok(f.progress.earned.has('stageReached-2'));assert.ok(f.progress.earned.has('higherVariants-1'));
  assert.ok(g.tierDiscovered.has('32:1'));assert.equal(g.tierDiscovered.has('256:1'),false);
  assert.equal(g.tierDiscovered.has('2048:1'),false);
  assert.equal(f.progress.stats.higherVariants,[...g.tierDiscovered].filter(id=>id.endsWith(':1')).length);
});

test('board score and special counts attach to actual board during a run, including revisits; reset clears per-run counters',()=>{
  const p=new PlayerProgression();
  p.record(merge({score:50000,boardScore:9999}));assert.equal(p.tableScores.classic,9999);
  p.record({type:'shot-end',merges:1,escaped:true});
  p.record({type:'journey',table:'crystal',boardsReached:2});
  for(let i=0;i<4;i++)p.record(merge({score:52000,boardScore:10000,cushions:1}));
  assert.equal(p.stats.crystalBanks,4);assert.ok(p.earned.has('tableScore-crystal-10000'));
  p.record({type:'journey',table:'classic',boardsReached:9});
  p.record(merge({score:54000,boardScore:10000}));assert.ok(p.earned.has('tableScore-classic-10000'));
  for(let i=0;i<2;i++)p.record({type:'shot-end',merges:1,escaped:true});assert.ok(p.earned.has('classicEscapes-3'));
  p.record({type:'journey',table:'crystal',boardsReached:10});
  p.record(merge({cushions:1}));assert.ok(p.earned.has('crystalBanks-5'));
  p.record({type:'run',table:'volcano'});
  for(let i=0;i<6;i++)p.record(merge({wave:true}));
  p.record({type:'run',table:'volcano'});
  for(let i=0;i<4;i++)p.record(merge({wave:true}));
  assert.equal(p.stats.volcanoWaves,6);assert.ok(!p.earned.has('volcanoWaves-10'));
  p.record({type:'journey',table:'hourglass',boardsReached:2});
  p.record(merge({wave:true,z:-1}));p.record(merge({wave:true,z:1}));assert.ok(p.earned.has('hourglassHalves-2'));
});

test('Joker Quasar trick only credits physical rebound followed by successful match; no repeated credit',()=>{
  const {game,progress,events}=fixture();
  game.charge=5;game.balls.push(game.createBall(2048,-1.4,2.1),game.createBall(4,1.9,-1.6));
  game.shoot(0,-1,.8);settle(game);
  const event=events.find(e=>e.type==='merge');assert.equal(event.jokerMatch,true);assert.equal(event.jokerQuasarMatch,true);
  assert.ok(progress.earned.has('jokerQuasarMatch-1'));assert.equal(game.score,16);
  const miss=fixture();miss.game.charge=5;miss.game.balls.push(miss.game.createBall(2048,0,2.1));miss.game.shoot(0,-1,1);settle(miss.game);
  assert.equal(miss.progress.stats.jokerQuasarMatch,0);
  const direct=fixture('infinity');direct.game.charge=5;direct.game.currentBall.z=.71;direct.game.balls.push(direct.game.createBall(4,0,0));
  direct.game.shoot(0,-1,.3);settle(direct.game);assert.equal(direct.progress.stats.infinityJokers,1);assert.equal(direct.progress.stats.jokerQuasarMatch,0);
});

test('all approved milestones can be earned once, total 5000 XP after reload',()=>{
  const storage=memoryStorage();let received=0;const p=new PlayerProgression(storage,r=>received+=r.achievements.reduce((s,a)=>s+a.xp,0));
  p.record({type:'tier-discovery',discoveries:allVariants()});
  p.record({type:'journey',table:'classic',boardsReached:9});
  for(const a of arenas) {
    p.record({type:'journey',table:a.id,boardsReached:9});
    for(let i=0;i<12;i++){
      p.record(merge({award:50000,score:50000,boardScore:50000,cushions:3,bumpers:3,shotMerges:8,
        shotWaves:5,wave:true,waveInduced:true,z:i%2?1:-1,jokerMatch:true,jokerQuasarMatch:true}));
      p.record({type:'shot-end',merges:8,escaped:true});
    }
  }
  for(let i=96;i<15000;i++)p.record(merge({award:50000,cushions:1}));
  for(let i=0;i<50;i++){if(i)p.record({type:'run',table:'classic'});p.record(perfectReport());}
  assert.deepEqual(achievements.filter(a=>!p.earned.has(a.id)),[]);assert.equal(p.xp,5000);assert.equal(received,5000);
  const reloaded=new PlayerProgression(storage);assert.equal(reloaded.xp,5000);assert.equal(reloaded.level,20);
});

test('one-time revision clears only legacy keys; failed marker/removal retries never wipe new saves',()=>{
  const keys=['blobquake-player-xp-v1','blobquake-discoveries-v1','blobquake-tier-discoveries-v1'];
  const storage=memoryStorage();
  for(const k of [...keys,'blobquake-muted-v1','unrelated'])storage.setItem(k,'old');
  initializeAchievementRevision(storage);assert.ok(keys.every(k=>storage.getItem(k)===null));
  assert.equal(storage.getItem(achievementRevisionKey),'1');assert.equal(storage.getItem('blobquake-muted-v1'),'old');
  assert.equal(storage.getItem('unrelated'),'old');
  const p=new PlayerProgression(storage);p.record({type:'discovery',count:4});saveDiscoveries(storage,[2,4,8,16]);
  saveTierDiscoveries(storage,new Set(['2:0','2:1']));
  const serialized=[progressionKey,discoveryKey,tierDiscoveryKey].map(k=>storage.getItem(k));
  storage.setItem(keys[0],'new legacy');initializeAchievementRevision(storage);assert.equal(storage.getItem(keys[0]),'new legacy');
  assert.deepEqual([progressionKey,discoveryKey,tierDiscoveryKey].map(k=>storage.getItem(k)),serialized);
  storage.removeItem(achievementRevisionKey);const write=storage.setItem;storage.setItem=(k,v)=>{if(k===achievementRevisionKey)throw Error('denied');write(k,v);};
  initializeAchievementRevision(storage);initializeAchievementRevision(storage);assert.equal(storage.getItem(achievementRevisionKey),null);
  storage.setItem=write;initializeAchievementRevision(storage);assert.equal(storage.getItem(achievementRevisionKey),'1');
  assert.deepEqual([progressionKey,discoveryKey,tierDiscoveryKey].map(k=>storage.getItem(k)),serialized);
  assert.equal(new PlayerProgression(storage).xp,5);assert.ok(loadTierDiscoveries(storage).has('2:1'));
  storage.removeItem(achievementRevisionKey);storage.setItem(keys[1],'retry');
  const remove=storage.removeItem;storage.removeItem=k=>{if(k===keys[1])throw Error('denied');remove(k);};
  initializeAchievementRevision(storage);assert.equal(storage.getItem(achievementRevisionKey),null);
  storage.removeItem=remove;initializeAchievementRevision(storage);
  assert.equal(storage.getItem(keys[1]),null);assert.equal(storage.getItem(achievementRevisionKey),'1');
  assert.deepEqual([progressionKey,discoveryKey,tierDiscoveryKey].map(k=>storage.getItem(k)),serialized);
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
  assert.ok(shock.events.some(e=>e.type==="merge"&&e.independentPairs>=2));
  assert.ok(shock.events.some(e=>e.type==="merge"&&e.power<.1));
});

test('real multi-bank merges count distinct rails, but unrelated deflections cannot copy someone else\'s bank',()=>{
  const double=fixture();
  double.game.currentBall.x=2.8;double.game.currentBall.z=4.2;
  double.game.balls.push(double.game.createBall(2,-1.66,1.33));
  double.game.shoot(1,-.3,1);settle(double.game);
  assert.equal(double.events.find(e=>e.type==='merge').cushions,2);
  assert.ok(double.progress.earned.has('bankDepth-2'));
  const unrelated=fixture();
  unrelated.game.currentBall.x=2.3;unrelated.game.currentBall.z=1;
  unrelated.game.balls.push(unrelated.game.createBall(4,1.3,1),unrelated.game.createBall(4,.3,1));
  unrelated.game.shoot(1,0,.8);settle(unrelated.game);
  const merge=unrelated.events.find(e=>e.type==='merge');
  assert.equal(merge.value,8);assert.equal(merge.cushions,0);assert.equal(merge.deflected,true);
  assert.equal(unrelated.progress.stats.bankMerges,0);
});

test('a bank paid on the first actual merge does not count again on the resulting chain blob',()=>{
  const {game,progress,events}=fixture();
  game.balls=[[2,0,4.98],[2,1.65,.3],[4,-2,-3.4]].map(([v,x,z])=>game.createBall(v,x,z));
  game.currentId=game.balls[0].id;game.shoot(1,-1,.85);settle(game);
  assert.deepEqual(events.filter(e=>e.type==='merge').map(e=>[e.value,e.cushions]),[[4,1],[8,0]]);
  assert.equal(progress.stats.bankMerges,1);assert.equal(game.score,12);
  assert.equal(game.charge,2,'style bank and chain remain independent of XP deduplication');
});

test('repeated actual wall or bumper contacts while wedged count once until physical clearance',()=>{
  for(const id of ['classic','pinball','hourglass']) {
    const game=new PoolGame({table:id});const ball=game.currentBall;game.shoot(0,-1,.4);
    const arena=game.settings.arena;
    function contact() {
      if(id==='pinball') {
        const obstacle=arena.obstacles[0];ball.x=obstacle.x+obstacle.radius+ball.radius-.02;ball.z=obstacle.z;
        ball.vx=-3;ball.vz=0;
      } else if(id==='hourglass') {
        ball.x=0;ball.z=-game.settings.halfLength+ball.radius-.02;ball.vx=0;ball.vz=-3;
      } else {ball.x=game.settings.halfWidth-ball.radius+.02;ball.z=1;ball.vx=3;ball.vz=0;}
      game.keepInBounds(ball);
    }
    for(let i=0;i<30;i++)contact();
    const key=id==='pinball'?'bumpers':'cushions';assert.equal(game.trace(ball)[key],1,id);
    ball.x=0;ball.z=2;game.releaseBounceContacts(ball);contact();
    assert.equal(game.trace(ball)[key],2,id);
  }
});



