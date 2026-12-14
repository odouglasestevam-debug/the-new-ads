// Faro, mapa em vetor (rodar uma vez, depois de pipeline/apoio_contornos.py): enxuga os contornos, triangula e grava public/m1/,
// que o aparelho desenha na placa de vídeo (vetor.js). longe.bin e medio.bin têm o mapa todo visto de longe e de média distância; cada bloco tem o detalhe de perto.
// O mapa do jogo não muda, então a tarefa diária não refaz. Se refizer, troque a pasta (m2) aqui, no vetor.js e no sw.js.
// Uso: node vetor.mjs
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs"; import { gzipSync } from "node:zlib"; import earcut from "./apoio/earcut.js";
const DE = new URL("../dados-brutos/contornos/", import.meta.url), SAI = new URL("./public/m1/", import.meta.url);
const X0 = 192, Y0 = 200, COL = 13, LIN = 18, LADO = 32, FA = 1900, FB = 110;   // escala do detalhe (por bloco) e do mapa todo
// de perto: quanto cada camada pode ser simplificada (parede de prédio fica reta), quanto alisar a beira e o menor furo que fica
const TOL = { predio: 0.02, estrada: 0.01, piso: 0.012, cidade: 0.01, areia: 0.01 }, ALISAR = { estrada: 7, rua: 2, mar: 1 }, FURO = { estrada: 0.3, rua: 0.04, predio: 0.03 };
const NIVEL = { a: { f: 1, tol: 0.007 }, b: { f: 4, tol: 0.03 }, c: { f: 16, tol: 0.11 } };
const CAMADAS = ["cidade", "areia", "mar", "fundo0", "fundo1", "fundo2", "fundo3", "fundo4", "fundo5", "fundo6", "piso", "rua", "estrada", "predio"], TRACO = ["mar", "rua", "estrada", "predio"];

/** Douglas-Peucker num anel: tira o ponto que não muda o desenho. */
function enxugar(p, tol) {
  const n = p.length / 2; if (n < 5) return p; const fica = new Uint8Array(n + 1), x = (i) => p[2 * (i % n)], y = (i) => p[2 * (i % n) + 1];
  let longe = 0, m = 0; for (let i = 1; i < n; i++) { const d = (x(i) - x(0)) ** 2 + (y(i) - y(0)) ** 2; if (d > m) { m = d; longe = i; } }
  fica[0] = fica[longe] = 1; const pilha = [[0, longe], [longe, n]];
  while (pilha.length) {
    const [i, j] = pilha.pop(), ax = x(i), ay = y(i), dx = x(j) - ax, dy = y(j) - ay, l2 = dx * dx + dy * dy; let m = tol * tol, q = -1;
    for (let k = i + 1; k < j; k++) { const t = l2 ? Math.max(0, Math.min(1, ((x(k) - ax) * dx + (y(k) - ay) * dy) / l2)) : 0, d = (x(k) - ax - t * dx) ** 2 + (y(k) - ay - t * dy) ** 2; if (d > m) { m = d; q = k; } }
    if (q > 0) { fica[q] = 1; pilha.push([i, q], [q, j]); }
  }
  const s = []; for (let i = 0; i < n; i++) if (fica[i]) s.push(x(i), y(i)); return s;
}
const area = (p) => { let s = 0; for (let i = 0, n = p.length, j = n - 2; i < n; j = i, i += 2) s += p[j] * p[i + 1] - p[i] * p[j + 1]; return Math.abs(s) / 2; };
/** Média com os vizinhos ao longo da beira (os pontos vêm a 1/64 de unidade um do outro). Não mexe na borda do bloco, para os blocos continuarem se encostando. */
function alisar(p, r, beira) {
  const n = p.length / 2; if (!r || n < 6 * r) return p; const s = new Float32Array(p.length), preso = (i) => beira.some((v) => Math.abs(p[2 * i] - v) < 0.02 || Math.abs(p[2 * i + 1] - v) < 0.02);
  for (let i = 0; i < n; i++) { let a = r, pode = true; if (preso(i)) pode = false; else while (a > 0 && (preso((i + a) % n) || preso((i - a + n) % n))) a--; if (!pode || !a) { s[2 * i] = p[2 * i]; s[2 * i + 1] = p[2 * i + 1]; continue; } let x = 0, y = 0, w = 0; for (let k = -a; k <= a; k++) { const j = ((i + k + n) % n) * 2, f = a + 1 - Math.abs(k); x += p[j] * f; y += p[j + 1] * f; w += f; } s[2 * i] = x / w; s[2 * i + 1] = y / w; }
  return s;
}
/** Números parecidos com o vizinho comprimem bem: guarda só a diferença, em planos de bytes separados. */
function plano(nums, planos) { const b = Buffer.alloc(nums.length * planos); let antes = 0; nums.forEach((n, i) => { const d = n - antes, z = d < 0 ? -2 * d - 1 : 2 * d; antes = n; if (z >= 256 ** planos) throw new Error("diferença grande demais: " + d); for (let p = 0; p < planos; p++) b[p * nums.length + i] = Math.floor(z / 256 ** p) & 255; }); return b; }
function gravar(nome, cab, pedacos) { const c = Buffer.from(JSON.stringify({ ...cab, partes: pedacos.map(([n, v, p]) => [n, v.length, p]) })), t = Buffer.alloc(4); t.writeUInt32LE(c.length); const z = gzipSync(Buffer.concat([t, c, ...pedacos.map(([, v, p]) => plano(v, p))]), { level: 9 }); writeFileSync(new URL(nome, SAI), z); return z.length; }

/** Uma malha: os pontos de todas as camadas juntos, os triângulos por camada (e por bloco) e os traços da beira. */
function malha() { const v = { x: [], y: [], i: [], s: [], fi: [], fs: [] }; return v; }
function juntar(m, poligonos, tol, q, beira, camada, perto) {
  const t0 = m.i.length, s0 = m.s.length / 2;
  for (const { aneis, traco } of poligonos) {
    if (camada === "piso" && !perto && area(aneis[0]) < 0.35) continue;   // de longe, recuo de calçada é só ruído
    const r = aneis.filter((a, i) => !i || area(a) > (FURO[camada] || 0) * (perto ? 1 : 2)).map((a) => enxugar(perto ? alisar(a, ALISAR[camada], beira) : a, tol)).filter((a) => a.length > 5); if (!r.length) continue; const plano = [], furos = [], base = m.x.length;
    for (const a of r) {
      const n = a.length / 2, o = base + plano.length / 2; if (plano.length) furos.push(plano.length / 2); plano.push(...a);
      for (let k = 0; k < n; k++) { const [x, y] = q(a[2 * k], a[2 * k + 1]); m.x.push(x); m.y.push(y); }
      if (traco) for (let k = 0; k < n; k++) { const j = (k + 1) % n, b = beira.some((v) => (Math.abs(a[2 * k] - v) < 1e-3 && Math.abs(a[2 * j] - v) < 1e-3) || (Math.abs(a[2 * k + 1] - v) < 1e-3 && Math.abs(a[2 * j + 1] - v) < 1e-3)); if (!b) m.s.push(o + k, o + j); }
    }
    for (const i of earcut(plano, furos)) m.i.push(base + i);
  }
  return [m.i.length - t0, m.s.length / 2 - s0];
}
const partesDe = (m) => [["x", m.x, 3], ["y", m.y, 3], ["i", m.i, 3], ["s", m.s, 3], ["fi", m.fi, 4], ["fs", m.fs, 4]];

const blocos = new Map();
for (const arq of readdirSync(DE).filter((n) => /^\d+,\d+\.bin$/.test(n))) {
  const b = readFileSync(new URL(arq, DE)), t = b.readUInt32LE(0), cab = JSON.parse(b.subarray(4, 4 + t)), v = new Float32Array(b.buffer.slice(b.byteOffset + 4 + t, b.byteOffset + b.length)), pol = {}; let o = 0;
  for (const [chave, tam] of cab) { const aneis = tam.map((n) => { const a = v.subarray(o, o + 2 * n); o += 2 * n; return a; }); (pol[chave] ??= []).push({ aneis, traco: TRACO.includes(chave.slice(2)) }); }
  blocos.set(arq.slice(0, -4), pol);
}
rmSync(SAI, { recursive: true, force: true }); mkdirSync(SAI);
const beira = ({ f }) => [-0.5 * f / 64, LADO + 1.5 * f / 64], lista = []; let soma = 0, pontos = 0;
for (const [nome, pol] of blocos) {
  const m = malha(); for (const c of CAMADAS) { const [t, s] = juntar(m, pol["a." + c] || [], TOL[c] || NIVEL.a.tol, (x, y) => [Math.round((x + 0.5) * FA), Math.round((y + 0.5) * FA)], beira(NIVEL.a), c, true); m.fi.push(t); m.fs.push(s); }
  if (m.x.length > 65535 * 64) throw new Error("bloco grande"); soma += gravar(nome.replace(",", "-") + ".bin", {}, partesDe(m)); pontos += m.x.length; lista.push(nome);
}
console.log("de perto:", lista.length, "blocos,", pontos, "pontos,", Math.round(soma / 1024), "KB");
const relevo = readFileSync(new URL("relevo.raw", DE)), [rw, rh] = [COL * 32, LIN * 32]; if (relevo.length !== rw * rh) throw new Error("relevo com tamanho errado");
const cab = { x0: X0, y0: Y0, col: COL, lin: LIN, lado: LADO, fa: FA, fb: FB, camadas: CAMADAS, blocos: lista, relevo: [rw, rh] };
for (const [n, arq] of [["b", "medio.bin"], ["c", "longe.bin"]]) {
  const m = malha(), por = {}; for (const c of CAMADAS) for (let l = 0; l < LIN; l++) for (let k = 0; k < COL; k++) { const [t, s] = juntar(m, blocos.get(`${k},${l}`)?.[`${n}.${c}`] || [], NIVEL[n].tol * (c.startsWith("fundo") || c === "piso" ? 2 : 1), (x, y) => [Math.round((x + 0.5 + k * LADO) * FB), Math.round((y + 0.5 + l * LADO) * FB)], beira(NIVEL[n]), c, false); m.fi.push(t); m.fs.push(s); }
  const kb = n === "c" ? gravar(arq, cab, [...partesDe(m), ["relevo", [...relevo], 2]]) : gravar(arq, {}, partesDe(m));
  CAMADAS.forEach((c, i) => { por[c] = Math.round(m.fi.slice(i * LIN * COL, (i + 1) * LIN * COL).reduce((a, b) => a + b, 0) / 3000) + "k"; });
  console.log(arq, m.x.length, "pontos,", m.i.length / 3, "triangulos,", m.s.length / 2, "tracos,", Math.round(kb / 1024), "KB", JSON.stringify(por));
}
