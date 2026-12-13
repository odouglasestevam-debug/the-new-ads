"""Faro, etapa 3e (copiloto): le a curadoria escrita a mao em base/curadoria/*.txt e grava em atividade/atividade_item.
A curadoria manda sobre qualquer texto gerado. Nada entra se o id nao existe, se ha travessao, frase generica ou etapa vazia: a etapa para com a lista dos erros.
Formato (um bloco por atividade):
  @ slug do guia | Titulo | item principal ou - | id papel etapa, id papel etapa ...     cadeia: um progresso so para todos os pontos
  & tipo, tipo | Titulo | slug ou -                                                     receita: vale para todo ponto do tipo (=Nome pega ponto sem tipo); progresso por ponto
  1 acao   = como sabe que deu certo   + ajuda   ? por que nada acontece   ^ aviso que aparece junto da acao   > ids do mapa (@ = principal)   $ desfecho   ! o que as fontes nao dizem
  ~ item principal | id papel etapa ...                                                 marcador extra de uma cadeia ja escrita (etapa "fim" = a ultima)
  % regex do nome | Titulo                                                              familia: o mesmo acontecimento em varios pontos (evento, segredo); progresso por ponto
  . id, id | acao + ajuda ? motivo ^ aviso = pronto $ desfecho ! falta                     um ponto so, numa linha; vence a familia
  * categoria | motivo geral de nada acontecer                                          vale para toda a categoria
Uso: python pipeline/3e_curadoria.py [--faltam]"""
import collections as C, hashlib, json, pathlib, re, sqlite3, sys
RAIZ = pathlib.Path(__file__).resolve().parent.parent; PASTA = RAIZ / "base" / "curadoria"; SITE = "https://gta6walk.com/"
GENERICA = re.compile(r"\bexplor[ea]\b|com calma|(?:existe|há|tem) algo\b|nas (?:proximidades|redondezas)|(?:nessa|nesta|na) região\b(?! d)|investigue|fique (?:atento|de olho)|preste atenção|dê uma olhada (?:geral|em volta)|descobert[ao] (?:aqui|por perto)", re.I)
# motivo que e condicao para comecar tambem aparece junto da acao: descobrir a exigencia so no fim faz perder tempo
CONDICAO = re.compile(r"(?:Só |Antes |Precisa |Sem |De dia |Em outro horário|Vá (?:sozinho|sem|só)|Não (?:começa|abre com)|Com a Lucia não|Aparece (?:depois|na lista|no mapa)|É o (?:segundo|terceiro)|Você precisa|Ela só|Ele (?:precisa|só cai)|Na prática só|As fontes marcam|O (?:serviço abre|ponto aparece|desafio chega)|A (?:mensagem (?:só|vem|do)|lista só|Cut-Off|Andrea liga|ligação só)|De carro ele não|É (?:conteúdo|coisa do)|Um jogador viu|Fora do|Examine antes|Tenha |Uma fonte diz que só)")
PAPEL = ("inicio", "etapa", "recompensa")
aid = lambda *p: "c" + hashlib.sha256("|".join(p).encode()).hexdigest()[:11]

def membros(txt, erro):
    """'id papel etapa, id papel etapa' -> [(id, papel, etapa)]"""
    r = []
    for p in filter(None, (x.strip() for x in re.split(r"[,|]", txt or ""))):
        m = re.fullmatch(r"([0-9a-f]{12}) (\w+) (\d+|fim)", p)
        if not m or m[2] not in PAPEL: erro(f"membro mal escrito: {p}"); continue
        r.append((m[1], m[2], 0 if m[3] == "fim" else int(m[3])))
    return r

# ponto de uma linha so: cada frase que manda fazer vira uma etapa. Frase que so explica fica junto; cuidado vira aviso; "Depois..." escondido nas ajudas e a etapa seguinte
JUNTO = re.compile(r"(?:O |Há |El[ae] |Dá |Pode |Se (?!roubar)|Para isso|Suba\.|Use a lanterna|Toque de novo|Responda como|Volte em outros|Vá à sala)"); CUIDE = re.compile(r"(?:Cuidado|Vá armado|Vá com a arma|Se roubar)"); DO_FIM = re.compile(r"(?:É um explosivo|Atacar policial|Isso dá|Se você recusar|Ele manda furar)")
def separa(e):
    maiuscula = lambda t: t[:1].upper() + t[1:]; sem = lambda t: maiuscula(re.sub(r"^Depois (?=[a-zà-ú])", "", t)); et = []; ajudas = []; resto = []
    for f in re.split(r"(?<=[.!?])\s+(?=[A-ZÀ-Ú])", e["a"]):
        if not et: et.append({**e, "a": f, "p": None, "h": ajudas, "v": list(e["v"])})
        elif CUIDE.match(f): et[-1]["v"].append(maiuscula(re.sub(r"^Cuidado: ", "", f)))
        elif JUNTO.match(f): et[-1]["a"] += " " + f
        else: et.append({"a": sem(f), "p": None, "h": [], "n": [], "v": [], "m": []})
    for h in e["h"]:
        if resto or re.match(r"Depois (?!d[aeo]s? |que )", h): resto.append(sem(h))
        else: ajudas.append(h)
    et[-1]["p"] = e["p"]; et += [{"a": h, "p": None, "h": [], "n": [], "v": [], "m": []} for h in resto]
    if len(et) > 1:
        for v in [v for v in et[0]["v"] if DO_FIM.match(v)]: et[0]["v"].remove(v); et[1]["v"].append(v)
        for c in "nh":
            for v in [v for v in et[0][c] if DO_FIM.match(v)]: et[0][c].remove(v); et[1][c].append(v)
    return et
def ler(texto, arq, erros):
    ativ, extras, gerais, a, e = [], [], C.defaultdict(list), None, None
    for n, l in enumerate(texto.split("\n"), 1):
        l = l.strip(); erro = lambda t, n=n: erros.append(f"{arq}:{n} {t}")
        if not l or l[0] == "#": continue
        if "—" in l or "–" in l: erro("travessao")
        s, t = l[0], l[1:].strip()
        if s in "1=+?^$!" and GENERICA.search(t): erro(f"frase generica: {GENERICA.search(t)[0]}")
        if s == "@":
            p = [x.strip() for x in t.split("|", 3)]
            if len(p) < 2: erro("cabecalho incompleto"); continue
            pr = p[2] if len(p) > 2 and p[2] != "-" else None
            if pr and " " in pr: erro(f"item principal invalido: {pr}"); pr = None      # cabecalho sem o campo do principal
            a = {"k": "cadeia", "slug": p[0], "t": p[1], "pr": pr, "m": membros(p[3] if len(p) > 3 else "", erro), "e": [], "f": None, "l": [], "onde": f"{arq}:{n}"}; ativ.append(a); e = None
        elif s == "&":
            p = [x.strip() for x in t.split("|")]; a = {"k": "receita", "slug": None if p[2] == "-" else p[2], "t": p[1], "tipos": [x.strip() for x in p[0].split(",")], "e": [], "f": None, "l": [], "onde": f"{arq}:{n}"}; ativ.append(a); e = None
        elif s == "~": p = t.split("|"); extras.append((p[0].strip(), membros(p[1], erro), f"{arq}:{n}"))
        elif s == "%":
            p = t.rsplit("|", 1); a = {"k": "pontual", "slug": None, "t": p[1].strip(), "nome": p[0].strip(), "ids": [], "e": [], "f": None, "l": [], "onde": f"{arq}:{n}"}; ativ.append(a); e = None
        elif s == ".":
            p = t.split("|", 1); x = re.split(r" ([+?$!=^]) ", p[1].strip()); ee = {"a": x[0], "p": None, "h": [], "n": [], "v": [], "m": []}
            b = {"k": "pontual", "slug": None, "t": None, "nome": None, "ids": [i.strip() for i in p[0].split(",")], "e": [ee], "f": None, "l": [], "onde": f"{arq}:{n}"}; ativ.append(b); a = e = None
            for c, v in zip(x[1::2], x[2::2]):
                if c == "$": b["f"] = v
                elif c == "!": b["l"].append(v)
                elif c == "=": ee["p"] = v
                elif c == "^": ee["v"].append(v)
                else: ee["h" if c == "+" else "n"].append(v); ee["v"] += [v] if c == "?" and CONDICAO.match(v) else []
            if GENERICA.search(p[1]): erro(f"frase generica: {GENERICA.search(p[1])[0]}")
            b["e"] = separa(ee)
        elif s == "*": p = t.split("|"); gerais[p[0].strip()].append(p[1].strip())
        elif a is None: erro("linha fora de bloco")
        elif s == "1": e = {"a": t, "p": None, "h": [], "n": [], "v": [], "m": []}; a["e"].append(e)
        elif s == "$": a["f"] = f"{a['f']} {t}" if a["f"] else t
        elif s == "!": a["l"].append(t)
        elif e is None: erro("ajuda antes da primeira etapa")
        elif s == "=": e["p"] = t
        elif s == "+": e["h"].append(t)
        elif s == "?": e["n"].append(t); e["v"] += [t] if CONDICAO.match(t) else []
        elif s == "^": e["v"].append(t)
        elif s == ">":
            for i in (x.strip() for x in t.split(",")):
                i = a.get("pr") if i == "@" else i
                if i: e["m"].append(i)
                else: erro("mapa @ sem item principal")
        else: erro(f"linha desconhecida: {l[:40]}")
    return ativ, extras, gerais

def tudo():
    erros, ativ, extras, gerais = [], [], [], C.defaultdict(list)
    for f in sorted(PASTA.glob("*.txt")):
        a, x, g = ler(f.read_text("utf8"), f.name, erros); ativ += a; extras += x
        for k, v in g.items(): gerais[k] += v
    por = {}
    for a in ativ:
        if a["k"] != "cadeia": continue
        for i in [a["pr"]] + [m[0] for m in a["m"]]:
            if i and i in por and por[i] is not a: erros.append(f"{a['onde']} item {i} ja esta em {por[i]['onde']}")
            if i: por[i] = a
    for pr, ms, onde in extras:
        if pr not in por: erros.append(f"{onde} cadeia de {pr} nao existe"); continue
        for m in ms:
            if m[0] in por and por[m[0]] is not por[pr]: erros.append(f"{onde} item {m[0]} ja esta em {por[m[0]]['onde']}"); continue
            por[pr]["m"].append(m); por[m[0]] = por[pr]
    return ativ, gerais, erros

def principal():
    db = sqlite3.connect(RAIZ / "base" / "faro.db", timeout=60); ativ, gerais, erros = tudo()
    item = {i: (c, x is not None) for i, c, x in db.execute("SELECT id,categoria,x FROM item WHERE removido_em IS NULL")}
    tipos = C.defaultdict(list)
    for i, t in db.execute("SELECT item_id,valor FROM afirmacao WHERE campo='tipo'"): tipos[t].append(i)
    com_tipo = {i for l in tipos.values() for i in l}
    guias = set(json.loads((RAIZ / "dados-brutos" / "guias.json").read_bytes()))
    linhas, liga, familia, sozinho = [], {}, {}, {}
    nomes = {i: n for i, c, n in db.execute("SELECT id,categoria,nome_real FROM item WHERE removido_em IS NULL AND nome_real IS NOT NULL") if c in ("evento", "segredo")}
    for a in ativ:
        if not a["e"]: erros.append(f"{a['onde']} sem etapa")
        if a["slug"] and f"{SITE}{a['slug']}/" not in guias and not a["slug"].startswith("base:"): erros.append(f"{a['onde']} guia desconhecido: {a['slug']}")
        url = [f"{SITE}{a['slug']}/"] if a["slug"] and not a["slug"].startswith("base:") else []
        for e in a["e"]:
            for i in e["m"]:
                if i not in item: erros.append(f"{a['onde']} ponto {i} nao existe")
        if a["k"] == "cadeia":
            i0 = aid(a["slug"], a["pr"] or a["t"]); ms = ([(a["pr"], "inicio", 1)] if a["pr"] and a["pr"] not in {m[0] for m in a["m"]} else []) + [(i, p, n or len(a["e"])) for i, p, n in a["m"]]
            for i, p, n in ms:
                if i not in item: erros.append(f"{a['onde']} item {i} nao existe")
                elif n > len(a["e"]): erros.append(f"{a['onde']} etapa {n} nao existe")
                else: liga[i] = (i0, p, n)
        elif a["k"] == "pontual":
            i0 = aid("pontual", a["t"] or a["ids"][0])
            if a["nome"]:
                r = [i for i, n in nomes.items() if re.search(a["nome"], n)]
                if not r: erros.append(f"{a['onde']} nenhum nome casa com {a['nome']}")
                for i in r: familia.setdefault(i, i0)
            for i in a["ids"]:
                if i not in item: erros.append(f"{a['onde']} item {i} nao existe")
                elif i in sozinho: erros.append(f"{a['onde']} item {i} repetido")
                else: sozinho[i] = (i0, a["onde"])
        else:
            i0 = aid("receita", a["t"])
            for t in a["tipos"]:
                r = [i for i, n in db.execute("SELECT id,nome_real FROM item WHERE removido_em IS NULL") if n == t[1:] and i not in com_tipo] if t[0] == "=" else [i for i, (c, _) in item.items() if c == t] if t in {c for c, _ in item.values()} else [i for i in tipos.get(t, []) if i in item]
                if not r: erros.append(f"{a['onde']} tipo sem item: {t}")
                for i in r: liga.setdefault(i, (i0, "etapa", 1))
        corpo = {"t": a["t"], "e": a["e"], "f": a["f"], "l": " ".join(a["l"]) or None, "d": "parcial" if a["l"] else "curta" if a["k"] == "pontual" else "completa"}
        linhas.append((i0, a["k"], hashlib.sha256(json.dumps(corpo, ensure_ascii=False).encode()).hexdigest()[:16], json.dumps(corpo, ensure_ascii=False), json.dumps(url)))
    for i, a in familia.items(): liga[i] = (a, "etapa", 1)
    for i, (a, _) in sozinho.items(): liga[i] = (a, "etapa", 1)
    # cadeia vence receita e familia, seja qual for a ordem dos arquivos
    for a in ativ:
        if a["k"] == "cadeia":
            i0 = aid(a["slug"], a["pr"] or a["t"])
            for i, p, n in ([(a["pr"], "inicio", 1)] if a["pr"] and a["pr"] not in {m[0] for m in a["m"]} else []) + a["m"]:
                if i in sozinho: erros.append(f"{sozinho[i][1]} item {i} ja esta na cadeia {a['onde']}")
                if i in item: liga[i] = (i0, p, n or len(a["e"]))
    rep = [i for i, n in C.Counter(l[0] for l in linhas).items() if n > 1]
    if rep: erros.append(f"atividade repetida: {rep}")
    if "--frouxo" in sys.argv:   # na atualizacao diaria, ponto que a fonte tirou do ar vira aviso e nao derruba o resto
        sumiu = [t for t in erros if re.search(r"(?:ponto|item) \w+ nao existe$|nenhum nome casa|tipo sem item", t)]; erros = [t for t in erros if t not in sumiu]
        if sumiu: print(f"{len(sumiu)} pontos da curadoria nao estao mais na base:"); print("\n".join(t[:60] for t in sumiu))
    if erros: print(f"{len(erros)} erros, nada gravado:"); print("\n".join(erros)); sys.exit(1)
    db.executescript("CREATE TABLE IF NOT EXISTS geral_nada (categoria TEXT NOT NULL, ordem INTEGER NOT NULL, texto TEXT NOT NULL, PRIMARY KEY (categoria, ordem));")
    with db:
        db.execute("DELETE FROM atividade_item"); db.execute("DELETE FROM atividade WHERE tipo IN ('cadeia','receita') OR id LIKE 'c%'"); db.execute("DELETE FROM geral_nada")
        db.executemany("INSERT INTO atividade (id,tipo,hash,corpo,fontes) VALUES (?,?,?,?,?)", linhas)
        db.executemany("INSERT INTO atividade_item VALUES (?,?,?,?)", [(a, i, p, n) for i, (a, p, n) in liga.items()])
        db.executemany("INSERT INTO geral_nada VALUES (?,?,?)", [(c, n, t) for c, l in gerais.items() for n, t in enumerate(l)])
    print("atividades", dict(C.Counter(l[1] for l in linhas)), "| etapas", sum(len(a["e"]) for a in ativ), "| pontos ligados", dict(C.Counter(item[i][0] for i in liga)))
    if "--faltam" in sys.argv:
        print("missoes sem cadeia:"); print("\n".join(f"{i} {c} {n}" for i, c, n in db.execute("SELECT id,categoria,nome_real FROM item WHERE removido_em IS NULL AND categoria IN ('missao_secundaria','tarefa') ORDER BY 2,3") if i not in liga))
if __name__ == "__main__": principal()
