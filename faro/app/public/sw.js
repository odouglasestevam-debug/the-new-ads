// Guarda a casca do app e o mapa em vetor (que nunca muda: a pasta troca de número quando mudar). Nunca guarda resposta de /api (tem conteúdo do jogo).
const CASCA = "faro-casca-8", MAPA = "faro-mapa-1", TILES = "faro-tiles-3", MAX = 300;
const ARQ = ["/", "/faro.css", "/faro.js", "/mapa.js", "/vetor.js", "/malha.js", "/fundo.js", "/tinta.js", "/icones.js", "/areas.json", "/entrada.svg", "/leaflet/leaflet.js", "/leaflet/leaflet.css", "/fontes/jost.woff2", "/fontes/barlow-condensed.woff2"];
self.addEventListener("install", (e) => e.waitUntil(caches.open(CASCA).then((c) => c.addAll(ARQ)).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => ![CASCA, MAPA, TILES].includes(n)).map((n) => caches.delete(n)))).then(() => self.clients.claim())));
async function tile(req) {
  const c = await caches.open(TILES), a = await c.match(req); if (a) return a;
  const r = await fetch(req);
  if (r.ok || r.type === "opaque") { await c.put(req, r.clone()); const k = await c.keys(); if (k.length > MAX) await c.delete(k[0]); }
  return r;
}
async function fixo(req) {
  const c = await caches.open(MAPA), a = await c.match(req.url); if (a) return a;
  const r = await fetch(req); if (r.ok) c.put(req.url, r.clone()); return r;
}
async function casca(req) {
  try { const r = await fetch(req); if (r.ok) (await caches.open(CASCA)).put(req, r.clone()); return r; }
  catch { return (await caches.match(req)) || Response.error(); }
}
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.pathname.startsWith("/api/")) return;
  if (u.hostname === "fbritoferreira.github.io") e.respondWith(tile(e.request));
  else if (u.origin === location.origin) e.respondWith(/^\/m\d+\//.test(u.pathname) ? fixo(e.request) : casca(e.request));
});
