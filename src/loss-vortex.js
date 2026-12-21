import * as THREE from 'three';
import {evolution} from './roster.js';
import {boundaryAt,getArena} from './arenas.js';

export const lossDuration=2.45;
const clamp=n=>Math.max(0,Math.min(1,n));
const smooth=n=>{n=clamp(n);return n*n*(3-2*n);};
const segments=24;

// Danger is a visual measure of occupied space. It uses the model's existing
// warning gate, including its exception for the shooter leaving the circle.
export function visualDanger(game) {
  if(!game.spawnWarning||game.phase==='gameover')return 0;
  const {spawnZ,spawnZoneRadius:r,spawnWarningMargin:m}=game.settings;
  let occupation=0;
  for(const ball of game.balls) {
    if(ball.id===game.currentId||ball.id===game.launchId&&!game.launchLeftZone&&(ball.vx||ball.vz))continue;
    const depth=r+m+ball.radius-Math.hypot(ball.x,ball.z-spawnZ);
    if(depth>0)occupation+=clamp(depth/(r+ball.radius))*(.55+ball.radius/r);
  }
  return Math.min(1,.32+occupation*.85);
}

export function drainSchedule(balls,spawnZ) {
  const sorted=[...balls].sort((a,b)=>Math.hypot(a.x,a.z-spawnZ)-Math.hypot(b.x,b.z-spawnZ)||a.id-b.id);
  return sorted.map((ball,index)=>({id:ball.id,x:ball.x,z:ball.z,radius:ball.radius,value:ball.value,
    start:.07+.85*index/Math.max(1,sorted.length-1),duration:1.40,dist:Math.hypot(ball.x,ball.z-spawnZ),
    angle:Math.atan2(ball.z-spawnZ,ball.x)}));
}

// A puddle spreads while a tapered leading stream grows. After the head
// reaches the sink its tail draws in and disappears through the center.
export function drainPose(entry,age) {
  const t=clamp((age-entry.start)/entry.duration);
  const melt=smooth(t/.25);
  return {t,melt,bodyScale:1-smooth((t-.13)/.21),head:smooth((t-.09)/.65),tail:smooth((t-.46)/.51),
    remaining:1-smooth((t-.84)/.16)};
}

const routeSteps=64;
// First draw inward toward the center lane. Curl only once near the sink.
// Project the few exceptional points around scooped rails and solid obstacles
// once at loss, then cap ribbon width by the resulting clearance.
export function drainRoute(entry,arena,spawnZ,zoneRadius,rotationScale=1) {
  const route=[];
  const sides=arena.obstacles.map(o=>{
    const crossing=clamp((o.z-entry.z)/(spawnZ-entry.z||1));
    const approach=Math.abs(entry.z-o.z)<o.radius+.5?entry.x:entry.x*(1-crossing)**1.7;
    return approach>=o.x?1:-1;
  });
  for(let i=0;i<=routeSteps;i++) {
    const u=i/routeSteps,remaining=1-u;
    let x=entry.x*remaining**(entry.dist>zoneRadius?1.7:1),z=(entry.z-spawnZ)*remaining;
    const near=smooth(1-Math.hypot(x,z)/(zoneRadius*1.35));
    const turn=near*u*1.8*rotationScale;
    const cos=Math.cos(turn),sin=Math.sin(turn);
    [x,z]=[x*cos-z*sin,spawnZ+x*sin+z*cos];
    if(entry.dist<.06){const eddy=.22*Math.sin(u*Math.PI);x+=eddy*Math.cos(u*6.28);z+=eddy*Math.sin(u*6.28);}
    for(let k=0;k<7;k++) {
      const beforeX=x,beforeZ=z;
      const b=boundaryAt(arena,x,z);
      if(b.distance<.10){x+=b.nx*(.10-b.distance);z+=b.nz*(.10-b.distance);}
      for(const [index,o] of arena.obstacles.entries()){
        const dz=Math.abs(z-o.z),reach=o.radius+.18;
        // Choose one side from the source for the whole crossing. A padded
        // circular detour keeps even interpolated segments out of the post.
        // The soft outer shoulder prevents a snap near the tangency.
        if(dz<reach+.25){
          const side=sides[index];
          const offset=Math.max(Math.sqrt(Math.max(0,reach*reach-dz*dz)),.24*smooth((reach+.25-dz)/.38));
          x=o.x+side*Math.max(offset,side*(x-o.x));
        }
      }
      if(Math.hypot(x-beforeX,z-beforeZ)<1e-8)break;
    }
    let clearance=boundaryAt(arena,x,z).distance;
    for(const o of arena.obstacles)clearance=Math.min(clearance,Math.hypot(x-o.x,z-o.z)-o.radius);
    route.push({x,z,clearance:Math.max(.015,clearance)});
  }
  return route;
}
function sampleRoute(route,u) {
  const index=clamp(u)*routeSteps,i=Math.min(routeSteps-1,Math.floor(index)),t=index-i,a=route[i],b=route[i+1];
  return [THREE.MathUtils.lerp(a.x,b.x,t),THREE.MathUtils.lerp(a.z,b.z,t),Math.min(a.clearance,b.clearance)];
}

const quadVertex=`varying vec2 vUV;void main(){vUV=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const vortexFragment=`
  varying vec2 vUV;
  uniform float age;uniform float spin;uniform float danger;uniform float opening;uniform float quiet;
  void main(){
    vec2 p=(vUV-.5)*2.46;float r=length(p);float a=atan(p.y,p.x);
    float breath=.5+.5*sin(age*4.3);
    float twist=a+7.7*r-spin;
    float lobe=pow(.5+.5*sin(twist*3.0+.24*sin(a*2.0+age)),4.0);
    float narrow=pow(.5+.5*sin(a*5.0+7.4*r-age*2.1*quiet),10.0);
    float rim=exp(-pow(abs((r-.984)/.032),2.));
    float wide=exp(-pow(abs((r-.98)/.105),2.));
    float inner=exp(-pow(abs((r-.76)/.19),2.));
    float inside=1.-smoothstep(.97,1.002,r);
    float edgeFade=1.-smoothstep(1.04,1.19,r);
    vec3 warm=mix(vec3(.94,.27,.12),vec3(1.,.86,.34),clamp(lobe+.45*narrow,0.,1.));
    float spiral=exp(-pow(abs((r-.61)/.34),2.))*lobe;
    float warningAlpha=danger*edgeFade*(wide*(.18+.65*lobe)+spiral*.76+rim*(.27+.18*breath));
    vec3 candy=mix(vec3(.26,.06,.75),vec3(1.,.15,.84),.5+.5*sin(a*2.+4.*r-spin));
    vec3 hole=mix(vec3(.004,.003,.022),vec3(.09,.015,.23),smoothstep(.32,.89,r));
    hole+=candy*(wide*.77+inner*lobe*.85+narrow*wide*.28)+vec3(1.,.77,.99)*rim*(.38+.23*lobe);
    float darkAlpha=clamp(inside*.995+wide*.7+inner*lobe*.28,0.,1.)*edgeFade;
    float alpha=mix(warningAlpha,darkAlpha,opening);
    if(alpha<.005)discard;
    gl_FragColor=vec4(mix(warm,hole,opening),alpha);
    #include <colorspace_fragment>
  }`;

const ribbonVertex=`attribute vec3 pigment;attribute float opacity;varying vec3 vPigment;varying float vOpacity;varying vec2 vUV;
void main(){vPigment=pigment;vOpacity=opacity;vUV=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const ribbonFragment=`varying vec3 vPigment;varying float vOpacity;varying vec2 vUV;
void main(){float edge=abs(vUV.x*2.-1.);float cover=1.-smoothstep(.69,1.,edge);
float ridge=exp(-pow(abs((vUV.x-.25)/.105),2.));float wet=exp(-pow(abs((edge-.75)/.08),2.));
float shimmer=.67+.33*sin(vUV.y*22.);vec3 c=vPigment*(.54+.46*(1.-edge))+vec3(.85,.89,1.)*(ridge*.37+wet*.19)*shimmer;
gl_FragColor=vec4(c,cover*vOpacity);#include <colorspace_fragment>
}`.replace(';#include',';\n#include');

export class LossVortex {
  constructor(scene) {
    this.scene=scene;this.age=0;this.danger=0;this.time=0;this.spin=0;this.active=false;this.complete=false;
    this.reduced=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.disk=new THREE.Mesh(new THREE.PlaneGeometry(2.46,2.46),new THREE.ShaderMaterial({
      vertexShader:quadVertex,fragmentShader:vortexFragment,transparent:true,depthWrite:false,toneMapped:false,
      uniforms:{age:{value:0},spin:{value:0},danger:{value:0},opening:{value:0},quiet:{value:this.reduced?.25:1}}}));
    this.disk.rotation.x=-Math.PI/2;this.disk.renderOrder=1;scene.add(this.disk);
    this.liquidMaterial=new THREE.ShaderMaterial({vertexShader:ribbonVertex,fragmentShader:ribbonFragment,transparent:true,
      depthWrite:false,toneMapped:false,side:THREE.DoubleSide});
    this.capacity=0;this.liquid=null;this.droplets=null;
    this.dropletGeometry=new THREE.SphereGeometry(1,8,6);
    this.dropletMaterial=new THREE.MeshBasicMaterial({color:'#fff',transparent:true,opacity:.87,depthWrite:false});
    this.dummy=new THREE.Object3D();this.tint=new THREE.Color();
    this.reserve(96);this.clear();
  }
  reserve(count) {
    if(count<=this.capacity)return;
    if(this.liquid){this.scene.remove(this.liquid,this.droplets);this.liquid.geometry.dispose();this.droplets.dispose();}
    this.capacity=count;
    const n=count*(segments+1)*2,g=new THREE.BufferGeometry();
    for(const [name,size] of [['position',3],['pigment',3],['opacity',1],['uv',2]])g.setAttribute(name,new THREE.BufferAttribute(new Float32Array(n*size),size).setUsage(THREE.DynamicDrawUsage));
    const indices=[];
    for(let i=0;i<count;i++)for(let j=0;j<segments;j++){const k=(i*(segments+1)+j)*2;indices.push(k,k+1,k+2,k+1,k+3,k+2);}
    g.setIndex(indices);g.setDrawRange(0,0);
    this.liquid=new THREE.Mesh(g,this.liquidMaterial);this.liquid.renderOrder=3;this.liquid.frustumCulled=false;
    this.droplets=new THREE.InstancedMesh(this.dropletGeometry,this.dropletMaterial,count*3);this.droplets.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.droplets.frustumCulled=false;this.droplets.renderOrder=4;this.droplets.count=0;
    this.scene.add(this.liquid,this.droplets);
  }
  setShaped(enabled) {
    for(const material of [this.disk.material,this.liquidMaterial,this.dropletMaterial]){
      material.stencilWrite=enabled;material.stencilRef=1;material.stencilFunc=THREE.EqualStencilFunc;material.stencilWriteMask=0;
    }
  }
  zone(game,dt) {
    this.danger+=(visualDanger(game)-this.danger)*(1-Math.exp(-dt*7));
    if(this.danger<.002)this.danger=0;
    this.time+=dt*(this.complete?.12:1);
    this.spin=(this.spin+dt*(this.complete?.2:1)*(1.15+1.4*this.danger)*(this.reduced?.25:1))%(Math.PI*2);
    this.disk.position.set(0,.034,game.settings.spawnZ);this.disk.scale.setScalar(game.settings.spawnZoneRadius);
    const u=this.disk.material.uniforms;
    u.age.value=this.time;u.spin.value=this.spin;u.danger.value=this.danger;u.opening.value=this.active?smooth(this.age/.22):0;
  }
  begin(game,meshes) {
    this.active=true;this.complete=false;this.age=0;this.spawnZ=game.settings.spawnZ;
    this.entries=drainSchedule(game.balls,this.spawnZ).map(e=>{const mesh=meshes.get(e.id),color=evolution(e.value);
      return {...e,mesh,scale:mesh?.root.scale.clone(),height:mesh?.root.position.y??0,shadow:mesh?.shadow.scale.clone(),glow:mesh?.caustic.material.opacity??0,tint:new THREE.Color(color.color).lerp(new THREE.Color(color.light),.26),
        route:drainRoute(e,game.settings.arena??getArena('classic'),this.spawnZ,game.settings.spawnZoneRadius,this.reduced?.25:1)};
    });
    this.reserve(this.entries.length);this.liquid.visible=true;this.droplets.visible=true;
  }
  update(dt) {
    if(!this.active||this.complete)return;
    this.age=Math.min(lossDuration,this.age+dt*(this.reduced?3.5:1));
    const g=this.liquid.geometry,{position,pigment,opacity,uv}=g.attributes;
    let count=0,drops=0;
    for(const e of this.entries) {
      const p=drainPose(e,this.age),mesh=e.mesh;
      if(mesh&&e.scale){
        const spread=(1+.36*p.melt)*p.bodyScale,vertical=(1-.93*p.melt)*p.bodyScale;
        mesh.root.visible=p.bodyScale>.025;mesh.root.scale.set(e.scale.x*spread,e.scale.y*vertical,e.scale.z*spread);
        mesh.root.position.y=e.height*vertical;
        mesh.shadow.scale.copy(e.shadow).multiplyScalar(Math.max(.0001,p.bodyScale));mesh.caustic.material.opacity=e.glow*p.bodyScale;
      }
      if(p.t<=.04||p.t>=1||p.head<=p.tail+.002)continue;
      const width=e.radius*(.45+.32*p.melt)*p.remaining;
      // The body over the dead center liquefies straight into the opening.
      // Its very short eddy only needs droplets, not a wide reversing ribbon.
      if(e.dist>.18) {
        for(let j=0;j<=segments;j++){
          const f=j/segments,u=THREE.MathUtils.lerp(p.tail,p.head,f);
          const [x,z,clearance]=sampleRoute(e.route,u);
          const [nx,nz]=sampleRoute(e.route,u+.006);
          const [px,pz]=sampleRoute(e.route,u-.006);
          const norm=Math.hypot(nx-px,nz-pz)||1;
          const w=Math.min(clearance*.83,width*(.72+.28*Math.sin(f*12+e.id))*(.12+.85*Math.pow(1-u,.62))*Math.pow(Math.sin(Math.PI*f),.25));
          // Wet tapered sides. As the liquid enters the black core it thins and disappears.
          const alpha=(.78+.18*p.melt)*smooth(f/.08)*smooth((1-f)/.07)*smooth((1-u)/.11);
          for(let side=0;side<2;side++){
            const k=(count*(segments+1)+j)*2+side,offset=(side?1:-1)*w;
            position.setXYZ(k,x+(nz-pz)*offset/norm,.044+.035*Math.sin(Math.PI*f)*(1-u),z-(nx-px)*offset/norm);
            pigment.setXYZ(k,e.tint.r,e.tint.g,e.tint.b);opacity.setX(k,alpha);uv.setXY(k,side,u);
          }
        }
        count++;
      }
      if(!this.reduced)for(let k=0;k<3;k++){
        const u=p.head-(p.head-p.tail)*(.15+k*.29);
        const [cx,cz,clearance]=sampleRoute(e.route,u),offset=Math.min(clearance*.35,e.radius*.18)*Math.sin(k*2.7+p.t*8);
        const x=cx+offset,z=cz+offset*.5;
        const radius=e.radius*(.085+.035*k)*(1-u)*p.remaining;
        this.dummy.position.set(x,.055+radius*(.6+.7*Math.sin((p.t+k)*7)**2),z);
        this.dummy.scale.set(radius*1.35,radius*.7,radius);this.dummy.updateMatrix();
        this.droplets.setMatrixAt(drops,this.dummy.matrix);this.droplets.setColorAt(drops++,e.tint);
      }
    }
    for(const a of [position,pigment,opacity,uv])a.needsUpdate=true;
    g.setDrawRange(0,count*segments*6);this.droplets.count=drops;this.droplets.instanceMatrix.needsUpdate=true;
    if(this.droplets.instanceColor)this.droplets.instanceColor.needsUpdate=true;
    if(this.age>=lossDuration){this.complete=true;this.liquid.visible=false;this.droplets.visible=false;}
  }
  clear() {
    this.age=0;this.time=0;this.spin=0;this.danger=0;this.active=false;this.complete=false;this.entries=[];
    this.disk.material.uniforms.opening.value=0;this.disk.material.uniforms.danger.value=0;
    this.liquid.geometry.setDrawRange(0,0);this.liquid.visible=false;this.droplets.count=0;this.droplets.visible=false;
  }
}
