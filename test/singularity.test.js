import test from 'node:test';
import assert from 'node:assert/strict';
import {journeyTiming,journeyIntake,journeyPulse} from '../src/journey-presentation.js';

const timing=journeyTiming();

test('all bodies spiral inward from their actual positions and vanish before the wipe',()=>{
  for(const [x,z] of [[0,.2],[0,-6.6],[-3.4,6.6],[3.4,-6.6],[-2,1.3],[2.5,-4]]) {
    const start=journeyIntake(x,z,0,timing);
    assert.ok(Math.hypot(start.x-x,start.z-z)<1e-8);
    assert.equal(start.size,1);
    let size=1;
    for(let i=1;i<=100;i++) {
      const p=journeyIntake(x,z,timing.liftEnd*i/100,timing);
      assert.ok(p.size<=size&&p.size>=0);size=p.size;
      assert.ok(Number.isFinite(p.x+p.y+p.z));
    }
    const end=journeyIntake(x,z,timing.liftEnd,timing);
    assert.ok(Math.hypot(end.x,end.y-.66,end.z-.2)<1e-8);
    assert.equal(end.size,0);
  }
});

test('a full opaque title surrounds the committed cut, even across a 100ms frame',()=>{
  for(let t=timing.swapAt-.20;t<timing.swapAt+.35;t+=.01) {
    const p=journeyPulse(t,timing);
    assert.equal(p.title,1);assert.equal(p.cover,1);
  }
  assert.equal(journeyPulse(timing.revealAt+.24,timing).cover,0);
});

test('the fresh board name reveal leads directly into one strong closing flash before input return',()=>{
  let peak=0,previous=0,falling=false;
  for(let t=0;t<timing.duration;t+=.01) {
    const {flash}=journeyPulse(t,timing);
    if(t<=timing.revealAt+.12)assert.equal(flash,0);
    if(flash<previous)falling=true;
    if(falling)assert.ok(flash<=previous);
    peak=Math.max(peak,flash);previous=flash;
  }
  assert.ok(peak>.99);
  assert.equal(journeyPulse(timing.duration,timing).flash,0);
});
