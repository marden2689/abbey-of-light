const CACHE_NAME = 'abbey-of-light-v25';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon.svg',
  './icon-192.png',
  './icon-512.png',
  './apple-touch-icon.png',
  './assets/illuminated/stone-wall.webp',
  './assets/illuminated/aged-oak.webp',
  './assets/illuminated/parchment.webp',
  './assets/illuminated/forged-metal.webp',
  './assets/illuminated/props/harp.webp',
  './assets/illuminated/props/kettle.webp',
  './assets/illuminated/props/mug.webp',
  './assets/illuminated/props/celtic-cross.webp',
  './assets/illuminated/props/taper-candle.webp',
  './assets/illuminated/props/quill-inkwell.webp',
  './css/tokens.css',
  './css/layout.css',
  './css/sanctuary.css',
  './css/illuminated.css',
  './js/main.js',
  './js/core/nav.js',
  './js/core/state.js',
  './js/core/audio.js',
  './js/core/unlocks.js',
  './js/core/computus-math.js',
  './js/core/visual-mode.js',
  './js/core/textures.js',
  './js/core/stained-glass.js',
  './js/data/windows-data.js',
  './js/data/plates-data.js',
  './js/data/airs-data.js',
  './js/data/library-data.js',
  './js/data/rosary-data.js',
  './js/tabs/labyrinth.js',
  './js/tabs/chapel.js',
  './js/tabs/windows.js',
  './js/tabs/scriptorium.js',
  './js/tabs/stations.js',
  './js/tabs/cloister.js',
  './js/tabs/belfry.js',
  './js/tabs/hearth.js',
  './js/tabs/computus.js',
  './js/tabs/cell.js',
  './js/tabs/library.js',
  './js/tabs/rosary.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  const isCodeOrDoc =
    req.mode === 'navigate' ||
    /\.(?:html|js|mjs|css|json)$/i.test(url.pathname) ||
    url.pathname.endsWith('/');

  if (isCodeOrDoc) {
    // Network-first for HTML/JS/CSS so online reloads never serve stale mismatched ES modules
    event.respondWith(
      fetch(req).then((res) => {
        if (res && res.status === 200 && res.type === 'basic') {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, clone));
        }
        return res;
      }).catch(() =>
        caches.match(req).then((cached) => cached || (req.mode === 'navigate' ? caches.match('./index.html') : undefined))
      )
    );
    return;
  }

  // Cache-first with background refresh for static images/icons
  event.respondWith(
    caches.match(req).then((cached) => {
      const networkFetch = fetch(req).then((res) => {
        if (res && res.status === 200 && res.type === 'basic') {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, clone));
        }
        return res;
      }).catch(() => cached);
      return cached || networkFetch;
    })
  );
});
