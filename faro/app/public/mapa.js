// Mapa: fundo em pedaços do Open GTA 6 Map e pontos desenhados em canvas (são quase 10 mil).
export const calmo = matchMedia("(prefers-reduced-motion: reduce)").matches;
const TILES = "https://fbritoferreira.github.io/gta6/tiles/night/{z}/{z},{y},{x}.webp";

// tipo: [nome no filtro, cor, forma, prioridade, ligado de início]
export const TIPO = {
  missao_secundaria: ["Missões secundárias", "#ff8a73", "losango", 9, 1], tarefa: ["Tarefas", "#ff8a73", "losango", 8, 1],
  desbloqueio: ["Algo para desbloquear", "#ffd27a", "chave", 8, 1], segredo: ["Segredos", "#bba6ff", "estrela", 7, 1],
  evento: ["Eventos aleatórios", "#63d6c4", "anel", 6, 1], casa: ["Esconderijos e garagens", "#ffd27a", "casa", 6, 1],
  veiculo_raro: ["Veículos raros", "#8ec5ff", "seta", 5, 0],
  tesouro: ["Tesouros", "#f3b6d8", "ponto", 4, 0], arma: ["Armas", "#f3b6d8", "ponto", 4, 0], cofre: ["Cofres", "#f3b6d8", "ponto", 4, 0],
  saque: ["Coisas para pegar", "#f3b6d8", "ponto", 3, 0], carta: ["Cartas", "#9fe3a1", "ponto", 3, 0], colecionavel: ["Colecionáveis", "#9fe3a1", "ponto", 3, 0],
  manobra: ["Manobras", "#d6dde8", "ponto", 2, 0], atividade: ["Atividades", "#d6dde8", "ponto", 2, 0], crime: ["Crimes", "#d6dde8", "ponto", 2, 0],
  comercio: ["Lojas e serviços", "#8fa3c2", "quadro", 1, 0], lugar: ["Lugares", "#8fa3c2", "quadro", 1, 0],
  futuro: ["Mais para a frente", "#6b7f9f", "vago", 0, 0], missao_principal: ["História", "#ff8a73", "losango", 9, 0],
};

export function forma(c, tipo, x, y, r, op = {}) {
  const [, cor, f] = TIPO[tipo];
  c.globalAlpha = op.feito ? 0.35 : 1; c.fillStyle = cor; c.strokeStyle = "#0a172d"; c.lineWidth = 1.5; c.beginPath();
  if (f === "vago") { c.lineWidth = 1.4; c.strokeStyle = cor; c.setLineDash([2, 2.5]); c.arc(x, y, r * 0.75, 0, 7); c.stroke(); c.setLineDash([]); c.globalAlpha = 1; return; }
  if (f === "anel") {
    c.arc(x, y, r * 0.78, 0, 7); c.lineWidth = r * 0.5 + 3; c.stroke(); c.lineWidth = r * 0.5; c.strokeStyle = cor; c.stroke();
  } else {
    const poli = (ps) => { ps.forEach(([a, b], n) => c[n ? "lineTo" : "moveTo"](x + a * r, y + b * r)); c.closePath(); };
    if (f === "losango") poli([[0, -1.25], [1.05, 0], [0, 1.25], [-1.05, 0]]);
    else if (f === "estrela") poli(Array.from({ length: 8 }, (_, i) => { const a = (i * Math.PI) / 4 - Math.PI / 2, k = i % 2 ? 0.5 : 1.35; return [Math.cos(a) * k, Math.sin(a) * k]; }));
    else if (f === "seta") poli([[0, -1.15], [1.1, 0.95], [-1.1, 0.95]]);
    else if (f === "casa") poli([[0, -1.2], [1.1, -0.15], [0.8, -0.15], [0.8, 1], [-0.8, 1], [-0.8, -0.15], [-1.1, -0.15]]);
    else if (f === "quadro") poli([[-0.62, -0.62], [0.62, -0.62], [0.62, 0.62], [-0.62, 0.62]]);
    else if (f === "chave") { poli([[-0.35, 0], [0.35, 0], [0.62, 1.25], [-0.62, 1.25]]); c.moveTo(x + r * 0.72, y - r * 0.35); c.arc(x, y - r * 0.35, r * 0.72, 0, 7); }
    else c.arc(x, y, r * 0.66, 0, 7);
    c.stroke(); c.fill();
  }
  if (op.perde) { c.fillStyle = "#fff"; c.strokeStyle = "#0a172d"; c.lineWidth = 1.5; c.beginPath(); c.arc(x + r, y - r, 3.6, 0, 7); c.stroke(); c.fill(); }
  c.globalAlpha = 1;
}
export function icone(tipo) {
  const c = document.createElement("canvas"); c.width = c.height = 52; c.setAttribute("aria-hidden", "true");
  const k = c.getContext("2d"); k.scale(2, 2); forma(k, tipo, 13, 13, 8); return c;
}

/** est: { itens, sel: {ponto, tipo}, luz }; visivel(item); aoTocar(item | null) */
export function criarMapa(est, visivel, aoTocar, vista, aoMover) {
  const mapa = L.map("mapa", { crs: L.CRS.Simple, minZoom: -1, maxZoom: 7, zoomControl: false, attributionControl: false, zoomAnimation: false, zoomSnap: 0, wheelPxPerZoomLevel: 120, maxBounds: [[-1224, -200], [200, 1224]], maxBoundsViscosity: 0.7 });
  L.tileLayer(TILES, { tileSize: 256, minNativeZoom: 0, maxNativeZoom: 5, minZoom: -1, maxZoom: 7, noWrap: true, crossOrigin: true, bounds: [[-1024, 0], [0, 1024]], keepBuffer: 3 }).addTo(mapa);
  if (vista) mapa.setView([vista[0], vista[1]], vista[2]); else mapa.fitBounds([[-751, 234], [-236, 596]]); // faixa onde ficam 98% dos pontos
  const tela = L.DomUtil.create("canvas", "pontos", mapa.getContainer());
  let desenhados = [], pedido = 0;
  const pintar = () => { if (!pedido) pedido = requestAnimationFrame(() => { pedido = 0; desenhar(); }); };
  const paraTela = (x, y) => { const p = mapa.latLngToContainerPoint([-y, x]); return [p.x, p.y]; };

  function desenhar() {
    const t = mapa.getSize(), d = Math.min(devicePixelRatio || 1, 2.5), c = tela.getContext("2d"), w = Math.round(t.x * d), h = Math.round(t.y * d);
    if (tela.width !== w || tela.height !== h) { tela.width = w; tela.height = h; tela.style.width = t.x + "px"; tela.style.height = t.y + "px"; }
    c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, t.x, t.y);
    const z = mapa.getZoom(), k = 2 ** z, [ox, oy] = paraTela(0, 0), cel = z < 5 ? 24 : 12, grade = new Map(), r = Math.max(5.5, Math.min(10, 4.5 + z * 1.05));
    for (const i of est.itens) {
      const x = ox + i[2] * k, y = oy + i[3] * k;
      if (x < -12 || y < -12 || x > t.x + 12 || y > t.y + 12 || !visivel(i)) continue;
      const g = Math.floor(x / cel) * 10007 + Math.floor(y / cel), a = grade.get(g), p = TIPO[i[1]][3];
      if (!a) grade.set(g, { i, x, y, n: 1, p }); else { a.n++; if (p > a.p) Object.assign(a, { i, x, y, p }); }
    }
    desenhados = [...grade.values()].sort((a, b) => a.p - b.p);
    for (const g of desenhados) forma(c, g.i[1], g.x, g.y, r * (g.n > 1 && z < 5 ? Math.min(1.35, 1 + g.n * 0.04) : 1), { feito: g.i[4] & 1, perde: g.i[4] & 8 });
    if (!est.sel?.ponto) return;
    // O farol: escurece o resto e acende o ponto conforme o nível de ajuda.
    const [x, y] = paraTela(...est.sel.ponto), R = 46 + est.luz * 46, f = c.createRadialGradient(x, y, R * 0.35, x, y, R * 2.1);
    f.addColorStop(0, "rgba(4,10,22,0)"); f.addColorStop(1, "rgba(4,10,22,.74)"); c.fillStyle = f; c.fillRect(0, 0, t.x, t.y);
    const q = c.createRadialGradient(x, y, 0, x, y, R * 1.5); q.addColorStop(0, `rgba(255,210,122,${0.16 + est.luz * 0.07})`); q.addColorStop(1, "rgba(255,210,122,0)");
    c.fillStyle = q; c.fillRect(x - R * 1.5, y - R * 1.5, R * 3, R * 3);
    c.fillStyle = "#10213f"; c.beginPath(); c.arc(x, y, 21, 0, 7); c.fill();
    forma(c, est.sel.tipo, x, y, 11); c.strokeStyle = "#ffd27a"; c.lineWidth = 2; c.beginPath(); c.arc(x, y, 21, 0, 7); c.stroke();
  }

  mapa.on("move zoom resize", pintar);
  mapa.on("moveend", () => { const c = mapa.getCenter(); aoMover([c.lat, c.lng, mapa.getZoom()]); });
  mapa.on("click", (e) => {
    const { x, y } = e.containerPoint; let m = null, dm = 26;
    for (const g of desenhados) { const d = Math.hypot(g.x - x, g.y - y) - g.p * 0.3; if (d < dm) { dm = d; m = g; } }
    if (m && m.n > 1 && mapa.getZoom() < 5) { aoTocar(null); return mapa.setView([-m.i[3], m.i[2]], Math.min(7, mapa.getZoom() + 1.5), { animate: false }); }
    aoTocar(m ? m.i : null);
  });
  pintar();
  return {
    pintar,
    meio() { const c = mapa.getCenter(); return [c.lng, -c.lat]; },
    centrar([px, py], z) { // deixa o ponto na parte livre da tela, acima da folha
      const alvo = Math.max(z || 0, mapa.getZoom()), s = mapa.getSize(), p = mapa.project([-py, px], alvo);
      if (s.x < 820) p.y += s.y * 0.22; else p.x += 160;
      mapa.setView(mapa.unproject(p, alvo), alvo, { animate: false });
    },
    acender(alvo) {
      if (calmo) { est.luz = alvo; return pintar(); }
      const de = est.luz, t0 = performance.now();
      (function passo(t) { const k = Math.min(1, Math.max(0, (t - t0) / 420)); est.luz = de + (alvo - de) * (1 - (1 - k) ** 3); desenhar(); if (k < 1) requestAnimationFrame(passo); })(t0);
    },
  };
}
