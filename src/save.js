export const progressionKey='blobquake-player-xp-v3';
export const discoveryKey='blobquake-discoveries-v2';
export const tierDiscoveryKey='blobquake-tier-discoveries-v2';
export const achievementRevisionKey='blobquake-achievements-revision-v1';

const legacyKeys=['blobquake-player-xp-v1','blobquake-discoveries-v1','blobquake-tier-discoveries-v1'];

// Revised saves use their own keys. If cleanup or the marker write fails,
// a later launch may retry the legacy cleanup without deleting new progress.
export function initializeAchievementRevision(storage) {
  if(!storage)return;
  try { if(storage.getItem(achievementRevisionKey)==='1')return; } catch { return; }
  let cleared=true;
  for(const key of legacyKeys) {
    try { storage.removeItem(key); } catch { cleared=false; }
  }
  if(cleared) {
    try { storage.setItem(achievementRevisionKey,'1'); } catch {}
  }
}
