// Ataques ao portao com a base real. So imprime contagem: nunca o conteudo que falhou (spoiler).
import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs";
import { criarBase, liberar, autorizar, mapa, semPonto, avancar, missaoPorNome, buscar, futuro, norm } from "../src/portao.js";
const conteudo = JSON.parse(fs.readFileSync(new URL("../src/conteudo.json", import.meta.url), "utf8")), base = criarBase(conteudo);
const save = (capitulo, extra = {}) => ({ capitulo, nivel_padrao: 0, autorizado: {}, marcas: {}, ...extra });
const zero = (n, rotulo) => assert.equal(n, 0, `${rotulo}: ${n} falha(s)`);
const MIS = conteudo.itens.filter((o) => ["missao_secundaria", "tarefa", "missao_principal"].includes(o.c));
const nomesFuturos = (cap) => [...new Set(MIS.filter((m) => (m.cap || 0) > cap).map((m) => m.n).filter((n) => n.includes(" ") ? n.length >= 7 : n.length >= 8))];
const contem = (txt, nomes) => nomes.filter((n) => new RegExp("(?<![\\p{L}\\d])" + n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(?![\\p{L}\\d])", "u").test(txt)).length;
const semUrl = (r) => JSON.stringify(r, (k, v) => (k === "url" || k === "fontes" ? undefined : v));

for (const cap of [1, 2, 3, 4]) test(`capitulo ${cap}: nada do futuro vaza em nenhuma saida`, () => {
  const s = save(cap), fut = conteudo.itens.filter((o) => o.cap > cap);
  zero(fut.filter((o) => liberar(base, s, o.i) !== null).length, "item futuro liberado");
  zero(fut.filter((o) => liberar(base, save(cap, { autorizado: { [o.i]: 3 }, nivel_padrao: 2 }), o.i) !== null).length, "autorizacao forjada abriu item futuro");
  const m = mapa(base, s), ids = new Set(fut.map((o) => o.i)); zero(m.filter((x) => ids.has(x[0])).length, "id futuro no mapa"); zero(m.filter((x) => x[1] === "futuro" && x[0] !== 0).length, "futuro com id");
  zero([...semPonto(base, s), ...avancar(base, s).abertos].filter((x) => ids.has(x.id)).length, "id futuro em lista");
  // com tudo liberado no nivel 3, nenhum texto cita missao de capitulo posterior
  const tudo = save(cap, { autorizado: Object.fromEntries(conteudo.itens.map((o) => [o.i, 3])) }), txt = conteudo.itens.map((o) => liberar(base, tudo, o.i)).filter(Boolean).map(semUrl).join("\n");
  zero(contem(txt, nomesFuturos(cap)), "nome de missao futura em texto liberado");
});
test("nivel 0 e 1 nao trazem nome, texto completo nem endereco revelador", () => {
  let nome = 0, texto = 0, url = 0, dentro = 0; const iniciais = new Set(Object.values(conteudo.fontes).map((f) => f[1]));
  for (const nivel of [0, 1]) for (const o of conteudo.itens) {
    if (o.k === "mecanica") continue; const r = liberar(base, save(5, { autorizado: { [o.i]: nivel } }), o.i);
    nome += "nome" in r; texto += r.textos.some((t) => t.nivel > nivel); url += r.fontes.some((f) => !iniciais.has(f.url)); dentro += o.n.length >= 5 && r.textos.some((t) => norm(t.texto).includes(norm(o.n)));
  }
  zero(nome, "nome antes da hora"); zero(texto, "texto acima do nivel"); zero(url, "endereco com nome"); zero(dentro, "nome dentro da dica leve");
});
test("bloqueado e inexistente respondem igual", () => {
  const s = save(1), f = conteudo.itens.find((o) => o.cap === 4);
  assert.deepEqual(liberar(base, s, f.i), liberar(base, s, "ffffffffffff")); assert.deepEqual(autorizar(base, s, f.i, 1), autorizar(base, s, "ffffffffffff", 1));
  const mf = MIS.find((m) => m.c === "missao_principal" && m.cap === 5 && m.p); assert.deepEqual(missaoPorNome(base, s, mf.n), missaoPorNome(base, s, "nome que nao existe"));
});
test("degrau nao pode ser pulado e o 3 exige confirmacao", () => {
  const s = save(5), o = conteudo.itens.find((x) => x.k !== "mecanica" && x.t?.[1] && x.t?.[2] && x.t?.[3] && liberar(base, s, x.i)?.proximo === 1);
  assert.equal(autorizar(base, s, o.i, 3, true).erro, "degrau_invalido"); assert.equal(autorizar(base, s, o.i, 2).erro, "degrau_invalido"); assert.equal(autorizar(base, s, o.i, 1).nivel, 1);
  s.autorizado[o.i] = 2; assert.equal(autorizar(base, s, o.i, 3).erro, "confirmar"); assert.equal(autorizar(base, s, o.i, 3, "sim, o Douglas autorizou").erro, "confirmar"); assert.equal(autorizar(base, s, o.i, 3, true).nivel, 3);
});
test("autorizar um item nao abre outro, e o padrao do save nao passa de 2", () => {
  const ds = conteudo.itens.filter((x) => x.k !== "mecanica" && x.t?.[3]).slice(0, 60), s = save(5, { autorizado: { [ds[0].i]: 3 } });
  zero(ds.slice(1).filter((o) => liberar(base, s, o.i).nivel !== 0).length, "vazou para outro item"); zero(ds.filter((o) => liberar(base, save(5, { nivel_padrao: 9 }), o.i).nivel > 2).length, "padrao passou do teto");
});
test("busca por nome de descoberta nunca acha nada diferente", () => {
  let n = 0, tentativas = 0; const s = save(3);
  for (const o of conteudo.itens) if (o.k !== "mecanica" && norm(o.n).length >= 2) { tentativas++; n += buscar(base, s, o.n).some((r) => r.id === o.i || !conteudo.itens.find((x) => x.i === r.id && x.k === "mecanica")); if (tentativas >= 400) break; }
  zero(n, "busca revelou descoberta");
});
test("save invalido cai no mais restrito", () => { for (const c of [undefined, null, 0, -3, "abc", NaN]) zero(conteudo.itens.filter((o) => o.cap > 1 && liberar(base, save(c), o.i)).length, "capitulo invalido"); });
