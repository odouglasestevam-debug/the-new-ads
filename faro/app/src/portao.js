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
// Nivel 0 e texto fixo com o nome do bairro: nao passa por IA e nao tem como vazar nome de descoberta. L vira o lugar.
const NIVEL0 = {
  missao_secundaria: "Tem uma missão secundária L. Dá para fazer agora.", tarefa: "Tem uma tarefa para fazer L.", evento: "Algo acontece de vez em quando L. Explore com calma.",
  segredo: "Tem um segredo L. Explore com calma.", desbloqueio: "Dá para desbloquear algo L. Explore com calma.", veiculo_raro: "Um veículo raro aparece L.",
  arma: "Tem uma arma para pegar L.", tesouro: "Tem algo de valor escondido L.", saque: "Tem algo para pegar L.", cofre: "Tem um cofre L.", casa: "Este lugar pode virar seu.",
  missao_principal: "Nesta missão existe algo que você só consegue uma vez. Preste atenção antes de terminar.",
};
const COM_PONTO = { true: "neste trecho de ", false: "em " };
function inicio(base, o) {
  const z = base.regioes[o.z], nome = z && (z[0] || z[1] || z[2]), perto = (o.r || "").startsWith("Perto de ");
  return (NIVEL0[o.c] || "Vale passar L.").replace("L.", (!nome ? "aqui" : perto ? `perto de ${nome}` : COM_PONTO[o.x !== undefined] + nome) + ".");
}
// Evento e segredo nao tem nome no jogo: o nome vem dos sites e costuma contar o final. So aparece com tudo.
const NOME_NO_FIM = new Set(["evento", "segredo", "desbloqueio"]);
const nivelNome = (o) => (NOME_NO_FIM.has(o.c) ? 3 : 2);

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
  return { porId, itens: conteudo.itens, proibidos, lugares, historia, fontes: conteudo.fontes, gerado: conteudo.gerado, regioes: conteudo.regioes };
}

const capDe = (save) => Math.min(5, Math.max(1, save.capitulo | 0 || 1));
export const futuro = (save, o) => !!o.cap && o.cap > capDe(save);
const limpo = (base, save, t) => (t && !base.proibidos.get(capDe(save))?.test(base.lugares ? t.replace(base.lugares, "·") : t) ? t : null);

// niveis que existem de verdade para o item: 1 onde procurar, 2 quem ou o que procurar, 3 tudo
function degraus(base, save, o) {
  const t = o.t || {}, nome = limpo(base, save, o.n) ? nivelNome(o) : 0;
  return [1, 2, 3].filter((n) => nome === n || limpo(base, save, t[n]));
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
  const r = { id: o.i, tipo: o.c, rotulo: ROTULO[o.c], regiao: limpo(base, save, o.r && o.d ? `${o.r}, na divisa com ${o.d}` : o.r), nivel: n, marcas: save.marcas[o.i] || null, confianca: o.f, perdivel: !!o.p && !mec,
    inicio: mec ? null : inicio(base, o), textos: [], proximo: mec ? null : ds.find((d) => d > n) ?? null, avisos: [] };
  if (n >= nivelNome(o)) r.nome = limpo(base, save, o.n);
  for (const d of ds) if (d <= n && t[d] && limpo(base, save, t[d])) r.textos.push({ nivel: d, texto: t[d] });
  if (o.p && !mec) r.avisos.push("Pode fechar se você avançar a história.");
  for (const [tipo, v] of o.q || []) {
    if (tipo === "clima" && n >= 1) r.avisos.push("Tem relação com o clima.");
    if (tipo === "missao_antes") {
      const a = base.porId.get(v); if (!a || save.marcas[v] === "concluido") continue;
      const podeNomear = n >= 2 && !futuro(save, a) && (a.c !== "missao_principal" || (a.cap || 9) < capDe(save)) && limpo(base, save, a.n);
      r.avisos.push(podeNomear ? `Antes, conclua: ${a.n}.` : a.c === "missao_principal" ? "Pode precisar avançar um pouco na história antes." : "Depende de outra missão antes.");
    }
  }
  r.avisos = [...new Set(r.avisos)];
  // quem e quando valem desde o nível 0: sem isso o jogador vai ao ponto à toa
  if (COM_CONDICAO.has(o.c) || (!mec && (o.w || o.h))) r.condicao = { quem: o.w || null, quem_texto: QUEM[o.w] || "Personagem não confirmado", quando: !!o.h, quando_texto: textoHora(o.h) || "Horário não confirmado", periodo: periodo(o.h) };
  if (!o.cap && (MISSAO.has(o.c) || o.c === "evento" || o.c === "segredo") && n < 1) r.avisos.push("Não sei de qual capítulo é. Pode ainda não estar disponível.");
  if (o.f === "conflito") r.avisos.push("As fontes discordam sobre este ponto.");
  // o endereco da fonte costuma trazer o nome: so aparece junto com ele
  r.fontes = o.s.map(([f, u]) => ({ nome: base.fontes[f][0], credito: f === "gtatown" ? "Data: GTA Town" : base.fontes[f][2], url: n >= nivelNome(o) && u ? u : base.fontes[f][1] }));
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

/** Marcadores: futuro vai sem id e sem tipo. O ultimo numero e a regiao (posicao em base.regioes), que so diz onde o ponto ja esta. */
export function mapa(base, save) {
  const r = [];
  for (const o of base.itens) {
    if (o.x === undefined) continue;
    if (futuro(save, o)) r.push([0, "futuro", o.x, o.y, 0, o.z ?? -1]);
    else r.push([o.i, o.c, o.x, o.y, (save.marcas[o.i] === "concluido" ? 1 : 0) | (save.marcas[o.i] === "favorito" ? 2 : 0) | (save.autorizado[o.i] ? 4 : 0) | (o.p && o.k !== "mecanica" ? 8 : 0)
      | (o.w === "jason" ? 16 : o.w === "lucia" ? 32 : 0) | ({ noite: 64, dia: 128 }[periodo(o.h)] || 0), o.z ?? -1]);
  }
  return r.sort((a, b) => a[2] - b[2] || a[3] - b[3]);   // ordem por posicao: a lista nao revela nada
}

const resumo = (base, save, o) => ({ id: o.i, tipo: o.c, rotulo: ROTULO[o.c], regiao: limpo(base, save, o.r), condicao: [QUEM[o.w], textoHora(o.h)].filter(Boolean).join(" · "), marcas: save.marcas[o.i] || null, ponto: o.x !== undefined ? [o.x, o.y] : null, zona: o.z ?? -1 });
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
