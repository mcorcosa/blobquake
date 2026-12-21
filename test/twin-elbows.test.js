import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { arenas } from '../src/arenas.js';
import { fitPoolCamera, gaugeAnchor } from '../src/presentation.js';
import { fitTwinElbows } from '../src/twin-elbows.js';

const offsets = {
  classic: 113, crystal: 64, capsule: 68, hourglass: 115,
  butterfly: 84, volcano: 59, pinball: 96, infinity: 72,
};

for (const arena of arenas) {
  test(`Twin Elbows mounts follow the ${arena.name} rail through resizes`, () => {
    const camera = new THREE.PerspectiveCamera();
    const raycaster = new THREE.Raycaster();
    const crown = new THREE.Plane(new THREE.Vector3(0, 1, 0), -.30);
    for (const [width, height] of [[390,590], [320,374], [300,239], [374,425], [560,656], [320,850]]) {
      fitPoolCamera(camera, width, height, arena);
      const anchor = gaugeAnchor(arena).project(camera);
      const fixture = fitTwinElbows(camera, arena, width, height, anchor);
      const { x, y, angle, dialY, edge, scale, path } = fixture;
      if (width === 390) assert.equal(fixture.setback, 0, 'tall portrait keeps the approved mounts');
      if (height < 400) assert.ok(fixture.setback > 0, 'compact sockets sit behind the WebGL surface');
      assert.ok(edge + (dialY - 114 * fixture.dialSize) * scale >= 0, 'dial clears the header');
      assert.ok((x + 14) * scale < width / 2, 'sockets stay in frame');
      assert.ok(Math.abs(x * scale - offsets[arena.id] * anchor.x * width / 290) < 1e-6);
      assert.ok(path.endsWith(`L ${x} ${y}`));
      assert.ok(!/NaN|Infinity/.test(path));

      // Cast back onto the raised rim, independently checking the two socket
      // centers and the tangent of the segment under each one.
      for (const side of [-1, 1]) {
        const ndc = new THREE.Vector2(side * 2 * x * scale / width, 1 - 2 * (edge + y * scale) / height);
        raycaster.setFromCamera(ndc, camera);
        const point = raycaster.ray.intersectPlane(crown, new THREE.Vector3());
        const inset = arena.id === 'classic' ? .24 : .135;
        const segment = arena.segments.find(({ a, nx, nz, tx, tz, length }) => {
          const dx = point.x - a.x, dz = point.z - a.z;
          const along = dx * tx + dz * tz;
          return along >= 0 && along <= length && Math.abs(dx * nx + dz * nz + inset) < 1e-5;
        });
        assert.ok(segment, `${width} × ${height} socket ${side} seated on raised rim`);
        const next = point.clone().add(new THREE.Vector3(segment.tx, 0, segment.tz)).project(camera);
        const tilt = Math.atan2((ndc.y - next.y) * height, (next.x - ndc.x) * width);
        assert.ok(Math.abs(tilt - side * angle) < 1e-5, 'socket follows projected rail angle');
      }
    }
  });
}
