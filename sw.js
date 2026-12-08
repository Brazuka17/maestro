/* Service worker: guarda só os arquivos do app (código, estilos, ícones) para abrir rápido e offline.
   Nunca guarda respostas do Google (dados das planilhas ou login). */
const VERSION = "maestro-v2";
const SHELL = ["./", "app.css", "config.js", "core.js", "tema.js", "extras.js", "icones.js",
  "app/", "app/manifest.webmanifest", "modules/maestro.js", "icons/maestro-192.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => {
  // Só apaga caches deste app; os Painéis e a Carteira (mesmo endereço) têm os seus
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("maestro-") && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return; // Google: sempre rede, nunca cache
  e.respondWith(fetch(e.request, { cache: "no-cache" }).then(r => {
    if (r.ok) { const cp = r.clone(); caches.open(VERSION).then(c => c.put(e.request, cp)); }
    return r;
  }).catch(() => caches.match(e.request)));
});
