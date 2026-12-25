// Newest files when online, the saved copy when offline.
const NAME = 'touchline-v4', FILES = ['./', 'style.css', 'three.min.js', 'data.js', 'db.js', 'career.js', 'match.js', 'body.js', 'view.js', 'audio.js', 'voice.js', 'talkdata.js', 'scenes.js', 'app.js', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('touchline-') && n !== NAME).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url), font = /^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
  if (e.request.method !== 'GET' || (u.origin !== location.origin && !font)) return;
  const keep = r => { if (r.ok || r.type === 'opaque') { const c = r.clone(); caches.open(NAME).then(x => x.put(e.request, c)); } return r; };
  e.respondWith(font ? caches.match(e.request).then(h => h || fetch(e.request).then(keep)) : fetch(e.request, { cache: 'no-cache' }).then(keep).catch(() => caches.match(e.request, { ignoreSearch: true }).then(h => h || Response.error())));
});
