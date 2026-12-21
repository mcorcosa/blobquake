import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ScoreReels } from '../src/score-reels.js';
import { ElasticCushion, sweptNearMiss, fusionPose, fusionDuration } from '../src/liquid-presentation.js';
import { arenas } from '../src/arenas.js';
import { PoolGame, radiusFor } from '../src/game.js';
import { PoolView } from '../src/presentation.js';
import { JellyEffects, newJellyMotion, newTrailState, registerNearMiss, updateJellyMotion } from '../src/jelly-motion.js';

const tick=(model,n=90)=>{for(let i=0;i<n;i++)model.tick(1/60);};
const digits=model=>model.reels.map(reel=>Math.round(reel.position)%10).reverse().join('');

test('decimal reels carry, retarget continuously, preserve exact score and reset cleanly',()=>{
  const model=new ScoreReels();model.set(9);tick(model);assert.equal(digits(model),'9');
  model.set(10);assert.equal(model.value,10);assert.equal(model.reels[0].position,9);assert.equal(model.reels[0].target,10);
  model.tick(.012);const before=model.reels[0].position;assert.ok(before>9&&before<10);
  model.set(34);assert.equal(model.reels[0].position,before);assert.equal(model.value,34);
  model.set(987654321);assert.equal(model.value,987654321);tick(model);assert.equal(digits(model),'987654321');
  assert.equal(model.moving,false);model.set(0);assert.equal(digits(model),'0');assert.equal(model.moving,false);
});

test('the actual event names both removed source footprints while points and physical state commit immediately',()=>{
  const game=new PoolGame();game.currentBall.z=1;const a=game.currentBall;
  const b=game.createBall(2,0,.24);game.balls.push(b);game.shoot(0,-1,.3);game.step();
  const event=game.mergeEvents[0];assert.equal(game.score,4);assert.deepEqual(event.sources.map(s=>s.id),[a.id,b.id]);
  assert.ok(event.sources.every(s=>Number.isFinite(s.x)&&Number.isFinite(s.z)&&s.radius>0));assert.equal(game.balls.length,1);
  assert.equal(fusionPose(0).resultScale,0);assert.ok(fusionPose(.095).bridgeScale>.9);
  assert.equal(fusionPose(fusionDuration).resultScale,1);assert.equal(fusionPose(fusionDuration).sourceScale,0);
});

test('a real cushion callback deforms and ripples the local rail on every arena, then fully returns',()=>{
  const profile=[[0,.01],[0,.15],[.08,.27],[.28,.13]];
  for(const arena of arenas) {
    const rail=new ElasticCushion(arena,profile),edge=arena.segments[0];
    const x=(edge.a.x+edge.b.x)/2,z=(edge.a.z+edge.b.z)/2;
    rail.impact(x,z,1);rail.update(.025);
    const pos=rail.geometry.attributes.position.array;
    const displacement=Array.from(pos,(v,i)=>Math.abs(v-rail.base[i]));
    assert.ok(Math.max(...displacement)>.06,arena.id);assert.ok(displacement.filter(d=>d>.002).length<pos.length*.6,arena.id);
    for(let i=0;i<10;i++)rail.impact(x,z,1);assert.equal(rail.pulses.length,8);
    for(let i=0;i<60;i++)rail.update(.016);assert.deepEqual(pos,rail.base);rail.geometry.dispose();
  }
  const game=new PoolGame(),calls=[];game.onVisualCushion=ball=>calls.push(ball.id);
  game.shoot(1,0,1);for(let i=0;i<100&&!calls.length;i++)game.step();assert.equal(calls.length,1);
});

test('closest separated pass flinches and relaxes without classifying contact, static, or diverging pairs',()=>{
  const stationary={x:0,z:0,radius:.36},pass={x:.86,z:.075,radius:.36};
  assert.equal(sweptNearMiss(stationary,pass,stationary,{...pass,z:-.075}),true);
  assert.equal(sweptNearMiss(stationary,{...pass,x:.70},stationary,{...pass,x:.70,z:-.075}),false);
  assert.equal(sweptNearMiss(stationary,pass,stationary,{...pass}),false);
  assert.equal(sweptNearMiss(stationary,pass,stationary,{...pass,z:.02}),false);
  const motion=newJellyMotion();registerNearMiss(motion);assert.ok(motion.flinch>0);assert.equal(motion.impact,0);
  for(let i=0;i<10;i++)updateJellyMotion(motion,{vx:0,vz:0},null,.016);assert.ok(motion.height>1);
  for(let i=0;i<120;i++)updateJellyMotion(motion,{vx:0,vz:0},null,.016);assert.equal(motion.flinch,0);assert.equal(motion.height,1);
});

test('landed wet splats dwell, fade, are bounded, clear, and avoid areas outside shaped felt',()=>{
  const effects=new JellyEffects(new THREE.Scene());effects.arena=arenas.find(a=>a.id==='hourglass');
  effects.addLandedSplat(3.2,0,.12,4,0);assert.equal(effects.drops.filter(d=>d.active).length,0);
  effects.addLandedSplat(0,0,.12,4,0);effects.update(.5);assert.equal(effects.activeDrops,1);
  effects.update(.8);assert.equal(effects.activeDrops,1);assert.ok(effects.dropMesh.geometry.attributes.instanceFade.getX(0)<.34);
  effects.update(.35);assert.equal(effects.activeDrops,0);
  for(let i=0;i<500;i++)effects.addLandedSplat(0,0,.12,4,0);effects.update(.02);assert.equal(effects.activeDrops,320);
  effects.clear();assert.equal(effects.activeDrops,0);
});


test('ordinary travel and hit counts scale with actual radius, with much smaller droplets; waves retain the rich burst',()=>{
  const effects=new JellyEffects(new THREE.Scene());
  effects.addTrail=()=>{};
  const results=[];
  for(let value=2;value<=2048;value*=2) {
    const radius=radiusFor(value),ball={value,radius,x:9,z:0,vx:8,vz:0};
    let travel=0,impact=0,travelSize=0,impactSize=0;
    for(let id=1;id<=1000;id++) {
      effects.dropCursor=0;
      effects.recordMovement(ball,0,0,newTrailState(0,0,id,value));
      travel+=effects.dropCursor;
      for(let i=0;i<effects.dropCursor;i++) travelSize+=effects.drops[i].radius;
      effects.dropCursor=0;
      effects.recordImpact(ball,-8,0,newTrailState(0,0,id,value),.8);
      impact+=effects.dropCursor;
      for(let i=0;i<effects.dropCursor;i++) impactSize+=effects.drops[i].radius;
    }
    const sizeRatio=radius/.36;
    assert.ok(Math.abs(travel/1000-.55*sizeRatio)<.14);
    assert.ok(Math.abs(impact/1000-1.01*sizeRatio)<.09);
    assert.ok(travelSize/travel/radius<.06);
    assert.ok(impactSize/impact/radius<.09);
    results.push({travel:travel/1000,impact:impact/1000,travelSize:travelSize/travel,impactSize:impactSize/impact});
  }
  for(let i=1;i<results.length;i++) for(const key of ['travel','impact','travelSize','impactSize']) assert.ok(results[i][key]>results[i-1][key],key);
  effects.clear();
  const ball={value:32,radius:radiusFor(32),x:0,z:0,vx:6,vz:0};
  effects.recordImpact(ball,-6,0,newTrailState(0,0,7,32),.8,true);
  assert.ok(effects.dropCursor>=7);
  assert.ok(effects.drops.filter(drop=>drop.active).every(drop=>!drop.ordinary&&drop.radius>.08));
});

test('a real unequal 8/16 collision emits restrained size-aware ordinary drops for both bodies',()=>{
  const game=new PoolGame(),effects=new JellyEffects(new THREE.Scene());
  const shooter=game.createBall(8,-2,1.8),target=game.createBall(16,0,1.8);
  game.balls=[shooter,target];game.currentId=shooter.id;
  const calls=[],record=effects.recordImpact.bind(effects);
  effects.recordImpact=(ball,vx,vz,state,impact,wave)=>{
    const from=effects.dropCursor;record(ball,vx,vz,state,impact,wave);
    calls.push({value:ball.value,impact,count:effects.dropCursor-from,radii:effects.drops.slice(from,effects.dropCursor).map(d=>d.radius)});
  };
  const view={rollStates:new Map(),camera:{position:new THREE.Vector3(0,30,18)},pendingImpact:0,
    arena:arenas[0],havoc:{impact(){}},recordImpactPuff(){},jellyEffects:effects};
  PoolView.prototype.trackMotion.call(view,game.balls);
  game.shoot(1,0,.8);
  for(let i=0;i<120&&calls.length<2;i++) {game.step();PoolView.prototype.trackMotion.call(view,game.balls);}
  assert.deepEqual(calls.map(c=>c.value),[8,16]);
  assert.ok(calls.every(c=>c.impact>0&&c.count<=3&&c.radii.every(r=>r<radiusFor(c.value)*.13)));
  assert.equal(game.score,0);assert.equal(game.balls.length,2);
});
