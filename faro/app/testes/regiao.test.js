// Regiao, filtro por area e novos degraus de dica. So imprime contagem.
import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs";
import { criarBase, liberar, mapa, semPonto, futuro, chaveDe } from "../src/portao.js";
const ler = (f) => JSON.parse(fs.readFileSync(new URL(f, import.meta.url), "utf8")), c = ler("../src/conteudo.json"), areas = ler("../public/areas.json"), base = criarBase(c);
const s = (capitulo, progresso = {}) => ({ capitulo, progresso, marcas: {} }), zero = (n, r) => assert.equal(n, 0, `${r}: ${n}`);
const desc = c.itens.filter((o) => o.k !== "mecanica" && o.c !== "missao_principal" && !futuro(s(3), o)), R = c.regioes;
test("todo ponto do mapa tem regiao que existe, e ela e a mesma da folha", () => {
  const m = mapa(base, s(3)); zero(m.filter((x) => !R[x[5]]).length, "ponto sem regiao"); assert.ok(m.length > 9000);
  let ruim = 0; for (const x of m) if (x[0]) { const r = liberar(base, s(3), x[0]), [b, ci, co] = R[x[5]]; ruim += !(r.regiao || "").includes(b || ci || co); } zero(ruim, "folha e filtro discordam");
});
test("os cinco condados cobrem tudo e cada cidade fica em um so", () => {
  assert.equal(new Set(R.map((r) => r[2])).size, 5); zero(R.filter((r) => !r[2]).length, "regiao sem condado"); const de = new Map(); let ruim = 0;
  for (const [, ci, co] of R) if (ci) { if (de.has(ci) && de.get(ci) !== co) ruim++; de.set(ci, co); } zero(ruim, "cidade em dois condados");
});
test("todo nome escrito no mapa abre uma area com algo dentro", () => {
  const n = { bairro: 0, area: 0, cidade: 1, condado: 2 }; let ruim = 0; for (const t in n) for (const [nome] of areas.nomes[t]) ruim += !R.some((r) => r[n[t]] === nome); zero(ruim, "nome sem area");
  assert.ok(areas.nomes.cidade.length >= 12 && areas.nomes.bairro.length >= 20 && areas.divisas.length >= 15);
});
test("a lista de geografia publica nao carrega nada de descoberta", () => {
  const txt = JSON.stringify(areas); zero(desc.filter((o) => o.n.length >= 8 && txt.includes(o.n) && !R.some((r) => r.includes(o.n))).length, "nome de descoberta em areas.json"); assert.deepEqual(Object.keys(areas).sort(), ["divisas", "nomes", "rodovias"]);
});
test("a ficha ja diz o bairro, sem resto de texto quebrado", () => { zero(desc.filter((o) => o.z !== undefined && !R[o.z].some((n) => n && (liberar(base, s(3), o.i).regiao || "").includes(n))).length, "ficha sem lugar"); zero(desc.filter((o) => / L\.|undefined|null/.test(liberar(base, s(3), o.i).regiao || "")).length, "texto quebrado"); });
test("evento e segredo so dizem o nome e o endereco da fonte no fim ou com a solucao", () => {
  // a unica pagina da fonte que pode aparecer antes do fim e a que lista todos os eventos juntos: o endereco nao diz qual e
  const inicial = new Set([...Object.values(c.fontes).map((f) => f[1]), "https://gtatown.com/track/random-encounters"]); let nome = 0, url = 0, some = 0;
  for (const o of desc.filter((x) => ["evento", "segredo", "desbloqueio"].includes(x.c))) { const r = liberar(base, s(3), o.i); nome += "nome" in r; url += r.fontes.some((f) => !inicial.has(f.url)); some += !liberar(base, s(3, { [chaveDe(base, o)]: { item: o.i, etapa: 0, ajudas: {}, solucao: true } }), o.i).nome && !!o.n; }
  zero(nome, "nome antes da hora"); zero(url, "endereco antes da hora"); assert.ok(some < 12, `nome sumiu no fim: ${some}`);
});
test("lista sem ponto com regiao que existe", () => zero(semPonto(base, s(3)).filter((x) => x.zona !== -1 && !R[x.zona]).length, "regiao quebrada"));
