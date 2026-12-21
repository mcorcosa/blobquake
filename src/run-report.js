import {drawBlobIcon} from './blobs.js';
import {evolution} from './roster.js';
import {getArena} from './arenas.js';

const letters=['D','C','B','A','S'];
const styleThresholds=[.05,.15,.30,.50];
const scoreThresholds=[500,2500,10000,50000];
const evolutionThresholds=[3,5,8,11];
const boardThresholds=[2,3,5,8];
const gradeIndex=(value,thresholds)=>thresholds.filter(limit=>value>=limit).length;

export function gradeRun({score,highest,shotCount,runBanks,runChainBonuses,boardsReached=1}) {
  const evolutions=Math.max(1,Math.min(11,Math.log2(highest)));
  const feats=runBanks+runChainBonuses;
  const rate=feats/Math.max(10,shotCount);
  const style=gradeIndex(rate,styleThresholds);
  const points=gradeIndex(score,scoreThresholds);
  const collection=gradeIndex(evolutions,evolutionThresholds);
  const boards=gradeIndex(boardsReached,boardThresholds);
  const overall=Math.min(style===4?4:3,Math.round((2*style+points+collection+boards)/5));
  return {overall:letters[overall],style:letters[style],score:letters[points],evolution:letters[collection],board:letters[boards],evolutions,boardsReached,feats,rate};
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
  medal.setAttribute('aria-label',`Overall grade ${report.overall}`);
  find('overall-grade').textContent=report.overall;
  find('grade-message').textContent=messages[report.overall];
  setGrade('style-grade',report.style,'Style');
  setGrade('score-grade',report.score,'Score');
  setGrade('evolution-grade',report.evolution,'Evolution');
  setGrade('board-grade',report.board,'Board reached');
  const bank=game.runBanks,chain=game.runChainBonuses;
  find('style-feats').textContent=`${bank} ${bank===1?'bank':'banks'} · ${chain} chain ${chain===1?'bonus':'bonuses'}`;
  find('style-rate').textContent=`${report.feats} ${report.feats===1?'feat':'feats'} / ${game.shotCount} ${game.shotCount===1?'shot':'shots'}${game.shotCount<10?' · 10-shot min.':''}`;
  const score=find('final-score');score.textContent=String(game.score);score.style.setProperty('--score-digits',score.textContent.length);
  find('run-evolutions').textContent=`${report.evolutions} / 11 this run`;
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
  const portrait=find('report-highest');drawBlobIcon(portrait,game.highest,{sticker:false});
  portrait.setAttribute('aria-label',`Highest evolution: ${evolution(game.highest).name}`);
  return report;
}
