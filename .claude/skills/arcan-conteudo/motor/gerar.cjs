#!/usr/bin/env node
/* Gera os slides de um post da Arcan a partir de <pasta>/roteiro.json.
   Saída na própria pasta: 01.png, 02.png... + legenda.txt, e _fonte/ com os HTMLs, o CSS e a folha de conferência.
   Uso: node gerar.cjs <pasta-do-post> [<outra-pasta> ...]
   Confere: preço e estoque contra o catálogo, travessão, palavras da capa, texto vazando ou encostando no produto. */
const fs = require('fs'), path = require('path'), { pathToFileURL } = require('url');

const MOTOR = __dirname;
const RAIZ = path.resolve(MOTOR, '..', '..', '..', '..');
const BANCO = path.join(RAIZ, 'clientes', 'arcan', 'conteudo', '_imagens');
const MARCA_SVG = path.join(RAIZ, 'clientes', 'arcan', 'assets', 'marca', 'svg');

function playwright() {
  const cand = [process.env.PLAYWRIGHT_PATH, 'playwright',
    ...['financeiro', 'gestor-tarefas', 'sistema-novo'].map(d => path.join(RAIZ, d, 'node_modules', 'playwright'))];
  for (const c of cand) { if (!c) continue; try { return require(c); } catch (e) { } }
  throw new Error('Playwright não encontrado. Instale com: npm i playwright (em qualquer pasta do repositório)');
}

const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const fmt = s => esc(s).replace(/\[\[(.+?)\]\]/g, '<span class="etiqueta">$1</span>')
  .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\n/g, '<br>');
const brl = v => { const [i, d] = Number(v).toFixed(2).split('.'); const int = i.replace(/\B(?=(\d{3})+(?!\d))/g, '.'); return d === '00' ? int : `${int},${d}`; };
const num = s => Number(String(s).replace(/\./g, '').replace(',', '.'));

function gerar(pasta) {
  pasta = path.resolve(pasta);
  const r = JSON.parse(fs.readFileSync(path.join(pasta, 'roteiro.json'), 'utf8'));
  const fonte = path.join(pasta, '_fonte'); fs.mkdirSync(fonte, { recursive: true });
  fs.copyFileSync(path.join(MOTOR, 'marca.css'), path.join(fonte, 'marca.css'));
  const cat = JSON.parse(fs.readFileSync(path.join(BANCO, 'catalogo.json'), 'utf8'));
  const porHandle = Object.fromEntries(cat.produtos.map(p => [p.handle, p]));
  const avisos = [], erros = [];
  const rel = f => path.relative(fonte, f).split(path.sep).join('/').replace(/ /g, '%20');
  const logo = nome => rel(path.join(MARCA_SVG, nome));

  // travessão em qualquer texto do roteiro
  if (/[—–]/.test(JSON.stringify(r))) erros.push('Tem travessão no roteiro. Trocar por vírgula, ponto, dois pontos ou parênteses.');

  function produto(p, onde) {
    if (typeof p === 'string') p = { handle: p };
    let img;
    if (p.imagem) img = path.join(BANCO, p.imagem);
    else {
      const c = porHandle[p.handle];
      if (!c) erros.push(`${onde}: produto "${p.handle}" não está ativo na loja (catálogo de ${cat.gerado_em}).`);
      else {
        if (!c.no_site) erros.push(`${onde}: "${p.handle}" está ativo mas não publicado no site.`);
        if ((c.estoque || 0) <= 0) erros.push(`${onde}: "${p.handle}" está sem estoque.`);
        else if (c.estoque <= 3) avisos.push(`${onde}: "${p.handle}" tem só ${c.estoque} unidade(s).`);
        if (p.preco && p.preco !== false && Math.abs(num(p.preco) - c.preco) > 0.001)
          erros.push(`${onde}: preço de "${p.handle}" no roteiro é R$ ${p.preco}, na loja é R$ ${brl(c.preco)}.`);
        if (p.preco === undefined) p.preco = brl(c.preco);
      }
      img = path.join(BANCO, 'produtos', `${p.handle}.png`);
    }
    if (!fs.existsSync(img)) erros.push(`${onde}: imagem não encontrada (${path.relative(RAIZ, img)}). Rode o catalogo.py.`);
    return { ...p, src: rel(img) };
  }

  const dados = arr => arr && arr.length ? `<p class="dados">${arr.map((d, i) => i === 0 ? `<b>${esc(d)}</b>` : `<i></i>${esc(d)}`).join('')}</p>` : '';
  const lobo = s => s.marca_dagua ? `<img class="lobo-agua logo" src="${logo('arcan-simbolo-branco.svg')}" alt="">` : '';
  const titulo = (s, tag, padrao) => `<${tag} class="t1" style="font-size:${s.tamanho || padrao}px">${fmt(s.titulo)}</${tag}>`;
  const seta = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
  const garantias = g => g ? `<div class="confianca">${g.map(x => `<span><i class="losango"></i>${fmt(x)}</span>`).join('')}</div>` : '';
  // chamada do post único: botão no rodapé à direita, com texto ou garantias à esquerda
  const chamada = (s, esquerda) => {
    esquerda = esquerda || (s.cta_texto ? `<p class="texto cinza">${fmt(s.cta_texto)}</p>` : '');
    if (!s.cta && !esquerda) return '';
    return `<div class="chamada${esquerda ? ' com-esquerda' : ''}">${esquerda}${s.cta ? `<span class="cta${s.cta_estilo === 'linha' ? ' linha' : ''}">${esc(s.cta)}${s.cta_seta ? seta : ''}</span>` : ''}</div>`;
  };

  const tipos = {
    capa(s, n) {
      const ps = (s.produtos || []).map((p, i) => produto(p, `slide ${n}`));
      const meio = ps.length === 3 ? 1 : -1;
      const palavras = String(s.titulo + ' ' + (s.texto || '')).replace(/\[\[|\]\]|\*\*/g, '').split(/\s+/).filter(Boolean).length;
      if (palavras > 12) avisos.push(`slide ${n}: capa com ${palavras} palavras (o manual pede no máximo 12).`);
      return `${lobo(s)}<div class="cab">${dados(s.dados)}${titulo(s, 'h1', 104)}${s.texto ? `<p class="texto cinza">${fmt(s.texto)}</p>` : ''}</div>
        <div class="fila">${ps.map((p, i) => `<div class="palco${i === meio ? ' maior' : ''}"><img class="produto" src="${p.src}" alt=""></div>`).join('')}</div>`;
    },
    texto(s) {
      return `${lobo({ marca_dagua: s.marca_dagua !== false })}<div class="cab">${dados(s.dados)}${titulo(s, 'h2', 96)}</div>
        <div class="paragrafos">${(s.paragrafos || []).map(t => `<p class="texto cinza">${fmt(t)}</p>`).join('')}</div>
        ${s.numero ? `<p class="numero" style="font-size:${[340, 340, 340, 300, 290, 250, 205][Math.min(String(s.numero).length, 6)]}px">${esc(s.numero)}</p>` : ''}
        ${s.marcos ? `<div class="marcos">${s.marcos.map(esc).join('<i class="sep"></i>')}</div>` : ''}`;
    },
    produtos(s, n) {
      const ps = (s.produtos || []).map(p => produto(p, `slide ${n}`));
      return `<div class="cab">${dados(s.dados)}${titulo(s, 'h2', 96)}${s.texto ? `<p class="texto cinza">${fmt(s.texto)}</p>` : ''}</div>
        <div class="pares n${ps.length}">${ps.map(p => `<div class="painel"><div class="palco"><img class="produto" src="${p.src}" alt=""></div>
          <div class="info"><h3>${fmt(p.nome || porHandle[p.handle]?.titulo)}</h3>
          <div class="linha-preco"><span class="dados">${esc(p.dado || '')}</span>${p.preco === false ? '' : `<div class="preco"><small>R$</small><span>${esc(p.preco)}</span></div>`}</div></div></div>`).join('')}</div>`;
    },
    lista(s) {
      return `${lobo({ marca_dagua: s.marca_dagua !== false })}<div class="cab">${dados(s.dados)}${titulo(s, 'h2', 92)}${s.texto ? `<p class="texto cinza">${fmt(s.texto)}</p>` : ''}</div>
        <div class="itens">${(s.itens || []).map((it, i) => `<div class="item"><span class="num">${String(i + 1).padStart(2, '0')}</span><div><h3>${fmt(it.t)}</h3>${it.d ? `<p>${fmt(it.d)}</p>` : ''}</div></div>`).join('')}</div>`;
    },
    destaque(s, n) {
      const p = produto(s.produto, `slide ${n}`);
      const faixa = s.preco_texto ? `<div class="faixa-preco">${dados([s.preco_rotulo || 'Na Arcan'])}<p class="valor">${fmt(s.preco_texto)}</p></div>` : '';
      return `<div class="cab">${dados(s.dados)}${titulo(s, 'h2', 96)}${s.texto ? `<p class="texto cinza">${fmt(s.texto)}</p>` : ''}</div>
        <div class="duo"><div class="palco"><img class="produto" src="${p.src}" alt=""></div>
        <div class="base"><ul class="fatos">${(s.fatos || []).map(f => `<li><i class="losango"></i><span>${fmt(f)}</span></li>`).join('')}</ul>${faixa}</div></div>`;
    },
    fechamento(s) {
      return `${s.simbolo === false ? '' : `<img class="simbolo logo" src="${logo('arcan-simbolo-branco.svg')}" alt="Arcan TCG">`}
        ${titulo(s, 'h2', 100)}${s.texto ? `<p class="texto">${fmt(s.texto)}</p>` : ''}
        ${s.garantias ? garantias(s.garantias) : '<div style="height:50px"></div>'}
        ${s.cta ? `<span class="cta">${esc(s.cta)}${seta}</span>` : ''}`;
    },
    // ---- post único (estático) ----
    // loja: um produto grande à direita, preço grande, garantias e botão no rodapé
    loja(s, n) {
      const p = produto(s.produto, `slide ${n}`);
      return `<div class="cab">${dados(s.dados)}${titulo(s, 'h1', 88)}${s.texto ? `<p class="texto cinza">${fmt(s.texto)}</p>` : ''}</div>
        <div class="vitrine"><div class="palco"><img class="produto" src="${p.src}" alt=""></div></div>
        <div class="meio">${p.preco === false ? '' : `<div class="preco grande"><small>R$</small><span>${esc(p.preco)}</span></div>`}</div>
        ${chamada(s, garantias(s.garantias))}`;
    },
    // cartas: 2 a 4 fotos de carta (banco _imagens/cartas/) com nome, dados e valor embaixo de cada uma
    cartas(s, n) {
      const cs = (s.cartas || []).map((c, i) => {
        const img = path.join(BANCO, c.imagem);
        if (!fs.existsSync(img)) erros.push(`slide ${n}: imagem da carta ${i + 1} não encontrada (${path.relative(RAIZ, img)}).`);
        return { ...c, src: rel(img) };
      });
      return `<div class="cab">${dados(s.dados)}${titulo(s, 'h2', 100)}${s.texto ? `<p class="texto cinza">${fmt(s.texto)}</p>` : ''}</div>
        <div class="mesa-cartas n${cs.length}">${cs.map(c => `<figure class="carta-item"><div class="carta-foto"><img src="${c.src}" alt=""></div>
          <figcaption><h3>${fmt(c.nome)}</h3>${c.dados ? dados(c.dados) : ''}${c.valor ? `<div class="preco"><small>R$</small><span>${esc(c.valor)}</span></div>` : ''}</figcaption></figure>`).join('')}</div>`;
    },
  };
  // institucional: o fechamento com o símbolo, mas no fundo do próprio post (data comemorativa, aviso da marca)
  tipos.institucional = tipos.fechamento;
  const semChamada = ['capa', 'fechamento', 'institucional', 'loja'];

  const claroPost = r.fundo === 'branco';
  const arquivos = r.slides.map((s, i) => {
    const n = String(i + 1).padStart(2, '0');
    if (!tipos[s.tipo]) throw new Error(`slide ${n}: tipo "${s.tipo}" não existe (capa, texto, produtos, lista, destaque, fechamento, loja, cartas, institucional)`);
    const claro = s.tipo === 'fechamento' ? !claroPost : claroPost;
    const corpo = tipos[s.tipo](s, n) + (semChamada.includes(s.tipo) ? '' : chamada(s));
    const html = `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>${esc(r.titulo)} ${n}</title>
<link rel="stylesheet" href="marca.css">${s.css ? `<style>${s.css}</style>` : ''}
<div class="post ${claro ? 'claro ' : ''}${s.tipo === 'texto' ? 'texto-slide' : s.tipo}">${corpo}</div></html>`;
    const f = path.join(fonte, `slide-${n}.html`); fs.writeFileSync(f, html); return { n, f };
  });

  const leg = [].concat(r.legenda || []).join('\n\n') + (r.hashtags ? `\n\n${r.hashtags.join(' ')}` : '');
  fs.writeFileSync(path.join(pasta, 'legenda.txt'), leg + '\n');
  if (r.hashtags && r.hashtags.length > 5) avisos.push(`legenda com ${r.hashtags.length} hashtags (máximo 5).`);
  return { pasta, r, arquivos, avisos, erros };
}

async function renderizar(lotes) {
  const { chromium } = playwright();
  const b = await chromium.launch();
  const pg = await (await b.newContext({ viewport: { width: 1080, height: 1350 }, deviceScaleFactor: 1 })).newPage();
  for (const L of lotes) {
    for (const { n, f } of L.arquivos) {
      await pg.goto(pathToFileURL(f).href, { waitUntil: 'networkidle' });
      await pg.evaluate(() => document.fonts.ready);
      const q = await pg.evaluate(() => {
        const post = document.querySelector('.post').getBoundingClientRect(), out = [];
        if (!document.fonts.check('800 40px Archivo')) out.push('fonte Archivo não carregou');
        document.querySelectorAll('img').forEach(i => { if (!i.complete || !i.naturalWidth) out.push('imagem quebrada: ' + i.getAttribute('src')); });
        document.querySelectorAll('.post *:not(.lobo-agua)').forEach(e => {
          const r = e.getBoundingClientRect(); if (!r.width) return;
          if (r.right > post.right - 40 || r.left < post.left + 40 || r.bottom > post.bottom - 40) out.push('fora da margem: ' + (e.className || e.tagName));
        });
        const cab = document.querySelector('.cab');
        const baixo = document.querySelector('.fila .produto, .painel, .duo .produto, .item, .numero, .marcos, .vitrine .produto, .carta-foto img');
        if (cab && baixo) {
          const topo = [...document.querySelectorAll('.fila .produto')].reduce((m, i) => Math.min(m, i.getBoundingClientRect().top), baixo.getBoundingClientRect().top);
          if (cab.getBoundingClientRect().bottom > topo - 12) out.push('o texto encosta no que vem embaixo');
        }
        document.querySelectorAll('.painel h3').forEach(h => { if (h.scrollHeight > 3 * parseFloat(getComputedStyle(h).lineHeight) + 4) out.push('nome do produto com mais de 3 linhas'); });
        return [...new Set(out)].slice(0, 6);
      });
      q.forEach(x => L.avisos.push(`slide ${n}: ${x}`));
      await pg.screenshot({ path: path.join(L.pasta, `${n}.png`) });
    }
    // folha de conferência: todos os slides numa imagem só
    const imgs = L.arquivos.map(({ n }) => pathToFileURL(path.join(L.pasta, `${n}.png`)).href);
    const folha = path.join(L.pasta, '_fonte', 'folha.html');
    fs.writeFileSync(folha, `<!doctype html><style>body{margin:0;background:#777;display:grid;grid-template-columns:repeat(3,360px);gap:12px;padding:12px;width:${3 * 360 + 48}px}img{width:360px;display:block}</style>${imgs.map(s => `<img src="${s}">`).join('')}`);
    const p2 = await b.newPage({ viewport: { width: 3 * 360 + 48, height: 600 } });
    await p2.goto(pathToFileURL(folha).href, { waitUntil: 'load' });
    await p2.screenshot({ path: path.join(L.pasta, '_fonte', 'folha.png'), fullPage: true });
    await p2.close();
  }
  await b.close();
}

(async () => {
  const pastas = process.argv.slice(2);
  if (!pastas.length) { console.log('Uso: node gerar.cjs <pasta-do-post> [...]'); process.exit(1); }
  const lotes = pastas.map(gerar);
  await renderizar(lotes);
  let falhou = false;
  for (const L of lotes) {
    console.log(`\n${path.relative(RAIZ, L.pasta)}: ${L.arquivos.length} slides`);
    L.erros.forEach(e => console.log('  ERRO  ' + e));
    L.avisos.forEach(a => console.log('  aviso ' + a));
    if (L.erros.length) falhou = true;
  }
  process.exit(falhou ? 2 : 0);
})().catch(e => { console.error(e); process.exit(1); });
