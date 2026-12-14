// Fundo do mapa em vetor, desenhado na placa de vídeo (WebGL 2). Cada quadro sai no tamanho exato da tela: nítido em qualquer zoom,
// sem imagem esticada e sem esperar pedaço. Contornos tirados do Open GTA 6 Map (CC BY 4.0) por apoio_contornos.py e vetor.mjs.
const PASTA = "/m1/", PERTO = 3.5, LONGE = 1, GUARDA = 40;
const cor = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const C = Object.fromEntries(Object.entries({
  terra: "#76ac79", cidade: "#c9c6d1", areia: "#ebd2a3", piso: "#dfdce5", rua: "#fbf8f1", ruaBorda: "#a9a6b4", estrada: "#ffd46e", estradaBorda: "#b98432", predio: "#a5a1b4", predioBorda: "#837e98", sombra: "#9d99af", espuma: "#d3f3ef",
  mar: "#8cdae0", fundo0: "#75cfd9", fundo1: "#5ec3d2", fundo2: "#49b6ca", fundo3: "#38abc4", fundo4: "#2ca2bf", fundo5: "#229cbc", fundo6: "#1b98ba",
}).map(([k, v]) => [k, cor(v)]));

const POSICAO = "gl_Position = vec4(q.x / tela.x * 2. - 1., 1. - q.y / tela.y * 2., 0., 1.);";
const VS_AREA = `#version 300 es
in vec2 p; uniform vec3 T; uniform vec2 tela; void main(){ vec2 q = p * T.z + T.xy; ${POSICAO} }`;
const FS_AREA = `#version 300 es
precision mediump float; uniform vec4 tinta; out vec4 o; void main(){ o = tinta; }`;
// Primeira passada: mar aberto onde não há bloco; nos blocos, terra verde com relevo (a água entra por cima, em camadas).
const VS_CHAO = `#version 300 es
out highp vec2 t; void main(){ t = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(t * 2. - 1., 0., 1.); }`;
const FS_CHAO = `#version 300 es
precision highp float; in highp vec2 t; uniform sampler2D relevo, tem; uniform vec4 janela; uniform vec2 px; uniform vec3 terra, mar; out vec4 o;
float ha(vec2 u){ return u == clamp(u, 0., 1.) ? texture(tem, u).r : 0.; }
void main(){ vec2 u = janela.xy + vec2(t.x, 1. - t.y) * janela.zw; float a = min(min(ha(u + px), ha(u - px)), min(ha(u + vec2(px.x, -px.y)), ha(u + vec2(-px.x, px.y))));
 float r = (texture(relevo, u).r * 255. - 170.) / 400.; r = clamp(r * 1.5, -.4, .14);
 o = vec4(mix(mar, terra * (1. + r), step(.5, a)), 1.); }`;
// Cada trecho de beira é uma pílula: a borda suave sai da conta de distância, sem depender da resolução.
const VS_TRACO = `#version 300 es
in vec4 p; uniform vec3 T; uniform vec2 tela; uniform float meia; out vec2 v; flat out float L;
void main(){ vec2 a = p.xy * T.z + T.xy, b = p.zw * T.z + T.xy, e = b - a; L = length(e); vec2 d = L > 0. ? e / L : vec2(1, 0); float r = meia + 1.; vec2 c = vec2(gl_VertexID & 1, (gl_VertexID >> 1) & 1);
 v = vec2(mix(-r, L + r, c.x), mix(-r, r, c.y)); vec2 q = a + d * v.x + vec2(-d.y, d.x) * v.y; ${POSICAO} }`;
const FS_TRACO = `#version 300 es
precision highp float; in vec2 v; flat in float L; uniform vec4 tinta; uniform float meia; out vec4 o;
void main(){ float k = clamp(meia - length(vec2(v.x - clamp(v.x, 0., L), v.y)) + .5, 0., 1.) * min(1., 2. * meia); if (k <= 0.) discard; o = vec4(tinta.rgb * k, k); }`;

/** Cria o fundo dentro de `caixa`. `mudou` pede um novo desenho; `falhou` avisa que o aparelho não consegue. */
export function fundoVetor(caixa, mudou, falhou) {
  const tela = document.createElement("canvas"); tela.className = "fundo"; caixa.prepend(tela); let g = null, obra = null;
  try { if (self.DecompressionStream) { g = tela.getContext("webgl2", { antialias: false, depth: false, stencil: false, powerPreference: "high-performance" }); obra = g && new Worker("/malha.js", { type: "module" }); } } catch { /* aparelho antigo */ }
  let base = null, medio = null, blocos = new Map(), vivo = true, liso = null, descanso = 0, ultimo = null;
  const desistir = (e) => { if (!vivo) return; vivo = false; console.warn("mapa em vetor:", e); obra?.terminate(); tela.remove(); falhou(); };
  if (!g || !obra) { setTimeout(() => desistir("sem WebGL 2")); return { desenhar() {} }; }

  function programa(vs, fs) {
    const p = g.createProgram(); for (const [t, f] of [[g.VERTEX_SHADER, vs], [g.FRAGMENT_SHADER, fs]]) { const s = g.createShader(t); g.shaderSource(s, f); g.compileShader(s); g.attachShader(p, s); }
    g.bindAttribLocation(p, 0, "p"); g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS) && !g.isContextLost()) throw new Error(g.getProgramInfoLog(p) || "shader");
    const u = {}; for (let i = g.getProgramParameter(p, g.ACTIVE_UNIFORMS); i--; ) { const { name } = g.getActiveUniform(p, i); u[name] = g.getUniformLocation(p, name); } return { p, u };
  }
  const guardar = (tipo, v) => { const b = g.createBuffer(); g.bindBuffer(tipo, b); g.bufferData(tipo, v, g.STATIC_DRAW); return b; };
  function subir({ v, i, t, fi, fs }) {
    const area = g.createVertexArray(); g.bindVertexArray(area); const bv = guardar(g.ARRAY_BUFFER, v); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.UNSIGNED_SHORT, false, 0, 0); const bi = guardar(g.ELEMENT_ARRAY_BUFFER, i); g.bindVertexArray(null);
    const traco = g.createVertexArray(); g.bindVertexArray(traco); const bt = guardar(g.ARRAY_BUFFER, t); g.enableVertexAttribArray(0); g.vertexAttribDivisor(0, 1); g.bindVertexArray(null);
    return { area, traco, bt, fi, fs, soltar() { for (const b of [bv, bi, bt]) g.deleteBuffer(b); for (const a of [area, traco]) g.deleteVertexArray(a); } };
  }
  function textura(v, w, h, filtro) { const t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); g.pixelStorei(g.UNPACK_ALIGNMENT, 1); g.texImage2D(g.TEXTURE_2D, 0, g.R8, w, h, 0, g.RED, g.UNSIGNED_BYTE, v); for (const [k, x] of [[g.TEXTURE_MIN_FILTER, filtro], [g.TEXTURE_MAG_FILTER, filtro], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, x); return t; }
  obra.onmessage = ({ data: { url, cab, m, relevo, erro } }) => {
    if (g.isContextLost()) return;
    if (url.endsWith("medio.bin")) { if (!erro) { medio = subir(m); mudou(); } return; }   // se falhar, o desenho de longe segura o lugar
    if (!url.endsWith("longe.bin")) { const n = url.slice(PASTA.length, -4); if (erro) { blocos.set(n, { erro: performance.now() }); return; } blocos.set(n, { m: subir(m) }); return mudou(); }
    if (erro) return desistir(erro);
    try {
      const tem = new Uint8Array(cab.col * cab.lin), lista = new Set(); for (const b of cab.blocos) { const [c, l] = b.split(","); tem[l * cab.col + +c] = 255; lista.add(`${c}-${l}`); }
      base = { ...cab, lista, longe: subir(m), relevo: textura(relevo, ...cab.relevo, g.LINEAR), tem: textura(tem, cab.col, cab.lin, g.NEAREST), area: programa(VS_AREA, FS_AREA), traco: programa(VS_TRACO, FS_TRACO), chao: programa(VS_CHAO, FS_CHAO), vazio: g.createVertexArray() };
    } catch (e) { return desistir(e?.message); }
    obra.postMessage(PASTA + "medio.bin"); mudou(); adiantar([...base.lista]);
  };
  obra.onerror = (e) => desistir(e.message || "worker");
  tela.addEventListener("webglcontextlost", (e) => { e.preventDefault(); base = medio = liso = null; blocos.clear(); });   // o iPhone pode tirar a placa de vídeo do app em segundo plano
  tela.addEventListener("webglcontextrestored", () => obra.postMessage(PASTA + "longe.bin"));
  document.addEventListener("visibilitychange", () => { if (!document.hidden) mudou(); });
  obra.postMessage(PASTA + "longe.bin");
  /** Com o app parado, guarda o detalhe do mapa inteiro no aparelho (uma vez só), para o zoom nunca esperar a rede. */
  let adiantou = false;
  async function adiantar(lista) { if (adiantou || !navigator.serviceWorker?.controller) return; adiantou = true; await new Promise((ok) => setTimeout(ok, 4000)); for (const n of lista) { try { await (await fetch(`${PASTA}${n}.bin`, { priority: "low" })).arrayBuffer(); } catch { return; } } }
  function bloco(n, agora) {
    const b = blocos.get(n); if (b?.m) { b.uso = agora; return b.m; }
    if (!b || (b.erro && agora - b.erro > 5000)) { blocos.set(n, {}); obra.postMessage(`${PASTA}${n}.bin`); } return null;
  }
  function faxina() { const v = [...blocos].filter(([, b]) => b.m); if (v.length <= GUARDA) return; v.sort((a, b) => a[1].uso - b[1].uso); for (const [n, b] of v.slice(0, v.length - GUARDA)) { b.m.soltar(); blocos.delete(n); } }

  function pintarTudo(ox, oy, k, w, h, d, W, H) {
    const { x0, y0, col, lin, lado, fa, fb, camadas, lista, area, traco, chao } = base, z = Math.log2(k), agora = performance.now(), LW = col * lado, LH = lin * lado;
    g.viewport(0, 0, W, H); g.disable(g.BLEND); g.useProgram(chao.p); g.bindVertexArray(base.vazio); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, base.relevo); g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_2D, base.tem); g.uniform1i(chao.u.relevo, 0); g.uniform1i(chao.u.tem, 1);
    g.uniform4f(chao.u.janela, (-ox / k - x0) / LW, (-oy / k - y0) / LH, w / k / LW, h / k / LH); g.uniform2f(chao.u.px, 1.2 / (k * d) / LW, 1.2 / (k * d) / LH); g.uniform3fv(chao.u.terra, C.terra); g.uniform3fv(chao.u.mar, C.fundo6); g.drawArrays(g.TRIANGLES, 0, 3);

    const c0 = Math.max(0, Math.floor((-ox / k - x0) / lado)), c1 = Math.min(col - 1, Math.floor(((w - ox) / k - x0) / lado)), l0 = Math.max(0, Math.floor((-oy / k - y0) / lado)), l1 = Math.min(lin - 1, Math.floor(((h - oy) / k - y0) / lado)); if (c1 < c0 || l1 < l0) return;
    // de perto, cada bloco com o próprio detalhe; enquanto ele não chega, o desenho de média distância segura o lugar
    const perto = [], geral = []; if (z >= PERTO - 0.9) for (let l = l0; l <= l1; l++) for (let c = c0; c <= c1; c++) if (lista.has(`${c}-${l}`)) { const m = bloco(`${c}-${l}`, agora); if (z >= PERTO) m ? perto.push([m, c, l]) : geral.push([l, c, c]); }
    if (z < PERTO) for (let l = l0; l <= l1; l++) geral.push([l, c0, c1]); faxina();
    const G = z < LONGE || !medio ? base.longe : medio, meio = [(ox + (x0 - 0.5) * k) * d, (oy + (y0 - 0.5) * k) * d, (k * d) / fb];
    const daArea = (T, de, ate) => { if (ate > de) { g.uniform3f(area.u.T, ...T); g.drawElements(g.TRIANGLES, ate - de, g.UNSIGNED_INT, de * 4); } }, doTraco = (T, b, de, ate) => { if (ate > de) { g.uniform3f(traco.u.T, ...T); g.bindBuffer(g.ARRAY_BUFFER, b); g.vertexAttribPointer(0, 4, g.UNSIGNED_SHORT, false, 0, de * 8); g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 4, ate - de); } };
    const lugar = (c, l, dx = 0) => [(ox + (x0 + c * lado - 0.5 + dx) * k) * d, (oy + (y0 + l * lado - 0.5 + dx) * k) * d, (k * d) / fa];
    const pinta = (nome, tom = nome, dx = 0) => {
      const n = camadas.indexOf(nome), f = n * lin * col; g.useProgram(area.p); g.uniform2f(area.u.tela, W, H); g.uniform4f(area.u.tinta, ...C[tom], 1);
      if (geral.length) { g.bindVertexArray(G.area); const T = [meio[0] + dx * k * d, meio[1] + dx * k * d, meio[2]]; for (const [l, a, b] of geral) daArea(T, G.fi[f + l * col + a], G.fi[f + l * col + b + 1]); }
      for (const [m, c, l] of perto) { g.bindVertexArray(m.area); daArea(lugar(c, l, dx), m.fi[n], m.fi[n + 1]); }
    };
    const risca = (nome, tom, largura) => {
      const n = camadas.indexOf(nome), f = n * lin * col; g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); g.useProgram(traco.p); g.uniform2f(traco.u.tela, W, H); g.uniform4f(traco.u.tinta, ...C[tom], 1); g.uniform1f(traco.u.meia, (largura * d) / 2);
      if (geral.length) { g.bindVertexArray(G.traco); for (const [l, a, b] of geral) doTraco(meio, G.bt, G.fs[f + l * col + a], G.fs[f + l * col + b + 1]); }
      for (const [m, c, l] of perto) { g.bindVertexArray(m.traco); doTraco(lugar(c, l), m.bt, m.fs[n], m.fs[n + 1]); } g.disable(g.BLEND);
    };
    pinta("cidade"); pinta("areia"); pinta("mar"); for (let i = 0; i < 7; i++) pinta("fundo" + i); risca("mar", "espuma", Math.min(2.6, 0.7 + Math.max(0, z - 0.5) * 0.35));
    if (z >= LONGE) pinta("piso"); const fio = Math.min(2.4, Math.max(0, z - 1.6) * 0.75);
    if (fio > 0.2) risca("rua", "ruaBorda", fio); pinta("rua"); if (fio > 0.2) risca("estrada", "estradaBorda", fio); pinta("estrada");
    if (z >= LONGE) { if (z > 3) { g.enable(g.BLEND); g.blendEquation(g.MIN); pinta("predio", "sombra", 0.07); g.blendEquation(g.FUNC_ADD); g.disable(g.BLEND); } pinta("predio"); if (z > 3) risca("predio", "predioBorda", Math.min(1.5, (z - 2.6) * 0.6)); }
  }
  /** Borda suavizada em tela cheia pesa: enquanto o mapa se mexe vai direto; quando para, desenha uma vez mais com 4 amostras por ponto. */
  function suavizar(W, H) {
    if (liso?.W === W && liso.H === H) return liso.f; if (liso) { g.deleteFramebuffer(liso.f); g.deleteRenderbuffer(liso.r); }
    const f = g.createFramebuffer(), r = g.createRenderbuffer(); g.bindRenderbuffer(g.RENDERBUFFER, r); g.renderbufferStorageMultisample(g.RENDERBUFFER, Math.min(4, g.getParameter(g.MAX_SAMPLES)), g.RGBA8, W, H);
    g.bindFramebuffer(g.FRAMEBUFFER, f); g.framebufferRenderbuffer(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.RENDERBUFFER, r); const ok = g.checkFramebufferStatus(g.FRAMEBUFFER) === g.FRAMEBUFFER_COMPLETE; liso = { f: ok ? f : null, r, W, H }; return liso.f;
  }
  function parado() {
    if (!base || !ultimo || g.isContextLost()) return; const W = tela.width, H = tela.height, f = suavizar(W, H); if (!f) return g.bindFramebuffer(g.FRAMEBUFFER, null);
    g.bindFramebuffer(g.FRAMEBUFFER, f); pintarTudo(...ultimo, W, H); g.bindFramebuffer(g.READ_FRAMEBUFFER, f); g.bindFramebuffer(g.DRAW_FRAMEBUFFER, null); g.blitFramebuffer(0, 0, W, H, 0, 0, W, H, g.COLOR_BUFFER_BIT, g.NEAREST); g.invalidateFramebuffer(g.READ_FRAMEBUFFER, [g.COLOR_ATTACHMENT0]); g.bindFramebuffer(g.FRAMEBUFFER, null);
  }

  return {
    /** ox, oy: onde fica o 0,0 do mapa na tela; k: pixels por unidade do mapa; w, h: tamanho da tela; d: densidade. */
    desenhar(ox, oy, k, w, h, d) {
      if (!vivo) return; const W = Math.round(w * d), H = Math.round(h * d); if (tela.width !== W || tela.height !== H) { tela.width = W; tela.height = H; tela.style.width = w + "px"; tela.style.height = h + "px"; }
      if (!base || g.isContextLost()) return;
      pintarTudo(ox, oy, k, w, h, d, W, H); ultimo = [ox, oy, k, w, h, d]; clearTimeout(descanso); descanso = setTimeout(parado, 110);
    },
  };
}
