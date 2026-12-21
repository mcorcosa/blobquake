import * as THREE from 'three';
import { config, radiusFor } from './game.js';
import { evolution } from './roster.js';
import { expressionFor, sculptBlobPoint, uprightOrientation } from './blobs.js';

// Colored body bounds in the portrait's 112-unit drawing space. The sticker
// outline and transparent canvas padding do not count as creature size.
export const portraitBody = Object.freeze({width:84/112,height:83/112,bottomPadding:14/112});

const previewSamples=new Map();
function restSamples(value) {
  if(!previewSamples.has(value)) {
    const points=[],point=new THREE.Vector3();
    const expression=expressionFor(evolution(value).personality);
    let support=0;
    // Sample the same sculpt as the rolling body without creating its HD
    // geometry or textures just to size a responsive portrait.
    for(let i=0;i<=24;i++) {
      const theta=i*Math.PI/24,y=Math.cos(theta),r=Math.sin(theta);
      for(let j=0;j<40;j++) {
        const phi=j*Math.PI/20;
        sculptBlobPoint(value,-r*Math.cos(phi),y,r*Math.sin(phi),point,expression);
        support=Math.max(support,-point.y);
        points.push(point.clone());
      }
    }
    previewSamples.set(value,{points,support});
  }
  return previewSamples.get(value);
}

export function projectLaunchBody(camera,width,height,value,settings=config,radiusScale=1) {
  const radius=radiusFor(value,settings,radiusScale),spawnZ=settings.spawnZ;
  const {points,support}=restSamples(value);
  const ground=THREE.MathUtils.clamp(.89/support,.77,1.12),lateral=1/Math.sqrt(ground);
  const orientation=uprightOrientation({x:0,z:spawnZ},camera.position);
  const point=new THREE.Vector3();
  let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
  for(const sample of points) {
    point.copy(sample).applyQuaternion(orientation);
    point.set(point.x*lateral,point.y*ground,point.z*lateral).multiplyScalar(radius);
    point.y+=radius*support*ground;point.z+=spawnZ;
    point.project(camera);
    minX=Math.min(minX,point.x);maxX=Math.max(maxX,point.x);
    minY=Math.min(minY,point.y);maxY=Math.max(maxY,point.y);
  }
  return {width:(maxX-minX)*width/2,height:(maxY-minY)*height/2};
}

export function nextPortraitSize(camera,width,height,value,settings=config,radiusScale=1) {
  const body=projectLaunchBody(camera,width,height,value,settings,radiusScale);
  const canvasWidth=body.width/portraitBody.width,canvasHeight=body.height/portraitBody.height;
  return {body,canvasWidth,canvasHeight,bottomPadding:canvasHeight*portraitBody.bottomPadding};
}

// Compressed physical radius progression saves space for the smallest faces
// while keeping every adjacent tier strictly bigger in the eleven-slot row.
export function trackerWeight(value) {
  const radius=radiusFor(value),min=radiusFor(2),max=radiusFor(2048);
  return .72+.77*(radius-min)/(max-min);
}
