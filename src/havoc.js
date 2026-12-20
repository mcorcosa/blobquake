import * as THREE from 'three';
import { evolution } from './roster.js';
import { fitsArena } from './arenas.js';

export const havocCapacity = 96;
const tau = Math.PI * 2;

// Wide pointed silhouette remains readable as a tiny cartoon impact flash.
export function impactStarGeometry() {
  const shape = new THREE.Shape();
  for (let i=0;i<8;i++) {
    const angle=i*Math.PI/4, r=i%2?.28:1;
    const x=Math.cos(angle)*r,y=Math.sin(angle)*r;
    if(i===0)shape.moveTo(x,y);else shape.lineTo(x,y);
  }
  shape.closePath();
  return new THREE.ShapeGeometry(shape);
}

// One bounded, reusable instance batch for launch, impact and chain rail accents.
export class HavocEffects {
  constructor(parent,geometry) {
    this.mesh=new THREE.InstancedMesh(geometry,new THREE.MeshBasicMaterial({color:'#ffffff',transparent:true,opacity:.94,depthWrite:false,toneMapped:false}),havocCapacity);
    this.mesh.frustumCulled=false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(havocCapacity*3),3).setUsage(THREE.DynamicDrawUsage);
    this.mesh.count=1;
    this.dummy=new THREE.Object3D();
    this.dummy.scale.setScalar(0);this.dummy.updateMatrix();
    this.mesh.setMatrixAt(0,this.dummy.matrix);
    this.warmFrame=true;
    parent.add(this.mesh);
    this.slots=Array.from({length:havocCapacity},()=>({active:false,color:new THREE.Color()}));
    this.cursor=0;
  }

  setArena(arena) {
    this.arena=arena;
    let length=0;
    this.rail=arena.segments.map(edge=>{const start=length;length+=edge.length;return {...edge,start};});
    this.perimeter=length;
    this.clear();
  }

  take(color,life) {
    const slot=this.slots[this.cursor];this.cursor=(this.cursor+1)%this.slots.length;
    slot.active=true;slot.age=0;slot.life=life;slot.color.set(color);
    return slot;
  }

  fan(x,z,angle,radius,strength,color,count,kind) {
    for(let i=0;i<count;i++) {
      const spread=count===1?0:(i/(count-1)-.5)*1.45;
      const gold=i%2===0;
      const s=this.take(gold?'#fff2a1':color,.20+.055*(i%3)+strength*.09);
      Object.assign(s,{kind:'fan',x,z,angle:angle+spread,reach:(.28+strength*.52)*(1-.18*Math.abs(spread)),
        size:THREE.MathUtils.clamp(radius*(.24+.12*strength),.075,.23)*(gold?1:.78),
        height:kind==='bank'?.30:.10,streak:kind==='launch'?3.1:2.5});
    }
  }

  launch(ball,aim) {
    const angle=Math.atan2(-aim.dz,-aim.dx);
    const color=evolution(ball.value).light;
    this.fan(ball.x-aim.dx*ball.radius*.60,ball.z-aim.dz*ball.radius*.60,angle,ball.radius,aim.power,color,5,'launch');
  }

  impact(ball,vx,vz,strength,waveHit,bank) {
    const dx=ball.vx-vx,dz=ball.vz-vz,delta=Math.hypot(dx,dz);
    if(delta<1e-6||strength<.12)return;
    const nx=dx/delta,nz=dz/delta,angle=Math.atan2(nz,nx);
    this.fan(ball.x-nx*ball.radius*.8,ball.z-nz*ball.radius*.8,angle,ball.radius,strength,
      waveHit?'#ffd267':evolution(ball.value).light,waveHit?2:bank?5:3,bank?'bank':'hit');
  }

  merge(event,reward) {
    // A broad comic impact star underneath the newly formed jelly, followed
    // by shorter coloured rays. The face remains above the floor flash.
    const color=evolution(Math.min(event.value,2048)).light;
    const chain=event.chain??1;
    const stamp=this.take(event.ultimate?'#ffd66b':chain===1?color:chain===2?'#50f8ff':'#b068ff',.26+.11*reward.strength);
    Object.assign(stamp,{kind:'stamp',x:event.x,z:event.z,angle:event.id*.47,
      size:event.radius*(1.60+.37*reward.strength+.24*reward.flourish),height:.07});
    const count=event.ultimate?10:4+Math.round(3*reward.strength+2*reward.flourish);
    const palette=['#ffe879','#38efff','#ff66b9','#ba77ff'];
    for(let i=0;i<count;i++){
      const direction=event.id*.47+i*tau/count;
      const slot=this.take(chain>1||event.ultimate?palette[i%4]:i%2?color:'#ffd75c',.31+.14*reward.strength);
      Object.assign(slot,{kind:'burst',x:event.x+Math.cos(direction)*event.radius*.75,
        z:event.z+Math.sin(direction)*event.radius*.75,angle:direction,reach:.85+.65*reward.strength+.50*reward.flourish,
        size:.16+.08*reward.strength+.06*reward.flourish,height:.12,streak:1.75});
    }
    this.chase(event);
  }

  chase(event) {
    const chain=event.chain??1;
    if(!event.ultimate&&(chain<2||chain>4))return;
    let closest=Infinity,start=0;
    for(const edge of this.rail) {
      const t=THREE.MathUtils.clamp((event.x-edge.a.x)*edge.tx+(event.z-edge.a.z)*edge.tz,0,edge.length);
      const distance=(event.x-edge.a.x-edge.tx*t)**2+(event.z-edge.a.z-edge.tz*t)**2;
      if(distance<closest){closest=distance;start=edge.start+t;}
    }
    const count=event.ultimate?8:chain===2?3:5;
    const color=evolution(Math.min(event.value,2048)).color;
    for(const direction of [-1,1])for(let i=0;i<count;i++) {
      const slot=this.take(i%2?'#ffe984':color,event.ultimate?.85:.40+.06*Math.min(3,chain));
      Object.assign(slot,{kind:'rail',distance:start-direction*i*.36,direction,speed:event.ultimate?24:16,
        size:event.ultimate?.22:.14+.018*Math.min(4,chain),delay:i*.018});
    }
  }

  update(dt) {
    let count=0;
    for(const slot of this.slots) {
      if(!slot.active)continue;
      slot.age+=dt;
      const p=slot.age/slot.life;
      if(p>=1){slot.active=false;continue;}
      let x,z,angle,y,stretch;
      if(slot.kind==='rail') {
        if(slot.age<slot.delay)continue;
        const distance=((slot.distance+slot.direction*slot.speed*(slot.age-slot.delay))%this.perimeter+this.perimeter)%this.perimeter;
        const edge=this.rail.find(e=>distance<e.start+e.length)??this.rail.at(-1);
        const along=distance-edge.start;
        x=edge.a.x+edge.tx*along+edge.nx*.05;z=edge.a.z+edge.tz*along+edge.nz*.05;
        angle=Math.atan2(edge.tz,edge.tx);y=.39;stretch=3.8;
      } else if (slot.kind==='stamp') {
        x=slot.x;z=slot.z;angle=slot.angle;y=slot.height;stretch=1;
      } else {
        const reach=slot.reach*(1-(1-p)**2);
        x=slot.x+Math.cos(slot.angle)*reach;z=slot.z+Math.sin(slot.angle)*reach;
        if(!fitsArena(this.arena,x,z,0))continue;
        angle=slot.angle;y=slot.height+Math.sin(Math.PI*p)*.15;stretch=slot.streak*(1-.45*p);
      }
      const size=slot.kind==='stamp' ? slot.size*(.65+.65*Math.sin(Math.PI*p))*(1-p*p) :
        slot.size*(.55+.45*Math.sin(Math.PI*Math.min(1,p*2)))*(1-p*p);
      this.dummy.position.set(x,y,z);this.dummy.rotation.set(-Math.PI/2,0,-angle);
      this.dummy.scale.set(size*stretch,size,1);this.dummy.updateMatrix();
      this.mesh.setMatrixAt(count,this.dummy.matrix);this.mesh.setColorAt(count,slot.color);count++;
    }
    this.mesh.count=count||Number(this.warmFrame);
    this.mesh.visible=this.mesh.count>0;
    if(count){this.mesh.instanceMatrix.needsUpdate=true;this.mesh.instanceColor.needsUpdate=true;}
    this.warmFrame=false;
  }

  clear() {
    for(const slot of this.slots)slot.active=false;
    this.mesh.count=0;this.mesh.visible=false;
  }
}
