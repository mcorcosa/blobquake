import {drawBlobIcon} from './blobs.js';
import {evolution,parseTierDiscovery} from './roster.js';
import {getArena} from './arenas.js';

const letters=['D','C','B','A','S'];
const styleThresholds=[.15,.35,.55,.75];
const scoreThresholds=[5000,25000,100000,200000];
const evolutionThresholds=[5,11,40,70];
const boardThresholds=[2,3,6,8];
const gradeIndex=(value,thresholds)=>thresholds.filter(limit=>value>=limit).length;

export function gradeRun({score,shotCount,runBanks,runChainBonuses,runTierDiscovered,ultimateCount=0,boardsReached=1}) {
  const evolutions=runTierDiscovered?.size??0;
  const tier=ultimateCount+1;
  const feats=runBanks+runChainBonuses;
  const rate=feats/Math.max(10,shotCount);
  const style=gradeIndex(rate,styleThresholds);
  const points=gradeIndex(score,scoreThresholds);
  const collection=gradeIndex(evolutions,evolutionThresholds);
  const boards=gradeIndex(boardsReached,boardThresholds);
  // The next board tier is earned through the run itself. Early boards can
  // award up to C; later boards make B, A and S available without raising a grade.
  const boardCeiling=Math.max(1,boards);
  const weighted=2*style+points+collection+boards;
  const overall=Math.min(boardCeiling,style===4?4:3,Math.round(weighted/5));
  const center=[1,5,10,15,19][overall];
  const modifier=weighted<center?'−':weighted>center?'+':'';
  return {overall:letters[overall],overallLabel:letters[overall]+modifier,style:letters[style],score:letters[points],evolution:letters[collection],board:letters[boards],evolutions,tier,boardsReached,feats,rate};
}

const messages={D:'Nice start! Try a bank.',C:'Keep chaining!',B:'Nicely played!',A:'Jelly mastery!',S:'Legendary quake!'};

export function renderRunReport(container,game) {
  const report=gradeRun(game);
  const find=id=>container.querySelector(`#${id}`);
  const setGrade=(id,grade,name)=>{
    const badge=find(id);badge.dataset.grade=grade;badge.textContent=grade;
    badge.setAttribute('aria-label',`${name} grade ${grade}`);
  };
  const medal=find('overall-medal');medal.dataset.grade=report.overall;
  const modifier=report.overallLabel.slice(1);
  const spokenModifier=modifier==='+'?' plus':modifier==='−'?' minus':'';
  medal.setAttribute('aria-label',`Overall grade ${report.overall}${spokenModifier}`);
  const overallGrade=find('overall-grade');
  overallGrade.textContent=report.overall;
  if(modifier) {
    const sign=document.createElement('span');
    sign.className='grade-modifier';sign.textContent=modifier;
    overallGrade.append(sign);
  }
  find('grade-message').textContent=messages[report.overall];
  setGrade('style-grade',report.style,'Style');
  setGrade('score-grade',report.score,'Score');
  setGrade('evolution-grade',report.evolution,'Evolution');
  setGrade('board-grade',report.board,'Board reached');
  const bank=game.runBanks,chain=game.runChainBonuses;
  find('style-feats').textContent=`${bank} ${bank===1?'bank':'banks'} · ${chain} chain ${chain===1?'bonus':'bonuses'}`;
  find('style-rate').textContent=`${report.feats} ${report.feats===1?'feat':'feats'} / ${game.shotCount} ${game.shotCount===1?'shot':'shots'}${game.shotCount<10?' · 10-shot min.':''}`;
  const score=find('final-score');score.textContent=String(game.score);score.style.setProperty('--score-digits',score.textContent.length);
  find('run-evolutions').textContent=`${report.evolutions} unique · Tier ${report.tier}`;
  const arena=getArena(game.tableId);
  const boardName=game.boardName??arena.name;
  find('run-board').textContent=`${boardName} · Stage ${report.boardsReached}`;
  const shape=find('report-board-shape');
  shape.querySelector('path').setAttribute('d',arena.outline.map((p,i)=>`${i?'L':'M'}${p.x},${p.z}`).join(' ')+'Z');
  shape.setAttribute('aria-label',`Board reached: ${boardName}`);
  const obstacles=arena.obstacles.map(o=>{
    const circle=document.createElementNS('http://www.w3.org/2000/svg','circle');
    circle.setAttribute('cx',o.x);circle.setAttribute('cy',o.z);circle.setAttribute('r',o.radius);
    circle.setAttribute('fill',o.kind==='crater'?'#ff8b21':'#d6fa4a');return circle;
  });
  shape.querySelector('g').replaceChildren(...obstacles);
  let portraitStage=0;
  for(const id of game.runTierDiscovered??[]) {
    const encounter=parseTierDiscovery(id);
    if(encounter?.value===game.highest)portraitStage=Math.max(portraitStage,encounter.stage);
  }
  const portrait=find('report-highest');drawBlobIcon(portrait,game.highest,{sticker:false,stage:portraitStage});
  portrait.setAttribute('aria-label',`Highest evolution: ${evolution(game.highest).name}, tier ${portraitStage+1}`);
  return report;
}
