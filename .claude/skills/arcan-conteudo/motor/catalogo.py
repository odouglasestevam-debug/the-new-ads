"""Atualiza o banco de imagens da Arcan a partir da loja (Admin API, app cc-os).

- Lê todos os produtos ativos: nome, preço, estoque, coleções e foto principal
- Salva clientes/arcan/conteudo/_imagens/catalogo.json (é por ele que o gerador confere preço e estoque)
- Baixa a foto original em _imagens/produtos/_original/<handle>.<ext> e recorta em _imagens/produtos/<handle>.png
- Só baixa e recorta o que ainda não existe. --forcar refaz tudo

Uso: python catalogo.py [--forcar]
"""
import sys, os, json, urllib.request
from datetime import datetime
from pathlib import Path

AQUI = Path(__file__).resolve().parent
RAIZ = AQUI.parents[3]
ARCAN = RAIZ / "clientes" / "arcan"
BANCO = ARCAN / "conteudo" / "_imagens"
sys.path.insert(0, str(ARCAN / "paginas" / "avaliacoes"))
sys.path.insert(0, str(AQUI))
from shopify_api import gql  # noqa: E402
from recortar import recortar  # noqa: E402

Q = """query($after:String){ products(first:100, after:$after, query:"status:active", sortKey:TITLE){
  pageInfo{hasNextPage endCursor}
  nodes{ handle title totalInventory onlineStoreUrl
    priceRangeV2{minVariantPrice{amount}}
    featuredMedia{ preview{ image{ url } } }
    collections(first:6){nodes{title}} } } }"""


def main():
    forcar = "--forcar" in sys.argv
    (BANCO / "produtos" / "_original").mkdir(parents=True, exist_ok=True)
    produtos, after = [], None
    while True:
        r = gql(Q, {"after": after})
        if "data" not in r:
            sys.exit(f"Erro na API: {r}")
        pg = r["data"]["products"]
        for n in pg["nodes"]:
            img = (((n.get("featuredMedia") or {}).get("preview") or {}).get("image") or {}).get("url")
            produtos.append({
                "handle": n["handle"],
                "titulo": n["title"],
                "preco": float(n["priceRangeV2"]["minVariantPrice"]["amount"]),
                "estoque": n["totalInventory"],
                "no_site": bool(n["onlineStoreUrl"]),
                "colecoes": [c["title"] for c in n["collections"]["nodes"]],
                "imagem": img,
            })
        if not pg["pageInfo"]["hasNextPage"]:
            break
        after = pg["pageInfo"]["endCursor"]

    novos = 0
    for p in produtos:
        dst = BANCO / "produtos" / f"{p['handle']}.png"
        if not p["imagem"] or (dst.exists() and not forcar):
            continue
        ext = os.path.splitext(p["imagem"].split("?")[0])[1] or ".jpg"
        orig = BANCO / "produtos" / "_original" / f"{p['handle']}{ext}"
        req = urllib.request.Request(p["imagem"], headers={"User-Agent": "Mozilla/5.0"})
        orig.write_bytes(urllib.request.urlopen(req).read())
        recortar(orig, dst)
        novos += 1

    json.dump({"gerado_em": datetime.now().isoformat(timespec="minutes"), "produtos": produtos},
              open(BANCO / "catalogo.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    sem_estoque = [p["handle"] for p in produtos if (p["estoque"] or 0) <= 0]
    print(f"{len(produtos)} produtos ativos, {novos} fotos novas recortadas")
    if sem_estoque:
        print("Sem estoque (não usar em post):", ", ".join(sem_estoque))


if __name__ == "__main__":
    main()
