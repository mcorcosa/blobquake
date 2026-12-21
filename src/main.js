import { PoolGame, config, fullCharge, styleMultiplier } from './game.js';
import { PoolView } from './presentation.js';
import { MergeAudio } from './audio.js';
import { roster, evolution, loadDiscoveries, saveDiscoveries } from './roster.js';
import { drawBlobIcon } from './blobs.js';
import { PlayerProgression } from './progression.js';
import { ProgressionUI } from './progression-ui.js';
import { getArena } from './arenas.js';
import { nextPortraitSize, trackerWeight } from './hud-size.js';
import { createScoreOdometer } from './score-reels.js';
import { createPullJoystick, joystickRadius, measurePull, shotFromPull, pullColor } from './pull-joystick.js';

let storage;
try { storage = window.localStorage; } catch {}
let progressionUi;
const progression = new PlayerProgression(storage, reward=>progressionUi?.reward(reward));
const game = new PoolGame({
  table:progression.selectedTable,
  discovered: loadDiscoveries(storage),
  onDiscover: discoveries => saveDiscoveries(storage, discoveries),
  onProgress:event=>progression.record(event),
});
const score = document.querySelector('#score');
const odometer = createScoreOdometer(document.querySelector('#score-reels'));
const nextBall = document.querySelector('#next-ball');
const tracker = document.querySelector('#tracker');
const status = document.querySelector('#status');
const powerFill = document.querySelector('#power-fill');
const gameOver = document.querySelector('#game-over');
const finalScore = document.querySelector('#final-score');
const restart = document.querySelector('#restart');
const soundToggle = document.querySelector('#sound-toggle');
const host = document.querySelector('#canvas-host');
const view = new PoolView(host,getArena(progression.selectedTable));
const joystick = createPullJoystick();
game.onVisualCushion = ball => view.noteCushion(ball);
const audio = new MergeAudio();
view.onPressure = (kind, charge) => audio.playPressure(kind, charge);
view.onSteam = state => audio.updateSteam(state);
view.onReaction = kind => audio.playReaction(kind);
const trackerCells = roster.map(entry => {
  const cell = document.createElement('div');
  cell.className = 'tracker-cell';
  cell.style.setProperty('--tier-weight',trackerWeight(entry.value));
  const canvas = document.createElement('canvas');
  canvas.setAttribute('role', 'img');
  cell.append(canvas);
  tracker.append(cell);
  return { entry, cell, canvas };
});

let drag = null;
let aim = null;
let lastPhase;
let lossVisible=false;
let lastSpawnWarning;
let lastStyleMessage;
let lastScore;
let lastNext;
let lastDiscoveryCount = -1;
let mergeChain = 0;
progressionUi = new ProgressionUI(progression,{
  onOpen:()=>{clearDrag();audio.stop();},
  hasActiveRun:()=>game.phase!=='gameover'&&(game.shotCount>0||game.score>0||game.balls.length>1),
  onSwitch:arena=>{
    clearDrag();audio.stop();view.clear();mergeChain=0;
    progressionUi.beginShot();
    game.setTable(arena.id);view.setTable(arena);syncHud();
  },
});
progression.record({type:'discovery',count:game.discovered.size});

function styleMessage() {
  const { shot, charge } = game;
  if (game.phase === 'gameover') return '';
  if (shot?.discharged) return 'Wild match! ×2 shot · ×1.4 next';
  if (game.wildBall) return 'Wild Blob · Hit any blob!';
  if (charge === fullCharge) return 'Wild Blob ready next · ×2';
  return '';
}

function syncHud(candidate = game.launchCandidate()) {
  view.canvas.classList.toggle('moving', !candidate);
  if (game.score !== lastScore) {
    score.value = String(game.score);
    // Keep long scores on one line without shrinking the wordmark or sticker.
    odometer.set(game.score);
    lastScore = game.score;
  }

  if (game.nextValue !== lastNext) {
    drawBlobIcon(nextBall, game.nextValue, { sticker: true });
    nextBall.setAttribute('aria-label', `Next creature: ${evolution(game.nextValue).name}`);
    lastNext = game.nextValue;
    syncNextSize();
  }

  if (game.discovered.size !== lastDiscoveryCount) {
    tracker.style.setProperty('--progress', `${100 * game.discovered.size / roster.length}%`);
    for (const item of trackerCells) {
      const {entry,cell,canvas}=item;
      const revealed = game.discovered.has(entry.value);
      if(item.revealed===revealed) continue;
      item.revealed=revealed;
      cell.classList.toggle('discovered', revealed);
      canvas.setAttribute('aria-label', revealed ? entry.name : 'Undiscovered creature');
      drawBlobIcon(canvas, entry.value, { revealed });
    }
    lastDiscoveryCount = game.discovered.size;
  }

  const draining=game.phase==='gameover'&&!view.loss.complete;
  // The model has already confirmed loss. Keep the final score authoritative
  // while input and menu focus wait for the last visible drop.
  const showLoss=game.phase==='gameover'&&view.loss.complete;
  if(draining&&drag)clearDrag();
  if(draining!==syncHud.wasDraining) {
    progressionUi.boardsButton.disabled=draining;
    progressionUi.bookButton.disabled=draining;
    if(draining)progressionUi.beginShot();
  }
  if(showLoss!==lossVisible) {
    lossVisible=showLoss;
    gameOver.hidden=!showLoss;
    if(showLoss){finalScore.textContent=game.score;restart.focus();}
  }
  const warning = game.spawnWarning && game.phase !== 'gameover';
  const message = styleMessage();
  if (game.phase !== lastPhase || warning !== lastSpawnWarning || message !== lastStyleMessage || Boolean(candidate) !== syncHud.lastCandidate || draining!==syncHud.wasDraining) {
    syncHud.lastCandidate = Boolean(candidate);
    syncHud.wasDraining=draining;
    status.textContent = game.phase === 'gameover' ? (draining?'The circle is swallowing everything…':'Shooting circle blocked') :
      message || (candidate?.ghost ? (warning ? 'Shoot now - keep circle clear' : 'Shoot while blobs roll!') :
      warning ? 'Keep the shooting circle clear!' : game.phase === 'moving' ? 'Blobs rolling...' : 'Drag back, release - Keep circle clear');
    lastStyleMessage = message;
    status.classList.toggle('spawn-warning', warning);
    lastPhase = game.phase;
    lastSpawnWarning = warning;
  }
}

function syncNextSize() {
  if(!view.viewWidth||!view.viewHeight) return;
  const size=nextPortraitSize(view.levelCamera,view.viewWidth,view.viewHeight,game.nextValue,game.settings);
  nextBall.style.setProperty('--next-width',`${size.canvasWidth}px`);
  nextBall.style.setProperty('--next-height',`${size.canvasHeight}px`);
  nextBall.style.setProperty('--next-padding-bottom',`${size.bottomPadding}px`);
}

function updateShotAim(candidate, force=false) {
  if (!drag) return;
  const prior = drag.candidate;
  drag.candidate = candidate;
  if (!candidate || !drag.pull?.power) { aim = null; return; }
  if (force || !aim || prior?.x !== candidate.x || prior?.z !== candidate.z) {
    aim = shotFromPull(view.camera, drag.width, drag.height, candidate, drag.pull);
  }
}

function updateDrag(event, candidate=drag.candidate) {
  drag.pull = measurePull(drag.center, event.clientX, event.clientY, drag.radius);
  joystick.update(drag.pull);
  powerFill.style.width = `${drag.pull.power * 100}%`;
  powerFill.style.backgroundColor = drag.pull.power ? pullColor(drag.pull.power) : '';
  updateShotAim(candidate, true);
}

function clearDrag() {
  const pointerId = drag?.id;
  drag = null;
  aim = null;
  if (pointerId !== undefined && view.canvas.hasPointerCapture(pointerId)) view.canvas.releasePointerCapture(pointerId);
  powerFill.style.width = '0%';
  powerFill.style.backgroundColor = '';
  joystick.hide();
  view.canvas.classList.remove('dragging');
}

view.onResize = ()=>{clearDrag();syncNextSize();};
window.addEventListener('resize', clearDrag);

view.canvas.addEventListener('pointerdown', event => {
  if (drag || event.button !== 0) return;
  const candidate = game.launchCandidate();
  if (!candidate) return;
  audio.unlock();
  event.preventDefault();
  const rect = view.canvas.getBoundingClientRect();
  const center = { x: event.clientX, y: event.clientY };
  const radius = joystickRadius(rect.width, rect.height);
  drag = { id: event.pointerId, center, radius, width: rect.width, height: rect.height, candidate, pull: null };
  joystick.show(center, radius);
  view.canvas.setPointerCapture(event.pointerId);
  view.canvas.classList.add('dragging');
});

view.canvas.addEventListener('pointermove', event => {
  if (drag?.id === event.pointerId) updateDrag(event);
});

view.canvas.addEventListener('pointerup', event => {
  if (drag?.id !== event.pointerId) return;
  audio.unlock();
  updateDrag(event, game.launchCandidate());
  const wasMoving = game.phase === 'moving';
  if (aim && game.shoot(aim.dx, aim.dz, aim.power)) {
    view.recordLaunch(game.balls.find(ball => ball.id === game.launchId),aim);
    audio.playLaunch(aim.power);
    mergeChain = 0;
    if (!wasMoving) progressionUi.beginShot();
  }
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
  soundToggle.setAttribute('aria-label', audio.muted ? 'Unmute game sounds' : 'Mute game sounds');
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
  progressionUi.beginShot();
  game.reset();
  syncHud();
});

let previousTime = performance.now();
let accumulatedTime = 0;

function animate(now) {
  const elapsed = Math.min((now - previousTime) / 1000, 0.1);
  previousTime = now;
  if(progressionUi.dialog.open) {
    accumulatedTime=0;
    requestAnimationFrame(animate);
    return;
  }
  accumulatedTime += elapsed;

  while (accumulatedTime >= config.fixedStep) {
    const moving = game.phase === 'moving';
    game.step(config.fixedStep);
    if (moving) view.trackMotion(game.balls, true);
    accumulatedTime -= config.fixedStep;
  }

  const candidate = game.launchCandidate();
  // A held flow gesture survives settlement or a temporary blocked position.
  // Reproject only if its actual launch candidate changes, with the same pull.
  updateShotAim(candidate);
  syncHud(candidate);
  odometer.update(elapsed);
  const mergeEvents = game.mergeEvents.splice(0).map(event => ({ ...event, chain: ++mergeChain }));
  if (game.phase !== 'moving') mergeChain = 0;
  const bank = view.pendingImpactBank;
  const impact = view.takeImpact();
  if (!document.hidden) {
    audio.playMerges(mergeEvents, game.shot?.discharged ? game.launchId : null);
    if (!mergeEvents.length) audio.playImpact(impact, bank);
    if (game.phase === 'moving') audio.updateRoll(game.balls);
  }
  view.render(game, aim, elapsed, mergeEvents, Boolean(drag), candidate);
  audio.updateShooter(candidate, game.shotCount, game.phase === 'ready' && game.charge === fullCharge);
  audio.updateTransfer(view.transfer.clock);
  requestAnimationFrame(animate);
}

syncHud();
syncSoundToggle();
requestAnimationFrame(animate);
