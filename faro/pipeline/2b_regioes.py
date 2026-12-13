"""Faro, etapa 2b: diz em que bairro, cidade e condado fica cada ponto, acha a referencia mais proxima e gera os nomes e divisas do mapa.
De onde vem: 5 mil predios etiquetados com bairro pela GTA VI Landmarks Data (gtadb.org, CC BY 4.0), lidos da copia da GTA6Help. So vale nome que esta na lista de bairros da GTA Wiki.
O jogo nao publica a linha das divisas: elas sao CALCULADAS pelos predios vizinhos e o app avisa que sao aproximadas.
Grava regiao_item e referencia na base e app/public/areas.json (so geografia, sem nada de descoberta). Uso: python pipeline/2b_regioes.py"""
import collections as C, json, math, pathlib, re, sqlite3, zlib
RAIZ = pathlib.Path(__file__).resolve().parent.parent; LADO = 2048   # celula de 16 m; o mapa tem 1024 unidades de 32 m
TERRA = zlib.decompress(pathlib.Path(__file__).with_name("terra.z").read_bytes())
terra = lambda a, b: 0 <= a < LADO and 0 <= b < LADO and TERRA[(b * LADO + a) >> 3] >> ((b * LADO + a) & 7) & 1

# ---------- nomes aceitos (GTA Wiki, "Neighborhoods, districts and areas in VI"), sem os marcados la como versao beta ----------
CONDADOS = ["Vice-Dale County", "Kelly County", "Leonard County", "Lummox County", "Mariana County"]
BAIRROS = {"Vice City": "Balsero,Bayside,Crosstown,Downtown,La Perle,Little Cuba,Peacock Bay,Rockridge,Salton,Southside,Stockyard,Tequesta,Vice Decor District,Catalan Key,Gloriana Key,Port Vice City,Tequesta Retreat",
           "Vice Beach": "Ocean Beach,Washington Beach,Rialto Islands,Starfish Island,Leaf Links,Dalton Island,Waxman Island"}
CIDADES = {"Vice-Dale County": "Vice City,Vice Beach,Hamlet", "Kelly County": "Ambrosia,Port Gellhorn", "Leonard County": "Belville,Waning Sands", "Lummox County": "Bonanza,Grayson,Millport", "Mariana County": "Capri,Key Lento,Watson Bay,Southwind"}
AREAS = {"Vice-Dale County": "Vice City International Airport,Bluegrass,Peregrine Bay", "Kelly County": "Gellhorn International Raceway,Buckskin Swamp,Emerald Springs,Draper Island,Wild Hog Point", "Leonard County": "Little Hardin Island,Vinewood Beach",
         "Lummox County": "Moreau,Frampton Islands,Zephyr Islands,Hyde Island,Mount Kalaga National Park", "Mariana County": "Abismo Key,Goose Key,Maroon Key,Bobcat Key,Belpoint,Grassrivers,Pelican Valley"}
APELIDO = {"decor district": "Vice Decor District", "buckskin": "Buckskin Swamp", "port gellhorn international raceway": "Gellhorn International Raceway", "stafish island": "Starfish Island", "salton vice city": "Salton", "downtown vice city": "Downtown", "portvicecity": "Port Vice City"}
N2 = {}   # nome em minusculas -> (bairro ou area, cidade, condado)
for k, v in CIDADES.items():
    for c in v.split(","): N2[c.lower()] = (None, c, k)
for c, v in BAIRROS.items():
    for b in v.split(","): N2[b.lower()] = (b, c, "Vice-Dale County")
for k, v in AREAS.items():
    for a in v.split(","): N2[a.lower()] = (a, None, k)
for k in CONDADOS: N2[k.lower()] = (None, None, k)
for a, b in APELIDO.items(): N2[a] = N2[b.lower()]
def ler_area(s):
    """"Catalan Blvd, Downtown, Vice City" -> o nome mais especifico que a lista reconhece. Rua e nome desconhecido sao ignorados."""
    achou = [N2[p] for p in (re.sub(r"\s+", " ", x).strip().lower() for x in (s or "").split(",")) if p in N2]
    return min(achou, key=lambda t: (t[0] is None, t[1] is None)) if achou else None
def por_extenso(t): return None if not t else f"{t[0]}, {t[1] or t[2]}" if t[0] else t[1] or t[2]

# ---------- predios ----------
PERTO, K = 480, 7
class Grade:
    def __init__(s, t): s.t, s.g = t, C.defaultdict(list)
    def por(s, x, y, v): s.g[(int(x // s.t), int(y // s.t))].append((x, y, v))
    def perto(s, x, y, r, k=10**9, fora=None):
        q = math.ceil(r / s.t); a, b = int(x // s.t), int(y // s.t); o = []
        for i in range(a - q, a + q + 1):
            for j in range(b - q, b + q + 1):
                for p, w, v in s.g.get((i, j), ()):
                    d = math.hypot(x - p, y - w)
                    if d <= r and v is not fora: o.append((d, v))
        return sorted(o, key=lambda z: z[0])[:k]
predios = json.loads((RAIZ / "dados-brutos" / "help_places.json").read_bytes())["items"]
grade, n_et = Grade(160), 0
for i in predios:
    if i["source"] != "gtadb": continue
    t = ler_area(i["area"])
    if not t or (t[1] in BAIRROS and not t[0]): continue      # so "Vice City", sem o bairro, nao ajuda a separar bairros
    grade.por(i["x"], i["y"], {"t": t}); n_et += 1
# Bonanza nao tem predio etiquetado na fonte: o centro vem do mapa da GTA Wiki
BONANZA = (-4218, 8520); grade.por(*BONANZA, {"t": N2["bonanza"]})
def votar(viz):
    p = C.Counter()
    for d, v in viz: p[v["t"]] += 1 / (d + 30)
    return p.most_common(2), sum(p.values())
def calcular(x, y, fora=None):
    """(lugar, divisa, longe). divisa = segundo colocado quando o voto e apertado; longe = nenhum predio etiquetado por perto."""
    v = grade.perto(x, y, PERTO, K, fora)
    if v:
        (a, *b), s = votar(v); return a[0], (b[0][0] if b and a[1] / s < 0.65 and b[0][0][0] else None), False
    v = grade.perto(x, y, 2400, 5, fora)
    return (votar(v)[0][0][0], None, True) if v else (None, None, True)

# ---------- etapa A: conferencia do metodo (cada predio e escondido e o metodo tenta adivinhar) ----------
def conferir():
    certo = apertado = n = 0
    for g in list(grade.g.values()):
        for x, y, v in g:
            if not v["t"][0] or v["t"][1] not in BAIRROS: continue
            t, div, _ = calcular(x, y, v); n += 1; certo += t == v["t"]; apertado += t != v["t"] and div == v["t"]
    return n, certo / n, (certo + apertado) / n

# ---------- etapa B: regiao e referencia de cada item ----------
GEN = {"metro station": "uma estação de metrô", "train station": "uma estação de trem", "gas station": "um posto de gasolina", "police station": "uma delegacia", "marina": "uma marina", "lifeguard tower": "uma torre de salva-vidas",
       "water tower": "uma caixa-d'água", "supermarket": "um supermercado", "church": "uma igreja", "pharmacy": "uma farmácia", "airfield": "uma pista de pouso", "bar": "um bar", "cafe": "um café", "hair salon": "um salão de cabeleireiro",
       "clothes shop": "uma loja de roupas", "bus stop": "um ponto de ônibus", "bridge": "uma ponte", "footbridge": "uma passarela", "train bridge": "uma ponte de trem", "parking lot": "um estacionamento", "lake": "um lago", "park": "um parque",
       "radio tower": "uma torre de rádio", "cell tower": "uma torre de celular", "tattoo parlour": "um estúdio de tatuagem", "pier": "um píer", "hospital": "um hospital", "lighthouse": "um farol", "playground": "um parquinho", "train tunnel": "um túnel de trem",
       "river": "um rio", "canal": "um canal", "tennis court": "uma quadra de tênis", "car wash": "um lava-rápido", "drawbridge": "uma ponte levadiça", "tunnel": "um túnel", "pool": "uma piscina", "pawn shop": "uma casa de penhores",
       "parking garage": "um estacionamento coberto", "car park": "um estacionamento", "liquor store": "uma loja de bebidas", "water tank": "uma caixa-d'água", "warehouse": "um galpão", "dam": "uma represa", "transformer station": "uma subestação de energia",
       "public restrooms": "um banheiro público", "guard booth": "uma guarita", "boat ramp": "uma rampa de barcos", "strip mall": "uma galeria de lojas", "sewage treatment plant": "uma estação de esgoto", "hangar": "um hangar", "fire station": "um quartel de bombeiros",
       "abandoned church": "uma igreja abandonada", "silo": "um silo", "food mart": "uma loja de conveniência", "control tower": "uma torre de controle", "city hall": "a prefeitura", "bus station": "um terminal de ônibus", "gas stop": "um posto de gasolina",
       "auto shop": "uma oficina", "runway": "uma pista de pouso", "factory": "uma fábrica", "dentist": "um dentista", "pizza": "uma pizzaria"}
NAO_E_LUGAR = {"Clothing Pickups", "Clothing Souvenir", "Clothing Sportswear", "Wyman Car", "Vice City Portal", "Shipwreck", "Car Meet", "Side Mission", "Waink Noflusher", "Armor Spawn", "City / Town", "ATM", "EV charger"}
SEM_USO = {"intersection", "tank", "main gate", "food", "port", "asian fusion", "lot6", "courthouse station", "containers", "the dock", "presidential bunker"}
RUA = re.compile(r"\b(ave|blvd|st|dr|cswy|hwy|rd|pkwy|ln|ct|cir|road|street|avenue)\.?$|^(US|SR|CR|I)-\d+$|^route \d+$", re.I)   # o jogo mostra o nome da rua na tela: serve de referencia
RUIM = re.compile(r"[\"“”?()/:#]|unnamed|unknown|\b(atm|charger|vendor|stand|stall|prison|house|home|trailer|black site|hideout|safehouse|scuba|building|lot|construction|apartments?|mansion|penthouse|leak|beta|cut)\b|^\W*\d+\W*$", re.I)
DIR = ["a leste", "a nordeste", "ao norte", "a noroeste", "a oeste", "a sudoeste", "ao sul", "a sudeste"]
def montar_refs(db):
    g, vistos = Grade(160), set()
    def por(nome, x, y):
        n = re.sub(r"\s+-\s+.*$", "", (nome or "").strip()); k = n.lower()
        if (k, round(x / 40), round(y / 40)) in vistos: return
        if k in SEM_USO: return
        if k in GEN: g.por(x, y, (GEN[k], 1))
        elif RUA.search(n) and "off-road" not in k: g.por(x, y, (n, 2))
        elif 3 <= len(n) <= 42 and n[0].isupper() and not RUIM.search(n): g.por(x, y, (n, 0))
        else: return
        vistos.add((k, round(x / 40), round(y / 40)))
    fora = {i for i, v in db.execute("SELECT item_id,valor FROM afirmacao WHERE campo='tipo'") if v in NAO_E_LUGAR}
    for i, n, x, y in db.execute("SELECT id,nome_real,x,y FROM item WHERE removido_em IS NULL AND classe='mecanica' AND categoria IN ('comercio','lugar') AND x IS NOT NULL ORDER BY id").fetchall():
        if i not in fora: por(n, x, y)
    for i in predios:
        if i["source"] == "gtadb" and i["category"] != "landmark-unnamed": por(i["name"], i["x"], i["y"])
    return g
def referencias(g, x, y, nome):
    o = [(d * (1.5 if v[1] else 1), d, px, v) for d, px, v in ((math.hypot(x - a, y - b), (a, b), v) for c in [g] for a, b, v in vizinhos(c, x, y, 280)) if d <= (280, 130, 70)[v[1]] and v[0].lower() != (nome or "").lower()]
    sai, usados = [], set()
    for _, d, (a, b), (n, gen) in sorted(o, key=lambda z: z[0]):
        if n in usados or gen == 2 and any(s[1] == 2 for s in sai): continue
        usados.add(n); dr = DIR[round(math.degrees(math.atan2(y - b, x - a)) / 45) % 8]; m = max(10, int(round(d, -1)))
        sai.append((n, gen, m, dr, f"Ao lado de {n}." if d < 18 and gen != 2 else f"Perto da {n}." if gen == 2 else f"A uns {m} m {dr} de {n}."))
        if len(sai) == 2: break
    return sai
def vizinhos(g, x, y, r):
    q = math.ceil(r / g.t); a, b = int(x // g.t), int(y // g.t)
    return [z for i in range(a - q, a + q + 1) for j in range(b - q, b + q + 1) for z in g.g.get((i, j), ())]

def itens(db):
    db.executescript("""DROP TABLE IF EXISTS regiao_item; DROP TABLE IF EXISTS referencia;
      CREATE TABLE regiao_item (item_id TEXT PRIMARY KEY, bairro TEXT, cidade TEXT, condado TEXT, divisa TEXT, texto TEXT NOT NULL, base TEXT NOT NULL);   -- base: declarada, calculada, perto
      CREATE TABLE referencia (item_id TEXT NOT NULL, ordem INTEGER NOT NULL, nome TEXT NOT NULL, generica INTEGER NOT NULL, metros INTEGER NOT NULL, direcao TEXT NOT NULL, texto TEXT NOT NULL, PRIMARY KEY (item_id, ordem));""")
    g, cont, bate = montar_refs(db), C.Counter(), C.Counter()
    for iid, nome, x, y, reg in db.execute("SELECT id,nome_real,x,y,regiao FROM item WHERE removido_em IS NULL").fetchall():
        dec = ler_area(reg); calc, div, longe = calcular(x, y) if x is not None else (None, None, False); base = "declarada"; t = dec
        if calc and not longe:
            if dec and dec[0] and calc[0] and dec[1] in BAIRROS and calc[1] in BAIRROS: bate["igual" if dec == calc else "na divisa" if div == dec else "diferente"] += 1
            if not dec: t, base = calc, "calculada"
            elif not dec[0] and (calc[1] == dec[1] if dec[1] else calc[2] == dec[2]): t, base = calc, "calculada"     # a fonte so disse a cidade ou o condado; o bairro sai do calculo
            if t != calc: div = calc if div == t else None
        elif calc and not dec: t, base, div = calc, "perto", None
        if t:
            txt = por_extenso(t); txt = f"Perto de {txt}" if base == "perto" and (t[0] or t[1]) else txt
            db.execute("INSERT INTO regiao_item VALUES (?,?,?,?,?,?,?)", (iid, *t, div[0] if div and div[0] != t[0] else None, txt, base))
        cont[base if t else "sem regiao"] += 1
        if x is not None:
            for n, r in enumerate(referencias(g, x, y, nome)): db.execute("INSERT INTO referencia VALUES (?,?,?,?,?,?,?)", (iid, n, *r)); cont["com referencia"] += n == 0
    db.commit(); return cont, bate

# ---------- etapa C: nomes e divisas para o mapa ----------
def desenho():
    """Pinta a terra por bairro, tira as manchas, e devolve as linhas entre vizinhos e o meio de cada lugar."""
    cor = {}
    for b in range(400, 1500):
        for a in range(380, 1340):
            if not terra(a, b): continue
            v = grade.perto((a + .5) * 16 - 16384, 16384 - (b + .5) * 16, PERTO, K)
            if v: cor[(a, b)] = votar(v)[0][0][0]
    viz = lambda p: ((p[0] + 1, p[1]), (p[0] - 1, p[1]), (p[0], p[1] + 1), (p[0], p[1] - 1))
    def manchas(cor):
        visto, o = set(), []
        for p in cor:
            if p in visto: continue
            m, f = [], [p]; visto.add(p)
            while f:
                q = f.pop(); m.append(q)
                for n in viz(q):
                    if n not in visto and cor.get(n) == cor[p]: visto.add(n); f.append(n)
            o.append(m)
        return o
    for _ in range(3):      # mancha pequena no meio de outro bairro e etiqueta solta, nao bairro
        maior = C.Counter()
        M = manchas(cor)
        for m in M: maior[cor[m[0]]] = max(maior[cor[m[0]]], len(m))
        for m in M:
            c = cor[m[0]]
            if len(m) >= 220 or len(m) == maior[c] and len(m) > 60: continue
            borda = C.Counter(cor[n] for q in m for n in viz(q) if n in cor and cor[n] != c)
            if borda:
                for q in m: cor[q] = borda.most_common(1)[0][0]
    # divisa: lado comum entre duas celulas de lugares diferentes
    g = C.defaultdict(set); entre_bairros = lambda u, v: u[1] and u[1] == v[1] and u[0] and v[0]     # cidade com cidade ou zona rural: sem dado para a linha, nao desenha
    for (a, b), c in cor.items():
        for n, p, q in (((a + 1, b), (a + 1, b), (a + 1, b + 1)), ((a, b + 1), (a, b + 1), (a + 1, b + 1))):
            d = cor.get(n)
            if d and d != c and entre_bairros(c, d): g[p].add(q); g[q].add(p)
    usado, L = set(), []
    def andar(p, q):
        l = [p, q]; usado.add(frozenset((p, q)))
        while len(g[l[-1]]) == 2:
            n = [z for z in g[l[-1]] if frozenset((l[-1], z)) not in usado]
            if not n: break
            usado.add(frozenset((l[-1], n[0]))); l.append(n[0])
        return l
    for p in [p for p in g if len(g[p]) != 2] + list(g):
        for q in list(g[p]):
            if frozenset((p, q)) not in usado: L.append(andar(p, q))
    ponta = C.Counter(z for l in L for z in (l[0], l[-1]))
    linhas = [alisar(l) for l in L if len(l) >= 14 or ponta[l[0]] > 1 and ponta[l[-1]] > 1]     # pedacinho solto nao e divisa; pedacinho entre dois nos e
    # meio do lugar: a celula mais longe da borda na maior mancha
    def meio(cels):
        M = max(manchas({p: 1 for p in cels}), key=len); d, f = {}, C.deque(); S = set(M)
        for p in M:
            if any(n not in S for n in viz(p)): d[p] = 0; f.append(p)
        while f:
            p = f.popleft()
            for n in viz(p):
                if n in S and n not in d: d[n] = d[p] + 1; f.append(n)
        topo = max(d.values()); alto = [p for p in M if d[p] >= topo * 0.82]; mx, my = (sum(p[i] for p in alto) / len(alto) for i in (0, 1))
        a, b = min(alto, key=lambda p: math.dist(p, (mx, my))); return [round(a / 2, 1), round(b / 2, 1)], len(cels)
    grupos = {"cidade": C.defaultdict(list), "bairro": C.defaultdict(list), "area": C.defaultdict(list), "condado": C.defaultdict(list)}
    for p, (b, c, k) in cor.items():
        if c: grupos["cidade"][c].append(p)
        if b: grupos["bairro" if c else "area"][b].append(p)
        if not b and not c: grupos["condado"][k].append(p)
    nomes = {}
    for t, g in grupos.items():
        o = []
        for n, cels in g.items():
            if t == "condado":       # condado nao tem contorno: o nome vai no meio dos predios que so dizem o condado
                xs, ys = sorted(p[0] for p in cels), sorted(p[1] for p in cels); o.append([n, round(xs[len(xs) // 2] / 2, 1), round(ys[len(ys) // 2] / 2, 1), len(cels)])
            elif len(cels) >= 60: (x, y), s = meio(cels); o.append([n, x, y, s])
        nomes[t] = sorted(o, key=lambda z: -z[3])
    if not any(c[0] == "Bonanza" for c in nomes["cidade"]): nomes["cidade"].append(["Bonanza", round((BONANZA[0] + 16384) / 32, 1), round((16384 - BONANZA[1]) / 32, 1), 60])
    return nomes, linhas
def rodovias():
    """Placas de rodovia do Open GTA 6 Map: [numero, tipo, x, y]. Sem a copia local o mapa sai sem placas."""
    f = RAIZ / "dados-brutos" / "aberto_routes.json"
    if not f.exists(): return []
    r = json.loads(f.read_bytes()); r = r if isinstance(r, list) else next(v for v in r.values() if isinstance(v, list))
    return sorted([z["ref"], z["kind"], round(z["x"], 1), round(z["y"], 1)] for z in r if z.get("ref") and z.get("kind") in ("interstate", "us", "state", "toll", "county"))
def alisar(l, k=6):
    """Media movel (pontas presas) e depois so os pontos que mudam a linha."""
    fechada = l[0] == l[-1]; n = len(l); m = []
    for i in range(n):
        w = min(k, i, n - 1 - i) if not fechada else k; j = [l[(i + z) % (n - 1)] if fechada else l[i + z] for z in range(-w, w + 1)]
        m.append((sum(p[0] for p in j) / len(j) / 2, sum(p[1] for p in j) / len(j) / 2))
    def dp(p):
        if len(p) < 3: return p
        (x1, y1), (x2, y2) = p[0], p[-1]; c = math.hypot(x2 - x1, y2 - y1)
        d = [abs((x2 - x1) * (y1 - y) - (x1 - x) * (y2 - y1)) / c if c else math.hypot(x - x1, y - y1) for x, y in p]; i = max(range(len(p)), key=d.__getitem__)
        return dp(p[:i + 1])[:-1] + dp(p[i:]) if d[i] > 0.18 else [p[0], p[-1]]
    return [round(z, 1) for p in dp(m) for z in p]

if __name__ == "__main__":
    db = sqlite3.connect(RAIZ / "base" / "faro.db", timeout=60); n, a, b = conferir()
    print(f"predios etiquetados {n_et}; teste do metodo em {n}: acerta o bairro em {a:.1%}, ou avisa a divisa certa, {b:.1%}")
    db.execute("INSERT OR REPLACE INTO fonte (id,nome,url,licenca,uso,origem_grupo,credito) VALUES ('gtadb','GTA VI Landmarks Data','https://map.gtadb.org','CC BY 4.0','livre','gtadb','GTA VI Landmarks Data (gtadb.org), CC BY 4.0: bairros e referências')")
    cont, bate = itens(db); print("itens", dict(cont)); print("bairro dito pela fonte x calculado", dict(bate))
    nomes, linhas = desenho(); sai = RAIZ / "app" / "public" / "areas.json"; novo = json.dumps({"nomes": nomes, "divisas": linhas, "rodovias": rodovias()}, ensure_ascii=False, separators=(",", ":"))
    if len(nomes["bairro"]) < 15 or len(nomes["cidade"]) < 10: raise SystemExit("poucos nomes: areas.json mantido como estava")
    sai.write_text(novo, "utf8"); print("no mapa", {k: len(v) for k, v in nomes.items()}, "divisas", len(linhas), sai.stat().st_size // 1024, "KB")
