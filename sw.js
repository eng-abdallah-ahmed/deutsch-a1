const V = 'a1-v33';
const AUDIO = 'a1-audio';
const SHELL = ['./', 'index.html', 'style.css', 'app.js', 'extra.js', 'manifest.webmanifest', 'content.json', 'audio-index.json', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'icon-maskable.png'];
const BINS = ['audio-v3.bin', 'audio-v4.bin', 'audio-v5.bin', 'audio-v6.bin'];

async function refreshShell() {
  const c = await caches.open(V);
  await Promise.all(SHELL.map(async f => {
    try { const res = await fetch(new Request(f, { cache: 'reload' })); if (res && res.ok) await c.put(f, res.clone()); } catch (e) { }
  }));
}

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

self.addEventListener('message', e => {
  if (e.data === 'SKIP_WAITING') self.skipWaiting();
  if (e.data === 'REFRESH') {
    e.waitUntil((async () => { await refreshShell(); if (e.source) e.source.postMessage('REFRESHED'); })());
  }
});

const isAudio = u => /\/audio-v\d+\.bin$/.test(u.pathname);

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.origin !== self.location.origin) return;
  // the version probe always goes to the network
  if (/\/version\.json$/.test(u.pathname)) return;

  // pages: paint from the cached copy straight away, refresh it in the background
  if (r.mode === 'navigate') {
    const bg = (async () => {
      try {
        const res = await fetch(new Request(r, { cache: 'no-cache' }));
        if (res && res.ok) { const c = await caches.open(V); await c.put('./', res.clone()); }
      } catch (err) { }
    })();
    e.waitUntil(bg);
    e.respondWith((async () => {
      const c = await caches.open(V);
      const hit = (await c.match('./', { ignoreSearch: true })) || (await c.match('index.html'));
      if (hit) return hit;
      try { return await fetch(r); } catch (err) { return Response.error(); }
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

  // everything else: stale-while-revalidate - serve the cached copy at once,
  // update it in the background so the next open is current.
  const bg = (async () => {
    try {
      const res = await fetch(new Request(r, { cache: 'no-cache' }));
      if (res && res.ok) { const c = await caches.open(V); await c.put(r, res.clone()); }
    } catch (err) { }
  })();
  e.waitUntil(bg);
  e.respondWith((async () => {
    const c = await caches.open(V);
    const hit = await c.match(r, { ignoreSearch: true });
    if (hit) return hit;
    try { return await fetch(r); } catch (err) {
      return (await c.match('index.html')) || Response.error();
    }
  })());
});
