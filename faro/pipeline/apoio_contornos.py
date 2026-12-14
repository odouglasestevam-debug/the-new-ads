"""Faro, apoio (rodar uma vez): le as imagens de zoom maximo do Open GTA 6 Map (CC BY 4.0), separa cada cor em uma camada (mar, areia, cidade, rua, predio...)
e traca os contornos com precisao menor que um pixel, em tres niveis de detalhe. Grava dados-brutos/contornos/; depois app/vetor.mjs monta os arquivos do aparelho.
O mapa do jogo nao muda, entao a tarefa diaria nao refaz. Precisa de numpy, scipy, Pillow e contourpy. Uso: python pipeline/apoio_contornos.py [coluna,linha ...]"""
import concurrent.futures as F, functools, json, pathlib, struct, sys, time, urllib.error, urllib.request
import numpy as np
from PIL import Image
from scipy import ndimage as N
from contourpy import contour_generator, FillType
RAIZ = pathlib.Path(__file__).resolve().parent.parent; IMG = RAIZ / "dados-brutos" / "mapa5"; SAI = RAIZ / "dados-brutos" / "contornos"; URL = "https://fbritoferreira.github.io/gta6/tiles/day/5/5,{},{}.webp"
X0, Y0, COL, LIN, LADO = 192, 200, 13, 18, 32      # blocos de 32 x 32 unidades do mapa
P = 64; M = P; MAR = (4, 90, 146)                  # pixels por unidade e folga em volta do bloco
CLASSES = ["mar", "terra", "areia", "estrada", "cidade", "predio", "rua", "piso"]
TONS = [(0, (4, 90, 146)), (0, (12, 108, 156)), (0, (28, 124, 164)), (0, (36, 140, 176)), (0, (52, 164, 188)), (0, (68, 188, 204)), (0, (84, 204, 212)), (0, (60, 130, 150)),
        (1, (253, 238, 214)), (1, (240, 225, 200)), (1, (228, 212, 188)), (1, (214, 198, 174)), (2, (251, 214, 131)), (3, (244, 201, 107)), (4, (235, 228, 243)), (5, (207, 196, 234)), (5, (196, 186, 224)), (6, (255, 255, 255)), (7, (249, 245, 252))]
NIVEIS = (94, 103, 114, 127, 142, 160, 182)        # degraus de profundidade (canal verde da agua)

def tabela():
    g = np.stack(np.meshgrid(*[np.arange(64) * 4 + 2] * 3, indexing="ij"), -1).reshape(-1, 1, 3); t = np.array([c for _, c in TONS])[None]
    return np.array([k for k, _ in TONS], np.uint8)[((g - t) ** 2).sum(-1).argmin(1)]
TAB = tabela()

@functools.lru_cache(24)
def imagem(y, x):
    a = IMG / f"{y},{x}.webp"
    if not a.exists():
        if (IMG / f"{y},{x}.vazio").exists(): return None
        try: a.write_bytes(urllib.request.urlopen(urllib.request.Request(URL.format(y, x), headers={"User-Agent": "faro-uso-pessoal/0.2"}), timeout=40).read())
        except urllib.error.HTTPError as e:
            if e.code == 404: (IMG / f"{y},{x}.vazio").touch(); return None
            raise
    return np.asarray(Image.open(a).convert("RGB").resize((8 * P, 8 * P), Image.BOX))

DISCO = {r: np.hypot(*np.mgrid[-r:r + 1, -r:r + 1]) <= r + 0.3 for r in (1, 2, 3)}
abre = lambda m, r: N.binary_opening(m, DISCO[r]); fecha = lambda m, r: N.binary_closing(m, DISCO[r])
def perto(k, bom): return k[tuple(N.distance_transform_edt(~bom, return_distances=False, return_indices=True))]
def sem_cisco(m, area):
    r, n = N.label(m); t = np.bincount(r.ravel()); ruim = t < area; ruim[0] = False; return m & ~ruim[r]

def aneis(campo, corte, passo, minimo):
    """Contorno do campo no valor de corte, em unidades do mapa a partir do canto do bloco. Um bloco cheio volta como um quadrado."""
    g = contour_generator(z=campo, name="serial", fill_type=FillType.OuterOffset); sai = []
    for pts, off in zip(*g.filled(corte, 9.0)):
        pol = []
        for i, j in zip(off[:-1], off[1:]):
            r = pts[i:j - 1]; x, y = r[:, 0], r[:, 1]; area = abs((x * np.roll(y, -1) - y * np.roll(x, -1)).sum()) / 2 * passo * passo
            if area >= minimo: pol.append((r * passo).astype(np.float32))
            elif i == 0: break
        if pol: sai.append(pol)
    return sai

def bloco(cr):
    c, l = cr; lado = LADO * P + 2 * M; a = np.empty((lado + 14 * P, lado + 14 * P, 3), np.uint8); a[:] = MAR; tx, ty = (X0 + c * LADO) // 8 - 1, (Y0 + l * LADO) // 8 - 1
    for j in range(6):
        for i in range(6):
            t = imagem(ty + j, tx + i)
            if t is not None: a[j * 8 * P:(j + 1) * 8 * P, i * 8 * P:(i + 1) * 8 * P] = t
    o = 8 * P - M; a = a[o:o + lado, o:o + lado]; miolo = a[M:-M, M:-M]
    if (np.abs(miolo.astype(int) - MAR).max(-1) <= 4).all(): return cr, 0
    k = TAB[(a[..., 0].astype(int) >> 2 << 12) | (a[..., 1].astype(int) >> 2 << 6) | (a[..., 2] >> 2)]
    via = fecha(k == 3, 3); k = np.where(via, 3, k)
    # tira o filete claro da beira do mar e os halos finos entre duas cores: cada classe so vale onde tem corpo
    bom = np.zeros(k.shape, bool)
    for q, r in ((0, 1), (1, 2), (2, 2), (3, 2), (4, 3), (5, 2), (6, 3), (7, 3)): bom |= abre(k == q, r)
    k = perto(k, bom); verde = a[..., 1].astype(np.float32)
    agua = k == 0; r, n = N.label(agua)           # sombra escura de telhado tem cor de agua: some quando e pequena e escura
    if n:
        t = np.bincount(r.ravel()); med = np.bincount(r.ravel(), verde.ravel()) / np.maximum(t, 1); ruim = (t < 0.04 * P * P) | ((t < 0.35 * P * P) & (med < 150)); ruim[0] = False; tira = ruim[r]; k = perto(k, ~tira); agua = k == 0
    chao = perto(k, (k == 0) | (k == 1) | (k == 2) | (k == 4)); mar = chao == 0; seco = perto(chao, chao != 0) if (chao != 0).any() else np.ones_like(chao)
    fund = None
    if agua.any():
        miudo = N.binary_erosion(agua, DISCO[3]); miudo = miudo if miudo.any() else agua; v = verde[tuple(N.distance_transform_edt(~miudo, return_distances=False, return_indices=True))]; fund = N.gaussian_filter(v, 5)
    camadas = {"cidade": (seco == 4, 0.05), "areia": (seco == 2, 0.04), "mar": (mar, 0.02), **({f"fundo{i}": (mar & (fund < t), 0.25) for i, t in enumerate(NIVEIS[::-1])} if fund is not None else {}),
               "piso": (np.isin(k, (3, 6, 7)), 0.03), "rua": (np.isin(k, (3, 6)), 0.03), "estrada": (sem_cisco(k == 3, 0.05 * P * P), 0.03), "predio": (k == 5, 0.012)}
    partes, dados = [], []
    for nivel, f in (("a", 1), ("b", 4), ("c", 16)):
        for nome, (m, minimo) in camadas.items():
            if nivel == "c" and nome in ("predio", "piso"): continue
            z = m.astype(np.float32)
            if f > 1: n = z.shape[0] // f * f; z = z[:n, :n].reshape(n // f, f, n // f, f).mean((1, 3))
            z = N.gaussian_filter(z, {1: 1.3, 4: 0.7, 16: 0.5}[f]); corte = 0.5
            if nome in ("rua", "estrada") and f > 1: corte = 0.4 if f == 4 else 0.26     # de longe a rua fina nao pode sumir
            b = M // f; e = 1; z = z[b - e:z.shape[0] - b + e + 1, b - e:z.shape[1] - b + e + 1]      # um pixel de sobra, para os blocos se encostarem sem fresta
            if z.max() < corte: continue
            for pol in aneis(z, corte, f / P, minimo * (1 if f == 1 else 3 if f == 4 else 8)):
                partes.append([nivel + "." + nome, [len(r) for r in pol]]); dados += [r - e * f / P + (0.5 * f / P) for r in pol]
    cab = json.dumps(partes).encode(); (SAI / f"{c},{l}.bin").write_bytes(struct.pack("<I", len(cab)) + cab + b"".join(d.tobytes() for d in dados))
    # relevo: quanto a terra e mais escura ou mais clara que o normal, em baixa resolucao
    lum = a[M:-M, M:-M].astype(np.float32).mean(-1) / 235.0; so = N.binary_erosion(k == 1, DISCO[3])[M:-M, M:-M]; q = P // 2; d = LADO * 2; soma = (lum * so).reshape(d, q, d, q).sum((1, 3)); peso = so.reshape(d, q, d, q).sum((1, 3))
    np.savez_compressed(SAI / f"relevo-{c},{l}.npz", s=soma.astype(np.float32), p=peso.astype(np.float32))
    return cr, sum(len(d) for d in dados)

if __name__ == "__main__":
    IMG.mkdir(parents=True, exist_ok=True); SAI.mkdir(exist_ok=True); pedidos = [tuple(map(int, v.split(","))) for v in sys.argv[1:]] or [(c, l) for l in range(LIN) for c in range(COL)]; t = time.time()
    with F.ProcessPoolExecutor(6) as ex: r = list(ex.map(bloco, pedidos))
    print(len(pedidos), "blocos,", sum(1 for _, n in r if n), "com terra,", sum(n for _, n in r), "pontos,", round(time.time() - t), "s")
    if len(sys.argv) == 1:
        S = np.zeros((LIN * 64, COL * 64), np.float32); W = S.copy()
        for c, l in pedidos:
            f = SAI / f"relevo-{c},{l}.npz"
            if f.exists(): z = np.load(f); S[l * 64:l * 64 + 64, c * 64:c * 64 + 64] = z["s"]; W[l * 64:l * 64 + 64, c * 64:c * 64 + 64] = z["p"]
        S, W = N.gaussian_filter(S, 1.2), N.gaussian_filter(W, 1.2); larga = N.gaussian_filter(S, 6) / np.maximum(N.gaussian_filter(W, 6), 1e-3); v = np.where(W > 40, S / np.maximum(W, 1e-3), larga); v = np.where(v > 0.3, v, 1.0)
        base = np.median(v[W > 200]); r = np.clip((v / base - 1) * 400 + 170, 0, 255).reshape(LIN * 32, 2, COL * 32, 2).mean((1, 3)).astype(np.uint8); (SAI / "relevo.raw").write_bytes(r.tobytes()); Image.fromarray(r).save(SAI / "relevo.png"); print("relevo", v.shape, "base", round(float(base), 3))
