import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {PoolGame} from '../src/game.js';
import {PoolView,fitPoolCamera} from '../src/presentation.js';
import {predictShot,sampleAimPath,aimDotHeight,aimPowerHue,aimDotSpacing} from '../src/aim-prediction.js';

const makeView=(reduced=false)=>{
  const view=Object.create(PoolView.prototype);
  view.arenaRoot=new THREE.Group();view.arenaClip=[];view.updateProtectedZone=()=>{};
  view.addAimMarkers();view.aimMotionPreference={matches:reduced};return view;
};
const keys=view=>view.aimCache.dots.map((point,i)=>({point,dot:view.aimDots[i]}));
const near=(a,b,tolerance=1e-10)=>assert.ok(Math.abs(a-b)<tolerance,`${a} vs ${b}`);

test('real guide materials carry exactly one hue, opacity, height and base size through wall, bumper and unequal bends',()=>{
  const cases=[
    {game:new PoolGame(),aim:{dx:.65,dz:-Math.sqrt(1-.65**2),power:1}},
    {game:new PoolGame({table:'pinball'}),aim:{dx:0,dz:-1,power:1}},
    {game:new PoolGame(),aim:{dx:0,dz:-1,power:1},target:[64,.62,1.38]},
  ];
  for(const {game,aim,target} of cases){
    if(target) game.balls.push(game.createBall(...target));
    const view=makeView(true),before=JSON.stringify(game);view.updateAim(game,aim,1/60);
    const entries=keys(view);assert.equal(entries.filter(e=>e.point.kind==='contact').length,1);assert.ok(entries.some(e=>e.point.outgoing));
    assert.deepEqual(view.aimCache.dots,sampleAimPath(predictShot(game,aim),game.currentBall.radius+.18));
    assert.equal(JSON.stringify(game),before);
    const color=new THREE.Color().setHSL(aimPowerHue(aim.power),.96,.55,THREE.SRGBColorSpace);
    const size=entries[0].dot.scale.x,opacity=entries[0].dot.material.opacity;
    for(const {point,dot} of entries){
      assert.equal(dot.visible,true);assert.ok(dot.material.color.equals(color));
      assert.equal(dot.material.opacity,opacity);assert.equal(dot.scale.x,size);
      assert.equal(dot.position.y,aimDotHeight);assert.equal(dot.position.x,point.x);assert.equal(dot.position.z,point.z);
    }
    const camera=new THREE.PerspectiveCamera();fitPoolCamera(camera,390,620,game.settings.arena);
    const bend=entries.find(x=>x.point.kind==='contact');assert.ok(bend.dot.position.clone().project(camera).toArray().every(Number.isFinite));
    const outgoing=entries.filter(e=>e.point.outgoing).map(e=>e.dot.position.clone().project(camera));
    if(outgoing.length>2){
      const a=outgoing[0],b=outgoing[1],dx=b.x-a.x,dy=b.y-a.y;
      for(const p of outgoing.slice(2))near((p.x-a.x)*dy-(p.y-a.y)*dx,0,1e-9);
    }
    assert.ok(size*.114<aimDotSpacing);
  }
});

test('weak, middle and full pulls have stable distinct size/brightness with the existing terminal matching cue',()=>{
  const game=new PoolGame(),view=makeView(true),values=[];
  for(const power of [.15,.50,1]){
    view.updateAim(game,{dx:0,dz:-1,power},0);
    const first=view.aimDots[0];assert.ok(first.visible);
    values.push({scale:first.scale.x,opacity:first.material.opacity,color:first.material.color.clone()});
  }
  assert.ok(values[0].scale<values[1].scale&&values[1].scale<values[2].scale);
  assert.ok(values[2].scale/values[0].scale>1.85);
  assert.ok(values[0].opacity<values[1].opacity&&values[1].opacity<values[2].opacity);
  const target=game.createBall(2,0,2.4);game.balls.push(target);
  view.updateAim(game,{dx:0,dz:-1,power:.48},0);
  const dots=keys(view),terminal=dots.at(-1),first=dots[0];
  assert.equal(terminal.point.kind,'merge');assert.equal(terminal.dot.material.opacity,1);
  assert.ok(terminal.dot.scale.x>first.dot.scale.x);assert.ok(!terminal.dot.material.color.equals(first.dot.material.color));
});

test('travelling swell advances out without changing fixed dots or resetting on steering, power or bend; reduced motion is still',()=>{
  const game=new PoolGame(),view=makeView();const full={dx:0,dz:-1,power:1};
  view.updateAim(game,full,0);const cache=view.aimCache,positions=keys(view).map(e=>e.dot.position.toArray());
  const peak=()=>keys(view).reduce((a,e,i)=>e.dot.scale.x>view.aimDots[a].scale.x?i:a,0);
  assert.equal(peak(),0);view.updateAim(game,full,1/9);assert.equal(view.aimPulsePhase,1);
  assert.equal(peak(),1);assert.equal(view.aimCache,cache);assert.deepEqual(keys(view).map(e=>e.dot.position.toArray()),positions);
  const firstScale=view.aimDots[0].scale.x;assert.ok(firstScale*.114<aimDotSpacing);
  view.updateAim(game,{dx:1,dz:-.2,power:.85},.10);const firstPhase=1+.1*(3.25+5.75*.85);near(view.aimPulsePhase,firstPhase);
  assert.notEqual(view.aimCache,cache);assert.ok(keys(view).some(e=>e.point.outgoing));
  view.updateAim(game,{dx:1,dz:-.2,power:.40},.10);near(view.aimPulsePhase,firstPhase+.1*(3.25+5.75*.40));
  const phase=view.aimPulsePhase;view.aimMotionPreference.matches=true;
  view.updateAim(game,full,.25);assert.equal(view.aimPulsePhase,phase);
  const scales=keys(view).map(e=>e.dot.scale.x);view.updateAim(game,full,.25);assert.deepEqual(keys(view).map(e=>e.dot.scale.x),scales);
  // Idle cue and no-candidate hide are the existing presentation paths.
  view.updateAim(game,null,.1);assert.equal(view.aimCache,null);
  assert.equal(view.aimDots.filter(dot=>dot.visible).length,4);assert.equal(view.aimDots[0].scale.x,.76);
  assert.equal(view.aimDots[0].material.opacity,.43);assert.equal(view.aimPulsePhase,phase);
  game.shoot(0,-1,.4);view.updateAim(game,null,.1);assert.ok(view.aimDots.every(dot=>!dot.visible));
});
