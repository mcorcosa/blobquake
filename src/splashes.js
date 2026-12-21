// Keep sound variation independent of the random draws that choose new blobs.
export function soundRandom(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

// Length in seconds and pitches in Hz. Each gesture folds inward before
// releasing a softer bubble. Bigger merges sink lower and take longer to open.
const gestures = {
  launch:   { length: .175, fold: [126, 193, 386], drops: 5 },
  hit:      { length: .21,  fold: [224, 137, 86], drops: 6 },
  bank:     { length: .27,  fold: [187, 120, 166], drops: 7 },
  merge:    { length: .325, fold: [208, 122, 161], drops: 9 },
  wave:     { length: .435, fold: [178, 88, 125], drops: 11 },
  ultimate: { length: .665, fold: [157, 73, 110], drops: 16 },
};

const rolls = [
  { length: .37, fold: [122, 160, 117], release: [188, 223] },
  { length: .42, fold: [161, 121, 146], release: [201, 168] },
  { length: .34, fold: [132, 112, 173], release: [152, 205] },
];

// One cached PCM clip per gesture. Curved attacks and releases keep the
// overlapping waves soft. No clicks, sharp oscillators or raw noise.
export function makeSplash(context, kind, variant = 0) {
  const rolling = kind === 'roll';
  const { length, fold, release, drops } = rolling ? rolls[variant] : gestures[kind];
  const rate = 24000;
  const buffer = context.createBuffer(1, Math.ceil(length * rate), rate);
  const samples = buffer.getChannelData(0);
  const random = soundRandom(971 + samples.length + variant);
  const tau = Math.PI * 2;

  function swell(offset, span, attack, volume, from, middle, to) {
    const first = Math.round(offset * samples.length);
    const count = Math.min(Math.floor(span * samples.length), samples.length - first);
    let phase = 0;
    for (let i = 0; i < count; i++) {
      const t = i / count;
      const envelope = t < attack ? t / attack : (1 - t) / (1 - attack);
      const bend = t < .32 ? t / .32 : (1 - t) / .68;
      const edge = t < .32 ? from : to;
      const hz = edge + (middle - edge) * bend * (2 - bend);
      const wobble = 1 + .068 * Math.sin(tau * (1.7 * t + .18)) * (1 - t);
      phase += (tau / rate) * hz * wobble;
      const body = Math.sin(phase) + .16 * Math.sin(phase * 2);
      samples[first + i] += volume * envelope * envelope * (3 - 2 * envelope) * body;
    }
  }

  // Blend a rounded low slosh with a band of lighter ripples. Open the
  // upper band just after contact, keeping the initial compression soft.
  let a = 0, b = 0, c = 0, drift = 0, air = 0, spray = 0, mid = 0;
  for (let i = 0; i < samples.length; i++) {
    const t = i / samples.length;
    const noise = random() * 2 - 1;
    const k = (rolling ? .11 : .165) * (1 - .5 * t);
    a += k * (noise - a);
    b += k * (a - b);
    c += k * (b - c);
    drift += .04 * (c - drift);
    air += .45 * (noise - air);
    spray += .38 * (air - spray);
    mid += .21 * (spray - mid);
    const fade = Math.sin(Math.PI * Math.pow(t, rolling ? .94 : .62));
    const water = (c - drift) * (rolling ? 2.3 : 2.25);
    const ripples = (spray - mid) * (rolling ? .31 : .71);
    samples[i] = (water + ripples) * fade * fade;
  }

  if (rolling) {
    swell(0, .94, .40, .13, ...fold);
    swell(.24, .66, .45, .09, release[0], release[1] * .85, release[1]);
    for (let i = 0; i < 6; i++) {
      const offset = .07 + (.68 / 6) * (i + random());
      const hz = 235 + random() * 425;
      swell(offset, .12 + .10 * random(), .32, .066, hz, hz * 1.24, hz * 1.59);
    }
  } else {
    if (kind === 'launch') {
      swell(0, .76, .23, .53, ...fold);
    } else if (kind === 'hit') {
      swell(0, .74, .11, .64, ...fold);
      swell(.32, .35, .29, .13, 144, 158, 202);
    } else if (kind === 'bank') {
      swell(0, .48, .16, .51, ...fold);
      swell(.33, .50, .26, .39, 144, 254, 311);
    } else {
      swell(0, .53, .13, .57, ...fold);
      swell(.19, .45, .35, .30, 138, 241, 363);
    }
    // Uneven ripples gather around the fold, then separate as they surface.
    for (let i = 0; i < drops; i++) {
      const t = (i + random()) / drops;
      const offset = .04 + .79 * t ** 1.3;
      const hz = 265 + 460 * random() + 125 * t;
      const span = (.033 + .051 * random()) / length;
      const level = (.14 + .17 * random()) * (1 - .52 * t);
      swell(offset, span, .18 + .22 * random(), level, hz, hz * 1.23, hz * (1.3 + .29 * random()));
    }
  }

  let peak = 0;
  for (let i = 0; i < samples.length; i++) peak = Math.max(peak, Math.abs(samples[i]));
  for (let i = 0; i < samples.length; i++) samples[i] /= peak;
  return buffer;
}
