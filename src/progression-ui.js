import { arenas, getArena } from './arenas.js';
import { achievements, levelThresholds } from './progression.js';

const fmt = value => value.toLocaleString('en-US');
export function levelProgress(xp,level,next) {
  const previous=levelThresholds[level-1];
  return next===null?100:Math.max(0,Math.min(100,(xp-previous)/(next-previous)*100));
}
const element = (tag, className, text) => {
  const node=document.createElement(tag);
  if(className) node.className=className;
  if(text!==undefined) node.textContent=text;
  return node;
};
const button=(text,cls,action)=>{
  const node=element('button',cls,text);node.type='button';node.addEventListener('click',action);return node;
};
const iconPaths={close:'M6 6L18 18M18 6L6 18',right:'M9 5l7 7-7 7',back:'M15 5l-7 7 7 7',
  lock:'M6 10V7a6 6 0 1112 0v3M4 10h16v12H4zM12 15v2',check:'M4 12l5 5L20 6',
  board:'M6 3h12v18H6z M10 7h4M10 17h4',cup:'M6 3h12v6a6 6 0 01-12 0zM6 5H2q0 7 6 7m10-7h4q0 7-6 7M12 15v6m-5 0h10',
  bolt:'M14 2L3 14h8l-1 8 11-13h-8z',star:'M12 2l3 7 7 .5-5 5 1 7-6-3-6 3 1-7-5-5L9 9z',
  secret:'M7 8a5 5 0 119 3l-4 3v1m0 5h.01',bank:'M3 19L10 4l10 14m-7-1 7 1 1-7',
  wave:'M2 12h5l3-9 4 18 3-9h5',aim:'M21 12a9 9 0 11-18 0 9 9 0 1118 0M16 12a4 4 0 11-8 0 4 4 0 118 0',
  heart:'M12 21L3 12C-2 2 9 1 12 7c3-6 14-5 9 5z',info:'M12 3a9 9 0 100 18 9 9 0 000-18M12 11v6M12 7h.01',
  merge:'M9 5a5 5 0 100 10M15 5a5 5 0 110 10M8 16l4 4 4-4M12 11v9',
  collection:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  group:'M6 4a3 3 0 100 6 3 3 0 000-6M18 4a3 3 0 100 6 3 3 0 000-6M12 13a4 4 0 100 8 4 4 0 000-8'};
function icon(name,size=18) {
  const wrapper=element('span','progress-icon');wrapper.setAttribute('aria-hidden','true');
  wrapper.innerHTML=`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="${iconPaths[name]}"/></svg>`;
  return wrapper;
}
let sequence=0;
function medal(iconName,color) {
  const id=`medal-${sequence++}`,wrapper=element('span','progress-medal');wrapper.setAttribute('aria-hidden','true');
  wrapper.innerHTML=`<svg viewBox="0 0 58 64"><defs><linearGradient id="${id}" x2=".3" y2="1"><stop stop-color="white"/><stop offset=".25" stop-color="${color}"/><stop offset="1" stop-color="${color}" stop-opacity=".54"/></linearGradient></defs>
  <path d="M14 37L9 62l12-5 5 6 5-24 5 24 6-7 10 5-7-25" fill="#a168ff" stroke="#210c44" stroke-width="2"/>
  <path d="M28 2L48 7Q56 10 55 18L52 39Q50 46 29 55Q7 46 6 39L3 18Q2 10 10 7Z" stroke="#fff3ed" stroke-width="2" fill="url(#${id})"/>
  <circle cx="29" cy="26" r="18" fill="#201035" opacity=".81"/><path transform="translate(16 13)scale(1.09)" d="${iconPaths[iconName]}" stroke-width="2.8" stroke-linejoin="round" stroke-linecap="round" fill="none" stroke="${color}"/></svg>`;
  return wrapper;
}

// The approved miniature board artwork uses the real collision outline and
// bumpers rather than an invented table shape. Hero creatures are decorative.
function tablePreview(arena) {
  const id=`preview-${sequence++}`,pts=arena.outline.map(p=>`${p.x},${p.z}`).join(' ');
  const poly=(w,c,y=0)=>`<polygon points="${pts}" transform="translate(0 ${y})" fill="url(#${id}f)" stroke="${c}" stroke-width="${w}" stroke-linejoin="round"/>`;
  const wrapper=element('span','progress-board-map');wrapper.setAttribute('aria-hidden','true');
  wrapper.innerHTML=`<svg viewBox="-4.45 -7.5 8.9 15.45"><defs><linearGradient id="${id}r" x2="0" y2="1"><stop stop-color="#dfbaff"/><stop offset=".18" stop-color="#8541f0"/><stop offset=".65" stop-color="#ae7aff"/><stop offset="1" stop-color="#6940da"/></linearGradient><radialGradient id="${id}f"><stop stop-color="#108691"/><stop offset=".78" stop-color="#066676"/><stop offset="1" stop-color="#053a4b"/></radialGradient></defs>
  ${poly(.85,'#160d31',.49)}${poly(.77,'#3a2075',.25)}${poly(.61,`url(#${id}r)`)}${poly(.29,'#341d6a')}${poly(.13,'#b787ff')}
  <circle cy="${arena.spawnZ}" r="1.55" stroke="#e1ff66" stroke-width=".085" fill="#b9ff6c22"/>
  ${arena.obstacles.map(o=>`<circle cx="${o.x}" cy="${o.z}" r="${o.radius}" fill="${o.kind==='crater'?'#ff8b21':'#cdfd55'}" stroke="#b37eff" stroke-width=".19"/>`).join('')}</svg>`;
  return wrapper;
}
const styleFor={
  Journey:['board','#7cdafa'],'Report cards':['star','#ffc454'],Discovery:['collection','#ff8ccb'],
  'Board scores and specials':['cup','#ffc454'],'Trick shots':['bolt','#e7fb72'],Career:['merge','#80f4ec'],
};
const byBoard=arena=>achievements.filter(a=>a.boardId===arena.id&&!a.stat);
const challengeFor=arena=>achievements.find(a=>a.boardId===arena.id&&a.stat);
const glyphFor={bankMerges:'bank',bankDepth:'bank',shotWaves:'wave',streak:'bolt',classicEscapes:'aim',
  crystalBanks:'bank',capsuleCombo:'bolt',hourglassHalves:'wave',butterflyWave:'wave',volcanoWaves:'wave',
  pinballHits:'bank',infinityJokers:'star',jokerQuasarMatch:'star',higherVariants:'group'};
function milestoneTrack(p,goals,locked=false,earnedOnly=false) {
  const track=element('div','progress-milestones');
  for(const a of goals) {
    const earned=p.earned.has(a.id);if(earnedOnly&&!earned)continue;
    const mark=element('div',`progress-milestone${earned?' won':''}${locked?' locked':''}`);
    mark.setAttribute('aria-label',`${a.description} ${a.xp} XP. ${earned?'Earned':locked?'Locked':'Not earned'}.`);
    const badge=element('span','milestone-seal');badge.append(icon(earned?'check':locked?'lock':'cup',17));
    mark.append(badge,element('strong',null,`${a.target/1000}K`),element('small',null,`+${a.xp} XP`));track.append(mark);
  }
  return track;
}
function meter(value,max,label,teal=false) {
  const node=element('progress',`progress-meter${teal?' teal':''}`);
  node.max=Math.max(1,max);node.value=Math.min(node.max,Math.max(0,value));node.setAttribute('aria-label',label);return node;
}
function line(...children) {const node=element('div','progress-line');node.append(...children);return node;}
function col(...children) {const node=element('div','progress-col');node.append(...children);return node;}
function head(title,detail) {return line(element('h3','progress-section-title',title),element('small','progress-sub',detail));}

export class ProgressionUI {
  constructor(progression,{onOpen,onMenu=()=>{},canOpen=()=>true}) {
    this.onMenu=onMenu;
    this.progression=progression;this.onOpen=onOpen;this.canOpen=canOpen;
    this.dialog=document.querySelector('#progress-dialog');this.content=document.querySelector('#progress-content');
    this.title=document.querySelector('#progress-title');
    this.subtitle=document.querySelector('#progress-subtitle');this.titleIcon=document.querySelector('#progress-title-icon');
    this.closeButton=document.querySelector('#progress-close');
    this.closeButton.append(icon('close',22));
    this.notice=document.querySelector('#achievement-notice');this.level=document.querySelector('#player-level');
    this.announcement=document.querySelector('#achievement-announcement');this.fill=document.querySelector('#level-fill');
    this.bookButton=document.querySelector('#achievements-toggle');
    this.closeButton.addEventListener('click',()=>this.close());
    this.bookButton.addEventListener('click',()=>this.open('book'));
    this.dialog.addEventListener('cancel',()=>this.onMenu('close'));
    this.dialog.addEventListener('click',event=>{if(event.target===this.dialog)this.close();});
    window.addEventListener('resize',()=>{if(this.dialog.open)this.layout();});
    this.filter='highlights';this.bookBoard=progression.run.table;
    this.sync();
  }
  sync() {
    const p=this.progression,level=p.level,xp=p.xp,next=p.nextLevel,percent=levelProgress(xp,level,next);
    this.level.textContent=String(level);this.fill.style.width=`${percent}%`;
    this.bookButton.setAttribute('aria-label',`Open achievements. Level ${level}, ${next===null?`${xp} XP, maximum level`:`${xp} of ${next} XP`}.`);
  }
  reward(reward) {
    this.sync();
    const batch=this.noticeBatch??{achievements:[],fromLevel:reward.fromLevel,level:reward.level};
    batch.achievements.push(...reward.achievements);batch.level=reward.level;batch.completed ||= reward.completed;this.noticeBatch=batch;
    const {achievements:earned,fromLevel,level}=batch,points=earned.reduce((sum,a)=>sum+a.xp,0);
    this.notice.replaceChildren(icon('star',12),element('span',null,`+${fmt(points)} XP`));
    this.announcement.textContent=`Achievements earned: ${earned.map(a=>a.name).join(', ')}. ${fmt(points)} XP${level>fromLevel?`. Level ${level}`:''}.`;
    this.notice.hidden=false;clearTimeout(this.noticeTimer);this.noticeTimer=setTimeout(()=>{this.notice.hidden=true;},batch.completed?4400:2400);
  }
  beginShot() {this.noticeBatch=null;clearTimeout(this.noticeTimer);this.notice.hidden=true;this.announcement.textContent='';}
  layout() {
    const game=document.querySelector('.game').getBoundingClientRect(),top=game.top;
    this.dialog.style.left=`${game.left}px`;this.dialog.style.top=`${top}px`;
    this.dialog.style.width=`${game.width}px`;this.dialog.style.height=`${game.bottom-top}px`;
  }
  open(mode='book') {
    if(mode!=='book'||!this.canOpen())return;
    this.onOpen();this.bookBoard=this.progression.run.table;this.filter='highlights';this.showBook();
    if(!this.dialog.open)this.dialog.showModal();this.layout();
  }
  close() {
    this.onMenu('close');
    this.dialog.close();
  }
  configureScreen() {
    this.mode='book';this.dialog.classList.add('achievement-screen');
    this.title.textContent='Achievements';this.subtitle.hidden=true;
    this.titleIcon.replaceChildren(icon('cup',25));
    this.content.replaceChildren();this.layout();
  }
  levelSummary() {
    const p=this.progression,level=p.level,next=p.nextLevel,previous=levelThresholds[level-1];
    const lv=element('span','progress-level-medal');lv.append(element('small',null,'LV'),element('strong',null,String(level)));
    const target='Player level';
    const remaining=next?`${fmt(next-p.xp)} XP to level ${level+1}`:'MAX LEVEL';
    const summary=col(line(element('strong',null,target),element('span','progress-xp',remaining)),meter(next===null?1:p.xp-previous,next===null?1:next-previous,'Player level progress'),
      line(element('span','progress-sub',next===null?`${fmt(p.xp)} XP · MAX`:`${fmt(p.xp)} / ${fmt(next)} XP`),element('span','progress-sub',next===null?'Level 20':`Level ${level+1}`)));
    const node=element('div','progress-level-summary');node.append(lv,summary);return node;
  }
  scoreCard(arena,earnedOnly=false) {
    const p=this.progression,goals=byBoard(arena),next=goals.find(a=>!p.earned.has(a.id)),best=p.tableScores[arena.id];
    const node=element('article','progress-goal score-milestone-card');
    const bestText=col(element('div','progress-eyebrow',arena.name),element('strong','progress-goal-best',fmt(best)),element('small','progress-sub','BEST · ONE RUN'));
    const header=element('div','progress-score-header');header.append(tablePreview(arena),bestText);node.append(header);
    if(!earnedOnly&&next)node.append(meter(best,next.target,`${arena.name} best score toward ${next.target}`,true));
    node.append(milestoneTrack(p,goals,false,earnedOnly));
    return node;
  }
  achievementCard(a) {
    const p=this.progression,earned=p.earned.has(a.id),[glyph,color]=styleFor[a.category];
    const node=element('article',`progress-achievement${earned?' earned':''}`);
    node.setAttribute('aria-label',`${a.name}. ${a.description}. ${a.xp} XP. ${earned?'Earned.':`Progress ${p.progress(a)} of ${a.target}.`}`);
    const title=element('h3',null,a.name);
    const points=element('span','progress-xp',`+${a.xp} XP`);
    const copy=col(line(title,points),element('p','progress-short-goal',a.description));
    if(!earned)copy.append(line(meter(p.progress(a),a.target,`${a.description} progress`),element('span','progress-sub progress-count',`${fmt(p.progress(a))}/${fmt(a.target)}`)));
    node.append(medal(earned?'check':glyphFor[a.stat]??glyph,earned?'#d6fa4a':color),copy);return node;
  }
  appendBoard(scroll,arena,earnedOnly=false) {
    const p=this.progression,challenge=challengeFor(arena);
    if(!earnedOnly||byBoard(arena).some(a=>p.earned.has(a.id)))scroll.append(this.scoreCard(arena,earnedOnly));
    if(!earnedOnly||p.earned.has(challenge.id))scroll.append(this.achievementCard(challenge));
  }
  showBook() {
    this.configureScreen();
    const p=this.progression,arena=getArena(this.bookBoard);
    const level=this.levelSummary();this.content.append(level);
    const filters=element('div','progress-filters');
    for(const [id,label] of [['highlights','Highlights'],['all','All'],['earned','Earned']]) {
      const item=button(label,id===this.filter?'on':'',()=>{this.onMenu('tap');this.filter=id;this.showBook();this.content.querySelector(`[data-filter="${id}"]`)?.focus();});
      item.dataset.filter=id;item.setAttribute('aria-pressed',String(id===this.filter));filters.append(item);
    }
    this.content.append(filters);
    const scroll=element('div','progress-scroll');
    if(this.filter==='highlights') {
      scroll.append(head('Current board',arena.name));
      this.appendBoard(scroll,arena);
      scroll.append(head('Next goals',`${p.earned.size} / ${achievements.length}`));
      for(const category of ['Journey','Report cards','Discovery','Trick shots','Career']) {
        const nearest=achievements.filter(a=>a.category===category&&!p.earned.has(a.id))
          .sort((a,b)=>p.progress(b)/b.target-p.progress(a)/a.target)[0];
        if(nearest)scroll.append(this.achievementCard(nearest));
      }
    } else {
      const earnedOnly=this.filter==='earned';
      scroll.append(head(earnedOnly?'Earned achievements':'All achievements',`${p.earned.size} / ${achievements.length}`));
      for(const category of new Set(achievements.map(a=>a.category))) {
        const group=achievements.filter(a=>a.category===category),earned=group.filter(a=>p.earned.has(a.id));
        if(earnedOnly&&!earned.length)continue;
        scroll.append(head(category,`${earned.length}/${group.length}`));
        if(category==='Board scores and specials') {
          for(const board of arenas)if(!earnedOnly||earned.some(a=>a.boardId===board.id))this.appendBoard(scroll,board,earnedOnly);
        } else for(const a of earnedOnly?earned:group)scroll.append(this.achievementCard(a));
      }
      if(earnedOnly&&!p.earned.size)scroll.append(element('p','progress-empty','Earn your first achievement by playing a run.'));
    }
    this.content.append(scroll);
  }
}

