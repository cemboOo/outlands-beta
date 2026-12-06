/* OUTLANDS service worker (hand-written). BUILD_ID is stamped at build time by vite.config.ts.
   All paths are relative to the SW scope, so the app works at "/" (dev) and under a sub-path (GitHub Pages). */
const BUILD_ID = 'mxceqapm';
const CACHE = 'outlands-' + BUILD_ID;
const BASE = new URL(self.registration ? self.registration.scope : './', self.location.href).pathname; // e.g. "/outlands-beta/"
const SHELL = ['', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/favicon-32.png'].map((p) => BASE + p);

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()).catch(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('outlands-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // never touch cross-origin traffic (map tiles etc.)
  if (url.origin !== self.location.origin) return;
  if (!url.pathname.startsWith(BASE)) return;
  const rel = url.pathname.slice(BASE.length);
  if (rel === 'sw.js') return;

  // navigations: network-first, offline fallback to cached shell
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(BASE, copy)); }
          return res;
        })
        .catch(() => caches.match(BASE).then((r) => r || new Response('Offline', { status: 503, headers: { 'Content-Type': 'text/plain' } }))),
    );
    return;
  }

  // hashed assets, icons, manifest: cache-first
  if (rel.startsWith('assets/') || rel.startsWith('icons/') || rel === 'manifest.webmanifest') {
    e.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
        return res;
      })),
    );
  }
});
