// Net nélkül is megy: az app fájljai telepítéskor, a képek és hangok használat közben kerülnek a gyorsítótárba. Friss verzió: a hálózat az első.
const C = 'monddapp-v9';
const ALAP = ['./', 'app.css', ...'words jatekok tartalom jatekok2 hangkepzes img/lista szaj3d app mag kepernyok jatek jatekrajz beszel mondo szaj nyelv motor gyakorlas rugo hang kimond segito beszelgetes esz esz-forras lib/three.module.min'.split(' ').map(f => f + '.js'), 'font/atkinson.woff2', 'font/atkinson-ext.woff2', 'font/schibsted.woff2', 'manifest.json', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(ALAP)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('monddapp-') && x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())));
const tart = (q, r) => { if (r.ok && r.status === 200) { const m = r.clone(); caches.open(C).then(c => c.put(q, m)); } return r; };
self.addEventListener('fetch', e => {
  const q = e.request; if (q.method !== 'GET' || !q.url.startsWith(self.location.origin)) return;
  const allando = /\/(img|hang|font|lib)\/.+\.(webp|m4a|mp3|ogg|opus|webm|woff2|min\.js)$/.test(q.url);   // ezek nem változnak: gyorsítótár először; q.url, mert a hanglejátszó részletet kér, azt nem lehet eltenni
  e.respondWith(allando ? caches.match(q.url).then(m => m || fetch(q.url).then(r => tart(q.url, r))) : fetch(q).then(r => tart(q, r)).catch(() => caches.match(q, {ignoreSearch: true})));
});
