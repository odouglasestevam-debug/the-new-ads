// Faro, mapa em vetor (rodar uma vez): baixa ruas, costa, praias, parques e prédios do Open GTA 6 Map (CC BY 4.0),
// arredonda as curvas, triangula e grava public/leonida-1.bin, que o aparelho desenha na placa de vídeo (vetor.js).
// O mapa do jogo não muda, então a tarefa diária não refaz. Se refizer, troque o número do arquivo aqui, no vetor.js e no sw.js.
// Uso: node vetor.mjs
import { writeFileSync } from "node:fs"; import { gzipSync } from "node:zlib"; import earcut from "./apoio/earcut.js";
const SAI = new URL("./public/leonida-1.bin", import.meta.url), BASE = "https://fbritoferreira.github.io/gta6/data/";
const X0 = 200, Y0 = 205, F = 100;   // posição em centésimos de unidade do mapa (uns 30 cm no jogo)
const baixar = async (n) => { const r = await fetch(`${BASE}${n}.json`, { headers: { "user-agent": "faro-uso-pessoal/0.2" } }); if (!r.ok) throw new Error(`${n}: ${r.status}`); return r.json(); };
const [terra, chao, ruas, trilhos] = await Promise.all(["land", "surface", "roads", "rails"].map(baixar));

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
/** Arredonda os cantos da linha, cortando no máximo `corte` de cada lado: curva vira curva, doca continua doca. */
function curva(p, fechada, corte, voltas = 2) {
  for (let v = 0; v < voltas; v++) {
    const n = p.length, s = []; if (n < 3) return p;
    for (let i = 0; i < n; i++) {
      if (!fechada && (i === 0 || i === n - 1)) { s.push(p[i]); continue; }
      const a = p[(i + n - 1) % n], b = p[i], c = p[(i + 1) % n], da = dist(a, b), dc = dist(b, c); if (!da || !dc) continue;
      const ka = Math.min(0.25, corte / da), kc = Math.min(0.25, corte / dc);
      s.push([b[0] + (a[0] - b[0]) * ka, b[1] + (a[1] - b[1]) * ka], [b[0] + (c[0] - b[0]) * kc, b[1] + (c[1] - b[1]) * kc]);
    }
    p = s; corte /= 2;
  }
  return p;
}
/** Douglas-Peucker: tira o ponto que não muda o desenho. */
function enxugar(p, tol) {
  if (p.length < 3) return p; const fica = new Uint8Array(p.length), pilha = [[0, p.length - 1]]; fica[0] = fica[p.length - 1] = 1;
  while (pilha.length) {
    const [i, j] = pilha.pop(), [ax, ay] = p[i], dx = p[j][0] - ax, dy = p[j][1] - ay, l2 = dx * dx + dy * dy; let m = tol * tol, q = -1;
    for (let k = i + 1; k < j; k++) { const t = l2 ? Math.max(0, Math.min(1, ((p[k][0] - ax) * dx + (p[k][1] - ay) * dy) / l2)) : 0, d = (p[k][0] - ax - t * dx) ** 2 + (p[k][1] - ay - t * dy) ** 2; if (d > m) { m = d; q = k; } }
    if (q > 0) { fica[q] = 1; pilha.push([i, q], [q, j]); }
  }
  return p.filter((_, k) => fica[k]);
}
function anel(r, corte, tol) {
  if (r.length > 1 && dist(r[0], r.at(-1)) < 1e-6) r = r.slice(0, -1);
  if (corte) r = curva(r, true, corte); const m = r.length >> 1;   // parte em dois para o enxugar não depender do ponto inicial
  return m < 2 ? r : [...enxugar(r.slice(0, m + 1), tol).slice(0, -1), ...enxugar([...r.slice(m), r[0]], tol).slice(0, -1)];
}
const q = ([x, y]) => [Math.round((x - X0) * F), Math.round((y - Y0) * F)], pedacos = [], indice = {};
/** Números quase iguais ao vizinho comprimem bem: guarda só a diferença, separada em planos de bytes. */
function guardar(nome, nums, planos) {
  const b = Buffer.alloc(nums.length * planos); let antes = 0;
  nums.forEach((n, i) => { const d = n - antes, z = d < 0 ? -2 * d - 1 : 2 * d; antes = n; if (z >= 256 ** planos) throw new Error(`${nome}: diferença grande demais`); for (let p = 0; p < planos; p++) b[p * nums.length + i] = (z >>> (8 * p)) & 255; });
  indice[nome] = [nums.length, planos]; pedacos.push(b);
}
/** Linhas ou anéis: tamanho de cada um, depois todos os x e todos os y. */
function guardarLinhas(nome, lista) { const p = lista.flatMap((l) => l.map(q)); guardar(nome + ".n", lista.map((l) => l.length), 3); guardar(nome + ".x", p.map((v) => v[0]), 3); guardar(nome + ".y", p.map((v) => v[1]), 3); return p.length; }

const poligonos = { terra, ...Object.fromEntries(["shallow", "park", "urban", "paved", "building", "sand"].map((k) => [k, chao.features.filter((f) => f.properties.layer === k).map((f) => f.geometry.coordinates)])) };
const NOME = { shallow: "raso", park: "parque", urban: "cidade", paved: "piso", building: "predio", sand: "areia" }, CORTE = { terra: 0.5, shallow: 1.2, park: 0.6, urban: 0.25, paved: 0, building: 0, sand: 0.5 };
let tri = 0;
for (const [k, lista] of Object.entries(poligonos)) {
  const aneisTodos = [], ind = []; let base = 0;
  for (const pol of lista) {
    const aneis = pol.map((r) => anel(r, CORTE[k], k === "building" ? 0.004 : k === "shallow" ? 0.04 : 0.02)).filter((r) => r.length > 2); if (!aneis.length) continue;
    const plano = [], furos = []; aneis.forEach((r, i) => { if (i) furos.push(plano.length / 2); for (const p of r) plano.push(...p); aneisTodos.push(r); });
    for (const i of earcut(plano, furos)) ind.push(base + i); base += plano.length / 2;
  }
  const n = NOME[k] || k; guardarLinhas(n, aneisTodos); guardar(n + ".i", ind, 3); tri += ind.length / 3; console.log(n, lista.length, "poligonos,", base, "pontos,", ind.length / 3, "triangulos");
  if (k === "terra") guardarLinhas("costa_longe", aneisTodos.map((r) => enxugar([...r, r[0]], 0.15)).filter((r) => r.length > 3));
}
const linhas = (nome, lista) => console.log(nome, lista.length, "linhas,", guardarLinhas(nome, lista), "pontos");
for (const [k, n] of [["minor", "trilha"], ["street", "rua"], ["main", "avenida"], ["highway", "estrada"]]) {
  const l = ruas.features.filter((f) => f.properties.kind === k).map((f) => enxugar(curva(f.geometry.coordinates, false, 0.3), 0.008));
  linhas(n, l); linhas(n + "_longe", l.map((p) => enxugar(p, 0.12)));
}
const tr = trilhos.features.map((f) => enxugar(curva(f.geometry.coordinates, false, 0.3), 0.01)); linhas("trilho", tr);
linhas("dormente", tr.flatMap((p) => { const s = []; let a = 0, pedaco = null; for (let i = 1; i < p.length; i++) { const L = dist(p[i - 1], p[i]), em = (t) => [p[i - 1][0] + ((p[i][0] - p[i - 1][0]) * t) / L, p[i - 1][1] + ((p[i][1] - p[i - 1][1]) * t) / L]; let t = 0; while (t < L) { const f = a % 0.7, dentro = f < 0.35 - 1e-9, passo = Math.min(L - t, (dentro ? 0.35 : 0.7) - f); if (dentro) { pedaco ??= [em(t)]; pedaco.push(em(t + passo)); } if (pedaco && (!dentro || f + passo >= 0.35 - 1e-9)) { s.push(pedaco); pedaco = null; } t += passo; a += passo; if (passo < 1e-9) { a += 1e-6; t += 1e-6; } } } if (pedaco) s.push(pedaco); return s; }));

// Profundidade do mar: distância até a terra, um ponto a cada 2 unidades, só para o degradê da água.
const L = 400, A = 570, seco = new Uint8Array(L * A);
for (const pol of terra) { for (let y = 0; y < A; y++) { const Y = Y0 + y + 0.5, xs = []; for (const r of pol) for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [ax, ay] = r[i], [bx, by] = r[j]; if (ay > Y !== by > Y) xs.push(ax + ((Y - ay) * (bx - ax)) / (by - ay)); } xs.sort((a, b) => a - b); for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.max(0, Math.ceil(xs[k] - X0 - 0.5)); x < Math.min(L, xs[k + 1] - X0 - 0.5); x++) seco[y * L + x] = 1; } }
const MARGEM = 60, W = L + 2 * MARGEM, H = A + 2 * MARGEM, d = new Float32Array(W * H).fill(1e9); for (let y = 0; y < A; y++) for (let x = 0; x < L; x++) if (seco[y * L + x]) d[(y + MARGEM) * W + x + MARGEM] = 0;
const passa = (i, o, c) => { if (d[o] + c < d[i]) d[i] = d[o] + c; }, R = Math.SQRT2;
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (x) passa(i, i - 1, 1); if (y) { passa(i, i - W, 1); if (x) passa(i, i - W - 1, R); if (x < W - 1) passa(i, i - W + 1, R); } }
for (let y = H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) { const i = y * W + x; if (x < W - 1) passa(i, i + 1, 1); if (y < H - 1) { passa(i, i + W, 1); if (x < W - 1) passa(i, i + W + 1, R); if (x) passa(i, i + W - 1, R); } }
let s = d; for (let v = 0; v < 6; v++) { const n = new Float32Array(W * H), P = v % 2 ? W : 1; for (let i = 0; i < W * H; i++) { let t = 0, c = 0; for (let k = -4; k <= 4; k++) { const j = i + k * P; if (j < 0 || j >= W * H || (P === 1 && Math.floor(j / W) !== Math.floor(i / W))) continue; t += Math.min(s[j], 60); c++; } n[i] = t / c; } s = n; }
const w = W >> 1, h = H >> 1, fundo = new Uint8Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = 2 * y * W + 2 * x; fundo[y * w + x] = Math.round(Math.min(1, (s[i] + s[i + 1] + s[i + W] + s[i + W + 1]) / 4 / 50) * 255); }
guardar("fundo", [...fundo], 2);

const cab = Buffer.from(JSON.stringify({ x0: X0, y0: Y0, f: F, fundo: [w, h, X0 - MARGEM, Y0 - MARGEM, W, H], partes: indice })), tam = Buffer.alloc(4); tam.writeUInt32LE(cab.length + ((4 - (cab.length % 4)) % 4));
const tudo = Buffer.concat([tam, cab, Buffer.alloc((4 - (cab.length % 4)) % 4, 32), ...pedacos]), z = gzipSync(tudo, { level: 9 }); writeFileSync(SAI, z);
console.log("total", tri, "triangulos,", Math.round(tudo.length / 1024), "KB,", Math.round(z.length / 1024), "KB comprimido");
