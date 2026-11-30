/* Service worker — COHEN FAMILY | HOLLAND 2027
   App shell: cached on install, so the itinerary opens without internet.
   Photos, fonts, the map library and the Commons photo list: cached as they are used.
   Map tiles: cached as viewed, capped. Nothing personal is ever sent anywhere. */
const VERSION = 'holland2027-v2.0.0';
const SHELL = VERSION + '-shell', RT = VERSION + '-runtime', TILES = VERSION + '-tiles';
const SHELL_FILES = ['./', './index.html', './manifest.webmanifest', './icons/favicon.svg', './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SHELL).then(c => c.addAll(SHELL_FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => !k.startsWith(VERSION)).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

async function trim(name, max) {
  const c = await caches.open(name), keys = await c.keys();
  for (let i = 0; i < keys.length - max; i++) await c.delete(keys[i]);
}
async function cacheFirst(req, name, max) {
  const c = await caches.open(name), hit = await c.match(req);
  if (hit) return hit;
  try {
    const res = await fetch(req);
    if (res && (res.ok || res.type === 'opaque')) { await c.put(req, res.clone()); if (max) trim(name, max); }
    return res;
  } catch (err) { return hit || Response.error(); }
}
async function staleWhileRevalidate(req, name) {
  const c = await caches.open(name), hit = await c.match(req);
  const net = fetch(req).then(res => { if (res && (res.ok || res.type === 'opaque')) c.put(req, res.clone()); return res; }).catch(() => null);
  return hit || (await net) || Response.error();
}
async function networkFirst(req, name) {
  const c = await caches.open(name);
  try { const res = await fetch(req); if (res && res.ok) c.put(req, res.clone()); return res; }
  catch (err) { return (await c.match(req)) || Response.error(); }
}

self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(res => { const copy = res.clone(); caches.open(SHELL).then(c => c.put('./index.html', copy)); return res; })
      .catch(() => caches.match('./index.html', { ignoreSearch: true })));
    return;
  }
  if (url.origin === location.origin) { e.respondWith(staleWhileRevalidate(req, SHELL)); return; }
  if (url.hostname === 'upload.wikimedia.org') { e.respondWith(cacheFirst(req, RT, 120)); return; }
  if (url.hostname === 'commons.wikimedia.org' && url.pathname.endsWith('/api.php')) { e.respondWith(networkFirst(req, RT)); return; }
  if (['cdnjs.cloudflare.com', 'fonts.googleapis.com', 'fonts.gstatic.com'].includes(url.hostname)) { e.respondWith(staleWhileRevalidate(req, RT)); return; }
  if (url.hostname === 'tile.openstreetmap.org') { e.respondWith(cacheFirst(req, TILES, 400)); return; }
});
