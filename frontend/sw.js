// Dapur Anden service worker — caches the app shell for offline use.
// Bump CACHE when any shell file changes to invalidate old caches.
const CACHE = 'dapur-anden-v2';

// App shell: everything needed to boot the UI without a network.
const SHELL = [
  './',
  'DapurAnden.html',
  'manifest.json',
  'assets/logo.png',
  'vendor/react.production.min.js',
  'vendor/react-dom.production.min.js',
  'vendor/babel.min.js',
  'api.jsx',
  'ios-frame.jsx',
  'lib.jsx',
  'screens-a.jsx',
  'screens-b.jsx',
  'app.jsx',
];

// API routes are dynamic & user-specific — never serve them from cache. '/admin'
// also covers the desktop admin page + its API (an online-only tool).
const API_PREFIXES = ['/auth', '/receipts', '/dashboard', '/settings', '/menu', '/health', '/uploads', '/admin'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return; // let writes go straight to the network

  const url = new URL(request.url);
  const sameOrigin = url.origin === self.location.origin;

  // Always hit the network for API + uploads (don't cache user data).
  if (sameOrigin && API_PREFIXES.some((p) => url.pathname.startsWith(p))) {
    return; // default browser fetch
  }

  // App navigations: try network, fall back to the cached shell when offline.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(() => caches.match('DapurAnden.html').then((r) => r || caches.match('./'))),
    );
    return;
  }

  // Static shell assets: cache-first, refresh in the background.
  if (sameOrigin) {
    event.respondWith(
      caches.match(request).then((cached) => {
        const network = fetch(request)
          .then((res) => {
            if (res && res.ok) {
              const copy = res.clone();
              caches.open(CACHE).then((c) => c.put(request, copy));
            }
            return res;
          })
          .catch(() => cached);
        return cached || network;
      }),
    );
  }
});
