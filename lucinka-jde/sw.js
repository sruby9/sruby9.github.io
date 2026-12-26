/* Offline: nejdřív síť (ať je vždy nová verze), bez signálu poslední uložená. */
const SKLAD = 'lucinka-jde';
const SOUBORY = ['./', 'index.html', 'manifest.webmanifest',
  ...['styl.css', 'config.js', 'texty.js', 'logika.js', 'zvuk.js', 'scena.js', 'hra.js', 'hlaska.mp3', 'volani-1.mp3', 'volani-2.mp3', 'volani-3.mp3', 'volani-4.mp3', 'volani-5.mp3', 'ikona-180.png', 'ikona-192.png', 'ikona-512.png',
    'grenze-gotisch-latin-wght-normal.woff2', 'grenze-gotisch-latin-ext-wght-normal.woff2',
    'rubik-latin-wght-normal.woff2', 'rubik-latin-ext-wght-normal.woff2'].map(s => 'assets/' + s)];

self.addEventListener('install', e => e.waitUntil(caches.open(SKLAD).then(c => c.addAll(SOUBORY)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(o => {
    if (o.status === 200) { const kopie = o.clone(); e.waitUntil(caches.open(SKLAD).then(c => c.put(e.request, kopie))); }
    return o;
  }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(o => o || Response.error())));
});
