// The sole target is chosen by the cached solver trace. This state only
// supplies a quickly easing visual envelope and anchored top-side shiver.
export function newAimThreat(id) {
  return {level:0,phase:(id*2.399963)% (Math.PI*2),cycle:0,burst:0,ratio:1,engaged:false,face:null,x:1,y:1,z:1,swayX:0,swayZ:0};
}

export function updateAimThreat(state,dt,power,physicalReaction=false,radiusRatio=1) {
  const active=Number.isFinite(power)&&power>0&&!physicalReaction;
  if(!active&&!state.engaged&&state.level===0&&state.burst===0)return state;
  if(active) {
    const strong=power>=.66||(state.face==='terror'&&power>.57);
    state.face=strong?'terror':'aim';
  } else state.face=null;
  const target=active?.23+.77*Math.pow(Math.min(1,power),.86):0;
  state.level+=(target-state.level)*(1-Math.exp(-dt*(target>state.level?12:physicalReaction?28:17)));
  if(Math.abs(target-state.level)<.001)state.level=target;
  // The target stays expressive through the quiet interval. Size controls
  // both the repeated tremor and its spacing, independently of facial fear.
  if(active) {
    const ratio=Math.max(.15,Math.min(4,radiusRatio));
    if(!state.engaged){state.cycle=0;state.ratio=ratio;}
    else state.ratio+=(ratio-state.ratio)*(1-Math.exp(-dt*12));
    const rate=Math.min(1.08,.90*state.ratio**.70)*(.82+.18*state.level);
    const duration=(.24+.085*state.level)*(.82+.18*Math.min(1,state.ratio));
    state.cycle=(state.cycle+dt*rate)%1;
    const progress=state.cycle/(duration*rate);
    const window=progress<1?Math.sin(Math.PI*progress)**2:0;
    state.burst=Math.max(window,state.burst*Math.exp(-dt*38));
  } else state.burst*=Math.exp(-dt*(physicalReaction?38:27));
  state.engaged=active;
  if(state.burst<.002)state.burst=0;
  if(state.level===0||state.burst===0) {
    state.x=state.y=state.z=1;state.swayX=state.swayZ=0;return state;
  }
  // A squared ratio below parity means world-space displacement also falls
  // when the same small shooter aims at a larger and larger target.
  const size=state.ratio<=1?state.ratio**2:Math.min(1.22,state.ratio**.45);
  const amplitude=state.level*state.burst*size;
  state.phase+=dt*(6.8+4.4*state.level)*Math.PI*2;
  const wave=Math.sin(state.phase),detail=Math.sin(state.phase*1.67+.6);
  state.y=1+amplitude*(.032*wave+.009*detail);
  state.x=(1+amplitude*(.060*Math.sin(state.phase+.8)+.014*detail))/Math.sqrt(state.y);
  state.z=1/(state.x*state.y);
  state.swayX=amplitude*(.067*wave+.013*detail);
  state.swayZ=amplitude*.030*Math.sin(state.phase*1.24+1.1);
  return state;
}
