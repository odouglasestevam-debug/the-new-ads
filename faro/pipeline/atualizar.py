"""Faro: atualizacao automatica. Coleta, consolida, refaz o passo a passo (a curadoria de base/curadoria manda), gera o pacote do app e registra. So contagens no log.
Uso: python pipeline/atualizar.py"""
import datetime, pathlib, shutil, sqlite3, subprocess, sys
RAIZ = pathlib.Path(__file__).resolve().parent.parent; BASE = RAIZ / "base"; LOG = BASE / "atualizar.log"; DB = BASE / "faro.db"
def rodar(arq, *a):
    try: r = subprocess.run([sys.executable, "-X", "utf8", "-I", str(RAIZ / "pipeline" / arq), *a], capture_output=True, text=True, encoding="utf8", errors="replace", env=None, timeout=1500)
    except subprocess.TimeoutExpired: return 124, "passou do tempo: fica para a proxima rodada"
    return r.returncode, (r.stdout + (r.stderr[-300:] if r.returncode else "")).strip()
def main():
    BASE.mkdir(exist_ok=True); linhas = [f"== {datetime.datetime.now():%Y-%m-%d %H:%M}"]
    if DB.exists(): shutil.copy2(DB, BASE / "faro.anterior.db")
    for arq, *a in (("1_coletar.py",), ("1b_guias.py",), ("2_consolidar.py",), ("2b_regioes.py",), ("3_condicoes.py", "--teto", "0.10"), ("3b_requisitos.py", "--teto", "0.10"), ("3c_fotos.py", "--teto", "0.10"), ("3d_detalhes.py", "--teto", "0.05"), ("3e_curadoria.py", "--frouxo"), ("4_atividades.py",), ("5_exportar.py",)):
        cod, txt = rodar(arq, *a); linhas += [f"[{arq}] codigo {cod}"] + ["  " + l[:400] for l in txt.splitlines()]
        if cod and arq.startswith("2_") and (BASE / "faro.anterior.db").exists(): shutil.copy2(BASE / "faro.anterior.db", DB); linhas.append("  base anterior restaurada")
    ok = sqlite3.connect(DB).execute("PRAGMA integrity_check").fetchone()[0]; linhas.append(f"integridade {ok}")
    with LOG.open("a", encoding="utf8") as f: f.write("\n".join(linhas) + "\n")
    print("\n".join(linhas))
main()
