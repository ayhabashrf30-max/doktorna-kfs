/* Doktorna KFS service worker — v18
   index.html: network-first (updates show immediately, cache is offline fallback)
   images/icons/fonts: cache-first with background refresh */
const VERSION = 'doktorna-v18';
const SHELL_CACHE = VERSION + '-shell';
const ASSET_CACHE = VERSION + '-assets';

const SHELL = [
  '/',
  '/index.html',
  '/manifest.json',
  '/icon-192.png',
  '/icon-512.png',
  '/maskable-512.png'
];

const IMAGES = [
  '/img/logo.webp',
  '/img/logo-full.webp',
  '/img/hero.webp',
  '/img/doctor.webp',
  '/img/hospital.webp',
  '/img/pharmacy.webp',
  '/img/lab.webp',
  '/img/radiology.webp',
  '/img/center.webp',
  '/img/nursery.webp',
  '/img/nursing.webp',
  '/img/physio.webp',
  '/img/speech.webp'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    Promise.all([
      caches.open(SHELL_CACHE).then((c) =>
        Promise.allSettled(SHELL.map((u) => c.add(u)))
      ),
      caches.open(ASSET_CACHE).then((c) =>
        Promise.allSettled(IMAGES.map((u) => c.add(u)))
      )
    ]).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  const sameOrigin = url.origin === self.location.origin;
  const isFont = url.hostname === 'fonts.googleapis.com' ||
                 url.hostname === 'fonts.gstatic.com';

  /* Page loads / index.html: network-first so new versions appear at once */
  if (sameOrigin && (req.mode === 'navigate' ||
      url.pathname === '/' || url.pathname === '/index.html')) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(SHELL_CACHE).then((c) => c.put('/index.html', copy));
          return res;
        })
        .catch(() => caches.match('/index.html'))
    );
    return;
  }

  /* Images, icons, manifest, fonts: cache-first, refresh in background */
  if ((sameOrigin && /\.(webp|png|jpg|jpeg|svg|ico|json)$/.test(url.pathname)) || isFont) {
    event.respondWith(
      caches.match(req).then((cached) => {
        const network = fetch(req)
          .then((res) => {
            if (res && (res.ok || res.type === 'opaque')) {
              const copy = res.clone();
              caches.open(ASSET_CACHE).then((c) => c.put(req, copy));
            }
            return res;
          })
          .catch(() => cached);
        return cached || network;
      })
    );
    return;
  }

  /* Everything else (maps, WhatsApp, external links): straight to network */
});
