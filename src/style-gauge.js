import { fullCharge, styleMultiplier } from './game.js';
import { createTwinElbows, disk } from './twin-elbows.js';

const clamp = x => Math.max(0, Math.min(1, x));
const ease = t => t * t * (3 - 2 * t);
const pulse = t => t > 0 && t < 1 ? Math.sin(Math.PI * t) : 0;

const fills = [.08, .27, .52, .72, .85, .96];

const rest = { x: 0, y: 0, sx: 1, sy: 1, tilt: 0, lines: 0, flick: 0 };
const arc = t => t > 0 && t < 1 ? 4 * t * (1 - t) : 0;
const idleStrength = [.045, .075, .115, .19, .30, .41];
const idlePause = charge => 4.5 - .6 * charge;

// All pose coordinates use the unscaled elbow artwork. Idle hops alternate
// direction, vary in timing and leave real pauses, including at full charge.
function createMeterHop() {
  let pose = rest, previous = rest, began = -1, next, flickScale = 0;
  let strength = 0, duration = .6, direction = 1, sequence = 0, gain = false;
  return (charge, delta, time) => {
    next ??= time + idlePause(charge);
    // Let the current pose settle through a drain, then wait at the new level.
    if (delta < 0) next = Math.max(began + duration, time + .8) + idlePause(charge);
    if (delta > 0 || time >= next) {
      const rapid = gain && time - began < .46;
      gain = delta > 0;
      const variation = (++sequence * .618034) % 1;
      strength = gain ? 1 + .10 * Math.min(2, delta - 1 + Number(rapid))
        : idleStrength[charge] * (.92 + variation * .16);
      flickScale = gain ? 0 : (charge > 2 ? -1 : 1) * strength;
      direction *= -1;
      duration = gain ? .90 : .62 + .18 * variation;
      previous = pose;
      began = time;
      next = time + duration + idlePause(charge) * (.92 + .16 * variation);
    }
    const t = (time - began) / duration;
    if (t >= 1) return pose = rest;
    const windup = pulse(t / .21);
    const jump = arc((t - .15) / .42);
    const landing = pulse((t - .52) / .16);
    const rebound = arc((t - .625) / .24) * (gain ? 1 : .24);
    const tap = pulse((t - .82) / .15) * (gain ? 1 : .24);
    const press = strength * (windup + .71 * landing + .23 * tap);
    const lift = strength * (jump + .46 * rebound);
    const poseAtTime = {
      x: direction * strength * (3 * jump - 1.55 * rebound),
      y: 6.7 * press - 7.7 * lift,
      sx: 1 + .12 * press - .115 * lift,
      sy: 1 - .315 * press - .255 * lift,
      tilt: direction * strength * (.176 * jump - .058 * windup - .10 * rebound),
      lines: gain ? pulse((t - .16) / .35) + .80 * pulse((t - .53) / .21) : 0,
      flick: flickScale * (.145 * jump - .08 * landing + .037 * rebound),
    };
    // A chain can score again in midair. Wind back from the current pose.
    if (previous !== rest && t < .105) {
      const blend = ease(clamp(t / .105));
      for (const key in poseAtTime) poseAtTime[key] = previous[key] + (poseAtTime[key] - previous[key]) * blend;
    }
    pose = poseAtTime;
    return pose;
  };
}

// The shot owns charge. This clock only interpolates its appearance and never
// restarts a burst when a table or viewport change rebuilds the glass.
export function createPressureMotion() {
  const hop = createMeterHop();
  let target = 0, start = 0, level = 0, startNeedle = 0, needle = 0;
  let changed = -10, previous = 0, distance = 0, boost = 1, discharge = false, gained = false;
  let ventCycle=0,ventAge=Infinity;
  return (charge, time, allowSteam=true) => {
    const dt=Math.max(0,time-previous);
    const changedCharge=charge!==target;
    const pose = hop(charge, charge - target, time);
    if (changedCharge) {
      if(charge===fullCharge||charge<4||target<4)ventCycle=0;
      gained = charge > target;
      discharge = target === fullCharge && charge === 2;
      start = level;
      startNeedle = needle;
      target = charge;
      changed = time;
      boost = 0;
    }
    const age = Math.max(0, time - changed);
    const rising = target > start;
    const t = ease(clamp(age / (discharge ? .42 : rising ? .55 : .8)));
    level = start + (target - start) * t;
    const low = Math.floor(level);
    const fill = fills[low] + ((fills[low + 1] ?? fills[low]) - fills[low]) * (level - low);
    const nextBoost = ease(clamp(age / (discharge ? .48 : .69)));
    distance += Math.min(.1, time - previous) * (24 + level * 12)
      + (nextBoost - boost) * (rising ? 28 : discharge ? -42 : -12);
    previous = time;
    boost = nextBoost;

    // Envelopes use time since the actual transition, never a looping phase.
    const impact = target === fullCharge ? pulse((age - .2) / .56) ** 2 : 0;
    const recoil = discharge ? pulse(age / .55) ** 2 : 0;
    const hot = clamp(level - 4);
    const boiling = clamp(level - 3);
    // Sparse independent visual vent phase. Pressure's liquid/breath animation
    // remains continuous; the first idle puff waits a full quiet interval.
    if(!allowSteam) {ventCycle=0;ventAge=Infinity;}
    else {
      ventAge+=dt;
      if(charge>=4&&!changedCharge&&(charge!==fullCharge||age>.76)) {
        ventCycle+=dt/(charge===fullCharge?4:5.5);
        if(ventCycle>=1){ventCycle%=1;ventAge=0;}
      }
    }
    const idlePhase=ventAge/.74;
    const idleSteam=(.94+.24*hot)*boiling*pulse(idlePhase)**2;
    const entrySteam=1.30*impact,releaseSteam=1.05*recoil;
    const steamPower=allowSteam?Math.max(idleSteam,entrySteam,releaseSteam):0;
    const steamPhase=entrySteam>=idleSteam&&entrySteam>=releaseSteam?(age-.2)/.56:
      releaseSteam>=idleSteam?age/.55:idlePhase;
    const breath = .5 + .5 * Math.sin(time * 5.2);
    const puff = boiling * Math.sin(time * (2.65 + .9 * hot)) ** 6;
    const shake = boiling * (.65 - .36 * hot) + puff * (1 - hot)
      + 1.65 * impact + recoil;
    const delay = Math.max(0, age - (rising ? .16 : 0));
    const spring = 1 - Math.exp(-7 * delay) * Math.cos(10 * delay);
    needle = startNeedle + (target - startNeedle) * spring;
    if (gained) needle += .16 * pulse((age - .2) / .36) - .3 * pulse(age / .16);
    return {
      time, level, fill, distance, hot, boiling, breath, shake, impact, recoil, puff, pose, steamPower, steamPhase,
      needle: Math.max(-.22, Math.min(fullCharge + .28, needle + pose.flick + Math.min(shake, .84) * .07 * Math.sin(time * 51))),
      surge: rising ? 1 - boost : boost,
      gulp: rising ? pulse(boost) : 0,
      lobes: clamp((level - 2) * 1.3),
      swelling: clamp((level - 2) / 3) * (.52 + .69 * breath) + .21 * impact + .13 * puff,
      glow: clamp(hot * (.42 + .58 * breath) + impact * .6),
    };
  };
}

export function createStyleGauge(host) {
  const meter = document.querySelector('#style-multiplier');
  meter.dataset.charge='0';
  const gauge = document.createElement('div');
  gauge.className = 'style-gauge';
  host.append(gauge);
  const elbows = createTwinElbows(gauge, meter);
  const needle = new Path2D('M -4 -10 L 63 -2 Q 68 0 63 2 L -4 10 Z');
  const tick = new Path2D('M 52 0 H 67');

  function dial(c, { needle: value, glow, hot }) {
    const start = Math.PI * .8, span = Math.PI * 1.4;
    c.save();
    c.translate(535, 111);
    const face = c.createRadialGradient(0, 0, 0, 0, 0, 76);
    face.addColorStop(0, '#ffeed5');
    face.addColorStop(.69, '#ffe6c6');
    face.addColorStop(.9, '#e6bb86');
    face.addColorStop(1, '#8e572a');
    disk(c, 0, 0, 75.5, face);
    if (hot > 0) {
      c.save();
      c.globalAlpha = hot;
      disk(c, 0, 0, 75.5, '#fff15d88');
      disk(c, 0, 0, 55, '#fff8acaa');
      c.restore();
    }
    c.lineCap = 'round';
    c.lineWidth = 8;
    for (const [amount, color] of [[fullCharge, '#9b682c7d'], [value, hot ? '#ee821b' : '#91b30a']]) {
      if (amount <= 0) continue;
      c.strokeStyle = color;
      c.beginPath();
      c.arc(0, 0, 61, start, start + span * amount / fullCharge);
      c.stroke();
    }
    for (let i = 0; i <= fullCharge; i++) {
      c.save();
      c.rotate(start + span * i / fullCharge);
      c.strokeStyle = i === fullCharge ? '#de4212' : '#4c3021';
      c.lineWidth = 6;
      c.stroke(tick);
      c.restore();
    }
    c.save();
    c.translate(0, 3);
    c.rotate(start + span * value / fullCharge);
    c.fillStyle = '#ff6812';
    c.fill(needle);
    c.lineWidth = 2.5;
    c.strokeStyle = '#b33700';
    c.stroke(needle);
    c.restore();
    disk(c, 0, 4, 13, '#934821');
    disk(c, 0, 3, 10, '#ffa122');
    disk(c, -3, 0, 4, '#fff1aa');
    if (glow) {
      c.globalAlpha = glow;
      c.strokeStyle = '#fff988';
      c.shadowColor = '#ffb500';
      c.shadowBlur = 7;
      c.beginPath();
      c.arc(0, 0, 81, 0, Math.PI * 2);
      c.stroke();
    }
    c.restore();
  }

  const motion = createPressureMotion();
  let target = 0, actual = 0, last = -1;
  function draw(charge, time, actualCharge = charge, allowSteam=true) {
    if (actualCharge !== actual) {
      actual = actualCharge;
      meter.dataset.charge=String(actualCharge);
      meter.value = '\u00d7' + styleMultiplier(actualCharge).toFixed(1);
      meter.classList.toggle('full', actualCharge === fullCharge);
    }
    if (charge === target && time - last < .032) return;
    target = charge;
    last = time;
    const state = motion(charge, time, allowSteam);
    state.steam = elbows.animate(state, dial);
    return state;
  }
  return { draw, resize(layout) { last = -1; return elbows.resize(layout); } };
}
