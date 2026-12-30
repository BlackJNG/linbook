// 布克 AI Service Worker —— 书库/脚本优先网络，离线回退缓存
const CACHE = 'bukai-v8';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './css/style.css',
  './js/icons.js',
  './js/data.js',
  './js/books-v2.js',
  './js/video-covers.js',
  './js/pinyin-audio.js',
  './js/games.js',
  './js/app.js',
  './icons/icon-192.png',
  './icons/icon-512.png'
];
// 书库与程序脚本必须拿最新，避免去重/分类更新被旧缓存挡住
const LIVE = /\/(data\/books\.json|js\/books-v2\.js|js\/app\.js|js\/data\.js|sw\.js|update\.json|res-manifest\.json)(\?|$)/;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;
  if (LIVE.test(url.pathname)) {
    // 网络优先：拿到新版立即覆盖缓存，断网时才回退
    e.respondWith(
      fetch(e.request).then((res) => {
        if (res && res.status === 200) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copy));
        }
        return res;
      }).catch(() => caches.match(e.request))
    );
    return;
  }
  e.respondWith(
    caches.match(e.request).then((cached) => {
      const network = fetch(e.request).then((res) => {
        if (res && res.status === 200) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copy));
        }
        return res;
      }).catch(() => cached);
      return cached || network;
    })
  );
});
