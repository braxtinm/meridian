// Offline-first service worker: app shell is precached; fonts cached on first use; weather is network-first.
const VERSION = 'meridian-11';
const SHELL = ['./', 'index.html', 'styles.css', 'app.js', 'core.js', 'health.js', 'calendar.js', 'money.js', 'progress.js', 'extras.js', 'manifest.webmanifest', 'icons/mark-v2.svg', 'icons/touch-v2.png', 'icons/icon-v2-192.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.hostname === 'api.open-meteo.com') return; // live data: the app caches it itself
  e.respondWith(caches.match(req, { ignoreSearch: url.origin === location.origin }).then((hit) => hit || fetch(req).then((res) => {
    if (res.ok && (url.origin === location.origin || url.hostname.endsWith('gstatic.com') || url.hostname.endsWith('googleapis.com'))) {
      const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy));
    }
    return res;
  }).catch(() => (req.mode === 'navigate' ? caches.match('index.html') : undefined))));
});
