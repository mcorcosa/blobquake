import { fullCharge, styleMultiplier } from './game.js';

const tau = Math.PI * 2;
const clamp = x => Math.max(0, Math.min(1, x));
const ease = t => t * t * (3 - 2 * t);

function disk(ctx, x, y, radius, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, tau);
  ctx.fill();
}

// Coordinates and windows follow the two glass pipes in gauge.png (1072 × 208).
export function createStyleGauge(host) {
  const meter = document.querySelector('#style-multiplier');
  const gauge = document.createElement('div');
  gauge.className = 'style-gauge';
  gauge.setAttribute('aria-hidden', 'true');
  const canvas = document.createElement('canvas');
  canvas.width = 1072;
  canvas.height = 208;
  gauge.append(canvas);
  host.append(gauge);
  const c = canvas.getContext('2d');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  const curve = 'M 43 198 L 43 176 C 43 139 72 117 114 117 L 244 117 C 296 117 312 136 380 136';
  path.setAttribute('d', curve);
  const pipe = new Path2D(curve);
  const length = path.getTotalLength();
  const points = Array.from({ length: Math.ceil(length) + 1 }, (_, i) => path.getPointAtLength(i));
  const windows = new Path2D();
  windows.rect(16, 87, 178, 111);
  windows.rect(237, 90, 137, 80);
  const needle = new Path2D('M -4 -10 L 63 -2 Q 68 0 63 2 L -4 10 Z');
  const tick = new Path2D('M 52 0 H 67');

  // Use one reusable bubble sprite and a local seed, independent of the spawn RNG.
  const sprite = document.createElement('canvas');
  sprite.width = sprite.height = 24;
  const gloss = sprite.getContext('2d');
  const gradient = gloss.createRadialGradient(10, 10, 0, 10, 10, 13);
  gradient.addColorStop(0, '#006c3630');
  gradient.addColorStop(.58, '#00683077');
  gradient.addColorStop(.82, '#dbff92bf');
  gradient.addColorStop(1, '#0eb54555');
  disk(gloss, 12, 12, 12, gradient);
  disk(gloss, 8, 6, 3, '#fff');
  disk(gloss, 15, 5, 1.4, '#ffffffcc');
  let seed = 101;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const bubbles = [0, 1].map(() => Array.from({ length: 37 }, (_, i) => ({
    pos: (i * .618034 + .2) % 1, r: 2.7 + rand() ** 1.6 * 6.6,
    offset: rand() * 18 - 9, speed: .78 + .45 * rand(), wave: rand() * tau,
  })));

  function flow(side, time, distance, power, surge, release, flash) {
    c.save();
    if (side) { c.translate(1070, 0); c.scale(-1, 1); }
    c.clip(windows);
    c.strokeStyle = '#03ad40e8';
    c.lineWidth = 31;
    c.stroke(pipe);
    c.translate(0, -5);
    c.strokeStyle = '#006a3a68';
    c.lineWidth = 21;
    c.stroke(pipe);
    c.translate(0, 16);
    c.strokeStyle = '#75ff655e';
    c.lineWidth = 8;
    c.stroke(pipe);
    c.translate(0, -11);
    c.globalCompositeOperation = 'lighter';
    c.strokeStyle = `rgba(128,85,0,${.35 * power + .38 * surge + .22 * flash})`;
    c.lineWidth = 31;
    c.stroke(pipe);
    if (surge || release) {
      const t = release ? 1 - release : surge;
      const p = points[Math.round(length * t)];
      const pulse = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, 90);
      pulse.addColorStop(0, '#d9ff9abb');
      pulse.addColorStop(1, '#96ed3d00');
      c.globalAlpha = clamp(6 * Math.min(t, 1 - t));
      c.strokeStyle = pulse;
      c.stroke(pipe);
    }
    c.globalCompositeOperation = 'source-over';
    bubbles[side].forEach(({ pos, r, offset, speed, wave }, i) => {
      const u = pos + distance * speed / length;
      const s = (u - Math.floor(u)) * length;
      const j = Math.floor(s), v = s - j, p = points[j], next = points[j + 1];
      const nx = next.x - p.x, ny = next.y - p.y;
      const d = (offset + 2.4 * Math.sin(wave + time * 2)) * Math.min(1, (15 - r) / 10);
      c.globalAlpha = clamp(s / 13) * clamp((length - s) / 12) * (i < 21 ? .87 : clamp(.65 * power + flash + surge));
      c.drawImage(sprite, p.x + nx * v - ny * d - r, p.y + ny * v + nx * d - r, 2 * r, 2 * r);
    });
    c.restore();
  }

  function dial(value, flash) {
    const start = Math.PI * .8, span = Math.PI * 1.4;
    c.save();
    c.translate(535, 111);
    const face = c.createRadialGradient(0, 0, 0, 0, 0, 76);
    face.addColorStop(0, '#ffeed5');
    face.addColorStop(.69, '#ffe6c6');
    face.addColorStop(.9, '#e6bb86');
    face.addColorStop(1, '#8e572a');
    disk(c, 0, 0, 75.5, face);
    c.lineCap = 'round';
    c.lineWidth = 8;
    for (const [amount, color] of [[fullCharge, '#9b682c7d'], [value, flash ? '#ed4e13' : '#91b30a']]) {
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
    if (flash) {
      c.globalAlpha = flash;
      c.strokeStyle = '#faff88';
      c.shadowColor = '#e0ff5f';
      c.shadowBlur = 16;
      c.beginPath();
      c.arc(0, 0, 84, 0, tau);
      c.stroke();
    }
    c.restore();
  }

  let target = 0, from = 0, value = 0, distance = 0, changeAt = -1, last = -1;
  return (charge, time) => {
    if (charge !== target) {
      from = value;
      target = charge;
      changeAt = time;
      meter.value = '×' + styleMultiplier(charge).toFixed(1);
      meter.classList.toggle('full', charge === fullCharge);
    } else if (time - last < .032) return;
    const age = time - changeAt;
    const increasing = target > from;
    const delay = Math.max(0, age - (increasing ? .2 : 0));
    const spring = 1 - Math.exp(-7 * delay) * Math.cos(10 * delay);
    value = Math.max(0, Math.min(fullCharge + .1, from + (target - from) * spring));
    const progress = clamp(age / .59);
    const power = (from + (target - from) * ease(progress)) / fullCharge;
    const surge = increasing && progress < 1 ? progress : 0;
    const release = !increasing && progress < 1 ? progress : 0;
    const flash = target === fullCharge ? .7 + .25 * Math.sin(time * 9) : 0;
    distance += Math.min(.1, time - last) * (29 + power * 48 + 1100 * surge * (1 - surge) - 2000 * release * (1 - release));
    last = time;
    c.clearRect(0, 0, canvas.width, canvas.height);
    for (const side of [0, 1]) flow(side, time, distance, power, surge, release, flash);
    dial(value, flash);
  };
}
