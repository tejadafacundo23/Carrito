/* Service worker de Changuito: deja la app disponible sin conexión
   y garantiza que, con internet, siempre se vea la última versión. */
const CACHE = 'changuito-v4';
const ASSETS = [
  './',
  './index.html',
  './privacy.html',
  './css/styles.css',
  './js/db.js',
  './js/cloud.js',
  './js/app.js',
  './firebase-config.js',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
  './icons/favicon.png',
  './vendor/firebase/firebase-app.js',
  './vendor/firebase/firebase-auth.js',
  './vendor/firebase/firebase-firestore.js'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (e) => {
  if (e.data === 'skipWaiting') self.skipWaiting();
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // Firebase y demás van directo a la red

  // Librerías grandes y estáticas (SDK de Firebase, íconos): caché primero.
  const cacheFirst = url.pathname.includes('/vendor/') || url.pathname.includes('/icons/');
  if (cacheFirst) {
    e.respondWith(
      caches.match(req).then((cached) => cached || fetch(req).then((res) => {
        if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
        return res;
      }))
    );
    return;
  }

  // Todo lo demás (HTML, JS y CSS de la app, config, manifest): RED PRIMERO.
  // Con internet siempre baja lo último; sin internet, usa la copia guardada.
  // ignoreSearch: la copia se guarda sin "?v=3", así el fallback offline la
  // encuentra igual aunque la página pida el archivo versionado.
  e.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
        return res;
      })
      .catch(() => caches.match(req, { ignoreSearch: true })
        .then((r) => r || (req.mode === 'navigate' ? caches.match('./index.html') : undefined)))
  );
});
