"""Publica o Faro no Cloudflare Pages (projeto meu-faro). Nunca mexe em outro projeto da conta.
1) Worker faro-save guarda o save (Durable Object). 2) Projeto Pages serve o app e a /api.
A senha fica em FARO_PIN no .env da raiz e vira segredo do projeto; trocar la e rodar de novo troca no ar (e desloga os aparelhos do dono).
Os amigos entram por codigo, criado na tela Voce. Trocar FARO_SESSAO invalida todos os codigos: so se precisar derrubar todo mundo.
Uso: python publicar.py"""
import json, os, pathlib, re, shutil, subprocess, tempfile, urllib.error, urllib.request
APP = pathlib.Path(__file__).resolve().parent; ENV = APP.parent.parent / ".env"; PROJETO, DATA = "meu-faro", "2026-11-01"
txt = ENV.read_text("utf8"); env = {k: v.strip().strip('"').strip("'") for k, v in re.findall(r"^([A-Z_]+)=(.*)$", txt, re.M)}
if not env.get("FARO_PIN") or not env.get("FARO_SESSAO"): raise SystemExit("faltam FARO_PIN e FARO_SESSAO no .env da raiz")
conta = env["CLOUDFLARE_ACCOUNT_ID"]; amb = {**os.environ, "CLOUDFLARE_API_TOKEN": env["CLOUDFLARE_API_TOKEN"], "CLOUDFLARE_ACCOUNT_ID": conta, "WRANGLER_SEND_METRICS": "false"}
def api(metodo, rota, corpo=None):
    r = urllib.request.Request(f"https://api.cloudflare.com/client/v4/accounts/{conta}{rota}", method=metodo, data=json.dumps(corpo).encode() if corpo else None, headers={"Authorization": "Bearer " + env["CLOUDFLARE_API_TOKEN"], "Content-Type": "application/json"})
    try: return json.load(urllib.request.urlopen(r, timeout=40))["result"]
    except urllib.error.HTTPError as e:
        if e.code == 404: return None
        raise SystemExit(f"Cloudflare recusou {metodo} {rota.split('?')[0]}: {e.code} {[x.get('message') for x in json.loads(e.read() or b'{}').get('errors', [])]}")
def wr(args, pasta):
    p = subprocess.run(f"npx --yes wrangler@4.131.0 {args}", cwd=pasta, env=amb, shell=True, capture_output=True, text=True, encoding="utf8", errors="replace", timeout=400)
    if p.returncode: raise SystemExit(f"wrangler falhou em: {args}\n{(p.stdout + p.stderr)[-1800:]}")
    return p.stdout + p.stderr

if subprocess.run("npm run -s teste", cwd=APP, shell=True, capture_output=True).returncode: raise SystemExit("testes do portao falharam: nada foi publicado")
print("testes do portao ok")
wr("deploy -c wrangler.save.jsonc", APP); ns = {n.get("class"): n["id"] for n in api("GET", "/workers/durable_objects/namespaces?per_page=100") if n.get("script") == "faro-save"}
if not {"Save", "Contas"} <= set(ns): raise SystemExit("nao achei Save e Contas no faro-save")
print("faro-save no ar")
if not api("GET", f"/pages/projects/{PROJETO}"): api("POST", "/pages/projects", {"name": PROJETO, "production_branch": "main"}); print("projeto criado:", PROJETO)
segredo = lambda v: {"type": "secret_text", "value": v}
cfg = {"compatibility_date": DATA, "env_vars": {"PIN": segredo(env["FARO_PIN"]), "SESSAO": segredo(env["FARO_SESSAO"])}, "durable_object_namespaces": {"SAVE": {"namespace_id": ns["Save"]}, "CONTAS": {"namespace_id": ns["Contas"]}}}
api("PATCH", f"/pages/projects/{PROJETO}", {"deployment_configs": {"production": cfg}})
with tempfile.TemporaryDirectory(prefix="faro-", ignore_cleanup_errors=True) as t:   # fora do repositorio: o pacote tem o conteudo do jogo
    t = pathlib.Path(t); site = t / "site"; shutil.copytree(APP / "public", site)
    (t / "api.jsonc").write_text(json.dumps({"name": "faro-api", "main": (APP / "src" / "api.js").as_posix(), "compatibility_date": DATA}), "utf8")
    wr(f'deploy --dry-run -c api.jsonc --outdir "{(t / "pronto").as_posix()}"', t); shutil.copy(t / "pronto" / "api.js", site / "_worker.js")
    (site / "_routes.json").write_text(json.dumps({"version": 1, "include": ["/api/*"], "exclude": []}), "utf8")
    s = wr(f"pages deploy . --project-name {PROJETO} --branch main --commit-dirty=true", site)
    for l in s.splitlines():
        if re.search(r"Compiled Worker|Uploading|Deployment complete|_headers|_routes", l): print(" ", l.strip())
print("endereco:", "https://" + api("GET", f"/pages/projects/{PROJETO}")["subdomain"])
