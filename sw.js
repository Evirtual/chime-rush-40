// Offline cache for Chime Rush 40. Bump VERSION when you change any file.
const VERSION = 'chime-rush-v25';
const CORE = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-maskable-512.png', './apple-touch-icon.png', './sounds/card-fan-1.ogg', './sounds/card-place-1.ogg', './sounds/card-place-2.ogg', './sounds/chips-handle-1.ogg', './sounds/jingles_NES03.ogg', './sounds/jingles_NES08.ogg', './sounds/jingles_NES09.ogg', './sounds/jingles_NES10.ogg', './sounds/jingles_NES16.ogg', './sounds/jingles_PIZZI01.ogg', './sounds/jingles_PIZZI02.ogg', './sounds/jingles_PIZZI08.ogg', './sounds/jingles_PIZZI10.ogg', './sounds/jingles_PIZZI13.ogg', './sounds/jingles_SAX01.ogg', './sounds/jingles_SAX02.ogg', './sounds/jingles_SAX08.ogg', './sounds/jingles_SAX10.ogg', './sounds/jingles_SAX13.ogg', './sounds/jingles_STEEL01.ogg', './sounds/jingles_STEEL02.ogg', './sounds/jingles_STEEL08.ogg', './sounds/jingles_STEEL10.ogg', './sounds/jingles_STEEL13.ogg'];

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
