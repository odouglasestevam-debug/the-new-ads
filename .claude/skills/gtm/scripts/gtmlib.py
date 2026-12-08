"""Base comum da skill gtm: .env, credenciais e cliente da Tag Manager API v2."""
import json
import os
import sys

for _s in (sys.stdout, sys.stderr):
    try:
        _s.reconfigure(encoding="utf-8")
    except Exception:
        pass

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(SCRIPT_DIR, "..", "..", "..", ".."))
ENV_PATH = os.path.join(ROOT, ".env")

SCOPES = [
    "https://www.googleapis.com/auth/tagmanager.readonly",
    "https://www.googleapis.com/auth/tagmanager.edit.containers",
    "https://www.googleapis.com/auth/tagmanager.edit.containerversions",
    "https://www.googleapis.com/auth/tagmanager.publish",
]


def load_env():
    env = {}
    with open(ENV_PATH, encoding="utf-8") as f:
        for raw in f:
            line = raw.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.split("=", 1)
            env[k.strip()] = v.strip().strip('"').strip("'")
    return env


def service():
    from google.oauth2.credentials import Credentials
    from googleapiclient.discovery import build

    env = load_env()
    token = env.get("GTM_REFRESH_TOKEN")
    if not token:
        sys.exit("ERRO: GTM_REFRESH_TOKEN ausente. Rode scripts/oauth.py")
    creds = Credentials(
        None,
        refresh_token=token,
        client_id=env["GOOGLE_OAUTH_CLIENT_ID"],
        client_secret=env["GOOGLE_OAUTH_CLIENT_SECRET"],
        token_uri="https://oauth2.googleapis.com/token",
        scopes=SCOPES,
    )
    return build("tagmanager", "v2", credentials=creds, cache_discovery=False)


def out(obj):
    print(json.dumps(obj, ensure_ascii=False, indent=2))
