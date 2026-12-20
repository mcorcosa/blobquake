import { findArenaPoint } from './arenas.js';

// A nearest legal center lies at the zone center, at a stationary point on
// one constraint boundary, or where two boundaries meet. Enumerating those
// candidates covers narrow openings and tangent-only fits without a grid.
const epsilon = 1e-9;
const squared = (x, z) => x * x + z * z;

export function findSpawnPoint(settings, radius, balls) {
  if (settings.arena && settings.arena.id !== 'classic') return findArenaPoint(settings.arena, radius, {x:0,z:settings.spawnZ,r:settings.spawnZoneRadius}, balls, settings.spawnGap);
  const { spawnZ, spawnZoneRadius, halfWidth, halfLength, spawnGap } = settings;
  const xLimit = halfWidth - radius, zLimit = halfLength - radius;
  if (xLimit < 0 || zLimit < 0) return null;
  const zone = { x: 0, z: spawnZ, r: spawnZoneRadius };
  const obstacles = balls.map(b => ({ x: b.x, z: b.z, r: b.radius + radius + spawnGap }))
    .filter(b => squared(b.x, b.z - spawnZ) <= (b.r + zone.r) ** 2 + epsilon);
  const circles = [zone, ...obstacles];
  let best = null, bestDistance = Infinity;

  const consider = (x, z) => {
    if (Math.abs(x) > xLimit + epsilon || Math.abs(z) > zLimit + epsilon) return;
    x = Math.max(-xLimit, Math.min(xLimit, x));
    z = Math.max(-zLimit, Math.min(zLimit, z));
    const distance = squared(x, z - spawnZ);
    if (distance > zone.r ** 2 + epsilon || distance > bestDistance + epsilon) return;
    if (obstacles.some(b => squared(x - b.x, z - b.z) < b.r ** 2 - epsilon)) return;
    // Stable tie-break: nearer the far end, then further left. No RNG.
    if (!best || distance < bestDistance - epsilon || z < best.z - epsilon ||
        Math.abs(z - best.z) <= epsilon && x < best.x) {
      best = { x, z };
      bestDistance = distance;
    }
  };

  consider(0, spawnZ);
  if (best) return best;
  const clampedZ = Math.max(-zLimit, Math.min(zLimit, spawnZ));
  consider(0, clampedZ);
  for (const x of [-xLimit, xLimit]) {
    consider(x, clampedZ);
    for (const z of [-zLimit, zLimit]) consider(x, z);
  }
  for (const z of [-zLimit, zLimit]) consider(0, z);

  for (const circle of circles) {
    const { x, z, r } = circle;
    // Radial stationary points, with cardinal points for concentric circles.
    const length = Math.hypot(x, z - spawnZ);
    if (length > epsilon) {
      const ux = x / length, uz = (z - spawnZ) / length;
      consider(x - ux * r, z - uz * r);
      consider(x + ux * r, z + uz * r);
    }
    consider(x + r, z); consider(x - r, z);
    consider(x, z + r); consider(x, z - r);

    for (const wall of [-xLimit, xLimit]) {
      const h2 = r * r - (wall - x) ** 2;
      if (h2 < -epsilon) continue;
      const h = Math.sqrt(Math.max(0, h2));
      consider(wall, z + h); consider(wall, z - h);
    }
    for (const wall of [-zLimit, zLimit]) {
      const h2 = r * r - (wall - z) ** 2;
      if (h2 < -epsilon) continue;
      const h = Math.sqrt(Math.max(0, h2));
      consider(x + h, wall); consider(x - h, wall);
    }
  }

  for (let i = 0; i < circles.length; i++) {
    const a = circles[i];
    for (let j = i + 1; j < circles.length; j++) {
      const b = circles[j];
      const dx = b.x - a.x, dz = b.z - a.z;
      const d = Math.hypot(dx, dz);
      if (d < epsilon || d > a.r + b.r + epsilon || d < Math.abs(a.r - b.r) - epsilon) continue;
      const along = (a.r * a.r - b.r * b.r + d * d) / (2 * d);
      const h2 = a.r * a.r - along * along;
      if (h2 < -epsilon) continue;
      const h = Math.sqrt(Math.max(0, h2));
      const nx = dx / d, nz = dz / d;
      const x = a.x + nx * along, z = a.z + nz * along;
      consider(x - nz * h, z + nx * h);
      consider(x + nz * h, z - nx * h);
    }
  }
  return best;
}
