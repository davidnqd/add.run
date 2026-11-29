// Removes the caches made by the service worker that came before Workbox.
self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key.startsWith('addrun-')).map((key) => caches.delete(key)))));
});
