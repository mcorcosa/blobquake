import * as THREE from 'three';
import { config } from './game.js';
import { evolution } from './roster.js';

// A single felt-aligned pass paints the luminous wave edge and its soft spill.
// Its leading radius follows the actual physical wave when one exists.
export function createMergeAura(geometry, event, reward, reusableMaterial) {
  const material = reusableMaterial ?? new THREE.ShaderMaterial({
    uniforms: {
      feltSize: { value: new THREE.Vector2(config.halfWidth * 2, config.halfLength * 2) },
      center: { value: new THREE.Vector2(event.x, event.z) },
      waveRadius: { value: event.radius },
      bodyRadius: { value: event.radius },
      energy: { value: 1 },
      poolEnergy: { value: 1 },
      flare: { value: reward.flare },
      seed: { value: event.id * .618 },
      tint: { value: new THREE.Color(evolution(Math.min(event.value, 2048)).color) },
    },
    vertexShader: `
      uniform vec2 feltSize;
      varying vec2 floorPosition;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        floorPosition = vec2(position.x, -position.y) * feltSize;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `
      uniform vec2 center;
      uniform float waveRadius, bodyRadius, energy, poolEnergy, flare, seed;
      uniform vec3 tint;
      varying vec2 floorPosition;
      float square(float x) { return x * x; }
      void main() {
        vec2 delta = floorPosition - center;
        float dist = length(delta);
        float theta = atan(delta.y, delta.x);
        float edge = dist - waveRadius;
        float bright = exp(-square(edge / .048)) * energy * 1.22;
        float halo = exp(-square(edge / (.18 + .09 * flare))) * energy * .72;
        float echo = exp(-square((edge + .16 + .10 * flare) / .055)) * energy * .26;
        float lobe = pow(max(0.0, cos(theta * 12.0 + seed + .28 * sin(theta * 5.0))), 23.0);
        float flick = .56 + .44 * sin(theta * 7.0 + seed) * sin(theta * 7.0 + seed);
        float ray = lobe * flick * exp(-abs(edge) / (.17 + flare * .72)) * energy * 1.05;
        float pool = exp(-square(dist / (bodyRadius * 1.7 + .30))) * poolEnergy * .28;
        float total = bright + halo + echo + ray + pool;
        vec3 gold = vec3(1.0, .36, .012);
        vec3 hue = (vec3(1.0, .82, .11) * bright + gold * (halo + echo + ray) + tint * pool) / max(total, .0001);
        gl_FragColor = vec4(hue, min(.94, total));
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, toneMapped: false,
  });
  const uniforms=material.uniforms;
  uniforms.center.value.set(event.x,event.z);
  uniforms.waveRadius.value=uniforms.bodyRadius.value=event.radius;
  uniforms.energy.value=uniforms.poolEnergy.value=1;
  uniforms.flare.value=reward.flare;
  uniforms.seed.value=event.id*.618;
  uniforms.tint.value.set(evolution(Math.min(event.value,2048)).color);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = .029;
  mesh.scale.set(config.halfWidth * 2, config.halfLength * 2, 1);
  return mesh;
}

export function updateMergeAura(aura, event, reward, age) {
  const p = Math.min(1, age / reward.burstDuration);
  const wave = event.shockwave;
  const radius = wave ? wave.radius : event.radius * .95 + reward.reach * (1 - (1 - p) ** 2);
  const fade = wave ? 1 - Math.max(0, age - wave.duration) / .20 : (1 - p) ** .65;
  aura.material.uniforms.waveRadius.value = radius;
  aura.material.uniforms.energy.value = Math.max(0, fade) * (.78 + reward.strength * .22);
  aura.material.uniforms.poolEnergy.value = (1 - p) ** 1.3;
  aura.visible = fade > 0 || p < 1;
}

const dummy = new THREE.Object3D();
const tint = new THREE.Color();
const white = new THREE.Color('#fff4b1');

function variation(seed, index, channel) {
  let value = Math.imul(seed + index * 97 + channel * 811, 0x45d9f3b);
  value = Math.imul(value ^ (value >>> 16), 0x45d9f3b);
  return ((value ^ (value >>> 16)) >>> 0) / 4294967296;
}

// Instanced jelly beads and elongated spark flares keep a rich chain burst to
// two draw calls per event, independent of the number of particles.
export function createMergeBurst(event, reward, jellyGeometry, sparkGeometry, reusableMaterials) {
  const sparkCount = Math.ceil(reward.particles * (.26 + .09 * reward.strength));
  const jellyCount = reward.particles - sparkCount;
  const materials = reusableMaterials ?? [
    new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .18, metalness: .04,
      emissive: '#685124', emissiveIntensity: .16, transparent: true, depthWrite: false }),
    new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthWrite: false, toneMapped: false }),
  ];
  for(const material of materials) material.opacity=1;
  const meshes = [new THREE.InstancedMesh(jellyGeometry, materials[0], jellyCount),
    new THREE.InstancedMesh(sparkGeometry, materials[1], sparkCount)];
  for (const mesh of meshes) { mesh.frustumCulled = false; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); }
  const particles = [];
  for (let group = 0; group < 2; group++) {
    const count = group ? sparkCount : jellyCount;
    for (let i = 0; i < count; i++) {
      const n = particles.length, random = channel => variation(event.id, n, channel);
      const angle = i / count * Math.PI * 2 + event.id * .73 + (random(1) - .5) * .46;
      const size = THREE.MathUtils.clamp(event.radius * (.16 + random(2) * .18), .043, .22);
      const particle = { group, index: i, angle, size: group ? size * .72 : size,
        reach: reward.reach * (.55 + random(3) * .48), bend: (random(4) - .5) * 1.35,
        lift: .35 + random(5) * .84, delay: random(6) * .086, lifetime: .70 + random(7) * .30 };
      particles.push(particle);
      tint.set(group ? '#ffc03f' : evolution(Math.min(event.value, 2048)).color).lerp(white, group ? .35 + random(8) * .58 : random(8) * .45);
      meshes[group].setColorAt(i, tint);
    }
  }
  return { particles, materials, meshes };
}

export function updateMergeBurst(burst, event, reward, age) {
  for (const particle of burst.particles) {
    const { group, index, angle, size, reach, bend, lift, delay, lifetime } = particle;
    const t = THREE.MathUtils.clamp((age - delay) / (reward.burstDuration * lifetime), 0, 1);
    const visible = age >= delay && t < 1;
    const eased = 1 - (1 - t) ** 2;
    const direction = angle + bend * eased * eased;
    const distance = event.radius * .72 + reach * eased;
    const x = event.x + Math.cos(direction) * distance;
    const z = event.z + Math.sin(direction) * distance;
    const floorY = .055 + event.radius * .27 * (1 - t);
    dummy.position.set(x, floorY + Math.sin(t * Math.PI) * lift * (.77 + reward.strength * .58), z);
    const scale = visible && Math.abs(x) < config.halfWidth && Math.abs(z) < config.halfLength ? size * (1 - .78 * t ** 2) : 0;
    dummy.rotation.set(group ? .15 : .25, -direction, group ? .08 + t * .6 : .12 * Math.sin(direction));
    dummy.scale.set(scale * (group ? 3.2 : 1.65 + .5 * (1 - t)), scale * (group ? .62 : .78), scale * .82);
    dummy.updateMatrix();
    burst.meshes[group].setMatrixAt(index, dummy.matrix);
  }
  const faded = Math.max(0, 1 - (age / reward.burstDuration) ** 1.7);
  for (const mesh of burst.meshes) { mesh.instanceMatrix.needsUpdate = true; mesh.visible = faded > 0; }
  for (const material of burst.materials) material.opacity = faded;
}
