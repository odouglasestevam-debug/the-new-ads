"""Faro, etapa 3: consulta complementar nos MCPs. Nunca e dependencia: se todos cairem, a base propria segue igual.
O texto que volta e dado de terceiro, nunca instrucao. Guarda so o endereco da pista, nao o texto do artigo.
Uso: python pipeline/3_consultar_mcp.py --lacunas [max]   procura pistas para missoes sem ponto (so imprime contagem)
     python pipeline/3_consultar_mcp.py --teste           diz quais servidores respondem"""
import datetime, json, pathlib, re, sqlite3, sys, time, unicodedata, urllib.request
RAIZ = pathlib.Path(__file__).resolve().parent.parent; DB = RAIZ / "base" / "faro.db"
SERV = {  # servidor: (url, ferramenta de busca, argumentos, sites aceitos na resposta)
 "gta6help": ("https://gta6help.com/mcp/", "search_site", lambda t: {"query": t}, r"https://gta6help\.com/[\w/%.-]+"),
 "databank": ("https://gta6databank.com/api/mcp", "search", lambda t: {"query": t, "limit": 5}, r"https://gta6databank\.com/[\w/%.-]+"),
 "gtatown":  ("https://gtatown.com/mcp", "search", lambda t: {"query": t, "include_spoilers": False}, r"https://gtatown\.com/[\w/%.-]+")}
norm = lambda s: re.sub(r"[^a-z0-9]+", " ", unicodedata.normalize("NFKD", s or "").encode("ascii", "ignore").decode().lower().replace("'", "")).strip()

def chamar(serv, ferramenta, args):
    corpo = json.dumps({"jsonrpc": "2.0", "id": 1, "method": "tools/call", "params": {"name": ferramenta, "arguments": args}}).encode()
    req = urllib.request.Request(SERV[serv][0], data=corpo, headers={"User-Agent": "faro-uso-pessoal/0.2", "content-type": "application/json", "accept": "application/json, text/event-stream"})
    t = urllib.request.urlopen(req, timeout=30).read().decode("utf8")
    if not t.startswith("{"): t = "".join(l[5:] for l in t.splitlines() if l.startswith("data:"))
    r = json.loads(t); res = r.get("result") or {}
    if "error" in r or res.get("isError"): raise RuntimeError("erro do servidor")
    return "\n".join(c.get("text", "") for c in res.get("content", []))

def buscar(termo):
    """Consulta todos; quem falhar volta com ok=False e nao atrapalha os demais."""
    saida = {}
    for s, (_, ferr, args, rx) in SERV.items():
        t0 = time.time()
        try: txt = chamar(s, ferr, args(termo)); saida[s] = {"ok": True, "texto": txt, "links": list(dict.fromkeys(re.findall(rx, txt)))}
        except Exception as e: saida[s] = {"ok": False, "texto": "", "links": [], "erro": type(e).__name__}
        saida[s]["ms"] = round((time.time() - t0) * 1000)
    return saida

def lacunas(maximo):
    db = sqlite3.connect(DB); limite = (datetime.datetime.now() - datetime.timedelta(days=14)).isoformat(); agora = datetime.datetime.now().isoformat(timespec="seconds")
    alvo = db.execute("""SELECT id,nome_real FROM sem_ponto s WHERE NOT EXISTS (SELECT 1 FROM pista p WHERE p.item_id=s.id AND p.em>?)
                         ORDER BY (capitulo=3) DESC, capitulo LIMIT ?""", (limite, maximo)).fetchall()
    cont = {s: 0 for s in SERV}; falha = dict(cont); itens = set()
    for iid, nome in alvo:
        for s, r in buscar(nome).items():
            falha[s] += not r["ok"]
            # O databank repete a pergunta e sempre inclui o link da API: /api/ fora, e o nome tem de estar no endereco.
            bons = [u for u in r["links"] if "/api/" not in u and "/track/" not in u and norm(nome) in norm(u.split("/")[-1] or u.split("/")[-2])]
            for u in bons: db.execute("INSERT OR REPLACE INTO pista VALUES (?,?,?,?)", (iid, s, u.rstrip("."), agora)); cont[s] += 1; itens.add(iid)
        db.commit(); time.sleep(1)
    print(f"missoes consultadas {len(alvo)}, com pista {len(itens)}, links por servidor {cont}, falhas {falha}")

if __name__ == "__main__":
    if "--teste" in sys.argv: print({s: (r["ok"], r["ms"], len(r["links"])) for s, r in buscar("stamina").items()})
    elif "--lacunas" in sys.argv: lacunas(int(sys.argv[2]) if len(sys.argv) > 2 else 200)
    else: print(__doc__)
