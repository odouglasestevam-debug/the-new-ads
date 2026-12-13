// O que precisa estar feito antes de ir ate o ponto. So imprime contagem: nunca o conteudo que falhou (spoiler).
import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs";
import { criarBase, liberar, mapa, feitas, acabou, missaoFeita, avancar, semPonto, futuro, norm } from "../src/portao.js";
const c = JSON.parse(fs.readFileSync(new URL("../src/conteudo.json", import.meta.url), "utf8")), base = criarBase(c), T = c.itens;
const s = (capitulo, extra = {}) => ({ capitulo, progresso: {}, marcas: {}, tenho: [], ...extra }), zero = (n, r) => assert.equal(n, 0, `${r}: ${n} falha(s)`);
const MIS = T.filter((o) => ["missao_secundaria", "tarefa", "missao_principal"].includes(o.c)), bit = (sv, id) => mapa(base, sv).find((i) => i[0] === id)?.[4] || 0;

test("o ponto que depende das missoes de alguem diz isso antes de ele dar o primeiro passo", () => {
  const o = T.find((x) => x.x !== undefined && x.cap === 3 && x.e?.some((e) => e.l)), r = liberar(base, s(3), o.i);
  assert.equal(r.atividade?.comecou ?? false, false); assert.ok(r.antes.falta && r.antes.linha); const l = o.e.find((e) => e.l); assert.ok(l.m.length >= 3); for (const m of l.m) assert.ok(r.antes.missoes.some((x) => x.id === m && x.nome && !x.feito));
  assert.ok(bit(s(3), o.i) & 256, "cadeado no mapa"); const pronto = s(3, { marcas: Object.fromEntries(l.m.map((m) => [m, "concluido"])), tenho: r.antes.outros.map((x) => x.chave) });
  assert.equal(bit(pronto, o.i) & 256, 0, "cadeado sai"); assert.equal(liberar(base, pronto, o.i).antes.falta, false);
});
test("toda exigencia da base aparece logo ao tocar no ponto", () => { let n = 0; for (const o of T) if (o.e && o.c !== "missao_principal") { const r = liberar(base, s(5), o.i); if (r && !r.antes) n++; if (r) for (const e of o.e) for (const m of e.m || []) { const x = base.porId.get(m); if (x.c !== "missao_principal" && !r.antes.missoes.some((y) => y.id === m)) n++; } } zero(n, "exigencia calada"); });
test("sem exigencia conhecida o app diz que nao sabe e nunca promete que da para fazer", () => {
  let cala = 0, promete = 0; for (const o of T) { const r = liberar(base, s(5), o.i); if (!r) continue; if (["missao_secundaria", "tarefa", "evento", "segredo", "desbloqueio"].includes(o.c) && !o.e && r.antes_texto !== "Pré-requisito não informado") cala++; promete += /dá para fazer agora/i.test(JSON.stringify(r)); } zero(cala, "nao avisou"); zero(promete, "promessa");
});
for (const cap of [1, 2, 3, 4]) test(`capitulo ${cap}: a lista nao cita missao futura, nem quando ele pede para dizer qual e`, () => {
  const fut = new Set(MIS.filter((m) => m.cap > cap).map((m) => m.n)), atual = new Set(MIS.filter((m) => m.c === "missao_principal" && m.cap === cap).map((m) => m.n)); let n = 0, h = 0;
  for (const o of T) if (o.e && o.c !== "missao_principal") for (const ver of [false, true]) { const r = liberar(base, s(cap), o.i, ver); if (!r) continue; for (const m of r.antes.missoes) { n += fut.has(m.nome); if (!ver) h += atual.has(m.nome); } for (const x of r.antes.outros) n += [...fut].some((f) => f.length >= 8 && x.texto?.includes(f)); }
  zero(n, "missao futura na lista"); zero(h, "missao da historia do capitulo atual dita sem ele pedir");
});
test("exigencia que conta uma surpresa so aparece quando ele pede", () => { let n = 0, d = 0; for (const o of T) { const v = o.e?.find((e) => e.v); if (!v || o.c === "missao_principal") continue; const a = liberar(base, s(5), o.i), b = liberar(base, s(5), o.i, true); n += a.antes.outros.some((x) => x.chave === v.x && x.texto); d += b.antes.outros.some((x) => x.chave === v.x && x.texto); } zero(n, "surpresa sem ele pedir"); assert.ok(d > 10); });
test("marcar uma missao marca o que vem antes dela, e ordem nenhuma da volta", () => {
  let volta = 0, falhou = 0; for (const m of MIS) { const f = feitas(base, s(1, { marcas: { [m.i]: "concluido" } })); for (const a of base.antes.get(m.i) || []) if (!f.has(a)) falhou++; const visto = new Set(), fila = [...(base.antes.get(m.i) || [])]; while (fila.length) { const i = fila.pop(); if (visto.has(i)) continue; visto.add(i); fila.push(...(base.antes.get(i) || [])); } volta += visto.has(m.i); }
  zero(falhou, "antecessora de fora"); zero(volta, "missao que depende dela mesma");
});
test("historia de capitulo passado conta como feita, a do atual nao", () => { const f = feitas(base, s(3)), h = MIS.filter((m) => m.c === "missao_principal" && m.cap); zero(h.filter((m) => m.cap < 3 && !f.has(m.i)).length, "passada fora"); zero(h.filter((m) => m.cap >= 3 && f.has(m.i)).length, "atual ou futura dada como feita"); });
test("o que deixou de existir sai das listas e do mapa normal", () => { const v = s(3), f = feitas(base, v), g = T.filter((o) => acabou(v, o, f) && !futuro(v, o)); assert.ok(g.length >= 3); const l = new Set([...semPonto(base, v), ...avancar(base, v).abertos].map((x) => x.id)); zero(g.filter((o) => l.has(o.i)).length, "na lista"); zero(g.filter((o) => o.x !== undefined && !(bit(v, o.i) & 512)).length, "sem selo"); });
test("escrever o nome da missao acha a certa; futura e inventada respondem igual", () => {
  let ruim = 0, vaza = 0; for (const m of MIS) { if (missaoFeita(base, s(m.cap || 5), m.n.toUpperCase()) === null) ruim++; if (m.cap > 1 && !MIS.some((x) => x !== m && !(x.cap > 1) && norm(x.n).includes(norm(m.n.replace(/^(the|a) /i, "")))) && missaoFeita(base, s(1), m.n) !== null) vaza++; } zero(ruim, "nao achou"); zero(vaza, "futura respondeu"); assert.equal(missaoFeita(base, s(3), "nada disso existe"), null); assert.equal(missaoFeita(base, s(3), "a"), null);
});
test("texto das exigencias limpo", () => zero(T.flatMap((o) => o.e || []).filter((e) => e.x && (!e.t || /[—–]|\bnull\b|\b(after|finish|complete)\b/i.test(e.t) || e.t.length > 140)).length, "texto sujo"));
