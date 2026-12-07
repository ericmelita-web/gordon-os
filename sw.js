// GORDON-OS service worker: app shell cache-first, data.json network-first.
const SHELL = "gordon-os-shell-v2";
const DATA = "gordon-os-data-v2";
const SHELL_FILES = [
  "./", "index.html", "app.js", "app.css", "manifest.webmanifest",
  "icons/icon-192.png", "icons/icon-512.png", "icons/icon-maskable-512.png",
  "thumbs/ptnBZ9sbs1k.jpg", "thumbs/2vCdMM12DCk.jpg"
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(SHELL).then((c) => c.addAll(SHELL_FILES)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== SHELL && k !== DATA).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  if (url.pathname.endsWith("/data.json")) {
    // network-first, fall back to the last good copy when offline
    e.respondWith(
      fetch(req, { cache: "no-store" })
        .then((res) => {
          if (res.ok) { const copy = res.clone(); caches.open(DATA).then((c) => c.put("data.json", copy)); }
          return res;
        })
        .catch(() => caches.open(DATA).then((c) => c.match("data.json")).then((r) => r || Response.error()))
    );
    return;
  }

  // app shell: stale-while-revalidate so a redeploy shows up on the next open
  e.respondWith(
    caches.open(SHELL).then((c) =>
      c.match(req, { ignoreSearch: true }).then((hit) => {
        const net = fetch(req).then((res) => { if (res.ok) c.put(req, res.clone()); return res; }).catch(() => hit);
        return hit || net;
      })
    )
  );
});
