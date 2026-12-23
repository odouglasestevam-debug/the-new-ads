// Abre o app num Chromium do tamanho de um iPhone com o banco de verdade (as mesmas funções SQL, em PGlite)
// por trás de um Supabase simulado, clica em tudo como a Fabioli faria e salva capturas em tests/artifacts.
// Dados inventados (nenhum valor real da casa).
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { resolve, extname } from 'node:path';
import assert from 'node:assert/strict';
import { novoBanco, hoje, como, FABIOLI } from './banco.mjs';

const HOJE = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
const MES = HOJE.slice(0, 7) + '-01';
const proxMes = (() => { const [a, m] = HOJE.split('-').map(Number); return new Date(Date.UTC(a, m, 1)).toISOString().slice(0, 7); })();
const antMes = (() => { const [a, m] = HOJE.split('-').map(Number); return new Date(Date.UTC(a, m - 3, 1)).toISOString().slice(0, 7); })();

// ---------- banco com uma casa inventada ----------
const db = await novoBanco();
await hoje(db, HOJE);
await como(db, 'authenticated', FABIOLI);
const criar = async (p, mes = MES) => (await db.query('select public.contacerta_criar($1) as id', [JSON.stringify({ mes, ...p })])).rows[0].id;
const casa = [
  { tipo: 'receita', nome: 'Salário', valor: 9800, dia: 5 },
  { tipo: 'receita', nome: 'Estúdio', valor: 4200, dia: 15 },
  { tipo: 'receita', nome: 'Aluguel da sala', valor: 1300, dia: 10 },
  { tipo: 'conta', nome: 'Financiamento da casa', valor: 2350, dia: 10, classe: 'passivo' },
  { tipo: 'conta', nome: 'Mercado do mês', valor: 1650, dia: 8, classe: 'passivo' },
  { tipo: 'conta', nome: 'Cartão Roxo', valor: 2180.4, dia: 15, classe: 'passivo' },
  { tipo: 'conta', nome: 'Luz', valor: 312.9, dia: 20, classe: 'passivo' },
  { tipo: 'conta', nome: 'Água', valor: 148, dia: 20, classe: 'passivo' },
  { tipo: 'conta', nome: 'Internet', valor: 119.9, dia: 15, classe: 'passivo' },
  { tipo: 'conta', nome: 'Combustível', valor: 600, dia: 5, classe: 'passivo' },
  { tipo: 'conta', nome: 'Reserva de emergência', valor: 1500, dia: 20, classe: 'ativo' },
  { tipo: 'conta', nome: 'Previdência', valor: 350, dia: 25, classe: 'ativo' },
  { tipo: 'conta', nome: 'Sofá novo', valor: 640, dia: 11, classe: 'passivo', repeticao: 'parcelada', parcelas: 6, parcela_atual: 2 },
  { tipo: 'conta', nome: 'Seguro do carro', valor: 189, dia: Number(HOJE.slice(8, 10)) + 1 > 28 ? 28 : Number(HOJE.slice(8, 10)) + 1, classe: 'passivo' },
];
// começa dois meses antes para ter histórico
for (const p of casa) await criar(p, antMes + '-01');
await criar({ tipo: 'conta', nome: 'Presente de Natal', valor: 280, dia: 28, classe: 'passivo', repeticao: 'unica' });
// meses anteriores: quase tudo pago
await db.exec('reset role');
await db.exec(`update contacerta.lancamentos set situacao = 'pago', pago_em = vencimento, valor_pago = valor,
  pago_por = '${FABIOLI}' where mes < '${MES}'`);
await db.exec(`update contacerta.lancamentos set situacao = 'pago', pago_em = vencimento, valor_pago = valor, pago_por = '${FABIOLI}'
  where mes = '${MES}' and vencimento <= '${HOJE}'::date - 4 and nome not in ('Cartão Roxo')`);
await como(db, 'authenticated', FABIOLI);

// ---------- servidor: arquivos do site + RPC no PGlite ----------
const root = resolve('site');
const tipos = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json' };
let fila = Promise.resolve();
const server = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname.startsWith('/__rpc/')) {
    const fn = url.pathname.slice(7);
    let corpo = '';
    for await (const c of req) corpo += c;
    const args = JSON.parse(corpo || '{}');
    const chaves = Object.keys(args);
    const sql = `select public.${fn}(${chaves.map((k, i) => `${k} => $${i + 1}`).join(', ')}) as r`;
    const valores = chaves.map((k) => (args[k] !== null && typeof args[k] === 'object' && !Array.isArray(args[k]) ? JSON.stringify(args[k]) : args[k]));
    fila = fila.then(async () => {
      try {
        if (!/^contacerta_[a-z_]+$/.test(fn)) throw new Error('função inválida');
        const r = await db.query(sql, valores);
        res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(r.rows[0].r ?? null));
      } catch (e) {
        res.writeHead(400, { 'Content-Type': 'application/json' }).end(JSON.stringify({ message: e.message }));
      }
    });
    return;
  }
  try {
    const path = resolve(root, '.' + url.pathname.replace(/\/$/, '/index.html'));
    if (!path.startsWith(root)) { res.writeHead(403).end(); return; }
    const file = await readFile(path);
    const headers = await readFile(resolve(root, '_headers'), 'utf8');
    for (const line of headers.split('\n').filter((l) => l.startsWith('  '))) {
      const i = line.indexOf(':');
      res.setHeader(line.slice(0, i).trim(), line.slice(i + 1).trim());
    }
    res.setHeader('Content-Type', tipos[extname(path)] || 'application/octet-stream');
    res.end(file);
  } catch { res.writeHead(404).end(); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;

// Supabase simulado: login de mentira, RPC vai para o PGlite acima.
const mock = `window.supabase = { createClient: () => {
  const logado = () => localStorage.getItem('teste_logado') === '1';
  return {
    auth: {
      getSession: async () => ({ data: { session: logado() ? { access_token: 't' } : null } }),
      signInWithPassword: async ({ email, password }) => {
        if (password !== 'senha-certa') return { error: { message: 'Invalid login credentials' } };
        localStorage.setItem('teste_logado', '1'); return { error: null };
      },
      signOut: async () => { localStorage.removeItem('teste_logado'); return { error: null }; },
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
      updateUser: async () => ({ error: null }),
      mfa: { getAuthenticatorAssuranceLevel: async () => ({ data: { currentLevel: 'aal1', nextLevel: 'aal1' } }) },
    },
    rpc: async (fn, args) => {
      const r = await fetch('/__rpc/' + fn, { method: 'POST', body: JSON.stringify(args || {}) });
      const j = await r.json();
      return r.ok ? { data: j, error: null } : { data: null, error: { message: j.message } };
    },
    functions: { invoke: async () => ({ data: { enviados: 1, erros: [] }, error: null }) },
  };
} };`;

await mkdir('tests/artifacts', { recursive: true });
const browser = await chromium.launch();
const erros = [];
const respostasComErro = [];
async function abrir({ tema = 'light', logado = true, largura = 390 } = {}) {
  const ctx = await browser.newContext({ viewport: { width: largura, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: tema, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', permissions: ['notifications'] });
  await ctx.addInitScript((l) => { if (l) localStorage.setItem('teste_logado', '1'); localStorage.setItem('cc_convite_fechado', String(Date.now())); }, logado);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => erros.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error' && !/favicon|serviceWorker|sw\.js|Failed to load resource/i.test(m.text())) erros.push(`console: ${m.text()}`); });
  page.on('response', (r) => { if (r.status() >= 400) respostasComErro.push(`${r.status()} ${new URL(r.url()).pathname}`); });
  page.on('dialog', (d) => d.accept());
  await page.route('**/vendor/supabase.js*', (route) => route.fulfill({ contentType: 'text/javascript', body: mock }));
  return { ctx, page };
}
const semRolagemLateral = async (page, onde) => {
  const largura = await page.evaluate(() => document.documentElement.scrollWidth);
  assert.ok(largura <= page.viewportSize().width, `${onde} rola na horizontal (${largura}px)`);
};
const foto = (page, nome, inteira = true) => page.screenshot({ path: `tests/artifacts/${nome}.png`, fullPage: inteira });
const linha = (page, nome) => page.locator('.linha', { has: page.locator('.nome', { hasText: new RegExp(`^${nome}$`) }) });
const sql = async (q, p = []) => { await db.exec('reset role'); const r = await db.query(q, p); await como(db, 'authenticated', FABIOLI); return r.rows; };

try {
  // ---------- entrar ----------
  {
    const { ctx, page } = await abrir({ logado: false });
    await page.goto(base + '/');
    await page.fill('#email', 'fabi@exemplo.com');
    await page.fill('#senha', 'errada');
    await page.click('button[type=submit]');
    await page.waitForSelector('#erro-entrar:has-text("não conferem")');
    await foto(page, 'celular-entrar', false);
    await page.fill('#senha', 'senha-certa');
    await page.click('button[type=submit]');
    await page.waitForSelector('.topo h1');
    await ctx.close();
  }

  // ---------- mês: resumo, réguas, baixa com carimbo, desfazer ----------
  {
    const { ctx, page } = await abrir();
    await page.goto(base + '/#/mes');
    await page.waitForSelector('.regua[data-regua="comprometimento"]');
    const titulo = await page.textContent('.topo h1');
    assert.ok(titulo.length > 3, 'nome do mês no topo');
    assert.equal(await page.locator('.recibo dd').first().textContent(), 'R$\u00a015.300,00', 'renda = 9.800 + 4.200 + 1.300');
    await semRolagemLateral(page, 'mês');
    await foto(page, 'celular-claro-mes');

    // baixa em um toque
    const luzAberta = (await sql(`select situacao from contacerta.lancamentos where nome = 'Cartão Roxo' and mes = '${MES}'`))[0].situacao;
    assert.equal(luzAberta, 'aberto');
    await linha(page, 'Cartão Roxo').locator('.marca').click();
    await page.waitForSelector('#toast.visivel:has-text("Cartão Roxo: paga.")');
    await page.waitForFunction(() => document.querySelector('.grupo.pago')?.textContent.includes('Cartão Roxo'));
    assert.equal((await sql(`select situacao, pago_em::text from contacerta.lancamentos where nome = 'Cartão Roxo' and mes = '${MES}'`))[0].situacao, 'pago');
    await page.waitForTimeout(400);
    await foto(page, 'celular-claro-baixa-carimbo', false);
    // desfazer pelo aviso
    await page.click('#toast button');
    await page.waitForFunction(() => !document.querySelector('.grupo.pago')?.textContent.includes('Cartão Roxo'));
    assert.equal((await sql(`select situacao from contacerta.lancamentos where nome = 'Cartão Roxo' and mes = '${MES}'`))[0].situacao, 'aberto');

    // detalhe: editar daqui pra frente
    await linha(page, 'Luz').locator('.corpo').click();
    await page.waitForSelector('.folha-fundo.aberta');
    await page.waitForTimeout(300);
    await foto(page, 'celular-claro-detalhe', false);
    await page.fill('#form-editar input[name=valor]', '330,50');
    await page.locator('#form-editar input[value=proximos]').check();
    await page.click('#form-editar button[type=submit]');
    await page.waitForSelector('#toast.visivel:has-text("deste mês em diante")');
    const luz = await sql(`select to_char(mes, 'YYYY-MM') m, valor::float v from contacerta.lancamentos where nome = 'Luz' order by mes`);
    assert.deepEqual(luz.map((x) => x.v), [312.9, 312.9, 330.5, 330.5], 'meses anteriores ficam, este e o próximo mudam');

    // nova conta parcelada
    await page.click('.fab');
    await page.waitForSelector('#form-nova');
    await page.fill('#form-nova input[name=nome]', 'Geladeira');
    await page.fill('#form-nova input[name=valor]', '1.250,00');
    await page.fill('#form-nova input[name=dia]', '12');
    await page.waitForTimeout(350); await page.locator('#form-nova input[value=parcelada]').check();
    await page.fill('#form-nova input[name=parcelas]', '3');
    await page.waitForTimeout(250);
    await foto(page, 'celular-claro-nova-conta', false);
    await page.click('#form-nova button[type=submit]');
    await page.waitForSelector('#toast.visivel:has-text("Conta adicionada")');
    await page.waitForSelector('.linha .nome:text-is("Geladeira")');
    assert.match(await linha(page, 'Geladeira').locator('.meta').textContent(), /1\/3/);
    // validação na tela
    await page.click('.fab');
    await page.fill('#form-nova input[name=nome]', 'Sem valor');
    await page.fill('#form-nova input[name=dia]', '40');
    await page.click('#form-nova button[type=submit]');
    await page.waitForSelector('#erro-nova:has-text("Valor inválido")');
    await page.click('[data-acao=fechar-folha]');
    await page.waitForTimeout(300);

    // tirar só deste mês
    await linha(page, 'Água').locator('.corpo').click();
    await page.click('[data-acao=excluir][data-escopo=este]');
    await page.waitForSelector('.grupo.pulado .nome:text-is("Água")');

    // mês seguinte: a conta paga volta, parcela anda, a de uma vez só não volta
    await page.click('[data-acao=mes-seguinte]');
    await page.waitForFunction((m) => location.hash.endsWith(m), proxMes);
    await page.waitForSelector('.linha .nome:text-is("Geladeira")');
    assert.match(await linha(page, 'Geladeira').locator('.meta').textContent(), /2\/3/);
    assert.equal(await linha(page, 'Água').count(), 1, 'tirar só um mês não apaga os outros');
    assert.equal(await linha(page, 'Presente de Natal').count(), 0, 'conta de uma vez só não volta');
    assert.ok(await page.isVisible('[data-acao=mes-atual]'), 'botão de voltar ao mês atual');
    await foto(page, 'celular-claro-mes-seguinte');

    // receitas
    await page.click('[data-acao=mes-atual]');
    await page.waitForSelector('[data-acao=aba][data-aba=receita]');
    await page.click('[data-acao=aba][data-aba=receita]');
    await page.waitForSelector('.grupo.receita');
    await foto(page, 'celular-claro-receitas');

    // histórico
    await page.click('.abas a[data-aba=historico]');
    await page.waitForSelector('.mes-linha');
    assert.equal(await page.locator('.mes-linha').count(), 3);
    await semRolagemLateral(page, 'histórico');
    await foto(page, 'celular-claro-historico');

    // ajustes: níveis
    await page.click('.abas a[data-aba=ajustes]');
    await page.waitForSelector('#form-niveis');
    await semRolagemLateral(page, 'ajustes');
    await foto(page, 'celular-claro-ajustes');
    await page.fill('#form-niveis input[name=comprometimento_bom]', '90');
    await page.click('#form-niveis button[type=submit]');
    await page.waitForSelector('#erro-niveis:has-text("menor que o do médio")');
    await page.fill('#form-niveis input[name=comprometimento_bom]', '65');
    await page.click('#form-niveis button[type=submit]');
    await page.waitForSelector('#toast.visivel:has-text("Níveis salvos")');
    assert.equal((await sql('select comprometimento_bom::float b from contacerta.ajustes'))[0].b, 65);
    await page.fill('#form-niveis input[name=comprometimento_bom]', '70');
    await page.click('#form-niveis button[type=submit]');
    await page.waitForSelector('#toast.visivel:has-text("Níveis salvos")');
    await ctx.close();
  }

  // ---------- escuro e tela estreita ----------
  {
    const { ctx, page } = await abrir({ tema: 'dark' });
    await page.goto(base + '/#/mes');
    await page.waitForSelector('.regua');
    await linha(page, 'Previdência').locator('.marca').click();
    await page.waitForTimeout(500);
    await foto(page, 'celular-escuro-mes');
    await ctx.close();
  }
  {
    const { ctx, page } = await abrir({ largura: 320 });
    await page.goto(base + '/#/mes');
    await page.waitForSelector('.regua');
    await semRolagemLateral(page, 'mês em 320px');
    await foto(page, 'celular-320-mes');
    await ctx.close();
  }
  {
    // convite para ligar avisos (sem o "agora não" guardado)
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1' });
    await ctx.addInitScript(() => localStorage.setItem('teste_logado', '1'));
    const page = await ctx.newPage();
    page.on('pageerror', (e) => erros.push(`pageerror: ${e.message}`));
    await page.route('**/vendor/supabase.js*', (route) => route.fulfill({ contentType: 'text/javascript', body: mock }));
    await page.goto(base + '/#/mes');
    await page.waitForSelector('.convite');
    assert.match(await page.textContent('.convite'), /Instale na tela de início/);
    await page.screenshot({ path: 'tests/artifacts/celular-convite-instalar.png' });
    await page.click('[data-acao=ir-ajustes]');
    await page.waitForSelector('#instalar-app .passos');
    await ctx.close();
  }

  assert.deepEqual(erros, [], 'erros no console');
  // Só o erro provocado de propósito (nível bom acima do médio). Nenhum 404 de arquivo.
  assert.deepEqual(respostasComErro, ['400 /__rpc/contacerta_salvar_ajustes'], 'respostas com erro');
  console.log('telas ok: capturas em tests/artifacts');
} finally {
  await browser.close();
  server.close();
}
