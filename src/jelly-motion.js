import * as THREE from 'three';
import { evolution } from './roster.js';
import { config } from './game.js';
import { fitsArena } from './arenas.js';

export const trailLifetime = 2.45;
const trailLimit = 760;
const dropLimit = 320;
const clamp = THREE.MathUtils.clamp;

export function newJellyMotion() {
  return {
    yaw: 0, along: 1, cross: 1, height: 1, bend: 0,
    alongVelocity: 0, crossVelocity: 0, heightVelocity: 0, bendVelocity: 0,
    impact: 0, waveRecoil: 0, release: 0, flinch: 0, wasAiming: false,
  };
}

export function registerJellyImpact(motion, previousVx, previousVz, ball, waveHit = false) {
  const delta = Math.hypot(ball.vx - previousVx, ball.vz - previousVz);
  if (waveHit || delta > 1.15 && (Math.hypot(previousVx, previousVz) > .3 || ball.reaction === 'surprise' || ball.reaction === 'terror')) {
    const strength = waveHit ? clamp(delta / 5, .28, 1) : clamp(delta / 9, 0, 1);
    motion.impact = Math.max(motion.impact, strength);
    motion.alongVelocity -= strength * 2.15;
    motion.crossVelocity += strength * 1.55;
    motion.heightVelocity -= strength * .85;
    if (waveHit) {
      motion.waveRecoil = Math.max(motion.waveRecoil, strength);
      motion.yaw = Math.atan2(ball.vx - previousVx, ball.vz - previousVz);
      motion.alongVelocity -= strength * 2.4;
      motion.crossVelocity += strength * 1.8;
      motion.heightVelocity += strength * .9;
    }
    return strength;
  }
  return 0;
}

export function registerNearMiss(motion) {
  motion.flinch = 1;
  motion.along=Math.max(.64,motion.along*.84);
  motion.cross=Math.max(.65,motion.cross*.84);
  motion.height=Math.min(1.48,motion.height*1.22);
  motion.alongVelocity -= 1.8;
  motion.heightVelocity += 2.2;
  motion.crossVelocity -= 1.3;
}

export function registerMergeRecoil(motion, ball, impact, chain=1) {
  const strength=clamp(.29+.58*impact+.13*Math.min(3,chain-1),0,1);
  if(Math.hypot(ball.vx,ball.vz)>.04) motion.yaw=Math.atan2(ball.vx,ball.vz);
  motion.impact=Math.max(motion.impact,strength);
  motion.alongVelocity-=strength*3.1;
  motion.crossVelocity+=strength*2.05;
  motion.heightVelocity-=strength*1.1;
}

function spring(motion, axis, target, step) {
  const velocity = axis + 'Velocity';
  motion[velocity] += ((target - motion[axis]) * 245 - motion[velocity] * 19) * step;
  motion[axis] += motion[velocity] * step;
  const bounded = axis === 'bend' ? clamp(motion[axis], -.32, .32) : clamp(motion[axis], .48, 1.72);
  if (bounded !== motion[axis]) motion[velocity] = 0;
  motion[axis] = bounded;
  if (Math.abs(motion[axis] - target) < .001 && Math.abs(motion[velocity]) < .008) {
    motion[axis] = target;
    motion[velocity] = 0;
  }
}

// World-axis deformation only. The rolling quaternion is never part of this spring.
export function updateJellyMotion(motion, ball, aim, dt) {
  const speed = Math.hypot(ball.vx, ball.vz);
  const ratio = Math.sqrt(clamp(speed / 13, 0, 1));
  let turn = 0;
  if (aim) {
    motion.yaw = Math.atan2(aim.dx, aim.dz);
  } else if (speed > .04) {
    const direction = Math.atan2(ball.vx, ball.vz);
    turn = Math.atan2(Math.sin(direction - motion.yaw), Math.cos(direction - motion.yaw));
    // At a rebound the compressed front becomes the new trailing side.
    motion.yaw += Math.abs(turn) > 1.3 && motion.impact > .15 ? turn : turn * (1 - Math.exp(-dt * 32));
  }
  if (motion.wasAiming && !aim && speed > .1) {
    motion.release = 1;
    motion.alongVelocity += 1.15;
  }
  motion.wasAiming = Boolean(aim);
  const { impact, release, waveRecoil, flinch } = motion;
  const pull = aim?.power ?? 0;
  const target = aim ? {
    along: 1 + .58 * pull, cross: 1 - .22 * pull, height: 1 - .39 * pull,
  } : {
    along: 1 + .48 * ratio + .25 * release - .60 * impact - .34 * waveRecoil - .27 * flinch,
    cross: 1 - .17 * ratio + .26 * impact + .23 * waveRecoil - .23 * flinch,
    height: 1 - .31 * ratio - .05 * release + .14 * impact + .13 * waveRecoil + .31 * flinch,
  };
  const steps = Math.max(1, Math.ceil(dt / .012));
  for (let i = 0; i < steps; i++) {
    const step = dt / steps;
    spring(motion, 'along', target.along, step);
    spring(motion, 'cross', target.cross, step);
    spring(motion, 'height', target.height, step);
    spring(motion, 'bend', aim ? 0 : clamp(-turn * .18, -.24, .24) * ratio, step);
  }
  motion.impact *= Math.exp(-dt * 12);
  motion.waveRecoil *= Math.exp(-dt * 8);
  motion.release *= Math.exp(-dt * 10);
  motion.flinch *= Math.exp(-dt * 8);
  if (motion.flinch < .001) motion.flinch = 0;
  if (motion.impact < .001) motion.impact = 0;
  if (motion.waveRecoil < .001) motion.waveRecoil = 0;
  if (motion.release < .001) motion.release = 0;
  return motion;
}

function makeTrailMesh(limit) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(limit * 6 * 3), 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('tintColor', new THREE.BufferAttribute(new Float32Array(limit * 6 * 3), 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('wetness', new THREE.BufferAttribute(new Float32Array(limit * 6), 1).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('across', new THREE.BufferAttribute(new Float32Array(limit * 6), 1).setUsage(THREE.DynamicDrawUsage));
  geometry.setDrawRange(0, 0);
  const material = new THREE.ShaderMaterial({
    uniforms: { arena: { value: new THREE.Vector2(config.halfWidth, config.halfLength) } },
    vertexShader: `
      attribute vec3 tintColor;
      attribute float wetness;
      attribute float across;
      varying vec2 floorPosition;
      varying vec3 tint;
      varying float fade;
      varying float ribbonX;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        floorPosition = position.xz;
        tint = tintColor;
        fade = wetness;
        ribbonX = across;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `
      uniform vec2 arena;
      varying vec2 floorPosition;
      varying vec3 tint;
      varying float fade;
      varying float ribbonX;
      void main() {
        if (abs(floorPosition.x) > arena.x || abs(floorPosition.y) > arena.y) discard;
        float side = abs(ribbonX);
        float edge = 1.0 - smoothstep(0.69, 1.0, side);
        float gloss = exp(-pow((ribbonX + 0.56) * 10.0, 2.0));
        float faint = exp(-pow((ribbonX - 0.60) * 7.0, 2.0));
        vec3 color = mix(tint, vec3(0.88, 1.0, 0.98), gloss * 0.46 + faint * 0.16);
        gl_FragColor = vec4(color, edge * fade * (0.47 + gloss * 0.16 + faint * 0.08));
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 0;
  return mesh;
}

function makeDropMesh(limit) {
  const geometry = new THREE.SphereGeometry(1, 10, 7);
  geometry.setAttribute('instanceFade', new THREE.InstancedBufferAttribute(new Float32Array(limit), 1).setUsage(THREE.DynamicDrawUsage));
  const material = new THREE.ShaderMaterial({
    vertexShader: `
      attribute float instanceFade;
      varying vec3 n;
      varying vec3 eye;
      varying vec3 tint;
      varying float fade;
      void main() {
        mat4 modelView = modelViewMatrix * instanceMatrix;
        vec4 positionView = modelView * vec4(position, 1.0);
        n = normalize(mat3(modelView) * normal);
        eye = -positionView.xyz;
        tint = instanceColor;
        fade = instanceFade;
        gl_Position = projectionMatrix * positionView;
      }`,
    fragmentShader: `
      varying vec3 n;
      varying vec3 eye;
      varying vec3 tint;
      varying float fade;
      void main() {
        vec3 normal = normalize(n);
        vec3 view = normalize(eye);
        vec3 light = normalize(vec3(-0.55,0.65,0.7));
        float diffuse = max(dot(normal, light), 0.0);
        float rim = pow(1.0 - max(dot(normal,view),0.0),2.0);
        float gloss = pow(max(dot(normal, normalize(light + view)),0.0),35.0);
        vec3 color = tint * (0.58 + 0.52 * diffuse) + vec3(1.0) * (gloss * 0.84 + rim * 0.24);
        gl_FragColor = vec4(color, fade * 0.92);
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, toneMapped: false,
  });
  const mesh = new THREE.InstancedMesh(geometry, material, limit);
  mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(limit * 3), 3).setUsage(THREE.DynamicDrawUsage);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.count = 0;
  mesh.renderOrder = 1;
  return mesh;
}

// Every blob has a separate visual random stream. It never advances game.random
// or Math.random, so effects can't change the sequence of upcoming creatures.
export function visualRandom(state) {
  let n = state.rng | 0;
  n ^= n << 13;
  n ^= n >>> 17;
  n ^= n << 5;
  state.rng = n >>> 0;
  return state.rng / 4294967296;
}

export function newTrailState(x, z, id = 1, value = 2) {
  const state = {
    anchorX: x, anchorZ: z, path: 0, dropPath: 0, dx: 0, dz: 0,
    lastTrail: null, lastSerial: 0, wet: true, runRemaining: 0,
    rng: ((Math.imul(id + 17, 0x9e3779b1) ^ Math.imul(value + 29, 0x85ebca6b)) >>> 0) || 1,
  };
  // Independent droplet stream keeps sparse sprays from altering the trail's
  // spacing/width stream. A random initial phase avoids synchronized drops.
  const phase=visualRandom(state);
  state.spacing = .1 + visualRandom(state) * .12;
  state.dropRandom={rng:(state.rng^0x9e3779b9)>>>0||1};
  state.nextDrop=.65+visualRandom(state.dropRandom)*.70;
  state.dropPath=phase*state.nextDrop;
  return state;
}

export class JellyEffects {
  constructor(scene) {
    this.trailMesh = makeTrailMesh(trailLimit);
    this.dropMesh = makeDropMesh(dropLimit);
    scene.add(this.trailMesh, this.dropMesh);
    this.trails = Array.from({ length: trailLimit }, () => ({ active: false, tint: new THREE.Color() }));
    this.drops = Array.from({ length: dropLimit }, () => ({ active: false, tint: new THREE.Color() }));
    this.trailCursor = 0;
    this.trailSerial = 0;
    this.dropCursor = 0;
    this.activeTrails = 0;
    this.activeDrops = 0;
    this.matrix = new THREE.Matrix4();
    this.position = new THREE.Vector3();
    this.rotation = new THREE.Quaternion();
    this.scale = new THREE.Vector3();
    this.up = new THREE.Vector3(0, 1, 0);
  }

  addTrail(x1, z1, x2, z2, ball, state) {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const length = Math.hypot(dx, dz);
    if (length < .025) return;
    const slot = this.trails[this.trailCursor];
    this.trailCursor = (this.trailCursor + 1) % this.trails.length;
    const serial = ++this.trailSerial;
    const nx = dx / length, nz = dz / length;
    const previous = state?.lastTrail;
    const connected = previous && previous !== slot && previous.active && previous.serial === state.lastSerial &&
      Math.hypot(previous.x2 - x1, previous.z2 - z1) < .02 && previous.dx * nx + previous.dz * nz > -.25;
    const variation = state ? visualRandom(state) : .5;
    const width = ball.radius * (.36 + .36 * variation);
    Object.assign(slot, {
      active: true, age: 0, serial, x1, z1, x2, z2, dx: nx, dz: nz, length, width,
      previous: connected ? previous : null, previousSerial: connected ? previous.serial : 0,
      next: null, nextSerial: 0,
    });
    slot.tint.set(evolution(ball.value).color);
    if (connected) {
      previous.next = slot;
      previous.nextSerial = serial;
    }
    if (state) {
      state.lastTrail = slot;
      state.lastSerial = serial;
    }
  }

  addDrop(ball, dx, dz, random, impact = 0, waveHit = false) {
    const speed = Math.hypot(ball.vx, ball.vz);
    const slot = this.drops[this.dropCursor];
    this.dropCursor = (this.dropCursor + 1) % this.drops.length;
    const spread = visualRandom(random) * 2 - 1;
    const variation = .52 + visualRandom(random) * 1.08;
    const radius = waveHit ? clamp(ball.radius * (.22 + impact * .06) * variation, .028, .24)
      : ball.radius * (impact ? .062 + impact * .016 : .05) * variation;
    const spray=waveHit?1:.56;
    const lateral = .35 + visualRandom(random) * 1.35 + Math.min(1.5, speed * .075) + impact * 1.05;
    const rear = .15 + visualRandom(random) * .85;
    const launch = visualRandom(random);
    Object.assign(slot, {
      active: true, ordinary: !waveHit, age: -visualRandom(random) * .075, life: 1.35 + visualRandom(random) * .55, radius, landed: false, landAge: 0,
      shape: .78 + visualRandom(random) * 1.05,
      x: ball.x - dx * ball.radius * rear + dz * spread * ball.radius * .70,
      z: ball.z - dz * ball.radius * rear - dx * spread * ball.radius * .70,
      y: .06 + ball.radius * (waveHit ? .25 + launch*.34 : .18 + launch*.18),
      vx: spray*(-dx * (.25 + visualRandom(random) * (.8 + speed * .17)) + dz * spread * lateral),
      vz: spray*(-dz * (.25 + visualRandom(random) * (.8 + speed * .17)) - dx * spread * lateral),
      vy: (waveHit?1:.60)*(.40 + launch * 1.1 + Math.min(1.3, speed * .09) * variation + impact * 1.25),
    });
    slot.tint.set(evolution(ball.value).color);
  }

  addLandedSplat(x,z,radius,value,direction) {
    if(this.arena&&!fitsArena(this.arena,x,z,0)) return;
    const slot=this.drops[this.dropCursor];
    this.dropCursor=(this.dropCursor+1)%this.drops.length;
    const size=clamp(radius*.55,.028,.17);
    Object.assign(slot,{active:true,ordinary:false,age:0,life:1.55,landed:true,landAge:0,radius:size,
      shape:1.25,x,z,y:.021+size*.08,vx:Math.cos(direction),vz:Math.sin(direction),vy:0});
    slot.tint.set(evolution(Math.min(value,2048)).color);
  }

  recordImpact(ball, previousVx, previousVz, state, strength, waveHit = false) {
    const length = Math.hypot(previousVx, previousVz) || Math.hypot(ball.vx, ball.vz) || 1;
    const dx = previousVx || previousVz ? previousVx / length : ball.vx / length;
    const dz = previousVx || previousVz ? previousVz / length : ball.vz / length;
    const random=state.dropRandom;
    const expected=ball.radius/config.baseRadius*(.25+.95*strength);
    const count = waveHit ? 7+Math.floor(visualRandom(random)*(4+strength*6))
      : Math.floor(expected+visualRandom(random));
    for (let i = 0; i < count; i++) this.addDrop(ball, dx, dz, random, strength, waveHit);
  }

  recordMovement(ball, fromX, fromZ, state) {
    const dx = ball.x - fromX;
    const dz = ball.z - fromZ;
    const distance = Math.hypot(dx, dz);
    if (distance < 1e-8) return;
    const nx = dx / distance, nz = dz / distance;
    const changedDirection = state.path > 0 && state.dx * nx + state.dz * nz < .6;
    if (changedDirection) {
      this.addTrail(state.anchorX, state.anchorZ, fromX, fromZ, ball, state);
      state.anchorX = fromX;
      state.anchorZ = fromZ;
      state.path = 0;
    }
    let remaining = distance;
    let px = fromX, pz = fromZ;
    const scale = clamp(ball.radius / .4, .75, 1.7);
    while (remaining > 1e-8) {
      if (state.runRemaining <= 1e-8) {
        state.runRemaining = scale * (state.wet ? .22 + visualRandom(state) * .58 : .16 + visualRandom(state) * .48);
      }
      const step = Math.min(remaining, state.runRemaining);
      px += nx * step;
      pz += nz * step;
      state.runRemaining -= step;
      remaining -= step;
      if (state.wet) {
        state.path += step;
        if (state.path >= state.spacing * scale || state.runRemaining <= 1e-8 ||
            (remaining <= 1e-8 && Math.hypot(ball.vx, ball.vz) === 0)) {
          this.addTrail(state.anchorX, state.anchorZ, px, pz, ball, state);
          state.anchorX = px;
          state.anchorZ = pz;
          state.path = 0;
          state.spacing = .10 + visualRandom(state) * .12;
        }
      } else {
        state.anchorX = px;
        state.anchorZ = pz;
      }
      if (state.runRemaining <= 1e-8) {
        state.wet = !state.wet;
        state.lastTrail = null;
        state.lastSerial = 0;
      }
    }
    // Integrate an expected .55 droplets per nine units for the smallest
    // blob, scaling linearly with physical radius rather than its tier ID.
    state.dropPath += distance*(.55/9)*ball.radius/config.baseRadius;
    while (state.dropPath >= state.nextDrop) {
      state.dropPath -= state.nextDrop;
      this.addDrop(ball,nx,nz,state.dropRandom);
      state.nextDrop=.65+visualRandom(state.dropRandom)*.70;
    }
    state.dx = nx;
    state.dz = nz;
  }

  update(dt) {
    const { position, tintColor, wetness, across } = this.trailMesh.geometry.attributes;
    const writeVertex = (vertex, x, z, fade, side, tint) => {
      position.setXYZ(vertex, x, .020, z);
      tintColor.setXYZ(vertex, tint.r, tint.g, tint.b);
      wetness.setX(vertex, fade);
      across.setX(vertex, side);
    };
    // Expire the entire set before evaluating joint connectivity.
    for (const trail of this.trails) {
      if (!trail.active) continue;
      trail.age += dt;
      if (trail.age >= trailLifetime) trail.active = false;
    }
    let trailIndex = 0;
    for (const trail of this.trails) {
      if (!trail.active) continue;
      const previous = trail.previous?.active && trail.previous.serial === trail.previousSerial ? trail.previous : null;
      const next = trail.next?.active && trail.next.serial === trail.nextSerial ? trail.next : null;
      const startAge = previous?.age ?? trail.age;
      const startProgress = startAge / trailLifetime;
      const endProgress = trail.age / trailLifetime;
      const startWidth = (previous?.width ?? trail.width) * (1 - startProgress * .42) * (previous ? .5 : .12);
      const endWidth = trail.width * (1 - endProgress * .42) * (next ? .5 : .34);
      const startFade = previous ? (1 - startProgress) ** 1.22 : 0;
      const endFade = (1 - endProgress) ** 1.22 * (next ? 1 : .76);
      const startDX = trail.dx + (previous?.dx ?? trail.dx);
      const startDZ = trail.dz + (previous?.dz ?? trail.dz);
      const endDX = trail.dx + (next?.dx ?? trail.dx);
      const endDZ = trail.dz + (next?.dz ?? trail.dz);
      const startScale = startWidth / Math.hypot(startDX, startDZ);
      const endScale = endWidth / Math.hypot(endDX, endDZ);
      const sx = -startDZ * startScale, sz = startDX * startScale;
      const ex = -endDZ * endScale, ez = endDX * endScale;
      const i = trailIndex * 6;
      writeVertex(i, trail.x1 + sx, trail.z1 + sz, startFade, -1, trail.tint);
      writeVertex(i + 1, trail.x1 - sx, trail.z1 - sz, startFade, 1, trail.tint);
      writeVertex(i + 2, trail.x2 - ex, trail.z2 - ez, endFade, 1, trail.tint);
      writeVertex(i + 3, trail.x1 + sx, trail.z1 + sz, startFade, -1, trail.tint);
      writeVertex(i + 4, trail.x2 - ex, trail.z2 - ez, endFade, 1, trail.tint);
      writeVertex(i + 5, trail.x2 + ex, trail.z2 + ez, endFade, -1, trail.tint);
      trailIndex++;
    }
    this.activeTrails = trailIndex;
    this.trailMesh.geometry.setDrawRange(0, trailIndex * 6);
    position.needsUpdate = tintColor.needsUpdate = wetness.needsUpdate = across.needsUpdate = true;

    const dropFade = this.dropMesh.geometry.attributes.instanceFade;
    let dropIndex = 0;
    for (const drop of this.drops) {
      if (!drop.active) continue;
      drop.age += dt;
      if (drop.age < 0) continue;
      if (drop.landed && (drop.landAge += dt) >= drop.life) { drop.active = false; continue; }
      if (!drop.landed) {
        drop.x = clamp(drop.x + drop.vx * dt, -config.halfWidth, config.halfWidth);
        drop.z = clamp(drop.z + drop.vz * dt, -config.halfLength, config.halfLength);
        drop.y += drop.vy * dt;
        if (drop.y > drop.radius) drop.vy -= 6.5 * dt;
        else {
          if(this.arena&&!fitsArena(this.arena,drop.x,drop.z,0)) {drop.active=false;continue;}
          drop.landed=true;drop.landAge=0;drop.y=.021+drop.radius*.08;
        }
      }
      this.position.set(drop.x, drop.y, drop.z);
      this.rotation.setFromAxisAngle(this.up, Math.atan2(drop.vx, drop.vz));
      const stretch = drop.landed ? .85+drop.shape*.17 : drop.shape;
      this.scale.set(drop.radius*(drop.landed?.67:1), drop.radius * (drop.landed?.075:1), drop.radius * stretch);
      this.matrix.compose(this.position, this.rotation, this.scale);
      this.dropMesh.setMatrixAt(dropIndex, this.matrix);
      this.dropMesh.setColorAt(dropIndex, drop.tint);
      dropFade.setX(dropIndex, drop.landed ? (drop.ordinary?.22:.34)*Math.min(1,(drop.life-drop.landAge)/.72) : (drop.ordinary?.85:1));
      dropIndex++;
    }
    this.dropMesh.count = this.activeDrops = dropIndex;
    this.dropMesh.instanceMatrix.needsUpdate = this.dropMesh.instanceColor.needsUpdate = dropFade.needsUpdate = true;
  }

  clear() {
    for (const trail of this.trails) trail.active = false;
    for (const drop of this.drops) drop.active = false;
    this.trailCursor = this.dropCursor = 0;
    this.activeTrails = 0;
    this.trailMesh.geometry.setDrawRange(0, 0);
    this.dropMesh.count = this.activeDrops = 0;
  }
}
