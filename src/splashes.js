// Keep sound variation independent of the random draws that choose new blobs.
export function soundRandom(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export const recordings = {
  launch: new URL('./sounds/05-Single-bloop.wav', import.meta.url),
  roll: new URL('./sounds/01-Jelly-wobble.wav', import.meta.url),
  hit: new URL('./sounds/04-Jello-swish.wav', import.meta.url),
  merge: new URL('./sounds/07-Rising-glugs.wav', import.meta.url),
  surge: new URL('./sounds/Ultimate-surge.wav', import.meta.url),
  liquid: new URL('./sounds/Pressure-wild.wav', import.meta.url),
  pipes: new URL('./sounds/Meter-pipes.wav', import.meta.url),
  vortex: new URL('./sounds/Vortex-joker.wav', import.meta.url),
  rewards: new URL('./sounds/Liquid-rewards.wav', import.meta.url),
  details: new URL('./sounds/Liquid-details.wav', import.meta.url),
};

// Offsets are relative to the audition cuts documented in sounds/CREDITS.md.
// [start, end, optional gain correction]. One glug anchors the melody
// so the pitch of each successive note depends only on the playback rate.
const glug = { clip: 'merge', cuts: [[.521, .627]] };
const meterGlug = { clip: 'pipes', cuts: [[0, .419]], attack: 0, fade: 0 };
export const cues = {
  score: { clip: 'details', cuts: [[0, .20]] },
  open: { clip: 'details', cuts: [[.22, .415]] },
  close: { clip: 'details', cuts: [[.435, .635]] },
  tap: { clip: 'details', cuts: [[.655, .782]] },
  preview: { clip: 'details', cuts: [[.80, 1.10]] },
  switch: { clip: 'details', cuts: [[1.12, 1.665]] },
  waveHit: { clip: 'details', cuts: [[1.69, 1.937]] },
  growth: { clip: 'details', cuts: [[1.96, 2.52]] },
  discovery: { clip: 'rewards', cuts: [[0, .57]] },
  achievement: { clip: 'rewards', cuts: [[.60, 1.08]] },
  level: { clip: 'rewards', cuts: [[1.11, 1.97]] },
  board: { clip: 'rewards', cuts: [[2, 3.10]] },
  double: { clip: 'rewards', cuts: [[3.13, 3.39]] },
  triple: { clip: 'rewards', cuts: [[3.42, 3.85]] },
  havoc: { clip: 'rewards', cuts: [[3.88, 4.58]] },
  tip: { clip: 'rewards', cuts: [[4.61, 5.66]] },
  spawn: { clip: 'liquid', cuts: [[3.56, 3.76]] },
  ghost: { clip: 'liquid', cuts: [[3.78, 3.965]] },
  rumble: { clip: 'liquid', cuts: [[3.99, 4.49]] },
  nearMiss: { clip: 'liquid', cuts: [[4.51, 4.7]] },
  flight: { clip: 'liquid', cuts: [[.27, .73]] },
  gulp: meterGlug,
  drain: meterGlug,
  pipe: { clip: 'pipes', cuts: [[.90, 2.30]] },
  hiss: { clip: 'pipes', cuts: [[2.46, 3.86]] },
  danger: { clip: 'vortex', cuts: [[0, .69]] },
  relief: { clip: 'vortex', cuts: [[.72, 1.08]] },
  vortex: { clip: 'vortex', cuts: [[1.1, 3.54], [1.1, 1.84]], fade: .095 },
  slurp: { clip: 'vortex', cuts: [[3.56, 3.78], [3.8, 4.02]] },
  plop: { clip: 'vortex', cuts: [[4.04, 4.34]] },
  lift: { clip: 'vortex', cuts: [[4.36, 4.61]] },
  sad: { clip: 'vortex', cuts: [[4.36, 5.50]] },
  restart: { clip: 'vortex', cuts: [[5.52, 6.16]] },
  comet: { clip: 'vortex', cuts: [[6.18, 7.20], [6.91, 7.19]] },
  bloom: { clip: 'vortex', cuts: [[7.22, 7.67]] },
  suction: { clip: 'liquid', cuts: [[3.22, 3.54]] },
  launch: { clip: 'launch', cuts: [[.209, .44]] },
  roll: { clip: 'roll', cuts: [
    [.037, .168, 1.8], [.174, .332, 1.5], [.633, .784], [.80, .943],
    [.946, 1.114, 1.65], [1.124, 1.303],
  ] },
  hit: { clip: 'hit', cuts: [[.415, .661]] },
  bank: { clip: 'hit', cuts: [[.705, .918, 1.42]] },
  merge: glug,
  wave: glug,
  ultimate: glug,
  surge: { clip: 'surge', cuts: [[0, 2.86]] },
  // A larger blob displaces more water. Reveal progressively longer tails
  // and fade in underneath the lead to soften the contact in the recording.
  swash: { clip: 'hit', attack: .038, fade: .061,
    cuts: Array.from({ length: 11 }, (_, tier) => [.415, .655 + .0257 * tier]) },
  wobble: { clip: 'roll', attack: .068, fade: .092,
    cuts: Array.from({ length: 11 }, (_, tier) => [.802, 1.026 + .047 * tier]) },
  flourish: { clip: 'merge', cuts: [[.717, 1.321]] },
};
