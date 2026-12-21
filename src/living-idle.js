const smooth=t=>t*t*(3-2*t);
const unit=t=>Math.max(0,Math.min(1,t));
function random(state) {
  let value=state.seed|0;value^=value<<13;value^=value>>>17;value^=value<<5;
  state.seed=value>>>0;return state.seed/4294967296;
}

// A deterministic visual clock per physical creature. Neither this clock nor
// breathing ever changes the solver position, radius or rolling quaternion.
export function newLivingIdle(id,value) {
  const seed=(Math.imul(id+17,0x9e3779b1)^Math.imul(value+23,0x85ebca6b))>>>0||1;
  const state={seed,time:0,weight:0,restAge:0,blinkAge:-1,blink:false,height:1,breadth:1};
  const tier=Math.log2(value)-1;
  state.period=2.15+.09*tier+random(state)*1.15;
  state.phase=random(state)*Math.PI*2;
  state.amplitude=.052-.0015*tier+.020*random(state);
  state.nextBlink=1.2+random(state)*2.8;
  return state;
}

export function updateLivingIdle(state,dt,resting,canBlink) {
  state.time+=dt;
  const target=resting?1:0;
  state.weight+=(target-state.weight)*(1-Math.exp(-dt*(resting?5.5:15)));
  if(Math.abs(state.weight-target)<.0006)state.weight=target;
  const phase=state.time*2*Math.PI/state.period+state.phase;
  const breath=state.amplitude*(Math.sin(phase)+.16*Math.sin(phase*2+.7));
  state.height=1+state.weight*breath;
  state.breadth=1/Math.sqrt(state.height);
  if(!resting) {state.restAge=0;state.blinkAge=-1;state.blink=false;return state;}
  state.restAge+=dt;
  if(state.blinkAge<0&&canBlink&&state.restAge>=state.nextBlink) {
    state.blinkAge=0;state.restAge=0;state.nextBlink=2.7+random(state)*3.2;
  }
  if(state.blinkAge>=0) {
    state.blinkAge+=dt;
    if(state.blinkAge>=.14)state.blinkAge=-1;
  }
  state.blink=state.blinkAge>=0;
  return state;
}

export function newFaceClock(expression) {return {source:expression,target:null,progress:0,mix:0};}

// A two-skin transition is reversible if interrupted. An unrelated new
// reaction completes toward the nearer endpoint first; neither map jumps
// while a previous texture is still visibly blended with it.
export function advanceFaceClock(clock,desired,dt,ready) {
  let remaining=dt;
  for(let i=0;i<3;i++) {
    if(!clock.target) {
      if(desired===clock.source||!ready(desired))break;
      clock.target=desired;clock.progress=0;
    }
    const interrupted=desired!==clock.target&&desired!==clock.source;
    const reverse=desired===clock.source||interrupted&&clock.progress<.5;
    const duration=interrupted?.075:reverse?(clock.target==='blink'?.085:.12):clock.target==='blink'?.055:clock.source==='blink'?.10:clock.target==='idle'?.18:.105;
    const distance=reverse?clock.progress:1-clock.progress;
    const time=distance*duration;
    if(remaining<time) {clock.progress+=remaining/duration*(reverse?-1:1);break;}
    remaining-=time;
    if(!reverse)clock.source=clock.target;
    clock.target=null;clock.progress=0;
    if(remaining<=1e-8)break;
  }
  clock.mix=smooth(unit(clock.progress));return clock;
}
