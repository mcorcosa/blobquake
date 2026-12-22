import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {PoolGame,config,generateValue,radiusFor,ultimateProgress,ultimateRadiusScale} from '../src/game.js';
import {arenas,fitsArena,findArenaPoint} from '../src/arenas.js';
import {predictShotTrace} from '../src/aim-prediction.js';
import {blobLighting} from '../src/blobs.js';
import {nextPortraitSize} from '../src/hud-size.js';
import {fitPoolCamera,fitPitchedZoom} from '../src/presentation.js';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} vs ${b}`);
const settle=g=>{for(let i=0;i<2400&&g.phase==='moving';i++)g.step();assert.equal(g.phase,'ready');};

test('ultimate odds flatten only the eligible weights, exactly once per real draw',()=>{
  const weights=[24,20,16,13,10,8,6,3];
  for(const count of [0,1,6,100])for(let n=1;n<=10;n++) {
    const highest=2**(n+1), w=weights.slice(0,n),total=w.reduce((a,b)=>a+b),mix=.16*ultimateProgress(count);
    let cutoff=0;
    for(let i=0;i<w.length;i++) {
      cutoff+=(1-mix)*w[i]/total+mix/w.length;
      let calls=0;
      assert.equal(generateValue(highest,()=>{calls++;return cutoff-1e-8;},count),2**(i+1));
      assert.equal(calls,1);
      if(i+1<w.length)assert.equal(generateValue(highest,()=>cutoff+1e-8,count),2**(i+2));
    }
  }
  assert.equal(generateValue(2,()=>{throw Error('startup RNG');},100),2);
  near(ultimateRadiusScale(1),1.015);near(ultimateRadiusScale(1000),1.12);
});

test('two actual simultaneous Ultimates retarget growth once each without changing locked NEXT or settings',()=>{
  let draws=0;const g=new PoolGame({automaticJourney:false,random:()=>{draws++;return 0;}});
  g.balls=[...[-2.8,1.3].flatMap(z=>[-1.1,1.1].map(x=>g.createBall(2048,x,z))),g.createBall(2,0,-5.7)];
  g.currentId=null;g.phase='moving';g.highest=2048;g.nextValue=16;
  g.step();assert.equal(g.ultimateCount,2);assert.equal(g.score,8192);assert.equal(g.radiusScale,1);assert.equal(g.nextValue,16);assert.equal(draws,0);
  g.step();assert.ok(g.radiusScale>1&&g.radiusScale<ultimateRadiusScale(2));
  const survivor=g.balls.find(b=>b.value===2);
  settle(g);near(g.radiusScale,ultimateRadiusScale(2));near(survivor.radius,radiusFor(2)*g.radiusScale);
  assert.equal(g.currentBall.value,16);near(g.currentBall.radius,radiusFor(16)*g.radiusScale);assert.equal(draws,1);
  assert.equal(g.settings,config);g.reset();assert.equal(g.ultimateCount,0);assert.equal(g.radiusScale,1);near(g.currentBall.radius,radiusFor(2));
  g.setTable('pinball');assert.equal(g.radiusScale,1);
});

test('Wild Nimbus chain Ultimate and isolated prediction use actual boosted radii',()=>{
  const g=new PoolGame({random:()=>0});g.ultimateCount=6;g.radiusScale=ultimateRadiusScale(6);g.highest=2048;
  g.balls=[g.createBall(2,0,config.spawnZ),g.createBall(1024,0,1.6),g.createBall(2048,0,-.7)];g.currentId=g.balls[0].id;g.charge=5;
  const before=JSON.stringify(g.balls),aim={dx:0,dz:-1,power:.65};
  const trace=predictShotTrace(g,aim);assert.equal(trace.targetId,g.balls[1].id);assert.equal(trace.path.at(-1).kind,'merge');
  assert.equal(JSON.stringify(g.balls),before);assert.equal(g.ultimateCount,6);
  assert.ok(g.shoot(0,-1,.65));settle(g);assert.equal(g.ultimateCount,7);assert.equal(g.score,12288);near(g.radiusScale,ultimateRadiusScale(7));
});

test('enlarged survivors remain legal in every arena, NEXT and glow grow, boosted framing holds',()=>{
  for(const arena of arenas) {
    const g=new PoolGame({table:arena.id,automaticJourney:false,random:()=>0});g.ultimateCount=9;g.radiusScale=ultimateRadiusScale(9);g.highest=2048;
    g.balls=[];g.currentId=null;g.phase='moving';
    for(const [v,x,z] of [[2048,-1.3,-4.7],[2048,1.3,-4.7],[1024,-2,1.5],[512,2,-1.7],[256,2,2.4],[128,-1.8,-1],[64,-1.7,3.8],[32,1.5,4]]) {
      const p=findArenaPoint(arena,g.radiusFor(v),{x,z,r:3},g.balls);
      assert.ok(p,arena.id);g.balls.push(g.createBall(v,p.x,p.z));
    }
    // Trigger the actual Ultimate resolver on the two prepared large bodies.
    g.merge(0,1,2048);settle(g);
    for(const b of g.balls) {
      assert.ok(fitsArena(arena,b.x,b.z,b.radius,1e-6),arena.id);
      for(const c of g.balls)if(b.id<c.id)assert.ok(Math.hypot(b.x-c.x,b.z-c.z)>=b.radius+c.radius-1e-6,arena.id);
    }
    for(const [w,h] of [[390,626],[320,460],[230,245]]) {
      const camera=new THREE.PerspectiveCamera();fitPoolCamera(camera,w,h,arena);
      const base=nextPortraitSize(camera,w,h,256,g.settings);
      fitPitchedZoom(camera,w,h,arena,new THREE.Matrix4(),1.12);
      assert.ok(camera.zoom>.90&&camera.zoom<=1);
      const boosted=nextPortraitSize(camera,w,h,256,g.settings,1.12);
      assert.ok(boosted.body.width>base.body.width&&boosted.body.height>base.body.height);
    }
  }
  const lights=[0,1,6].map(n=>blobLighting(radiusFor(128,config,ultimateRadiusScale(n)),ultimateProgress(n)));
  for(const key of Object.keys(lights[0]))assert.ok(lights[2][key]>lights[1][key]&&lights[1][key]>lights[0][key],key);
});
