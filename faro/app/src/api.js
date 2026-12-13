// Toda a /api do Faro. No ar vira o _worker.js do projeto do Cloudflare Pages.
import conteudo from "./conteudo.json";
import { criarBase, liberar, autorizar, mapa, semPonto, avancar, missaoPorNome, buscar, ROTULO } from "./portao.js";
const base = criarBase(conteudo);
const DIAS = 90;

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
      case "GET /api/estado": return json({ capitulo: save.capitulo, nivel_padrao: save.nivel_padrao, configurado: save.configurado, rotulos: ROTULO, dados_de: base.gerado, regioes: base.regioes, creditos: Object.values(base.fontes).map(([nome, u, credito]) => ({ nome, url: u, credito })) });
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
