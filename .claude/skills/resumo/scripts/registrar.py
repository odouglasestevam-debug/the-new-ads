"""Hook Stop: grava o que a conversa atual fez em registro/bruto/<data>_<sessão>.txt.

Rede de segurança do resumo semanal: os registros do Claude somem em ~30 dias e este
arquivo fica. Sobrescreve o mesmo arquivo a cada resposta. Nunca falha (sai 0 sempre).
"""
import json, os, sys, datetime
try:
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    from sessoes import resumo_arquivo
    dados = json.load(sys.stdin)
    trans = dados.get("transcript_path") or ""
    if trans and os.path.exists(trans):
        hoje = datetime.date.today()
        ini = (hoje - datetime.timedelta(days=hoje.weekday())).isoformat()
        txt = resumo_arquivo(trans, ini, hoje.isoformat())
        if txt:
            pasta = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "registro", "bruto")
            os.makedirs(pasta, exist_ok=True)
            sid = (dados.get("session_id") or os.path.basename(trans))[:8]
            with open(os.path.join(pasta, "%s_%s.txt" % (ini, sid)), "w", encoding="utf-8") as fh:
                fh.write(txt + "\n")
except Exception:
    pass
