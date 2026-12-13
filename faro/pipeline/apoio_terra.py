"""Faro, apoio (rodar uma vez): separa terra de agua pela cor do fundo do Open GTA 6 Map (CC BY 4.0) e grava pipeline/terra.z.
terra.z = 2048 x 2048 bits (cada um vale 16 m), comprimidos. O mapa do jogo nao muda, entao a tarefa diaria nao precisa refazer.
Precisa de Pillow. Uso: python pipeline/apoio_terra.py"""
import concurrent.futures as F, io, pathlib, urllib.error, urllib.request, zlib
from PIL import Image
SAI = pathlib.Path(__file__).with_name("terra.z"); Z, N = 1, 8; URL = "https://fbritoferreira.github.io/gta6/tiles/night/{z}/{z},{y},{x}.webp"

def baixar(p):
    try: return p, urllib.request.urlopen(urllib.request.Request(URL.format(z=Z, y=p[0], x=p[1]), headers={"User-Agent": "faro-uso-pessoal/0.2"}), timeout=40).read()
    except urllib.error.HTTPError as e:
        if e.code == 404: return p, None      # pedaco so de mar nao existe na fonte
        raise
mundo = Image.new("RGB", (256 * N, 256 * N), (9, 24, 44))
with F.ThreadPoolExecutor(6) as ex:
    for (y, x), b in ex.map(baixar, [(y, x) for y in range(N) for x in range(N)]):
        if b: mundo.paste(Image.open(io.BytesIO(b)).convert("RGB").resize((256, 256), Image.LANCZOS), (x * 256, y * 256))   # cada pedaco vem em 1024 px
bits = mundo.convert("RGB").tobytes(); lado = 256 * N; sai = bytearray(lado * lado // 8)
for i in range(lado * lado):
    if bits[3 * i] + bits[3 * i + 1] + bits[3 * i + 2] > 105: sai[i >> 3] |= 1 << (i & 7)
SAI.write_bytes(zlib.compress(bytes(sai), 9)); print("terra:", sum(b.bit_count() for b in sai), "de", lado * lado, "celulas,", SAI.stat().st_size // 1024, "KB")
