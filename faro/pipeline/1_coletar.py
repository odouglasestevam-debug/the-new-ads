"""Faro, etapa 1: coleta das fontes gratuitas em dados-brutos/.
Nunca imprime conteudo do jogo (spoiler), so contagens. Uma fonte fora do ar nao derruba as outras:
a copia anterior continua valendo e o erro fica registrado em coleta.json.
Uso: python pipeline/1_coletar.py [fonte ...]"""
import datetime, hashlib, json, pathlib, re, sys, time, urllib.error, urllib.parse, urllib.request
RAIZ = pathlib.Path(__file__).resolve().parent.parent
OUT = RAIZ / "dados-brutos"; OUT.mkdir(exist_ok=True)
UA = {"User-Agent": "faro-uso-pessoal/0.2 (sem fins comerciais)"}
WIKI = "https://gta.wiki/api.php?"
TOWN = "https://gtatown.com"

def baixar(url, tentativas=4):
    for t in range(tentativas):
        try:
            return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=90).read()
        except urllib.error.HTTPError as e:
            if e.code in (404, 410): raise
            erro = e; time.sleep(float(e.headers.get("Retry-After") or 5 * (t + 1)))
        except Exception as e:
            erro = e; time.sleep(3 * (t + 1))
    raise erro

def gravar(nome, obj):
    """So troca o arquivo depois de validar; devolve True se mudou."""
    b = obj if isinstance(obj, bytes) else json.dumps(obj, ensure_ascii=False, sort_keys=True).encode()
    json.loads(b); f = OUT / nome
    novo = not f.exists() or hashlib.sha256(f.read_bytes()).digest() != hashlib.sha256(b).digest()
    if novo:
        tmp = f.with_suffix(".tmp"); tmp.write_bytes(b); tmp.replace(f)
    return novo

def aberto():
    n = 0
    for f in ("locations", "places", "categories", "districts", "routes"):
        n += gravar(f"aberto_{f}.json", baixar(f"https://raw.githubusercontent.com/fbritoferreira/gta6/main/public/data/{f}.json"))
    return n

def gta6help():
    return sum(gravar(f"help_{f}.json", baixar(f"https://gta6help.com/map/data/{f}.json")) for f in ("places", "categories"))

def databank():
    n = gravar("databank_completion.json", baixar("https://gta6databank.com/api/v1/completion"))
    return n + gravar("databank_missoes.json", baixar("https://gta6databank.com/api/v1/groups/missions"))

def gtatown():
    n = 0
    for f in ("missions", "trophies", "challenges"):
        n += gravar(f"town_{f}.json", baixar(f"{TOWN}/creators/data/{f}.json"))
    pag = baixar(f"{TOWN}/track/random-encounters"); enc = OUT / "town_encontros.html"
    if pag.count(b'class="enc-row"') >= 20 and (not enc.exists() or enc.read_bytes() != pag): enc.write_bytes(pag)
    n += gravar("town_checklist.json", baixar(f"{TOWN}/api/v1/checklist?spoilers=true"))
    arq = OUT / "town_missoes_detalhe.json"   # 207 chamadas: so quando a lista mudou ou a copia passou de 7 dias (a licenca pede no maximo 30)
    if arq.exists() and not n and time.time() - arq.stat().st_mtime < 7 * 86400: return 0
    linhas = json.loads((OUT / "town_missions.json").read_bytes())["entries"]; det, falhas = {}, 0
    for m in linhas:
        try: det[m["slug"]] = json.loads(baixar(f"{TOWN}/api/v1/missions/{urllib.parse.quote(m['slug'])}?spoilers=true"))
        except urllib.error.HTTPError: falhas += 1
        time.sleep(0.8)
    if falhas > 20: raise RuntimeError(f"{falhas} missoes falharam")
    n += gravar("town_missoes_detalhe.json", det); arq.touch()
    return n

def wiki_api(**p):
    p.update(format="json", formatversion=2, maxlag=5); time.sleep(0.6)
    return json.loads(baixar(WIKI + urllib.parse.urlencode(p)))

def wiki_listar(chave, **p):
    saida, cont = [], {}
    while True:
        r = wiki_api(action="query", **p, **cont); saida += r["query"][chave]
        if "continue" not in r: return saida
        cont = r["continue"]

def gtawiki():
    titulos = {"Missions in GTA VI", "Strangers & Freaks in GTA VI", "Random Events in GTA VI", "Safehouses in GTA VI"}
    titulos |= {x["title"] for x in wiki_listar("embeddedin", list="embeddedin", eititle="Template:LeonidaDayMap", eilimit=500) if x["ns"] == 0}
    mis = wiki_api(action="query", titles="Missions in GTA VI", prop="revisions", rvprop="content", rvslots="main")["query"]["pages"][0]["revisions"][0]["slots"]["main"]["content"]
    titulos |= {x.strip() for x in re.findall(r"\[\[([^\]|#]+)", mis[mis.index("==Optional Missions"):mis.index("==Previewed Missions")]) if not x.startswith(("File:", "Category:"))}
    paginas, lst = {}, sorted(titulos)
    for i in range(0, len(lst), 40):
        for g in wiki_api(action="query", titles="|".join(lst[i:i+40]), prop="revisions", rvprop="content|timestamp", rvslots="main", redirects=1)["query"]["pages"]:
            if "revisions" in g:
                paginas[g["title"]] = {"em": g["revisions"][0]["timestamp"], "texto": g["revisions"][0]["slots"]["main"]["content"]}
    if len(paginas) < 200: raise RuntimeError("poucas paginas")
    # pagina de cada missao, so para a etapa 3b: e onde a wiki diz o que precisa ser feito antes
    nomes = sorted({m["name"] for m in json.loads((OUT / "town_missions.json").read_bytes())["entries"]} | {x.strip() for x in re.findall(r"\[\[([^\]|#]+)", mis[:mis.index("==Previewed Missions")]) if ":" not in x}) if (OUT / "town_missions.json").exists() else []
    missoes = {}
    for i in range(0, len(nomes), 40):
        q = wiki_api(action="query", titles="|".join(nomes[i:i+40]), prop="revisions", rvprop="content", rvslots="main", redirects=1)["query"]
        for g in q["pages"]:
            if "revisions" in g and "{{Infobox gameplay" in (x := g["revisions"][0]["slots"]["main"]["content"]): missoes[g["title"]] = x
    if len(missoes) >= 80: gravar("wiki_missoes.json", missoes)
    return gravar("wiki_paginas.json", paginas)

FONTES = {f.__name__: f for f in (aberto, gta6help, databank, gtatown, gtawiki)}
if __name__ == "__main__":
    reg = OUT / "coleta.json"; log = json.loads(reg.read_text("utf8")) if reg.exists() else {}
    log = {k: v for k, v in log.items() if k in FONTES}
    for nome in sys.argv[1:] or FONTES:
        agora = datetime.datetime.now().isoformat(timespec="seconds"); ant = log.get(nome, {})
        try:
            mudou = FONTES[nome](); log[nome] = {"ok_em": agora, "mudou_em": agora if mudou else ant.get("mudou_em", agora), "erro": None}
            print(f"{nome}: ok, {int(mudou)} arquivo(s) alterado(s)")
        except Exception as e:
            log[nome] = {**ant, "erro": f"{agora} {type(e).__name__}: {str(e)[:120]}"}; print(f"{nome}: FALHOU, mantida a copia anterior ({type(e).__name__})")
        reg.write_text(json.dumps(log, indent=1), "utf8")
