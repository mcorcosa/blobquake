import { arenas, getArena } from './arenas.js';
import { parseTierDiscovery } from './roster.js';
import { gradeRun } from './run-report.js';
import { progressionKey } from './save.js';

export { progressionKey };
export const levelThresholds = Object.freeze([0,150,300,450,600,800,1000,1200,1400,1600,1800,2000,2200,2400,2600,2800,3000,3200,3400,3600]);
export const playerLevel = xp => levelThresholds.findLastIndex(threshold => xp >= threshold) + 1;

export const achievements = [];
const fmt = n => n.toLocaleString('en-US');
function single(category,stat,name,target,xp,description,boardId) {
  achievements.push({id:`${stat}-${target}`,category,stat,name,target,xp,description,boardId});
}
function family(category,stat,name,targets,rewards,description) {
  targets.forEach((target,i)=>single(category,stat,name,target,rewards[i],description(target)));
}
const journeyRewards=[20,30,40,50,60,80,100,120];
const destinations=[...arenas.slice(1).map(a=>a.name),'Classic II'];
destinations.forEach((name,i)=>single('Journey','stageReached',name,i+2,journeyRewards[i],`Reach stage ${i+2} in one run`));

const reports = [
  ['sStyle','S Style',[1,5,20,50],[40,70,120,200],'0.75 feats/shot (10-shot min.)'],
  ['sScore','S Score',[1,10],[30,90],'200,000 points'],
  ['sEvolutions','S Evolutions',[1,10],[20,70],'70 exact-tier variants'],
  ['sOverall','S Overall',[1,5,20],[80,150,250],'Overall S rating'],
];
for(const [stat,name,targets,rewards,threshold] of reports) {
  family('Report cards',stat,name,targets,rewards,n=>`${n} completed ${n===1?'run':'runs'} · ${threshold}`);
}
single('Report cards','sAll','Perfect report',1,150,'S in all four categories in one completed run');

family('Discovery','discovered','Species collection',[4,8,10],[5,15,25],n=>`Discover ${n} distinct species`);
family('Discovery','higherVariants','Higher-tier collection',[1,10,25,50,75],[10,25,50,100,175],n=>`Discover ${n} unique tier 2+ ${n===1?'variant':'variants'}`);
for(const [tier,xp] of [[2,50],[3,75],[5,125],[8,200]]) {
  single('Discovery',`completeTier${tier}`,`Tier ${tier} collection`,11,xp,`Discover all 11 species at exactly tier ${tier}`);
}

export const boardScoreGoals = Object.freeze([10000,50000]);
const scoreRewards=[[10,40],[15,50],[20,60],[25,70],[30,80],[35,90],[40,100],[45,110]];
const specials=[
  ['classicEscapes','Classic close calls',3,15,'Clear the endangered circle 3 times in one run'],
  ['crystalBanks','Crystal clear',5,25,'Make 5 bank merges in one run'],
  ['capsuleCombo','Capsule combo',4,35,'Make 4 merges in one shot'],
  ['hourglassHalves','Hourglass halves',2,45,'Trigger a wave in each half in one run'],
  ['butterflyWave','Butterfly effect',1,55,'Cause a wave-induced merge'],
  ['volcanoWaves','Volcano eruption',10,65,'Trigger 10 waves in one run'],
  ['pinballHits','Pinball wizard',3,75,'Hit 3 bumpers before a merge'],
  ['infinityJokers','Infinity Jokers',3,85,'Make 3 Joker matches in one run'],
];
for(const [i,board] of arenas.entries()) {
  for(const [j,target] of boardScoreGoals.entries()) {
    achievements.push({id:`tableScore-${board.id}-${target}`,category:'Board scores and specials',boardId:board.id,
      name:`${board.name} ${fmt(target)}`,target,xp:scoreRewards[i][j],description:`Score ${fmt(target)} on ${board.name} in one run`});
  }
  single('Board scores and specials',...specials[i],board.id);
}

family('Trick shots','shotMerges','Merge combo',[2,4,6,8],[5,20,50,90],n=>`${n} merges in one shot`);
family('Trick shots','bankDepth','Rail master',[1,2,3],[5,15,35],n=>`${n} ${n===1?'rail':'rails'} before a merge`);
family('Trick shots','shotWaves','Wave combo',[2,3,5],[10,25,60],n=>`${n} waves in one shot`);
single('Trick shots','jokerQuasarMatch','Quasar rebound',1,35,'Rebound a Joker from Quasar into a successful match');
family('Trick shots','streak','Merge streak',[4,8,12],[10,35,75],n=>`${n} consecutive shots with merges`);

family('Career','merges','Career merges',[250,1000,5000,15000],[10,30,80,150],n=>`${fmt(n)} lifetime merges`);
family('Career','bankMerges','Career banks',[50,250,1000],[15,50,125],n=>`${fmt(n)} lifetime bank merges`);
family('Career','totalScore','Career score',[100000,1000000,5000000],[15,60,150],n=>`${fmt(n)} lifetime points`);

const byId=new Map(achievements.map(a=>[a.id,a]));
const statKeys=new Set([...achievements.filter(a=>a.stat).map(a=>a.stat),'highScore','waves']);
const validNumber=n=>Number.isSafeInteger(n)&&n>=0;

export class PlayerProgression {
  constructor(storage,onReward=()=>{}) {
    this.storage=storage;
    this.onReward=onReward;
    let saved;
    try { saved=JSON.parse(storage?.getItem(progressionKey)??'null'); } catch {}
    this.stats=Object.fromEntries([...statKeys].map(key=>[key,validNumber(saved?.stats?.[key])?saved.stats[key]:0]));
    this.earned=new Set(Array.isArray(saved?.earned)?saved.earned.filter(id=>byId.has(id)):[]);
    this.tableScores=Object.fromEntries(arenas.map(a=>[a.id,validNumber(saved?.tableScores?.[a.id])?saved.tableScores[a.id]:0]));
    this.startRun('classic');
  }

  get xp() { return [...this.earned].reduce((sum,id)=>sum+byId.get(id).xp,0); }
  get level() { return playerLevel(this.xp); }
  get nextLevel() { return levelThresholds[this.level]??null; }
  save() {
    const snapshot=JSON.stringify({version:3,stats:this.stats,earned:[...this.earned],tableScores:this.tableScores});
    if(snapshot===this.savedSnapshot)return;
    try {this.storage?.setItem(progressionKey,snapshot);this.savedSnapshot=snapshot;}catch {}
  }
  startRun(id) {
    this.run={table:getArena(id).id,streak:0,boards:new Map(),completed:false};
    this.max('stageReached',1);
  }
  max(stat,value) {if(validNumber(value))this.stats[stat]=Math.max(this.stats[stat],value);}
  gain(stat,value=1) {if(validNumber(value))this.stats[stat]=Math.min(Number.MAX_SAFE_INTEGER,this.stats[stat]+value);}
  progress(a) {return Math.min(a.target,a.stat?this.stats[a.stat]??0:this.tableScores[a.boardId]);}

  boardRecord() {
    const table=this.run.table;
    if(!this.run.boards.has(table))this.run.boards.set(table,{banks:0,waves:0,escapes:0,jokers:0,halves:new Set()});
    return this.run.boards.get(table);
  }

  recordDiscoveries(ids) {
    const species=new Set(),tiers=new Map();
    let higher=0;
    for(const id of new Set(ids??[])) {
      const entry=parseTierDiscovery(id);
      if(!entry)continue;
      species.add(entry.value);
      if(!entry.stage)continue;
      higher++;
      if(!tiers.has(entry.stage))tiers.set(entry.stage,new Set());
      tiers.get(entry.stage).add(entry.value);
    }
    this.max('discovered',species.size);
    this.max('higherVariants',higher);
    for(const tier of [2,3,5,8])this.max(`completeTier${tier}`,tiers.get(tier-1)?.size??0);
  }

  recordReport(event) {
    const report=gradeRun(event);
    for(const [category,stat] of [['style','sStyle'],['score','sScore'],['evolution','sEvolutions'],['overall','sOverall']]) {
      if(report[category]==='S')this.gain(stat);
    }
    if(['style','score','evolution','board'].every(category=>report[category]==='S'))this.max('sAll',1);
  }

  recordMerge(event) {
    const table=this.run.table,board=this.boardRecord();
    this.gain('merges');this.gain('totalScore',event.award??event.value);this.max('highScore',event.score);
    const boardScore=event.boardScore??event.score;
    if(validNumber(boardScore))this.tableScores[table]=Math.max(this.tableScores[table],boardScore);
    this.max('shotMerges',event.shotMerges);
    if(event.cushions>0) {
      this.gain('bankMerges');this.max('bankDepth',event.cushions);board.banks++;
      if(table==='crystal')this.max('crystalBanks',board.banks);
    }
    if(event.wave) {
      this.gain('waves');board.waves++;this.max('shotWaves',event.shotWaves);
      if(event.z!==0&&Number.isFinite(event.z))board.halves.add(Math.sign(event.z));
      if(table==='hourglass')this.max('hourglassHalves',board.halves.size);
      if(table==='volcano')this.max('volcanoWaves',board.waves);
    }
    if(table==='capsule')this.max('capsuleCombo',event.shotMerges);
    if(table==='butterfly'&&event.waveInduced)this.max('butterflyWave',1);
    if(table==='pinball')this.max('pinballHits',event.bumpers);
    if(table==='infinity'&&event.jokerMatch)this.max('infinityJokers',++board.jokers);
    if(event.jokerQuasarMatch)this.max('jokerQuasarMatch',1);
  }

  record(event) {
    if(event.type==='run'){this.startRun(event.table);return;}
    if(this.run.completed)return;
    const fromLevel=this.level;
    switch(event.type) {
      case 'journey':
        this.run.table=getArena(event.table).id;
        this.max('stageReached',event.boardsReached);
        break;
      case 'run-end':
        this.run.completed=true;
        this.recordReport(event);
        break;
      case 'discovery':
        this.max('discovered',event.count);
        break;
      case 'tier-discovery':
        this.recordDiscoveries(event.discoveries);
        break;
      case 'merge':
        this.recordMerge(event);
        break;
      case 'shot-end':
        this.run.streak=event.merges?this.run.streak+1:0;
        this.max('streak',this.run.streak);
        if(this.run.table==='classic'&&event.escaped)this.max('classicEscapes',++this.boardRecord().escapes);
        break;
      default:return;
    }
    const unlocked=[];
    for(const a of achievements)if(!this.earned.has(a.id)&&this.progress(a)>=a.target) {
      this.earned.add(a.id);unlocked.push(a);
    }
    this.save();
    if(unlocked.length)this.onReward({achievements:unlocked,fromLevel,level:this.level,completed:event.type==='run-end'});
  }
}
