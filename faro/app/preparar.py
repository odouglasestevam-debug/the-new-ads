"""Gera o manifesto e o .dev.vars de teste local (a senha de verdade e secret do Worker). Uso: python preparar.py"""
import json, pathlib, secrets
R = pathlib.Path(__file__).resolve().parent; P = R / "public"
(P / "manifest.webmanifest").write_text(json.dumps({"name": "Faro", "short_name": "Faro", "start_url": "/", "display": "standalone", "background_color": "#1f1f38", "theme_color": "#1f1f38", "lang": "pt-BR",
    "icons": [{"src": f"/icone-{n}.png", "sizes": f"{n}x{n}", "type": "image/png"} for n in (192, 512)]}), "utf8")
v = R / ".dev.vars"
if not v.exists(): v.write_text(f"PIN=246810\nSESSAO={secrets.token_hex(32)}\n", "utf8")
