import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { config } from './game.js';
import { visualReward } from './feedback.js';
import { evolution } from './roster.js';
import { createBlobMesh, disposeBlobMesh, updateBlobFace, uprightOrientation } from './blobs.js';
import { JellyEffects, newJellyMotion, newTrailState, registerJellyImpact, updateJellyMotion } from './jelly-motion.js';
import { updateGelUniforms } from './gel-deform.js';
import { predictShot, sampleAimPath } from './aim-prediction.js';
import { createMergeAura, updateMergeAura, createMergeBurst, updateMergeBurst } from './spectacle.js';

const tableStyle = Object.freeze({
  surround: 1.15,
  tilt: THREE.MathUtils.degToRad(30),
  fov: 27,
  apronBottom: -1.65,
  railTop: 0.51,
  viewMargin: 0.97,
});

const cameraTarget = new THREE.Vector3(0, -0.55, 0.55);
const cameraDirection = new THREE.Vector3(0, Math.cos(tableStyle.tilt), Math.sin(tableStyle.tilt));
const cameraUp = new THREE.Vector3(0, Math.sin(tableStyle.tilt), -Math.cos(tableStyle.tilt));

export function fitPoolCamera(camera, width, height) {
  camera.fov = tableStyle.fov;
  camera.aspect = width / height;
  const tangent = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const outerX = config.halfWidth + tableStyle.surround / 2 + 0.06;
  const outerZ = config.halfLength + tableStyle.surround / 2 + 0.08;
  let distance = 0;
  // Fit every corner of the elevated table, including the front apron.
  for (const x of [-outerX, outerX]) {
    for (const y of [tableStyle.apronBottom, tableStyle.railTop]) {
      for (const z of [-outerZ, outerZ]) {
        const offset = new THREE.Vector3(x, y, z).sub(cameraTarget);
        const depth = offset.dot(cameraDirection);
        const horizontal = Math.abs(offset.x) / (tangent * camera.aspect * tableStyle.viewMargin);
        const vertical = Math.abs(offset.dot(cameraUp)) / (tangent * tableStyle.viewMargin);
        distance = Math.max(distance, depth + Math.max(horizontal, vertical));
      }
    }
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

function floorTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(235, 420, 40, 256, 530, 660);
  gradient.addColorStop(0, '#247e6b');
  gradient.addColorStop(.54, '#176a5d');
  gradient.addColorStop(1, '#0b4847');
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

export class PoolView {
  constructor(host) {
    this.host = host;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(tableStyle.fov, 1, 0.1, 120);
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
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
    this.causticMaterials = new Map();
    this.ballMeshes = new Map();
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
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

    this.addLighting();
    this.addTable();
    this.addAimMarkers();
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
    box(this.scene, outerWidth - 0.25, 0.24, outerLength - 0.25, 0.12, '#081936', 0, -1.53, 0, .45);
    box(this.scene, outerWidth - 0.12, 0.28, outerLength - 0.12, 0.14, '#243e77', 0, -1.34, 0);
    box(this.scene, outerWidth, 1.24, outerLength, 0.25, '#284c8a', 0, -0.75, 0, .36);
    box(this.scene, outerWidth - 0.75, 0.68, 0.1, 0.05, '#102c60', 0, -0.81, outerLength / 2);
    box(this.scene, outerWidth - 0.7, 0.13, 0.12, 0.055, '#9d925e', 0, -1.18, outerLength / 2, .30);
    box(this.scene, outerWidth - 0.08, 0.18, outerLength - 0.08, 0.07, '#426cb2', 0, -0.12, 0, .25);
    box(this.scene, width + 0.06, 0.12, length + 0.06, 0.055, '#145e50', 0, -0.052, 0, .65);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(width, length),
      new THREE.MeshStandardMaterial({ map: floorTexture(), roughness: .8 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0.011;
    this.scene.add(floor);

    for (const sign of [-1, 1]) {
      box(this.scene, 0.34, 0.52, outerLength - 0.24, 0.15, '#385aa1', sign * (halfWidth + 0.405), 0.25, 0, .25);
      box(this.scene, outerWidth - 0.17, 0.52, 0.34, 0.15, '#385aa1', 0, 0.25, sign * (halfLength + 0.405), .25);
      const sideSegment = length / 7;
      for (let i = 0; i < 7; i++) {
        box(this.scene, 0.31, 0.43, sideSegment - .025, 0.115, '#25c6ad',
          sign * (halfWidth + 0.155), 0.17, -halfLength + sideSegment * (i + .5));
      }
      const endSegment = (width + .5) / 4;
      for (let i = 0; i < 4; i++) {
        box(this.scene, endSegment - .022, 0.43, 0.31, 0.115, '#25c6ad',
          -(width + .5) / 2 + endSegment * (i + .5), 0.17, sign * (halfLength + 0.155));
      }
    }

    const inlayGeometry = new THREE.BoxGeometry(.115, 0.025, .115);
    const inlayMaterial = new THREE.MeshStandardMaterial({ color: '#daeaff', roughness: .38, metalness: .24 });
    const goldInlayMaterial = new THREE.MeshStandardMaterial({ color: '#f1d38d', roughness: .32, metalness: .40 });
    for (const sign of [-1, 1]) {
      for (const z of [-4.8, -2.4, 0, 2.4, 4.8]) {
        const mark = new THREE.Mesh(inlayGeometry, inlayMaterial);
        mark.position.set(sign * (halfWidth + 0.39), tableStyle.railTop + 0.013, z);
        mark.rotation.y = Math.PI / 4;
        this.scene.add(mark);
      }
      for (const x of [-2, 0, 2]) {
        const mark = new THREE.Mesh(inlayGeometry, x === 0 ? goldInlayMaterial : inlayMaterial);
        mark.position.set(x, tableStyle.railTop + 0.013, sign * (halfLength + 0.39));
        mark.rotation.y = Math.PI / 4;
        this.scene.add(mark);
      }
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
    this.zoneOutline = new THREE.Mesh(new THREE.RingGeometry(.96, 1, 80), zoneMaterial(.79));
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
    this.aimDots = Array.from({ length: 14 }, () => {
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
    const arrowGeometry = new THREE.BufferGeometry();
    arrowGeometry.setAttribute('position', new THREE.Float32BufferAttribute([
      0, 0, .17, -.13, 0, -.10, 0, 0, -.035,
      0, 0, .17, 0, 0, -.035, .13, 0, -.10,
    ], 3));
    const arrowMaterial = new THREE.MeshBasicMaterial({ color: '#fff9dc', side: THREE.DoubleSide, depthWrite: false, toneMapped: false });
    this.aimArrows = Array.from({ length: 3 }, () => {
      const arrow = new THREE.Mesh(arrowGeometry, arrowMaterial);
      arrow.visible = false;
      this.scene.add(arrow);
      return arrow;
    });
  }

  resize() {
    const width = this.host.clientWidth;
    const height = this.host.clientHeight;
    if (!width || !height) return;
    fitPoolCamera(this.camera, width, height);
    this.renderer.setSize(width, height, false);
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

  createBallMeshes(value) {
    const root = new THREE.Group();
    const creature = createBlobMesh(value);
    root.add(creature.rolling);
    const shadow = new THREE.Mesh(this.plane, this.shadowMaterial);
    shadow.rotation.x = -Math.PI / 2;
    shadow.renderOrder = -3;
    if (!this.causticMaterials.has(value)) {
      const { color, light } = evolution(value);
      this.causticMaterials.set(value, new THREE.MeshBasicMaterial({
        map: this.causticMap, color: new THREE.Color(color).lerp(new THREE.Color(light), .06),
        transparent: true, opacity: .82, depthWrite: false, toneMapped: false, clippingPlanes: this.arenaClip,
      }));
    }
    const caustic = new THREE.Mesh(this.plane, this.causticMaterials.get(value));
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
      this.scene.remove(meshes.root, meshes.shadow, meshes.caustic);
      disposeBlobMesh(meshes);
      this.ballMeshes.delete(id);
    }
    for (const ball of balls) {
      if (!this.ballMeshes.has(ball.id)) this.ballMeshes.set(ball.id, this.createBallMeshes(ball.value));
      const meshes = this.ballMeshes.get(ball.id);
      const { root, rolling, shadow, caustic } = meshes;
      const effect = this.effects.find(effect => effect.event.id === ball.id);
      const phase = effect ? Math.min(1, effect.age / effect.reward.growthDuration) : 1;
      const eased = phase * phase * (3 - 2 * phase);
      const radius = effect ? THREE.MathUtils.lerp(effect.event.previousRadius, ball.radius, eased) : ball.radius;
      const state = this.rollStates.get(ball.id);
      const speed = Math.hypot(ball.vx, ball.vz);
      const reaction = game.currentId === ball.id && aiming ? 'aim' :
        ball.reactionFor > 0 ? ball.reaction : speed > 0 ? 'roll' : 'idle';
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
      rolling.quaternion.copy(state.orientation);
      root.position.set(ball.x, radius * state.support, ball.z);
      shadow.position.set(ball.x + radius * .15, .014, ball.z + radius * .17);
      shadow.rotation.set(-Math.PI / 2, 0, motion.yaw);
      shadow.scale.set(radius * 2.9, radius * (2.75 + Math.max(0, motion.along - 1) * .55), 1);
      caustic.position.set(ball.x - radius * .04, .016, ball.z + radius * .18);
      caustic.rotation.set(-Math.PI / 2, 0, motion.yaw);
      caustic.scale.set(radius * 2.75, radius * (2.36 + Math.max(0, motion.along - 1) * .63), 1);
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
    this.zoneFill.material.color.set(lost ? '#ff555d' : warning ? '#ffac35' : '#58cfd6');
    this.zoneHalo.material.color.set(lost ? '#ff555d' : warning ? '#ffb948' : '#79f2d9');
    this.zoneOutline.material.color.set(lost ? '#ff777b' : warning ? '#ffdc6b' : '#b3ffe9');
    this.zoneFill.material.opacity = lost ? .15 : warning ? .11 + .09 * pulse : .065;
    this.zoneHalo.material.opacity = lost ? .35 : warning ? .18 + .32 * pulse : .14;
    this.zoneOutline.material.opacity = warning ? .78 + .22 * pulse : .79;
    this.zoneHalo.scale.setScalar(1 + .055 * pulse);
    this.blockedMarker.visible = lost;
    if (lost) {
      this.blockedMarker.position.set(0, .035, game.settings.spawnZ);
      this.blockedMarker.scale.setScalar(game.settings.spawnZoneRadius);
    }
  }

  updateAim(game, aim, dt = 0) {
    const ball = game.currentBall;
    this.spawnRing.visible = game.phase === 'ready' && !!ball;
    this.updateProtectedZone(game, dt);
    for (const dot of this.aimDots) dot.visible = false;
    for (const arrow of this.aimArrows) arrow.visible = false;
    if (!this.spawnRing.visible) { this.aimCache = null; return; }
    this.spawnRing.position.set(ball.x, .038, ball.z);
    this.spawnRing.scale.setScalar(ball.radius * 1.18);

    if (!aim) {
      this.aimCache = null;
      // Quiet idle cue; active pulls use reachable paths from the real solver.
      for (let i = 0; i < 4; i++) {
        const z = ball.z - ball.radius - .23 - i * .19;
        if (z < -game.settings.halfLength + ball.radius || game.balls.some(other => other !== ball &&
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
    const key = `${game.currentId}:${aim.dx}:${aim.dz}:${aim.power}:${board}`;
    if (this.aimCache?.key !== key) {
      const path = predictShot(game, aim);
      this.aimCache = { key, path, dots: sampleAimPath(path, ball.radius + .18) };
    }
    const { dots } = this.aimCache;
    const power = aim.power;
    // Interpolate hue while keeping saturation vivid at intermediate pulls.
    const color = this.aimColor.setHSL(.56 - power * .51, .96, .55, THREE.SRGBColorSpace);
    let arrowIndex = 0, outgoingCount = 0;
    for (let i = 0; i < dots.length; i++) {
      const point = dots[i], dot = this.aimDots[i];
      const impact = point.kind !== 'travel';
      dot.position.set(point.x, impact ? .10 : point.outgoing ? .084 : .059, point.z);
      dot.material.color.copy(color).lerp(this.aimWhite, impact ? .56 : point.outgoing ? .30 : 0);
      dot.material.opacity = impact ? 1 : .72 + .28 * power;
      dot.scale.setScalar((.85 + .75 * power) * (impact ? 1.48 : point.outgoing ? .86 : 1));
      dot.visible = true;
      if (impact) outgoingCount = 0;
      else if (point.outgoing && outgoingCount++ % 4 === 1 && arrowIndex < this.aimArrows.length) {
        const arrow = this.aimArrows[arrowIndex++];
        arrow.position.set(point.x, .145, point.z);
        arrow.rotation.y = Math.atan2(point.dx, point.dz);
        arrow.visible = true;
      }
    }
  }

  addMergeEffect(event) {
    const reward = visualReward(event.value, event.ultimate, event.chain);
    if (this.effects.length >= 8) this.disposeEffect(this.effects.shift());
    const ringColors = ['#ffd951', '#ffb933', '#ffe28b', '#ffd264'];
    const rings = Array.from({ length: reward.rings }, (_, index) => {
      const ring = new THREE.Mesh(
        event.ultimate ? this.ultimateRingGeometry : this.effectRingGeometry,
        new THREE.MeshBasicMaterial({
          color: ringColors[index], transparent: true, opacity: 1, side: THREE.DoubleSide, depthWrite: false,
          clippingPlanes: this.arenaClip,
        }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(event.x, 0.035 + index * 0.003, event.z);
      this.scene.add(ring);
      return ring;
    });

    const aura = createMergeAura(this.plane, event, reward);
    this.scene.add(aura);
    const burst = createMergeBurst(event, reward, this.particleGeometry, this.sparkGeometry);
    for (const mesh of burst.meshes) this.scene.add(mesh);
    if (event.chain > 1) {
      this.chainAge = 0;
      this.chainFlourish.hidden = false;
      this.chainFlourish.textContent = `CHAIN REACTION! · ${event.chain} MERGES`;
    }

    const floatingScore = document.createElement('span');
    floatingScore.className = 'merge-score';
    floatingScore.setAttribute('aria-hidden', 'true');
    floatingScore.textContent = `+${event.value}`;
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
    floatingScore.style.top = `${Math.max(14 + reward.strength * 6, y)}px`;
    floatingScore.style.opacity = String(Math.min(1, (1 - progress) / 0.28));
    floatingScore.style.transform = `translate(-50%, -50%) scale(${1 + Math.sin(Math.PI * progress) * (.18 + .12 * reward.strength + .1 * reward.flourish)})`;
    return true;
  }

  clear() {
    for (const meshes of this.ballMeshes.values()) {
      this.scene.remove(meshes.root, meshes.shadow, meshes.caustic);
      disposeBlobMesh(meshes);
    }
    this.ballMeshes.clear();
    this.rollStates.clear();
    this.jellyEffects.clear();
    this.pendingImpact = 0;
    for (const puff of this.impactPuffs) puff.mesh.visible = false;
    this.chainFlourish.hidden = true;
    for (const effect of this.effects) this.disposeEffect(effect);
    this.effects = [];
  }

  disposeEffect(effect) {
    for (const ring of effect.rings) {
      this.scene.remove(ring);
      ring.material.dispose();
    }
    this.scene.remove(effect.aura);
    effect.aura.material.dispose();
    for (const mesh of effect.burst.meshes) { this.scene.remove(mesh); mesh.dispose(); }
    for (const material of effect.burst.materials) material.dispose();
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
    this.renderer.render(this.scene, this.camera);
  }
}
