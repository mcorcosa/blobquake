// Scale rewards over five doublings, then hold the presentation budget steady.
export function mergeStrength(value) {
  return Math.min(1, Math.max(0, (Math.log2(value) - 2) / 5));
}

// Whole-board light is an escalation reward. Ordinary first and second small
// merges keep their local splash, while high tiers and longer chains can light
// the arena and Echo backdrop. The Ultimate retains its full presentation.
export function mergeLightProfile({value,ultimate=false,chain=1}) {
  if(ultimate)return {board:1,pool:.98,poolRadius:1.9,poolPadding:.3};
  const tier=Math.max(0,Math.log2(value)-2);
  const size=Math.min(1,tier/5);
  const board=tier>=3?.15+.105*(tier-3):0;
  const chainLight=.16*Math.min(3,Math.max(0,chain-2));
  return {board:Math.min(.86,board+chainLight),pool:.38+.62*size,
    poolRadius:1.22+.48*size,poolPadding:.10+.20*size};
}

export function visualReward(value, ultimate = false, chain = 1) {
  const flourish = Math.min(1, Math.max(0, (chain - 1) / 3));
  if (ultimate === true) return {
    strength: 1, flourish, particles: 68, rings: 4, burstDuration: 1.03,
    scoreDuration: 1.65, growthDuration: .44, reach: 6.4, flare: 1.1,
  };
  const strength = mergeStrength(value);
  return {
    strength, flourish,
    particles: 22 + Math.round(21 * strength + 9 * flourish),
    rings: 1 + Number(strength >= 0.4) + Number(strength >= 0.8),
    burstDuration: .49 + .19 * strength + .08 * flourish,
    scoreDuration: .83 + .23 * strength + .1 * flourish,
    growthDuration: 0.24 + 0.20 * strength,
    reach: 1.55 + 1.5 * strength + .38 * flourish,
    flare: .42 + .4 * strength + .16 * flourish,
  };
}

// Position the newest awards first. Older nearby chain amounts can slide to
// the side and soften, leaving room for the new score and its creature below.
export function layoutMergeAwards(effects,width) {
  for(let i=effects.length-1;i>=0;i--) {
    const item=effects[i],p=item.placement;
    if(item.event.ultimate)continue;
    for(let j=effects.length-1;j>=0;j--) {
      const newer=effects[j];
      if(i===j || j<i&&!newer.event.ultimate)continue;
      const q=newer.placement;
      const gapX=(item.scoreWidth+newer.scoreWidth)*.55+7;
      const gapY=(item.scoreHeight+newer.scoreHeight)*.55+6;
      const dx=p.x-q.x,dy=p.y-q.y;
      const faceRisk=newer.event.chain>1&&dy>=0&&dy<gapY+36;
      if(Math.abs(dx)>=gapX||Math.abs(dy)>=gapY&&!faceRisk)continue;
      const margin=item.scoreWidth/2+6,left=q.x-gapX,right=q.x+gapX;
      const preferred=dx<=0?left:right,opposite=dx<=0?right:left;
      const preferredFits=preferred>=margin&&preferred<=width-margin;
      const oppositeFits=opposite>=margin&&opposite<=width-margin;
      if(preferredFits||oppositeFits) {
        p.x=preferredFits?preferred:opposite;
        p.opacity*=.70;
      } else {
        p.y=Math.max(p.minimumY,q.y-gapY);
        p.opacity*=.24;
      }
    }
  }
}
