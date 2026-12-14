// Fundo do mapa em vetor, desenhado na placa de vídeo (WebGL 2). Cada quadro sai no tamanho exato da tela, então não existe
// pedaço para baixar nem imagem esticada: é nítido em qualquer zoom. Dados: Open GTA 6 Map (CC BY 4.0), preparados por vetor.mjs.
const ARQUIVO = "/leonida-1.bin", GRADE = 32, COLUNAS = 64;
const cor = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const C = Object.fromEntries(Object.entries({
  fundura: "#1b98ba", meio: "#2fa7c4", beira: "#58bfd1", raso: "#7fd2da", espuma: "#c4efec",
  terra: "#76ac79", parque: "#639c6d", mata: "#548a60", cidade: "#c9c6d1", piso: "#dbd8e0", areia: "#ebd3a5", areiaBorda: "#d9bd88",
  sombra: "#8783a0", predio: "#a39fb3", predioBorda: "#86819a", trilho: "#77738a", dormente: "#d9d6e2",
  rua: "#fbf8f1", ruaBorda: "#8d9c97", avenida: "#fff0bd", avenidaBorda: "#a8976b", estrada: "#ffd977", estradaBorda: "#a37b3c",
}).map(([k, v]) => [k, cor(v)]));
// [camada, largura em unidades do mapa, largura mínima na tela, zoom em que entra]
const VIA = { trilha: [0.26, 0.75, 1.7], rua: [0.4, 0.6, 0.5], avenida: [0.6, 1.1, -1], estrada: [0.5, 1.25, -1] };

const VS_AREA = `#version 300 es
in vec2 p; uniform vec3 T; uniform vec2 tela; uniform vec2 desvio; out highp vec2 u;
void main(){ u = p * .01; vec2 q = p * T.z + T.xy + desvio; gl_Position = vec4(q.x / tela.x * 2. - 1., 1. - q.y / tela.y * 2., 0., 1.); }`;
const RUIDO = `float h(vec2 p){ p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }`;
const FS_AREA = `#version 300 es
precision highp float; in highp vec2 u; uniform vec4 tinta; uniform vec2 grao; out vec4 o; ${RUIDO}
void main(){ float t = 1.; if (grao.x > 0.) t += (n(u * .35) - .5) * grao.x + (n(u * 2.2 + 7.) - .5) * grao.y; o = vec4(tinta.rgb * t * tinta.a, tinta.a); }`;
const VS_MAR = `#version 300 es
out vec2 t; void main(){ t = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(t * 2. - 1., 0., 1.); }`;
const FS_MAR = `#version 300 es
precision highp float; in vec2 t; uniform sampler2D fundo; uniform vec4 janela; uniform vec3 a, b, c; out vec4 o;
void main(){ float d = texture(fundo, vec2(janela.x + t.x * janela.z, janela.y + (1. - t.y) * janela.w)).r; d = sqrt(clamp(d, 0., 1.)); vec3 k = mix(c, b, smoothstep(.08, .55, d)); o = vec4(mix(k, a, smoothstep(.45, 1., d)), 1.); }`;
// Cada trecho de linha é uma pílula: a borda suave sai da conta de distância, sem depender da resolução.
const VS_LINHA = `#version 300 es
in vec4 ab; uniform vec3 T; uniform vec2 tela; uniform float meia; out vec2 v; flat out float L;
void main(){ vec2 a = ab.xy * T.z + T.xy, b = ab.zw * T.z + T.xy, e = b - a; L = length(e); vec2 d = L > 0. ? e / L : vec2(1, 0); float r = meia + 1.; vec2 c = vec2(gl_VertexID & 1, (gl_VertexID >> 1) & 1);
 v = vec2(mix(-r, L + r, c.x), mix(-r, r, c.y)); vec2 q = a + d * v.x + vec2(-d.y, d.x) * v.y; gl_Position = vec4(q.x / tela.x * 2. - 1., 1. - q.y / tela.y * 2., 0., 1.); }`;
const FS_LINHA = `#version 300 es
precision highp float; in vec2 v; flat in float L; uniform vec4 tinta; uniform float meia; out vec4 o;
void main(){ float d = length(vec2(v.x - clamp(v.x, 0., L), v.y)), k = clamp(meia - d + .5, 0., 1.) * tinta.a; if (k <= 0.) discard; o = vec4(tinta.rgb * k, k); }`;

/** Abre o pacote: desfaz os planos de bytes e devolve as linhas, os triângulos e a profundidade. */
async function abrir() {
  const r = await fetch(ARQUIVO); if (!r.ok) throw new Error("mapa " + r.status);
  const b = new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer()), tam = new DataView(b.buffer).getUint32(0, true), cab = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + tam))), partes = {}; let i = 4 + tam;
  for (const [nome, [n, planos]] of Object.entries(cab.partes)) {
    const s = new Uint32Array(n); let v = 0;
    for (let k = 0; k < n; k++) { let z = b[i + k]; for (let p = 1; p < planos; p++) z |= b[i + p * n + k] << (8 * p); v += z & 1 ? -((z + 1) >> 1) : z >> 1; s[k] = v; }
    partes[nome] = s; i += n * planos;
  }
  return { cab, partes };
}
/** Junta os trechos de linha por quadrado do mapa, para mandar desenhar só os que aparecem. */
function trechos(P, nome, fechada) {
  const n = P[nome + ".n"], x = P[nome + ".x"], y = P[nome + ".y"], q = x.length, de = new Uint32Array(q), ate = new Uint32Array(q), cel = new Uint16Array(q), conta = new Uint32Array(COLUNAS * COLUNAS + 1); let i = 0, m = 0;
  for (const tam of n) { for (let k = fechada ? 0 : 1; k < tam; k++) { const a = i + (k || tam) - 1, b = i + k, c = Math.floor((y[a] + y[b]) / 200 / GRADE) * COLUNAS + Math.floor((x[a] + x[b]) / 200 / GRADE); de[m] = a; ate[m] = b; cel[m++] = c; conta[c + 1]++; } i += tam; }
  for (let c = 0; c < COLUNAS * COLUNAS; c++) conta[c + 1] += conta[c];
  const onde = conta.slice(), s = new Uint16Array(m * 4); for (let k = 0; k < m; k++) { const o = onde[cel[k]]++ * 4; s[o] = x[de[k]]; s[o + 1] = y[de[k]]; s[o + 2] = x[ate[k]]; s[o + 3] = y[ate[k]]; }
  return { s, conta };
}

/** Cria o fundo dentro de `caixa`. `pronto` é chamado quando dá para desenhar; `falhou`, quando o aparelho não consegue. */
export function fundoVetor(caixa, pronto, falhou) {
  const tela = document.createElement("canvas"); tela.className = "fundo"; caixa.prepend(tela);
  const g = self.DecompressionStream && tela.getContext("webgl2", { alpha: false, antialias: true, depth: false, stencil: false, powerPreference: "high-performance" });
  if (!g) { tela.remove(); falhou(); return { desenhar() {} }; }
  let m = null, dados = null;
  function programa(vs, fs) {
    const p = g.createProgram(); for (const [t, f] of [[g.VERTEX_SHADER, vs], [g.FRAGMENT_SHADER, fs]]) { const s = g.createShader(t); g.shaderSource(s, f); g.compileShader(s); g.attachShader(p, s); }
    g.bindAttribLocation(p, 0, vs === VS_LINHA ? "ab" : "p"); g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS) && !g.isContextLost()) throw new Error(g.getProgramInfoLog(p) || "shader");
    const u = {}; for (let i = g.getProgramParameter(p, g.ACTIVE_UNIFORMS); i--; ) { const { name } = g.getActiveUniform(p, i); u[name] = g.getUniformLocation(p, name); } return { p, u };
  }
  const guarda = (tipo, v) => { const b = g.createBuffer(); g.bindBuffer(tipo, b); g.bufferData(tipo, v, g.STATIC_DRAW); return b; };
  function montar() {
    const { cab, partes: P } = dados, areas = {}, linhas = {};
    for (const k of ["terra", "raso", "parque", "cidade", "piso", "areia", "predio"]) {
      const x = P[k + ".x"], y = P[k + ".y"], v = new Uint16Array(x.length * 2); for (let i = 0; i < x.length; i++) { v[2 * i] = x[i]; v[2 * i + 1] = y[i]; }
      const a = g.createVertexArray(); g.bindVertexArray(a); guarda(g.ARRAY_BUFFER, v); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.UNSIGNED_SHORT, false, 0, 0); guarda(g.ELEMENT_ARRAY_BUFFER, P[k + ".i"]); areas[k] = [a, P[k + ".i"].length]; g.bindVertexArray(null);
    }
    const linha = (nome, de, fechada) => { const { s, conta } = trechos(P, de, fechada), a = g.createVertexArray(); g.bindVertexArray(a); const b = guarda(g.ARRAY_BUFFER, s); g.enableVertexAttribArray(0); g.vertexAttribDivisor(0, 1); linhas[nome] = { a, b, conta }; g.bindVertexArray(null); };
    linha("costa", "terra", true); for (const k of ["parque", "areia", "predio"]) linha(k, k, true);
    for (const k of ["costa_longe", "trilha", "trilha_longe", "rua", "rua_longe", "avenida", "avenida_longe", "estrada", "estrada_longe", "trilho", "dormente"]) linha(k, k, false);
    const t = g.createTexture(), [w, h] = cab.fundo; g.bindTexture(g.TEXTURE_2D, t); g.pixelStorei(g.UNPACK_ALIGNMENT, 1); g.texImage2D(g.TEXTURE_2D, 0, g.R8, w, h, 0, g.RED, g.UNSIGNED_BYTE, Uint8Array.from(P.fundo));
    for (const [k, v] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, v);
    m = { areas, linhas, cab, area: programa(VS_AREA, FS_AREA), linha: programa(VS_LINHA, FS_LINHA), mar: programa(VS_MAR, FS_MAR), vazio: g.createVertexArray() };
  }
  const desistir = (e) => { console.warn("mapa em vetor:", e?.message); m = null; tela.remove(); falhou(); };
  const comecar = async () => { try { dados = await abrir(); montar(); dados = null; pronto(); } catch (e) { desistir(e); } };
  tela.addEventListener("webglcontextlost", (e) => { e.preventDefault(); m = null; });   // o iPhone pode tirar a placa de vídeo do app em segundo plano
  tela.addEventListener("webglcontextrestored", comecar);
  comecar();

  return {
    /** ox, oy: onde fica o 0,0 do mapa na tela; k: pixels por unidade; w, h: tamanho da tela; d: densidade. */
    desenhar(ox, oy, k, w, h, d) {
      const W = Math.round(w * d), H = Math.round(h * d); if (tela.width !== W || tela.height !== H) { tela.width = W; tela.height = H; tela.style.width = w + "px"; tela.style.height = h + "px"; }
      if (!m || g.isContextLost()) return;
      const { cab, areas, linhas, area, linha, mar } = m, z = Math.log2(k), K = k * d, Tx = (ox + cab.x0 * k) * d, Ty = (oy + cab.y0 * k) * d, Tz = K / cab.f, longe = z < 2.1 ? "_longe" : "";
      g.viewport(0, 0, W, H); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);
      const [, , fx, fy, fw, fh] = cab.fundo; g.useProgram(mar.p); g.bindVertexArray(m.vazio); g.uniform4f(mar.u.janela, (-ox / k - fx) / fw, (-oy / k - fy) / fh, w / k / fw, h / k / fh);
      g.uniform3fv(mar.u.a, C.fundura); g.uniform3fv(mar.u.b, C.meio); g.uniform3fv(mar.u.c, C.beira); g.drawArrays(g.TRIANGLES, 0, 3);
      for (const p of [area, linha]) { g.useProgram(p.p); g.uniform3f(p.u.T, Tx, Ty, Tz); g.uniform2f(p.u.tela, W, H); }

      const pinta = (nome, tom, alfa = 1, grao = 0, dx = 0) => { const [a, n] = areas[nome]; g.useProgram(area.p); g.bindVertexArray(a); g.uniform4f(area.u.tinta, ...C[tom], alfa); g.uniform2f(area.u.grao, grao, grao * Math.min(1, Math.max(0, (z - 1.5) / 2))); g.uniform2f(area.u.desvio, dx, dx); g.drawElements(g.TRIANGLES, n, g.UNSIGNED_INT, 0); };
      const c0 = Math.max(0, Math.floor((-ox / k - cab.x0 - 4) / GRADE)), c1 = Math.min(COLUNAS - 1, Math.floor(((w - ox) / k - cab.x0 + 4) / GRADE)), l0 = Math.max(0, Math.floor((-oy / k - cab.y0 - 4) / GRADE)), l1 = Math.min(COLUNAS - 1, Math.floor(((h - oy) / k - cab.y0 + 4) / GRADE));
      /** largura em pixels de CSS */
      const risca = (nome, tom, largura) => {
        const { a, b, conta } = linhas[nome]; if (c1 < c0) return; g.useProgram(linha.p); g.bindVertexArray(a); g.bindBuffer(g.ARRAY_BUFFER, b); g.uniform4f(linha.u.tinta, ...C[tom], 1); g.uniform1f(linha.u.meia, (largura * d) / 2);
        for (let l = l0; l <= l1; l++) { const de = conta[l * COLUNAS + c0], n = conta[l * COLUNAS + c1 + 1] - de; if (n) { g.vertexAttribPointer(0, 4, g.UNSIGNED_SHORT, false, 0, de * 8); g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 4, n); } }
      };
      const via = ([u, min]) => Math.max(min, u * k), borda = Math.min(1.6, 0.35 + Math.max(0, z - 1) * 0.28);

      pinta("raso", "raso", 0.6); risca("costa" + longe, "espuma", Math.min(7, Math.max(1.6, 0.5 * k)));
      pinta("terra", "terra", 1, 0.05); pinta("cidade", "cidade", 1, 0.02); pinta("parque", "parque", 1, 0.07); pinta("areia", "areia", 1, 0.03); pinta("piso", "piso");
      if (z > 2) { risca("parque", "mata", Math.min(2, 0.1 * k)); risca("areia", "areiaBorda", Math.min(1.4, 0.07 * k)); }
      if (z > 1) { if (z > 3) pinta("predio", "sombra", 0.55, 0, 0.09 * K); pinta("predio", "predio"); if (z > 3) risca("predio", "predioBorda", Math.min(1.3, 0.05 * k)); }
      if (z > 1.5) risca("trilho", "trilho", Math.max(1, 0.2 * k)); if (z > 3) risca("dormente", "dormente", 0.09 * k);
      const usa = Object.keys(VIA).filter((v) => z >= VIA[v][2]), comuns = usa.filter((v) => v !== "estrada");
      if (z > 1.6) for (const v of comuns) risca(v + longe, v === "avenida" ? "avenidaBorda" : "ruaBorda", via(VIA[v]) + 2 * borda);
      for (const v of comuns) risca(v + longe, v === "avenida" ? "avenida" : "rua", via(VIA[v]));
      risca("estrada" + longe, "estradaBorda", via(VIA.estrada) + 2 * borda); risca("estrada" + longe, "estrada", via(VIA.estrada));
    },
  };
}
