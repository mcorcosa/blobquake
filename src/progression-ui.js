import { arenas, getArena, fitsArena } from './arenas.js';
import { achievements, levelThresholds, runSeries } from './progression.js';

const fmt = value => value.toLocaleString('en-US');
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
const miniRoutes={classic:'L0 -2.2',crystal:'L2.95 1.2L-.4 -3.2',capsule:'L2.8 .2L.45 -3.3',
  hourglass:'L.15 0L-.3 -3.4',butterfly:'L-.45 .2L2 -3.3',volcano:'L2.05 .5L1.7 -3.5',
  pinball:'L-.65 -.05L-2.2 -2.2',infinity:'L.3 .3L-2 -3.3'};
function tablePreview(arena,big=false) {
  const id=`preview-${sequence++}`,pts=arena.outline.map(p=>`${p.x},${p.z}`).join(' ');
  const poly=(w,c,y=0)=>`<polygon points="${pts}" transform="translate(0 ${y})" fill="url(#${id}f)" stroke="${c}" stroke-width="${w}" stroke-linejoin="round"/>`;
  function blob(x,z,r,col,grin) {
    return `<g transform="translate(${x} ${z}) scale(${r})"><ellipse cy=".45" rx="1.15" ry=".84" fill="#061428" opacity=".55"/><circle r="1" fill="${col}" stroke="white" stroke-width=".05"/><ellipse cx="-.38" cy="-.65" rx=".33" ry=".11" fill="white" opacity=".75" transform="rotate(-16)"/><g fill="#fffae6"><ellipse cx="-.31" cy="-.13" rx=".29" ry=".26"/><ellipse cx=".31" cy="-.13" rx=".29" ry=".26"/></g><g fill="#240e32"><circle cx="-.22" cy="-.1" r=".12"/><circle cx=".25" cy="-.12" r=".12"/><path d="${grin?'M-.52 .25Q0 .42 .52 .2Q.05 1.22 -.52 .25':'M-.34 .6Q0 -.12 .43 .53Q-.1 .32 -.34 .6'}"/></g>${grin?'<path fill="white" d="M-.14 .32h.29v.2h-.29z"/>':''}</g>`;
  }
  let creatures='';
  if(big) {
    const placed=[{x:0,z:arena.spawnZ,r:.58}];
    const candidates=[[-1.22,-3.88],[.91,-4.7],[.35,-2.36],[-1.4,-1.7],[1.35,-1.5],[0,-4],[-1.2,-4.9],[1.2,-3]];
    for(const [r,color,grin] of [[.78,'#ac68fa',true],[.63,'#54e6cf',false],[.59,'#cefc42',true]]) {
      const point=candidates.find(([x,z])=>fitsArena(arena,x,z,r)&&placed.every(p=>Math.hypot(x-p.x,z-p.z)>r+p.r+.16));
      if(!point) continue;
      const [x,z]=point;placed.push({x,z,r});creatures+=blob(x,z,r,color,grin);
    }
    creatures=`<path d="M0 ${arena.spawnZ-.7}${miniRoutes[arena.id]}" stroke="#240e32" stroke-width=".29" fill="none" opacity=".8" stroke-linejoin="round"/><path d="M0 ${arena.spawnZ-.7}${miniRoutes[arena.id]}" stroke="#efff9d" stroke-dasharray=".04 .47" stroke-width=".20" stroke-linecap="round" fill="none"/>`+creatures+blob(0,arena.spawnZ,.58,'#cefc42',true);
  }
  const wrapper=element('span',big?'progress-board-large':'progress-board-map');wrapper.setAttribute('aria-hidden','true');
  wrapper.innerHTML=`<svg viewBox="-4.45 -7.5 8.9 15.45"><defs><linearGradient id="${id}r" x2="0" y2="1"><stop stop-color="#dfbaff"/><stop offset=".18" stop-color="#8541f0"/><stop offset=".65" stop-color="#ae7aff"/><stop offset="1" stop-color="#6940da"/></linearGradient><radialGradient id="${id}f"><stop stop-color="#108691"/><stop offset=".78" stop-color="#066676"/><stop offset="1" stop-color="#053a4b"/></radialGradient></defs>
  ${poly(.85,'#160d31',.49)}${poly(.77,'#3a2075',.25)}${poly(.61,`url(#${id}r)`)}${poly(.29,'#341d6a')}${poly(.13,'#b787ff')}
  <circle cy="${arena.spawnZ}" r="1.55" stroke="#e1ff66" stroke-width=".085" fill="#b9ff6c22"/>
  ${arena.obstacles.map(o=>`<circle cx="${o.x}" cy="${o.z}" r="${o.radius}" fill="${o.kind==='crater'?'#ff8b21':'#cdfd55'}" stroke="#b37eff" stroke-width=".19"/>`).join('')}${creatures}</svg>`;
  return wrapper;
}
const tactics={classic:['aim','Line up chains'],crystal:['bank','Corner banks'],capsule:['bank','Curve banks'],hourglass:['wave','Wave through the waist'],
  butterfly:['aim','Thread the wings'],volcano:['aim','Dodge the crater'],pinball:['bank','Bumper banks'],infinity:['bank','Link both loops']};
const challenges={classic:'classicScore',crystal:'crystalBanks',capsule:'capsuleCombo',hourglass:'hourglassHalves',
  butterfly:'butterflyWave',volcano:'volcanoWaves',pinball:'pinballHits',infinity:'infinityScore'};
const styleFor={Evolution:['heart','#ff8ccb'],Precision:['bank','#80f4ec'],Destruction:['wave','#ffbd5b'],Combos:['bolt','#e7fb72'],Mastery:['cup','#ffc454'], 'Table Explorer':['board','#7cdafa'],Secrets:['secret','#c99eff'], 'Arena scores':['cup','#ffc454'],'Run milestones':['star','#d6fa4a']};
const byBoard=arena=>achievements.filter(a=>a.boardId===arena.id);
const challengeFor=arena=>achievements.find(a=>a.stat===challenges[arena.id]);
const nextBoard=p=>arenas.find(arena=>!p.isUnlocked(arena.id));
const xpToBoard=(p,arena)=>Math.max(0,levelThresholds[arena.level-1]-p.xp);
const requirement={
  merges:n=>n===1?'Merge once':`${fmt(n)} lifetime merges`,discovered:n=>`Discover ${n} evolutions`,distinct:n=>`${n} different blobs at once`,
  bankMerges:n=>n===1?'One bank merge':`${fmt(n)} bank merges`,deflectionMerges:n=>n===1?'One deflection merge':`${fmt(n)} deflection merges`,bankDepth:n=>`${n}${n===4?'+':''} banks before a merge`,
  waves:n=>n===1?'Trigger a physical wave':`${fmt(n)} physical waves`,wavePush:n=>`Push ${n} blobs · one wave`,waveMerges:n=>n===1?'One wave merge':`${fmt(n)} wave merges`,
  shotMerges:n=>`${n} merges · one shot`,streak:n=>`${n} merge shots in a row`,shotWaves:n=>`${n} waves · one shot`,
  highScore:n=>`${fmt(n)} · one run`,totalScore:n=>`${fmt(n)} lifetime points`,escapes:n=>`${n} one-shot circle rescue${n===1?'':'s'}`,
  classicScore:n=>`${fmt(n)} · Classic run`,crystalBanks:n=>`${n} bank merges · Crystal run`,
  capsuleCombo:n=>`${n} merges · Capsule shot`,hourglassHalves:()=>`Wave in both halves · one run`,
  butterflyWave:()=>`Wave merge · Butterfly`,volcanoWaves:n=>`${n} waves · Volcano run`,pinballHits:n=>`${n} bumper hits before a merge`,
  infinityScore:n=>`${fmt(n)} · Infinity run`,worldTour:()=>`1,000 in one run on every board`,
};
const glyphFor={merges:'merge',discovered:'collection',distinct:'group',bankMerges:'bank',deflectionMerges:'bank',bankDepth:'bank',wavePush:'wave',waveMerges:'wave',
  shotMerges:'bolt',shotWaves:'wave',streak:'bolt',escapes:'aim',crystalBanks:'bank',capsuleCombo:'bolt',
  hourglassHalves:'wave',butterflyWave:'wave',volcanoWaves:'wave',pinballHits:'bank',worldTour:'board'};
function achievementRequirement(a) { return requirement[a.stat]?.(a.target)??a.description; }
function detailsText(label,text) {
  const d=element('details','progress-details');const summary=element('summary');summary.setAttribute('aria-label',label);summary.append(icon('info',18));d.append(summary,element('p',null,text));return d;
}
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
  constructor(progression,{onOpen,onSwitch,hasActiveRun,onMenu=()=>{},canOpen=()=>true}) {
    this.onMenu=onMenu;
    this.progression=progression;this.onOpen=onOpen;this.onSwitch=onSwitch;this.hasActiveRun=hasActiveRun;this.canOpen=canOpen;
    this.dialog=document.querySelector('#progress-dialog');this.content=document.querySelector('#progress-content');
    this.header=this.dialog.querySelector('.progress-header');this.title=document.querySelector('#progress-title');
    this.subtitle=document.querySelector('#progress-subtitle');this.titleIcon=document.querySelector('#progress-title-icon');
    this.closeButton=document.querySelector('#progress-close');this.backButton=document.querySelector('#progress-back');
    this.closeButton.append(icon('close',22));this.backButton.append(icon('back',20));
    this.notice=document.querySelector('#achievement-notice');this.level=document.querySelector('#player-level');
    this.xp=document.querySelector('#player-xp');this.fill=document.querySelector('#level-fill');this.table=document.querySelector('#current-table');
    this.boardsButton=document.querySelector('#tables-toggle');this.boardBadge=document.querySelector('#new-board-count');
    this.bookButton=document.querySelector('#achievements-toggle');
    this.closeButton.addEventListener('click',()=>this.close());
    this.backButton.addEventListener('click',()=>{this.onMenu('tap');this.returnToBoard=false;this.unlockTarget=null;this.showTables();});
    this.bookButton.addEventListener('click',()=>this.open('book'));
    this.boardsButton.addEventListener('click',()=>this.open('tables'));
    this.dialog.addEventListener('cancel',event=>{
      if(this.confirmation){event.preventDefault();this.cancelConfirmation();}
      else this.onMenu('close');
    });
    this.dialog.addEventListener('close',()=>{this.cancelConfirmation(false);this.returnToBoard=false;this.unlockTarget=null;this.boardsButton.classList.remove('board-active');});
    this.dialog.addEventListener('click',event=>{if(event.target===this.dialog&&!this.confirmation)this.close();});
    window.addEventListener('resize',()=>{if(this.dialog.open)this.layout();});
    this.previewId=progression.selectedTable;this.previewWasNew=false;this.filter='highlights';this.bookBoard=progression.selectedTable;
    this.sync();
  }
  sync() {
    const p=this.progression,level=p.level,xp=p.xp,next=p.nextLevel,previous=levelThresholds[level-1];
    this.level.textContent=`LV ${level}`;this.xp.textContent=next===null?`${fmt(xp)} XP · MAX`:`${fmt(xp)} / ${fmt(next)} XP`;
    this.fill.style.width=`${next===null?100:(xp-previous)/(next-previous)*100}%`;
    this.table.textContent=getArena(p.run.table).name;
    this.bookButton.setAttribute('aria-label',`Open achievements. Level ${level}, ${next===null?`${xp} XP, maximum level`:`${xp} of ${next} XP`}.`);
    const count=p.unseenBoards.size,nextArena=nextBoard(p);
    this.boardBadge.hidden=count===0;this.boardBadge.textContent=String(count);
    this.boardsButton.setAttribute('aria-label',`Boards, ${this.table.textContent} active${count?`, ${count} new ${count===1?'board':'boards'}`:''}.${nextArena?` Next unlock: ${nextArena.name}, level ${nextArena.level}.`:''}`);
  }
  reward(reward) {
    this.sync();
    const batch=this.noticeBatch??{achievements:[],fromLevel:reward.fromLevel,level:reward.level,tables:[]};
    batch.achievements.push(...reward.achievements);batch.tables.push(...reward.tables);batch.level=reward.level;this.noticeBatch=batch;
    const {achievements:earned,fromLevel,level,tables}=batch,points=earned.reduce((sum,a)=>sum+a.xp,0);
    this.notice.classList.toggle('board-unlock',tables.length>0);
    if(tables.length) {
      const action=button('', 'progress-unlock-notice',()=>this.open('tables'));
      action.append(tablePreview(tables[0]),element('strong',null,tables.length===1?`${tables[0].name} unlocked!`:`${tables.length} boards unlocked!`),element('b',null,`+${points} XP`),icon('right',13));
      this.notice.replaceChildren(action);
    } else this.notice.replaceChildren(element('strong',null,earned.length===1?earned[0].name:`${earned.length} achievements!`),
      element('span',null,`+${points} XP${level>fromLevel?` · Level ${level}`:''}`));
    this.notice.hidden=false;clearTimeout(this.noticeTimer);this.noticeTimer=setTimeout(()=>{this.notice.hidden=true;},4200);
  }
  beginShot() {this.noticeBatch=null;clearTimeout(this.noticeTimer);this.notice.hidden=true;}
  layout() {
    const game=document.querySelector('.game').getBoundingClientRect(),strip=document.querySelector('.player-strip').getBoundingClientRect();
    const top=this.mode==='tables'?Math.min(strip.bottom+7,Math.max(game.top,game.bottom-225)):game.top;
    this.dialog.style.left=`${game.left}px`;this.dialog.style.top=`${top}px`;
    this.dialog.style.width=`${game.width}px`;this.dialog.style.height=`${game.bottom-top}px`;
  }
  open(mode) {
    if(!this.canOpen())return;
    this.onOpen();this.returnToBoard=false;this.unlockTarget=null;
    if(mode==='book') {this.bookBoard=this.progression.run.table;this.filter='highlights';this.showBook();}
    else {
      if(this.notice.classList.contains('board-unlock')) this.beginShot();
      const fresh=arenas.find(a=>this.progression.unseenBoards.has(a.id));
      this.setPreview(fresh?.id??this.progression.run.table);this.showTables();
    }
    if(!this.dialog.open)this.dialog.showModal();this.layout();
  }
  close() {
    this.onMenu('close');
    this.dialog.close();
  }
  setPreview(id) {
    this.previewId=id;this.previewWasNew=this.progression.previewBoard(id);this.sync();
  }
  configureScreen(mode,title,withBack=false) {
    this.mode=mode;this.dialog.classList.toggle('boards-sheet',mode==='tables');this.dialog.classList.toggle('achievement-screen',mode==='book');
    this.boardsButton.classList.toggle('board-active',mode==='tables');
    this.title.textContent=title;this.subtitle.hidden=true;this.backButton.hidden=!withBack;
    this.titleIcon.replaceChildren(...(mode==='book'?[icon('cup',25)]:[]));
    this.content.replaceChildren();this.layout();
  }
  showTables() {
    this.configureScreen('tables','Boards');
    const p=this.progression,arena=getArena(this.previewId),unlocked=p.isUnlocked(arena.id),active=p.run.table===arena.id,
      best=p.tableScores[arena.id],goals=byBoard(arena),nextGoal=goals.find(a=>!p.earned.has(a.id));
    const scroll=element('div','progress-scroll');
    const hero=element('article',`progress-hero${this.previewWasNew?' freshly-unlocked':''}${unlocked||active?'':' locked-preview'}`);
    const eyebrow=element('div','progress-eyebrow');
    eyebrow.append(...(active?[icon('check',15),unlocked?'Playing':`Playing · Start Lv ${arena.level}`]:!unlocked?[icon('lock',14),`Level ${arena.level}`]:this.previewWasNew?[icon('star',15),'New']:['Available']));
    const action=button(active?'Resume run':unlocked?`Play ${arena.name}`:'How to unlock','progress-primary',()=>{
      if(active)this.close();else if(!unlocked)this.openBoardGoals(true);else this.choose(arena);
    });action.append(icon('right',16));
    const record=`Best ${fmt(best)}`;
    const tactic=element('span','progress-tactic');tactic.append(icon(tactics[arena.id][0],18),tactics[arena.id][1]);
    const heroInfo=col(eyebrow,element('h2',null,arena.name),tactic,element('div','progress-hero-record',unlocked||active?record:`${fmt(xpToBoard(p,arena))} XP left`));
    if(!unlocked&&best)heroInfo.append(element('p','progress-sub',record));
    heroInfo.append(action);hero.append(tablePreview(arena,true),heroInfo);scroll.append(hero);
    scroll.append(head('Collection',`${arenas.filter(a=>p.isUnlocked(a.id)).length}/${arenas.length} unlocked`));
    const grid=element('div','progress-board-grid');
    for(const a of arenas) {
      const available=p.isUnlocked(a.id),playing=a.id===p.run.table,selected=a.id===arena.id,unseen=p.unseenBoards.has(a.id);
      const tile=button('',`progress-board-tile${playing?' current':''}${selected?' previewed':''}${available||playing?'':' locked'}${unseen?' fresh':''}`,()=>{
        if(this.previewId===a.id)return;
        this.setPreview(a.id);this.onMenu('preview');
        this.showTables();this.content.querySelector(`[data-board="${a.id}"]`)?.focus({preventScroll:true});
      });
      tile.dataset.board=a.id;tile.setAttribute('aria-pressed',String(selected));
      tile.setAttribute('aria-label',`${a.name}, ${playing?'playing':!available?`locked until level ${a.level}`:unseen?'new board':'available'}, ${selected?'previewed':'preview'}`);
      const state=element('span','progress-tile-state');state.append(...(playing?[icon('check',13)]:!available?[icon('lock',12),`Lv ${a.level}`]:unseen?[icon('star',13)]:[icon('right',13)]));
      tile.append(tablePreview(a),element('strong',null,a.name),state);grid.append(tile);
    }
    scroll.append(grid);
    const goalsLink=button('','progress-board-link',()=>this.openBoardGoals());
    goalsLink.append(medal('cup','#f5c659'),col(element('strong',null,`${arena.name} goals`),element('div','progress-sub',`${!unlocked?'Locked · ':''}${nextGoal?`${nextGoal.target/1000}K next`:'All milestones earned'}`)),icon('right'));
    scroll.append(goalsLink);this.content.append(scroll);
  }
  openBoardGoals(howToUnlock=false) {
    this.onMenu('tap');
    this.returnToBoard=true;this.unlockTarget=howToUnlock?this.previewId:null;
    this.bookBoard=howToUnlock?this.progression.run.table:this.previewId;
    this.filter='highlights';this.showBook();
  }
  levelSummary() {
    const p=this.progression,level=p.level,next=p.nextLevel,previous=levelThresholds[level-1],arena=this.unlockTarget?getArena(this.unlockTarget):nextBoard(p);
    const lv=element('span','progress-level-medal');lv.append(element('small',null,'LV'),element('strong',null,String(level)));
    const target=arena?`${arena.name} ${this.unlockTarget?'unlock':'next'}`:'All boards unlocked';
    const remaining=arena?`${fmt(xpToBoard(p,arena))} XP to go`:next?`${fmt(next-p.xp)} XP to level ${level+1}`:'MAX LEVEL';
    const summary=col(line(element('strong',null,target),element('span','progress-xp',remaining)),meter(next===null?1:p.xp-previous,next===null?1:next-previous,'Player level progress'),
      line(element('span','progress-sub',next===null?`${fmt(p.xp)} XP · MAX`:`${fmt(p.xp)} / ${fmt(next)} XP`),element('span','progress-sub',next===null?'Level 20':`Level ${level+1}`)));
    const node=element('div','progress-level-summary');node.append(lv,summary);return node;
  }
  scoreCard(arena,earnedOnly=false) {
    const p=this.progression,goals=byBoard(arena),next=goals.find(a=>!p.earned.has(a.id)),best=p.tableScores[arena.id],locked=!p.isUnlocked(arena.id)&&p.run.table!==arena.id;
    const node=element('article','progress-goal score-milestone-card');
    const bestText=col(element('div','progress-eyebrow',`${arena.name}${locked?' · locked':''}`),element('strong','progress-goal-best',fmt(best)),element('small','progress-sub','BEST · ONE RUN'));
    const header=element('div','progress-score-header');header.append(tablePreview(arena),bestText);node.append(header);
    if(!earnedOnly&&next)node.append(meter(best,next.target,`${arena.name} best score toward ${next.target}`,true));
    node.append(milestoneTrack(p,goals,locked,earnedOnly));
    if(locked)node.append(element('small','progress-sub',`Level ${arena.level} · ${fmt(xpToBoard(p,arena))} XP to unlock`));
    return node;
  }
  achievementCard(a,locked=false) {
    const p=this.progression,earned=p.earned.has(a.id),secret=!!a.hint&&!earned,[glyph,color]=styleFor[a.category]??styleFor.Mastery;
    const boardId=a.boardId??arenas.find(board=>challenges[board.id]===a.stat)?.id;
    locked=locked||!!(boardId&&!p.isUnlocked(boardId)&&p.run.table!==boardId);
    const node=element('article',`progress-achievement${earned?' earned':''}`);
    node.setAttribute('aria-label',`${secret?'Secret achievement':a.name}. ${secret?a.hint:a.description} ${a.xp} XP. ${earned?'Earned.':locked?'Locked.':''}`);
    const title=element('h3',null,secret?'Secret':a.name);
    const points=element('span','progress-xp',`+${a.xp} XP`);
    const copy=col(line(title,points),element('p','progress-short-goal',secret?a.hint:achievementRequirement(a)));
    if(!secret&&!earned&&!locked)copy.append(line(meter(p.progress(a),a.target,`${a.name} progress`),element('span','progress-sub progress-count',`${fmt(p.progress(a))}/${fmt(a.target)}`)));
    if(locked)copy.append(element('small','progress-sub','Locked'));
    if(!secret&&achievementRequirement(a)!==a.description)copy.append(detailsText(`Details for ${a.name}`,a.description));
    node.append(medal(earned?'check':locked?'lock':glyphFor[a.stat]??glyph,earned?'#d6fa4a':color),copy);return node;
  }
  compactBoard(arena,earnedOnly=false) {
    return this.scoreCard(arena,earnedOnly);
  }
  compactSeries(series,earnedOnly=false) {
    const p=this.progression,goals=achievements.filter(a=>a.series===series.stat),earned=goals.filter(a=>p.earned.has(a.id)),next=goals.find(a=>!p.earned.has(a.id));
    const node=element('article',`progress-achievement${!next?' earned':''}`);
    const copy=col(line(element('h3',null,series.label),element('span','progress-xp',`${earned.length}/${goals.length}`)),element('p',null,`${series.requirement} · ${fmt(p.stats[series.stat])} runs`));
    copy.append(element('p','progress-sub',earnedOnly?`${fmt(earned.length*goals[0].xp)} XP earned`:`+${goals[0].xp} XP each · every 3 qualifying runs`));
    if(!earnedOnly&&next)copy.append(line(meter(p.progress(next),next.target,`${series.label} next checkpoint`),element('span','progress-sub progress-count',`${fmt(p.progress(next))} / ${fmt(next.target)}`)));
    copy.append(detailsText(`${series.label} checkpoints`,(earnedOnly?earned:goals).map(a=>`${p.earned.has(a.id)?'✓ ':''}${a.target} runs · ${a.xp} XP`).join(' • ')));
    node.append(medal(!next?'check':'star','#d6fa4a'),copy);return node;
  }
  showBook() {
    this.configureScreen('book','Achievements',this.returnToBoard);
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
      const locked=!p.isUnlocked(arena.id)&&p.run.table!==arena.id;
      if(this.unlockTarget) scroll.append(element('p','progress-goal-context',`Unlock ${getArena(this.unlockTarget).name} · Play ${arena.name} for XP`));
      else if(locked) scroll.append(element('p','progress-goal-context',`${arena.name} goals · Preview only`));
      scroll.append(this.scoreCard(arena),this.achievementCard(challengeFor(arena),locked));
      scroll.append(head('Across all boards',''));
      const global=achievements.filter(a=>!a.boardId&&!a.series&&a.category!=='Table Explorer'&&!a.hint);
      const nearest=global.filter(a=>!p.earned.has(a.id)).sort((a,b)=>p.progress(b)/b.target-p.progress(a)/a.target)[0];
      const secret=achievements.find(a=>a.hint&&!p.earned.has(a.id));
      const recentlyEarned=[...p.earned].reverse().map(id=>global.find(a=>a.id===id)).find(Boolean);
      for(const a of [nearest,secret,recentlyEarned])if(a)scroll.append(this.achievementCard(a));
      scroll.append(head('Run milestones','Qualify in separate runs'));
      for(const series of runSeries)scroll.append(this.compactSeries(series));
    } else {
      const earnedOnly=this.filter==='earned';
      scroll.append(head(earnedOnly?'Earned achievements':'All achievements',`${p.earned.size} / ${achievements.length}`));
      for(const category of new Set(achievements.map(a=>a.category))) {
        const group=achievements.filter(a=>a.category===category),earned=group.filter(a=>p.earned.has(a.id));
        if(earnedOnly&&!earned.length)continue;
        scroll.append(head(category,`${earned.length}/${group.length}`));
        if(category==='Arena scores') {
          for(const board of arenas)if(!earnedOnly||earned.some(a=>a.boardId===board.id))scroll.append(this.compactBoard(board,earnedOnly));
        } else if(category==='Run milestones') {
          for(const series of runSeries)if(!earnedOnly||earned.some(a=>a.series===series.stat))scroll.append(this.compactSeries(series,earnedOnly));
        } else for(const a of earnedOnly?earned:group)scroll.append(this.achievementCard(a));
      }
      if(earnedOnly&&!p.earned.size)scroll.append(element('p','progress-empty','Earn your first achievement by playing a run.'));
    }
    this.content.append(scroll);
  }
  choose(arena) {
    if(!this.progression.isUnlocked(arena.id))return;
    if(arena.id===this.progression.run.table){this.close();return;}
    if(!this.hasActiveRun()){this.switchTo(arena);return;}
    this.onMenu('tap');
    const overlay=element('div','progress-confirm-overlay'),panel=element('section','progress-confirm');
    panel.setAttribute('role','alertdialog');panel.setAttribute('aria-labelledby','switch-heading');
    const title=element('h2',null,`Switch to ${arena.name}?`);title.id='switch-heading';
    const cancel=button('Keep current run','progress-primary',()=>this.cancelConfirmation());
    const confirm=button('Switch & start new run','progress-secondary',()=>this.switchTo(arena));
    panel.append(tablePreview(arena,true),title,element('p',null,`End this run? XP, records and discoveries stay saved.`),cancel,confirm);
    overlay.append(panel);this.dialog.append(overlay);this.confirmation=overlay;this.header.inert=true;this.content.inert=true;cancel.focus();
  }
  cancelConfirmation(focus=true) {
    if(!this.confirmation)return;
    if(focus)this.onMenu('tap');
    this.confirmation.remove();this.confirmation=null;this.header.inert=false;this.content.inert=false;
    if(focus)this.content.querySelector('.progress-primary')?.focus();
  }
  switchTo(arena) {
    if(!this.progression.select(arena.id))return;
    this.cancelConfirmation(false);this.onSwitch(arena);this.sync();this.dialog.close();
  }
}
