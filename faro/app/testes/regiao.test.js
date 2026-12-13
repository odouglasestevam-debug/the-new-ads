// Regiao, filtro por area e novos degraus de dica. So imprime contagem.
import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs";
import { criarBase, liberar, mapa, semPonto, futuro, norm } from "../src/portao.js";
const ler = (f) => JSON.parse(fs.readFileSync(new URL(f, import.meta.url), "utf8")), c = ler("../src/conteudo.json"), areas = ler("../public/areas.json"), base = criarBase(c);
const s = (capitulo, autorizado = {}) => ({ capitulo, nivel_padrao: 0, autorizado, marcas: {} }), zero = (n, r) => assert.equal(n, 0, `${r}: ${n}`);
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
test("nivel 0 ja diz o bairro", () => { zero(desc.filter((o) => o.z !== undefined && o.c !== "casa" && !R[o.z].some((n) => n && liberar(base, s(3), o.i).inicio.includes(n))).length, "nivel 0 sem lugar"); zero(desc.filter((o) => / L\.|undefined|null/.test(liberar(base, s(3), o.i).inicio)).length, "texto quebrado"); });
test("evento e segredo so dizem o nome e o endereco da fonte junto com tudo", () => {
  const inicial = new Set(Object.values(c.fontes).map((f) => f[1])); let nome = 0, url = 0, some = 0;
  for (const o of desc.filter((x) => ["evento", "segredo", "desbloqueio"].includes(x.c))) { const r = liberar(base, s(3, { [o.i]: 2 }), o.i); nome += "nome" in r; url += r.fontes.some((f) => !inicial.has(f.url)); some += !liberar(base, s(3, { [o.i]: 3 }), o.i).nome && !!o.n; }
  zero(nome, "nome no nivel 2"); zero(url, "endereco no nivel 2"); assert.ok(some < 12, `nome sumiu no nivel 3: ${some}`);
});
test("dica 1 diz onde, e nenhuma dica tem travessao ou resto de ingles", () => {
  const com = desc.filter((o) => o.x !== undefined), sem = com.filter((o) => !o.t?.[1]).length; assert.ok(sem / com.length < 0.2, `sem dica 1: ${sem} de ${com.length}`);
  zero(desc.filter((o) => Object.values(o.t || {}).some((t) => /[—–]|\bnull\b|\bundefined\b|\b\d{1,2} ?[ap]m\b/i.test(t))).length, "texto sujo");
  zero(semPonto(base, s(3)).filter((x) => x.zona !== -1 && !R[x.zona]).length, "lista sem ponto com regiao quebrada");
});
