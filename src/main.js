import { PoolGame, config } from './game.js';
import { PoolView } from './presentation.js';
import { MergeAudio } from './audio.js';
import { roster, evolution, loadDiscoveries, saveDiscoveries } from './roster.js';
import { drawBlobIcon } from './blobs.js';

let storage;
try { storage = window.localStorage; } catch {}
const game = new PoolGame({
  discovered: loadDiscoveries(storage),
  onDiscover: discoveries => saveDiscoveries(storage, discoveries),
});
const score = document.querySelector('#score');
const nextBall = document.querySelector('#next-ball');
const tracker = document.querySelector('#tracker');
const status = document.querySelector('#status');
const powerFill = document.querySelector('#power-fill');
const gameOver = document.querySelector('#game-over');
const finalScore = document.querySelector('#final-score');
const restart = document.querySelector('#restart');
const soundToggle = document.querySelector('#sound-toggle');
const host = document.querySelector('#canvas-host');
const view = new PoolView(host);
const audio = new MergeAudio();
const trackerCells = roster.map(entry => {
  const cell = document.createElement('div');
  cell.className = 'tracker-cell';
  const canvas = document.createElement('canvas');
  canvas.setAttribute('role', 'img');
  cell.append(canvas);
  tracker.append(cell);
  return { entry, cell, canvas };
});

let drag = null;
let aim = null;
let lastPhase;
let lastSpawnWarning;
let lastScore;
let lastNext;
let lastDiscoveryCount = -1;
let mergeChain = 0;

function syncHud() {
  if (game.score !== lastScore) {
    score.value = String(game.score);
    lastScore = game.score;
  }

  if (game.nextValue !== lastNext) {
    drawBlobIcon(nextBall, game.nextValue);
    nextBall.setAttribute('aria-label', `Next creature: ${evolution(game.nextValue).name}`);
    lastNext = game.nextValue;
  }

  if (game.discovered.size !== lastDiscoveryCount) {
    for (const { entry, cell, canvas } of trackerCells) {
      const revealed = game.discovered.has(entry.value);
      cell.classList.toggle('discovered', revealed);
      canvas.setAttribute('aria-label', revealed ? entry.name : 'Undiscovered creature');
      drawBlobIcon(canvas, entry.value, revealed);
    }
    lastDiscoveryCount = game.discovered.size;
  }

  if (game.phase !== lastPhase) {
    view.canvas.classList.toggle('moving', game.phase !== 'ready');
    gameOver.hidden = game.phase !== 'gameover';
    if (game.phase === 'gameover') {
      finalScore.textContent = game.score;
      restart.focus();
    }
  }
  const warning = game.spawnWarning && game.phase !== 'gameover';
  if (game.phase !== lastPhase || warning !== lastSpawnWarning) {
    status.textContent = game.phase === 'gameover' ? 'Shooting circle blocked' : warning ? 'Keep the shooting circle clear!' :
      game.phase === 'moving' ? 'Blobs rolling…' : 'Drag back, release · Keep circle clear';
    status.classList.toggle('spawn-warning', warning);
    lastPhase = game.phase;
    lastSpawnWarning = warning;
  }
}

function updateDrag(event) {
  const target = view.worldPoint(event.clientX, event.clientY);
  if (!target) return;
  const dx = drag.start.x - target.x;
  const dz = drag.start.z - target.z;
  const distance = Math.hypot(dx, dz);
  aim = distance >= config.minPullDistance ? {
    dx: dx / distance,
    dz: dz / distance,
    power: Math.min(distance / config.maxPullDistance, 1),
  } : null;
  powerFill.style.width = `${(aim?.power ?? 0) * 100}%`;
}

function clearDrag() {
  drag = null;
  aim = null;
  powerFill.style.width = '0%';
  view.canvas.classList.remove('dragging');
}

view.canvas.addEventListener('pointerdown', event => {
  if (drag || game.phase !== 'ready' || event.button !== 0) return;
  audio.unlock();
  const start = view.worldPoint(event.clientX, event.clientY);
  if (!start) return;
  event.preventDefault();
  drag = { id: event.pointerId, start };
  view.canvas.setPointerCapture(event.pointerId);
  view.canvas.classList.add('dragging');
});

view.canvas.addEventListener('pointermove', event => {
  if (drag?.id === event.pointerId) updateDrag(event);
});

view.canvas.addEventListener('pointerup', event => {
  if (drag?.id !== event.pointerId) return;
  audio.unlock();
  updateDrag(event);
  if (aim && game.shoot(aim.dx, aim.dz, aim.power)) mergeChain = 0;
  clearDrag();
  syncHud();
});

for (const eventName of ['pointercancel', 'lostpointercapture']) {
  view.canvas.addEventListener(eventName, event => {
    if (drag?.id === event.pointerId) clearDrag();
  });
}

window.addEventListener('blur', clearDrag);

function syncSoundToggle() {
  soundToggle.setAttribute('aria-pressed', String(audio.muted));
  soundToggle.setAttribute('aria-label', audio.muted ? 'Unmute merge sounds' : 'Mute merge sounds');
}

soundToggle.addEventListener('click', () => {
  audio.setMuted(!audio.muted);
  audio.unlock();
  syncSoundToggle();
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    clearDrag();
    audio.stop();
  }
});

restart.addEventListener('click', () => {
  clearDrag();
  audio.stop();
  view.clear();
  mergeChain = 0;
  game.reset();
  syncHud();
});

let previousTime = performance.now();
let accumulatedTime = 0;

function animate(now) {
  const elapsed = Math.min((now - previousTime) / 1000, 0.1);
  previousTime = now;
  accumulatedTime += elapsed;

  while (accumulatedTime >= config.fixedStep) {
    const moving = game.phase === 'moving';
    game.step(config.fixedStep);
    if (moving) view.trackMotion(game.balls);
    accumulatedTime -= config.fixedStep;
  }

  syncHud();
  const mergeEvents = game.mergeEvents.splice(0).map(event => ({ ...event, chain: ++mergeChain }));
  if (game.phase !== 'moving') mergeChain = 0;
  audio.playMerges(mergeEvents);
  const impact = view.takeImpact();
  if (!mergeEvents.length) audio.playImpact(impact);
  view.render(game, aim, elapsed, mergeEvents, Boolean(drag));
  requestAnimationFrame(animate);
}

syncHud();
syncSoundToggle();
requestAnimationFrame(animate);
