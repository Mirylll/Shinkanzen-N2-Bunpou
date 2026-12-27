/* Service worker cho Shinkanzen N2 Bunpou: cache vỏ ứng dụng, dữ liệu bài học và tài nguyên tĩnh. */
const CACHE_PREFIX = 'shinkanzen-n2-';
const CACHE_VERSION = 'v2';
const CACHE_NAME = `${CACHE_PREFIX}${CACHE_VERSION}`;
const SCOPE_URL = new URL('./', self.registration.scope);
const SCOPE_ROOT = SCOPE_URL.href;

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(precacheAppShell().catch(() => undefined));
});

async function precacheAppShell() {
  const cache = await caches.open(CACHE_NAME);
  const rootResponse = await fetch(SCOPE_ROOT, { cache: 'reload' });
  if (!rootResponse.ok) return;

  const html = await rootResponse.clone().text();
  await cache.put(SCOPE_ROOT, rootResponse);

  const urls = new Set();
  for (const match of html.matchAll(/<link\b[^>]*>/gi)) {
    const tag = match[0];
    if (!/\brel=["'](modulepreload|stylesheet|manifest|icon|apple-touch-icon)["']/i.test(tag)) continue;
    const href = tag.match(/\bhref=["']([^"']+)["']/i)?.[1];
    if (href) urls.add(href);
  }
  for (const match of html.matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/gi)) {
    urls.add(match[1]);
  }

  const assets = [...urls]
    .map((href) => new URL(href, SCOPE_URL).href)
    .filter((href) => href.startsWith(SCOPE_ROOT));

  await Promise.allSettled(
    assets.map(async (href) => {
      const response = await fetch(href);
      if (response && response.ok) await cache.put(href, response);
    })
  );
}

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (!url.href.startsWith(SCOPE_ROOT)) return;

  if (request.mode === 'navigate') {
    event.respondWith(networkFirstPage(request));
    return;
  }

  if (
    url.pathname.includes('/data/') ||
    url.pathname.endsWith('/__data.json') ||
    url.pathname.endsWith('.json')
  ) {
    event.respondWith(networkFirstData(request));
    return;
  }

  if (
    url.pathname.includes('/_app/immutable/') ||
    url.pathname.includes('/icons/') ||
    url.pathname.includes('/og/') ||
    url.pathname.endsWith('.woff2')
  ) {
    event.respondWith(cacheFirst(request));
    return;
  }

  event.respondWith(staleWhileRevalidate(request));
});

async function networkFirstPage(request) {
  const cache = await caches.open(CACHE_NAME);
  try {
    const response = await fetch(request);
    if (response && response.ok) {
      cache.put(request, response.clone()).catch(() => undefined);
    }
    return response;
  } catch {
    const cached = await cache.match(request, { ignoreSearch: true });
    if (cached) return cached;
    return new Response(
      `<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Ngoại tuyến — Shinkanzen N2</title><body style="font-family:system-ui,sans-serif;padding:2rem;line-height:1.6"><h1>Bạn đang ngoại tuyến</h1><p>Trang này chưa được lưu để xem ngoại tuyến. Hãy kết nối mạng và thử tải lại, hoặc quay về trang chủ đã lưu.</p><p><a href="${SCOPE_ROOT}">Về trang chủ</a></p></body></html>`,
      { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
    );
  }
}

async function networkFirstData(request) {
  const cache = await caches.open(CACHE_NAME);
  try {
    const response = await fetch(request);
    if (response && response.ok) {
      cache.put(request, response.clone()).catch(() => undefined);
    }
    return response;
  } catch {
    const cached = await cache.match(request, { ignoreSearch: true });
    if (cached) return cached;
    return new Response(JSON.stringify({ error: 'offline' }), {
      status: 503,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    });
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response && response.ok) {
    cache.put(request, response.clone()).catch(() => undefined);
  }
  return response;
}

async function staleWhileRevalidate(request) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(request);
  const network = fetch(request)
    .then((response) => {
      if (response && response.ok) {
        cache.put(request, response.clone()).catch(() => undefined);
      }
      return response;
    })
    .catch(() => null);
  return cached || (await network) || new Response('', { status: 504 });
}
