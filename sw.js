const CACHE_NAME = 'fretlab-v17';
const SF_CACHE_NAME = 'fretlab-soundfonts-v1';
const ASSETS = [
  './',
  './index.html',
  './styles.css',
  './manifest.json',
  './icons/icon.svg',
  './js/app.js',
  './js/music.js',
  './js/audio.js',
  './js/i18n.js',
  './js/fretboard.js',
  './js/learn.js',
  './js/quiz.js',
  './js/chords.js',
  './js/playalong.js',
  './js/bass.js',
  './js/ukulele.js',
  './js/piano.js',
  './js/staff.js',
  './js/ear.js',
  './js/tools.js',
  './js/tuner.js',
  './js/stats.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k !== CACHE_NAME && k !== SF_CACHE_NAME)
          .map((k) => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (e) => {
  const url = e.request.url;
  const isSoundfont =
    url.includes('soundfont-player') ||
    url.includes('midi-js-soundfonts') ||
    url.includes('gleitz.github.io') ||
    url.includes('fastly.jsdelivr.net') ||
    url.includes('testingcf.jsdelivr.net') ||
    url.includes('unpkg.com');
  if (isSoundfont) {
    // Cache-first for external SoundFont samples so they work 100% offline after first load
    e.respondWith(
      caches.open(SF_CACHE_NAME).then((cache) =>
        cache.match(e.request).then((cached) => {
          if (cached) return cached;
          return fetch(e.request).then((resp) => {
            if (resp && resp.ok) cache.put(e.request, resp.clone());
            return resp;
          });
        })
      )
    );
    return;
  }
  e.respondWith(
    caches.match(e.request).then((cached) => cached || fetch(e.request))
  );
});
