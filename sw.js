const CACHE = 'ng-v231';
/* perf ng-v219: slim precache (was ~2MB incl. kanji.html+512 icons every version bump).
   Stale-while-revalidate: repeat visits render instantly from cache, fresh copy
   downloads in background; forceUpdate() in index still reloads on new version. */
const FILES = ['./', './index.html', './manifest.json', './logo-3d-192.webp'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).catch(()=>{})); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))); self.clients.claim(); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (u.pathname.endsWith('/sw.js')) return;
  if (/^\/(admin|administrator|wp-admin|phpmyadmin|panel|manage|superadmin|company|teacher|dashboard)(\/|$)/.test(u.pathname)) return; /* ng-v225: never cache guessable admin/system paths */
  const put = res => { if (res && res.ok) { const c = res.clone(); caches.open(CACHE).then(x => x.put(e.request, c)).catch(()=>{}); } return res; };
  e.respondWith(caches.match(e.request).then(cached => {
    const network = fetch(e.request).then(put).catch(() => cached || caches.match('./index.html'));
    return cached || network;
  }));
});
self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (_) { d = { body: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(d.title || 'ManabiFly', { body: d.body || '', icon: './icon-192.png', badge: './icon-192.png', tag: d.url || 'manabi', renotify: true, data: { url: d.url || '#home' } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close(); const url = new URL('./' + (e.notification.data && e.notification.data.url || ''), self.registration.scope).href;
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(ws => { for (const w of ws) if ('focus' in w) { w.navigate(url).catch(() => {}); return w.focus(); } return clients.openWindow(url); }));
});
