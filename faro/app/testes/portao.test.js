// Ataques ao portao com a base real. So imprime contagem: nunca o conteudo que falhou (spoiler).
import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs";
import { criarBase, liberar, andar, chaveDe, nadaAconteceu, emAndamento, mapa, semPonto, avancar, missaoPorNome, buscar, norm } from "../src/portao.js";
const conteudo = JSON.parse(fs.readFileSync(new URL("../src/conteudo.json", import.meta.url), "utf8")), base = criarBase(conteudo);
const save = (capitulo, extra = {}) => ({ capitulo, progresso: {}, marcas: {}, ...extra });
/** O pior caso: ele pediu a solucao completa de tudo. */
const tudoAberto = (cap) => save(cap, { progresso: Object.fromEntries(conteudo.itens.filter((o) => o.at).map((o) => [chaveDe(base, o), { item: o.i, etapa: 0, ajudas: {}, solucao: true, em: "" }])) });
const zero = (n, rotulo) => assert.equal(n, 0, `${rotulo}: ${n} falha(s)`);
const MIS = conteudo.itens.filter((o) => ["missao_secundaria", "tarefa", "missao_principal"].includes(o.c));
const LUGAR = new Set(conteudo.regioes.flat().filter(Boolean));   // nome de missao igual a nome de lugar publico: conferido no teste de baixo
const nomesFuturos = (cap) => [...new Set(MIS.filter((m) => (m.cap || 0) > cap).map((m) => m.n).filter((n) => n.includes(" ") ? n.length >= 7 : n.length >= 8))].filter((n) => !LUGAR.has(n));
const contem = (txt, nomes) => nomes.filter((n) => new RegExp("(?<![\\p{L}\\d])" + n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(?![\\p{L}\\d])", "u").test(txt)).length;
const semUrl = (r) => JSON.stringify(r, (k, v) => (k === "url" || k === "fontes" ? undefined : v));

for (const cap of [1, 2, 3, 4]) test(`capitulo ${cap}: nada do futuro vaza em nenhuma saida`, () => {
  const s = save(cap), fut = conteudo.itens.filter((o) => o.cap > cap);
  zero(fut.filter((o) => liberar(base, s, o.i) !== null).length, "item futuro liberado");
  zero(fut.filter((o) => liberar(base, tudoAberto(cap), o.i) !== null || nadaAconteceu(base, s, o.i) !== null || !andar(base, s, o.i, "concluir", 1).erro).length, "progresso forjado abriu item futuro");
  const m = mapa(base, s), ids = new Set(fut.map((o) => o.i)); zero(m.filter((x) => ids.has(x[0])).length, "id futuro no mapa"); zero(m.filter((x) => x[1] === "futuro" && x[0] !== 0).length, "futuro com id");
  zero([...semPonto(base, s), ...avancar(base, s).abertos, ...emAndamento(base, tudoAberto(cap))].filter((x) => ids.has(x.id)).length, "id futuro em lista");
  // com a solucao de tudo aberta, nenhum texto cita missao de capitulo posterior
  const t = tudoAberto(cap), txt = conteudo.itens.flatMap((o) => [liberar(base, t, o.i, true), nadaAconteceu(base, t, o.i)]).filter(Boolean).map(semUrl).join("\n");
  zero(contem(txt, nomesFuturos(cap)), "nome de missao futura em texto liberado"); zero([...txt.matchAll(/(?:cap[ií]tulo|chapter) (\d|final)/gi)].filter((m) => (m[1] === "final" ? 5 : +m[1]) > cap).length, "cita capitulo futuro");
});
test("missao com nome de lugar: o lugar aparece, a missao nao", () => {
  const iguais = [...new Set(MIS.map((m) => m.n))].filter((n) => LUGAR.has(n)), s = save(1), alvo = conteudo.itens.find((o) => o.k !== "mecanica" && !o.cap && !MIS.includes(o)); assert.ok(iguais.length >= 1);
  for (const n of iguais) for (const [t, passa] of [[`Procure em ${n}.`, true], [`Perto de ${n}, Vice Beach.`, true], [`Aparece depois de ${n}.`, false], [`Conclua ${n} antes.`, false], [`Durante a missão ${n}, olhe.`, false]]) {
    const b = criarBase({ ...conteudo, itens: [...MIS, { ...alvo, t }] });
    assert.equal(liberar(b, s, alvo.i).detalhe === t, passa, `caso ${passa ? "lugar" : "missao"}`);
  }
  let n = 0; const tudo = tudoAberto(1), ex = new RegExp(`(após|depois d[aeo]|antes d[aeo]|missão|conclu\\S+)\\s+(a |o |de |da |do )?["“]?(${iguais.join("|")})`, "i");
  for (const o of conteudo.itens) { const r = liberar(base, tudo, o.i); if (r) n += ex.test(semUrl(r)); } zero(n, "missao futura citada pelo nome do lugar");
});
test("bloqueado e inexistente respondem igual", () => {
  const s = save(1), f = conteudo.itens.find((o) => o.cap === 4);
  assert.deepEqual(liberar(base, s, f.i), liberar(base, s, "ffffffffffff")); assert.deepEqual(andar(base, s, f.i, "dica", 1), andar(base, s, "ffffffffffff", "dica", 1)); assert.deepEqual(nadaAconteceu(base, s, f.i), nadaAconteceu(base, s, "ffffffffffff"));
  const mf = MIS.find((m) => m.c === "missao_principal" && m.cap === 5 && m.p); assert.deepEqual(missaoPorNome(base, s, mf.n), missaoPorNome(base, s, "nome que nao existe"));
});
test("busca por nome de descoberta nunca acha nada diferente", () => {
  let n = 0, tentativas = 0; const s = save(3);
  for (const o of conteudo.itens) if (o.k !== "mecanica" && norm(o.n).length >= 2) { tentativas++; n += buscar(base, s, o.n).some((r) => r.id === o.i || !conteudo.itens.find((x) => x.i === r.id && x.k === "mecanica")); if (tentativas >= 400) break; }
  zero(n, "busca revelou descoberta");
});
test("save invalido cai no mais restrito", () => { for (const c of [undefined, null, 0, -3, "abc", NaN]) zero(conteudo.itens.filter((o) => o.cap > 1 && liberar(base, save(c), o.i)).length, "capitulo invalido"); });
