import { PoolGame } from './game.js';

// A private deterministic copy runs the real solver. It can stop before the
// next turn, and never invokes the live random source or discovery callbacks.
class AimSimulation extends PoolGame {
  resolveContacts() {
    // Avoid all five solver passes in the overwhelmingly common no-contact
    // step. All balls are already clamped by step() before this method.
    for (let i = 0; i < this.balls.length; i++) {
      const a = this.balls[i];
      for (let j = i + 1; j < this.balls.length; j++) {
        const b = this.balls[j];
        const dx = a.x - b.x, dz = a.z - b.z;
        const reach = a.radius + b.radius;
        if (dx * dx + dz * dz <= reach * reach + 1e-10) return super.resolveContacts();
      }
    }
  }

  noteShooterContact(a,b) {
    if(this.firstShooterContact||a.id!==this.shooterId&&b.id!==this.shooterId) return;
    this.firstShooterContact={id:a.id===this.shooterId?b.id:a.id,deflections:this.shooterDeflections};
  }

  recordBounce(ball,kind,contact) {
    if(ball.id===this.shooterId&&!this.firstShooterContact)this.shooterDeflections++;
    super.recordBounce(ball,kind,contact);
  }

  rebound(a,b,nx,nz,overlap) {
    if((b.vx-a.vx)*nx+(b.vz-a.vz)*nz<0)this.noteShooterContact(a,b);
    super.rebound(a,b,nx,nz,overlap);
  }

  merge(i, j, value) {
    const a=this.balls[i],b=this.balls[j];
    const source = a.id===this.shooterId?a:b.id===this.shooterId?b:null;
    if (source) {
      this.noteShooterContact(a,b);
      this.mergePoint = { x: source.x, z: source.z };
    }
    super.merge(i, j, value);
  }
}

export const aimDotSpacing = .29;
export const aimDotHeight = .059;
export const aimPowerHue = power => .56 - power * .51;
export const aimLeadDistance = 4.35;
export const aimContactReach = 4.95;
export const aimOutgoingDistance = 1.35;
export const aimDotLimit = 21;
const maxPredictionSteps = 480;

export function predictShot(game,aim,candidate=game.launchCandidate()) {
  return predictShotTrace(game,aim,candidate).path;
}

// The full solver trace still drives the short visible guide. Contact identity
// is captured in that same simulation, even when it lies beyond the dots.
export function predictShotTrace(game, aim, candidate = game.launchCandidate()) {
  if (!candidate || !aim) return {path:[],targetId:null};
  const sim = new AimSimulation({ settings: game.settings, random: () => 0, automaticJourney:false });
  sim.ultimateCount = game.ultimateCount;
  sim.radiusScale = game.radiusScale;
  sim.ultimateGrowth = game.ultimateGrowth ? {...game.ultimateGrowth} : null;
  sim.balls = game.balls.map(ball => ({ ...ball }));
  sim.nextId = game.nextId;
  if (candidate.ghost) {
    const ball = sim.createBall(candidate.value, candidate.x, candidate.z);
    sim.balls.push(ball);
    sim.currentId = ball.id;
    sim.shockwaves = game.shockwaves.map(wave => ({ ...wave, hitIds: new Set(wave.hitIds) }));
  } else sim.currentId = game.currentId;
  sim.highest = game.highest;
  sim.nextValue=game.nextValue;
  sim.secondNextValue=game.secondNextValue;
  sim.charge = game.launchCharge;
  sim.shooterId = sim.currentId;
  sim.shooterDeflections=0;
  if (!sim.shoot(aim.dx, aim.dz, aim.power)) return {path:[],targetId:null};
  const shooter = sim.balls.find(ball => ball.id === sim.shooterId);
  const points = [{ x: shooter.x, z: shooter.z, step: 0, kind: 'start' }];
  const dt = game.settings.fixedStep;
  for (let step = 1; step <= maxPredictionSteps; step++) {
    const beforeX = shooter.vx, beforeZ = shooter.vz;
    const speed = Math.hypot(beforeX, beforeZ);
    sim.step(dt);
    if (sim.mergePoint) {
      points.push({ ...sim.mergePoint, step, kind: 'merge' });
      break;
    }
    const { rollingDeceleration, linearDamping, stopSpeed } = game.settings;
    const remaining = Math.max(0, speed - (rollingDeceleration + speed * linearDamping) * dt);
    const scale = remaining > stopSpeed ? remaining / speed : 0;
    const contact = Math.hypot(shooter.vx - beforeX * scale, shooter.vz - beforeZ * scale) > 1e-6;
    const stopped = shooter.vx === 0 && shooter.vz === 0;
    points.push({ x: shooter.x, z: shooter.z, step, kind: contact ? 'contact' : stopped ? 'stop' : 'travel' });
    if (stopped) break;
  }
  const contact=sim.firstShooterContact;
  // A contact following two or more rail/obstacle deflections is too remote
  // from the deliberate aim cue. A predicted new chain body is not live yet.
  const targetId=contact&&contact.deflections<=1&&game.balls.some(ball=>ball.id===contact.id)?contact.id:null;
  return {path:points,targetId};
}

export function sampleAimPath(path, startGap, spacing = aimDotSpacing, limit = aimDotLimit) {
  if (path.length < 2) return [];
  const dots = [];
  let traveled = 0, next = startGap, outgoing = false, endDistance = aimLeadDistance;
  for (let i = 1; i < path.length && dots.length < limit; i++) {
    const a = path[i - 1], b = path[i];
    // The solver may already have corrected the position at a second hit.
    // Stop before sampling that segment so the first outgoing leg stays straight.
    if (outgoing && (b.kind === 'contact' || b.kind === 'merge')) break;
    const dx = b.x - a.x, dz = b.z - a.z;
    const length = Math.hypot(dx, dz);
    while (length > 0 && next <= Math.min(traveled + length, endDistance) && dots.length < limit) {
      const t = (next - traveled) / length;
      dots.push({ x: a.x + dx * t, z: a.z + dz * t, dx: dx / length, dz: dz / length, outgoing, kind: 'travel' });
      next += spacing;
    }
    traveled += length;
    // A nearby side cushion can be just past the straight-dot cap. Continue
    // the private trace a little farther for its first impact marker only.
    if (traveled > endDistance) {
      if (outgoing || traveled > aimContactReach || b.kind === 'stop') break;
      if (b.kind !== 'contact' && b.kind !== 'merge') continue;
    }
    if (b.kind === 'contact' || b.kind === 'merge') {
      // A distinct impact marker and a fresh half-spacing phase make the
      // outgoing dots visible even when a head-on rebound retraces its path.
      if (traveled >= startGap * .6 && dots.length < limit) {
        if (dots.length && Math.hypot(dots.at(-1).x - b.x, dots.at(-1).z - b.z) < spacing * .47) dots.pop();
        dots.push({ x: b.x, z: b.z, outgoing, kind: b.kind });
      }
      if (b.kind === 'merge') break;
      outgoing = true;
      endDistance = traveled + aimOutgoingDistance;
      next = traveled + spacing * .62;
    }
  }
  return dots;
}
