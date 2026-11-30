// Reproduz: concluir tarefa numa lista longa volta o scroll pro topo?
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, extname } from 'node:path';

const base = resolve(process.argv[2]);
const root = resolve(base, 'site/public');
const testeSrc = await readFile(resolve(base, 'tests/browser.mjs'), 'utf8');
const stub = testeSrc.match(/route\.fulfill\(\{contentType:'text\/javascript',body:`([\s\S]*?)`\}\)\);/)[1];

const server = createServer(async (req, res) => {
  try {
    const path = resolve(root, '.' + new URL(req.url, 'http://localhost').pathname.replace(/\/$/, '/index.html'));
    const file = await readFile(path);
    res.setHeader('Content-Type', ({ '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png' })[extname(path)] || 'application/json');
    res.end(file);
  } catch { res.writeHead(404).end(); }
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const browser = await chromium.launch({ headless: true });
const viewport = process.argv[3] === 'mobile' ? { width: 390, height: 844 } : { width: 1440, height: 900 };
const page = await browser.newPage({ viewport, reducedMotion: 'reduce' });
page.on('pageerror', e => console.log('pageerror', e.message));
await page.route('**/vendor/supabase.js', route => route.fulfill({ contentType: 'text/javascript', body: stub }));
await page.goto(`http://127.0.0.1:${server.address().port}/`);
await page.evaluate(() => {
  S.user = { id: 'u1' }; S.eu = { user_id: 'u1', nome: 'Douglas', email: 'demo@example.test', admin: true, ativo: true };
  S.usuarios = [S.eu];
  S.projetos = [{ id: 'p1', nome: 'Espaço', cor: '#6941c6' }];
  S.pastas = [{ id: 'pa1', projeto_id: 'p1', pasta_pai_id: null, nome: 'Cliente' }];
  S.listas = [{ id: 'l1', projeto_id: 'p1', pasta_id: 'pa1', nome: 'Gestão de Tráfego' }, { id: 'l2', projeto_id: 'p1', pasta_id: null, nome: 'Interno' }];
  S.status = [{ id: 's1', nome: 'A fazer', tipo: 'aberto', cor: '#616675', ordem: 1 }, { id: 's4', nome: 'Concluído', tipo: 'concluido', cor: '#187549', ordem: 4 }];
  S.tarefas = Array.from({ length: 80 }, (_, i) => ({ id: 't' + i, titulo: 'Tarefa ' + i, descricao: '', lista_id: i % 2 ? 'l1' : 'l2', projeto_id: 'p1', projeto_cor: '#6941c6',
    status_id: 's1', status_nome: 'A fazer', status_cor: '#616675', status_tipo: 'aberto', status_ordem: 1, prioridade: 'normal', data_entrega: hojeSP(), situacao: 'vence_hoje',
    dias_atraso: 0, dias_para_vencer: 0, criado_em: '2026-09-17T12:00:' + String(i).padStart(2, '0') + 'Z', responsaveis: ['u1'], recorrencia: null, tarefa_pai_id: null, proxima_id: null }));
  fixture.tables = { tarefas_usuarios: S.usuarios, tarefas_projetos: S.projetos, tarefas_pastas: S.pastas, tarefas_listas: S.listas, tarefas_status: S.status,
    tarefas_tarefas: S.tarefas.map(t => ({ ...t })), tarefas_visao: S.tarefas, tarefas_comentarios: [], tarefas_responsaveis: [], tarefas_filtros_salvos: [] };
  fixture.template = { ...S.tarefas[0] };
  document.getElementById('tela-login').style.display = 'none';
  document.getElementById('app').classList.add('ativo');
  history.replaceState(null, '', '#/' + (location.search.includes('lista') ? 'lista/l1' : 'central')); renderTudo();
});

const cenario=process.argv[4];
if(cenario==="add"){
  await page.evaluate(()=>abrirAdicionar(S.grupos[0].chave));
  await page.evaluate(()=>{document.activeElement.blur();scrollTo(0,2500);});
  await page.waitForTimeout(200);
  console.log("antes  scrollY:",await page.evaluate(()=>scrollY));
  await page.locator("button.cu-status").nth(50).click();
  await page.locator("#menu-flutuante button",{hasText:"Concluído"}).click();
  await page.waitForTimeout(800);
  console.log("depois scrollY:",await page.evaluate(()=>scrollY));
}
if(cenario==="gaveta"){
  await page.evaluate(()=>{for(let i=0;i<40;i++){const p={...S.tarefas[0],id:"sub"+i,titulo:"Sub "+i,tarefa_pai_id:"t0"};S.tarefas.push(p);fixture.tables.tarefas_tarefas.push({...p});} abrirTarefa("t0");});
  await page.waitForTimeout(300);
  await page.evaluate(()=>{document.querySelector(".g-corpo").scrollTop=900;});
  await page.waitForTimeout(100);
  console.log("antes  g-corpo:",await page.evaluate(()=>document.querySelector(".g-corpo").scrollTop));
  await page.locator(".sub-item button.check").nth(25).click();
  await page.locator("#menu-flutuante button",{hasText:"Concluir"}).click();
  await page.waitForTimeout(800);
  console.log("depois g-corpo:",await page.evaluate(()=>document.querySelector(".g-corpo").scrollTop));
}
if(cenario==="quadro"){
  await page.evaluate(()=>{S.status.push({id:"s2",nome:"Em andamento",tipo:"aberto",cor:"#245eaf",ordem:2},{id:"s3",nome:"Revisão",tipo:"aberto",cor:"#895a09",ordem:3},{id:"s5",nome:"Aguardando",tipo:"aberto",cor:"#888",ordem:5},{id:"s6",nome:"Pausado",tipo:"aberto",cor:"#999",ordem:6});S.status.sort((a,b)=>a.ordem-b.ordem);S.tarefas.slice(0,20).forEach(t=>{t.status_id="s6";t.status_nome="Pausado";});mudarFiltro("visao","quadro");scrollTo(0,0);});
  await page.evaluate(()=>{document.querySelector(".quadro").scrollLeft=600;});
  console.log("antes  quadro.scrollLeft:",await page.evaluate(()=>document.querySelector(".quadro").scrollLeft));
  await page.evaluate(()=>{const b=[...document.querySelectorAll(".quadro-coluna")].at(-1).querySelector(".status-pill");b.click();});
  await page.locator("#menu-flutuante button",{hasText:"Concluído"}).click();
  await page.waitForTimeout(800);
  console.log("depois quadro.scrollLeft:",await page.evaluate(()=>document.querySelector(".quadro").scrollLeft));
}
await browser.close(); server.close();
