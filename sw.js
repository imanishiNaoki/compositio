/* 度数で読む音楽理論：オフラインで開くための仕組み
   画面はまずネットから最新を取り、つながらない時や3秒待っても来ない時は控えで開く。
   だから index.html を差し替えるだけで更新が届き、このファイルの版番号を上げる必要はない。
   CORE のファイル名を変えた時だけ、APP の数字も変える。 */
const PREFIX = 'degree-theory-';
const APP = PREFIX + 'app-1';
const FONT = PREFIX + 'font-1';
const HOME = new URL('./', self.registration.scope).href;
const CORE = ['./', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];
const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(APP)
    .then(c => c.addAll(CORE.map(u => new Request(u, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  // 同じ github.io にある別のサイトの控えは消さない
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith(PREFIX) && k !== APP && k !== FONT).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

async function newest(e, key) {
  const cache = await caches.open(APP);
  const net = fetch(key, { cache: 'no-cache' }).then(async r => {
    if (r.ok) await cache.put(key, r.clone());
    return r;
  });
  e.waitUntil(net.catch(() => {}));
  const saved = await cache.match(key);
  if (!saved) return net;
  const wait = new Promise(ok => setTimeout(ok, 3000, saved));
  return Promise.race([net.then(r => (r.ok ? r : saved)).catch(() => saved), wait]);
}

async function font(req) {
  const cache = await caches.open(FONT);
  const hit = await cache.match(req.url);
  if (hit) return hit;
  const r = await fetch(req);
  if (r.ok) await cache.put(req.url, r.clone());
  return r;
}

self.addEventListener('fetch', e => {
  const { request: q } = e;
  if (q.method !== 'GET') return;
  const u = new URL(q.url);
  if (FONT_HOSTS.includes(u.hostname)) { e.respondWith(font(q)); return; }
  if (u.origin !== location.origin) return;
  const path = u.origin + u.pathname;
  if (path === HOME || path === HOME + 'index.html') { e.respondWith(newest(e, HOME)); return; }
  if (CORE.some(c => new URL(c, HOME).href === path)) e.respondWith(newest(e, path));
});
