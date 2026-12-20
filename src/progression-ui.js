import { arenas } from './arenas.js';
import { achievements, levelThresholds } from './progression.js';

const element = (tag, className, text) => {
  const node=document.createElement(tag);
  if(className) node.className=className;
  if(text!==undefined) node.textContent=text;
  return node;
};
const svgElement = (tag, attributes) => {
  const node=document.createElementNS('http://www.w3.org/2000/svg',tag);
  for(const [name,value] of Object.entries(attributes)) node.setAttribute(name,value);
  return node;
};

function tablePreview(arena) {
  const svg=svgElement('svg',{viewBox:'-4.1 -7.3 8.2 14.6','aria-hidden':'true'});
  svg.append(svgElement('polygon',{points:arena.outline.map(p=>`${p.x},${p.z}`).join(' '),fill:'#103e49',stroke:'#9d62ff','stroke-width':'.35','stroke-linejoin':'round'}));
  svg.append(svgElement('circle',{cx:0,cy:arena.spawnZ,r:1.55,fill:'none',stroke:'#d6fa4a','stroke-width':'.10'}));
  for(const o of arena.obstacles) svg.append(svgElement('circle',{cx:o.x,cy:o.z,r:o.radius,fill:o.kind==='crater'?'#ff8b21':'#d6fa4a',stroke:'#7540f5','stroke-width':'.18'}));
  return svg;
}

export class ProgressionUI {
  constructor(progression,{onOpen,onSwitch,hasActiveRun}) {
    this.progression=progression;this.onOpen=onOpen;this.onSwitch=onSwitch;this.hasActiveRun=hasActiveRun;
    this.dialog=document.querySelector('#progress-dialog');
    this.content=document.querySelector('#progress-content');
    this.title=document.querySelector('#progress-title');this.subtitle=document.querySelector('#progress-subtitle');
    this.notice=document.querySelector('#achievement-notice');
    this.level=document.querySelector('#player-level');this.xp=document.querySelector('#player-xp');this.fill=document.querySelector('#level-fill');
    this.table=document.querySelector('#current-table');
    this.dialog.querySelector('#progress-close').addEventListener('click',()=>this.dialog.close());
    document.querySelector('#achievements-toggle').addEventListener('click',()=>this.open('book'));
    document.querySelector('#tables-toggle').addEventListener('click',()=>this.open('tables'));
    this.dialog.addEventListener('click',event=>{if(event.target===this.dialog) this.dialog.close();});
    this.sync();
  }

  sync() {
    const p=this.progression, level=p.level, xp=p.xp, next=p.nextLevel;
    const previous=levelThresholds[level-1];
    this.level.textContent=`LV ${level}`;
    this.xp.textContent=next===null?`${xp.toLocaleString()} XP · MAX`:`${xp.toLocaleString()} / ${next.toLocaleString()} XP`;
    this.fill.style.width=`${next===null?100:(xp-previous)/(next-previous)*100}%`;
    this.table.textContent=arenas.find(a=>a.id===p.selectedTable).name;
    this.level.closest('button').setAttribute('aria-label',`Open achievement book. Level ${level}, ${next===null?`${xp} XP, maximum level`:`${xp} of ${next} XP`}.`);
    const nextTable=arenas.find(a=>!p.isUnlocked(a.id));
    this.table.closest('button').setAttribute('aria-label',`Choose a table. Current: ${this.table.textContent}.${nextTable?` Next unlock: ${nextTable.name} at level ${nextTable.level}.`:''}`);
  }

  reward(reward) {
    this.sync();
    const batch=this.noticeBatch ?? {achievements:[],fromLevel:reward.fromLevel,level:reward.level,tables:[]};
    batch.achievements.push(...reward.achievements);
    batch.tables.push(...reward.tables);
    batch.level=reward.level;
    this.noticeBatch=batch;
    const {achievements,fromLevel,level,tables}=batch;
    const points=achievements.reduce((sum,a)=>sum+a.xp,0);
    this.notice.replaceChildren(element('strong',null,achievements.length===1?achievements[0].name:`${achievements.length} achievements!`),
      element('span',null,`+${points} XP${level>fromLevel?` · Level ${level}`:''}${tables.length?` · ${tables.map(t=>t.name).join(', ')} unlocked!`:''}`));
    this.notice.hidden=false;
    clearTimeout(this.noticeTimer);this.noticeTimer=setTimeout(()=>{this.notice.hidden=true;},4200);
  }

  beginShot() {
    this.noticeBatch=null;
    clearTimeout(this.noticeTimer);
    this.notice.hidden=true;
  }

  open(mode) {
    this.onOpen();
    if(mode==='book') this.showBook(); else this.showTables();
    if(!this.dialog.open) this.dialog.showModal();
  }

  showBook() {
    const p=this.progression;
    this.title.textContent='Achievements';
    this.subtitle.textContent=`${p.earned.size} / ${achievements.length} earned · ${p.xp.toLocaleString()} XP`;
    this.content.replaceChildren();
    for(const category of new Set(achievements.map(a=>a.category))) {
      const section=element('section','achievement-category');
      const group=achievements.filter(a=>a.category===category);
      section.append(element('h3',null,`${category} · ${group.filter(a=>p.earned.has(a.id)).length}/${group.length}`));
      for(const a of group) {
        const earned=p.earned.has(a.id), secret=!!a.hint&&!earned;
        const row=element('article',`achievement-row${earned?' earned':''}`);
        const badge=element('span','achievement-badge',earned?'✓':secret?'?':'◇');badge.setAttribute('aria-hidden','true');
        const copy=element('div','achievement-copy');copy.append(element('strong',null,secret?'Secret achievement':a.name),element('p',null,secret?a.hint:a.description));
        if(!secret) {
          const progress=element('progress');progress.max=a.target;progress.value=earned?a.target:p.progress(a);progress.setAttribute('aria-label',`${a.name} progress`);
          const count=element('span','achievement-count',`${progress.value.toLocaleString()} / ${a.target.toLocaleString()}`);
          const line=element('div','achievement-meter');line.append(progress,count);copy.append(line);
        }
        row.append(badge,copy,element('strong','achievement-xp',`+${a.xp} XP`));section.append(row);
      }
      this.content.append(section);
    }
    this.content.scrollTop=0;
  }

  showTables() {
    const p=this.progression;
    this.title.textContent='Choose your arena';
    const next=arenas.find(a=>!p.isUnlocked(a.id));
    this.subtitle.textContent=`${arenas.filter(a=>p.isUnlocked(a.id)).length} of ${arenas.length} unlocked · ${next?`Next: ${next.name}, Lv ${next.level}`:`Level ${p.level}`}`;
    const grid=element('div','table-grid');
    for(const arena of arenas) {
      const unlocked=p.isUnlocked(arena.id),selected=p.selectedTable===arena.id;
      const button=element('button',`arena-option${selected?' selected':''}`);button.type='button';button.disabled=!unlocked;
      button.setAttribute('aria-pressed',String(selected));button.setAttribute('aria-label',`${arena.name}, ${selected?'selected':unlocked?'unlocked':`locked until level ${arena.level}`}`);
      button.append(tablePreview(arena),element('strong',null,arena.name),element('span',null,selected?'Playing':unlocked?'Play':`🔒 Level ${arena.level}`));
      button.addEventListener('click',()=>this.choose(arena));grid.append(button);
    }
    this.content.replaceChildren(grid);this.content.scrollTop=0;
  }

  choose(arena) {
    if(!this.progression.isUnlocked(arena.id)) return;
    if(arena.id===this.progression.selectedTable) {this.dialog.close();return;}
    if(this.hasActiveRun()) {
      this.title.textContent=`Switch to ${arena.name}?`;
      this.subtitle.textContent='Start a new run on this arena.';
      const panel=element('div','switch-panel');panel.append(tablePreview(arena),element('p',null,'Your current run will end. Earned XP and discovered creatures are saved.'));
      const confirm=element('button','primary-action','Switch & start new run');confirm.type='button';confirm.onclick=()=>this.switchTo(arena);
      const cancel=element('button','secondary-action','Keep current run');cancel.type='button';cancel.onclick=()=>this.dialog.close();
      panel.append(confirm,cancel);this.content.replaceChildren(panel);cancel.focus();
      return;
    }
    this.switchTo(arena);
  }

  switchTo(arena) {
    if(!this.progression.select(arena.id)) return;
    this.onSwitch(arena);this.sync();this.dialog.close();
  }
}
