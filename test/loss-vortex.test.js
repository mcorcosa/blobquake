import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {PoolGame} from '../src/game.js';
import {arenas,boundaryAt,fitsArena} from '../src/arenas.js';
import {LossVortex,visualDanger,drainSchedule,drainPose,drainRoute,lossDuration,tubeIndexCount} from '../src/loss-vortex.js';

test('warning strength scales with actual occupation and respects departing/ready shooter; no live writes',()=>{
 const g=new PoolGame({random:()=>0});assert.equal(visualDanger(g),0);
 const nearby=g.createBall(4,2,g.settings.spawnZ);g.balls.push(nearby);const first=visualDanger(g);assert.ok(first>0&&first<1);
 g.balls.push(g.createBall(64,0,g.settings.spawnZ),g.createBall(64,0,g.settings.spawnZ-1));const before=JSON.stringify(g);
 assert.ok(visualDanger(g)>first);assert.equal(JSON.stringify(g),before);g.phase='gameover';assert.equal(visualDanger(g),0);
});
test('all bodies drain near-to-far before completion and no position or score changes',()=>{
 const g=new PoolGame({random:()=>0});g.balls=[[2,0,4.98],[16,1.5,2],[32,-2,-4],[128,1,-2]].map(a=>g.createBall(...a));g.phase='gameover';g.score=1234;
 const schedule=drainSchedule(g.balls,g.settings.spawnZ);assert.equal(schedule.length,g.balls.length);assert.equal(schedule[0].id,g.balls[0].id);
 assert.ok(schedule.every(e=>e.start+e.duration<lossDuration));assert.equal(drainPose(schedule.at(-1),lossDuration).remaining,0);
 const view=new LossVortex(new THREE.Group()),meshes=new Map(g.balls.map(b=>[b.id,{root:new THREE.Group(),shadow:new THREE.Object3D(),caustic:{material:{opacity:.4}}}]));
 const before=JSON.stringify(g);view.begin(g,meshes);for(let i=0;i<60;i++)view.update(1/60);
 assert.ok(view.active&&!view.complete);assert.ok(view.liquid.geometry.drawRange.count>0);assert.equal(view.liquid.geometry.drawRange.count%tubeIndexCount,0);assert.ok(view.droplets.count>0);
 assert.ok(meshes.get(g.balls[1].id).root.position.z!==g.balls[1].z,'the actual render body is being drawn toward the sink');
 for(let i=0;i<120;i++)view.update(1/60);assert.ok(view.complete);assert.ok([...meshes.values()].every(m=>!m.root.visible));assert.equal(view.liquid.visible,false);assert.equal(JSON.stringify(g),before);
 view.clear();assert.equal(view.active,false);assert.equal(view.droplets.count,0);assert.equal(view.disk.material.uniforms.opening.value,0);
});
test('routes stay inside every outline and end at launch center, including lobes and solid obstacles',()=>{
 for(const a of arenas)for(const id of [1,2,7])for(let z=-6;z<6;z+=.5)for(let x=-3;x<=3;x+=.6)if(fitsArena(a,x,z,.36)){
  const entry={id,x,z,radius:.36,dist:Math.hypot(x,z-a.spawnZ)};const points=drainRoute(entry,a,a.spawnZ,1.55);
  assert.ok(Math.hypot(points.at(-1).x,points.at(-1).z-a.spawnZ)<1e-8,a.id);
  for(let i=0;i<points.length;i++) {
    const p=points[i];assert.ok(boundaryAt(a,p.x,p.z).distance>=.005,`${a.id}: ${x},${z} => ${p.x},${p.z}`);
    if(i>0){const prev=points[i-1];for(const t of [.25,.5,.75])assert.ok(fitsArena(a,prev.x+(p.x-prev.x)*t,prev.z+(p.z-prev.z)*t,.001),`${a.id}: interpolated ${x},${z}`);}
  }
 }
});

test('center body dissolves into drops without a tube, then closes before presenting loss; reduced motion is brief',()=>{
 const g=new PoolGame({random:()=>0});g.balls=[g.createBall(2048,0,g.settings.spawnZ)];g.phase='gameover';
 const m={root:new THREE.Group(),shadow:new THREE.Object3D(),caustic:{material:{opacity:.4}},uniforms:{faceDissolve:{value:0}}};
 const v=new LossVortex(new THREE.Group());v.begin(g,new Map([[g.balls[0].id,m]]));
 for(let i=0;i<36;i++){v.zone(g,1/60);v.update(1/60);}
 assert.equal(v.liquid.geometry.drawRange.count,0);assert.ok(v.droplets.count>0);assert.ok(m.uniforms.faceDissolve.value>0);
 while(!v.complete){v.zone(g,1/60);v.update(1/60);}
 v.zone(g,1/60);assert.equal(v.disk.material.uniforms.iris.value,0);assert.equal(v.shadow.visible,false);assert.equal(v.droplets.visible,false);
 v.clear();v.reduced=true;v.begin(g,new Map());for(let i=0;i<52;i++){v.zone(g,1/60);v.update(1/60);}
 assert.ok(v.complete);assert.equal(v.droplets.count,0);
});
