/* 离线缓存：只在 HTTPS 或 localhost 下由浏览器注册（浏览器安全策略要求）。
   局域网纯 HTTP 访问时不会注册，站点仍完全可用，只是没有离线缓存。
   同步接口 /api/* 一律不缓存，进度始终以服务器为准。 */
var CACHE = 'beibei-v19';
var ASSETS = [
  './', './index.html', './manifest.webmanifest',
  './assets/css/style.css', './assets/css/legacy.css',
  './assets/icon.svg',
  './assets/js/core/compat.js',
  './assets/js/data/pinyin-data.js',
  './assets/js/core/utils.js', './assets/js/core/store.js', './assets/js/core/sync.js',
  './assets/js/core/azure.js', './assets/js/core/speech.js', './assets/js/core/pinyin.js', './assets/js/core/sprites.js',
  './assets/js/core/ui.js', './assets/js/core/router.js', './assets/js/core/tv.js',
  './assets/js/data/schema.js', './assets/js/core/model.js',
  './assets/js/data/subjects.js',
  './assets/js/views/home.js', './assets/js/views/daily.js', './assets/js/views/review.js',
  './assets/js/views/reading.js', './assets/js/views/unknown.js', './assets/js/views/learned.js',
  './assets/js/views/partners.js', './assets/js/views/parent.js', './assets/js/views/subject.js',
  './assets/js/app.js'
];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(ASSETS); })
    .then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE; })
      .map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url;
  try { url = new URL(req.url); } catch (err) { return; }
  if (url.origin !== self.location.origin) return;
  if (url.pathname.indexOf('/api/') === 0) return; // 进度数据不进缓存
  /* 网络优先，失败回退缓存：服务器更新后客户端能及时拿到新版本，
     避免旧的「缓存优先」让投影一直显示旧界面（用户反馈更新镜像后没变化）。
     离线时才走缓存，保证断网可用。 */
  e.respondWith(
    fetch(req).then(function (res) {
      if (res && res.ok && res.type === 'basic') {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put(req, copy); });
      }
      return res;
    }).catch(function () {
      return caches.match(req).then(function (hit) { return hit || Response.error(); });
    })
  );
});
