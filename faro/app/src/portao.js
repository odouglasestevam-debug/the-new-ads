// Portao unico de spoiler. Toda rota passa por aqui; nenhuma le o conteudo direto.
// Regra: bloqueado e inexistente sao indistinguiveis para quem esta do outro lado.

export const norm = (s) => (s || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/['’]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
const chaveMissao = (s) => norm((s || "").replace(/\s*\(.*?\)/g, "")).replace(/^(the|a) /, "");
const MISSAO = new Set(["missao_secundaria", "tarefa"]);

export const ROTULO = {
  missao_secundaria: "Missão secundária", tarefa: "Tarefa", evento: "Evento aleatório", segredo: "Segredo", desbloqueio: "Dá para desbloquear algo aqui", veiculo_raro: "Veículo raro",
  arma: "Arma", tesouro: "Tesouro", saque: "Algo para pegar", cofre: "Cofre", carta: "Carta colecionável", colecionavel: "Colecionável", manobra: "Manobra", atividade: "Atividade",
  crime: "Oportunidade de crime", casa: "Esconderijo ou garagem", comercio: "Loja ou serviço", lugar: "Lugar", missao_principal: "Algo se perde nesta missão",
};
// Nivel 0 e texto fixo: nao passa por IA e nao tem como vazar nome.
const NIVEL0 = {
  missao_secundaria: "Tem uma missão secundária aqui. Dá para fazer agora.", tarefa: "Tem uma tarefa para fazer aqui.", evento: "Algo acontece neste ponto de vez em quando. Passe com calma.",
  segredo: "Tem um segredo neste ponto. Explore com calma.", desbloqueio: "Explore este lugar com calma. Dá para desbloquear algo aqui.", veiculo_raro: "Um veículo raro aparece por aqui.",
  arma: "Tem uma arma para pegar aqui.", tesouro: "Tem algo de valor escondido aqui.", saque: "Tem algo para pegar aqui.", cofre: "Tem um cofre aqui.", casa: "Este lugar pode virar seu.",
  missao_principal: "Nesta missão existe algo que você só consegue uma vez. Preste atenção antes de terminar.",
};

export function criarBase(conteudo) {
  const porId = new Map(conteudo.itens.map((o) => [o.i, o]));
  const missoes = conteudo.itens.filter((o) => MISSAO.has(o.c) || o.c === "missao_principal");
  // nomes proibidos por capitulo do jogador: toda missao de capitulo posterior
  const proibidos = new Map();
  for (let cap = 0; cap <= 5; cap++) {
    const ns = [...new Set(missoes.filter((m) => (m.cap || 0) > cap).map((m) => m.n).filter((n) => n && (n.includes(" ") ? n.length >= 7 : n.length >= 8)))].sort((a, b) => b.length - a.length);
    proibidos.set(cap, ns.length ? new RegExp("(?<![\\p{L}\\d])(" + ns.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|") + ")(?![\\p{L}\\d])", "u") : null);
  }
  const historia = new Map(missoes.filter((m) => m.c === "missao_principal").map((m) => [chaveMissao(m.n), m]));
  return { porId, itens: conteudo.itens, proibidos, historia, fontes: conteudo.fontes, gerado: conteudo.gerado };
}

const capDe = (save) => Math.min(5, Math.max(1, save.capitulo | 0 || 1));
export const futuro = (save, o) => !!o.cap && o.cap > capDe(save);
const limpo = (base, save, t) => (t && !base.proibidos.get(capDe(save))?.test(t) ? t : null);

// niveis que existem de verdade para o item (nome aparece no 2)
function degraus(base, save, o) {
  const t = o.t || {}, r = [];
  if (limpo(base, save, t[1])) r.push(1);
  if (limpo(base, save, o.n) || limpo(base, save, t[2])) r.push(2);
  if (limpo(base, save, t[3])) r.push(3);
  return r;
}
export function nivelEfetivo(save, o) {
  if (o.k === "mecanica") return 3;
  return Math.max(save.autorizado[o.i] || 0, Math.min(2, save.nivel_padrao || 0));
}

/** Unica saida de conteudo de um item. Devolve null para inexistente E para bloqueado. */
export function liberar(base, save, id) {
  const o = base.porId.get(id);
  if (!o || futuro(save, o)) return null;
  const n = nivelEfetivo(save, o), ds = degraus(base, save, o), t = o.t || {}, mec = o.k === "mecanica";
  const r = { id: o.i, tipo: o.c, rotulo: ROTULO[o.c], regiao: limpo(base, save, o.r), nivel: n, marcas: save.marcas[o.i] || null, confianca: o.f, perdivel: !!o.p && !mec,
    inicio: mec ? null : NIVEL0[o.c] || "Vale passar por aqui.", textos: [], proximo: mec ? null : ds.find((d) => d > n) ?? null, avisos: [] };
  if (n >= 2) r.nome = limpo(base, save, o.n);
  for (const d of ds) if (d <= n && t[d] && limpo(base, save, t[d])) r.textos.push({ nivel: d, texto: t[d] });
  if (o.p && !mec) r.avisos.push("Pode fechar se você avançar a história.");
  for (const [tipo, v] of o.q || []) {
    if (tipo === "personagem") r.avisos.push(`Só com ${v === "jason" ? "Jason" : "Lucia"}.`);
    if (tipo === "hora" && n >= 1) r.avisos.push("Tem relação com o horário do jogo.");
    if (tipo === "clima" && n >= 1) r.avisos.push("Tem relação com o clima.");
    if (tipo === "missao_antes") {
      const a = base.porId.get(v); if (!a || save.marcas[v] === "concluido") continue;
      const podeNomear = n >= 2 && !futuro(save, a) && (a.c !== "missao_principal" || (a.cap || 9) < capDe(save)) && limpo(base, save, a.n);
      r.avisos.push(podeNomear ? `Antes, conclua: ${a.n}.` : a.c === "missao_principal" ? "Pode precisar avançar um pouco na história antes." : "Depende de outra missão antes.");
    }
  }
  r.avisos = [...new Set(r.avisos)];
  if (!o.cap && (MISSAO.has(o.c) || o.c === "evento" || o.c === "segredo") && n < 1) r.avisos.push("Não sei de qual capítulo é. Pode ainda não estar disponível.");
  if (o.f === "conflito") r.avisos.push("As fontes discordam sobre este ponto.");
  // o endereco da fonte costuma trazer o nome: so a partir do nivel 2
  r.fontes = o.s.map(([f, u]) => ({ nome: base.fontes[f][0], credito: f === "gtatown" ? "Data: GTA Town" : base.fontes[f][2], url: n >= 2 && u ? u : base.fontes[f][1] }));
  return r;
}

/** Nivel que pode ser autorizado agora: so o proximo degrau, e o 3 exige confirmacao. */
export function autorizar(base, save, id, nivel, confirmo) {
  const atual = liberar(base, save, id);
  if (!atual) return { erro: "nao_encontrado" };
  if (atual.proximo !== nivel) return { erro: "degrau_invalido" };
  if (nivel === 3 && confirmo !== true) return { erro: "confirmar" };
  return { nivel };
}

/** Marcadores: futuro vai sem id e sem tipo. */
export function mapa(base, save) {
  const r = [];
  for (const o of base.itens) {
    if (o.x === undefined) continue;
    if (futuro(save, o)) r.push([0, "futuro", o.x, o.y, 0]);
    else r.push([o.i, o.c, o.x, o.y, (save.marcas[o.i] === "concluido" ? 1 : 0) | (save.marcas[o.i] === "favorito" ? 2 : 0) | (save.autorizado[o.i] ? 4 : 0) | (o.p && o.k !== "mecanica" ? 8 : 0)]);
  }
  return r.sort((a, b) => a[2] - b[2] || a[3] - b[3]);   // ordem por posicao: a lista nao revela nada
}

const resumo = (base, save, o) => ({ id: o.i, tipo: o.c, rotulo: ROTULO[o.c], regiao: limpo(base, save, o.r), marcas: save.marcas[o.i] || null, ponto: o.x !== undefined ? [o.x, o.y] : null });
export const semPonto = (base, save) => base.itens.filter((o) => MISSAO.has(o.c) && o.x === undefined && !futuro(save, o)).map((o) => resumo(base, save, o));
export function avancar(base, save) {
  const cap = capDe(save);
  const abertos = base.itens.filter((o) => o.p && o.k !== "mecanica" && o.c !== "missao_principal" && !futuro(save, o) && save.marcas[o.i] !== "concluido");
  return { capitulo: cap, abertos: abertos.map((o) => resumo(base, save, o)), missoes_com_perdivel: base.itens.filter((o) => o.c === "missao_principal" && o.p && o.cap === cap).length };
}
/** O jogador digita o nome que viu no jogo. Futura, errada ou sem nada a perder: mesma resposta. */
export function missaoPorNome(base, save, nome) {
  const m = base.historia.get(chaveMissao(nome));
  return m && m.p && !futuro(save, m) ? { id: m.i } : { id: null };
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
