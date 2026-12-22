import test from 'node:test';
import assert from 'node:assert/strict';
import {journeyTiming,journeyPulse} from '../src/journey-presentation.js';

test('fresh board commits under the opaque wipe, then immediately closes the hole after the name reveal',()=>{
  const timing=journeyTiming();
  assert.ok(timing.liftEnd<timing.swapAt&&timing.swapAt<timing.revealAt);
  assert.equal(journeyPulse(timing.swapAt,timing).cover,1);
  assert.equal(journeyPulse(timing.swapAt,timing).title,1);
  assert.ok(timing.duration<2.4);
  assert.equal(journeyPulse(timing.duration,timing).collapse,1);
});

test('quake peaks around swap, rim and title clear, reduced timing stays brief',()=>{
  const normal=journeyTiming(),reduced=journeyTiming(true);
  assert.ok(journeyPulse(normal.swapAt,normal).waveOpacity>.85);
  assert.ok(journeyPulse(normal.swapAt+.26,normal).rim>.99);
  assert.equal(journeyPulse(normal.duration,normal).title,0);
  assert.ok(reduced.duration<.4&&reduced.swapAt<reduced.duration);
});
