const V = 'a1-v9';
const FILES = ['./', 'index.html', 'style.css', 'app.js', 'extra.js', 'manifest.webmanifest', 'content.json', 'audio-index.json', 'audio-neutral.bin', 'audio-der.bin', 'audio-die.bin', 'audio-das.bin', 'audio-fix.bin', 'icon-192.png', 'icon-512.png', 'icon-maskable.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request).catch(() => caches.match('index.html'))));
});
