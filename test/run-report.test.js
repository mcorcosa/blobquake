import test from 'node:test';
import assert from 'node:assert/strict';
import {PoolGame,config} from '../src/game.js';
import {gradeRun} from '../src/run-report.js';
import {PlayerProgression} from '../src/progression.js';
import {predictShotTrace} from '../src/aim-prediction.js';
const variants=count=>new Set(Array.from({length:count},(_,index)=>`${2**(index%11+1)}:${Math.floor(index/11)}`));
const base={score:0,highest:2,shotCount:0,runBanks:0,runChainBonuses:0,runTierDiscovered:variants(1)};
const run=extra=>gradeRun({...base,...extra});
function settle(g){for(let i=0;i<2400&&g.phase==='moving';i++)g.step();assert.notEqual(g.phase,'moving');}

test('all category grade edges, ten-shot floor, double weight and S style gate',()=>{
  const letters=['D','C','B','A','S'];
  for(const [index,goal] of [15,35,55,75].entries()) {
    assert.equal(run({shotCount:100,runBanks:goal-1}).style,letters[index]);
    assert.equal(run({shotCount:100,runChainBonuses:goal}).style,letters[index+1]);
  }
  for(const [index,goal] of [5000,25000,100000,200000].entries()) {
    assert.equal(run({score:goal-1}).score,letters[index]);assert.equal(run({score:goal}).score,letters[index+1]);
  }
  for(const [index,goal] of [5,11,40,70].entries()) {
    assert.equal(run({runTierDiscovered:variants(goal-1)}).evolution,letters[index]);assert.equal(run({runTierDiscovered:variants(goal)}).evolution,letters[index+1]);
  }
  assert.equal(run({shotCount:1,runBanks:1}).style,'D');assert.equal(run({shotCount:1,runBanks:2}).style,'C');
  assert.equal(run({shotCount:0}).rate,0);assert.equal(run({shotCount:0}).evolutions,1);
  assert.equal(run({runBanks:8,boardsReached:3}).overall,'B','S style counts twice when the board ceiling allows B');
  assert.equal(run({score:200000,runTierDiscovered:variants(70),boardsReached:8,runBanks:7}).overall,'A','S overall requires S style');
  assert.equal(run({score:200000,runTierDiscovered:variants(70),boardsReached:8,runBanks:8}).overall,'S');
  for(const [index,goal] of [2,3,6,8].entries()) {
    assert.equal(run({boardsReached:goal-1}).board,letters[index]);assert.equal(run({boardsReached:goal}).board,letters[index+1]);
  }
  assert.equal(run({score:0,runBanks:4}).overall,'C','B style alone outweighs blank other categories');
});

test('overall grade ceilings follow actual boards reached and never promote weak results',()=>{
  const strong={score:200000,highest:2048,shotCount:100,runBanks:75,runTierDiscovered:variants(70)};
  const expected=['C','C','B','B','B','A','A','S','S'];
  for(const [index,grade] of expected.entries()) {
    const report=run({...strong,boardsReached:index+1});
    assert.equal(report.overall,grade);assert.equal(report.style,'S');assert.equal(report.score,'S');assert.equal(report.evolution,'S');
  }
  assert.equal(run({boardsReached:1}).overall,'D');
  assert.equal(run({boardsReached:2}).overall,'D');
  assert.equal(run({boardsReached:8}).overall,'C','reaching Infinity alone does not award S');
  assert.equal(run({...strong,runBanks:74,boardsReached:17}).overall,'A','S style remains mandatory on later loops');
  assert.equal(run({...strong,boardsReached:17}).overall,'S','later loops remain S-eligible');
  const mixed=run({score:6420,highest:256,shotCount:64,runBanks:13,runChainBonuses:20,boardsReached:3,runTierDiscovered:variants(8)});
  assert.deepEqual([mixed.style,mixed.score,mixed.evolution,mixed.board,mixed.overall],['B','C','C','B','B']);
});

test('owner Classic result grades C/C/B/D and overall C without inferring encounters from highest',()=>{
  const result=run({score:22889,shotCount:186,runBanks:10,runChainBonuses:50,highest:2048,runTierDiscovered:variants(11)});
  assert.deepEqual([result.style,result.score,result.evolution,result.board,result.overall],['C','C','B','D','C']);
  assert.equal(result.evolutions,11);assert.equal(result.tier,1);
  assert.equal(run({highest:2048,runTierDiscovered:variants(1)}).evolutions,1);
  assert.equal(run({highest:2048,runTierDiscovered:variants(0)}).evolutions,0);
  const upgraded=run({highest:2048,ultimateCount:1,runTierDiscovered:variants(15)});
  assert.equal(upgraded.evolutions,15);assert.equal(upgraded.tier,2);assert.equal(upgraded.evolution,'B');
});

test('all 625 category combinations retain plain base grade and receive exact weighted modifiers',()=>{
  const letters=['D','C','B','A','S'];
  const labels=['D−','D','D+','C−','C−','C','C+','C+','B−','B−','B','B+','B+','A−','A−','A','A+','A+','S−','S','S+'];
  const seen=new Set();
  for(let s=0;s<5;s++)for(let p=0;p<5;p++)for(let e=0;e<5;e++)for(let b=0;b<5;b++) {
    const report=run({shotCount:100,runBanks:[0,15,35,55,75][s],score:[0,5000,25000,100000,200000][p],
      runTierDiscovered:variants([1,5,11,40,70][e]),boardsReached:[1,2,3,6,8][b]});
    const weighted=2*s+p+e+b,raw=labels[weighted],baseGrade=letters[Math.min(Math.max(1,b),s===4?4:3,letters.indexOf(raw[0]))];
    assert.deepEqual([report.style,report.score,report.evolution,report.board], [letters[s],letters[p],letters[e],letters[b]]);
    assert.equal(report.overall,baseGrade);
    assert.equal(report.overallLabel,raw[0]===baseGrade?raw:baseGrade+'+');
    seen.add(report.overallLabel);
  }
  assert.equal(seen.size,15);
});

test('S minus, plain S and S plus all qualify for existing completed-run S overall rewards',()=>{
  const progression=new PlayerProgression();
  for(const [score,count,label] of [[100000,40,'S−'],[200000,40,'S'],[200000,70,'S+']]) {
    const snapshot={...base,score,shotCount:100,runBanks:75,runTierDiscovered:variants(count),boardsReached:8};
    assert.equal(gradeRun(snapshot).overallLabel,label);
    progression.record({type:'run',table:'classic'});
    progression.record({type:'run-end',...snapshot});
    progression.record({type:'run-end',...snapshot});
  }
  assert.equal(progression.stats.sOverall,3);
  assert.ok(progression.earned.has('sOverall-1'));
  assert.equal(progression.stats.sAll,1);
});

test('real successful bank counts even on full/Wild, but idle/unsuccessful bounces never count',()=>{
  for(const charge of [0,4,5]) {
    const g=new PoolGame({random:()=>0});g.charge=charge;g.balls.push(g.createBall(2,1.65,.3));
    const aim={dx:1,dz:-1,power:.85};predictShotTrace(g,aim);assert.equal(g.runBanks,0);assert.equal(g.runChainBonuses,0);
    assert.ok(g.shoot(1,-1,.85));settle(g);assert.equal(g.runBanks,1);assert.equal(g.runChainBonuses,0);assert.equal(g.score,Math.round(4*(1+charge/5)));
  }
  const g=new PoolGame();g.recordBounce(g.currentBall,'cushion');g.shoot(1,0,.85);settle(g);assert.equal(g.runBanks,0);assert.equal(g.runChainBonuses,0);
});

test('real chain counts only additional merges in each shot, including while charged; lifetime discoveries excluded',()=>{
  const g=new PoolGame({random:()=>0,discovered:[2,4,8,16,32,64,128,256,512,1024,2048]});
  assert.equal(gradeRun(g).evolutions,1);
  g.charge=5;g.currentBall.z=.71;
  g.balls.push(g.createBall(4,0,0),g.createBall(8,0,-.55),g.createBall(32,1.08,-.13));
  g.shoot(0,-1,.3);g.step();assert.equal(g.shot.merges,2);assert.equal(g.runChainBonuses,1);assert.equal(g.runBanks,0);assert.equal(g.score,48);
  assert.deepEqual([...g.runTierDiscovered],['2:0','8:0','16:0']);assert.equal(gradeRun(g).evolutions,3);settle(g);
  g.shoot(1,0,.1);settle(g);assert.equal(g.runChainBonuses,1);
  g.setTable('capsule');assert.deepEqual([g.runBanks,g.runChainBonuses,g.shotCount,gradeRun(g).evolutions],[0,0,0,1]);
});

test('new release opens fresh chain window; actual losing shot retains run counts until restart',()=>{
  const g=new PoolGame({random:()=>0});g.currentBall.z=1.8;
  g.balls.push(g.createBall(16,-.5,-2),g.createBall(16,.5,-2));
  g.shoot(0,-1,.3);g.step();assert.equal(g.shot.merges,1);assert.equal(g.runChainBonuses,0);
  assert.ok(g.launchCandidate()?.ghost);assert.ok(g.shoot(1,0,.5));assert.equal(g.shot.merges,0);
  g.balls.push(g.createBall(2,-2,-3),g.createBall(2,-1.4,-3));g.step();assert.equal(g.shot.merges,1);assert.equal(g.runChainBonuses,0);
  g.balls.push(g.createBall(2,2,-3),g.createBall(2,2.6,-3));g.step();assert.equal(g.shot.merges,2);assert.equal(g.runChainBonuses,1);
  settle(g);
  g.balls=[g.currentBall,g.createBall(2048,0,config.spawnZ)];g.currentBall.x=1.52;g.currentBall.z=config.spawnZ;g.highest=2048;g.nextValue=256;g.secondNextValue=256;
  assert.ok(g.shoot(0,-1,.27));settle(g);assert.equal(g.phase,'gameover');assert.equal(g.runChainBonuses,1);assert.equal(g.shotCount,3);assert.equal(gradeRun(g).evolutions,3);
  g.reset();assert.deepEqual([g.runBanks,g.runChainBonuses,g.shotCount,gradeRun(g).evolutions],[0,0,0,1]);
});
