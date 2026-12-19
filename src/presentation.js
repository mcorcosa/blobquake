import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { config, radiusFor } from './game.js';
import { visualReward } from './feedback.js';

const palette = [
  '#ff795f', '#ffa640', '#f4d954', '#70d765',
  '#42c7e9', '#6977f3', '#bd70f1', '#fa78ad',
  '#79e0bd', '#ff9774', '#91b5ff', '#e9a1f0',
];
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

function numberCapGeometry() {
  const geometry = new THREE.PlaneGeometry(2, 2, 14, 14);
  const positions = geometry.attributes.position;
  for (let index = 0; index < positions.count; index++) {
    const x = positions.getX(index) * 0.68;
    const y = positions.getY(index) * 0.68;
    positions.setXYZ(index, x * 1.005, y * 1.005, Math.sqrt(1 - x * x - y * y) * 1.005);
  }
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

export function ballColor(value) {
  return palette[(Math.log2(value) - 1) % palette.length];
}

function box(scene, width, height, depth, corner, color, x, y, z) {
  const mesh = new THREE.Mesh(
    new RoundedBoxGeometry(width, height, depth, 3, corner),
    new THREE.MeshStandardMaterial({ color, roughness: 0.72 }),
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
  gradient.addColorStop(0, 'rgba(0,0,0,0.62)');
  gradient.addColorStop(0.45, 'rgba(0,0,0,0.34)');
  gradient.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}

function numberTexture(value) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fffaf1';
  ctx.beginPath();
  ctx.arc(64, 64, 57, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#e5e1d8';
  ctx.lineWidth = 3;
  ctx.stroke();
  const label = String(value);
  const size = Math.min(87, 130 / label.length + 14);
  ctx.font = `900 ${size}px "Trebuchet MS", system-ui, sans-serif`;
  ctx.fillStyle = '#263345';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 64, 66, 104);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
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
    this.canvas = this.renderer.domElement;
    this.canvas.setAttribute('aria-label', 'Drag backward to aim and release to shoot');
    host.append(this.canvas);

    this.sphere = new THREE.SphereGeometry(1, 28, 20);
    this.numberCap = numberCapGeometry();
    this.markDirections = [
      [0, 0, 1], [0, 0, -1], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0],
    ].map(axis => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...axis)));
    this.plane = new THREE.PlaneGeometry(1, 1);
    this.particleGeometry = new THREE.OctahedronGeometry(1, 0);
    this.effectRingGeometry = new THREE.RingGeometry(0.86, 1, 40);
    this.shadowMaterial = new THREE.MeshBasicMaterial({
      map: radialTexture(), transparent: true, depthWrite: false,
    });
    this.numberMaterials = new Map();
    this.ballMaterials = new Map();
    this.ballMeshes = new Map();
    this.rollStates = new Map();
    this.effects = [];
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
    this.scene.add(new THREE.HemisphereLight(0xfffaf0, 0x4c7096, 1.35));
    const key = new THREE.DirectionalLight(0xffe9cf, 3.2);
    key.position.set(-6, 10, -3);
    this.scene.add(key);
    const fill = new THREE.DirectionalLight(0x94d8fc, 0.8);
    fill.position.set(5, 5, 7);
    this.scene.add(fill);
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
    box(this.scene, outerWidth - 0.25, 0.24, outerLength - 0.25, 0.12, '#293958', 0, -1.53, 0);
    box(this.scene, outerWidth - 0.12, 0.28, outerLength - 0.12, 0.14, '#43527d', 0, -1.34, 0);
    box(this.scene, outerWidth, 1.24, outerLength, 0.25, '#52668e', 0, -0.75, 0);
    box(this.scene, outerWidth - 0.75, 0.68, 0.1, 0.05, '#354b73', 0, -0.81, outerLength / 2);
    box(this.scene, outerWidth - 0.7, 0.13, 0.12, 0.055, '#7285b4', 0, -1.18, outerLength / 2);
    box(this.scene, outerWidth - 0.08, 0.18, outerLength - 0.08, 0.07, '#879aca', 0, -0.12, 0);
    box(this.scene, width + 0.06, 0.12, length + 0.06, 0.055, '#279a80', 0, -0.052, 0);

    for (const sign of [-1, 1]) {
      box(this.scene, 0.34, 0.52, outerLength - 0.24, 0.15, '#566ca2', sign * (halfWidth + 0.405), 0.25, 0);
      box(this.scene, outerWidth - 0.17, 0.52, 0.34, 0.15, '#566ca2', 0, 0.25, sign * (halfLength + 0.405));
      box(this.scene, 0.28, 0.4, length + 0.03, 0.1, '#51cdb0', sign * (halfWidth + 0.14), 0.17, 0);
      box(this.scene, width + 0.5, 0.4, 0.28, 0.1, '#51cdb0', 0, 0.17, sign * (halfLength + 0.14));
      box(this.scene, 0.1, 0.014, length, 0.006, '#227c6a', sign * (halfWidth - 0.05), 0.012, 0);
      box(this.scene, width, 0.014, 0.1, 0.006, '#227c6a', 0, 0.012, sign * (halfLength - 0.05));
    }

    const inlayGeometry = new THREE.BoxGeometry(0.13, 0.025, 0.13);
    const inlayMaterial = new THREE.MeshStandardMaterial({ color: '#c4e3ee', roughness: 0.5 });
    for (const sign of [-1, 1]) {
      for (let z = -5; z <= 5; z += 2) {
        const mark = new THREE.Mesh(inlayGeometry, inlayMaterial);
        mark.position.set(sign * (halfWidth + 0.39), tableStyle.railTop + 0.013, z);
        mark.rotation.y = Math.PI / 4;
        this.scene.add(mark);
      }
      for (const x of [-2, 0, 2]) {
        const mark = new THREE.Mesh(inlayGeometry, inlayMaterial);
        mark.position.set(x, tableStyle.railTop + 0.013, sign * (halfLength + 0.39));
        mark.rotation.y = Math.PI / 4;
        this.scene.add(mark);
      }
    }
  }

  addAimMarkers() {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.9, 1, 48),
      new THREE.MeshBasicMaterial({ color: '#b5ffdf', transparent: true, opacity: 0.85, side: THREE.DoubleSide }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.025;
    this.spawnRing = ring;
    this.scene.add(ring);

    this.blockedMarker = new THREE.Group();
    const blockedStyle = { color: '#ff5e63', transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide };
    const footprint = new THREE.Mesh(
      new THREE.CircleGeometry(1, 48),
      new THREE.MeshBasicMaterial({ ...blockedStyle, opacity: 0.25 }),
    );
    const outline = new THREE.Mesh(
      new THREE.RingGeometry(0.86, 1, 48),
      new THREE.MeshBasicMaterial({ ...blockedStyle, opacity: 1 }),
    );
    footprint.rotation.x = outline.rotation.x = -Math.PI / 2;
    footprint.renderOrder = 8;
    outline.renderOrder = 9;
    this.blockedMarker.add(footprint, outline);
    this.blockedMarker.visible = false;
    this.scene.add(this.blockedMarker);

    const geometry = new THREE.SphereGeometry(0.057, 10, 8);
    this.aimDots = Array.from({ length: 28 }, () => {
      const dot = new THREE.Mesh(
        geometry,
        new THREE.MeshBasicMaterial({ color: '#d8ffdf', transparent: true, opacity: 0.8 }),
      );
      dot.visible = false;
      this.scene.add(dot);
      return dot;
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
    if (!this.ballMaterials.has(value)) {
      this.ballMaterials.set(value, new THREE.MeshStandardMaterial({
        color: ballColor(value), metalness: 0.025, roughness: 0.23,
      }));
      this.numberMaterials.set(value, new THREE.MeshStandardMaterial({
        map: numberTexture(value), alphaTest: 0.45, roughness: 0.43,
      }));
    }
    const root = new THREE.Group();
    const rolling = new THREE.Group();
    const sphere = new THREE.Mesh(this.sphere, this.ballMaterials.get(value));
    root.add(rolling);
    rolling.add(sphere);
    for (const orientation of this.markDirections) {
      const mark = new THREE.Mesh(this.numberCap, this.numberMaterials.get(value));
      mark.quaternion.copy(orientation);
      rolling.add(mark);
    }
    const shadow = new THREE.Mesh(this.plane, this.shadowMaterial);
    shadow.rotation.x = -Math.PI / 2;
    this.scene.add(root, shadow);
    return { root, rolling, shadow };
  }

  trackMotion(balls) {
    const live = new Set(balls.map(ball => ball.id));
    for (const id of this.rollStates.keys()) {
      if (!live.has(id)) this.rollStates.delete(id);
    }
    for (const ball of balls) {
      let state = this.rollStates.get(ball.id);
      if (!state) {
        const center = new THREE.Vector3(ball.x, ball.radius, ball.z);
        const initial = new THREE.Matrix4().lookAt(this.camera.position, center, cameraUp);
        state = { x: ball.x, z: ball.z, orientation: new THREE.Quaternion().setFromRotationMatrix(initial) };
        this.rollStates.set(ball.id, state);
      }
      applyBallRoll(state.orientation, ball.x - state.x, ball.z - state.z, ball.radius);
      state.x = ball.x;
      state.z = ball.z;
    }
  }

  syncBalls(balls) {
    const live = new Set(balls.map(ball => ball.id));
    for (const [id, meshes] of this.ballMeshes) {
      if (live.has(id)) continue;
      this.scene.remove(meshes.root, meshes.shadow);
      this.ballMeshes.delete(id);
    }
    for (const ball of balls) {
      if (!this.ballMeshes.has(ball.id)) this.ballMeshes.set(ball.id, this.createBallMeshes(ball.value));
      const { root, rolling, shadow } = this.ballMeshes.get(ball.id);
      const effect = this.effects.find(effect => effect.event.id === ball.id);
      const phase = effect ? Math.min(1, effect.age / effect.reward.growthDuration) : 1;
      const eased = phase * phase * (3 - 2 * phase);
      const radius = effect ? THREE.MathUtils.lerp(effect.event.previousRadius, ball.radius, eased) : ball.radius;
      root.position.set(ball.x, radius, ball.z);
      root.scale.setScalar(radius);
      rolling.quaternion.copy(this.rollStates.get(ball.id).orientation);
      shadow.position.set(ball.x + ball.radius * 0.32, 0.025, ball.z + ball.radius * 0.24);
      shadow.scale.set(radius * 3.1, radius * 2.7, 1);
    }
  }

  updateAim(game, aim) {
    const ball = game.currentBall;
    this.spawnRing.visible = game.phase === 'ready' && !!ball;
    this.blockedMarker.visible = game.phase === 'gameover';
    if (this.blockedMarker.visible) {
      this.blockedMarker.position.set(0, 0.035, game.settings.spawnZ);
      this.blockedMarker.scale.setScalar(radiusFor(game.nextValue, game.settings) + game.settings.spawnGap);
    }
    for (const dot of this.aimDots) dot.visible = false;
    if (!this.spawnRing.visible) return;
    this.spawnRing.position.set(ball.x, 0.025, ball.z);
    this.spawnRing.scale.setScalar(ball.radius * 1.35);

    const { halfWidth, halfLength } = game.settings;
    const dx = aim?.dx ?? 0;
    const dz = aim?.dz ?? -1;
    const count = aim ? Math.ceil(8 + aim.power * 20) : 7;
    for (let i = 0; i < count; i++) {
      const distance = ball.radius + 0.23 + i * 0.19;
      const x = ball.x + dx * distance;
      const z = ball.z + dz * distance;
      if (Math.abs(x) > halfWidth - ball.radius || Math.abs(z) > halfLength - ball.radius) break;
      if (game.balls.some(other => other !== ball &&
          Math.hypot(x - other.x, z - other.z) < other.radius + ball.radius)) break;
      const dot = this.aimDots[i];
      dot.position.set(x, 0.059, z);
      dot.material.opacity = (aim ? 0.95 : 0.52) * (1 - 0.6 * i / count);
      dot.visible = true;
    }
  }

  addMergeEffect(event) {
    const reward = visualReward(event.value);
    const ringColors = ['#fff3a7', ballColor(event.value), '#fff8df'];
    const rings = Array.from({ length: reward.rings }, (_, index) => {
      const ring = new THREE.Mesh(
        this.effectRingGeometry,
        new THREE.MeshBasicMaterial({
          color: ringColors[index], transparent: true, opacity: 1, side: THREE.DoubleSide, depthWrite: false,
        }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(event.x, 0.035 + index * 0.003, event.z);
      this.scene.add(ring);
      return ring;
    });

    const materials = ['#fff3a7', ballColor(event.value), '#fffdf0'].map(color =>
      new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false }),
    );
    const particles = Array.from({ length: reward.particles }, (_, index) => {
      const mesh = new THREE.Mesh(this.particleGeometry, materials[index % (reward.strength >= 0.4 ? 3 : 2)]);
      this.scene.add(mesh);
      return {
        mesh,
        angle: index / reward.particles * Math.PI * 2 + event.id * 0.73,
        reach: 1.85 + index % 3 * 0.5 + reward.strength * 0.45,
        size: Math.min(0.25, event.radius * (0.19 + index % 3 * 0.04 + reward.strength * 0.035)),
      };
    });

    const floatingScore = document.createElement('span');
    floatingScore.className = 'merge-score';
    floatingScore.setAttribute('aria-hidden', 'true');
    floatingScore.textContent = `+${event.value}`;
    floatingScore.style.setProperty('--reward-size', `${reward.strength * 16}px`);
    floatingScore.style.setProperty('--reward-glow', `${reward.strength * 12}px`);
    if (reward.strength >= 0.4) floatingScore.style.color = '#fff9d6';
    this.host.append(floatingScore);
    const nearby = this.effects.filter(effect => effect.age < 0.35 &&
      Math.hypot(effect.event.x - event.x, effect.event.z - event.z) < 1.5).length;
    const lane = nearby === 0 ? 0 : (nearby % 2 ? 1 : -1) * Math.ceil(nearby / 2);
    this.effects.push({ event, reward, rings, particles, materials, floatingScore, lane, scoreWidth: floatingScore.offsetWidth, age: 0 });
  }

  updateEffect(effect, dt) {
    effect.age += dt;
    const { event, reward, rings, particles, materials, floatingScore, lane } = effect;
    const progress = effect.age / reward.scoreDuration;
    if (progress >= 1) return false;

    const burst = Math.min(1, effect.age / reward.burstDuration);
    const spread = 1 - (1 - burst) ** 2;
    rings.forEach((ring, index) => {
      if (event.shockwave) {
        const wave = event.shockwave;
        const trail = index * 0.18;
        const fade = Math.max(0, effect.age - wave.duration) / 0.14;
        ring.visible = wave.radius - wave.startRadius >= trail && fade < 1;
        ring.scale.setScalar(Math.max(wave.startRadius, wave.radius - trail));
        ring.material.opacity = (index === 0 ? 1 : 0.66) * (1 - fade);
        return;
      }
      const age = effect.age - index * 0.065;
      const phase = THREE.MathUtils.clamp(age / reward.burstDuration, 0, 1);
      ring.visible = age >= 0 && phase < 1;
      ring.scale.setScalar(event.radius * (1.3 + (1 - (1 - phase) ** 2) * (1.7 + 0.25 * reward.strength)));
      ring.material.opacity = (index === 0 ? 0.98 : 0.8) * (1 - phase);
    });

    for (const { mesh, angle, reach, size } of particles) {
      const distance = Math.min(3.0, event.radius * (0.8 + reach * spread));
      mesh.position.set(
        event.x + Math.cos(angle) * distance,
        0.12 + event.radius * (0.6 + Math.sin(burst * Math.PI) * (1.5 + reward.strength * 0.55)),
        event.z + Math.sin(angle) * distance,
      );
      mesh.rotation.set(angle + burst * 5, burst * 3, angle * 2);
      mesh.scale.setScalar(size * (1 - burst * 0.7));
      mesh.visible = burst < 1;
    }
    for (const material of materials) material.opacity = 1 - burst ** 2;

    const point = new THREE.Vector3(event.x, event.radius * 2.4, event.z).project(this.camera);
    const x = (point.x + 1) / 2 * this.host.clientWidth + lane * (38 + reward.strength * 24);
    const y = (1 - point.y) / 2 * this.host.clientHeight - 14 - reward.strength * 8 - progress * (55 + reward.strength * 15);
    const bound = effect.scoreWidth / 2 + 5;
    floatingScore.style.left = `${THREE.MathUtils.clamp(x, bound, this.host.clientWidth - bound)}px`;
    floatingScore.style.top = `${Math.max(14 + reward.strength * 6, y)}px`;
    floatingScore.style.opacity = String(Math.min(1, (1 - progress) / 0.28));
    floatingScore.style.transform = `translate(-50%, -50%) scale(${1 + Math.sin(Math.PI * progress) * (0.12 + 0.1 * reward.strength)})`;
    return true;
  }

  clear() {
    for (const meshes of this.ballMeshes.values()) this.scene.remove(meshes.root, meshes.shadow);
    this.ballMeshes.clear();
    this.rollStates.clear();
    for (const effect of this.effects) this.disposeEffect(effect);
    this.effects = [];
  }

  disposeEffect(effect) {
    for (const ring of effect.rings) {
      this.scene.remove(ring);
      ring.material.dispose();
    }
    for (const { mesh } of effect.particles) this.scene.remove(mesh);
    for (const material of effect.materials) material.dispose();
    effect.floatingScore.remove();
  }

  render(game, aim, dt, mergeEvents) {
    this.trackMotion(game.balls);
    for (const event of mergeEvents) this.addMergeEffect(event);
    this.effects = this.effects.filter(effect => {
      if (this.updateEffect(effect, dt)) return true;
      this.disposeEffect(effect);
      return false;
    });
    this.syncBalls(game.balls);
    this.updateAim(game, aim);
    this.renderer.render(this.scene, this.camera);
  }
}
