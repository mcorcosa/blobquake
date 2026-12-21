import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {newLivingIdle,updateLivingIdle,newFaceClock,advanceFaceClock} from '../src/living-idle.js';
import {PoolView} from '../src/presentation.js';
import {newGelUniforms,updateGelUniforms} from '../src/gel-deform.js';
import {sculptBlobPoint,expressionFor} from '../src/blobs.js';

const advance=(state,seconds,rate,resting=true,blink=false)=>{for(let i=0;i<Math.round(seconds*rate);i++)updateLivingIdle(state,1/rate,resting,blink);return state;};

test('individual breath is asynchronous, grounded with unit volume and independent of frame rate',()=>{
  const base=advance(newLivingIdle(11,2),3,60);
  for(const rate of [15,30,120]) {
    const result=advance(newLivingIdle(11,2),3,rate);
    assert.ok(Math.abs(result.height-base.height)<.00001);
    assert.ok(Math.abs(result.breadth-base.breadth)<.00001);
  }
  const others=[newLivingIdle(12,2),newLivingIdle(13,2048)].map(s=>advance(s,3,60));
  assert.notEqual(others[0].height,base.height);assert.notEqual(others[1].period,base.period);
  assert.ok(Math.abs(base.height*base.breadth*base.breadth-1)<1e-12);
  const support=.89,radius=.36,y=radius*base.height*support;
  assert.equal(y-radius*base.height*support,0);
  const old=base.height;updateLivingIdle(base,1/60,false,false);assert.notEqual(base.height,1);assert.ok(Math.abs(base.height-old)<.02);
  advance(base,1,60,false);assert.equal(base.height,1);assert.equal(base.blink,false);
});

test('individual blinks wait for a prepared skin, interrupt on input and resume asynchronously',()=>{
  const a=newLivingIdle(1,2),b=newLivingIdle(2,2);
  advance(a,4,60,true,false);assert.equal(a.blink,false);
  updateLivingIdle(a,.016,true,true);assert.equal(a.blink,true);
  updateLivingIdle(a,.016,false,true);assert.equal(a.blink,false);assert.equal(a.blinkAge,-1);
  let firstA,firstB;
  for(let i=0;i<500;i++){
    updateLivingIdle(a,1/60,true,true);updateLivingIdle(b,1/60,true,true);
    if(a.blink&&firstA===undefined)firstA=i;if(b.blink&&firstB===undefined)firstB=i;
  }
  assert.ok(Number.isInteger(firstA)&&Number.isInteger(firstB));assert.notEqual(firstA,firstB);
});

test('face transitions ease through real endpoints, defer cold targets, reverse and interrupt without snapping',()=>{
  const clock=newFaceClock('idle');
  advanceFaceClock(clock,'aim',.05,()=>false);assert.equal(clock.target,null);assert.equal(clock.source,'idle');
  advanceFaceClock(clock,'aim',.03,()=>true);assert.equal(clock.target,'aim');assert.ok(clock.mix>0&&clock.mix<1);
  const before=clock.mix;advanceFaceClock(clock,'idle',.01,()=>true);assert.ok(clock.mix<before&&clock.mix>0);
  for(let i=0;i<10;i++)advanceFaceClock(clock,'idle',.016,()=>true);assert.equal(clock.source,'idle');assert.equal(clock.target,null);
  advanceFaceClock(clock,'roll',.05,()=>true);const previous=clock.mix;
  advanceFaceClock(clock,'surprise',.008,()=>true);assert.ok(Math.abs(clock.mix-previous)<.25);
  for(let i=0;i<20;i++)advanceFaceClock(clock,'surprise',.016,()=>true);assert.equal(clock.source,'surprise');assert.equal(clock.target,null);
  for(const rate of [15,30,60,120]) {
    const pose=newFaceClock('idle');for(let i=0;i<rate;i++)advanceFaceClock(pose,'roll',1/rate,()=>true);
    assert.equal(pose.source,'roll');assert.equal(pose.target,null);
    for(let i=0;i<rate;i++)advanceFaceClock(pose,'idle',1/rate,()=>true);
    assert.equal(pose.source,'idle');assert.equal(pose.target,null);
  }
});

test('blended expression support uses the same interpolated sculpt and remains grounded through roll orientation',()=>{
  const point=new THREE.Vector3(),a=[],b=[];
  for(let theta=0;theta<=Math.PI;theta+=.20)for(let phi=0;phi<Math.PI*2;phi+=.20) {
    const x=Math.sin(theta)*Math.cos(phi),y=Math.cos(theta),z=Math.sin(theta)*Math.sin(phi);
    sculptBlobPoint(8,x,y,z,point,expressionFor('nervous','idle'));a.push(...point.toArray());
    sculptBlobPoint(8,x,y,z,point,expressionFor('nervous','terror'));b.push(...point.toArray());
  }
  const source=new Float32Array(a),target=new Float32Array(b),blend=.46;
  const q=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),1.25);
  const motion={yaw:.25,along:1.21,cross:.87,height:.84,bend:.04};
  const n=updateGelUniforms(newGelUniforms(),q,motion,source,target,blend);
  const expected=updateGelUniforms(newGelUniforms(),q,motion,Float32Array.from(source,(x,i)=>x+(target[i]-x)*blend));
  assert.ok(Math.abs(n-expected)<1e-6);
});

test('held dragging with no idle budget completes only demanded aim and idle work asynchronously',()=>{
  const previous=globalThis.window,callbacks=[],cancelled=[],uploads=[];
  globalThis.window={requestIdleCallback(fn,options){callbacks.push({fn,options});return callbacks.length;},cancelIdleCallback(id){cancelled.push(id);}};
  try {
    const view={preparationTask:null,preparationJob:null,preparationStages:new Map([['2:aim',4],['4:idle',4]]),faceNeeds:new Map([['2:aim',[2,'aim']],['4:idle',[4,'idle']]]),idleValues:new Set([2,4]),preparationQueue:[[8,'merge']],canvas:{classList:{contains:()=>true}},renderer:{initTexture:t=>uploads.push(t)},cancelPreparation:PoolView.prototype.cancelPreparation};
    const game={phase:'ready'};const schedule=()=>PoolView.prototype.schedulePreparation.call(view,game,true);
    schedule();assert.equal(uploads.length,0);assert.ok(callbacks[0].options.timeout>0);
    callbacks[0].fn({timeRemaining:()=>0,didTimeout:true});assert.equal(view.preparationStages.get('2:aim'),5);
    schedule();assert.ok(callbacks[1].options.timeout>0);callbacks[1].fn({timeRemaining:()=>0,didTimeout:true});assert.equal(view.preparationStages.get('4:idle'),5);
    schedule();assert.equal(callbacks.length,2);assert.equal(uploads.length,2);assert.equal(view.preparationStages.has('8:merge'),false);
  } finally {globalThis.window=previous;}
});
