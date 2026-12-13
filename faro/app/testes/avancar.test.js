import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs";
import { criarBase, liberar, avancar, missaoPorNome, semPonto, acabou, feitas } from "../src/portao.js";
const c = JSON.parse(fs.readFileSync(new URL("../src/conteudo.json", import.meta.url), "utf8")), base = criarBase(c), s = (capitulo) => ({ capitulo, progresso: {}, marcas: {} });
const hist = c.itens.filter((o) => o.c === "missao_principal" && o.p);
test("toda missao da historia com algo a perder e achada pelo nome, mesmo digitado torto", () => {
  let ruim = 0; for (const m of hist) for (const n of [m.n, m.n.toUpperCase(), `  ${m.n.toLowerCase()} `, m.n.replace(/'/g, "’")]) { const r = missaoPorNome(base, s(m.cap || 5), n); if (r.id !== m.i || !liberar(base, s(m.cap || 5), r.id)) ruim++; }
  assert.equal(ruim, 0, `${ruim} nao achada(s)`);
});
test("missao feita sai da lista de abertos", () => { const x = s(3), a = avancar(base, x).abertos; assert.ok(a.length > 0); x.marcas[a[0].id] = "concluido"; assert.equal(avancar(base, x).abertos.length, a.length - 1); });
test("toda missao visivel esta no mapa ou na lista sem ponto", () => { const v = c.itens.filter((o) => ["missao_secundaria", "tarefa"].includes(o.c) && !(o.cap > 3) && !acabou(s(3), o, feitas(base, s(3)))); assert.equal(v.filter((o) => o.x !== undefined).length + semPonto(base, s(3)).filter((x) => ["missao_secundaria", "tarefa"].includes(x.tipo)).length, v.length); });
