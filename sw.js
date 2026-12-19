// Offline cache for Chime Rush 40. Bump VERSION when you change any file.
const VERSION = 'chime-rush-v7';
const CORE = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-maskable-512.png', './apple-touch-icon.png', './sounds/card-fan-1.ogg', './sounds/card-place-1.ogg', './sounds/card-place-2.ogg', './sounds/chip-lay-1.ogg', './sounds/chip-lay-2.ogg', './sounds/chip-lay-3.ogg', './sounds/chips-collide-1.ogg', './sounds/chips-collide-2.ogg', './sounds/chips-collide-3.ogg', './sounds/chips-collide-4.ogg', './sounds/chips-handle-1.ogg', './sounds/chips-handle-5.ogg', './sounds/chips-stack-3.ogg'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Game files: network first so updates show, cache when offline.
  if (url.origin === location.origin) {
    e.respondWith(fetch(req).then(res => {
      const copy = res.clone();
      caches.open(VERSION).then(c => c.put(req, copy));
      return res;
    }).catch(() => caches.match(req).then(r => r || caches.match('./index.html'))));
    return;
  }
  // Google Fonts: cache first.
  if (url.hostname.endsWith('fonts.googleapis.com') || url.hostname.endsWith('fonts.gstatic.com')) {
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => {
      const copy = res.clone();
      caches.open(VERSION).then(c => c.put(req, copy));
      return res;
    })));
  }
});
