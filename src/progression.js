import { arenas, getArena } from './arenas.js';

export const levelThresholds = Object.freeze([0,50,125,225,325,450,575,725,875,1050,1225,1425,1625,1850,2075,2325,2600,2900,3200,3500]);
export const progressionKey = 'blobquake-player-xp-v1';
export const playerLevel = xp => levelThresholds.findLastIndex(threshold => xp >= threshold) + 1;

const achievements = [];
function family(category, stat, names, targets, rewards, description) {
  names.forEach((name, i) => achievements.push({id:`${stat}-${targets[i]}`, category, stat, name, target:targets[i], xp:rewards[i], description:description(targets[i])}));
}
const triple = (category, stat, names, targets, rewards, description) => family(category,stat,names.split('/'),targets,rewards,description);
triple('Evolution','merges','First Contact/Sticky Business/Merge Machine',[1,100,1000],[25,75,150],n=>`Make ${n} ${n===1?'merge':'merges'} across all runs.`);
triple('Evolution','discovered','Meet the Family/Growing Collection/Complete Collection',[3,7,11],[25,75,200],n=>`Discover ${n} evolutions.`);
triple('Evolution','distinct',"Small Gathering/Family Reunion/Everybody's Here",[4,6,8],[50,100,150],n=>`Have ${n} different evolutions on the table at once.`);
triple('Precision','bankMerges','Bank Shot/Pool Shark/Geometry Expert',[1,25,100],[25,75,150],n=>`Make ${n} merges following a cushion bank.`);
triple('Precision','deflectionMerges','Lucky Bounce/Trick Shot/Trick Shot Master',[1,20,75],[50,75,150],n=>`Make ${n} merges following a blob deflection.`);
triple('Precision','bankDepth','Double Bank/Triple Bank/Calculated Chaos',[2,3,4],[50,100,150],n=>`Bank off ${n} cushions before a merge.`);
triple('Destruction','waves','Little Tremor/Shaky Ground/Seismic Activity',[1,50,250],[25,75,150],n=>`Trigger ${n} physical shockwaves.`);
triple('Destruction','wavePush','Make Some Room/Crowd Control/Everybody Move!',[3,6,10],[50,75,150],n=>`Push ${n} blobs with one shockwave.`);
triple('Destruction','waveMerges','Aftershock/Domino Effect/Force of Nature',[1,10,50],[50,100,150],n=>`Cause ${n} merges using shockwaves.`);
triple('Combos','shotMerges','Double Trouble/Triple Threat/Absolute Mayhem',[2,3,5],[50,100,200],n=>`Make ${n} merges in one shot.`);
triple('Combos','streak','On a Roll/Unstoppable/Flawless',[3,5,8],[50,100,200],n=>`Merge in ${n} consecutive shots.`);
triple('Combos','shotWaves','Double Boom/Chain Reaction/Blobpocalypse',[2,3,4],[50,100,200],n=>`Trigger ${n} shockwaves in one shot.`);
triple('Mastery','highScore','Getting Started/High Roller/Blob Legend',[500,5000,25000],[25,75,150],n=>`Score ${n.toLocaleString('en-US')} in one run.`);
triple('Mastery','totalScore','Dedicated/Obsessed/Millionaire',[10000,100000,1000000],[50,100,200],n=>`Score ${n.toLocaleString('en-US')} points across all runs.`);
triple('Mastery','escapes','Close Call/Escape Artist/Against All Odds',[1,10,50],[25,75,150],n=>n===1?'Clear a threatened launch circle in a single shot.':`Clear a threatened launch circle in a single shot ${n} separate times.`);

function single(category, stat, name, target, xp, description, hint) {
  achievements.push({id:`${stat}-${target}`,category,stat,name,target,xp,description,hint});
}
const explorer = (stat,name,target,xp,description) => single('Table Explorer',stat,name,target,xp,description);
explorer('classicScore','The Original',1000,50,'Score 1,000 on Classic in one run.');
explorer('crystalBanks','Crystal Clear',5,75,'Make five bank merges in a Crystal run.');
explorer('capsuleCombo','Capsule Commander',3,75,'Make three merges in one shot on Capsule.');
explorer('hourglassHalves','Through the Hourglass',2,100,'Trigger a wave in each half during one Hourglass run.');
explorer('butterflyWave','Butterfly Effect',1,100,'Cause a wave-induced merge on Butterfly.');
explorer('volcanoWaves','Eruption',10,125,'Trigger ten waves in a Volcano run.');
explorer('pinballHits','Pinball Wizard',3,125,'Merge after three bumper hits on Pinball.');
explorer('infinityScore','To Infinity',10000,150,'Score 10,000 on Infinity in one run.');
explorer('worldTour','World Tour',8,100,'Score 1,000 in one run on every table.');
const secret = (stat,name,target,xp,description,hint) => single('Secrets',stat,name,target,xp,description,hint);
secret('gentleWave','Gentle Giant',1,50,'Trigger a physical wave with less than 10% shot power.','Sometimes a whisper shakes the world.');
secret('independentPairs','Split Decision',2,75,'Merge two independent pairs in one shot.','Two families, one moment.');
secret('panicWave','Panic Button',1,100,'Trigger a wave inside a threatened launch circle.','The danger zone has its own surprise.');
secret('bigThree','The Big Three',1,125,'Have the final three evolutions on the table together.','Three giants walk into the lab.');
secret('runUltimates','Déjà Boom',2,200,'Trigger two Ultimate Blobquakes in one run.','Lightning can strike twice.');
secret('ultimate','BLOB. BLOB. BOOM!',1,150,'Trigger your first Ultimate Blobquake.','The loudest little secret.');
export { achievements };

const byId = new Map(achievements.map(a=>[a.id,a]));
const statKeys = new Set(achievements.map(a=>a.stat));
const validNumber = n => Number.isSafeInteger(n) && n >= 0;

export class PlayerProgression {
  constructor(storage, onReward = () => {}) {
    this.storage = storage;
    this.onReward = onReward;
    let saved;
    try { saved = JSON.parse(storage?.getItem(progressionKey) ?? '{}'); } catch {}
    this.stats = Object.fromEntries([...statKeys].map(key=>[key,validNumber(saved?.stats?.[key])?saved.stats[key]:0]));
    this.earned = new Set(Array.isArray(saved?.earned)?saved.earned.filter(id=>byId.has(id)):[]);
    this.tableScores = Object.fromEntries(arenas.map(a=>[a.id,validNumber(saved?.tableScores?.[a.id])?saved.tableScores[a.id]:0]));
    this.selectedTable = this.isUnlocked(saved?.selectedTable) ? saved.selectedTable : 'classic';
    this.startRun(this.selectedTable);
  }

  get xp() { return [...this.earned].reduce((sum,id)=>sum+byId.get(id).xp,0); }
  get level() { return playerLevel(this.xp); }
  get nextLevel() { return levelThresholds[this.level] ?? null; }
  isUnlocked(id) { return arenas.some(a=>a.id===id && a.level<=this.level); }
  select(id) {
    if (!this.isUnlocked(id)) return false;
    this.selectedTable=id; this.save(); return true;
  }
  save() {
    const snapshot=JSON.stringify({version:1,stats:this.stats,earned:[...this.earned],tableScores:this.tableScores,selectedTable:this.selectedTable});
    if(snapshot===this.savedSnapshot) return;
    try { this.storage?.setItem(progressionKey,snapshot);this.savedSnapshot=snapshot; } catch {}
  }
  startRun(id) { this.run={table:getArena(id).id,banks:0,waves:0,halves:new Set(),ultimates:0,streak:0}; }
  max(stat,value) { this.stats[stat]=Math.max(this.stats[stat],value); }
  gain(stat,value=1) { this.stats[stat]=Math.min(Number.MAX_SAFE_INTEGER,this.stats[stat]+value); }
  progress(achievement) { return Math.min(achievement.target,this.stats[achievement.stat] ?? 0); }

  record(event) {
    const table=this.run.table;
    if(event.type==='run') { this.startRun(event.table); return; }
    const fromLevel=this.level;
    if(event.type==='discovery') this.max('discovered',event.count);
    if(event.type==='board') {
      this.max('distinct',event.values.length);
      if([512,1024,2048].every(value=>event.values.includes(value))) this.max('bigThree',1);
    }
    if(event.type==='merge') {
      this.gain('merges'); this.gain('totalScore',event.award ?? event.value); this.max('highScore',event.score);
      this.tableScores[table]=Math.max(this.tableScores[table],event.score);
      this.max('worldTour',Object.values(this.tableScores).filter(score=>score>=1000).length);
      this.max('shotMerges',event.shotMerges); this.max('independentPairs',event.independentPairs);
      if(event.cushions>0) { this.gain('bankMerges'); this.max('bankDepth',event.cushions); this.run.banks++; }
      if(event.deflected) this.gain('deflectionMerges');
      if(event.waveInduced) this.gain('waveMerges');
      if(event.ultimate) { this.max('ultimate',1); this.max('runUltimates',++this.run.ultimates); }
      if(table==='classic') this.max('classicScore',event.score);
      if(table==='crystal') this.max('crystalBanks',this.run.banks);
      if(table==='capsule') this.max('capsuleCombo',event.shotMerges);
      if(table==='butterfly' && event.waveInduced) this.max('butterflyWave',1);
      if(table==='pinball') this.max('pinballHits',event.bumpers);
      if(table==='infinity') this.max('infinityScore',event.score);
    }
    if(event.type==='wave-start' || event.type==='merge' && event.wave) {
      this.gain('waves'); this.run.waves++; this.max('shotWaves',event.shotWaves);
      if(event.power<.1) this.max('gentleWave',1);
      if(event.panicWave) this.max('panicWave',1);
      if(event.z!==0) this.run.halves.add(Math.sign(event.z));
      if(table==='hourglass') this.max('hourglassHalves',this.run.halves.size);
      if(table==='volcano') this.max('volcanoWaves',this.run.waves);
    }
    if(event.type==='wave-end') this.max('wavePush',event.pushed);
    if(event.type==='shot-end') {
      this.run.streak=event.merges?this.run.streak+1:0; this.max('streak',this.run.streak);
      if(event.escaped) this.gain('escapes');
    }
    const unlocked=[];
    for (const a of achievements) if(!this.earned.has(a.id) && this.stats[a.stat]>=a.target) {
      this.earned.add(a.id); unlocked.push(a);
    }
    this.save();
    if(unlocked.length) this.onReward({achievements:unlocked,fromLevel,level:this.level,tables:arenas.filter(a=>a.level>fromLevel&&a.level<=this.level)});
  }
}
