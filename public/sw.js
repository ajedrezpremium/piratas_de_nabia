const CACHE_NAME = "piratas-nabia-v1";

self.addEventListener("install", (event) => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET") return;
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      try {
        const response = await fetch(event.request);
        cache.put(url, response.clone());
        return response;
      } catch (error) {
        const cached = await cache.match(url);
        if (cached) return cached;
        const fallback = await cache.match("/");
        if (fallback) return fallback;
        return Response.error();
      }
    })
  );
});
