#!/usr/bin/env python3
"""
Operacao do Google Tag Manager pela API v2.

Leitura:
  gtm.py accounts
  gtm.py containers --account A
  gtm.py find agari                            (busca no mapa local por GTM-ID, container ou conta)
  gtm.py refresh                               (remonta o mapa local containers.json)
  gtm.py workspaces --container GTM-XXXX
  gtm.py list --container GTM-XXXX [--workspace W] [--type tags|triggers|variables|builtins|all]
  gtm.py get  --container GTM-XXXX --type tags --id 12
  gtm.py live --container GTM-XXXX            (versao publicada, resumo)
  gtm.py backup --container GTM-XXXX --out pasta/   (exporta workspace + versao publicada em JSON)

Escrita (sempre no workspace, nunca publica):
  gtm.py create --container GTM-XXXX --type tags --json arquivo.json
  gtm.py update --container GTM-XXXX --type tags --id 12 --json arquivo.json
  gtm.py delete --container GTM-XXXX --type tags --id 12 --confirm

Versao e publicacao:
  gtm.py status  --container GTM-XXXX          (o que mudou no workspace)
  gtm.py version --container GTM-XXXX --name "..." --notes "..."
  gtm.py publish --container GTM-XXXX --version-id N --confirm
"""
import argparse
import datetime as dt
import json
import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gtmlib import out, service  # noqa: E402

TYPES = {"tags": "tags", "triggers": "triggers", "variables": "variables",
         "builtins": "built_in_variables", "templates": "templates"}

svc = None


def api():
    global svc
    if svc is None:
        svc = service()
    return svc


CACHE = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "containers.json")


def call(req, tries=5):
    """Executa respeitando a cota baixa da API (429 = espera e tenta de novo)."""
    from googleapiclient.errors import HttpError
    for n in range(tries):
        try:
            return req.execute()
        except HttpError as e:
            if e.resp.status != 429 or n == tries - 1:
                raise
            time.sleep(20 * (n + 1))


def refresh_cache():
    rows = []
    for acc in call(api().accounts().list()).get("account", []):
        time.sleep(4)
        for c in call(api().accounts().containers().list(parent=acc["path"])).get("container", []):
            rows.append({"publicId": c["publicId"], "path": c["path"], "conta": acc["name"],
                         "nome": c["name"], "uso": c.get("usageContext")})
    with open(CACHE, "w", encoding="utf-8") as f:
        json.dump(rows, f, ensure_ascii=False, indent=2)
    return rows


def load_cache():
    if os.path.isfile(CACHE):
        with open(CACHE, encoding="utf-8") as f:
            return json.load(f)
    return refresh_cache()


def resolve_container(ref):
    """Aceita GTM-XXXX, 'accounts/A/containers/C' ou 'A/C'. Retorna o path do container."""
    if ref.startswith("accounts/"):
        return ref
    if "/" in ref:
        a, c = ref.split("/", 1)
        return f"accounts/{a}/containers/{c}"
    ref = ref.upper()
    for rows in (load_cache(), None):
        if rows is None:
            rows = refresh_cache()
        for r in rows:
            if r["publicId"].upper() == ref:
                return r["path"]
    sys.exit(f"ERRO: container {ref} nao encontrado nas contas autorizadas")


def resolve_workspace(container_path, ws=None):
    wss = api().accounts().containers().workspaces().list(parent=container_path).execute().get("workspace", [])
    if ws:
        for w in wss:
            if w["workspaceId"] == ws or w["name"].lower() == ws.lower():
                return w["path"]
        sys.exit(f"ERRO: workspace {ws} nao encontrado")
    if not wss:
        sys.exit("ERRO: container sem workspace")
    default = [w for w in wss if w["name"] == "Default Workspace"]
    if len(wss) > 1 and not default:
        print("AVISO: varios workspaces, usando o primeiro. Passe --workspace.", file=sys.stderr)
    return (default or wss)[0]["path"]


def ws_resource(kind):
    w = api().accounts().containers().workspaces()
    return {"tags": w.tags(), "triggers": w.triggers(), "variables": w.variables(),
            "built_in_variables": w.built_in_variables(), "templates": w.templates()}[kind]


def list_kind(ws_path, kind):
    key = {"tags": "tag", "triggers": "trigger", "variables": "variable",
           "built_in_variables": "builtInVariable", "templates": "template"}[kind]
    items, token = [], None
    while True:
        resp = ws_resource(kind).list(parent=ws_path, pageToken=token).execute()
        items += resp.get(key, [])
        token = resp.get("nextPageToken")
        if not token:
            return items


def param(obj, key):
    for p in obj.get("parameter", []) or []:
        if p.get("key") == key:
            return p.get("value")
    return None


def summarize(kind, items):
    rows = []
    for i in items:
        if kind == "tags":
            rows.append({"id": i["tagId"], "nome": i["name"], "tipo": i["type"],
                         "acionadores": i.get("firingTriggerId", []),
                         "bloqueios": i.get("blockingTriggerId", []),
                         "pausada": i.get("paused", False)})
        elif kind == "triggers":
            rows.append({"id": i["triggerId"], "nome": i["name"], "tipo": i["type"],
                         "evento": next((f["parameter"][1]["value"] for f in i.get("customEventFilter", [])
                                         if len(f.get("parameter", [])) > 1), None)})
        elif kind == "variables":
            rows.append({"id": i["variableId"], "nome": i["name"], "tipo": i["type"],
                         "valor": param(i, "name") or param(i, "value") or param(i, "javascript")})
        elif kind == "built_in_variables":
            rows.append({"nome": i["name"], "tipo": i["type"]})
        else:
            rows.append({"id": i.get("templateId"), "nome": i["name"]})
    return rows


def cmd_accounts(a):
    out([{"id": x["accountId"], "nome": x["name"]} for x in api().accounts().list().execute().get("account", [])])


def cmd_containers(a):
    res = api().accounts().containers().list(parent=f"accounts/{a.account}").execute().get("container", [])
    out([{"id": c["containerId"], "publicId": c["publicId"], "nome": c["name"], "uso": c.get("usageContext")} for c in res])


def cmd_find(a):
    q = a.query.lower()
    out([r for r in load_cache() if q in r["publicId"].lower() or q in r["nome"].lower() or q in r["conta"].lower()])


def cmd_refresh(a):
    print(f"OK: {len(refresh_cache())} containers no mapa {CACHE}")


def cmd_workspaces(a):
    p = resolve_container(a.container)
    res = api().accounts().containers().workspaces().list(parent=p).execute().get("workspace", [])
    out([{"id": w["workspaceId"], "nome": w["name"]} for w in res])


def cmd_list(a):
    ws = resolve_workspace(resolve_container(a.container), a.workspace)
    kinds = ["tags", "triggers", "variables"] if a.type == "all" else [TYPES[a.type]]
    out({k: summarize(k, list_kind(ws, k)) for k in kinds})


def item_path(ws, kind, iid):
    seg = {"tags": "tags", "triggers": "triggers", "variables": "variables", "templates": "templates"}[kind]
    return f"{ws}/{seg}/{iid}"


def cmd_get(a):
    ws = resolve_workspace(resolve_container(a.container), a.workspace)
    kind = TYPES[a.type]
    out(ws_resource(kind).get(path=item_path(ws, kind, a.id)).execute())


def cmd_live(a):
    p = resolve_container(a.container)
    v = api().accounts().containers().versions().live(parent=p).execute()
    out({"versao": v.get("containerVersionId"), "nome": v.get("name"),
         "tags": summarize("tags", v.get("tag", [])),
         "acionadores": summarize("triggers", v.get("trigger", [])),
         "variaveis": summarize("variables", v.get("variable", []))})


def cmd_backup(a):
    p = resolve_container(a.container)
    ws = resolve_workspace(p, a.workspace)
    c = api().accounts().containers().get(path=p).execute()
    stamp = dt.datetime.now().strftime("%Y-%m-%d_%H%M")
    os.makedirs(a.out, exist_ok=True)
    data = {"container": c, "workspace": ws,
            **{k: list_kind(ws, k) for k in ["tags", "triggers", "variables", "built_in_variables", "templates"]}}
    try:
        data["live"] = api().accounts().containers().versions().live(parent=p).execute()
    except Exception as e:  # container nunca publicado
        data["live"] = None
        print(f"AVISO: sem versao publicada ({e})", file=sys.stderr)
    fn = os.path.join(a.out, f"{c['publicId']}_backup_{stamp}.json")
    with open(fn, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
    print(f"OK: backup em {fn}")


def load_json(fn):
    with open(fn, encoding="utf-8") as f:
        return json.load(f)


def cmd_create(a):
    ws = resolve_workspace(resolve_container(a.container), a.workspace)
    kind = TYPES[a.type]
    if kind == "built_in_variables":
        out(ws_resource(kind).create(parent=ws, type=a.builtin).execute())
        return
    out(ws_resource(kind).create(parent=ws, body=load_json(a.json)).execute())


def cmd_update(a):
    ws = resolve_workspace(resolve_container(a.container), a.workspace)
    kind = TYPES[a.type]
    path = item_path(ws, kind, a.id)
    current = ws_resource(kind).get(path=path).execute()
    body = {**current, **load_json(a.json)}
    out(ws_resource(kind).update(path=path, body=body, fingerprint=current.get("fingerprint")).execute())


def cmd_delete(a):
    if not a.confirm:
        sys.exit("Recusado: delete exige --confirm (e o ok do Douglas)")
    ws = resolve_workspace(resolve_container(a.container), a.workspace)
    kind = TYPES[a.type]
    ws_resource(kind).delete(path=item_path(ws, kind, a.id)).execute()
    print(f"OK: {a.type} {a.id} removido do workspace")


def cmd_status(a):
    ws = resolve_workspace(resolve_container(a.container), a.workspace)
    st = api().accounts().containers().workspaces().getStatus(path=ws).execute()
    rows = []
    for ch in st.get("workspaceChange", []):
        ent = next((ch[k] for k in ("tag", "trigger", "variable", "folder", "builtInVariable", "customTemplate") if k in ch), {})
        rows.append({"mudanca": ch.get("changeStatus"), "nome": ent.get("name"), "tipo": ent.get("type")})
    out({"mudancas": rows, "conflitos": len(st.get("mergeConflict", []))})


def cmd_version(a):
    ws = resolve_workspace(resolve_container(a.container), a.workspace)
    r = api().accounts().containers().workspaces().create_version(
        path=ws, body={"name": a.name, "notes": a.notes or ""}).execute()
    if r.get("compilerError"):
        out(r)
        sys.exit("ERRO: versao com erro de compilacao")
    v = r["containerVersion"]
    print(f"OK: versao {v['containerVersionId']} criada ({v.get('name')}). Nao publicada.")


def cmd_publish(a):
    if not a.confirm:
        sys.exit("Recusado: publicar exige --confirm (e o ok do Douglas)")
    p = resolve_container(a.container)
    r = api().accounts().containers().versions().publish(path=f"{p}/versions/{a.version_id}").execute()
    if r.get("compilerError"):
        out(r)
        sys.exit("ERRO na publicacao")
    print(f"OK: versao {a.version_id} publicada")


def main():
    ap = argparse.ArgumentParser()
    sp = ap.add_subparsers(dest="cmd", required=True)

    def sub(name, fn, container=True, ws=True):
        s = sp.add_parser(name)
        s.set_defaults(fn=fn)
        if container:
            s.add_argument("--container", required=True, help="GTM-XXXX ou conta/container")
        if ws:
            s.add_argument("--workspace")
        return s

    sub("accounts", cmd_accounts, False, False)
    sub("containers", cmd_containers, False, False).add_argument("--account", required=True)
    sub("find", cmd_find, False, False).add_argument("query", help="GTM-XXXX, nome do container ou da conta")
    sub("refresh", cmd_refresh, False, False)
    sub("workspaces", cmd_workspaces, ws=False)
    sub("list", cmd_list).add_argument("--type", default="all", choices=["all", *TYPES])
    s = sub("get", cmd_get); s.add_argument("--type", required=True, choices=TYPES); s.add_argument("--id", required=True)
    sub("live", cmd_live, ws=False)
    sub("backup", cmd_backup).add_argument("--out", required=True)
    s = sub("create", cmd_create); s.add_argument("--type", required=True, choices=TYPES)
    s.add_argument("--json"); s.add_argument("--builtin", nargs="+")
    s = sub("update", cmd_update); s.add_argument("--type", required=True, choices=TYPES)
    s.add_argument("--id", required=True); s.add_argument("--json", required=True)
    s = sub("delete", cmd_delete); s.add_argument("--type", required=True, choices=TYPES)
    s.add_argument("--id", required=True); s.add_argument("--confirm", action="store_true")
    sub("status", cmd_status)
    s = sub("version", cmd_version); s.add_argument("--name", required=True); s.add_argument("--notes")
    s = sub("publish", cmd_publish, ws=False); s.add_argument("--version-id", required=True)
    s.add_argument("--confirm", action="store_true")

    a = ap.parse_args()
    try:
        a.fn(a)
    except Exception as e:
        content = getattr(e, "content", None)
        sys.exit(f"ERRO: {content.decode() if content else e}")


if __name__ == "__main__":
    main()
