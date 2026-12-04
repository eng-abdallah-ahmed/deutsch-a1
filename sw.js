const V = 'a1-v21';
const AUDIO = 'a1-audio';
const SHELL = ['./', 'index.html', 'style.css', 'app.js', 'extra.js', 'manifest.webmanifest', 'content.json', 'audio-index.json', 'icon-192.png', 'icon-512.png', 'icon-maskable.png'];
const BINS = ['audio-v3.bin', 'audio-v4.bin', 'audio-v5.bin', 'audio-v6.bin'];

// install: cache the app shell only, one file at a time, so a single slow or
// missing file can never block the whole install (audio is cached on demand).
self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(V);
    await Promise.all(SHELL.map(async f => {
      try { await c.add(new Request(f, { cache: 'reload' })); } catch (err) { }
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const ks = await caches.keys();
    await Promise.all(ks.filter(k => k !== V && k !== AUDIO).map(k => caches.delete(k)));
    // drop cached audio whose bytes no longer match the deployed file
    try {
      const a = await caches.open(AUDIO);
      await Promise.all(BINS.map(async b => {
        const hit = await a.match(b);
        if (!hit) return;
        try {
          const h = await fetch(b, { method: 'HEAD', cache: 'no-store' });
          const len = +h.headers.get('content-length');
          const have = +(hit.headers.get('content-length') || (await hit.clone().arrayBuffer()).byteLength);
          if (len && have && len !== have) await a.delete(b);
        } catch (err) { }
      }));
    } catch (err) { }
    await self.clients.claim();
  })());
});

self.addEventListener('message', e => { if (e.data === 'SKIP_WAITING') self.skipWaiting(); });

const isAudio = u => /\/audio-v\d+\.bin$/.test(u.pathname);

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.origin !== self.location.origin) return;

  // pages: network first (so a new version shows up straight away), cache as offline fallback
  if (r.mode === 'navigate') {
    e.respondWith((async () => {
      try {
        const net = await Promise.race([
          fetch(r),
          new Promise((_, rej) => setTimeout(() => rej(new Error('slow')), 8000))
        ]);
        if (net && net.ok) {
          const c = await caches.open(V);
          c.put('./', net.clone());
          return net;
        }
        throw new Error('bad response');
      } catch (err) {
        const c = await caches.open(V);
        return (await c.match('./', { ignoreSearch: true })) || (await c.match('index.html')) || Response.error();
      }
    })());
    return;
  }

  // audio packs: cached the first time they are used, kept across app updates
  if (isAudio(u)) {
    e.respondWith((async () => {
      const a = await caches.open(AUDIO);
      const hit = await a.match(r, { ignoreSearch: true });
      if (hit) return hit;
      try {
        const net = await fetch(r);
        if (net && net.ok) a.put(r, net.clone());
        return net;
      } catch (err) {
        return Response.error();
      }
    })());
    return;
  }

  // everything else: network first (a new deploy is always picked up), cache only as offline fallback
  e.respondWith((async () => {
    const c = await caches.open(V);
    try {
      const net = await Promise.race([
        fetch(new Request(r, { cache: 'no-cache' })),
        new Promise((_, rej) => setTimeout(() => rej(new Error('slow')), 6000))
      ]);
      if (net && net.ok) c.put(r, net.clone());
      return net;
    } catch (err) {
      return (await c.match(r, { ignoreSearch: true })) || (await c.match('index.html')) || Response.error();
    }
  })());
});
