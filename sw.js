const CACHE = 'ng-v33';
const FILES = ['./', './index.html', './kanji.html', './manifest.json', './icon-192.png', './icon-512.png', './data/i18n.json'];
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
