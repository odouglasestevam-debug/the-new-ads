// Service worker do Conta Certa: abre offline com a última versão guardada e recebe o aviso de vencimento.
const CACHE = "contacerta-v1";

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(
  caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
));

// Arquivos do próprio app: sempre da rede (nada de versão velha presa); sem internet, a última cópia.
// Dados (Supabase) nunca passam por aqui.
self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  event.respondWith(
    fetch(req)
      .then((resposta) => {
        if (resposta.ok) {
          const copia = resposta.clone();
          caches.open(CACHE).then((c) => c.put(req.mode === "navigate" ? "/" : req, copia)).catch(() => {});
        }
        return resposta;
      })
      .catch(() => caches.match(req.mode === "navigate" ? "/" : req).then((r) => r || new Response("Sem conexão.", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } }))),
  );
});

self.addEventListener("push", (event) => {
  let dados = { titulo: "Conta Certa", corpo: "Tem conta vencendo amanhã.", url: "/#/mes" };
  try {
    dados = { ...dados, ...event.data.json() };
  } catch (e) {
    if (event.data) dados.corpo = event.data.text();
  }
  event.waitUntil(
    self.registration.showNotification(dados.titulo, {
      body: dados.corpo,
      icon: "/icons/icone-192.png",
      badge: "/icons/icone-192.png",
      tag: "vencimento",
      data: { url: dados.url },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const destino = new URL(event.notification.data?.url || "/#/mes", self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((janelas) => {
      const janela = janelas.find((j) => "focus" in j);
      if (!janela) return self.clients.openWindow(destino);
      janela.postMessage({ tipo: "abrir", url: destino });
      return janela.focus();
    }),
  );
});
