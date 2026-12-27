const STATIC_CACHE = 'rohiapp-static-v5';
const API_CACHE = 'rohiapp-api-v5';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE).then((cache) =>
      cache.addAll(['/manifest.json', '/rohi-logo.png', '/icon-192.png', '/icon-512.png'])
    )
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== STATIC_CACHE && key !== API_CACHE)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Skip video / range requests so MP4 seeking works smoothly on all phones & iPads
  if (request.headers.get('range') || url.pathname.startsWith('/media/') || url.pathname.endsWith('.mp4')) {
    return;
  }

  // Network-first for HTML navigations so users always get the latest deployed version
  if (request.mode === 'navigate' || request.headers.get('accept')?.includes('text/html')) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const clone = response.clone();
          caches.open(STATIC_CACHE).then((cache) => cache.put(request, clone));
          return response;
        })
        .catch(() => caches.match(request).then((r) => r || caches.match('/')))
    );
    return;
  }

  // Network-first for devotion API endpoints to support offline reading
  if (url.pathname.startsWith('/api/devotions/')) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const clone = response.clone();
            caches.open(API_CACHE).then((cache) => cache.put(request, clone));
          }
          return response;
        })
        .catch(() => caches.match(request))
    );
    return;
  }

  // Cache-first for content-hashed /assets/* bundles and offline MP3 tracks
  // NEVER cache or return text/html fallback responses for JS/CSS assets
  if ((url.origin === self.location.origin && url.pathname.startsWith('/assets/')) || url.pathname.endsWith('.mp3')) {
    event.respondWith(
      caches.match(request).then((cached) => {
        const cachedType = cached?.headers?.get('content-type') || '';
        if (cached && !cachedType.includes('text/html')) {
          return cached;
        }
        return fetch(request).then((response) => {
          const contentType = response.headers.get('content-type') || '';
          if (response.ok && response.status === 200 && !contentType.includes('text/html')) {
            const clone = response.clone();
            caches.open(STATIC_CACHE).then((cache) => cache.put(request, clone));
          }
          return response;
        });
      })
    );
  }
});
