// The first four follow the approved jelly troublemakers lineup.
export const roster = Object.freeze([
  { value: 2, name: 'Sprout', color: '#78e719', light: '#eaff73', personality: 'cheerful' },
  { value: 4, name: 'Splash', color: '#09c2ed', light: '#9cfaff', personality: 'cheeky' },
  { value: 8, name: 'Grump', color: '#ff8b18', light: '#ffdc6b', personality: 'grumpy' },
  { value: 16, name: 'Rascal', color: '#aa39fa', light: '#f99cff', personality: 'chaotic' },
  { value: 32, name: 'Taffy', color: '#f64daa', light: '#ffd0ea', personality: 'shy' },
  { value: 64, name: 'Spark', color: '#f4cc20', light: '#fff6a0', personality: 'proud' },
  { value: 128, name: 'Ripple', color: '#0bd6a7', light: '#a1ffdb', personality: 'dreamy' },
  { value: 256, name: 'Ember', color: '#f04439', light: '#ffb080', personality: 'fiery' },
  { value: 512, name: 'Orbit', color: '#425edb', light: '#a9b5ff', personality: 'curious' },
  { value: 1024, name: 'Nimbus', color: '#e5f1ff', light: '#ffffff', personality: 'gentle' },
  { value: 2048, name: 'Quasar', color: '#f166e6', light: '#fff1aa', personality: 'wild' },
]);

export const maxEvolution = roster.at(-1).value;
const byValue = new Map(roster.map(entry => [entry.value, entry]));
export const evolution = value => byValue.get(value) ?? roster[0];
export const isEvolution = value => byValue.has(value);
const discoveryKey = 'blobquake-discoveries-v1';

export function loadDiscoveries(storage) {
  try {
    const saved = JSON.parse(storage?.getItem(discoveryKey) ?? '[]');
    return Array.isArray(saved) ? saved.filter(isEvolution) : [];
  } catch {
    return [];
  }
}

export function saveDiscoveries(storage, discoveries) {
  try {
    storage?.setItem(discoveryKey, JSON.stringify([...discoveries].filter(isEvolution)));
  } catch {}
}
