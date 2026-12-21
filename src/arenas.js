const point = (x, z) => ({ x, z });
const rectangle = [point(-3.4, -6.6), point(3.4, -6.6), point(3.4, 6.6), point(-3.4, 6.6)];

function curvedOutline(start, curves) {
  const points = [point(...start)];
  for (const [a, b, end] of curves) {
    const from = points.at(-1);
    for (let i = 1; i <= 12; i++) {
      const t = i / 12, s = 1 - t;
      points.push(point(s ** 3 * from.x + 3 * s * s * t * a[0] + 3 * s * t * t * b[0] + t ** 3 * end[0],
        s ** 3 * from.z + 3 * s * s * t * a[1] + 3 * s * t * t * b[1] + t ** 3 * end[1]));
    }
  }
  points.pop();
  return points;
}

const capsule = curvedOutline([0, -6.6], [
  [[1.9,-6.6],[3.4,-5.1],[3.4,-3.3]], [[3.4,-1.1],[3.4,1.1],[3.4,3.3]],
  [[3.4,5.1],[1.9,6.6],[0,6.6]], [[-1.9,6.6],[-3.4,5.1],[-3.4,3.3]],
  [[-3.4,1.1],[-3.4,-1.1],[-3.4,-3.3]], [[-3.4,-5.1],[-1.9,-6.6],[0,-6.6]],
]);
const butterfly = curvedOutline([0,-5.75], [
  [[.85,-5.75],[.9,-6.6],[2.12,-6.6]], [[4.02,-6.6],[4.12,-3.3],[2.8,-1.48]],
  [[2.3,-.75],[1.8,-.4],[1.8,0]], [[1.8,.4],[2.3,.75],[2.8,1.48]],
  [[4.12,3.3],[4.02,6.6],[2.12,6.6]], [[.9,6.6],[.85,5.75],[0,5.75]],
  [[-.85,5.75],[-.9,6.6],[-2.12,6.6]], [[-4.02,6.6],[-4.12,3.3],[-2.8,1.48]],
  [[-2.3,.75],[-1.8,.4],[-1.8,0]], [[-1.8,-.4],[-2.3,-.75],[-2.8,-1.48]],
  [[-4.12,-3.3],[-4.02,-6.6],[-2.12,-6.6]], [[-.9,-6.6],[-.85,-5.75],[0,-5.75]],
]);
const infinity = curvedOutline([0,-6.6], [
  [[2.25,-6.6],[3.5,-5.0],[3.5,-3.45]], [[3.5,-1.7],[1.8,-.75],[1.8,0]],
  [[1.8,.75],[3.5,1.7],[3.5,3.45]], [[3.5,5],[2.25,6.6],[0,6.6]],
  [[-2.25,6.6],[-3.5,5],[-3.5,3.45]], [[-3.5,1.7],[-1.8,.75],[-1.8,0]],
  [[-1.8,-.75],[-3.5,-1.7],[-3.5,-3.45]], [[-3.5,-5],[-2.25,-6.6],[0,-6.6]],
]);
const roundedRectangle = curvedOutline([-2.8,-6.6], [
  [[-1,-6.6],[1,-6.6],[2.8,-6.6]], [[3.13,-6.6],[3.4,-6.33],[3.4,-6]],
  [[3.4,-2],[3.4,2],[3.4,6]], [[3.4,6.33],[3.13,6.6],[2.8,6.6]],
  [[1,6.6],[-1,6.6],[-2.8,6.6]], [[-3.13,6.6],[-3.4,6.33],[-3.4,6]],
  [[-3.4,2],[-3.4,-2],[-3.4,-6]], [[-3.4,-6.33],[-3.13,-6.6],[-2.8,-6.6]],
]);

function arena(id, name, level, outline, spawnZ = 4.98, obstacles = []) {
  const segments = outline.map((a, i) => {
    const b = outline[(i + 1) % outline.length];
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    const tx = (b.x - a.x) / length, tz = (b.z - a.z) / length;
    return { a, b, length, tx, tz, nx: -tz, nz: tx };
  });
  return { id, name, level, outline, segments, spawnZ, obstacles };
}

export const arenas = [
  arena('classic','Classic',1,rectangle),
  arena('crystal','Crystal',2,[[-2.05,-6.6],[2.05,-6.6],[3.4,-5.05],[3.4,5.05],[2.05,6.6],[-2.05,6.6],[-3.4,5.05],[-3.4,-5.05]].map(p=>point(...p)),4.70),
  arena('capsule','Capsule',4,capsule,4.62),
  arena('hourglass','Hourglass',6,[[-3.4,-6.6],[3.4,-6.6],[1.65,0],[3.4,6.6],[-3.4,6.6],[-1.65,0]].map(p=>point(...p)),4.68),
  arena('butterfly','Butterfly',9,butterfly,4.08),
  arena('volcano','Volcano',12,[[-1.85,-6.6],[1.85,-6.6],[3.4,-1.4],[3.4,1.4],[1.85,6.6],[-1.85,6.6],[-3.4,1.4],[-3.4,-1.4]].map(p=>point(...p)),4.56,[{x:0,z:-.45,radius:1.32,kind:'crater'}]),
  arena('pinball','Pinball',16,roundedRectangle,4.98,[{x:-1.6,z:-3.35,radius:.66,kind:'bumper'},{x:1.6,z:-3.35,radius:.66,kind:'bumper'},{x:0,z:-.55,radius:.66,kind:'bumper'}]),
  arena('infinity','Infinity',20,infinity,4.48),
];
export const getArena = id => arenas.find(table => table.id === id) ?? arenas[0];

// Nearest finite edge and signed distance for convex and concave outlines.
export function boundaryAt(arena, x, z) {
  let inside = false, nearest, distance2 = Infinity, qx = 0, qz = 0;
  for (const edge of arena.segments) {
    const { a, b, tx, tz, length } = edge;
    if ((a.z > z) !== (b.z > z) && x < (b.x - a.x) * (z - a.z) / (b.z - a.z) + a.x) inside = !inside;
    const along = Math.max(0, Math.min(length, (x - a.x) * tx + (z - a.z) * tz));
    const px = a.x + along * tx, pz = a.z + along * tz;
    const d2 = (x - px) ** 2 + (z - pz) ** 2;
    if (d2 < distance2) { nearest = edge; distance2 = d2; qx = px; qz = pz; }
  }
  const distance = Math.sqrt(distance2);
  const sign = inside ? 1 : -1;
  return { distance: sign * distance, nx: distance > 1e-8 ? sign * (x - qx) / distance : nearest.nx,
    nz: distance > 1e-8 ? sign * (z - qz) / distance : nearest.nz };
}

export function fitsArena(arena, x, z, radius, epsilon = 1e-8) {
  if (boundaryAt(arena, x, z).distance < radius - epsilon) return false;
  return arena.obstacles.every(o => Math.hypot(x - o.x, z - o.z) >= radius + o.radius - epsilon);
}

// Nearest feasible center in a disk. Candidates are stationary points or
// intersections of the inward edge offsets, vertex arcs and obstacle circles.
export function findArenaPoint(arena, radius, zone, balls = [], gap = 0) {
  const epsilon=1e-9;
  const distance2=(x,z)=>x*x+z*z;
  const occupied=[...balls,...arena.obstacles].map(b=>({x:b.x,z:b.z,r:b.radius+radius+gap}))
    .filter(b=>Math.hypot(b.x-zone.x,b.z-zone.z)<=b.r+zone.r+epsilon);
  let best=null,bestDistance=Infinity;
  function consider(x,z) {
    const distance=distance2(x-zone.x,z-zone.z);
    if(distance>zone.r**2+epsilon || distance>bestDistance+epsilon) return;
    if(!fitsArena(arena,x,z,radius,epsilon) || occupied.some(b=>distance2(x-b.x,z-b.z)<b.r*b.r-epsilon)) return;
    if(!best || distance<bestDistance-epsilon || z<best.z-epsilon || Math.abs(z-best.z)<=epsilon&&x<best.x) { best={x,z};bestDistance=distance; }
  }
  consider(zone.x,zone.z);
  if(best) return best;
  const lines=arena.segments.map(e=>({nx:e.nx,nz:e.nz,c:e.nx*e.a.x+e.nz*e.a.z+radius}))
    .filter(l=>Math.abs(l.nx*zone.x+l.nz*zone.z-l.c)<=zone.r+epsilon);
  const circles=[zone,...occupied,...arena.outline.map(p=>({x:p.x,z:p.z,r:radius}))
    .filter(p=>Math.hypot(p.x-zone.x,p.z-zone.z)<=p.r+zone.r+epsilon)];
  for(const l of lines) {
    const offset=l.c-l.nx*zone.x-l.nz*zone.z;
    consider(zone.x+l.nx*offset,zone.z+l.nz*offset);
    for(const circle of circles) {
      const gap=l.c-l.nx*circle.x-l.nz*circle.z,h2=circle.r**2-gap**2;
      if(h2< -epsilon) continue;
      const h=Math.sqrt(Math.max(0,h2)),x=circle.x+l.nx*gap,z=circle.z+l.nz*gap;
      consider(x-l.nz*h,z+l.nx*h); consider(x+l.nz*h,z-l.nx*h);
    }
  }
  for(let i=0;i<lines.length;i++) for(let j=i+1;j<lines.length;j++) {
    const a=lines[i],b=lines[j],d=a.nx*b.nz-a.nz*b.nx;
    if(Math.abs(d)>epsilon) consider((a.c*b.nz-a.nz*b.c)/d,(a.nx*b.c-a.c*b.nx)/d);
  }
  for(let i=0;i<circles.length;i++) {
    const a=circles[i],distance=Math.hypot(a.x-zone.x,a.z-zone.z);
    if(distance>epsilon) {
      const ux=(a.x-zone.x)/distance,uz=(a.z-zone.z)/distance;
      consider(a.x-ux*a.r,a.z-uz*a.r); consider(a.x+ux*a.r,a.z+uz*a.r);
    }
    for(const [x,z] of [[a.x+a.r,a.z],[a.x-a.r,a.z],[a.x,a.z+a.r],[a.x,a.z-a.r]]) consider(x,z);
    for(let j=i+1;j<circles.length;j++) {
      const b=circles[j],dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz);
      if(d<epsilon||d>a.r+b.r+epsilon||d<Math.abs(a.r-b.r)-epsilon) continue;
      const along=(a.r*a.r-b.r*b.r+d*d)/(2*d),h2=a.r*a.r-along*along;
      if(h2< -epsilon) continue;
      const h=Math.sqrt(Math.max(0,h2)),nx=dx/d,nz=dz/d,x=a.x+nx*along,z=a.z+nz*along;
      consider(x-nz*h,z+nx*h); consider(x+nz*h,z-nx*h);
    }
  }
  return best;
}

// Resolve wall and solid circular obstacle contacts using the same outline used by the mesh.
export function resolveArenaContact(arena, ball, restitution, onBounce) {
  const originalX=ball.x,originalZ=ball.z;
  function resolve(nx, nz, overlap, kind, elasticity, contact) {
    ball.x += nx * overlap;
    ball.z += nz * overlap;
    const closing = ball.vx * nx + ball.vz * nz;
    if (closing >= -1e-8) return;
    ball.vx -= (1 + elasticity) * closing * nx;
    ball.vz -= (1 + elasticity) * closing * nz;
    onBounce(kind,contact);
  }
  for (let pass = 0; pass < 3; pass++) {
    let corrected=false;
    const edge = boundaryAt(arena, ball.x, ball.z);
    if (edge.distance < ball.radius - 1e-8) {
      resolve(edge.nx, edge.nz, ball.radius - edge.distance, 'cushion', restitution, 'rail');
      corrected=true;
    }
    for (const obstacle of arena.obstacles) {
      const dx = ball.x - obstacle.x, dz = ball.z - obstacle.z;
      const distance = Math.hypot(dx, dz), reach = obstacle.radius + ball.radius;
      if (distance < reach - 1e-8) {
        resolve(distance > 1e-8 ? dx / distance : 0, distance > 1e-8 ? dz / distance : 1,
          reach - distance, obstacle.kind, obstacle.kind === 'bumper' ? .98 : restitution, obstacle);
        corrected=true;
      }
    }
    if(!corrected) return;
  }
  // A larger merge can be squeezed into a gap too narrow for its new radius.
  // Alternating wall/obstacle projections cannot resolve that constraint.
  // Project once to the nearest physically legal center in the local region.
  if(!fitsArena(arena,ball.x,ball.z,ball.radius)) {
    const center={x:originalX,z:originalZ,r:ball.radius*3+.4};
    const legal=findArenaPoint(arena,ball.radius,center) ?? findArenaPoint(arena,ball.radius,{...center,r:20});
    if(legal) { ball.x=legal.x;ball.z=legal.z; }
  }
}
