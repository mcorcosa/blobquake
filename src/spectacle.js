import * as THREE from 'three';
import { config } from './game.js';
import { evolution } from './roster.js';
import { mergeLightProfile } from './feedback.js';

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
      poolRadius: { value: 1 },
      flare: { value: reward.flare },
      flourish: { value: reward.flourish },
      graphicReach: { value: reward.reach },
      graphicStrength: { value: 0 },
      graphicPhase: { value: 0 },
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
      uniform float waveRadius, bodyRadius, energy, poolEnergy, poolRadius, flare, seed, flourish, graphicReach, graphicStrength, graphicPhase;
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
        float pool = exp(-square(dist / poolRadius)) * poolEnergy * .28;
        float scallop = .06 + .07 * cos(theta * 8.0 + seed);
        float gelEcho = exp(-square((edge + .26 + scallop) / (.11 + .05*flare))) * energy * (.48 + .85*flourish);
        // A separate short graphic splash, deliberately broken into irregular
        // tapered wedges and arcs. The gold leading physical front is untouched.
        float ease = 1.0-square(1.0-graphicPhase);
        float outer = bodyRadius + graphicReach*(.22+.85*ease);
        float graphic = 0.0, swoosh = 0.0;
        vec3 electric = vec3(0.0);
        if (graphicPhase < 1.0 && dist > bodyRadius*.82 && dist < outer+.25) {
          float radial = clamp((dist-bodyRadius)/max(.01,outer-bodyRadius),0.0,1.0);
          float taper = smoothstep(mix(.62,.95,radial),1.0,cos(theta*7.0+seed+.32*sin(theta*3.0)));
          float inner = smoothstep(bodyRadius*.90,bodyRadius*1.25,dist);
          float fade = smoothstep(0.0,.045,graphicPhase)*square(1.0-graphicPhase)*graphicStrength;
          graphic = taper*inner*(1.0-smoothstep(outer-.20,outer,dist))*fade*1.65;
          float arcRadius = bodyRadius+graphicReach*(.28+.61*ease);
          float segments = smoothstep(.18,.72,cos(theta*3.0+seed+graphicPhase*2.7));
          swoosh = exp(-square((dist-arcRadius)/(.075+.075*flourish)))*segments*fade*1.35;
          electric = mix(vec3(.33,.018,1.0),vec3(.015,.92,1.0),smoothstep(-.30,.65,sin(theta*3.0+seed)));
          electric=mix(electric,vec3(1.0,.025,.42),smoothstep(.2,.8,sin(theta*5.0-seed))*.92);
        }
        float total = bright + halo + echo + ray + pool + gelEcho + graphic + swoosh;
        vec3 gold = vec3(1.0, .36, .012);
        vec3 gel = mix(tint,vec3(1.0),.25);
        vec3 hue = (vec3(1.0, .88, .30) * bright + gold * (halo + ray) + gel * (echo + gelEcho + pool) + electric*graphic + mix(electric,vec3(.03,1.0,.95),.45)*swoosh) / max(total, .0001);
        gl_FragColor = vec4(hue, min(.94, total));
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, toneMapped: false,
  });
  const uniforms=material.uniforms;
  uniforms.center.value.set(event.x,event.z);
  uniforms.waveRadius.value=uniforms.bodyRadius.value=event.radius;
  const lighting=mergeLightProfile(event);
  uniforms.energy.value=1;
  uniforms.poolEnergy.value=lighting.pool;
  uniforms.poolRadius.value=event.radius*lighting.poolRadius+lighting.poolPadding;
  uniforms.flare.value=reward.flare;
  uniforms.flourish.value=reward.flourish;
  uniforms.graphicReach.value=reward.reach*(event.ultimate?.85:1.13);
  uniforms.graphicStrength.value=.50+.45*reward.strength+.82*reward.flourish+(event.ultimate?.55:0);
  uniforms.graphicPhase.value=0;
  uniforms.seed.value=event.id*.618;
  uniforms.tint.value.set(evolution(Math.min(event.value,2048)).color);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.userData.poolPeak=lighting.pool;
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
  aura.material.uniforms.poolEnergy.value = aura.userData.poolPeak*(1 - p) ** 1.3;
  aura.material.uniforms.graphicPhase.value = Math.min(1,age/(.38+.16*reward.strength+.12*reward.flourish));
  aura.visible = fade > 0 || p < 1;
}

const dummy = new THREE.Object3D();
const tint = new THREE.Color();
const white = new THREE.Color('#fff4b1');
const gelLight = new THREE.Color();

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
  const crownCount=Math.min(jellyCount,8+Math.round(4*reward.strength+2*reward.flourish));
  const entry=evolution(Math.min(event.value,2048));
  gelLight.set(entry.light);
  for (let group = 0; group < 2; group++) {
    const count = group ? sparkCount : jellyCount;
    for (let i = 0; i < count; i++) {
      const n = particles.length, random = channel => variation(event.id, n, channel);
      const crown=group===0&&i<crownCount;
      const division=group?i/count:crown?i/crownCount:(i-crownCount)/Math.max(1,count-crownCount);
      const angle = division * Math.PI * 2 + event.id * .73 + (random(1) - .5) * (crown?.20:.46);
      const size = THREE.MathUtils.clamp(event.radius * (crown ? .28 + random(2) * .24 : .22 + random(2) * .20), .075, .32);
      const particle = { group, crown, index: i, angle, size: group ? size * .90 : size,
        reach: reward.reach * (crown?.49+random(3)*.33:.62+random(3)*.48), bend: (random(4) - .5) * (crown?.5:1.35),
        lift: crown?.75+random(5)*.75:.30+random(5)*.80, delay: crown?random(6)*.035:random(6)*.10, lifetime: .70 + random(7) * .30 };
      particles.push(particle);
      const ultimateColor=['#ffda40','#8effd3','#ff80e3'][i%3];
      tint.set(group ? (event.ultimate?ultimateColor:i%2?entry.light:'#ffce42') : entry.color)
        .lerp(white, group ? .12 + random(8) * .44 : crown?.12+random(8)*.16:random(8)*.32);
      if(crown)tint.lerp(gelLight,.34);
      meshes[group].setColorAt(i, tint);
    }
  }
  return { particles, materials, meshes };
}

export function updateMergeBurst(burst, event, reward, age, onLand) {
  for (const particle of burst.particles) {
    const { group, crown, index, angle, size, reach, bend, lift, delay, lifetime } = particle;
    const t = THREE.MathUtils.clamp((age - delay) / (reward.burstDuration * lifetime), 0, 1);
    const visible = age >= delay && t < 1;
    const eased = 1 - (1 - t) ** 2;
    const direction = angle + bend * eased * eased;
    const distance = event.radius * .72 + reach * eased;
    const x = event.x + Math.cos(direction) * distance;
    const z = event.z + Math.sin(direction) * distance;
    if(!group && t>=1 && index%6===0 && !particle.landed) {
      particle.landed=true;
      onLand?.(x,z,size,event.value,direction);
    }
    const floorY = .055 + event.radius * .27 * (1 - t);
    dummy.position.set(x, floorY + Math.sin(t * Math.PI) * lift * (.77 + reward.strength * .58), z);
    const scale = visible && Math.abs(x) < config.halfWidth && Math.abs(z) < config.halfLength ? size * (1 - .78 * t ** 2) : 0;
    if(group) {
      // Flat, unmistakable comic-book star/streak silhouettes instead of
      // generic needles, carried out from the actual impact.
      dummy.rotation.set(-Math.PI/2,0,-direction);
      dummy.scale.set(scale*(1.9+1.3*(1-t)),scale*(.95+.25*Math.sin(t*Math.PI)),1);
    } else if(crown) {
      // The first lobes rise together as a broken glossy jelly splash crown.
      dummy.rotation.set(0,-direction,-.42-t*.35);
      dummy.scale.set(scale*1.35,scale*(1.50+3.20*Math.sin(Math.PI*t)),scale*1.18);
    } else {
      dummy.rotation.set(.25,-direction,.12*Math.sin(direction));
      dummy.scale.set(scale*(1.65+.5*(1-t)),scale*.80,scale*.88);
    }
    dummy.updateMatrix();
    burst.meshes[group].setMatrixAt(index, dummy.matrix);
  }
  const faded = Math.max(0, 1 - (age / reward.burstDuration) ** 1.7);
  for (const mesh of burst.meshes) { mesh.instanceMatrix.needsUpdate = true; mesh.visible = faded > 0; }
  for (const material of burst.materials) material.opacity = faded;
}
