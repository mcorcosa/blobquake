import test from 'node:test';
import assert from 'node:assert/strict';
import {quasarBirth,quasarDuration,Singularity} from '../src/singularity.js';
import {PoolGame,config} from '../src/game.js';
import {PoolView} from '../src/presentation.js';
import {newGelUniforms} from '../src/gel-deform.js';
import {Object3D,Vector3} from 'three';

test('one sustained luminous orb, then continuous arm growth, then the dark center',()=>{
  assert.equal(quasarBirth(0).pull,0);
  for(let frame=0;frame<=225;frame++) {
    const age=frame/100;
    const {orb,pull,stretch,horizon,flatten}=quasarBirth(age);
    if(age>=.38&&age<=.60) {
      assert.equal(pull,1);
      assert.ok(orb>1);
      assert.equal(stretch,0);
    }
    if(age<=1.55)assert.equal(horizon,0);
    if(age>.60&&age<1.55)assert.ok(stretch>quasarBirth(age-.01).stretch);
    if(horizon>0)assert.equal(stretch,1);
    if(age>=quasarDuration)assert.ok(horizon===1&&orb===0);
    if(age>=2.2)assert.equal(flatten,1);
  }
});

function mesh(){
  return {root:new Object3D(),rolling:new Object3D(),samples:[0,-1,0,0,1,0],
    uniforms:{...newGelUniforms(),faceDissolve:{value:0}},
    sheen:{material:{uniforms:{gelGlow:{value:0}}}},face:{material:{}}};
}

test('live sources contract together at the real contact, preserving one original mesh per Ultimate',()=>{
  const view=Object.create(PoolView.prototype);
  const retired=[];
  Object.assign(view,{camera:{position:new Vector3(0,9,10)},ballMeshes:new Map(),fusions:[],
    fusionBridge:{count:0},retireBall:m=>retired.push(m),singularity:new Singularity({})});
  for(const z of [-3,2]){
    const sources=[-1,1].map(x=>({x,z,value:2048,radius:1,id:z*10+x}));
    for(const s of sources)view.ballMeshes.set(s.id,mesh());
    const event={x:0,z,radius:1,sources,ultimate:true};
    view.startFusion(event);view.singularity.merge(event);
  }
  const first=view.fusions[0].sources[0].meshes;
  assert.equal(view.singularity.origins.length,2);
  view.updateFusions({},.14);
  assert.equal(retired.length,0);
  assert.ok(first.root.position.x>-1&&first.root.position.x<0);
  view.updateFusions({},.30);
  assert.equal(retired.length,2);
  assert.equal(view.fusions[0].sources[0].meshes,first);
  assert.deepEqual(first.root.position.toArray(),[0,1,-3]);
  assert.equal(first.uniforms.faceDissolve.value,1);
  view.updateFusions({},1.6);
  assert.equal(view.fusions.length,0);
  assert.equal(new Set(retired).size,4);
});

test('the shortest real empty transition can complete the spiral before intake',()=>{
  const g=new PoolGame({random:()=>0,onJourney:()=>true});
  g.balls=[g.createBall(2048,0,g.settings.spawnZ),g.createBall(2048,0,1.25)];
  g.currentId=g.balls[0].id;g.highest=2048;
  assert.ok(g.shoot(0,-1,.65));
  let age=0;
  for(let i=0;i<1200&&g.phase==='moving';i++){
    g.step();
    if(g.ultimateCount)age+=config.fixedStep;
  }
  assert.equal(g.phase,'transition');
 assert.equal(g.balls.length,0);
  assert.equal(quasarBirth(age-.1).focus,1);
  assert.equal(quasarBirth(age-.1).flatten,1);
});

test('reduced motion keeps the brief source fusion with no moving portal before the board cut',()=>{
  const view=Object.create(PoolView.prototype);
  const canvas={hidden:true};
  Object.assign(view,{aimMotionPreference:{matches:true},fusions:[],singularity:new Singularity(canvas),
    ballMeshes:new Map([[1,mesh()],[2,mesh()]])});
  const event={x:0,z:0,radius:1,ultimate:true,
    sources:[{id:1,value:2048,x:0,z:-1,radius:1},{id:2,value:2048,x:0,z:1,radius:1}]};
  view.startFusion(event);
  view.singularity.merge(event);
  view.singularity.draw(view,.1);
  assert.equal(view.fusions[0].quasar,false);
  assert.equal(canvas.hidden,true);
});
