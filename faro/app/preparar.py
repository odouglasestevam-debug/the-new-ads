"""Gera manifesto, icones e o .dev.vars de teste local (a senha de verdade e secret do Worker). Uso: python preparar.py"""
import json, pathlib, secrets
from PIL import Image, ImageDraw, ImageFilter
R = pathlib.Path(__file__).resolve().parent; P = R / "public"; S = 1024
im = Image.new("RGB", (S, S), "#0a172d"); b = Image.new("RGBA", (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(b)
for lado in (-200, 1224): d.polygon([(512, 360), (lado, 120), (lado, 600)], fill=(255, 210, 122, 120))
b = b.filter(ImageFilter.GaussianBlur(14)); im.paste(b, (0, 0), b); d = ImageDraw.Draw(im)
d.polygon([(440, 440), (584, 440), (640, 860), (384, 860)], fill="#eaf0f7"); d.rounded_rectangle((452, 290, 572, 420), 18, fill="#ffd27a")
d.rectangle((420, 420, 604, 448), fill="#eaf0f7"); d.polygon([(440, 290), (584, 290), (512, 216)], fill="#eaf0f7")
for n in (512, 192, 180): im.resize((n, n), Image.LANCZOS).save(P / f"icone-{n}.png")
(P / "manifest.webmanifest").write_text(json.dumps({"name": "Faro", "short_name": "Faro", "start_url": "/", "display": "standalone", "background_color": "#0a172d", "theme_color": "#0a172d", "lang": "pt-BR",
    "icons": [{"src": f"/icone-{n}.png", "sizes": f"{n}x{n}", "type": "image/png"} for n in (192, 512)]}), "utf8")
v = R / ".dev.vars"
if not v.exists(): v.write_text(f"PIN=246810\nSESSAO={secrets.token_hex(32)}\n", "utf8")
