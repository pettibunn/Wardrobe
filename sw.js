// Keeps the app on the phone so it opens without internet, and shows photos from the phone's own storage.
const VERSION = '7'; // the same number as APP in index.html
const SHELL = 'shell-' + VERSION, ENGINE = 'engine-1';
const shell = ['./', 'flat.js', 'net.js', 'manifest.webmanifest', 'font-latin.woff2', 'font-latin-ext.woff2', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'icon-mask.png'];
// The large photo cut-out files rarely change, so an update of the app does not download them again.
const engine = ['cut/ort.wasm.min.js', 'cut/ort-wasm-simd-threaded.mjs', 'cut/ort-wasm-simd-threaded.wasm', 'cut/u2netp.wasm'];

self.addEventListener('install', e => e.waitUntil((async () => {
  await (await caches.open(SHELL)).addAll(shell.map(u => new Request(u, { cache: 'reload' })));
  const c = await caches.open(ENGINE);
  for (const u of engine) if (!await c.match(u)) await c.add(u);
})()));

self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== SHELL && k !== ENGINE) await caches.delete(k);
  await self.clients.claim();
})()));

self.addEventListener('message', e => { if (e.data === 'go') self.skipWaiting(); });

const open = () => new Promise((yes, no) => {
  const r = indexedDB.open('wardrobe', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('kv');
  r.onsuccess = () => yes(r.result);
  r.onerror = () => no(r.error);
});

async function picture(id) {
  const db = await open();
  try {
    const p = await new Promise((yes, no) => {
      const q = db.transaction('kv').objectStore('kv').get('pic:' + id);
      q.onsuccess = () => yes(q.result);
      q.onerror = () => no(q.error);
    });
    return p ? new Response(p.buf, { headers: { 'Content-Type': p.type, 'Cache-Control': 'max-age=31536000, immutable' } }) : new Response('', { status: 404 });
  } finally { db.close(); }
}

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url), root = new URL('./', self.location).pathname;
  if (u.origin !== self.location.origin || e.request.method !== 'GET' || !u.pathname.startsWith(root)) return;
  const path = u.pathname.slice(root.length);
  if (path === 'update.html') return;
  if (path.startsWith('pics/')) return e.respondWith(picture(path.slice(5)));
  e.respondWith((async () => {
    const hit = await caches.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true });
    return hit || fetch(e.request);
  })());
});
