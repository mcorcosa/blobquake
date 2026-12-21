import test from 'node:test';
import assert from 'node:assert/strict';
import {PoolGame,config} from '../src/game.js';
import {gradeRun} from '../src/run-report.js';
import {predictShotTrace} from '../src/aim-prediction.js';
const base={score:0,highest:2,shotCount:0,runBanks:0,runChainBonuses:0};
const run=extra=>gradeRun({...base,...extra});
function settle(g){for(let i=0;i<2400&&g.phase==='moving';i++)g.step();assert.notEqual(g.phase,'moving');}

test('all category grade edges, ten-shot floor, double weight and S style gate',()=>{
  const letters=['D','C','B','A','S'];
  for(const [index,goal] of [5,15,30,50].entries()) {
    assert.equal(run({shotCount:100,runBanks:goal-1}).style,letters[index]);
    assert.equal(run({shotCount:100,runChainBonuses:goal}).style,letters[index+1]);
  }
  for(const [index,goal] of [500,2500,10000,50000].entries()) {
    assert.equal(run({score:goal-1}).score,letters[index]);assert.equal(run({score:goal}).score,letters[index+1]);
  }
  for(const [index,goal] of [3,5,8,11].entries()) {
    assert.equal(run({highest:2**(goal-1)}).evolution,letters[index]);assert.equal(run({highest:2**goal}).evolution,letters[index+1]);
  }
  assert.equal(run({shotCount:1,runBanks:1}).style,'C');
  assert.equal(run({shotCount:0}).rate,0);assert.equal(run({shotCount:0}).evolutions,1);
  assert.equal(run({runBanks:5}).overall,'B','S style alone counts twice');
  assert.equal(run({score:50000,highest:2048,boardsReached:8,runBanks:3}).overall,'A','S overall requires S style');
  assert.equal(run({score:50000,highest:2048,boardsReached:8,runBanks:5}).overall,'S');
  for(const [index,goal] of [2,3,5,8].entries()) {
    assert.equal(run({boardsReached:goal-1}).board,letters[index]);assert.equal(run({boardsReached:goal}).board,letters[index+1]);
  }
  assert.equal(run({score:0,highest:2,runBanks:2}).overall,'C','B style alone outweighs blank other categories');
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
  assert.equal(gradeRun(g).evolutions,4);settle(g);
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
  assert.ok(g.shoot(0,-1,.27));settle(g);assert.equal(g.phase,'gameover');assert.equal(g.runChainBonuses,1);assert.equal(g.shotCount,3);assert.equal(gradeRun(g).evolutions,11);
  g.reset();assert.deepEqual([g.runBanks,g.runChainBonuses,g.shotCount],[0,0,0]);
});
