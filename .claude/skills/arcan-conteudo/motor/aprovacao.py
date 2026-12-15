"""Monta a pasta de aprovação do mês: uma subpasta por post, nomeada pelo dia em que
vai ao ar, com as artes em JPG (o formato que o Instagram recebe) e a legenda, mais a
página CALENDARIO.html para conferir tudo de uma vez.

Uso: python .claude/skills/arcan-conteudo/motor/aprovacao.py clientes/arcan/conteudo/2026-12

Entra todo post cujo roteiro.json tem "data" e "hora" (sem "hora" fica de fora).
"conferir": lista do que falta confirmar, aparece ao lado do post. Só cria cópias:
as pastas de origem não mudam, e uma APROVACAO anterior vai para _versoes-anteriores.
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
    itens.append(dict(q=q, pasta=pasta, nome=r['titulo'], n=len(artes), conferir=r.get('conferir', []),
                      legenda=open(os.path.join(origem, 'legenda.txt'), encoding='utf8').read().strip()))
    print(f'{pasta}: {len(artes)} arte(s)')


def formato(n):
    return 'Post único' if n == 1 else f'Carrossel, {n} artes'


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
                  f'<img src="{quote(i["pasta"])}/01.jpg" alt=""><span class="sem">{DIAS[dia.weekday()]}</span>'
                  f'<b>{e(i["nome"].split(":")[0])}</b></a>')
    else:
        grade += f'<div class="dia"><span class="num">{dia.day}</span></div>'
    dia += d.timedelta(days=1)

blocos = ''
for k, i in enumerate(itens):
    q = i['q']
    artes = ''.join(f'<a href="{quote(i["pasta"])}/{n:02d}.jpg" target="_blank"><img loading="lazy" src="{quote(i["pasta"])}/{n:02d}.jpg" alt="Arte {n}"></a>'
                    for n in range(1, i['n'] + 1))
    conf = ''
    if i['conferir']:
        conf = '<div class="conf"><h3>Antes de postar</h3><ul>' + ''.join(f'<li>{e(c)}</li>' for c in i['conferir']) + '</ul></div>'
    leg = ''.join(f'<p>{e(p)}</p>' for p in i['legenda'].split('\n\n'))
    blocos += (f'<section id="p{k}"><header><div class="data">{q:%d/%m}</div><div><p class="quando">{DIAS[q.weekday()].capitalize()}, {hora(q)}</p>'
               f'<h2>{e(i["nome"])}</h2><p class="fmt">{formato(i["n"])}</p></div></header>'
               f'<div class="corpo{" um" if i["n"] == 1 else ""}"><div class="artes">{artes}</div><div class="texto"><h3>Legenda</h3>{leg}{conf}</div></div></section>')

titulo = f'Instagram da Arcan, {MESES[itens[0]["q"].month]} de {itens[0]["q"].year}'
artes_total = sum(i['n'] for i in itens)
pagina = f'''<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{titulo}</title><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,100..900&display=swap">
<style>
:root{{--preto:#0A0A0A;--branco:#F2F2F2;--cinza:#6B6B67;--linha:#D6D6D3}}
*{{box-sizing:border-box;margin:0}} html{{scroll-behavior:smooth}}
body{{background:var(--branco);color:var(--preto);font:16px/1.55 Archivo,Arial,sans-serif}}
.faixa{{max-width:1240px;margin:0 auto;padding:0 32px}}
h1,h2,.data{{font-stretch:112%;font-weight:800;line-height:1.1;text-wrap:balance}}
.topo{{padding-top:48px;padding-bottom:28px}} h1{{font-size:38px}} .topo p{{color:var(--cinza);margin-top:8px;max-width:62ch}}
.grade{{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:10px;padding-bottom:56px}}
.cab{{font-weight:600;font-size:14px;color:var(--cinza);padding-bottom:2px}}
.dia{{border:1px solid var(--linha);border-radius:6px;padding:10px;min-height:120px;color:var(--cinza)}}
.dia.tem{{background:#fff;color:var(--preto);text-decoration:none;border-color:#bdbdb9;display:flex;flex-direction:column;gap:8px}}
.dia.tem:hover,.dia.tem:focus-visible{{border-color:var(--preto);outline:1px solid var(--preto)}}
.num{{display:flex;justify-content:space-between;align-items:baseline;font-weight:700;font-size:18px}} .num em{{font-style:normal;font-size:16px}}
.dia img{{width:100%;display:block;border:1px solid var(--linha);border-radius:3px}} .dia b{{font-size:14px;line-height:1.3;font-weight:600}} .sem{{display:none}}
section{{border-top:1px solid #bdbdb9;padding:40px 0 48px;scroll-margin-top:0}}
section header{{display:flex;gap:28px;align-items:center;margin-bottom:24px}} .data{{font-size:46px;font-variant-numeric:tabular-nums}}
.quando{{font-weight:700;font-size:18px}} h2{{font-size:24px;margin:2px 0}} .fmt{{color:var(--cinza)}}
.corpo{{display:grid;gap:28px}} .corpo.um{{grid-template-columns:420px minmax(0,1fr);gap:40px;align-items:start}}
.artes{{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px}} .um .artes{{grid-template-columns:minmax(0,1fr)}} .artes img{{width:100%;display:block;border:1px solid var(--linha);border-radius:4px}}
.texto{{max-width:66ch}} .texto p{{margin-bottom:12px;overflow-wrap:anywhere}} h3{{font-size:16px;font-weight:700;margin-bottom:8px}}
.conf{{background:var(--preto);color:var(--branco);border-radius:6px;padding:18px 20px;margin-top:20px}} .conf ul{{padding-left:18px}} .conf li+li{{margin-top:6px}}
@media(max-width:760px){{.faixa{{padding-left:18px;padding-right:18px}} h1{{font-size:28px}} .grade{{grid-template-columns:repeat(2,minmax(0,1fr))}} .cab,.dia:not(.tem){{display:none}} .sem{{display:inline;font-size:14px;color:var(--cinza)}}
.corpo.um{{grid-template-columns:minmax(0,1fr)}} .artes{{grid-template-columns:repeat(2,minmax(0,1fr))}} section header{{gap:18px;align-items:flex-start}} .data{{font-size:30px}} h2{{font-size:20px}}}}
</style></head><body><div class="faixa topo"><h1>{titulo}</h1>
<p>{len(itens)} posts, {artes_total} artes. Horários de Brasília. Nada foi publicado nem programado. Clique num dia para ver as artes e a legenda.</p></div>
<div class="faixa grade">{grade}</div><main class="faixa">{blocos}</main></body></html>'''
assert '\u2014' not in pagina and '\u2013' not in pagina, 'tem travessão na página'
open(os.path.join(saida, 'CALENDARIO.html'), 'w', encoding='utf8').write(pagina)
print(f'{len(itens)} posts, {artes_total} artes em {saida}')
