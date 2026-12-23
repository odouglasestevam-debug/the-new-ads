// Conta Certa: contas a pagar e receitas da casa.
// A tela fala só com as funções public.contacerta_* do Supabase; as regras (repetir, parcelas, níveis) moram no banco.
"use strict";

const SUPABASE_URL = "https://xrvjlhseyqfgyvwwlwwb.supabase.co";
const SUPABASE_KEY = "sb_publishable_9DQ3pGVnensKAXdBxtdV3Q_Ud2pUEwK";
const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { storageKey: "contacerta-sessao", persistSession: true, autoRefreshToken: true },
});

const app = document.getElementById("app");
const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

// ---------------- formatos ----------------
const fmtBRL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const dinheiro = (v) => fmtBRL.format(Number(v || 0));
const pct = (v) => `${Number(v).toFixed(1).replace(".", ",").replace(/,0$/, "")}%`;
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const hojeSP = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
const ym = (iso) => iso.slice(0, 7);
function somarMes(m, n) {
  const [a, mm] = m.split("-").map(Number);
  const d = new Date(Date.UTC(a, mm - 1 + n, 1));
  return d.toISOString().slice(0, 7);
}
const nomeMes = (m) => MESES[Number(m.slice(5, 7)) - 1];
const nomeMesAno = (m) => `${nomeMes(m)} ${m.slice(0, 4)}`;
const ddmm = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
const somarDias = (iso, n) => { const d = new Date(iso + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const NIVEL = { bom: "Bom", medio: "Médio", ruim: "Ruim" };

function lerValor(s) {
  let t = String(s || "").replace(/[R$\s]/g, "");
  if (!t) return null;
  if (t.includes(",")) t = t.replace(/\./g, "").replace(",", ".");
  else if ((t.match(/\./g) || []).length > 1 || /^\d{1,3}\.\d{3}$/.test(t)) t = t.replace(/\./g, "");
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : NaN;
}
const valorCampo = (v) => Number(v).toFixed(2).replace(".", ",");

const ICONE = {
  mes: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4M8 14.5l2 2 4-4.5"/></svg>',
  historico: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19.5h16M7 16v-5M12 16V6M17 16v-8"/></svg>',
  ajustes: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2.3"/><circle cx="10" cy="17" r="2.3"/></svg>',
  esq: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
  dir: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  mais: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
};

// ---------------- estado ----------------
const estado = {
  nome: "",
  mes: ym(hojeSP()),
  aba: "conta",
  dados: null,
  ocupado: new Set(),
  historico: null,
};

// ---------------- avisos curtos ----------------
let toastTimer;
function toast(texto, acao) {
  const el = document.getElementById("toast");
  el.innerHTML = `<span>${esc(texto)}</span>${acao ? `<button type="button">${esc(acao.rotulo)}</button>` : ""}`;
  if (acao) el.querySelector("button").onclick = () => { el.classList.remove("visivel"); acao.fazer(); };
  el.classList.add("visivel");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("visivel"), acao ? 6000 : 3500);
}

function mensagemErro(error) {
  const m = error?.message || String(error || "");
  if (/Failed to fetch|NetworkError|Load failed|fetch/i.test(m)) return "Sem conexão. Confira a internet e tente de novo.";
  if (/JWT|session|token/i.test(m)) return "Sua sessão expirou. Entre de novo.";
  return m || "Não deu certo. Tente de novo.";
}

async function chamar(nome, args) {
  const { data, error } = await sb.rpc(nome, args);
  if (error) throw error;
  return data;
}

// ---------------- folha que sobe ----------------
function fecharFolha() {
  const f = $(".folha-fundo");
  if (!f) return;
  f.classList.remove("aberta");
  document.body.classList.remove("travado");
  setTimeout(() => f.remove(), 220);
}
function abrirFolha(titulo, subtitulo, corpo) {
  $(".folha-fundo")?.remove();
  const fundo = document.createElement("div");
  fundo.className = "folha-fundo";
  fundo.innerHTML = `<div class="folha" role="dialog" aria-modal="true" aria-labelledby="folha-titulo">
    <div class="puxador" aria-hidden="true"></div>
    <div class="folha-cab"><div><h2 id="folha-titulo">${esc(titulo)}</h2>${subtitulo ? `<div class="resumo-linha">${subtitulo}</div>` : ""}</div>
    <button type="button" class="fechar" data-acao="fechar-folha" aria-label="Fechar">${ICONE.x}</button></div>
    ${corpo}</div>`;
  fundo.addEventListener("click", (e) => { if (e.target === fundo) fecharFolha(); });
  document.body.appendChild(fundo);
  document.body.classList.add("travado");
  requestAnimationFrame(() => fundo.classList.add("aberta"));
  return fundo.querySelector(".folha");
}
document.addEventListener("keydown", (e) => { if (e.key === "Escape") fecharFolha(); });

// ---------------- entrar ----------------
function telaEntrar(msg = "") {
  app.innerHTML = `<main class="entrar">
    <img class="logo" src="/icone.svg" alt="">
    <h1>Conta Certa</h1>
    <p class="lema">As contas da casa, com baixa, aviso de vencimento e histórico.</p>
    <form id="form-entrar" novalidate>
      <label class="campo"><span>E-mail</span><input id="email" type="email" autocomplete="username" inputmode="email" required></label>
      <label class="campo"><span>Senha</span><input id="senha" type="password" autocomplete="current-password" required></label>
      <p class="erro-form" id="erro-entrar">${esc(msg)}</p>
      <button class="btn largo" type="submit">Entrar</button>
    </form></main>`;
  $("#form-entrar").addEventListener("submit", async (e) => {
    e.preventDefault();
    const botao = e.target.querySelector("button");
    botao.disabled = true;
    const { error } = await sb.auth.signInWithPassword({ email: $("#email").value.trim(), password: $("#senha").value });
    botao.disabled = false;
    if (error) {
      $("#erro-entrar").textContent = /Invalid login/i.test(error.message) ? "E-mail ou senha não conferem." : mensagemErro(error);
      return;
    }
    iniciar();
  });
}

// Segundo fator: só aparece para quem cadastrou autenticador (mesma regra do banco).
async function precisaSegundoFator() {
  const { data } = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
  return data && data.nextLevel === "aal2" && data.currentLevel !== "aal2";
}
function telaSegundoFator() {
  app.innerHTML = `<main class="entrar">
    <img class="logo" src="/icone.svg" alt="">
    <h1>Código do autenticador</h1>
    <p class="lema">Digite os 6 números que aparecem no app autenticador.</p>
    <form id="form-codigo" novalidate>
      <label class="campo"><span>Código</span><input id="codigo" inputmode="numeric" autocomplete="one-time-code" maxlength="6" required></label>
      <p class="erro-form" id="erro-codigo"></p>
      <button class="btn largo" type="submit">Confirmar</button>
    </form></main>`;
  $("#form-codigo").addEventListener("submit", async (e) => {
    e.preventDefault();
    const { data: fatores } = await sb.auth.mfa.listFactors();
    const fator = fatores?.totp?.find((f) => f.status === "verified");
    if (!fator) return ($("#erro-codigo").textContent = "Nenhum autenticador encontrado.");
    const { error } = await sb.auth.mfa.challengeAndVerify({ factorId: fator.id, code: $("#codigo").value.trim() });
    if (error) return ($("#erro-codigo").textContent = "Código não confere.");
    iniciar();
  });
}

async function iniciar() {
  const { data } = await sb.auth.getSession();
  if (!data.session) return telaEntrar();
  if (await precisaSegundoFator()) return telaSegundoFator();
  try {
    const eu = await chamar("contacerta_eu");
    estado.nome = eu.nome;
  } catch (e) {
    if (/Sem acesso/.test(e.message)) {
      await sb.auth.signOut();
      return telaEntrar("Esse login não tem acesso ao Conta Certa.");
    }
    if (/JWT|session/i.test(e.message)) { await sb.auth.signOut(); return telaEntrar(); }
    app.innerHTML = `<main class="tela"><div class="falha"><p>${esc(mensagemErro(e))}</p><button class="btn" data-acao="recarregar">Tentar de novo</button></div></main>`;
    return;
  }
  montarEstrutura();
  rota();
  renovarPush();
}

function montarEstrutura() {
  app.innerHTML = `<main id="tela" class="tela"></main>
    <nav class="abas" aria-label="Seções">
      <a href="#/mes" data-aba="mes">${ICONE.mes}<span>Mês</span></a>
      <a href="#/historico" data-aba="historico">${ICONE.historico}<span>Histórico</span></a>
      <a href="#/ajustes" data-aba="ajustes">${ICONE.ajustes}<span>Ajustes</span></a>
    </nav>`;
}
function marcarAba(aba) {
  document.querySelectorAll(".abas a").forEach((a) => {
    if (a.dataset.aba === aba) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
  const mes = $('.abas a[data-aba="mes"]');
  if (mes) mes.href = `#/mes/${estado.mes}`;
}

function rota() {
  if (!$("#tela")) return;
  fecharFolha();
  const [tela, arg] = location.hash.replace(/^#\/?/, "").split("/");
  if (tela === "historico") return telaHistorico();
  if (tela === "ajustes") return telaAjustes();
  if (/^\d{4}-\d{2}$/.test(arg || "")) estado.mes = arg;
  return telaMes();
}
window.addEventListener("hashchange", rota);

// Notificação tocada com o app aberto: o service worker manda a rota.
navigator.serviceWorker?.addEventListener("message", (e) => {
  if (e.data?.tipo === "abrir") {
    const h = new URL(e.data.url).hash;
    if (h) location.hash = h;
  }
});

// Voltou para o app (ou o outro mexeu): recarrega o mês em silêncio.
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && $("#tela") && !$(".folha-fundo")) {
    const [tela] = location.hash.replace(/^#\/?/, "").split("/");
    if (!tela || tela === "mes") carregarMes(true);
  }
});

// ---------------- tela do mês ----------------
function esqueleto() {
  return '<div class="esqueleto" style="height:56px;width:70%;margin:0 auto 16px"></div><div class="esqueleto alto"></div><div class="esqueleto"></div><div class="esqueleto"></div><div class="esqueleto"></div>';
}

async function telaMes() {
  marcarAba("mes");
  if (!estado.dados || ym(estado.dados.mes) !== estado.mes) $("#tela").innerHTML = esqueleto();
  else desenharMes();
  await carregarMes();
}

async function carregarMes(silencioso = false) {
  const pedido = estado.mes;
  try {
    const dados = await chamar("contacerta_mes", { p_mes: `${pedido}-01` });
    if (pedido !== estado.mes) return;
    estado.dados = dados;
    if ($("#tela") && (location.hash === "" || location.hash.startsWith("#/mes"))) desenharMes();
  } catch (e) {
    if (silencioso) return;
    $("#tela").innerHTML = `<div class="falha"><p>${esc(mensagemErro(e))}</p><button class="btn" data-acao="recarregar-mes">Tentar de novo</button></div>`;
  }
}

function regua(tipo, valor, nivel, a) {
  const comp = tipo === "comprometimento";
  const max = comp ? Math.max(100, Math.ceil((valor || 0) / 10) * 10) : Math.max(a.investimento_bom * 2, Math.ceil((valor || 0) / 10) * 10);
  const zonas = comp
    ? [["bom", 0, a.comprometimento_bom], ["medio", a.comprometimento_bom, a.comprometimento_medio], ["ruim", a.comprometimento_medio, max]]
    : [["ruim", 0, a.investimento_medio], ["medio", a.investimento_medio, a.investimento_bom], ["bom", a.investimento_bom, max]];
  const p = (v) => `${Math.min(100, Math.max(0, (v / max) * 100)).toFixed(2)}%`;
  const faixas = zonas.map(([n, de, ate]) => `<i class="faixa ${n}" style="left:${p(de)};width:calc(${p(ate)} - ${p(de)})"></i>`).join("");
  const marcas = [0, zonas[0][2], zonas[1][2]].map((v) => `<span style="left:${p(v)}">${pct(v)}</span>`).join("");
  const titulo = comp ? "Comprometimento" : "Investimento";
  const legenda = comp ? "da renda vai para passivos" : "da renda vai para ativos";
  return `<div class="regua" data-regua="${tipo}">
    <div class="regua-cab"><span class="nome">${titulo}</span><span class="valor">${pct(valor)}</span></div>
    <div class="regua-legenda"><span>${legenda}</span><span class="nivel ${nivel}">${NIVEL[nivel]}</span></div>
    <div class="trilho" role="img" aria-label="${titulo} ${pct(valor)}, nível ${NIVEL[nivel]}">${faixas}<b class="ponteiro" style="left:${p(valor)}"></b></div>
    <div class="marcas" aria-hidden="true">${marcas}</div>
  </div>`;
}

function convite() {
  const fechadoEm = Number(localStorage.getItem("cc_convite_fechado") || 0);
  if (Date.now() - fechadoEm < 7 * 864e5) return "";
  const inst = window.instalacao;
  if (inst.ehIphone() && !inst.appInstalado()) {
    return `<div class="convite"><p>Instale na tela de início do iPhone para receber o aviso um dia antes de cada vencimento.</p>
      <div class="acoes"><button data-acao="ir-ajustes">Como instalar</button><button class="fraco" data-acao="fechar-convite">Agora não</button></div></div>`;
  }
  if (inst.pushSuportado() && Notification.permission === "default") {
    return `<div class="convite"><p>Ligue os avisos: um dia antes de cada vencimento, o celular avisa.</p>
      <div class="acoes"><button data-acao="ligar-push">Ligar avisos</button><button class="fraco" data-acao="fechar-convite">Agora não</button></div></div>`;
  }
  return "";
}

const GRUPOS = {
  conta: [["atrasado", "Atrasadas"], ["hoje", "Vencem hoje"], ["amanha", "Vencem amanhã"], ["aberto", "A pagar"], ["pago", "Pagas"], ["pulado", "Fora deste mês"]],
  receita: [["atrasado", "A confirmar"], ["hoje", "Caem hoje"], ["amanha", "Caem amanhã"], ["aberto", "A receber"], ["pago", "Recebidas"], ["pulado", "Fora deste mês"]],
};

function metaDe(l, hoje) {
  const partes = [];
  const receita = l.tipo === "receita";
  if (l.estado === "pago") {
    partes.push(`<span class="carimbo">${receita ? "RECEBIDO" : "PAGO"}</span>${ddmm(l.pago_em)}${l.pago_por ? ` ${esc(l.pago_por)}` : ""}`);
    if (Number(l.valor_pago) !== Number(l.valor)) partes.push(`previsto ${dinheiro(l.valor)}`);
  } else if (l.estado === "atrasado") {
    partes.push(`<span class="quando">${receita ? "era dia" : "venceu dia"} ${ddmm(l.vencimento)}</span>`);
  } else if (l.estado === "hoje") {
    partes.push(`<span class="quando">${receita ? "cai hoje" : "vence hoje"}</span>`);
  } else if (l.estado === "amanha") {
    partes.push(`<span class="quando">${receita ? "cai amanhã" : "vence amanhã"}</span>`);
  } else {
    partes.push(`dia ${l.vencimento.slice(8, 10)}`);
  }
  if (l.parcela) partes.push(`${l.parcela}/${l.parcelas}`);
  // Passivo é o normal; só o ativo ganha etiqueta.
  if (l.tipo === "conta" && l.classe === "ativo") partes.push('<span class="ativo-tag">ativo</span>');
  if (l.repeticao === "unica") partes.push("só este mês");
  return partes.join(" · ");
}

function linhaHTML(l, hoje) {
  const receita = l.tipo === "receita";
  const acao = l.estado === "pago" ? (receita ? "Desfazer recebimento de" : "Desfazer baixa de") : (receita ? "Marcar recebida:" : "Dar baixa em");
  const carimbar = l._carimbar ? " carimbando" : "";
  delete l._carimbar;
  return `<div class="linha ${l.tipo} ${l.estado}${carimbar}" data-id="${l.id}">
    <button type="button" class="marca" data-acao="alternar" aria-pressed="${l.estado === "pago"}" aria-label="${acao} ${esc(l.nome)}" ${l.estado === "pulado" ? "disabled" : ""}><span>${ICONE.check}</span></button>
    <button type="button" class="corpo" data-acao="abrir"><span class="nome">${esc(l.nome)}</span><span class="meta">${metaDe(l, hoje)}</span></button>
    <span class="valor">${dinheiro(l.efetivo)}</span>
  </div>`;
}

function desenharMes() {
  const d = estado.dados;
  if (!d) return;
  const r = d.resumo;
  const m = ym(d.mes);
  const atual = ym(d.hoje);
  const lista = d.lancamentos.filter((l) => l.tipo === estado.aba);
  const qtd = (t) => d.lancamentos.filter((l) => l.tipo === t && l.estado !== "pulado").length;
  const y = window.scrollY;

  const grupos = GRUPOS[estado.aba].map(([chave, titulo]) => {
    const itens = lista.filter((l) => l.estado === chave);
    if (!itens.length) return "";
    const soma = itens.reduce((s, l) => s + Number(l.efetivo), 0);
    return `<section class="grupo ${estado.aba} ${chave}"><h2 class="grupo-cab"><span>${titulo}</span><span class="soma">${itens.length} · ${dinheiro(soma)}</span></h2>
      <div class="pilha">${itens.map((l) => linhaHTML(l, d.hoje)).join("")}</div></section>`;
  }).join("");

  const vazio = estado.aba === "conta"
    ? `<div class="vazio"><strong>Nenhuma conta em ${nomeMes(m)}</strong>Lance as contas da casa uma vez; as que se repetem voltam sozinhas todo mês.<br><button class="btn" data-acao="nova">${ICONE.mais} Adicionar conta</button></div>`
    : `<div class="vazio"><strong>Nenhuma receita em ${nomeMes(m)}</strong>Lance o que entra no mês para ver quanto da renda está comprometido.<br><button class="btn" data-acao="nova">${ICONE.mais} Adicionar receita</button></div>`;

  const pagoPct = r.contas > 0 ? Math.round((r.pago / r.contas) * 100) : 0;
  const cartao = `<section class="cartao" aria-label="Resumo de ${nomeMesAno(m)}">
      <dl class="recibo">
        <div><dt>Renda</dt><i aria-hidden="true"></i><dd>${dinheiro(r.renda)}</dd></div>
        <div><dt>Contas</dt><i aria-hidden="true"></i><dd>${dinheiro(r.contas)}</dd></div>
        <div class="total ${r.sobra < 0 ? "negativo" : ""}"><dt>${r.sobra < 0 ? "Falta" : "Sobra"}</dt><i aria-hidden="true"></i><dd>${dinheiro(Math.abs(r.sobra))}</dd></div>
      </dl>
      ${r.comprometimento == null
        ? `<p class="sem-renda">Lance as receitas de ${nomeMes(m)} para ver o comprometimento e o investimento.</p>`
        : regua("comprometimento", r.comprometimento, r.nivel_comprometimento, d.ajustes) + regua("investimento", r.investimento, r.nivel_investimento, d.ajustes)}
    </section>`;

  $("#tela").innerHTML = `
    <header class="topo">
      <button type="button" class="seta" data-acao="mes-anterior" aria-label="Mês anterior">${ICONE.esq}</button>
      <div><span class="ano">${m.slice(0, 4)}</span><h1>${nomeMes(m)}</h1></div>
      <button type="button" class="seta" data-acao="mes-seguinte" aria-label="Próximo mês">${ICONE.dir}</button>
    </header>
    ${m !== atual ? `<button type="button" class="voltar-hoje" data-acao="mes-atual">Voltar para ${nomeMes(atual)}</button>` : ""}
    ${cartao}
    ${convite()}
    ${r.qtd_contas ? `<div class="progresso">
      <div class="linha-txt"><span>Pago <b>${dinheiro(r.pago)}</b></span><span>Falta <b>${dinheiro(r.falta)}</b></span></div>
      <div class="barra" role="img" aria-label="${pagoPct}% das contas pagas"><i style="--p:${pagoPct}%"></i></div></div>` : '<div style="height:16px"></div>'}
    <div class="segmento" role="tablist" aria-label="Contas ou receitas">
      <button type="button" role="tab" data-acao="aba" data-aba="conta" aria-selected="${estado.aba === "conta"}">Contas<b>${qtd("conta")}</b></button>
      <button type="button" role="tab" data-acao="aba" data-aba="receita" aria-selected="${estado.aba === "receita"}">Receitas<b>${qtd("receita")}</b></button>
    </div>
    ${grupos || vazio}
    <button type="button" class="fab" data-acao="nova">${ICONE.mais}<span>${estado.aba === "conta" ? "Conta" : "Receita"}</span></button>`;
  window.scrollTo(0, y);
}

function estadoAberto(l, hoje) {
  if (l.vencimento < hoje) return "atrasado";
  if (l.vencimento === hoje) return "hoje";
  if (l.vencimento === somarDias(hoje, 1)) return "amanha";
  return "aberto";
}

// Baixa em um toque, com carimbo e "Desfazer". A tela muda na hora; o banco confirma em seguida.
async function alternar(id) {
  const d = estado.dados;
  const l = d?.lancamentos.find((x) => x.id === id);
  if (!l || estado.ocupado.has(id) || l.estado === "pulado") return;
  estado.ocupado.add(id);
  const antes = { ...l };
  const pagar = l.estado !== "pago";
  if (pagar) Object.assign(l, { situacao: "pago", estado: "pago", pago_em: d.hoje, valor_pago: l.valor, efetivo: l.valor, pago_por: estado.nome, _carimbar: true });
  else Object.assign(l, { situacao: "aberto", estado: estadoAberto(l, d.hoje), pago_em: null, valor_pago: null, efetivo: l.valor, pago_por: null });
  desenharMes();
  try {
    if (pagar) await chamar("contacerta_baixar", { p_id: id });
    else await chamar("contacerta_desfazer", { p_id: id });
    const receita = l.tipo === "receita";
    if (pagar) toast(`${l.nome}: ${receita ? "recebida" : "paga"}.`, { rotulo: "Desfazer", fazer: () => alternar(id) });
    else toast(receita ? "Recebimento desfeito." : "Baixa desfeita.");
  } catch (e) {
    Object.assign(l, antes);
    desenharMes();
    toast(mensagemErro(e));
  } finally {
    estado.ocupado.delete(id);
    carregarMes(true);
  }
}

// ---------------- detalhe de um lançamento ----------------
function abrirDetalhe(id) {
  const d = estado.dados;
  const l = d.lancamentos.find((x) => x.id === id);
  if (!l) return;
  const receita = l.tipo === "receita";
  const recorrente = l.repeticao !== "unica";
  const mesNome = nomeMes(ym(d.mes));
  const repeticao = l.repeticao === "mensal" ? "Todo mês" : l.repeticao === "parcelada" ? `Parcela ${l.parcela} de ${l.parcelas}` : "Só este mês";
  const sub = [dinheiro(l.valor), `${receita ? "cai" : "vence"} ${ddmm(l.vencimento)}`, repeticao].concat(receita ? [] : [l.classe === "ativo" ? "Ativo" : "Passivo"]).join(" · ");

  let baixa;
  if (l.estado === "pago") {
    baixa = `<div class="pago-info"><span class="carimbo grande" aria-hidden="true">${receita ? "RECEBIDO" : "PAGO"}</span>
        <span>${dinheiro(l.valor_pago)} em ${ddmm(l.pago_em)}${l.pago_por ? `, por ${esc(l.pago_por)}` : ""}</span></div>
      <button type="button" class="btn contorno largo" data-acao="desfazer-detalhe">${receita ? "Desfazer recebimento" : "Desfazer baixa"}</button>`;
  } else if (l.estado === "pulado") {
    baixa = `<p class="desc">Tirada de ${mesNome}. Nos outros meses ela continua.</p>
      <button type="button" class="btn claro largo" data-acao="desfazer-detalhe">Voltar para ${mesNome}</button>`;
  } else {
    baixa = `<button type="button" class="btn largo" data-acao="baixar-detalhe">${receita ? "Marcar como recebida hoje" : "Dar baixa hoje"}</button>
      <details class="mais"><summary>${receita ? "Recebi outro valor ou em outra data" : "Paguei outro valor ou em outra data"}</summary>
        <div class="dupla">
          <label class="campo"><span>Valor ${receita ? "recebido" : "pago"}</span><input id="baixa-valor" inputmode="decimal" value="${valorCampo(l.valor)}"></label>
          <label class="campo"><span>Data</span><input id="baixa-data" type="date" value="${d.hoje}" max="${somarDias(d.hoje, 60)}"></label>
        </div>
        <button type="button" class="btn claro largo" data-acao="baixar-outro">Confirmar</button>
      </details>`;
  }

  const editar = `<form id="form-editar" novalidate>
      <label class="campo"><span>Nome</span><input name="nome" maxlength="60" value="${esc(l.nome)}" required></label>
      <div class="dupla">
        <label class="campo"><span>Valor previsto</span><input name="valor" inputmode="decimal" value="${valorCampo(l.valor)}" required></label>
        <label class="campo"><span>Dia do ${receita ? "recebimento" : "vencimento"}</span><input name="dia" inputmode="numeric" maxlength="2" value="${l.dia}" required></label>
      </div>
      ${receita ? "" : `<div class="campo"><span>Classificação</span><div class="escolha">
        <label><input type="radio" name="classe" value="passivo" ${l.classe !== "ativo" ? "checked" : ""}><span>Passivo</span></label>
        <label><input type="radio" name="classe" value="ativo" ${l.classe === "ativo" ? "checked" : ""}><span>Ativo</span></label></div></div>`}
      ${recorrente ? `<div class="campo"><span>Vale para</span><div class="escolha">
        <label><input type="radio" name="escopo" value="este" checked><span>Só ${mesNome}</span></label>
        <label><input type="radio" name="escopo" value="proximos"><span>${mesNome[0].toUpperCase() + mesNome.slice(1)} e próximos</span></label></div>
        <span class="dica">Os meses anteriores ficam como estão.</span></div>` : ""}
      <p class="erro-form" id="erro-editar"></p>
      <button class="btn contorno largo" type="submit">Salvar alterações</button>
    </form>`;

  const podeExcluirEste = l.estado !== "pago" && l.estado !== "pulado";
  const excluir = recorrente
    ? `<div class="excluir-opcoes">
        ${podeExcluirEste ? `<button type="button" class="btn contorno largo" data-acao="excluir" data-escopo="este">Tirar só de ${mesNome}</button>` : ""}
        <button type="button" class="btn perigo largo" data-acao="excluir" data-escopo="proximos">${l.estado === "pago" ? `Parar de repetir depois de ${mesNome}` : `Excluir de ${mesNome} em diante`}</button>
        <span class="dica" style="font-size:13px;color:var(--tinta-2)">O que já foi pago continua no histórico.</span></div>`
    : (l.estado === "pago"
      ? '<p class="desc">Desfaça a baixa para poder excluir.</p>'
      : `<div class="excluir-opcoes"><button type="button" class="btn perigo largo" data-acao="excluir" data-escopo="este">Excluir ${receita ? "receita" : "conta"}</button></div>`);

  const folha = abrirFolha(l.nome, sub, `
    <div class="secao" style="border-top:0;padding-top:0">${baixa}</div>
    <div class="secao"><h3>Editar</h3>${editar}</div>
    <div class="secao"><h3>Excluir</h3>${excluir}</div>`);
  folha.dataset.id = id;
  folha.querySelector("#form-editar").addEventListener("submit", (e) => { e.preventDefault(); salvarEdicao(id, e.target); });
}

async function salvarEdicao(id, form) {
  const erro = $("#erro-editar");
  const valor = lerValor(form.valor.value);
  const dia = Number(form.dia.value);
  if (!form.nome.value.trim()) return (erro.textContent = "Dê um nome.");
  if (valor == null || Number.isNaN(valor)) return (erro.textContent = "Valor inválido. Exemplo: 1.250,00");
  if (!Number.isInteger(dia) || dia < 1 || dia > 31) return (erro.textContent = "O dia vai de 1 a 31.");
  const escopo = form.escopo ? form.escopo.value : "este";
  const botao = form.querySelector("button[type=submit]");
  botao.disabled = true;
  try {
    await chamar("contacerta_editar", { p_id: id, p: { nome: form.nome.value.trim(), valor, dia, classe: form.classe ? form.classe.value : null }, p_escopo: escopo });
    fecharFolha();
    toast(escopo === "proximos" ? "Alterado deste mês em diante." : "Alterado.");
    await carregarMes(true);
  } catch (e) {
    erro.textContent = mensagemErro(e);
    botao.disabled = false;
  }
}

async function acaoDetalhe(fn, sucesso) {
  try {
    await fn();
    fecharFolha();
    if (sucesso) toast(sucesso);
    await carregarMes(true);
  } catch (e) {
    toast(mensagemErro(e));
  }
}

// ---------------- nova conta ou receita ----------------
function abrirNova() {
  const tipo = estado.aba;
  const m = estado.mes;
  const folha = abrirFolha(tipo === "conta" ? "Nova conta" : "Nova receita", `Começa em ${nomeMesAno(m)}`, `
    <form id="form-nova" novalidate>
      <div class="campo"><div class="escolha">
        <label><input type="radio" name="tipo" value="conta" ${tipo === "conta" ? "checked" : ""}><span>Conta</span></label>
        <label><input type="radio" name="tipo" value="receita" ${tipo === "receita" ? "checked" : ""}><span>Receita</span></label></div></div>
      <label class="campo"><span>Nome</span><input name="nome" maxlength="60" placeholder="${tipo === "conta" ? "Ex.: Luz, Cartão Nubank" : "Ex.: Salário, Cliente X"}" required></label>
      <div class="dupla">
        <label class="campo"><span>Valor</span><input name="valor" inputmode="decimal" placeholder="0,00" required></label>
        <label class="campo"><span data-rot-dia>Dia do ${tipo === "conta" ? "vencimento" : "recebimento"}</span><input name="dia" inputmode="numeric" maxlength="2" placeholder="10" required></label>
      </div>
      <div class="campo" data-so-conta ${tipo === "conta" ? "" : "hidden"}><span>Classificação</span><div class="escolha">
        <label><input type="radio" name="classe" value="passivo" checked><span>Passivo</span></label>
        <label><input type="radio" name="classe" value="ativo"><span>Ativo</span></label></div>
        <span class="dica"><b>Ativo</b>: o dinheiro continua de vocês ou rende (guardar, investir, previdência). <b>Passivo</b>: sai e não volta (contas da casa, cartão, parcelas).</span></div>
      <div class="campo"><span>Repete</span><div class="escolha">
        <label><input type="radio" name="repeticao" value="mensal" checked><span>Todo mês</span></label>
        <label><input type="radio" name="repeticao" value="parcelada"><span>Parcelado</span></label>
        <label><input type="radio" name="repeticao" value="unica"><span>Só uma vez</span></label></div></div>
      <div class="dupla" data-parcelas hidden>
        <label class="campo"><span>Total de parcelas</span><input name="parcelas" inputmode="numeric" maxlength="3" placeholder="10"></label>
        <label class="campo"><span>Parcela de ${nomeMes(m)}</span><input name="parcela_atual" inputmode="numeric" maxlength="3" value="1"></label>
      </div>
      <p class="erro-form" id="erro-nova"></p>
      <button class="btn largo" type="submit">Adicionar</button>
    </form>`);
  const form = folha.querySelector("#form-nova");
  const ajustar = () => {
    const conta = form.tipo.value === "conta";
    folha.querySelector("[data-so-conta]").hidden = !conta;
    folha.querySelector("[data-rot-dia]").textContent = conta ? "Dia do vencimento" : "Dia do recebimento";
    folha.querySelector("#folha-titulo").textContent = conta ? "Nova conta" : "Nova receita";
    folha.querySelector("[data-parcelas]").hidden = form.repeticao.value !== "parcelada";
  };
  form.addEventListener("change", ajustar);
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const erro = $("#erro-nova");
    const valor = lerValor(form.valor.value);
    const dia = Number(form.dia.value);
    const rep = form.repeticao.value;
    if (!form.nome.value.trim()) return (erro.textContent = "Dê um nome.");
    if (valor == null || Number.isNaN(valor)) return (erro.textContent = "Valor inválido. Exemplo: 1.250,00");
    if (!Number.isInteger(dia) || dia < 1 || dia > 31) return (erro.textContent = "O dia vai de 1 a 31.");
    const p = { tipo: form.tipo.value, nome: form.nome.value.trim(), valor, dia, repeticao: rep, mes: `${m}-01` };
    if (p.tipo === "conta") p.classe = form.classe.value;
    if (rep === "parcelada") {
      p.parcelas = Number(form.parcelas.value);
      p.parcela_atual = Number(form.parcela_atual.value || 1);
      if (!Number.isInteger(p.parcelas) || p.parcelas < 2) return (erro.textContent = "Informe o total de parcelas (2 ou mais).");
      if (!Number.isInteger(p.parcela_atual) || p.parcela_atual < 1 || p.parcela_atual > p.parcelas) return (erro.textContent = `A parcela de ${nomeMes(m)} vai de 1 a ${p.parcelas}.`);
    }
    const botao = form.querySelector("button[type=submit]");
    botao.disabled = true;
    try {
      await chamar("contacerta_criar", { p });
      estado.aba = p.tipo;
      fecharFolha();
      toast(`${p.tipo === "conta" ? "Conta adicionada" : "Receita adicionada"}${rep === "mensal" ? ". Volta sozinha todo mês." : "."}`);
      await carregarMes(true);
    } catch (err) {
      erro.textContent = mensagemErro(err);
      botao.disabled = false;
    }
  });
}

function abrirExcluir(id, escopo) {
  const l = estado.dados.lancamentos.find((x) => x.id === id);
  if (!l) return;
  const mesNome = nomeMes(ym(estado.dados.mes));
  const unica = l.repeticao === "unica";
  const texto = unica
    ? `Excluir ${l.nome}?`
    : escopo === "este"
      ? `Tirar ${l.nome} só de ${mesNome}? Nos outros meses ela continua.`
      : l.estado === "pago"
        ? `${l.nome} para de aparecer depois de ${mesNome}. ${mesNome[0].toUpperCase() + mesNome.slice(1)} e o que já foi pago ficam no histórico.`
        : `${l.nome} sai de ${mesNome} em diante. O que já foi pago fica no histórico.`;
  if (!confirm(texto)) return;
  acaoDetalhe(() => chamar("contacerta_excluir", { p_id: id, p_escopo: escopo }),
    unica ? "Excluída." : escopo === "este" ? `Tirada de ${mesNome}.` : "Não repete mais.");
}

// ---------------- histórico ----------------
async function telaHistorico() {
  marcarAba("historico");
  $("#tela").innerHTML = `<h1 class="titulo-tela">Histórico</h1><p class="sub">Como cada mês fechou. Toque num mês para abrir.</p>${esqueleto()}`;
  let h;
  try {
    h = await chamar("contacerta_historico");
  } catch (e) {
    $("#tela").innerHTML = `<h1 class="titulo-tela">Histórico</h1><div class="falha"><p>${esc(mensagemErro(e))}</p><button class="btn" data-acao="recarregar-historico">Tentar de novo</button></div>`;
    return;
  }
  if (!location.hash.startsWith("#/historico")) return;
  const meses = h.meses;
  const comRenda = meses.filter((x) => x.comprometimento != null);
  const media = (k) => comRenda.length ? comRenda.reduce((s, x) => s + Number(x[k]), 0) / comRenda.length : null;
  const a = h.ajustes;
  const nivelComp = (v) => v <= a.comprometimento_bom ? "bom" : v <= a.comprometimento_medio ? "medio" : "ruim";
  const nivelInv = (v) => v >= a.investimento_bom ? "bom" : v >= a.investimento_medio ? "medio" : "ruim";
  const mc = media("comprometimento");
  const mi = media("investimento");

  const resumoMedia = comRenda.length ? `<div class="media">
      <div class="cartao"><span class="rot">Comprometimento médio</span><div class="valor-grande">${pct(mc)}</div><span class="nivel ${nivelComp(mc)}">${NIVEL[nivelComp(mc)]}</span></div>
      <div class="cartao"><span class="rot">Investimento médio</span><div class="valor-grande">${pct(mi)}</div><span class="nivel ${nivelInv(mi)}">${NIVEL[nivelInv(mi)]}</span></div>
    </div>` : "";

  const linhas = meses.map((x) => {
    const m = ym(x.mes);
    const niveis = x.comprometimento == null
      ? "<span>Sem receita lançada</span>"
      : `<span>Comprometimento <span class="nivel ${x.nivel_comprometimento}">${pct(x.comprometimento)} ${NIVEL[x.nivel_comprometimento]}</span></span>
         <span>Investimento <span class="nivel ${x.nivel_investimento}">${pct(x.investimento)} ${NIVEL[x.nivel_investimento]}</span></span>`;
    return `<a class="mes-linha" href="#/mes/${m}">
      <div class="mes-cab"><strong>${nomeMesAno(m)}</strong><span class="sobra ${x.sobra < 0 ? "negativo" : ""}">sobra ${dinheiro(x.sobra)}</span></div>
      <div class="mes-niveis">${niveis}</div>
      <div class="mes-rodape">${x.qtd_pagas} de ${x.qtd_contas} pagas · renda ${dinheiro(x.renda)} · contas ${dinheiro(x.contas)}</div>
    </a>`;
  }).join("");

  $("#tela").innerHTML = `<h1 class="titulo-tela">Histórico</h1>
    <p class="sub">Como cada mês fechou. Toque num mês para abrir.</p>
    ${resumoMedia}
    ${meses.length ? `<div class="pilha">${linhas}</div>` : '<div class="vazio"><strong>Ainda sem meses</strong>Os meses aparecem aqui conforme as contas forem lançadas.</div>'}`;
}

// ---------------- ajustes ----------------
async function estadoPush() {
  const inst = window.instalacao;
  if (!inst.pushSuportado()) return inst.ehIphone() && !inst.appInstalado() ? "instalar" : "sem-suporte";
  if (Notification.permission === "denied") return "bloqueado";
  const reg = await navigator.serviceWorker.getRegistration();
  const inscricao = reg && (await reg.pushManager.getSubscription());
  return inscricao && Notification.permission === "granted" ? "ligado" : "desligado";
}

async function blocoAvisos() {
  const s = await estadoPush();
  const corpo = {
    instalar: `<p class="desc">No iPhone, o aviso só funciona com o app instalado na tela de início. Veja o passo a passo logo abaixo e depois volte aqui pelo ícone.</p>`,
    "sem-suporte": '<p class="desc">Este navegador não recebe avisos. No iPhone, use o app instalado pela tela de início.</p>',
    bloqueado: '<p class="desc">Os avisos estão bloqueados neste aparelho. No iPhone: Ajustes do celular &gt; Notificações &gt; Conta Certa &gt; Permitir Notificações.</p>',
    desligado: `<div class="status-push">Desligados neste aparelho</div>
      <p class="desc">Um dia antes de cada vencimento, às 9h, o celular avisa quais contas vencem. Conta lançada depois das 9h com vencimento no dia seguinte é avisada às 19h.</p>
      <button type="button" class="btn largo" data-acao="ligar-push">Ligar avisos neste aparelho</button>`,
    ligado: `<div class="status-push ligado">Ligados neste aparelho</div>
      <p class="desc">Aviso às 9h do dia anterior ao vencimento (e às 19h para conta lançada depois das 9h).</p>
      <div class="botoes dois"><button type="button" class="btn claro" data-acao="testar-push">Mandar teste</button>
      <button type="button" class="btn contorno" data-acao="desligar-push">Desligar</button></div>`,
  }[s];
  return `<section class="cartao bloco" id="bloco-avisos"><h2>Avisos de vencimento</h2>${corpo}</section>`;
}

async function telaAjustes() {
  marcarAba("ajustes");
  let a = estado.dados?.ajustes;
  if (!a) {
    try { a = (await chamar("contacerta_historico")).ajustes; } catch { a = { comprometimento_bom: 70, comprometimento_medio: 85, investimento_bom: 20, investimento_medio: 10 }; }
  }
  const avisos = await blocoAvisos();
  if (!location.hash.startsWith("#/ajustes")) return;
  $("#tela").innerHTML = `<h1 class="titulo-tela">Ajustes</h1><p class="sub">Você entrou como ${esc(estado.nome)}.</p>
    ${avisos}
    <section class="cartao bloco"><h2>Níveis</h2>
      <p class="desc">Comprometimento é quanto da renda do mês vai para passivos. Investimento é quanto vai para ativos. O padrão segue a regra 50/30/20: até 70% em passivos sobra espaço para investir 20%.</p>
      <form id="form-niveis" novalidate>
        <h3 class="sub-bloco">Comprometimento</h3>
        <div class="dupla">
          <label class="campo"><span>Bom até</span><span class="com-sufixo"><input name="comprometimento_bom" inputmode="decimal" value="${String(a.comprometimento_bom).replace(".", ",")}"><b>%</b></span></label>
          <label class="campo"><span>Médio até</span><span class="com-sufixo"><input name="comprometimento_medio" inputmode="decimal" value="${String(a.comprometimento_medio).replace(".", ",")}"><b>%</b></span></label>
        </div>
        <p class="dica-nivel">Acima de ${pct(a.comprometimento_medio)} é ruim.</p>
        <h3 class="sub-bloco">Investimento</h3>
        <div class="dupla">
          <label class="campo"><span>Bom a partir de</span><span class="com-sufixo"><input name="investimento_bom" inputmode="decimal" value="${String(a.investimento_bom).replace(".", ",")}"><b>%</b></span></label>
          <label class="campo"><span>Médio a partir de</span><span class="com-sufixo"><input name="investimento_medio" inputmode="decimal" value="${String(a.investimento_medio).replace(".", ",")}"><b>%</b></span></label>
        </div>
        <p class="dica-nivel">Abaixo de ${pct(a.investimento_medio)} é ruim.</p>
        <p class="erro-form" id="erro-niveis"></p>
        <button type="submit" class="btn contorno largo">Salvar níveis</button>
      </form></section>
    <section class="cartao bloco" id="instalar-app"><h2>Instalar no celular</h2>${window.instalacao.passosInstalar()}</section>
    <section class="cartao bloco"><h2>Cópia de segurança</h2>
      <p class="desc">Baixa todos os meses numa planilha (abre no Excel e no Google Planilhas).</p>
      <button type="button" class="btn contorno largo" data-acao="exportar">Baixar planilha</button></section>
    <section class="cartao bloco"><h2>Sua conta</h2>
      <form id="form-senha" novalidate>
        <label class="campo"><span>Nova senha</span><input name="senha" type="password" autocomplete="new-password" minlength="8"></label>
        <p class="erro-form" id="erro-senha"></p>
        <div class="botoes dois"><button type="submit" class="btn contorno">Trocar senha</button><button type="button" class="btn perigo" data-acao="sair">Sair</button></div>
      </form></section>`;

  $("#form-niveis").addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = e.target;
    const p = {};
    for (const k of ["comprometimento_bom", "comprometimento_medio", "investimento_bom", "investimento_medio"]) {
      const v = lerValor(f[k].value);
      if (v == null || Number.isNaN(v)) return ($("#erro-niveis").textContent = "Use só números. Exemplo: 70");
      p[k] = v;
    }
    try {
      const novo = await chamar("contacerta_salvar_ajustes", { p });
      if (estado.dados) estado.dados.ajustes = novo;
      estado.dados = null;
      toast("Níveis salvos.");
      telaAjustes();
    } catch (err) {
      $("#erro-niveis").textContent = mensagemErro(err);
    }
  });
  $("#form-senha").addEventListener("submit", async (e) => {
    e.preventDefault();
    const senha = e.target.senha.value;
    if (senha.length < 8) return ($("#erro-senha").textContent = "Use pelo menos 8 caracteres.");
    const { error } = await sb.auth.updateUser({ password: senha });
    if (error) return ($("#erro-senha").textContent = /different|same/i.test(error.message) ? "A nova senha precisa ser diferente da atual." : mensagemErro(error));
    e.target.reset();
    $("#erro-senha").textContent = "";
    toast("Senha trocada.");
  });
}

async function atualizarBlocoAvisos() {
  const bloco = $("#bloco-avisos");
  if (bloco) bloco.outerHTML = await blocoAvisos();
}

// ---------------- push ----------------
function base64ParaBytes(b64) {
  const s = atob(b64.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (b64.length % 4)) % 4));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
}
async function invocar(acao) {
  const { data, error } = await sb.functions.invoke("conta-certa", { body: { acao } });
  if (error) {
    let msg = error.message;
    try { msg = (await error.context.json()).erro || msg; } catch {}
    throw new Error(msg);
  }
  return data;
}
async function salvarInscricao(inscricao) {
  const j = inscricao.toJSON();
  await chamar("contacerta_salvar_push", { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth });
}

async function ligarPush() {
  const inst = window.instalacao;
  if (!inst.pushSuportado()) {
    location.hash = "#/ajustes";
    return toast(inst.ehIphone() ? "Primeiro instale o app na tela de início." : "Este navegador não recebe avisos.");
  }
  try {
    const permissao = await Notification.requestPermission();
    if (permissao !== "granted") {
      toast("Sem permissão, o celular não mostra os avisos.");
      return atualizarBlocoAvisos();
    }
    const { chave } = await invocar("chave");
    const reg = await navigator.serviceWorker.ready;
    let inscricao = await reg.pushManager.getSubscription();
    if (!inscricao) inscricao = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64ParaBytes(chave) });
    await salvarInscricao(inscricao);
    localStorage.setItem("cc_convite_fechado", String(Date.now()));
    toast("Avisos ligados neste aparelho.");
  } catch (e) {
    toast(mensagemErro(e));
  }
  atualizarBlocoAvisos();
  if (estado.dados && $(".convite")) desenharMes();
}

async function desligarPush() {
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    const inscricao = reg && (await reg.pushManager.getSubscription());
    if (inscricao) {
      await chamar("contacerta_remover_push", { p_endpoint: inscricao.endpoint }).catch(() => {});
      await inscricao.unsubscribe();
    }
    toast("Avisos desligados neste aparelho.");
  } catch (e) {
    toast(mensagemErro(e));
  }
  atualizarBlocoAvisos();
}

async function testarPush() {
  try {
    const r = await invocar("teste");
    toast(r.enviados ? "Teste enviado. Deve chegar em segundos." : (r.erros?.[0] || "Nenhum aparelho recebeu."));
  } catch (e) {
    toast(mensagemErro(e));
  }
}

// A cada abertura, regrava a inscrição deste aparelho (a do iPhone pode envelhecer sem avisar).
async function renovarPush() {
  try {
    if (!window.instalacao.pushSuportado() || Notification.permission !== "granted") return;
    const reg = await navigator.serviceWorker.ready;
    const inscricao = await reg.pushManager.getSubscription();
    if (inscricao) await salvarInscricao(inscricao);
  } catch {}
}

// ---------------- planilha ----------------
async function exportar() {
  try {
    const linhas = await chamar("contacerta_exportar");
    const cab = ["Mês", "Tipo", "Nome", "Classificação", "Repetição", "Parcela", "Vencimento", "Valor previsto", "Situação", "Pago em", "Valor pago", "Quem deu baixa"];
    const num = (v) => (v == null ? "" : String(v).replace(".", ","));
    const data = (v) => (v ? `${v.slice(8, 10)}/${v.slice(5, 7)}/${v.slice(0, 4)}` : "");
    const rep = { mensal: "Todo mês", parcelada: "Parcelado", unica: "Só uma vez" };
    const sit = { aberto: "Em aberto", pago: "Pago", pulado: "Fora do mês" };
    const campo = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const corpo = linhas.map((l) => [l.mes, l.tipo === "conta" ? "Conta" : "Receita", l.nome, l.classe || "", rep[l.repeticao], l.parcela || "", data(l.vencimento), num(l.valor), sit[l.situacao], data(l.pago_em), num(l.valor_pago), l.pago_por || ""]);
    const csv = "\ufeff" + [cab, ...corpo].map((r) => r.map(campo).join(";")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `conta-certa-${hojeSP()}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  } catch (e) {
    toast(mensagemErro(e));
  }
}

// ---------------- cliques ----------------
document.addEventListener("click", async (e) => {
  const alvo = e.target.closest("[data-acao]");
  if (!alvo) return;
  const acao = alvo.dataset.acao;
  const id = alvo.closest("[data-id]")?.dataset.id;
  const idFolha = alvo.closest(".folha")?.dataset.id;
  switch (acao) {
    case "mes-anterior": location.hash = `#/mes/${somarMes(estado.mes, -1)}`; break;
    case "mes-seguinte": location.hash = `#/mes/${somarMes(estado.mes, 1)}`; break;
    case "mes-atual": location.hash = `#/mes/${ym(estado.dados.hoje)}`; break;
    case "aba": estado.aba = alvo.dataset.aba; desenharMes(); break;
    case "alternar": alternar(id); break;
    case "abrir": abrirDetalhe(id); break;
    case "nova": abrirNova(); break;
    case "fechar-folha": fecharFolha(); break;
    case "baixar-detalhe":
      acaoDetalhe(() => chamar("contacerta_baixar", { p_id: idFolha }), "Baixa feita."); break;
    case "baixar-outro": {
      const valor = lerValor($("#baixa-valor").value);
      const dataPg = $("#baixa-data").value;
      if (valor == null || Number.isNaN(valor)) return toast("Valor inválido. Exemplo: 1.250,00");
      if (!dataPg) return toast("Escolha a data.");
      acaoDetalhe(() => chamar("contacerta_baixar", { p_id: idFolha, p_pago_em: dataPg, p_valor: valor }), "Baixa feita.");
      break;
    }
    case "desfazer-detalhe": acaoDetalhe(() => chamar("contacerta_desfazer", { p_id: idFolha }), "Desfeito."); break;
    case "excluir": abrirExcluir(idFolha, alvo.dataset.escopo); break;
    case "fechar-convite": localStorage.setItem("cc_convite_fechado", String(Date.now())); desenharMes(); break;
    case "ir-ajustes": location.hash = "#/ajustes"; setTimeout(() => $("#instalar-app")?.scrollIntoView({ behavior: "smooth" }), 300); break;
    case "ligar-push": ligarPush(); break;
    case "desligar-push": desligarPush(); break;
    case "testar-push": testarPush(); break;
    case "instalar": await window.instalacao.instalarApp(); if (location.hash.startsWith("#/ajustes")) telaAjustes(); break;
    case "exportar": exportar(); break;
    case "sair": await sb.auth.signOut(); estado.dados = null; telaEntrar(); break;
    case "recarregar": location.reload(); break;
    case "recarregar-mes": telaMes(); break;
    case "recarregar-historico": telaHistorico(); break;
  }
});
document.addEventListener("instalacao-mudou", () => { if (location.hash.startsWith("#/ajustes")) telaAjustes(); });

sb.auth.onAuthStateChange((evento) => {
  if (evento === "SIGNED_OUT" && $("#tela")) telaEntrar();
});

iniciar();
