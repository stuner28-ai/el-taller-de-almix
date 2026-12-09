/* Caché para usar la app sin conexión. Cambia VERSION al publicar cambios grandes. */
const VERSION = 'almix-v101';
const SHELL = ['./', './index.html', './manifest.json', './icon.svg', './icon-192.png', './icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  // Datos en vivo (mapas, elevación, búsquedas): siempre de la red
  if (/nominatim|overpass|elevation-tiles|maps\.mail\.ru|kumi\.systems|private\.coffee/.test(u.hostname + u.pathname)) return;
  // Página propia: red primero (para recibir actualizaciones), caché si no hay conexión
  if (u.origin === location.origin) {
    e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(VERSION).then(k => k.put(e.request, c)); return r; }).catch(() => caches.match(e.request).then(r => r || caches.match('./index.html'))));
    return;
  }
  // Librerías y tipografías (jsdelivr, Google Fonts): caché primero
  if (/jsdelivr\.net|fonts\.googleapis\.com|fonts\.gstatic\.com/.test(u.hostname)) {
    e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(res => { const c = res.clone(); caches.open(VERSION).then(k => k.put(e.request, c)); return res; })));
  }
});
