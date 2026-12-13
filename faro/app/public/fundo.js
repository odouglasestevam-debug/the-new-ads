// Fundo do mapa: pega a versão diurna do Open GTA 6 Map (CC BY 4.0) e troca as cores no aparelho (tinta.js),
// para o visual do mapa impresso de Leonida: mar turquesa, terra verde com relevo, cidade cinza, praia areia.
import { LADO, tingir } from "/tinta.js";
const URL_BASE = "https://fbritoferreira.github.io/gta6/tiles/day/", espera = new Map();
let obra = null, conta = 0;
try { if (self.OffscreenCanvas && self.ImageBitmapRenderingContext) obra = new Worker("/tinta.js", { type: "module" }); } catch { /* aparelho antigo */ }
if (obra) {
  obra.onmessage = ({ data: [id, img] }) => { const e = espera.get(id); espera.delete(id); if (e) e(img); else img?.close(); };
  obra.onerror = () => { obra = null; for (const e of espera.values()) e(null); espera.clear(); };
}
async function pintar(c, url) {
  if (!obra) return tingir(url, c, () => !c.width);
  const id = (c.pedido = ++conta), img = await new Promise((ok) => { espera.set(id, ok); obra.postMessage([id, url]); });
  if (img) c.getContext("bitmaprenderer").transferFromImageBitmap(img);
}
function soltar({ tile: c }) {
  if (obra && espera.has(c.pedido)) { espera.delete(c.pedido); obra.postMessage([c.pedido]); }
  c.width = c.height = 0;   // o Safari do iPhone só devolve a memória do canvas assim
}
export function fundo() {
  const Camada = L.GridLayer.extend({
    createTile({ x, y, z }, pronto) { const c = document.createElement("canvas"); c.width = c.height = LADO; const fim = () => pronto(null, c); pintar(c, `${URL_BASE}${z}/${z},${y},${x}.webp`).then(fim, fim); return c; },
  });
  return new Camada({ tileSize: 256, minNativeZoom: 0, maxNativeZoom: 5, minZoom: -1, maxZoom: 7, noWrap: true, bounds: [[-1024, 0], [0, 1024]], keepBuffer: 1, updateWhenZooming: false }).on("tileunload", soltar);
}
