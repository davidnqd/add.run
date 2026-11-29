---
---
// Jekyll fills in the lists, and the build time gives every publish a new cache.
const CACHE = 'addrun-{{ site.time | date: "%s" }}';
const CDN = 'https://cdnjs.cloudflare.com/';

const LOCAL = [
  '/manifest.webmanifest',
  {% for p in site.pages %}{% if p.layout %}'{{ p.url | remove: ".html" }}',
  {% endif %}{% endfor %}{% for f in site.static_files %}{% if f.path contains "/assets/" %}'{{ f.path }}',
  {% endif %}{% endfor %}
];
const LIBRARIES = [
  {% for p in site.pages %}{% for s in p.scripts %}{% if s.integrity %}'{{ s.src }}',
  {% endif %}{% endfor %}{% for s in p.styles %}{% if s.integrity %}'{{ s.src }}',
  {% endif %}{% endfor %}{% endfor %}
  {% for library in site.data.libraries %}'{{ library.src }}',
  {% endfor %}
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll([...new Set(LOCAL)].map((url) => new Request(url, { cache: 'reload' })));
    // A CDN hiccup shouldn't stop the install; the library is cached on first use instead.
    await Promise.allSettled([...new Set(LIBRARIES)].map((url) => cache.add(new Request(url, { mode: 'cors' }))));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const old = (await caches.keys()).filter((key) => key.startsWith('addrun-') && key !== CACHE);
    await Promise.all(old.map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

// Pages and local files: network first, so a fix is never stuck behind the cache.
async function fresh(request) {
  const cache = await caches.open(CACHE);
  // The query is never stored: it can hold whatever was typed into a tool.
  const url = new URL(request.url);
  url.search = '';
  try {
    const response = await fetch(request.url, { cache: 'no-cache' });
    if (response.ok) await cache.put(url.href, response.clone());
    return response;
  } catch (error) {
    const cached = await cache.match(url.href);
    if (cached) return cached;
    throw error;
  }
}

// Versioned library URLs never change, so the cache can answer first.
async function pinned(request) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(request.url);
  if (cached) return cached;
  const response = await fetch(request);
  // Opaque responses can't be checked, so only readable ones are kept.
  if (response.ok) await cache.put(request.url, response.clone());
  return response;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  if (new URL(request.url).origin === self.location.origin) event.respondWith(fresh(request));
  else if (request.url.startsWith(CDN)) event.respondWith(pinned(request));
});
