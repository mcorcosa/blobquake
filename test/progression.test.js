import test from 'node:test';
import assert from 'node:assert/strict';
import { achievements, legacyAchievements, levelThresholds, playerLevel, PlayerProgression, progressionKey, runSeries } from '../src/progression.js';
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

test('preserved original catalog and revised achievement/level boundaries are exact',()=>{
  assert.equal(legacyAchievements.length,60);
  assert.equal(legacyAchievements.reduce((n,a)=>n+a.xp,0),6000);
  assert.equal(achievements.length,132);
  assert.equal(new Set(achievements.map(a=>a.id)).size,132);
  assert.equal(achievements.reduce((n,a)=>n+a.xp,0),21800);
  assert.deepEqual(levelThresholds,[0,125,1200,3000,4000,4850,5550,6200,6850,7450,8050,8700,9300,9900,10500,11100,11800,12600,13400,14200]);
  for(let i=1;i<levelThresholds.length;i++) {
    assert.equal(playerLevel(levelThresholds[i]-1),i);
    assert.equal(playerLevel(levelThresholds[i]),i+1);
  }
  assert.equal(playerLevel(6000),7);assert.equal(playerLevel(14200),20);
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
  assert.equal(game.score,12);assert.equal(progress.xp,125);assert.equal(progress.level,2);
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

test('all original and new one-time milestone reducers earn exact XP and preserve maximum level on reload',()=>{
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
  assert.ok(legacyAchievements.every(a=>p.earned.has(a.id)));
  assert.equal(legacyAchievements.filter(a=>p.earned.has(a.id)).reduce((sum,a)=>sum+a.xp,0),6000);
  for(let run=0;run<48;run++) {
    p.record({type:'run',table:arenas[run%arenas.length].id});
    for(let i=0;i<25;i++)p.record({...merge,score:50000,z:i%2?2:-2});
  }
  assert.equal(p.earned.size,132);assert.equal(p.xp,21800);assert.equal(received,21800);assert.equal(p.level,20);
  assert.equal(p.select('infinity'),true);
  p.record(merge);assert.equal(received,21800);
  const reload=new PlayerProgression(storage);assert.equal(reload.xp,21800);assert.equal(reload.selectedTable,'infinity');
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


const scoringMerge=(overrides={})=>({type:'merge',value:4,award:4,score:4,cushions:0,bumpers:0,
  deflected:false,waveInduced:false,wave:false,ultimate:false,power:.5,z:-2,shotWaves:0,shotMerges:1,independentPairs:1,...overrides});

test('v1 backfill awards each saved board score once, freezes prior access before retroactive XP, and preserves selection',()=>{
  const storage=memoryStorage(),rewards=[];
  storage.setItem(progressionKey,JSON.stringify({version:1,stats:{merges:1,discovered:3,shotMerges:2,escapes:1},
    earned:['merges-1','discovered-3','shotMerges-2','escapes-1'],tableScores:{classic:50000,crystal:50000},selectedTable:'crystal'}));
  let p=new PlayerProgression(storage,r=>rewards.push(r));
  assert.equal(p.xp,475);assert.equal(p.level,2);assert.equal(p.selectedTable,'crystal');
  assert.deepEqual([...p.grandfatheredTables],['classic','crystal']);
  assert.equal(p.isUnlocked('capsule'),false);assert.equal(p.isUnlocked('infinity'),false);
  assert.equal(p.earned.size,10);assert.equal(p.stats.mergeRuns,0);
  const stored=JSON.parse(storage.getItem(progressionKey));assert.equal(stored.version,2);assert.deepEqual(stored.grandfatheredTables,['classic','crystal']);
  p=new PlayerProgression(storage,r=>rewards.push(r));assert.equal(p.xp,475);assert.equal(p.selectedTable,'crystal');
  p.record({type:'board',values:[2]});assert.equal(p.xp,475);assert.equal(rewards.length,0);
});

test('legacy Infinity access remains through lowered displayed level and later earned XP without repeated table notices',()=>{
  const storage=memoryStorage(),rewards=[];
  const stats=Object.fromEntries(legacyAchievements.map(a=>[a.stat,Math.max(...legacyAchievements.filter(other=>other.stat===a.stat).map(other=>other.target))]));
  storage.setItem(progressionKey,JSON.stringify({version:1,stats,earned:legacyAchievements.map(a=>a.id),selectedTable:'infinity'}));
  const p=new PlayerProgression(storage,r=>rewards.push(r));
  assert.equal(p.xp,6000);assert.equal(p.level,7);assert.equal(p.selectedTable,'infinity');
  assert.ok(arenas.every(a=>p.isUnlocked(a.id)));
  for(let run=0;run<4;run++) {
    p.record({type:'run',table:'infinity'});
    for(let i=0;i<25;i++)p.record(scoringMerge({score:50000,shotMerges:2,wave:true,shotWaves:1}));
  }
  assert.ok(p.level>=9);assert.ok(p.xp>6000);assert.ok(rewards.every(r=>r.tables.length===0));
  const reload=new PlayerProgression(storage);assert.equal(reload.selectedTable,'infinity');assert.equal(reload.xp,p.xp);
});

test('fresh version-2 board availability follows only the new cumulative level boundaries',()=>{
  const subset=new Map([[0,[]]]);
  for(const a of achievements) for(const [xp,ids] of [...subset]) if(!subset.has(xp+a.xp)) subset.set(xp+a.xp,[...ids,a.id]);
  function player(xp) {
    const storage=memoryStorage();assert.ok(subset.has(xp));
    storage.setItem(progressionKey,JSON.stringify({version:2,earned:subset.get(xp),grandfatheredTables:[]}));
    return new PlayerProgression(storage);
  }
  assert.equal(player(50).isUnlocked('crystal'),false);
  for(const arena of arenas.slice(1)) {
    const threshold=levelThresholds[arena.level-1];
    assert.equal(player(threshold-25).isUnlocked(arena.id),false,arena.id);
    assert.equal(player(threshold).isUnlocked(arena.id),true,arena.id);
  }
});

test('per-board goals use a single run best, are distinct for all boards, and never repeat',()=>{
  const storage=memoryStorage(),rewards=[];
  const p=new PlayerProgression(storage,r=>rewards.push(...r.achievements));
  for(const board of arenas) {
    p.record({type:'run',table:board.id});
    for(const goal of [5000,25000,50000]) {
      p.record(scoringMerge({score:goal-1}));assert.equal(p.earned.has(`tableScore-${board.id}-${goal}`),false);
      p.record(scoringMerge({score:goal}));assert.ok(p.earned.has(`tableScore-${board.id}-${goal}`));
    }
    p.record({type:'run',table:board.id});p.record(scoringMerge({score:500}));
    assert.equal(p.tableScores[board.id],50000);
  }
  const boardRewards=rewards.filter(a=>a.boardId);
  assert.equal(boardRewards.length,24);assert.equal(boardRewards.reduce((sum,a)=>sum+a.xp,0),1400);
  assert.equal(new PlayerProgression(storage).xp,p.xp);
});

test('independent qualifying runs credit immediately, only once each, and restart/reload cannot farm counters',()=>{
  const storage=memoryStorage(),rewards=[];
  let p=new PlayerProgression(storage,r=>rewards.push(...r.achievements));
  for(let i=1;i<=24;i++)p.record(scoringMerge({wave:i<=5,shotWaves:1,shotMerges:i===2?2:1,score:i*4}));
  assert.equal(p.stats.mergeRuns,0);assert.equal(p.stats.waveRuns,1);assert.equal(p.stats.comboRuns,1);
  p.record(scoringMerge({score:100}));assert.equal(p.stats.mergeRuns,1);assert.ok(p.earned.has('mergeRuns-1'));
  for(let i=0;i<50;i++)p.record(scoringMerge({wave:true,shotWaves:1,shotMerges:2}));
  assert.deepEqual(runSeries.map(s=>p.stats[s.stat]),[1,1,1]);
  for(let i=0;i<15;i++)p.record({type:'run',table:'classic'});
  assert.deepEqual(runSeries.map(s=>p.stats[s.stat]),[1,1,1]);
  for(let i=1;i<=5;i++)p.record(scoringMerge({wave:true,shotWaves:1,shotMerges:i===2?2:1}));
  assert.equal(p.stats.waveRuns,2);assert.ok(p.earned.has('waveRuns-2'));assert.equal(p.stats.comboRuns,2);
  p=new PlayerProgression(storage,r=>rewards.push(...r.achievements));
  p.record(scoringMerge({shotMerges:1}));assert.equal(p.stats.comboRuns,2);
  p.record(scoringMerge({shotMerges:2}));assert.equal(p.stats.comboRuns,3);assert.ok(p.earned.has('comboRuns-3'));
  p.record(scoringMerge({shotMerges:4}));assert.equal(p.stats.comboRuns,3);
  assert.equal(rewards.filter(a=>a.series).reduce((sum,a)=>sum+a.xp,0),900);
});

test('staggered series checkpoints preserve the cumulative pacing floor',()=>{
  for(const series of runSeries) {
    const milestones=achievements.filter(a=>a.series===series.stat);
    assert.deepEqual(milestones.map(a=>a.target),Array.from({length:16},(_,i)=>series.first+i*3));
    assert.ok(milestones.every(a=>a.xp===300));
  }
  const latestBeforeInfinity=6000-150-100+7*175;
  assert.equal(latestBeforeInfinity,6975);assert.equal(latestBeforeInfinity+24*300,14175);
  assert.ok(latestBeforeInfinity+24*300<levelThresholds[19]);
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
  assert.equal(unrelated.progress.stats.bankMerges,0);assert.equal(unrelated.progress.stats.deflectionMerges,1);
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


test('representative synthetic solid runs reach Infinity in the target range on Classic and rotating unlocked arenas',()=>{
  // Domain-event scenarios, not a physical player simulation: a 40-merge 5,100
  // point run or a 60-merge 7,200 point run with naturally varied achievements.
  for(const [mergeCount,rotate,expected] of [[40,false,38],[40,true,36],[60,false,38],[60,true,35]]) {
    const p=new PlayerProgression();let run=0;
    while(run<60&&!p.isUnlocked('infinity')) {
      run++;
      const unlocked=arenas.filter(a=>p.isUnlocked(a.id));
      const table=rotate?unlocked[(run-1)%unlocked.length].id:'classic';
      p.record({type:'run',table});
      p.record({type:'discovery',count:Math.min(11,3+Math.floor(run/4))});
      p.record({type:'board',values:[2,4,8,16,32,64,128,256].slice(0,Math.min(8,4+Math.floor(run/6)))});
      let score=0,shotWaves=0;
      for(let i=0;i<mergeCount;i++) {
        const value=[4,8,16,32,64,128,256,512][i%8];score+=value;
        const wave=value>=32;shotWaves+=wave?1:0;const shotMerges=i%3+1;
        p.record(scoringMerge({value,award:value,score,cushions:i%19===5?2:i%7===1?1:0,
          bumpers:table==='pinball'&&i%19===5?3:0,deflected:i%10===2,waveInduced:i%13===3,
          wave,z:i%2?1:-1,shotWaves,shotMerges,independentPairs:shotMerges}));
        if(shotMerges===3||i===mergeCount-1) {
          p.record({type:'shot-end',merges:shotMerges,escaped:i%13===2});shotWaves=0;
          if(i%12===2)p.record({type:'shot-end',merges:0,escaped:false});
        }
      }
    }
    assert.equal(run,expected);assert.ok(run>=25&&run<=40);assert.ok(p.isUnlocked('infinity'));
  }
});

test('new board badges are awarded only on live unlocks, persist across reload, and clear individually on preview',()=>{
  const storage=memoryStorage(),rewards=[];
  // Deliberately pending legitimate legacy stats in a current-schema fixture
  // simulate several automatic rewards without granting old-curve access.
  const stats=Object.fromEntries(legacyAchievements.map(a=>[a.stat,Math.max(...legacyAchievements.filter(b=>b.stat===a.stat).map(b=>b.target))]));
  storage.setItem(progressionKey,JSON.stringify({version:2,stats,earned:[],grandfatheredTables:[],selectedTable:'classic'}));
  let p=new PlayerProgression(storage,r=>rewards.push(r));
  assert.equal(p.unseenBoards.size,0);
  p.record({type:'discovery',count:11});
  assert.deepEqual([...p.unseenBoards],['crystal','capsule','hourglass']);
  assert.deepEqual(rewards[0].tables.map(a=>a.id),[...p.unseenBoards]);
  p=new PlayerProgression(storage);assert.deepEqual([...p.unseenBoards],['crystal','capsule','hourglass']);
  assert.equal(p.previewBoard('infinity'),false);assert.equal(p.unseenBoards.size,3);
  assert.equal(p.previewBoard('crystal'),true);assert.equal(p.previewBoard('crystal'),false);
  assert.equal(p.selectedTable,'classic');assert.deepEqual([...p.unseenBoards],['capsule','hourglass']);
  p=new PlayerProgression(storage);assert.deepEqual([...p.unseenBoards],['capsule','hourglass']);
  assert.equal(p.previewBoard('hourglass'),true);assert.deepEqual([...p.unseenBoards],['capsule']);
  p.record({type:'board',values:[2]});assert.deepEqual([...p.unseenBoards],['capsule']);
});

test('legacy and retroactive unlocks, grandfathered access and pre-badge v2 saves never fabricate notifications',()=>{
  const storage=memoryStorage(),rewards=[];
  storage.setItem(progressionKey,JSON.stringify({version:1,earned:legacyAchievements.map(a=>a.id),tableScores:{classic:50000},selectedTable:'infinity',unseenBoards:['infinity']}));
  let p=new PlayerProgression(storage,r=>rewards.push(r));
  assert.equal(p.selectedTable,'infinity');assert.equal(p.unseenBoards.size,0);assert.equal(rewards.length,0);
  p=new PlayerProgression(storage);assert.equal(p.unseenBoards.size,0);
  storage.setItem(progressionKey,JSON.stringify({version:2,earned:legacyAchievements.map(a=>a.id),grandfatheredTables:['infinity'],selectedTable:'infinity'}));
  p=new PlayerProgression(storage);assert.equal(p.unseenBoards.size,0);assert.equal(p.selectedTable,'infinity');
});
