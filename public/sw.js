const CACHE_PREFIX = 'lexai-pwa-v1';
const STATIC_CACHE = `${CACHE_PREFIX}-static`;
const DOCUMENT_CACHE = `${CACHE_PREFIX}-documents`;
const STATIC_ASSETS = ['/', '/dashboard', '/documents', '/matters', '/portal'];
const DOCUMENT_INDEX_KEY = '/__lexai_document_index__';
const MAX_DOCUMENT_ENTRIES = 10;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE).then((cache) => cache.addAll(STATIC_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(
      keys.filter((key) => key.startsWith('lexai-pwa-') && key !== STATIC_CACHE && key !== DOCUMENT_CACHE).map((key) => caches.delete(key))
    )).then(() => self.clients.claim())
  );
});

async function getDocumentIndex() {
  const cache = await caches.open(DOCUMENT_CACHE);
  const response = await cache.match(DOCUMENT_INDEX_KEY);
  if (!response) return [];
  try {
    return await response.json();
  } catch {
    return [];
  }
}

async function setDocumentIndex(index) {
  const cache = await caches.open(DOCUMENT_CACHE);
  await cache.put(DOCUMENT_INDEX_KEY, new Response(JSON.stringify(index), { headers: { 'Content-Type': 'application/json' } }));
}

async function cacheDocumentResponse(request, response) {
  if (!response || response.status !== 200) return;
  const url = new URL(request.url);
  if (!url.pathname.startsWith('/documents')) return;

  const cache = await caches.open(DOCUMENT_CACHE);
  await cache.put(request, response.clone());

  const index = await getDocumentIndex();
  const existing = index.filter((entry) => entry !== request.url);
  existing.unshift(request.url);
  const trimmed = existing.slice(0, MAX_DOCUMENT_ENTRIES);
  await setDocumentIndex(trimmed);

  const currentKeys = await cache.keys();
  const keep = new Set([...trimmed, DOCUMENT_INDEX_KEY]);
  await Promise.all(currentKeys.map((key) => {
    const keyUrl = key.url;
    return keep.has(keyUrl) ? Promise.resolve() : cache.delete(key);
  }));
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  if (url.origin !== self.location.origin) return;

  if (url.pathname.startsWith('/documents') || url.pathname.startsWith('/api/documents')) {
    event.respondWith(
      caches.open(DOCUMENT_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        const networkFetch = fetch(request)
          .then((response) => {
            if (response.ok) {
              void cacheDocumentResponse(request, response.clone());
            }
            return response;
          })
          .catch(() => cached || caches.match('/documents'));

        return cached || networkFetch;
      })
    );
    return;
  }

  if (url.pathname === '/' || url.pathname === '/dashboard' || url.pathname === '/matters' || url.pathname === '/portal') {
    event.respondWith(
      caches.match(request).then((cached) => cached || fetch(request).then((response) => {
        const responseClone = response.clone();
        caches.open(STATIC_CACHE).then((cache) => cache.put(request, responseClone)).catch(() => null);
        return response;
      }).catch(() => cached))
    );
  }
});
