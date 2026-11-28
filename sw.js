// Caches the app shell and the Firebase/font files so the app can open offline.
const CACHE = "describe-it-v1";
const SHELL = ["./", "index.html", "style.css", "app.js", "firebase-config.js"];
const CDN = ["www.gstatic.com", "fonts.googleapis.com", "fonts.gstatic.com"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

const keep = (req, res) => {
  if (res && (res.ok || res.type === "opaque")) caches.open(CACHE).then((c) => c.put(req, res.clone()));
  return res;
};
const networkFirst = (req) =>
  fetch(req).then((res) => keep(req, res)).catch(() =>
    caches.match(req).then((hit) => hit || (req.mode === "navigate" ? caches.match("index.html") : Response.error()))
  );
const cacheFirst = (req) =>
  caches.match(req).then((hit) => hit || fetch(req).then((res) => keep(req, res)));

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  const isCdn = CDN.includes(url.hostname);
  if (!isCdn && url.origin !== location.origin) return; // Firestore, auth and AI calls go straight to the network
  e.respondWith(isCdn ? cacheFirst(req) : networkFirst(req));
});