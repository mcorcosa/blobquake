import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { applyBallRoll, fitPoolCamera, tableOutlinePoints, PoolView } from '../src/presentation.js';
import { visualReward } from '../src/feedback.js';
import { blobSupport, blobLighting, expressionFor, sculptBlobPoint, likelyBlobSkins } from '../src/blobs.js';
import { PoolGame, radiusFor } from '../src/game.js';
import { roster } from '../src/roster.js';
import { JellyEffects, newJellyMotion, newTrailState, registerJellyImpact, trailLifetime, updateJellyMotion } from '../src/jelly-motion.js';
import { deformGelAxis } from '../src/gel-deform.js';
import { createMergeAura, updateMergeAura, createMergeBurst, updateMergeBurst } from '../src/spectacle.js';

test('perspective fits both cushions and the apron and preserves raycast coordinates', () => {
  const camera = new THREE.PerspectiveCamera();
  for (const [width, height] of [[390, 630], [320, 415], [520, 800], [300, 260], [560, 740], [1120, 1640]]) {
    fitPoolCamera(camera, width, height);
    let maxX = 0;
    for (const vertex of tableOutlinePoints()) {
      const point = vertex.clone().project(camera);
      maxX = Math.max(maxX, Math.abs(point.x));
      assert.ok(Math.abs(point.x) <= 1 - 5 / width + 1e-8 && Math.abs(point.y) <= .971);
    }
    if (width === 390) assert.ok(Math.abs((1 - maxX) * width / 2 - 2.5) < .1, 'near-full-width portrait fit');
    const near = new THREE.Vector3(3.72, .31, 6.92).project(camera);
    const far = new THREE.Vector3(3.72, .31, -6.92).project(camera);
    assert.ok(near.y < far.y, 'shooting end remains at the bottom');
    if (width === 390) assert.ok(near.x / far.x > 1.15 && near.x / far.x < 1.32, 'portrait perspective remains moderate');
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

test('wide short viewport keeps upright screen drag aligned with the normal shooting direction', () => {
  const camera = new THREE.PerspectiveCamera();
  fitPoolCamera(camera, 300, 260);
  const width = 300, height = 260;
  const view = { camera, canvas: { getBoundingClientRect: () => ({ left: 0, top: 0, width, height }) },
    pointer: new THREE.Vector2(), raycaster: new THREE.Raycaster(), dragPlane: new THREE.Plane(new THREE.Vector3(0, 1, 0), 0) };
  const screen = world => { const p = world.clone().project(camera); return [(p.x + 1) * width / 2, (1 - p.y) * height / 2]; };
  const start = new THREE.Vector3(0, 0, 4), end = new THREE.Vector3(0, 0, 5);
  const startPixels = screen(start), endPixels = screen(end);
  assert.ok(endPixels[1] > startPixels[1], 'drag backward toward the bottom');
  const a = PoolView.prototype.worldPoint.call(view, ...startPixels), b = PoolView.prototype.worldPoint.call(view, ...endPixels);
  assert.ok(a.sub(b).distanceTo(new THREE.Vector3(0, 0, -1)) < 1e-8);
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
  const [small, medium, large] = [4, 32, 128].map(value => visualReward(value));
  assert.deepEqual([small.rings, medium.rings, large.rings], [1, 2, 3]);
  assert.deepEqual([small.particles, medium.particles, large.particles], [22, 35, 43]);
  for (const property of ['burstDuration', 'scoreDuration', 'growthDuration']) {
    assert.ok(small[property] < medium[property] && medium[property] < large[property]);
  }
  assert.deepEqual(visualReward(4096), large);
  const chained = visualReward(4, false, 4);
  assert.ok(chained.particles > small.particles && chained.flare > small.flare);
  assert.deepEqual(visualReward(4, false, 9), chained);
  assert.ok(visualReward(4096, true).particles > large.particles);
});

test('gold wavefront tracks the exact physical radius and seeded burst uses just two instance groups', () => {
  const event = { id: 8, x: 0, z: 0, radius: .72, value: 32, shockwave: { radius: 1.53, duration: .36 } };
  const reward = visualReward(32, false, 2);
  const plane = new THREE.PlaneGeometry(1, 1);
  const sphere = new THREE.SphereGeometry(1, 8, 6);
  const spark = new THREE.OctahedronGeometry();
  const aura = createMergeAura(plane, event, reward);
  updateMergeAura(aura, event, reward, .16);
  assert.equal(aura.material.uniforms.waveRadius.value, event.shockwave.radius);
  event.shockwave.radius = 2.4;
  updateMergeAura(aura, event, reward, .27);
  assert.equal(aura.material.uniforms.waveRadius.value, 2.4);
  const a = createMergeBurst(event, reward, sphere, spark), b = createMergeBurst(event, reward, sphere, spark);
  assert.deepEqual(a.particles, b.particles);
  assert.equal(a.meshes.length, 2);
  assert.equal(a.meshes.reduce((sum, mesh) => sum + mesh.count, 0), reward.particles);
  updateMergeBurst(a, event, reward, .18);
  assert.ok(a.meshes.every(mesh => mesh.visible && [...mesh.instanceMatrix.array].every(Number.isFinite)));
  updateMergeBurst(a, event, reward, reward.burstDuration + .2);
  assert.ok(a.meshes.every(mesh => !mesh.visible));
  for (const burst of [a, b]) {
    burst.meshes.forEach(mesh => mesh.dispose());
    burst.materials.forEach(material => material.dispose());
  }
  aura.material.dispose();
  [plane, sphere, spark].forEach(geometry => geometry.dispose());
});

test('physical wave hits squash and recoil harder than ordinary impact, then relax', () => {
  const ordinary = newJellyMotion(), wave = newJellyMotion();
  const hit = { vx: 4, vz: 0, reaction: 'surprise' };
  assert.ok(registerJellyImpact(ordinary, 0, 0, hit) > 0, 'stationary collision recipient splashes');
  assert.ok(registerJellyImpact(wave, 0, 0, { ...hit, reaction: 'terror' }, true) > ordinary.impact);
  for (let i = 0; i < 4; i++) {
    updateJellyMotion(ordinary, hit, null, .016);
    updateJellyMotion(wave, hit, null, .016);
  }
  assert.ok(wave.along < ordinary.along && wave.cross > ordinary.cross);
  for (let i = 0; i < 180; i++) updateJellyMotion(wave, { vx: 0, vz: 0 }, null, .016);
  assert.equal(wave.waveRecoil, 0);
  assert.equal(wave.along, 1);
});

test('natural final rolling orientation freezes indefinitely while jelly deformation relaxes', () => {
  const view = { rollStates: new Map(), camera: { position: new THREE.Vector3(0, 30, 18) }, pendingImpact: 0,
    recordImpactPuff() {},
    jellyEffects: { recordMovement() {}, recordImpact() {} } };
  const ball = { id: 1, value: 2, radius: .36, x: 0, z: 0, vx: 0, vz: 0 };
  const track = () => PoolView.prototype.trackMotion.call(view, [ball]);
  track();
  const initial = view.rollStates.get(1).orientation.clone();
  ball.z = .7;
  ball.vz = 6;
  track();
  const state = view.rollStates.get(1);
  assert.ok(state.orientation.angleTo(initial) > 1);
  ball.vz = 0;
  const rest = state.orientation.toArray();
  for (let i = 0; i < 180; i++) {
    track();
    updateJellyMotion(state.motion, ball, null, .016);
  }
  assert.deepEqual(state.orientation.toArray(), rest);
  assert.equal(state.motion.along, 1);
  assert.equal(state.motion.height, 1);
});

test('round plump body has a gentle contact flattening and support follows rolling pose', () => {
  const point = new THREE.Vector3();
  const bottom = sculptBlobPoint(16, 0, -1, 0, point).y;
  const lowBelly = sculptBlobPoint(16, Math.sqrt(1 - .9 ** 2), -.9, 0, point).clone();
  assert.ok(bottom < -.8 && bottom > -.9);
  assert.ok(lowBelly.y - bottom < .03);
  const equator = sculptBlobPoint(16, 1, 0, 0, point).x;
  assert.ok(equator > .95 && equator < 1.09);
  const upright = blobSupport(16, new THREE.Quaternion());
  const side = blobSupport(16, new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2));
  assert.ok(upright < .9);
  assert.ok(side > 1);
});

test('all eleven scalps are smooth and the face relief is part of the rounded skin', () => {
  const upsideDown = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI);
  for (const entry of roster) {
    assert.equal('crest' in entry, false);
    assert.ok(blobSupport(entry.value, upsideDown) < 1.08);
  }
  const point = (x, faceY) => {
    const front = Math.sqrt(1 - x * x - faceY * faceY);
    return sculptBlobPoint(16, x, .6 * faceY + .8 * front, -.8 * faceY + .6 * front,
      new THREE.Vector3(), expressionFor('chaotic')).length();
  };
  assert.ok(point(0, -.30) + .05 < point(0, -.02), 'mouth cavity is recessed');
  assert.ok(point(-.40, .225) > point(-.40, .48), 'open eye has rounded relief');
});

test('nonlinear gel stretch weights the leading mass and tapers the tail with preserved local volume', () => {
  const warp = (x, y, z) => deformGelAxis(x, y, z, 1.6, .61, .78, .09, 1, new THREE.Vector3());
  const frontCenter = warp(0, 0, .8);
  const rearCenter = warp(0, 0, -.8);
  assert.ok(-.8 - rearCenter.z > (frontCenter.z - .8) * 3);
  const frontWidth = warp(.5, 0, .8).x - frontCenter.x;
  const rearWidth = warp(.5, 0, -.8).x - rearCenter.x;
  assert.ok(frontWidth > rearWidth * 1.1 && frontWidth > .42);
  const p = warp(.3, .25, -.35);
  const epsilon = 1e-4;
  const a = warp(.3 + epsilon, .25, -.35).sub(p).divideScalar(epsilon);
  const b = warp(.3, .25 + epsilon, -.35).sub(p).divideScalar(epsilon);
  const c = warp(.3, .25, -.35 + epsilon).sub(p).divideScalar(epsilon);
  assert.ok(Math.abs(a.dot(b.cross(c)) - 1) < .01);
  assert.ok(warp(.2, .15, -1.00001).distanceTo(warp(.2, .15, -.99999)) < .001,
    'skin remains continuous through the rear edge of the body');
  const compressed = (x, y, z) => deformGelAxis(x, y, z, .72, 1.08, 1.14, 0, 1, new THREE.Vector3());
  const q = compressed(.3, .25, .35);
  const ca = compressed(.3 + epsilon, .25, .35).sub(q).divideScalar(epsilon);
  const cb = compressed(.3, .25 + epsilon, .35).sub(q).divideScalar(epsilon);
  const cc = compressed(.3, .25, .35 + epsilon).sub(q).divideScalar(epsilon);
  assert.ok(Math.abs(ca.dot(cb.cross(cc)) - 1) < .01);
  assert.ok(compressed(.5, 0, 0).x > .5, 'compression bulges the cross-section');
  const normal = deformGelAxis(.4, -.2, .75, 1, 1, 1, 0, 1, new THREE.Vector3());
  assert.deepEqual(normal.toArray(), [.4, -.2, .75]);
});

test('full angled pull, release, velocity-aligned motion and impact have different elastic shapes', () => {
  const motion = newJellyMotion();
  const ball = { vx: 0, vz: 0 };
  const aim = { dx: .8, dz: .6, power: 1 };
  for (let i = 0; i < 30; i++) updateJellyMotion(motion, ball, aim, .016);
  assert.ok(motion.along > 1.5 && motion.cross < .82 && motion.height < .65);
  assert.ok(Math.abs(motion.yaw - Math.atan2(.8, .6)) < 1e-8);
  ball.vx = 12;
  ball.vz = 0;
  updateJellyMotion(motion, ball, null, .016);
  assert.ok(motion.release > 0);
  for (let i = 0; i < 30; i++) updateJellyMotion(motion, ball, null, .016);
  assert.ok(motion.along > 1.3);
  ball.vx = -10;
  registerJellyImpact(motion, 12, 0, ball);
  assert.equal(motion.impact, 1);
  const before = motion.along;
  for (let i = 0; i < 8; i++) updateJellyMotion(motion, ball, null, .016);
  assert.ok(motion.along < before, 'rebound compresses the travel axis');
  assert.ok(Math.abs(motion.yaw + Math.PI / 2) < .1, 'directed tail follows the rebound instead of an undirected axis');
});

test('distance-sampled narrow wisps have real gaps and repeatable organic bursts independent of gameplay RNG', () => {
  const effects = new JellyEffects(new THREE.Scene());
  const ball = { value: 2, radius: .36, x: 0, z: 0, vx: 8, vz: 0 };
  const produce = (target, sample) => {
    const state = newTrailState(0, 0, 7, 2);
    for (let i = 1; i <= 65; i++) {
      const previous = sample.x;
      sample.x = i * .12;
      target.recordMovement(sample, previous, 0, state);
    }
    return target.trails.filter(trail => trail.active).map(t => [t.x1, t.x2, t.width]);
  };
  const compare = new JellyEffects(new THREE.Scene());
  const original = Math.random;
  try {
    Math.random = () => { throw Error('visual effects must use their own seeded stream'); };
    assert.deepEqual(produce(effects, ball), produce(compare, { ...ball, x: 0 }));
  } finally {
    Math.random = original;
  }
  effects.update(.09);
  assert.ok(effects.activeTrails > 5 && effects.activeDrops > 2);
  const active = effects.trails.filter(trail => trail.active);
  assert.ok(active.every(t => t.width < ball.radius * .73));
  assert.ok(active.some((t, i) => i > 0 && t.x1 - active[i - 1].x2 > .1), 'gaps in the slime');
  const joined = active.findIndex((t, i) => i < active.length - 1 && t.next === active[i + 1]);
  assert.ok(joined >= 0);
  const positions = effects.trailMesh.geometry.attributes.position;
  const fades = effects.trailMesh.geometry.attributes.wetness;
  const offset = joined * 6;
  assert.equal(positions.getX(offset + 2), positions.getX(offset + 7));
  assert.equal(positions.getZ(offset + 2), positions.getZ(offset + 7));
  assert.equal(fades.getX(offset + 2), fades.getX(offset + 7), 'joined segments share fade and have no crosswise highlight boundary');
  const drops = effects.drops.filter(drop => drop.active);
  assert.ok(new Set(drops.map(drop => drop.radius)).size > 2);
  assert.ok(drops.some(drop => drop.vz > 0) && drops.some(drop => drop.vz < 0));
  effects.update(trailLifetime + .01);
  assert.equal(effects.activeTrails, 0);
  assert.equal(effects.activeDrops, 0);
  for (let i = 0; i < 1000; i++) effects.addTrail(0, 0, .3, 0, ball);
  effects.update(0);
  assert.equal(effects.activeTrails, effects.trails.length);
  effects.clear();
  assert.equal(effects.trailMesh.geometry.drawRange.count, 0);
  assert.equal(effects.dropMesh.count, 0);
});

test('personalities have distinct expressions across all five reactions', () => {
  assert.equal(new Set(roster.map(entry => entry.personality)).size, roster.length);
  for (const { personality } of roster) {
    const reactions = ['aim', 'roll', 'surprise', 'merge', 'terror'].map(reaction =>
      JSON.stringify(expressionFor(personality, reaction)));
    assert.equal(new Set(reactions).size, 5);
  }
  assert.equal(expressionFor('grumpy', 'idle').mouth, 'frown');
  assert.equal(expressionFor('sarcastic', 'idle').mouth, 'smirk');
  assert.equal(visualReward(4096, true).rings, 4);
});

test('approved roster maps every evolution to its assigned pigment, personality and finish', () => {
  assert.deepEqual(roster.map(entry => entry.value), Array.from({ length: 11 }, (_, i) => 2 ** (i + 1)));
  assert.deepEqual(roster.map(entry => entry.color), ['#d6fa4a', '#72d9b6', '#aaa0f4', '#7540f5', '#d783cb', '#963b78', '#e6eb38', '#258d70', '#f0e9fc', '#221331', '#7424b7']);
  assert.deepEqual(roster.map(entry => entry.personality), ['excitable', 'sarcastic', 'nervous', 'chaotic', 'bashful', 'boisterous', 'grumpy', 'scheming', 'dreamy', 'deadpan', 'theatrical']);
  assert.deepEqual(roster.slice(8).map(entry => entry.finish), ['opal', 'smoked', 'cosmic']);
  assert.equal(new Set(roster.map(entry => JSON.stringify(expressionFor(entry.personality)))).size, 11);
  assert.equal(expressionFor('deadpan').mouth, 'flat');
  assert.equal(expressionFor('dreamy').mouth, 'tiny-o');
  assert.equal(expressionFor('theatrical').mouth, 'wide-laugh');
});

test('body emission and soft floor light grow monotonically with rendered radius, including intermediate merge growth',()=>{
  const radii=roster.map(entry=>radiusFor(entry.value));
  const lights=radii.map(blobLighting);
  for(let i=1;i<lights.length;i++) {
    for(const key of ['bodyEmission','gelGlow','floorOpacity','floorDiameter']) {
      assert.ok(lights[i][key]>lights[i-1][key],`${key} at tier ${i}`);
      const midway=blobLighting((radii[i-1]+radii[i])/2);
      assert.ok(midway[key]>lights[i-1][key]&&midway[key]<lights[i][key]);
    }
  }
  assert.ok(lights.at(-1).floorDiameter>3*lights[0].floorDiameter);
  assert.ok(lights.at(-1).bodyEmission<1&&lights.at(-1).floorOpacity<1);
});

test('idle preparation prioritizes likely merge and chain skins without preparing the full roster or changing game state',()=>{
  const game=new PoolGame({random:()=>0});
  const before=JSON.stringify(game.balls);
  const initial=likelyBlobSkins(game);
  assert.deepEqual(initial.slice(0,2),[[4,'merge'],[4,'idle']]);
  assert.ok(initial.some(([v,r])=>v===2&&r==='aim'));
  assert.equal(JSON.stringify(game.balls),before);
  game.balls.push(game.createBall(2,0,2),game.createBall(4,0,.8));
  const chain=likelyBlobSkins(game);
  assert.ok(chain.some(([v,r])=>v===8&&r==='merge'));
  assert.ok(chain.length<=8);
  assert.ok(game.shoot(0,-1,.4));
  assert.deepEqual(likelyBlobSkins(game),[]);
});

test('recycled spectacle materials reset for another effect and keep simultaneous effects independent',()=>{
  const plane=new THREE.PlaneGeometry(1,1),sphere=new THREE.SphereGeometry(1),spark=new THREE.OctahedronGeometry();
  const first={id:1,value:4,radius:.4,x:-1,z:2},second={id:2,value:128,radius:.8,x:2,z:-1};
  const reward1=visualReward(first.value),reward2=visualReward(second.value);
  const aura=createMergeAura(plane,first,reward1),burst=createMergeBurst(first,reward1,sphere,spark);
  updateMergeAura(aura,first,reward1,.3);updateMergeBurst(burst,first,reward1,.3);
  const nextAura=createMergeAura(plane,second,reward2,aura.material);
  const nextBurst=createMergeBurst(second,reward2,sphere,spark,burst.materials);
  assert.equal(nextAura.material,aura.material);assert.equal(nextBurst.materials,burst.materials);
  assert.deepEqual(nextAura.material.uniforms.center.value.toArray(),[2,-1]);
  assert.equal(nextAura.material.uniforms.waveRadius.value,.8);assert.equal(nextAura.material.uniforms.energy.value,1);
  assert.ok(nextBurst.materials.every(m=>m.opacity===1));
  const simultaneous=createMergeAura(plane,first,reward1);
  assert.notEqual(simultaneous.material,nextAura.material);
  assert.deepEqual(nextAura.material.uniforms.center.value.toArray(),[2,-1]);
  for(const mesh of [...burst.meshes,...nextBurst.meshes])mesh.dispose();
  for(const material of burst.materials)material.dispose();aura.material.dispose();simultaneous.material.dispose();
  plane.dispose();sphere.dispose();spark.dispose();
});

test('retired blob materials stay alive only until a replacement is rendered or one warm set remains',()=>{
  let disposed=0;
  const material=()=>({dispose(){disposed++;}});
  const make=()=>({materials:[material(),material()],caustic:{material:material()}});
  const view={retiredBalls:[make(),make(),make()]};
  PoolView.prototype.releaseRetiredBalls.call(view,true);
  assert.equal(disposed,6);assert.equal(view.retiredBalls.length,1);
  PoolView.prototype.releaseRetiredBalls.call(view,false);
  assert.equal(disposed,9);assert.equal(view.retiredBalls.length,0);
});

test('one asynchronous effect warmup compiles genuine variants outside the visible scene and reuses their materials',async()=>{
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera();
  const plane=new THREE.PlaneGeometry(),ring=new THREE.RingGeometry(),sphere=new THREE.SphereGeometry(),spark=new THREE.OctahedronGeometry();
  let calls=0;
  const view={scene,camera,arena:{id:'classic'},arenaClip:[],plane,effectRingGeometry:ring,particleGeometry:sphere,sparkGeometry:spark,
    effects:[],effectMaterials:{rings:[],auras:[],bursts:[]},effectWarmDrawQueue:[],takeRingMaterial:PoolView.prototype.takeRingMaterial,
    renderer:{compileAsync(group,cam,target){calls++;assert.equal(target,scene);assert.equal(cam,camera);assert.equal(group.parent,null);assert.equal(group.children.length,4);return Promise.resolve();}}};
  PoolView.prototype.warmMergePrograms.call(view);await Promise.resolve();
  assert.equal(scene.children.length,0);assert.equal(view.effects.length,0);
  assert.equal(view.effectWarmDrawQueue.length,4);assert.ok(view.effectWarmDrawQueue.every(mesh=>mesh.geometry.drawRange.count===0&&!mesh.frustumCulled&&mesh.position.y===-1000));
  assert.equal(view.effectMaterials.rings.length,1);assert.equal(view.effectMaterials.auras.length,1);assert.equal(view.effectMaterials.bursts.length,1);
  PoolView.prototype.warmMergePrograms.call(view);assert.equal(calls,1);
  for(const mesh of view.effectWarmDrawQueue)PoolView.prototype.disposeWarmMesh.call(view,mesh);
  for(const material of [...view.effectMaterials.rings,...view.effectMaterials.auras,...view.effectMaterials.bursts.flat()])material.dispose();
  for(const geometry of [plane,ring,sphere,spark])geometry.dispose();
});
