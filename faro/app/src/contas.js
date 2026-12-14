// Quem pode entrar além do dono. Mora no Worker faro-save, junto do Save. O dono não está aqui: ele entra pela senha do .env.
import { DurableObject } from "cloudflare:workers";
const JANELA = 15 * 60e3, POR_REDE = 8, GERAL = 200;

/** Lista de amigos. Um objeto só. Guarda a assinatura do código, nunca o código. */
export class Contas extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env); this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS conta (id TEXT PRIMARY KEY, nome TEXT NOT NULL, codigo TEXT NOT NULL UNIQUE, versao INTEGER NOT NULL DEFAULT 1, criada TEXT NOT NULL, visto TEXT);
      CREATE TABLE IF NOT EXISTS tentativa (rede TEXT NOT NULL, em INTEGER NOT NULL);`);
  }
  um(q, ...p) { return this.sql.exec(q, ...p).toArray()[0] || null; }
  listar() { return this.sql.exec("SELECT id,nome,criada,visto FROM conta ORDER BY criada").toArray().map((r) => ({ ...r })); }
  criar(id, nome, codigo) {
    if (this.listar().some((c) => c.nome.toLowerCase() === nome.toLowerCase())) return { erro: "repetido" };
    this.sql.exec("INSERT INTO conta (id,nome,codigo,criada) VALUES (?,?,?,?)", id, nome, codigo, new Date().toISOString()); return { id, nome };
  }
  /** Código novo derruba o antigo e os aparelhos que entraram com ele (versao faz parte da sessão). */
  trocar(id, codigo) { const c = this.um("SELECT nome FROM conta WHERE id=?", id); if (!c) return null; this.sql.exec("UPDATE conta SET codigo=?, versao=versao+1, visto=NULL WHERE id=?", codigo, id); return { id, nome: c.nome }; }
  remover(id) { const c = this.um("SELECT nome FROM conta WHERE id=?", id); this.sql.exec("DELETE FROM conta WHERE id=?", id); return !!c; }
  /** Conta a tentativa antes de conferir. rede já chega embaralhada: o endereço de ninguém fica guardado. */
  entrar(codigo, rede) {
    const agora = Date.now(); this.sql.exec("DELETE FROM tentativa WHERE em<?", agora - JANELA);
    const n = this.um("SELECT COUNT(*) AS geral, COALESCE(SUM(rede=?),0) AS minha FROM tentativa", rede); if (n.minha >= POR_REDE || n.geral >= GERAL) return { erro: "espere" };
    const c = this.um("SELECT id,versao FROM conta WHERE codigo=?", codigo);
    if (!c) { this.sql.exec("INSERT INTO tentativa VALUES (?,?)", rede, agora); return { erro: "pin" }; }
    this.sql.exec("DELETE FROM tentativa WHERE rede=?", rede); return { id: c.id, versao: c.versao };
  }
  /** A sessão ainda vale? Devolve o nome e anota o dia do último uso. */
  valida(id, versao) {
    const c = this.um("SELECT nome,visto FROM conta WHERE id=? AND versao=?", id, versao); if (!c) return null;
    const hoje = new Date().toISOString(); if (c.visto?.slice(0, 13) !== hoje.slice(0, 13)) this.sql.exec("UPDATE conta SET visto=? WHERE id=?", hoje, id); return c.nome;
  }
}
