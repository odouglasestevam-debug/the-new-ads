"""Lista o que foi feito nas conversas do Claude Code no período.

Uso: python sessoes.py AAAA-MM-DD AAAA-MM-DD > sessoes.txt   (início e fim, inclusive)

Lê os registros (.jsonl) de todas as pastas de projeto do Claude que são deste workspace
(a atual em D: e a antiga do OneDrive). Para cada conversa imprime: período, pedidos do
Douglas e ações (arquivos escritos, chamadas de ferramentas externas e descrições de comandos).
Só leitura. Os registros duram cerca de 30 dias: rodar o resumo toda semana.
"""
import glob, json, os, sys, time, collections

BASE = os.path.expanduser("~/.claude/projects")
LEITURA = ("get", "list", "read", "search", "query", "execute_sql", "guide", "describe")


def resumo_arquivo(f, ini, fim):
    """Texto com pedidos e ações de uma conversa entre ini e fim (AAAA-MM-DD), ou '' se nada."""
    ts, pedidos, acoes = [], [], []
    for linha in open(f, encoding="utf-8", errors="ignore"):
        try:
            o = json.loads(linha)
        except ValueError:
            continue
        t = o.get("timestamp") or ""
        if not (ini <= t[:10] <= fim):
            continue
        ts.append(t)
        c = (o.get("message") or {}).get("content")
        if o.get("type") == "user" and not o.get("isMeta"):
            txt = c if isinstance(c, str) else " ".join(
                x.get("text", "") for x in (c or []) if isinstance(x, dict) and x.get("type") == "text")
            txt = txt.strip()
            if txt and not txt.startswith("<") and not txt.startswith("This session is being continued"):
                pedidos.append(t[5:16] + " " + txt[:300].replace("\n", " "))
        if o.get("type") == "assistant" and isinstance(c, list):
            for x in c:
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
