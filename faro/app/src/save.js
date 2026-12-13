// Guarda o save. Fica num Worker proprio (faro-save) porque o Pages usa Durable Object mas nao pode definir a classe.
import { DurableObject } from "cloudflare:workers";
const TENTATIVAS = 5, ESPERA = 15 * 60e3;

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

// sem endereco publico: so o projeto do Pages fala com ele
export default { fetch: () => new Response(null, { status: 404 }) };
