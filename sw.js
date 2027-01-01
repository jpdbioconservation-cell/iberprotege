/* IberProtege — service worker (offline app shell). Las fotos de Wikimedia van por red. */
const CACHE = 'iberprotege-v56-1';
const APP = ['./', './index.html'];                       // imprescindibles
const RESTO = [
  './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png',
  './icons/icon-192-maskable.png', './icons/icon-512-maskable.png',
  './icons/apple-touch-icon-180.png', './icons/favicon-32.png'
];
const nuevo = u => new Request(u, { cache: 'reload' });   // siempre la copia del servidor, no la del navegador
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c =>
    c.addAll(APP.map(nuevo))                              // si falla, no se instala y sigue la versión anterior
      .then(() => Promise.all(RESTO.map(u => c.add(nuevo(u)).catch(() => {}))))
  ).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(ks => Promise.all(ks.map(k => (k !== CACHE && k.startsWith('iberprotege-')) && caches.delete(k))))
      .then(() => self.clients.claim())
  );
});
const guardada = () => caches.match('./index.html').then(r => r || caches.match('./'));
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;             // Wikimedia y externos: red directa, sin caché
  if (req.mode === 'navigate' && !/\.pdf$/i.test(url.pathname)) {
    /* primero la red; si falla o tarda más de 6 segundos, la copia guardada */
    e.respondWith(new Promise(res => {
      let hecho = false; const da = r => { if (!hecho && r) { hecho = true; res(r); } };
      const espera = setTimeout(() => guardada().then(da), 6000);
      fetch(req).then(r => { clearTimeout(espera); if (r.ok) da(r); else guardada().then(g => da(g || r)); })
        .catch(() => { clearTimeout(espera); guardada().then(g => da(g || Response.error())); });
    }));
    return;
  }
  e.respondWith(caches.match(req).then(r => r || fetch(req)));
});
