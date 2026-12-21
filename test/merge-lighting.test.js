import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {PoolView} from '../src/presentation.js';
import {mergeLightProfile,visualReward} from '../src/feedback.js';
import {createMergeAura,updateMergeAura} from '../src/spectacle.js';
import {radiusFor} from '../src/game.js';

test('board-wide illumination skips ordinary small matches and escalates by actual tier and long chains',()=>{
 for(const value of [4,8,16])for(const chain of [1,2])assert.equal(mergeLightProfile({value,chain}).board,0);
 const levels=[32,64,128,256,512,1024,2048].map(value=>mergeLightProfile({value}).board);
 assert.ok(levels.every((v,i)=>i===0?v>0:v>=levels[i-1]));assert.ok(levels[0]<.2&&levels.at(-1)<1);
 assert.ok(mergeLightProfile({value:4,chain:3}).board>0&&mergeLightProfile({value:4,chain:5}).board<.5);
 assert.equal(mergeLightProfile({value:4096,ultimate:true}).board,1);
});
test('small matches do not create or refresh broad ripples; strong light eases to exact baseline',()=>{
 const view={chainLight:0,echoCursor:0,echoRipples:Array.from({length:3},()=>({age:2,strength:0,node:{style:{opacity:'0'}}})),floorMaterial:{color:new THREE.Color()},chainFill:{intensity:.68}};
 const light=e=>PoolView.prototype.lightMerge.call(view,e);const advance=dt=>PoolView.prototype.updateChainLight.call(view,dt);
 light({value:4});advance(.05);assert.equal(view.echoCursor,0);assert.equal(view.chainLight,0);assert.equal(view.chainFill.intensity,.68);assert.equal(view.floorMaterial.color.b,1);
 light({value:32});advance(.1);const age=view.echoRipples[0].age,peak=view.chainLight;
 assert.ok(peak>0&&Number(view.echoRipples[0].node.style.opacity)>0);light({value:8});assert.equal(view.echoCursor,1);assert.equal(view.echoRipples[0].age,age);assert.equal(view.chainLight,peak);
 light({value:128,chain:3});assert.equal(view.echoCursor,2);assert.ok(view.chainLight>peak);light({value:4096,ultimate:true});assert.equal(view.chainLight,1);
 for(let i=0;i<240;i++)advance(1/60);assert.equal(view.chainLight,0);assert.equal(view.chainFill.intensity,.68);assert.deepEqual(view.floorMaterial.color.toArray(),[1,1,1]);assert.ok(view.echoRipples.every(r=>r.node.style.opacity==='0'&&r.strength===0));
});
test('local pool is smaller and dimmer for first merges; pooled aura resets both strengths and radius with exact physical wave',()=>{
 const geom=new THREE.PlaneGeometry(1,1),event=v=>({value:v,id:v,x:0,z:0,radius:radiusFor(v)});
 const small=event(4),big=event(128);big.shockwave={radius:2.43,duration:.5};
 const a=createMergeAura(geom,small,visualReward(4)),u=a.material.uniforms;
 assert.ok(u.poolEnergy.value<.4&&u.poolRadius.value<.7);const low=u.poolEnergy.value,r=u.poolRadius.value;
 updateMergeAura(a,small,visualReward(4),.3);assert.ok(u.poolEnergy.value<low);
 const b=createMergeAura(geom,big,visualReward(128),a.material);assert.ok(b.material.uniforms.poolEnergy.value>low&&b.material.uniforms.poolRadius.value>r);
 updateMergeAura(b,big,visualReward(128),.2);assert.equal(b.material.uniforms.waveRadius.value,2.43);
 const c=createMergeAura(geom,small,visualReward(4),b.material);assert.equal(c.material.uniforms.poolEnergy.value,low);assert.equal(c.material.uniforms.poolRadius.value,r);
});
