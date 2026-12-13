"""Faro, etapa 5: gera app/src/conteudo.json, o pacote PRIVADO que so o servidor le. Nunca vai para app/public.
Uso: python pipeline/5_exportar.py"""
import collections as C, json, pathlib, re, sqlite3, unicodedata
RAIZ = pathlib.Path(__file__).resolve().parent.parent; SAI = RAIZ / "app" / "src" / "conteudo.json"
db = sqlite3.connect(RAIZ / "base" / "faro.db", timeout=60); q = lambda s: db.execute(s).fetchall()
dica = C.defaultdict(dict); cond = C.defaultdict(list); cred = C.defaultdict(list)
for i, n, t in q("SELECT item_id,nivel,texto FROM dica"): dica[i][n] = t
for i, t, v, c in q("SELECT item_id,tipo,valor,confianca FROM condicao WHERE tipo<>'capitulo_min'"): cond[i].append([t, v, c])
for i, f, u in q("SELECT item_id,fonte_id,url FROM item_credito"): cred[i].append([f, u])
# quem diz a condicao tambem e creditado (o portao so mostra o endereco a partir do nivel 2)
for i, f, u in q("SELECT DISTINCT item_id,fonte_id,url FROM condicao_extraida WHERE url IS NOT NULL"):
    if not any(c[0] == f for c in cred[i]): cred[i].append([f, u])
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
def h24(t):
    """9 pm -> 21h, 9:30 pm -> 21h30, 9-10 pm -> 21h-22h."""
    def h(a, m, p): a = int(a) % 12 + (12 if p.lower() == "p" else 0); return f"{a}h{m or ''}".replace("h00", "h")
    t = re.sub(r"\b(\d{1,2})(?::(\d\d))?\s*(-|a|até|e)\s*(\d{1,2})(?::(\d\d))?\s*([ap])\.?m\b\.?", lambda m: f"{h(m[1], m[2], m[6])}{m[3] if m[3] == '-' else f' {m[3]} '}{h(m[4], m[5], m[6])}", t, flags=re.I)
    return re.sub(r"\b(\d{1,2})(?::(\d\d))?\s*([ap])\.?m\b\.?", lambda m: h(m[1], m[2], m[3]), t, flags=re.I)
def dica1(i, nome):
    """Sem dica 1 escrita, vale a referencia calculada. Referencia com o nome do proprio item fica de fora."""
    n = norm(nome); r = [t for m, t in ref[i] if not (n and (n in norm(t) or m in n))]
    return f"Procure em {onde[i][1]}. {' '.join(r)}".replace("Procure em Perto", "Procure perto") if r and i in onde else None
for (i, cl, cat, rot, nome, x, y, ponto, reg, cap, base, perd, abre, conf) in q("""SELECT id,classe,categoria,rotulo_neutro,nome_real,x,y,ponto,regiao,capitulo,capitulo_base,perdivel,desbloqueia,confianca FROM item WHERE removido_em IS NULL ORDER BY id"""):
    if cat in FORA: continue
    o = {"i": i, "k": cl, "c": "desbloqueio" if rot.startswith("Dá para") else cat, "n": nome, "s": cred[i], "f": conf}
    if x is not None and cat != "missao_principal": o["x"], o["y"] = round((x + 16384) / 32, 2), round((16384 - y) / 32, 2)
    z = onde.get(i); t = {n: h24(x) for n, x in dica.get(i, {}).items()}
    if z: o["z"] = z[0]
    if cl != "mecanica" and len(nome) >= 5 and 1 in t and norm(nome) in norm(t[1]): del t[1]      # nome igual ao de um lugar vizinho passaria pela auditoria: volta a dica calculada
    if cl != "mecanica" and cat != "missao_principal" and 1 not in t and (d1 := dica1(i, nome)): t[1] = d1
    for k, v in (("r", z[1] if z else None), ("d", z[2] if z else None), ("cap", cap), ("p", perd), ("a", abre), ("t", dict(sorted(t.items()))), ("q", [c for c in cond.get(i, []) if c[0] in ("missao_antes", "clima")]), ("w", decide(quem.get(i, set()))), ("h", hora.get(i))):
        if v: o[k] = v
    if base == "missao_citada": o["ci"] = 1
    itens.append(o)
fontes = {i: [n, u, c] for i, n, u, c in q("SELECT id,nome,url,credito FROM fonte WHERE uso<>'conferencia'")}
SAI.parent.mkdir(parents=True, exist_ok=True); SAI.write_text(json.dumps({"gerado": q("SELECT MAX(em) FROM coleta")[0][0], "fontes": fontes, "regioes": regioes, "itens": itens}, ensure_ascii=False, separators=(",", ":")), "utf8")
print("quem", dict(C.Counter((o["c"], o["w"]) for o in itens if "w" in o))); print("horario", dict(C.Counter(o["c"] for o in itens if "h" in o)))
des = [o for o in itens if o["k"] != "mecanica" and o["c"] != "missao_principal"]
print("descobertas", len(des), "com regiao", sum("z" in o for o in des), "| dica 1, 2, 3:", [sum(n in o.get("t", {}) for o in des) for n in (1, 2, 3)])
print(f"itens {len(itens)}, com ponto {sum('x' in o for o in itens)}, com dica {sum('t' in o for o in itens)}, {SAI.stat().st_size // 1024} KB")
