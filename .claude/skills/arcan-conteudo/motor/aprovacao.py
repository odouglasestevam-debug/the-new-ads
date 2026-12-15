"""Monta a pasta de aprovação do mês: uma subpasta por post, nomeada pelo dia em que
vai ao ar, com as artes em JPG (o formato que o Instagram recebe) e a legenda, mais a
página CALENDARIO.html para conferir tudo de uma vez.

Uso: python .claude/skills/arcan-conteudo/motor/aprovacao.py clientes/arcan/conteudo/2026-12

Com --cliente, gera também a versão para o cliente dentro do site da agência:
  ... aprovacao.py <pasta do mês> --cliente the-new-ads-site calendario-arcan
grava calendario-arcan.html e as artes em arcan/calendario-<mês>/. Publicar é com a skill
publicar-site, só quando o Douglas pedir.

Entra todo post cujo roteiro.json tem "data" e "hora" (sem "hora" fica de fora).
"aprovado": data em que o cliente aprovou (AAAA-MM-DD). Só post aprovado entra em
the-new-ads-site/arcan/instagram-agenda.json (endereço fixo, todos os meses), que o fluxo do n8n "Arcan - Instagram publica posts agendados" lê para publicar sozinho.
"conferir": recado interno, só na pasta de aprovação. "perguntas": o que o cliente precisa
responder, aparece nas duas versões com número. Só cria cópias: as pastas de origem não
mudam, e uma APROVACAO anterior vai para _versoes-anteriores.
"""
import datetime as d, glob, html, json, os, re, shutil, sys
from urllib.parse import quote
from PIL import Image

sys.stdout.reconfigure(encoding='utf-8')
DIAS = ['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo']
MESES = ['', 'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto',
         'setembro', 'outubro', 'novembro', 'dezembro']
mes = os.path.abspath(sys.argv[1])
raiz = os.path.dirname(mes)
saida = os.path.join(mes, 'APROVACAO')
e = html.escape

posts = []
for f in glob.glob(os.path.join(mes, '*', 'roteiro.json')):
    r = json.load(open(f, encoding='utf8'))
    if not r.get('hora'):
        print('fora do calendário (sem hora):', os.path.basename(os.path.dirname(f)))
        continue
    q = d.datetime.strptime(r['data'] + ' ' + r['hora'], '%Y-%m-%d %H:%M')
    posts.append((q, os.path.dirname(f), r))
posts.sort(key=lambda p: p[0])
assert posts, 'nenhum roteiro com data e hora'
for a, b in zip(posts, posts[1:]):
    if a[2]['fundo'] == b[2]['fundo']:
        print('aviso: fundo repetido em sequência:', os.path.basename(a[1]), 'e', os.path.basename(b[1]))

if os.path.exists(saida):
    destino = os.path.join(raiz, '_versoes-anteriores', f"{os.path.basename(mes)}-aprovacao-{d.datetime.now():%Y%m%d-%H%M%S}")
    shutil.move(saida, destino)
os.makedirs(saida)


def hora(q):
    return f'{q:%H}h' + (f'{q:%M}' if q.minute else '')


itens = []
for q, origem, r in posts:
    nome = re.sub(r'[\\/:*?"<>|]', '', r['titulo'].split(':')[0]).strip()
    pasta = f'{q:%d-%m} {DIAS[q.weekday()]} {hora(q)} - {nome}'
    os.makedirs(os.path.join(saida, pasta))
    artes = sorted(glob.glob(os.path.join(origem, '[0-9][0-9].png')))
    assert len(artes) == len(r['slides']), f'{origem}: {len(artes)} artes para {len(r["slides"])} slides'
    for a in artes:
        jpg = os.path.splitext(os.path.basename(a))[0] + '.jpg'
        Image.open(a).convert('RGB').save(os.path.join(saida, pasta, jpg), quality=95, subsampling=0)
    shutil.copy(os.path.join(origem, 'legenda.txt'), os.path.join(saida, pasta, 'legenda.txt'))
    itens.append(dict(q=q, pasta=pasta, nome=r['titulo'], n=len(artes), conferir=r.get('conferir', []), perguntas=r.get('perguntas', []), aprovado=r.get('aprovado'), origem=os.path.basename(origem),
                      legenda=open(os.path.join(origem, 'legenda.txt'), encoding='utf8').read().strip()))
    print(f'{pasta}: {len(artes)} arte(s)')


def formato(n):
    return 'Post único' if n == 1 else f'Carrossel, {n} artes'


num = 0
for i in itens:
    i['perguntas'] = [(num := num + 1, p) for p in i['perguntas']]

CSS = '''
:root{--preto:#0A0A0A;--branco:#F2F2F2;--cinza:#6B6B67;--linha:#D6D6D3}
*{box-sizing:border-box;margin:0} html{scroll-behavior:smooth;-webkit-text-size-adjust:100%}
body{background:var(--branco);color:var(--preto);font:16px/1.55 Archivo,Arial,sans-serif}
.faixa{max-width:1240px;margin:0 auto;padding-left:32px;padding-right:32px}
h1,h2,.data{font-stretch:112%;font-weight:800;line-height:1.1;text-wrap:balance}
.marca{display:block;height:46px;margin-bottom:30px} .marca svg{height:100%;width:auto;display:block}
.topo{padding-top:44px;padding-bottom:28px} h1{font-size:38px} .topo p{color:var(--cinza);margin-top:8px;max-width:64ch}
.grade{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:10px;padding-bottom:48px}
.cab{font-weight:600;font-size:14px;color:var(--cinza);padding-bottom:2px}
.dia{border:1px solid var(--linha);border-radius:6px;padding:10px;min-height:120px;color:var(--cinza)}
.dia.tem{background:#fff;color:var(--preto);text-decoration:none;border-color:#bdbdb9;display:flex;flex-direction:column;gap:8px}
.dia.tem:hover,.dia.tem:focus-visible{border-color:var(--preto);outline:1px solid var(--preto)}
.num{display:flex;justify-content:space-between;align-items:baseline;font-weight:700;font-size:18px} .num em{font-style:normal;font-size:16px}
.dia img{width:100%;aspect-ratio:4/5;display:block;border:1px solid var(--linha);border-radius:3px} .dia b{font-size:14px;line-height:1.3;font-weight:600} .sem{display:none}
.perguntas{background:var(--preto);color:var(--branco);padding-top:36px;padding-bottom:40px;margin-bottom:8px;border-radius:8px}
.perguntas h2{font-size:26px} .perguntas>p{color:#b9b9b4;margin:8px 0 20px;max-width:62ch}
.perguntas ol{list-style:none;padding:0} .perguntas li{display:grid;grid-template-columns:34px minmax(0,1fr) auto;gap:8px 12px;padding:14px 0;border-top:1px solid #2C2C2C}
.perguntas li b{font-size:18px} .perguntas a{color:var(--branco);white-space:nowrap}
section.post{border-top:1px solid #bdbdb9;padding:40px 0 44px} main section.post:first-child{border-top:0}
section header{display:flex;gap:28px;align-items:center;margin-bottom:24px} .data{font-size:46px;font-variant-numeric:tabular-nums}
.quando{font-weight:700;font-size:18px} section.post h2{font-size:24px;margin:2px 0} .fmt{color:var(--cinza)}
.corpo{display:grid;gap:28px} .corpo.um{grid-template-columns:420px minmax(0,1fr);gap:40px;align-items:start}
.artes{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px} .um .artes{grid-template-columns:minmax(0,1fr)}
.artes img{width:100%;aspect-ratio:4/5;display:block;border:1px solid var(--linha);border-radius:4px}
.texto{max-width:66ch} .texto p{margin-bottom:12px;overflow-wrap:anywhere} h3{font-size:16px;font-weight:700;margin-bottom:8px}
.conf{background:var(--preto);color:var(--branco);border-radius:6px;padding:18px 20px;margin-top:20px} .conf ul{padding-left:18px} .conf li+li,.conf p+p{margin-top:8px} .conf p{margin:0}
.volta{display:inline-block;margin-top:18px;color:var(--cinza)}
footer{border-top:1px solid #bdbdb9;color:var(--cinza);font-size:14px;padding-top:24px;padding-bottom:40px}
@media(max-width:760px){.faixa{padding-left:18px;padding-right:18px} h1{font-size:28px} .marca{height:38px;margin-bottom:22px}
.grade{grid-template-columns:repeat(2,minmax(0,1fr))} .cab,.dia:not(.tem){display:none} .sem{display:inline;font-size:14px;color:var(--cinza)}
.perguntas{border-radius:0} .perguntas li{grid-template-columns:26px minmax(0,1fr)} .perguntas a{grid-column:2;justify-self:start;padding:4px 0}
.corpo.um{grid-template-columns:minmax(0,1fr)} .artes{display:flex;gap:10px;overflow-x:auto;scroll-snap-type:x mandatory;margin-right:-18px;padding-right:18px}
.artes a{flex:0 0 84%;scroll-snap-align:start} .um .artes{margin-right:0;padding-right:0} .um .artes a{flex-basis:100%}
section header{gap:18px;align-items:flex-start} .data{font-size:30px} section.post h2{font-size:20px}}
'''


def formato(n):
    return 'Post único' if n == 1 else f'Carrossel, {n} artes'


def montar(cliente, base):
    """base(item) devolve a pasta das artes daquele item, relativa à página."""
    por_dia = {i['q'].date(): (k, i) for k, i in enumerate(itens)}
    dia = itens[0]['q'].date()
    dia -= d.timedelta(days=dia.weekday())
    fim = itens[-1]['q'].date()
    fim += d.timedelta(days=6 - fim.weekday())
    grade = ''.join(f'<div class="cab">{x}</div>' for x in DIAS)
    while dia <= fim:
        if dia in por_dia:
            k, i = por_dia[dia]
            grade += (f'<a class="dia tem" href="#p{k}"><span class="num">{dia.day}<em>{hora(i["q"])}</em></span>'
                      f'<img src="{base(i)}/01.jpg" alt=""><span class="sem">{DIAS[dia.weekday()]}</span>'
                      f'<b>{e(i["nome"].split(":")[0])}</b></a>')
        else:
            grade += f'<div class="dia"><span class="num">{dia.day}</span></div>'
        dia += d.timedelta(days=1)

    blocos = lista = ''
    for k, i in enumerate(itens):
        q = i['q']
        artes = ''.join(f'<a href="{base(i)}/{n:02d}.jpg" target="_blank"><img loading="lazy" src="{base(i)}/{n:02d}.jpg" alt="Arte {n}"></a>'
                        for n in range(1, i['n'] + 1))
        extra = ''
        if i['perguntas']:
            extra += f'<div class="conf"><h3>{"Para você responder" if cliente else "Perguntas para o cliente"}</h3>' + ''.join(f'<p><b>{n}.</b> {e(p)}</p>' for n, p in i['perguntas']) + '</div>'
            lista += ''.join(f'<li><b>{n}</b><span>{e(p)}</span><a href="#p{k}">Post de {q:%d/%m}</a></li>' for n, p in i['perguntas'])
        if i['conferir'] and not cliente:
            extra += '<div class="conf"><h3>Antes de postar</h3><ul>' + ''.join(f'<li>{e(c)}</li>' for c in i['conferir']) + '</ul></div>'
        leg = ''.join(f'<p>{e(p)}</p>' for p in i['legenda'].split('\n\n'))
        blocos += (f'<section class="post" id="p{k}"><header><div class="data">{q:%d/%m}</div><div><p class="quando">{DIAS[q.weekday()].capitalize()}, {hora(q)}</p>'
                   f'<h2>{e(i["nome"])}</h2><p class="fmt">{formato(i["n"])}</p></div></header>'
                   f'<div class="corpo{" um" if i["n"] == 1 else ""}"><div class="artes">{artes}</div><div class="texto"><h3>Legenda</h3>{leg}{extra}'
                   f'<a class="volta" href="#calendario">Voltar ao calendário</a></div></div></section>')

    titulo = f'Instagram da Arcan, {MESES[itens[0]["q"].month]} de {itens[0]["q"].year}'
    total = sum(i['n'] for i in itens)
    horas = sorted({hora(i['q']) for i in itens})
    todos = all(i['aprovado'] for i in itens) and not num
    if todos:
        dia_ok = d.datetime.strptime(max(i['aprovado'] for i in itens), '%Y-%m-%d')
    if cliente:
        if todos:
            intro = (f'<p>São {len(itens)} posts, de {itens[0]["q"]:%d/%m} a {itens[-1]["q"]:%d/%m}, aprovados em {dia_ok:%d/%m} e programados para sair sozinhos no dia e na hora de cada um. '
                     f'Toque num dia para ver as artes e a legenda.</p>')
        else:
            intro = (f'<p>São {len(itens)} posts, de {itens[0]["q"]:%d/%m} a {itens[-1]["q"]:%d/%m}, com dia e hora. Nada foi publicado ainda. '
                     f'Toque num dia para ver as artes e a legenda, e diga o que aprova e o que quer mudar.</p>')
        intro += (f'<p>Os horários alternam entre {", ".join(horas[:-1])} e {horas[-1]} (Brasília) para descobrirmos qual dá mais resultado.' + ('' if todos else ' Os preços são conferidos de novo na loja no dia de cada post.') + '</p>')
        perg = (f'<section class="faixa perguntas"><h2>{num} perguntas para liberar os posts</h2><p>Pode responder pelo número, no WhatsApp.</p><ol>{lista}</ol></section>') if num else ''
        marca = f'<div class="marca">{LOGO}</div>'
        desc = f'{len(itens)} posts de {itens[0]["q"]:%d/%m} a {itens[-1]["q"]:%d/%m}' + (' programados, com artes, legendas e horários.' if todos else ' para você aprovar, com artes, legendas e horários.')
        cabeca = (f'<meta name="robots" content="noindex, nofollow"><meta name="description" content="{desc}">'
                  f'<meta property="og:title" content="{titulo}"><meta property="og:description" content="{desc}"><meta property="og:type" content="website">'
                  f'<meta property="og:image" content="https://thenewads.com.br/{pasta_web}/capa.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">')
        pe = '<footer class="faixa">Conteúdo produzido pela The New Ads.</footer>'
    else:
        intro = f'<p>{len(itens)} posts, {total} artes. Horários de Brasília. {f"Aprovados em {dia_ok:%d/%m}, publicação automática pelo n8n." if todos else "Nada foi publicado nem programado."} Clique num dia para ver as artes e a legenda.</p>'
        perg = marca = cabeca = pe = ''
    pagina = (f'<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
              f'<title>{titulo}</title>{cabeca}<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,100..900&display=swap">'
              f'<style>{CSS}</style></head><body><div class="faixa topo" id="calendario">{marca}<h1>{titulo}</h1>{intro}</div>'
              f'<div class="faixa grade">{grade}</div>{perg}<main class="faixa">{blocos}</main>{pe}</body></html>')
    assert '\u2014' not in pagina and '\u2013' not in pagina, 'tem travessão na página'
    return pagina.replace('R$ ', 'R$&nbsp;')


open(os.path.join(saida, 'CALENDARIO.html'), 'w', encoding='utf8').write(montar(False, lambda i: quote(i['pasta'])))
print(f'{len(itens)} posts, {sum(i["n"] for i in itens)} artes em {saida}')

if '--cliente' in sys.argv:
    site, rota = sys.argv[sys.argv.index('--cliente') + 1:][:2]
    pasta_web = f'arcan/calendario-{os.path.basename(mes)}'
    LOGO = open(os.path.join(raiz, '..', 'assets', 'marca', 'svg', 'arcan-logo-horizontal-preto.svg'), encoding='utf8').read()
    LOGO = LOGO[LOGO.index('<svg'):]
    web = os.path.join(site, pasta_web)
    shutil.rmtree(web, ignore_errors=True)
    for i in itens:
        os.makedirs(os.path.join(web, i['origem']))
        for n in range(1, i['n'] + 1):
            Image.open(os.path.join(mes, i['origem'], f'{n:02d}.png')).convert('RGB').save(
                os.path.join(web, i['origem'], f'{n:02d}.jpg'), quality=92, subsampling=0, optimize=True)
    logo = Image.open(os.path.join(raiz, '..', 'assets', 'marca', 'png', 'arcan-logo-vertical-branco.png')).convert('RGBA')
    logo.thumbnail((760, 430))
    capa = Image.new('RGB', (1200, 630), '#0A0A0A')
    capa.paste(logo, ((1200 - logo.width) // 2, (630 - logo.height) // 2), logo)
    capa.save(os.path.join(web, 'capa.jpg'), quality=88)
    open(os.path.join(site, rota + '.html'), 'w', encoding='utf8').write(montar(True, lambda i: f'/{pasta_web}/{i["origem"]}'))
    print('versão do cliente:', os.path.join(site, rota + '.html'))
    agenda = [dict(pasta=i['origem'], titulo=i['nome'], quando=i['q'].strftime('%Y-%m-%dT%H:%M:00-03:00'),
                   legenda=i['legenda'], imagens=[f'https://thenewads.com.br/{pasta_web}/{i["origem"]}/{n:02d}.jpg' for n in range(1, i['n'] + 1)])
              for i in itens if i['aprovado']]
    # agenda única (endereço fixo que o n8n lê): troca só os posts deste mês e mantém os outros
    arq = os.path.join(site, 'arcan', 'instagram-agenda.json')
    mes_id = os.path.basename(mes)
    outros = []
    if os.path.exists(arq):
        outros = [p for p in json.load(open(arq, encoding='utf8'))['posts'] if p.get('mes') != mes_id]
    for p in agenda:
        p['mes'] = mes_id
    todos_posts = sorted(outros + agenda, key=lambda p: p['quando'])
    json.dump(dict(gerado_em=d.datetime.now().strftime('%Y-%m-%dT%H:%M:%S-03:00'), conta='arcantcg.oficial', posts=todos_posts),
              open(arq, 'w', encoding='utf8'), ensure_ascii=False, indent=1)
    print(f'instagram-agenda.json: {len(agenda)} posts aprovados de {len(itens)} neste mês, {len(todos_posts)} no total')
