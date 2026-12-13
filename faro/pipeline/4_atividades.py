"""Faro, etapa 4 (copiloto): transforma em atividade "pontual" todo evento, segredo e missao com algo a perder que a curadoria (3e) nao cobriu.
Nao escreve nada novo: reorganiza as dicas 1, 2 e 3, ja auditadas, e a leitura da foto do lugar. Frase que manda fazer vira etapa; frase que conta o que e vira desfecho; frase vazia sai.
Como a fonte so traz uma descricao curta, a atividade sai marcada como parcial. A curadoria sempre manda: ponto que ja tem atividade nao e tocado.
Uso: python pipeline/4_atividades.py [--ver INICIO FIM]   (--ver imprime o texto, tem spoiler)"""
import collections as C, hashlib, json, pathlib, re, sqlite3, sys
RAIZ = pathlib.Path(__file__).resolve().parent.parent
FALTA = "As fontes só trazem uma descrição curta deste ponto, sem passo a passo."
MINIMA = "As fontes só dizem onde fica. O que fazer aqui não está documentado."
# verbos que mandam fazer, no comeco da frase (pode vir depois de "À noite," ou "Quando X,")
MANDA = ("Abra Acesse Acompanhe Acorde Agache Ajude Alterne Ameace Aponte Apanhe Aproxime Arrombe Atenda Atire Ataque Beba Bata Coloque Coma Compre Confira Confronte Converse Corra Dance Deixe Derrube Desafie Desamarre Desça Destrua Diga Dirija Dê "
         "Embosque Empurre Encontre Encoste Enfrente Entregue Entre Escaneie Escolha Escute Espere Aguarde Estacione Examine Exploda Faça Fale Filme Fique Fotografe Fuja Insira Interaja Intervenha Jogue Leia Leve Ligue Mate Mergulhe Mova Nade Nocauteie "
         "Ofereça Olhe Ouça Pague Pare Passe Pegue Peça Persiga Plante Pule Quebre Questione Recolha Resgate Responda Retire Roube Saia Salve Saque Saqueie Seja Sente Siga Solte Suba Tente Tire Toque Troque Use Vasculhe Venda Venha Vire Vá Volte Assista Atravesse").split()
FRENTE = r"(?:(?:À noite|De dia|De madrugada|Depois|Em seguida|Lá|Dentro|Nele|Se [^,.]+|Quando [^,.]+|Enquanto [^,.]+|Para [^,.]+|Ao [^,.]+|Com [^,.]+|No [^,.]+|Na [^,.]+|Perto [^,.]+),? )?"
ORDEM = re.compile(rf"{FRENTE}(?:{'|'.join(MANDA)}|{'|'.join(v.lower() for v in MANDA)})(?:-\w+)?\b")
ESCOLHE = re.compile(r"Você pode |É possível ", re.I)
VAZIA = re.compile(r"não (?:informa|há (?:recompensa|tarefa)|menciona|dizem|especifica)|os fatos|o fato\b|recompensa informada|fatos não|localização (?:exata )?(?:é|foi) (?:estimada|aproximada)", re.I)
GENERICA = re.compile(r"\bexplor[ea]\b|com calma|(?:existe|há|tem) algo\b|nas (?:proximidades|redondezas)|(?:nessa|nesta|na) região\b(?! d)|investigue|fique (?:atento|de olho)|preste atenção|dê uma olhada (?:geral|em volta)|descobert[ao] (?:aqui|por perto)", re.I)
TROCA = [(r"preste atenção (?:ao som|aos sons|no som)", "escute o som"), (r"(?:,? e )?(?:preste atenção|fique atento|fique de olho)(?: (?:a|à|ao|aos|às|em|no|na)s? [^.,]+)?", ""), (r"\bexplore (?=o |a |os |as |um )", "percorra "), (r",? e investigue(?=[.,])", ""), (r"\binvestigue\b", "olhe de perto"),
         (r" (?:nas proximidades|nas redondezas)", " por perto"), (r"\bcom calma\b", "devagar"), (r" nessa região| nesta região", " ali"), (r"(?:US)?\$\s?(\d[\d,]*)", lambda m: "US$ " + re.sub(r",(?=\d)", ".", m[1])), (r"\bChapter (\d)", r"capítulo \1"), (r"\s*[—–]\s*", ", ")]
norm = lambda t: re.sub(r"[^a-zà-ú0-9 ]", "", (t or "").lower())
frases = lambda t: [s.strip() for s in re.split(r"(?<=[.!?;])\s+(?=[A-ZÀ-Ú\"“])", t or "") if s.strip()]

def arruma(t):
    for a, b in TROCA: t = re.sub(a, b, t, flags=re.I)
    t = re.sub(r"\s+([.,;])", r"\1", re.sub(r"\s{2,}", " ", t)).strip(" ,"); t = re.sub(r",\.", ".", t)
    return t[:1].upper() + t[1:] + ("" if not t or t[-1] in ".!?”\"" else ".")
def repete(a, b):
    """Quase tudo o que a frase a diz ja esta em b?"""
    p = [w for w in norm(a).split() if len(w) > 3]; q = set(norm(b).split())
    return bool(p) and sum(any(w[:5] == x[:5] for x in q) for w in p) >= 0.75 * len(p)
def lugar(d1):
    """'Explore Hamlet, a uns 40 m a leste de Pollo Diablo. Olhe na estrada.' -> ('Hamlet, a uns 40 m a leste de Pollo Diablo', ['Olhe na estrada.'])"""
    f = frases(d1); m = re.match(r"(?:Explore|Passe por|Passe pelo|Passe pela|Dê uma volta (?:por|em|pelo|pela)|Ande (?:a pé )?(?:por|em|pelo|pela)|Vá (?:a|até)|Circule por|Percorra|Procure em)\s+(.+)", f[0]) if f else None
    if not m: return None, []
    l = re.sub(r",? (?:e |com ).{0,40}(?:atent|atenção|arredores|calma|devagar|observ).*$", "", m[1].rstrip(".")); return l, [s for s in f[1:] if not VAZIA.search(s) and not re.search(r"arredores|atenç|atent|redor|por perto", s)]
def montar(cat, d, foto):
    """Monta o corpo da atividade so com frases que ja existiam."""
    d = {n: t for n, t in d.items() if t}; onde, extra = lugar(d.get(1, "")); r3 = [arruma(s) for s in frases(d.get(3)) if not VAZIA.search(s)]; r3 = [s for s in r3 if len(s) > 12 and not GENERICA.search(s)]
    r2 = [s for s in map(arruma, (s for s in frases(d.get(2)) if not VAZIA.search(s))) if len(s) > 8 and not GENERICA.search(s)]
    ex = [s for s in map(arruma, extra) if len(s) > 8 and not GENERICA.search(s)]
    manda = [s for s in r3 if (ORDEM.match(s) or ESCOLHE.match(s))]; conta = [s for s in r3 if s not in manda]
    if cat == "missao_principal":
        et = [{"a": " ".join(r2) or " ".join(manda[:2]), "p": None, "h": [s for s in r3 if not repete(s, " ".join(r2) or " ".join(manda[:2]))], "n": [], "v": [], "m": []}]
        return {"t": None, "e": [e for e in et if e["a"]], "f": None, "l": None, "d": "completa"}
    a1 = " ".join([s for s in ex if not repete(s, " ".join(r2))] + r2) or (f"Vá até {onde}, no ponto marcado." if onde else "Vá até o ponto marcado."); minima = not r2
    ajudas = []
    if onde: ajudas.append(f"Fica em {onde}.")
    if foto:
        for k in ("lugar", "canto", "alvo"):
            t = foto.get(k)
            if t and (k != "alvo" or cat == "evento") and not GENERICA.search(t) and not any(repete(t, x) for x in ajudas + [a1]): ajudas.append(arruma(t))
    segue = [s for s in manda if not repete(s, a1)]
    et = [{"a": a1, "p": None, "h": ajudas, "n": [], "v": [], "m": []}]
    if segue: et.append({"a": " ".join(segue), "p": None, "h": [], "n": [], "v": [], "m": []})
    # o que a fonte conta em tom de descricao so vira ajuda se nao houver segunda etapa: e a unica pista do que fazer
    if not segue: et[0]["h"] += [s for s in [" ".join(conta)] if s and not repete(s, a1)]
    return {"t": None, "e": et, "f": " ".join(conta) or None, "l": MINIMA if minima and not segue else FALTA, "d": "minima" if minima and not segue else "parcial"}

def principal():
    db = sqlite3.connect(RAIZ / "base" / "faro.db", timeout=60); q = lambda s, *a: db.execute(s, a).fetchall(); d = C.defaultdict(dict)
    for i, n, t in q("SELECT item_id,nivel,texto FROM dica"): d[i][n] = t
    fotos = {i: json.loads(s) for i, s in q("SELECT item_id,saida FROM leitura_foto")}
    with db:
        db.execute("DELETE FROM atividade_item WHERE atividade_id LIKE 'p%'"); db.execute("DELETE FROM atividade WHERE id LIKE 'p%'")
        com = {i for i, in q("SELECT item_id FROM atividade_item")}; n, c = 0, C.Counter(); ver = []
        for i, cat, nome, perd in q("SELECT id,categoria,nome_real,perdivel FROM item WHERE removido_em IS NULL AND categoria IN ('evento','segredo','missao_principal') ORDER BY id"):
            if i in com or (cat == "missao_principal" and not (perd and d.get(i))): continue
            corpo = montar(cat, d.get(i, {}), fotos.get(i)); t = json.dumps(corpo, ensure_ascii=False)
            if not corpo["e"]: c["sem texto"] += 1; continue
            a = "p" + hashlib.sha256(i.encode()).hexdigest()[:11]; n += 1; c[cat] += 1; c[corpo["d"]] += 1; c[f"{len(corpo['e'])} etapas"] += 1; ver.append((i, nome, corpo))
            db.execute("INSERT INTO atividade (id,tipo,hash,corpo,fontes) VALUES (?,?,?,?,?)", (a, "pontual", hashlib.sha256(t.encode()).hexdigest()[:16], t, "[]")); db.execute("INSERT INTO atividade_item VALUES (?,?,?,?)", (a, i, "etapa", 1))
    print("atividades pontuais", n, dict(c))
    if "--ver" in sys.argv:
        k = sys.argv.index("--ver")
        for i, nome, b in ver[int(sys.argv[k + 1]):int(sys.argv[k + 2])]: print(f"{i} {nome[:40]}\n  " + "\n  ".join(f"{n}. {e['a']}" + "".join(f"\n     + {h}" for h in e["h"]) for n, e in enumerate(b["e"], 1)) + (f"\n  $ {b['f']}" if b["f"] and len(b["e"]) > 1 else ""))
if __name__ == "__main__": principal()
