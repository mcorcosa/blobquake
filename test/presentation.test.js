import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { applyBallRoll, fitPoolCamera } from '../src/presentation.js';
import { visualReward } from '../src/feedback.js';

test('perspective fits both cushions and the apron and preserves raycast coordinates', () => {
  const camera = new THREE.PerspectiveCamera();
  for (const [width, height] of [[382, 698], [320, 460], [520, 800]]) {
    fitPoolCamera(camera, width, height);
    for (const x of [-4.035, 4.035]) {
      for (const y of [-1.65, 0.51]) {
        for (const z of [-7.255, 7.255]) {
          const point = new THREE.Vector3(x, y, z).project(camera);
          assert.ok(Math.abs(point.x) <= 0.971 && Math.abs(point.y) <= 0.971);
        }
      }
    }
    const near = new THREE.Vector3(3.975, 0.51, 7.175).project(camera);
    const far = new THREE.Vector3(3.975, 0.51, -7.175).project(camera);
    assert.ok(near.x / far.x > 1.15, 'near cushion is visibly wider');
    if (width === 382) assert.ok(near.x / far.x < 1.25, 'portrait perspective remains moderate');
    const raycaster = new THREE.Raycaster();
    const felt = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    for (const world of [new THREE.Vector3(0, 0, 4.98), new THREE.Vector3(-3, 0, -6), new THREE.Vector3(2, 0, 1)]) {
      const screen = world.clone().project(camera);
      raycaster.setFromCamera(new THREE.Vector2(screen.x, screen.y), camera);
      const hit = raycaster.ray.intersectPlane(felt, new THREE.Vector3());
      assert.ok(hit.distanceTo(world) < 1e-8);
    }
  }
});

test('surface rotation follows traveled distance, reverses on rebound and holds at rest', () => {
  const radius = 0.36;
  const orientation = new THREE.Quaternion();
  const quarterTurnDistance = Math.PI * radius / 2;
  applyBallRoll(orientation, quarterTurnDistance, 0, radius);
  const rotated = new THREE.Vector3(0, 1, 0).applyQuaternion(orientation);
  assert.ok(rotated.distanceTo(new THREE.Vector3(1, 0, 0)) < 1e-8);
  const before = orientation.clone();
  applyBallRoll(orientation, 0, 0, radius);
  assert.deepEqual(orientation.toArray(), before.toArray());
  applyBallRoll(orientation, -quarterTurnDistance, 0, radius);
  assert.ok(orientation.angleTo(new THREE.Quaternion()) < 1e-7);
  applyBallRoll(orientation, 0, quarterTurnDistance, radius);
  const changedDirection = new THREE.Vector3(0, 1, 0).applyQuaternion(orientation);
  assert.ok(changedDirection.distanceTo(new THREE.Vector3(0, 0, 1)) < 1e-8);
});

test('4, 32 and 128 visibly escalate rewards and the budget is capped', () => {
  const [small, medium, large] = [4, 32, 128].map(visualReward);
  assert.deepEqual([small.rings, medium.rings, large.rings], [1, 2, 3]);
  assert.deepEqual([small.particles, medium.particles, large.particles], [12, 20, 26]);
  for (const property of ['burstDuration', 'scoreDuration', 'growthDuration']) {
    assert.ok(small[property] < medium[property] && medium[property] < large[property]);
  }
  assert.deepEqual(visualReward(4096), large);
});
