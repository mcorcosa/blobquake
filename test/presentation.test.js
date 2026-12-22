import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { applyBallRoll, fitPoolCamera, tableOutlinePoints, gaugeAnchor, PoolView } from '../src/presentation.js';
import { visualReward, layoutMergeAwards } from '../src/feedback.js';
import { blobSupport, blobLighting, expressionFor, sculptBlobPoint, likelyBlobSkins } from '../src/blobs.js';
import { PoolGame, config, radiusFor } from '../src/game.js';
import { roster } from '../src/roster.js';
import { arenas } from '../src/arenas.js';
import { fitTwinElbows } from '../src/twin-elbows.js';
import { JellyEffects, newJellyMotion, newTrailState, registerJellyImpact, registerMergeRecoil, trailLifetime, updateJellyMotion } from '../src/jelly-motion.js';
import { deformGelAxis,newGelUniforms,updateGelUniforms } from '../src/gel-deform.js';
import { GroundBlobEffects } from '../src/ground-blobs.js';
import { createMergeAura, updateMergeAura, createMergeBurst, updateMergeBurst } from '../src/spectacle.js';
import { HavocEffects, havocCapacity, impactStarGeometry } from '../src/havoc.js';
import { createFusionBridge } from '../src/liquid-presentation.js';

test('perspective fits both cushions and the apron and preserves raycast coordinates', () => {
  const camera = new THREE.PerspectiveCamera();
  for (const [width, height] of [[390, 630], [320, 415], [520, 800], [300, 260], [560, 740], [1120, 1640]]) {
    fitPoolCamera(camera, width, height);
    assert.equal(camera.fov,27);
    assert.ok(Math.abs(camera.getWorldDirection(new THREE.Vector3()).y+Math.cos(Math.PI/6))<1e-10);
    let maxX = 0;
    for (const vertex of tableOutlinePoints()) {
      const point = vertex.clone().project(camera);
      maxX = Math.max(maxX, Math.abs(point.x));
      assert.ok(Math.abs(point.x) <= 1 - 5 / width + 1e-8 && Math.abs(point.y) <= 1 - 5 / height + 1e-8);
    }
    if (width === 390) assert.ok((1 - maxX) * width / 2 <= 6.5, 'near-full-width portrait fit with enlarged dial');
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

test('all eight upright arenas fit their actual rails, gauge and largest far-edge body across screen ratios', () => {
  const camera = new THREE.PerspectiveCamera();
  const raycaster = new THREE.Raycaster();
  const felt = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  for (const arena of arenas) {
    for (const [width,height] of [[374,425],[560,656],[390,590],[300,239],[580,690]]) {
      fitPoolCamera(camera,width,height,arena);
      assert.equal(camera.fov,27);
      assert.ok(Math.abs(camera.getWorldDirection(new THREE.Vector3()).y+Math.cos(Math.PI/6))<1e-10);
      let maxX=0;
      for (const vertex of tableOutlinePoints(arena)) {
        const p=vertex.clone().project(camera);
        maxX=Math.max(maxX,Math.abs(p.x));
        assert.ok(Math.abs(p.x)<=1-5/width+1e-8 && Math.abs(p.y)<=1-5/height+1e-8,`${arena.id} ${width}x${height} shell`);
      }
      if (arena.id==='classic' && width===374) assert.ok(maxX*width>255);
      const gauge=fitTwinElbows(camera,arena,width,height,gaugeAnchor(arena).project(camera));
      assert.ok(gauge.edge-gauge.scale*gauge.headroom>=0 && gauge.scale>0,`${arena.id} gauge`);
      const radius=radiusFor(2048),farZ=Math.min(...arena.outline.map(p=>p.z))+radius;
      for (let i=0;i<32;i++) {
        const angle=i*Math.PI/16;
        const p=new THREE.Vector3(0,radius+radius*1.12*Math.cos(angle),farZ+radius*1.12*Math.sin(angle)).project(camera);
        assert.ok(p.y<=1-5/height+1e-8,`${arena.id} largest body at far rim`);
      }
      const launch=new THREE.Vector3(0,0,arena.spawnZ),screen=launch.clone().project(camera);
      raycaster.setFromCamera(new THREE.Vector2(screen.x,screen.y),camera);
      assert.ok(raycaster.ray.intersectPlane(felt,new THREE.Vector3()).distanceTo(launch)<1e-8);
    }
  }
});

test('Ultimate pitch hinges the arena, fits its whole shell on every shape and restores exact level camera and clipping',()=>{
  for(const arena of arenas)for(const [width,height] of [[390,626],[374,450],[300,250],[747,949]]){
    const camera=new THREE.PerspectiveCamera();fitPoolCamera(camera,width,height,arena);
    const baseline=camera.projectionMatrix.toArray(),pose=camera.matrixWorld.toArray();
    const arenaRoot=new THREE.Group(),source=[new THREE.Plane(new THREE.Vector3(0,0,-1),6.6)];
    const view={camera,arena,arenaRoot,viewWidth:width,viewHeight:height,tablePitch:0,
      arenaClip:source.map(p=>p.clone()),levelArenaClip:source};
    const pivot=gaugeAnchor(arena);pivot.x=0;pivot.y=.30;
    for (const angle of [.04,.08,config.ultimateTipMaxAngle]) {
      PoolView.prototype.setTablePitch.call(view,angle);
      assert.ok(arenaRoot.localToWorld(pivot.clone()).distanceTo(pivot)<1e-8);
      assert.ok(arenaRoot.localToWorld(new THREE.Vector3(0,0,6)).y>0);
      assert.ok(camera.zoom<=1 && camera.zoom>.85);
      for (const vertex of tableOutlinePoints(arena)) {
        const p=vertex.clone().applyMatrix4(arenaRoot.matrixWorld).project(camera);
        assert.ok(Math.abs(p.x)<=1-5/width+1e-8&&Math.abs(p.y)<=1-5/height+1e-8,`${arena.id} pitch crop`);
      }
      const radius=radiusFor(2048),farZ=Math.min(...arena.outline.map(p=>p.z))+radius;
      for(let i=0;i<32;i++){
        const t=i*Math.PI/16,p=new THREE.Vector3(0,radius+radius*1.12*Math.cos(t),farZ+radius*1.12*Math.sin(t)).applyMatrix4(arenaRoot.matrixWorld).project(camera);
        assert.ok(p.y<=1-5/height+1e-8,`${arena.id} pitched largest body`);
      }
      assert.ok(Math.abs(view.arenaClip[0].distanceToPoint(arenaRoot.localToWorld(new THREE.Vector3(1,.2,6.6))))<1e-8);
    }
    PoolView.prototype.setTablePitch.call(view,0);
    assert.deepEqual(camera.projectionMatrix.toArray(),baseline);
    assert.deepEqual(camera.matrixWorld.toArray(),pose);
    assert.deepEqual(arenaRoot.position.toArray(),[0,0,0]);
    assert.equal(view.arenaClip[0].constant,source[0].constant);
  }
});

test('pitched gauge layers stay attached to the symmetric projected rail sockets and recover baseline',()=>{
  const width=390,height=626,camera=new THREE.PerspectiveCamera(),arena=arenas[1];fitPoolCamera(camera,width,height,arena);
  const layout=fitTwinElbows(camera,arena,width,height,gaugeAnchor(arena).project(camera));
  const x=layout.x*layout.scale,y=layout.edge+layout.y*layout.scale,ray=new THREE.Raycaster();
  ray.setFromCamera(new THREE.Vector2(x*2/width,1-y*2/height),camera);
  const socket=ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0,1,0),-.30),new THREE.Vector3());
  const layer={style:{}},plateLayer={style:{}},properties={};
  const view={camera,arena,arenaRoot:new THREE.Group(),viewWidth:width,viewHeight:height,tablePitch:0,arenaClip:[],levelArenaClip:[],
    gaugeSocket:{point:socket,x,y,origin:30,railTop:layout.edge,dialBottom:layout.dialBottom},gaugeNode:{querySelectorAll:selector=>selector.includes('.gauge-multiplier-layer')?[layer,plateLayer]:[layer]},host:{style:{setProperty:(name,value)=>properties[name]=value}}};
  PoolView.prototype.setTablePitch.call(view,config.ultimateTipMaxAngle);
  const [dy,scale]=layer.style.transform.match(/-?\d+(?:\.\d+)?/g).map(Number);
  const p=socket.clone().applyMatrix4(view.arenaRoot.matrixWorld).project(camera);
  assert.ok(Math.abs(x*scale-p.x*width/2)<1e-7);
  assert.ok(Math.abs(y+dy-(1-p.y)*height/2)<1e-7);
  assert.equal(plateLayer.style.transform,layer.style.transform);
  PoolView.prototype.setTablePitch.call(view,0);
  assert.equal(layer.style.transform,'');
  assert.equal(plateLayer.style.transform,'');
  assert.equal(properties['--rail-top'],`${layout.edge}px`);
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

test('merge recoil proportional to actual impact and chain has a stronger grounded elastic response and settles',()=>{
  const soft=newJellyMotion(),solid=newJellyMotion(),ball={vx:0,vz:-4};
  registerMergeRecoil(soft,ball,.15,1);registerMergeRecoil(solid,ball,.85,3);
  assert.ok(solid.impact>soft.impact&&solid.alongVelocity<soft.alongVelocity);
  for(let i=0;i<5;i++){updateJellyMotion(soft,ball,null,1/120);updateJellyMotion(solid,ball,null,1/120);}
  assert.ok(solid.along<soft.along&&solid.cross>soft.cross);
  ball.vz=0;
  for(let i=0;i<240;i++)updateJellyMotion(solid,ball,null,1/120);
  assert.ok(Math.abs(solid.along-1)<.01&&Math.abs(solid.cross-1)<.01&&Math.abs(solid.height-1)<.01);
});

test('natural final rolling orientation freezes indefinitely while jelly deformation relaxes', () => {
  const view = { rollStates: new Map(), camera: { position: new THREE.Vector3(0, 30, 18) }, pendingImpact: 0,
    arena:arenas[0],havoc:{impact(){}},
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
  assert.ok(effects.activeTrails > 5 && effects.activeDrops <= 2);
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
  effects.recordImpact({...ball,x:0},8,0,newTrailState(0,0,7,2),1,true);
  const drops = effects.drops.filter(drop => drop.active);
  assert.ok(new Set(drops.map(drop => drop.radius)).size > 2);
  assert.ok(drops.some(drop => drop.vz > 0) && drops.some(drop => drop.vz < 0));
  for(let i=0;i<60;i++) effects.update(.016);
  assert.ok(effects.drops.some(drop=>drop.active&&drop.landed),'wet splats persist after landing');
  for(let i=0;i<180;i++) effects.update(.016);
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
  const lights=radii.map(radius=>blobLighting(radius));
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

test('armed Wild Blob preparation prioritizes the nearest unequal results within the same bounded budget',()=>{
  const game=new PoolGame({random:()=>0});
  game.charge=5;
  game.balls.push(game.createBall(4,0,3.8),game.createBall(16,0,1.8),game.createBall(2048,0,-3));
  const before=JSON.stringify(game.balls),plan=likelyBlobSkins(game);
  assert.deepEqual(plan.slice(0,4),[[2,'aim'],[2,'roll'],[8,'merge'],[32,'merge']]);
  assert.ok(plan.length<=8);
  assert.ok(plan.every(([v])=>v<=2048));
  assert.equal(JSON.stringify(game.balls),before);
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
  assert.equal(disposed,4);assert.equal(view.retiredBalls.length,1);
  PoolView.prototype.releaseRetiredBalls.call(view,false);
  assert.equal(disposed,6);assert.equal(view.retiredBalls.length,0);
});

test('vertical-only grounding equals the full original deformation support throughout rolling and squashing',()=>{
  const samples=[];
  for(let i=0;i<180;i++) {
    const theta=i*2.399963, y=1-2*(i+.5)/180, r=Math.sqrt(1-y*y);
    samples.push(Math.cos(theta)*r,y,Math.sin(theta)*r);
  }
  const vector=new THREE.Vector3(),shaped=new THREE.Vector3(),uniforms=newGelUniforms();
  for(let i=0;i<24;i++) {
    const orientation=new THREE.Quaternion().setFromEuler(new THREE.Euler(i*.13,i*.31,-i*.17));
    const motion=i===0?{yaw:0,along:1,height:1,cross:1,bend:0}:{yaw:i*.2,along:.8+(i%7)*.14,height:.68+(i%4)*.11,cross:.77+(i%5)*.11,bend:Math.sin(i)*.15};
    const actual=updateGelUniforms(uniforms,orientation,motion,samples);
    let support=0;
    for(let j=0;j<samples.length;j+=3) {
      vector.set(samples[j],samples[j+1],samples[j+2]).applyMatrix3(uniforms.gelToAxis.value);
      deformGelAxis(vector.x,vector.y,vector.z,motion.along,motion.height,motion.cross,motion.bend,1,shaped);
      support=Math.max(support,-shaped.y);
    }
    const ground=THREE.MathUtils.clamp(.89/support,.77,1.12);
    assert.ok(Math.abs(actual-support*ground)<1e-12);assert.ok(Math.abs(uniforms.gelGround.value-ground)<1e-12);
  }
});

test('aligned-space finite-difference normal preserves the original body-space normal under a rolling rotation',()=>{
  const axis=new THREE.Vector3(),out=new THREE.Vector3(),up=new THREE.Vector3(0,1,0),right=new THREE.Vector3(1,0,0);
  const epsilon=.004;
  for(let i=1;i<=16;i++) {
    const orientation=new THREE.Quaternion().setFromEuler(new THREE.Euler(i*.22,i*.31,-i*.17));
    const inverse=orientation.clone().invert();
    const motion={along:.9+(i%6)*.13,height:.7+(i%4)*.11,cross:.8+(i%5)*.11,bend:Math.sin(i)*.12};
    const p=new THREE.Vector3(Math.sin(i),Math.cos(i*.8),Math.sin(i*.53)).normalize(),n=p.clone();
    const tangent=new THREE.Vector3().crossVectors(Math.abs(n.y)<.9?up:right,n).normalize();
    const bitangent=new THREE.Vector3().crossVectors(n,tangent);
    const shape=point=>{axis.copy(point).applyQuaternion(orientation);return deformGelAxis(axis.x,axis.y,axis.z,motion.along,motion.height,motion.cross,motion.bend,.94,new THREE.Vector3()).applyQuaternion(inverse);};
    const derivative=direction=>shape(p.clone().addScaledVector(direction,epsilon)).sub(shape(p.clone().addScaledVector(direction,-epsilon)));
    const original=new THREE.Vector3().crossVectors(derivative(tangent),derivative(bitangent)).normalize();
    const axisP=p.clone().applyQuaternion(orientation);
    const axisShape=pt=>deformGelAxis(pt.x,pt.y,pt.z,motion.along,motion.height,motion.cross,motion.bend,.94,out).clone();
    const alignedDerivative=direction=>{const d=direction.clone().applyQuaternion(orientation).multiplyScalar(epsilon);return axisShape(axisP.clone().add(d)).sub(axisShape(axisP.clone().sub(d)));};
    const aligned=new THREE.Vector3().crossVectors(alignedDerivative(tangent),alignedDerivative(bitangent)).applyQuaternion(inverse).normalize();
    assert.ok(original.distanceTo(aligned)<1e-10);
  }
});

test('ground batches preserve per-blob shadow and glow transforms, colors and opacity with bounded reusable instance buffers',()=>{
  const scene=new THREE.Scene(),plane=new THREE.PlaneGeometry(),shadow=new THREE.MeshBasicMaterial({transparent:true}),map=new THREE.Texture();
  const ground=new GroundBlobEffects(scene,plane,shadow,map,[]);
  const blobs=Array.from({length:65},(_,i)=>{
    const shadow=new THREE.Object3D(),caustic=new THREE.Object3D();
    shadow.position.set(i*.03,.014,i*.05);shadow.rotation.x=-Math.PI/2;shadow.scale.setScalar(1+i*.01);
    caustic.position.set(i*.03,.016,i*.05);caustic.rotation.x=-Math.PI/2;caustic.scale.setScalar(2+i*.01);
    caustic.material={color:new THREE.Color(i/65,.3,.7),opacity:.3+i/200};return {shadow,caustic};
  });
  ground.sync(blobs.slice(0,36));assert.equal(scene.children.length,2);assert.equal(ground.batches[0].glow.count,36);
  ground.sync(blobs);assert.equal(scene.children.length,4);assert.equal(ground.batches[1].glow.count,1);
  const last=ground.batches[1],matrix=new THREE.Matrix4(),color=new THREE.Color();
  last.glow.getMatrixAt(0,matrix);last.glow.getColorAt(0,color);
  assert.ok(matrix.elements.every((v,i)=>Math.abs(v-blobs[64].caustic.matrix.elements[i])<1e-6));
  assert.ok(Math.abs(color.r-blobs[64].caustic.material.color.r)<1e-6);assert.ok(Math.abs(last.opacity.getX(0)-blobs[64].caustic.material.opacity)<1e-6);
  ground.setShaped(true);assert.equal(ground.glowMaterial.stencilWrite,true);
  ground.clear();assert.equal(ground.batches.length,1);assert.equal(scene.children.length,2);assert.equal(ground.batches[0].shadow.count,0);
  shadow.dispose();map.dispose();plane.dispose();ground.glowMaterial.dispose();
});

test('crowded preparation covers several nearby simultaneous merge tiers and stays within the existing budget',()=>{
  const game=new PoolGame({random:()=>0});
  for(const [value,x,z] of [[4,-2,-4],[4,-1.2,-4],[8,1,-4],[8,2,-4],[16,-2,-1],[16,-.7,-1],[32,1,-1],[32,2.4,-1],[64,-1.6,2],[64,.1,2],[128,-1.6,3.8],[2,1.5,2]])game.balls.push(game.createBall(value,x,z));
  const before=JSON.stringify(game.balls),plan=likelyBlobSkins(game),merges=plan.filter(job=>job[1]==='merge').map(job=>job[0]);
  assert.ok([4,8,16,32,64,256].every(value=>merges.includes(value)),JSON.stringify(plan));
  assert.ok(plan.length<=8);assert.equal(JSON.stringify(game.balls),before);
});

test('pooled directional launch/contact/chase glyphs stay bounded, follow arena rails and clear to quiet idle',()=>{
  const parent=new THREE.Group(),geometry=impactStarGeometry(),fx=new HavocEffects(parent,geometry);
  fx.setArena(arenas[0]);
  fx.update(1/60);fx.update(1/60);assert.equal(fx.mesh.visible,false);
  const ball={value:4,x:0,z:4,radius:.42,vx:0,vz:-10};
  fx.launch(ball,{dx:0,dz:-1,power:.8});fx.update(.06);
  assert.equal(fx.mesh.count,5);
  const point=new THREE.Vector3(),matrix=new THREE.Matrix4();
  for(let i=0;i<fx.mesh.count;i++){fx.mesh.getMatrixAt(i,matrix);point.setFromMatrixPosition(matrix);assert.ok(point.z>ball.z);}
  for(let i=0;i<30;i++)fx.impact(ball,0,9,.9,false,true);
  fx.chase({value:32,x:1,z:0,chain:3});fx.update(.09);
  assert.ok(fx.mesh.count<=havocCapacity);assert.equal(parent.children.length,1);
  fx.clear();fx.update(.1);assert.equal(fx.mesh.visible,false);
  for(const arena of arenas){fx.setArena(arena);fx.chase({value:4096,x:0,z:0,chain:1,ultimate:true});fx.update(.1);assert.ok(fx.mesh.count>0&&fx.mesh.count<=havocCapacity);fx.update(1);assert.equal(fx.mesh.visible,false);}
  fx.mesh.dispose();fx.mesh.material.dispose();geometry.dispose();
});

test('tiered splash uses a structured jelly crown and star group with the same bounded particle budget',()=>{
  const geometry=new THREE.SphereGeometry(1,9,6),star=impactStarGeometry();
  const small={id:1,value:4,radius:.4,x:0,z:0},big={id:2,value:128,radius:.9,x:0,z:0};
  const a=createMergeBurst(small,visualReward(4),geometry,star),b=createMergeBurst(big,visualReward(128,false,3),geometry,star);
  assert.ok(a.particles.filter(p=>p.crown).length>=7);
  assert.ok(b.particles.filter(p=>p.crown).length>a.particles.filter(p=>p.crown).length);
  assert.equal(a.meshes.length,2);assert.equal(b.meshes.length,2);
  updateMergeBurst(b,big,visualReward(128,false,3),.12);
  assert.ok(b.meshes.every(m=>m.visible));
  for(const burst of [a,b]){for(const mesh of burst.meshes)mesh.dispose();for(const material of burst.materials)material.dispose();}
  geometry.dispose();star.dispose();
});

test('rapid vertical-chain awards preserve the newest center and move or de-emphasize old face-overlapping points',()=>{
  const award=(chain,x,y,ultimate=false)=>({event:{chain,ultimate},scoreWidth:72,scoreHeight:38,
    placement:{x,y,minimumY:100,opacity:1}});
  const first=award(2,195,432),second=award(3,197,412),last=award(4,195,390);
  layoutMergeAwards([first,second,last],390);
  assert.deepEqual(last.placement,{x:195,y:390,minimumY:100,opacity:1});
  assert.ok(first.placement.opacity<1&&second.placement.opacity<1);
  assert.ok(Math.abs(first.placement.x-last.placement.x)>60 || first.placement.opacity<.26);
  assert.ok(Math.abs(second.placement.x-last.placement.x)>60 || second.placement.opacity<.26);
  const ultimate=award(1,195,290,true),small=award(2,195,300);
  layoutMergeAwards([ultimate,small],390);
  assert.equal(ultimate.placement.x,195);assert.ok(small.placement.opacity<1);
});

test('one asynchronous effect warmup compiles genuine variants outside the visible scene and reuses their materials',async()=>{
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera();
  const plane=new THREE.PlaneGeometry(),ring=new THREE.RingGeometry(),sphere=new THREE.SphereGeometry(),spark=new THREE.OctahedronGeometry();
  const chargedGlow=new THREE.Mesh(plane,new THREE.MeshBasicMaterial());
  const fusionBridge=createFusionBridge();
  let calls=0;
  const view={scene,camera,arena:{id:'classic'},arenaClip:[],plane,effectRingGeometry:ring,particleGeometry:sphere,sparkGeometry:spark,
    effects:[],styleAura:[chargedGlow],fusionBridge,effectMaterials:{rings:[],auras:[],bursts:[]},effectWarmDrawQueue:[],takeRingMaterial:PoolView.prototype.takeRingMaterial,
    renderer:{compileAsync(group,cam,target){calls++;assert.equal(target,scene);assert.equal(cam,camera);assert.equal(group.parent,null);assert.equal(group.children.length,6);assert.ok(group.children.some(mesh=>mesh.material===chargedGlow.material));assert.ok(group.children.some(mesh=>mesh.material===fusionBridge.material));return Promise.resolve();}}};
  PoolView.prototype.warmMergePrograms.call(view);await Promise.resolve();
  assert.equal(scene.children.length,0);assert.equal(view.effects.length,0);
  assert.equal(view.effectWarmDrawQueue.length,6);assert.ok(view.effectWarmDrawQueue.every(mesh=>mesh.geometry.drawRange.count===0&&!mesh.frustumCulled&&mesh.position.y===-1000));
  assert.equal(view.effectMaterials.rings.length,1);assert.equal(view.effectMaterials.auras.length,1);assert.equal(view.effectMaterials.bursts.length,1);
  PoolView.prototype.warmMergePrograms.call(view);assert.equal(calls,1);
  for(const mesh of view.effectWarmDrawQueue)PoolView.prototype.disposeWarmMesh.call(view,mesh);
  for(const material of [...view.effectMaterials.rings,...view.effectMaterials.auras,...view.effectMaterials.bursts.flat()])material.dispose();
  chargedGlow.material.dispose();fusionBridge.geometry.dispose();fusionBridge.material.dispose();fusionBridge.dispose();
  for(const geometry of [plane,ring,sphere,spark])geometry.dispose();
});
