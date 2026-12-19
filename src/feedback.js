// Scale rewards over five doublings, then hold the presentation budget steady.
export function mergeStrength(value) {
  return Math.min(1, Math.max(0, (Math.log2(value) - 2) / 5));
}

export function visualReward(value, ultimate = false) {
  if (ultimate === true) return {
    strength: 1, particles: 52, rings: 4, burstDuration: .90,
    scoreDuration: 1.65, growthDuration: .44,
  };
  const strength = mergeStrength(value);
  return {
    strength,
    particles: 12 + Math.round(14 * strength),
    rings: 1 + Number(strength >= 0.4) + Number(strength >= 0.8),
    burstDuration: 0.4 + 0.16 * strength,
    scoreDuration: 0.72 + 0.2 * strength,
    growthDuration: 0.24 + 0.20 * strength,
  };
}
