"""Faro: pecas comuns das etapas que usam IA (chamada com teto de gasto, esquema de saida, limpeza de texto, fichas de personagem). Nao imprime conteudo."""
import concurrent.futures as F, json, pathlib, re, sys, threading, time, unicodedata, urllib.error, urllib.request
RAIZ = pathlib.Path(__file__).resolve().parent.parent; DB = RAIZ / "base" / "faro.db"
arg = lambda n, d: type(d)(sys.argv[sys.argv.index(n) + 1]) if n in sys.argv else d
MAX, TETO = arg("--max", 10**6), arg("--teto", 3.0)
GERA, AUDITA = "gpt-6-luna", "gpt-6.1-terra"; PRECO = {GERA: (0.10, 0.50), AUDITA: (1.0, 5.0)}   # US$ por milhao (entrada, saida)
DEGRAU = {"evento", "segredo", "missao_secundaria", "tarefa", "casa"}
gasto, trava = [0.0], threading.Lock()
norm = lambda s: re.sub(r"[^a-z0-9]+", " ", unicodedata.normalize("NFKD", s or "").encode("ascii", "ignore").decode().lower().replace("'", "")).strip()

def chave():
    t = (RAIZ.parent / ".env").read_text("utf8"); return re.search(r"^OPENAI_API_KEY=(.+)$", t, re.M)[1].strip().strip("\"'")
CHAVE = chave()
class Teto(Exception): pass
class SemCredito(Teto): pass   # conta sem saldo: esperar nao resolve, entao a etapa para na hora e a rotina segue
sem_credito = threading.Event()
def chamar(rota, corpo):
    """Pedido a OpenAI com espera crescente: limite de uso e queda de rede sao normais num lote grande."""
    for t in range(7):
        try: return json.loads(urllib.request.urlopen(urllib.request.Request("https://api.openai.com/v1/" + rota, data=json.dumps(corpo).encode(), headers={"Authorization": "Bearer " + CHAVE, "content-type": "application/json"}), timeout=240).read())
        except urllib.error.HTTPError as e:
            if e.code == 429 and re.search(rb"credit_balance_exhausted|insufficient_quota", e.read() or b""):
                if not sem_credito.is_set(): sem_credito.set(); print("AVISO: conta da OpenAI sem credito; esta etapa fica para a proxima rodada")
                raise SemCredito()
            if e.code not in (429, 500, 502, 503): raise RuntimeError(f"HTTP {e.code}")
            time.sleep(min(60, 4 * 2 ** t))
        except (json.JSONDecodeError, OSError): time.sleep(min(60, 4 * 2 ** t))
    raise RuntimeError("sem resposta valida")
def api(modelo, sistema, dados, esquema):
    if sem_credito.is_set(): raise SemCredito()
    if gasto[0] >= TETO: raise Teto()
    corpo = {"model": modelo, "messages": [{"role": "system", "content": sistema}, {"role": "user", "content": dados if isinstance(dados, list) and dados and dados[0].get("type") == "text" else json.dumps(dados, ensure_ascii=False)}],
             "response_format": {"type": "json_schema", "json_schema": {"name": "saida", "strict": True, "schema": esquema}}}
    for _ in range(3):
        r = chamar("chat/completions", corpo); u, p = r["usage"], PRECO[modelo]
        with trava: gasto[0] += (u["prompt_tokens"] * p[0] + u["completion_tokens"] * p[1]) / 1e6
        try: return json.loads(r["choices"][0]["message"]["content"])["itens"]
        except (json.JSONDecodeError, KeyError, TypeError): pass
    raise RuntimeError("sem resposta valida")

def esq(campos):
    return {"type": "object", "additionalProperties": False, "required": ["itens"], "properties": {"itens": {"type": "array", "items": {"type": "object", "additionalProperties": False, "required": list(campos), "properties": campos}}}}
TXT = {"type": ["string", "null"]}; BOOL = {"type": "boolean"}; NUM = {"type": "integer"}
def limpa(t): return re.sub(r"\s*[—–]\s*", ", ", t).strip() if t and t.strip().lower() not in ("null", "none") else None
def fichas():
    """Nome -> genero e ocupacao, das fichas de personagem da GTA Wiki. Situacao, morte e familia ficam de fora (spoiler)."""
    tira = lambda s: re.sub(r"\s+", " ", re.sub(r"<[^>]+>|\'\'\'?", " ", re.sub(r"\{\{\w+\|([^{}]*)\}\}", r"\1", re.sub(r"\[\[(?:[^\]|]*\|)?([^\]]*)\]\]", r"\1", s)))).strip(" |"); fi = {}
    for k, v in json.loads((RAIZ / "dados-brutos" / "wiki_paginas.json").read_bytes()).items():
        if "{{Infobox character" not in v["texto"]: continue
        c = {p: tira(m[1]) for e, p in (("gender", "genero"), ("occupation", "ocupacao")) if (m := re.search(rf"^\|\s*{e}\s*=\s*(.+)$", v["texto"], re.M))}
        if c: fi[norm(re.sub(r"\(.*?\)", "", k))] = {**c, **({"genero": {"M": "homem", "F": "mulher"}.get(c["genero"], c["genero"])} if "genero" in c else {})}
    def acha(nome):
        n = norm(nome); m = [k for k in fi if n and set(n.split()) <= set(k.split())]; return fi.get(n) or (fi[m[0]] if len(m) == 1 else None)
    return acha
def lotes(l, n): return [l[i:i + n] for i in range(0, len(l), n)]
