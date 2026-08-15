/* Service worker for the Vienna–Budapest 2026 family trip app.
   Caches the app shell so the itinerary, times, and addresses stay
   available offline. Does NOT aggressively cache third-party
   services (weather, currency rates, maps, fonts) — those are left
   to the network so they always show fresh data when online. */

const CACHE_NAME = 'trip2026-shell-v1';
const APP_SHELL = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  // Only manage same-origin requests (the app shell itself).
  // Cross-origin calls (open-meteo, exchangerate-api, Google Maps,
  // fonts, phosphor-icons CDN) are left untouched — always network.
  if (url.origin !== location.origin) return;

  event.respondWith(
    caches.match(req).then((cached) => {
      const network = fetch(req)
        .then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          }
          return res;
        })
        .catch(() => cached);
      return cached || network;
    }).catch(() => {
      if (req.mode === 'navigate') return caches.match('./index.html');
    })
  );
});
