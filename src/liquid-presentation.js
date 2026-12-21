import * as THREE from 'three';

// Only a genuine closest pass during one solver step can qualify. Contacts,
// overlapping footprints, static pairs and slow drifting neighbors are excluded.
export function sweptNearMiss(a, b, previousA, previousB) {
  const x = previousB.x - previousA.x, z = previousB.z - previousA.z;
  const dx = b.x - a.x - x, dz = b.z - a.z - z;
  const reach = a.radius + b.radius;
  const distance2 = x * x + z * z;
  const gap = Math.min(.25, reach * .28);
  if (distance2 > (reach + gap + .25) ** 2) return false;
  const travel2 = dx * dx + dz * dz;
  if (travel2 < .00015) return false;
  const t = -(x * dx + z * dz) / travel2;
  if (t <= 0 || t > 1) return false;
  const closest2 = (x + dx * t) ** 2 + (z + dz * t) ** 2;
  return closest2 > (reach + .012) ** 2 && closest2 < (reach + gap) ** 2;
}

export const fusionDuration = .22;
export const fusionBurstDelay = .095;
export function fusionPose(age) {
  const t = THREE.MathUtils.clamp(age / fusionDuration, 0, 1);
  const pull = THREE.MathUtils.smoothstep(t,.42,.98);
  const sourceScale=1-.29*THREE.MathUtils.smoothstep(t,0,.27)-.71*THREE.MathUtils.smoothstep(t,.48,1);
  return { pull, sourceScale, bridgeScale: Math.sin(Math.PI*t),
    resultScale: THREE.MathUtils.smoothstep(t,.51,.98) };
}

// One continuous lathed gel neck, widest at its shoulders and pinched in the
// center. The real pair's positions/orientation set each instance's transform.
export function createFusionBridge() {
  const profile = [[0,-1],[.48,-.93],[.66,-.76],[.58,-.54],[.38,-.29],[.29,0],[.38,.29],[.58,.54],[.66,.76],[.48,.93],[0,1]];
  const geometry = new THREE.LatheGeometry(profile.map(([r,y])=>new THREE.Vector2(r,y)),16);
  geometry.rotateX(Math.PI / 2);
  const material = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .18, metalness: .04,
    emissive: '#685124', emissiveIntensity: .16, transparent: true, depthWrite: false });
  const mesh = new THREE.InstancedMesh(geometry,material,8);
  mesh.count=0;mesh.frustumCulled=false;
  mesh.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(24),3).setUsage(THREE.DynamicDrawUsage);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  return mesh;
}

function samplesFor(arena) {
  const samples=[];
  let perimeter=0;
  for(let i=0;i<arena.segments.length;i++) {
    const edge=arena.segments[i],previous=arena.segments[(i+arena.segments.length-1)%arena.segments.length];
    const steps=Math.max(1,Math.ceil(edge.length/.17));
    for(let j=0;j<steps;j++) {
      const at=edge.length*j/steps;
      let nx=-edge.nx,nz=-edge.nz,miter=1;
      if(j===0) {
        nx-=previous.nx;nz-=previous.nz;
        const length=Math.hypot(nx,nz);nx/=length;nz/=length;
        miter=1/Math.max(.5,-nx*edge.nx-nz*edge.nz);
      }
      samples.push({x:edge.a.x+edge.tx*at,z:edge.a.z+edge.tz*at,nx,nz,miter,along:perimeter+at});
    }
    perimeter+=edge.length;
  }
  return {samples,perimeter};
}

// Bounded rail deformation in visual space only. The physical arena outline
// stays rigid and the animation is measured along its actual perimeter.
export class ElasticCushion {
  constructor(arena, profile) {
    const {samples,perimeter}=samplesFor(arena);
    this.samples=samples;this.perimeter=perimeter;this.profile=profile;this.pulses=[];
    const vertices=[],indices=[],stride=profile.length;
    for(let i=0;i<samples.length;i++) {
      const p=samples[i];
      for(const [offset,y] of profile) vertices.push(p.x+p.nx*offset*p.miter,y,p.z+p.nz*offset*p.miter);
      for(let j=0;j<stride-1;j++) {
        const a=i*stride+j,b=((i+1)%samples.length)*stride+j;
        indices.push(a,b,a+1,b,b+1,a+1);
      }
    }
    this.geometry=new THREE.BufferGeometry();
    this.base=new Float32Array(vertices);
    this.geometry.setAttribute('position',new THREE.BufferAttribute(new Float32Array(this.base),3).setUsage(THREE.DynamicDrawUsage));
    this.geometry.setIndex(indices);this.geometry.computeVertexNormals();
    this.geometry.computeBoundingSphere();this.geometry.boundingSphere.radius+=.2;
    this.active=false;
  }
  impact(x,z,strength) {
    if(strength<=0) return;
    let nearest=this.samples[0],distance=Infinity;
    for(const sample of this.samples) {
      const d=(sample.x-x)**2+(sample.z-z)**2;
      if(d<distance) {distance=d;nearest=sample;}
    }
    if(this.pulses.length>=8) this.pulses.shift();
    this.pulses.push({along:nearest.along,age:0,strength:Math.min(1,strength)});
  }
  update(dt) {
    for(const pulse of this.pulses) pulse.age+=dt;
    this.pulses=this.pulses.filter(pulse=>pulse.age<.58);
    if(!this.pulses.length&&!this.active) return;
    this.active=this.pulses.length>0;
    const position=this.geometry.attributes.position, array=position.array;
    const stride=this.profile.length,outer=this.profile.at(-1)[0];
    for(let i=0;i<this.samples.length;i++) {
      const {along,nx,nz}=this.samples[i];let displacement=0;
      for(const pulse of this.pulses) {
        const d=Math.abs(along-pulse.along),distance=Math.min(d,this.perimeter-d);
        const t=pulse.age, damping=(1-t/.58)**2;
        const dent=.15*Math.exp(-distance*distance/.20)*Math.exp(-t*13);
        const wave=distance-t*5.2;
        const ripple=.092*Math.exp(-wave*wave/.13)*Math.sin(t*23+distance*4)*damping;
        displacement+=(dent+ripple)*pulse.strength;
      }
      displacement=THREE.MathUtils.clamp(displacement,-.035,.13);
      for(let j=0;j<stride;j++) {
        const at=(i*stride+j)*3;
        const weight=1-this.profile[j][0]/outer*.82;
        array[at]=this.base[at]+nx*displacement*weight;
        array[at+2]=this.base[at+2]+nz*displacement*weight;
      }
    }
    position.needsUpdate=true;this.geometry.computeVertexNormals();
  }
  clear() { this.pulses=[];this.update(0); }
}
