// Portao unico de spoiler. Toda rota passa por aqui; nenhuma le o conteudo direto.
// Regra: bloqueado e inexistente sao indistinguiveis para quem esta do outro lado.

export const norm = (s) => (s || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/['’]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
const chaveMissao = (s) => norm((s || "").replace(/\s*\(.*?\)/g, "")).replace(/^(the|a) /, "");
const MISSAO = new Set(["missao_secundaria", "tarefa"]);

export const ROTULO = {
  missao_secundaria: "Missão secundária", tarefa: "Tarefa", evento: "Evento aleatório", segredo: "Segredo", desbloqueio: "Desbloqueio", veiculo_raro: "Veículo raro",
  arma: "Arma", tesouro: "Tesouro", saque: "Algo para pegar", cofre: "Cofre", carta: "Carta colecionável", colecionavel: "Colecionável", manobra: "Manobra", atividade: "Atividade",
  operacao: "Operação ilegal", crime: "Oportunidade de crime", casa: "Esconderijo ou garagem", comercio: "Loja ou serviço", lugar: "Lugar", missao_principal: "Missão com algo a perder",
};
// Evento, segredo e desbloqueio nao tem nome no jogo: o nome vem dos sites e costuma contar o final. So aparece quando ele termina ou pede a solucao.
const NOME_NO_FIM = new Set(["evento", "segredo", "desbloqueio"]);

const COM_CONDICAO = new Set(["missao_secundaria", "tarefa", "evento", "segredo", "desbloqueio", "veiculo_raro"]);
const QUEM = { jason: "Só com Jason", lucia: "Só com Lucia", qualquer: "Jason ou Lucia", ambos: "Jason e Lucia juntos", conflito: "Fontes discordam: Jason ou Lucia" };
const PERIODO = { noite: "À noite", dia: "De dia", madrugada: "De madrugada", manha: "De manhã", tarde: "À tarde", fim_de_tarde: "No fim da tarde" };
const hora = (t) => { const [h, m] = t.split(":"); return `${+h}h${+m ? m : ""}`; };
function textoHora(h) { return !h ? null : h.de ? `Das ${hora(h.de)} às ${hora(h.ate)}` : h.periodo ? PERIODO[h.periodo] : h.visto ? `Visto por volta das ${hora(h.visto)}` : null; }
/** "noite", "dia" ou null (sem informação, ou pega os dois). */
function periodo(h) {
  if (!h) return null; if (h.periodo) return { noite: "noite", madrugada: "noite", dia: "dia", manha: "dia", tarde: "dia" }[h.periodo] || null;
  if (!h.de) return null; const a = parseInt(h.de), b = parseInt(h.ate); return a >= 18 || a < 5 ? (b <= 8 || b >= 18 ? "noite" : null) : a >= 5 && b > a && b <= 19 ? "dia" : null;
}

export function criarBase(conteudo) {
  const porId = new Map(conteudo.itens.map((o) => [o.i, o]));
  const missoes = conteudo.itens.filter((o) => MISSAO.has(o.c) || o.c === "missao_principal");
  // nomes proibidos por capitulo do jogador: toda missao de capitulo posterior
  const proibidos = new Map();
  for (let cap = 0; cap <= 5; cap++) {
    const ns = [...new Set(missoes.filter((m) => (m.cap || 0) > cap).map((m) => m.n).filter((n) => n && (n.includes(" ") ? n.length >= 7 : n.length >= 8)))].sort((a, b) => b.length - a.length);
    proibidos.set(cap, ns.length ? new RegExp("(?<![\\p{L}\\d])(" + ns.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|") + ")(?![\\p{L}\\d])", "u") : null);
  }
  // missao com o mesmo nome de um lugar publico: "em X" e o lugar e passa; "depois de X" ou "missao X" e a missao e continua proibido
  const geo = new Set((conteudo.regioes || []).flat().filter(Boolean)), iguais = [...new Set(missoes.map((m) => m.n))].filter((n) => geo.has(n)).map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const lugares = iguais.length ? new RegExp(`(?<!(?:após|depois d[aeo]|antes d[aeo]|durante|conclu\\p{L}+|termin\\p{L}+|miss(?:ão|ões)|tarefa)\\s+(?:a |o |de |da |do )?["“']?)(?<![\\p{L}\\d])(?:${iguais.join("|")})(?![\\p{L}\\d])`, "giu") : null;
  const historia = new Map(missoes.filter((m) => m.c === "missao_principal").map((m) => [chaveMissao(m.n), m]));
  // antes: missao -> missoes que vem logo antes dela; chaves: exigencias que nao sao missao
  const antes = new Map(missoes.map((m) => [m.i, (m.e || []).flatMap((e) => e.m || [])])), chaves = new Set(conteudo.itens.flatMap((o) => (o.e || []).flatMap((e) => (e.x ? [e.x] : []))));
  const ativ = new Map(Object.entries(conteudo.atividades || {})), membros = new Map();
  for (const o of conteudo.itens) if (o.at && ativ.get(o.at)?.k === "cadeia") membros.set(o.at, [...(membros.get(o.at) || []), o.i]);
  return { porId, ativ, membros, gerais: conteudo.gerais || {}, itens: conteudo.itens, proibidos, lugares, historia, missoes, antes, chaves, fontes: conteudo.fontes, gerado: conteudo.gerado, regioes: conteudo.regioes };
}

const capDe = (save) => Math.min(5, Math.max(1, save.capitulo | 0 || 1));
export const futuro = (save, o) => !!o.cap && o.cap > capDe(save);
/** "capitulo 5" ou "capitulo final" num texto tambem conta o futuro. */
const citaCapitulo = (t, cap) => [...t.matchAll(/(?:cap[ií]tulo|chapter) (\d|final)/gi)].some((m) => (m[1] === "final" ? 5 : +m[1]) > cap);
const limpo = (base, save, t) => (t && !citaCapitulo(t, capDe(save)) && !base.proibidos.get(capDe(save))?.test(base.lugares ? t.replace(base.lugares, "·") : t) ? t : null);

/* ---------- o que precisa antes ---------- */
/** Missoes que com certeza ja foram feitas: as marcadas, a historia dos capitulos passados, e tudo o que vem antes delas. */
export function feitas(base, save) {
  const f = new Set(), fila = base.missoes.filter((m) => save.marcas[m.i] === "concluido" || (m.c === "missao_principal" && m.cap && m.cap < capDe(save))).map((m) => m.i);
  while (fila.length) { const i = fila.pop(); if (f.has(i)) continue; f.add(i); fila.push(...(base.antes.get(i) || [])); }
  return f;
}
export const acabou = (save, o, f) => !!o.u && ((!!o.u[0] && capDe(save) > o.u[0]) || (!!o.u[1] && f.has(o.u[1])));
/** Falta alguma missao que o jogador ainda nao marcou? E o cadeado do mapa. */
const trancado = (o, f) => (o.e || []).some((e) => e.m?.some((i) => !f.has(i)));
/** Nome de missao secundaria ja liberada pelo capitulo aparece direto: ela esta na lista do jogo. Missao da historia do capitulo atual so quando ele pede (ver). */
function linhaMissao(base, save, f, i, ver) {
  const m = base.porId.get(i), hist = m.c === "missao_principal", feito = f.has(i), pode = limpo(base, save, m.n) && (!hist || feito || ver);
  return { id: i, feito, tipo: hist ? "historia" : "secundaria", nome: pode ? m.n : null, oculto: !pode && !!limpo(base, save, m.n) };
}
/** Lista do que fazer antes, na ordem. Missao secundaria que falta puxa as que vem antes dela; da historia fica so a mais adiantada. */
function exigencias(base, save, o, f, ver) {
  if (!o.e) return null;
  const ids = new Set(), hist = new Set(), prof = new Map(), dir = new Set(o.e.flatMap((e) => e.m || []));
  const andar = (i, d) => {
    const m = base.porId.get(i); if (!m || (prof.get(i) ?? -1) >= d || d > 12) return; prof.set(i, d);
    if (m.c === "missao_principal") { if (dir.has(i) || !f.has(i)) hist.add(i); return; }
    ids.add(i); if (!f.has(i)) for (const a of base.antes.get(i) || []) andar(a, d + 1);
  };
  for (const i of dir) andar(i, 0);
  const ord = (i) => { const m = base.porId.get(i); return (m.cap || 0) * 1e4 + (m.o || 0); }, hs = [...hist].sort((a, b) => ord(b) - ord(a));
  const missoes = [...(hs.length ? [hs.find((i) => !f.has(i)) ?? hs[0]] : []), ...[...ids].filter((i) => dir.has(i) || !f.has(i)).sort((a, b) => prof.get(b) - prof.get(a) || ord(a) - ord(b))].map((i) => linhaMissao(base, save, f, i, ver));
  // missao que so conhecemos pelo nome (n_...) tambem vale quando quem a pede e uma missao da lista
  const soNome = [...ids].filter((i) => !f.has(i)).flatMap((i) => (base.porId.get(i).e || []).filter((e) => e.x?.startsWith("n_")));
  const outros = [...new Map([...soNome, ...o.e.filter((e) => e.x)].map((e) => [e.x, e])).values()].map((e) => { const t = limpo(base, save, e.t), mostra = t && (!e.v || ver); return { chave: e.x, feito: (save.tenho || []).includes(e.x), texto: mostra ? t : null, oculto: !!t && !mostra }; });
  return { linha: o.e.find((e) => e.l)?.l || null, missoes, outros, falta: missoes.some((m) => !m.feito) || outros.some((x) => !x.feito) };
}

/* ---------- o copiloto: uma etapa por vez ---------- */
/** Cadeia junta varios pontos e tem um progresso so; nos outros casos o progresso e do ponto. */
export const chaveDe = (base, o) => (o.at && base.ativ.get(o.at)?.k === "cadeia" ? o.at : o.i);
const ZERO = { etapa: 0, ajudas: {}, solucao: false };
const LOCAL = new Set(["comercio", "lugar"]);
/** Os pontos que contam como feitos quando a atividade termina: na cadeia sao todos (os quatro outdoors e a recompensa, por exemplo); fora dela, so o proprio. */
export const pontosDa = (base, save, id) => { const o = base.porId.get(id), at = base.ativ.get(o.at); return at?.k === "cadeia" ? base.membros.get(o.at).filter((i) => !futuro(save, base.porId.get(i)) && !LOCAL.has(base.porId.get(i).c)) : [id]; };
/** Onde ele parou. Se todos os pontos dela ja estao marcados como feitos, a atividade acabou, mesmo sem ter passado etapa por etapa. */
function andamento(base, save, o) {
  const p = (save.progresso || {})[chaveDe(base, o)] || ZERO, at = base.ativ.get(o.at), ps = at ? pontosDa(base, save, o.i) : [];
  return ps.length && ps.every((i) => save.marcas[i] === "concluido") ? { ...p, etapa: at.e.length } : p;
}
const MOSTRA_TOTAL = new Set(["missao_secundaria", "tarefa", "casa", "missao_principal"]);
const lugares = (base, save, ids) => (ids || []).map((i) => base.porId.get(i)).filter((m) => m && m.x !== undefined && !futuro(save, m)).map((m) => [m.x, m.y, m.i]);
/** Uma etapa do jeito que pode sair: a acao, so as ajudas abertas, e quantas ainda ha. O ponto exato no mapa e a ultima ajuda, menos quando foi nele que o jogador tocou. */
function etapa(base, save, o, at, n, abertas, tudo) {
  const e = at.e[n], acao = limpo(base, save, e.a); if (!acao) return { n: n + 1, bloqueada: true, avisos: [], ajudas: [], mais: false };
  // ponto solto: o proprio marcador e o lugar. o.j e a ajuda que so este ponto tem (o codigo do cofre, quem procurar)
  const hs = [...(e.h || []), ...(o.j?.[0] === n + 1 ? [o.j[1]] : [])].map((t) => limpo(base, save, t)).filter(Boolean), pts = at.k === "cadeia" ? lugares(base, save, e.m) : o.x !== undefined ? [[o.x, o.y, o.i]] : [], aqui = pts.length === 1 && pts[0][2] === o.i, max = hs.length + (pts.length && !aqui ? 1 : 0), ab = tudo ? max : Math.min(abertas || 0, max);
  return { n: n + 1, acao, pronto: limpo(base, save, e.p), avisos: (e.v || []).map((t) => limpo(base, save, t)).filter(Boolean), ajudas: hs.slice(0, ab), mais: ab < max, so_mapa: ab === hs.length && ab < max, mapa: aqui || ab > hs.length ? pts.map(([x, y]) => [x, y]) : null };
}
/** A atividade na visao de agora. Nunca devolve texto de etapa futura, a menos que ele tenha pedido a solucao. */
function orientar(base, save, o) {
  const at = base.ativ.get(o.at); if (!at || !at.e.length) return null;
  const p = andamento(base, save, o), total = at.e.length, k = Math.min(p.etapa, total), fim = k >= total, tudo = p.solucao;
  const r = { titulo: limpo(base, save, at.t), tipo: at.k, etapa: fim ? total : k + 1, total: at.k !== "pontual" || MOSTRA_TOTAL.has(o.c) || fim || tudo ? total : null, fim, solucao: tudo, comecou: k > 0 || !!p.ajudas[0] || !!p.ajudas.ver, atual: fim ? null : etapa(base, save, o, at, k, p.ajudas[k], false), falta: limpo(base, save, at.l), completude: at.d, desfecho: fim || tudo ? limpo(base, save, at.f) : null,
    feitas: at.e.slice(0, k).map((e) => limpo(base, save, e.a) || "Etapa que depende de algo mais para a frente."), toda: tudo ? at.e.map((_, n) => etapa(base, save, o, at, n, 0, true)) : null };
  // ele tocou num ponto que e de outra etapa da mesma atividade
  if (at.k === "cadeia" && o.pe && !fim && !tudo && o.pe !== k + 1) r.fora = o.pe <= k ? "passou" : k === 0 ? "comece" : "depois";
  return r;
}
/** Aplica um pedido sobre o progresso. etapa e a que ele estava vendo: se ja mudou (toque duplo, outra aba), nada muda. Devolve o novo progresso ou um erro. */
export function andar(base, save, id, fazer, etapaVista, confirmo) {
  const o = base.porId.get(id); if (!o || futuro(save, o)) return { erro: "nao_encontrado" };
  const at = base.ativ.get(o.at); if (!at?.e.length) return { erro: "nao_encontrado" };
  const a = andamento(base, save, o), p = { item: o.i, etapa: Math.min(a.etapa, at.e.length), ajudas: { ...a.ajudas }, solucao: a.solucao }, vale = etapaVista === p.etapa + 1, chave = chaveDe(base, o);
  if (fazer === "concluir") { if (vale && p.etapa < at.e.length) p.etapa++; }
  else if (fazer === "tudo") p.etapa = at.e.length;
  else if (fazer === "abrir") p.ajudas.ver = 1;   // quer ver a etapa mesmo faltando missão antes
  else if (fazer === "voltar") { if (p.etapa > 0) p.etapa--; }
  else if (fazer === "dica") { if (vale && etapa(base, save, o, at, p.etapa, p.ajudas[p.etapa], false).mais) p.ajudas[p.etapa] = (p.ajudas[p.etapa] || 0) + 1; }
  else if (fazer === "solucao") { if (confirmo !== true) return { erro: "confirmar" }; p.solucao = true; }
  else if (fazer === "recomecar") return { chave, p: null, fim: false, era_fim: a.etapa >= at.e.length };
  else return { erro: "pedido_invalido" };
  return { chave, p, fim: p.etapa >= at.e.length, era_fim: a.etapa >= at.e.length };
}

/** O aviso repete o que a ficha ja diz em "Antes de ir" ou em "Só com Jason"? */
const jaDito = (o, ex, t) => (!!ex && (/(?:depois d|antes d|termin|conclu).*miss(?:ão|ões)/i.test(t) || ex.missoes.some((m) => m.nome && t.includes(m.nome)))) || ((o.w === "jason" || o.w === "lucia") && /^Só (?:o |a )?(?:Jason|Lucia) (?:pode|consegue) (?:fazer|começar|iniciar)[^.]*\.$/.test(t));

/** Unica saida de conteudo de um item. Devolve null para inexistente E para bloqueado. */
export function liberar(base, save, id, ver = false) {
  const o = base.porId.get(id);
  if (!o || futuro(save, o)) return null;
  const mec = o.k === "mecanica", at = orientar(base, save, o), aberto = !!at && (at.fim || at.solucao);
  const r = { id: o.i, tipo: o.c, rotulo: ROTULO[o.c], regiao: limpo(base, save, o.r && o.d ? `${o.r}, na divisa com ${o.d}` : o.r), marcas: save.marcas[o.i] || null, confianca: o.f, perdivel: !!o.p && !mec, atividade: at, avisos: [] };
  // o nome dado pelos sites as vezes conta o que tem dentro: enquanto ele nao termina, sai so o titulo
  if ((!NOME_NO_FIM.has(o.c) && !(o.tt && o.tt !== o.n)) || aberto) r.nome = limpo(base, save, o.n);
  if (o.tt) { r.titulo = limpo(base, save, o.tt); r.proprio = limpo(base, save, o.tn); }
  r.detalhe = limpo(base, save, o.t); r.lugar = limpo(base, save, o.g); r.ponto = o.x !== undefined ? [o.x, o.y] : null;
  if (o.p && !mec) r.avisos.push("Pode fechar se você avançar a história.");
  for (const [tipo] of o.q || []) if (tipo === "clima") r.avisos.push("Tem relação com o clima.");
  // o que precisa antes vem antes de qualquer etapa, pelo mesmo motivo de quem e quando: sem isso ele vai ao ponto a toa
  const f = feitas(base, save), ex = o.c === "missao_principal" ? null : exigencias(base, save, o, f, ver === true); r.antes = ex;   // missao da historia ele so abre quando esta para comecar
  // falta missao antes: a proxima acao util e ela, e o que ha aqui pode contar como ela termina. A etapa espera, a menos que ele peca
  if (at?.atual && !at.comecou && !at.solucao && ex?.missoes.some((m) => !m.feito)) { at.atual = null; at.presa = true; delete at.fora; }
  if (at?.atual) at.atual.avisos = at.atual.avisos.filter((t) => !jaDito(o, ex, t));
  if (acabou(save, o, f)) { r.acabou = true; r.avisos.unshift(o.u[0] && capDe(save) > o.u[0] ? `Só existia até o capítulo ${o.u[0]}.` : "Deixou de existir depois de uma missão que você já fez."); }
  else if (o.u?.[0] === capDe(save)) r.avisos.unshift("Pode fechar quando este capítulo acabar.");
  else if (o.u?.[1] && !o.u[0]) r.avisos.unshift("Pode fechar depois de uma missão da história.");
  r.avisos = [...new Set(r.avisos)];
  if (COM_CONDICAO.has(o.c) || (!mec && (o.w || o.h))) r.condicao = { quem: o.w || null, quem_texto: QUEM[o.w] || "Personagem não confirmado", quando: !!o.h, quando_texto: textoHora(o.h) || "Horário não confirmado", periodo: periodo(o.h) };
  if (r.condicao || (o.c === "casa" && !mec)) r.antes_texto = !ex ? "Pré-requisito não informado" : ex.falta ? null : "Pré-requisitos cumpridos";
  if (!o.cap && SEM_CAP.has(o.c) && !at?.comecou && !aberto) r.avisos.push("Não sei de qual capítulo é. Pode ainda não estar disponível.");
  if (o.f === "conflito") r.avisos.push("As fontes discordam sobre este ponto.");
  // o endereco da fonte costuma trazer o nome e a solucao: so aparece quando ele ja terminou ou pediu tudo
  const livre = !NOME_NO_FIM.has(o.c) && !at || aberto;
  // a licenca do GTA Town pede o link da pagina do registro a vista: com o nome ja na tela vai inteiro; sem nome, so a pagina que junta todos
  const town = (u) => (livre || r.nome ? u : u.includes("/missions/") ? base.fontes.gtatown[1] : u.split("#")[0]);
  r.fontes = [...o.s, ...(base.ativ.get(o.at)?.s || []).map((u) => ["gta6walk", u])].map(([s, u]) => ({ nome: base.fontes[s][0], credito: s === "gtatown" ? "Data: GTA Town" : base.fontes[s][2], url: s === "gtatown" && u ? town(u) : livre && u ? u : base.fontes[s][1] })).filter((x, n, l) => l.findIndex((y) => y.url === x.url && y.credito === x.credito) === n);
  return r;
}
const SEM_CAP = new Set(["missao_secundaria", "tarefa", "evento", "segredo"]);

/** "Estou aqui, mas nada aconteceu": o que pode estar travando, do mais certo para o mais geral. So sai o que tem fonte. */
export function nadaAconteceu(base, save, id) {
  const o = base.porId.get(id), r = liberar(base, save, id); if (!r) return null;
  const at = base.ativ.get(o.at), k = Math.min(andamento(base, save, o).etapa, (at?.e.length || 1) - 1), m = [];
  if (r.acabou) m.push(r.avisos[0]);
  if (r.antes?.falta) {
    const nomes = [...r.antes.missoes.filter((x) => !x.feito && x.nome).map((x) => x.nome), ...r.antes.outros.filter((x) => !x.feito && x.texto).map((x) => x.texto.replace(/\.$/, ""))], oculto = [...r.antes.missoes, ...r.antes.outros].some((x) => !x.feito && x.oculto);
    if (nomes.length) m.push(`Você ainda não marcou como feito: ${nomes.join("; ")}.`); if (oculto) m.push("Falta algo que só digo se você pedir: toque em Dizer qual é, em Antes de ir.");
  }
  if (o.w === "jason" || o.w === "lucia") m.push(`Só funciona com ${o.w === "jason" ? "Jason" : "Lucia"}. Troque de personagem antes de chegar.`); else if (o.w === "ambos") m.push("Precisa dos dois juntos, Jason e Lucia."); else if (o.w === "conflito") m.push("As fontes discordam sobre o personagem. Tente com o outro.");
  if (o.h) m.push(o.h.visto && !o.h.de && !o.h.periodo ? `${textoHora(o.h)}. Tente perto desse horário.` : `Acontece ${textoHora(o.h).replace(/^./, (c) => c.toLowerCase())}. Volte nesse horário.`);
  for (const t of at?.e[k]?.n || []) if (limpo(base, save, t) && !jaDito(o, r.antes, t)) m.push(t);
  const certos = [...new Set(m)], gerais = (base.gerais[o.c] || []).map((t) => limpo(base, save, t)).filter(Boolean), nsei = [];
  if (!r.antes && (COM_CONDICAO.has(o.c) || o.c === "casa")) nsei.push("se alguma missão precisa vir antes"); if (COM_CONDICAO.has(o.c) && !o.w) nsei.push("se serve qualquer personagem"); if (COM_CONDICAO.has(o.c) && !o.h) nsei.push("se tem horário"); if (!o.cap && SEM_CAP.has(o.c)) nsei.push("em que capítulo abre");
  return { certos, gerais, nao_sei: nsei };
}

const emCurso = (base, save, o) => { const p = (save.progresso || {})[chaveDe(base, o)]; return !!p && andamento(base, save, o).etapa < (base.ativ.get(o.at)?.e.length || 0); };
/** Marcadores: futuro vai sem id e sem tipo. O sexto numero e a regiao (posicao em base.regioes), que so diz onde o ponto ja esta; o setimo junta os pontos da mesma atividade. */
export function mapa(base, save) {
  const r = [], f = feitas(base, save), grupos = new Map(), grupo = (o) => { if (base.ativ.get(o.at)?.k !== "cadeia") return []; if (!grupos.has(o.at)) grupos.set(o.at, grupos.size + 1); return [grupos.get(o.at)]; };
  for (const o of base.itens) {
    if (o.x === undefined) continue;
    if (futuro(save, o)) r.push([0, "futuro", o.x, o.y, 0, o.z ?? -1]);
    else r.push([o.i, o.c, o.x, o.y, (save.marcas[o.i] === "concluido" ? 1 : 0) | (save.marcas[o.i] === "favorito" ? 2 : 0) | (emCurso(base, save, o) ? 4 : 0) | (o.p && o.k !== "mecanica" ? 8 : 0)
      | (o.w === "jason" ? 16 : o.w === "lucia" ? 32 : 0) | ({ noite: 64, dia: 128 }[periodo(o.h)] || 0) | (trancado(o, f) ? 256 : 0) | (acabou(save, o, f) ? 512 : 0), o.z ?? -1, ...grupo(o)]);
  }
  return r.sort((a, b) => a[2] - b[2] || a[3] - b[3]);   // ordem por posicao: a lista nao revela nada
}

const titulo = (base, save, o) => { const p = (save.progresso || {})[chaveDe(base, o)]; return o.sp || p ? limpo(base, save, base.ativ.get(o.at)?.t) : MISSAO.has(o.c) ? limpo(base, save, o.n) : null; };
const resumo = (base, save, o, f) => ({ titulo: titulo(base, save, o), trancado: !!f && trancado(o, f), id: o.i, tipo: o.c, rotulo: ROTULO[o.c], regiao: limpo(base, save, o.r), condicao: [QUEM[o.w], textoHora(o.h)].filter(Boolean).join(" · "), marcas: save.marcas[o.i] || null, ponto: o.x !== undefined ? [o.x, o.y] : null, zona: o.z ?? -1 });
export const semPonto = (base, save) => { const f = feitas(base, save); return base.itens.filter((o) => (MISSAO.has(o.c) || o.sp) && o.x === undefined && !futuro(save, o) && !acabou(save, o, f)).map((o) => resumo(base, save, o, f)); };
/** O que ele comecou e nao terminou, do mais recente para o mais antigo. */
export function emAndamento(base, save) {
  return Object.values(save.progresso || {}).sort((a, b) => (a.em < b.em ? 1 : -1)).map((p) => base.porId.get(p.item)).filter((o) => o && !futuro(save, o) && emCurso(base, save, o)).map((o) => ({ ...resumo(base, save, o), etapa: andamento(base, save, o).etapa + 1 }));
}
export function avancar(base, save) {
  const cap = capDe(save), f = feitas(base, save);
  const abertos = base.itens.filter((o) => (o.p || o.u?.[0] === cap) && !acabou(save, o, f) && o.k !== "mecanica" && o.c !== "missao_principal" && !futuro(save, o) && save.marcas[o.i] !== "concluido");
  return { capitulo: cap, abertos: abertos.map((o) => resumo(base, save, o, f)), missoes_com_perdivel: base.itens.filter((o) => o.c === "missao_principal" && o.p && o.cap === cap).length };
}
/** O jogador digita o nome que viu no jogo. Futura, errada ou sem nada a perder: mesma resposta. */
export function missaoPorNome(base, save, nome) {
  const m = base.historia.get(chaveMissao(nome));
  return m && m.p && !futuro(save, m) ? { id: m.i } : { id: null };
}
/** O jogador escreve uma missao que ja terminou (historia ou secundaria). Futura e inexistente: mesma resposta. */
export function missaoFeita(base, save, nome) {
  const k = chaveMissao(nome); if (k.length < 3) return null;
  const pode = base.missoes.filter((m) => !futuro(save, m)), m = pode.find((x) => chaveMissao(x.n) === k) || (k.length >= 6 ? pode.filter((x) => chaveMissao(x.n).includes(k)) : []);
  return Array.isArray(m) ? (m.length === 1 ? m[0].i : null) : m.i;
}
/** Busca so alcanca o que ja tem nome publico (loja, lugar, colecionavel). Descoberta nunca aparece. */
export function buscar(base, save, termo) {
  const t = norm(termo); if (t.length < 2) return [];
  const r = [];
  for (const o of base.itens) {
    if (o.k !== "mecanica" || o.x === undefined || futuro(save, o) || !limpo(base, save, o.n)) continue;
    const n = norm(o.n), p = n.startsWith(t) ? 0 : n.includes(t) ? 1 : 9;
    if (p < 9) r.push([p, { ...resumo(base, save, o), nome: o.n }]);
  }
  return r.sort((a, b) => a[0] - b[0] || a[1].nome.localeCompare(b[1].nome)).slice(0, 30).map((x) => x[1]);
}
