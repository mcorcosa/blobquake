// A purely visual transfer. The solver already treats the new shooter as Wild.
export const transferTiming = Object.freeze({ flash: .14, socket: .44, arrival: 1.16, end: 1.68 });
const { flash, socket, arrival, end } = transferTiming;
const quickTravel = .26, quickRing = .20;
const unit = t => Math.max(0, Math.min(1, t));
const tau = Math.PI * 2;

export class TransferClock {
  constructor() { this.reset(); }

  reset() {
    this.seen = null;
    this.age = end;
    this.quick = false;
    this.travelRate = 1;
  }

  update(game, dt, aiming) {
    const wild = game.wildBall;
    if (!wild || game.phase !== 'ready') {
      this.age = end;
      if (wild) this.seen = wild;
      return;
    }
    // A shooter stays the same object through waiting, rotation and resizing.
    if (wild !== this.seen) {
      this.seen = wild;
      this.age = 0;
      this.quick = false;
      this.travelRate = 1;
      dt = 0;
    }
    if (aiming && !this.quick && this.active) {
      // Reveal the playable skin immediately but leave both comets where
      // they are. Clock the remaining path once, even if the drag cancels.
      this.quick = true;
      this.travelRate = Math.max(1, (arrival - this.age) / quickTravel);
    }
    if (this.age < arrival) {
      const travel = Math.min(dt, (arrival - this.age) / this.travelRate);
      this.age += travel * this.travelRate;
      dt -= travel;
    }
    const ringRate = this.quick ? (end - arrival) / quickRing : 1;
    this.age = Math.min(end, this.age + dt * ringRate);
  }

  get revealing() { return !this.quick && this.age < arrival; }
  get active() { return this.age < end; }

  get squash() {
    const t = this.age - arrival;
    if (!this.active || this.quick || t < -.1) return 0;
    if (t < 0) return .30 * Math.sin((t + .1) * Math.PI * .5);
    return .30 * Math.cos(25 * t) * Math.exp(-7 * t) * unit((end - this.age) * 10);
  }
}

// Parameterize both paths by distance, keeping the energies in sync at the
// sockets and shooter even if the free spawn position is well off center.
export function transferPath(layout, pipe, width, target, side) {
  const { scale, edge, dialY, rail } = layout;
  const path = [{ x: width / 2, y: edge + dialY * scale, time: flash }];
  const project = p => ({ x: width / 2 + side * p.x * scale, y: edge + p.y * scale });
  function section(points, until) {
    const first = path.length;
    const start = path.at(-1).time;
    let length = 0;
    for (const p of points) {
      const prev = path.at(-1);
      const distance = Math.hypot(p.x - prev.x, p.y - prev.y);
      if (distance < .001) continue;
      length += distance;
      path.push({ x: p.x, y: p.y, time: length });
    }
    for (let i = first; i < path.length; i++) path[i].time = start + (until - start) * path[i].time / length;
  }
  section(pipe.map(project), socket);
  const turn = target.y - 28 * scale;
  const points = [];
  let prev = project(rail[0]);
  for (let j = 1; j < rail.length; j++) {
    const p = project(rail[j]);
    if (p.y > turn && prev.y < turn) {
      const k = (turn - prev.y) / (p.y - prev.y);
      points.push({ x: prev.x + (p.x - prev.x) * k, y: turn });
      break;
    }
    points.push(p);
    prev = p;
  }
  // Peel off the side rail in a smooth arc into the visible body center.
  const exit = points.at(-1);
  for (let j = 1; j <= 12; j++) {
    const t = j / 12, u = 1 - t;
    points.push({
      x: exit.x + (target.x - exit.x) * t * t,
      y: u*u * exit.y + 2*u*t * (target.y + 15 * scale) + t*t * target.y,
    });
  }
  section(points, arrival);
  return path;
}

export function positionAt(path, time) {
  if (time <= flash) return path[0];
  if (time >= arrival) return path.at(-1);
  let lo = 0, hi = path.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (path[mid].time < time) lo = mid;
    else hi = mid;
  }
  const a = path[lo], b = path[hi], k = (time - a.time) / (b.time - a.time);
  return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
}

const spectrum = ['#d6ff36', '#53ff96', '#2af9ff', '#559eff', '#bb70ff', '#ff52cd', '#ff9e4c', '#fff652'];
function colorAt(time) {
  return spectrum[Math.floor(unit((time - socket) / (arrival - socket)) * 14) % spectrum.length];
}

function star(c, x, y, radius, color) {
  c.fillStyle = color;
  c.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 ? radius * .29 : radius;
    c.lineTo(x + r * Math.cos(i * Math.PI / 4), y + r * Math.sin(i * Math.PI / 4));
  }
  c.closePath();
  c.fill();
}

function bloom(c, p, radius, color, strength) {
  if (strength <= 0) return;
  c.save();
  c.globalAlpha = strength;
  const g = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, radius);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(.21, '#ffffed');
  g.addColorStop(.38, color + 'e8');
  g.addColorStop(1, color + '00');
  c.fillStyle = g;
  c.fillRect(p.x - radius, p.y - radius, radius * 2, radius * 2);
  star(c, p.x, p.y, radius * .84, '#ffffff');
  c.restore();
}

function comet(c, path, age, size, quick) {
  if (age <= flash || age > arrival + .24) return;
  const front = Math.min(arrival, age);
  const fade = quick ? unit((arrival - age) / .16) : unit((arrival + .24 - age) / .24);
  if (!fade) return;
  const tail = Math.max(flash, age - .25);
  const steps = 30;
  c.save();
  c.lineCap = 'round';
  let prev = positionAt(path, tail);
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const time = tail + (front - tail) * t;
    const p = positionAt(path, time);
    const color = colorAt(time);
    const w = size * (.15 + t * .85);
    c.beginPath();
    c.moveTo(prev.x, prev.y);
    c.lineTo(p.x, p.y);
    c.strokeStyle = color;
    c.globalAlpha = fade * t * .18;
    c.lineWidth = 19 * w;
    c.stroke();
    c.globalAlpha = fade * Math.sqrt(t);
    c.lineWidth = 8.5 * w;
    c.stroke();
    c.strokeStyle = '#ffffffce';
    c.lineWidth = 2.4 * w;
    c.stroke();
    prev = p;
  }
  const beat = Math.floor(age * 56);
  for (let i = 0; i < 14; i++) {
    const birth = (beat - i) / 56;
    if (birth < flash || birth > arrival) continue;
    const t = (age - birth) * 4;
    const p = positionAt(path, birth);
    const angle = birth * 131;
    const distance = (6 + 17 * t) * size;
    c.globalAlpha = unit(1 - t * t) * (quick ? fade : 1);
    star(c, p.x + Math.cos(angle) * distance, p.y + Math.sin(angle) * distance,
      size * (4 - 2*t), i % 3 ? '#ffffff' : colorAt(birth));
  }
  c.restore();
  bloom(c, positionAt(path, front), 22 * size, colorAt(front), fade);
}

function splash(c, target, age, quick) {
  const t = unit((age - arrival) / (end - arrival));
  const size = target.radius;
  const spread = 1 - (1 - t) ** 3;
  c.save();
  c.translate(target.x, target.y);
  c.lineCap = 'round';
  c.globalAlpha = (1 - t) * (quick ? .38 : 1);
  for (let i = 0; i < 16; i++) {
    const angle = i * tau / 16;
    const color = spectrum[i % spectrum.length];
    c.strokeStyle = color;
    c.lineWidth = size * .14 * (1 - .6*t);
    c.beginPath();
    c.arc(0, 0, size * (.75 + 1.66 * spread), angle, angle + tau / 16);
    c.stroke();
    if (quick) continue;
    const distance = size * (1 + (1.55 + (i % 3) * .55) * spread);
    const x = distance * Math.cos(angle), y = distance * Math.sin(angle) + size * (.8*t*t - .5*t);
    star(c, x, y, size * (.28 + i % 2 * .12), color);
    star(c, x, y, size * .18, '#fff');
  }
  c.restore();
  if (!quick) bloom(c, target, size * (2.6 - t), '#ebff79', unit(1 - t * 3.8));
}

export function createWildTransfer(host) {
  const clock = new TransferClock();
  const layer = document.createElement('div');
  layer.className = 'wild-transfer';
  layer.setAttribute('aria-hidden', 'true');
  layer.hidden = true;
  host.append(layer);
  const canvas = document.createElement('canvas');
  layer.append(canvas);
  const c = canvas.getContext('2d');
  let frame, target, paths, shooter;

  function resize(camera, width, height, layout, pipe) {
    frame = { camera, width, height, layout, pipe };
    paths = null;
  }

  function prepare(ball) {
    const { camera, width, height, layout, pipe } = frame;
    const ratio = Math.min(1.5, window.devicePixelRatio || 1);
    canvas.width = Math.ceil(width * ratio);
    canvas.height = Math.ceil(height * ratio);
    c.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
    const p = camera.position.clone().set(ball.x, ball.radius * .92, ball.z).project(camera);
    const radius = Math.abs(camera.position.clone().set(ball.x + ball.radius, ball.radius * .92, ball.z).project(camera).x - p.x) * width / 2;
    target = { x: (1 + p.x) * width / 2, y: (1 - p.y) * height / 2, radius };
    paths = [-1, 1].map(side => transferPath(layout, pipe, width, target, side));
    shooter = ball;
  }

  function update(game, dt, aiming) {
    clock.update(game, dt, aiming);
    if (!clock.active || !frame) {
      if (!layer.hidden) layer.hidden = true;
      return;
    }
    if (!paths || shooter !== clock.seen) prepare(clock.seen);
    const { width, height, layout } = frame;
    const age = clock.age, size = Math.max(.58, layout.scale);
    layer.hidden = false;
    c.clearRect(0, 0, width, height);
    const charge = Math.sin(Math.PI * unit(age / .35));
    bloom(c, paths[0][0], 38 * size, '#d6ff3b', charge);
    for (const path of paths) {
      const spark = unit(1 - Math.abs(age - socket) / .14);
      if (spark) bloom(c, positionAt(path, socket), 28 * size, '#ceff44', spark);
      comet(c, path, age, size, clock.quick);
    }
    if (age >= arrival) splash(c, target, age, clock.quick);
  }

  function clear() {
    clock.reset();
    paths = shooter = null;
    layer.hidden = true;
  }

  return { update, resize, clear, clock };
}
