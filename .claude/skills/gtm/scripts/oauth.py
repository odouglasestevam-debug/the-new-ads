#!/usr/bin/env python3
"""
Gera o refresh token da Tag Manager API e grava GTM_REFRESH_TOKEN no .env da raiz.
Usa o mesmo OAuth client do Google Ads/Calendar (GOOGLE_OAUTH_CLIENT_ID/SECRET).

Uso: python oauth.py
"""
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gtmlib import ENV_PATH, SCOPES, load_env  # noqa: E402

os.environ["OAUTHLIB_RELAX_TOKEN_SCOPE"] = "1"


def save_token(token):
    with open(ENV_PATH, encoding="utf-8") as f:
        text = f.read()
    line = f'GTM_REFRESH_TOKEN="{token}"'
    if re.search(r"^GTM_REFRESH_TOKEN=.*$", text, flags=re.M):
        text = re.sub(r"^GTM_REFRESH_TOKEN=.*$", line, text, flags=re.M)
    else:
        block = "\n# Google Tag Manager (API, mesmo OAuth client acima; skill gtm)\n" + line + "\n"
        anchor = re.search(r"^GOOGLE_OAUTH_CLIENT_SECRET=.*$", text, flags=re.M)
        if anchor:
            text = text[: anchor.end()] + "\n" + block + text[anchor.end():]
        else:
            text = text.rstrip("\n") + "\n" + block
    with open(ENV_PATH, "w", encoding="utf-8") as f:
        f.write(text)


def main():
    from google_auth_oauthlib.flow import InstalledAppFlow

    env = load_env()
    cid, secret = env.get("GOOGLE_OAUTH_CLIENT_ID"), env.get("GOOGLE_OAUTH_CLIENT_SECRET")
    if not cid or not secret:
        sys.exit("ERRO: GOOGLE_OAUTH_CLIENT_ID/SECRET nao estao no .env da raiz")
    flow = InstalledAppFlow.from_client_config(
        {"installed": {
            "client_id": cid, "client_secret": secret,
            "auth_uri": "https://accounts.google.com/o/oauth2/auth",
            "token_uri": "https://oauth2.googleapis.com/token",
        }},
        scopes=SCOPES,
    )
    creds = flow.run_local_server(
        host="127.0.0.1", port=0, open_browser=True, access_type="offline", prompt="consent",
        authorization_prompt_message="Abrindo o navegador pra autorizar o Tag Manager:\n{url}\n",
        success_message="Autorizado. Pode fechar esta aba e voltar pro Claude.",
    )
    if not creds.refresh_token:
        sys.exit("ERRO: o Google nao devolveu refresh token")
    save_token(creds.refresh_token)
    print("OK: GTM_REFRESH_TOKEN gravado no .env da raiz")


if __name__ == "__main__":
    main()
