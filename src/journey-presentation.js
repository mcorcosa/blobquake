const clamp=value=>Math.max(0,Math.min(1,value));
const smooth=value=>{const t=clamp(value);return t*t*(3-2*t);};

export function journeyTiming(reduced=false) {
  return reduced?{liftEnd:.14,swapAt:.16,revealAt:.23,duration:.38}:
    {liftEnd:.84,swapAt:1.36,revealAt:1.78,duration:2.38};
}

// Spiral every remaining mesh into the same point. Offset the start and
// arrival by distance so the last identifiable blob clears before expansion.
export function journeyIntake(x,z,age,timing) {
  const dx=x,dz=z-.2,far=clamp(Math.hypot(dx,dz)/7);
  const t=clamp((age-.16*far)/(timing.liftEnd-.26+.10*far));
  const pull=smooth(t),turn=1.64*pull,cs=Math.cos(turn),sn=Math.sin(turn);
  const size=1-smooth((t-.34)/.66);
  return {x:(dx*cs-.65*dz*sn)*(1-pull),z:.2+(dz*cs+dx*sn)*(1-pull),
    y:.66*pull+.95*Math.sin(Math.PI*pull),size,pull};
}

// Every effect is a function of the presentation clock, never of game physics.
export function journeyPulse(age,timing) {
  const wave=clamp((age-timing.swapAt+.23)/.68);
  const waveOpacity=Math.sin(Math.PI*wave);
  const rim=Math.max(0,1-Math.abs(age-timing.swapAt-.26)/.90);
  const duration=timing.duration;
  const cover=smooth((age-timing.liftEnd)/.27)*(1-smooth((age-timing.revealAt)/.23));
  const title=smooth((age-timing.swapAt+.44)/.15)*(1-smooth((age-timing.revealAt)/.15));
  const punch=.08*Math.sin(Math.PI*clamp((age-timing.swapAt+.29)/.28));
  const collapse=smooth((age-timing.revealAt-.12)/.17);
  const flash=collapse*(1-smooth((age-timing.revealAt-.29)/Math.max(.01,duration-timing.revealAt-.29)));
  return {wave,waveOpacity,rim,title,titleScale:.67+.33*title+punch,cover,collapse,flash};
}
