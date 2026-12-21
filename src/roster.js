// Owner-approved 20 December lineup, from left to right.
export const roster = Object.freeze([
  { value: 2, name: 'Sprout', color: '#d6fa4a', light: '#f5ff9b', personality: 'excitable' },
  { value: 4, name: 'Splash', color: '#72d9b6', light: '#d0fff0', personality: 'sarcastic' },
  { value: 8, name: 'Grump', color: '#aaa0f4', light: '#ddd7ff', personality: 'nervous' },
  { value: 16, name: 'Rascal', color: '#7540f5', light: '#c4a0ff', personality: 'chaotic' },
  { value: 32, name: 'Taffy', color: '#d783cb', light: '#ffd0f3', personality: 'bashful' },
  { value: 64, name: 'Spark', color: '#963b78', light: '#f597d5', personality: 'boisterous' },
  { value: 128, name: 'Ripple', color: '#e6eb38', light: '#fffca0', personality: 'grumpy' },
  { value: 256, name: 'Ember', color: '#258d70', light: '#94ffce', personality: 'scheming' },
  { value: 512, name: 'Orbit', color: '#f0e9fc', light: '#fff8ff', personality: 'dreamy', finish: 'opal' },
  { value: 1024, name: 'Nimbus', color: '#221331', light: '#a66de0', personality: 'deadpan', finish: 'smoked' },
  { value: 2048, name: 'Quasar', color: '#7424b7', light: '#d889ff', personality: 'theatrical', finish: 'cosmic' },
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

// Stage is the exact number of completed Ultimate merges in the run;
// the player-facing tier is stage + 1. Keep this ledger independent of the
// original 11-species tracker and achievement save.
const tierDiscoveryKey = 'blobquake-tier-discoveries-v1';
export const tierDiscoveryId = (value,stage) => `${value}:${stage}`;
export function parseTierDiscovery(id) {
  if(typeof id!=='string')return null;
  const [valueText,stageText,...extra]=id.split(':');
  const value=Number(valueText),stage=Number(stageText);
  return !extra.length&&isEvolution(value)&&Number.isSafeInteger(stage)&&stage>=0&&id===tierDiscoveryId(value,stage)
    ? {value,stage}:null;
}
export function baseTierDiscoveries(discoveries=[]) {
  return new Set([tierDiscoveryId(2,0),...[...discoveries].filter(isEvolution).map(value=>tierDiscoveryId(value,0))]);
}
export function loadTierDiscoveries(storage,legacy=loadDiscoveries(storage)) {
  try {
    const saved=storage?.getItem(tierDiscoveryKey);
    if(saved!=null) {
      const ids=JSON.parse(saved);
      if(Array.isArray(ids))return new Set([tierDiscoveryId(2,0),...ids.filter(parseTierDiscovery)]);
    }
  } catch {}
  return baseTierDiscoveries(legacy);
}
export function saveTierDiscoveries(storage,discoveries) {
  try {storage?.setItem(tierDiscoveryKey,JSON.stringify([...discoveries].filter(parseTierDiscovery)));}catch{}
}
