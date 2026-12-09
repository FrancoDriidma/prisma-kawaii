/* Guarda la app en el teléfono para que abra sin internet. Los datos los guarda Firebase. */
const V = 'prisma-v9';
const BASE = ['./', 'index.html', 'app.js', 'lock.js', 'config.js', 'manifest.webmanifest', 'logo.png', 'icons/logo-512.png',
  'icons/icon-192.png', 'vendor/firebase-app-compat.js', 'vendor/firebase-auth-compat.js', 'vendor/firebase-firestore-compat.js'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(BASE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET') return;
  const propio = u.origin === location.origin, fuentes = /fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
  if (!propio && !fuentes) return; // Firebase y lo demás van directo
  // La página y la configuración: primero internet (para tener siempre la última versión), si no, lo guardado.
  if (r.mode === 'navigate' || /\/(index\.html|app\.js|lock\.js|config\.js)?$/.test(u.pathname)) {
    e.respondWith(fetch(r, { cache: 'no-cache' }).then(res => { const c = res.clone(); caches.open(V).then(x => x.put(r, c)); return res; })
      .catch(() => caches.match(r).then(m => m || caches.match('index.html'))));
    return;
  }
  // Lo demás (librerías, íconos, letras): primero lo guardado.
  e.respondWith(caches.match(r).then(m => m || fetch(r).then(res => {
    if (res.ok || res.type === 'opaque') { const c = res.clone(); caches.open(V).then(x => x.put(r, c)); }
    return res;
  })));
});
