"""Faro, etapa 1b: le os guias do GTA6Walk que explicam atividade do comeco ao fim (como inicia, sequencia, enigma, recompensa, o que trava).
Uma pagina a cada 3 s, so as que mudaram desde a ultima leitura (lastmod do sitemap), so em ingles e so do que interessa: nada de historia, final ou hardware.
Uso pessoal: o texto fica em dados-brutos e nunca vai para o app, que escreve com palavras proprias e aponta a pagina. Uso: python pipeline/1b_guias.py"""
import datetime, hashlib, html, json, pathlib, re, time, urllib.error, urllib.request
RAIZ = pathlib.Path(__file__).resolve().parent.parent; SAI = RAIZ / "dados-brutos" / "guias.json"; BASE = "https://gta6walk.com/"; PAUSA = 3
PASTAS = ("side-missions", "activities", "collectibles", "properties")
GUIAS = """strangers-and-freaks easter-eggs arthur-morgan-hat bigfoot-easter-egg chapter-1-hidden-weapons dexter-apartment-easter-egg donnies-revolver easter-egg-tower enterable-buildings free-anime-car-akane free-skyline-pixel-elegy furry-ban-fox-suit-encounter
ghost-lady-haunted-car ghost-ship-easter-egg ghostbusters-car-easter-egg gold-cars-blinged-up grayson-pet-cemetery-easter-egg guardia-brothers helicopter-locations hidden-radio-message hidden-tricks home-activities how-to-get-the-key-cloner how-to-get-the-parachute how-to-get-a-boat
how-to-remove-car-trackers how-to-steal-a-military-jet hyde-island-hunt immortal-man-unkillable-npc kingfishers kolts-and-associates la-polilla-negra m7-gang marbelle-hotel-silent-hill mario-luigi-hats-easter-egg mushroom-maze-easter-egg ninja-turtles-easter-egg nudist-locations paul-walker-eclipse
pennywise-it-clown-easter-egg phone-apps photo-mode prison-escape-tunnel ptt-youngins rocket-launcher-and-grenade-launcher romance safe-codes san4san satan-easter-egg-hellspawn-shotgun scarface-easter-egg-little-friend-smg secret-cars self-aware-npc-garage shooting-ranges stats-and-workouts strip-club-location
tree-effigies unique-weapon-locations vespucci-mansion-royal-ruby-emerus vice-city-portal-easter-egg where-to-buy-masks all-contacts all-equipment fast-travel focus casino how-to-whistle sell-to-donnie-or-brian budget-and-sales before-you-finish-chapter-1 before-you-finish-chapter-2 replay-missions switch-characters""".split()
MAPA = "manatee-motel starlet-motel rusty-anchor jack-of-hearts mile-zero-air-station garages safehouses".split()
def pegar(u):
    for t in range(4):
        try: return urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "faro-uso-pessoal/0.2"}), timeout=60).read().decode("utf8", "ignore")
        except urllib.error.HTTPError: raise
        except (urllib.error.URLError, OSError):
            if t == 3: raise
            time.sleep(8 * (t + 1))
def texto(h):
    """Corpo da pagina em linhas: titulo com #, item de lista com -, celula de tabela separada por |."""
    m = re.search(r"<main\b[\s\S]*?</main>", h); b = m[0] if m else h
    b = re.sub(r"<(script|style|nav|footer|header|svg|aside|button|form)\b[\s\S]*?</\1>", " ", b); b = re.sub(r"<h([1-4])\b[^>]*>", r"\n\n# ", b); b = re.sub(r"<li\b[^>]*>", "\n- ", b)
    b = re.sub(r"</t[dh]>\s*<t[dh]\b[^>]*>", " | ", b); b = re.sub(r"</?(p|div|tr|h[1-4]|li|ul|ol|table|section|article|br|dt|dd|figure|details|summary)\b[^>]*>", "\n", b)
    b = html.unescape(re.sub(r"<[^>]+>", " ", b)); b = re.sub(r"[ \t\xa0]+", " ", b); b = re.sub(r" ?\n[ \n]*", "\n", b); b = re.sub(r"\n-\s*\n", "\n- ", b)
    return re.split(r"\n#? ?(?:Keep going|People also search for|On this page)\b", b)[0].strip()
def main():
    velho = json.loads(SAI.read_bytes()) if SAI.exists() else {}; novo, n = {}, {"iguais": 0, "lidas": 0, "falhas": 0}
    mapa = {m[1]: (d[1] if (d := re.search(r"<lastmod>([^<]*)", b)) else "") for b in re.findall(r"<url>[\s\S]*?</url>", pegar(BASE + "sitemap-0.xml")) if (m := re.search(r"<loc>\s*([^<\s]+)", b))}
    quer = [u for u in mapa if (p := u[len(BASE):].strip("/").split("/")) and len(p) == 2 and (p[0] in PASTAS or p[0] == "guides" and p[1] in GUIAS or p[0] == "map" and p[1] in MAPA)]
    if len(quer) < 100: raise SystemExit(f"sitemap estranho: so {len(quer)} paginas; nada gravado")
    for u in sorted(quer):
        v = velho.get(u); dia = datetime.date.today().isoformat()
        if v and (v["lastmod"] == mapa[u] if mapa[u] else v["visto_em"] >= (datetime.date.today() - datetime.timedelta(7)).isoformat()): novo[u] = v; n["iguais"] += 1; continue
        try:
            h = pegar(u); t = texto(h); ti = re.search(r"<h1[^>]*>([\s\S]*?)</h1>", h)
            if len(t) < 400: raise ValueError("curta")
            novo[u] = {"titulo": html.unescape(re.sub(r"<[^>]+>", "", ti[1])).strip() if ti else u, "texto": t, "hash": hashlib.sha256(t.encode()).hexdigest()[:20], "lastmod": mapa[u], "visto_em": dia}; n["lidas"] += 1
        except Exception as e:
            n["falhas"] += 1; print("falhou", u[len(BASE):], type(e).__name__, flush=True)
            if v: novo[u] = v
        if n["lidas"] % 20 == 0: SAI.write_text(json.dumps({**velho, **novo}, ensure_ascii=False), "utf8")
        time.sleep(PAUSA)
    SAI.write_text(json.dumps(novo, ensure_ascii=False), "utf8"); print(n, "paginas", len(novo), "caracteres", sum(len(v["texto"]) for v in novo.values()))
main()
