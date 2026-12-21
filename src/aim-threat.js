// The sole target is chosen by the cached solver trace. This state only
// supplies a quickly easing visual envelope and anchored top-side shiver.
export function newAimThreat(id) {
  return {level:0,phase:(id*2.399963)% (Math.PI*2),face:null,x:1,y:1,z:1,swayX:0,swayZ:0};
}

export function updateAimThreat(state,dt,power,physicalReaction=false) {
  const active=Number.isFinite(power)&&power>0&&!physicalReaction;
  if(active) {
    const strong=power>=.66||(state.face==='terror'&&power>.57);
    state.face=strong?'terror':'aim';
  } else state.face=null;
  const target=active?.23+.77*Math.pow(Math.min(1,power),.86):0;
  state.level+=(target-state.level)*(1-Math.exp(-dt*(target>state.level?12:physicalReaction?28:17)));
  if(Math.abs(target-state.level)<.001)state.level=target;
  if(state.level===0) {
    state.x=state.y=state.z=1;state.swayX=state.swayZ=0;return state;
  }
  state.phase+=dt*(6.8+4.4*state.level)*Math.PI*2;
  const wave=Math.sin(state.phase),detail=Math.sin(state.phase*1.67+.6);
  state.y=1+state.level*(.061*wave+.018*detail);
  state.x=(1+state.level*(.11*Math.sin(state.phase+.8)+.026*detail))/Math.sqrt(state.y);
  state.z=1/(state.x*state.y);
  state.swayX=state.level*(.127*wave+.026*detail);
  state.swayZ=state.level*.055*Math.sin(state.phase*1.24+1.1);
  return state;
}
