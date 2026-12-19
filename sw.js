/* 내 근무표 - 오프라인용 서비스 워커
   화면 파일은 인터넷이 되면 새 버전을 받고, 안 되면 저장해 둔 것을 씁니다.
   글자 인식 엔진 파일은 처음 받은 것을 계속 씁니다. */
const VER = 'v10';                    // 화면을 고치면 이 값과 index.html의 APP_VER를 같이 올리기
const ENGINE_VER = '1';              // 글자 인식 엔진을 바꿀 때만 올리기 (12MB를 다시 받음)
const SHELL = 'duty-shell-' + VER, ENGINE = 'duty-engine-' + ENGINE_VER;
const SHELL_FILES = ['./', './index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/maskable-512.png', './icons/apple-touch-icon.png', './icons/favicon-32.png'];
const ENGINE_FILES = ['./tess/tesseract.min.js', './tess/worker.js', './tess/core/tesseract-core-simd-lstm.wasm.js', './tess/lang/kor.traineddata.gz.b64.txt', './tess/lang/eng.traineddata.gz.b64.txt'];

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    await (await caches.open(SHELL)).addAll(SHELL_FILES);
    try { await (await caches.open(ENGINE)).addAll(ENGINE_FILES); } catch (err) {}   // 엔진은 실패해도 설치는 진행
    self.skipWaiting();
  })());
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (![SHELL, ENGINE].includes(k)) await caches.delete(k);
    await self.clients.claim();
  })());
});
// 화면이 '지금 버전이 뭐야?' 하고 물어보면 대답 (새 버전 알림에 사용)
self.addEventListener('message', e => { if (e.data === 'ver' && e.ports[0]) e.ports[0].postMessage(VER); });
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // 글꼴(Pretendard): 한 번 받으면 저장해 두고 씀
  if (url.hostname === 'cdn.jsdelivr.net') {
    e.respondWith(caches.open(SHELL).then(async c => (await c.match(req)) || fetch(req).then(r => { if (r.ok || r.type === 'opaque') c.put(req, r.clone()); return r; })));
    return;
  }
  if (url.origin !== location.origin) return;
  if (url.pathname.includes('/tess/')) {   // 엔진: 저장한 것 우선
    e.respondWith(caches.open(ENGINE).then(async c => (await c.match(req)) || fetch(req).then(r => { if (r.ok) c.put(req, r.clone()); return r; })));
    return;
  }
  // 화면: 새 버전 우선, 안 되면 저장한 것
  e.respondWith(fetch(req).then(r => { if (r.ok) caches.open(SHELL).then(c => c.put(req, r.clone())); return r; })
    .catch(async () => (await caches.match(req)) || (req.mode === 'navigate' ? caches.match('./index.html') : Response.error())));
});
