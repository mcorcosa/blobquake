import { maxEvolution, isEvolution, baseTierDiscoveries, parseTierDiscovery, tierDiscoveryId } from './roster.js';
import { findSpawnPoint } from './spawn-placement.js';
import { arenas, getArena, resolveArenaContact, boundaryAt } from './arenas.js';

export const fullCharge = 5;
export const styleMultiplier = charge => 1 + charge / fullCharge;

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
  mergeFollowThrough: .32,
  mergeFollowThroughCap: 1.65,
  mergeCutAngle: .24,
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
  ordinaryWaveReachBoost: .25,
  shockwaveBaseDuration: 0.36,
  shockwaveMaxDuration: 0.50,
  shockwaveBaseKick: 4.2,
  shockwaveMaxKick: 6.2,
  ordinaryWaveKickBoost: .4,
  shockwaveSpeedCap: 22,
  ultimateDuration: 0.9,
  ultimateKick: 12.5,
  ultimateProtectionDuration: 8,
  ultimateProtectionMargin: .65,
  ultimateProtectionAcceleration: 24,
  ultimateProtectionExitSpeed: 6,
  ultimateTipDuration: 1.05,
  ultimateTipMaxAngle: Math.PI / 22,
  ultimateTipAcceleration: 8.35,
  ultimateTipSpeedCap: 3.8,
});

export const ultimateProgress = count => 1 - .875 ** Math.max(0, count);
export const ultimateRadiusScale = count => 1 + .12 * ultimateProgress(count);
const ultimateGrowthDuration = .56;

export function radiusFor(value, settings = config, scale = 1) {
  const raw = settings.baseRadius * Math.cbrt(value / 2);
  return settings.maxRadius * raw / (raw + settings.maxRadius - settings.baseRadius) * scale;
}

const nextBlobWeights = [24, 20, 16, 13, 10, 8, 6, 3];

export function generateValue(highest, random = Math.random, ultimateCount = 0) {
  if (highest <= 2) return 2;
  const availableTiers = Math.min(nextBlobWeights.length, Math.log2(highest) - 1);
  const weights = nextBlobWeights.slice(0, availableTiers);
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  const mix = .16 * ultimateProgress(ultimateCount);
  const draw = random();
  let cumulative = 0;
  for (let tier = 0; tier < weights.length; tier++) {
    cumulative += weights[tier];
    if (draw < (1 - mix) * cumulative / total + mix * (tier + 1) / weights.length) return 2 ** (tier + 1);
  }
  return 2 ** weights.length;
}

export function journeyBoardName(index) {
  const arena=arenas[index%arenas.length],cycle=Math.floor(index/arenas.length)+1;
  const suffix=['','I','II','III','IV','V','VI','VII','VIII','IX','X'][cycle]??cycle;
  return `${arena.name}${cycle===1?'':` ${suffix}`}`;
}

export class PoolGame {
  constructor({ random = Math.random, settings = config, table, discovered = [], tierDiscovered, onDiscover = () => {}, onTierDiscover = () => {}, onProgress, onJourney, automaticJourney = true } = {}) {
    this.random = random;
    this.baseSettings = settings;
    this.startSettings = table ? this.settingsFor(table) : settings;
    this.settings = this.startSettings;
    this.automaticJourney=automaticJourney;
    this.onJourney=onJourney;
    this.discovered = new Set([2, ...discovered.filter(isEvolution)]);
    this.tierDiscovered = tierDiscovered===undefined ? baseTierDiscoveries(discovered) : new Set([tierDiscoveryId(2,0),...[...tierDiscovered].filter(parseTierDiscovery)]);
    for(const id of this.tierDiscovered)this.discovered.add(parseTierDiscovery(id).value);
    this.onDiscover = onDiscover;
    this.onTierDiscover = onTierDiscover;
    this.onProgress = onProgress;
    this.reset();
  }

  settingsFor(id) {
    const arena = getArena(id);
    return {...this.baseSettings, arena, spawnZ:arena.id==='classic'?this.baseSettings.spawnZ:arena.spawnZ};
  }

  get tableId() { return this.settings.arena?.id ?? 'classic'; }

  setTable(id) {
    this.startSettings = this.settingsFor(id);
    this.reset();
  }

  reset() {
    this.settings=this.startSettings;
    this.journey=null;
    this.journeyIndex=arenas.findIndex(arena=>arena.id===this.tableId);
    this.boardsReached=1;
    this.pendingJourney=0;
    this.journeyOpener=false;
    this.boardScores=Object.fromEntries(arenas.map(arena=>[arena.id,0]));
    this.shot = null;
    this.shotCount = 0;
    this.runBanks = 0;
    this.runChainBonuses = 0;
    this.runTierDiscovered = new Set();
    this.charge = 0;
    this.balls = [];
    this.mergeEvents = [];
    this.shockwaves = [];
    this.ultimateProtectionFor = 0;
    this.ultimateProtectionHitIds = new Set();
    this.ultimateTip = null;
    this.ultimateTipPending = false;
    this.ultimateCount = 0;
    this.radiusScale = 1;
    this.ultimateGrowth = null;
    this.score = 0;
    this.highest = 2;
    this.nextValue = 2;
    this.secondNextValue = 2;
    this.nextId = 0;
    this.settledFor = 0;
    this.currentId = null;
    this.launchId = null;
    this.launchLeftZone = false;
    this.hasAdvancedSinceLaunch = false;
    this.phase = 'ready';
    this.onProgress?.({type:'run',table:this.tableId});
    this.spawnNext();
  }

  get ultimateRadiusTarget() { return ultimateRadiusScale(this.ultimateCount); }
  get evolutionPressure() { return Math.max(0, Math.min(1, (this.radiusScale - 1) / .12)); }
  radiusFor(value) { return radiusFor(value, this.settings, this.radiusScale); }

  createBall(value, x, z, vx = 0, vz = 0) {
    return { id: ++this.nextId, value, radius: this.radiusFor(value), x, z, vx, vz, reaction: null, reactionFor: 0 };
  }

  discover(value) { this.discoverTierValues([value]); }

  discoverTierValues(values,stage=this.ultimateCount,afterUltimate=false) {
    const fresh=[];
    for(const value of values) {
      if(!isEvolution(value))continue;
      const id=tierDiscoveryId(value,stage);
      // Run grading counts real encounters independently of lifetime unlocks.
      this.runTierDiscovered.add(id);
      if(this.tierDiscovered.has(id))continue;
      this.tierDiscovered.add(id);fresh.push({value,stage});
    }
    if(fresh.length)this.onTierDiscover(this.tierDiscovered,fresh,afterUltimate);
    for(const value of values) {
      if(!isEvolution(value)||this.discovered.has(value))continue;
      this.discovered.add(value);
      this.onDiscover(this.discovered);
      this.onProgress?.({type:'discovery',count:this.discovered.size});
    }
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

  get wildBall() {
    if (this.phase === 'ready') return !this.journeyOpener && this.charge === fullCharge ? this.currentBall : undefined;
    if (this.phase === 'moving' && this.shot?.charge === fullCharge && !this.shot.discharged) {
      return this.balls.find(ball => ball.id === this.launchId);
    }
  }

  // A launch preview is not a ball: it has no ID, collision or discovery.
  get canFlow() {
    return this.phase === 'moving' && this.hasAdvancedSinceLaunch && !this.wildBall && !this.shot?.ultimate &&
      !this.ultimateProtectionFor && !this.ultimateTipPending && !this.ultimateTip && !this.ultimateGrowth &&
      !this.shockwaves.some(wave => wave.ultimate);
  }

  launchCandidate() {
    if (this.phase === 'ready') return this.currentBall;
    if (!this.canFlow) return null;
    const placement=this.nextPlacement();
    if(!placement)return null;
    return {...placement,vx:0,vz:0,ghost:true};
  }

  get launchCharge() {
    if(this.journeyOpener)return 0;
    return this.canFlow && this.shot && !this.shot.setup && !this.shot.merges && !this.shot.discharged
      ? Math.max(0, this.charge - 1) : this.charge;
  }

  isSpawnBlocked(value = this.nextValue) {
    return this.findSpawnPosition(value) === null;
  }

  findSpawnPosition(value = this.nextValue) {
    return findSpawnPoint(this.settings, this.radiusFor(value), this.balls);
  }

  nextPlacement() {
    let value=this.nextValue,position=this.findSpawnPosition(value),second=false;
    if(!position&&this.secondNextValue!==value) {
      value=this.secondNextValue;position=this.findSpawnPosition(value);second=true;
    }
    return position?{...position,value,radius:this.radiusFor(value),second}:null;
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

  finishShot(position) {
    if (this.shot) {
      if (!this.shot.setup && !this.shot.merges && !this.shot.discharged) this.charge = Math.max(0, this.charge - 1);
      this.onProgress?.({type:'shot-end',merges:this.shot.merges,escaped:this.shot.threatened && !this.spawnWarning && !!position});
      this.shot = null;
    }
  }

  swapNext() {
    if(this.phase==='gameover'||this.phase==='transition')return false;
    [this.nextValue,this.secondNextValue]=[this.secondNextValue,this.nextValue];
    return true;
  }

  consumeNext(position, second=false) {
    const value=second?this.secondNextValue:this.nextValue;
    const ball=this.createBall(value,position.x,position.z);
    this.balls.push(ball);
    this.discover(ball.value);
    const drawn=generateValue(this.highest,this.random,this.ultimateCount);
    if(second) {
      // The blocked preview remains available in slot two; a fresh draw
      // leads the queue so that one obstruction cannot pin NEXT indefinitely.
      this.secondNextValue=this.nextValue;
      this.nextValue=drawn;
    } else {
      this.nextValue=this.secondNextValue;
      this.secondNextValue=drawn;
    }
    return ball;
  }

  spawnNext() {
    const position=this.nextPlacement();
    this.finishShot(position);
    this.ultimateProtectionFor=0;
    this.ultimateProtectionHitIds.clear();
    this.ultimateTip=null;
    this.ultimateTipPending=false;
    this.launchId=null;
    this.launchLeftZone=false;
    if(!position){
      this.phase='gameover';this.currentId=null;
      this.onProgress?.({type:'run-end',score:this.score,shotCount:this.shotCount,runBanks:this.runBanks,
        runChainBonuses:this.runChainBonuses,runTierDiscovered:this.runTierDiscovered,boardsReached:this.boardsReached,
        ultimateCount:this.ultimateCount});
      return false;
    }
    const ball=this.consumeNext(position,position.second);
    this.currentId=ball.id;this.phase='ready';this.reportBoard();return true;
  }

  get boardName() { return journeyBoardName(this.journeyIndex); }

  beginJourney() {
    const nextIndex=this.journeyIndex+this.pendingJourney;
    const arena=arenas[nextIndex%arenas.length],settings=this.settingsFor(arena.id);
    this.finishShot(this.findSpawnPosition()??this.findSpawnPosition(this.secondNextValue));
    this.journey={arena,settings,nextIndex,name:journeyBoardName(nextIndex),boardsReached:this.boardsReached+this.pendingJourney};
    this.phase='transition';this.currentId=null;this.pendingJourney=0;
    if(!this.onJourney?.(this.journey)){this.commitJourney();this.finishJourney();}
  }

  commitJourney() {
    const journey=this.journey;
    if(!journey||journey.committed)return false;
    journey.committed=true;this.settings=journey.settings;this.journeyIndex=journey.nextIndex;this.boardsReached=journey.boardsReached;
    this.ultimateProtectionFor=0;this.ultimateProtectionHitIds.clear();this.ultimateTip=null;this.ultimateTipPending=false;
    this.launchId=null;this.launchLeftZone=false;this.settledFor=0;this.shockwaves=[];
    this.balls=[];
    this.journeyOpener=true;
    this.onProgress?.({type:'journey',table:this.tableId,boardsReached:this.boardsReached});
    this.reportBoard();
    return true;
  }

  finishJourney() {
    if(!this.journey?.committed)return false;
    this.journey=null;return this.spawnNext();
  }

  shoot(dx, dz, power) {
    const length = Math.hypot(dx, dz);
    if (!Number.isFinite(length) || length === 0 || !Number.isFinite(power) || power <= 0) return false;
    const candidate = this.launchCandidate();
    if (!candidate) return false;
    // Release opens the scoring window. Earlier balls and ordinary waves
    // keep moving; every later merge belongs to the newest shot.
    let ball = candidate;
    if (candidate.ghost) {
      this.finishShot(candidate);
      ball = this.consumeNext(candidate,candidate.second);
      this.currentId = ball.id;
      this.reportBoard();
    }
    const { minShotSpeed, maxShotSpeed } = this.settings;
    this.shotCount++;
    this.shot = {
      power: Math.min(power, 1), threatened: this.spawnWarning, merges: 0,
      waves: 0, independent: 0, traces: new Map(),
      charge: this.journeyOpener?0:this.charge, setup:this.journeyOpener, banked: false, contacted: false, discharged: false,
    };
    this.journeyOpener=false;
    const speed = minShotSpeed + (maxShotSpeed - minShotSpeed) * Math.min(power, 1);
    ball.vx = dx / length * speed;
    ball.vz = dz / length * speed;
    this.ultimateProtectionFor = 0;
    this.ultimateProtectionHitIds.clear();
    this.ultimateTip = null;
    this.ultimateTipPending = false;
    this.phase = 'moving';
    this.launchId = ball.id;
    this.launchLeftZone = false;
    this.currentId = null;
    this.settledFor = 0;
    this.hasAdvancedSinceLaunch = false;
    return true;
  }

  step(dt = this.settings.fixedStep) {
    for (const ball of this.balls) ball.reactionFor = Math.max(0, ball.reactionFor - dt);
    if (this.phase !== 'moving') return;
    this.hasAdvancedSinceLaunch = true;

    // Grow inside the existing Ultimate wave window, before the usual wall
    // and pair-contact passes. A second Ultimate retargets from the actual size.
    this.advanceUltimateGrowth(dt);

    for (const ball of this.balls) {
      this.releaseBounceContacts(ball);
      ball.x += ball.vx * dt;
      ball.z += ball.vz * dt;
      this.keepInBounds(ball);
    }

    this.resolveContacts();
    this.advanceShockwaves(dt);
    this.advanceUltimateTip(dt);
    if (this.ultimateProtectionFor > 0) this.advanceUltimateProtection(dt);

    const { rollingDeceleration, linearDamping, stopSpeed, settleTime } = this.settings;
    const tipping = this.ultimateTip !== null;
    for (const ball of this.balls) {
      const speed = Math.hypot(ball.vx, ball.vz);
      if (speed === 0) continue;
      const remaining = Math.max(0, speed - (rollingDeceleration + speed * linearDamping) * dt);
      // On a slope even a tiny downhill velocity must accumulate from rest.
      // The usual rest threshold resumes as soon as the table is level.
      const scale = remaining > stopSpeed || tipping && ball.vz < 0 && remaining > 0 ? remaining / speed : 0;
      ball.vx *= scale;
      ball.vz *= scale;
    }

    if (this.launchId !== null && !this.launchLeftZone) {
      const launched = this.balls.find(ball => ball.id === this.launchId);
      this.launchLeftZone = !launched || !this.isNearSpawnZone(launched);
    }

    const moving = this.shockwaves.length > 0 || this.ultimateTip !== null || this.ultimateGrowth !== null ||
      this.balls.some(ball => ball.vx !== 0 || ball.vz !== 0);
    this.settledFor = moving ? 0 : this.settledFor + dt;
    if (this.settledFor >= settleTime) {
      // The completed Ultimate queues its finishing tilt at the ordinary
      // settlement gate. All wave, contact and protection motion is over here.
      if (this.ultimateTipPending) {
        this.ultimateTipPending = false;
        this.ultimateTip = { age: 0 };
        this.settledFor = 0;
      } else if(this.automaticJourney&&this.pendingJourney>0)this.beginJourney();
      else this.spawnNext();
    }
  }

  keepInBounds(ball) {
    const { halfWidth, halfLength, cushionRestitution } = this.settings;
    if (this.tableId !== 'classic') {
      resolveArenaContact(this.settings.arena,ball,cushionRestitution,(kind,contact)=>{
        this.react(ball,'surprise',.22); this.recordBounce(ball,kind,contact);
      });
      return;
    }
    const xLimit = halfWidth - ball.radius;
    const zLimit = halfLength - ball.radius;
    if (Math.abs(ball.x) > xLimit) {
      const side = Math.sign(ball.x);
      ball.x = side * xLimit;
      if (side * ball.vx > 0) {
        ball.vx *= -cushionRestitution;
        this.react(ball, 'surprise', .22);
        this.recordBounce(ball,'cushion',side>0?'x+':'x-');
      }
    }
    if (Math.abs(ball.z) > zLimit) {
      const side = Math.sign(ball.z);
      ball.z = side * zLimit;
      if (side * ball.vz > 0) {
        ball.vz *= -cushionRestitution;
        this.react(ball, 'surprise', .22);
        this.recordBounce(ball,'cushion',side>0?'z+':'z-');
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
            const contact = a.radius + b.radius;
            // Conservative broad rejection avoids hypot for distant pairs;
            // all possible contacts still use the original exact distance.
            if(Math.abs(dx)>contact||Math.abs(dz)>contact) continue;
            const distance = Math.hypot(dx, dz);
            if (distance > contact) continue;

            const launchContact = this.shot && (a.id === this.launchId || b.id === this.launchId);
            const jokerContact = launchContact && this.shot.charge === fullCharge && !this.shot.discharged;
            if (launchContact) {
              this.shot.contacted = true;
              const target = a.id === this.launchId ? b : a;
              if (jokerContact && target.value < maxEvolution) {
                // The launch footprint was ordinary until this real contact.
                // Quasar contacts rebound; the first eligible match spends Joker.
                this.shot.discharged = true;
                this.charge = 2;
                this.merge(i, j, target.value);
                merged = true;
                break search;
              }
            }

            if (!jokerContact && a.value === b.value) {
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

  merge(i, j, value = this.balls[i].value) {
    const a = this.balls[i];
    const b = this.balls[j];
    const threatenedBefore = this.onProgress && this.spawnWarning;
    const retention = this.settings.mergeVelocityRetention;
    const previousRadius = a.value === value ? a.radius : b.radius;
    const dx=b.x-a.x, dz=b.z-a.z, distance=Math.hypot(dx,dz);
    const closing=distance>1e-8 ? Math.max(0,((a.vx-b.vx)*dx+(a.vz-b.vz)*dz)/distance) : 0;
    const impact=Math.min(1,closing/10);
    // Snapshot for the renderer; the solver still removes both bodies immediately.
    const sources=[a,b].map(({id,value,x,z,radius})=>({id,value,x,z,radius}));
    if (value === maxEvolution) {
      const event = {
        id: ++this.nextId, x: (a.x + b.x) / 2, z: (a.z + b.z) / 2,
        radius: previousRadius, previousRadius, value: maxEvolution * 2, ultimate: true, sources,
      };
      this.balls.splice(j, 1);
      this.balls.splice(i, 1);
      this.highest = maxEvolution;
      // The consumed pair existed at the previous stage. Only actual survivors
      // inherit this Ultimate's newly unlocked stage.
      this.discover(maxEvolution);
      this.ultimateCount++;
      if(this.automaticJourney)this.pendingJourney++;
      this.ultimateGrowth = { from: this.radiusScale, age: 0 };
      this.discoverTierValues(this.balls.map(ball=>ball.value),this.ultimateCount,true);
      if (this.shot) this.shot.ultimate = true;
      this.settledFor = 0;
      this.ultimateProtectionFor = this.settings.ultimateProtectionDuration;
      event.shockwave = this.createShockwave(event);
      this.shockwaves.push(event.shockwave);
      this.mergeEvents.push(event);
      this.recordMerge(a,b,event,null,threatenedBefore);
      return;
    }
    const vx=(a.vx+b.vx)*.5*retention, vz=(a.vz+b.vz)*.5*retention;
    const speed=Math.hypot(vx,vz);
    // Continue along actual combined momentum. A solid impact adds bounded
    // follow-through, with less gain on high tiers, grazes and soft placements.
    const tierFactor=Math.max(.45,1-(Math.log2(value)-1)*.07);
    const enhanced=this.ultimateProtectionFor===0 && !this.shot?.ultimate;
    const firmness=Math.min(1,closing/6)*Math.min(1,speed/3);
    const boost=enhanced ? Math.min(this.settings.mergeFollowThroughCap,Math.max(0,this.settings.shockwaveSpeedCap-speed),
      speed*this.settings.mergeFollowThrough*tierFactor*firmness) : 0;
    const scale=speed>0 ? 1+boost/speed : 1;
    // For a firm cut into a mostly still target, bias the resultant direction
    // toward its lateral contact normal. Rotation keeps exactly the same speed.
    const speedA=Math.hypot(a.vx,a.vz),speedB=Math.hypot(b.vx,b.vz);
    const stationary=Math.max(0,1-2*Math.min(speedA,speedB)/Math.max(speedA,speedB,1e-8));
    const side=distance>1e-8 && speed>1e-8 ? (dx*-vz+dz*vx)/(distance*speed)*(speedA>=speedB?1:-1) : 0;
    const cut=enhanced ? this.settings.mergeCutAngle*side*stationary*firmness : 0;
    const c=Math.cos(cut),s=Math.sin(cut);
    const ball = this.createBall(
      value * 2,
      (a.x + b.x) / 2,
      (a.z + b.z) / 2,
      (vx*c-vz*s)*scale,
      (vx*s+vz*c)*scale,
    );
    this.keepInBounds(ball);
    this.balls.splice(j, 1);
    this.balls.splice(i, 1, ball);
    this.highest = Math.max(this.highest, ball.value);
    this.discover(ball.value);
    this.react(ball, 'merge', .48+.18*impact+.08*Math.min(3,this.shot?.merges??0));
    this.settledFor = 0;
    for (const wave of this.shockwaves) {
      if (wave.hitIds.has(a.id) || wave.hitIds.has(b.id)) wave.hitIds.add(ball.id);
    }
    if (this.ultimateProtectionHitIds.has(a.id) || this.ultimateProtectionHitIds.has(b.id)) {
      this.ultimateProtectionHitIds.add(ball.id);
    }
    const shockwave = this.createShockwave(ball);
    if (shockwave) this.shockwaves.push(shockwave);
    const event = {
      id: ball.id, x: ball.x, z: ball.z, radius: ball.radius,
      previousRadius, value: ball.value, shockwave, impact, sources,
    };
    this.mergeEvents.push(event);
    this.recordMerge(a,b,event,ball,threatenedBefore);
  }

  reportBoard() {
    this.onProgress?.({type:'board',values:[...new Set(this.balls.map(b=>b.value))]});
  }

  trace(ball) {
    if (!this.shot.traces.has(ball.id)) this.shot.traces.set(ball.id,{cushions:0,bumpers:0,deflected:false,waveInduced:false,merged:false,contacts:new Set()});
    return this.shot.traces.get(ball.id);
  }

  releaseBounceContacts(ball) {
    const contacts=this.shot?.traces.get(ball.id)?.contacts;
    if(!contacts?.size) return;
    const {halfWidth,halfLength,arena}=this.settings;
    const clearance=ball.radius+.09;
    for(const contact of contacts) {
      let distance;
      if(contact==='x+') distance=halfWidth-ball.x;
      else if(contact==='x-') distance=halfWidth+ball.x;
      else if(contact==='z+') distance=halfLength-ball.z;
      else if(contact==='z-') distance=halfLength+ball.z;
      else if(contact==='rail') distance=boundaryAt(arena??getArena('classic'),ball.x,ball.z).distance;
      else if(contact==='bumper') distance=Infinity;
      else distance=Math.hypot(ball.x-contact.x,ball.z-contact.z)-contact.radius;
      if(distance>clearance) contacts.delete(contact);
    }
  }

  recordBounce(ball,kind,contact) {
    if (kind === 'cushion') this.onVisualCushion?.(ball);
    if (!this.shot || kind==='crater') return;
    if (kind === 'cushion' && ball.id === this.launchId && !this.shot.contacted) this.shot.banked = true;
    const trace=this.trace(ball),surface=contact??(kind==='bumper'?'bumper':'rail');
    if(trace.contacts.has(surface)) return;
    trace.contacts.add(surface);
    trace[kind==='bumper'?'bumpers':'cushions']++;
  }

  recordMerge(a,b,event,result,threatenedBefore) {
    // The meter can move mid-shot. Every award still uses launch pressure.
    event.award = Math.round(event.value * styleMultiplier(this.shot?.charge ?? 0));
    this.score += event.award;
    this.boardScores[this.tableId]+=event.award;
    if (this.shot) {
      this.shot.merges++;
      const bankMerge = this.shot.banked && (a.id === this.launchId || b.id === this.launchId);
      if (bankMerge) this.runBanks++;
      if (this.shot.merges > 1) this.runChainBonuses++;
      if (this.shot.charge < fullCharge && (this.shot.merges > 1 || bankMerge)) {
        const previous = this.charge;
        this.charge = Math.min(fullCharge, this.charge + 1);
        if (this.charge > previous) event.styleGain = {
          charge: this.charge, kind: this.shot.merges === 1 ? 'bank' : 'chain',
        };
      }
    }
    if (!this.onProgress) return;
    if (this.shot) {
      const ta=this.trace(a),tb=this.trace(b),shot=this.shot;
      const combined={cushions:Math.max(ta.cushions,tb.cushions),bumpers:Math.max(ta.bumpers,tb.bumpers),
        deflected:ta.deflected||tb.deflected,waveInduced:ta.waveInduced||tb.waveInduced,merged:true};
      if (!ta.merged&&!tb.merged) shot.independent++;
      if(event.shockwave) shot.waves++;
      const panicWave=!!event.shockwave && (threatenedBefore||this.spawnWarning) && Math.hypot(event.x,event.z-this.settings.spawnZ)<=this.settings.spawnZoneRadius;
      const jokerMatch=shot.discharged&&(a.id===this.launchId||b.id===this.launchId);
      this.onProgress({type:'merge',...combined,value:event.value,award:event.award,score:this.score,boardScore:this.boardScores[this.tableId],ultimate:!!event.ultimate,
        jokerMatch,jokerQuasarMatch:jokerMatch&&!!shot.jokerQuasarRebound,
        wave:!!event.shockwave,power:shot.power,z:event.z,panicWave,shotMerges:shot.merges,shotWaves:shot.waves,independentPairs:shot.independent});
      shot.traces.delete(a.id); shot.traces.delete(b.id);
      if(result) {
        // A paid parent rebound cannot count again in a later chain merge.
        // Preserve only a genuinely new rebound recorded for the child itself.
        const own=shot.traces.get(result.id);
        shot.traces.set(result.id,{...combined,cushions:own?.cushions??0,bumpers:own?.bumpers??0,
          contacts:own?.contacts??new Set()});
      }
    }
    this.reportBoard();
  }

  createShockwave(ball) {
    const settings = this.settings;
    if (ball.value < settings.shockwaveMinValue) return null;
    const strength = Math.min(1, Math.log2(ball.value / settings.shockwaveMinValue) / 3);
    // The arena-wide Ultimate and its protected aftermath retain their established tuning.
    const enhance = !ball.ultimate && !this.shot?.ultimate && this.ultimateProtectionFor===0;
    return {
      value: ball.value,
      x: ball.x,
      z: ball.z,
      startRadius: ball.radius,
      radius: ball.radius,
      reach: ball.ultimate ? Math.hypot(settings.halfWidth + Math.abs(ball.x), settings.halfLength + Math.abs(ball.z)) + .2
        : settings.shockwaveBaseReach + strength * (settings.shockwaveMaxReach - settings.shockwaveBaseReach) + (enhance ? settings.ordinaryWaveReachBoost : 0),
      duration: ball.ultimate ? settings.ultimateDuration
        : settings.shockwaveBaseDuration + strength * (settings.shockwaveMaxDuration - settings.shockwaveBaseDuration),
      kick: ball.ultimate ? settings.ultimateKick
        : settings.shockwaveBaseKick + strength * (settings.shockwaveMaxKick - settings.shockwaveBaseKick) + (enhance ? settings.ordinaryWaveKickBoost : 0),
      ultimate: Boolean(ball.ultimate),
      age: 0,
      hitIds: new Set([ball.id]),
      pushed: 0,
    };
  }

  advanceUltimateGrowth(dt) {
    if (!this.ultimateGrowth) return;
    const growth = this.ultimateGrowth;
    growth.age = Math.min(ultimateGrowthDuration, growth.age + dt);
    const t = growth.age / ultimateGrowthDuration;
    const eased = t * t * (3 - 2 * t);
    const next = growth.from + (this.ultimateRadiusTarget - growth.from) * eased;
    const factor = next / this.radiusScale;
    for (const ball of this.balls) ball.radius *= factor;
    this.radiusScale = next;
    if (t >= 1) this.ultimateGrowth = null;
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
        if (wave.ultimate && this.ultimateProtectionFor > 0) this.ultimateProtectionHitIds.add(ball.id);
        const falloff = 1 - Math.max(0, edge - wave.startRadius) / (wave.reach - wave.startRadius);
        const massFactor = Math.min(1.25, Math.max(0.35, Math.sqrt(wave.value / ball.value) * 0.65));
        const distanceFactor = Math.max(0, falloff) ** 1.2;
        const kick = wave.kick * (wave.ultimate ? .32 + .68 * distanceFactor : distanceFactor) * massFactor;
        if (kick > 1e-8) {
          wave.pushed++;
          if (this.shot) this.trace(ball).waveInduced=true;
        }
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
    this.shockwaves = this.shockwaves.filter(wave => {
      if(wave.age < wave.duration) return true;
      this.onProgress?.({type:'wave-end',pushed:wave.pushed});
      if (wave.ultimate && this.settings.ultimateTipDuration > 0 && this.settings.ultimateTipMaxAngle > 0) this.ultimateTipPending = true;
      return false;
    });
  }

  get ultimateTipAngle() {
    if (!this.ultimateTip) return 0;
    const t = this.ultimateTip.age / this.settings.ultimateTipDuration;
    const progress = Math.max(0, Math.min(1, t / .25, (1 - t) / .34));
    const eased = progress * progress * (3 - 2 * progress);
    return this.settings.ultimateTipMaxAngle * eased;
  }

  advanceUltimateTip(dt) {
    if (!this.ultimateTip) return;
    const { ultimateTipDuration, ultimateTipMaxAngle, ultimateTipAcceleration, ultimateTipSpeedCap, halfLength } = this.settings;
    const remaining = ultimateTipDuration - this.ultimateTip.age;
    const activeStep = Math.min(dt, remaining);
    this.ultimateTip.age += activeStep;
    const acceleration = ultimateTipAcceleration * Math.sin(this.ultimateTipAngle) / Math.sin(ultimateTipMaxAngle);
    for (const ball of this.balls) {
      // Softly taper the downhill drive near the far cushion. Existing wave
      // momentum and real wall/obstacle collisions continue to resolve normally.
      const room = Math.max(0, Math.min(1, (ball.z + halfLength - ball.radius) / 1.35));
      const delta = Math.min(Math.max(0, ball.vz + ultimateTipSpeedCap), acceleration * activeStep * room);
      ball.vz -= delta;
    }
    if (this.ultimateTip.age >= ultimateTipDuration - 1e-9) this.ultimateTip = null;
  }

  advanceUltimateProtection(dt) {
    const { spawnZ, spawnZoneRadius, halfWidth, ultimateProtectionMargin,
      ultimateProtectionAcceleration, ultimateProtectionExitSpeed, shockwaveSpeedCap } = this.settings;
    const activeStep = Math.min(dt, this.ultimateProtectionFor);
    this.ultimateProtectionFor = Math.max(0, this.ultimateProtectionFor - dt);
    const blastTraveling = this.shockwaves.some(wave => wave.ultimate);
    for (const ball of this.balls) {
      // While a blast is traveling, its actual contact must precede steering.
      // Once the arena-wide wave finishes, protect against late returns and chains.
      if (blastTraveling && !this.ultimateProtectionHitIds.has(ball.id)) continue;
      const dx = ball.x, dz = ball.z - spawnZ;
      const distance = Math.hypot(dx, dz);
      const reach = spawnZoneRadius + ball.radius + ultimateProtectionMargin;
      if (distance >= reach) continue;

      let nx = dx, nz = dz;
      // Behind the circle the rear cushion blocks radial escape. Bias the
      // flow along its sides and toward the arena instead of into that wall.
      if (dz >= 0) {
        const side = Math.sign(dx) || (ball.id % 2 ? 1 : -1);
        nx += side * dz * .9;
        nz = -Math.max(.18, dz * .45);
      }
      if (distance < .15) nz = -.25;
      const sideRoom = halfWidth - ball.radius - Math.abs(ball.x);
      if (sideRoom < .30 && nx * dx > 0) {
        nx *= Math.max(0, sideRoom / .30);
        nz = Math.min(nz, -.6);
      }
      const length = Math.hypot(nx, nz);
      nx /= length;
      nz /= length;
      const pressure = 1 - distance / reach;
      const outward = ball.vx * nx + ball.vz * nz;
      const acceleration = Math.min(ultimateProtectionAcceleration,
        (ultimateProtectionExitSpeed - outward) * 7,
        ultimateProtectionAcceleration * pressure * (1 + Math.max(0, -outward) * .06));
      if (acceleration <= 0) continue;
      ball.vx += nx * acceleration * activeStep;
      ball.vz += nz * acceleration * activeStep;
      const speed = Math.hypot(ball.vx, ball.vz);
      if (speed > shockwaveSpeedCap) {
        ball.vx *= shockwaveSpeedCap / speed;
        ball.vz *= shockwaveSpeedCap / speed;
      }
    }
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
    if(this.shot?.charge===fullCharge&&!this.shot.discharged&&
      ((a.id===this.launchId&&b.value===maxEvolution)||(b.id===this.launchId&&a.value===maxEvolution))) {
      this.shot.jokerQuasarRebound=true;
    }
    if (this.shot && closing < -.01) {
      const ta=this.trace(a),tb=this.trace(b);
      const waveInduced=ta.waveInduced||tb.waveInduced;
      Object.assign(ta,{waveInduced,deflected:true});
      Object.assign(tb,{waveInduced,deflected:true});
    }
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
