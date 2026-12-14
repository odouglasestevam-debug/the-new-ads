"""Lista o que foi feito nas conversas do Claude Code no período.

Uso: python sessoes.py AAAA-MM-DD AAAA-MM-DD > sessoes.txt   (início e fim, inclusive)

Lê os registros (.jsonl) de todas as pastas de projeto do Claude que são deste workspace
(a atual em D: e a antiga do OneDrive). Para cada conversa imprime: período, pedidos do
Douglas, ações (arquivos escritos, chamadas de ferramentas externas e descrições de comandos) e o
DESFECHO (última resposta do Claude): é ele que diz se a ação deu certo. Datas no horário local.
Só leitura. Os registros duram cerca de 30 dias: rodar o resumo toda semana.
"""
import datetime, glob, json, os, re, sys, time

BASE = os.path.expanduser("~/.claude/projects")
LEITURA = ("get", "list", "read", "search", "query", "execute_sql", "guide", "describe")

# blocos que o programa injeta na mensagem e não são pedido do Douglas
INJETADO = re.compile(r"<(system-reminder|ide_[a-z_]+|task-notification|command-[a-z]+|local-command-[a-z]+)\b.*?</\1>", re.S)
TAG = re.compile(r"</?[a-z_-]+(?: [^>]*)?>")


def hora_local(t):
    """O registro vem em UTC; devolve AAAA-MM-DDTHH:MM no horário da máquina."""
    try:
        return datetime.datetime.fromisoformat(t.replace("Z", "+00:00")).astimezone().strftime("%Y-%m-%dT%H:%M")
    except ValueError:
        return ""


def limpar(txt):
    return re.sub(r"\s+", " ", TAG.sub(" ", INJETADO.sub(" ", txt))).strip()


def resumo_arquivo(f, ini, fim):
    """Texto com pedidos e ações de uma conversa entre ini e fim (AAAA-MM-DD), ou '' se nada."""
    ts, pedidos, acoes, desfecho = [], [], [], ""
    for linha in open(f, encoding="utf-8", errors="ignore"):
        try:
            o = json.loads(linha)
        except ValueError:
            continue
        t = hora_local(o.get("timestamp") or "")
        if not (ini <= t[:10] <= fim):
            continue
        ts.append(t)
        c = (o.get("message") or {}).get("content")
        if o.get("type") == "user" and not o.get("isMeta"):
            txt = c if isinstance(c, str) else " ".join(
                x.get("text", "") for x in (c or []) if isinstance(x, dict) and x.get("type") == "text")
            txt = limpar(txt)
            if txt and not txt.startswith("This session is being continued"):
                pedidos.append(t[5:16] + " " + txt[:300])
        if o.get("type") == "assistant" and isinstance(c, list):
            for x in c:
                if x.get("type") == "text" and len(x.get("text", "")) > 60:
                    desfecho = x["text"]
                if x.get("type") != "tool_use":
                    continue
                n, i = x["name"], x.get("input", {})
                if n in ("Write", "Edit"):
                    acoes.append(n + " " + str(i.get("file_path", ""))[-100:])
                elif n.startswith("mcp__") and not any(k in n.split("__")[-1] for k in LEITURA):
                    acoes.append(n.split("__")[-1] + " " + json.dumps(i, ensure_ascii=False)[:150])
                elif n in ("Bash", "PowerShell") and i.get("description"):
                    acoes.append("$ " + i["description"][:120])
    if not ts:
        return ""
    out = ["=" * 90, os.path.basename(f)[:8] + " " + ts[0][:16] + " -> " + ts[-1][:16]]
    out += ["  PEDIDO: " + p for p in pedidos[:15]]
    if len(pedidos) > 15:
        out.append("  PEDIDO: ... %d mais" % (len(pedidos) - 15))
    out += ["   - " + a for a in list(dict.fromkeys(acoes))[:60]]
    if desfecho:
        out.append("  DESFECHO: " + re.sub(r"\s+", " ", desfecho)[:700])
    return "\n".join(out)


if __name__ == "__main__":
    ini, fim = sys.argv[1], sys.argv[2]
    lim = time.mktime(time.strptime(ini, "%Y-%m-%d"))
    sys.stdout.reconfigure(encoding="utf-8")
    pastas = [p for p in glob.glob(os.path.join(BASE, "*")) if "the-new-ads" in os.path.basename(p)]
    arquivos = [f for p in pastas for f in glob.glob(os.path.join(p, "*.jsonl")) if os.path.getmtime(f) >= lim]
    for f in sorted(arquivos, key=os.path.getmtime):
        txt = resumo_arquivo(f, ini, fim)
        if txt:
            print(txt)
