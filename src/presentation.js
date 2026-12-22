import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { config, radiusFor, fullCharge } from './game.js';
import { createStyleGauge } from './style-gauge.js';
import { fitTwinElbows,largerDialHeadroom } from './twin-elbows.js';
import { createWildTransfer } from './wild-transfer.js';
import { visualReward, layoutMergeAwards, mergeLightProfile } from './feedback.js';
import { evolution, maxEvolution } from './roster.js';
import { createBlobMesh, disposeBlobMesh, updateBlobFace, uprightOrientation, blobLighting, likelyBlobSkins, prepareBlobSkin, availableBlobPreparationStage } from './blobs.js';
import { JellyEffects, newJellyMotion, newTrailState, registerJellyImpact, registerMergeRecoil, registerNearMiss, updateJellyMotion } from './jelly-motion.js';
import { updateGelUniforms } from './gel-deform.js';
import { predictShotTrace, sampleAimPath, aimDotLimit, aimDotHeight, aimPowerHue } from './aim-prediction.js';
import { createMergeAura, updateMergeAura, createMergeBurst, updateMergeBurst } from './spectacle.js';
import { getArena, fitsArena, boundaryAt } from './arenas.js';
import { HavocEffects, impactStarGeometry } from './havoc.js';
import { GroundBlobEffects } from './ground-blobs.js';
import { newLivingIdle, updateLivingIdle } from './living-idle.js';
import { newAimThreat, updateAimThreat } from './aim-threat.js';
import { LossVortex } from './loss-vortex.js';
import { ElasticCushion, createFusionBridge, fusionPose, fusionDuration, fusionBurstDelay, sweptNearMiss } from './liquid-presentation.js';
import { journeyIntake } from './journey-presentation.js';
import { Singularity, quasarBirth, quasarDuration } from './singularity.js';

const tableStyle = Object.freeze({
  surround: .64,
  tilt: THREE.MathUtils.degToRad(30),
  fov: 27,
  apronBottom: -.90,
  railTop: .31,
});

const tableWidth = config.halfWidth * 2;
const tableLength = config.halfLength * 2;
const outerWidth = tableWidth + tableStyle.surround;
const outerLength = tableLength + tableStyle.surround;
const tableShell = [
  [outerWidth - .16, .14, outerLength - .16, .07, '#160920', 0, -.83, 0, .45],
  [outerWidth - .08, .16, outerLength - .08, .08, '#331640', 0, -.71, 0],
  [outerWidth, .70, outerLength, .14, '#42194d', 0, -.39, 0, .36],
  [outerWidth - .44, .36, .05, .025, '#221331', 0, -.43, outerLength / 2],
  [outerWidth - .04, .10, outerLength - .04, .04, '#562164', 0, -.065, 0, .25],
  [tableWidth + .06, .12, tableLength + .06, .055, '#104851', 0, -.052, 0, .65],
  [1.87, .59, .13, .065, '#632c69', 0, -.38, outerLength / 2 + .04],
  [1.63, .42, .12, .06, '#1e0e2d', 0, -.37, outerLength / 2 + .08],
  ...[-1, 1].flatMap(sign => [
    [.16, .31, outerLength - .12, .07, '#421849', sign * (config.halfWidth + .24), .155, 0, .25],
    [outerWidth - .08, .31, .16, .07, '#421849', 0, .155, sign * (config.halfLength + .24), .25],
    [.57, .68, .18, .09, '#d6fa4a', sign * 2.22, -.39, outerLength / 2 + .05],
    [.95, .25, .16, .08, '#b8d820', sign * 2.04, -.58, outerLength / 2 + .04],
    ...[-1, 1].flatMap(end => [
      [.35, .50, .61, .15, '#d6fa4a', sign * (config.halfWidth + .15), .14, end * config.halfLength],
      [.54, .49, .31, .14, '#d6fa4a', sign * (config.halfWidth + .04), .14, end * (config.halfLength + .16)],
    ]),
  ]),
];

const outlinePoints = new Map();
const railProfile = [[0,.01],[0,.15],[.035,.25],[.10,.30],[.19,.29],[.25,.23],[.28,.13],[.28,-.05]];
const rimProfile = [[.238,.22],[.265,.17],[.287,.03],[.288,-.02]];
const shellOptions = {depth:.64,bevelEnabled:true,bevelThickness:.13,bevelSize:.28,bevelSegments:3,steps:1};

export function tableOutlinePoints(arena = getArena('classic')) {
  if (!outlinePoints.has(arena.id)) {
    const points = [], seen = new Set();
    const add = (geometry, transform) => {
      const vertices = geometry.attributes.position;
      for (let i=0; i<vertices.count; i++) {
        const p = transform(vertices.getX(i), vertices.getY(i), vertices.getZ(i));
        const key = p.toArray().map(n=>n.toFixed(5)).join(',');
        if (!seen.has(key)) { seen.add(key); points.push(p); }
      }
      geometry.dispose();
    };
    if (arena.id === 'classic') {
      for (const [w,h,d,corner,,x,y,z] of tableShell) {
        add(new RoundedBoxGeometry(w,h,d,3,corner),(a,b,c)=>new THREE.Vector3(a+x,b+y,c+z));
      }
    } else {
      add(new THREE.ExtrudeGeometry(outlineShape(arena),shellOptions),(x,y,z)=>new THREE.Vector3(x,z-.78,-y));
      for (const profile of [railProfile,rimProfile]) add(shapedRail(arena,profile),(x,y,z)=>new THREE.Vector3(x,y,z));
    }
    outlinePoints.set(arena.id, points);
  }
  return outlinePoints.get(arena.id);
}

// The gauge occupies part of the far-end clearance and scales with the rail.
export function gaugeAnchor(arena = getArena('classic')) {
  const z = Math.min(...arena.outline.map(p=>p.z)) - .28;
  return new THREE.Vector3(outerWidth/2, tableStyle.railTop, z);
}

// Reserve far-rail headroom in proportion to its projected width. The live
// elbow assembly uses its own rail anchors and scales to the available space.
const gaugeClearance = arena => arena.id==='classic' ? .134 : .119;

export function fitPoolCamera(camera, width, height, arena = getArena('classic')) {
  const tangent = Math.tan(THREE.MathUtils.degToRad(tableStyle.fov/2));
  const horizontalMargin = 1 - 2 * Math.min(2.5, width * .02) / width;
  const xLimit = tangent * width / height * horizontalMargin;
  const yLimit = tangent * (1 - 2 * Math.min(2.5, height * .02) / height);
  const c = Math.cos(tableStyle.tilt), s = Math.sin(tableStyle.tilt);
  let horizontal = 0, upper = -Infinity, lower = Infinity;
  for (const {x,y,z} of tableOutlinePoints(arena)) {
    const depth = y*c+z*s;
    const vertical = y*s-z*c;
    horizontal = Math.max(horizontal, depth+Math.abs(x)/xLimit);
    upper = Math.max(upper, vertical+yLimit*depth);
    lower = Math.min(lower, vertical-yLimit*depth);
  }
  const gauge = gaugeAnchor(arena);
  const gaugeHeight = 2*gauge.x*gaugeClearance(arena);
  upper = Math.max(upper, gauge.y*s-gauge.z*c+gaugeHeight+yLimit*(gauge.y*c+gauge.z*s));
  // Reserve the largest grounded body at the far rim as well as the shell.
  const radius = radiusFor(maxEvolution);
  const farCenter = gauge.z+.28+radius;
  const blobUpper = radius*s-farCenter*c+yLimit*(radius*c+farCenter*s)
    + radius*1.12*Math.hypot(1,yLimit);
  upper = Math.max(upper,blobUpper);
  // The larger pressure face and existing hanging plate share the
  // same strip; reserve only the extra projected height they need.
  const gaugeDepth=gauge.y*c+gauge.z*s, gaugeVertical=gauge.y*s-gauge.z*c;
  const projectedHeadroom=u=>{
    const distance=Math.max(horizontal,(u-lower)/(2*yLimit));
    const shift=(u+lower)/2;
    return (1-(gaugeVertical-shift)/(tangent*(distance-gaugeDepth)))*height/2;
  };
  const railScale=gauge.x*height/(tangent*(Math.max(horizontal,(upper-lower)/(2*yLimit))-gaugeDepth)*290);
  const desiredHeadroom=largerDialHeadroom(projectedHeadroom(upper),railScale,height);
  if(projectedHeadroom(upper)<desiredHeadroom) {
    let low=upper,high=upper+4;
    for(let i=0;i<16;i++) {
      const middle=(low+high)/2;
      if(projectedHeadroom(middle)<desiredHeadroom)low=middle;else high=middle;
    }
    upper=high;
  }
  const distance = Math.max(horizontal, (upper-lower)/(2*yLimit));
  const shift = (upper+lower)/2;
  camera.fov=tableStyle.fov;
  camera.zoom=1;
  camera.aspect=width/height;
  const target=new THREE.Vector3(0,s*shift,-c*shift);
  camera.position.copy(target).addScaledVector(new THREE.Vector3(0,c,s),distance);
  camera.lookAt(target);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}

export function fitPitchedZoom(camera,width,height,arena,arenaMatrix,radiusScale=1) {
  // Keep the original camera pose. Only widen the framing if a pitched shell
  // vertex would otherwise cross the normal screen margin.
  camera.zoom=1;
  camera.updateProjectionMatrix();
  const clip=new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(arenaMatrix);
  const point=new THREE.Vector3();
  let x=0,y=0;
  for (const vertex of tableOutlinePoints(arena)) {
    point.copy(vertex).applyMatrix4(clip);
    x=Math.max(x,Math.abs(point.x));
    y=Math.max(y,Math.abs(point.y));
  }
  // The far end can lift the projected upper silhouette of a large jelly
  // above the rail, especially on the narrow, rounded arenas.
  const radius=radiusFor(maxEvolution,config,radiusScale);
  const farZ=Math.min(...arena.outline.map(p=>p.z))+radius;
  for(let i=0;i<32;i++) {
    const theta=i*Math.PI/16;
    point.set(0,radius+radius*1.12*Math.cos(theta),farZ+radius*1.12*Math.sin(theta)).applyMatrix4(clip);
    y=Math.max(y,Math.abs(point.y));
  }
  camera.zoom=Math.min(1,(1-2*Math.min(2.5,width*.02)/width)/Math.max(x,1e-8),
    (1-2*Math.min(2.5,height*.02)/height)/Math.max(y,1e-8));
  camera.updateProjectionMatrix();
}

const rollAxis = new THREE.Vector3();
const rollDelta = new THREE.Quaternion();

export function applyBallRoll(orientation, dx, dz, radius) {
  const distance = Math.hypot(dx, dz);
  if (distance < 1e-8) return;
  rollAxis.set(dz / distance, 0, -dx / distance);
  rollDelta.setFromAxisAngle(rollAxis, distance / radius);
  orientation.premultiply(rollDelta).normalize();
}

export function ballColor(value) {
  return value === 4096 ? '#ffc848' : evolution(value).color;
}

function box(scene, width, height, depth, corner, color, x, y, z, roughness = .32) {
  const mesh = new THREE.Mesh(
    new RoundedBoxGeometry(width, height, depth, 3, corner),
      new THREE.MeshPhysicalMaterial({ color, roughness, metalness: .08, clearcoat: .56, clearcoatRoughness: .22 }),
  );
  mesh.position.set(x, y, z);
  scene.add(mesh);
  return mesh;
}

function radialTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
  gradient.addColorStop(0, 'rgba(1,9,18,0.82)');
  gradient.addColorStop(0.36, 'rgba(2,13,23,0.58)');
  gradient.addColorStop(0.70, 'rgba(2,13,23,0.18)');
  gradient.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}

function causticTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, 'rgba(255,255,255,0.15)');
  gradient.addColorStop(.37, 'rgba(255,255,255,0.30)');
  gradient.addColorStop(.51, 'rgba(255,255,255,0.86)');
  gradient.addColorStop(.64, 'rgba(255,255,255,0.36)');
  gradient.addColorStop(.83, 'rgba(255,255,255,0.035)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}

function blobGlowTexture() {
  const canvas=document.createElement('canvas');canvas.width=canvas.height=96;
  const ctx=canvas.getContext('2d');
  const glow=ctx.createRadialGradient(48,48,0,48,48,48);
  for(const [at,alpha] of [[0,.96],[.30,.87],[.53,.56],[.75,.20],[1,0]]) {
    glow.addColorStop(at,`rgba(255,255,255,${alpha})`);
  }
  ctx.fillStyle=glow;ctx.fillRect(0,0,96,96);
  return new THREE.CanvasTexture(canvas);
}

function floorTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(235, 420, 40, 256, 530, 660);
  gradient.addColorStop(0, '#00636b');
  gradient.addColorStop(.54, '#00505b');
  gradient.addColorStop(1, '#032c36');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 512, 1024);
  // Fine seeded felt nap stays continuous across the table and never consumes gameplay RNG.
  const felt = ctx.getImageData(0, 0, 512, 1024);
  let seed = 0x7d492a17;
  for (let i = 0; i < felt.data.length; i += 4) {
    seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
    const grain = ((seed >>> 0) / 4294967296 - .5) * 7;
    for (let channel = 0; channel < 3; channel++) felt.data[i + channel] += grain;
  }
  ctx.putImageData(felt, 0, 0);
  for (const [x0, y0, x1, y1] of [[0, 0, 36, 0], [512, 0, 476, 0], [0, 0, 0, 48], [0, 1024, 0, 976]]) {
    const edge = ctx.createLinearGradient(x0, y0, x1, y1);
    edge.addColorStop(0, 'rgba(0,12,23,.66)');
    edge.addColorStop(.34, 'rgba(0,16,24,.25)');
    edge.addColorStop(1, 'rgba(0,16,24,0)');
    ctx.fillStyle = edge;
    ctx.fillRect(0, 0, 512, 1024);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function studioTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const ambient = ctx.createLinearGradient(0, 0, 0, 256);
  ambient.addColorStop(0, '#477a9a');
  ambient.addColorStop(.38, '#244c6f');
  ambient.addColorStop(1, '#081d36');
  ctx.fillStyle = ambient;
  ctx.fillRect(0, 0, 512, 256);
  for (const [x, y, w, h, color] of [[97, 45, 59, 15, '#fff8e6'], [380, 75, 24, 53, '#b8efff'], [237, 29, 86, 10, '#e8ffff']]) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 5);
    ctx.fill();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.mapping = THREE.EquirectangularReflectionMapping;
  return texture;
}

function outlineShape(arena) {
  const shape=new THREE.Shape();
  arena.outline.forEach(({x,z},i)=>i?shape.lineTo(x,-z):shape.moveTo(x,-z));
  shape.closePath();
  return shape;
}

function lavaTexture() {
  const canvas=document.createElement('canvas');canvas.width=canvas.height=192;
  const ctx=canvas.getContext('2d');
  const base=ctx.createRadialGradient(82,80,5,96,96,105);
  base.addColorStop(0,'#ffb32b');base.addColorStop(.55,'#ed4a08');base.addColorStop(1,'#69140c');
  ctx.fillStyle=base;ctx.fillRect(0,0,192,192);
  ctx.lineCap='round';
  for(const [x,y,r] of [[52,64,28],[129,104,39],[62,144,21]]) {
    ctx.beginPath();ctx.ellipse(x,y,r,r*.65,-.35,.15,Math.PI*1.78);
    ctx.shadowColor='#ffbf15';ctx.shadowBlur=12;ctx.strokeStyle='#ffae13';ctx.lineWidth=11;ctx.stroke();
    ctx.shadowBlur=0;ctx.strokeStyle='#fff07c';ctx.lineWidth=3.5;ctx.stroke();
  }
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;return texture;
}

// Continuous rounded rail cross section, with the collision face at offset zero.
function shapedRail(arena, profile) {
  const vertices=[], indices=[], n=arena.outline.length, stride=profile.length;
  for(let i=0;i<n;i++) {
    const p=arena.outline[i],prev=arena.segments[(i+n-1)%n],next=arena.segments[i];
    const nx=-(prev.nx+next.nx),nz=-(prev.nz+next.nz),length=Math.hypot(nx,nz);
    const mx=nx/length,mz=nz/length,scale=1/Math.max(.5,-mx*next.nx-mz*next.nz);
    for(const [offset,y] of profile) vertices.push(p.x+mx*offset*scale,y,p.z+mz*offset*scale);
    for(let j=0;j<stride-1;j++) {
      const a=i*stride+j,b=((i+1)%n)*stride+j;
      indices.push(a,b,a+1,b,b+1,a+1);
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  return geometry;
}

function maskGround(material, enabled) {
  material.stencilWrite=enabled;
  material.stencilRef=1;
  material.stencilFunc=THREE.EqualStencilFunc;
  material.stencilWriteMask=0;
}

export class PoolView {
  constructor(host, arena = getArena('classic')) {
    this.singularity=new Singularity(document.querySelector('#singularity'));
    this.host = host;
    this.scene = new THREE.Scene();
    this.arenaRoot = new THREE.Group();
    this.scene.add(this.arenaRoot);
    this.tablePitch = 0;
    this.evolutionScale = 1;
    this.camera = new THREE.PerspectiveCamera(tableStyle.fov, 1, 0.1, 120);
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, stencil: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.localClippingEnabled = true;
    const environment = studioTexture();
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.environment = pmrem.fromEquirectangular(environment);
    this.scene.environment = this.environment.texture;
    this.scene.environmentIntensity = .92;
    environment.dispose();
    pmrem.dispose();
    this.canvas = this.renderer.domElement;
    this.canvas.setAttribute('aria-label', 'Drag backward to aim and release to shoot');
    host.append(this.canvas);
    this.gauge = createStyleGauge(host);
    this.gaugeNode = host.querySelector('.style-gauge');
    this.transfer = createWildTransfer(host);
    this.styleTime = 0;
    this.styleFlights = [];
    this.styleShown = 0;
    this.ghost = null;

    this.plane = new THREE.PlaneGeometry(1, 1);
    this.particleGeometry = new THREE.SphereGeometry(1, 9, 6);
    this.sparkGeometry = impactStarGeometry();
    this.havoc = new HavocEffects(this.arenaRoot,this.sparkGeometry);
    this.fusionBridge = createFusionBridge();
    this.arenaRoot.add(this.fusionBridge);
    this.fusions = [];
    this.fusionDummy = new THREE.Object3D();
    this.fusionTint = new THREE.Color();
    this.fusionLight = new THREE.Color();
    this.chainLight = 0;
    this.echoCursor = 0;
    this.echoRipples = Array.from({length:3},()=>{
      const node=document.createElement('div');node.className='echo-ripple';
      node.setAttribute('aria-hidden','true');this.host.prepend(node);
      return {node,age:2,strength:0};
    });
    this.effectRingGeometry = new THREE.RingGeometry(.965, 1, 56);
    this.ultimateRingGeometry = new THREE.RingGeometry(.96, 1, 76);
    this.arenaClip = [
      new THREE.Plane(new THREE.Vector3(1, 0, 0), config.halfWidth),
      new THREE.Plane(new THREE.Vector3(-1, 0, 0), config.halfWidth),
      new THREE.Plane(new THREE.Vector3(0, 0, 1), config.halfLength),
      new THREE.Plane(new THREE.Vector3(0, 0, -1), config.halfLength),
    ];
    this.levelArenaClip = this.arenaClip.map(plane => plane.clone());
    this.shadowMaterial = new THREE.MeshBasicMaterial({
      map: radialTexture(), transparent: true, depthWrite: false,
    });
    this.causticMap = causticTexture();
    this.blobGlowMap = blobGlowTexture();
    this.groundBlobs=new GroundBlobEffects(this.arenaRoot,this.plane,this.shadowMaterial,this.blobGlowMap,this.arenaClip);
    this.styleAura = [this.plane, this.ultimateRingGeometry, this.effectRingGeometry].map((geometry, index) => {
      const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
        map: index === 0 ? this.causticMap : null, color: index === 1 ? '#f6ffb5' : '#caff27',
        transparent: true, depthWrite: false, toneMapped: false,
        blending: THREE.AdditiveBlending, clippingPlanes: this.arenaClip,
      }));
      mesh.rotation.x = -Math.PI / 2;
      mesh.visible = false;
      this.arenaRoot.add(mesh);
      return mesh;
    });
    this.journeyRings=['#fff197','#67faf4','#c77cff'].map((color,index)=>{
      const mesh=new THREE.Mesh(this.ultimateRingGeometry,new THREE.MeshBasicMaterial({color,transparent:true,opacity:0,
        depthWrite:false,toneMapped:false,blending:THREE.AdditiveBlending,clippingPlanes:this.arenaClip}));
      mesh.rotation.x=-Math.PI/2;mesh.position.set(0,.061+index*.003,0);mesh.visible=false;
      this.arenaRoot.add(mesh);return mesh;
    });
    this.ballMeshes = new Map();
    this.retiredBalls = [];
    this.effectMaterials = {rings:[],auras:[],bursts:[]};
    this.effectWarmStarted = false;
    this.effectWarmDrawQueue = [];
    this.preparationStages = new Map();
    this.preparationQueue = [];
    this.faceNeeds = new Map();
    this.idleValues = new Set();
    this.preparationTask = null;
    this.preparationJob = null;
    this.rollStates = new Map();
    this.effects = [];
    this.pendingImpact = 0;
    this.pendingImpactBank = false;
    this.impactCursor = 0;
    const impactGeometry = new THREE.RingGeometry(.78, 1, 32);
    this.impactPuffs = Array.from({ length: 12 }, () => {
      const mesh = new THREE.Mesh(impactGeometry, new THREE.MeshBasicMaterial({
        transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending, clippingPlanes: this.arenaClip,
      }));
      mesh.rotation.x = -Math.PI / 2;
      mesh.visible = false;
      this.arenaRoot.add(mesh);
      return { mesh, age: 1 };
    });
    this.chainFlourish = document.createElement('div');
    this.chainFlourish.className = 'chain-flourish';
    this.chainFlourish.setAttribute('aria-hidden', 'true');
    this.chainFlourish.hidden = true;
    this.host.append(this.chainFlourish);
    this.chainAge = 0;
    this.jellyEffects = new JellyEffects(this.arenaRoot);
    this.feltTexture=floorTexture();
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

    this.addLighting();
    this.addAimMarkers();
    this.loss=new LossVortex(this.arenaRoot);
    this.setTable(arena);
    this.warmMergePrograms();
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(host);
    this.resize();
  }

  addLighting() {
    this.scene.add(new THREE.HemisphereLight(0xe5fcff, 0x28436f, .86));
    const key = new THREE.DirectionalLight(0xfff2db, 2.05);
    key.position.set(-6, 10, -3);
    this.scene.add(key);
    const fill = new THREE.DirectionalLight(0x9deaf8, .68);
    fill.position.set(5, 5, 7);
    this.scene.add(fill);
    this.chainFill=fill;
    const rim = new THREE.DirectionalLight(0xa6e8ff, 1.18);
    rim.position.set(5, 7, -8);
    this.scene.add(rim);
  }

  addTable() {
    const { halfWidth, halfLength } = config;
    const width = halfWidth * 2;
    const length = halfLength * 2;
    const outerWidth = width + tableStyle.surround;
    const outerLength = length + tableStyle.surround;

    const shadow = new THREE.Mesh(this.plane, this.shadowMaterial);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.set(0, tableStyle.apronBottom - 0.12, 0.35);
    shadow.scale.set(outerWidth * 1.35, outerLength * 1.2, 1);
    this.arenaRoot.add(shadow);

    // A thick molded apron, inset front panel and layered lip give the table depth.
    for (const spec of tableShell) box(this.arenaRoot, ...spec);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(width, length),
      new THREE.MeshBasicMaterial({ map: this.feltTexture }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0.011;
    this.arenaRoot.add(floor);
    this.floorMaterial=floor.material;
    const classicProfile=railProfile.map(([offset,y])=>[offset*.16/.28,y*.88]);
    this.addElasticRail(this.arena,classicProfile);

    const inlayGeometry = new THREE.BoxGeometry(.09, .018, .028);
    const inlayMaterial = new THREE.MeshStandardMaterial({ color: '#d8badd', roughness: .38, metalness: .24 });
    for (const sign of [-1, 1]) {
      for (const z of [-4.8, -2.4, 0, 2.4, 4.8]) {
        const mark = new THREE.Mesh(inlayGeometry, inlayMaterial);
        mark.position.set(sign * (halfWidth + .24), tableStyle.railTop + .009, z);
        this.arenaRoot.add(mark);
      }
    }
    const bulb = new THREE.SphereGeometry(.067, 12, 8);
    const bulbMaterial = new THREE.MeshStandardMaterial({ color: '#f5ff9b', emissive: '#d6fa4a' });
    for (const x of [-.26, 0, .26]) {
      const led = new THREE.Mesh(bulb, bulbMaterial);
      led.position.set(x, -.23, outerLength / 2 + .14);
      this.arenaRoot.add(led);
    }
  }

  setTable(arena) {
    if(this.arena?.id===arena.id) return;
    this.setTablePitch(0);
    this.transfer.clear();
    for(const mesh of this.tableMeshes??[]) {
      this.arenaRoot.remove(mesh);
      if(mesh.geometry!==this.plane) mesh.geometry?.dispose();
      if(mesh.material!==this.shadowMaterial) mesh.material?.dispose();
    }
    this.arena=arena;
    this.havoc.setArena(arena);
    this.jellyEffects.arena=arena;
    const before=new Set(this.arenaRoot.children);
    if(arena.id==='classic') this.addTable(); else this.addShapedTable(arena);
    this.tableMeshes=this.arenaRoot.children.filter(mesh=>!before.has(mesh));
    const shaped=arena.id!=='classic';
    this.host.classList.toggle('shaped-table',shaped);
    this.groundBlobs.setShaped(shaped);
    this.loss.setShaped(shaped);
    for(const material of [this.jellyEffects.trailMesh.material,this.zoneFill.material,this.zoneHalo.material,this.zoneOutline.material,
      ...this.impactPuffs.map(p=>p.mesh.material), ...this.styleAura.map(mesh=>mesh.material),...this.journeyRings.map(mesh=>mesh.material)]) maskGround(material,shaped);
    this.aimCache=null;
    this.viewWidth=0;
    this.resize();
  }

  addShapedTable(arena) {
    const shape=outlineShape(arena);
    const shell=new THREE.Mesh(new THREE.ExtrudeGeometry(shape,shellOptions),
      new THREE.MeshPhysicalMaterial({color:'#42194d',roughness:.36,metalness:.10,clearcoat:.6}));
    shell.rotation.x=-Math.PI/2;shell.position.y=-.78;this.arenaRoot.add(shell);
    const floorGeometry=new THREE.ShapeGeometry(shape);
    const positions=floorGeometry.attributes.position,uv=floorGeometry.attributes.uv;
    for(let i=0;i<positions.count;i++) uv.setXY(i,positions.getX(i)/7.6+.5,positions.getY(i)/13.2+.5);
    const floor=new THREE.Mesh(floorGeometry,new THREE.MeshBasicMaterial({map:this.feltTexture,stencilWrite:true,stencilRef:1,
      stencilFunc:THREE.AlwaysStencilFunc,stencilZPass:THREE.ReplaceStencilOp}));
    floor.rotation.x=-Math.PI/2;floor.position.y=.011;floor.renderOrder=-2;this.arenaRoot.add(floor);
    this.floorMaterial=floor.material;
    this.addElasticRail(arena,railProfile);
    const rim=new THREE.Mesh(shapedRail(arena,rimProfile),
      new THREE.MeshStandardMaterial({color:'#491665',roughness:.36,side:THREE.DoubleSide}));
    this.arenaRoot.add(rim);
    const axisIntersections=(axis,other)=>arena.segments.flatMap(edge=>{
      const {a,b}=edge,delta=b[axis]-a[axis];
      if(Math.abs(delta)<1e-8||a[axis]*b[axis]>0) return [];
      const t=-a[axis]/delta; return [{[axis]:0,[other]:a[other]+t*(b[other]-a[other]),edge}];
    }).sort((a,b)=>a[other]-b[other]);
    const vertical=axisIntersections('x','z'),horizontal=axisIntersections('z','x');
    for(const p of [vertical[0],vertical.at(-1),horizontal[0],horizontal.at(-1)]) {
      const marker=new THREE.Mesh(new THREE.BoxGeometry(.14,.07,.14),new THREE.MeshStandardMaterial({color:'#d6fa4a',metalness:.18,roughness:.27}));
      marker.position.set(p.x-p.edge.nx*.15,.30,p.z-p.edge.nz*.15);marker.rotation.y=Math.PI/4;this.arenaRoot.add(marker);
    }
    for(const o of arena.obstacles) this.addObstacle(o);
  }

  addElasticRail(arena,profile) {
    this.elasticRail=new ElasticCushion(arena,profile);
    const rail=new THREE.Mesh(this.elasticRail.geometry,new THREE.MeshPhysicalMaterial({color:'#7540f5',
      roughness:.25,metalness:.08,clearcoat:.9,clearcoatRoughness:.17,side:THREE.DoubleSide}));
    this.arenaRoot.add(rail);this.journeyRail=rail.material;
  }

  noteCushion(ball) {
    const wall=boundaryAt(this.arena,ball.x,ball.z);
    const speed=Math.abs(ball.vx*wall.nx+ball.vz*wall.nz);
    this.elasticRail?.impact(ball.x-wall.nx*ball.radius,ball.z-wall.nz*ball.radius,Math.min(1,speed/7));
  }

  addObstacle(o) {
    const crater=o.kind==='crater';
    const make=(radius,height,y,color,emissive=0x000000)=>{
      const mesh=new THREE.Mesh(new THREE.CylinderGeometry(radius,radius,height,48),new THREE.MeshPhysicalMaterial({color,emissive,roughness:.26,clearcoat:.8}));
      mesh.position.set(o.x,y,o.z);this.arenaRoot.add(mesh);return mesh;
    };
    make(o.radius,.32,.16,'#482164');
    const top=make(o.radius*.91,.15,.365,crater?'#a9350b':'#d6fa4a',crater?'#80310b':'#314407');
    if(crater) {
      const rim=new THREE.Mesh(new THREE.TorusGeometry(o.radius*.85,o.radius*.13,12,56),new THREE.MeshPhysicalMaterial({color:'#8a46db',clearcoat:1,roughness:.25}));
      rim.rotation.x=Math.PI/2;rim.position.set(o.x,.43,o.z);this.arenaRoot.add(rim);
      this.lavaMap??=lavaTexture();
      const lava=new THREE.Mesh(new THREE.CircleGeometry(o.radius*.75,48),new THREE.MeshBasicMaterial({map:this.lavaMap}));
      lava.rotation.x=-Math.PI/2;lava.position.set(o.x,.448,o.z);this.arenaRoot.add(lava);
    } else {
      top.scale.y=1.05;
      const cap=new THREE.Mesh(new THREE.SphereGeometry(o.radius*.91,32,12,0,Math.PI*2,0,Math.PI/2),new THREE.MeshPhysicalMaterial({color:'#d6fa4a',roughness:.19,clearcoat:1,emissive:'#293604'}));
      cap.scale.y=.25;cap.position.set(o.x,.44,o.z);this.arenaRoot.add(cap);
    }
  }

  addAimMarkers() {
    this.protectedZone = new THREE.Group();
    const zoneMaterial = opacity => new THREE.MeshBasicMaterial({
      color: '#90f6df', transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide,
      clippingPlanes: this.arenaClip, toneMapped: false,
    });
    this.zoneFill = new THREE.Mesh(new THREE.CircleGeometry(1, 80), zoneMaterial(.065));
    this.zoneHalo = new THREE.Mesh(new THREE.RingGeometry(.90, 1.06, 80), zoneMaterial(.14));
    this.zoneOutline = new THREE.Mesh(new THREE.RingGeometry(.977, 1, 80), zoneMaterial(.92));
    for (const [mesh, y] of [[this.zoneFill, .018], [this.zoneHalo, .020], [this.zoneOutline, .027]]) {
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.y = y;
      this.protectedZone.add(mesh);
    }
    this.zonePulseAge = 0;
    this.zoneWarning = false;
    this.arenaRoot.add(this.protectedZone);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.9, 1, 48),
      new THREE.MeshBasicMaterial({ color: '#d8ffed', transparent: true, opacity: .73, depthWrite: false, side: THREE.DoubleSide }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = .038;
    this.spawnRing = ring;
    this.arenaRoot.add(ring);

    const geometry = new THREE.SphereGeometry(0.057, 10, 8);
    this.aimDots = Array.from({ length: aimDotLimit }, () => {
      const dot = new THREE.Mesh(
        geometry,
        new THREE.MeshBasicMaterial({ color: '#d8ffdf', transparent: true, opacity: 0.8, depthWrite: false, toneMapped: false }),
      );
      dot.visible = false;
      this.arenaRoot.add(dot);
      return dot;
    });
    this.aimCache = null;
    this.aimColor = new THREE.Color();
    this.aimWhite = new THREE.Color('#fff9dc');
    this.aimPulsePhase = 0;
    this.aimMotionPreference = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  }

  resize() {
    const width = this.host.clientWidth;
    const height = this.host.clientHeight;
    if (!width || !height) return;
    if (this.viewWidth === width && this.viewHeight === height) return;
    this.viewWidth = width;
    this.viewHeight = height;
    fitPoolCamera(this.camera, width, height,this.arena);
    this.levelCamera = this.camera.clone();
    // The glass assembly meets the real projected rail as the camera refits.
    const farRail = gaugeAnchor(this.arena).project(this.camera);
    const layout = fitTwinElbows(this.camera, this.arena, width, height, farRail);
    const pipe = this.gauge.resize(layout);
    this.transferLayout=layout;this.transferPipe=pipe;
    const socketX = layout.x * layout.scale;
    const socketY = layout.edge + layout.y * layout.scale;
    this.raycaster.setFromCamera(new THREE.Vector2(socketX*2/width,1-socketY*2/height),this.camera);
    const crown = new THREE.Plane(new THREE.Vector3(0,1,0),-.30);
    this.gaugeSocket = {
      point:this.raycaster.ray.intersectPlane(crown,new THREE.Vector3()),
      x:socketX,y:socketY,origin:socketY-parseFloat(this.gaugeNode.style.top),
      railTop:layout.edge,dialBottom:layout.dialBottom,plateBottom:layout.edge-1.4,
      dialCenter:layout.edge+layout.dialY*layout.scale,
    };
    this.fitEvolutionLevel();
    this.setTablePitch(this.tablePitch,true);
    this.renderer.setSize(width, height, false);
    this.onResize?.();
    for (const effect of this.effects) {
      effect.scoreWidth=effect.floatingScore.offsetWidth;
      effect.scoreHeight=effect.floatingScore.offsetHeight;
      effect.scoreFontSize=parseFloat(getComputedStyle(effect.floatingScore).fontSize);
    }
  }

  fitEvolutionLevel() {
    this.levelCamera.zoom=1;
    this.levelCamera.updateProjectionMatrix();
    // Keep the original pose and FOV. Only use the existing framing zoom if
    // a boosted largest body could cross the visible far edge.
    if(this.evolutionScale>1)fitPitchedZoom(this.levelCamera,this.viewWidth,this.viewHeight,this.arena,new THREE.Matrix4(),this.evolutionScale);
    const zoom=this.levelCamera.zoom,layout=this.transferLayout;
    this.transfer.resize(this.levelCamera,this.viewWidth,this.viewHeight,{...layout,scale:layout.scale*zoom,
      edge:this.viewHeight/2+(layout.edge-this.viewHeight/2)*zoom},this.transferPipe);
  }

  setEvolutionScale(scale=1) {
    if(this.evolutionScale===scale)return;
    this.evolutionScale=scale;
    if(!this.levelCamera)return;
    this.fitEvolutionLevel();
    this.setTablePitch(this.tablePitch,true);
  }

  setTablePitch(angle, force = false) {
    if (!force && this.tablePitch === angle) return;
    this.tablePitch = angle;
    const pivot = gaugeAnchor(this.arena);
    pivot.x = 0;
    pivot.y = .30;
    this.arenaRoot.rotation.set(-angle,0,0);
    this.arenaRoot.position.copy(pivot).sub(pivot.clone().applyEuler(this.arenaRoot.rotation));
    this.arenaRoot.updateWorldMatrix(true,false);
    if(angle) fitPitchedZoom(this.camera,this.viewWidth,this.viewHeight,this.arena,this.arenaRoot.matrixWorld,this.evolutionScale??1);
    else {
      this.camera.zoom=this.levelCamera?.zoom??1;
      this.camera.updateProjectionMatrix();
    }
    for (let i=0;i<this.arenaClip.length;i++) {
      this.arenaClip[i].copy(this.levelArenaClip[i]).applyMatrix4(this.arenaRoot.matrixWorld);
    }
    // Both rail sockets are symmetric. Match their real projected separation
    // and height while the table pitches, without rebuilding the gauge canvas.
    const socket = this.gaugeSocket;
    if (!socket?.point) return;
    const projected = socket.point.clone().applyMatrix4(this.arenaRoot.matrixWorld).project(this.camera);
    const reframed=angle||this.camera.zoom!==1;
    const scale = reframed ? projected.x*this.viewWidth/(2*socket.x) : 1;
    const dy = reframed ? (1-projected.y)*this.viewHeight/2-socket.y : 0;
    for (const layer of this.gaugeNode.querySelectorAll('canvas, .gauge-multiplier-layer')) {
      layer.style.transformOrigin = `50% ${socket.origin}px`;
      layer.style.transform = reframed ? `translateY(${dy}px) scale(${scale})` : '';
    }
    const mappedY = y => socket.y+dy+(y-socket.y)*scale;
    this.host.style.setProperty('--rail-top', `${mappedY(socket.railTop)}px`);
    this.host.style.setProperty('--dial-bottom', `${mappedY(socket.plateBottom??socket.dialBottom)}px`);
  }

  worldPoint(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    this.pointer.set(
      (clientX - rect.left) / rect.width * 2 - 1,
      -(clientY - rect.top) / rect.height * 2 + 1,
    );
    this.raycaster.setFromCamera(this.pointer, this.camera);
    return this.raycaster.ray.intersectPlane(this.dragPlane, new THREE.Vector3());
  }

  createBallMeshes(value,reaction) {
    const root = new THREE.Group();
    const creature = createBlobMesh(value,reaction);
    root.add(creature.rolling);
    const shadow = new THREE.Object3D();
    shadow.rotation.x = -Math.PI / 2;
    const { color, light, finish } = evolution(value);
    const caustic = new THREE.Object3D();
    caustic.material={color:new THREE.Color(color).lerp(new THREE.Color(light),finish==='smoked'?.95:.46).multiplyScalar(finish==='opal'?.72:1),opacity:.30};
    caustic.rotation.x = -Math.PI / 2;
    this.arenaRoot.add(root);
    return { root, ...creature, shadow, caustic };
  }

  detectNearMisses(balls) {
    for (let i=0;i<balls.length;i++) {
      const a=balls[i],pa=this.rollStates.get(a.id);
      if(!pa||a.reactionFor>0) continue;
      for(let j=i+1;j<balls.length;j++) {
        const b=balls[j],pb=this.rollStates.get(b.id);
        if(!pb||b.reactionFor>0||(pa.nearMissFor>0&&pb.nearMissFor>0)) continue;
        if(!sweptNearMiss(a,b,pa,pb)) continue;
        for(const state of [pa,pb]) if(!(state.nearMissFor>0)) {
          registerNearMiss(state.motion);state.nearMissFor=.42;
        }
        this.onReaction?.('nearMiss');
      }
    }
  }

  trackMotion(balls,physicsStep=false) {
    if(physicsStep) this.detectNearMisses(balls);
    const forming=!this.aimMotionPreference?.matches&&this.singularity?.origins.at(-1)?.age<quasarDuration;
    const live = new Set(balls.map(ball => ball.id));
    for (const id of this.rollStates.keys()) {
      if (!live.has(id)) this.rollStates.delete(id);
    }
    for (const ball of balls) {
      let state = this.rollStates.get(ball.id);
      if (!state) {
        state = { x: ball.x, z: ball.z, orientation: uprightOrientation(ball, this.camera.position),
          vx: ball.vx, vz: ball.vz, motion: newJellyMotion(),
          reaction: ball.reaction, reactionFor: ball.reactionFor,
          trail: newTrailState(ball.x, ball.z, ball.id, ball.value), living:newLivingIdle(ball.id,ball.value), threat:newAimThreat(ball.id), gelDirty: true };
        this.rollStates.set(ball.id, state);
      }
      if(physicsStep) state.nearMissFor=Math.max(0,(state.nearMissFor??0)-config.fixedStep);
      const waveHit = ball.reaction === 'terror' && (state.reaction !== 'terror' || ball.reactionFor > state.reactionFor + .001);
      const impact = registerJellyImpact(state.motion, state.vx, state.vz, ball, waveHit);
      if (impact > 0) {
        const wall=boundaryAt(this.arena,ball.x,ball.z);
        const bank=!waveHit && wall.distance<=ball.radius+.07 && state.vx*wall.nx+state.vz*wall.nz<-.1 && ball.vx*wall.nx+ball.vz*wall.nz>.1;
        if(!forming) {
          this.jellyEffects.recordImpact(ball, state.vx, state.vz, state.trail, impact, waveHit);
          this.havoc.impact(ball,state.vx,state.vz,impact,waveHit,bank);
          this.recordImpactPuff(ball, impact, waveHit,bank,Math.atan2(ball.vz-state.vz,ball.vx-state.vx));
        }
        if (waveHit) this.onWaveHit?.(impact);
        if (!waveHit && impact>this.pendingImpact) {
          this.pendingImpact=impact;
          this.pendingImpactBank=bank;
        }
      }
      const dx = ball.x - state.x;
      const dz = ball.z - state.z;
      if (Math.hypot(dx, dz) > 1e-8) {
        applyBallRoll(state.orientation, dx, dz, ball.radius);
        state.gelDirty = true;
        this.jellyEffects.recordMovement(ball, state.x, state.z, state.trail);
      }
      state.x = ball.x;
      state.z = ball.z;
      state.vx = ball.vx;
      state.vz = ball.vz;
      state.reaction = ball.reaction;
      state.reactionFor = ball.reactionFor;
    }
  }

  recordLaunch(ball, aim) {
    this.havoc.launch(ball,aim);
  }

  recordImpactPuff(ball, strength, waveHit, bank, direction) {
    const puff = this.impactPuffs[this.impactCursor];
    this.impactCursor = (this.impactCursor + 1) % this.impactPuffs.length;
    Object.assign(puff, { age: 0, radius: ball.radius, strength, waveHit, bank });
    puff.mesh.position.set(ball.x, .041, ball.z);
    puff.mesh.rotation.set(-Math.PI/2,0,-direction);
    puff.mesh.material.color.set(waveHit||bank ? '#ffe685' : evolution(ball.value).light);
    puff.mesh.visible = true;
  }

  takeImpact() {
    const strength = this.pendingImpact;
    this.pendingImpact = 0;
    this.pendingImpactBank = false;
    return strength;
  }

  updateImpactPuffs(dt) {
    for (const puff of this.impactPuffs) {
      if (!puff.mesh.visible) continue;
      puff.age += dt;
      const phase = puff.age / (puff.waveHit ? .28 : .20);
      puff.mesh.visible = phase < 1;
      puff.mesh.material.opacity = Math.max(0, 1 - phase) * (.28 + puff.strength * .43);
      const size=puff.radius*(1.1+(1-(1-Math.min(1,phase))**2)*(1.3+puff.strength*.7));
      puff.mesh.scale.set(size*(puff.bank?1.32:1.08),size*(puff.bank?.68:.88),1);
    }
  }

  syncBalls(game, aim, aiming, dt, candidate) {
    const { balls } = game;
    const pressure=game.evolutionPressure??0;
    const evolutionTime=this.aimMotionPreference?.matches?0:this.styleTime;
    this.faceNeeds.clear();this.idleValues.clear();
    const wildId = this.transfer.clock.revealing ? null : game.wildBall?.id;
    const live = new Set(balls.map(ball => ball.id));
    for (const [id, meshes] of this.ballMeshes) {
      if (live.has(id)) continue;
      this.retireBall(meshes);
      this.ballMeshes.delete(id);
    }
    for (const ball of balls) {
      const speed = Math.hypot(ball.vx, ball.vz);
      const state = this.rollStates.get(ball.id);
      const flinch=state.nearMissFor>.15;
      const shooter=game.currentId===ball.id&&aiming;
      const physicalReaction=ball.reactionFor>0||flinch;
      const targeted=aiming&&aim&&this.aimCache?.targetId===ball.id&&!shooter;
      const ratio=targeted&&candidate?candidate.radius/ball.radius:1;
      const threat=updateAimThreat(state.threat,dt,targeted?aim.power:null,physicalReaction||shooter,ratio);
      const reaction = shooter ? 'aim' : ball.reactionFor > 0 ? ball.reaction :
        flinch ? 'surprise' : threat.face??(speed > 0 ? 'roll' : 'idle');
      if (!this.ballMeshes.has(ball.id)) {
        const fresh=this.createBallMeshes(ball.value,reaction);
        fresh.sheen.material.uniforms.evolutionSeed.value=(ball.id*.618034%1)*Math.PI*2;
        this.ballMeshes.set(ball.id,fresh);
      }
      const meshes = this.ballMeshes.get(ball.id);
      const { root, rolling, shadow, caustic } = meshes;
      const effect = this.effects.find(effect => effect.event.id === ball.id);
      const phase = effect ? Math.min(1, effect.age / effect.reward.growthDuration) : 1;
      const eased = phase * phase * (3 - 2 * phase);
      const growth = effect ? THREE.MathUtils.lerp(effect.event.previousRadius, ball.radius, eased) : ball.radius;
      const reveal=effect?.event.sources ? fusionPose(effect.age).resultScale : 1;
      const radius = growth*(.12+.88*reveal);
      const lighting=blobLighting(radius,pressure);
      const resting=reaction==='idle'&&(!effect||effect.age>=effect.reward.growthDuration);
      if(resting)this.idleValues.add(ball.value);
      const living=updateLivingIdle(state.living,dt,resting,
        this.facePrepared(ball.value,'blink')&&meshes.faceClock.source==='idle'&&!meshes.faceClock.target);
      const desired=living.blink&&resting?'blink':reaction;
      if(desired!==meshes.faceClock.source&&!this.facePrepared(ball.value,desired))
        this.faceNeeds.set(`${ball.value}:${desired}`,[ball.value,desired]);
      const expressionChanged = updateBlobFace(meshes,ball.value,desired,dt,name=>this.facePrepared(ball.value,name));
      if(effect && !state.mergeRecoilApplied) {
        state.mergeRecoilApplied=true;
        registerMergeRecoil(state.motion,ball,effect.event.impact??0,effect.event.chain??1);
      }
      const motion = updateJellyMotion(state.motion, ball, game.currentId === ball.id ? aim : null, dt);
      if (expressionChanged || state.gelDirty || state.gelAlong !== motion.along || state.gelCross !== motion.cross ||
          state.gelHeight !== motion.height || state.gelYaw !== motion.yaw || state.gelBend !== motion.bend) {
        state.support = updateGelUniforms(meshes.uniforms, state.orientation, motion, meshes.samples,meshes.targetSamples,meshes.faceGeometryBlend);
        state.gelAlong = motion.along;
        state.gelCross = motion.cross;
        state.gelHeight = motion.height;
        state.gelYaw = motion.yaw;
        state.gelBend = motion.bend;
        state.gelDirty = false;
      }
      // The body and all facial vertices are warped together in the shader;
      // the outer transform supplies only physical size and stable ground contact.
      const squash = ball.id === game.currentId ? this.transfer.clock.squash : 0;
      const height = radius * (1 - squash) * living.height * threat.y;
      const breadth = radius / Math.sqrt(1 - squash) * living.breadth;
      root.scale.set(breadth*threat.x,height,breadth*threat.z);
      meshes.uniforms.aimShiver.value.set(threat.swayX,threat.swayZ);
      meshes.face.material.emissiveIntensity=lighting.bodyEmission;
      meshes.sheen.material.uniforms.gelGlow.value=lighting.gelGlow;
      meshes.sheen.material.uniforms.evolutionPressure.value=pressure;
      if(pressure>0)meshes.sheen.material.uniforms.evolutionTime.value=evolutionTime;
      const wild = ball.id === wildId;
      if (meshes.wild !== wild) {
        meshes.wild = wild;
        meshes.sheen.material.uniforms.wildGel.value = wild ? 1 : 0;
      }
      if (wild) meshes.sheen.material.uniforms.wildTime.value = this.styleTime;
      rolling.quaternion.copy(state.orientation);
      root.position.set(ball.x, height * state.support, ball.z);
      shadow.position.set(ball.x + radius * .15, .014, ball.z + radius * .17);
      shadow.rotation.set(-Math.PI / 2, 0, motion.yaw);
      shadow.scale.set(radius * 2.9 * living.breadth*threat.x, radius * (2.75 + Math.max(0, motion.along - 1) * .55)*living.breadth*threat.z, 1);
      caustic.position.set(ball.x, .016, ball.z);
      caustic.rotation.set(-Math.PI / 2, 0, motion.yaw);
      caustic.scale.set(lighting.floorDiameter*living.breadth*threat.x, lighting.floorDiameter*(1+Math.max(0,motion.along-1)*.12)*living.breadth*threat.z, 1);
      caustic.material.opacity=lighting.floorOpacity;
    }
    this.groundBlobs.sync(this.ballMeshes.values());
  }

  updateProtectedZone(game, dt) {
    const lost = game.phase === 'gameover';
    const warning = game.spawnWarning && !lost;
    this.zonePulseAge = warning ? (this.zoneWarning ? this.zonePulseAge + dt : 0) : 0;
    this.zoneWarning = warning;
    const pulse = warning ? .5 + .5 * Math.sin(this.zonePulseAge * Math.PI * 2 / .88) : 0;
    this.protectedZone.position.set(0, 0, game.settings.spawnZ);
    this.protectedZone.scale.set(game.settings.spawnZoneRadius, 1, game.settings.spawnZoneRadius);
    this.loss.zone(game,dt);
    const intensity=this.loss.danger;
    this.protectedZone.visible=!lost;
    this.zoneFill.material.color.set(warning?'#ffac35':'#b2ec3c');
    this.zoneHalo.material.color.set(warning?'#ffb948':'#d6fa4a');
    this.zoneOutline.material.color.set(warning?'#ffdc6b':'#e5ff78');
    this.zoneFill.material.opacity=.025+intensity*(.07+.045*pulse);
    this.zoneHalo.material.opacity=.09+intensity*(.12+.25*pulse);
    this.zoneOutline.material.opacity=.92-.14*intensity+.16*pulse*intensity;
    this.zoneHalo.scale.setScalar(1+.055*pulse*intensity);
  }

  prepareGhost(value) {
    if (this.ghost?.value === value) return;
    if (this.ghost) this.retireBall(this.ghost);
    const ghost = this.createBallMeshes(value, 'idle');
    ghost.value = value;
    ghost.face.material.transparent = true;
    ghost.face.material.depthWrite = false;
    ghost.face.renderOrder = 2;
    ghost.sheen.renderOrder = 3;
    ghost.motion = newJellyMotion();
    ghost.root.visible = false;
    this.ghost = ghost;
  }

  syncGhost(game, candidate, aim, dt) {
    if (!candidate?.ghost) {
      if (this.ghost) this.ghost.root.visible = false;
      if (!this.ghost && candidate && candidate.value === game.nextValue) {
        // The opening skin is already cached by the real shooter. Warm the
        // transparent program with zero-range geometry before interaction.
        this.prepareGhost(game.nextValue);
        const group = new THREE.Group();
        for (const original of [this.ghost.face, this.ghost.sheen]) {
          const mesh = new THREE.Mesh(original.geometry.clone(), original.material);
          mesh.geometry.setDrawRange(0,0);
          mesh.frustumCulled=false;
          mesh.position.y=-1000;
          group.add(mesh);
          this.effectWarmDrawQueue.push(mesh);
        }
        try { this.renderer.compileAsync(group,this.camera,this.scene).catch(()=>{}); } catch {}
      }
      return;
    }
    this.prepareGhost(candidate.value);
    const ghost = this.ghost;
    const alpha = .35 + .16 * (.5 + .5 * Math.sin(this.styleTime * 6.5));
    ghost.root.visible = true;
    const orientation = uprightOrientation(candidate, this.camera.position);
    ghost.rolling.quaternion.copy(orientation);
    const motion = updateJellyMotion(ghost.motion, candidate, aim, dt);
    const shape = [candidate.x, candidate.z, motion.along, motion.cross, motion.height, motion.yaw, motion.bend].join(':');
    if (ghost.shape !== shape) {
      ghost.shape = shape;
      ghost.support = updateGelUniforms(ghost.uniforms, orientation, motion, ghost.samples);
    }
    const support = ghost.support;
    ghost.root.position.set(candidate.x, candidate.radius * support, candidate.z);
    ghost.root.scale.setScalar(candidate.radius);
    ghost.face.material.opacity = alpha;
    ghost.sheen.material.uniforms.ghostAlpha.value = alpha;
    const pressure=game.evolutionPressure??0;
    ghost.face.material.emissiveIntensity=.33+.14*pressure;
    ghost.sheen.material.uniforms.gelGlow.value=.16+.36*pressure;
    ghost.sheen.material.uniforms.evolutionPressure.value=pressure;
    if(pressure>0)ghost.sheen.material.uniforms.evolutionTime.value=this.aimMotionPreference?.matches?0:this.styleTime;
    ghost.sheen.material.uniforms.wildGel.value = game.launchCharge === fullCharge ? 1 : 0;
    ghost.sheen.material.uniforms.wildTime.value = this.styleTime;
  }

  addStyleFlight(event) {
    if (!event.styleGain) return;
    const node = document.createElement('span');
    node.className = 'style-flight';
    node.setAttribute('aria-hidden', 'true');
    const text = event.styleGain.kind === 'bank' ? 'BANK SHOT' : 'CHAIN MERGE';
    for (const letter of text) {
      const glyph = document.createElement('span');
      glyph.textContent = letter === ' ' ? '\u00a0' : letter;
      node.append(glyph);
    }
    const world = new THREE.Vector3(event.x, event.radius * 1.8, event.z)
      .applyMatrix4(this.arenaRoot.matrixWorld).project(this.camera);
    const impactX = (1 + world.x) * this.viewWidth / 2;
    const previous = this.styleFlights.at(-1);
    const right = previous ? previous.x < this.viewWidth / 2 : impactX < this.viewWidth / 2;
    const x = this.viewWidth * (right ? .76 : .24);
    const y = Math.max((this.gaugeSocket.plateBottom??this.gaugeSocket.dialBottom) + 44, (1 - world.y) * this.viewHeight / 2 - 67);
    if (this.styleFlights.length >= 5) {
      const oldest = this.styleFlights.shift();
      oldest.node.remove();
      this.styleShown = oldest.charge;
    }
    this.host.append(node);
    this.styleFlights.push({ node, x, y, age: 0, charge: event.styleGain.charge });
  }

  updateStyleFlights(game, dt) {
    // The score multiplier is always live. Only the pressure animation waits
    // for the earning lettering to arrive, and a discharge cancels stale rises.
    // A missed shot spends one actual level. The delayed dial can lag
    // behind it, especially when a Wild discharge returns from 5 to 2.
    const lostLevel = this.previousPressure === game.charge + 1;
    this.previousPressure = game.charge;
    if (!this.styleFlights.length || game.charge < this.styleShown ||
        game.charge < this.styleFlights.at(-1).charge) {
      if (this.styleFlights.length || game.charge < this.styleShown) this.onPressure?.('cancel');
      if (lostLevel) this.onPressure?.('drain', game.charge);
      for (const flight of this.styleFlights) flight.node.remove();
      this.styleFlights = [];
      this.styleShown = game.charge;
      return;
    }
    for (const flight of this.styleFlights) {
      const previousAge = flight.age;
      flight.age += dt;
      const t = Math.min(1, flight.age / .70);
      const travel = Math.max(0, (t - .24) / .76);
      if (previousAge <= .70 * .24 && travel > 0) this.onPressure?.('flight', flight.charge);
      const eased = travel * travel;
      const curve = Math.sign(flight.x - this.viewWidth / 2) * Math.sin(travel * Math.PI) * this.viewWidth * .045;
      const x = THREE.MathUtils.lerp(flight.x, this.viewWidth / 2, eased) + curve;
      const y = THREE.MathUtils.lerp(flight.y, this.gaugeSocket.dialCenter??this.gaugeSocket.dialBottom - 13, eased);
      flight.node.style.left = x + 'px';
      flight.node.style.top = y + 'px';
      flight.node.style.opacity = String(1 - travel ** 4);
      flight.node.style.transform = 'translate(-50%, -50%) scale(' + (1 - travel * .82) + ',' + (1 + .65 * Math.sin(travel * Math.PI) - .70 * travel ** 4) + ')';
      for (let i=0;i<flight.node.children.length;i++) {
        const glyph=flight.node.children[i];
        glyph.style.transform = 'translateY(' + Math.sin(i * 2.4) * travel * 12 + 'px) scaleY(' + (1+travel*Math.sin(i*1.7)*.35) + ')';
      }
      if (t === 1) {
        if (flight.charge > this.styleShown) this.onPressure?.('gulp', flight.charge);
        this.styleShown = flight.charge;
        flight.node.remove();
      }
    }
    this.styleFlights = this.styleFlights.filter(flight => flight.age < .70);
  }

  updateStyle(game, dt) {
    this.styleTime += dt;
    this.updateStyleFlights(game, dt);
    const state = this.gauge.draw(this.styleShown, this.styleTime, game.charge, game.phase!=='gameover' && !!this.styleShown);
    // Let the last visible wisps fade through a drain or Wild recoil.
    // Clearing the board resets the target before the glass has settled.
    if (game.phase === 'gameover' || !this.styleShown) this.onSteam?.(null);
    else if (state) this.onSteam?.(state);
    const shooter = this.transfer.clock.revealing ? null : game.wildBall;
    for (const mesh of this.styleAura) mesh.visible = !!shooter;
    if (!shooter) return;
    const pulse = .5 + .5 * Math.sin(this.styleTime * 10);
    const hue = (this.styleTime * .2) % 1;
    const radius = shooter.radius * (1.4 + .20 * pulse);
    const opacity = .72 + .28 * pulse;
    const [glow, rim, echo] = this.styleAura;
    for (const mesh of this.styleAura) mesh.position.set(shooter.x, .048, shooter.z);
    glow.material.color.setHSL(hue, .95, .60);
    rim.material.color.setHSL((hue + .32) % 1, .95, .75);
    echo.material.color.setHSL((hue + .64) % 1, .95, .64);
    glow.scale.setScalar(radius * 3.9);
    glow.material.opacity = opacity;
    rim.scale.setScalar(radius);
    rim.material.opacity = opacity;
    echo.scale.setScalar(radius * (1.08 + .32 * pulse));
    echo.material.opacity = opacity * (.85 - .7 * pulse);
  }

  updateAim(game, aim, dt = 0, ball = game.launchCandidate()) {
    this.spawnRing.visible = !!ball;
    this.updateProtectedZone(game, dt);
    for (const dot of this.aimDots) dot.visible = false;
    if (!this.spawnRing.visible) { this.aimCache = null; return; }
    this.spawnRing.position.set(ball.x, .038, ball.z);
    this.spawnRing.scale.setScalar(ball.radius * 1.18);

    if (!aim) {
      this.aimCache = null;
      // Quiet idle cue; active pulls use reachable paths from the real solver.
      for (let i = 0; i < 4; i++) {
        const z = ball.z - ball.radius - .23 - i * .19;
        if ((game.settings.arena?.id!=='classic' && game.settings.arena ? !fitsArena(game.settings.arena,ball.x,z,ball.radius) : z < -game.settings.halfLength + ball.radius) || game.balls.some(other => other !== ball &&
          Math.hypot(ball.x - other.x, z - other.z) < ball.radius + other.radius)) break;
        const dot = this.aimDots[i];
        dot.position.set(ball.x, aimDotHeight, z);
        dot.material.color.set('#d8ffdf');
        dot.material.opacity = .43 * (1 - i * .07);
        dot.scale.setScalar(.76);
        dot.visible = true;
      }
      return;
    }
    const inputKey = [ball.value,game.launchCharge,aim.dx,aim.dz,aim.power].join(":");
    this.aimAge = (this.aimAge ?? 0) + dt;
    const board = game.balls.map(b => `${b.id}/${b.value}/${b.x}/${b.z}/${b.vx}/${b.vz}`).join(';');
    const key = `${game.currentId}:${inputKey}:${ball.x}:${ball.z}:${ball.radius}:${board}`;
    if (this.aimCache?.key !== key && (!ball.ghost || this.aimCache?.inputKey !== inputKey || this.aimAge >= .06 ||
         Math.hypot(ball.x - this.aimCache.x, ball.z - this.aimCache.z) > .14)) {
      const {path,targetId} = predictShotTrace(game, aim, ball);
      this.aimAge = 0;
      this.aimCache = { key, inputKey, x:ball.x, z:ball.z, path, targetId, dots: sampleAimPath(path, ball.radius + .18) };
    }
    const { dots } = this.aimCache;
    const power = aim.power;
    // Keep power continuous over the bend: one hue, opacity and size profile
    // for the whole ordered guide. Integrate the swell separately from solver
    // caching so steering and power changes never restart its travel.
    const color = this.aimColor.setHSL(aimPowerHue(power), .96, .55, THREE.SRGBColorSpace);
    const reduced = this.aimMotionPreference?.matches;
    if (!reduced) this.aimPulsePhase = ((this.aimPulsePhase ?? 0) + dt * (3.25 + 5.75 * power)) % 8;
    const baseScale = .54 + .89 * power ** .88;
    const opacity = .50 + .50 * power ** .90;
    for (let i = 0; i < dots.length; i++) {
      const point = dots[i], dot = this.aimDots[i];
      const merge = point.kind === 'merge';
      const swell = reduced ? 1 : 1 + .095 * (.5 + .5 * Math.cos((i - this.aimPulsePhase) * Math.PI / 4)) ** 2;
      dot.position.set(point.x, merge ? .10 : aimDotHeight, point.z);
      dot.material.color.copy(color);
      if (merge) dot.material.color.lerp(this.aimWhite, .56);
      dot.material.opacity = merge ? 1 : opacity;
      dot.scale.setScalar((merge ? Math.max(1.05, baseScale * 1.26) : baseScale) * swell);
      dot.visible = true;
    }
  }

  startFusion(event) {
    if(!event.sources?.length) return;
    if(this.fusions.length>=8) this.finishFusion(this.fusions.shift());
    const sources=event.sources.map(source=>{
      const meshes=this.ballMeshes.get(source.id);
      if(meshes) {this.ballMeshes.delete(source.id);meshes.uniforms.aimShiver.value.set(0,0);}
      return {...source,meshes,orientation:meshes?.rolling.quaternion.clone()};
    });
    const quasar=event.ultimate&&!this.aimMotionPreference?.matches;
    if(quasar) {
      // Keep the real Quasar (also when the other source was Wild). A chain
      // can consume a newly made Quasar before it has ever been drawn.
      if(sources[1].value===maxEvolution&&(!sources[0].meshes||sources[0].value!==maxEvolution))sources.reverse();
      if(!sources[0].meshes) {
        sources[0].meshes=this.createBallMeshes(maxEvolution,'idle');
        sources[0].orientation=uprightOrientation(event,this.camera.position);
      }
    }
    this.fusions.push({event,sources,age:0,quasar});
  }

  updateQuasarPair({sources,event,age}) {
    const {pull,orb,spin,dissolve,squeeze,focus}=quasarBirth(age);
    const axis=this.quasarAxis??=new THREE.Vector3();
    const x=event.x*(1-focus),z=.2*focus+event.z*(1-focus);
    const y=event.radius*(1-focus)+.66*focus;
    axis.copy(this.camera.position);axis.x-=x;axis.y-=y;axis.z-=z;axis.normalize();
    for(let i=0;i<2;i++) {
      const source=sources[i],mesh=source.meshes;
      if(!mesh)continue;
      if(i&&pull===1){this.retireBall(mesh);source.meshes=null;continue;}
      const radius=source.radius*(i?1-pull**2:orb);
      const other=sources[1-i];
      const motion={along:1-.23*squeeze,height:1-.1*squeeze,cross:1+.16*squeeze,bend:0,
        yaw:Math.atan2(source.x-other.x,source.z-other.z)};
      mesh.rolling.quaternion.setFromAxisAngle(axis,spin).multiply(source.orientation);
      mesh.uniforms.faceDissolve.value=source.z>other.z?THREE.MathUtils.smoothstep(age,.045,.17):dissolve;
      mesh.sheen.material.uniforms.gelGlow.value=.7+1.25*dissolve;
      mesh.face.material.emissiveIntensity=.7+.65*dissolve;
      updateGelUniforms(mesh.uniforms,mesh.rolling.quaternion,motion,mesh.samples,mesh.targetSamples,mesh.faceGeometryBlend);
      mesh.root.position.set(x+(source.x-event.x)*(1-pull),y,z+(source.z-event.z)*(1-pull));
      mesh.root.scale.setScalar(radius);
    }
  }

  finishFusion(fusion) {
    for(const source of fusion.sources) if(source.meshes) this.retireBall(source.meshes);
  }

  updateFusions(game,dt) {
    let count=0;
    const dummy=this.fusionDummy;
    this.fusions=this.fusions.filter(fusion=>{
      fusion.age+=dt;
      if(fusion.age>=(fusion.quasar?quasarDuration:fusionDuration)) {this.finishFusion(fusion);return false;}
      if(fusion.quasar){this.updateQuasarPair(fusion);return true;}
      const {event,sources,age}=fusion,[a,b]=sources;
      const pose=fusionPose(age);
      const result=game.balls.find(ball=>ball.id===event.id);
      const cx=event.x+(result?result.x-event.x:0)*pose.pull;
      const cz=event.z+(result?result.z-event.z:0)*pose.pull;
      const sourceDX=b.x-a.x,sourceDZ=b.z-a.z,sourceDistance=Math.hypot(sourceDX,sourceDZ);
      const ux=sourceDistance>1e-8?sourceDX/sourceDistance:1,uz=sourceDistance>1e-8?sourceDZ/sourceDistance:0;
      const separation=Math.max(sourceDistance,(a.radius+b.radius)*(1.02+.18*pose.bridgeScale))*(1-pose.pull*.92);
      const mx=(a.x+b.x)/2,mz=(a.z+b.z)/2;
      const midpointX=THREE.MathUtils.lerp(mx,cx,pose.pull),midpointZ=THREE.MathUtils.lerp(mz,cz,pose.pull);
      const positions=[{x:midpointX-ux*separation*.5,z:midpointZ-uz*separation*.5},
        {x:midpointX+ux*separation*.5,z:midpointZ+uz*separation*.5}];
      for(let i=0;i<sources.length;i++) {
        const source=sources[i],meshes=source.meshes;
        if(!meshes) continue;
        const point=positions[i],other=positions[1-i],radius=source.radius*pose.sourceScale;
        const motion={along:1+.16*Math.sin(Math.PI*age/fusionDuration),height:.95,cross:.91,bend:0,
          yaw:Math.atan2(point.x-other.x,point.z-other.z)};
        const support=updateGelUniforms(meshes.uniforms,source.orientation,motion,meshes.samples,meshes.targetSamples,meshes.faceGeometryBlend);
        meshes.root.position.set(point.x,radius*support,point.z);
        meshes.root.scale.setScalar(radius);
      }
      const [p,q]=positions,dx=q.x-p.x,dz=q.z-p.z;
      const radius=Math.min(a.radius,b.radius),thickness=radius*(.55+.67*pose.bridgeScale);
      dummy.position.set((p.x+q.x)/2,radius*(.63+.14*pose.bridgeScale), (p.z+q.z)/2);
      dummy.rotation.set(0,Math.atan2(dx,dz),0);
      dummy.scale.set(thickness,thickness*.84,Math.max(radius*.2,Math.hypot(dx,dz)*.5+radius*.3)*pose.sourceScale);
      dummy.updateMatrix();
      this.fusionTint.set(evolution(Math.min(event.value,2048)).color).lerp(this.fusionLight.set(evolution(a.value).light),.33);
      this.fusionBridge.setMatrixAt(count,dummy.matrix);this.fusionBridge.setColorAt(count,this.fusionTint);count++;
      return true;
    });
    if(count||this.fusionBridge.count) {
      this.fusionBridge.count=count;
      this.fusionBridge.instanceMatrix.needsUpdate=this.fusionBridge.instanceColor.needsUpdate=true;
    }
  }

  lightMerge(event) {
    const strength=mergeLightProfile(event).board;
    if(strength===0)return;
    this.chainLight=Math.max(this.chainLight,strength);
    const ripple=this.echoRipples[this.echoCursor++%this.echoRipples.length];
    ripple.age=0;ripple.strength=strength;
    ripple.node.style.borderColor=event.ultimate?'#ffeeaa':(event.chain??1)>2?'#c5fcff':'#e6b7ff';
  }

  updateChainLight(dt) {
    this.chainLight*=Math.exp(-dt*2.7);
    if(this.chainLight<.004) this.chainLight=0;
    const level=this.chainLight;
    if(level!==this.lastChainLight) {
      this.floorMaterial?.color.setRGB(1+.15*level,1+.38*level,1+.64*level);
      this.chainFill.intensity=.68+.60*level;
      this.lastChainLight=level;
    }
    for(const ripple of this.echoRipples) {
      if(ripple.age>=1.05) continue;
      ripple.age+=dt;
      const t=Math.min(1,ripple.age/1.05);
      const scale=.62+t*(.58+.65*ripple.strength);
      ripple.node.style.transform='translate(-50%,-50%) scale('+scale+')';
      ripple.node.style.opacity=t===1?'0':String(Math.sin(Math.PI*t)*ripple.strength*.85);
      if(t===1)ripple.strength=0;
    }
  }

  addMergeEffect(event) {
    for(const mesh of this.effectWarmDrawQueue.splice(0)) this.disposeWarmMesh(mesh);
    this.startFusion(event);
    if(event.ultimate) {
      this.singularity.merge(event);
      if(!this.aimMotionPreference?.matches) {
        // The growing form is the reward. Keep the HUD and physical wave,
        // without the generic splash, rings or duplicate floating award.
        this.chainLight=1;
        this.chainFlourish.hidden=true;
        return;
      }
    }
    this.lightMerge(event);
    const reward = visualReward(event.value, event.ultimate, event.chain);
    if (this.effects.length >= 8) this.disposeEffect(this.effects.shift());
    const accent=evolution(Math.min(event.value,2048)).light;
    const ringColors = [event.shockwave?'#ffd951':accent, '#ffb933', accent, '#ffd264'];
    const rings = Array.from({ length: reward.rings }, (_, index) => {
      const material=this.takeRingMaterial();
      material.color.set(ringColors[index]);material.opacity=1;
      const ring = new THREE.Mesh(
        event.ultimate ? this.ultimateRingGeometry : this.effectRingGeometry,
        material,
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(event.x, 0.035 + index * 0.003, event.z);
      maskGround(ring.material,this.arena.id!=='classic');
      this.arenaRoot.add(ring);
      return ring;
    });

    const aura = createMergeAura(this.plane,event,reward,this.effectMaterials.auras.pop());
    maskGround(aura.material,this.arena.id!=='classic');
    this.arenaRoot.add(aura);
    const burst = createMergeBurst(event,reward,this.particleGeometry,this.sparkGeometry,this.effectMaterials.bursts.pop());
    for (const mesh of burst.meshes) this.arenaRoot.add(mesh);
    if(!event.sources) this.havoc.merge(event,reward);
    this.addStyleFlight(event);
    if (event.chain > 1) {
      this.chainAge = 0;
      this.chainFlourish.hidden = false;
      this.chainFlourish.dataset.level=String(Math.min(4,event.chain));
      const title=event.chain===2?'DOUBLE SPLASH!':event.chain===3?'TRIPLE TREMOR!':'BLOB HAVOC!';
      this.chainFlourish.textContent = `${title} · ${event.chain} MERGES`;
    }

    const floatingScore = document.createElement('span');
    floatingScore.className = 'merge-score';
    floatingScore.setAttribute('aria-hidden', 'true');
    floatingScore.textContent = `+${event.award ?? event.value}`;
    if (event.ultimate) {
      floatingScore.classList.add('ultimate-score');
    }
    floatingScore.style.setProperty('--reward-size', `${4 + reward.strength * 16 + reward.flourish * 9}px`);
    floatingScore.style.setProperty('--reward-glow', `${5 + reward.strength * 12 + reward.flourish * 6}px`);
    if (reward.strength >= 0.4) floatingScore.style.color = '#fff9d6';
    this.host.append(floatingScore);
    const nearby = this.effects.filter(effect => effect.age < 0.35 &&
      Math.hypot(effect.event.x - event.x, effect.event.z - event.z) < 1.5).length;
    const lane = nearby === 0 ? 0 : (nearby % 2 ? 1 : -1) * Math.ceil(nearby / 2);
    this.effects.push({ event, reward, rings, aura, burst, particles: burst.particles, floatingScore, lane,
      scoreWidth:floatingScore.offsetWidth,scoreHeight:floatingScore.offsetHeight,scoreFontSize:parseFloat(getComputedStyle(floatingScore).fontSize),
      placement:{x:0,y:0,opacity:1,minimumY:0},age:0 });
  }

  takeRingMaterial() {
    return this.effectMaterials.rings.pop()??new THREE.MeshBasicMaterial({
      transparent:true,opacity:1,side:THREE.DoubleSide,depthWrite:false,clippingPlanes:this.arenaClip,
    });
  }

  warmMergePrograms() {
    this.effectWarmStarted=true;
    // If a very quick first shot already rendered a burst, the pool is warm.
    if(this.effects.length||this.effectMaterials.auras.length) return;
    const event={id:0,value:4,radius:.4,x:0,z:0};
    const reward=visualReward(event.value);
    const ring=new THREE.Mesh(this.effectRingGeometry,this.takeRingMaterial());
    const aura=createMergeAura(this.plane,event,reward);
    const burst=createMergeBurst(event,reward,this.particleGeometry,this.sparkGeometry);
    maskGround(ring.material,this.arena.id!=='classic');
    maskGround(aura.material,this.arena.id!=='classic');
    const group=new THREE.Group();group.add(ring,aura,...burst.meshes);
    const bridgeWarm=new THREE.InstancedMesh(this.fusionBridge.geometry,this.fusionBridge.material,1);
    bridgeWarm.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array([1,1,1]),3);
    group.add(bridgeWarm);
    // The charged style glow is the remaining non-instanced textured floor
    // variant. Previously ordinary per-blob glow warmed it incidentally.
    // Include its existing material now that ordinary light is instanced, so
    // a first full-charge spawn never has to link it during play.
    if(this.styleAura?.[0]) group.add(new THREE.Mesh(this.styleAura[0].geometry,this.styleAura[0].material));
    // Compile the actual program variants against the live table's lighting,
    // without adding anything to the visible scene or generating a game event.
    // Three submits links now and polls completion asynchronously.
    try { this.renderer.compileAsync(group,this.camera,this.scene).catch(()=>{}); } catch {}
    // Some WebGL backends defer uniform/attribute initialization until the
    // first draw even after linking. Finish the exact zero-range variants on
    // the initial render, before a player can interact with a visible table.
    // Never introduce an effect-preparation draw in an interactive frame.
    for(const mesh of [...group.children]) {
      group.remove(mesh);
      mesh.geometry=mesh.geometry.clone();mesh.geometry.setDrawRange(0,0);
      mesh.frustumCulled=false;mesh.position.y=-1000;
      this.effectWarmDrawQueue.push(mesh);
    }
    this.effectMaterials.rings.push(ring.material);
    this.effectMaterials.auras.push(aura.material);
    this.effectMaterials.bursts.push(burst.materials);
  }

  disposeWarmMesh(mesh) {
    mesh.geometry.dispose();
    if(mesh.isInstancedMesh) mesh.dispose();
  }

  updateEffect(effect, dt) {
    effect.age += dt;
    const { event, reward, rings, floatingScore, lane } = effect;
    const progress = effect.age / reward.scoreDuration;
    if (progress >= 1) return false;

    const burstAge=effect.age-(event.sources?fusionBurstDelay:0);
    if(event.sources&&!effect.havocStarted&&burstAge>=0) {
      effect.havocStarted=true;this.havoc.merge(event,reward);
    }
    updateMergeAura(effect.aura, event, reward, event.shockwave?effect.age:Math.max(0,burstAge));
    if(!event.shockwave) effect.aura.visible=burstAge>=0;
    updateMergeBurst(effect.burst, event, reward, Math.max(0,burstAge), (x,z,radius,value,direction)=>
      this.jellyEffects.addLandedSplat(x,z,radius,value,direction));
    if(burstAge<0) for(const mesh of effect.burst.meshes) mesh.visible=false;
    rings.forEach((ring, index) => {
      if (event.shockwave) {
        const wave = event.shockwave;
        const trail = index * (event.ultimate ? .42 : .18);
        const fade = Math.max(0, effect.age - wave.duration) / 0.14;
        ring.visible = wave.radius - wave.startRadius >= trail && fade < 1;
        ring.scale.setScalar(Math.max(wave.startRadius, wave.radius - trail));
        ring.material.opacity = (index === 0 ? .68 : .30) * Math.max(0, 1 - fade);
        return;
      }
      const age = burstAge - index * 0.065;
      const phase = THREE.MathUtils.clamp(age / reward.burstDuration, 0, 1);
      ring.visible = age >= 0 && phase < 1;
      ring.scale.setScalar(Math.max(event.radius, effect.aura.material.uniforms.waveRadius.value - index * .16));
      ring.material.opacity = (index === 0 ? .58 : .32) * (1 - phase);
    });

    const point = new THREE.Vector3(event.x, event.radius * 2.4, event.z).applyMatrix4(this.arenaRoot.matrixWorld).project(this.camera);
    const x = (point.x + 1) / 2 * this.host.clientWidth + lane * (38 + reward.strength * 24);
    const y = (1 - point.y) / 2 * this.host.clientHeight - 14 - reward.strength * 8 - progress * (55 + reward.strength * 15);
    const bound = effect.scoreWidth / 2 + 5;
    const clearance = this.chainFlourish.hidden ? 5 : 29;
    const minimumY=(parseFloat(this.host.style.getPropertyValue('--rail-top'))||0)+clearance+effect.scoreFontSize*(event.ultimate?1.3:.8);
    effect.placement.x=THREE.MathUtils.clamp(x,bound,this.host.clientWidth-bound);
    effect.placement.y=Math.max(minimumY,y);
    effect.placement.minimumY=minimumY;
    effect.placement.opacity=Math.min(1,(1-progress)/.28);
    floatingScore.style.transform = `translate(-50%, -50%) scale(${1 + Math.sin(Math.PI * progress) * (.18 + .12 * reward.strength + .1 * reward.flourish)})`;
    return true;
  }

  clear({preserveSingularity=false}={}) {
    if(!preserveSingularity)this.singularity.clear();
    this.journeyVisual=null;
    this.clearJourneyLight();
    this.setTablePitch(0);
    this.loss.clear();
    this.transfer.clear();
    for(const fusion of this.fusions) this.finishFusion(fusion);
    this.fusions=[];this.fusionBridge.count=0;
    this.elasticRail?.clear();
    this.chainLight=0;
    this.echoCursor=0;
    for(const ripple of this.echoRipples) {ripple.age=2;ripple.strength=0;ripple.node.style.opacity='0';}
    this.updateChainLight(0);
    for (const flight of this.styleFlights) flight.node.remove();
    this.styleFlights = [];
    this.styleShown = 0;
    this.previousPressure = 0;
    if (this.ghost) { this.retireBall(this.ghost); this.ghost = null; }
    this.cancelPreparation();
    this.faceNeeds.clear();this.idleValues.clear();
    this.preparationSignature=null;
    for (const [id,meshes] of this.ballMeshes) {
      this.retireBall(meshes);this.ballMeshes.delete(id);
    }
    this.groundBlobs.clear();
    this.releaseRetiredBalls(true);
    this.rollStates.clear();
    this.jellyEffects.clear();
    this.havoc.clear();
    for (const mesh of this.styleAura) mesh.visible = false;
    this.pendingImpact = 0;
    this.pendingImpactBank = false;
    for (const puff of this.impactPuffs) puff.mesh.visible = false;
    this.chainFlourish.hidden = true;
    for (const effect of this.effects) this.disposeEffect(effect);
    this.effects = [];
  }

  applyJourneyPose() {
    const visual=this.journeyVisual;
    if(!visual||visual.reduced||visual.arriving)return;
    const {age,timing}=visual;
    for(const meshes of this.ballMeshes.values()) {
      const point=meshes.root.position;
      const intake=journeyIntake(point.x,point.z,age,timing);
      const {pull,size}=intake;
      point.set(intake.x,point.y*size+intake.y,intake.z);
      meshes.root.scale.multiplyScalar(Math.max(size,.0001));
      const stretch=1+.15*Math.sin(Math.PI*pull);
      meshes.root.scale.y*=stretch;
      meshes.root.scale.x/=Math.sqrt(stretch);
      meshes.root.scale.z/=Math.sqrt(stretch);
      meshes.face.material.emissiveIntensity+=intake.y*.12;
      meshes.sheen.material.uniforms.gelGlow.value+=intake.y*.12;
      meshes.shadow.position.x=meshes.root.position.x;meshes.shadow.position.z=meshes.root.position.z;
      meshes.shadow.scale.multiplyScalar(size*(1+.22*intake.y));
      meshes.caustic.position.x=meshes.root.position.x;meshes.caustic.position.z=meshes.root.position.z;
      meshes.caustic.material.opacity*=size/(1+intake.y);
    }
    this.groundBlobs.sync(this.ballMeshes.values());
  }

  celebrateJourneyRim() {
    this.havoc.chase({x:0,z:-5,value:maxEvolution,ultimate:true});
    this.havoc.chase({x:0,z:5,value:maxEvolution,ultimate:true});
    for(let i=0;i<18;i++) {
      const angle=i*Math.PI*2/18,slot=this.havoc.take(['#fff1a0','#72faff','#d59aff'][i%3],.60+.08*(i%3));
      Object.assign(slot,{kind:'burst',x:0,z:0,angle,reach:3.1+(i%4)*.26,size:.20+.04*(i%3),height:.15,streak:2.5});
    }
  }

  clearJourneyLight() {
    if(!this.journeyLightActive)return;
    for(const ring of this.journeyRings??[])ring.visible=false;
    if(this.journeyRail)this.journeyRail.emissive.setHex(0);
    this.chainFill.intensity=.68+.60*this.chainLight;this.lastChainLight=undefined;this.journeyLightActive=false;
  }

  updateJourneyLight() {
    const visual=this.journeyVisual;
    if(!visual||visual.reduced){this.clearJourneyLight();return;}
    const {wave,waveOpacity,rim}=visual.pulse;
    this.journeyLightActive=true;
    this.journeyRail.emissive.set('#baff78').multiplyScalar(rim*.67);
    this.chainFill.intensity=.68+.47*rim;
    this.journeyRings.forEach((ring,index)=>{
      const radius=.28+wave*8.6-index*.37;
      ring.visible=waveOpacity>.015&&radius>0;
      ring.scale.setScalar(Math.max(.01,radius));ring.material.opacity=waveOpacity*(index===0?.92:index===1?.58:.43);
    });
  }

  retireBall(meshes) {
    this.arenaRoot.remove(meshes.root);
    this.retiredBalls.push(meshes);
  }

  releaseRetiredBalls(keepWarm=false) {
    // Keep at most one previously rendered material set when a run is empty.
    // A replacement body can then reference the same linked shader program
    // before Three releases the old material's last program reference.
    const warm=keepWarm?this.retiredBalls.pop():null;
    for(const meshes of this.retiredBalls) {
      disposeBlobMesh(meshes);
    }
    this.retiredBalls=warm?[warm]:[];
  }

  cancelPreparation() {
    if(this.preparationTask===null) return;
    if(typeof window.cancelIdleCallback==='function') window.cancelIdleCallback(this.preparationTask);
    else clearTimeout(this.preparationTask);
    this.preparationTask=null;
    this.preparationJob=null;
  }

  facePrepared(value,reaction) {
    return (this.preparationStages.get(`${value}:${reaction}`)??0)>=(reaction==='blink'?4:5);
  }

  schedulePreparation(game,aiming) {
    const dragging=aiming||this.canvas.classList.contains('dragging');
    const ready=game.phase==='ready';
    if(this.preparationTask!==null) {
      const pending=this.preparationJob,needed=this.faceNeeds.has(pending?.key);
      if((this.faceNeeds.size&&!pending?.urgent)||(pending?.urgent&&!needed)||(dragging&&!needed))this.cancelPreparation();
    }
    if(this.preparationTask!==null)return;
    if(ready&&!dragging) {
      const signature=`${game.currentId}:${game.nextValue}:${game.secondNextValue}:${game.charge}:${game.balls.map(b=>b.value).join(',')}`;
      if(signature!==this.preparationSignature) {
        this.preparationSignature=signature;this.preparationQueue=likelyBlobSkins(game);
      }
    }
    const pending=entries=>entries.map(([value,reaction])=>{
      const key=`${value}:${reaction}`;
      return {value,reaction,key,stage:Math.max(this.preparationStages.get(key)??0,availableBlobPreparationStage(value,reaction))};
    }).filter(job=>job.stage<(job.reaction==='blink'?4:5));
    // Real demanded expressions can prepare while aiming, including return
    // to idle on other bodies. Predictive/background warming remains paused.
    let jobs=pending([...this.faceNeeds.values()]);
    const urgent=jobs.length>0;
    if(dragging&&!urgent)return;
    if(!urgent&&ready) {
      jobs=pending(this.preparationQueue);
      if(game.balls.length>=12)jobs.sort((a,b)=>a.stage-b.stage);
    }
    if(!urgent&&!jobs.length)jobs=pending([...this.idleValues].flatMap(value=>ready?[[value,'idle'],[value,'blink'],[value,'surprise']]:[[value,'idle'],[value,'blink']]));
    const job=jobs[0];if(!job)return;
    this.preparationJob={...job,urgent};
    const run=deadline=>{
      this.preparationTask=null;this.preparationJob=null;
      const needed=this.faceNeeds.has(job.key);
      if(urgent&&!needed)return;
      if(!urgent&&this.canvas.classList.contains('dragging'))return;
      // If idle time is scarce, allow one requested preparation stage per
      // timeout. This is asynchronous and never runs on a pointer event.
      if(deadline.timeRemaining()<4&&!(urgent&&deadline.didTimeout))return;
      if(game.phase!=='ready'&&!needed&&!this.idleValues.has(job.value))return;
      const {value,reaction,key,stage}=job;
      prepareBlobSkin(value,reaction,stage,this.renderer);
      this.preparationStages.set(key,stage+1);
    };
    this.preparationTask=typeof window.requestIdleCallback==='function'
      ?window.requestIdleCallback(run,urgent?{timeout:70}:undefined)
      :setTimeout(()=>run({timeRemaining:()=>5,didTimeout:urgent}),32);
  }

  disposeEffect(effect) {
    for (const ring of effect.rings) {
      this.arenaRoot.remove(ring);
      this.effectMaterials.rings.push(ring.material);
    }
    this.arenaRoot.remove(effect.aura);
    this.effectMaterials.auras.push(effect.aura.material);
    for (const mesh of effect.burst.meshes) { this.arenaRoot.remove(mesh); mesh.dispose(); }
    this.effectMaterials.bursts.push(effect.burst.materials);
    effect.floatingScore.remove();
  }

  updateLossFaces(dt) {
    this.faceNeeds.clear();this.idleValues.clear();
    for(const entry of this.loss.entries) {
      const {mesh}=entry;
      if(!mesh||this.loss.age>entry.start+entry.duration*.36||this.loss.age<entry.start-.24)continue;
      const reaction='surprise';
      if(!this.facePrepared(entry.value,reaction)) {
        this.faceNeeds.set(`${entry.value}:${reaction}`,[entry.value,reaction]);
        continue;
      }
      if(updateBlobFace(mesh,entry.value,reaction,dt,name=>this.facePrepared(entry.value,name))) {
        const state=this.rollStates.get(entry.id);
        if(state)entry.height=entry.scale.y*updateGelUniforms(mesh.uniforms,state.orientation,state.motion,mesh.samples,mesh.targetSamples,mesh.faceGeometryBlend);
      }
    }
  }

  render(game, aim, dt, mergeEvents, aiming = Boolean(aim), candidate = game.launchCandidate()) {
    this.setEvolutionScale(game.ultimateRadiusTarget??1);
    this.setTablePitch(game.ultimateTipAngle);
    if(!this.loss.active)this.trackMotion(game.balls);
    for (const event of mergeEvents) this.addMergeEffect(event);
    this.effects = this.effects.filter(effect => {
      if (this.updateEffect(effect, dt)) return true;
      this.disposeEffect(effect);
      return false;
    });
    this.updateFusions(game,dt);
    this.elasticRail?.update(dt);
    this.updateChainLight(dt);
    layoutMergeAwards(this.effects,this.viewWidth);
    for(const {floatingScore,placement} of this.effects) {
      floatingScore.style.left=`${placement.x}px`;
      floatingScore.style.top=`${placement.y}px`;
      floatingScore.style.opacity=String(placement.opacity);
    }
    this.transfer.update(game, dt, aiming || Boolean(aim));
    this.updateAim(game, aim, dt, candidate);
    if(!this.loss.active)this.syncBalls(game, aim, aiming, dt, candidate);
    if(game.phase==='gameover') {
      if(!this.loss.active)this.loss.begin(game,this.ballMeshes);
      if(!this.loss.complete) {
        this.updateLossFaces(dt);
        this.loss.update(dt);
        if(this.loss.complete)this.groundBlobs.clear();
        else this.groundBlobs.sync(this.ballMeshes.values());
      }
    }
    this.syncGhost(game, candidate, aim, dt);
    this.jellyEffects.update(dt);
    this.updateImpactPuffs(dt);
    this.havoc.update(dt);
    if (!this.chainFlourish.hidden) {
      this.chainAge += dt;
      const phase = this.chainAge / 1.10;
      this.chainFlourish.hidden = phase >= 1;
      this.chainFlourish.style.opacity = String(Math.min(1, Math.max(0, (1 - phase) / .32)));
      this.chainFlourish.style.transform = `translateX(-50%) scale(${1 + .21 * Math.sin(Math.min(1, phase * 3) * Math.PI)})`;
    }
    this.updateStyle(game, dt);
    this.applyJourneyPose();
    this.updateJourneyLight();
    const warm=this.effectWarmDrawQueue.splice(0);
    const beforeInput=game.phase==='ready'&&!aiming&&!this.canvas.classList.contains('dragging');
    if(beforeInput) for(const mesh of warm) this.scene.add(mesh);
    this.renderer.render(this.scene, this.camera);
    this.singularity.draw(this,dt);
    for(const mesh of warm) {this.scene.remove(mesh);this.disposeWarmMesh(mesh);}
    this.releaseRetiredBalls(this.ballMeshes.size===0);
    if(!this.loss.active||!this.loss.complete&&this.faceNeeds.size)this.schedulePreparation(game,aiming);
  }
}
