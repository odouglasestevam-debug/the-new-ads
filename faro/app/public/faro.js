import { TIPO, BIT, icone, criarMapa } from "/mapa.js";
import { GLIFO } from "/icones.js";
const $ = (s, r = document) => r.querySelector(s), todos = (s, r = document) => r.querySelectorAll(s);
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const GRUPOS = [
  ["Descobertas", ["missao_secundaria", "tarefa", "desbloqueio", "operacao", "segredo", "evento", "casa", "veiculo_raro"]],
  ["Para coletar", ["tesouro", "arma", "cofre", "saque", "carta", "colecionavel"]],
  ["Cidade", ["comercio", "atividade", "manobra", "crime", "lugar"]],
];
const est = { itens: [], cfg: {}, sel: null, atual: null, aberta: null, areas: null, area: null, naArea: (t, n) => !est.area || dentroDe(est.area).some((z) => est.cfg.regioes[z][NIVEL[t]] === n) };
const NIVEL = { bairro: 0, area: 0, cidade: 1, condado: 2 };   // posição de cada um em regioes: [bairro, cidade, condado]
const guarda = {
  ler(k, p) { try { return JSON.parse(localStorage.getItem("faro." + k)) ?? p; } catch { return p; } },
  por(k, v) { try { localStorage.setItem("faro." + k, JSON.stringify(v)); } catch { /* sem armazenamento, segue */ } },
  limpar() { try { for (const k of Object.keys(localStorage)) if (k.startsWith("faro.")) localStorage.removeItem(k); } catch { /* sem armazenamento, segue */ } },
};
const ligados = new Set(guarda.ler("filtros", Object.keys(TIPO).filter((k) => TIPO[k][4])));
// tipo novo no app: quem já tinha escolhido os filtros também passa a ver, uma vez; depois vale a escolha da pessoa
const conhecidos = guarda.ler("tipos", Object.keys(TIPO).filter((k) => k !== "operacao"));
for (const k of Object.keys(TIPO)) if (TIPO[k][4] && !conhecidos.includes(k)) ligados.add(k);
guarda.por("tipos", Object.keys(TIPO)); guarda.por("filtros", [...ligados]);
let verFeitos = guarda.ler("feitos", false), verFuturo = guarda.ler("futuro", true), verTrancado = guarda.ler("trancado", true), verAcabou = guarda.ler("acabou", false), mapa = null;
const agora = guarda.ler("agora", { quem: null, hora: null });   // com quem e em que hora ele está jogando

async function api(rota, corpo) {
  let r;
  try { r = await fetch("/api/" + rota, corpo ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(corpo) } : {}); }
  catch { avisar("Sem conexão. Confira a internet e tente de novo."); throw new Error("rede"); }
  const d = await r.json().catch(() => ({}));
  if (r.status === 401 && rota !== "entrar") { entrada(); throw new Error("sessao"); }
  return { ok: r.ok, status: r.status, ...d };
}
let tAviso;
function avisar(t) { const a = $("#aviso"); a.textContent = t; a.classList.add("on"); clearTimeout(tAviso); tAviso = setTimeout(() => a.classList.remove("on"), 3200); }

/* ---------- folha do ponto ---------- */
const SELO = { cruzada: "Confere em mais de uma fonte", unica: "Vem de uma fonte só", conflito: "As fontes discordam", jogo: "Conferido no jogo" };
const simb = (n) => `<svg class="simb" viewBox="0 0 256 256" aria-hidden="true"><path d="${GLIFO[n]}"/></svg>`;
const doBit = (b) => [b & BIT.jason ? "Só com Jason" : b & BIT.lucia ? "Só com Lucia" : "", b & BIT.noite ? "À noite" : b & BIT.dia ? "De dia" : "", b & BIT.falta ? "Falta missão antes" : ""].filter(Boolean).join(" · ");

function abrirFolha(html, nova) {
  const f = $("#folha"), estava = !f.hidden;
  f.innerHTML = `<button class="fechar" type="button" aria-label="Fechar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>${html}`;
  f.hidden = false; $("#pilula").hidden = true; f.classList.toggle("sobe", nova && !estava); $(".fechar", f).onclick = fechar;
  if (nova) { f.scrollTop = 0; f.focus({ preventScroll: true }); }
  return f;
}
function fechar() { $("#folha").hidden = true; est.sel = null; mapa?.pintar(); pilula(); }

async function abrir(id, ponto) {
  const r = await api("item?id=" + id);
  if (!r.ok) return avisar("Não tenho nada sobre este ponto.");
  if (ponto && !$("#tela").hidden) ir("mapa");
  ficha(r, { nova: true }); if (ponto) mapa.centrar(ponto, 4, $("#folha"));
}

/** O que precisa estar feito antes. Vem acima das dicas: é a primeira coisa que ele tem de saber. */
function blocoAntes(r) {
  const a = r.antes; if (!a) return "";
  const linha = (attr, feito, txt, sub, trava, ir, oculto) => `<li><button type="button" ${attr} aria-pressed="${feito}" ${trava ? "disabled" : ""}><i>${feito ? simb("feito") : ""}</i><span>${esc(txt)}${sub ? `<small>${esc(sub)}</small>` : ""}</span></button>${ir ? `<button class="como" type="button" data-como="${ir}">Como fazer</button>` : oculto ? `<button class="como" type="button" data-ver>Dizer qual é</button>` : ""}</li>`;
  const ms = a.missoes.map((m) => linha(`data-missao="${m.id}"`, m.feito, m.nome || (m.oculto ? "Uma missão da história deste capítulo" : "Uma missão mais para a frente"), m.nome ? (m.tipo === "historia" ? "Missão da história" : "Missão secundária") : "", !m.nome && !m.oculto, m.nome && !m.feito && m.tipo !== "historia" ? m.id : "", m.oculto));
  const os = a.outros.map((x) => linha(`data-chave="${x.chave}"`, x.feito, x.texto || (x.oculto ? "Outra descoberta antes desta" : "Algo mais para a frente"), "", !x.texto && !x.oculto, "", x.oculto));
  const corpo = `<ul>${ms.join("")}${os.join("")}</ul>`;
  if (!a.falta) return `<details class="antes ok"><summary>${simb("feito")}Pré-requisitos cumpridos</summary>${corpo}</details>`;
  return `<section class="antes"><h3>${simb("cadeado")}Antes de ir</h3><p>${a.linha ? `Precisa terminar as missões de ${esc(a.linha)}.` : "Sem isto, o ponto pode não funcionar."} ${a.missoes.length > 1 ? "Toque na última que você já fez: as que vêm antes dela entram junto." : "Toque no que você já fez."}</p>${corpo}</section>`;
}
async function atualizarMapa() { const m = await api("mapa"); if (m.ok) { est.itens = m.itens; mapa?.pintar(); } }

/** Quem, quando e o que as fontes não confirmam. Sem isso ele vai ao ponto à toa. */
function condicoes(r) {
  const c = r.condicao, sim = [], nao = [];
  if (c) {
    c.quem && c.quem !== "conflito" ? sim.push([["jason", "lucia"].includes(c.quem) ? "pessoa" : "pessoas", c.quem_texto]) : nao.push(c.quem ? c.quem_texto : "o personagem");
    c.quando ? sim.push([c.periodo === "noite" ? "lua" : c.periodo === "dia" ? "sol" : "relogio", c.quando_texto]) : nao.push("o horário");
  }
  if (!r.antes && r.antes_texto) nao.push("se precisa de missão antes");
  return { sei: sim.length ? `<ul class="cond">${sim.map(([g, t]) => `<li>${simb(g)}${esc(t)}</li>`).join("")}</ul>` : "", nsei: nao.length ? `As fontes não confirmam ${nao.length > 1 ? `${nao.slice(0, -1).join(", ")} nem ${nao.at(-1)}` : nao[0]}.` : "" };
}
const FORA = { comece: "Este ponto é de uma parte mais adiantada de algo que você ainda não começou. Comece por aqui:", depois: "Este ponto é de uma etapa mais adiante. O que falta agora:", passou: "Você já passou por este ponto. O que falta agora:" };

/** A caixa da etapa: o que fazer agora, o que saber junto, e só as ajudas que ele abriu. */
function passo(r, acesa) {
  const a = r.atividade, e = a.atual, conta = a.total > 1 ? `Etapa ${a.etapa} de ${a.total}` : a.etapa > 1 ? `Etapa ${a.etapa}` : "O que fazer";
  const onde = [r.detalhe, r.lugar].filter(Boolean);
  return `<section class="passo">
    <header><span>${conta}</span>${e.mapa && mapa ? `<button type="button" data-ver-mapa>${simb("pino")}Mostrar no mapa</button>` : ""}</header>
    ${a.total > 1 ? `<div class="trilha" aria-hidden="true">${Array.from({ length: a.total }, (_, n) => `<i class="${n + 1 < a.etapa ? "foi" : n + 1 === a.etapa ? "agora" : ""}"></i>`).join("")}</div>` : ""}
    ${e.bloqueada ? `<p class="faca">Esta etapa depende de algo mais para a frente na história.</p><p>Volte aqui quando avançar de capítulo. O que você já fez fica guardado.</p>` : `<p class="faca">${esc(e.acao)}</p>`}
    ${onde.map((t) => `<p class="onde-e">${esc(t)}</p>`).join("")}
    ${e.avisos.length ? `<ul class="junto">${e.avisos.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>` : ""}
    ${e.ajudas.length ? `<ol class="ajudas">${e.ajudas.map((t, n) => `<li class="${n === acesa ? "nova" : ""}">${esc(t)}</li>`).join("")}</ol>` : ""}
    ${e.pronto ? `<p class="certo">${simb("feito")}<span>Sinal de que deu certo: ${esc(e.pronto.replace(/^(?:O|A|Os|As|Um|Uma|Você|Cada|Aparece|Chega|Conta|Ele|Ela|Eles|Elas)\b/, (c) => c.toLowerCase()))}</span></p>` : ""}
  </section>`;
}
const passada = (e) => `<li><p>${e.bloqueada ? "Etapa que depende de algo mais para a frente na história." : esc(e.acao)}</p>${[...(e.avisos || []), ...(e.ajudas || [])].map((t) => `<small>${esc(t)}</small>`).join("")}</li>`;

function ficha(r, { nova = false, acesa = -1, ver = false } = {}) {
  const a = r.atividade, e = a?.atual || null, nome = a && a.tipo !== "receita" ? a.titulo || r.nome || r.rotulo : r.titulo || r.nome || a?.titulo || r.rotulo, ids = [nome, r.proprio].map((t) => (t || "").toLowerCase());
  const sub = [r.proprio, nome === r.rotulo ? "" : r.rotulo, r.regiao || (r.tipo === "missao_principal" ? "História" : "")].filter(Boolean).join(", "), parou = a && !a.fim && a.comecou, cond = condicoes(r), duvida = (t) => /^(Não sei de|As fontes discordam)/.test(t), firme = r.avisos.filter((t) => !duvida(t));
  est.sel = { id: r.id, ponto: r.ponto, tipo: r.tipo, alvos: comTipo(e?.mapa?.length ? e.mapa : r.ponto ? [r.ponto] : [], r.tipo) };
  // o que as fontes deixam em aberto fica depois dos botões: avisa sem empurrar a ação para baixo
  const limites = a?.fim ? [a.falta].filter(Boolean) : [a?.falta || (a?.completude === "curta" ? "As fontes só trazem uma descrição curta deste ponto." : ""), cond.nsei, ...r.avisos.filter(duvida)].filter(Boolean);
  const f = abrirFolha(`<h2>${esc(nome)}</h2><p class="onde">${esc(sub)}</p>
    ${cond.sei}
    ${firme.length ? `<ul class="avisos">${firme.map((t) => `<li class="${/^(Pode fechar|Só existia|Deixou de)/.test(t) ? "fecha" : ""}">${esc(t)}</li>`).join("")}</ul>` : ""}
    ${blocoAntes(r)}
    ${a?.presa ? `<p class="presa">Quando isso estiver feito, digo o que fazer aqui.</p><button class="acao calma" type="button" data-f="abrir">Ver a etapa mesmo assim</button>` : ""}
    ${a?.fora ? `<p class="fora">${FORA[a.fora]}</p>` : ""}
    ${e ? passo(r, acesa) : ""}
    ${a?.fim ? `<section class="passo fim"><header><span>${simb("feito")}Concluída</span></header>${a.desfecho ? `<p>${esc(a.desfecho)}</p>` : `<p>As fontes não dizem o que se ganha aqui.</p>`}${r.nome && !ids.includes(r.nome.toLowerCase()) ? `<p class="onde-e">Nas fontes aparece como ${esc(r.nome)}.</p>` : ""}</section>` : ""}
    ${!a ? `<p class="so-nome">${esc(r.detalhe || "As fontes só trazem o nome e a posição deste lugar.")}</p>` : ""}
    ${e && !e.bloqueada ? `<button class="acao" type="button" data-f="concluir">Concluí essa etapa</button><div class="par">${e.mais ? `<button class="acao calma" type="button" data-f="dica">Preciso de mais uma dica</button>` : ""}<button class="acao calma ${e.mais ? "" : "larga"}" type="button" data-nada aria-expanded="false">Estou aqui, mas nada aconteceu</button></div><div data-resposta></div>` : ""}
    ${a?.solucao && a.toda ? `<section class="toda"><h3>Solução completa</h3><ol>${a.toda.map(passada).join("")}</ol>${a.desfecho && !a.fim ? `<p>${esc(a.desfecho)}</p>` : ""}</section>` : a?.feitas.length ? `<details class="toda"><summary>O que você já fez aqui</summary><ol>${a.feitas.map((t) => `<li><p>${esc(t)}</p></li>`).join("")}</ol></details>` : ""}
    ${limites.length ? `<p class="limite">${limites.map(esc).join(" ")}</p>` : ""}
    <div class="miudos">
      ${!a ? `<button type="button" data-m="concluido" aria-pressed="${r.marcas === "concluido"}">${r.marcas === "concluido" ? "Desmarcar como feito" : "Já fiz"}</button>` : !a.fim && !a.presa && (a.total ?? 2) > 1 ? `<button type="button" data-m="concluido" aria-pressed="false">Já fiz tudo</button>` : ""}
      ${r.marcas === "concluido" && !a?.fim ? "" : !a?.fim ? `<button type="button" data-m="favorito" aria-pressed="${r.marcas === "favorito"}">${r.marcas === "favorito" ? "Tirar dos guardados" : "Guardar para depois"}</button>` : ""}
      ${a && a.etapa > 1 && !a.fim || a?.fim ? `<button type="button" data-f="voltar">Voltar uma etapa</button>` : ""}
      ${a && !a.solucao && !a.fim && !a.presa ? `<button type="button" data-solucao>Ver a solução completa</button>` : ""}
      ${a && (parou || a.fim || a.solucao) ? `<button type="button" data-f="recomecar">Recomeçar do zero</button>` : ""}
    </div>
    ${r.fontes.filter((x) => x.credito === "Data: GTA Town").map((x) => `<p class="credito"><a href="${esc(x.url)}" target="_blank" rel="noopener">Data: GTA Town</a> (o site tem spoiler)</p>`).join("")}
    <details class="fontes"><summary>${esc(SELO[r.confianca])}</summary><p>Os links abrem sites com spoiler.</p>${r.fontes.filter((x) => x.credito !== "Data: GTA Town").map((x) => `<p><a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.credito)}</a></p>`).join("")}</details>`, nova);
  mapa?.acender(nova); guardarAtual(r);

  async function andar(fazer, extra) {
    const n = await api("etapa", { id: r.id, fazer, etapa: a.etapa, ver, ...extra });
    if (!n.ok) return avisar("Não consegui salvar. Tente de novo.");
    const b = n.atividade; ficha(n, { ver, acesa: fazer === "dica" && b.atual?.ajudas.length > e.ajudas.length ? b.atual.ajudas.length - 1 : -1 });
    if (fazer === "dica") { const x = $(".ajudas .nova", f); if (x) x.scrollIntoView({ block: "nearest" }); else if (b.atual?.mapa) verNoMapa(b.atual.mapa); }
    else if (fazer !== "solucao") f.scrollTop = 0; else $(".toda", f)?.scrollIntoView({ block: "start" });
    if (fazer === "concluir" && !b.fim) $(".passo", f)?.classList.add("chega");
    if (b.fim !== a.fim || fazer === "recomecar" || !a.comecou) atualizarMapa();
  }
  todos("[data-f]", f).forEach((b) => (b.onclick = () => { b.disabled = true; andar(b.dataset.f).finally(() => (b.disabled = false)); }));
  const vm = $("[data-ver-mapa]", f); if (vm) vm.onclick = () => verNoMapa(e.mapa);
  const bn = $("[data-nada]", f), resp = $("[data-resposta]", f);
  if (bn) bn.onclick = async () => {
    if (bn.getAttribute("aria-expanded") === "true") { resp.innerHTML = ""; return bn.setAttribute("aria-expanded", "false"); }
    const n = await api("nada?id=" + r.id); if (!n.ok) return avisar("Não consegui conferir. Tente de novo."); bn.setAttribute("aria-expanded", "true");
    const lista = (t, l) => (l.length ? `<h3>${t}</h3><ul>${l.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""), vazio = !n.certos.length && !n.gerais.length;
    resp.innerHTML = `<section class="nada">${lista("Confira primeiro", n.certos)}${lista(n.certos.length ? "Também costuma travar" : "O que costuma travar", n.gerais)}${vazio ? `<p>As fontes não explicam o que pode travar esta etapa.${e.mais ? " Peça mais uma dica: ela detalha só o que fazer agora." : ""}</p>` : ""}${n.nao_sei.length ? `<p class="nsei">As fontes não dizem ${esc(n.nao_sei.length > 1 ? `${n.nao_sei.slice(0, -1).join(", ")} nem ${n.nao_sei.at(-1)}` : n.nao_sei[0])}.</p>` : ""}</section>`;
    resp.scrollIntoView({ block: "nearest" });
  };
  const bs = $("[data-solucao]", f); if (bs) bs.onclick = () => {
    const m = $(".miudos", f); m.innerHTML = `<div class="confirma"><p>Mostra todas as etapas de uma vez e o que você ganha no fim.</p><div class="par"><button class="acao" type="button">Mostrar tudo</button><button class="acao calma" type="button">Agora não</button></div></div>`;
    const [sim, nao] = todos("button", m); sim.onclick = () => andar("solucao", { confirmo: true }); nao.onclick = () => ficha(r, { ver }); m.scrollIntoView({ block: "nearest" }); nao.focus({ preventScroll: true });
  };
  todos("[data-como]", f).forEach((b) => (b.onclick = () => abrir(b.dataset.como, est.itens.find((i) => i[0] === b.dataset.como)?.slice(2, 4) || null)));
  todos(".antes li button[aria-pressed]", f).forEach((b) => (b.onclick = async () => {
    const feito = b.getAttribute("aria-pressed") !== "true", n = await api("antes", { id: r.id, feito, ver, ...(b.dataset.missao ? { missao: b.dataset.missao } : { chave: b.dataset.chave }) });
    if (!n.ok) return avisar("Não consegui salvar. Tente de novo.");
    ficha(n, { ver }); if (r.antes.falta && !n.antes.falta) avisar("Tudo certo: este ponto está liberado."); atualizarMapa();
  }));
  todos("[data-ver]", f).forEach((b) => (b.onclick = async () => { const n = await api(`item?id=${r.id}&ver=1`); if (n.ok) ficha(n, { ver: true }); }));
  todos("[data-m]", f).forEach((b) => (b.onclick = async () => {
    const x = r.marcas === b.dataset.m ? null : b.dataset.m, n = await api("marcar", { id: r.id, estado: x });
    if (!n.ok) return avisar("Não consegui salvar. Tente de novo.");
    marcarLocal(r.id, (v) => (v & ~3) | (x === "concluido" ? 1 : x ? 2 : 0)); ficha(n, { ver }); f.scrollTop = 0; mapa?.pintar(); if (a || ["missao_secundaria", "tarefa", "missao_principal"].includes(r.tipo)) atualizarMapa();   // atividade feita marca os outros pontos dela e pode liberar outros
  }));
}
const comTipo = (ps, tipo) => ps.map(([x, y]) => { const i = est.itens.find((o) => o[2] === x && o[3] === y); return [x, y, i && i[1] !== "futuro" ? i[1] : tipo]; });
/** Sai da frente do mapa e mostra o lugar da etapa. A pílula traz ele de volta para a mesma etapa. */
function verNoMapa(pontos) { if (!$("#tela").hidden) ir("mapa"); const s = est.sel; $("#folha").hidden = true; est.sel = s && { ...s, alvos: comTipo(pontos, s.tipo) }; mapa.mostrar(pontos); pilula(true); }

/* ---------- de volta ao que ele estava fazendo ---------- */
function guardarAtual(r) {
  const a = r.atividade, x = { id: r.id, titulo: r.titulo || a?.titulo || r.nome || r.rotulo }; est.aberta = x; if (!a) return;
  if (!a.fim && a.comecou) { est.atual = x; guarda.por("dispensada", null); } else if (est.atual && (est.atual.id === x.id || est.atual.titulo === x.titulo)) est.atual = null;
}
/** A pílula sobre o mapa: volta para a etapa em que ele parou. */
function pilula(aberta = false) {
  const p = $("#pilula"), x = aberta ? est.aberta : est.atual, some = !x || !$("#folha").hidden || !$("#tela").hidden || (!aberta && guarda.ler("dispensada", null) === x.id);
  p.hidden = some; if (some) return;
  $("[data-voltar]", p).innerHTML = `<small>${x === est.atual ? "Continuar" : "Voltar para"}</small><b>${esc(x.titulo)}</b>`; $("[data-voltar]", p).onclick = () => abrir(x.id);
  $("[data-dispensar]", p).onclick = () => { guarda.por("dispensada", x.id); est.sel = null; mapa.pintar(); p.hidden = true; };
}
function marcarLocal(id, fn) { const i = est.itens.find((x) => x[0] === id); if (i) i[4] = fn(i[4]); }

/* ---------- telas ---------- */
function linhas(ul, itens) {
  for (const i of itens) {
    const li = document.createElement("li"), b = document.createElement("button"); b.type = "button"; b.append(icone(i.tipo));
    b.insertAdjacentHTML("beforeend", `<span><b>${esc(i.nome || i.titulo || i.rotulo)}</b><small>${esc([i.etapa ? `Etapa ${i.etapa}` : "", i.regiao || (i.ponto ? "" : "Região desconhecida"), i.condicao, i.trancado ? "Falta missão antes" : ""].filter(Boolean).join(" · "))}</small></span><span class="dist">${esc(i.dist || "")}</span>`);
    b.onclick = () => abrir(i.id, i.ponto); li.append(b); ul.append(li);
  }
}
const metros = (m) => (m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1).replace(".", ",")} km`);
async function ir(nome) {
  todos(".barra button").forEach((b) => (b.dataset.tela === nome ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current")));
  const t = $("#tela"); fechar(); t.hidden = nome === "mapa"; if (nome === "mapa") return;
  $("#pilula").hidden = true; t.scrollTop = 0; await TELAS[nome](t);
}
const TELAS = {
  async perto(t) {
    const [x, y] = mapa.meio(), vistos = new Set(), curso = await api("andamento");
    const perto = est.itens.filter((i) => i[0] && !(i[4] & 1) && GRUPOS[0][1].includes(i[1]) && !(i[4] & BIT.acabou) && serve(i) && naArea(i[5])).map((i) => [Math.hypot(i[2] - x, i[3] - y) * 32, i]).sort((a, b) => (a[1][4] & BIT.falta) - (b[1][4] & BIT.falta) || a[0] - b[0]).filter(([, i]) => !i[6] || (!vistos.has(i[6]) && vistos.add(i[6]))).slice(0, 12);   // pontos da mesma atividade contam uma vez
    t.innerHTML = `${curso.itens?.length ? `<h1>Em andamento</h1><ul class="lista" data-c></ul><h2>Perto daqui</h2>` : "<h1>Perto daqui</h1>"}<p class="apoio">Conta a partir do meio do mapa. Arraste o mapa até onde você está no jogo e volte aqui.</p>${soAqui()}<ul class="lista" data-p></ul>
      <h2>Procurar loja, lugar ou colecionável</h2><form class="campo"><input name="q" aria-label="Nome" placeholder="Nome como no jogo" autocomplete="off"><button class="acao" type="submit">Buscar</button></form><ul class="lista" data-b></ul>
      <h2>Sem ponto no mapa</h2><p class="apoio">Existem, mas nenhuma fonte confirma a posição. A primeira etapa diz como começar.</p><ul class="lista" data-s></ul>`;
    if (curso.itens?.length) linhas($("[data-c]", t), curso.itens);
    linhas($("[data-p]", t), perto.map(([d, i]) => ({ id: i[0], tipo: i[1], rotulo: est.cfg.rotulos[i[1]], regiao: nomeRegiao(i[5]), condicao: doBit(i[4]), ponto: [i[2], i[3]], dist: metros(d) })));
    $("form", t).onsubmit = async (e) => {
      e.preventDefault(); const r = await api("buscar?q=" + encodeURIComponent(e.target.q.value)), u = $("[data-b]", t); u.innerHTML = "";
      if (r.itens?.length) linhas(u, r.itens); else u.innerHTML = `<li class="vazio">Nada com esse nome. Tente só uma parte dele.</li>`;
    };
    const s = await api("sem-ponto"), u = $("[data-s]", t);
    tirarFiltro(t); if (u) linhas(u, s.itens.filter((i) => i.marcas !== "concluido" && naArea(i.zona)).sort((a, b) => (a.regiao || "zz").localeCompare(b.regiao || "zz")));
  },
  async avancar(t) {
    const r = await api("avancar");
    t.innerHTML = `<h1>Antes de avançar</h1><p class="apoio">O que pode fechar se você seguir na história do capítulo ${r.capitulo}. Minha base ainda é parcial: lista vazia não garante que não falta nada.</p>
      <h2>Vai começar uma missão da história?</h2><p class="apoio">Escreva o nome como aparece no jogo. Eu digo se existe algo que só dá para pegar nela.</p>
      <form class="campo"><input name="n" aria-label="Nome da missão" autocomplete="off" autocapitalize="words" required><button class="acao" type="submit">Conferir</button></form><p class="resposta" role="status"></p>
      <h2>Aberto agora</h2>${soAqui()}<ul class="lista"></ul>`; tirarFiltro(t); r.abertos = r.abertos.filter((i) => naArea(i.zona));
    const u = $("ul", t);
    if (r.abertos.length) linhas(u, r.abertos); else u.innerHTML = `<li class="vazio">Não achei nada pendente fora da história.</li>`;
    $("form", t).onsubmit = async (e) => {
      e.preventDefault(); const m = await api("missao", { nome: e.target.n.value }), s = $(".resposta", t);
      if (m.id) { s.textContent = ""; document.activeElement.blur(); abrir(m.id, null); } else s.textContent = "Não achei nada a perder com esse nome. Confira se escreveu igual ao jogo.";
    };
  },
  voce(t) {
    const c = est.cfg, feitos = est.itens.filter((i) => i[4] & 1).length;
    const capitulos = `<div class="escolha" data-c>${[1, 2, 3, 4, 5].map((n) => `<button type="button" aria-label="Capítulo ${n}" aria-pressed="${c.configurado && c.capitulo === n}">${n}</button>`).join("")}</div>`;
    t.innerHTML = !c.configurado ? `<h1>Em que capítulo você está?</h1><p class="apoio">${c.dono ? "" : `Oi, ${esc(c.nome)}. `}Tudo o que vem depois fica escondido até você mudar aqui.</p>${capitulos}` : `<h1>Você</h1>${c.dono ? "" : `<p class="apoio">Você entrou como ${esc(c.nome)}. O capítulo e tudo o que você marca são só seus.</p>`}<h2>Capítulo atual</h2>${capitulos}
      ${c.dono ? `<h2>Amigos</h2><p class="apoio">Cada um entra com um código próprio e tem o seu capítulo e o seu progresso. Ninguém vê o do outro, nem você o deles.</p><div data-amigos></div>` : ""}
      <h2>Como eu ajudo</h2><p class="apoio">Toque em um ponto e faça o que a etapa pede. “Concluí essa etapa” traz a próxima ação. “Preciso de mais uma dica” detalha a mesma etapa, sem adiantar a seguinte. Onde você parou fica salvo sozinho.</p>
      <h2>Feito até agora</h2><p>${feitos === 0 ? "Nada marcado ainda. O ponto entra aqui quando você conclui a última etapa." : `${feitos} ${feitos === 1 ? "ponto marcado" : "pontos marcados"}.`}</p>
      <h2>Missões que você já terminou</h2><p class="apoio">Escreva o nome como aparece no jogo, da história ou secundária. O que vem antes dela é marcado junto, e o cadeado sai dos pontos que você já pode fazer.</p>
      <form class="campo" data-f><input name="n" aria-label="Nome da missão" autocomplete="off" autocapitalize="words" required><button class="acao" type="submit">Marcar</button></form><p class="resposta" role="status"></p>
      <h2>Neste aparelho</h2><button class="solto" type="button" data-sair>Sair do Faro</button><p class="apoio">Seu progresso fica guardado. Para voltar, use ${c.dono ? "a sua senha" : "o seu código"}.</p>
      <h2>De onde vêm os dados</h2><p class="apoio">Base própria, atualizada em ${new Date(c.dados_de).toLocaleDateString("pt-BR")}. Os nomes das cidades e dos bairros são os do jogo. As divisas tracejadas são aproximadas: o jogo não publica a linha, então calculei pelos prédios vizinhos. O fundo do mapa foi redesenhado a partir do Open GTA 6 Map (CC BY 4.0) e os símbolos são do Phosphor Icons. Os textos foram reescritos a partir das fontes abaixo, e o que vem da GTA Wiki segue a licença CC BY-NC-SA 3.0. Projeto de fã, grátis e sem ligação com a Rockstar Games.</p>
      ${c.creditos.map((f) => `<p><a href="${esc(f.url)}" target="_blank" rel="noopener">${esc(f.credito)}</a></p>`).join("")}`;
    const am = $("[data-amigos]", t); if (am) amigos(am);
    const sair = $("[data-sair]", t); if (sair) sair.onclick = async () => { if (!(await api("sair", {})).ok) return avisar("Não consegui sair. Tente de novo."); guarda.limpar(); location.replace("/"); };
    const ff = $("[data-f]", t); if (ff) ff.onsubmit = async (e) => {
      e.preventDefault(); const m = await api("feita", { nome: ff.n.value }), s = $(".resposta", t);
      s.textContent = !m.ok ? "Não consegui salvar. Tente de novo." : !m.achei ? "Não achei esse nome até o seu capítulo. Confira se escreveu igual ao jogo." : m.novas > 1 ? `${m.nome} marcada, com mais ${m.novas - 1} que ${m.novas === 2 ? "vem" : "vêm"} antes.` : `${m.nome} marcada.`;
      if (m.achei) { ff.n.value = ""; atualizarMapa(); }
    };
    todos("[data-c] button", t).forEach((b, n) => (b.onclick = async () => {
      const primeira = !c.configurado; if (!(await api("save", { capitulo: n + 1 })).ok) return avisar("Não consegui salvar. Tente de novo.");
      await carregar(); avisar(`Capítulo ${n + 1} salvo.`); primeira ? ir("mapa") : TELAS.voce(t);
    }));
  },
};

/* ---------- amigos (só o dono) ---------- */
const convite = ({ nome, codigo }) => `Olá, ${nome}! Você recebeu um convite para testar o app *Faro*, um mapa interativo do GTA 6 sem spoiler.

Ele mostra o que dá para fazer perto de você no jogo e conta só o próximo passo. O resto, só se você pedir.

*Seu código:* ${codigo}
*Link:* ${location.origin}/#convite=${codigo}

*Se o seu celular é iPhone*
1. Abra o link no Safari. Ainda não toque em Entrar.
2. Toque em Compartilhar (o quadrado com a seta para cima). Se não aparecer, toque antes nos três pontinhos.
3. Escolha Adicionar à Tela de Início e confirme.
4. Abra o Faro pelo ícone novo, digite o código e toque em Entrar.

*Se é Android*
1. Abra o link no Chrome. O código já vem preenchido, é só tocar em Entrar.
2. Toque nos três pontinhos, no alto da tela.
3. Escolha Adicionar à tela inicial e depois Instalar.

*Como usar*
1. Diga em que capítulo do jogo você está. O que vem depois fica escondido.
2. Toque em um ponto do mapa para ver o que fazer ali.
3. Terminou? Toque em "Concluí essa etapa". Travou? Toque em "Preciso de mais uma dica".

O código é só seu e o seu progresso fica salvo. Se achar algo errado, me avisa!`;
const visto = (d) => { if (!d) return "Ainda não entrou"; const x = new Date(d), dias = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(x).setHours(0, 0, 0, 0)) / 864e5); return dias <= 0 ? "Usou hoje" : dias === 1 ? "Usou ontem" : `Usou em ${x.toLocaleDateString("pt-BR")}`; };
/** O código só aparece agora: o servidor guarda a assinatura dele, não ele. */
function mostrarConvite(onde, r) {
  onde.innerHTML = `<section class="convite" tabindex="-1"><p>Código de ${esc(r.nome)}</p><p class="codigo">${esc(r.codigo)}</p><p class="apoio">Ele aparece só agora. Se perder, gere outro.</p><div class="par"><button class="acao" type="button" data-enviar>Enviar convite</button><button class="acao calma" type="button" data-copiar>Copiar convite</button></div></section>`;
  const copiar = async () => { try { await navigator.clipboard.writeText(convite(r)); avisar("Convite copiado."); } catch { avisar("Não consegui copiar. Anote o código."); } };
  $("[data-copiar]", onde).onclick = copiar;
  $("[data-enviar]", onde).onclick = async () => { if (!navigator.share) return copiar(); try { await navigator.share({ text: convite(r) }); } catch (e) { if (e.name !== "AbortError") copiar(); } };
  $(".convite", onde).scrollIntoView({ block: "nearest" }); $(".convite", onde).focus({ preventScroll: true });
}
async function amigos(d) {
  const l = await api("amigos"); if (!l.ok) return void (d.innerHTML = `<p class="apoio">Não consegui ler a lista. Abra esta tela de novo.</p>`);
  d.innerHTML = `${l.itens.length ? `<ul class="amigos">${l.itens.map((a) => `<li data-id="${a.id}"><span><b>${esc(a.nome)}</b><small>${visto(a.visto)}</small></span><button type="button" data-novo>Novo código</button><button type="button" data-tirar>Remover</button></li>`).join("")}</ul>` : ""}
    <form class="campo"><input name="n" aria-label="Nome do amigo" placeholder="Nome do amigo" maxlength="30" autocomplete="off" autocapitalize="words" required><button class="acao" type="submit">Convidar</button></form><div data-c></div>`;
  const f = $("form", d);
  f.onsubmit = async (e) => {
    e.preventDefault(); const b = $("button", f); b.disabled = true; const r = await api("amigos", { nome: f.n.value }).finally(() => (b.disabled = false));
    if (r.status === 409) return avisar("Já existe um amigo com esse nome."); if (!r.ok) return avisar("Não consegui criar o convite. Tente de novo.");
    await amigos(d); mostrarConvite($("[data-c]", d), r);
  };
  todos("li", d).forEach((li) => {
    const id = li.dataset.id, nome = $("b", li).textContent;
    const pergunta = (txt, sim, fazer) => {
      $(".confirma, .convite", li)?.remove(); li.insertAdjacentHTML("beforeend", `<div class="confirma"><p>${esc(txt)}</p><div class="par"><button class="acao" type="button">${sim}</button><button class="acao calma" type="button">Agora não</button></div></div>`);
      const x = $(".confirma", li), [a, b] = todos("button", x); a.onclick = () => { a.disabled = true; fazer(x).finally(() => (a.disabled = false)); }; b.onclick = () => x.remove(); x.scrollIntoView({ block: "nearest" }); b.focus({ preventScroll: true });
    };
    $("[data-novo]", li).onclick = () => pergunta(`O código atual de ${nome} para de valer e a conta sai de todos os aparelhos. O progresso continua.`, "Gerar novo", async (x) => { const r = await api("amigos/codigo", { id }); if (!r.ok) return avisar("Não consegui gerar. Tente de novo."); $("small", li).textContent = visto(null); x.className = ""; x.style.flex = "1 0 100%"; mostrarConvite(x, r); });
    $("[data-tirar]", li).onclick = () => pergunta(`${nome} perde o acesso, e o progresso é apagado. Não dá para desfazer.`, "Remover", async () => { const r = await api("amigos/remover", { id }); if (!r.ok) return avisar("Não consegui remover. Tente de novo."); await amigos(d); avisar(`Acesso de ${nome} removido.`); });
  });
}
function filtros() {
  if (!$("#tela").hidden) ir("mapa");
  est.sel = null; mapa.pintar(); const n = {}; for (const i of est.itens) n[i[1]] = (n[i[1]] || 0) + 1;
  const chip = (attr, on, nome) => `<button class="chip" type="button" ${attr} aria-pressed="${on}">${nome}</button>`;
  const horas = [[null, "Tanto faz", "relogio"], ["dia", "Dia", "sol"], ["noite", "Noite", "lua"]];
  const f = abrirFolha(`<h2>No mapa</h2><h3>Onde</h3><div class="chips"><button class="chip" type="button" data-onde aria-pressed="${!!est.area}">${simb("pino")}${est.area ? `Só ${esc(est.area.n)}` : "Escolher cidade ou bairro"}</button></div><h3>No jogo agora é</h3><div class="chips">${horas.map(([v, n, g]) => `<button class="chip" type="button" data-h="${v ?? ""}" aria-pressed="${agora.hora === v}">${simb(g)}${n}</button>`).join("")}</div>
    <p class="apoio miudo">Esconde só o que tem horário confirmado e não bate. O resto continua no mapa.</p>${GRUPOS.map(([g, ts]) => `<h3>${g}</h3><div class="chips">${ts.filter((k) => n[k]).map((k) => chip(`data-t="${k}"`, ligados.has(k), TIPO[k][0])).join("")}</div>`).join("")}
    <h3>Extras</h3><div class="chips">${chip('data-x="feitos"', verFeitos, "O que já fiz")}${chip('data-x="trancado"', verTrancado, `${simb("cadeado")}Falta missão antes`)}${chip('data-x="futuro"', verFuturo, "Mais para a frente")}${chip('data-x="acabou"', verAcabou, "O que não existe mais")}</div><p class="apoio miudo">O cadeado marca o que depende de uma missão que você ainda não marcou como feita.</p>`, true);
  $("[data-onde]", f).onclick = () => folhaArea(est.area);
  todos("[data-t]", f).forEach((b) => { b.prepend(icone(b.dataset.t)); b.onclick = () => { const k = b.dataset.t; if (!ligados.delete(k)) ligados.add(k); b.setAttribute("aria-pressed", ligados.has(k)); guarda.por("filtros", [...ligados]); mapa.pintar(); }; });
  todos("[data-h]", f).forEach((b) => (b.onclick = () => { agora.hora = b.dataset.h || null; guarda.por("agora", agora); todos("[data-h]", f).forEach((o) => o.setAttribute("aria-pressed", o === b)); mapa.pintar(); }));
  todos("[data-x]", f).forEach((b) => (b.onclick = () => {
    const k = b.dataset.x, on = b.getAttribute("aria-pressed") !== "true"; if (k === "feitos") verFeitos = on; else if (k === "futuro") verFuturo = on; else if (k === "trancado") verTrancado = on; else verAcabou = on;
    guarda.por(k, on); b.setAttribute("aria-pressed", on); mapa.pintar();
  }));
}

/* ---------- área: condado, cidade ou bairro ---------- */
const dentroDe = (a) => est.cfg.regioes.flatMap((r, z) => (r[NIVEL[a.t]] === a.n ? [z] : []));
let zonas = null;   // conjunto das regiões do filtro; null = mapa todo
const naArea = (z) => !zonas || zonas.has(z);
const nomeRegiao = (z) => { const [b, c, k] = est.cfg.regioes[z] || []; return b ? `${b}, ${c || k}` : c || k || ""; };
const soAqui = () => (est.area ? `<div class="so-aqui"><span>Só ${esc(est.area.n)}</span><button type="button" data-tudo>Tirar filtro</button></div>` : "");
const tirarFiltro = (t) => todos("[data-tudo]", t).forEach((b) => (b.onclick = () => { filtrarArea(null); TELAS[$(".barra [aria-current]").dataset.tela](t); }));
function filtrarArea(a) {
  est.area = a; zonas = a ? new Set(dentroDe(a)) : null; guarda.por("area", a); placaArea();
  if (a) mapa?.enquadrar(est.itens.filter((i) => naArea(i[5]))); mapa?.pintar();
}
/** Com filtro: o nome da área e o X. Sem filtro: onde está o meio do mapa. */
function placaArea() {
  const p = $("#area"), b = $("#b-area"); p.classList.toggle("so", !!est.area); $("#b-area-x").hidden = !est.area; let nome = "Filtrar por cidade ou bairro";
  if (est.area) nome = `Só ${est.area.n}`;
  else if (mapa?.zoom() >= 2) { const [x, y] = mapa.meio(); let m = 30, z = -1; for (const i of est.itens) if (i[5] >= 0) { const d = Math.abs(i[2] - x) + Math.abs(i[3] - y); if (d < m) { m = d; z = i[5]; } } if (z >= 0) nome = nomeRegiao(z); }
  b.innerHTML = `${simb(est.area ? "funil" : "pino")}<span>${esc(nome)}</span>`; b.setAttribute("aria-label", est.area ? `Filtro: ${nome}. Trocar` : `${nome}. Filtrar por área`);
}
/** Escolha em três passos na mesma folha; nada muda no mapa até confirmar. */
function folhaArea(ver) {
  if (!$("#tela").hidden) ir("mapa");
  est.sel = null; const R = est.cfg.regioes, conta = new Map(), soma = (z, t) => { const k = R[z]?.[t]; if (k) conta.set(t + k, (conta.get(t + k) || 0) + 1); };
  for (const i of est.itens) if (i[0] && !(i[4] & (1 | BIT.acabou)) && GRUPOS[0][1].includes(i[1])) for (const t of [0, 1, 2]) soma(i[5], t);
  const casa = ver && R.find((r) => r[NIVEL[ver.t]] === ver.n), [, cid, cond] = casa || [], cidade = ver && ver.t !== "condado" ? cid : null;
  const unicos = (t, filtro) => [...new Set(R.filter(filtro).map((r) => r[t]).filter(Boolean))].map((n) => [n, conta.get(t + n) || 0]).sort((a, b) => b[1] - a[1]);
  const chips = (t, l) => `<div class="chips">${l.map(([n, q]) => `<button class="chip" type="button" data-a="${t}" data-n="${esc(n)}" aria-pressed="${(t === "condado" ? cond : t === "cidade" ? cidade : ver?.n) === n}">${esc(n)} <b>${q}</b></button>`).join("")}</div>`;
  const cidades = unicos(1, (r) => !cond || r[2] === cond), bairros = cidade ? unicos(0, (r) => r[1] === cidade) : [], soltos = cond && !cidade ? unicos(0, (r) => r[2] === cond && !r[1]) : [];
  const ativa = est.area && ver && est.area.t === ver.t && est.area.n === ver.n, total = ver ? conta.get(NIVEL[ver.t] + ver.n) || 0 : 0;
  const f = abrirFolha(`<h2>${ver ? esc(ver.n) : "Onde você está?"}</h2><p class="onde">${ver ? `${total === 1 ? "1 descoberta" : `${total} descobertas`} que você ainda não fez${ver.t === "condado" ? "" : `, em ${esc(ver.t === "bairro" && cid ? cid : cond)}`}` : "O número é de descobertas que você ainda não fez."}</p>
    ${bairros.length ? `<h3>Bairros de ${esc(cidade)}</h3>${chips("bairro", bairros)}` : ""}
    ${ver && !ativa ? `<button class="acao" type="button" data-so>Mostrar só ${esc(ver.n)}</button>` : ""}${est.area ? `<button class="acao calma" type="button" data-todo>Mostrar o mapa todo</button>` : ""}
    <h3>${cond ? `Cidades de ${esc(cond)}` : "Cidades"}</h3>${chips("cidade", cidades)}${soltos.length ? `<h3>Outros lugares de ${esc(cond)}</h3>${chips("bairro", soltos)}` : ""}
    <h3>Condados</h3>${chips("condado", unicos(2, () => true))}`, true);
  mapa.pintar();
  todos("[data-a]", f).forEach((b) => (b.onclick = () => folhaArea({ t: b.dataset.a, n: b.dataset.n })));
  const so = $("[data-so]", f), todo = $("[data-todo]", f);
  if (so) so.onclick = () => { filtrarArea(ver); fechar(); if (!est.itens.some(visivel)) avisar("Nada aqui com os filtros de agora. Ligue mais tipos no botão de filtros."); };
  if (todo) todo.onclick = () => { filtrarArea(null); fechar(); };
}

/* ---------- entrada ---------- */
/** Só esconde o que se sabe que não serve agora. Sem informação, continua aparecendo. */
const serve = (i) => !((agora.quem === "jason" && i[4] & BIT.lucia) || (agora.quem === "lucia" && i[4] & BIT.jason) || (agora.hora === "dia" && i[4] & BIT.noite) || (agora.hora === "noite" && i[4] & BIT.dia));
const visivel = (i) => naArea(i[5]) && (i[1] === "futuro" ? verFuturo : ligados.has(i[1]) && (verFeitos || !(i[4] & 1)) && (verTrancado || !(i[4] & BIT.falta)) && (verAcabou || !(i[4] & BIT.acabou)) && serve(i));
function quemJoga(q) { agora.quem = agora.quem === q ? null : q; guarda.por("agora", agora); pintarQuem(); fechar(); avisar(agora.quem ? `Escondi o que é só d${q === "jason" ? "a Lucia" : "o Jason"}.` : "Mostrando os dois."); }
const pintarQuem = () => todos("[data-quem]").forEach((b) => b.setAttribute("aria-pressed", agora.quem === b.dataset.quem));
function aoTocar(i) {
  if (!i) return fechar();
  if (i[1] === "futuro") { fechar(); return avisar("Mais para a frente. Volte quando avançar na história."); }
  abrir(i[0], [i[2], i[3]]);
}
async function carregar() { const [c, m, d] = await Promise.all([api("estado"), api("mapa"), api("andamento")]); est.cfg = c; est.itens = m.itens; const u = d.itens?.[0]; est.atual = u ? { id: u.id, titulo: u.titulo || u.rotulo } : null; if (est.area) zonas = new Set(dentroDe(est.area)); $("#b-capitulo").textContent = `Capítulo ${c.capitulo}`; mapa?.pintar(); }
/** Quem chega pelo convite já encontra o código escrito. Ele vem depois do #, que o navegador não manda para o servidor. */
function entrada() {
  $("#app").hidden = true; $("#entrada").hidden = false; const c = /^#convite=([a-z-]{8,9})$/i.exec(location.hash)?.[1], p = $("#pin");
  if (c) { p.value = c.toUpperCase(); verSenha(true); $("#dica-tela").hidden = !/iPhone|iPad/.test(navigator.userAgent) || navigator.standalone === true; } else p.focus();
}
function verSenha(v) { $("#pin").type = v ? "text" : "password"; const b = $("#b-mostrar"); b.textContent = v ? "Esconder" : "Mostrar"; b.setAttribute("aria-pressed", v); }
$("#b-mostrar").onclick = () => verSenha($("#pin").type === "password");
async function comecar() {
  await carregar(); $("#entrada").hidden = true; $("#app").hidden = false;
  est.areas ??= await fetch("/areas.json").then((r) => (r.ok ? r.json() : null)).catch(() => null);
  const a = guarda.ler("area", null); if (!mapa && a && a.t in NIVEL && dentroDe(a).length) { est.area = a; zonas = new Set(dentroDe(a)); }
  mapa ??= criarMapa(est, visivel, aoTocar, (t, n) => folhaArea({ t: t === "area" ? "bairro" : t, n }), guarda.ler("vista", null), (v) => { guarda.por("vista", v); placaArea(); });
  placaArea(); pilula();
  if (!est.cfg.configurado) ir("voce");
}
$("#entrada").onsubmit = async (e) => {
  e.preventDefault(); const r = await api("entrar", { pin: $("#pin").value }), s = $("#erro-pin"); if (r.ok || !location.hash) $("#pin").value = "";
  if (r.ok) { s.textContent = ""; verSenha(false); if (location.hash) history.replaceState(null, "", "/"); document.activeElement.blur(); return comecar(); }
  s.textContent = r.status === 429 ? "Muitas tentativas. Espere 15 minutos." : r.status === 503 ? "O servidor ainda não tem senha configurada." : "Código ou senha errada. Confira e tente de novo.";
};
todos(".barra button").forEach((b) => (b.onclick = () => ir(b.dataset.tela)));
todos("[data-quem]").forEach((b) => (b.onclick = () => quemJoga(b.dataset.quem))); pintarQuem();
$("#b-capitulo").onclick = () => ir("voce"); $("#b-filtros").onclick = filtros; $("#b-area").onclick = () => folhaArea(est.area); $("#b-area-x").onclick = () => filtrarArea(null);
addEventListener("keydown", (e) => { if (e.key === "Escape") fechar(); });
comecar().catch(() => {});
if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
