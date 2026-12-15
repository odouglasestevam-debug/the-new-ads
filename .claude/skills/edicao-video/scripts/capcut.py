"""Motor principal da skill: monta a edição como projeto do CapCut (VectCutAPI local), em camadas editáveis.

Uma fonte só, `<work>/capcut.json`, gera as duas saídas:
  montar    projeto na lista do CapCut do Douglas (ele abre, ajusta e exporta)
  previa    MP4 da mesma receita, para conferir antes (animações da biblioteca aparecem simplificadas)

Uso:
  python capcut.py base     VIDEO --work DIR [--contraste 1.05]  bruto inteiro em 1440 px, SDR e voz nivelada (base.mp4)
  python capcut.py tempos   --work DIR                      fala com o tempo de cada palavra no vídeo final
  python capcut.py validar  --work DIR                      resolve os tempos e aponta problema, sem gerar nada
  python capcut.py previa   --work DIR [--quadros 3.1,8.4]  quadros soltos (segundos) ou o MP4 inteiro
  python capcut.py montar   --work DIR                      cria o projeto (CapCut fechado)
  python capcut.py conferir --work DIR                      relê o projeto do disco e confere mídia, tempos e biblioteca
  python capcut.py catalogo transicao|entrada|saida|texto_entrada|texto_saida|texto_loop|efeito [filtro]

Formato do capcut.json e decisões: references/capcut.md
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import time
import uuid
import wave
from pathlib import Path

sys.stdout.reconfigure(encoding="utf-8", errors="replace")
SKILL = Path(__file__).resolve().parent.parent
VC = Path(os.environ.get("TNA_VECTCUT", r"D:\externos\VectCutAPI"))
CAP = Path(os.environ.get("LOCALAPPDATA", "")) / "CapCut" / "User Data"
DRAFTS = CAP / "Projects" / "com.lveditor.draft"
W, H, FPS, PX = 1080, 1920, 30, 6.2             # PX: tamanho 10 no CapCut = 62 px na tela de 1080 (medido em 14/12/2026)
LARG_MAX = 860                                  # acima disso o CapCut quebra a linha (line_max_width 0.82)
FONTES = {"Poppins_Bold": "Poppins-Bold.ttf", "PlayfairDisplay_Bold": "PlayfairDisplay-Bold.ttf"}

# O que já abriu de verdade no CapCut do Douglas (projeto "SDF Saint Laurent - teste CapCut", 11/12/2026) ou já está baixado nele.
# O campo "VIP" do catálogo não serve: diz "grátis" para tudo.
CONFIRMADOS = {
    "transicao": {"Pull_in", "White_Flash", "Dissolve", "Woosh", "Mix", "Black_Fade", "Pull_Out"},
    "efeito": {"Gleam", "Camera_Shake", "Mini_Zoom"},
    "texto_entrada": {"Fade_In", "Slide_Right", "Typewriter", "Zoom_In", "Pop_Up"},
    "texto_saida": {"Fade_Out"}, "texto_loop": set(), "entrada": set(), "saida": {"Fade_Out"},
}
ENUMS = {"transicao": "CapCut_Transition_type", "efeito": "CapCut_Video_scene_effect_type", "entrada": "CapCut_Intro_type",
         "saida": "CapCut_Outro_type", "texto_entrada": "CapCut_Text_intro", "texto_saida": "CapCut_Text_outro", "texto_loop": "CapCut_Text_loop_anim"}


# ------------------------------------------------------------------ ambiente

def no_vectcut() -> None:
    """`montar` e `catalogo` precisam do ambiente do VectCutAPI: se não estiver nele, roda de novo por lá."""
    py = VC / ".venv" / "Scripts" / "python.exe"
    if Path(sys.prefix).resolve() != (VC / ".venv").resolve():
        if not py.exists():
            sys.exit(f"VectCutAPI não encontrado em {VC}. Ver references/capcut.md (instalação).")
        sys.exit(subprocess.run([str(py), str(Path(__file__).resolve()), *sys.argv[1:]]).returncode)
    achado = sorted((Path(os.environ["LOCALAPPDATA"]) / "Microsoft/WinGet/Packages").glob("Gyan.FFmpeg*/*/bin"))
    if achado:
        os.environ["PATH"] = f"{achado[-1]};{os.environ['PATH']}"      # a API chama ffprobe
    sys.path.insert(0, str(VC))


def ffmpeg() -> str:
    if os.environ.get("TNA_FFMPEG"):
        return os.environ["TNA_FFMPEG"]
    try:
        import imageio_ffmpeg
        return imageio_ffmpeg.get_ffmpeg_exe()
    except Exception:
        return shutil.which("ffmpeg") or sys.exit("ffmpeg não encontrado")


def capcut_aberto() -> bool:
    return "CapCut.exe" in subprocess.run(["tasklist"], capture_output=True, text=True, errors="ignore").stdout


def ttf(nome: str) -> Path:
    arq = FONTES.get(nome) or sys.exit(f"fonte {nome} sem .ttf mapeado em FONTES (capcut.py)")
    for p in (SKILL / "fonts" / arq, *(CAP / "Cache/effect").glob(f"*/*/{arq}")):
        if p.exists():
            return p
    sys.exit(f"não achei {arq}")


# ------------------------------------------------------------------ receita

class Receita:
    """Lê capcut.json, resolve os tempos pela fala e entrega tudo encaixado em quadros de 1/30 s (o CapCut arredonda para isso)."""

    def __init__(self, work: Path):
        self.work = work
        j = lambda p: json.loads((work / p).read_text(encoding="utf-8"))
        self.spec = s = j("capcut.json")
        self.avisos: list[str] = []
        self.base = work / s.get("base", "base.mp4")
        clips = j(s.get("cortes", "edl.json"))["clips"]
        corr = {**s.get("correcoes", {})}
        if (work / "correcoes.json").exists():
            corr = {**j("correcoes.json"), **corr}

        # "dividir": troca de enquadramento sem cortar nada da fala (segundos do vídeo final)
        for d in s.get("dividir", []):
            t = 0.0
            for k, c in enumerate(clips):
                n = c["out"] - c["in"]
                if t + .1 < d < t + n - .1:
                    m = c["in"] + d - t
                    clips[k:k + 1] = [{**c, "out": m}, {**c, "in": m}]; break
                t += n
        # cortes: quadro inteiro no destino e na origem; trecho contínuo emenda sem repetir nem pular quadro
        t, ini = 0.0, []
        for c in clips:
            ini.append(round(t * FPS)); t += c["out"] - c["in"]
        ini.append(round(t * FPS))
        self.fim = ini[-1] / FPS
        self.clips, ant = [], None
        for k, c in enumerate(clips):
            n = ini[k + 1] - ini[k]
            src = ant["src"] + ant["n"] if ant and abs(clips[k - 1]["out"] - c["in"]) < .02 else round(c["in"] * FPS)
            ant = {"k": k, "src": src, "n": n, "f0": ini[k], "t0": ini[k] / FPS, "t1": ini[k + 1] / FPS, "in": c["in"], "out": c["out"]}
            self.clips.append(ant)

        # palavras no tempo final
        self.pal = []
        for x in j(s.get("palavras", "words.json"))["words"]:
            m = (x["s"] + x["e"]) / 2
            for c in self.clips:
                if c["in"] <= m <= c["out"]:
                    txt = x["w"].strip()
                    nu = re.sub(r"[^\w]", "", txt)
                    if nu in corr:
                        txt = txt.replace(nu, corr[nu])
                    f = lambda v: c["t0"] + min(max(v, c["in"]), c["out"]) - c["in"]
                    self.pal.append({"w": txt, "n": self.norm(txt), "s": f(x["s"]), "e": f(x["e"]), "k": c["k"]})
                    break

        self._camera(s)
        self._elementos(s)
        self._legenda(s)
        self._som(s)
        self._validar()

    # -------------------------------------------------------------- tempo

    @staticmethod
    def norm(t: str) -> str:
        return re.sub(r"[^\w]", "", t.lower())

    def tempo(self, x, cena: float = 0.0) -> float:
        """Número = segundos. "+0.3" = depois do início da cena. "corte:14" = corte mais próximo.
        "mas a escritura" = início da frase; [1] = palavra 1 dela; $ = fim da palavra; >12 = só depois de 12 s; +0.1 / -0.1 no fim ajusta."""
        if isinstance(x, (int, float)):
            return self.q(x)
        if re.fullmatch(r"[+]-?[\d.]+", x):
            return self.q(cena + float(x[1:]))
        if x == "fim":
            return self.fim
        m = re.fullmatch(r"corte:([\d.]+)([+-][\d.]+)?", x)
        if m:
            return self.q(min((c["t0"] for c in self.clips), key=lambda v: abs(v - float(m[1]))) + float(m[2] or 0))
        m = re.fullmatch(r"(.+?)(?:\[(\d+)\])?(\$)?(?:>([\d.]+))?([+-][\d.]+)?", x)
        alvo = [self.norm(p) for p in m[1].split()]
        dep = float(m[4] or 0)
        for i in range(len(self.pal) - len(alvo) + 1):
            if self.pal[i]["s"] >= dep and [p["n"] for p in self.pal[i:i + len(alvo)]] == alvo:
                p = self.pal[i + (int(m[2]) if m[2] else (len(alvo) - 1 if m[3] else 0))]
                return self.q(p["e" if m[3] else "s"] + float(m[5] or 0))
        sys.exit(f'capcut.json: não achei na fala "{x}". Rode `capcut.py tempos`.')

    @staticmethod
    def q(t: float) -> float:
        return round(t * FPS) / FPS

    # -------------------------------------------------------------- câmera, transições, efeitos

    def _camera(self, s):
        """Zoom é corte que aproxima e fica. [de, ate] no mesmo trecho vira aproximação lenta por keyframe."""
        fx, fy = s.get("foco", [.5, .5])
        z = s.get("zoom", {})
        padrao = z.get("padrao", [1.0, 1.18])
        perto = lambda t: min(self.clips, key=lambda c: abs(c["t0"] - float(t)))["k"]
        trechos = {perto(t): v for t, v in z.get("trechos", {}).items()}       # chave = segundo em que o trecho começa
        for c in self.clips:
            v = trechos.get(c["k"], padrao[c["k"] % len(padrao)])
            v = v if isinstance(v, dict) else {"z": v}
            zz = v["z"] if isinstance(v["z"], list) else [v["z"], v["z"]]
            c["cam"] = []
            for q in zz:
                lim = (q - 1) / 2                                # deslocamento que ainda não mostra borda preta
                sobe = lambda f, alvo: max(-lim, min(lim, q * (f - .5) - (alvo - .5)))
                c["cam"].append((q, sobe(fx, v.get("x", fx)), sobe(fy, v.get("y", fy))))
        self.trans, self.efeitos = {}, []
        for t in s.get("transicoes", []):
            em = self.tempo(t["em"])
            k = min(range(1, len(self.clips)), key=lambda i: abs(self.clips[i]["t0"] - em))
            if abs(self.clips[k]["t0"] - em) > .12:
                self.avisos.append(f'transição {t["nome"]} em {em:.2f}s não cai em corte (o mais perto é {self.clips[k]["t0"]:.2f}s)')
            self.trans[k - 1] = {"nome": t["nome"], "dur": t.get("dur", .4), "t": self.clips[k]["t0"]}
        for e in s.get("efeitos", []):
            self.efeitos.append({"nome": e["nome"], "a": self.tempo(e["de"]), "b": self.tempo(e["ate"])})

    # -------------------------------------------------------------- imagens e textos

    def _elementos(self, s):
        self.img, self.txt = [], []
        cores = s.get("cores", {})
        cor = lambda c: cores.get(c, c)
        for cena in s.get("cenas", []):
            a0, b0 = self.tempo(cena["de"]), self.tempo(cena["ate"])
            for i in cena.get("imagens", []):
                i = {"arq": i} if isinstance(i, str) else i
                a, b = self.tempo(i.get("de", a0), a0), self.tempo(i.get("ate", b0), a0)
                self.img.append({"cena": cena.get("nome", ""), "arq": self.work / i["arq"], "a": a, "b": b,
                                 "entra": i.get("entra", cena.get("entra")), "entra_dur": i.get("entra_dur", .3),
                                 "sai": i.get("sai", cena.get("sai", "Fade_Out")), "sai_dur": i.get("sai_dur", .2)})
            for x in cena.get("textos", []):
                a, b = self.tempo(x.get("de", a0), a0), self.tempo(x.get("ate", b0), a0)
                f, tam = x.get("fonte", "Poppins_Bold"), x["tam"]
                larg = self.largura(x["txt"], f, tam)
                px = x["esq"] + larg / 2 if "esq" in x else x.get("x", W / 2)
                self.txt.append({"cena": cena.get("nome", ""), "txt": x["txt"], "x": px, "y": x["y"], "tam": tam, "fonte": f, "cor": cor(x.get("cor", "#FFFFFF")),
                                 "a": a, "b": b, "entra": x.get("entra", "Fade_In"), "entra_dur": x.get("entra_dur", .2),
                                 "sai": x.get("sai", cena.get("sai", "Fade_Out")), "sai_dur": x.get("sai_dur", .2), "larg": larg,
                                 "destaque": {k: cor(v) for k, v in x.get("destaque", {}).items()}, "borda": x.get("borda", 0), "grupo": "texto"})
        self.trilhas(self.img, "arte")
        self.trilhas(self.txt, "texto")

    @staticmethod
    def trilhas(itens, nome):
        """Menor número de trilhas sem sobrepor, mantendo a ordem de pintura da receita."""
        for k, i in enumerate(itens):
            por_cima = [o["nivel"] for o in itens[:k] if o["a"] < i["b"] - 1e-6 and i["a"] < o["b"] - 1e-6]
            i["nivel"] = max(por_cima) + 1 if por_cima else 0
            i["trilha"] = f"{nome} {i['nivel'] + 1}"

    _fontes: dict = {}

    @classmethod
    def fonte(cls, nome, px):
        from PIL import ImageFont
        return cls._fontes.setdefault((nome, px), ImageFont.truetype(str(ttf(nome)), px))

    @classmethod
    def largura(cls, txt, fonte, tam) -> float:
        return max(cls.fonte(fonte, 200).getlength(l) for l in txt.split("\n")) * tam * PX / 200

    # -------------------------------------------------------------- legenda

    def _legenda(self, s):
        g = s.get("legenda")
        self.leg = []
        if not g:
            return
        f, tam, lim = g.get("fonte", "Poppins_Bold"), g.get("tam", 12.5), g.get("largura", 800)
        esconde = [(self.tempo(a), self.tempo(b)) for a, b in g.get("esconder", [])]
        # frase = fala sem pausa, pontuação nem salto de corte; dentro dela, quebra equilibrada que não termina em conectivo
        frases, at = [], []
        for p in self.pal:
            if at:
                a, c0, c1 = at[-1], self.clips[at[-1]["k"]], self.clips[p["k"]]
                salto = p["k"] != a["k"] and c1["src"] != c0["src"] + c0["n"]
                if salto or p["s"] - a["e"] > .45 or re.search(r"[.?!,;:]$", a["w"]) or p["k"] - 1 in self.trans and p["k"] != a["k"]:
                    frases.append(at); at = []
            at.append(p)
        frases += [at] if at else []
        for i in range(len(frases) - 2, -1, -1):                              # "Aí, sim, no tabelionato": palavra solta com vírgula anda com a próxima
            a, b = frases[i], frases[i + 1]
            if len(a) == 1 and a[0]["w"].endswith(",") and b[0]["s"] - a[0]["e"] < .3 and b[0]["k"] - a[0]["k"] <= 1 and a[0]["k"] not in self.trans:
                frases[i:i + 2] = [a + b]
        fraco = set("a o as os e é de do da dos das no na nos nas em um uma que com por para se como eu tu me te nós você seu sua meu minha não".split())
        blocos = []
        for fr in frases:
            custo, vem = [0.0] + [9e9] * len(fr), [0] * (len(fr) + 1)
            for b in range(1, len(fr) + 1):
                for a in range(max(0, b - g.get("palavras", 4)), b):
                    larg = self.largura(" ".join(x["w"] for x in fr[a:b]), f, tam)
                    if larg > lim and b - a > 1: continue
                    c = custo[a] + (1 - larg / lim) ** 2 + .25 + (.5 if b < len(fr) and fr[b - 1]["n"] in fraco else 0) + (.6 if b - a == 1 and len(fr) > 1 else 0) - (.7 if b < len(fr) and fr[b - 1]["w"].endswith(",") else 0)
                    c += .8 if fr[b - 1]["e"] - fr[a]["s"] < .45 and len(fr) > 1 else 0
                    if c < custo[b]: custo[b], vem[b] = c, a
            b, partes = len(fr), []
            while b: partes.append(fr[vem[b]:b]); b = vem[b]
            blocos += partes[::-1]
        ouro, cad = {self.norm(x) for x in g.get("destaque", [])}, g.get("destaque_min", 8)
        ult = -99.0
        for i, b in enumerate(blocos):
            a = self.q(b[0]["s"])
            prox = self.q(blocos[i + 1][0]["s"]) if i + 1 < len(blocos) else self.fim
            fim = prox if prox - b[-1]["e"] < .5 else self.q(b[-1]["e"] + .25)
            c = self.clips[b[-1]["k"]]                                    # não deixa a legenda vazar para depois de transição ou salto
            if c["k"] + 1 < len(self.clips) and (c["k"] in self.trans or self.clips[c["k"] + 1]["src"] != c["src"] + c["n"]):
                fim = min(fim, c["t1"])
            for x, y in esconde:                                          # começou escondida e continua depois: aparece no fim do trecho
                if x <= a < y: a = y
            if fim - a < .4 and any(a == y for _, y in esconde):
                continue
            for x, y in esconde:
                if a < x < fim:
                    fim = x
            txt = " ".join(x["w"] for x in b)
            txt = re.sub(r"[.,;:]+$", "", txt).replace(" - ", ", ")
            d = {}
            for x in b:
                if x["n"] in ouro and a - ult >= cad:
                    d = {re.sub(r"[^\w]", "", x["w"]): g.get("cor_destaque", "#E0B84A")}; ult = a; break
            self.leg.append({"cena": "legenda", "txt": txt, "x": W / 2, "y": g.get("y", 1370), "tam": tam, "fonte": f, "cor": g.get("cor", "#FFFFFF"), "a": a, "b": fim,
                             "entra": g.get("entra", "Pop_Up"), "entra_dur": g.get("entra_dur", .13), "sai": None, "sai_dur": 0, "destaque": d,
                             "borda": g.get("borda", 40), "larg": self.largura(txt, f, tam), "grupo": "legenda", "trilha": "legenda", "nivel": 0})

    # -------------------------------------------------------------- som

    def _som(self, s):
        m = s.get("musica")
        self.mus = None
        if m:
            p = Path(m["arq"]); p = p if p.is_absolute() else (self.work / p if (self.work / p).exists() else SKILL / "assets/musica" / p)
            self.mus = {"arq": p, "ini": m.get("inicio", 0), "vol": m.get("vol", .11), "entra": m.get("entra", .6), "sai": m.get("sai", 1.5)}
        self.sfx = []
        for x in s.get("sons", []):
            achados = [x["som"]] if x["som"].endswith(".wav") else list((SKILL / "assets/sfx").glob(f"*/{x['som']}.wav"))
            if not achados:
                sys.exit(f"som {x['som']} não existe no acervo")
            p = Path(achados[0]); w = wave.open(str(p)); d = w.getnframes() / w.getframerate()
            t = self.tempo(x["t"]) - (d if x.get("termina") else 0)          # riser termina na revelação
            self.sfx.append({"t": max(0, self.q(t)), "arq": p, "vol": x.get("vol", .3), "dur": d, "motivo": x.get("motivo", "")})

    # -------------------------------------------------------------- validação

    def _validar(self):
        av = self.avisos
        for i in self.img:
            if not i["arq"].exists(): av.append(f"imagem não existe: {i['arq']}")
        for x in self.txt + self.leg:
            if x["larg"] > LARG_MAX: av.append(f'texto "{x["txt"]}" tem {x["larg"]:.0f} px; o CapCut quebra acima de {LARG_MAX}')
            if re.search("[—–]", x["txt"]): av.append(f'travessão em "{x["txt"]}"')
            if x["b"] - x["a"] < .2: av.append(f'texto "{x["txt"]}" fica só {x["b"] - x["a"]:.2f}s no ar')
        for x in self.img + self.txt:
            if x["b"] <= x["a"]: av.append(f'{x["cena"]}: elemento termina antes de começar ({x["a"]:.2f} > {x["b"]:.2f})')
            if x["b"] > self.fim + .01: av.append(f'{x["cena"]}: passa do fim do vídeo')
        mom = []
        for x in sorted(self.sfx, key=lambda v: v["t"]):
            if not mom or x["t"] - mom[-1] > .35 + 1.6 * (x["vol"] == 0): mom.append(x["t"])
        self.momentos = mom
        if len(mom) > self.fim / 10 + 1: av.append(f"{len(mom)} sons em {self.fim:.0f}s: teto é 1 a cada 10 s")
        cen = sorted({(x["a0"], x["b0"]) for x in [{"a0": self.tempo(c["de"]), "b0": self.tempo(c["ate"])} for c in self.spec.get("cenas", [])]})
        for (a, b), (c, d) in zip(cen, cen[1:]):
            if c - b < 2.5: av.append(f"só {c - b:.1f}s de fala limpa entre a cena que sai em {b:.1f}s e a que entra em {c:.1f}s")
        for tipo, nomes in (("transicao", [t["nome"] for t in self.trans.values()]), ("efeito", [e["nome"] for e in self.efeitos]),
                            ("entrada", [i["entra"] for i in self.img]), ("saida", [i["sai"] for i in self.img]),
                            ("texto_entrada", [x["entra"] for x in self.txt + self.leg]), ("texto_saida", [x["sai"] for x in self.txt + self.leg])):
            novos = {n for n in nomes if n} - CONFIRMADOS[tipo]
            if novos: av.append(f"biblioteca ainda não confirmada no CapCut dele ({tipo}): {', '.join(sorted(novos))}")

    def resumo(self):
        print(f"{self.spec['nome']} | {self.fim:.2f}s | {len(self.clips)} trechos | {len(self.img)} imagens | {len(self.txt)} textos | {len(self.leg)} legendas | {len(self.sfx)} sons")
        for c in self.spec.get("cenas", []):
            print(f"  {self.tempo(c['de']):6.2f} a {self.tempo(c['ate']):6.2f}  {c.get('nome', '')}")
        for a in self.avisos: print("  AVISO:", a)


# ------------------------------------------------------------------ montar

def recorte(p: Path, dst: Path):
    """Corta a sobra transparente: a peça fica clicável no CapCut e anima no próprio eixo. Devolve arquivo, escala e centro."""
    from PIL import Image
    im = Image.open(p).convert("RGBA")
    b = im.getchannel("A").getbbox() or (0, 0, *im.size)
    b = (max(0, b[0] - 2), max(0, b[1] - 2), min(im.width, b[2] + 2), min(im.height, b[3] + 2))
    s = W / im.width
    o = dst / p.name
    im.crop(b).save(o)
    w, h = (b[2] - b[0]) * s, (b[3] - b[1]) * s
    return o, 1 / min(W / w, H / h), ((b[0] + b[2]) / 2 * s, (b[1] + b[3]) / 2 * s)     # escala 1 no CapCut = encaixar na tela


def estado(work: Path) -> dict:
    p = work / "capcut_estado.json"
    return json.loads(p.read_text(encoding="utf-8")) if p.exists() else {}


def sha(p: Path) -> str:
    return hashlib.sha1(p.read_bytes()).hexdigest() if p.exists() else ""


def nome_livre(work: Path, nome: str) -> str:
    """Nunca passa por cima de projeto que o Douglas abriu: se o arquivo mudou desde que eu gravei, nasce um v2, v3..."""
    n, k = nome, 1
    while (DRAFTS / n).exists() and estado(work).get(n) != sha(DRAFTS / n / "draft_content.json"):
        k += 1; n = f"{nome} v{k}"
    return n


def montar(r: Receita):
    if capcut_aberto(): sys.exit("O CapCut está aberto. Feche e rode de novo (ele sobrescreve a lista de projetos ao fechar).")
    graves = [a for a in r.avisos if re.search("não existe|termina antes|travessão", a)]
    if graves: sys.exit("corrija antes: " + " | ".join(graves))
    os.chdir(VC)
    import pyJianYingDraft as draft
    from add_audio_track import add_audio_track
    from add_effect_impl import add_effect_impl
    from add_image_impl import add_image_impl
    from add_text_impl import add_text_impl, TextStyleRange
    from add_video_keyframe_impl import add_video_keyframe_impl
    from add_video_track import add_video_track
    from draft_cache import DRAFT_CACHE
    from save_draft_impl import save_draft_impl
    from pyJianYingDraft import Text_border, Text_style
    from util import hex_to_rgb

    nome = nome_livre(r.work, r.spec["nome"])
    us = lambda t: round(t * 1e6) / 1e6       # a API arredonda início e duração separados: 1 µs a mais vira "sobreposição" entre peças coladas
    tmp = r.work / "_recortes"; shutil.rmtree(tmp, ignore_errors=True); tmp.mkdir()
    did = None
    for c in r.clips:
        z, x, y = c["cam"][0]
        tr = r.trans.get(c["k"], {})
        did = add_video_track(video_url=str(r.base), draft_id=did, width=W, height=H, start=us(c["src"] / FPS), end=us(c["src"] / FPS) + us(c["t1"]) - us(c["t0"]), target_start=us(c["t0"]),
                              track_name="main", scale_x=z, scale_y=z, transform_x=-2 * x, transform_y=2 * y, volume=r.spec.get("voz_vol", 1.0),
                              transition=tr.get("nome"), transition_duration=tr.get("dur", .4))["draft_id"]
        if c["cam"][0] != c["cam"][1]:
            for (z, x, y), t in zip(c["cam"], (c["t0"], c["t1"] - 1 / FPS)):
                add_video_keyframe_impl(draft_id=did, track_name="main", property_types=["uniform_scale", "position_x", "position_y"], times=[t] * 3,
                                        values=[f"{z:.4f}", f"{-2 * x:.5f}", f"{2 * y:.5f}"])
    for i in r.img:
        arq, esc, (cx, cy) = recorte(i["arq"], tmp)
        add_image_impl(image_url=str(arq), draft_id=did, start=us(i["a"]), end=us(i["b"]), track_name=i["trilha"], scale_x=esc, scale_y=esc,
                       transform_x=(cx - W / 2) / (W / 2), transform_y=(H / 2 - cy) / (H / 2), intro_animation=i["entra"], intro_animation_duration=i["entra_dur"],
                       outro_animation=i["sai"], outro_animation_duration=i["sai_dur"])
    for x in r.txt + r.leg:
        kw = {}
        if x["borda"]: kw = dict(border_width=x["borda"], border_color="#000000", border_alpha=1.0)
        est = []
        for pal, cor in x["destaque"].items():
            i = x["txt"].find(pal)
            if i < 0: sys.exit(f'destaque "{pal}" não está em "{x["txt"]}"')
            borda = Text_border(alpha=1.0, color=(0, 0, 0), width=x["borda"]) if x["borda"] else None
            est.append(TextStyleRange(start=i, end=i + len(pal), style=Text_style(size=x["tam"], color=hex_to_rgb(cor)), border=borda, font_str=x["fonte"]))
        add_text_impl(text=x["txt"], start=us(x["a"]), end=us(x["b"]), draft_id=did, track_name=x["trilha"], transform_x=(x["x"] - W / 2) / (W / 2), transform_y=(H / 2 - x["y"]) / (H / 2),
                      font=x["fonte"], font_color=x["cor"], font_size=x["tam"], intro_animation=x["entra"], intro_duration=x["entra_dur"],
                      outro_animation=x["sai"], outro_duration=x["sai_dur"] or .1, text_styles=est or None, **kw)
    for n, e in enumerate(r.efeitos):
        add_effect_impl(e["nome"], "scene", us(e["a"]), us(e["b"]), draft_id=did, track_name="efeito")
    if r.mus:
        add_audio_track(audio_url=str(r.mus["arq"]), draft_id=did, start=us(r.mus["ini"]), end=us(r.mus["ini"]) + us(r.fim), target_start=0, volume=r.mus["vol"], track_name="musica")
        for seg in DRAFT_CACHE[did].tracks["musica"].segments:
            seg.add_fade(int(r.mus["entra"] * 1e6), int(r.mus["sai"] * 1e6))
            DRAFT_CACHE[did].materials.audio_fades.append(seg.fade)
    trs = []
    for x in r.sfx:                                           # um som por vez em cada trilha
        k = next((i for i, f in enumerate(trs) if f <= x["t"] + 1e-6), None)
        if k is None: trs.append(0); k = len(trs) - 1
        fim = min(x["dur"], r.fim - x["t"]); trs[k] = x["t"] + fim
        add_audio_track(audio_url=str(x["arq"]), draft_id=did, start=0, end=us(fim), target_start=us(x["t"]), volume=x["vol"], track_name=f"efeito sonoro {k + 1}")

    if not save_draft_impl(did, None, project_name=nome, auto_deploy=False).get("success"): sys.exit("a API não salvou o projeto")
    registrar(r, VC / did, nome)
    shutil.rmtree(tmp, ignore_errors=True)


def registrar(r: Receita, src: Path, nome: str):
    """Copia o projeto para a pasta do CapCut e põe na lista dele, no formato que o próprio CapCut grava."""
    dst = DRAFTS / nome
    if dst.exists(): shutil.rmtree(dst)                       # só chega aqui se fui eu que gravei e ninguém abriu
    shutil.copytree(src, dst)
    b = (dst / "draft_info.json").read_text(encoding="utf-8")
    b = b.replace(json.dumps(str(src))[1:-1], json.dumps(str(dst))[1:-1]).replace(src.as_posix(), dst.as_posix())
    c = json.loads(b)
    c.setdefault("platform", {})["os"] = "windows"
    ordem = {"video": 0, "audio": 1, "effect": 2, "text": 3}
    nivel = lambda t: (ordem.get(t["type"], 4), -1 if t.get("name") == "main" else (99 if t.get("name") == "legenda" else int((re.findall(r"\d+", t.get("name", "")) or [0])[0])))
    c["tracks"] = sorted((t for t in c["tracks"] if t["segments"]), key=nivel)
    nt = 0
    for k, t in enumerate(c["tracks"]):
        if t["type"] == "video": t["flag"] = 0 if k == 0 else 2
        for s in t["segments"]:
            s["track_render_index"] = k
            s["render_index"] = {"video": k, "effect": 10000 + k, "text": 14000 + nt}.get(t["type"], 0)
            nt += t["type"] == "text"
    # a API anexa a todo texto uma referência de velocidade sem gravar o material; o CapCut descarta ao abrir, aqui já sai limpo
    ids = {m["id"] for l in c["materials"].values() if isinstance(l, list) for m in l if isinstance(m, dict) and "id" in m}
    for t in c["tracks"]:
        for s in t["segments"]:
            s["extra_material_refs"] = [x for x in s.get("extra_material_refs", []) if x in ids]
    for m in c["materials"]["texts"]:                         # fonte apontando para o arquivo que o CapCut já tem
        ct = json.loads(m["content"])
        for st in ct.get("styles", []):
            p = st.get("font", {}).get("path", "")
            if p and not Path(p).exists() and Path(p).name in FONTES.values():
                st["font"]["path"] = ttf(next(k for k, v in FONTES.items() if v == Path(p).name)).as_posix()
        m["content"] = json.dumps(ct, ensure_ascii=False)
    for f in ("draft_content.json", "draft_info.json"):
        (dst / f).write_text(json.dumps(c, ensure_ascii=False), encoding="utf-8")

    raiz = DRAFTS / "root_meta_info.json"
    shutil.copy(raiz, r.work / "root_meta_info.antes.json")
    m = json.loads(raiz.read_text(encoding="utf-8"))
    loja = [x for x in m["all_draft_store"] if x["draft_name"] != nome]
    novo, agora, d = str(uuid.uuid4()).upper(), int(time.time() * 1e6), dst.as_posix()
    tam = sum(p.stat().st_size for p in dst.rglob("*") if p.is_file())
    item = dict(next((x for x in loja if x["draft_name"].startswith("TESTE TNA")), loja[0]))
    item.update(draft_name=nome, draft_id=novo, draft_fold_path=d, draft_json_file=d + "\\draft_content.json", draft_cover=d + "\\draft_cover.jpg",
                tm_duration=c["duration"], tm_draft_create=agora, tm_draft_modified=agora, draft_timeline_materials_size=tam)
    m["all_draft_store"] = [item] + loja
    m["draft_ids"] = len(m["all_draft_store"])
    raiz.write_text(json.dumps(m, ensure_ascii=False), encoding="utf-8")
    mp = dst / "draft_meta_info.json"
    k = json.loads(mp.read_text(encoding="utf-8"))
    k.update(draft_fold_path=d, draft_root_path=DRAFTS.as_posix(), draft_name=nome, draft_id=novo, tm_duration=c["duration"], tm_draft_create=agora,
             tm_draft_modified=agora, draft_timeline_materials_size=tam)
    mp.write_text(json.dumps(k, ensure_ascii=False), encoding="utf-8")
    e = estado(r.work); e[nome] = sha(dst / "draft_content.json"); e["_ultimo"] = nome
    (r.work / "capcut_estado.json").write_text(json.dumps(e, ensure_ascii=False, indent=1), encoding="utf-8")
    shutil.rmtree(src, ignore_errors=True)
    print(f'projeto "{nome}" na lista do CapCut | {c["duration"] / 1e6:.2f}s | {tam / 1e6:.0f} MB | {dst}')


# ------------------------------------------------------------------ conferir

def conferir(r: Receita):
    nome = estado(r.work).get("_ultimo") or r.spec["nome"]
    dst = DRAFTS / nome
    if not dst.exists(): sys.exit(f"não achei o projeto {nome}")
    mexido = estado(r.work).get(nome) != sha(dst / "draft_content.json")
    c = json.loads((dst / "draft_content.json").read_text(encoding="utf-8"))
    mt = c["materials"]; erros = []
    print(f'"{nome}" | {"ABERTO e salvo pelo CapCut" if mexido else "ainda como eu gravei"} | {c["duration"] / 1e6:.2f}s (receita {r.fim:.2f}s)')
    if abs(c["duration"] / 1e6 - r.fim) > .05: erros.append("duração diferente da receita")
    ids = {m["id"]: (tp, m) for tp, l in mt.items() if isinstance(l, list) for m in l if isinstance(m, dict) and "id" in m}
    for tp in ("videos", "audios"):
        for m in mt[tp]:
            if not Path(m["path"]).exists(): erros.append(f"mídia não encontrada: {m['path']}")
    for t in c["tracks"]:
        fim = 0
        for s in sorted(t["segments"], key=lambda s: s["target_timerange"]["start"]):
            tr = s["target_timerange"]
            if tr["start"] < fim - 2: erros.append(f'sobreposição na trilha {t.get("name")} em {tr["start"] / 1e6:.2f}s')
            fim = tr["start"] + tr["duration"]
            if s["material_id"] not in ids: erros.append(f'peça sem material em {tr["start"] / 1e6:.2f}s')
            for ref in s.get("extra_material_refs", []):
                if ref not in ids: erros.append(f'referência solta em {tr["start"] / 1e6:.2f}s')
        print(f'  {t["type"]:6} {t.get("name") or "":20} {len(t["segments"]):3} peças')
    if mexido:                                                # aberto: o CapCut preenche o caminho local de cada item da biblioteca
        falta = {m.get("name") for m in mt.get("transitions", []) + mt.get("video_effects", []) if not m.get("path")}
        falta |= {a.get("name") for m in mt.get("material_animations", []) for a in m.get("animations", []) if not a.get("path")}
        print("  biblioteca que o CapCut não carregou:", ", ".join(sorted(filter(None, falta))) or "nada, carregou tudo")
    print("ERROS:\n  " + "\n  ".join(erros) if erros else "sem erro")
    return not erros


# ------------------------------------------------------------------ prévia

def previa(r: Receita, quadros=None, saida=None):
    """Mesma receita em MP4. Posição, tempo, corte e som são fiéis; animações, transições e efeitos da biblioteca são aproximados."""
    import cv2
    import numpy as np
    from PIL import Image, ImageDraw, ImageFont
    FF = ffmpeg()

    def peca(im: "Image.Image", x, y):
        b = im.getchannel("A").getbbox() or (0, 0, 1, 1)
        a = np.asarray(im.crop(b)).astype(np.float32) / 255
        a[..., :3] *= a[..., 3:]
        return a, x + (b[0] + b[2]) / 2, y + (b[1] + b[3]) / 2

    def arte_txt(x):
        k = 2; px = x["tam"] * PX * k; f = ImageFont.truetype(str(ttf(x["fonte"])), round(px))
        asc, desc = f.getmetrics(); st = round(px * x["borda"] / 100 * .13); m = st + 24
        lin = x["txt"].split("\n"); larg = [f.getlength(l) for l in lin]; alt = asc + desc
        im = Image.new("RGBA", (int(max(larg)) + 2 * m, alt * len(lin) + 2 * m)); d = ImageDraw.Draw(im)
        for passo in ((1, 0) if st else (0,)):                        # contorno inteiro antes, para não comer a letra vizinha
            for i, l in enumerate(lin):
                cx = m + (max(larg) - larg[i]) / 2; y0 = m + i * alt
                partes = [(l, x["cor"])]
                for pal, cor in x["destaque"].items():
                    if pal in l:
                        a, b = l.split(pal, 1); partes = [(a, x["cor"]), (pal, cor), (b, x["cor"])]
                for s, cor in partes:
                    d.text((cx, y0), s, font=f, fill="#000000" if passo else cor, stroke_width=st if passo else 0, stroke_fill="#000000"); cx += f.getlength(s)
        im = im.resize((im.width // k, im.height // k), Image.LANCZOS)
        return peca(im, x["x"] - im.width / 2, x["y"] - im.height / 2)

    cam = []
    for i in r.img:
        im = Image.open(i["arq"]).convert("RGBA"); im = im if im.width == W else im.resize((W, H), Image.LANCZOS)
        cam.append({**i, "p": peca(im, 0, 0)})
    cam += [{**x, "p": arte_txt(x)} for x in r.txt + r.leg]

    def anim(nome, p):
        """p de 0 a 1: devolve alfa, escala, dx, dy."""
        s = 1 - (1 - min(1, max(0, p))) ** 3
        n = (nome or "").lower()
        if not n: return 1, 1, 0, 0
        al = min(1, p * 1.8)
        if "slide" in n:
            dx = {"right": -1, "left": 1}; dy = {"up": 1, "down": -1}
            return al, 1, sum(v for k, v in dx.items() if k in n) * 160 * (1 - s), sum(v for k, v in dy.items() if k in n) * 160 * (1 - s)
        if "zoom" in n: return al, .55 + .45 * s, 0, 0
        if "pop" in n or "bounce" in n or "spring" in n: return al, (.6 + .48 * p / .8) if p < .8 else 1.08 - .08 * (p - .8) / .2, 0, 0
        return min(1, p), 1, 0, 0

    def cola(q, c, t):
        a, cx, cy = c["p"]; al, z, dx, dy = 1, 1, 0, 0
        if c["entra"] and t < c["a"] + c["entra_dur"]: al, z, dx, dy = anim(c["entra"], (t - c["a"] + 1 / FPS) / c["entra_dur"])
        elif c["sai"] and t > c["b"] - c["sai_dur"]: al, z, dx, dy = anim(c["sai"], (c["b"] - t) / c["sai_dur"])
        if abs(z - 1) > .004: a = cv2.resize(a, None, fx=z, fy=z, interpolation=cv2.INTER_LINEAR)
        h, w = a.shape[:2]; x0, y0 = round(cx + dx - w / 2), round(cy + dy - h / 2)
        ax, ay, bx, by = max(0, x0), max(0, y0), min(W, x0 + w), min(H, y0 + h)
        if bx <= ax or by <= ay: return
        a = a[ay - y0:by - y0, ax - x0:bx - x0] * al
        roi = q[ay:by, ax:bx]; roi *= 1 - a[..., 3:]; roi += a[..., :3] * 255

    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    vinheta = 1 - .55 * np.clip((((xx - W / 2) / W) ** 2 + ((yy - H / 2) / H) ** 2) * 2.2, 0, 1)[..., None]

    def compor(src, c, n, f):
        t = f / FPS; p = n / max(1, c["n"] - 1); (z0, x0, y0), (z1, x1, y1) = c["cam"]
        z, ux, uy = z0 + (z1 - z0) * p, x0 + (x1 - x0) * p, y0 + (y1 - y0) * p
        borrao = 0
        for tr in r.trans.values():
            d = abs(t - tr["t"]) / (tr["dur"] / 2)
            if d < 1:
                borrao = (1 - d) * 26
                if "pull" in tr["nome"].lower(): z *= 1 + .35 * (1 - d) ** 2
        e = W / src.shape[1] * z
        M = np.float32([[e, 0, W / 2 - W * z / 2 - ux * W], [0, e, H / 2 - H * z / 2 - uy * H]])
        q = cv2.warpAffine(src, M, (W, H), flags=cv2.INTER_AREA if e < .7 else cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
        if borrao > 1: q = cv2.GaussianBlur(q, (0, 0), borrao)
        q = q.astype(np.float32)
        for ef in r.efeitos:
            if ef["a"] <= t < ef["b"] and "vign" in ef["nome"].lower(): q *= vinheta
        for x in cam:
            if x["a"] - 1e-4 <= t < x["b"] - 1e-4: cola(q, x, t)
        return np.clip(q, 0, 255).astype(np.uint8)

    info = subprocess.run([FF, "-hide_banner", "-i", str(r.base)], capture_output=True, text=True, errors="ignore").stderr
    bw, bh = map(int, re.search(r"Video:.*?(\d{3,5})x(\d{3,5})", info).groups())

    def ler(f0, n):
        cmd = [FF, "-v", "error", "-ss", f"{max(0, f0 / FPS - .004):.4f}", "-i", str(r.base), "-frames:v", str(n), "-vf", "scale=in_color_matrix=bt709:in_range=tv,format=rgb24", "-f", "rawvideo", "-"]
        return subprocess.Popen(cmd, stdout=subprocess.PIPE, bufsize=bw * bh * 3)
    um = lambda pr: np.frombuffer(pr.stdout.read(bw * bh * 3), np.uint8).reshape(bh, bw, 3)

    if quadros:
        pasta = r.work / "quadros"; pasta.mkdir(exist_ok=True); L = []
        for t in quadros:
            f = min(round(t * FPS), round(r.fim * FPS) - 1); c = next(c for c in r.clips if c["f0"] <= f < c["f0"] + c["n"]); n = f - c["f0"]
            L.append(Image.fromarray(compor(um(ler(c["src"] + n, 1)), c, n, f)).resize((360, 640), Image.LANCZOS))
            ImageDraw.Draw(L[-1]).text((8, 6), f"{t:.2f}", fill="#FF00FF", font=ImageFont.truetype(str(ttf("Poppins_Bold")), 20))
        col = min(6, len(L)); o = Image.new("RGB", (col * 360, -(-len(L) // col) * 640))
        for i, x in enumerate(L): o.paste(x, (i % col * 360, i // col * 640))
        o.save(pasta / "folha.jpg", quality=88); print(pasta / "folha.jpg"); return

    # som: montado no mesmo quadro que o CapCut usa, sem normalizar, para medir o que ele vai exportar
    SR = 48000
    def som(arq, ss=0.0, d=None):
        cmd = [FF, "-v", "error", "-ss", f"{ss:.4f}", "-i", str(arq)] + (["-t", f"{d:.4f}"] if d else []) + ["-f", "f32le", "-ac", "2", "-ar", str(SR), "-"]
        return np.frombuffer(subprocess.run(cmd, capture_output=True).stdout, np.float32).reshape(-1, 2)
    N = round(r.fim * SR); mix = np.zeros((N, 2), np.float32); voz = som(r.base)
    for c in r.clips:
        a, b, o = round(c["src"] / FPS * SR), round((c["src"] + c["n"]) / FPS * SR), round(c["t0"] * SR)
        s = voz[a:b]; s = s[:N - o]; mix[o:o + len(s)] += s * r.spec.get("voz_vol", 1.0)
    if r.mus:
        m = som(r.mus["arq"], r.mus["ini"], r.fim)[:N].copy() * r.mus["vol"]
        if len(m) < N: r.avisos.append("música acaba antes do vídeo"); print("AVISO: música acaba antes do vídeo")
        e, s = int(r.mus["entra"] * SR), int(r.mus["sai"] * SR); m[:e] *= np.linspace(0, 1, e)[:, None]; m[-s:] *= np.linspace(1, 0, s)[:, None]; mix[:len(m)] += m
    for x in r.sfx:
        s = som(x["arq"]); o = round(x["t"] * SR); s = s[:N - o]; mix[o:o + len(s)] += s * x["vol"]
    wav = r.work / "_previa.f32"; np.clip(mix, -1, 1).tofile(wav)

    sai = Path(saida) if saida else r.work / "previa.mp4"
    enc = subprocess.Popen([FF, "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-", "-f", "f32le", "-ac", "2", "-ar", str(SR), "-i", str(wav),
                            "-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p", "-c:v", "libx264", "-crf", "18", "-preset", "fast", "-color_primaries", "bt709", "-color_trc", "bt709",
                            "-colorspace", "bt709", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", str(sai)], stdin=subprocess.PIPE)
    t0 = time.time()
    for k, c in enumerate(r.clips):
        if k == 0 or c["src"] != r.clips[k - 1]["src"] + r.clips[k - 1]["n"]:
            n = c["n"]
            for d, g in zip(r.clips[k:], r.clips[k + 1:]):
                if g["src"] != d["src"] + d["n"]: break
                n += g["n"]
            pr = ler(c["src"], n)
        for n in range(c["n"]): enc.stdin.write(compor(um(pr), c, n, c["f0"] + n).tobytes())
    enc.stdin.close(); enc.wait(); wav.unlink()
    med = subprocess.run([FF, "-hide_banner", "-i", str(sai), "-af", "ebur128=peak=true", "-f", "null", "-"], capture_output=True, text=True, errors="ignore").stderr
    print(f"{sai} | {time.time() - t0:.0f}s de render | volume {re.findall(r'I: +(-?[0-9.]+) LUFS', med)[-1]} LUFS | pico {re.findall(r'Peak: +(-?[0-9.]+) dBFS', med)[-1]} dBFS")


# ------------------------------------------------------------------ base

def base(video: Path, work: Path, larg: int, contraste: float):
    """Bruto INTEIRO (os cortes ficam no CapCut e continuam editáveis), 30 fps, SDR bt709 e voz nivelada. Eco não sai: só a pedido."""
    FF = ffmpeg(); os.environ["TNA_FFMPEG"] = FF
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    from common import probe
    from render import loudnorm_two_pass
    from voz_eq import eq_auto
    work.mkdir(parents=True, exist_ok=True)
    info = probe(video)
    alt = round(larg * info["h"] / info["w"] / 2) * 2
    P = json.loads((SKILL / "presets.json").read_text(encoding="utf-8"))
    eq, resumo = eq_auto(video, "highpass=f=85")
    voz = P["voz"]["cadeia"].replace("{denoise}", "").replace("{eq}", eq)
    print("voz: equalização medida", resumo, flush=True)
    run = lambda *a: subprocess.run([FF, "-v", "error", "-y", *a], check=True)
    run("-i", str(video), "-vn", "-af", voz + ",aresample=48000", "-c:a", "pcm_s16le", str(work / "voz0.wav"))
    print("voz", loudnorm_two_pass(work / "voz0.wav", work / "voz.wav", -15.0, -2.0)["input_i"], "LUFS -> -15", flush=True)
    (work / "voz0.wav").unlink()
    # HDR do iPhone: converter só a matriz (2020 -> 709). Tonemap (hable) deixa a pele laranja; sem conversão fica verde. Medido em 15/12/2026.
    cor = ("format=yuv420p10le,zscale=min=2020_ncl:pin=2020:tin=709:rin=tv:m=709:p=709:t=709:r=tv," if info["hdr"] else "")
    vf = (f"fps={FPS},scale={larg}:{alt}:flags=lanczos,setsar=1,{cor}format=yuv420p" + (f",eq=contrast={contraste}" if contraste != 1 else "")
          + ",sidedata=delete,setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv")
    tmp = work / "base.tmp.mp4"
    run("-i", str(video), "-i", str(work / "voz.wav"), "-map", "0:v:0", "-map", "1:a:0", "-vf", vf, "-c:v", "libx264", "-preset", "fast", "-crf", "16", "-g", str(FPS),
        "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709", "-c:a", "aac", "-b:a", "256k", "-map_metadata", "-1", "-movflags", "+faststart", str(tmp))
    os.replace(tmp, work / "base.mp4")
    print(f"base pronta: {work / 'base.mp4'} | {larg}x{alt} | HDR convertido: {info['hdr']}")


# ------------------------------------------------------------------ catálogo

def catalogo(tipo, filtro=""):
    no_vectcut()
    import pyJianYingDraft as draft
    cache = set(os.listdir(CAP / "Cache/effect")) if (CAP / "Cache/effect").exists() else set()
    for m in getattr(draft, ENUMS[tipo]):
        if filtro.lower() in m.name.lower():
            v = m.value; ok = m.name in CONFIRMADOS[tipo] or {str(getattr(v, "effect_id", "")), str(getattr(v, "resource_id", ""))} & cache
            extra = " | encurta o vídeo (sobrepõe os dois trechos)" if tipo == "transicao" and getattr(v, "is_overlap", False) else ""
            print(("* " if ok else "  ") + m.name + extra)
    print("\n* já funcionou no CapCut desta máquina. Os outros costumam baixar ao abrir o projeto; conferir depois com `conferir`.")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("cmd", choices=["base", "tempos", "validar", "previa", "montar", "conferir", "catalogo"])
    ap.add_argument("extra", nargs="*")
    ap.add_argument("--work")
    ap.add_argument("--quadros")
    ap.add_argument("--saida")
    ap.add_argument("--largura", type=int, default=1440, help="base: largura (1440 = 4K vertical reduzido; o CapCut exporta em 1080)")
    ap.add_argument("--contraste", type=float, default=1.0)
    a = ap.parse_args()
    if a.cmd == "catalogo": return catalogo(*a.extra)
    if not a.work: sys.exit("falta --work PASTA")
    if a.cmd == "base": return base(Path(a.extra[0]), Path(a.work), a.largura, a.contraste)
    if a.cmd == "montar": no_vectcut()
    r = Receita(Path(a.work).resolve())
    if a.cmd == "tempos":
        for c in r.clips: print(f"\n[{c['k']}] {c['t0']:.2f}", *(f"{p['w']}({p['s']:.2f})" for p in r.pal if p["k"] == c["k"]))
        return
    r.resumo()
    if a.cmd == "previa": previa(r, [float(x) for x in a.quadros.split(",")] if a.quadros else None, a.saida)
    if a.cmd == "montar": montar(r)
    if a.cmd == "conferir": sys.exit(0 if conferir(r) else 1)


if __name__ == "__main__":
    main()
