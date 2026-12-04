"""Tira o fundo branco da foto de produto (flood fill a partir da borda) e salva PNG transparente, cortado rente.

Uso: python recortar.py <origem> <destino.png>
"""
import sys
from PIL import Image, ImageDraw, ImageFilter, ImageChops

SENT = (255, 0, 255)


def recortar(src, dst, thresh=28):
    im = Image.open(src).convert("RGB")
    w, h = im.size
    work = im.copy()
    pts = []
    step = max(1, min(w, h) // 40)
    for x in range(0, w, step):
        pts += [(x, 0), (x, h - 1)]
    for y in range(0, h, step):
        pts += [(0, y), (w - 1, y)]
    for p in pts:
        r, g, b = work.getpixel(p)
        if (r, g, b) != SENT and min(r, g, b) > 225:
            ImageDraw.floodfill(work, p, SENT, thresh=thresh)
    diff = ImageChops.difference(work, Image.new("RGB", (w, h), SENT)).convert("L")
    alpha = diff.point(lambda v: 0 if v == 0 else 255)
    alpha = alpha.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.8))
    out = im.convert("RGBA")
    out.putalpha(alpha)
    bbox = alpha.getbbox()
    if bbox:
        out = out.crop(bbox)
    out.save(dst)
    return out.size


if __name__ == "__main__":
    print(recortar(sys.argv[1], sys.argv[2]))
