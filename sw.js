// Prima la rete (così gli aggiornamenti arrivano subito), se manca si usa la copia salvata.
const CACHE = "buoni-pasto-v6";
const FILE = ["./", "index.html", "style.css", "app.js", "calcola.js", "manifest.webmanifest", "icon.svg", "icon-192.png", "icon-512.png", "apple-touch-icon.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((nomi) => Promise.all(nomi.filter((n) => n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (e) => {
  const r = e.request;
  if (r.method !== "GET" || new URL(r.url).origin !== location.origin) return;
  e.respondWith(
    fetch(r, { cache: "no-cache" }) // ricontrolla sempre: niente file vecchi e nuovi mescolati
      .then((risposta) => {
        const copia = risposta.clone();
        caches.open(CACHE).then((c) => c.put(r, copia));
        return risposta;
      })
      .catch(() => caches.match(r, { ignoreSearch: true }).then((c) => c || caches.match("index.html"))),
  );
});
