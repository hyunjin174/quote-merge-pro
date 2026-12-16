import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import crypto from 'node:crypto'

// 빌드 산출물 목록으로 서비스 워커(sw.js)를 만들어 dist/에 넣는다.
function qmpServiceWorker() {
  return {
    name: 'qmp-service-worker',
    apply: 'build',
    enforce: 'post',
    generateBundle(_options, bundle) {
      const files = Object.keys(bundle)
        .filter((f) => f === 'index.html' || /\.(js|css)$/.test(f))
        .map((f) => `./${f}`)
      const core = Array.from(
        new Set([
          './',
          ...files,
          './manifest.webmanifest',
          './icons/icon-192.png',
          './icons/icon-512.png',
          './icons/apple-touch-icon.png'
        ])
      )
      const version = crypto.createHash('sha1').update(JSON.stringify(core)).digest('hex').slice(0, 10)
      const source = `/* 견적서 통합 변환기 PWA 서비스 워커 (자동 생성) */
const CACHE = 'qmp-pwa-${version}';
const CORE = ${JSON.stringify(core)};

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(CORE.map((u) => new URL(u, self.location.href).href))).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('qmp-pwa-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.mode === 'navigate') {
    // 페이지 이동은 네트워크 우선, 오프라인이면 캐시된 index.html
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put(req, copy));
          return res;
        })
        .catch(() =>
          caches.match(req).then((hit) => hit || caches.match(new URL('./index.html', self.location.href).href))
        )
    );
    return;
  }

  // 정적 자산은 캐시 우선(없으면 네트워크 후 캐시 저장)
  event.respondWith(
    caches.match(req).then((hit) => {
      if (hit) return hit;
      return fetch(req).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put(req, copy));
        }
        return res;
      });
    })
  );
});
`
      this.emitFile({ type: 'asset', fileName: 'sw.js', source })
    }
  }
}

// GitHub Pages project site: https://hyunjin174.github.io/quote-merge-pro/
export default defineConfig({
  base: '/quote-merge-pro/',
  plugins: [react(), qmpServiceWorker()],
  build: {
    outDir: 'dist',
    chunkSizeWarningLimit: 2500
  }
})
