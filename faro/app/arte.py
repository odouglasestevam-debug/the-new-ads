"""Desenha a cena de entrada (public/entrada.svg) e os icones do app. Tudo geometrico e feito aqui: nenhum arquivo da Rockstar.
Uso: python arte.py   (precisa do Playwright, so para virar PNG)"""
import math, pathlib, random
P = pathlib.Path(__file__).resolve().parent / "public"; random.seed(6)
f = lambda v: f"{v:.1f}"
def folha(x, y, ang, comp, queda):
    """Folha de palmeira: nervura curva, com recortes embaixo."""
    ex, ey = x + math.cos(ang) * comp, y + math.sin(ang) * comp + queda; mx, my = x + math.cos(ang) * comp * .55, y + math.sin(ang) * comp * .75 - queda * .25
    pt = lambda t: ((1 - t) ** 2 * x + 2 * t * (1 - t) * mx + t * t * ex, (1 - t) ** 2 * y + 2 * t * (1 - t) * my + t * t * ey)
    n = 15; cima = [pt(i / n) for i in range(n + 1)]; baixo = []
    for i in range(n, 0, -1):
        t = i / n; a, b = pt(t), pt(t - .5 / n); larg = comp * .24 * math.sin(math.pi * min(1, t * .86 + .1)) ** .7; lado = 1 if ex > x else -1
        baixo += [(a[0] + lado * larg * .34, a[1] + larg), b]
    return "M" + "L".join(f"{f(a)} {f(b)}" for a, b in cima + baixo) + "Z"
def palmeira(x, base, alt, incl, esc=1.0):
    tx, ty = x + incl, base - alt; cx = x + incl * .15; w0, w1 = 7.5 * esc, 4 * esc
    d = f"M{f(x - w0)} {f(base)}Q{f(cx - w1)} {f(base - alt * .55)} {f(tx - w1)} {f(ty)}L{f(tx + w1)} {f(ty)}Q{f(cx + w0)} {f(base - alt * .55)} {f(x + w0)} {f(base)}Z"
    for g, c, q in [(-168, 1, .5), (-146, 1.08, .34), (-120, .95, .16), (-92, .82, .05), (-62, .95, .16), (-34, 1.08, .34), (-12, 1, .5), (14, .78, .62), (166, .78, .62)]:
        d += folha(tx, ty, math.radians(g + random.uniform(-5, 5)), 92 * esc * c, 92 * esc * q)
    return d
def farol(x, base, k):
    q = lambda *p: "M" + "L".join(f"{f(x + a * k)} {f(base - b * k)}" for a, b in p) + "Z"
    return q((-19, 0), (19, 0), (11, 112), (-11, 112)) + q((-17, 112), (17, 112), (17, 118), (-17, 118)) + q((-9, 136), (9, 136), (12, 141), (-12, 141)) + q((-12, 141), (12, 141), (0, 156)), (x, base - 127 * k)
def cena(w, h, hor, fx, k, sol, palmas, raio, anima=True):
    corpo, (lx, ly) = farol(fx, hor + 8 * k, k); s = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" preserveAspectRatio="xMidYMax slice">']
    s.append('<defs><linearGradient id="c" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#1f1f38"/><stop offset=".26" stop-color="#4a2f63"/><stop offset=".52" stop-color="#b34f9a"/><stop offset=".74" stop-color="#f4717c"/><stop offset=".92" stop-color="#ffb878"/><stop offset="1" stop-color="#ffdf80"/></linearGradient>'
      '<linearGradient id="m" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#8a3f7d"/><stop offset=".35" stop-color="#43305f"/><stop offset="1" stop-color="#191932"/></linearGradient><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#fff3c2"/><stop offset="1" stop-color="#ffcf7d"/></linearGradient>'
      f'<linearGradient id="fe" gradientUnits="userSpaceOnUse" x1="{f(lx)}" y1="0" x2="{f(lx - raio)}" y2="0"><stop stop-color="#fff1bf" stop-opacity=".85"/><stop offset="1" stop-color="#ffdf80" stop-opacity="0"/></linearGradient></defs>')
    if anima: s.append(f'<style>.g{{transform-origin:{f(lx)}px {f(ly)}px;animation:g 8s ease-in-out infinite alternate}}@keyframes g{{from{{transform:rotate(-5deg)}}to{{transform:rotate(17deg)}}}}@media (prefers-reduced-motion:reduce){{.g{{animation:none}}}}</style>')
    s.append(f'<rect width="{w}" height="{hor}" fill="url(#c)"/><circle cx="{sol[0]}" cy="{hor - sol[2]}" r="{sol[1]}" fill="url(#s)"/><rect y="{hor}" width="{w}" height="{h - hor}" fill="url(#m)"/>')
    for i in range(7):   # reflexo do sol no mar, mais largo e mais fraco perto de quem olha
        y = hor + 4 + i * i * (h - hor) / 62 + i * 3; l = sol[1] * (.95 - i * .1) * (1 + .25 * (i % 2)); s.append(f'<rect x="{f(sol[0] - l)}" y="{f(y)}" width="{f(2 * l)}" height="{f(2 + i * .6)}" rx="2" fill="#ffc98a" opacity="{.75 - i * .095:.2f}"/>')
    s.append(f'<path class="g" fill="url(#fe)" d="M{f(lx)} {f(ly)}L{f(lx - raio)} {f(ly - raio * .23)}L{f(lx - raio)} {f(ly + raio * .13)}Z"/>')
    s.append(f'<path fill="#1a1a30" d="M{f(fx - 78 * k)} {f(hor + 16 * k)}Q{f(fx - 40 * k)} {f(hor - 2 * k)} {f(fx)} {f(hor + 2 * k)}T{f(fx + 90 * k)} {f(hor + 16 * k)}Z"/><path fill="#1a1a30" d="{corpo}"/><circle cx="{f(lx)}" cy="{f(ly)}" r="{f(8.5 * k)}" fill="#fff1bf"/>')
    for p in palmas: s.append(f'<path fill="#15152a" d="{palmeira(*p)}"/>')
    return "\n".join(s) + "\n</svg>\n"
(P / "entrada.svg").write_text(cena(400, 560, 392, 262, .92, (150, 62, 22), [(22, 575, 345, 34, 1.15), (72, 575, 225, -22, .82), (392, 575, 300, -30, 1.0)], 330), "utf8")
ico = cena(512, 512, 372, 300, 1.75, (196, 112, 26), [(64, 540, 300, 34, 1.45)], 420, anima=False)
from playwright.sync_api import sync_playwright
from PIL import Image
with sync_playwright() as pw:
    b = pw.chromium.launch(channel="chrome"); pg = b.new_page(viewport={"width": 512, "height": 512}, device_scale_factor=2)
    pg.set_content(f"<style>*{{margin:0}}svg{{display:block;width:512px;height:512px}}</style>{ico}"); pg.screenshot(path=str(P / "icone-512.png")); b.close()
im = Image.open(P / "icone-512.png").convert("RGB")
for n in (512, 192, 180): im.resize((n, n), Image.LANCZOS).save(P / f"icone-{n}.png", optimize=True)
print("arte pronta", (P / "entrada.svg").stat().st_size, "bytes")
