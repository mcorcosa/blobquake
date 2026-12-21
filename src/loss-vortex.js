import * as THREE from 'three';
import {evolution} from './roster.js';
import {boundaryAt,getArena} from './arenas.js';

export const lossDuration=2.86;
const clamp=n=>Math.max(0,Math.min(1,n));
const smooth=n=>{n=clamp(n);return n*n*(3-2*n);};
const segments=23,radialSegments=12;
export const tubeIndexCount=segments*radialSegments*6;
const ringStride=radialSegments+1;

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
  return sorted.map((ball,index)=>{
    const rank=index/Math.max(1,sorted.length-1);
    return {id:ball.id,x:ball.x,z:ball.z,radius:ball.radius,value:ball.value,
      start:.10+.94*rank,duration:1.36+.10*rank,dist:Math.hypot(ball.x,ball.z-spawnZ),angle:Math.atan2(ball.z-spawnZ,ball.x)};
  });
}

// First a startled beat, then the actual creature leads a flowing gel tail.
// Its body contracts into the stream and the final length is drawn under the lip.
export function drainPose(entry,age) {
  const t=clamp((age-entry.start)/entry.duration);
  const melt=smooth((t-.08)/.54);
  const head=smooth((t-.10)/.70);
  const maxTrail=(.90+entry.radius*1.7+.70*smooth((t-.35)/.32))/Math.max(1,entry.dist);
  return {t,melt,head,tail:Math.max(smooth((t-.31)/.66),head-Math.min(.45,maxTrail)),
    bodyScale:1-smooth((t-.39)/.42),remaining:1-smooth((t-.88)/.12),
    startled:Math.sin(Math.PI*clamp(t/.13))};
}

const routeSteps=80;
// Each side has its own inlet around the well. Use a shallow curved approach
// first, followed by a tightening orbit; avoid a single converging center lane.
// Project exceptional points around scooped rails and solid posts once at loss.
export function drainRoute(entry,arena,spawnZ,zoneRadius,rotationScale=1) {
  const route=[],raw=[];
  const angle=entry.angle??Math.atan2(entry.z-spawnZ,entry.x);
  const seed=((entry.id??Math.round((entry.x+4)*13+(entry.z+7)*19))*2.399963)%(Math.PI*2);
  const side=Math.abs(entry.x)>.16?Math.sign(entry.x):Math.cos(seed)>=0?1:-1;
  const far=entry.dist>zoneRadius*1.12;
  const inletAngle=entry.z<spawnZ-zoneRadius*.4?-Math.PI/2+side*(.66+.23*Math.sin(seed)):angle+side*.18;
  const inletRadius=zoneRadius*.88;
  const ix=Math.cos(inletAngle)*inletRadius,iz=spawnZ+Math.sin(inletAngle)*inletRadius;
  const curl=side*rotationScale*(1.34+.20*Math.sin(seed));
  const vx=-.88*Math.cos(inletAngle)-curl*Math.sin(inletAngle),vz=-.88*Math.sin(inletAngle)+curl*Math.cos(inletAngle);
  const vLength=Math.hypot(vx,vz)||1,control=Math.min(.94,entry.dist*.17);
  const c2x=ix-vx/vLength*control,c2z=iz-vz/vLength*control;
  const c1x=THREE.MathUtils.lerp(entry.x,ix,.34)+side*Math.min(.30,entry.dist*.04),c1z=THREE.MathUtils.lerp(entry.z,iz,.34);
  const narrow=['hourglass','butterfly','infinity'].includes(arena.id);
  for(let i=0;i<=routeSteps;i++) {
    const u=i/routeSteps;
    let x,z;
    if(far&&u<.68) {
      const t=u/.68,s=1-t;
      x=s**3*entry.x+3*s*s*t*c1x+3*s*t*t*c2x+t**3*ix;
      z=s**3*entry.z+3*s*s*t*c1z+3*s*t*t*c2z+t**3*iz;
      // Recenter only through a concave waist, then release smoothly toward
      // the separate inlets so projection cannot jump between scalloped rails.
      if(narrow)x*=1-.56*(1-smooth((Math.abs(z)-.80)/2.2))*smooth(t/.16)*smooth((1-t)/.12);
    } else {
      const q=far?(u-.68)/.32:u;
      const r=(far?inletRadius:entry.dist)*(1-q)**.88;
      const a=(far?inletAngle:angle)+curl*q;
      x=Math.cos(a)*r;z=spawnZ+Math.sin(a)*r;
      if(entry.dist<.06){const eddy=.17*Math.sin(q*Math.PI);x+=eddy*Math.cos(q*6.28);z+=eddy*Math.sin(q*6.28);}
    }
    raw.push({x,z});
  }
  const sides=arena.obstacles.map(o=>{
    const nearest=raw.reduce((a,b)=>Math.abs(a.z-o.z)<Math.abs(b.z-o.z)?a:b);
    const approach=Math.abs(entry.z-o.z)<o.radius+.5?entry.x:nearest.x;
    return approach>=o.x?1:-1;
  });
  for(const point of raw) {
    let {x,z}=point;
    // Ease toward the chosen side before reaching a post's tangency. The
    // narrow hard projection below only handles its innermost clearance.
    for(const [index,o] of arena.obstacles.entries()) {
      const reach=o.radius+.18,dz=Math.abs(z-o.z),side=sides[index];
      if(dz>reach&&dz<reach+.72) {
        const target=o.x+side*Math.max(.17,side*(x-o.x));
        x=THREE.MathUtils.lerp(x,target,smooth((reach+.72-dz)/.72));
      }
    }
    for(let k=0;k<7;k++) {
      const beforeX=x,beforeZ=z;
      const b=boundaryAt(arena,x,z);
      if(b.distance<.10){x+=b.nx*(.10-b.distance);z+=b.nz*(.10-b.distance);}
      for(const [index,o] of arena.obstacles.entries()){
        const dz=Math.abs(z-o.z),reach=o.radius+.18;
        // Choose one side from the source for the whole crossing. A padded
        // circular detour keeps even interpolated segments out of the post.
        // The soft outer shoulder prevents a snap near the tangency.
        if(dz<=reach){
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
  uniform float age;uniform float spin;uniform float danger;uniform float opening;uniform float quiet;uniform float iris;uniform float finale;
  void main(){
    vec2 p=(vUV-.5)*2.46;float r=length(p);float a=atan(p.y,p.x);
    float breath=.5+.5*sin(age*4.3);
    float twist=a+7.7*r-spin;
    float lobe=pow(.5+.5*sin(twist*3.0+.24*sin(a*2.0+age)),4.0);
    float narrow=pow(.5+.5*sin(a*5.0+7.4*r-age*2.1*quiet),10.0);
    float rim=exp(-pow(abs((r-.984)/.032),2.));
    float wide=exp(-pow(abs((r-.98)/.105),2.));
    float edgeFade=1.-smoothstep(1.04,1.19,r);
    vec3 warm=mix(vec3(.94,.27,.12),vec3(1.,.86,.34),clamp(lobe+.45*narrow,0.,1.));
    float spiral=exp(-pow(abs((r-.61)/.34),2.))*lobe;
    float warningAlpha=danger*edgeFade*(wide*(.18+.65*lobe)+spiral*.76+rim*(.27+.18*breath));
    // The intake is a dark recessed well, with an asymmetric shaded bevel,
    // sharp hot catches on the lip and fine curved wisps orbiting into depth.
    float h=r/max(.018,iris);
    float rimR=.985+.005*sin(a*7.+spin*.40);
    float lip=exp(-pow(abs((h-rimR)/.022),2.));
    float reflection=exp(-pow(abs((h-rimR)/.105),2.));
    float bevel=exp(-pow(abs((h-.884)/.095),2.));
    float lightSide=.42+.58*pow(.5+.5*cos(a-.95),2.);
    float curl=a*3.+8.9*log(max(.15,h))-spin*1.42+.26*sin(a*5.);
    float thread=pow(.5+.5*sin(curl),15.)*(.60+.40*sin(a*7.+h*20.-spin)*sin(a*7.+h*20.-spin));
    float fine=pow(.5+.5*cos(a*5.+11.8*log(max(.17,h))-spin*1.72),17.);
    float inward=smoothstep(.22,.38,h)*(1.-smoothstep(.93,.99,h));
    float glint=pow(.5+.5*cos(a*5.-spin*.75),20.)*lip;
    vec3 violet=vec3(.32,.025,.75),pink=vec3(1.,.082,.55);
    vec3 candy=mix(violet,pink,clamp(.42+.45*sin(a+1.6*log(max(.18,h))-spin*.7),0.,1.));
    vec3 hole=mix(vec3(.002,.001,.012),vec3(.046,.008,.085),smoothstep(.35,.91,h));
    hole+=candy*(bevel*.23*lightSide+thread*inward*(.17+.28*h)+reflection*.35*lightSide);
    hole+=vec3(.75,.11,1.)*fine*inward*.34+vec3(1.,.36,.74)*lip*(.28+.67*lightSide)+vec3(1.,.91,.96)*glint*.93;
    float darkAlpha=(1.-smoothstep(.975,1.005,h))*.998+reflection*.42+lip*.62;
    darkAlpha=clamp(darkAlpha,0.,1.)*smoothstep(.00,.09,iris);
    // The final drop closes the iris and sends one small fading surface ripple.
    float plop=exp(-pow(abs((r-.055-.73*finale)/.043),2.))*sin(3.14159*finale)*.76;
    float pin=exp(-pow(abs(r/.07),2.))*sin(3.14159*finale)*.35;
    float alpha=mix(warningAlpha,darkAlpha,opening)+plop+pin;
    if(alpha<.005)discard;
    gl_FragColor=vec4(mix(mix(warm,hole,opening),vec3(.96,.43,1.),clamp(plop+pin,0.,1.)),min(1.,alpha));
    #include <colorspace_fragment>
  }`;

const tubeVertex=`attribute vec3 pigment;attribute float opacity;varying vec3 vPigment;varying float vOpacity;varying vec3 vNormal;varying vec3 vPosition;
void main(){vPigment=pigment;vOpacity=opacity;vNormal=normalize(mat3(modelMatrix)*normal);vec4 world=modelMatrix*vec4(position,1.);vPosition=world.xyz;gl_Position=projectionMatrix*viewMatrix*world;}`;
const tubeFragment=`varying vec3 vPigment;varying float vOpacity;varying vec3 vNormal;varying vec3 vPosition;
void main(){
  vec3 n=normalize(vNormal);vec3 view=normalize(cameraPosition-vPosition);
  vec3 key=normalize(vec3(-.6,.9,-.35));vec3 fill=normalize(vec3(.62,.54,.27));
  float facing=max(0.,dot(n,view));float light=.43+.53*max(0.,dot(n,key))+.20*max(0.,dot(n,fill));
  float spec=pow(max(0.,dot(n,normalize(key+view))),34.);
  float second=pow(max(0.,dot(n,normalize(fill+view))),15.);
  float rim=pow(1.-facing,3.);
  vec3 gel=vPigment*light+vec3(.22,.12,.32)*rim*.31;
  gel+=vec3(1.,.96,.97)*(spec*.86+second*.32)+vPigment*rim*.24;
  if(vOpacity<.025)discard;
  gl_FragColor=vec4(gel,vOpacity*(.79+.21*facing));
  #include <colorspace_fragment>
}`;
const shadowVertex=`attribute float opacity;varying float vShadow;void main(){vShadow=opacity*pow(max(0.,normal.y),.65);vec3 p=position;p.y=.019;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`;
const shadowFragment=`varying float vShadow;void main(){gl_FragColor=vec4(.008,.018,.028,vShadow*.20);}`;

export class LossVortex {
  constructor(scene) {
    this.scene=scene;this.age=0;this.danger=0;this.time=0;this.spin=0;this.active=false;this.complete=false;
    this.reduced=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.disk=new THREE.Mesh(new THREE.PlaneGeometry(2.46,2.46),new THREE.ShaderMaterial({
      vertexShader:quadVertex,fragmentShader:vortexFragment,transparent:true,depthWrite:false,toneMapped:false,
      uniforms:{age:{value:0},spin:{value:0},danger:{value:0},opening:{value:0},iris:{value:0},finale:{value:0},quiet:{value:this.reduced?.25:1}}}));
    this.disk.rotation.x=-Math.PI/2;this.disk.renderOrder=1;scene.add(this.disk);
    this.liquidMaterial=new THREE.ShaderMaterial({vertexShader:tubeVertex,fragmentShader:tubeFragment,transparent:true,
      depthWrite:true,toneMapped:false});
    this.shadowMaterial=new THREE.ShaderMaterial({vertexShader:shadowVertex,fragmentShader:shadowFragment,transparent:true,depthWrite:false,toneMapped:false});
    this.capacity=0;this.liquid=null;this.droplets=null;
    this.dropletGeometry=new THREE.SphereGeometry(1,12,8);
    this.dropletMaterial=new THREE.MeshPhysicalMaterial({color:'#fff',roughness:.18,metalness:.02,clearcoat:1,clearcoatRoughness:.12});
    this.dummy=new THREE.Object3D();this.inverseYaw=new THREE.Quaternion();this.up=new THREE.Vector3(0,1,0);
    this.reserve(96);this.clear();
  }
  reserve(count) {
    if(count<=this.capacity)return;
    if(this.liquid){this.scene.remove(this.liquid,this.shadow,this.droplets);this.liquid.geometry.dispose();this.droplets.dispose();}
    this.capacity=count;
    const n=count*(segments+1)*ringStride,g=new THREE.BufferGeometry();
    for(const [name,size] of [['position',3],['normal',3],['pigment',3],['opacity',1]])g.setAttribute(name,new THREE.BufferAttribute(new Float32Array(n*size),size).setUsage(THREE.DynamicDrawUsage));
    const indices=[];
    for(let i=0;i<count;i++)for(let j=0;j<segments;j++)for(let side=0;side<radialSegments;side++){
      const k=(i*(segments+1)+j)*ringStride+side,next=k+ringStride;indices.push(k,k+1,next,k+1,next+1,next);
    }
    g.setIndex(indices);g.setDrawRange(0,0);
    this.liquid=new THREE.Mesh(g,this.liquidMaterial);this.liquid.renderOrder=3;this.liquid.frustumCulled=false;
    this.shadow=new THREE.Mesh(g,this.shadowMaterial);this.shadow.renderOrder=0;this.shadow.frustumCulled=false;
    this.droplets=new THREE.InstancedMesh(this.dropletGeometry,this.dropletMaterial,count*3+1);this.droplets.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.droplets.frustumCulled=false;this.droplets.renderOrder=4;this.droplets.count=0;
    this.scene.add(this.shadow,this.liquid,this.droplets);
  }
  setShaped(enabled) {
    for(const material of [this.disk.material,this.liquidMaterial,this.shadowMaterial,this.dropletMaterial]){
      material.stencilWrite=enabled;material.stencilRef=1;material.stencilFunc=THREE.EqualStencilFunc;material.stencilWriteMask=0;
    }
  }
  zone(game,dt) {
    this.danger+=(visualDanger(game)-this.danger)*(1-Math.exp(-dt*7));
    if(this.danger<.002)this.danger=0;
    this.time+=dt*(this.complete?.12:1);
    // All filament phase coefficients have hundredth precision, so a common
    // 100-turn period keeps the angle bounded without snapping a slower wisp.
    this.spin=(this.spin+dt*(this.active?2.45:1.15+1.4*this.danger)*(this.reduced?.25:1))%(Math.PI*200);
    this.disk.position.set(0,.034,game.settings.spawnZ);this.disk.scale.setScalar(game.settings.spawnZoneRadius);
    const u=this.disk.material.uniforms;
    const closing=smooth((this.age-2.53)/.30);
    u.age.value=this.time;u.spin.value=this.spin;u.danger.value=this.danger;u.opening.value=this.active?smooth(this.age/.17):0;
    u.iris.value=this.active?smooth(this.age/.27)*(1-closing):0;u.finale.value=this.active?clamp((this.age-2.53)/.33):0;
  }
  begin(game,meshes) {
    this.active=true;this.complete=false;this.age=0;this.spawnZ=game.settings.spawnZ;
    this.entries=drainSchedule(game.balls,this.spawnZ).map(e=>{const mesh=meshes.get(e.id),color=evolution(e.value);
      return {...e,mesh,scale:mesh?.root.scale.clone(),height:mesh?.root.position.y??0,shadow:mesh?.shadow.scale.clone(),glow:mesh?.caustic.material.opacity??0,
        orientation:mesh?.rolling?.quaternion.clone(),tint:new THREE.Color(color.color).lerp(new THREE.Color(color.light),.22),
        route:drainRoute(e,game.settings.arena??getArena('classic'),this.spawnZ,game.settings.spawnZoneRadius,this.reduced?.25:1)};
    });
    this.reserve(this.entries.length);this.liquid.visible=true;this.shadow.visible=true;this.droplets.visible=true;
  }
  updateBody(e,p) {
    const mesh=e.mesh;if(!mesh||!e.scale)return;
    const [x,z,clearance]=sampleRoute(e.route,p.head);
    const [aheadX,aheadZ]=sampleRoute(e.route,p.head+.008),[backX,backZ]=sampleRoute(e.route,p.head-.008);
    const yaw=Math.atan2(aheadX-backX,aheadZ-backZ);
    const core=e.dist<.18;
    const mass=p.bodyScale*(core?1-smooth((p.t-.10)/.51):1);
    const along=1+.66*p.melt+.10*p.startled;
    const cross=1-.30*p.melt+.11*p.startled;
    const vertical=1-.54*p.melt-.16*p.startled;
    const fit=Math.min(1,clearance/(e.radius*mass*Math.max(along,cross)+.001));
    const size=mass*fit;
    const sink=core?smooth((p.t-.25)/.38):smooth((p.head-.87)/.13);
    mesh.root.visible=size>.022;
    mesh.root.position.set(x,e.height*vertical*size-sink*.15,z);
    mesh.root.rotation.y=yaw;
    mesh.root.scale.set(e.scale.x*cross*size,e.scale.y*vertical*size,e.scale.z*along*size);
    if(mesh.uniforms?.faceDissolve)mesh.uniforms.faceDissolve.value=smooth((p.t-.24)/.28);
    // Keep the actual rolling face's world orientation during the initial
    // tug while orienting the elastic outer body along the suction path.
    if(e.orientation)mesh.rolling.quaternion.copy(e.orientation).premultiply(this.inverseYaw.setFromAxisAngle(this.up,-yaw));
    mesh.shadow.scale.copy(e.shadow).multiplyScalar(Math.max(.0001,size));
    mesh.shadow.position?.set(x+.12*e.radius,.014,z+.13*e.radius);
    mesh.caustic.position?.set(x,.016,z);
    mesh.caustic.material.opacity=e.glow*size*(1-sink);
  }
  writeTube(e,p,index,attributes) {
    const {position,normal,pigment,opacity}=attributes;
    const baseWidth=e.radius*(.36+.13*p.melt)*p.remaining;
    const capLength=THREE.MathUtils.clamp(baseWidth/(Math.max(.15,e.dist)*(p.head-p.tail)+.001),.065,.16);
    const offset=index*(segments+1)*ringStride;
    for(let j=0;j<=segments;j++) {
      const f=j/segments,u=THREE.MathUtils.lerp(p.tail,p.head,f);
      const [x,z,clearance]=sampleRoute(e.route,u);
      const [nx,nz]=sampleRoute(e.route,u+.008),[px,pz]=sampleRoute(e.route,u-.008);
      const length=Math.hypot(nx-px,nz-pz)||1,tx=(nx-px)/length,tz=(nz-pz)/length;
      const taper=Math.sqrt(Math.max(0,Math.min(1,f/capLength,(1-f)/capLength)));
      const bulge=.87+.13*Math.sin(u*29-p.t*21+e.id*.8);
      const shrink=1-.63*smooth((u-.72)/.28);
      // The trailing tip peels away as a narrow thinning filament, with mass
      // collecting toward the head rather than a constant cylindrical stem.
      const profile=.10+.90*f**1.25;
      const bend=Math.min(clearance*.15,e.radius*.15)*Math.sin(Math.PI*f)*Math.sin(f*4.6+e.id*.73-p.t*6);
      const width=Math.max(.001,Math.min(Math.max(0,clearance-Math.abs(bend))*.70,baseWidth*bulge*taper*shrink*profile));
      const height=width*(.72+.10*Math.sin(u*13-p.t*9));
      const sink=smooth((u-.93)/.07);
      const centerY=.026+height-sink*(height+.11);
      const alpha=(.78+.12*p.melt)*p.remaining*(1-.96*sink)*(.27+.73*smooth(f/.80));
      const capNormal=f<capLength?-(1-f/capLength):f>1-capLength?(f-1+capLength)/capLength:0;
      for(let side=0;side<=radialSegments;side++) {
        const k=offset+j*ringStride+side,angle=side/radialSegments*Math.PI*2;
        const c=Math.cos(angle),s=Math.sin(angle);
        position.setXYZ(k,x+tz*(c*width+bend),centerY+s*height,z-tx*(c*width+bend));
        let ax=tz*c+tx*capNormal,ay=s*width/Math.max(.001,height),az=-tx*c+tz*capNormal;
        const n=Math.hypot(ax,ay,az)||1;normal.setXYZ(k,ax/n,ay/n,az/n);
        pigment.setXYZ(k,e.tint.r,e.tint.g,e.tint.b);opacity.setX(k,alpha);
      }
    }
  }
  addDrop(index,color,x,y,z,radius,stretch=1) {
    this.dummy.position.set(x,y,z);this.dummy.scale.set(radius*stretch,radius*.84,radius);
    this.dummy.updateMatrix();this.droplets.setMatrixAt(index,this.dummy.matrix);this.droplets.setColorAt(index,color);
  }
  update(dt) {
    if(!this.active||this.complete)return;
    this.age=Math.min(lossDuration,this.age+dt*(this.reduced?3.5:1));
    const g=this.liquid.geometry;
    let count=0,drops=0;
    for(const e of this.entries) {
      if(this.age<e.start||e.done)continue;
      const p=drainPose(e,this.age);
      this.updateBody(e,p);
      if(p.t>=1){e.done=true;continue;}
      if(p.t<=.08||p.head<=p.tail+.003)continue;
      // Join inside the trailing half of the head rather than drawing over
      // the face. The overlap contracts away as the creature liquefies.
      const join=Math.min(.09,.59*e.radius*p.bodyScale/Math.max(1,e.dist));
      const tube={...p,head:Math.max(p.tail,p.head-join)};
      if(e.dist>.18&&tube.head>tube.tail+.003)this.writeTube(e,tube,count++,g.attributes);
      if(!this.reduced)for(let k=0;k<3;k++){
        const u=k===0?Math.max(0,tube.tail-Math.min(.018,(tube.head-tube.tail)*.12)):THREE.MathUtils.lerp(tube.tail,p.head,.30+.27*k);
        const [cx,cz,clearance]=sampleRoute(e.route,u);
        const [nx,nz]=sampleRoute(e.route,u+.008),[px,pz]=sampleRoute(e.route,u-.008);
        const length=Math.hypot(nx-px,nz-pz)||1;
        const offset=k===0?Math.min(clearance*.10,e.radius*.06)*Math.sin(p.t*9+e.id):Math.min(clearance*.35,e.radius*.36)*Math.sin(k*2.7+p.t*8+e.id);
        const x=cx+(nz-pz)*offset/length,z=cz-(nx-px)*offset/length;
        const sink=smooth((u-.91)/.09),radius=Math.min(clearance*.35,e.radius*(k===0?.075:.105+.035*k))*p.remaining*(1-sink);
        const bob=.045+radius*(.8+.65*Math.sin((p.t+k)*7)**2)-sink*.10;
        this.addDrop(drops++,e.tint,x,bob,z,radius,1.22);
      }
    }
    if(!this.reduced&&this.age>=2.48&&this.age<2.66&&this.entries.length){
      const f=clamp((this.age-2.48)/.18),r=.10*Math.sin(Math.PI*f),last=this.entries.at(-1);
      this.addDrop(drops++,last.tint,.09*(1-f),.05+.14*Math.sin(Math.PI*f),this.spawnZ-.08*(1-f),r,1.09);
    }
    const used=count*(segments+1)*ringStride;
    if(used)for(const a of Object.values(g.attributes)){
      a.clearUpdateRanges();a.addUpdateRange(0,used*a.itemSize);a.needsUpdate=true;
    }
    g.setDrawRange(0,count*tubeIndexCount);this.droplets.count=drops;this.droplets.instanceMatrix.needsUpdate=true;
    if(this.droplets.instanceColor)this.droplets.instanceColor.needsUpdate=true;
    if(this.age>=lossDuration){this.complete=true;this.liquid.visible=false;this.shadow.visible=false;this.droplets.visible=false;}
  }
  clear() {
    this.age=0;this.time=0;this.spin=0;this.danger=0;this.active=false;this.complete=false;this.entries=[];
    this.disk.material.uniforms.opening.value=0;this.disk.material.uniforms.danger.value=0;this.disk.material.uniforms.iris.value=0;this.disk.material.uniforms.finale.value=0;
    this.liquid.geometry.setDrawRange(0,0);this.liquid.visible=false;this.shadow.visible=false;this.droplets.count=0;this.droplets.visible=false;
  }
}
