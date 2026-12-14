/* Shop With Onyx service worker: makes the site installable and fast on repeat visits.
   Pages: network first (always fresh), fall back to cache when offline.
   Assets: cache first, refreshed in the background. Never caches API, payments or Supabase. */
const VERSION = 'swo-v28';
const CORE = ['/', '/offline', '/assets/css/store.css', '/assets/css/pages.css', '/assets/js/core.js', '/assets/vendor/supabase.js', '/assets/img/brand/mark.png?v=6', '/assets/img/brand/wordmark.svg?v=6', '/assets/img/brand/icon-192.png?v=6'];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(CORE)).catch(() => {}).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin || url.pathname.startsWith('/api/')) return;
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(r => { const copy = r.clone(); caches.open(VERSION).then(c => c.put(req, copy)); return r; })
      .catch(() => caches.match(req).then(r => r || caches.match('/offline') || caches.match('/'))));
    return;
  }
  if (url.pathname.startsWith('/assets/')) {
    e.respondWith(caches.match(req).then(hit => {
      const net = fetch(req).then(r => { if (r.ok) { const copy = r.clone(); caches.open(VERSION).then(c => c.put(req, copy)); } return r; }).catch(() => hit);
      return hit || net;
    }));
  }
});
