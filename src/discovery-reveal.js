const revealDuration=.80;
const stagger=.095;

// One portrait slot at a time per species, with a short stagger across
// different slots. A second Ultimate can unlock the same slot again before
// its first stamp has finished; keep that event queued instead of replacing it.
export class DiscoverySequence {
  constructor(){this.clear();}
  enqueue(entries,delay=0){
    const wait=Math.max(delay,this.pending.at(-1)?.wait??0);
    this.pending.push(...entries.map(entry=>({...entry,wait})));
  }
  clear(){this.pending=[];this.active=new Map();this.cooldown=0;}
  advance(dt){
    const ended=[];
    for(const [value,current] of this.active) {
      current.remaining-=dt;
      if(current.remaining<=0){this.active.delete(value);ended.push(value);}
    }
    this.cooldown=Math.max(0,this.cooldown-dt);
    for(const entry of this.pending)entry.wait=Math.max(0,entry.wait-dt);
    let began=null;
    if(this.cooldown===0) {
      const index=this.pending.findIndex(event=>event.wait===0&&!this.active.has(event.value)&&!ended.includes(event.value)&&
        ![...this.active].some(([value,active])=>event.stage===0&&active.stage===0&&active.remaining>.54&&Math.abs(Math.log2(value/event.value))===1));
      if(index!==-1) {
        [began]=this.pending.splice(index,1);
        this.active.set(began.value,{remaining:revealDuration,stage:began.stage});this.cooldown=stagger;
      }
    }
    return {began,ended};
  }
}

export function createDiscoveryReveal(items,liveRegion,onReveal=()=>{}) {
  const sequence=new DiscoverySequence();
  const byValue=new Map(items.map(item=>[item.entry.value,item]));
  function finish(item){
    if(!item)return;
    item.cell.classList.remove('discovering','tier-discovering');
    item.mark.textContent='';
  }
  return {
    enqueue(entries,afterUltimate){sequence.enqueue(entries,afterUltimate ? .42 : 0);},
    advance(dt){
      if(!sequence.pending.length&&!sequence.active.size)return;
      const {began,ended}=sequence.advance(dt);
      for(const value of ended)finish(byValue.get(value));
      if(!began)return;
      const item=byValue.get(began.value);if(!item)return;
      item.mark.textContent=began.stage>0?`★${began.stage+1}`:'NEW';
      item.cell.classList.add('discovering');
      item.cell.classList.toggle('tier-discovering',began.stage>0);
      liveRegion.textContent=`Discovered ${item.entry.name}, tier ${began.stage+1}`;
      onReveal();
    },
    clear(){sequence.clear();for(const item of items)finish(item);liveRegion.textContent='';},
  };
}
