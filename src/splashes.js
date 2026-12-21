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
};

// Offsets are relative to the audition cuts documented in sounds/CREDITS.md.
// [start, end, optional gain correction]. One glug anchors the melody
// so the pitch of each successive note depends only on the playback rate.
const glug = { clip: 'merge', cuts: [[.521, .627]] };
const meterGlug = { clip: 'pipes', cuts: [[0, .419]], attack: 0, fade: 0 };
export const cues = {
  spawn: { clip: 'liquid', cuts: [[3.56, 3.76]] },
  ghost: { clip: 'liquid', cuts: [[3.78, 3.965]] },
  rumble: { clip: 'liquid', cuts: [[3.99, 4.49]] },
  nearMiss: { clip: 'liquid', cuts: [[4.51, 4.7]] },
  flight: { clip: 'liquid', cuts: [[.27, .73]] },
  gulp: meterGlug,
  drain: meterGlug,
  pipe: { clip: 'pipes', cuts: [[.90, 2.30]] },
  hiss: { clip: 'pipes', cuts: [[2.46, 3.86]] },
  comet: { clip: 'liquid', cuts: [[1.68, 2.70], [2.4, 2.68]] },
  bloom: { clip: 'liquid', cuts: [[2.73, 3.19]] },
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
