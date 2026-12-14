// Toda a /api do Faro. No ar vira o _worker.js do projeto do Cloudflare Pages.
import conteudo from "./conteudo.json";
import { criarBase, liberar, andar, pontosDa, nadaAconteceu, emAndamento, mapa, semPonto, avancar, missaoPorNome, missaoFeita, feitas, buscar, ROTULO } from "./portao.js";
const base = criarBase(conteudo);
const DIAS = 90, ID = /^[0-9a-f]{12}$/;

const enc = new TextEncoder(), hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
async function assinar(segredo, txt) { const k = await crypto.subtle.importKey("raw", enc.encode(segredo), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]); return hex(await crypto.subtle.sign("HMAC", k, enc.encode(txt))); }
const igual = (a, b) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };
/** De quem é a sessão. "save" é o objeto onde vive o progresso dela, e nunca vem do pedido: só da assinatura. */
async function quem(req, env) {
  const c = /(?:^|;\s*)faro=([0-9a-f.]+)(?:;|$)/.exec(req.headers.get("cookie") || "")?.[1].split(".") || [], vale = (exp) => /^\d+$/.test(exp) && +exp > Date.now();
  if (c.length === 2 && vale(c[0]) && igual(c[1], await assinar(env.SESSAO + env.PIN, c[0]))) return { dono: true, save: "principal" };
  if (c.length === 4 && ID.test(c[0]) && vale(c[2]) && igual(c[3], await assinar(env.SESSAO, `amigo|${c[0]}|${c[1]}|${c[2]}`))) return { dono: false, id: c[0], versao: +c[1], save: "amigo-" + c[0] };
  return null;
}
const LETRAS = "BCDFGHJKMNPQRSTVWXYZ";   // sem vogal (não forma palavra) e sem letra que se confunde
const CODIGO = new RegExp(`^[${LETRAS}]{8}$`);
function codigoNovo() { let t = ""; while (t.length < 8) for (const b of crypto.getRandomValues(new Uint8Array(16))) if (b < 240 && t.length < 8) t += LETRAS[b % 20]; return t; }
const guardado = (env, codigo) => assinar(env.SESSAO, "codigo|" + codigo);
const biscoito = (v, dias) => ({ "set-cookie": `faro=${v}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${dias * 86400}` });
const json = (d, status = 200, h = {}) => new Response(JSON.stringify(d), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff", ...h } });
const NADA = () => json({ erro: "nao_encontrado" }, 404);
/** Um pedido sobre a atividade: guarda onde ele parou e, quando ela termina ou deixa de estar terminada, marca ou desmarca todos os pontos dela. */
async function passo(base, save, s, b, fazer) {
  const r = andar(base, save, b.id, fazer, b.etapa, b.confirmo); if (r.erro) return r.erro === "nao_encontrado" ? NADA() : json(r, r.erro === "confirmar" ? 409 : 400);
  await s.andar(r.chave, r.p); save.progresso ??= {}; if (r.p) save.progresso[r.chave] = r.p; else delete save.progresso[r.chave];
  if (r.fim !== r.era_fim) for (const i of pontosDa(base, save, b.id)) if (r.fim || save.marcas[i] === "concluido") { await s.marcar(i, r.fim ? "concluido" : null); if (r.fim) save.marcas[i] = "concluido"; else delete save.marcas[i]; }
  return json(liberar(base, save, b.id, b.ver === true));
}

/** Só o dono chega aqui. O código sai uma vez, na hora em que é criado; depois só dá para gerar outro. */
async function amigos(rota, b, env, contas, saveDe) {
  const codigo = codigoNovo(), bonito = `${codigo.slice(0, 4)}-${codigo.slice(4)}`;
  switch (rota) {
    case "GET /api/amigos": return json({ itens: await contas.listar() });
    case "POST /api/amigos": {
      const nome = String(b.nome || "").replace(/[\p{C}\s]+/gu, " ").trim().slice(0, 30); if (!nome) return json({ erro: "pedido_invalido" }, 400);
      const r = await contas.criar(hex(crypto.getRandomValues(new Uint8Array(6))), nome, await guardado(env, codigo)); return r.erro ? json(r, 409) : json({ ...r, codigo: bonito });
    }
    case "POST /api/amigos/codigo": { const r = ID.test(b.id) && (await contas.trocar(b.id, await guardado(env, codigo))); return r ? json({ ...r, codigo: bonito }) : NADA(); }
    // tira a entrada primeiro: se apagar o progresso falhar no meio, ele já não entra mais
    case "POST /api/amigos/remover": if (!ID.test(b.id) || !(await contas.remover(b.id))) return NADA(); await saveDe("amigo-" + b.id).apagar(); return json({ ok: true });
  }
  return NADA();
}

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
    const saveDe = (nome) => env.SAVE.get(env.SAVE.idFromName(nome)), contas = env.CONTAS.get(env.CONTAS.idFromName("lista"));
    if (rota === "POST /api/entrar") {
      const t = String(b.pin || "").trim(), exp = String(Date.now() + DIAS * 864e5), cod = t.toUpperCase().replace(/[\s-]/g, "");
      // código de amigo só tem letra e a senha do dono só tem número: erro de um não trava a entrada do outro
      if (CODIGO.test(cod)) {
        const r = await contas.entrar(await guardado(env, cod), (await assinar(env.SESSAO, "rede|" + (req.headers.get("cf-connecting-ip") || ""))).slice(0, 16));
        if (r.erro) return json({ erro: r.erro }, r.erro === "espere" ? 429 : 401);
        return json({ ok: true }, 200, biscoito(`${r.id}.${r.versao}.${exp}.${await assinar(env.SESSAO, `amigo|${r.id}|${r.versao}|${exp}`)}`, DIAS));
      }
      if (/[a-z]/i.test(t) && !/[a-z]/i.test(env.PIN)) return json({ erro: "pin" }, 401);
      const d = saveDe("principal"); if (!(await d.tentar())) return json({ erro: "espere" }, 429);
      if (!igual(await assinar(env.SESSAO, t), await assinar(env.SESSAO, env.PIN))) return json({ erro: "pin" }, 401);
      await d.acertou(); return json({ ok: true }, 200, biscoito(`${exp}.${await assinar(env.SESSAO + env.PIN, exp)}`, DIAS));
    }
    if (rota === "POST /api/sair") return json({ ok: true }, 200, biscoito("", 0));
    const eu = await quem(req, env); if (!eu) return json({ erro: "entrar" }, 401);
    // confere a conta antes de abrir o progresso: assim conta removida não recria um objeto vazio
    const nome = eu.dono ? null : await contas.valida(eu.id, eu.versao); if (!eu.dono && !nome) return json({ erro: "entrar" }, 401, biscoito("", 0));   // removido, ou o código foi trocado
    if (url.pathname.startsWith("/api/amigos")) return eu.dono ? amigos(rota, b, env, contas, saveDe) : NADA();
    const s = saveDe(eu.save), save = await s.ler();
    switch (rota) {
      case "GET /api/estado": return json({ dono: eu.dono, nome, capitulo: save.capitulo, configurado: save.configurado, rotulos: ROTULO, dados_de: base.gerado, regioes: base.regioes, creditos: Object.values(base.fontes).map(([nome, u, credito]) => ({ nome, url: u, credito })) });
      case "GET /api/mapa": return json({ itens: mapa(base, save) });
      case "GET /api/sem-ponto": return json({ itens: semPonto(base, save) });
      case "GET /api/avancar": return json(avancar(base, save));
      case "GET /api/item": { const r = liberar(base, save, url.searchParams.get("id"), url.searchParams.get("ver") === "1"); return r ? json(r) : NADA(); }
      case "GET /api/nada": { const r = nadaAconteceu(base, save, url.searchParams.get("id")); return r ? json(r) : NADA(); }
      case "GET /api/andamento": return json({ itens: emAndamento(base, save) });
      case "GET /api/buscar": return json({ itens: buscar(base, save, (url.searchParams.get("q") || "").slice(0, 60)) });
      case "POST /api/missao": return json(missaoPorNome(base, save, String(b.nome || "").slice(0, 80)));
      // "Já fiz" na lista do que precisa antes. Responde com o ponto de onde ele marcou, já atualizado
      case "POST /api/antes": {
        const r = ID.test(b.id) && liberar(base, save, b.id); if (!r) return NADA(); const sim = b.feito === true;
        if (b.missao !== undefined) {
          if (!ID.test(b.missao) || !r.antes?.missoes.some((m) => m.id === b.missao)) return NADA();
          await s.marcar(b.missao, sim ? "concluido" : null); if (sim) save.marcas[b.missao] = "concluido"; else delete save.marcas[b.missao];
        } else {
          if (!base.chaves.has(b.chave) || !r.antes?.outros.some((x) => x.chave === b.chave)) return NADA();
          await s.ter(b.chave, sim); save.tenho = [...(save.tenho || []).filter((x) => x !== b.chave), ...(sim ? [b.chave] : [])];
        }
        return json(liberar(base, save, b.id, b.ver === true));
      }
      case "POST /api/feita": {
        const id = missaoFeita(base, save, String(b.nome || "").slice(0, 80)); if (!id) return json({ achei: false });
        const antes = feitas(base, save).size; await s.marcar(id, "concluido"); save.marcas[id] = "concluido"; return json({ achei: true, nome: base.porId.get(id).n, novas: feitas(base, save).size - antes });
      }
      // concluir e dica são pedidos separados: um avança, o outro só detalha a etapa de agora
      case "POST /api/etapa": return ID.test(b.id) ? passo(base, save, s, b, b.fazer) : NADA();
      case "POST /api/marcar": {
        const r = ID.test(b.id) && liberar(base, save, b.id); if (!r) return NADA(); if (![null, "concluido", "favorito"].includes(b.estado)) return json({ erro: "pedido_invalido" }, 400);
        // "Já fiz tudo" termina a atividade inteira; desmarcar volta ao começo dela
        if (r.atividade && (b.estado === "concluido" || (!b.estado && r.marcas === "concluido"))) return passo(base, save, s, b, b.estado ? "tudo" : "recomecar");
        await s.marcar(b.id, b.estado); if (b.estado) save.marcas[b.id] = b.estado; else delete save.marcas[b.id]; return json(liberar(base, save, b.id));
      }
      case "POST /api/save": {
        const c = {}; if (b.capitulo !== undefined) { if (!Number.isInteger(b.capitulo) || b.capitulo < 1 || b.capitulo > 5) return json({ erro: "pedido_invalido" }, 400); c.capitulo = b.capitulo; }
        await s.configurar(c); return json({ ok: true });
      }
    }
    return NADA();
  },
};
