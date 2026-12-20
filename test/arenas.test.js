import test from 'node:test';
import assert from 'node:assert/strict';
import { arenas, boundaryAt, fitsArena, findArenaPoint, resolveArenaContact } from '../src/arenas.js';
import { PoolGame, radiusFor } from '../src/game.js';
import { predictShot } from '../src/aim-prediction.js';

test('every arena has full launch disk clearance, usable preferred spawn and an alternate legal placement',()=>{
  for(const arena of arenas) {
    assert.ok(boundaryAt(arena,0,arena.spawnZ).distance>=1.55,arena.id);
    const game=new PoolGame({table:arena.id});
    assert.equal(game.currentBall.x,0);assert.equal(game.currentBall.z,arena.spawnZ);
    assert.ok(fitsArena(arena,game.currentBall.x,game.currentBall.z,game.currentBall.radius));
    game.balls=[game.createBall(16,0,arena.spawnZ)];
    const p=game.findSpawnPosition(8),r=radiusFor(8);
    assert.ok(p&&fitsArena(arena,p.x,p.z,r),arena.id);
    assert.ok(Math.hypot(p.x,p.z-arena.spawnZ)<=1.55+1e-8);
    assert.ok(Math.hypot(p.x,p.z-arena.spawnZ)>=game.balls[0].radius+r-1e-8);
    game.balls=[];
    for(let i=-1;i<=1;i++) for(let j=-1;j<=1;j++) game.balls.push(game.createBall(2048,i*1.1,arena.spawnZ+j*1.1));
    assert.equal(game.findSpawnPosition(256),null,arena.id);
  }
});

test('every arena predicts the actual shot and settles in legal geometry with no RNG or live state mutation',()=>{
  for(const arena of arenas) {
    let rng=0;const g=new PoolGame({table:arena.id,random:()=>{rng++;return 0;}});
    const aim={dx:.7,dz:-.72,power:1};const snapshot=JSON.stringify(g.balls);const calls=rng;
    const path=predictShot(g,aim);assert.equal(JSON.stringify(g.balls),snapshot);assert.equal(rng,calls);
    assert.ok(path.some(p=>p.kind==='contact'),arena.id);
    const id=g.currentId;g.shoot(aim.dx,aim.dz,aim.power);
    for(const point of path.slice(1)) {
      g.step();const b=g.balls.find(b=>b.id===id);
      assert.ok(Math.hypot(point.x-b.x,point.z-b.z)<1e-9,arena.id);
      assert.ok(fitsArena(arena,b.x,b.z,b.radius,1e-6),`${arena.id} ${point.step}`);
    }
    for(let i=0;i<2400&&g.phase==='moving';i++)g.step();assert.notEqual(g.phase,'moving');
    assert.ok(g.balls.every(b=>fitsArena(arena,b.x,b.z,b.radius,1e-6)));
  }
});

test('volcano crater and all three pinball bumpers are solid collision geometry',()=>{
  for(const id of ['volcano','pinball']) {
    const a=arenas.find(a=>a.id===id);
    assert.equal(a.obstacles.length,id==='volcano'?1:3);
    for(const o of a.obstacles) {
      const b={x:o.x,z:o.z+o.radius+.25,radius:.36,vx:0,vz:-4};const contacts=[];
      resolveArenaContact(a,b,.84,k=>contacts.push(k));
      assert.equal(contacts[0],id==='pinball'?'bumper':'crater');assert.ok(b.vz>0);assert.ok(fitsArena(a,b.x,b.z,b.radius));
    }
  }
});

test('reported impossible growth gaps reproject to the nearest feasible arena point',()=>{
  for(const [table,value,x,z] of [['pinball',16,2.7,-3.35],['pinball',256,0,-3.35],['volcano',512,2.1,-.45]]) {
    const game=new PoolGame({table});const r=radiusFor(value);
    game.balls=[game.createBall(value,x,z-r),game.createBall(value,x,z+r)];game.merge(0,1);
    const b=game.balls[0];assert.equal(b.value,value*2);assert.ok(fitsArena(game.settings.arena,b.x,b.z,b.radius),table);
    for(let i=0;i<60;i++) game.keepInBounds(b);
    assert.ok(fitsArena(game.settings.arena,b.x,b.z,b.radius),table);
    assert.ok(Math.hypot(x-b.x,z-b.z)<2,table);
  }
});

test('nonconvex placement can find a tangent to both an obstacle and a boundary',()=>{
  const arena=arenas.find(a=>a.id==='volcano');const center={x:2.1,z:-.45,r:2.2};
  const p=findArenaPoint(arena,radiusFor(1024),center);
  assert.ok(p&&fitsArena(arena,p.x,p.z,radiusFor(1024)));
});
