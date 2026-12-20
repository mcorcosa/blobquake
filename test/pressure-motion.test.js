import test from 'node:test';
import assert from 'node:assert/strict';
import { createPressureMotion } from '../src/style-gauge.js';

test('six settled pressure looks progress from a trickle to glowing, swollen glass', () => {
  const sample = createPressureMotion();
  let previousFill = 0;
  for (let i = 0; i <= 5; i++) {
    sample(i, i * 3);
    const state = sample(i, i * 3 + 2);
    assert.equal(state.level, i);
    assert.ok(state.fill > previousFill);
    previousFill = state.fill;
    assert.ok(Math.abs(state.needle - i) < .06);
    assert.equal(state.lobes > 0, i >= 3);
    assert.equal(state.swelling > 0, i >= 3);
    assert.equal(state.boiling > 0, i >= 4);
    assert.equal(state.glow > 0, i === 5);
  }
  assert.ok(previousFill > .9);
});

test('each rise gulps toward the dial and a new transition retains the current fill', () => {
  const sample = createPressureMotion();
  const idle = sample(0, 0);
  assert.ok(idle.fill < .1);
  sample(1, .1);
  const mid = sample(1, .44);
  assert.ok(mid.gulp > .95);
  assert.ok(mid.fill > idle.fill && mid.fill < .27);
  assert.equal(sample(2, .44).fill, mid.fill);
  assert.equal(sample(2, 1.5).fill, .52);
});

test('max charge bursts once, then breathes quietly until discharge', () => {
  const sample = createPressureMotion();
  sample(4, 0);
  sample(5, 1);
  const burst = sample(5, 1.48);
  assert.ok(burst.impact > .99 && burst.shake > 1);
  const waiting = sample(5, 3);
  assert.equal(waiting.impact, 0);
  assert.ok(waiting.shake > 0 && waiting.shake < .4);
  const later = sample(5, 23);
  assert.equal(later.impact, 0);
  assert.notEqual(waiting.glow, later.glow);
  sample(2, 24);
  const exhale = sample(2, 24.28);
  assert.ok(exhale.recoil > .98 && exhale.distance < later.distance);
  const settled = sample(2, 25);
  assert.equal(settled.recoil, 0);
  assert.equal(settled.glow, 0);
  assert.equal(settled.fill, .52);
  sample(5, 26);
  assert.ok(sample(5, 26.48).impact > .99);
});

test('a miss drains slowly with no burst or recoil, even from full', () => {
  const sample = createPressureMotion();
  sample(5, 0);
  const full = sample(5, 1.5);
  sample(4, 2);
  const draining = sample(4, 2.4);
  assert.ok(draining.fill < full.fill && draining.fill > .85);
  assert.equal(draining.impact, 0);
  assert.equal(draining.recoil, 0);
  assert.equal(sample(4, 3).fill, .85);
});
