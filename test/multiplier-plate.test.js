import test from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera} from 'three';
import {arenas} from '../src/arenas.js';
import {fitPoolCamera,gaugeAnchor} from '../src/presentation.js';
import {createPressureMotion} from '../src/style-gauge.js';
import {fitTwinElbows,fitMeterPose,fitMultiplierPlate} from '../src/twin-elbows.js';

test('multiplier plate hangs below the dial, above the rail and outside fixed collars on all shapes and hop poses',()=>{
  const camera=new PerspectiveCamera(),motion=createPressureMotion();
  const poses=Array.from({length:145},(_,i)=>motion(i<24?0:i<50?4:i<89?5:2,i/30).pose);
  for(const arena of arenas)for(const [width,height] of [[390,620],[320,385],[300,215],[300,260],[560,770]]){
    fitPoolCamera(camera,width,height,arena);
    const rig=fitTwinElbows(camera,arena,width,height,gaugeAnchor(arena).project(camera));
    let first=null,moved=false;
    for(const raw of poses){
      const pose=fitMeterPose(rig,raw),plate=fitMultiplierPlate(rig,pose);
      const l=plate.x-plate.width/2,r=plate.x+plate.width/2,t=plate.y-plate.height/2,b=plate.y+plate.height/2;
      assert.ok(plate.fontSize>=9&&plate.width>=26,`${arena.id} ${width}x${height} label readable`);
      assert.ok(t>=0&&b<=rig.edge&&r<width/2,`${arena.id} plate clears header/rail/edge`);
      const dialBottom=rig.edge+(rig.dialY+pose.y+pose.below)*rig.scale;
      assert.ok(t>=dialBottom+rig.linkGap-1e-8,`${arena.id} dial clear`);
      assert.ok(Math.abs(plate.x-pose.x*rig.scale)<6,`${arena.id} centered beneath dial`);
      assert.equal(plate.links.length,2);
      for(const link of plate.links) {
        assert.ok(link.y2>link.y1&&link.y2-link.y1<12,`${arena.id} ${width}x${height} short hanging links ${JSON.stringify({link,pose,plate})}`);
        assert.ok(link.x2>l&&link.x2<r&&link.y2>=t);
      }
      const mx=rig.x*rig.scale,my=rig.edge+rig.y*rig.scale,collar=15*rig.scale;
      assert.ok(r<=mx-collar||l>=mx+collar||b<=my-collar,`${arena.id} ${width}x${height} right fixed mount ${JSON.stringify({l,r,t,b,mx,my,collar})}`);
      assert.ok(l>=-mx+collar||r<=-mx-collar||b<=my-collar,`${arena.id} left fixed mount clear`);
      first??=plate;if(Math.abs(plate.x-first.x)+Math.abs(plate.y-first.y)>.15)moved=true;
    }
    assert.ok(moved,`${arena.id} actual dial hop moves the plate`);
  }
});

test('enlarged round face meets portrait and compact targets without changing camera angle',()=>{
  const camera=new PerspectiveCamera();
  for(const [w,h,id,minimum] of [[390,626,'classic',27.5],[390,626,'volcano',22.4],[320,402,'volcano',13.5],[300,250,'classic',13.5],[560,770,'classic',33]]) {
    const arena=arenas.find(a=>a.id===id);fitPoolCamera(camera,w,h,arena);
    const rig=fitTwinElbows(camera,arena,w,h,gaugeAnchor(arena).project(camera));
    assert.ok(151*rig.dialSize*rig.scale>=minimum,`${id} ${w}x${h} face diameter`);
    assert.equal(camera.fov,27);assert.ok(rig.edge-rig.headroom*rig.scale>=0);
  }
});
