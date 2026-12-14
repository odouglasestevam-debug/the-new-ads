// Mapa: fundo em vetor (vetor.js), ícones, nomes, divisas e placas de rodovia desenhados em canvas (são quase 10 mil pontos).
import { GLIFO } from "/icones.js";
import { fundoVetor } from "/vetor.js";
export const calmo = matchMedia("(prefers-reduced-motion: reduce)").matches;
const TINTA = "#17101f", BRANCO = "#ffffff", ROSA = "#ff9fc6", CORAL = "#ff9480", LARANJA = "#ffb347", AMARELO = "#ffcf4a", VERDE = "#66d873", TEAL = "#2fd9bb", AZUL = "#a9c0ff", ROXO = "#bd9bff", PELE = "#ffc9b8";

// tipo: [nome no filtro, cor, símbolo, prioridade, ligado de início, forma]
// forma: quadro, circulo, losango ou solto (o próprio símbolo com contorno, sem placa)
export const TIPO = {
  missao_secundaria: ["Missões secundárias", ROSA, "diario", 9, 1, "quadro"], tarefa: ["Tarefas", ROSA, "lista", 8, 1, "quadro"],
  desbloqueio: ["Algo para desbloquear", LARANJA, "chave", 8, 1, "losango"], segredo: ["Segredos", ROXO, "lupa", 7, 1, "circulo"],
  operacao: ["Operações ilegais", AMARELO, "caveira", 7, 1, "circulo"],
  evento: ["Eventos aleatórios", CORAL, "exclama", 6, 1, "quadro"], casa: ["Esconderijos e garagens", TEAL, "casa", 6, 1, "quadro"],
  veiculo_raro: ["Veículos raros", AMARELO, "carro", 5, 0, "solto"],
  tesouro: ["Tesouros", AMARELO, "bau", 4, 0, "quadro"], arma: ["Armas", PELE, "arma", 4, 0, "quadro"], cofre: ["Cofres", BRANCO, "cofre", 4, 0, "quadro"],
  saque: ["Coisas para pegar", VERDE, "sacola", 3, 0, "solto"], carta: ["Cartas", AMARELO, "baralho", 3, 0, "solto"], colecionavel: ["Colecionáveis", BRANCO, "estrela", 3, 0, "solto"],
  manobra: ["Manobras", BRANCO, "rampa", 2, 0, "solto"], atividade: ["Atividades", AZUL, "haltere", 2, 0, "quadro"], crime: ["Crimes", VERDE, "dinheiro", 2, 0, "circulo"],
  comercio: ["Lojas e serviços", BRANCO, "loja", 1, 0, "quadro"], lugar: ["Lugares", AZUL, "pino", 1, 0, "solto"],
  futuro: ["Mais para a frente", "#4a2c58", "cadeado", 0, 0, "circulo"], missao_principal: ["História", ROSA, "diario", 9, 0, "quadro"],
};
// bits que o servidor manda em cada ponto
export const BIT = { feito: 1, favorito: 2, dica: 4, perde: 8, jason: 16, lucia: 32, noite: 64, dia: 128, falta: 256, acabou: 512 };
const caminho = Object.fromEntries(Object.entries(GLIFO).map(([k, d]) => [k, new Path2D(d)]));

function simbolo(c, nome, x, y, lado, cor) { c.save(); c.translate(x - lado / 2, y - lado / 2); c.scale(lado / 256, lado / 256); c.fillStyle = cor; c.fill(caminho[nome]); c.restore(); }
function bolinha(c, x, y, r, cor) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = cor; c.fill(); c.lineWidth = 1.5; c.strokeStyle = TINTA; c.stroke(); }

/** Um ícone centrado em x,y: cor chapada e contorno preto grosso, como no mapa do jogo. */
export function placa(c, tipo, x, y, lado, bits = 0) {
  const [, cor, g, , , forma] = TIPO[tipo], m = lado / 2, b = (k) => bits & BIT[k], traco = Math.max(1.5, lado * 0.085);
  c.save(); c.globalAlpha = tipo === "futuro" ? 0.75 : b("feito") || b("acabou") ? 0.45 : b("falta") ? 0.62 : 1; c.lineJoin = "round"; c.strokeStyle = TINTA;
  if (forma === "solto") {
    const k = (lado * 1.12) / 256; c.save(); c.translate(x - 128 * k, y - 128 * k); c.scale(k, k); c.lineWidth = (traco * 2) / k; c.stroke(caminho[g]); c.fillStyle = cor; c.fill(caminho[g]); c.restore();
  } else {
    c.beginPath();
    if (forma === "circulo") { const r = tipo === "futuro" ? m * 0.66 : m * 1.04; c.arc(x, y, r, 0, 7); }
    else if (forma === "losango") { c.translate(x, y); c.rotate(Math.PI / 4); c.roundRect(-m * 0.86, -m * 0.86, m * 1.72, m * 1.72, lado * 0.15); c.rotate(-Math.PI / 4); c.translate(-x, -y); }
    else c.roundRect(x - m, y - m, lado, lado, lado * 0.24);
    c.fillStyle = cor; c.fill(); c.lineWidth = tipo === "futuro" ? 1 : traco; c.stroke();
    simbolo(c, g, x, y, lado * ({ quadro: 0.76, circulo: 0.68, losango: 0.64 })[forma] * (tipo === "futuro" ? 0.62 : 1), tipo === "futuro" ? "#e7d3f0" : TINTA);
  }
  if (lado >= 20) {
    const r = lado * 0.26, quem = b("jason") ? "J" : b("lucia") ? "L" : "";
    if (quem) { bolinha(c, x + m, y + m, r, "#fff"); c.fillStyle = TINTA; c.font = `800 ${r * 1.65}px Jost, sans-serif`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(quem, x + m, y + m + r * 0.1); }
    if (b("noite") || b("dia")) { bolinha(c, x - m, y + m, r, b("noite") ? "#3b2352" : "#fff3c4"); simbolo(c, b("noite") ? "lua" : "sol", x - m, y + m, r * 1.5, b("noite") ? "#ffe9a8" : TINTA); }
  }
  if (b("falta") && lado >= 18) { const r = lado * 0.3; c.globalAlpha = 1; bolinha(c, x - m, y - m, r, "#3a2147"); simbolo(c, "cadeado", x - m, y - m, r * 1.35, "#ffe3a1"); }
  if (b("perde")) bolinha(c, x + m, y - m, Math.max(2.8, lado * 0.16), "#ff2f6b");
  c.restore();
}
export function icone(tipo) {
  const c = document.createElement("canvas"); c.width = c.height = 78; c.setAttribute("aria-hidden", "true");
  const k = c.getContext("2d"); k.scale(3, 3); placa(k, tipo, 13, 13, tipo === "desbloqueio" ? 19 : 21); return c;
}
/** A placa é desenhada uma vez por tipo, tamanho e estado; depois é só carimbar. */
const carimbos = new Map();
function carimbo(tipo, lado, bits, d) {
  const b = bits & ~(BIT.favorito | BIT.dica), k = tipo + lado + "," + b + "," + d; let s = carimbos.get(k);
  if (!s) { if (carimbos.size > 600) carimbos.clear(); s = document.createElement("canvas"); const t = Math.ceil(lado * 1.8 + 6); s.width = s.height = Math.ceil(t * d); s.t = s.width / d; const c = s.getContext("2d"); c.scale(d, d); placa(c, tipo, s.t / 2, s.t / 2, lado, b); carimbos.set(k, s); }
  return s;
}

// Nomes no mapa: [fonte, cor, zoom em que entra, zoom em que sai, tamanho mínimo e máximo]
const NOME = {
  condado: [700, "#ffffff", -1, 2.3, 16, 24], cidade: [700, "#ffffff", -1, 4.4, 13.5, 21], bairro: [700, "#fff0b8", 1.55, 9, 13.5, 19], area: [700, "#ffe7a6", 1.3, 9, 13, 17], mar: [500, "#d3f1f5", -1, 3, 13, 19],
};
const MARES = [["Atlantic Ocean", 586, 686], ["Gulf of Leonida", 246, 318]];
const FONTE = { cidade: "Jost, sans-serif", mar: "Georgia, 'Times New Roman', serif" };   // o resto usa a letra condensada do mapa impresso
/** Placa de rodovia, no formato de cada tipo. */
function rodovia(c, ref, tipo, x, y, k) {
  const n = ref.replace(/^[A-Z]+-/, ""), l = (n.length > 2 ? 25 : 20) * k, h = 20 * k, inter = tipo === "interstate", us = tipo === "us"; c.save(); c.translate(x, y); c.beginPath();
  if (inter || us) { c.moveTo(-l / 2, -h * 0.42); c.quadraticCurveTo(-l / 4, -h * 0.34, 0, -h / 2); c.quadraticCurveTo(l / 4, -h * 0.34, l / 2, -h * 0.42); c.quadraticCurveTo(l * 0.62, h * 0.2, 0, h * 0.58); c.quadraticCurveTo(-l * 0.62, h * 0.2, -l / 2, -h * 0.42); c.closePath(); }
  else c.roundRect(-l / 2, -h / 2, l, h, 3 * k);
  c.lineJoin = "round"; c.lineWidth = 3.2 * k; c.strokeStyle = inter ? "#fff" : TINTA; c.stroke(); c.fillStyle = inter ? "#3d5bb0" : tipo === "county" ? "#ffd24a" : "#fff"; c.fill();
  if (inter) { c.save(); c.clip(); c.fillStyle = "#c8324a"; c.fillRect(-l, -h, l * 2, h * 0.76); c.restore(); }
  c.fillStyle = inter ? "#fff" : TINTA; c.font = `700 ${12.5 * k}px "Barlow Condensed", sans-serif`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(n, 0, inter ? 2.2 * k : 0.6 * k); c.restore();
}
/** est: { itens, sel: {ponto, tipo, alvos: [[x, y, tipo]]}, areas: {nomes, divisas}, naArea(tipo, nome) }; visivel(item); aoTocar(item | null); aoNome(tipo, nome) */
export function criarMapa(est, visivel, aoTocar, aoNome, vista, aoMover) {
  const mapa = L.map("mapa", { crs: L.CRS.Simple, minZoom: -1, maxZoom: 7, zoomControl: false, attributionControl: false, zoomAnimation: false, zoomSnap: 0, wheelPxPerZoomLevel: 120, maxBounds: [[-1224, -200], [200, 1224]], maxBoundsViscosity: 0.7 });
  if (vista) mapa.setView([vista[0], vista[1]], vista[2]); else mapa.fitBounds([[-751, 234], [-236, 596]]); // faixa onde ficam 98% dos pontos
  const tela = L.DomUtil.create("canvas", "pontos", mapa.getContainer());
  const base = fundoVetor(mapa.getContainer(), () => pintar(), async () => (await import("/fundo.js")).fundo().addTo(mapa));   // sem WebGL 2 volta para as imagens prontas
  let desenhados = [], escritos = [], pedido = 0, divisas = null, passoZ = null, nomes = [], luz = 1;
  const veu = document.createElement("canvas");   // a noite em volta dos pontos acesos, em resolução baixa porque é só degradê
  if (est.areas) { divisas = new Path2D(); for (const l of est.areas.divisas) for (let i = 0; i < l.length; i += 2) i ? divisas.lineTo(l[i], l[i + 1]) : divisas.moveTo(l[0], l[1]); }
  const pintar = () => { if (!pedido) pedido = requestAnimationFrame(() => { pedido = 0; desenhar(); }); };
  const paraTela = (x, y) => { const p = mapa.latLngToContainerPoint([-y, x]); return [p.x, p.y]; };

  /** Divisas de bairro: tracejadas porque são aproximadas (o jogo não publica a linha). */
  function riscar(c, d, ox, oy, z, k) {
    if (!divisas || z < 1.3) return;
    c.save(); c.setTransform(d * k, 0, 0, d * k, ox * d, oy * d); c.lineJoin = c.lineCap = "round"; c.globalAlpha = Math.min(1, (z - 1.3) * 2);
    c.lineWidth = 4.5 / k; c.strokeStyle = "rgba(255,255,255,.5)"; c.stroke(divisas); c.setLineDash([8 / k, 6 / k]); c.lineWidth = 2.2 / k; c.strokeStyle = "#8a2f74"; c.stroke(divisas); c.restore();
  }
  function rodovias(c, t, ox, oy, z, k) {
    if (z >= 0.8 && z <= 3.6) for (const [ref, tipo, nx, ny] of est.areas?.rodovias || []) { const x = ox + nx * k, y = oy + ny * k; if (x > -20 && y > -20 && x < t.x + 20 && y < t.y + 20) rodovia(c, ref, tipo, x, y, z < 1.6 ? 0.8 : 1); }
  }
  const fonteDe = (tipo, corpo) => `${tipo === "mar" ? "italic " : ""}${NOME[tipo][0]} ${corpo}px ${FONTE[tipo] || '"Barlow Condensed", sans-serif'}`;
  /** Escolhe o lugar de cada nome: perto do meio da área, cobrindo o mínimo de ícones e sem bater em outro nome.
   *  Roda uma vez por nível de zoom (e quando o filtro muda), para o nome não pular enquanto o mapa arrasta. */
  function arrumar(c, z, k, lado) {
    const m = lado * 0.42, postos = [], obst = []; nomes = [];
    for (const i of est.itens) if (visivel(i)) obst.push([i[2] * k, i[3] * k, 1]);
    if (z >= 0.8 && z <= 3.6) for (const r of est.areas.rodovias || []) obst.push([r[2] * k, r[3] * k, 1.4]);
    // de perto o bairro manda; de longe, o condado e a cidade
    for (const tipo of z >= 1.9 ? ["bairro", "area", "cidade", "condado", "mar"] : z >= 0.9 ? ["cidade", "condado", "bairro", "area", "mar"] : ["condado", "cidade", "mar"]) {
      const [, , de, ate, min, max] = NOME[tipo]; if (z < de || z > ate) continue;
      const corpo = Math.max(min, Math.min(max, min + (z - Math.max(0, de)) * 2.2)), h = corpo * 0.55 + 3; c.font = fonteDe(tipo, corpo);
      for (const [nome, nx, ny] of tipo === "mar" ? MARES : est.areas.nomes[tipo]) {
        const txt = tipo === "cidade" || tipo === "mar" ? nome : nome.toUpperCase(), l = c.measureText(txt).width / 2 + 5, X = nx * k, Y = ny * k;
        const perto = obst.filter(([a, b]) => Math.abs(a - X) < l * 1.7 + m && Math.abs(b - Y) < h + m + 34); let melhor = null, menor = 1e9;
        for (const dy of [0, -12, 12, -23, 23, -34, 34]) for (const dx of [0, -l * 0.35, l * 0.35, -l * 0.7, l * 0.7]) {
          const x = X + dx, y = Y + dy; let custo = Math.hypot(dx, dy) * 0.018; if (custo >= menor || postos.some((e) => Math.abs(x - e.x) < l + e.l && Math.abs(y - e.y) < h + e.h)) continue;
          for (const [a, b, peso] of perto) { const u = l + m - Math.abs(a - x), v = h + m - Math.abs(b - y); if (u > 0 && v > 0) custo += peso * Math.min(1, u / (m * 2)) * Math.min(1, v / (m * 2)); }
          if (custo < menor) { menor = custo; melhor = { tipo, nome, txt, corpo, l, h, x, y, dx, dy, nx, ny }; }
        }
        if (melhor) { postos.push(melhor); nomes.push(melhor); }
      }
    }
  }
  /** Nomes por cima dos ícones. */
  function escrever(c, t, ox, oy, z, k, lado) {
    escritos = []; if (!est.areas) return;
    c.save(); c.textAlign = "center"; c.textBaseline = "middle"; c.lineJoin = "round";
    if (passoZ !== Math.round(z * 5)) { passoZ = Math.round(z * 5); arrumar(c, z, k, lado); }
    for (const { tipo, nome, txt, corpo, l, h, dx, dy, nx, ny } of nomes) {
      let x = ox + nx * k + dx; const y = oy + ny * k + dy; if (x < 0 || y < -10 || x > t.x || y > t.y + 10) continue;
      if (t.x < 820 && 2 * l < t.x - 12) x = Math.min(t.x - l - 4, Math.max(l + 4, x));   // na beira da tela o nome encosta em vez de sair cortado
      if (escritos.some((e) => x - l < e.x1 && x + l > e.x0 && y - h < e.y1 && y + h > e.y0)) continue;
      c.font = fonteDe(tipo, corpo); c.globalAlpha = tipo === "mar" || est.naArea(tipo, nome) ? 1 : 0.45;
      if (tipo !== "mar") { c.lineWidth = corpo * 0.26; c.strokeStyle = "rgba(40,26,52,.9)"; c.strokeText(txt, x, y); } c.fillStyle = NOME[tipo][1]; c.fillText(txt, x, y);
      if (tipo !== "mar") escritos.push({ x0: x - l, x1: x + l, y0: y - h, y1: y + h, tipo, nome });
    }
    c.restore();
  }

  function desenhar() {
    const t = mapa.getSize(), d = Math.min(devicePixelRatio || 1, 3), c = tela.getContext("2d"), w = Math.round(t.x * d), h = Math.round(t.y * d);
    if (tela.width !== w || tela.height !== h) { tela.width = w; tela.height = h; tela.style.width = t.x + "px"; tela.style.height = t.y + "px"; }
    c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, t.x, t.y);
    const z = mapa.getZoom(), k = 2 ** z, [ox, oy] = paraTela(0, 0); base.desenhar(ox, oy, k, t.x, t.y, d);
    const lado = Math.round(Math.max(14, Math.min(31, 14.5 + z * 3.6))), cel = z < 5 ? Math.max(20, lado * 1.25) : 14, grade = new Map();
    for (const i of est.itens) {
      const x = ox + i[2] * k, y = oy + i[3] * k;
      if (x < -20 || y < -20 || x > t.x + 20 || y > t.y + 20 || !visivel(i)) continue;
      const g = Math.floor(x / cel) * 10007 + Math.floor(y / cel), a = grade.get(g), p = TIPO[i[1]][3];
      if (!a) grade.set(g, { i, x, y, n: 1, p }); else { a.n++; if (p > a.p) Object.assign(a, { i, x, y, p }); }
    }
    riscar(c, d, ox, oy, z, k); rodovias(c, t, ox, oy, z, k);
    desenhados = [...grade.values()].sort((a, b) => a.p - b.p || a.y - b.y);
    for (const g of desenhados) { const s = carimbo(g.i[1], lado, g.i[4], d); c.drawImage(s, g.x - s.t / 2, g.y - s.t / 2, s.t, s.t); }
    escrever(c, t, ox, oy, z, k, lado);
    if (est.sel?.alvos?.length) farol(c, t);
  }
  /** O farol: anoitece em volta e acende em pôr do sol os pontos da etapa de agora. */
  function farol(c, t) {
    const ps = est.sel.alvos.map(([x, y, tipo]) => [...paraTela(x, y), tipo]), R = ps.length > 1 ? 62 : 92, v = veu.getContext("2d"), w = Math.ceil(t.x / 3), h = Math.ceil(t.y / 3);
    if (veu.width !== w || veu.height !== h) { veu.width = w; veu.height = h; }
    v.globalCompositeOperation = "source-over"; v.clearRect(0, 0, w, h); v.fillStyle = `rgba(38,18,50,${(ps.length > 1 ? 0.5 : 0.7) * luz})`; v.fillRect(0, 0, w, h); v.globalCompositeOperation = "destination-out";
    for (const [x, y] of ps) { const g = v.createRadialGradient(x / 3, y / 3, (R * 0.4) / 3, x / 3, y / 3, (R * 2) / 3); g.addColorStop(0, "#000"); g.addColorStop(1, "rgba(0,0,0,0)"); v.fillStyle = g; v.fillRect((x - R * 2) / 3, (y - R * 2) / 3, (R * 4) / 3, (R * 4) / 3); }
    c.drawImage(veu, 0, 0, t.x, t.y);
    for (const [x, y] of ps) {
      const q = c.createRadialGradient(x, y, 0, x, y, R * 1.6), a = 0.42 * luz; q.addColorStop(0, `rgba(255,223,128,${a})`); q.addColorStop(0.45, `rgba(245,137,155,${a * 0.75})`); q.addColorStop(0.75, `rgba(233,99,188,${a * 0.4})`); q.addColorStop(1, "rgba(233,99,188,0)");
      c.fillStyle = q; c.fillRect(x - R * 1.6, y - R * 1.6, R * 3.2, R * 3.2);
    }
    for (const [x, y, tipo] of ps) {
      const anel = c.createLinearGradient(x, y - 28, x, y + 28); anel.addColorStop(0, "#ffdf80"); anel.addColorStop(0.5, "#f5899b"); anel.addColorStop(1, "#e963bc");
      c.beginPath(); c.arc(x, y, 27, 0, 7); c.fillStyle = "#3a2147"; c.fill(); c.lineWidth = 3.5; c.strokeStyle = anel; c.stroke(); placa(c, tipo, x, y, tipo === "desbloqueio" ? 24 : 28);
    }
  }

  // Dois toques e a roda do mouse: o zoom desliza até o lugar em vez de pular (o fundo em vetor aguenta redesenhar cada quadro)
  let voo = 0;
  const pousar = () => { if (voo) { cancelAnimationFrame(voo); voo = 0; mapa._moveEnd(true); } };
  mapa.setZoomAround = (onde, alvo) => {
    const p = onde instanceof L.Point ? onde : mapa.latLngToContainerPoint(onde), z0 = mapa.getZoom(), z1 = mapa._limitZoom(alvo), ancora = mapa.containerPointToLatLng(p), fora = p.subtract(mapa.getSize().divideBy(2)), ms = calmo ? 0 : 220, t0 = performance.now(); if (z1 === z0) return mapa;
    pousar(); mapa._moveStart(true, false);
    const passo = (t) => {
      const q = ms ? Math.min(1, Math.max(0, (t - t0) / ms)) : 1, z = z0 + (z1 - z0) * (1 - (1 - q) ** 3);
      mapa._move(mapa.options.crs.pointToLatLng(mapa.options.crs.latLngToPoint(ancora, z).subtract(fora), z), z);
      if (q < 1) voo = requestAnimationFrame(passo); else { voo = 0; mapa._moveEnd(true); mapa.panInsideBounds(mapa.options.maxBounds, { animate: false }); }
    };
    passo(t0); return mapa;
  };
  mapa.getContainer().addEventListener("pointerdown", pousar, { capture: true, passive: true });

  mapa.on("move zoom resize", pintar);
  mapa.on("moveend", () => { const c = mapa.getCenter(); aoMover([c.lat, c.lng, mapa.getZoom()]); });
  mapa.on("click", (e) => {
    const { x, y } = e.containerPoint, z = mapa.getZoom(), e1 = escritos.find((r) => x > r.x0 && x < r.x1 && y > r.y0 && y < r.y1); let m = null, dm = 26;
    if (e1 && z < 2.6) return aoNome(e1.tipo, e1.nome);   // de longe o nome cobre as placas: tocar nele abre a área
    for (const g of desenhados) { const d = Math.hypot(g.x - x, g.y - y) - g.p * 0.3; if (d < dm) { dm = d; m = g; } }
    if (e1 && dm > 12) return aoNome(e1.tipo, e1.nome);
    if (m && m.n > 1 && mapa.getZoom() < 5) { aoTocar(null); return mapa.setView([-m.i[3], m.i[2]], Math.min(7, mapa.getZoom() + 1.5), { animate: false }); }
    aoTocar(m ? m.i : null);
  });
  Promise.all([document.fonts?.load("800 12px Jost"), document.fonts?.load('700 12px "Barlow Condensed"')]).then(() => { carimbos.clear(); passoZ = null; pintar(); }); // as letras J e L usam a fonte do app
  pintar();
  return {
    pintar() { passoZ = null; pintar(); },
    zoom: () => mapa.getZoom(),
    meio() { const c = mapa.getCenter(); return [c.lng, -c.lat]; },
    centrar([px, py], z, folha) { // deixa o ponto na parte livre da tela, entre as placas do topo e a folha
      const alvo = Math.max(z || 0, mapa.getZoom()), s = mapa.getSize(), p = mapa.project([-py, px], alvo);
      if (s.x < 820) p.y += s.y / 2 - Math.max(0, (Math.max(150, folha.getBoundingClientRect().top) + 104) / 2); else p.x += 160;
      mapa.setView(mapa.unproject(p, alvo), alvo, { animate: false });
    },
    /** Mostra a área inteira; ignora os 2% mais afastados de cada lado. */
    enquadrar(itens) {
      if (!itens.length) return; const c = (n) => { const v = itens.map((i) => i[n]).sort((a, b) => a - b), p = (q) => v[Math.round((v.length - 1) * q)]; return [p(0.02), p(0.98)]; }, [x0, x1] = c(2), [y0, y1] = c(3);
      mapa.fitBounds([[-y1 - 2, x0 - 2], [-y0 + 2, x1 + 2]], { paddingTopLeft: [24, 130], paddingBottomRight: [24, 90], maxZoom: 4, animate: false });
    },
    /** Leva até os pontos da etapa, com a folha fechada: um só vai para o meio; vários cabem todos na tela. */
    mostrar(ps) {
      if (ps.length === 1) mapa.setView([-ps[0][1], ps[0][0]], Math.max(4, mapa.getZoom()), { animate: false });
      else mapa.fitBounds(L.latLngBounds(ps.map(([x, y]) => [-y, x])), { paddingTopLeft: [44, 140], paddingBottomRight: [44, 184], maxZoom: 5, animate: false });
      pintar();
    },
    /** Acende o farol: de uma vez, ou subindo a luz quando ele acabou de abrir um ponto. */
    acender(subindo) {
      if (calmo || !subindo) { luz = 1; return pintar(); }
      const t0 = performance.now(); (function passo(t) { const k = Math.min(1, Math.max(0, (t - t0) / 420)); luz = 1 - (1 - k) ** 3; desenhar(); if (k < 1) requestAnimationFrame(passo); })(t0);
    },
  };
}
