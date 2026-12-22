import test from 'node:test';
import assert from 'node:assert/strict';
import { PoolGame, ultimateRadiusScale } from '../src/game.js';
import { predictShot, sampleAimPath, aimLeadDistance, aimContactReach, aimOutgoingDistance, aimDotLimit } from '../src/aim-prediction.js';

function scenario(targets = []) {
  const game = new PoolGame({ random: () => { throw Error('prediction consumed gameplay RNG'); },
    onDiscover: () => { throw Error('prediction changed discoveries'); } });
  for (const [value, x, z] of targets) game.balls.push(game.createBall(value, x, z));
  return game;
}

function compareShot(targets, aim, charge=0) {
  const game = scenario(targets);
  game.charge=charge;
  const initial = JSON.stringify({ ...game, discovered: [...game.discovered] });
  const path = predictShot(game, aim);
  assert.equal(JSON.stringify({ ...game, discovered: [...game.discovered] }), initial);
  // Use the ordinary live model, with the same initial physical board.
  const actual = new PoolGame({ random: () => 0 });
  actual.balls = game.balls.map(b => ({ ...b }));
  actual.nextId = game.nextId;
  actual.charge=charge;
  const id = actual.currentId;
  let consumed;
  const merge = actual.merge.bind(actual);
  actual.merge = (i, j, value) => {
    const source = [actual.balls[i], actual.balls[j]].find(b => b.id === id);
    if (source) consumed = { x: source.x, z: source.z };
    merge(i, j, value);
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

test('Wild Blob prediction treats an unequal collision as a terminating merge, including after a bank', () => {
  const direct=compareShot([[16,0,2.1]],straight(.7),5);
  assert.equal(direct.at(-1).kind,'merge');
  const dots=sampleAimPath(direct,.54);
  assert.equal(dots.at(-1).kind,'merge');
  assert.ok(dots.every(p=>!p.outgoing));
  const bank=compareShot([[4,1.65,.3]],{dx:1,dz:-1,power:.85},5);
  assert.equal(bank.at(-1).kind,'merge');
  assert.ok(bank.some(p=>p.kind==='contact'));
});

test('Joker forecasts Quasar deflection, optional wall bank and later eligible merge at actual growth radii',()=>{
  for(const stage of [0,6]){
    const game=new PoolGame({random:()=>0});game.ultimateCount=stage;game.radiusScale=ultimateRadiusScale(stage);
    const shooter=game.currentBall;shooter.radius=game.radiusFor(shooter.value);game.charge=5;
    game.balls.push(game.createBall(2048,-1.4,2.1),game.createBall(4,1.9,-1.6));
    const before=JSON.stringify(game),aim=straight(.8),path=predictShot(game,aim);
    assert.equal(JSON.stringify(game),before);assert.equal(path.at(-1).kind,'merge');
    assert.equal(path.filter(p=>p.kind==='contact').length,stage===6?2:1);
    let impact;const merge=game.merge.bind(game);game.merge=(i,j,value)=>{impact={x:shooter.x,z:shooter.z};merge(i,j,value);};
    assert.ok(game.shoot(aim.dx,aim.dz,aim.power));
    for(const p of path.slice(1)){
      game.step();const actual=p.kind==='merge'?impact:shooter;
      assert.ok(Math.hypot(actual.x-p.x,actual.z-p.z)<1e-10,`stage ${stage}, step ${p.step}`);
      if(p.kind==='contact')assert.equal(game.wildBall,shooter);
    }
    assert.equal(game.score,16);assert.equal(game.shot.banked,false);assert.equal(game.wildBall,undefined);
  }
});

test('weak aim stops before a cushion; full power reaches the far end and returns along the live path', () => {
  const weak = compareShot([], straight(.08));
  const strong = compareShot([], straight(1));
  assert.equal(weak.at(-1).kind, 'stop');
  assert.ok(weak.every(p => p.kind !== 'contact'));
  const bank = strong.find(p => p.kind === 'contact');
  assert.ok(bank.z < -6);
  assert.ok(strong.at(-1).z > bank.z);
  const dots = sampleAimPath(strong, .54);
  assert.ok(dots.every(p => p.kind !== 'contact' && !p.outgoing), 'far bank is beyond the visible short guide');
  assert.ok(dots.every(p => Math.hypot(p.x - strong[0].x, p.z - strong[0].z) <= aimLeadDistance));
  assert.equal(dots.length, 14);
  assert.ok(dots.length > sampleAimPath(weak, .54).length);
});

test('near bank includes one short outgoing hint and hides subsequent banks', () => {
  const path = compareShot([], { dx: 1, dz: -.20, power: 1 });
  assert.ok(path.filter(p => p.kind === 'contact').length >= 2);
  const dots = sampleAimPath(path, .54);
  const contacts = dots.filter(p => p.kind === 'contact');
  assert.equal(contacts.length, 1);
  assert.ok(dots.some(p => p.outgoing));
  assert.ok(dots.filter(p => p.outgoing).every(p => Math.hypot(p.x - contacts[0].x, p.z - contacts[0].z) <= aimOutgoingDistance + 1e-8));
  assert.ok(dots.length <= aimDotLimit);
});

test('longer first bank reaches the nearby contact and displays its full outgoing hint', () => {
  const path = compareShot([], { dx: .65, dz: -Math.sqrt(1 - .65 ** 2), power: 1 });
  const dots = sampleAimPath(path, .54);
  const contacts = dots.filter(p => p.kind === 'contact');
  assert.equal(contacts.length, 1);
  const reach = Math.hypot(contacts[0].x - path[0].x, contacts[0].z - path[0].z);
  assert.ok(reach > aimLeadDistance && reach <= aimContactReach);
  const outgoing = dots.filter(p => p.outgoing);
  assert.equal(outgoing.length, 5);
  const outgoingReach = Math.hypot(outgoing.at(-1).x - contacts[0].x, outgoing.at(-1).z - contacts[0].z);
  assert.ok(outgoingReach > 1.2 && outgoingReach <= aimOutgoingDistance);
  assert.equal(dots.length, 20);
  assert.ok(dots.length <= aimDotLimit);
});

test('only the first trajectory change is sampled, including a nearby corner, blob and merge', () => {
  const cases = [
    { targets: [], aim: { dx: 1, dz: .356, power: 1 }, secondKind: 'contact', secondStep: 28 },
    { targets: [[64, 1.2, 3.35]], aim: { dx: 1, dz: -.3, power: 1 }, secondKind: 'contact', secondStep: 31 },
    { targets: [[2, 1.6, 3.4]], aim: { dx: 1, dz: -.3, power: 1 }, secondKind: 'merge', secondStep: 31 },
  ];
  for (const { targets, aim, secondKind, secondStep } of cases) {
    const path = compareShot(targets, aim);
    const contacts = path.filter(p => p.kind === 'contact' || p.kind === 'merge');
    assert.equal(contacts[0].kind, 'contact');
    assert.equal(contacts[1].kind, secondKind);
    assert.equal(contacts[1].step, secondStep);
    const beforeSecond = path.slice(0, path.indexOf(contacts[1]));
    const dots = sampleAimPath(path, .54);
    assert.deepEqual(dots, sampleAimPath(beforeSecond, .54), 'the second contact segment contributes no points');
    assert.equal(dots.filter(p => p.kind === 'contact').length, 1);
    const outgoing = dots.filter(p => p.outgoing);
    assert.ok(outgoing.length > 0);
    const first = outgoing[0];
    for (const dot of outgoing) {
      assert.ok(Math.hypot(dot.dx - first.dx, dot.dz - first.dz) < 1e-10, 'outgoing dot directions are collinear');
    }
  }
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
