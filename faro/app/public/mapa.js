// Mapa: fundo em pedaços do Open GTA 6 Map e pontos desenhados em canvas (são quase 10 mil).
import { GLIFO } from "/icones.js";
export const calmo = matchMedia("(prefers-reduced-motion: reduce)").matches;
const TILES = "https://fbritoferreira.github.io/gta6/tiles/night/{z}/{z},{y},{x}.webp";
const TINTA = "#17172b", ROSA = "#ffa3c7", TEAL = "#63d2c6", ROXO = "#b9a0ff", AMARELO = "#ffdc6b", LARANJA = "#ffa95e", CORAL = "#ff8d88", CIANO = "#86dcff", VERDE = "#a9e08c", LAVANDA = "#cfcdf5";

// tipo: [nome no filtro, cor da placa, símbolo, prioridade, ligado de início]
export const TIPO = {
  missao_secundaria: ["Missões secundárias", ROSA, "diario", 9, 1], tarefa: ["Tarefas", ROSA, "lista", 8, 1],
  desbloqueio: ["Algo para desbloquear", LARANJA, "chave", 8, 1], segredo: ["Segredos", ROXO, "lupa", 7, 1],
  evento: ["Eventos aleatórios", CORAL, "exclama", 6, 1], casa: ["Esconderijos e garagens", TEAL, "casa", 6, 1],
  veiculo_raro: ["Veículos raros", CIANO, "carro", 5, 0],
  tesouro: ["Tesouros", AMARELO, "bau", 4, 0], arma: ["Armas", AMARELO, "arma", 4, 0], cofre: ["Cofres", VERDE, "cofre", 4, 0],
  saque: ["Coisas para pegar", VERDE, "sacola", 3, 0], carta: ["Cartas", AMARELO, "cartas", 3, 0], colecionavel: ["Colecionáveis", AMARELO, "estrela", 3, 0],
  manobra: ["Manobras", LAVANDA, "velocimetro", 2, 0], atividade: ["Atividades", LAVANDA, "haltere", 2, 0], crime: ["Crimes", VERDE, "dinheiro", 2, 0],
  comercio: ["Lojas e serviços", LAVANDA, "loja", 1, 0], lugar: ["Lugares", LAVANDA, "pino", 1, 0],
  futuro: ["Mais para a frente", "#8f8db8", "cadeado", 0, 0], missao_principal: ["História", ROSA, "diario", 9, 0],
};
// bits que o servidor manda em cada ponto
export const BIT = { feito: 1, favorito: 2, dica: 4, perde: 8, jason: 16, lucia: 32, noite: 64, dia: 128 };
const caminho = Object.fromEntries(Object.entries(GLIFO).map(([k, d]) => [k, new Path2D(d)]));

function simbolo(c, nome, x, y, lado, cor) { c.save(); c.translate(x - lado / 2, y - lado / 2); c.scale(lado / 256, lado / 256); c.fillStyle = cor; c.fill(caminho[nome]); c.restore(); }
function bolinha(c, x, y, r, cor) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = cor; c.fill(); c.lineWidth = 1.5; c.strokeStyle = TINTA; c.stroke(); }

/** Uma placa centrada em x,y. Abaixo de 17 px o símbolo não se lê: fica só a cor. */
export function placa(c, tipo, x, y, lado, bits = 0) {
  const [, cor, g] = TIPO[tipo], m = lado / 2, b = (k) => bits & BIT[k];
  if (tipo === "futuro") { if (lado < 17) { c.beginPath(); c.arc(x, y, 2.4, 0, 7); c.fillStyle = "#8f8db899"; c.fill(); } else simbolo(c, g, x, y, lado * 0.6, "#a5a3cfcc"); return; }
  c.save(); c.globalAlpha = b("feito") ? 0.4 : 1; c.beginPath();
  if (tipo === "desbloqueio") { c.translate(x, y); c.rotate(Math.PI / 4); c.roundRect(-m * 0.86, -m * 0.86, m * 1.72, m * 1.72, lado * 0.16); c.rotate(-Math.PI / 4); c.translate(-x, -y); }
  else c.roundRect(x - m, y - m, lado, lado, lado * 0.27);
  c.fillStyle = cor; c.fill(); c.lineWidth = lado < 17 ? 1.3 : 1.8; c.strokeStyle = TINTA; c.stroke();
  if (lado >= 17) simbolo(c, g, x, y, lado * (tipo === "desbloqueio" ? 0.62 : 0.74), TINTA);
  if (lado >= 20) {
    const r = lado * 0.25, quem = b("jason") ? "J" : b("lucia") ? "L" : "";
    if (quem) { bolinha(c, x + m, y + m, r, "#fff"); c.fillStyle = TINTA; c.font = `800 ${r * 1.65}px Jost, sans-serif`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(quem, x + m, y + m + r * 0.1); }
    if (b("noite") || b("dia")) { bolinha(c, x - m, y + m, r, b("noite") ? "#2c2b57" : "#fff3c4"); simbolo(c, b("noite") ? "lua" : "sol", x - m, y + m, r * 1.5, b("noite") ? "#ffe9a8" : TINTA); }
  }
  if (b("perde")) bolinha(c, x + m, y - m, Math.max(2.6, lado * 0.15), "#ff4f7d");
  c.restore();
}
export function icone(tipo) {
  const c = document.createElement("canvas"); c.width = c.height = 78; c.setAttribute("aria-hidden", "true");
  const k = c.getContext("2d"); k.scale(3, 3); placa(k, tipo, 13, 13, tipo === "desbloqueio" ? 21 : 22); return c;
}
/** A placa é desenhada uma vez por tipo, tamanho e estado; depois é só carimbar. */
const carimbos = new Map();
function carimbo(tipo, lado, bits, d) {
  const b = bits & ~(BIT.favorito | BIT.dica), k = tipo + lado + "," + b + "," + d; let s = carimbos.get(k);
  if (!s) { if (carimbos.size > 600) carimbos.clear(); s = document.createElement("canvas"); const t = Math.ceil(lado * 1.8 + 6); s.width = s.height = Math.ceil(t * d); s.t = s.width / d; const c = s.getContext("2d"); c.scale(d, d); placa(c, tipo, s.t / 2, s.t / 2, lado, b); carimbos.set(k, s); }
  return s;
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
    const z = mapa.getZoom(), k = 2 ** z, [ox, oy] = paraTela(0, 0), lado = Math.round(Math.max(10, Math.min(28, 10 + z * 4.2))), cel = z < 5 ? Math.max(20, lado * 1.25) : 14, grade = new Map();
    for (const i of est.itens) {
      const x = ox + i[2] * k, y = oy + i[3] * k;
      if (x < -20 || y < -20 || x > t.x + 20 || y > t.y + 20 || !visivel(i)) continue;
      const g = Math.floor(x / cel) * 10007 + Math.floor(y / cel), a = grade.get(g), p = TIPO[i[1]][3];
      if (!a) grade.set(g, { i, x, y, n: 1, p }); else { a.n++; if (p > a.p) Object.assign(a, { i, x, y, p }); }
    }
    desenhados = [...grade.values()].sort((a, b) => a.p - b.p || a.y - b.y);
    for (const g of desenhados) { const s = carimbo(g.i[1], lado, g.i[4], d); c.drawImage(s, g.x - s.t / 2, g.y - s.t / 2, s.t, s.t); }
    if (!est.sel?.ponto) return;
    // O farol: anoitece em volta e acende o ponto em pôr do sol conforme o nível de ajuda.
    const [x, y] = paraTela(...est.sel.ponto), l = est.luz, R = 48 + l * 46, f = c.createRadialGradient(x, y, R * 0.35, x, y, R * 2.1);
    f.addColorStop(0, "rgba(12,13,27,0)"); f.addColorStop(1, "rgba(12,13,27,.8)"); c.fillStyle = f; c.fillRect(0, 0, t.x, t.y);
    const q = c.createRadialGradient(x, y, 0, x, y, R * 1.6), a = 0.22 + l * 0.09;
    q.addColorStop(0, `rgba(255,223,128,${a})`); q.addColorStop(0.45, `rgba(245,137,155,${a * 0.75})`); q.addColorStop(0.75, `rgba(233,99,188,${a * 0.4})`); q.addColorStop(1, "rgba(233,99,188,0)");
    c.fillStyle = q; c.fillRect(x - R * 1.6, y - R * 1.6, R * 3.2, R * 3.2);
    const anel = c.createLinearGradient(x, y - 28, x, y + 28); anel.addColorStop(0, "#ffdf80"); anel.addColorStop(0.5, "#f5899b"); anel.addColorStop(1, "#e963bc");
    c.beginPath(); c.arc(x, y, 27, 0, 7); c.fillStyle = "#1f1f38"; c.fill(); c.lineWidth = 3; c.strokeStyle = anel; c.stroke();
    placa(c, est.sel.tipo, x, y, est.sel.tipo === "desbloqueio" ? 25 : 29);
  }

  mapa.on("move zoom resize", pintar);
  mapa.on("moveend", () => { const c = mapa.getCenter(); aoMover([c.lat, c.lng, mapa.getZoom()]); });
  mapa.on("click", (e) => {
    const { x, y } = e.containerPoint; let m = null, dm = 26;
    for (const g of desenhados) { const d = Math.hypot(g.x - x, g.y - y) - g.p * 0.3; if (d < dm) { dm = d; m = g; } }
    if (m && m.n > 1 && mapa.getZoom() < 5) { aoTocar(null); return mapa.setView([-m.i[3], m.i[2]], Math.min(7, mapa.getZoom() + 1.5), { animate: false }); }
    aoTocar(m ? m.i : null);
  });
  document.fonts?.load("800 12px Jost").then(() => { carimbos.clear(); pintar(); }); // as letras J e L usam a fonte do app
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
