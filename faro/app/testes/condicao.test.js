// Quem (Jason, Lucia) e quando. So imprime contagem.
import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs";
import { criarBase, liberar, mapa, futuro } from "../src/portao.js";
const c = JSON.parse(fs.readFileSync(new URL("../src/conteudo.json", import.meta.url), "utf8")), base = criarBase(c), s = (capitulo) => ({ capitulo, nivel_padrao: 0, autorizado: {}, marcas: {} });
const com = ["missao_secundaria", "tarefa", "evento", "segredo", "desbloqueio", "veiculo_raro"], zero = (n, r) => assert.equal(n, 0, `${r}: ${n}`);
const itens = c.itens.filter((o) => com.includes(o.c) && !futuro(s(3), o)).map((o) => [o, liberar(base, s(3), o.i)]);
test("todo evento e missao diz quem e quando ja no nivel 0, nem que seja nao confirmado", () => {
  assert.ok(itens.length > 500); zero(itens.filter(([, r]) => r.nivel !== 0 || !r.condicao?.quem_texto || !r.condicao?.quando_texto).length, "sem quem ou quando");
});
test("sem dado na base o app diz que nao sabe, e com dado nunca diz que nao sabe", () => {
  zero(itens.filter(([o, r]) => !!o.w === r.condicao.quem_texto.includes("não confirmado")).length, "quem trocado"); zero(itens.filter(([o, r]) => !!o.h === r.condicao.quando_texto.includes("não confirmado")).length, "quando trocado");
  zero(itens.filter(([, r]) => /undefined|null|NaN/.test(JSON.stringify([r.condicao.quem_texto, r.condicao.quando_texto]))).length, "texto quebrado");
});
test("selo do mapa bate com a folha e conflito nao vira certeza", () => {
  const m = new Map(mapa(base, s(3)).filter((x) => x[0]).map((x) => [x[0], x[4]])); let ruim = 0;
  for (const [o, r] of itens) { if (!m.has(o.i)) continue; const f = m.get(o.i); ruim += !!(f & 16) !== (r.condicao.quem_texto === "Só com Jason") || !!(f & 32) !== (r.condicao.quem_texto === "Só com Lucia") || !!(f & 64) !== (r.condicao.periodo === "noite") || !!(f & 128) !== (r.condicao.periodo === "dia"); }
  zero(ruim, "selo diferente da folha"); zero(itens.filter(([o, r]) => o.w === "conflito" && !r.condicao.quem_texto.includes("discordam")).length, "conflito escondido");
});
test("ponto futuro nao entrega quem nem quando", () => { for (const cap of [1, 2, 3, 4]) zero(mapa(base, s(cap)).filter((x) => !x[0] && x[4] !== 0).length, "selo em ponto futuro"); });
