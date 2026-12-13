// Troca as cores de um pedaço do mapa. Roda em segundo plano (Worker) para não travar o dedo; sem suporte, o fundo.js chama direto.
export const LADO = 640;
// cor de origem, cor nova. O que fica entre duas cores é misturado pela distância.
const CORES = `005b92 1b98ba,006090 1f9cbd,107098 2ca4c1,1a7aa2 38adc7,2088a8 4ab6cc,30a0b8 66c5d3,42b8c8 86d6dd,
fdeed6 69a881,f8e8d0 619f7a,f0e0c8 4f8d69,e8d8c0 427b59,e0d0b8 386b4b,d0c0a8 2b5840,b8a890 204733,f0e8c8 76a868,e8e0c0 67935a,f8f0d0 80b074,
ebe4f4 c6c3ce,e0d8e8 b6b2bf,cfc4ea a19dae,c8c0e0 9995a6,ffffff faf7f0,f8f8f8 f4f1ea,
fbe3b6 f5e6bd,f8dca4 f3dfaa,f9e6c2 efe6c6,ffd98c ecd3a4,fbd38a ead0a0,f4c86e ffe39a,f0c060 ffdf90`.split(",").map((p) => p.trim().split(" ").map((h) => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16))));
const tabela = new Uint32Array(1 << 18);   // 6 bits por canal; cada cor é calculada na primeira vez que aparece
function trocar(i) {
  const r = ((i >> 12) & 63) * 4 + 2, g = ((i >> 6) & 63) * 4 + 2, b = (i & 63) * 4 + 2; let w = 0, R = 0, G = 0, B = 0;
  for (const [o, d] of CORES) { const k = ((r - o[0]) ** 2 + (g - o[1]) ** 2 + (b - o[2]) ** 2 + 24) ** -2.3; w += k; R += k * d[0]; G += k * d[1]; B += k * d[2]; }
  return (tabela[i] = (255 << 24 | Math.round(B / w) << 16 | Math.round(G / w) << 8 | Math.round(R / w)) >>> 0);
}
/** Baixa o pedaço e devolve o canvas já pintado; null quando ele não existe na fonte (é só mar) ou deixou de ser preciso. */
export async function tingir(url, c, desistiu = () => false) {
  const r = await fetch(url); if (!r.ok || desistiu()) return null;
  const img = await createImageBitmap(await r.blob()); if (desistiu()) { img.close(); return null; }
  const k = c.getContext("2d", { willReadFrequently: true });
  k.imageSmoothingQuality = "high"; k.drawImage(img, 0, 0, LADO, LADO); img.close();
  const d = k.getImageData(0, 0, LADO, LADO), p = new Uint32Array(d.data.buffer); let antes = -1, cor = 0;
  for (let n = 0; n < p.length; n++) { const v = p[n]; if (v !== antes) { antes = v; const i = ((v & 252) << 10) | ((v >> 4) & 0xfc0) | ((v >> 18) & 63); cor = tabela[i] || trocar(i); } p[n] = cor; }
  k.putImageData(d, 0, 0); return c;
}
if (typeof document === "undefined") {
  const vivos = new Set();
  self.onmessage = async ({ data: [id, url] }) => {
    if (!url) return vivos.delete(id);
    vivos.add(id); let img = null;
    try { const c = await tingir(url, new OffscreenCanvas(LADO, LADO), () => !vivos.has(id)); img = c && c.transferToImageBitmap(); } catch { /* sem rede: fica a cor do mar */ }
    vivos.delete(id); self.postMessage([id, img], img ? [img] : []);
  };
}
