// As operações ilegais: todas no mapa, com tipo próprio, sem repetição e com o que fazer. So imprime contagem (spoiler).
import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs";
import { criarBase, liberar, mapa } from "../src/portao.js";
const c = JSON.parse(fs.readFileSync(new URL("../src/conteudo.json", import.meta.url), "utf8")), base = criarBase(c), op = c.itens.filter((o) => o.c === "operacao"), s = (capitulo) => ({ capitulo, progresso: {}, marcas: {}, tenho: [] });
test("as 39 do jogo e a da Ultimate Edition estao no mapa, cada uma num lugar", () => {
  assert.ok(op.length >= 40, `faltam operacoes: ${op.length}`); let perto = 0; for (const a of op) for (const b of op) perto += a.i < b.i && Math.hypot(a.x - b.x, a.y - b.y) * 32 < 40; assert.equal(perto, 0, "duas no mesmo lugar");
});
test("nenhuma fica escondida como se fosse do fim do jogo", () => { assert.equal(op.filter((o) => o.cap === 5).length, 0); assert.ok(mapa(base, s(3)).filter((i) => i[1] === "operacao").length >= 39); });
test("cada uma tem passo a passo proprio, comeca por entrar e diz o que pega", () => {
  const A = c.atividades, proprias = op.filter((o) => A[o.at]?.k === "cadeia"); assert.ok(proprias.length >= 40, `so com receita: ${op.length - proprias.length}`);
  let curta = 0, semPonto = 0; for (const o of proprias) { curta += A[o.at].e.length < 2; const r = liberar(base, s(5), o.i); semPonto += !r.ponto || !r.atividade?.atual?.acao || r.rotulo !== "Operação ilegal"; } assert.equal(curta, 0); assert.equal(semPonto, 0);
});
