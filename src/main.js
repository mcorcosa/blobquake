import { PoolGame, config, fullCharge, styleMultiplier } from './game.js';
import { PoolView } from './presentation.js';
import { MergeAudio } from './audio.js';
import { roster, evolution, loadDiscoveries, saveDiscoveries, loadTierDiscoveries, saveTierDiscoveries } from './roster.js';
import { drawBlobIcon } from './blobs.js';
import { PlayerProgression } from './progression.js';
import { ProgressionUI } from './progression-ui.js';
import { getArena } from './arenas.js';
import { nextPortraitSize, trackerWeight } from './hud-size.js';
import { createScoreOdometer } from './score-reels.js';
import { renderRunReport } from './run-report.js';
import { createDiscoveryReveal } from './discovery-reveal.js';
import { createPullJoystick, joystickRadius, measurePull, shotFromPull, pullColor } from './pull-joystick.js';
import { journeyTiming, journeyPulse } from './journey-presentation.js';
import { initializeAchievementRevision } from './save.js';

let storage;
try { storage = window.localStorage; } catch {}
initializeAchievementRevision(storage);
let progressionUi;
let discoveryReveal;
const legacyDiscoveries=loadDiscoveries(storage);
const tierDiscoveries=loadTierDiscoveries(storage,legacyDiscoveries);
saveTierDiscoveries(storage,tierDiscoveries);
const progression = new PlayerProgression(storage, reward => {
  progressionUi?.reward(reward);
  if (progressionUi && game.shotCount) audio.queueReward(progressionUi.noticeBatch);
});
const game = new PoolGame({
  table:'classic',
  discovered: legacyDiscoveries,
  tierDiscovered: tierDiscoveries,
  onDiscover: discoveries => saveDiscoveries(storage,discoveries),
  onTierDiscover: (discoveries,entries,afterUltimate) => {
    saveTierDiscoveries(storage,discoveries);
    progression.record({type:'tier-discovery',discoveries});
    discoveryReveal?.enqueue(entries,afterUltimate);
  },
  onProgress:event=>progression.record(event),
});
const score = document.querySelector('#score');
const odometer = createScoreOdometer(document.querySelector('#score-reels'));
const nextBall = document.querySelector('#next-ball');
const secondNextBall=document.querySelector('#second-next-ball');
const swapButton=document.querySelector('#swap-next');
const journeyBanner=document.querySelector('#journey-banner');
let journeyAnimation=null;
const tracker = document.querySelector('#tracker');
const status = document.querySelector('#status');
const powerFill = document.querySelector('#power-fill');
const gameOver = document.querySelector('#game-over');
const restart = document.querySelector('#restart');
const soundToggle = document.querySelector('#sound-toggle');
const host = document.querySelector('#canvas-host');
const view = new PoolView(host,getArena(game.tableId));
const joystick = createPullJoystick();
game.onVisualCushion = ball => view.noteCushion(ball);
const audio = new MergeAudio();
view.onPressure = (kind, charge) => audio.playPressure(kind, charge);
view.onSteam = state => audio.updateSteam(state);
view.onReaction = kind => audio.playReaction(kind);
view.onWaveHit = strength => audio.playWaveHit(strength);
const trackerCells = roster.map(entry => {
  const cell = document.createElement('div');
  cell.className = 'tracker-cell';
  cell.style.setProperty('--tier-weight',trackerWeight(entry.value));
  cell.style.setProperty('--discovery-color',entry.color);
  cell.style.setProperty('--discovery-light',entry.light);
  const canvas = document.createElement('canvas');
  canvas.setAttribute('role', 'img');
  const lock=document.createElement('span');lock.className='tracker-lock';lock.setAttribute('aria-hidden','true');
  lock.innerHTML='<svg viewBox="0 0 16 18" fill="none"><path d="M4.6 8V5a3.4 3.4 0 0 1 6.8 0v3" stroke="#39214d" stroke-width="4" stroke-linecap="round"/><path d="M4.6 8V5a3.4 3.4 0 0 1 6.8 0v3" stroke="#fff1b7" stroke-width="1.9" stroke-linecap="round"/><rect x="1.9" y="7.2" width="12.2" height="9.4" rx="2.3" fill="#ffdc80" stroke="#39214d" stroke-width="1.6"/><path d="M8 10.1v3" stroke="#39214d" stroke-width="1.9" stroke-linecap="round"/></svg>';
  const burst=document.createElement('span');burst.className='discovery-burst';burst.setAttribute('aria-hidden','true');
  const mark=document.createElement('span');mark.className='discovery-mark';mark.setAttribute('aria-hidden','true');
  cell.append(canvas,lock,burst,mark);
  tracker.append(cell);
  return { entry, cell, canvas, mark };
});

const discoveryLive=document.createElement('span');
discoveryLive.className='visually-hidden';discoveryLive.setAttribute('role','status');discoveryLive.setAttribute('aria-live','polite');
tracker.after(discoveryLive);
discoveryReveal=createDiscoveryReveal(trackerCells,discoveryLive,()=>{if(game.shotCount)audio.queueDiscovery();});
let drag = null;
let aim = null;
let lastPhase;
let lossVisible=false;
let lastSpawnWarning;
let lastStyleMessage;
let lastScore;
let lastNext;
let lastSecond;
let lastPortraitStage;
let lastNextScale;
let lastDiscoveryCount = -1;
let mergeChain = 0;
progressionUi = new ProgressionUI(progression,{
  canOpen:()=>game.phase!=='transition'&&!(game.phase==='gameover'&&!view.loss.complete),
  onOpen:()=>{clearDrag();audio.stop();audio.playMenu('open');},
  onMenu:kind=>audio.playMenu(kind),
});
progression.record({type:'discovery',count:game.discovered.size});
progression.record({type:'tier-discovery',discoveries:game.tierDiscovered});

function styleMessage() {
  const { shot, charge } = game;
  if (game.phase === 'gameover'||game.phase==='transition') return '';
  if (shot?.discharged) return 'Wild match! ×2 shot · ×1.4 next';
  if (game.wildBall) return 'Wild Blob · Match anyone but Quasar!';
  if (charge === fullCharge) return 'Wild Blob ready next · ×2';
  return '';
}

function syncHud(candidate = game.launchCandidate()) {
  view.setEvolutionScale(game.ultimateRadiusTarget);
  view.canvas.classList.toggle('moving', !candidate);
  if (game.score !== lastScore) {
    score.value = String(game.score);
    // Keep long scores on one line without shrinking the wordmark or sticker.
    odometer.set(game.score);
    if (game.score > lastScore) audio.playScore(odometer.model);
    lastScore = game.score;
  }

  const portraitStage=game.ultimateCount,portraitStageChanged=portraitStage!==lastPortraitStage;
  if (game.nextValue !== lastNext||portraitStageChanged) {
    drawBlobIcon(nextBall, game.nextValue, { sticker: true,stage:portraitStage });
    nextBall.setAttribute('aria-label', `Next creature: ${evolution(game.nextValue).name}`);
    lastNext = game.nextValue;
    syncNextSize();
  } else if(game.radiusScale!==lastNextScale)syncNextSize();

  if(game.secondNextValue!==lastSecond||portraitStageChanged){
    drawBlobIcon(secondNextBall,game.secondNextValue,{sticker:true,stage:portraitStage});
    secondNextBall.setAttribute('aria-label',`Second upcoming creature: ${evolution(game.secondNextValue).name}`);
    lastSecond=game.secondNextValue;
  }
  const queueLabel=`Swap upcoming creatures. First ${evolution(game.nextValue).name}, second ${evolution(game.secondNextValue).name}`;
  if(swapButton.getAttribute('aria-label')!==queueLabel)swapButton.setAttribute('aria-label',queueLabel);
  const swapDisabled=game.phase==='transition'||game.phase==='gameover';
  if(swapButton.disabled!==swapDisabled)swapButton.disabled=swapDisabled;

  if (game.discovered.size !== lastDiscoveryCount||portraitStageChanged) {
    tracker.style.setProperty('--progress', `${100 * game.discovered.size / roster.length}%`);
    for (const item of trackerCells) {
      const {entry,cell,canvas}=item;
      const revealed = game.discovered.has(entry.value);
      if(item.revealed===revealed&&(!revealed||!portraitStageChanged)) continue;
      item.revealed=revealed;
      cell.classList.toggle('discovered', revealed);
      canvas.setAttribute('aria-label', revealed ? entry.name : 'Undiscovered creature, locked');
      // Locked slots use the same body art with a presentation-only gray tint.
      drawBlobIcon(canvas, entry.value, { stage:revealed?portraitStage:0 });
    }
    lastDiscoveryCount = game.discovered.size;
  }
  lastPortraitStage=portraitStage;

  const draining=game.phase==='gameover'&&!view.loss.complete;
  // The model has already confirmed loss. Keep the final score authoritative
  // while input and menu focus wait for the last visible drop.
  const showLoss=game.phase==='gameover'&&view.loss.complete;
  if(draining&&drag)clearDrag();
  const blockedControls=draining||game.phase==='transition';
  if(blockedControls!==syncHud.blockedControls) {
    syncHud.blockedControls=blockedControls;
    progressionUi.bookButton.disabled=blockedControls;
    if(draining&&!progressionUi.noticeBatch?.completed)progressionUi.beginShot();
  }
  if(showLoss!==lossVisible) {
    lossVisible=showLoss;
    gameOver.hidden=!showLoss;
    if(showLoss){renderRunReport(gameOver,game);restart.focus();audio.playLossPanel();}
  }
  const warning = game.spawnWarning && game.phase !== 'gameover';
  const message = styleMessage();
  if (game.phase !== lastPhase || warning !== lastSpawnWarning || message !== lastStyleMessage || Boolean(candidate) !== syncHud.lastCandidate || draining!==syncHud.wasDraining) {
    syncHud.lastCandidate = Boolean(candidate);
    syncHud.wasDraining=draining;
    status.textContent = game.phase === 'gameover' ? (draining?'The circle is swallowing everything…':'Shooting circle blocked') :
      game.phase==='transition' ? 'On to the next board!' : message || (candidate?.ghost ? (warning ? 'Shoot now - keep circle clear' : 'Shoot while blobs roll!') :
      warning ? 'Keep the shooting circle clear!' : game.phase === 'moving' ? 'Blobs rolling...' : 'Drag back, release - Keep circle clear');
    lastStyleMessage = message;
    status.classList.toggle('spawn-warning', warning);
    lastPhase = game.phase;
    lastSpawnWarning = warning;
  }
}

function syncNextSize() {
  if(!view.viewWidth||!view.viewHeight) return;
  const size=nextPortraitSize(view.levelCamera,view.viewWidth,view.viewHeight,game.nextValue,game.settings,game.radiusScale);
  nextBall.style.setProperty('--next-width',`${size.canvasWidth}px`);
  nextBall.style.setProperty('--next-height',`${size.canvasHeight}px`);
  nextBall.style.setProperty('--next-padding-bottom',`${size.bottomPadding}px`);
  lastNextScale=game.radiusScale;
}

function updateShotAim(candidate, force=false) {
  if (!drag) return;
  const prior = drag.candidate;
  drag.candidate = candidate;
  if (!candidate || !drag.pull?.power) { aim = null; return; }
  if (force || !aim || prior?.x !== candidate.x || prior?.z !== candidate.z || prior?.value!==candidate.value || prior?.radius!==candidate.radius) {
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

function swapUpcoming() {
  if(game.swapNext()){updateShotAim(game.launchCandidate(),true);syncHud();}
}
let suppressTouchSwap=false;
swapButton.addEventListener('pointerdown',()=>{suppressTouchSwap=false;});
swapButton.addEventListener('click',event=>{
  if(suppressTouchSwap){suppressTouchSwap=false;return;}
  if(event.button===0)swapUpcoming();
});
function swapContextMenu(event) {
  event.preventDefault();
  if(event.pointerType==='touch'){
    if(event.currentTarget===swapButton)suppressTouchSwap=true;
    return;
  }
  if(event.button===2)swapUpcoming();
}
view.canvas.addEventListener('contextmenu',swapContextMenu);
swapButton.addEventListener('contextmenu',swapContextMenu);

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
  if (drag?.id !== event.pointerId || event.pointerType==='mouse'&&event.button!==0) return;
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
  clearJourneyVisual();
  clearDrag();
  audio.stop();
  audio.playAgain();
  view.clear();
  mergeChain = 0;
  progressionUi.beginShot();
  discoveryReveal.clear();game.reset();view.setTable(getArena(game.tableId));progressionUi.sync();
  syncHud();
});

function clearJourneyVisual() {
  journeyAnimation=null;view.journeyVisual=null;journeyBanner.hidden=true;view.clearJourneyLight();
}
function beginJourneyVisual(journey) {
  clearDrag();progressionUi.beginShot();
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  clearJourneyVisual();
  journeyAnimation={journey,age:0,timing:journeyTiming(reduced),reduced};
  journeyBanner.hidden=false;
  document.querySelector('#journey-stage').textContent=`Stage ${journey.boardsReached}`;
  const name=document.querySelector('#journey-name');
  name.textContent=journey.name;
  name.style.fontSize=`${Math.min(11,120/journey.name.length)}em`;
  document.querySelector('#journey-carry').textContent='Fresh board';
  if(!reduced)audio.playJourney('lift');
  return true;
}
game.onJourney=beginJourneyVisual;
function showJourneyPulse(pulse,reduced=false) {
  journeyBanner.style.setProperty('--journey-title-opacity',pulse.title);
  journeyBanner.style.setProperty('--journey-title-scale',reduced?1:pulse.titleScale);
}
function advanceJourney(dt) {
  const animation=journeyAnimation;if(!animation)return;
  const {journey,timing,reduced}=animation,{swapAt,duration}=timing;
  animation.age=Math.min(duration,animation.age+Math.max(0,dt));
  const {age}=animation;
  if(age>=swapAt&&!journey.committed) {
    view.clear({preserveSingularity:true});game.commitJourney();view.setTable(journey.arena);
    view.styleShown=game.charge;view.previousPressure=game.charge;
    if(!reduced){view.celebrateJourneyRim();audio.playJourney('reveal');}
    progressionUi.sync();syncNextSize();
  }
  const pulse=journeyPulse(age,timing);
  if(reduced)pulse.title=1;
  view.journeyVisual={journey,arriving:journey.committed,age,timing,pulse,reduced};
  showJourneyPulse(pulse,reduced);
  if(age>=duration){game.finishJourney();clearJourneyVisual();view.singularity.clear();}
}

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

  if(game.phase==='transition')advanceJourney(elapsed);
  const candidate = game.launchCandidate();
  // A held flow gesture survives settlement or a temporary blocked position.
  // Reproject only if its actual launch candidate changes, with the same pull.
  updateShotAim(candidate);
  syncHud(candidate);
  discoveryReveal.advance(elapsed);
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
  audio.updateVortex(view.loss, view.zoneWarning, elapsed);
  audio.updateRewards(mergeEvents, game.ultimateTip, game.settings.ultimateTipDuration);
  audio.updateGrowth(game);
  audio.updateShooter(candidate, game.shotCount, game.phase === 'ready' && !!game.wildBall);
  audio.updateTransfer(view.transfer.clock);
  requestAnimationFrame(animate);
}

syncHud();
syncSoundToggle();
requestAnimationFrame(animate);
