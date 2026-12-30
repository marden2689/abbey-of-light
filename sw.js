const CACHE_NAME = 'abbey-of-light-v30';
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
  './assets/data/scripture/books.json',
  './assets/data/scripture/psalms.json',
  './assets/data/scripture/matthew.json',
  './assets/data/scripture/mark.json',
  './assets/data/scripture/luke.json',
  './assets/data/scripture/john.json',
  './assets/data/scripture/acts.json',
  './assets/data/library/apostles_of_ireland.json',
  './assets/data/library/saints_british_isles.json',
  './assets/data/library/liturgical_and_gaelic_year.json',
  './assets/data/library/glossaries.json',
  './assets/data/library/legends_of_the_isles.json',
  './assets/data/library/sayings_of_the_elders.json',
  './assets/data/library/lectionary_index.json',
  './assets/data/library/lectio_divina_daily.json',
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
  './js/core/dropcap.js',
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
  './js/tabs/library-collections.js',
  './js/tabs/scripture.js',
  './js/tabs/lectio-divina.js',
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

  const isStaticData = /\/assets\/data\/.*\.json$/i.test(url.pathname);
  const isCodeOrDoc =
    !isStaticData && (
      req.mode === 'navigate' ||
      /\.(?:html|js|mjs|css|json)$/i.test(url.pathname) ||
      url.pathname.endsWith('/')
    );

  if (isCodeOrDoc) {
    // Network-First for navigation (index.html), JS/CSS modules, and manifest.json
    // Revalidates against GitHub Pages when online; falls back to cache when offline
    event.respondWith(
      fetch(req, { cache: 'no-cache' }).then((res) => {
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

  // Cache-First (with network fallback) for static media assets (images, icons, audio, fonts)
  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => {
        if (res && res.status === 200 && res.type === 'basic') {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, clone));
        }
        return res;
      });
    })
  );
});
