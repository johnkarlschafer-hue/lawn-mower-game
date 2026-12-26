// Grass Routes — offline helper ("service worker").
// After the first visit, the game also opens with no internet (on a plane, in the car…).
// - The game's own files: always try the internet first, so updates show up straight away;
//   the saved copy is only used when there's no connection.
// - The 3D engine (three.js from jsdelivr): a fixed version that never changes, so the saved copy is used
//   first. That also makes the game start faster on phones.
// - Anything else (visitor counter, feedback form, the Daily Yard board) is left alone.
const CACHE = 'grass-routes-v1';   // (index-3d.html uses the same name, see keep)

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const ours = url.origin === self.location.origin;
  const engine = url.hostname === 'cdn.jsdelivr.net';
  if (!ours && !engine) return;
  if (ours && url.pathname.startsWith('/api/')) return;      // the Daily Yard board: always fresh, never saved
  const save = (res) => {
    if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {}); }
    return res;
  };
  if (engine) {
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(save)));
    return;
  }
  e.respondWith(fetch(req).then(save).catch(async () => {
    const same = await caches.match(req, { ignoreSearch: true });
    if (same) return same;
    // Cloudflare sends index-3d.html on to /index-3d, so the game is saved under the short address. The front page
    // and the home-screen icon ask for the long one.
    const other = url.pathname.endsWith('.html') ? url.pathname.slice(0, -5) : url.pathname + '.html';
    return (await caches.match(url.origin + other, { ignoreSearch: true })) || Response.error();
  }));
});
