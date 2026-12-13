import { DurableObject } from "cloudflare:workers";
import conteudo from "./conteudo.json";
import { criarBase, liberar, autorizar, mapa, semPonto, avancar, missaoPorNome, buscar, ROTULO } from "./portao.js";
const base = criarBase(conteudo);
const DIAS = 90, TENTATIVAS = 5, ESPERA = 15 * 60e3;

/** Estado do jogador. Um objeto so, porque o app e de uma pessoa. */
export class Save extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env); this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS config (k TEXT PRIMARY KEY, v TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS autorizacao (item_id TEXT PRIMARY KEY, nivel INTEGER NOT NULL, em TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS marca (item_id TEXT PRIMARY KEY, estado TEXT NOT NULL CHECK (estado IN ('concluido','favorito')), em TEXT NOT NULL);`);
  }
  cfg(k, padrao) { const r = this.sql.exec("SELECT v FROM config WHERE k=?", k).toArray()[0]; return r ? JSON.parse(r.v) : padrao; }
  por(k, v) { this.sql.exec("INSERT INTO config VALUES (?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v", k, JSON.stringify(v)); }
  ler() {
    return { capitulo: this.cfg("capitulo", 1), nivel_padrao: this.cfg("nivel_padrao", 0), configurado: this.cfg("configurado", false),
      autorizado: Object.fromEntries(this.sql.exec("SELECT item_id,nivel FROM autorizacao").toArray().map((r) => [r.item_id, r.nivel])),
      marcas: Object.fromEntries(this.sql.exec("SELECT item_id,estado FROM marca").toArray().map((r) => [r.item_id, r.estado])) };
  }
  configurar(c) { if (c.capitulo) this.por("capitulo", c.capitulo); if (c.nivel_padrao !== undefined) this.por("nivel_padrao", c.nivel_padrao); this.por("configurado", true); }
  autorizar(id, nivel) { this.sql.exec("INSERT INTO autorizacao VALUES (?,?,?) ON CONFLICT(item_id) DO UPDATE SET nivel=excluded.nivel, em=excluded.em", id, nivel, new Date().toISOString()); }
  marcar(id, estado) { if (estado) this.sql.exec("INSERT INTO marca VALUES (?,?,?) ON CONFLICT(item_id) DO UPDATE SET estado=excluded.estado, em=excluded.em", id, estado, new Date().toISOString()); else this.sql.exec("DELETE FROM marca WHERE item_id=?", id); }
  /** Conta a tentativa antes de conferir, para pedidos em paralelo nao furarem o limite. */
  tentar() { const t = this.cfg("tentativas", { n: 0, ate: 0 }), agora = Date.now(); if (t.ate > agora) return false; const n = (t.ate ? 0 : t.n) + 1; this.por("tentativas", n >= TENTATIVAS ? { n: 0, ate: agora + ESPERA } : { n, ate: 0 }); return true; }
  acertou() { this.por("tentativas", { n: 0, ate: 0 }); }
}

const enc = new TextEncoder(), hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
async function assinar(segredo, txt) { const k = await crypto.subtle.importKey("raw", enc.encode(segredo), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]); return hex(await crypto.subtle.sign("HMAC", k, enc.encode(txt))); }
const igual = (a, b) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };
async function logado(req, env) {
  const m = /(?:^|;\s*)faro=(\d+)\.([0-9a-f]{64})/.exec(req.headers.get("cookie") || "");
  return !!m && +m[1] > Date.now() && igual(m[2], await assinar(env.SESSAO + env.PIN, m[1]));
}
const json = (d, status = 200, h = {}) => new Response(JSON.stringify(d), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff", ...h } });
const NADA = () => json({ erro: "nao_encontrado" }, 404);
const ID = /^[0-9a-f]{12}$/;

export default {
  async fetch(req, env) {
    const url = new URL(req.url), rota = `${req.method} ${url.pathname}`;
    if (!url.pathname.startsWith("/api/")) return env.ASSETS.fetch(req);
    if (!env.PIN || !env.SESSAO) return json({ erro: "sem_configuracao" }, 503);
    let b = {};
    if (req.method === "POST") {
      if (!(req.headers.get("content-type") || "").startsWith("application/json") || (req.headers.get("origin") && req.headers.get("origin") !== url.origin)) return json({ erro: "pedido_invalido" }, 400);
      try { const t = await req.text(); if (t.length > 2000) throw 0; b = JSON.parse(t); if (!b || typeof b !== "object") throw 0; } catch { return json({ erro: "pedido_invalido" }, 400); }
    }
    const s = env.SAVE.get(env.SAVE.idFromName("principal"));
    if (rota === "POST /api/entrar") {
      if (!(await s.tentar())) return json({ erro: "espere" }, 429);
      if (!igual(await assinar(env.SESSAO, String(b.pin || "")), await assinar(env.SESSAO, env.PIN))) return json({ erro: "pin" }, 401);
      await s.acertou(); const exp = String(Date.now() + DIAS * 864e5);
      return json({ ok: true }, 200, { "set-cookie": `faro=${exp}.${await assinar(env.SESSAO + env.PIN, exp)}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${DIAS * 86400}` });
    }
    if (!(await logado(req, env))) return json({ erro: "entrar" }, 401);
    const save = await s.ler();
    switch (rota) {
      case "GET /api/estado": return json({ capitulo: save.capitulo, nivel_padrao: save.nivel_padrao, configurado: save.configurado, rotulos: ROTULO, dados_de: base.gerado, creditos: Object.values(base.fontes).map(([nome, u, credito]) => ({ nome, url: u, credito })) });
      case "GET /api/mapa": return json({ itens: mapa(base, save) });
      case "GET /api/sem-ponto": return json({ itens: semPonto(base, save) });
      case "GET /api/avancar": return json(avancar(base, save));
      case "GET /api/item": { const r = liberar(base, save, url.searchParams.get("id")); return r ? json(r) : NADA(); }
      case "GET /api/buscar": return json({ itens: buscar(base, save, (url.searchParams.get("q") || "").slice(0, 60)) });
      case "POST /api/missao": return json(missaoPorNome(base, save, String(b.nome || "").slice(0, 80)));
      case "POST /api/dica": {
        if (!ID.test(b.id)) return NADA();
        const r = autorizar(base, save, b.id, b.nivel, b.confirmo); if (r.erro) return r.erro === "nao_encontrado" ? NADA() : json(r, 409);
        await s.autorizar(b.id, r.nivel); save.autorizado[b.id] = r.nivel; return json(liberar(base, save, b.id));
      }
      case "POST /api/marcar": {
        if (!ID.test(b.id) || !liberar(base, save, b.id)) return NADA(); if (![null, "concluido", "favorito"].includes(b.estado)) return json({ erro: "pedido_invalido" }, 400);
        await s.marcar(b.id, b.estado); if (b.estado) save.marcas[b.id] = b.estado; else delete save.marcas[b.id]; return json(liberar(base, save, b.id));
      }
      case "POST /api/save": {
        const c = {}; if (b.capitulo !== undefined) { if (!Number.isInteger(b.capitulo) || b.capitulo < 1 || b.capitulo > 5) return json({ erro: "pedido_invalido" }, 400); c.capitulo = b.capitulo; }
        if (b.nivel_padrao !== undefined) { if (![0, 1, 2].includes(b.nivel_padrao)) return json({ erro: "pedido_invalido" }, 400); c.nivel_padrao = b.nivel_padrao; }
        await s.configurar(c); return json({ ok: true });
      }
    }
    return NADA();
  },
};
