import { TIPO, BIT, icone, criarMapa } from "/mapa.js";
import { GLIFO } from "/icones.js";
const $ = (s, r = document) => r.querySelector(s), todos = (s, r = document) => r.querySelectorAll(s);
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const GRUPOS = [
  ["Descobertas", ["missao_secundaria", "tarefa", "desbloqueio", "segredo", "evento", "casa", "veiculo_raro"]],
  ["Para coletar", ["tesouro", "arma", "cofre", "saque", "carta", "colecionavel"]],
  ["Cidade", ["comercio", "atividade", "manobra", "crime", "lugar"]],
];
const est = { itens: [], cfg: {}, sel: null, luz: 0, areas: null, area: null, naArea: (t, n) => !est.area || dentroDe(est.area).some((z) => est.cfg.regioes[z][NIVEL[t]] === n) };
const NIVEL = { bairro: 0, area: 0, cidade: 1, condado: 2 };   // posição de cada um em regioes: [bairro, cidade, condado]
const guarda = {
  ler(k, p) { try { return JSON.parse(localStorage.getItem("faro." + k)) ?? p; } catch { return p; } },
  por(k, v) { try { localStorage.setItem("faro." + k, JSON.stringify(v)); } catch { /* sem armazenamento, segue */ } },
};
const ligados = new Set(guarda.ler("filtros", Object.keys(TIPO).filter((k) => TIPO[k][4])));
let verFeitos = guarda.ler("feitos", false), verFuturo = guarda.ler("futuro", true), mapa = null;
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
const doBit = (b) => [b & BIT.jason ? "Só com Jason" : b & BIT.lucia ? "Só com Lucia" : "", b & BIT.noite ? "À noite" : b & BIT.dia ? "De dia" : ""].filter(Boolean).join(" · ");
const COISA = new Set(["veiculo_raro", "arma", "tesouro", "saque", "cofre"]);
const pedirTexto = (r) => ({ 1: "Onde procurar", 2: COISA.has(r.tipo) ? "Dizer o que é" : "O que procurar", 3: "Mostrar tudo" })[r.proximo];

function abrirFolha(html, nova) {
  const f = $("#folha"), estava = !f.hidden;
  f.innerHTML = `<button class="fechar" type="button" aria-label="Fechar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>${html}`;
  f.hidden = false; f.classList.toggle("sobe", nova && !estava); $(".fechar", f).onclick = fechar;
  if (nova) { f.scrollTop = 0; f.focus({ preventScroll: true }); }
  return f;
}
function fechar() { $("#folha").hidden = true; est.sel = null; est.luz = 0; mapa?.pintar(); }

async function abrir(id, ponto) {
  const r = await api("item?id=" + id);
  if (!r.ok) return avisar("Não tenho nada sobre este ponto.");
  if (ponto) { if (!$("#tela").hidden) ir("mapa"); mapa.centrar(ponto, 4); }
  est.sel = { id, ponto, tipo: r.tipo }; est.luz = 0; ficha(r, { nova: true }); mapa.acender(r.nivel);
}

function ficha(r, { nova = false, acesa = 0 } = {}) {
  const cidade = r.inicio === null, titulo = cidade && r.nome ? r.nome : r.rotulo;
  const sub = [cidade && r.nome ? r.rotulo : "", r.regiao || (r.tipo === "missao_principal" ? "História" : "")].filter(Boolean).join(", ");
  const dica = (t) => `<p class="dica ${t.nivel === acesa ? "nova" : ""}">${esc(t.texto)}</p>`;
  const f = abrirFolha(`<h2>${esc(titulo)}</h2><p class="onde">${esc(sub)}</p>
    ${r.condicao ? `<ul class="cond"><li class="${r.condicao.quem ? "" : "nsei"}">${simb(["jason", "lucia"].includes(r.condicao.quem) ? "pessoa" : "pessoas")}${esc(r.condicao.quem_texto)}</li><li class="${r.condicao.quando ? "" : "nsei"}">${simb(r.condicao.periodo === "noite" ? "lua" : r.condicao.periodo === "dia" ? "sol" : "relogio")}${esc(r.condicao.quando_texto)}</li></ul>` : ""}
    ${cidade ? "" : `<div class="lampada" role="img" aria-label="Nível de ajuda ${r.nivel} de 3">${[0, 1, 2, 3].map((n) => `<i class="${n <= r.nivel ? "acesa" : ""}"></i>`).join("")}</div><p>${esc(r.inicio)}</p>`}
    ${r.textos.filter((t) => t.nivel === 1).map(dica).join("")}
    ${!cidade && r.nome ? `<p class="nome">${esc(r.nome)}</p>` : ""}
    ${r.textos.filter((t) => t.nivel > 1).map(dica).join("")}
    ${r.avisos.length ? `<ul class="avisos">${r.avisos.map((a) => `<li class="${a.startsWith("Pode fechar") ? "fecha" : ""}">${esc(a)}</li>`).join("")}</ul>` : ""}
    <div data-pedir></div>
    <div class="par">
      <button class="acao calma" type="button" data-m="concluido" aria-pressed="${r.marcas === "concluido"}">${r.marcas === "concluido" ? "Feito" : "Já fiz"}</button>
      <button class="acao calma" type="button" data-m="favorito" aria-pressed="${r.marcas === "favorito"}">${r.marcas === "favorito" ? "Guardado" : "Guardar"}</button>
    </div>
    <details><summary>${esc(SELO[r.confianca])}</summary><p>Os links abrem sites com spoiler.</p>${r.fontes.map((x) => `<p><a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.credito)}</a></p>`).join("")}</details>`, nova);
  const p = $("[data-pedir]", f);

  async function pedir(confirmo) {
    const n = await api("dica", { id: r.id, nivel: r.proximo, confirmo });
    if (!n.ok) return avisar("Não consegui abrir essa dica. Tente de novo.");
    marcarLocal(r.id, (v) => v | 4); ficha(n, { acesa: n.nivel }); mapa.acender(n.nivel);
    $(".dica.nova", f)?.scrollIntoView({ block: "nearest" });
  }
  function confirmar() {
    p.innerHTML = `<div class="confirma"><p>Isso conta como fazer e o que você ganha.</p><div class="par"><button class="acao" type="button">Mostrar tudo</button><button class="acao calma" type="button">Agora não</button></div></div>`;
    const [sim, nao] = todos("button", p); sim.onclick = () => pedir(true); nao.onclick = () => ficha(r); p.scrollIntoView({ block: "nearest" }); nao.focus({ preventScroll: true });
  }
  if (r.proximo) { p.innerHTML = `<button class="acao" type="button">${pedirTexto(r)}</button>`; $("button", p).onclick = () => (r.proximo === 3 ? confirmar() : pedir(false)); }
  else if (!cidade && r.nivel < 3) p.innerHTML = `<p class="vazio">É tudo o que eu sei sobre este ponto.</p>`;

  todos("[data-m]", f).forEach((b) => (b.onclick = async () => {
    const e = r.marcas === b.dataset.m ? null : b.dataset.m, n = await api("marcar", { id: r.id, estado: e });
    if (!n.ok) return avisar("Não consegui salvar. Tente de novo.");
    marcarLocal(r.id, (v) => (v & ~3) | (e === "concluido" ? 1 : e ? 2 : 0)); ficha(n); mapa.pintar();
  }));
}
function marcarLocal(id, fn) { const i = est.itens.find((x) => x[0] === id); if (i) i[4] = fn(i[4]); }

/* ---------- telas ---------- */
function linhas(ul, itens) {
  for (const i of itens) {
    const li = document.createElement("li"), b = document.createElement("button"); b.type = "button"; b.append(icone(i.tipo));
    b.insertAdjacentHTML("beforeend", `<span><b>${esc(i.nome || i.rotulo)}</b><small>${esc([i.regiao || (i.ponto ? "" : "Região desconhecida"), i.condicao].filter(Boolean).join(" · "))}</small></span><span class="dist">${esc(i.dist || "")}</span>`);
    b.onclick = () => abrir(i.id, i.ponto); li.append(b); ul.append(li);
  }
}
const metros = (m) => (m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1).replace(".", ",")} km`);
async function ir(nome) {
  todos(".barra button").forEach((b) => (b.dataset.tela === nome ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current")));
  const t = $("#tela"); fechar(); t.hidden = nome === "mapa"; if (nome === "mapa") return;
  t.scrollTop = 0; await TELAS[nome](t);
}
const TELAS = {
  async perto(t) {
    const [x, y] = mapa.meio();
    const perto = est.itens.filter((i) => i[0] && !(i[4] & 1) && GRUPOS[0][1].includes(i[1]) && serve(i) && naArea(i[5])).map((i) => [Math.hypot(i[2] - x, i[3] - y) * 32, i]).sort((a, b) => a[0] - b[0]).slice(0, 12);
    t.innerHTML = `<h1>Perto daqui</h1><p class="apoio">Conta a partir do meio do mapa. Arraste o mapa até onde você está no jogo e volte aqui.</p>${soAqui()}<ul class="lista" data-p></ul>
      <h2>Procurar loja, lugar ou colecionável</h2><form class="campo"><input name="q" aria-label="Nome" placeholder="Nome como no jogo" autocomplete="off"><button class="acao" type="submit">Buscar</button></form><ul class="lista" data-b></ul>
      <h2>Missões sem ponto no mapa</h2><p class="apoio">Sei que existem, mas a posição ainda não está confirmada. As dicas ajudam a achar.</p><ul class="lista" data-s></ul>`;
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
    const niveis = [["Só o lugar", "Você pede o resto quando quiser"], ["O lugar e uma dica", "Sem dizer o que é"], ["Dizer o que é", "A solução continua escondida"]];
    const capitulos = `<div class="escolha" data-c>${[1, 2, 3, 4, 5].map((n) => `<button type="button" aria-label="Capítulo ${n}" aria-pressed="${c.configurado && c.capitulo === n}">${n}</button>`).join("")}</div>`;
    t.innerHTML = !c.configurado ? `<h1>Em que capítulo você está?</h1><p class="apoio">Tudo o que vem depois fica escondido até você mudar aqui.</p>${capitulos}` : `<h1>Você</h1><h2>Capítulo atual</h2>${capitulos}
      <h2>Quanto mostrar ao tocar em um ponto</h2><div class="escolha texto" data-n>${niveis.map(([a, b], n) => `<button type="button" aria-pressed="${c.nivel_padrao === n}">${a}<small>${b}</small></button>`).join("")}</div>
      <h2>Feito até agora</h2><p>${feitos === 0 ? "Nada marcado ainda. Toque em um ponto e em Já fiz." : `${feitos} ${feitos === 1 ? "ponto marcado" : "pontos marcados"}.`}</p>
      <h2>De onde vêm os dados</h2><p class="apoio">Base própria, atualizada em ${new Date(c.dados_de).toLocaleDateString("pt-BR")}. Os nomes das cidades e dos bairros são os do jogo. As divisas tracejadas são aproximadas: o jogo não publica a linha, então calculei pelos prédios vizinhos. O fundo do mapa é do Open GTA 6 Map e os símbolos são do Phosphor Icons. Projeto de fã, sem ligação com a Rockstar Games.</p>
      ${c.creditos.map((f) => `<p><a href="${esc(f.url)}" target="_blank" rel="noopener">${esc(f.credito)}</a></p>`).join("")}`;
    todos("[data-c] button", t).forEach((b, n) => (b.onclick = async () => {
      const primeira = !c.configurado; if (!(await api("save", { capitulo: n + 1 })).ok) return avisar("Não consegui salvar. Tente de novo.");
      await carregar(); avisar(`Capítulo ${n + 1} salvo.`); primeira ? ir("mapa") : TELAS.voce(t);
    }));
    todos("[data-n] button", t).forEach((b, n) => (b.onclick = async () => { if (!(await api("save", { nivel_padrao: n })).ok) return avisar("Não consegui salvar. Tente de novo."); c.nivel_padrao = n; TELAS.voce(t); }));
  },
};
function filtros() {
  if (!$("#tela").hidden) ir("mapa");
  est.sel = null; mapa.pintar(); const n = {}; for (const i of est.itens) n[i[1]] = (n[i[1]] || 0) + 1;
  const chip = (attr, on, nome) => `<button class="chip" type="button" ${attr} aria-pressed="${on}">${nome}</button>`;
  const horas = [[null, "Tanto faz", "relogio"], ["dia", "Dia", "sol"], ["noite", "Noite", "lua"]];
  const f = abrirFolha(`<h2>No mapa</h2><h3>Onde</h3><div class="chips"><button class="chip" type="button" data-onde aria-pressed="${!!est.area}">${simb("pino")}${est.area ? `Só ${esc(est.area.n)}` : "Escolher cidade ou bairro"}</button></div><h3>No jogo agora é</h3><div class="chips">${horas.map(([v, n, g]) => `<button class="chip" type="button" data-h="${v ?? ""}" aria-pressed="${agora.hora === v}">${simb(g)}${n}</button>`).join("")}</div>
    <p class="apoio miudo">Esconde só o que tem horário confirmado e não bate. O resto continua no mapa.</p>${GRUPOS.map(([g, ts]) => `<h3>${g}</h3><div class="chips">${ts.filter((k) => n[k]).map((k) => chip(`data-t="${k}"`, ligados.has(k), TIPO[k][0])).join("")}</div>`).join("")}
    <h3>Extras</h3><div class="chips">${chip('data-x="feitos"', verFeitos, "O que já fiz")}${chip('data-x="futuro"', verFuturo, "Mais para a frente")}</div>`, true);
  $("[data-onde]", f).onclick = () => folhaArea(est.area);
  todos("[data-t]", f).forEach((b) => { b.prepend(icone(b.dataset.t)); b.onclick = () => { const k = b.dataset.t; if (!ligados.delete(k)) ligados.add(k); b.setAttribute("aria-pressed", ligados.has(k)); guarda.por("filtros", [...ligados]); mapa.pintar(); }; });
  todos("[data-h]", f).forEach((b) => (b.onclick = () => { agora.hora = b.dataset.h || null; guarda.por("agora", agora); todos("[data-h]", f).forEach((o) => o.setAttribute("aria-pressed", o === b)); mapa.pintar(); }));
  todos("[data-x]", f).forEach((b) => (b.onclick = () => {
    const feitos = b.dataset.x === "feitos"; if (feitos) guarda.por("feitos", (verFeitos = !verFeitos)); else guarda.por("futuro", (verFuturo = !verFuturo));
    b.setAttribute("aria-pressed", feitos ? verFeitos : verFuturo); mapa.pintar();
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
  for (const i of est.itens) if (i[0] && !(i[4] & 1) && GRUPOS[0][1].includes(i[1])) for (const t of [0, 1, 2]) soma(i[5], t);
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
const visivel = (i) => naArea(i[5]) && (i[1] === "futuro" ? verFuturo : ligados.has(i[1]) && (verFeitos || !(i[4] & 1)) && serve(i));
function quemJoga(q) { agora.quem = agora.quem === q ? null : q; guarda.por("agora", agora); pintarQuem(); fechar(); avisar(agora.quem ? `Escondi o que é só d${q === "jason" ? "a Lucia" : "o Jason"}.` : "Mostrando os dois."); }
const pintarQuem = () => todos("[data-quem]").forEach((b) => b.setAttribute("aria-pressed", agora.quem === b.dataset.quem));
function aoTocar(i) {
  if (!i) return fechar();
  if (i[1] === "futuro") { fechar(); return avisar("Mais para a frente. Volte quando avançar na história."); }
  abrir(i[0], [i[2], i[3]]);
}
async function carregar() { const [c, m] = await Promise.all([api("estado"), api("mapa")]); est.cfg = c; est.itens = m.itens; if (est.area) zonas = new Set(dentroDe(est.area)); $("#b-capitulo").textContent = `Capítulo ${c.capitulo}`; mapa?.pintar(); }
function entrada() { $("#app").hidden = true; $("#entrada").hidden = false; $("#pin").focus(); }
async function comecar() {
  await carregar(); $("#entrada").hidden = true; $("#app").hidden = false;
  est.areas ??= await fetch("/areas.json").then((r) => (r.ok ? r.json() : null)).catch(() => null);
  const a = guarda.ler("area", null); if (!mapa && a && a.t in NIVEL && dentroDe(a).length) { est.area = a; zonas = new Set(dentroDe(a)); }
  mapa ??= criarMapa(est, visivel, aoTocar, (t, n) => folhaArea({ t: t === "area" ? "bairro" : t, n }), guarda.ler("vista", null), (v) => { guarda.por("vista", v); placaArea(); });
  placaArea();
  if (!est.cfg.configurado) ir("voce");
}
$("#entrada").onsubmit = async (e) => {
  e.preventDefault(); const r = await api("entrar", { pin: $("#pin").value }), s = $("#erro-pin"); $("#pin").value = "";
  if (r.ok) { s.textContent = ""; document.activeElement.blur(); return comecar(); }
  s.textContent = r.status === 429 ? "Muitas tentativas. Espere 15 minutos." : r.status === 503 ? "O servidor ainda não tem senha configurada." : "Senha errada. Tente de novo.";
};
todos(".barra button").forEach((b) => (b.onclick = () => ir(b.dataset.tela)));
todos("[data-quem]").forEach((b) => (b.onclick = () => quemJoga(b.dataset.quem))); pintarQuem();
$("#b-capitulo").onclick = () => ir("voce"); $("#b-filtros").onclick = filtros; $("#b-area").onclick = () => folhaArea(est.area); $("#b-area-x").onclick = () => filtrarArea(null);
addEventListener("keydown", (e) => { if (e.key === "Escape") fechar(); });
comecar().catch(() => {});
if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
