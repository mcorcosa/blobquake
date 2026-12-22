import test from 'node:test';
import assert from 'node:assert/strict';
import {PoolGame,config,generateValue} from '../src/game.js';
import {predictShotTrace} from '../src/aim-prediction.js';

function fixture(draw=.0) {
  let draws=0;const game=new PoolGame({random:()=>{draws++;return draw;}});
  game.highest=2048;game.nextValue=8;game.secondNextValue=2;
  const obstruction=game.createBall(2048,0,config.spawnZ);
  game.balls=[obstruction];game.currentId=null;game.phase='moving';game.hasAdvancedSinceLaunch=true;
  assert.equal(game.findSpawnPosition(8),null);assert.ok(game.findSpawnPosition(2));
  return {game,obstruction,draws:()=>draws};
}

test('blocked first consumes fitting second and moves the blocked preview behind the fresh draw',()=>{
  const {game,obstruction,draws}=fixture();
  assert.ok(game.spawnNext());assert.equal(game.currentBall.value,2);assert.deepEqual([game.nextValue,game.secondNextValue],[2,8]);assert.equal(draws(),1);
  for(let turn=0;turn<3;turn++){
    // Repeat the same blocked footprint with the previous shooter cleared.
    game.balls=[obstruction];game.currentId=null;game.phase='moving';
    assert.ok(game.spawnNext());assert.equal(game.currentBall.value,2);assert.deepEqual([game.nextValue,game.secondNextValue],[8,2]);
    game.balls=[obstruction];game.currentId=null;game.phase='moving';
    assert.ok(game.spawnNext());assert.deepEqual([game.nextValue,game.secondNextValue],[2,8]);
  }
  assert.equal(draws(),7);
});

test('flow ghost chooses fitting second without drawing; release consumes it, and swapping preserves queue priority',()=>{
  const {game,draws}=fixture();const before=JSON.stringify(game);const candidate=game.launchCandidate();
  assert.equal(candidate?.ghost,true);assert.equal(candidate.value,2);assert.deepEqual([game.nextValue,game.secondNextValue],[8,2]);
  assert.ok(predictShotTrace(game,{dx:0,dz:-1,power:.6}).path.length>1);assert.equal(JSON.stringify(game),before);assert.equal(draws(),0);
  assert.equal(game.swapNext(),true);assert.equal(game.launchCandidate().value,2);assert.equal(draws(),0);
  assert.equal(game.swapNext(),true);assert.equal(game.launchCandidate().value,2);
  assert.ok(game.shoot(0,-1,.6));assert.equal(game.balls.find(b=>b.id===game.launchId).value,2);
  assert.equal(draws(),1);assert.deepEqual([game.nextValue,game.secondNextValue],[2,8]);assert.equal(game.launchCandidate(),null);
  assert.equal(game.shoot(0,-1,.6),false);assert.equal(draws(),1);
});

test('when both are blocked, flow waits and settled placement loses without changing the queue',()=>{
  const {game,draws}=fixture();game.secondNextValue=16;
  assert.equal(game.launchCandidate(),null);assert.equal(game.shoot(0,-1,.6),false);
  assert.equal(game.spawnNext(),false);assert.equal(game.phase,'gameover');assert.equal(draws(),0);assert.deepEqual([game.nextValue,game.secondNextValue],[8,16]);
});

test('fallback preserves the specific blocked value behind a distinct fresh draw, while ordinary placement shifts as before',()=>{
  const {game,draws}=fixture(.75);
  const fresh=generateValue(game.highest,()=>.75);
  assert.notEqual(fresh,2);assert.notEqual(fresh,8);
  assert.ok(game.spawnNext());assert.equal(game.currentBall.value,2);assert.deepEqual([game.nextValue,game.secondNextValue],[fresh,8]);
  game.balls=[];game.currentId=null;game.phase='moving';assert.ok(game.spawnNext());
  assert.equal(game.currentBall.value,fresh);assert.deepEqual([game.nextValue,game.secondNextValue],[8,fresh]);assert.equal(draws(),2);
});
