import test from 'node:test';
import assert from 'node:assert/strict';
import { PoolGame, config, radiusFor } from '../src/game.js';
import { findSpawnPoint } from '../src/spawn-placement.js';
import { predictShot, sampleAimPath } from '../src/aim-prediction.js';

function legal(point, radius, balls, settings = config) {
  assert.ok(point);
  assert.ok(Math.hypot(point.x, point.z - settings.spawnZ) <= settings.spawnZoneRadius + 1e-8);
  assert.ok(Math.abs(point.x) + radius <= settings.halfWidth + 1e-8);
  assert.ok(Math.abs(point.z) + radius <= settings.halfLength + 1e-8);
  assert.ok(balls.every(b => Math.hypot(point.x - b.x, point.z - b.z) + 1e-8 >= radius + b.radius));
}

test('blocked center prefers the nearest deterministic legal placement after settling, without moving others', () => {
  const game = new PoolGame();
  const blocker = game.createBall(64, 0, config.spawnZ);
  game.balls = [blocker]; game.currentId = null; game.phase = 'moving';
  const radius = radiusFor(game.nextValue);
  const point = game.findSpawnPosition();
  legal(point, radius, [blocker]);
  assert.deepEqual(point, game.findSpawnPosition());
  assert.ok(Math.abs(Math.hypot(point.x, point.z - config.spawnZ) - (radius + blocker.radius)) < 1e-8);
  assert.equal(game.currentBall, undefined);
  for (let i=0; i<10; i++) game.step();
  assert.equal(game.phase, 'moving');
  for (let i=0; i<30 && game.phase==='moving'; i++) game.step();
  assert.equal(game.phase, 'ready');
  assert.deepEqual({x:game.currentBall.x,z:game.currentBall.z}, point);
  assert.equal(blocker.z, config.spawnZ); assert.equal(blocker.x, 0);
  const aim = { dx: .4, dz: -1, power: 1 };
  const path = predictShot(game, aim);
  assert.equal(path[0].x, point.x); assert.equal(path[0].z, point.z);
  const dots = sampleAimPath(path, radius+.18);
  assert.ok(dots.length);
  assert.ok(game.shoot(aim.dx, aim.dz, aim.power));
  game.step();
  const shooter = game.balls.find(b=>b.id===game.launchId);
  assert.ok(Math.hypot(shooter.x-path[1].x, shooter.z-path[1].z)<1e-8);
});

test('a partly overlapping footprint outside the circle warns without blocking a legal center', () => {
  const game = new PoolGame();
  const outside = game.createBall(64, 1.75, config.spawnZ);
  game.balls.push(outside);
  assert.equal(game.spawnWarning,true);
  game.balls = [outside]; game.currentId=null;
  assert.deepEqual(game.findSpawnPosition(),{x:0,z:config.spawnZ});
  outside.x=3;
  assert.equal(game.spawnWarning,false);
});

test('intersection search finds an off-grid tangent-only gap and rejects genuinely covered disk', () => {
  const settings = { ...config, spawnZ:0, halfWidth:4, halfLength:4 };
  const radius=radiusFor(16), obstacleRadius=radiusFor(128), reach=radius+obstacleRadius;
  const target={x:.137,z:-.081};
  const blockers=[[1,0],[-1,0],[0,1],[0,-1]].map(([x,z])=>({x:target.x+x*reach,z:target.z+z*reach,radius:obstacleRadius}));
  const point=findSpawnPoint(settings,radius,blockers);
  legal(point,radius,blockers,settings);
  assert.ok(Math.hypot(point.x-target.x,point.z-target.z)<1e-7);
  const covered=blockers.map(b=>({ ...b, x: target.x+(b.x-target.x)*.9999, z: target.z+(b.z-target.z)*.9999 }));
  assert.equal(findSpawnPoint(settings,radius,covered),null);
});

test('an oversized placement stress fixture uses a legal wall/circle intersection near the rear edge', () => {
  const game=new PoolGame();
  const blocker=game.createBall(64,0,4.2);
  const radius=radiusFor(2048);
  const point=findSpawnPoint(config,radius,[blocker]);
  legal(point,radius,[blocker]);
  assert.ok(Math.abs(point.z-(config.halfLength-radius))<1e-8);
  assert.ok(Math.abs(Math.hypot(point.x-blocker.x,point.z-blocker.z)-(radius+blocker.radius))<1e-8);
});

test('ready and departing shooter do not warn until stopped or returned; nearby other blobs do', () => {
  const game=new PoolGame();
  assert.equal(game.spawnWarning,false);
  const ball=game.currentBall;
  const near=game.createBall(2,2.1,config.spawnZ);
  game.balls.push(near); assert.equal(game.spawnWarning,true);
  game.balls.pop(); assert.equal(game.spawnWarning,false);
  assert.ok(game.shoot(0,-1,1)); assert.equal(game.spawnWarning,false);
  for(let i=0;i<120&&!game.launchLeftZone;i++)game.step();
  assert.ok(game.launchLeftZone); assert.equal(game.spawnWarning,false);
  ball.z=config.spawnZ; ball.vx=0; ball.vz=1;
  assert.equal(game.spawnWarning,true);
  game.reset(); const weak=game.currentBall;
  game.shoot(0,-1,.1); weak.vx=weak.vz=0;
  assert.equal(game.spawnWarning,true);
});
