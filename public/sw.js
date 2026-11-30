const CACHE_NAME = "mat3amkom-shell-v1";
const OFFLINE_URL = "/offline.html";
const APP_ASSETS = [OFFLINE_URL, "/manifest.webmanifest", "/favicon.png", "/icon-192.png", "/icon-512.png", "/apple-touch-icon.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key.startsWith("mat3amkom-") && key !== CACHE_NAME).map((key) => caches.delete(key)))).then(() => self.clients.claim()));
});

// Push payloads contain presentation data only; never include customer PII.
self.addEventListener("push", (event) => {
  let payload = {};
  try { payload = event.data ? event.data.json() : {}; }
  catch { payload = { body: event.data?.text?.() || "" }; }
  const title = typeof payload.title === "string" && payload.title.trim() ? payload.title.trim().slice(0, 80) : "مطعمكم";
  const body = typeof payload.body === "string" ? payload.body.trim().slice(0, 180) : "لديك تحديث جديد";
  const rawUrl = typeof payload.url === "string" ? payload.url : "/";
  let targetUrl = "/";
  try { const parsed = new URL(rawUrl, self.location.origin); if (parsed.origin === self.location.origin) targetUrl = parsed.pathname + parsed.search + parsed.hash; }
  catch { targetUrl = "/"; }
  event.waitUntil(self.registration.showNotification(title, { body, icon: "/icon-192.png", badge: "/favicon.png", data: { url: targetUrl }, tag: typeof payload.tag === "string" ? payload.tag.slice(0, 100) : "mat3amkom-update", renotify: false, silent: false }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const rawUrl = event.notification.data?.url;
  let targetUrl = new URL("/", self.location.origin).href;
  try { const parsed = new URL(typeof rawUrl === "string" ? rawUrl : "/", self.location.origin); if (parsed.origin === self.location.origin) targetUrl = parsed.href; }
  catch { /* Keep the safe application root. */ }
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of windows) {
      if (client.url.startsWith(self.location.origin) && "focus" in client) { await client.navigate(targetUrl); return client.focus(); }
    }
    return self.clients.openWindow(targetUrl);
  })());
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (request.mode === "navigate") { event.respondWith(fetch(request).catch(async () => (await caches.match(OFFLINE_URL)) || Response.error())); return; }
  if (APP_ASSETS.includes(url.pathname)) {
    event.respondWith(caches.match(request).then((cached) => cached || fetch(request).then((response) => {
      if (response.ok) { const copy = response.clone(); void caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)); }
      return response;
    })));
  }
});
