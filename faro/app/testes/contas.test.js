// Cada pessoa com o seu progresso, e só o dono mexe na lista de amigos.
import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs";
import { servidor, PIN } from "./apoio/servidor.js";
const c = JSON.parse(fs.readFileSync(new URL("../src/conteudo.json", import.meta.url), "utf8")), solto = c.itens.find((o) => o.k === "mecanica" && !o.cap && o.x !== undefined && !o.at), futuro = c.itens.find((o) => o.cap === 3 && o.x !== undefined);
async function comDono() { const s = servidor(), dono = s.aparelho(); assert.equal((await dono.pede("entrar", { pin: PIN })).status, 200); return { ...s, dono }; }
async function comAmigo(s, nome, ip) { const n = await s.dono.pede("amigos", { nome }), a = s.aparelho(ip); assert.match(n.codigo, /^[B-Z]{4}-[B-Z]{4}$/); assert.equal((await a.pede("entrar", { pin: n.codigo })).status, 200); return { a, ...n }; }
const marcas = async (x) => (await x.pede("mapa")).itens.filter((i) => i[4] & 1).length;

test("a sessão que o dono já tinha continua valendo e abre o mesmo progresso", async () => {
  const s = await comDono(); assert.match(s.dono.cookie, /^faro=\d+\.[0-9a-f]{64}$/); await s.dono.pede("save", { capitulo: 3 });
  assert.deepEqual([...s.env.SAVE.abertos.keys()], ["principal"]); const e = await s.dono.pede("estado"); assert.equal(e.dono, true); assert.equal(e.capitulo, 3);
});
test("amigo novo começa do zero, e o que um marca não aparece no outro", async () => {
  const s = await comDono(); await s.dono.pede("save", { capitulo: 3 }); await s.dono.pede("marcar", { id: solto.i, estado: "concluido" });
  const { a: ana } = await comAmigo(s, "Ana", "2.2.2.2"), { a: beto } = await comAmigo(s, "Beto", "3.3.3.3"), e = await ana.pede("estado");
  assert.deepEqual([e.dono, e.nome, e.capitulo, e.configurado], [false, "Ana", 1, false]); assert.equal(await marcas(ana), 0);
  await ana.pede("save", { capitulo: 2 }); const outro = c.itens.find((o) => o.k === "mecanica" && !o.cap && !o.at && o.x !== undefined && o.i !== solto.i); await ana.pede("marcar", { id: outro.i, estado: "concluido" });
  assert.deepEqual([await marcas(ana), await marcas(beto), await marcas(s.dono)], [1, 0, 1]); assert.deepEqual([(await beto.pede("estado")).capitulo, (await s.dono.pede("estado")).capitulo], [1, 3]);
  assert.equal((await ana.pede("item?id=" + solto.i)).marcas, null); assert.equal(s.env.SAVE.abertos.size, 3);
});
test("o portão de spoiler segue o capítulo de cada um", async () => {
  const s = await comDono(); await s.dono.pede("save", { capitulo: 3 }); const { a } = await comAmigo(s, "Ana"); await a.pede("save", { capitulo: 1 });
  assert.equal((await s.dono.pede("item?id=" + futuro.i)).status, 200); assert.equal((await a.pede("item?id=" + futuro.i)).status, 404);
});
test("amigo não vê nem mexe na lista, e a resposta é a de endereço que não existe", async () => {
  const s = await comDono(), { a, id } = await comAmigo(s, "Ana"), nada = await a.pede("qualquer-coisa");
  for (const r of [await a.pede("amigos"), await a.pede("amigos", { nome: "X" }), await a.pede("amigos/codigo", { id }), await a.pede("amigos/remover", { id })]) assert.deepEqual(r, nada);
  assert.equal((await s.dono.pede("amigos")).itens.length, 1);
});
test("sem sessão ninguém passa, e sessão adulterada também não", async () => {
  const s = await comDono(), { a } = await comAmigo(s, "Ana"), { a: b, id: idB } = await comAmigo(s, "Beto"), bom = a.cookie, [id, v, exp, sig] = bom.slice(5).split("."), novo = s.aparelho();
  for (const r of ["estado", "mapa", "amigos", "andamento"]) assert.equal((await novo.pede(r)).status, 401);
  for (const x of [`${idB}.${v}.${exp}.${sig}`, `${id}.2.${exp}.${sig}`, `${id}.${v}.${+exp + 1}.${sig}`, `${exp}.${sig}`, `principal.${v}.${exp}.${sig}`, `${id}.${v}.${exp}.${"0".repeat(64)}`]) { a.cookie = "faro=" + x; assert.equal((await a.pede("estado")).status, 401); }
  assert.equal((await b.pede("estado")).nome, "Beto"); a.cookie = bom; assert.equal((await a.pede("estado")).nome, "Ana");
});
test("código novo derruba o antigo e mantém o progresso; remover apaga tudo", async () => {
  const s = await comDono(), { a, id, codigo } = await comAmigo(s, "Ana"); await a.pede("marcar", { id: solto.i, estado: "concluido" });
  const n = await s.dono.pede("amigos/codigo", { id }); assert.notEqual(n.codigo, codigo); assert.equal((await a.pede("estado")).status, 401); assert.equal((await a.pede("entrar", { pin: codigo })).status, 401);
  assert.equal((await a.pede("entrar", { pin: n.codigo })).status, 200); assert.equal(await marcas(a), 1);
  assert.equal((await s.dono.pede("amigos/remover", { id })).ok, true); const r = await a.pede("estado"); assert.equal(r.status, 401); assert.match(r.texto, /Max-Age=0/);
  assert.equal((await a.pede("entrar", { pin: n.codigo })).status, 401); assert.equal(s.env.SAVE.abertos.get("amigo-" + id).ctx.storage.sql.exec("SELECT COUNT(*) AS n FROM sqlite_master").toArray()[0].n, 0); assert.equal((await s.dono.pede("amigos")).itens.length, 0);
});
test("o código entra em minúscula, com espaço ou sem traço; nada dele fica guardado", async () => {
  const s = await comDono(), { codigo } = await comAmigo(s, "Ana"); for (const p of [codigo.toLowerCase(), codigo.replace("-", " "), ` ${codigo.replace("-", "")} `]) assert.equal((await s.aparelho().pede("entrar", { pin: p })).status, 200);
  const l = JSON.stringify([await s.dono.pede("amigos"), s.env.CONTAS.abertos.get("lista").ctx.storage.sql.exec("SELECT * FROM conta").toArray()]); assert.ok(!l.includes(codigo) && !l.includes(codigo.replace("-", "")));
});
test("quem chuta código trava só a própria rede, e nunca a entrada do dono", async () => {
  const s = await comDono(), { codigo } = await comAmigo(s, "Ana"), x = s.aparelho("9.9.9.9"), st = []; for (let i = 0; i < 10; i++) st.push((await x.pede("entrar", { pin: "BCDFGHJK" })).status);
  assert.deepEqual(st, [...Array(8).fill(401), 429, 429]); assert.equal((await x.pede("entrar", { pin: codigo })).status, 429);
  assert.equal((await s.aparelho("8.8.8.8").pede("entrar", { pin: codigo })).status, 200); assert.equal((await s.aparelho("9.9.9.9").pede("entrar", { pin: PIN })).status, 200);
  const y = s.aparelho("7.7.7.7"); for (let i = 0; i < 5; i++) await y.pede("entrar", { pin: "00000000" }); assert.equal((await y.pede("entrar", { pin: PIN })).status, 429, "a senha do dono segue com o limite de sempre");
});
test("nome repetido, vazio ou de outro site é recusado; sair encerra", async () => {
  const s = await comDono(), { a } = await comAmigo(s, "Ana"); assert.equal((await s.dono.pede("amigos", { nome: " ana " })).status, 409); assert.equal((await s.dono.pede("amigos", { nome: " ​ " })).status, 400);
  assert.equal((await s.dono.pede("amigos", { nome: "Z" }, { origin: "https://outro.site" })).status, 400); assert.equal((await s.dono.pede("amigos")).itens.length, 1);
  await a.pede("sair", {}); assert.equal((await a.pede("estado")).status, 401); assert.equal((await s.dono.pede("estado")).status, 200);
});
test("ficha com dado do GTA Town sai com o crédito e o link que a licença pede, sem endereço que conte nome de evento", async () => {
  const s = await comDono(); await s.dono.pede("save", { capitulo: 3 }); let falta = 0, conta = 0, n = 0;
  for (const o of c.itens.filter((o) => !(o.cap > 3) && o.s.some(([f]) => f === "gtatown")).slice(0, 400)) { const r = await s.dono.pede("item?id=" + o.i), t = r.fontes.find((f) => f.credito === "Data: GTA Town"); n++; falta += !t?.url.startsWith("https://gtatown.com/track/"); conta += !r.nome && t?.url.includes("#"); }
  assert.ok(n > 200); assert.equal(falta, 0); assert.equal(conta, 0);
});
