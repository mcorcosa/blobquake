import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {PoolGame} from '../src/game.js';
import {arenas,boundaryAt,fitsArena} from '../src/arenas.js';
import {LossVortex,visualDanger,drainSchedule,drainPose,drainRoute,lossDuration} from '../src/loss-vortex.js';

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
 assert.ok(view.active&&!view.complete);assert.ok(view.liquid.geometry.drawRange.count>0);assert.ok(view.droplets.count>0);
 for(let i=0;i<90;i++)view.update(1/60);assert.ok(view.complete);assert.ok([...meshes.values()].every(m=>!m.root.visible));assert.equal(view.liquid.visible,false);assert.equal(JSON.stringify(g),before);
 view.clear();assert.equal(view.active,false);assert.equal(view.droplets.count,0);assert.equal(view.disk.material.uniforms.opening.value,0);
});
test('routes stay inside every outline and end at launch center, including lobes and solid obstacles',()=>{
 for(const a of arenas)for(let z=-6;z<6;z+=.7)for(let x=-3;x<=3;x+=.6)if(fitsArena(a,x,z,.36)){
  const entry={x,z,radius:.36,dist:Math.hypot(x,z-a.spawnZ)};const points=drainRoute(entry,a,a.spawnZ,1.55);
  assert.ok(Math.hypot(points.at(-1).x,points.at(-1).z-a.spawnZ)<1e-8,a.id);
  for(let i=0;i<points.length;i++) {
    const p=points[i];assert.ok(boundaryAt(a,p.x,p.z).distance>=.005,`${a.id}: ${x},${z} => ${p.x},${p.z}`);
    if(i>0){const prev=points[i-1];for(const t of [.25,.5,.75])assert.ok(fitsArena(a,prev.x+(p.x-prev.x)*t,prev.z+(p.z-prev.z)*t,.001),`${a.id}: interpolated ${x},${z}`);}
  }
 }
});
