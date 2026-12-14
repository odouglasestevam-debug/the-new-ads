// Sobe a API de verdade dentro do teste: o mesmo api.js, save.js e contas.js do ar, com SQLite em memória no lugar do Durable Object.
import { registerHooks } from "node:module"; import { DatabaseSync } from "node:sqlite";
registerHooks({
  resolve: (e, c, n) => (e === "cloudflare:workers" ? { url: "faro:workers", shortCircuit: true } : n(e, c)),
  load: (u, c, n) => (u === "faro:workers" ? { format: "module", shortCircuit: true, source: "export class DurableObject { constructor(ctx, env) { this.ctx = ctx; this.env = env; } }" }
    : u.endsWith(".json") ? { format: "module", shortCircuit: true, source: "export default " + n(u, { ...c, importAttributes: { type: "json" } }).source } : n(u, c)),
});
const { default: api } = await import("../../src/api.js"), { Save, Contas } = await import("../../src/save.js");
function memoria() {
  let db = new DatabaseSync(":memory:");
  const exec = (q, ...p) => { if (!p.length && q.includes(";\n")) { db.exec(q); return { toArray: () => [] }; } const l = db.prepare(q).all(...p); return { toArray: () => l }; };
  return { storage: { sql: { exec }, deleteAll: async () => { db = new DatabaseSync(":memory:"); } } };
}
/** Cada nome tem o seu objeto, como no ar. "abertos" conta quais nomes a API tocou. */
function espaco(Classe) {
  const m = new Map(); return { abertos: m, idFromName: (n) => n, get: (n) => { if (!m.has(n)) { const ctx = memoria(); m.set(n, { o: new Classe(ctx, {}), ctx }); }
    return new Proxy({}, { get: (_, k) => async (...a) => structuredClone(await m.get(n).o[k](...a)) }); } };
}
export const PIN = "13572468";
export function servidor() {
  const env = { PIN, SESSAO: "segredo-de-teste", SAVE: espaco(Save), CONTAS: espaco(Contas) };
  /** Um aparelho: guarda o próprio cookie, como o navegador. */
  const aparelho = (ip = "1.1.1.1") => { const a = { cookie: "", async pede(rota, corpo, extra = {}) {
    const r = await api.fetch(new Request("https://faro.teste/api/" + rota, { method: corpo ? "POST" : "GET", headers: { "cf-connecting-ip": ip, ...(corpo ? { "content-type": "application/json" } : {}), ...(a.cookie ? { cookie: a.cookie } : {}), ...extra }, body: corpo ? JSON.stringify(corpo) : undefined }), env);
    const c = r.headers.get("set-cookie"); if (c) a.cookie = c.split(";")[0].replace(/=$/, "=x"); return { status: r.status, texto: c || "", ...(await r.json()) };
  } }; return a; };
  return { env, aparelho };
}
