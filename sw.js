const CACHE_NAME = 'nihongo-360-v15';
const ASSETS = [
  './',
  './index.html',
  './styles.css',
  './manifest.json',
  './icon.svg',
  './js/app.js',
  './js/audio.js',
  './js/canvas.js',
  './js/lofi.js',
  './js/oshi.js',
  './js/qrcode.js',
  './js/srs.js',
  './js/sync.js',
  './js/data/kana.js',
  './js/data/kanji.js',
  './js/data/grammar.js',
  './js/data/travel.js',
  './js/data/vocab.js',
  './js/data/vocaloid.js',
  './js/data/vocaloid_pack2.js',
  './js/data/vocaloid_pack3.js',
  './js/data/vocaloid_pack4.js',
  './js/data/ado.js',
  './js/data/chorus_breakdowns.js',
  './js/data/vocaloid_videos.js',
  './js/data/curriculum.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).catch(() => {})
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
  const url = new URL(event.request.url);
  if (url.pathname.includes('/api/') || url.origin !== self.location.origin || event.request.method !== 'GET') {
    return;
  }
  event.respondWith(
    fetch(event.request)
      .then((res) => {
        const clone = res.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone)).catch(() => {});
        return res;
      })
      .catch(() => caches.match(event.request))
  );
});
