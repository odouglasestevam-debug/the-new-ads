"""Faro, etapa 2: junta as fontes em base/faro.db (SQLite proprio).
registro_bruto = o que cada fonte disse; afirmacao = cada fato, com a fonte; item = o resultado sem duplicata.
Regras: nada e inventado (ausente fica nulo), conflito fica marcado, toda origem e preservada.
Nunca imprime conteudo do jogo, so contagens. Uso: python pipeline/2_consolidar.py"""
import collections as C, datetime, hashlib, json, math, pathlib, re, secrets, sqlite3, sys, unicodedata
RAIZ = pathlib.Path(__file__).resolve().parent.parent
BRUTO, DB = RAIZ / "dados-brutos", RAIZ / "base" / "faro.db"
AGORA = datetime.datetime.now().isoformat(timespec="seconds")
QUEDA_MAX = 0.15   # fonte que encolher mais que isso nao e aceita: mantem a versao anterior

# id: nome, url, licenca, uso, grupo de origem, credito
FONTES = {
 "aberto":    ("Open GTA 6 Map", "https://github.com/fbritoferreira/gta6", "CC BY 4.0", "livre", "aberto", "Open GTA 6 Map (fbritoferreira), CC BY 4.0"),
 "gta6help":  ("GTA6Help", "https://gta6help.com/map/data/", "CC BY 4.0", "livre", "gta6help", "GTA6Help, CC BY 4.0"),
 "gtavimap":  ("GTAVIMap", "https://github.com/jeanropke/GTAVIMap", "reuso permitido, sujeito aos direitos da Rockstar", "conferencia", "arquivos_do_jogo", "GTAVIMap"),
 "gtawiki":   ("GTA Wiki", "https://gta.wiki", "CC BY-NC-SA 3.0", "nao_comercial", "gtawiki", "GTA Wiki, CC BY-NC-SA 3.0"),
 "databank":  ("gta6databank / gta6-companion", "https://gta6databank.com/api/v1/completion", "MIT (completion) e CC BY-SA 4.0", "livre", "databank", "shipmindlabs/gta6-companion (MIT), via gta6databank.com"),
 "gtatown":   ("GTA Town", "https://gtatown.com", "GTA Town Data Licence 1.1", "exibir_sem_redistribuir", "gtatown", "Source: gtatown.com"),
}
ESQUEMA = """
CREATE TABLE IF NOT EXISTS fonte (id TEXT PRIMARY KEY, nome TEXT, url TEXT, licenca TEXT, uso TEXT, origem_grupo TEXT, credito TEXT, aceita_em TEXT, aviso TEXT);
CREATE TABLE IF NOT EXISTS registro_bruto (id INTEGER PRIMARY KEY, fonte_id TEXT NOT NULL REFERENCES fonte(id), id_externo TEXT NOT NULL,
  hash TEXT NOT NULL, conteudo_json TEXT NOT NULL, url TEXT, visto_em TEXT NOT NULL, mudou_em TEXT NOT NULL, removido_em TEXT, UNIQUE (fonte_id, id_externo));
CREATE TABLE IF NOT EXISTS item (id TEXT PRIMARY KEY, classe TEXT NOT NULL, categoria TEXT NOT NULL, rotulo_neutro TEXT NOT NULL, nome_real TEXT,
  x REAL, y REAL, ponto TEXT NOT NULL CHECK (ponto IN ('exato','so_area','nenhum')), regiao TEXT,
  capitulo INTEGER, capitulo_base TEXT NOT NULL CHECK (capitulo_base IN ('declarado','missao_citada','desconhecido')),
  perdivel INTEGER NOT NULL DEFAULT 0, desbloqueia INTEGER NOT NULL DEFAULT 0,
  confianca TEXT NOT NULL CHECK (confianca IN ('jogo','cruzada','unica','conflito')), removido_em TEXT, atualizado_em TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS vinculo (registro_id INTEGER PRIMARY KEY REFERENCES registro_bruto(id), item_id TEXT NOT NULL REFERENCES item(id), regra TEXT NOT NULL, distancia_m REAL);
CREATE TABLE IF NOT EXISTS afirmacao (item_id TEXT NOT NULL, campo TEXT NOT NULL, valor TEXT NOT NULL, nivel INTEGER NOT NULL, registro_id INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS condicao (item_id TEXT NOT NULL, tipo TEXT NOT NULL, valor TEXT NOT NULL, confianca TEXT NOT NULL, PRIMARY KEY (item_id, tipo, valor));
CREATE TABLE IF NOT EXISTS termo_sensivel (item_id TEXT NOT NULL, termo TEXT NOT NULL, capitulo INTEGER, PRIMARY KEY (item_id, termo));
CREATE TABLE IF NOT EXISTS candidato_ponto (item_id TEXT NOT NULL, x REAL, y REAL, regra TEXT NOT NULL, registro_id INTEGER NOT NULL);  -- nao verificado: nunca vai ao mapa sozinho
CREATE TABLE IF NOT EXISTS pista (item_id TEXT NOT NULL, servidor TEXT NOT NULL, url TEXT NOT NULL, em TEXT NOT NULL, PRIMARY KEY (item_id, url));
CREATE TABLE IF NOT EXISTS coleta (em TEXT, fonte_id TEXT, total INTEGER, novos INTEGER, alterados INTEGER, removidos INTEGER, aceita INTEGER, aviso TEXT);
CREATE INDEX IF NOT EXISTS i_afirm ON afirmacao (item_id, campo); CREATE INDEX IF NOT EXISTS i_vinc ON vinculo (item_id);
CREATE VIEW IF NOT EXISTS nao_verificado AS SELECT * FROM item WHERE removido_em IS NULL AND confianca IN ('unica','conflito');
CREATE VIEW IF NOT EXISTS sem_ponto AS SELECT * FROM item WHERE removido_em IS NULL AND ponto IN ('so_area','nenhum') AND categoria IN ('missao_secundaria','tarefa');
CREATE VIEW IF NOT EXISTS item_credito AS SELECT DISTINCT v.item_id, f.id fonte_id, f.credito, r.url FROM vinculo v JOIN registro_bruto r ON r.id=v.registro_id JOIN fonte f ON f.id=r.fonte_id WHERE f.uso<>'conferencia';
"""
# nivel minimo de ajuda em que cada fato pode aparecer (0 = sempre, 3 = so com confirmacao por item)
NIVEL = {"nome": 2, "descricao": 3, "resumo": 2, "inicio": 2, "onde": 1, "area": 0, "passos": 3, "objetivos": 2, "recompensa": 3, "perdivel": 2, "abre": 3,
         "capitulo": 0, "personagem": 1, "requisito": 2, "posicao": 0}
norm = lambda s: re.sub(r"[^a-z0-9]+", " ", unicodedata.normalize("NFKD", s or "").encode("ascii", "ignore").decode().lower().replace("'", "")).strip()
def chave_missao(s): return re.sub(r"^(the|a) ", "", norm(re.sub(r"\s*\((mission|side mission|gta vi|story task|task)\)", "", s or "", flags=re.I)))
def ler(n): return json.loads((BRUTO / n).read_bytes())
gx = lambda x: x * 32 - 16384      # mapa aberto -> metros do jogo
gy = lambda y: 16384 - y * 32

# ---------- categorias ----------
GRUPO = {  # categoria nossa: (classe, rotulo neutro, nomes nas fontes)
 "evento": ("descoberta", "Evento aleatório", "event random-events"),
 "segredo": ("descoberta", "Segredo", "easteregg easter-eggs mural bottle"),
 "veiculo_raro": ("descoberta", "Veículo raro", "vehicle standout-vehicles"),
 "arma": ("descoberta", "Arma", "weapon unique-weapons"),
 "tesouro": ("descoberta", "Tesouro", "treasure package"),
 "saque": ("descoberta", "Algo para pegar", "loot"),
 "cofre": ("descoberta", "Cofre", "safe safes"),
 "carta": ("mecanica", "Carta colecionável", "card"),
 "colecionavel": ("mecanica", "Colecionável", "scoop scoop-containers meteorite meteorites magazine style-magazines flamingo cocaine-flamingos streetart ahol-street-art waink waink-scans doubloon doubloons watch bookswap reading kittylab playlist"),
 "manobra": ("mecanica", "Desafio de direção ou voo", "bridge under-the-bridge stunt stunt-jumps knife knife-flights basejump base-jumps"),
 "atividade": ("mecanica", "Atividade", "race races drone drone-races fishing hunting rare-animals arcade hoop basketball range leisure meditation underwater pool car-meets"),
 "operacao": ("mecanica", "Operação ilegal", "gang illegal-operations"),
 "crime": ("mecanica", "Oportunidade de crime", "towatm towable-atms smash bank banks payday atms fence"),
 "casa": ("mecanica", "Esconderijo ou garagem", "safehouse safehouses garages"),
 "comercio": ("mecanica", "Loja ou serviço", "shop store clothing food civic transport souvenir-swimwear casual-street footwear sportswear formal thrift convenience-stores gun-stores pawn-shops jewelry-stores electronics barbers bars-clubs cafes fast-food street-food gas-stations ev-chargers bus-stops train-stations pay-n-spray hotel"),
 "lugar": ("mecanica", "Lugar", "building nature other"),
}
CAT = {n: k for k, (_, _, ns) in GRUPO.items() for n in ns.split()}
FORA = {"missao_principal": ("historia", "Missão principal"), "missao_secundaria": ("descoberta", "Missão secundária"), "tarefa": ("descoberta", "Tarefa"),
        "trofeu": ("mecanica", "Troféu"), "desafio": ("mecanica", "Desafio"), "meta_100": ("mecanica", "Meta dos 100%")}
def info(cat): return FORA[cat] if cat in FORA else GRUPO[cat][:2]
def categoria(kind): return "carta" if kind.startswith("cards-") else CAT.get(kind, "lugar")
DENSO = {"evento": 25, "segredo": 25, "casa": 40, "lugar": 40, "comercio": 25, "operacao": 40}   # raio em metros para ser o mesmo ponto
RAIO = lambda c: DENSO.get(c, 12)

NUM = {"one": 1, "two": 2, "three": 3, "four": 4, "five": 5}
def capitulos(t): return sorted({int(x) if x.isdigit() else NUM[x.lower()] for x in re.findall(r"\bchapter\s+([1-5]|one|two|three|four|five)\b", t or "", re.I)})
PERDE = re.compile(r"\b(missable|permanently (?:miss|lock|unavailable)|no longer (?:available|accessible)|can(?:'t|not) (?:return|come back)|only (?:available )?(?:during|in|before|until)|before (?:finishing|completing|starting|the end))\b", re.I)
ABRE = re.compile(r"\b(unlock\w*|password|passcode|combination|keypad|access code|free (?:car|vehicle|garage)|garage|becomes yours|reward\w*)\b", re.I)
HORA = re.compile(r"\b(at night|night ?time|during the day|daytime|at dawn|at dusk|midnight|\d{1,2}(?::\d\d)? ?(?:am|pm)\b|\d{2}:\d{2})", re.I)
CLIMA = re.compile(r"\b(raining|in the rain|thunderstorm|during a storm|foggy|hurricane)\b", re.I)

# ---------- leitura de cada fonte: gera dicts padronizados ----------
def reg(ext, cat, nome, url=None, x=None, y=None, cap=None, **fatos):
    return {"ext": ext, "cat": cat, "nome": nome, "url": url, "x": x, "y": y, "cap": cap, "fatos": {k: v for k, v in fatos.items() if v not in (None, "", [], "None")}}

# operacoes ilegais: sao 39 no jogo e mais uma da Ultimate Edition (PowerPyx, KeenGamer e GTA Wiki dao o mesmo numero)
REPETIDA = {"gang-compound-003", "gang-operation-039"}   # o mesmo lugar ja esta em gang-operation-042 e gang-compound-001
FORA_DAS_39 = {"gang-compound-002", "gang-operation-046"}   # nenhuma lista do jogo traz: continuam em "crime"
def f_aberto():
    for l in ler("aberto_locations.json") + ler("aberto_places.json"):
        if l["id"] in REPETIDA: continue
        sec = norm(l.get("type")) == "side mission"
        yield reg(l["id"], "missao_secundaria" if sec else "crime" if l["id"] in FORA_DAS_39 else categoria(l["kind"]), l["name"], x=gx(l["x"]), y=gy(l["y"]), area=l.get("area"), descricao=l.get("description"),
                  tipo=l.get("type"), real=l.get("real_life"), comunidade=l.get("confidence"))

def f_help(qual):
    for i in ler("help_places.json")["items"]:
        if i["source"] == qual: yield reg(i["key"], categoria(i["category"]), i["name"], url=i["pageUrl"] or i["mapUrl"], x=i["x"], y=i["y"], area=i["area"], descricao=i["note"], verificacao=i["verification"])

limpa = lambda s: re.sub(r"\s+", " ", re.sub(r"<[^>]+>|'''?", " ", re.sub(r"\{\{\w+\|([^{}]*)\}\}", r"\1", re.sub(r"\[\[(?:[^\]|]*\|)?([^\]]*)\]\]", r"\1", s or "")))).strip(" |")
MAPA = re.compile(r"\{\{LeonidaDayMap[^{}]*?x:\s*(-?[\d.]+)\s*,\s*y:\s*(-?[\d.]+)[^{}]*\}\}", re.S)
wurl = lambda t: "https://gta.wiki/w/" + t.replace(" ", "_").replace("?", "%3F")
def f_gtawiki():
    W = ler("wiki_paginas.json"); vistos = set()
    sf = "Strangers & Freaks in GTA VI"; cap = quem = None; perdivel = False; nota = None
    corpo = W[sf]["texto"]; corpo = corpo[corpo.index("==List of Missions=="):] if "==List of Missions==" in corpo else corpo
    for parte in re.split(r"\n(?==)", corpo):
        tit = re.match(r"(=+)\s*(.*?)\s*=+\s*(?:\n|$)", parte)
        if tit:
            n, t = len(tit[1]), limpa(tit[2])
            if n == 2: perdivel = "missable" in t.lower(); cap = quem = None
            elif n == 3: cap = (capitulos(t) or [None])[0]; quem = None
            elif n == 4: quem = t
        nt = re.search(r"'''\w+:'''(.*)", parte); nota = limpa(nt[1]) if nt and perdivel else None
        for linha in re.split(r"\n\|-+[^\n]*", parte)[1:]:
            if linha.strip().startswith("!") : continue
            m = re.search(r"'''\[\[([^\]]+)\]\]'''", linha) or re.search(r"'''([^'\[]+)'''", linha)
            if not m: continue
            nome = limpa(m[1].split("|")[-1]); c = MAPA.search(linha) or MAPA.search(W.get(limpa(m[1].split("|")[0]), {}).get("texto", "")); q = re.search(r"\b(Jason|Lucia)\s+only", linha, re.I)
            d = re.search(r"\{\{Q[A-Za-z]*\|(.*?)\}\}", linha, re.S)
            vistos.add(chave_missao(nome))
            yield reg("sf:" + chave_missao(nome), "missao_secundaria", nome, wurl(sf), float(c[1]) if c else None, float(c[2]) if c else None, cap, quem_da=quem,
                      personagem=q[1].lower() if q else ("both" if re.search(r"\b(both|either)\b", linha, re.I) else None), resumo=limpa(d[1]) if d else None,
                      perdivel=(nota or "listada como perdível") if perdivel else None)
    mi = "Missions in GTA VI"; t = W[mi]["texto"]; t = t[t.index("==Optional Missions"):t.index("==Previewed Missions")]
    for sec in re.split(r"\n(?====)", t):
        cap = None; cab = limpa((re.match(r"=+(.*?)=+", sec) or ["", ""])[1])
        for linha in sec.split("\n"):
            if re.search(r"Chapter \d", linha): cap = capitulos(linha)[0]
            for nome in re.findall(r"'''\[\[([^\]]+)\]\]'''", linha):
                alvo = limpa(nome.split("|")[0]); nome = limpa(nome.split("|")[-1]); k = chave_missao(nome)
                if k and k not in vistos:
                    vistos.add(k); c = MAPA.search(W.get(alvo, {}).get("texto", ""))
                    yield reg("mi:" + k, "missao_secundaria", nome, wurl(mi), float(c[1]) if c else None, float(c[2]) if c else None, cap, quem_da=cab or None)
    for t, p in W.items():
        if not re.search(r"\{\{\s*Infobox[ _](location|structure)", p["texto"], re.I): continue
        c = MAPA.search(p["texto"])
        if c and "polygon" not in c[0]: yield reg("pg:" + t, "lugar", re.sub(r"\s*\(.*?\)$", "", t), wurl(t), float(c[1]), float(c[2]))

def f_databank():
    d = ler("databank_completion.json")
    for m in d["missions"]:
        cap = re.search(r"(\d)", m["chapterId"]); yield reg("m:" + m["id"], "missao_secundaria" if m["optional"] else "missao_principal", m["title"], d["source"]["url"], cap=int(cap[1]) if cap else None, ordem=m.get("order"))
    for r in d["requirements"]: yield reg("r:" + r["id"], "meta_100", r["title"], d["source"]["url"], requisito=f"{r['needed']} de {r['total']} {r['unit']}")

def f_gtatown():
    for s, m in ler("town_missoes_detalhe.json").items():
        c = m["chapter"] or ""; cap = (capitulos(c) or [None])[0]; w = m.get("where") or {}
        cat = "missao_secundaria" if c.startswith("Side") else "tarefa" if "story task" in c else "missao_principal"
        dela = re.search(r" - (.+)$", c)
        yield reg("mi:" + s, cat, m["name"], m["url"], cap=cap, personagem=m.get("protagonist"), quem_da=dela[1] if dela else None, resumo=m.get("summary"), inicio=m.get("start"), onde=w.get("text"),
                  area=w.get("area"), lugar=w.get("spot"), passos=m.get("steps"), objetivos=m.get("objectives"), recompensa=m.get("rewards"), perdivel=m.get("missables"), abre=m.get("opens"), ordem=m.get("order"))
    for a, cat in (("trophies", "trofeu"), ("challenges", "desafio")):
        for t in ler(f"town_{a}.json")["entries"]:
            yield reg(a[:2] + ":" + t["slug"], cat, t["name"], t["url"], requisito=t.get("description") or t.get("requirement"), perdivel="sim" if t.get("missable") else None, oculto="sim" if t.get("hidden") or t.get("spoiler") else None)

LEITORES = {"aberto": f_aberto, "gta6help": lambda: f_help("gta6help"), "gtavimap": lambda: f_help("gtavimap"), "gtawiki": f_gtawiki, "databank": f_databank, "gtatown": f_gtatown}

# ---------- etapa A: registros, com deteccao de mudanca ----------
def carregar(db):
    for fid, f in FONTES.items():
        db.execute("INSERT INTO fonte (id,nome,url,licenca,uso,origem_grupo,credito) VALUES (?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET nome=excluded.nome,url=excluded.url,licenca=excluded.licenca,uso=excluded.uso,origem_grupo=excluded.origem_grupo,credito=excluded.credito", (fid, *f))
        antes = {e: (i, h) for i, e, h in db.execute("SELECT id,id_externo,hash FROM registro_bruto WHERE fonte_id=? AND removido_em IS NULL", (fid,))}
        try: novos = {r["ext"]: r for r in LEITORES[fid]()}; erro = None
        except Exception as e: novos, erro = {}, f"leitura falhou: {type(e).__name__}"
        if antes and len(novos) < len(antes) * (1 - QUEDA_MAX): erro = erro or f"encolheu de {len(antes)} para {len(novos)}"
        if erro or not novos:
            db.execute("UPDATE fonte SET aviso=? WHERE id=?", (erro or "vazia", fid)); db.execute("INSERT INTO coleta VALUES (?,?,?,0,0,0,0,?)", (AGORA, fid, len(novos), erro or "vazia"))
            print(f"  {fid}: RECUSADA ({erro or 'vazia'}), mantida a versao anterior"); continue
        n = a = 0
        for ext, r in novos.items():
            j = json.dumps(r, ensure_ascii=False, sort_keys=True); h = hashlib.sha256(j.encode()).hexdigest()[:24]
            if ext not in antes: n += 1
            elif antes[ext][1] != h: a += 1
            db.execute("""INSERT INTO registro_bruto (fonte_id,id_externo,hash,conteudo_json,url,visto_em,mudou_em) VALUES (?,?,?,?,?,?,?)
              ON CONFLICT(fonte_id,id_externo) DO UPDATE SET mudou_em=CASE WHEN hash=excluded.hash THEN mudou_em ELSE excluded.mudou_em END, hash=excluded.hash, conteudo_json=excluded.conteudo_json, url=excluded.url, visto_em=excluded.visto_em, removido_em=NULL""", (fid, ext, h, j, r["url"], AGORA, AGORA))
        sumiu = [antes[e][0] for e in antes if e not in novos]
        db.executemany("UPDATE registro_bruto SET removido_em=? WHERE id=?", [(AGORA, i) for i in sumiu])
        db.execute("UPDATE fonte SET aceita_em=?, aviso=NULL WHERE id=?", (AGORA, fid)); db.execute("INSERT INTO coleta VALUES (?,?,?,?,?,?,1,NULL)", (AGORA, fid, len(novos), n, a, len(sumiu)))
        print(f"  {fid}: {len(novos)} registros, {n} novos, {a} alterados, {len(sumiu)} removidos")

# ---------- etapa B: deduplicacao ----------
class Grade:
    def __init__(s, t=64): s.t, s.g = t, C.defaultdict(list)
    def por(s, x, y, v): s.g[(int(x // s.t), int(y // s.t))].append((x, y, v))
    def perto(s, x, y, r):
        k = math.ceil(r / s.t); a, b = int(x // s.t), int(y // s.t)
        return sorted(((math.dist((x, y), (p, q)), v) for i in range(a - k, a + k + 1) for j in range(b - k, b + k + 1) for p, q, v in s.g[(i, j)] if math.dist((x, y), (p, q)) <= r), key=lambda z: z[0])

MISSAO = {"missao_principal", "missao_secundaria", "tarefa"}
def agrupar(regs):
    """Devolve grupos: cada um e uma lista de (registro, regra, distancia). Duas linhas da mesma fonte so se juntam quando sao copia exata."""
    grupos, por_nome, grade, conf = [], {}, Grade(), []
    def novo(r, regra="base"):
        g = {"cat": r["cat"], "m": [(r, regra, 0.0)], "fontes": {r["fonte"]}, "nome": norm(r["nome"])}; grupos.append(g)
        if r["x"] is not None: g["xy"] = (r["x"], r["y"]); grade.por(r["x"], r["y"], g)
        return g
    ordem = {f: i for i, f in enumerate(("gtawiki", "databank", "gtatown", "aberto", "gta6help", "gtavimap"))}
    for r in sorted(regs, key=lambda r: (r["cat"] not in MISSAO, ordem[r["fonte"]], r["ext"])):
        if r["fonte"] == "gtavimap": conf.append(r); continue
        if r["cat"] in MISSAO:
            k = chave_missao(r["nome"]); g = por_nome.get(k)
            if g and (r["fonte"] not in g["fontes"] or r["fonte"] == "aberto"):
                g["m"].append((r, "nome_missao", 0.0)); g["fontes"].add(r["fonte"])
                if r["x"] is not None and "xy" not in g: g["xy"] = (r["x"], r["y"]); grade.por(r["x"], r["y"], g)
            else:
                g = novo(r)
                por_nome.setdefault(k, g)
            continue
        if r["cat"] in FORA:
            k = (r["cat"], norm(r["nome"])); g = por_nome.get(k)
            if g: g["m"].append((r, "nome", 0.0)); g["fontes"].add(r["fonte"])
            else: por_nome[k] = novo(r)
            continue
        achou = None
        for d, g in grade.perto(r["x"], r["y"], 60):
            if g["cat"] in MISSAO: continue
            igual = g["nome"] == norm(r["nome"]) and g["nome"]
            if r["fonte"] in g["fontes"]:
                if igual and d <= 1 and g["cat"] == r["cat"]: achou = (g, "copia_exata", d); break
            elif igual and d <= 60: achou = (g, "nome_e_posicao", d); break
            elif g["cat"] == r["cat"] and r["cat"] not in ("lugar", "comercio") and d <= RAIO(r["cat"]): achou = (g, "categoria_e_posicao", d); break
        if achou: achou[0]["m"].append((r, *achou[1:])); achou[0]["fontes"].add(r["fonte"])
        else: novo(r)
    sobra = 0
    for r in conf:   # so confere: nunca cria item
        usado = next(((d, g) for d, g in grade.perto(r["x"], r["y"], RAIO(r["cat"])) if g["cat"] == r["cat"] and "gtavimap" not in g["fontes"]), None)
        if usado: usado[1]["m"].append((r, "conferencia", usado[0])); usado[1]["fontes"].add("gtavimap")
        else: sobra += 1
    return grupos, sobra

# ---------- etapa C: item, fatos, condicoes, confianca ----------
def consolidar(db):
    regs = [{**json.loads(j), "rid": i, "fonte": f} for i, f, j in db.execute("SELECT id,fonte_id,conteudo_json FROM registro_bruto WHERE removido_em IS NULL")]
    antigo = dict(db.execute("SELECT registro_id,item_id FROM vinculo")); grupos, sobra = agrupar(regs)
    for t in ("vinculo", "afirmacao", "condicao", "termo_sensivel", "candidato_ponto"): db.execute(f"DELETE FROM {t}")
    # nomes de missao com capitulo: se a descricao de um ponto cita uma, ele so aparece a partir dela
    nomes = {}
    for g in grupos:
        if g["cat"] in MISSAO:
            caps = {r["cap"] for r, _, _ in g["m"] if r["cap"]}
            for r, _, _ in g["m"]:
                if caps and len(r["nome"]) >= 8 and (" " in r["nome"]): nomes[r["nome"]] = (max(caps), g["cat"])
    cita = re.compile(r"(?<!\w)(" + "|".join(re.escape(n) for n in sorted(nomes, key=len, reverse=True)) + r")(?!\w)") if nomes else None
    # Teste de 12/12: lugar citado no texto acertou 5 de 9 (<= 25 m), mesmo nome no mapa 1 de 3. Por isso so geram candidato.
    lugares, homonimos = C.defaultdict(set), C.defaultdict(set)
    for r in regs:
        if r["x"] is None or r["cat"] in MISSAO or r["fonte"] == "gtavimap": continue
        k, pt = norm(r["nome"]), (round(r["x"]), round(r["y"]), r["rid"])
        if r["cat"] in ("lugar", "comercio", "casa", "atividade") and len(k) >= 7 and " " in k: lugares[k].add(pt)
        if r["cat"] in ("evento", "segredo") and len(k) >= 6: homonimos[chave_missao(r["nome"])].add(pt)
    unicos = {k: min(v) for k, v in lugares.items() if max(math.dist(a[:2], b[:2]) for a in v for b in v) <= 60}
    rx_lugar = re.compile(r"\b(" + "|".join(sorted(unicos, key=len, reverse=True)) + r")\b") if unicos else None
    usados, ativos, por_chave = set(), [], {}
    for g in grupos:
        ms = g["m"]; ids = [antigo[r["rid"]] for r, _, _ in ms if r["rid"] in antigo and antigo[r["rid"]] not in usados]
        iid = C.Counter(ids).most_common(1)[0][0] if ids else secrets.token_hex(6); usados.add(iid); cat = g["cat"]
        if cat == "missao_secundaria" and any(r["cat"] == "missao_principal" and r["fonte"] == "gtatown" for r, _, _ in ms): cat = "missao_principal"
        if cat == "missao_principal" and any(r["cat"] == "tarefa" for r, _, _ in ms): cat = "tarefa"
        classe, rotulo = info(cat); texto = " ".join(str(v) for r, _, _ in ms for k, v in r["fatos"].items() if k in ("descricao", "resumo", "inicio", "onde", "perdivel", "requisito"))
        # posicao
        pts = [(r["x"], r["y"], r) for r, _, _ in ms if r["x"] is not None]; x = y = None; ponto, conflito = "nenhum", False
        if pts:
            x, y, _ = pts[0]; ponto = "exato"; outros = [math.dist((x, y), p[:2]) for p in pts[1:] if p[2]["fonte"] != pts[0][2]["fonte"]]; conflito = cat in MISSAO and any(d > 150 for d in outros)
        else:
            if any(r["fatos"].get("area") for r, _, _ in ms): ponto = "so_area"
            if cat in MISSAO and cat != "missao_principal":
                cit = {unicos[n] for r, _, _ in ms for k in ("lugar", "onde", "inicio") for n in rx_lugar.findall(norm(r["fatos"].get(k)))}
                cand = [(iid, *p[:2], "lugar_citado", p[2]) for p in cit] + [(iid, *p[:2], "mesmo_nome_no_mapa", p[2]) for p in homonimos.get(chave_missao(ms[0][0]["nome"]), ())]
                db.executemany("INSERT INTO candidato_ponto VALUES (?,?,?,?,?)", cand)
        # capitulo: declarado pela fonte, ou inferido por missao citada no texto
        decl = {FONTES[r["fonte"]][4]: r["cap"] for r, _, _ in ms if r["cap"]}; cap, base = None, "desconhecido"
        if decl: cap, base = max(decl.values()), "declarado"; conflito |= len(set(decl.values())) > 1
        termos = {n: nomes[n] for n in (cita.findall(texto) if cita and cat not in MISSAO else [])}; citados = capitulos(texto) if cat not in MISSAO else []
        if not decl and (termos or citados): cap, base = max([v[0] for v in termos.values()] + citados), "missao_citada"
        # confianca: origens independentes. Posicao identica ao metro em fonte de conferencia sugere a mesma origem e nao conta.
        grs = {FONTES[r["fonte"]][4] for r, regra, d in ms if not (regra == "conferencia" and d <= 1)}
        confianca = "conflito" if conflito else "cruzada" if len(grs) > 1 else "unica"
        perd = any(r["fatos"].get("perdivel") for r, _, _ in ms) or (cat not in FORA and bool(PERDE.search(texto))); abre = cat not in FORA and bool(ABRE.search(texto))
        if abre and cat in ("segredo", "lugar", "casa", "comercio"): rotulo = "Dá para desbloquear algo aqui"; classe = "descoberta"
        regiao = next((r["fatos"]["area"] for r, _, _ in ms if r["fatos"].get("area")), None); nome = ms[0][0]["nome"]
        velho = db.execute("SELECT classe,categoria,nome_real,x,y,ponto,capitulo,perdivel,confianca FROM item WHERE id=?", (iid,)).fetchone(); atual = (classe, cat, nome, x, y, ponto, cap, int(perd), confianca)
        db.execute("""INSERT INTO item (id,classe,categoria,rotulo_neutro,nome_real,x,y,ponto,regiao,capitulo,capitulo_base,perdivel,desbloqueia,confianca,atualizado_em) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
          ON CONFLICT(id) DO UPDATE SET classe=excluded.classe,categoria=excluded.categoria,rotulo_neutro=excluded.rotulo_neutro,nome_real=excluded.nome_real,x=excluded.x,y=excluded.y,ponto=excluded.ponto,regiao=excluded.regiao,capitulo=excluded.capitulo,
          capitulo_base=excluded.capitulo_base,perdivel=excluded.perdivel,desbloqueia=excluded.desbloqueia,confianca=excluded.confianca,removido_em=NULL,atualizado_em=CASE WHEN ? THEN atualizado_em ELSE excluded.atualizado_em END""",
          (iid, classe, cat, rotulo, nome, x, y, ponto, regiao, cap, base, int(perd), int(abre), confianca, AGORA, velho == atual))
        ativos.append(iid)
        if g["cat"] in MISSAO: por_chave.setdefault(chave_missao(nome), iid)
        for r, regra, d in ms:
            db.execute("INSERT INTO vinculo VALUES (?,?,?,?)", (r["rid"], iid, regra, round(d, 1)))
            if regra == "conferencia": continue
            fatos = {"nome": r["nome"], "capitulo": r["cap"], **r["fatos"]}
            if r["x"] is not None: fatos["posicao"] = [round(r["x"]), round(r["y"])]
            db.executemany("INSERT INTO afirmacao VALUES (?,?,?,?,?)", [(iid, k, v if isinstance(v, str) else json.dumps(v, ensure_ascii=False), NIVEL.get(k, 3), r["rid"]) for k, v in fatos.items() if v is not None])
        cond = {("capitulo_min", str(cap), "cruzada" if len(decl) > 1 and len(set(decl.values())) == 1 else confianca if base == "declarado" and conflito else "unica")} if cap else set()
        quem = C.defaultdict(set)
        for r, _, _ in ms:
            if r["fatos"].get("personagem") in ("jason", "lucia"): quem[r["fatos"]["personagem"]].add(r["fonte"])
        for p, fs in quem.items(): cond.add(("personagem", p, "conflito" if len(quem) > 1 else "cruzada" if len(fs) > 1 else "unica"))
        if cat not in FORA:
            for tipo, rx in (("hora", HORA), ("clima", CLIMA)):
                a = rx.search(texto)
                if a: cond.add((tipo, a[0].lower(), "unica"))
        db.executemany("INSERT OR IGNORE INTO condicao VALUES (?,?,?,?)", [(iid, *c) for c in cond])
        db.executemany("INSERT OR IGNORE INTO termo_sensivel VALUES (?,?,?)", [(iid, n, v[0]) for n, v in termos.items()])
    for a, b, conf in {(por_chave[chave_missao(g["m"][0][0]["nome"])], por_chave[chave_missao(x)], "unica") for g in grupos if g["cat"] in MISSAO for r, _, _ in g["m"] for x in r["fatos"].get("abre", []) if chave_missao(x) in por_chave}:
        if a != b: db.execute("INSERT OR IGNORE INTO condicao VALUES (?,?,?,?)", (b, "missao_antes", a, conf))
    db.execute("CREATE TEMP TABLE vivos (id TEXT PRIMARY KEY)"); db.executemany("INSERT INTO vivos VALUES (?)", [(i,) for i in ativos])
    db.execute("UPDATE item SET removido_em=? WHERE removido_em IS NULL AND id NOT IN (SELECT id FROM vivos)", (AGORA,))
    return sobra

if __name__ == "__main__":
    DB.parent.mkdir(exist_ok=True); db = sqlite3.connect(DB); db.executescript(ESQUEMA)
    with db:
        print("registros"); carregar(db); sobra = consolidar(db)
    q = lambda s: db.execute(s).fetchall(); viv = "FROM item WHERE removido_em IS NULL"
    rel = {"em": AGORA, "itens": q(f"SELECT COUNT(*) {viv}")[0][0], "mudados_nesta_rodada": q(f"SELECT COUNT(*) {viv} AND atualizado_em='{AGORA}'")[0][0], "por_confianca": dict(q(f"SELECT confianca,COUNT(*) {viv} GROUP BY 1")),
           "por_categoria": dict(q(f"SELECT categoria,COUNT(*) {viv} GROUP BY 1 ORDER BY 2 DESC")), "capitulo_base": dict(q(f"SELECT capitulo_base,COUNT(*) {viv} GROUP BY 1")),
           "missoes_ponto": [list(l) for l in q(f"SELECT categoria,ponto,COUNT(*) {viv} AND categoria IN ('missao_secundaria','tarefa') GROUP BY 1,2")],
           "missoes_capitulo": [list(l) for l in q(f"SELECT categoria,capitulo,COUNT(*),SUM(perdivel) {viv} AND categoria IN ('missao_secundaria','tarefa','missao_principal') GROUP BY 1,2")],
           "condicoes": [list(l) for l in q("SELECT tipo,confianca,COUNT(*) FROM condicao GROUP BY 1,2")], "perdiveis": q(f"SELECT COUNT(*) {viv} AND perdivel=1")[0][0], "desbloqueia": q(f"SELECT COUNT(*) {viv} AND desbloqueia=1")[0][0],
           "missoes_com_candidato_nao_verificado": q("SELECT COUNT(DISTINCT item_id) FROM candidato_ponto")[0][0], "so_no_gtavimap_fora_da_base": sobra}
    (RAIZ / "base" / "relatorio.json").write_text(json.dumps(rel, ensure_ascii=False, indent=1), "utf8"); print(json.dumps(rel, ensure_ascii=False))
