/* Shop With Onyx service worker: makes the site installable and fast on repeat visits.
   Pages: network first (always fresh), fall back to cache when offline.
   Assets: cache first, refreshed in the background. Never caches API, payments or Supabase. */
const VERSION = 'swo-v41';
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

/* Admin alerts (web push): show the notification, even when the site is closed or the phone is locked */
self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch { d = { title: 'Shop With Onyx', body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Shop With Onyx', {
    body: d.body || '', icon: '/assets/img/brand/icon-192.png?v=6', badge: '/assets/img/brand/icon-192.png?v=6',
    tag: d.tag || undefined, renotify: true, requireInteraction: /live/.test(d.url || ''), vibrate: [120, 60, 120], data: { url: d.url || '/admin' }
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || '/admin', self.location.origin).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    const w = list.find(c => new URL(c.url).pathname.startsWith('/admin'));
    if (w) { w.focus(); return w.navigate ? w.navigate(url) : null; }
    return self.clients.openWindow(url);
  }));
});
