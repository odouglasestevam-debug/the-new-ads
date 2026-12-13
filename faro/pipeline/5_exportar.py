"""Faro, etapa 5: gera app/src/conteudo.json, o pacote PRIVADO que so o servidor le. Nunca vai para app/public.
Uso: python pipeline/5_exportar.py"""
import collections as C, importlib.util, json, pathlib, re, sqlite3, unicodedata
RAIZ = pathlib.Path(__file__).resolve().parent.parent; SAI = RAIZ / "app" / "src" / "conteudo.json"
db = sqlite3.connect(RAIZ / "base" / "faro.db", timeout=60); q = lambda s: db.execute(s).fetchall()
dica = C.defaultdict(dict); cond = C.defaultdict(list); cred = C.defaultdict(list)
for i, n, t in q("SELECT item_id,nivel,texto FROM dica"): dica[i][n] = t
for i, t, v, c in q("SELECT item_id,tipo,valor,confianca FROM condicao WHERE tipo<>'capitulo_min'"): cond[i].append([t, v, c])
for i, f, u in q("SELECT item_id,fonte_id,url FROM item_credito"): cred[i].append([f, u])
# quem diz a condicao tambem e creditado (o portao so mostra o endereco a partir do nivel 2)
for i, f, u in q("SELECT DISTINCT item_id,fonte_id,url FROM condicao_extraida WHERE url IS NOT NULL"):
    if not any(c[0] == f for c in cred[i]): cred[i].append([f, u])
# textos: a limpeza e a mesma da etapa 4 (frase vazia e frase generica nao passam)
_e = importlib.util.spec_from_file_location("ativ", RAIZ / "pipeline" / "4_atividades.py"); T = importlib.util.module_from_spec(_e); _e.loader.exec_module(T)
fotos = {i: json.loads(s) for i, s in q("SELECT item_id,saida FROM leitura_foto")}
COM_CODIGO = re.compile(r"(?:código|senha|combinação|PIN)\b[^.]*\d[\d-]{2,}|\b\d{4}\b[^.]*(?:código|senha)|senha[^.]* é ", re.I)
def detalhe(i, cat):
    """(o que se le aberto, o codigo que so sai como ultima ajuda)"""
    fs = [T.arruma(s) for s in T.frases(dica.get(i, {}).get(3)) if not T.VAZIA.search(s)]; fs = [s for s in fs if len(s) > 10 and not T.GENERICA.search(s)]
    cod = [s for s in fs if cat == "cofre" and COM_CODIGO.search(s)]; fs = [s for s in fs if s not in cod]
    if cat == "casa" and i not in de_item: fs = fs[:1]
    return " ".join(fs) or None, " ".join(cod) or None
# atividades: o passo a passo de cada coisa. Cadeia tem um progresso so para todos os pontos dela
ativ, de_item, tipo_at = {}, {}, {}
for a, k, corpo, urls in q("SELECT id,tipo,corpo,fontes FROM atividade"):
    c = json.loads(corpo); tipo_at[a] = k
    ativ[a] = {"t": c["t"], "k": k, "e": [{x: e[x] for x in ("a", "p", "h", "n", "v", "m") if e.get(x)} for e in c["e"]], **({"f": c["f"]} if c["f"] else {}), **({"l": c["l"]} if c["l"] else {}), "d": c["d"], "s": json.loads(urls)}
papel = {}
for a, i, p, n in q("SELECT atividade_id,item_id,papel,etapa FROM atividade_item"): de_item[i] = a; papel[i] = (p, n or 1)
# quem: junta o que cada fonte disse; duas respostas incompativeis viram "conflito"
quem, hora = C.defaultdict(set), {}
for i, v, f in q("SELECT a.item_id,a.valor,r.fonte_id FROM afirmacao a JOIN registro_bruto r ON r.id=a.registro_id WHERE a.campo='personagem'"):
    quem[i].add({"either": "qualquer", "both": "ambos" if f == "gtatown" else "qualquer"}.get(v, v))
for i, t, v in q("SELECT item_id,tipo,valor FROM condicao_extraida"):
    if t == "personagem": quem[i].add(v)
    else: hora[i] = {**json.loads(v), **hora.get(i, {})}
def decide(s):
    s = s - {"ambos"} if len(s) > 1 and "qualquer" in s else s     # "os dois juntos" e "qualquer um" costumam ser a mesma coisa dita de dois jeitos
    return None if not s else next(iter(s)) if len(s) == 1 else "conflito"
FORA = {"trofeu", "desafio", "meta_100"}; itens = []
# regiao: lista unica de (bairro, cidade, condado) e, em cada item, a posicao nela
norm = lambda s: re.sub(r"[^a-z0-9]+", " ", unicodedata.normalize("NFKD", s or "").encode("ascii", "ignore").decode().lower().replace("'", "")).strip()
regioes = [list(r) for r in q("SELECT DISTINCT bairro,cidade,condado FROM regiao_item ORDER BY condado,cidade,bairro")]; pos = {tuple(r): n for n, r in enumerate(regioes)}
onde = {i: (pos[(b, c, k)], t, d) for i, b, c, k, d, t in q("SELECT item_id,bairro,cidade,condado,divisa,texto FROM regiao_item")}
ref = C.defaultdict(list)
for i, n, t in q("SELECT item_id,nome,texto FROM referencia ORDER BY item_id,ordem"): ref[i].append((norm(n), t))
# o lugar que a fonte so conta no nome ("Yellow Loot Box (roof)"), traduzido a mao
NO_NOME = {i: l.split("\t")[0] for l in (RAIZ / "base" / "curadoria" / "lugares.tsv").read_text("utf8").splitlines() if "\t" in l for i in l.split("\t")[1].split()}
# titulo da ficha: o que a fonte chama de "Safe (roof)" vira Cofre, e o pedaco que e nome de verdade vai para a linha de baixo
TITULO = {"Caixa amarela": "", "Cofre": "", "Contêiner da SCOOP": "", "Caixa eletrônico que dá para arrancar": "", "Droga ou dinheiro para pegar": "", "Flamingo de plástico": "", "Meteorito": "", "Paraquedas para pegar": "",
          "Laboratório da Kitty Litter": r": (.+)", "Cesta de basquete": r"^(Hoop \d+)", "Sinuca": r" - (.+)", "Ponto de pesca": r" - (.+)", "Arte de rua do Ahol": r": ([^(]+)", "Voar de lado entre prédios": r"(.+?) Knife Flight", "Salto com carro ou moto": r"(.+?) Stunt Jump",
          "Salto de paraquedas": r"(.+?) Base Jump", "Voar por baixo da ponte": r"^(?:Under the Bridge: )?(.+)", "Desenho de tatuagem": r": (.+)", "Revista de estilo": r": (.+)", "Pay 'n' Spray": r" - (.+)", "Operação de gangue": r"^(?:Robbery Opportunity(?: - )?)?(.+)"}
def titulo(o, det):
    """(titulo, nome proprio) da ficha de receita."""
    t = ativ[o["at"]]["t"]; n = o["n"]
    if t in TITULO: m = TITULO[t] and re.search(TITULO[t], n); return t, m[1].strip() if m else None
    n = re.sub(r"^(?:Luxury Watch|Book|Drone Race|Race): ", "", n)
    if det and o["c"] in ("arma", "veiculo_raro") and re.search(r"\([a-z][^)]*\)\s*$", n): n = re.sub(r"\s*\([a-z][^)]*\)\s*$", "", n)
    return {"Weapon Stash": "Esconderijo de armas"}.get(n, n), None
def h24(t):
    """9 pm -> 21h, 9:30 pm -> 21h30, 9-10 pm -> 21h-22h."""
    def h(a, m, p): a = int(a) % 12 + (12 if p.lower() == "p" else 0); return f"{a}h{m or ''}".replace("h00", "h")
    t = re.sub(r"\b(\d{1,2})(?::(\d\d))?\s*(-|a|até|e)\s*(\d{1,2})(?::(\d\d))?\s*([ap])\.?m\b\.?", lambda m: f"{h(m[1], m[2], m[6])}{m[3] if m[3] == '-' else f' {m[3]} '}{h(m[4], m[5], m[6])}", t, flags=re.I)
    return re.sub(r"\b(\d{1,2})(?::(\d\d))?\s*([ap])\.?m\b\.?", lambda m: h(m[1], m[2], m[3]), t, flags=re.I)
def do_texto(i):
    """Horario e personagem que a propria instrucao traz ("À noite, ...", "Com a Lucia, ..."): a ficha nao pode dizer "nao confirmado" ao lado disso."""
    a = de_item.get(i); e = ativ[a]["e"][0] if a and papel[i][1] == 1 else None
    if not e: return None, None
    s = e["a"]; tudo = " ".join([s, *e.get("v", [])]); h = None
    if m := re.search(r"\b[Ee]ntre (\d{1,2})h e (\d{1,2})h", tudo): h = {"de": f"{int(m[1]):02}:00", "ate": f"{int(m[2]):02}:00"}
    elif m := re.search(r"(?:[Pp]or volta d[ao]s|^Às?|\bviu às?|^Depois das) (\d{1,2})h(\d\d)?", tudo): h = {"visto": f"{int(m[1]):02}:{m[2] or '00'}"}
    elif re.match(r"(?:À|Logo depois da) meia-noite", s): h = {"visto": "00:00"}
    elif re.search(r"^(?:À|[Nn]o \w+, à) noite|^Tarde da noite|De dia (?:ele|ela|elas|não|o |a )|[Ss]ó à noite", tudo): h = {"periodo": "noite"}
    elif re.match(r"De dia,", s): h = {"periodo": "dia"}
    w = "ambos" if re.search(r"^Com (?:o )?Jason e (?:a )?Lucia juntos|com Jason e Lucia juntos", s) else (m[1].lower() if (m := re.match(r"(?:Jogando c|C)om (?:o |a )?(Jason|Lucia),", s)) else None)
    return h, w
def perto(i, nome, cat):
    """Como reconhecer o lugar: a referencia calculada e o que a foto mostra em volta. O alvo da foto nunca entra aqui."""
    n = norm(nome); r = [t for m, t in ref[i] if not (n and (n in norm(t) or m in n))][:1]; f = fotos.get(i) or {}
    if f.get("lugar") and f.get("canto") and T.repete(f["canto"], f["lugar"]): f = {**f, "canto": None}
    r += [T.arruma(f[k]) for k in ("lugar", "canto") if f.get(k) and not T.GENERICA.search(f[k]) and not (n and n in norm(f[k]))] if cat in ("evento", "segredo") else []
    return h24(" ".join(r)) or None
# o que precisa antes (etapa 3b) e quando deixa de existir
CAP = dict(q("SELECT id,capitulo FROM item WHERE removido_em IS NULL")); ORDEM = {i: int(float(v)) for i, v in q("SELECT item_id,MIN(CAST(valor AS REAL)) FROM afirmacao WHERE campo='ordem' GROUP BY 1")}
exige, cap_min, cap_lido, acaba = C.defaultdict(list), C.defaultdict(int), set(), {}
PESO = {"missao": 0, "linha": 1, "nome": 2, "item": 3, "condicao": 4, "descoberta": 5}
for i, tp, ch, alvo, c, tx, rev, prova in sorted(q("SELECT item_id,tipo,chave,alvo,capitulo,texto,revela,prova FROM requisito"), key=lambda r: (r[0], PESO.get(r[1], 9), str(r[2:4]))):
    if tp == "capitulo": cap_min[i] = max(cap_min[i], c); cap_lido.add(i); continue
    ms = [alvo] if tp == "missao" else json.loads(alvo)[1] if tp == "linha" else []
    if any(m not in CAP for m in ms): continue
    for m in ms: cap_min[i] = max(cap_min[i], CAP[m] or 0)
    if ms and prova != "ordem declarada" and any(CAP[m] for m in ms): cap_lido.add(i)
    exige[i].append({"m": ms, **({"l": json.loads(alvo)[0]} if tp == "linha" else {})} if ms else {"x": ch, "t": tx, **({"v": 1} if rev else {})})
for i, c, m in q("SELECT item_id,MAX(capitulo),MAX(alvo) FROM fim_item GROUP BY 1"): acaba[i] = [c, m if m in CAP else None]
for (i, cl, cat, rot, nome, x, y, ponto, reg, cap, base, perd, abre, conf) in q("""SELECT id,classe,categoria,rotulo_neutro,nome_real,x,y,ponto,regiao,capitulo,capitulo_base,perdivel,desbloqueia,confianca FROM item WHERE removido_em IS NULL ORDER BY id"""):
    if cat in FORA: continue
    # capitulo: o que o texto exige manda sobre o chute tirado de uma missao apenas citada; nos outros casos vale o mais tardio
    cap = max((0 if base == "missao_citada" and i in cap_lido else cap or 0), cap_min[i]) or None
    if cap and cap > 5: cap = 5
    o = {"i": i, "k": cl, "c": "desbloqueio" if rot.startswith("Dá para") else cat, "n": nome, "s": cred[i], "f": conf}
    if x is not None and cat != "missao_principal": o["x"], o["y"] = round((x + 16384) / 32, 2), round((16384 - y) / 32, 2)
    z = onde.get(i); a = de_item.get(i); det, cod = detalhe(i, cat); tem_at = a and (tipo_at[a] == "cadeia" or cat not in ("comercio", "lugar") or i in de_item)
    if tem_at and tipo_at[a] != "receita": det = None                                                                        # a instrucao ja esta nas etapas
    if m := cat == "cofre" and re.search(r"\s*\(code (\d+)\)", nome): nome = o["n"] = nome.replace(m[0], ""); cod = cod or f"A combinação é {m[1]}."
    det = det or (NO_NOME.get(i) if a else None)
    if a and tipo_at[a] == "receita":
        o["at"] = a; o["tt"], tn = titulo(o, det)
        if tn and norm(tn) != norm(o["tt"]): o["tn"] = tn
    alvo = (fotos.get(i) or {}).get("alvo") if cat == "evento" and a and tipo_at[a] == "pontual" else None
    if cod and a: o["j"] = [len(ativ[a]["e"]), h24(cod)]
    elif cod: det = f"{det or ''} {cod}".strip()
    elif alvo and not T.GENERICA.search(alvo): o["j"] = [1, f"Na foto do lugar aparece: {alvo[:1].lower()}{alvo[1:].rstrip('.')}."]
    if z: o["z"] = z[0]
    for k, v in (("r", z[1] if z else None), ("d", z[2] if z else None), ("cap", cap), ("p", perd), ("a", abre), ("at", a), ("pe", papel[i][1] if a and tipo_at[a] == "cadeia" else None), ("t", h24(det) if det else None), ("g", perto(i, nome, cat) if a and tipo_at[a] != "cadeia" else None), ("q", [c for c in cond.get(i, []) if c[0] == "clima"]), ("e", exige.get(i)), ("u", acaba.get(i)), ("o", ORDEM.get(i) if cat in ("missao_principal", "missao_secundaria", "tarefa") else None), ("w", decide(quem.get(i, set()))), ("h", hora.get(i))):
        if v: o[k] = v
    if base == "missao_citada": o["ci"] = 1
    h1, w1 = do_texto(i) if cat in ("evento", "segredo", "missao_secundaria", "tarefa") else (None, None)
    if h1 and "h" not in o: o["h"] = h1
    if w1 and "w" not in o: o["w"] = w1
    itens.append(o)
# cadeia: a etapa que nao diz onde e usa os pontos ligados a ela; a que nao tem ponto nenhum vira uma linha propria na lista do que fazer
existe = {o["i"]: o for o in itens}; por = C.defaultdict(lambda: C.defaultdict(list))
for i, a in de_item.items():
    if tipo_at[a] == "cadeia" and "x" in existe.get(i, {}): por[a][papel[i][1]].append(i)
for a, v in ativ.items():
    if v["k"] != "cadeia": continue
    for n, e in enumerate(v["e"], 1):
        if not e.get("m") and por[a].get(n): e["m"] = sorted(por[a][n])
        if e.get("m"): e["m"] = [i for i in e["m"] if i in existe]
    if not any(de_item.get(i) == a for i in existe): itens.append({"i": a, "k": "descoberta", "c": "segredo", "n": v["t"], "s": [], "f": "unica", "at": a, "pe": 1, "sp": 1})
usadas = {o["at"] for o in itens if "at" in o}; ativ = {a: v for a, v in ativ.items() if a in usadas}
gerais = C.defaultdict(list)
for c, t in q("SELECT categoria,texto FROM geral_nada ORDER BY categoria,ordem"): gerais[c].append(t)
fontes = {i: [n, u, c] for i, n, u, c in q("SELECT id,nome,url,credito FROM fonte WHERE uso<>'conferencia'")}; fontes["gta6walk"] = ["GTA6Walk", "https://gta6walk.com/", "Guia: GTA6Walk"]
SAI.parent.mkdir(parents=True, exist_ok=True); SAI.write_text(json.dumps({"gerado": q("SELECT MAX(em) FROM coleta")[0][0], "fontes": fontes, "regioes": regioes, "atividades": ativ, "gerais": gerais, "itens": itens}, ensure_ascii=False, separators=(",", ":")), "utf8")
print("quem", dict(C.Counter((o["c"], o["w"]) for o in itens if "w" in o))); print("horario", dict(C.Counter(o["c"] for o in itens if "h" in o)))
des = [o for o in itens if o["k"] != "mecanica" and o["c"] != "missao_principal"]
print("descobertas", len(des), "com regiao", sum("z" in o for o in des), "com passo a passo", sum("at" in o for o in des)); print("atividades", dict(C.Counter((v["k"], v["d"]) for v in ativ.values())), "| etapas", sum(len(v["e"]) for v in ativ.values()))
print("com exigencia", dict(C.Counter(o["c"] for o in itens if "e" in o)), "| com fim", sum("u" in o for o in itens))
print(f"itens {len(itens)}, com ponto {sum('x' in o for o in itens)}, com detalhe {sum('t' in o for o in itens)}, {SAI.stat().st_size // 1024} KB")
