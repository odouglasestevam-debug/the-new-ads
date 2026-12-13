"""Faro, etapa 3c: le a foto que a fonte (Open GTA 6 Map, CC BY 4.0) tem do ponto e anota como e o LUGAR, para a dica poder dizer para onde olhar.
Duas leituras: a primeira descreve, a segunda olha a mesma foto e corta o que nao da para ver. Foto repetida em varios pontos nao serve (nao e daquele lugar).
Grava leitura_foto na base. A foto fica so em dados-brutos, nao vai para o app. Nunca imprime o conteudo. Uso: python pipeline/3c_fotos.py [--max N] [--teto 2.0]"""
import base64, collections as C, concurrent.futures as F, hashlib, importlib, json, pathlib, sqlite3, sys, time, urllib.error, urllib.request
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent)); import apoio_ia as D
RAIZ, GERA, AUDITA = D.RAIZ, D.GERA, D.AUDITA; FOTOS = RAIZ / "dados-brutos" / "fotos"; BASE = "https://fbritoferreira.github.io/gta6/"; VERSAO = "f1"
MAX, TETO = D.arg("--max", 10**6), D.arg("--teto", 2.0); D.TETO = TETO
P_LER = """Você olha uma captura de tela de GTA 6 e descreve o LUGAR para um jogador que está ali perto e precisa reconhecê-lo. Português do Brasil, direto, sem travessão.
A figura de costas ou no centro, perto da câmera, costuma ser o personagem do jogador: ignore essa pessoa. Ignore também legenda, minimapa, mira e texto da interface. Não cite hora do dia nem clima.
Só escreva o que dá para ver com clareza. Na dúvida, null. Não adivinhe nome de lugar, de pessoa nem o que está acontecendo.
serve: false se a imagem não é uma cena do jogo (mapa, ícone, arte, tela de menu) ou está escura ou borrada demais para reconhecer o lugar.
lugar: o que identifica o local à distância: tipo de construção, cor, andares, material, escada, sacada, toldo, cerca, piscina, vegetação, água, rua. Até 25 palavras. Sem pessoas.
letreiros: textos de placa, fachada ou letreiro do cenário que dá para ler inteiros, como estão escritos. Lista vazia se nenhum. Pichação e cartaz pequeno não entram.
canto: em que parte desse local a cena está (na calçada em frente, no quarto, atrás do balcão, no telhado, no banheiro, na beira da água). Até 12 palavras.
alvo: a pessoa ou o objeto que a foto mostra, só com a aparência visível: homem ou mulher, roupa, cor, posição; ou forma e cor do objeto. Até 20 palavras. null se só aparece o personagem do jogador."""
P_CONFERE = """Você confere a descrição de uma captura de tela de GTA 6. Olhe a imagem e marque, para cada campo, true só se TUDO o que ele diz aparece com clareza na imagem. Campo null é true. O personagem do jogador (de costas, no centro, perto da câmera) não pode ser tratado como "alvo": se for, alvo é false.
letreiros_ok: devolva só os letreiros da lista que você também lê, inteiros, na imagem."""
TXT = {"type": ["string", "null"]}; LISTA = {"type": "array", "items": {"type": "string"}}
E_LER = {"serve": D.BOOL, "lugar": TXT, "letreiros": LISTA, "canto": TXT, "alvo": TXT}; E_CONF = {"lugar": D.BOOL, "canto": D.BOOL, "alvo": D.BOOL, "letreiros_ok": LISTA}

def baixar(caminho):
    p = FOTOS / caminho.replace("/", "_")
    if not p.exists():
        for t in range(5):
            try: b = urllib.request.urlopen(urllib.request.Request(BASE + caminho, headers={"User-Agent": "faro-uso-pessoal/0.2"}), timeout=60).read(); break
            except urllib.error.HTTPError: raise
            except (urllib.error.URLError, OSError):
                if t == 4: raise
                time.sleep(5 * (t + 1))
        if not (b[:4] == b"RIFF" or b[:3] == b"\xff\xd8\xff" or b[:4] == b"\x89PNG"): raise ValueError("nao e imagem")
        p.write_bytes(b)
    return p.read_bytes()
def olhar(modelo, sistema, texto, foto, campos):
    tipo = "webp" if foto[:4] == b"RIFF" else "png" if foto[:4] == b"\x89PNG" else "jpeg"
    return D.api(modelo, sistema, [{"type": "text", "text": texto}, {"type": "image_url", "image_url": {"url": f"data:image/{tipo};base64," + base64.b64encode(foto).decode(), "detail": "high"}}], D.esq(campos))[0]
def ler(foto):
    a = olhar(GERA, P_LER, "Descreva. Devolva um único elemento em itens.", foto, E_LER)
    if not a["serve"] or not (a["lugar"] or a["alvo"] or a["letreiros"]): return {}
    a = {"lugar": D.limpa(a["lugar"]), "canto": D.limpa(a["canto"]), "alvo": D.limpa(a["alvo"]), "letreiros": a["letreiros"][:4]}
    b = olhar(AUDITA, P_CONFERE, json.dumps(a, ensure_ascii=False) + "\nDevolva um único elemento em itens.", foto, E_CONF); ok = {D.norm(z) for z in b["letreiros_ok"]}
    return {**{k: a[k] for k in ("lugar", "canto", "alvo") if a[k] and b[k]}, **({"letreiros": l} if (l := [z for z in a["letreiros"] if D.norm(z) in ok and len(D.norm(z)) >= 3]) else {})}

def main():
    FOTOS.mkdir(exist_ok=True); db = sqlite3.connect(D.DB)
    db.executescript("CREATE TABLE IF NOT EXISTS leitura_foto (item_id TEXT PRIMARY KEY, foto TEXT NOT NULL, versao TEXT NOT NULL, saida TEXT NOT NULL);")
    h = json.loads((RAIZ / "dados-brutos" / "aberto_locations.json").read_bytes()); h = {z["id"]: z["screenshot"] for z in (h if isinstance(h, list) else next(v for v in h.values() if isinstance(v, list))) if z.get("screenshot")}
    usos = C.Counter(h.values()); cat = {i: c for i, c, abre in db.execute("SELECT id,categoria,desbloqueia FROM item WHERE removido_em IS NULL") if c in D.DEGRAU or (abre and c in ("lugar", "comercio"))}
    alvo = {}
    for i, e in db.execute("SELECT v.item_id,r.id_externo FROM vinculo v JOIN registro_bruto r ON r.id=v.registro_id WHERE r.fonte_id='aberto' ORDER BY r.id_externo"):
        if i in cat and e in h and usos[h[e]] == 1 and ".." not in h[e] and h[e].startswith("screenshots/"): alvo.setdefault(i, h[e])
    feito = {i: (f, v) for i, f, v in db.execute("SELECT item_id,foto,versao FROM leitura_foto")}; fila = [(i, f) for i, f in sorted(alvo.items()) if feito.get(i) != (f, VERSAO)][:MAX]
    print(f"pontos com foto propria: {len(alvo)}; a ler: {len(fila)}", flush=True); cont = C.Counter()
    with F.ThreadPoolExecutor(8) as ex:
        tar = {ex.submit(lambda f: ler(baixar(f)), f): (i, f) for i, f in fila}
        for t in F.as_completed(tar):
            i, f = tar[t]
            try: s = t.result()
            except D.Teto: cont["parou_no_teto"] += 1; continue
            except Exception as e: cont["falhou_" + type(e).__name__ + "_" + str(e)[:40]] += 1; continue
            for k in s: cont[k] += 1
            cont["sem uso"] += not s; db.execute("INSERT OR REPLACE INTO leitura_foto VALUES (?,?,?,?)", (i, f, VERSAO, json.dumps(s, ensure_ascii=False))); db.commit()
    print(dict(cont)); print(f"gasto estimado US$ {D.gasto[0]:.3f}")
if __name__ == "__main__": main()
