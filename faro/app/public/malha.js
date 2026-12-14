// Abre os pacotes do mapa em vetor (feitos por vetor.mjs) em segundo plano, para o dedo não travar enquanto o detalhe chega.
async function abrir(url) {
  const r = await fetch(url); if (!r.ok) throw new Error(`${url} ${r.status}`);
  const b = new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer()), tam = new DataView(b.buffer).getUint32(0, true), { partes, ...cab } = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + tam))), P = {}; let i = 4 + tam;
  for (const [nome, n, planos] of partes) {   // cada número é a diferença para o anterior, com os bytes em planos separados
    const s = new Uint32Array(n); let v = 0;
    for (let k = 0; k < n; k++) { let z = 0; for (let p = planos - 1; p >= 0; p--) z = z * 256 + b[i + p * n + k]; v += z & 1 ? -(z + 1) / 2 : z / 2; s[k] = v; }
    P[nome] = s; i += n * planos;
  }
  return { cab, P };
}
/** Pontos, triângulos e traços prontos para a placa de vídeo. fi e fs viram o começo de cada faixa. */
function malha(P) {
  const { x, y, s } = P, v = new Uint16Array(x.length * 2), t = new Uint16Array(s.length * 2), soma = (f) => { const r = new Uint32Array(f.length + 1); for (let i = 0; i < f.length; i++) r[i + 1] = r[i] + f[i]; return r; };
  for (let i = 0; i < x.length; i++) { v[2 * i] = x[i]; v[2 * i + 1] = y[i]; } for (let i = 0; i < s.length; i++) { t[2 * i] = x[s[i]]; t[2 * i + 1] = y[s[i]]; }
  return { v, i: P.i, t, fi: soma(P.fi), fs: soma(P.fs) };
}
self.onmessage = async ({ data: url }) => {
  try {
    const { cab, P } = await abrir(url), m = malha(P), relevo = P.relevo && Uint8Array.from(P.relevo);
    self.postMessage({ url, cab, m, relevo }, [...Object.values(m).map((a) => a.buffer), ...(relevo ? [relevo.buffer] : [])]);
  } catch (e) { self.postMessage({ url, erro: String(e?.message || e) }); }
};
