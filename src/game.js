import { maxEvolution, isEvolution } from './roster.js';
import { findSpawnPoint } from './spawn-placement.js';

export const config = Object.freeze({
  halfWidth: 3.4,
  halfLength: 6.6,
  spawnZ: 4.98,
  spawnZoneRadius: 1.55,
  spawnWarningMargin: .28,
  baseRadius: 0.36,
  maxRadius: 1.48,
  fixedStep: 1 / 120,
  cushionRestitution: 0.84,
  ballRestitution: 0.91,
  mergeVelocityRetention: 0.96,
  rollingDeceleration: 2.15,
  linearDamping: 0.58,
  stopSpeed: 0.065,
  settleTime: 0.22,
  spawnGap: 0,
  minShotSpeed: 2.4,
  maxShotSpeed: 18,
  maxPullDistance: 1.75,
  minPullDistance: 0.09,
  shockwaveMinValue: 32,
  shockwaveBaseReach: 2.4,
  shockwaveMaxReach: 3.6,
  shockwaveBaseDuration: 0.36,
  shockwaveMaxDuration: 0.50,
  shockwaveBaseKick: 4.2,
  shockwaveMaxKick: 6.2,
  shockwaveSpeedCap: 22,
  ultimateDuration: 0.9,
  ultimateKick: 12.5,
});

export function radiusFor(value, settings = config) {
  const raw = settings.baseRadius * Math.cbrt(value / 2);
  return settings.maxRadius * raw / (raw + settings.maxRadius - settings.baseRadius);
}

export function generateValue(highest, random = Math.random) {
  if (highest <= 2) return 2;
  const availableTiers = Math.log2(Math.min(highest, maxEvolution)) - 1;
  const tier = Math.min(availableTiers - 1, Math.floor(random() * availableTiers));
  return 2 ** (tier + 1);
}

export class PoolGame {
  constructor({ random = Math.random, settings = config, discovered = [], onDiscover = () => {} } = {}) {
    this.random = random;
    this.settings = settings;
    this.discovered = new Set([2, ...discovered.filter(isEvolution)]);
    this.onDiscover = onDiscover;
    this.reset();
  }

  reset() {
    this.balls = [];
    this.mergeEvents = [];
    this.shockwaves = [];
    this.score = 0;
    this.highest = 2;
    this.nextValue = 2;
    this.nextId = 0;
    this.settledFor = 0;
    this.currentId = null;
    this.launchId = null;
    this.launchLeftZone = false;
    this.phase = 'ready';
    this.spawnNext();
  }

  createBall(value, x, z, vx = 0, vz = 0) {
    return { id: ++this.nextId, value, radius: radiusFor(value, this.settings), x, z, vx, vz, reaction: null, reactionFor: 0 };
  }

  discover(value) {
    if (!isEvolution(value) || this.discovered.has(value)) return;
    this.discovered.add(value);
    this.onDiscover(this.discovered);
  }

  react(ball, reaction, duration) {
    const rank = { surprise: 1, merge: 2, terror: 3 };
    if (ball.reactionFor > 0 && rank[ball.reaction] > rank[reaction]) return;
    ball.reaction = reaction;
    ball.reactionFor = duration;
  }

  get currentBall() {
    return this.balls.find(ball => ball.id === this.currentId);
  }

  isSpawnBlocked(value = this.nextValue) {
    return this.findSpawnPosition(value) === null;
  }

  findSpawnPosition(value = this.nextValue) {
    return findSpawnPoint(this.settings, radiusFor(value, this.settings), this.balls);
  }

  isNearSpawnZone(ball) {
    const { spawnZoneRadius, spawnWarningMargin, spawnZ } = this.settings;
    return Math.hypot(ball.x, ball.z - spawnZ) <= spawnZoneRadius + spawnWarningMargin + ball.radius;
  }

  get spawnWarning() {
    return this.balls.some(ball => {
      if (ball.id === this.currentId) return false;
      const departing = ball.id === this.launchId && !this.launchLeftZone && (ball.vx !== 0 || ball.vz !== 0);
      return !departing && this.isNearSpawnZone(ball);
    });
  }

  spawnNext() {
    const position = this.findSpawnPosition();
    this.launchId = null;
    this.launchLeftZone = false;
    if (!position) {
      this.phase = 'gameover';
      this.currentId = null;
      return false;
    }

    const ball = this.createBall(this.nextValue, position.x, position.z);
    this.balls.push(ball);
    this.discover(ball.value);
    this.currentId = ball.id;
    this.nextValue = generateValue(this.highest, this.random);
    this.phase = 'ready';
    return true;
  }

  shoot(dx, dz, power) {
    const ball = this.currentBall;
    const length = Math.hypot(dx, dz);
    if (this.phase !== 'ready' || !ball || !Number.isFinite(length) ||
        length === 0 || !Number.isFinite(power) || power <= 0) return false;

    const { minShotSpeed, maxShotSpeed } = this.settings;
    const speed = minShotSpeed + (maxShotSpeed - minShotSpeed) * Math.min(power, 1);
    ball.vx = dx / length * speed;
    ball.vz = dz / length * speed;
    this.phase = 'moving';
    this.launchId = ball.id;
    this.launchLeftZone = false;
    this.currentId = null;
    this.settledFor = 0;
    return true;
  }

  step(dt = this.settings.fixedStep) {
    for (const ball of this.balls) ball.reactionFor = Math.max(0, ball.reactionFor - dt);
    if (this.phase !== 'moving') return;

    for (const ball of this.balls) {
      ball.x += ball.vx * dt;
      ball.z += ball.vz * dt;
      this.keepInBounds(ball);
    }

    this.resolveContacts();
    this.advanceShockwaves(dt);

    const { rollingDeceleration, linearDamping, stopSpeed, settleTime } = this.settings;
    for (const ball of this.balls) {
      const speed = Math.hypot(ball.vx, ball.vz);
      if (speed === 0) continue;
      const remaining = Math.max(0, speed - (rollingDeceleration + speed * linearDamping) * dt);
      const scale = remaining > stopSpeed ? remaining / speed : 0;
      ball.vx *= scale;
      ball.vz *= scale;
    }

    if (this.launchId !== null && !this.launchLeftZone) {
      const launched = this.balls.find(ball => ball.id === this.launchId);
      this.launchLeftZone = !launched || !this.isNearSpawnZone(launched);
    }

    const moving = this.shockwaves.length > 0 || this.balls.some(ball => ball.vx !== 0 || ball.vz !== 0);
    this.settledFor = moving ? 0 : this.settledFor + dt;
    if (this.settledFor >= settleTime) this.spawnNext();
  }

  keepInBounds(ball) {
    const { halfWidth, halfLength, cushionRestitution } = this.settings;
    const xLimit = halfWidth - ball.radius;
    const zLimit = halfLength - ball.radius;
    if (Math.abs(ball.x) > xLimit) {
      const side = Math.sign(ball.x);
      ball.x = side * xLimit;
      if (side * ball.vx > 0) {
        ball.vx *= -cushionRestitution;
        this.react(ball, 'surprise', .22);
      }
    }
    if (Math.abs(ball.z) > zLimit) {
      const side = Math.sign(ball.z);
      ball.z = side * zLimit;
      if (side * ball.vz > 0) {
        ball.vz *= -cushionRestitution;
        this.react(ball, 'surprise', .22);
      }
    }
  }

  resolveContacts() {
    // Repeat after a merge because the new, larger footprint can cause a chain.
    // A few additional passes separate simultaneously touching unequal balls.
    for (let pass = 0; pass < 5; pass++) {
      let merged;
      do {
        merged = false;
        search: for (let i = 0; i < this.balls.length; i++) {
          for (let j = i + 1; j < this.balls.length; j++) {
            const a = this.balls[i];
            const b = this.balls[j];
            const dx = b.x - a.x;
            const dz = b.z - a.z;
            const distance = Math.hypot(dx, dz);
            const contact = a.radius + b.radius;
            if (distance > contact) continue;

            if (a.value === b.value) {
              this.merge(i, j);
              merged = true;
              break search;
            }

            const nx = distance > 0 ? dx / distance : 1;
            const nz = distance > 0 ? dz / distance : 0;
            this.rebound(a, b, nx, nz, contact - distance);
          }
        }
      } while (merged);

      for (const ball of this.balls) this.keepInBounds(ball);
    }
  }

  merge(i, j) {
    const a = this.balls[i];
    const b = this.balls[j];
    const retention = this.settings.mergeVelocityRetention;
    if (a.value === maxEvolution) {
      const event = {
        id: ++this.nextId, x: (a.x + b.x) / 2, z: (a.z + b.z) / 2,
        radius: a.radius, previousRadius: a.radius, value: maxEvolution * 2, ultimate: true,
      };
      this.balls.splice(j, 1);
      this.balls.splice(i, 1);
      this.highest = maxEvolution;
      this.discover(maxEvolution);
      this.score += event.value;
      this.settledFor = 0;
      event.shockwave = this.createShockwave(event);
      this.shockwaves.push(event.shockwave);
      this.mergeEvents.push(event);
      return;
    }
    const ball = this.createBall(
      a.value * 2,
      (a.x + b.x) / 2,
      (a.z + b.z) / 2,
      (a.vx + b.vx) / 2 * retention,
      (a.vz + b.vz) / 2 * retention,
    );
    this.keepInBounds(ball);
    this.balls.splice(j, 1);
    this.balls.splice(i, 1, ball);
    this.highest = Math.max(this.highest, ball.value);
    this.discover(ball.value);
    this.react(ball, 'merge', .60);
    this.score += ball.value;
    this.settledFor = 0;
    for (const wave of this.shockwaves) {
      if (wave.hitIds.has(a.id) || wave.hitIds.has(b.id)) wave.hitIds.add(ball.id);
    }
    const shockwave = this.createShockwave(ball);
    if (shockwave) this.shockwaves.push(shockwave);
    this.mergeEvents.push({
      id: ball.id, x: ball.x, z: ball.z, radius: ball.radius,
      previousRadius: a.radius, value: ball.value, shockwave,
    });
  }

  createShockwave(ball) {
    const settings = this.settings;
    if (ball.value < settings.shockwaveMinValue) return null;
    const strength = Math.min(1, Math.log2(ball.value / settings.shockwaveMinValue) / 3);
    return {
      value: ball.value,
      x: ball.x,
      z: ball.z,
      startRadius: ball.radius,
      radius: ball.radius,
      reach: ball.ultimate ? Math.hypot(settings.halfWidth + Math.abs(ball.x), settings.halfLength + Math.abs(ball.z)) + .2
        : settings.shockwaveBaseReach + strength * (settings.shockwaveMaxReach - settings.shockwaveBaseReach),
      duration: ball.ultimate ? settings.ultimateDuration
        : settings.shockwaveBaseDuration + strength * (settings.shockwaveMaxDuration - settings.shockwaveBaseDuration),
      kick: ball.ultimate ? settings.ultimateKick
        : settings.shockwaveBaseKick + strength * (settings.shockwaveMaxKick - settings.shockwaveBaseKick),
      ultimate: Boolean(ball.ultimate),
      age: 0,
      hitIds: new Set([ball.id]),
    };
  }

  advanceShockwaves(dt) {
    const { shockwaveSpeedCap } = this.settings;
    for (const wave of this.shockwaves) {
      wave.age = Math.min(wave.duration, wave.age + dt);
      const progress = wave.age / wave.duration;
      wave.radius = wave.startRadius + (wave.reach - wave.startRadius) * progress;
      for (const ball of this.balls) {
        if (wave.hitIds.has(ball.id)) continue;
        const dx = ball.x - wave.x;
        const dz = ball.z - wave.z;
        const distance = Math.hypot(dx, dz);
        const edge = Math.max(0, distance - ball.radius);
        if (edge > wave.radius || distance < 1e-8) continue;

        wave.hitIds.add(ball.id);
        const falloff = 1 - Math.max(0, edge - wave.startRadius) / (wave.reach - wave.startRadius);
        const massFactor = Math.min(1.25, Math.max(0.35, Math.sqrt(wave.value / ball.value) * 0.65));
        const distanceFactor = Math.max(0, falloff) ** 1.2;
        const kick = wave.kick * (wave.ultimate ? .32 + .68 * distanceFactor : distanceFactor) * massFactor;
        ball.vx += dx / distance * kick;
        ball.vz += dz / distance * kick;
        if (kick > .1) this.react(ball, 'terror', wave.ultimate ? .85 : .55);
        const speed = Math.hypot(ball.vx, ball.vz);
        if (speed > shockwaveSpeedCap) {
          ball.vx *= shockwaveSpeedCap / speed;
          ball.vz *= shockwaveSpeedCap / speed;
        }
      }
    }
    this.shockwaves = this.shockwaves.filter(wave => wave.age < wave.duration);
  }

  rebound(a, b, nx, nz, overlap) {
    const inverseA = 1 / a.value;
    const inverseB = 1 / b.value;
    const inverseSum = inverseA + inverseB;
    const correction = (overlap + 0.0001) / inverseSum;
    a.x -= nx * correction * inverseA;
    a.z -= nz * correction * inverseA;
    b.x += nx * correction * inverseB;
    b.z += nz * correction * inverseB;

    const closing = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz;
    if (closing >= 0) return;
    if (closing < -.1) {
      this.react(a, 'surprise', .24);
      this.react(b, 'surprise', .24);
    }
    const impulse = -(1 + this.settings.ballRestitution) * closing / inverseSum;
    a.vx -= impulse * nx * inverseA;
    a.vz -= impulse * nz * inverseA;
    b.vx += impulse * nx * inverseB;
    b.vz += impulse * nz * inverseB;
  }
}
