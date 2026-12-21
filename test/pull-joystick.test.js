import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { joystickRadius, measurePull, shotFromPull, pullColor } from '../src/pull-joystick.js';
import { fitPoolCamera } from '../src/presentation.js';
import { arenas } from '../src/arenas.js';
import { PoolGame, fullCharge, config } from '../src/game.js';
import { aimDotHeight, aimPowerHue } from '../src/aim-prediction.js';

const near = (a,b,epsilon=1e-9) => assert.ok(Math.abs(a-b)<epsilon, `${a} vs ${b}`);

test('circular power is independent of angle, screen origin and overpull; the center cancels',()=>{
  const radius=joystickRadius(390,620);
  assert.equal(radius,92);
  assert.equal(joystickRadius(300,215),51);
  assert.equal(joystickRadius(590,720),94);
  for(const center of [{x:195,y:710},{x:31,y:292},{x:352,y:430}]){
    assert.equal(measurePull(center,center.x+3,center.y+2,radius).power,0);
    for(let i=0;i<16;i++){
      const t=i*Math.PI/8,x=Math.cos(t),y=Math.sin(t);
      for(const strength of [.25,.5,.75,1,1.8]){
        const pull=measurePull(center,center.x+x*radius*strength,center.y+y*radius*strength,radius);
        near(pull.unitX,x);near(pull.unitY,y);near(pull.power,Math.min(strength,1));
        near(pull.reach,Math.min(strength,1));
      }
    }
  }
  assert.equal(pullColor(.5),`hsl(${aimPowerHue(.5)*360} 96% 55%)`);
});

test('incoming projected guide follows the opposite screen direction from actual displaced launches',()=>{
  const camera=new THREE.PerspectiveCamera();
  const origin={x:22,y:180};
  for(const arena of arenas)for(const [width,height] of [[390,620],[320,385],[300,215],[560,760]]){
    fitPoolCamera(camera,width,height,arena);
    const renderDirection=(candidate,aim)=>{
      const a=new THREE.Vector3(candidate.x,aimDotHeight,candidate.z).project(camera);
      const b=new THREE.Vector3(candidate.x+aim.dx*.8,aimDotHeight,candidate.z+aim.dz*.8).project(camera);
      const dx=(b.x-a.x)*width,dy=-(b.y-a.y)*height;
      const n=Math.hypot(dx,dy);return [dx/n,dy/n];
    };
    for(const candidate of [{x:0,z:arena.spawnZ},{x:1.05,z:arena.spawnZ-.65},{x:-1.1,z:arena.spawnZ-.5}]){
      for(let i=0;i<12;i++){
        const t=i*Math.PI/6,ux=Math.cos(t),uy=Math.sin(t),radius=joystickRadius(width,height);
        const low=shotFromPull(camera,width,height,candidate,measurePull(origin,origin.x+ux*radius*.35,origin.y+uy*radius*.35,radius));
        const high=shotFromPull(camera,width,height,candidate,measurePull(origin,origin.x+ux*radius*2,origin.y+uy*radius*2,radius));
        near(low.dx,high.dx);near(low.dz,high.dz);near(low.power,.35);near(high.power,1);
        const [dx,dy]=renderDirection(candidate,low);near(dx,-ux,1e-8);near(dy,-uy,1e-8);
      }
    }
  }
});

test('actual ghost/Wild candidate supplies its launch anchor, with real unchanged launch speed and no state writes',()=>{
  const camera=new THREE.PerspectiveCamera(),width=390,height=620;
  fitPoolCamera(camera,width,height);
  const game=new PoolGame({random:()=>0}),origin={x:45,y:320},radius=joystickRadius(width,height);
  const weak=measurePull(origin,origin.x,origin.y+radius*.38,radius);
  assert.equal(shotFromPull(camera,width,height,game.launchCandidate(),measurePull(origin,origin.x,origin.y,radius)),null);
  const first=shotFromPull(camera,width,height,game.launchCandidate(),weak);
  assert.ok(game.shoot(first.dx,first.dz,first.power));
  game.step();const ghost=game.launchCandidate();assert.ok(ghost.ghost);
  const before=JSON.stringify(game),follow=shotFromPull(camera,width,height,ghost,measurePull(origin,origin.x-radius*.62,origin.y,radius));
  assert.equal(JSON.stringify(game),before);assert.ok(game.shoot(follow.dx,follow.dz,follow.power));
  const launched=game.balls.find(ball=>ball.id===game.launchId);
  near(launched.x,ghost.x);near(launched.z,ghost.z);
  near(Math.hypot(launched.vx,launched.vz),config.minShotSpeed+(config.maxShotSpeed-config.minShotSpeed)*.62);
  game.reset();game.charge=fullCharge;
  const wild=shotFromPull(camera,width,height,game.launchCandidate(),weak);
  assert.ok(game.shoot(wild.dx,wild.dz,wild.power));
  assert.equal(game.shot.charge,fullCharge);
});
