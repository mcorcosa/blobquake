// Twin Elbows artwork was composed in pixels at a nominal 290px far rail.
// All drawing coordinates below use the middle of that rail as the origin.
const socketX = {
  classic: 113, volcano: 59, crystal: 64, hourglass: 115,
  pinball: 96, capsule: 68, infinity: 72, butterfly: 84,
};
const sampleStep = .68;
const tubeRadius = 7.55;
const dialScale = .24;

function plateMetrics(edge) {
  const plateFont=Math.min(12.5,Math.max(9.5,edge*.255),edge*.40);
  const plateHeight=plateFont*1.20;
  const linkGap=Math.max(2.4,Math.min(3.25,edge*.075));
  return {plateFont,plateHeight,linkGap,stackBelow:plateHeight+linkGap+1.4};
}

export function largerDialHeadroom(edge,railScale,height) {
  const baseline=Math.max(edge,Math.min(30,height*.18));
  const {stackBelow}=plateMetrics(baseline);
  const oldScale=Math.min(railScale,baseline*.985/(114*dialScale+22));
  const oldHousing=Math.min(208*dialScale*oldScale,Math.max(0,baseline-stackBelow-1.6));
  // Reclaim only the headroom needed for a 45% larger dial, including the
  // same linked sign and a small top margin at its new size.
  const target=oldHousing*1.45+plateMetrics(baseline+oldHousing*.45).stackBelow+1.6;
  return Math.max(baseline,Math.min(height*.22,target));
}

export function fitTwinElbows(camera, arena, width, height, projectedAnchor) {
  const edge = (1 - projectedAnchor.y) * height / 2;
  const railScale = projectedAnchor.x * width / 290;
  const {plateFont,plateHeight,linkGap,stackBelow}=plateMetrics(edge);
  const scale=Math.min(railScale,edge*.985/(114*dialScale+22));
  const socketSpace=socketX[arena.id]*railScale/scale;
  const dialLimit=Math.min(.34,(socketSpace-12)*dialScale/34);
  const dialSize=Math.min(dialLimit,Math.max(.03,(edge-stackBelow-1.6)/(208*scale)));
  const collarX=34*dialSize/dialScale;
  const dialY=-stackBelow/scale-94*dialSize;
  const headroom=114*dialSize-dialY;
  // Keep the joint fixed on the table when the dial must shrink vertically.
  const x = socketX[arena.id] * railScale / scale;
  const v = camera.position.clone();
  const segments = arena.segments;
  const project = i => {
    const current = segments[i];
    const prev = segments[(i + segments.length - 1) % segments.length];
    const nx = -(prev.nx + current.nx), nz = -(prev.nz + current.nz);
    const length = Math.hypot(nx, nz);
    // Offset to the crown of the raised rail, including its miter at corners.
    const inset = arena.id === 'classic' ? .24 : .135;
    const k = inset / Math.max(length * .5, -nx * current.nx - nz * current.nz);
    v.set(current.a.x + nx * k, .30, current.a.z + nz * k).project(camera);
    return { x: v.x * width / (2 * scale), y: ((1 - v.y) * height / 2 - edge) / scale };
  };
  let a = project(0);
  for (let i = 1; i <= segments.length; i++) {
    const b = project(i % segments.length);
    if (b.x > a.x && a.x <= x && x <= b.x) {
      const t = (x - a.x) / (b.x - a.x);
      const y = a.y + (b.y - a.y) * t;
      const angle = Math.min(.59, Math.max(-.18, Math.atan2(b.y - a.y, b.x - a.x)));
      // Approach the collar along the rail normal. The last 12 units stay straight.
      const sin = Math.sin(angle), cos = Math.cos(angle);
      const u = x + sin * 12, v = y - cos * 12;
      const high = Math.min(dialY - 5, -23);
      const path = `M ${collarX} ${dialY} C ${u * .23 + collarX*.79} ${dialY} ${u * .4 + collarX*.32} ${high} ${u - (x - collarX) * .41} ${high}
        C ${u - 3} ${high} ${u + sin * 8} ${v - cos * 8} ${u} ${v} L ${x} ${y}`;
      const dialBottom = edge + (dialY + (208 - 114) * dialSize) * scale;
      // On short playfields the far row can rise over the mounting points.
      // Let WebGL occlude the sockets and seat them on the outer rail edge.
      const setback = height < width * 4 / 3 ? (arena.id === 'classic' ? 4 : 6) : 0;
      // Continue along the same projected crown for the two Wild Blob trails.
      // Each arena is symmetric, so the left trail mirrors this right half.
      const rail = [{ x, y }];
      for (let j = i; j < segments.length; j++) {
        const p = project(j);
        if (p.x < 0) break;
        rail.push(p);
      }
      return { x, y, angle, dialY, path, scale, edge, headroom, dialBottom, setback, rail, plateFont, plateHeight, linkGap, dialSize, collarX };
    }
    a = b;
  }
  throw new Error(`Missing far rail for ${arena.id}`);
}

function sampleLine(path) {
  const curve = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  curve.setAttribute('d', path);
  const extent = curve.getTotalLength(), count = Math.ceil(extent / sampleStep);
  const taps = Array.from({ length: count + 1 }, (_, i) => curve.getPointAtLength(extent * i / count));
  const points = taps.map(({ x, y }, i) => {
    const a = taps[Math.max(0, i - 1)], b = taps[Math.min(count, i + 1)];
    const angle = Math.atan2(b.y - a.y, b.x - a.x);
    const dx = -Math.sin(angle), dy = Math.cos(angle);
    return { x, y, dx, dy, angle };
  });
  const samples = points.filter((p, i) => i % 4 === 0 || i === count);
  return { extent, points, samples, shells: [] };
}

function rounded(c, x, y, w, h, radius, fill) {
  c.fillStyle = fill;
  c.beginPath();
  c.roundRect(x, y, w, h, radius);
  c.fill();
}

function gradient(c, x, y, w, h, colors) {
  const g = c.createLinearGradient(x, y, x + w, y + h);
  colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v));
  return g;
}

export function disk(c, x, y, r, color) {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
}

const chartreuse = ['#628400','#c0ee05','#fbff91','#e1fa18','#c4e600','#819900','#576700'];
const titanium = ['#2c1738','#865590','#e6add9','#90569e','#693977','#411846','#23102d'];
const bronze = ['#713204','#efa027','#fffbc5','#ffe49a','#ffa521','#bf650c','#6a300a'];

function band(c, p, length, diameter, colors) {
  c.save();
  c.translate(p.x, p.y);
  c.rotate(p.angle);
  const a = -length / 2, b = -diameter / 2;
  rounded(c, a - .6, b - .7, length + 1.2, diameter + 1.7, 2.4, '#1b092994');
  rounded(c, a, b, length, diameter, Math.min(2.4, length / 3), gradient(c, 0, b, 0, diameter, colors));
  rounded(c, a + .8, b + .55, length - 1.6, diameter - 1.1, 1.3,
    gradient(c, a, 0, length, 0, ['#ffffff63','#ffffff14','#ffffff00','#49183750']));
  rounded(c, a + .7, b + diameter * .24, length - 1.4, 1.1, .5, '#fffed9ac');
  c.restore();
}

function mount(c, { points }, setback) {
  const tip = points.at(-1), r = tubeRadius;
  c.save();
  c.translate(-setback * Math.cos(tip.angle), -setback * Math.sin(tip.angle));
  c.save();
  c.translate(tip.x, tip.y);
  c.rotate(tip.angle);
  c.translate(-1.6, 0);
  c.shadowColor = '#160520ab';
  c.shadowBlur = 6;
  c.shadowOffsetY = 3;
  rounded(c, -6, -r - 6, 11, 2*r + 12, 4, gradient(c, 0, -r - 6, 0, 2*r + 12, titanium));
  c.shadowColor = 'transparent';
  rounded(c, -1, -r - 4.9, 5.5, 2*r + 9.8, 2, gradient(c, 0, -r - 5, 0, 2*r + 10, chartreuse));
  for (const side of [-1, 1]) {
    const y = side * (r + 2);
    disk(c, 1.35, y, 1.6, '#39243e');
    disk(c, .95, y, 1.07, '#e4d7b6');
    disk(c, .63, y - .35, .43, '#fff');
  }
  c.restore();
  band(c, points.at(-1 - Math.round(5 / sampleStep)), 6, 2*r + 5, titanium);
  band(c, points.at(-1 - Math.round(8.7 / sampleStep)), 3, 2*r + 3, bronze);
  c.restore();
}

// Cache a small set of glass silhouettes along the actual projected elbow.
// Each increment moves the outer wall by less than half an art pixel. The
// collars remain fixed while the middle of the tube visibly swells.
function chamber(line, swelling) {
  const index = Math.round(swelling * 10);
  if (line.shells[index]) return line.shells[index];
  const wall = line.samples.map((p, i) => {
    const belly = Math.sin(Math.PI * i / (line.samples.length - 1));
    return { ...p, r: tubeRadius * (1 + index * .051 * belly) };
  });
  const path = (upper, lower) => {
    const result = new Path2D();
    for (const p of wall) result.lineTo(p.x + p.dx * p.r * upper, p.y + p.dy * p.r * upper);
    for (let i = wall.length - 1; i >= 0; i--) {
      const p = wall[i];
      result.lineTo(p.x + p.dx * p.r * lower, p.y + p.dy * p.r * lower);
    }
    result.closePath();
    return result;
  };
  return line.shells[index] = {
    wall, outer: path(-1, 1), inner: path(-.86, .86), rim: path(-.90, -.79),
    reflection: path(-.78, -.57), shade: path(-.57, .04), foot: path(.57, .87),
    bottom: path(.62, .77), depth: path(.19, .60), gleam: path(-.36, -.22),
    tint: path(.08, .68), glassLight: path(-.83, -.72),
  };
}

function sprite(draw) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const c = canvas.getContext('2d');
  c.translate(32, 32);
  draw(c);
  return canvas;
}

function makeSprites() {
  const jelly = colors => sprite(c => {
    const gel = c.createRadialGradient(0, -6, 1, 0, 0, 31);
    colors.forEach((v, i) => gel.addColorStop(i / (colors.length - 1), v));
    disk(c, 0, 0, 31, gel);
    const underside = c.createLinearGradient(0, 0, 0, 30);
    underside.addColorStop(0, '#12730b00');
    underside.addColorStop(.8, '#12730b99');
    underside.addColorStop(1, '#acff3780');
    disk(c, 0, 0, 30, underside);
    c.fillStyle = '#ffffffed';
    c.beginPath();
    c.ellipse(-5, -17, 13, 5, -.18, 0, Math.PI * 2);
    c.fill();
    disk(c, 19, 8, 3, '#fcffb9cf');
  });
  const haze = color => sprite(c => {
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 32);
    g.addColorStop(0, color);
    g.addColorStop(1, 'transparent');
    disk(c, 0, 0, 32, g);
  });
  return {
    green: jelly(['#c6ff4e','#87f91e','#5cf000','#90ff09','#dfff9f']),
    gold: jelly(['#ffff94','#defd18','#beee00','#bfff14','#fffca4']),
    light: haze('#fcff30'),
    steam: sprite(c => {
      for (const [x, y, r] of [[-10, 4, 20], [10, 2, 20], [1, -10, 21]]) {
        const cloud = c.createRadialGradient(x, y, 0, x, y, r);
        cloud.addColorStop(0, '#fffaffef');
        cloud.addColorStop(.55, '#f2e9ffd0');
        cloud.addColorStop(1, '#e3dcff00');
        disk(c, x, y, r, cloud);
      }
    }),
    clamp: sprite(c => {
      c.scale(2, 2);
      band(c, { x: 0, y: 0, angle: 0 }, 6.4, tubeRadius * 2 + 6, chartreuse);
    }),
  };
}

const greens = ['#0bc951','#00c340','#00cd24','#34df06','#92ed05','#d4f505'];
const waterline = ['#99ffba','#9aff94','#bdff7b','#c9ff61','#edff65','#fcff78'];
const unit = t => Math.max(0, Math.min(1, t));

// Travel from the rail toward the dial. Low pressure sends isolated glugs,
// then rolling waves, then a broad swell with a tight train of bubbles.
export function liquidHeight(state, k, side) {
  const { level, time, surge, gulp, boiling } = state;
  const low = unit(1 - level), swell = unit(level - 1) * unit(3 - level);
  const phase = k + time * .74 + side * .11;
  const wave = Math.sin(phase * 9 + Math.sin(phase * 5) * .7);
  const glug = Math.max(0, Math.sin(phase * Math.PI * 2)) ** 5;
  const crest = Math.max(0, 1 - Math.abs(k - surge) * 5);
  const amplitude = (.33 + .14 * swell) * (1 - low) * unit(3 - level);
  return Math.max(-.84, Math.min(.81, .84 - 1.67 * state.fill - amplitude * wave
    - .56 * low * glug + (.045 + boiling * .14) * Math.sin(k * 23 + time * 8) - .52 * gulp * crest));
}

function lightning(c, wall, time, side, hot, transform, ceiling) {
  const beat = (time * 1.62 + side * .09 + 1) % 1;
  const start = Math.floor(beat * (wall.length - 1));
  c.save();
  c.globalAlpha = hot * Math.sin(Math.PI * beat);
  const hue = (time * 178 + 80 * side + 360) % 360;
  c.lineJoin = 'round';
  c.beginPath();
  for (let j = 0; j < 11 && start + j < wall.length; j++) {
    const p = wall[start + j];
    const offset = p.r + (j % 2 ? 1 : 4 + 2.5 * Math.sin(36 * time + j));
    const x = p.x - p.dx * offset;
    c.lineTo(x, Math.max(p.y - p.dy * offset, 2.5 - ceiling - transform[1] * x - transform[5]));
  }
  c.lineWidth = 3.6;
  c.strokeStyle = `hsl(${hue} 100% 62%)`;
  c.stroke();
  c.lineWidth = 1.15;
  c.strokeStyle = '#ffffff';
  c.stroke();
  c.restore();
}

// Constrain the curved brass crown, shoulders and plinth to the available
// strip. The original resting base is the lowest safe landing position.
export function fitMeterPose(rig, pose) {
  const c = pose.sy * Math.cos(pose.tilt), s = pose.sx * Math.abs(Math.sin(pose.tilt));
  const above = Math.max(114*c, 102*c + 62*s, 86*c + 95*s, 78*c + 126*s, 48*c + 160*s) * rig.dialSize;
  const below = Math.max(94*c + 125*s, 48*c + 160*s) * rig.dialSize;
  const ceiling = Math.min(rig.edge / rig.scale, rig.headroom + 4) + rig.dialY;
  const y = Math.max(above - ceiling, Math.min(pose.y, 94 * rig.dialSize - below));
  return { ...pose, y, above, below };
}

// A level sign hangs beneath the moving brass plinth on two articulated
// links. The anchor points turn and squash with the actual housing.
export function fitMultiplierPlate(rig, pose) {
  const {scale,plateFont:fontSize,plateHeight:height,linkGap}=rig;
  const socketSpace=(rig.x-15)*scale;
  const width=Math.min(fontSize*3.25,Math.max(fontSize*2.7,2*socketSpace-1.6));
  const dialX=pose.x*scale,dialY=rig.edge+(rig.dialY+pose.y)*scale;
  const cos=Math.cos(pose.tilt),sin=Math.sin(pose.tilt);
  const base=94*rig.dialSize*pose.sy*scale;
  const anchorX=dialX-base*sin;
  const swingRoom=Math.max(0,socketSpace-width/2-.35);
  const x=Math.max(-swingRoom,Math.min(swingRoom,anchorX));
  const top=dialY+pose.below*scale+linkGap;
  const linkX=Math.min(width*.24,80*rig.dialSize*pose.sx*scale);
  const links=[-1,1].map(side=>({
    x1:anchorX+side*linkX*cos,
    y1:dialY+base*cos+side*linkX*sin-.8,
    x2:x+side*width*.24,
    y2:top+.8,
  }));
  return {x,y:top+height/2,width,height,fontSize,links};
}

function drawPlateLinks(c, rig, plate) {
  c.save();
  // Back to CSS-pixel distances without rebuilding the brass canvas.
  c.scale(1/rig.scale,1/rig.scale);
  c.translate(0,-rig.edge);
  c.lineCap='round';
  for(const link of plate.links) {
    for(const [width,color] of [[2.9,'#592d27'],[2.05,'#c78c42'],[.82,'#fff0ae']]) {
      c.lineWidth=width;c.strokeStyle=color;
      c.beginPath();c.moveTo(link.x1,link.y1);c.lineTo(link.x2,link.y2);c.stroke();
    }
  }
  c.restore();
}

// Each pipe flexes most at the brass collar, tapering to zero displacement
// at its fixed rail socket. Coordinates are local to the mirrored half.
export function pipeTransform(rig, pose, side) {
  const x=rig.collarX;
  const dx = (side * pose.x + x * (pose.sx * Math.cos(pose.tilt) - 1)) / (rig.x - x);
  const dy = (pose.y + side * x * pose.sx * Math.sin(pose.tilt)) / (rig.x - x);
  return [1 - dx, -dy, 0, 1, rig.x * dx, rig.x * dy];
}

function flow(c, rig, line, side, state, sprites, pose) {
  const { level, time, swelling, boiling, hot, lobes, glow, distance, shake, puff } = state;
  const { wall, outer, inner, rim, reflection, shade, foot, bottom, depth, gleam, tint, glassLight } = chamber(line, swelling);
  const tier = Math.round(level);
  c.save();
  c.scale(side, 1);
  const transform = pipeTransform(rig, pose, side);
  const ceiling = Math.min(rig.edge / rig.scale, rig.headroom + 4);
  c.transform(...transform);
  c.beginPath();
  c.rect(rig.collarX-1, -rig.headroom-8, rig.x+38-rig.collarX, rig.headroom+rig.y+46);
  c.clip();

  // Smoky glass stays visible above the meniscus even at the lowest pressure.
  if (glow) {
    c.strokeStyle = '#dcff0f';
    for (let i = 4; i > 0; i--) {
      c.globalAlpha = glow * .26 / i;
      c.lineWidth = 3.2 * i;
      c.stroke(outer);
    }
    c.globalAlpha = 1;
  }
  c.fillStyle = hot ? '#faff88' : '#dbf7ef';
  c.fill(outer);
  c.fillStyle = '#47485f';
  c.fill(inner);
  c.fillStyle = '#170f2d69';
  c.fill(shade);
  c.fillStyle = '#a1e7be8c';
  c.fill(foot);

  const surface = new Path2D();
  const t = time * (2 + side * .06);
  for (let i = 0; i < wall.length; i++) {
    const p = wall[i], k = i / (wall.length - 1);
    const offset = p.r * liquidHeight(state, k, side);
    surface.lineTo(p.x + p.dx * offset, p.y + p.dy * offset);
  }
  const liquid = new Path2D(surface);
  for (let i = wall.length - 1; i >= 0; i--) {
    const p = wall[i];
    liquid.lineTo(p.x + p.dx * p.r * .85, p.y + p.dy * p.r * .85);
  }
  liquid.closePath();
  c.fillStyle = greens[tier];
  c.fill(liquid);
  c.save();
  c.clip(liquid);
  c.fillStyle = hot ? '#85ad0020' : '#00572b1e';
  c.fill(tint);
  c.fillStyle = hot ? '#85ad0039' : '#00572b42';
  c.fill(depth);
  c.fillStyle = '#eeffb844';
  c.fill(gleam);
  c.restore();
  c.fillStyle = hot ? '#f8ff70d0' : '#baff6277';
  c.fill(bottom);
  c.strokeStyle = waterline[tier];
  c.lineWidth = 1 + .5 * lobes;
  c.stroke(surface);
  c.fillStyle = '#d8eaff68';
  c.fill(reflection);
  c.fillStyle = '#ffffffce';
  c.fill(glassLight);
  c.fillStyle = '#ffffffdf';
  c.fill(rim);

  const { points, extent } = line;
  for (let j = 0; j < Math.ceil(extent / 6); j++) {
    const visibility = unit(3 + level * extent / 25 - j);
    if (!visibility) break;
    const train = Math.floor(j / 4) * .45 + (j % 4) * .069;
    const phase = (tier === 2 ? train : j * .618033) + .21 * side - distance * (tier === 2 ? 1.4 : .85 + j % 4 * .19) / extent;
    const k = phase - Math.floor(phase);
    const p = points[Math.min(points.length - 1, Math.floor(k * points.length))];
    const offset = tubeRadius * (tier < 3 ? liquidHeight(state, k, side) - .08 :
      .66 - .5 * state.fill + (.08 + .22 * state.fill) * Math.sin(j * 12.01 + t * 1.8));
    const x = p.x + p.dx * offset, y = p.y + p.dy * offset;
    const h = (1.45 + (j * 1.413 % 1) * 1.72) * (1 + .18 * Math.sin(8*time + j));
    c.globalAlpha = unit(Math.min(k, 1 - k) * 16) * visibility * .87;
    disk(c, x, y, h, '#c9ff80e6');
    disk(c, x, y, h * .75, '#02872f8c');
    disk(c, x - .26*h, y - .43*h, h * .31, '#fff');
  }
  c.globalAlpha = 1;

  if (lobes) {
    c.save();
    c.clip(inner);
    const count = Math.max(2, Math.round((extent - 14) / 23));
    for (let j = 0; j < count; j++) {
      const phase = t * (1.45 + .6 * boiling) + j * 2.1 + side;
      const progress = (j + .5) / count - distance * .66 / extent + .06 * side;
      const k = progress - Math.floor(progress);
      const p = points[Math.round(k * (points.length - 1))];
      const radius = wall[Math.round(k * (wall.length - 1))].r;
      const squeeze = unit(1 - Math.abs(k - .43) * 7);
      const size = (.84 + .06 * boiling + .1 * Math.cos(phase)) * radius * lobes;
      const stretch = 1.12 + .29 * Math.sin(phase * 1.3) + .48 * squeeze;
      c.save();
      const offset = radius * (.15 + .18 * Math.sin(phase * 2));
      c.translate(p.x - p.dx * offset, p.y - p.dy * offset);
      c.rotate(p.angle - .13 * Math.sin(phase));
      c.scale(stretch, (.86 - .32 * squeeze) / Math.sqrt(stretch));
      c.drawImage(sprites.green, -size, -size, 2 * size, 2 * size);
      if (boiling) {
        c.globalAlpha = boiling;
        c.drawImage(sprites.gold, -size, -size, 2 * size, 2 * size);
      }
      c.restore();
    }
    c.restore();
  }

  if (hot) lightning(c, wall, time, side, hot, transform, ceiling);
  if (extent > 66) {
    const p = points[Math.floor(points.length * .43)];
    c.translate(p.x, p.y);
    c.rotate(p.angle + shake * .13 * Math.sin(time * 42 + side));
    c.translate(shake * Math.sin(time * 37 + side) + puff * 2.8, -puff * 1.3);
    c.scale(1, 1 + .32 * swelling);
    c.drawImage(sprites.clamp, -16, -16, 32, 32);
    if (boiling) {
      // When the tilted pipe leaves no room above a band, mark its underside.
      const room = ceiling + p.y + transform[1] * p.x + transform[5];
      if (room < 16 * (1 + .32 * swelling) + puff * 1.3) c.scale(1, -1);
      c.globalAlpha = boiling * (.64 + .3 * Math.cos(t * 11));
      c.strokeStyle = hot ? '#fff275' : '#e1adef';
      c.lineCap = 'round';
      c.lineWidth = 1.3;
      c.beginPath();
      for (let i = -1; i <= 1; i++) {
        c.moveTo(i * 3, -12);
        c.lineTo(i * 4, -14.4);
      }
      c.stroke();
    }
  }
  c.restore();
}

function vent(c, rig, side, state, sprites, pose) {
  const { boiling, hot, impact, recoil, glow, time, steamPower, steamPhase } = state;
  if (!boiling && !recoil && !steamPower) return 0;
  c.save();
  c.scale(side, 1);
  c.translate(rig.x, rig.y - rig.setback);
  // One short cloud blooms outward from each socket. All lobes share the
  // same envelope, so when a visible puff is absent its hiss is silent.
  if(steamPower>0) {
    for(let j=0;j<4;j++) {
      const age=unit(steamPhase*(1+ j*.11)-j*.035);
      const spread=4+steamPower*4;
      const r=(3.8+6.6*age)*Math.sqrt(steamPower)*(.86+j*.07);
      const x=Math.min(38-r,8+age*(9+spread)+j*1.6), y=-8-age*(11+spread)-j*1.2;
      c.globalAlpha=unit(steamPower*(.92-j*.13)*(1-age*.48));
      c.drawImage(sprites.steam,x-r,y-r,2*r,2*r);
    }
  }
  if (hot || recoil) {
    for (let j = 0; j < 4; j++) {
      const age = (time * .94 + .17 * side + j * .29 + 1) % 1;
      const r = (1.35 + j * .35) * (1 + impact * .6);
      const rise = Math.min(31 + 2*j, rig.headroom + rig.y - rig.setback - 9 - r);
      const x = -3 - age * (8 + 14*j), y = -8 - 4*age*(1-age)*rise;
      c.globalAlpha = unit((hot + recoil) * Math.sin(age * Math.PI));
      c.drawImage(sprites.gold, x - r, y - r, 2*r, 2*r);
    }
  }
  c.restore();

  c.save();
  c.scale(side, 1);
  c.translate(side * pose.x, rig.dialY + pose.y);
  c.rotate(side * pose.tilt);
  c.scale(pose.sx*rig.dialSize/dialScale,pose.sy*rig.dialSize/dialScale);
  c.translate(0, 6 * unit(-side * pose.tilt / .15));
  c.globalAlpha = boiling * (.64 + .3 * Math.sin(time * 21));
  c.strokeStyle = glow ? '#ffeb77' : '#dfb8ff';
  c.lineWidth = 1.4;
  c.lineCap = 'round';
  for (const radius of [10, 14]) {
    c.beginPath();
    c.arc(24, -10, radius, -1.26, -.35);
    c.stroke();
  }
  c.restore();
  return steamPower;
}

function socketLight(c, rig, side, state, sprite) {
  c.save();
  c.scale(side, 1);
  c.translate(rig.x, rig.y);
  c.rotate(rig.angle);
  c.translate(0, 3.5 - rig.setback);
  c.globalAlpha = unit(state.glow + state.recoil);
  c.drawImage(sprite, -20, -8, 40, 16);
  c.beginPath();
  c.ellipse(0, 0, 9 + 2 * state.breath, 1.55, 0, 0, Math.PI * 2);
  c.lineWidth = 1.3;
  c.strokeStyle = '#ffffb9';
  c.stroke();
  c.restore();
}

function clear(c, source) {
  c.save();
  c.resetTransform();
  c.clearRect(0, 0, c.canvas.width, c.canvas.height);
  if (source) c.drawImage(source, 0, 0);
  c.restore();
}

function impactLines(c, amount, tilt) {
  if (!amount) return;
  c.save();
  c.globalAlpha = amount;
  c.lineCap = 'round';
  for (const sign of [-1, 1]) {
    c.beginPath();
    for (let j = 0; j < 3; j++) {
      const x = 31 + j * 6;
      const y = -12 + j * 3 + 6 * unit(-sign * tilt / .15);
      c.moveTo(sign * x, y);
      c.lineTo(sign * (x + (3 + j) * amount), y - (9 - j) * amount);
    }
    c.strokeStyle = '#6e322f';
    c.lineWidth = 3.9;
    c.stroke();
    c.strokeStyle = '#fffba3';
    c.lineWidth = 2.3;
    c.stroke();
  }
  c.restore();
}

export function createTwinElbows(gauge, meter) {
  function layer(className) {
    const canvas = document.createElement('canvas');
    canvas.className = className;
    canvas.setAttribute('aria-hidden', 'true');
    gauge.append(canvas);
    return canvas.getContext('2d');
  }
  // The glass and animation sit behind the table. On tall screens the fittings cross its lip.
  const live = layer('gauge-flow');
  const brass = layer('gauge-glass');
  const joints = layer('gauge-joints');
  const plateLayer = document.createElement('div');
  plateLayer.className = 'gauge-multiplier-layer';
  plateLayer.append(meter);
  gauge.append(plateLayer);
  const fittings = document.createElement('canvas').getContext('2d');
  const sprites = makeSprites();
  let rig, line, plateTop = 0, socketsLit = false;
  function placeMultiplier(plate, resize = false) {
    if (resize) {
      meter.style.width = `${plate.width}px`;
      meter.style.height = `${plate.height}px`;
      meter.style.fontSize = `${plate.fontSize}px`;
    }
    meter.style.transform = `translate(${plate.x}px, ${plate.y - plateTop}px) translate(-50%, -50%)`;
  }
  // Bake just the brass crop and its shadow once. The entire housing and
  // the needle share one moving transform, with no static plate underneath.
  const housing = document.createElement('canvas');
  housing.width = 352;
  housing.height = 240;
  const art = new Image();
  art.onload = () => {
    const c = housing.getContext('2d');
    c.shadowBlur = 12;
    c.shadowColor = '#160520b3';
    c.shadowOffsetY = 5;
    c.drawImage(art, 375, 0, 320, 208, 16, 16, 320, 208);
  };
  art.src = new URL('./gauge.png', import.meta.url).href;

  function resize(layout) {
    rig = layout;
    line = sampleLine(rig.path);
    joints.canvas.classList.toggle('over-rail', !rig.setback);
    const { x, y, edge, scale, headroom } = rig;
    // Reserve room for the gain accents in the 2px playfield gap. The
    // origin below still tracks the projected rail, so the pose is unchanged.
    const top = Math.max(0, edge - (headroom + 4) * scale) - 1.25;
    plateTop = top;
    const width = 2 * (x + 38) * scale;
    const height = edge - top + (y + 18) * scale;
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    gauge.style.top = top + 'px';
    gauge.style.left = `calc(50% - ${width / 2}px)`;
    gauge.style.width = width + 'px';
    gauge.style.height = height + 'px';
    for (const ctx of [brass, live, joints, fittings]) {
      const canvas = ctx.canvas;
      canvas.width = Math.ceil(width * ratio);
      canvas.height = Math.ceil(height * ratio);
      const dx = canvas.width / width, dy = canvas.height / height;
      ctx.setTransform(dx * scale, 0, 0, dy * scale, canvas.width / 2, (edge - top) * dy);
    }
    for (const side of [-1, 1]) {
      fittings.save();
      fittings.scale(side, 1);
      mount(fittings, line, rig.setback);
      fittings.restore();
    }
    clear(joints, fittings.canvas);
    socketsLit = false;
    placeMultiplier(fitMultiplierPlate(rig,fitMeterPose(rig,{x:0,y:0,sx:1,sy:1,tilt:0})),true);
    return line.samples;
  }

  function animate(state, drawDial) {
    if (!rig) return;
    const pose = fitMeterPose(rig, state.pose);
    clear(live);
    if (socketsLit || state.glow || state.recoil) {
      clear(joints, fittings.canvas);
      socketsLit = Boolean(state.glow || state.recoil);
    }
    let steam = 0;
    for (const side of [-1, 1]) {
      flow(live, rig, line, side, state, sprites, pose);
      steam += .5 * vent(live, rig, side, state, sprites, pose);
      if (socketsLit) socketLight(joints, rig, side, state, sprites.light);
    }
    clear(brass);
    brass.save();
    brass.translate(pose.x, rig.dialY + pose.y);
    brass.rotate(pose.tilt);
    brass.scale(pose.sx, pose.sy);
    brass.save();
    brass.scale(rig.dialSize/dialScale,rig.dialSize/dialScale);
    impactLines(brass, pose.lines, pose.tilt);
    brass.restore();
    brass.scale(rig.dialSize,rig.dialSize);
    brass.drawImage(housing, -176, -130);
    brass.translate(-535, -114);
    drawDial(brass, state);
    brass.restore();
    const plate=fitMultiplierPlate(rig,pose);
    drawPlateLinks(brass,rig,plate);
    placeMultiplier(plate);
    return steam;
  }
  return { resize, animate };
}
