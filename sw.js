// 앱 파일을 캐시해서 오프라인에서도 열리게 함 (온라인이면 항상 최신 파일 우선)
const CACHE = 'english-coach-v61';
const SHELL = ['./', 'index.html', 'style.css', 'app.js', 'data.js', 'data_ja.js', 'data_zh.js', 'keymean.js', 'manifest.webmanifest', 'config.js', 'cloud.js', 'vendor/supabase.js', 'icons/icon-192.png', 'icons/icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin || req.headers.has('range')) return;   // 영상(Range 요청)은 브라우저가 직접 처리   // API 호출 등은 건드리지 않음
  e.respondWith(
    fetch(req, { cache: 'no-cache' }).then(res => { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); return res; })
      .catch(() => caches.match(req).then(r => r || caches.match('index.html')))
  );
});
