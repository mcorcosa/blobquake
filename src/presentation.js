import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { config, fullCharge } from './game.js';
import { createStyleGauge } from './style-gauge.js';
import { visualReward } from './feedback.js';
import { evolution } from './roster.js';
import { createBlobMesh, disposeBlobMesh, updateBlobFace, uprightOrientation, blobLighting, likelyBlobSkins, prepareBlobSkin } from './blobs.js';
import { JellyEffects, newJellyMotion, newTrailState, registerJellyImpact, updateJellyMotion } from './jelly-motion.js';
import { updateGelUniforms } from './gel-deform.js';
import { predictShot, sampleAimPath, aimDotLimit } from './aim-prediction.js';
import { createMergeAura, updateMergeAura, createMergeBurst, updateMergeBurst } from './spectacle.js';
import { getArena, fitsArena } from './arenas.js';

const tableStyle = Object.freeze({
  surround: .64,
  tilt: THREE.MathUtils.degToRad(30),
  fov: 27,
  apronBottom: -.90,
  railTop: .31,
  viewMargin: 0.97,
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

let outlinePoints;
export function tableOutlinePoints(arena = getArena('classic')) {
  if(arena.id!=='classic') return arena.outline.flatMap(({x,z})=>[-.90,.32].flatMap(y=>[
    new THREE.Vector3(x-.35,y,z-.35),new THREE.Vector3(x-.35,y,z+.35),
    new THREE.Vector3(x+.35,y,z-.35),new THREE.Vector3(x+.35,y,z+.35),
  ]));
  if (!outlinePoints) {
    outlinePoints = tableShell.flatMap(([width, height, depth, corner, , x, y, z]) => {
      const geometry = new RoundedBoxGeometry(width, height, depth, 3, corner);
      const positions = geometry.attributes.position;
      const points = Array.from({ length: positions.count }, (_, i) =>
        new THREE.Vector3(positions.getX(i) + x, positions.getY(i) + y, positions.getZ(i) + z));
      geometry.dispose();
      return points;
    });
  }
  return outlinePoints;
}

export function fitPoolCamera(camera, width, height, arena) {
  camera.fov = tableStyle.fov;
  camera.aspect = width / height;
  const tangent = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const horizontalMargin = 1 - 2 * Math.min(2.5, width * .02) / width;
  const c = Math.cos(tableStyle.tilt), s = Math.sin(tableStyle.tilt);
  const cameraTarget = new THREE.Vector3(0, -.28, .36);
  const cameraDirection = new THREE.Vector3(0, c, s);
  const cameraUp = new THREE.Vector3(0, s, -c);
  const cameraRight = new THREE.Vector3().crossVectors(cameraUp, cameraDirection);
  let distance = 0;
  // Fit the real rounded shell rather than the unused corners of an oversized box.
  const offset = new THREE.Vector3();
  for (const point of tableOutlinePoints(arena)) {
    offset.copy(point).sub(cameraTarget);
    const depth = offset.dot(cameraDirection);
    const horizontal = Math.abs(offset.dot(cameraRight)) / (tangent * camera.aspect * horizontalMargin);
    const vertical = Math.abs(offset.dot(cameraUp)) / (tangent * tableStyle.viewMargin);
    distance = Math.max(distance, depth + Math.max(horizontal, vertical));
  }
  camera.position.copy(cameraTarget).addScaledVector(cameraDirection, distance);
  camera.lookAt(cameraTarget);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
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
    this.host = host;
    this.scene = new THREE.Scene();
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
    this.drawGauge = createStyleGauge(host);
    this.styleTime = 0;

    this.plane = new THREE.PlaneGeometry(1, 1);
    this.particleGeometry = new THREE.SphereGeometry(1, 9, 6);
    this.sparkGeometry = new THREE.OctahedronGeometry(1, 0);
    this.effectRingGeometry = new THREE.RingGeometry(.965, 1, 56);
    this.ultimateRingGeometry = new THREE.RingGeometry(.96, 1, 76);
    this.arenaClip = [
      new THREE.Plane(new THREE.Vector3(1, 0, 0), config.halfWidth),
      new THREE.Plane(new THREE.Vector3(-1, 0, 0), config.halfWidth),
      new THREE.Plane(new THREE.Vector3(0, 0, 1), config.halfLength),
      new THREE.Plane(new THREE.Vector3(0, 0, -1), config.halfLength),
    ];
    this.shadowMaterial = new THREE.MeshBasicMaterial({
      map: radialTexture(), transparent: true, depthWrite: false,
    });
    this.causticMap = causticTexture();
    this.blobGlowMap = blobGlowTexture();
    this.styleAura = [this.plane, this.ultimateRingGeometry, this.effectRingGeometry].map((geometry, index) => {
      const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
        map: index === 0 ? this.causticMap : null, color: index === 1 ? '#f6ffb5' : '#caff27',
        transparent: true, depthWrite: false, toneMapped: false,
        blending: THREE.AdditiveBlending, clippingPlanes: this.arenaClip,
      }));
      mesh.rotation.x = -Math.PI / 2;
      mesh.visible = false;
      this.scene.add(mesh);
      return mesh;
    });
    this.ballMeshes = new Map();
    this.retiredBalls = [];
    this.effectMaterials = {rings:[],auras:[],bursts:[]};
    this.effectWarmStarted = false;
    this.effectWarmDrawQueue = [];
    this.preparationStages = new Map();
    this.preparationQueue = [];
    this.preparationTask = null;
    this.rollStates = new Map();
    this.effects = [];
    this.pendingImpact = 0;
    this.impactCursor = 0;
    const impactGeometry = new THREE.RingGeometry(.78, 1, 32);
    this.impactPuffs = Array.from({ length: 12 }, () => {
      const mesh = new THREE.Mesh(impactGeometry, new THREE.MeshBasicMaterial({
        transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending, clippingPlanes: this.arenaClip,
      }));
      mesh.rotation.x = -Math.PI / 2;
      mesh.visible = false;
      this.scene.add(mesh);
      return { mesh, age: 1 };
    });
    this.chainFlourish = document.createElement('div');
    this.chainFlourish.className = 'chain-flourish';
    this.chainFlourish.setAttribute('aria-hidden', 'true');
    this.chainFlourish.hidden = true;
    this.host.append(this.chainFlourish);
    this.chainAge = 0;
    this.jellyEffects = new JellyEffects(this.scene);
    this.feltTexture=floorTexture();
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

    this.addLighting();
    this.addAimMarkers();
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
    this.scene.add(shadow);

    // A thick molded apron, inset front panel and layered lip give the table depth.
    for (const spec of tableShell) box(this.scene, ...spec);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(width, length),
      new THREE.MeshBasicMaterial({ map: this.feltTexture }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0.011;
    this.scene.add(floor);

    for (const sign of [-1, 1]) {
      box(this.scene, .16, .28, length, .065, '#7540f5', sign * (halfWidth + .08), .12, 0);
      box(this.scene, width + .26, .28, .16, .065, '#7540f5', 0, .12, sign * (halfLength + .08));
    }

    const inlayGeometry = new THREE.BoxGeometry(.09, .018, .028);
    const inlayMaterial = new THREE.MeshStandardMaterial({ color: '#d8badd', roughness: .38, metalness: .24 });
    for (const sign of [-1, 1]) {
      for (const z of [-4.8, -2.4, 0, 2.4, 4.8]) {
        const mark = new THREE.Mesh(inlayGeometry, inlayMaterial);
        mark.position.set(sign * (halfWidth + .24), tableStyle.railTop + .009, z);
        this.scene.add(mark);
      }
    }
    const bulb = new THREE.SphereGeometry(.067, 12, 8);
    const bulbMaterial = new THREE.MeshStandardMaterial({ color: '#f5ff9b', emissive: '#d6fa4a' });
    for (const x of [-.26, 0, .26]) {
      const led = new THREE.Mesh(bulb, bulbMaterial);
      led.position.set(x, -.23, outerLength / 2 + .14);
      this.scene.add(led);
    }
  }

  setTable(arena) {
    if(this.arena?.id===arena.id) return;
    for(const mesh of this.tableMeshes??[]) {
      this.scene.remove(mesh);
      if(mesh.geometry!==this.plane) mesh.geometry?.dispose();
      if(mesh.material!==this.shadowMaterial) mesh.material?.dispose();
    }
    this.arena=arena;
    const before=new Set(this.scene.children);
    if(arena.id==='classic') this.addTable(); else this.addShapedTable(arena);
    this.tableMeshes=this.scene.children.filter(mesh=>!before.has(mesh));
    const shaped=arena.id!=='classic';
    this.host.classList.toggle('shaped-table',shaped);
    for(const material of [this.jellyEffects.trailMesh.material,this.zoneFill.material,this.zoneHalo.material,this.zoneOutline.material,
      ...this.impactPuffs.map(p=>p.mesh.material), ...this.styleAura.map(mesh=>mesh.material)]) maskGround(material,shaped);
    this.aimCache=null;
    this.viewWidth=0;
    this.resize();
  }

  addShapedTable(arena) {
    const shape=outlineShape(arena);
    const shell=new THREE.Mesh(new THREE.ExtrudeGeometry(shape,{depth:.64,bevelEnabled:true,bevelThickness:.13,bevelSize:.28,bevelSegments:3,steps:1}),
      new THREE.MeshPhysicalMaterial({color:'#42194d',roughness:.36,metalness:.10,clearcoat:.6}));
    shell.rotation.x=-Math.PI/2;shell.position.y=-.78;this.scene.add(shell);
    const floorGeometry=new THREE.ShapeGeometry(shape);
    const positions=floorGeometry.attributes.position,uv=floorGeometry.attributes.uv;
    for(let i=0;i<positions.count;i++) uv.setXY(i,positions.getX(i)/7.6+.5,positions.getY(i)/13.2+.5);
    const floor=new THREE.Mesh(floorGeometry,new THREE.MeshBasicMaterial({map:this.feltTexture,stencilWrite:true,stencilRef:1,
      stencilFunc:THREE.AlwaysStencilFunc,stencilZPass:THREE.ReplaceStencilOp}));
    floor.rotation.x=-Math.PI/2;floor.position.y=.011;floor.renderOrder=-2;this.scene.add(floor);
    const rail=new THREE.Mesh(shapedRail(arena,[[0,.01],[0,.15],[.035,.25],[.10,.30],[.19,.29],[.25,.23],[.28,.13],[.28,-.05]]),
      new THREE.MeshPhysicalMaterial({color:'#7540f5',roughness:.25,metalness:.08,clearcoat:.9,clearcoatRoughness:.17,side:THREE.DoubleSide}));
    this.scene.add(rail);
    const rim=new THREE.Mesh(shapedRail(arena,[[.238,.22],[.265,.17],[.287,.03],[.288,-.02]]),
      new THREE.MeshStandardMaterial({color:'#491665',roughness:.36,side:THREE.DoubleSide}));
    this.scene.add(rim);
    const axisIntersections=(axis,other)=>arena.segments.flatMap(edge=>{
      const {a,b}=edge,delta=b[axis]-a[axis];
      if(Math.abs(delta)<1e-8||a[axis]*b[axis]>0) return [];
      const t=-a[axis]/delta; return [{[axis]:0,[other]:a[other]+t*(b[other]-a[other]),edge}];
    }).sort((a,b)=>a[other]-b[other]);
    const vertical=axisIntersections('x','z'),horizontal=axisIntersections('z','x');
    for(const p of [vertical[0],vertical.at(-1),horizontal[0],horizontal.at(-1)]) {
      const marker=new THREE.Mesh(new THREE.BoxGeometry(.14,.07,.14),new THREE.MeshStandardMaterial({color:'#d6fa4a',metalness:.18,roughness:.27}));
      marker.position.set(p.x-p.edge.nx*.15,.30,p.z-p.edge.nz*.15);marker.rotation.y=Math.PI/4;this.scene.add(marker);
    }
    for(const o of arena.obstacles) this.addObstacle(o);
  }

  addObstacle(o) {
    const crater=o.kind==='crater';
    const make=(radius,height,y,color,emissive=0x000000)=>{
      const mesh=new THREE.Mesh(new THREE.CylinderGeometry(radius,radius,height,48),new THREE.MeshPhysicalMaterial({color,emissive,roughness:.26,clearcoat:.8}));
      mesh.position.set(o.x,y,o.z);this.scene.add(mesh);return mesh;
    };
    make(o.radius,.32,.16,'#482164');
    const top=make(o.radius*.91,.15,.365,crater?'#a9350b':'#d6fa4a',crater?'#80310b':'#314407');
    if(crater) {
      const rim=new THREE.Mesh(new THREE.TorusGeometry(o.radius*.85,o.radius*.13,12,56),new THREE.MeshPhysicalMaterial({color:'#8a46db',clearcoat:1,roughness:.25}));
      rim.rotation.x=Math.PI/2;rim.position.set(o.x,.43,o.z);this.scene.add(rim);
      this.lavaMap??=lavaTexture();
      const lava=new THREE.Mesh(new THREE.CircleGeometry(o.radius*.75,48),new THREE.MeshBasicMaterial({map:this.lavaMap}));
      lava.rotation.x=-Math.PI/2;lava.position.set(o.x,.448,o.z);this.scene.add(lava);
    } else {
      top.scale.y=1.05;
      const cap=new THREE.Mesh(new THREE.SphereGeometry(o.radius*.91,32,12,0,Math.PI*2,0,Math.PI/2),new THREE.MeshPhysicalMaterial({color:'#d6fa4a',roughness:.19,clearcoat:1,emissive:'#293604'}));
      cap.scale.y=.25;cap.position.set(o.x,.44,o.z);this.scene.add(cap);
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
    this.scene.add(this.protectedZone);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.9, 1, 48),
      new THREE.MeshBasicMaterial({ color: '#d8ffed', transparent: true, opacity: .73, depthWrite: false, side: THREE.DoubleSide }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = .038;
    this.spawnRing = ring;
    this.scene.add(ring);

    this.blockedMarker = new THREE.Group();
    const blockedStyle = { color: '#ff5e63', transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide };
    const footprint = new THREE.Mesh(
      new THREE.CircleGeometry(1, 48),
      new THREE.MeshBasicMaterial({ ...blockedStyle, opacity: 0.14 }),
    );
    const outline = new THREE.Mesh(
      new THREE.RingGeometry(.94, 1, 80),
      new THREE.MeshBasicMaterial({ ...blockedStyle, opacity: 1 }),
    );
    footprint.rotation.x = outline.rotation.x = -Math.PI / 2;
    footprint.renderOrder = 8;
    outline.renderOrder = 9;
    this.blockedMarker.add(footprint, outline);
    this.blockedMarker.visible = false;
    this.scene.add(this.blockedMarker);

    const geometry = new THREE.SphereGeometry(0.057, 10, 8);
    this.aimDots = Array.from({ length: aimDotLimit }, () => {
      const dot = new THREE.Mesh(
        geometry,
        new THREE.MeshBasicMaterial({ color: '#d8ffdf', transparent: true, opacity: 0.8, depthWrite: false, toneMapped: false }),
      );
      dot.visible = false;
      this.scene.add(dot);
      return dot;
    });
    this.aimCache = null;
    this.aimColor = new THREE.Color();
    this.aimWhite = new THREE.Color('#fff9dc');
  }

  resize() {
    const width = this.host.clientWidth;
    const height = this.host.clientHeight;
    if (!width || !height) return;
    if (this.viewWidth === width && this.viewHeight === height) return;
    this.viewWidth = width;
    this.viewHeight = height;
    fitPoolCamera(this.camera, width, height,this.arena);
    // The glass assembly meets the real projected rail as the camera refits.
    const farRail = new THREE.Vector3(outerWidth / 2, tableStyle.railTop, -outerLength / 2).project(this.camera);
    this.host.style.setProperty('--rail-width', `${farRail.x * width}px`);
    this.host.style.setProperty('--rail-top', `${(1 - farRail.y) * height / 2}px`);
    this.renderer.setSize(width, height, false);
    this.onResize?.();
    for (const effect of this.effects) effect.scoreWidth = effect.floatingScore.offsetWidth;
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
    const shadow = new THREE.Mesh(this.plane, this.shadowMaterial);
    shadow.rotation.x = -Math.PI / 2;
    shadow.renderOrder = -3;
    const { color, light, finish } = evolution(value);
    const lightMaterial = new THREE.MeshBasicMaterial({
      map: this.blobGlowMap, color: new THREE.Color(color).lerp(new THREE.Color(light), finish==='smoked'?.95:.46).multiplyScalar(finish==='opal'?.72:1),
      transparent:true, opacity:.30, depthWrite:false, toneMapped:false, blending:THREE.AdditiveBlending, clippingPlanes:this.arenaClip,
    });
    maskGround(lightMaterial,this.arena.id!=='classic');
    const caustic = new THREE.Mesh(this.plane, lightMaterial);
    caustic.rotation.x = -Math.PI / 2;
    caustic.renderOrder = -2;
    this.scene.add(root, shadow, caustic);
    return { root, ...creature, shadow, caustic };
  }

  trackMotion(balls) {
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
          trail: newTrailState(ball.x, ball.z, ball.id, ball.value), gelDirty: true };
        this.rollStates.set(ball.id, state);
      }
      const waveHit = ball.reaction === 'terror' && (state.reaction !== 'terror' || ball.reactionFor > state.reactionFor + .001);
      const impact = registerJellyImpact(state.motion, state.vx, state.vz, ball, waveHit);
      if (impact > 0) {
        this.jellyEffects.recordImpact(ball, state.vx, state.vz, state.trail, impact, waveHit);
        this.recordImpactPuff(ball, impact, waveHit);
        if (!waveHit) this.pendingImpact = Math.max(this.pendingImpact, impact);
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

  recordImpactPuff(ball, strength, waveHit) {
    const puff = this.impactPuffs[this.impactCursor];
    this.impactCursor = (this.impactCursor + 1) % this.impactPuffs.length;
    Object.assign(puff, { age: 0, radius: ball.radius, strength, waveHit });
    puff.mesh.position.set(ball.x, .041, ball.z);
    puff.mesh.material.color.set(waveHit ? '#fff0a0' : ballColor(ball.value));
    puff.mesh.visible = true;
  }

  takeImpact() {
    const strength = this.pendingImpact;
    this.pendingImpact = 0;
    return strength;
  }

  updateImpactPuffs(dt) {
    for (const puff of this.impactPuffs) {
      if (!puff.mesh.visible) continue;
      puff.age += dt;
      const phase = puff.age / (puff.waveHit ? .28 : .20);
      puff.mesh.visible = phase < 1;
      puff.mesh.material.opacity = Math.max(0, 1 - phase) * (.28 + puff.strength * .43);
      puff.mesh.scale.setScalar(puff.radius * (1.1 + (1 - (1 - Math.min(1, phase)) ** 2) * (1.3 + puff.strength * .7)));
    }
  }

  syncBalls(game, aim, aiming, dt) {
    const { balls } = game;
    const live = new Set(balls.map(ball => ball.id));
    for (const [id, meshes] of this.ballMeshes) {
      if (live.has(id)) continue;
      this.retireBall(meshes);
      this.ballMeshes.delete(id);
    }
    for (const ball of balls) {
      const speed = Math.hypot(ball.vx, ball.vz);
      const reaction = game.currentId === ball.id && aiming ? 'aim' :
        ball.reactionFor > 0 ? ball.reaction : speed > 0 ? 'roll' : 'idle';
      if (!this.ballMeshes.has(ball.id)) this.ballMeshes.set(ball.id, this.createBallMeshes(ball.value,reaction));
      const meshes = this.ballMeshes.get(ball.id);
      const { root, rolling, shadow, caustic } = meshes;
      const effect = this.effects.find(effect => effect.event.id === ball.id);
      const phase = effect ? Math.min(1, effect.age / effect.reward.growthDuration) : 1;
      const eased = phase * phase * (3 - 2 * phase);
      const radius = effect ? THREE.MathUtils.lerp(effect.event.previousRadius, ball.radius, eased) : ball.radius;
      const lighting=blobLighting(radius);
      const state = this.rollStates.get(ball.id);
      const expressionChanged = updateBlobFace(meshes, ball.value, reaction);
      const motion = updateJellyMotion(state.motion, ball, game.currentId === ball.id ? aim : null, dt);
      if (expressionChanged || state.gelDirty || state.gelAlong !== motion.along || state.gelCross !== motion.cross ||
          state.gelHeight !== motion.height || state.gelYaw !== motion.yaw || state.gelBend !== motion.bend) {
        state.support = updateGelUniforms(meshes.uniforms, state.orientation, motion, meshes.samples);
        state.gelAlong = motion.along;
        state.gelCross = motion.cross;
        state.gelHeight = motion.height;
        state.gelYaw = motion.yaw;
        state.gelBend = motion.bend;
        state.gelDirty = false;
      }
      // The body and all facial vertices are warped together in the shader;
      // the outer transform supplies only physical size and stable ground contact.
      root.scale.setScalar(radius);
      meshes.face.material.emissiveIntensity=lighting.bodyEmission;
      meshes.sheen.material.uniforms.gelGlow.value=lighting.gelGlow;
      rolling.quaternion.copy(state.orientation);
      root.position.set(ball.x, radius * state.support, ball.z);
      shadow.position.set(ball.x + radius * .15, .014, ball.z + radius * .17);
      shadow.rotation.set(-Math.PI / 2, 0, motion.yaw);
      shadow.scale.set(radius * 2.9, radius * (2.75 + Math.max(0, motion.along - 1) * .55), 1);
      caustic.position.set(ball.x, .016, ball.z);
      caustic.rotation.set(-Math.PI / 2, 0, motion.yaw);
      caustic.scale.set(lighting.floorDiameter, lighting.floorDiameter*(1+Math.max(0,motion.along-1)*.12), 1);
      caustic.material.opacity=lighting.floorOpacity;
    }
  }

  updateProtectedZone(game, dt) {
    const lost = game.phase === 'gameover';
    const warning = game.spawnWarning && !lost;
    this.zonePulseAge = warning ? (this.zoneWarning ? this.zonePulseAge + dt : 0) : 0;
    this.zoneWarning = warning;
    const pulse = warning ? .5 + .5 * Math.sin(this.zonePulseAge * Math.PI * 2 / .88) : 0;
    this.protectedZone.position.set(0, 0, game.settings.spawnZ);
    this.protectedZone.scale.set(game.settings.spawnZoneRadius, 1, game.settings.spawnZoneRadius);
    this.zoneFill.material.color.set(lost ? '#ff555d' : warning ? '#ffac35' : '#b2ec3c');
    this.zoneHalo.material.color.set(lost ? '#ff555d' : warning ? '#ffb948' : '#d6fa4a');
    this.zoneOutline.material.color.set(lost ? '#ff777b' : warning ? '#ffdc6b' : '#e5ff78');
    this.zoneFill.material.opacity = lost ? .15 : warning ? .11 + .09 * pulse : .025;
    this.zoneHalo.material.opacity = lost ? .35 : warning ? .18 + .32 * pulse : .09;
    this.zoneOutline.material.opacity = warning ? .78 + .22 * pulse : .92;
    this.zoneHalo.scale.setScalar(1 + .055 * pulse);
    this.blockedMarker.visible = lost;
    if (lost) {
      this.blockedMarker.position.set(0, .035, game.settings.spawnZ);
      this.blockedMarker.scale.setScalar(game.settings.spawnZoneRadius);
    }
  }

  updateStyle(game, dt) {
    this.styleTime += dt;
    this.drawGauge(game.charge, this.styleTime);
    const field = game.implosion;
    const wave = game.shockwaves.find(w => w.style);
    const shooter = game.phase === 'ready' && game.charge === fullCharge ? game.currentBall :
      game.shot?.charge === fullCharge && !game.shot.contacted ? game.balls.find(b => b.id === game.launchId) : null;
    const center = field || wave || shooter;
    for (const mesh of this.styleAura) mesh.visible = !!center;
    if (!center) return;
    const pulse = .5 + .5 * Math.sin(this.styleTime * 10);
    const phase = shooter ? pulse : center.age / center.duration;
    const radius = shooter ? shooter.radius * (1.32 + .16 * pulse) :
      field ? field.reach * (1 - .85 * phase) : wave.radius;
    const opacity = wave ? Math.min(1, (1 - phase) * 3) : .74 + .26 * phase;
    const [glow, rim, echo] = this.styleAura;
    for (const mesh of this.styleAura) mesh.position.set(center.x, .048, center.z);
    glow.scale.setScalar(radius * 3.9);
    glow.material.opacity = opacity * (shooter ? 1 : .68);
    rim.scale.setScalar(radius);
    rim.material.opacity = opacity;
    echo.scale.setScalar(field ? radius * .7 : wave ? radius * .78 : radius * (1.08 + .32 * pulse));
    echo.material.opacity = opacity * (shooter ? .85 - .7 * pulse : .66);
  }

  updateAim(game, aim, dt = 0) {
    const ball = game.currentBall;
    this.spawnRing.visible = game.phase === 'ready' && !!ball;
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
        dot.position.set(ball.x, .059, z);
        dot.material.color.set('#d8ffdf');
        dot.material.opacity = .43 * (1 - i * .07);
        dot.scale.setScalar(.76);
        dot.visible = true;
      }
      return;
    }
    const board = game.balls.map(b => `${b.id}/${b.value}/${b.x}/${b.z}/${b.vx}/${b.vz}`).join(';');
    const key = `${game.currentId}:${game.charge}:${aim.dx}:${aim.dz}:${aim.power}:${board}`;
    if (this.aimCache?.key !== key) {
      const path = predictShot(game, aim);
      this.aimCache = { key, path, dots: sampleAimPath(path, ball.radius + .18) };
    }
    const { dots } = this.aimCache;
    const power = aim.power;
    // Interpolate hue while keeping saturation vivid at intermediate pulls.
    const color = this.aimColor.setHSL(.56 - power * .51, .96, .55, THREE.SRGBColorSpace);
    for (let i = 0; i < dots.length; i++) {
      const point = dots[i], dot = this.aimDots[i];
      const merge = point.kind === 'merge';
      dot.position.set(point.x, merge ? .10 : point.outgoing ? .084 : .059, point.z);
      dot.material.color.copy(color).lerp(this.aimWhite, merge ? .56 : point.outgoing ? .30 : 0);
      dot.material.opacity = merge ? 1 : .72 + .28 * power;
      dot.scale.setScalar((.85 + .75 * power) * (merge ? 1.48 : point.outgoing ? .86 : 1));
      dot.visible = true;
    }
  }

  addMergeEffect(event) {
    for(const mesh of this.effectWarmDrawQueue.splice(0)) this.disposeWarmMesh(mesh);
    const reward = visualReward(event.value, event.ultimate, event.chain);
    if (this.effects.length >= 8) this.disposeEffect(this.effects.shift());
    const ringColors = ['#ffd951', '#ffb933', '#ffe28b', '#ffd264'];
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
      this.scene.add(ring);
      return ring;
    });

    const aura = createMergeAura(this.plane,event,reward,this.effectMaterials.auras.pop());
    maskGround(aura.material,this.arena.id!=='classic');
    this.scene.add(aura);
    const burst = createMergeBurst(event,reward,this.particleGeometry,this.sparkGeometry,this.effectMaterials.bursts.pop());
    for (const mesh of burst.meshes) this.scene.add(mesh);
    if (event.chain > 1) {
      this.chainAge = 0;
      this.chainFlourish.hidden = false;
      this.chainFlourish.textContent = `CHAIN REACTION! · ${event.chain} MERGES`;
    }

    const floatingScore = document.createElement('span');
    floatingScore.className = 'merge-score';
    floatingScore.setAttribute('aria-hidden', 'true');
    floatingScore.textContent = `+${event.award ?? event.value}`;
    if (event.ultimate) {
      floatingScore.classList.add('ultimate-score');
      const title = document.createElement('strong');
      title.textContent = 'ULTIMATE BLOBQUAKE!';
      floatingScore.prepend(title);
    }
    floatingScore.style.setProperty('--reward-size', `${4 + reward.strength * 16 + reward.flourish * 6}px`);
    floatingScore.style.setProperty('--reward-glow', `${5 + reward.strength * 12 + reward.flourish * 6}px`);
    if (reward.strength >= 0.4) floatingScore.style.color = '#fff9d6';
    this.host.append(floatingScore);
    const nearby = this.effects.filter(effect => effect.age < 0.35 &&
      Math.hypot(effect.event.x - event.x, effect.event.z - event.z) < 1.5).length;
    const lane = nearby === 0 ? 0 : (nearby % 2 ? 1 : -1) * Math.ceil(nearby / 2);
    const flash = event.ultimate ? document.createElement('div') : null;
    if (flash) {
      flash.className = 'quake-flash';
      this.host.prepend(flash);
    }
    this.effects.push({ event, reward, rings, aura, burst, particles: burst.particles, floatingScore, lane, scoreWidth: floatingScore.offsetWidth, flash, age: 0 });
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

    updateMergeAura(effect.aura, event, reward, effect.age);
    updateMergeBurst(effect.burst, event, reward, effect.age);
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
      const age = effect.age - index * 0.065;
      const phase = THREE.MathUtils.clamp(age / reward.burstDuration, 0, 1);
      ring.visible = age >= 0 && phase < 1;
      ring.scale.setScalar(Math.max(event.radius, effect.aura.material.uniforms.waveRadius.value - index * .16));
      ring.material.opacity = (index === 0 ? .58 : .32) * (1 - phase);
    });
    if (effect.flash) effect.flash.style.opacity = String(Math.max(0, .48 * (1 - effect.age / .42)));

    const point = new THREE.Vector3(event.x, event.radius * 2.4, event.z).project(this.camera);
    const x = (point.x + 1) / 2 * this.host.clientWidth + lane * (38 + reward.strength * 24);
    const y = (1 - point.y) / 2 * this.host.clientHeight - 14 - reward.strength * 8 - progress * (55 + reward.strength * 15);
    const bound = effect.scoreWidth / 2 + 5;
    floatingScore.style.left = `${THREE.MathUtils.clamp(x, bound, this.host.clientWidth - bound)}px`;
    const clearance = this.chainFlourish.hidden ? 5 : 29;
    floatingScore.style.top = `max(calc(var(--rail-top) + ${clearance}px + ${event.ultimate ? 1.3 : .8}em), ${y}px)`;
    floatingScore.style.opacity = String(Math.min(1, (1 - progress) / 0.28));
    floatingScore.style.transform = `translate(-50%, -50%) scale(${1 + Math.sin(Math.PI * progress) * (.18 + .12 * reward.strength + .1 * reward.flourish)})`;
    return true;
  }

  clear() {
    this.cancelPreparation();
    this.preparationSignature=null;
    for (const meshes of this.ballMeshes.values()) {
      this.retireBall(meshes);
    }
    this.ballMeshes.clear();
    this.releaseRetiredBalls(true);
    this.rollStates.clear();
    this.jellyEffects.clear();
    this.pendingImpact = 0;
    for (const puff of this.impactPuffs) puff.mesh.visible = false;
    this.chainFlourish.hidden = true;
    for (const effect of this.effects) this.disposeEffect(effect);
    this.effects = [];
  }

  retireBall(meshes) {
    this.scene.remove(meshes.root,meshes.shadow,meshes.caustic);
    this.retiredBalls.push(meshes);
  }

  releaseRetiredBalls(keepWarm=false) {
    // Keep at most one previously rendered material set when a run is empty.
    // A replacement body can then reference the same linked shader program
    // before Three releases the old material's last program reference.
    const warm=keepWarm?this.retiredBalls.pop():null;
    for(const meshes of this.retiredBalls) {
      disposeBlobMesh(meshes);meshes.caustic.material.dispose();
    }
    this.retiredBalls=warm?[warm]:[];
  }

  cancelPreparation() {
    if(this.preparationTask===null) return;
    if(typeof window.cancelIdleCallback==='function') window.cancelIdleCallback(this.preparationTask);
    else clearTimeout(this.preparationTask);
    this.preparationTask=null;
  }

  schedulePreparation(game,aiming) {
    if(game.phase!=='ready'||aiming||this.canvas.classList.contains('dragging')) {this.cancelPreparation();return;}
    const signature=`${game.currentId}:${game.nextValue}:${game.balls.map(b=>b.value).join(',')}`;
    if(signature!==this.preparationSignature) {
      this.preparationSignature=signature;
      this.preparationQueue=likelyBlobSkins(game);
    }
    if(this.preparationTask!==null) return;
    // Alternate CPU and upload work through idle opportunities, never perform
    // a batch on a render frame or as a blocking startup step.
    const job=this.preparationQueue.find(([v,r])=>(this.preparationStages.get(`${v}:${r}`)??0)<4);
    if(!job) return;
    const run=deadline=>{
      this.preparationTask=null;
      if(game.phase!=='ready'||this.canvas.classList.contains('dragging')||deadline.timeRemaining()<4) return;
      const [value,reaction]=job,key=`${value}:${reaction}`,stage=this.preparationStages.get(key)??0;
      prepareBlobSkin(value,reaction,stage,this.renderer);
      this.preparationStages.set(key,stage+1);
    };
    this.preparationTask=typeof window.requestIdleCallback==='function'?window.requestIdleCallback(run):setTimeout(()=>run({timeRemaining:()=>5}),32);
  }

  disposeEffect(effect) {
    for (const ring of effect.rings) {
      this.scene.remove(ring);
      this.effectMaterials.rings.push(ring.material);
    }
    this.scene.remove(effect.aura);
    this.effectMaterials.auras.push(effect.aura.material);
    for (const mesh of effect.burst.meshes) { this.scene.remove(mesh); mesh.dispose(); }
    this.effectMaterials.bursts.push(effect.burst.materials);
    effect.floatingScore.remove();
    effect.flash?.remove();
  }

  render(game, aim, dt, mergeEvents, aiming = Boolean(aim)) {
    this.trackMotion(game.balls);
    for (const event of mergeEvents) this.addMergeEffect(event);
    this.effects = this.effects.filter(effect => {
      if (this.updateEffect(effect, dt)) return true;
      this.disposeEffect(effect);
      return false;
    });
    this.syncBalls(game, aim, aiming, dt);
    this.jellyEffects.update(dt);
    this.updateImpactPuffs(dt);
    if (!this.chainFlourish.hidden) {
      this.chainAge += dt;
      const phase = this.chainAge / 1.10;
      this.chainFlourish.hidden = phase >= 1;
      this.chainFlourish.style.opacity = String(Math.min(1, Math.max(0, (1 - phase) / .32)));
      this.chainFlourish.style.transform = `translateX(-50%) scale(${1 + .21 * Math.sin(Math.min(1, phase * 3) * Math.PI)})`;
    }
    this.updateAim(game, aim, dt);
    this.updateStyle(game, dt);
    const warm=this.effectWarmDrawQueue.splice(0);
    const beforeInput=game.phase==='ready'&&!aiming&&!this.canvas.classList.contains('dragging');
    if(beforeInput) for(const mesh of warm) this.scene.add(mesh);
    this.renderer.render(this.scene, this.camera);
    for(const mesh of warm) {this.scene.remove(mesh);this.disposeWarmMesh(mesh);}
    this.releaseRetiredBalls(this.ballMeshes.size===0);
    this.schedulePreparation(game,aiming);
  }
}
