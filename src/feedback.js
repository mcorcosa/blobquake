// Scale rewards over five doublings, then hold the presentation budget steady.
export function mergeStrength(value) {
  return Math.min(1, Math.max(0, (Math.log2(value) - 2) / 5));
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
