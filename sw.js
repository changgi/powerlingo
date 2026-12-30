/* sw.js — 서비스 워커. 앱으로 설치되게 하고, 인터넷이 없을 때도 마지막 화면(index.html)을 열어 준다
   · 페이지·아이콘·manifest만 캐시. /api 요청과 Supabase·ElevenLabs·AI 같은 다른 사이트 요청은 건드리지 않는다
   · 새 버전을 배포하면 다음 방문 때 새 파일을 받고 이전 캐시를 지운다 */
const VERSION = 'mylingo-v3';
const SHELL = ['/', '/index.html', '/manifest.json', '/favicon.ico', '/favicon-32x32.png', '/favicon-16x16.png', '/apple-touch-icon.png', '/android-chrome-192x192.png', '/android-chrome-512x512.png'];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).catch(() => {}).then(() => self.skipWaiting()));  // nextsast:ignore KR-GOV-KISA-4-03-EXCEPT-001 — 서비스워커 설치 단계 — 캐시 실패해도 설치를 막지 않음
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const req = event.request; const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;   // 다른 사이트(Supabase 등)는 그대로
  if (url.pathname.startsWith('/api/') || url.pathname === '/login') return;  // 서버 함수·로그인은 캐시하지 않는다
  if (req.mode === 'navigate') {                                            // 페이지: 네트워크 먼저, 안 되면 캐시된 index.html
    event.respondWith(fetch(req).then(r => {
      // 앱 첫 화면(/)만 index.html 사본으로 저장한다. /expand/ 같은 다른 화면이 사본을 덮어쓰지 않게 경로를 확인한다
      if (r.ok && (url.pathname === '/' || url.pathname === '/index.html') && !/no-store/i.test(r.headers.get('cache-control') || '')) { const copy = r.clone(); caches.open(VERSION).then(c => c.put('/index.html', copy)).catch(() => {}); }  // nextsast:ignore KR-GOV-KISA-4-03-EXCEPT-001 — 캐시 갱신 실패를 무시하는 서비스워커 — 온라인 응답은 그대로 반환
      return r;
    }).catch(() => caches.match('/index.html')));
    return;
  }
  event.respondWith(caches.match(req).then(hit => {                        // 아이콘·manifest: 캐시 먼저, 뒤에서 새로 받아 둔다
    const refresh = fetch(req).then(r => { if (r.ok) caches.open(VERSION).then(c => c.put(req, r.clone())).catch(() => {}); return r; }).catch(() => hit);  // nextsast:ignore KR-GOV-KISA-4-03-EXCEPT-001 — 백그라운드 캐시 갱신 실패 무시 — 응답은 이미 반환
    return hit || refresh;
  }));
});
