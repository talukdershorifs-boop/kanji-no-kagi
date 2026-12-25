const CACHE = 'ng-v213';
const FILES = ['./', './index.html', './kanji.html', './manifest.json', './icon-192.png', './icon-512.png', './data/i18n.json','./privacy.html','./terms.html','./icon-maskable-512.png','./logo-3d-192.webp','./logo-3d-512.webp'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))); self.clients.claim(); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return; // API & other sites: straight to network
  const put = res => { if (res.ok) { const c = res.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); } return res; };
  if (/\.(webp|png|pdf|svg)$/.test(u.pathname)) { // images: cache first
    e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(put)));
  } else { // pages & data: network first, offline fallback
    e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(put).catch(() => caches.match(e.request).then(r => r || caches.match('./index.html'))));
  }
});
// Phone notifications from the server (meetings, lessons, announcements)
self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (_) { d = { body: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(d.title || 'ManabiFly', { body: d.body || '', icon: './icon-192.png', badge: './icon-192.png', tag: d.url || 'manabi', renotify: true, data: { url: d.url || '#home' } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close(); const url = new URL('./' + (e.notification.data && e.notification.data.url || ''), self.registration.scope).href;
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(ws => { for (const w of ws) if ('focus' in w) { w.navigate(url).catch(() => {}); return w.focus(); } return clients.openWindow(url); }));
});
