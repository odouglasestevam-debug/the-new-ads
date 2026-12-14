// Guarda o save. Fica num Worker proprio (faro-save) porque o Pages usa Durable Object mas nao pode definir a classe.
import { DurableObject } from "cloudflare:workers";
export { Contas } from "./contas.js";
const TENTATIVAS = 5, ESPERA = 15 * 60e3;

/** Estado de um jogador. Cada pessoa tem o seu objeto: "principal" e o do dono, "amigo-<id>" o de cada amigo. Um nunca enxerga o outro. */
export class Save extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env); this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS config (k TEXT PRIMARY KEY, v TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS tenho (chave TEXT PRIMARY KEY, em TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS progresso (chave TEXT PRIMARY KEY, item_id TEXT NOT NULL, etapa INTEGER NOT NULL DEFAULT 0, ajudas TEXT NOT NULL DEFAULT '{}', solucao INTEGER NOT NULL DEFAULT 0, em TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS marca (item_id TEXT PRIMARY KEY, estado TEXT NOT NULL CHECK (estado IN ('concluido','favorito')), em TEXT NOT NULL);`);
  }
  cfg(k, padrao) { const r = this.sql.exec("SELECT v FROM config WHERE k=?", k).toArray()[0]; return r ? JSON.parse(r.v) : padrao; }
  por(k, v) { this.sql.exec("INSERT INTO config VALUES (?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v", k, JSON.stringify(v)); }
  ler() {
    return { capitulo: this.cfg("capitulo", 1), configurado: this.cfg("configurado", false),
      marcas: Object.fromEntries(this.sql.exec("SELECT item_id,estado FROM marca").toArray().map((r) => [r.item_id, r.estado])),
      progresso: Object.fromEntries(this.sql.exec("SELECT * FROM progresso").toArray().map((r) => [r.chave, { item: r.item_id, etapa: r.etapa, ajudas: JSON.parse(r.ajudas), solucao: !!r.solucao, em: r.em }])),
      tenho: this.sql.exec("SELECT chave FROM tenho").toArray().map((r) => r.chave) };
  }
  configurar(c) { if (c.capitulo) this.por("capitulo", c.capitulo); this.por("configurado", true); }
  /** Onde ele parou em cada atividade: etapa atual, quantas ajudas abriu em cada uma e se pediu a solução. p nulo apaga (recomeçar). */
  andar(chave, p) {
    if (!p) return void this.sql.exec("DELETE FROM progresso WHERE chave=?", chave);
    this.sql.exec("INSERT INTO progresso VALUES (?,?,?,?,?,?) ON CONFLICT(chave) DO UPDATE SET item_id=excluded.item_id, etapa=excluded.etapa, ajudas=excluded.ajudas, solucao=excluded.solucao, em=excluded.em", chave, p.item, p.etapa, JSON.stringify(p.ajudas), p.solucao ? 1 : 0, new Date().toISOString());
  }
  marcar(id, estado) { if (estado) this.sql.exec("INSERT INTO marca VALUES (?,?,?) ON CONFLICT(item_id) DO UPDATE SET estado=excluded.estado, em=excluded.em", id, estado, new Date().toISOString()); else this.sql.exec("DELETE FROM marca WHERE item_id=?", id); }
  /** Exigência que não é missão (ferramenta, mensagem recebida...): a mesma chave vale para todos os pontos que pedem a mesma coisa. */
  ter(chave, sim) { if (sim) this.sql.exec("INSERT OR IGNORE INTO tenho VALUES (?,?)", chave, new Date().toISOString()); else this.sql.exec("DELETE FROM tenho WHERE chave=?", chave); }
  /** Conta a tentativa antes de conferir, para pedidos em paralelo nao furarem o limite. */
  tentar() { const t = this.cfg("tentativas", { n: 0, ate: 0 }), agora = Date.now(); if (t.ate > agora) return false; const n = (t.ate ? 0 : t.n) + 1; this.por("tentativas", n >= TENTATIVAS ? { n: 0, ate: agora + ESPERA } : { n, ate: 0 }); return true; }
  /** O dono removeu a conta: some com tudo o que era dela. */
  async apagar() { await this.ctx.storage.deleteAll(); }
  acertou() { this.por("tentativas", { n: 0, ate: 0 }); }
}

// sem endereco publico: so o projeto do Pages fala com ele
export default { fetch: () => new Response(null, { status: 404 }) };
