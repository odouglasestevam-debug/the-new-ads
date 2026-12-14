"""Envia o resumo salvo de um ou mais clientes pelo WhatsApp do Douglas (NeoGo).

Uso: python enviar.py AAAA-MM-DD pasta [pasta ...]            -> só mostra o que sairia
     python enviar.py AAAA-MM-DD pasta [pasta ...] --enviar   -> envia (só com ordem do Douglas)

Destinos em registro/contatos.json (fora do Git). O que já saiu fica em registro/envios.json:
a mesma pasta/data nunca é enviada duas vezes.
"""
import datetime, json, re, sys, time, urllib.error, urllib.request
from pathlib import Path

sys.stdout.reconfigure(encoding="utf-8")
SKILL = Path(__file__).resolve().parent.parent
RAIZ = SKILL.parents[2]
API = "https://api.neoai.systems/send/text"


def partes(pasta, data):
    s = (RAIZ / "clientes" / pasta / "relatorios/resumo-semanal" / f"{data}.md").read_text(encoding="utf-8")
    if "NÃO ENVIAR" in s:
        raise SystemExit(f"{pasta}: rascunho marcado como NÃO ENVIAR, resolver a pendência e tirar a marca antes")
    s = s.split("\n---\n")[0]
    saud = "Bom dia" if datetime.datetime.now().hour < 12 else "Boa tarde" if datetime.datetime.now().hour < 18 else "Boa noite"
    if "## Mensagem 2 (resumo)" in s:
        a, b = s.split("## Mensagem 2 (resumo)")
        msgs = [a.split("\n\n", 1)[1].strip().replace("Bom dia", saud, 1), b.strip()]
    else:
        msgs = [s.strip()]
    for m in msgs:
        if re.search(r"—|##|Cortado|Enviado em|\bconversas?\b", m, re.I):
            raise SystemExit(f"{pasta}: texto com travessão, parte interna ou 'conversa' (usar lead), corrigir antes")
    return msgs


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    data, pastas = args[0], args[1:]
    contatos = json.loads((SKILL / "registro/contatos.json").read_text(encoding="utf-8"))
    arq = SKILL / "registro/envios.json"
    envios = json.loads(arq.read_text(encoding="utf-8")) if arq.exists() else {}
    grupo = {c["pasta"]: c.get("grupo") for c in json.loads((SKILL / "clientes.json").read_text(encoding="utf-8"))["clientes"]}
    fila = []
    for p in pastas:
        if f"{data}/{p}" in envios:
            raise SystemExit(f"{p}: já enviado em {envios[f'{data}/{p}']['quando']}")
        irmas = [q for q in grupo if q != p and grupo.get(p) and grupo[q] == grupo[p]]
        if any(f"{data}/{q}" in envios or q in pastas for q in irmas):
            raise SystemExit(f"{p}: divide o mesmo texto com {', '.join(irmas)}, enviar só uma das pastas")
        if p not in contatos:
            raise SystemExit(f"{p}: sem destino em contatos.json, confirmar antes")
        fila.append((p, contatos[p], partes(p, data)))
    for p, c, msgs in fila:
        print(f"\n===== {p} -> {c['quem']} ({c['numero']})")
        print("\n\n[próxima mensagem]\n\n".join(msgs))
    if "--enviar" not in sys.argv:
        print("\n(simulação, nada enviado)")
        return
    tok = next(l.split("=", 1)[1].strip().strip('"') for l in (RAIZ / ".env").read_text(encoding="utf-8").splitlines() if l.startswith("NEOGO_DOUGLAS_TOKEN="))
    for p, c, msgs in fila:
        ids = []
        envios[f"{data}/{p}"] = {"quando": datetime.datetime.now().isoformat(timespec="seconds"), "para": c["quem"], "ids": ids}
        for m in msgs:
            r = urllib.request.Request(API, data=json.dumps({"number": c["numero"], "text": m}).encode(), headers={"apikey": tok, "Content-Type": "application/json"})
            try:
                d = json.load(urllib.request.urlopen(r, timeout=60))
                ids.append(d["data"]["Info"]["ID"])
            except Exception as e:
                ids.append(f"FALHOU: {e}")
            arq.write_text(json.dumps(envios, ensure_ascii=False, indent=2), encoding="utf-8")
            if str(ids[-1]).startswith("FALHOU"):
                raise SystemExit(f"{p}: {ids[-1]}. Parei aqui; conferir a conversa antes de repetir.")
            time.sleep(5)
        print("enviado:", p, ids)


if __name__ == "__main__":
    main()
