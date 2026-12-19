import test from 'node:test';
import assert from 'node:assert/strict';
import { PoolGame } from '../src/game.js';
import { predictShot, sampleAimPath } from '../src/aim-prediction.js';

function scenario(targets = []) {
  const game = new PoolGame({ random: () => { throw Error('prediction consumed gameplay RNG'); },
    onDiscover: () => { throw Error('prediction changed discoveries'); } });
  for (const [value, x, z] of targets) game.balls.push(game.createBall(value, x, z));
  return game;
}

function compareShot(targets, aim) {
  const game = scenario(targets);
  const initial = JSON.stringify({ ...game, discovered: [...game.discovered] });
  const path = predictShot(game, aim);
  assert.equal(JSON.stringify({ ...game, discovered: [...game.discovered] }), initial);
  // Use the ordinary live model, with the same initial physical board.
  const actual = new PoolGame({ random: () => 0 });
  actual.balls = game.balls.map(b => ({ ...b }));
  actual.nextId = game.nextId;
  const id = actual.currentId;
  let consumed;
  const merge = actual.merge.bind(actual);
  actual.merge = (i, j) => {
    const source = [actual.balls[i], actual.balls[j]].find(b => b.id === id);
    if (source) consumed = { x: source.x, z: source.z };
    merge(i, j);
  };
  assert.ok(actual.shoot(aim.dx, aim.dz, aim.power));
  for (const p of path.slice(1)) {
    actual.step();
    const ball = actual.balls.find(b => b.id === id);
    const location = ball || consumed;
    assert.ok(location, 'tracked shooter exists or merged');
    assert.ok(Math.hypot(location.x - p.x, location.z - p.z) < 1e-10, `step ${p.step}`);
    if (p.kind === 'merge') assert.equal(ball, undefined);
  }
  return path;
}

const straight = power => ({ dx: 0, dz: -1, power });

test('weak aim stops before a cushion; full power reaches the far end and returns along the live path', () => {
  const weak = compareShot([], straight(.18));
  const strong = compareShot([], straight(1));
  assert.equal(weak.at(-1).kind, 'stop');
  assert.ok(weak.every(p => p.kind !== 'contact'));
  const bank = strong.find(p => p.kind === 'contact');
  assert.ok(bank.z < -6);
  assert.ok(strong.at(-1).z > bank.z);
  const dots = sampleAimPath(strong, .54);
  assert.ok(dots.some(p => p.kind === 'contact'));
  assert.ok(dots.some(p => p.outgoing));
  assert.ok(dots.length > sampleAimPath(weak, .54).length);
});

test('angled aim includes successive side and end cushion banks', () => {
  const path = compareShot([], { dx: .34, dz: -Math.sqrt(1 - .34 ** 2), power: 1 });
  const contacts = path.filter(p => p.kind === 'contact');
  assert.ok(contacts.length >= 2);
  assert.ok(Math.abs(contacts[0].x - 3.04) < 1e-10);
  assert.ok(Math.abs(contacts[1].z + 6.24) < 1e-10);
});

test('nearest unequal contact directs the shooter outward on direct and glancing shots', () => {
  const direct = compareShot([[64, 0, 1.38], [128, 0, -3]], straight(.8));
  const glance = compareShot([[64, .62, 1.38], [128, 0, -3]], straight(1));
  assert.ok(direct.find(p => p.kind === 'contact').z > 1.38);
  assert.ok(direct.at(-1).z > direct.find(p => p.kind === 'contact').z);
  assert.ok(glance.some(p => p.x < -.5));
  assert.ok(sampleAimPath(glance, .54).some(p => p.outgoing && p.x < -.3));
});

test('matching contact ends the shooter guide and leaves score, balls, and discovery untouched', () => {
  const path = compareShot([[2, 0, 1.38], [64, 0, -2]], straight(.62));
  assert.equal(path.at(-1).kind, 'merge');
  assert.ok(path.at(-1).z > 1.38);
  const dots = sampleAimPath(path, .54);
  assert.equal(dots.at(-1).kind, 'merge');
  assert.ok(dots.every(p => !p.outgoing));
  const game = scenario();
  game.shoot(0, -1, .6);
  assert.deepEqual(predictShot(game, straight(.6)), []);
});
