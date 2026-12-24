const OFFLINE_DEVOTIONS_KEY = 'faithflow_offline_devotions';
const OFFLINE_SONGS_KEY = 'faithflow_offline_songs';

export function getOfflineDevotions() {
  try {
    return JSON.parse(localStorage.getItem(OFFLINE_DEVOTIONS_KEY) || '[]');
  } catch {
    return [];
  }
}

export function saveDevotionOffline(devotion) {
  const list = getOfflineDevotions().filter((d) => d.id !== devotion.id);
  list.unshift({ ...devotion, savedOfflineAt: new Date().toISOString() });
  localStorage.setItem(OFFLINE_DEVOTIONS_KEY, JSON.stringify(list.slice(0, 30)));
}

export function removeDevotionOffline(devotionId) {
  const list = getOfflineDevotions().filter((d) => d.id !== devotionId);
  localStorage.setItem(OFFLINE_DEVOTIONS_KEY, JSON.stringify(list));
}

export function isDevotionOffline(devotionId) {
  return getOfflineDevotions().some((d) => d.id === devotionId);
}

export function getOfflineSongs() {
  try {
    return JSON.parse(localStorage.getItem(OFFLINE_SONGS_KEY) || '[]');
  } catch {
    return [];
  }
}

export async function saveSongOffline(song) {
  const list = getOfflineSongs().filter((s) => s.id !== song.id);
  list.unshift({ ...song, downloadedAt: new Date().toISOString() });
  localStorage.setItem(OFFLINE_SONGS_KEY, JSON.stringify(list));

  if ('caches' in window && song.audio_url) {
    try {
      const cache = await caches.open('faithflow-audio-v1');
      await cache.add(song.audio_url);
    } catch {
      // Cross-origin opaque responses may skip Cache API in some browsers
    }
  }
}

export function removeSongOffline(songId) {
  const list = getOfflineSongs().filter((s) => s.id !== songId);
  localStorage.setItem(OFFLINE_SONGS_KEY, JSON.stringify(list));
}
