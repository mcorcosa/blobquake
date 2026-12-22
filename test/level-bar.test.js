import test from 'node:test';
import assert from 'node:assert/strict';
import {levelProgress} from '../src/progression-ui.js';
import {levelThresholds,playerLevel} from '../src/progression.js';

test('Level bar uses progress between actual cumulative thresholds, resets on each level and shows max full',()=>{
  for(let i=0;i<levelThresholds.length-1;i++){
    const from=levelThresholds[i],next=levelThresholds[i+1];
    assert.equal(playerLevel(from),i+1);
    assert.equal(levelProgress(from,i+1,next),0);
    assert.ok(Math.abs(levelProgress(from+(next-from)*.65,i+1,next)-65)<1e-8);
    assert.ok(levelProgress(next-1,i+1,next)<100);
  }
  assert.equal(levelProgress(3600,20,null),100);
  assert.equal(levelProgress(5000,20,null),100);
});

