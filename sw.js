// Astralis service worker: caches the app shell, keeps content fresh, and serves saved audio offline.
// Saved audio is answered with byte ranges (206), which iPhone Safari needs to play media from a cache.
const BUILD = '__BUILD__';
const SHELL_CACHE = `astralis-shell-${BUILD}`;
const AUDIO_CACHE = 'astralis-audio-v1';
const SHELL = ['./', 'index.html', 'css/app.css', 'js/app.js', 'js/player.js', 'js/sound.js', 'js/store.js', 'js/tools.js',
  'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png', 'assets/chime.mp3', 'content/manifest.json'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(SHELL_CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('astralis-shell-') && k !== SHELL_CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

async function ranged(request, response) {
  const range = request.headers.get('range');
  if (!range) return response;
  const buf = await response.arrayBuffer();
  const size = buf.byteLength;
  const m = /bytes=(\d*)-(\d*)/.exec(range) || [];
  let start = m[1] ? parseInt(m[1], 10) : 0;
  let end = m[2] ? parseInt(m[2], 10) : size - 1;
  if (!m[1] && m[2]) { start = Math.max(0, size - parseInt(m[2], 10)); end = size - 1; }
  end = Math.min(end, size - 1);
  return new Response(buf.slice(start, end + 1), {
    status: 206, statusText: 'Partial Content',
    headers: { 'Content-Type': 'audio/mpeg', 'Content-Range': `bytes ${start}-${end}/${size}`, 'Content-Length': String(end - start + 1), 'Accept-Ranges': 'bytes' },
  });
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  // Audio: saved copies play offline; everything else streams from the network as usual.
  if (url.pathname.includes('/audio/')) {
    e.respondWith((async () => {
      const c = await caches.open(AUDIO_CACHE);
      const hit = await c.match(url.pathname.replace(/^.*?(audio\/)/, '$1')) || await c.match(req.url) || await c.match(url.pathname);
      return hit ? ranged(req, hit) : fetch(req);
    })());
    return;
  }

  // Content and the page itself: network first so new sessions appear, cache as a fallback.
  if (url.pathname.includes('/content/') || req.mode === 'navigate') {
    e.respondWith((async () => {
      try {
        const fresh = await fetch(req, { cache: 'no-cache' });
        if (fresh.ok) { const c = await caches.open(SHELL_CACHE); c.put(req, fresh.clone()); }
        return fresh;
      } catch {
        return (await caches.match(req, { ignoreSearch: true })) || (await caches.match('index.html'));
      }
    })());
    return;
  }

  // App shell: cache first.
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req).then(res => {
    if (res.ok) caches.open(SHELL_CACHE).then(c => c.put(req, res.clone()));
    return res;
  })));
});
