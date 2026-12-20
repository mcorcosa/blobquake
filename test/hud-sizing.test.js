import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { config, radiusFor } from '../src/game.js';
import { getArena } from '../src/arenas.js';
import { roster, evolution } from '../src/roster.js';
import { expressionFor, sculptBlobPoint, uprightOrientation } from '../src/blobs.js';
import { fitPoolCamera } from '../src/presentation.js';
import { portraitBody, projectLaunchBody, nextPortraitSize, trackerWeight } from '../src/hud-size.js';

function exactRestProjection(camera,width,height,value,settings) {
  const geo=new THREE.SphereGeometry(1,64,40),vertices=geo.attributes.position;
  const expression=expressionFor(evolution(value).personality),radius=radiusFor(value,settings);
  const point=new THREE.Vector3(),pose=uprightOrientation({x:0,z:settings.spawnZ},camera.position);
  const points=[];let support=0;
  for(let i=0;i<vertices.count;i++) {
    sculptBlobPoint(value,vertices.getX(i),vertices.getY(i),vertices.getZ(i),point,expression);
    if(i%3===0) support=Math.max(support,-point.y);
    points.push(point.clone());
  }
  const ground=THREE.MathUtils.clamp(.89/support,.77,1.12);
  let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
  for(const p of points) {
    p.applyQuaternion(pose);p.x/=Math.sqrt(ground);p.z/=Math.sqrt(ground);p.y*=ground;p.multiplyScalar(radius);
    p.y+=radius*support*ground;p.z+=settings.spawnZ;p.project(camera);
    minX=Math.min(minX,p.x);maxX=Math.max(maxX,p.x);minY=Math.min(minY,p.y);maxY=Math.max(maxY,p.y);
  }
  geo.dispose();return {width:(maxX-minX)*width/2,height:(maxY-minY)*height/2};
}

test('tracker tier weights are strictly increasing with physical radius and retain a readable smaller baseline',()=>{
  const weights=roster.map(entry=>trackerWeight(entry.value));
  assert.ok(weights.every((weight,i)=>i===0||weight>weights[i-1]));
  assert.ok(weights.at(-1)>2*weights[0]);
  assert.ok(weights[0]>.65);
});

test('NEXT colored body matches the full-resolution rest sculpt at nominal launch across eligible tiers and view sizes',()=>{
  const camera=new THREE.PerspectiveCamera();
  for(const [w,h,arenaName] of [[390,590,'classic'],[300,205,'classic'],[390,590,'butterfly'],[390,590,'pinball']]) {
    const arena=getArena(arenaName),settings={...config,arena,spawnZ:arena.spawnZ};
    fitPoolCamera(camera,w,h,arena);
    let previous=0;
    for(const value of [2,16,256]) {
      const size=nextPortraitSize(camera,w,h,value,settings),exact=exactRestProjection(camera,w,h,value,settings);
      assert.ok(Math.abs(size.body.width-exact.width)<1,`${arenaName}: ${value} width`);
      assert.ok(Math.abs(size.body.height-exact.height)<1,`${arenaName}: ${value} height`);
      assert.ok(Math.abs(size.canvasWidth*portraitBody.width-size.body.width)<1e-10);
      assert.equal(size.canvasHeight*portraitBody.bottomPadding,size.bottomPadding);
      assert.ok(size.body.width>previous);previous=size.body.width;
    }
  }
});

test('same NEXT value is recalculated from changed viewport and arena spawn geometry',()=>{
  const camera=new THREE.PerspectiveCamera();
  fitPoolCamera(camera,390,590);
  const original=projectLaunchBody(camera,390,590,64);
  fitPoolCamera(camera,300,205);
  const compact=projectLaunchBody(camera,300,205,64);
  assert.ok(compact.width<original.width);
  const butterfly=getArena('butterfly');fitPoolCamera(camera,390,590,butterfly);
  const switched=projectLaunchBody(camera,390,590,64,{...config,arena:butterfly,spawnZ:butterfly.spawnZ});
  assert.notDeepEqual(switched,original);
});
