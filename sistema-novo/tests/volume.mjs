// Empresa com milhares de leads (caso Agari depois da importação do MeChat, 30/11/2026).
// Prova que: a tela carrega tudo em páginas de 1.000 (limite do Supabase), a sincronização
// de 25 s lê só o que mudou, lead que sai da vista some, origem nova aparece, e mede o
// tempo de desenhar quadro e lista. Rodar: CHROME_PATH=... [CRM_ROOT=pasta/public] node tests/volume.mjs
import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import assert from 'node:assert/strict';

const root=resolve(process.env.CRM_ROOT||'site/public');
const server=createServer(async(req,res)=>{
 try{
  const path=resolve(root,'.'+new URL(req.url,'http://localhost').pathname.replace(/\/$/,'/index.html'));
  if(!path.startsWith(root+sep))return res.writeHead(403).end();
  const data=await readFile(path);
  for(const line of (await readFile(resolve(root,'_headers'),'utf8')).split('\n').filter(x=>x.startsWith('  '))){const i=line.indexOf(':');res.setHeader(line.slice(0,i).trim(),line.slice(i+1).trim());}
  res.setHeader('Content-Type',({'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2'})[extname(path)]||'application/octet-stream');
  res.end(data);
 }catch{res.writeHead(404).end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));

// Banco simulado: filtros, ordem por várias colunas, range, limite de 1.000 linhas e contagem.
const MOCK=`
window.fixture={tables:{},session:null,requests:[]};
window.supabase={createClient:()=>({
 auth:{getSession:async()=>({data:{session:fixture.session}}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}}),signOut:async()=>({}),
  mfa:{listFactors:async()=>({data:{totp:[]}}),getAuthenticatorAssuranceLevel:async()=>({data:{currentLevel:'aal1',nextLevel:'aal1'}})}},
 channel:()=>({on(){return this},subscribe(){return this}}),removeChannel:async()=>{},
 rpc:async(name)=>{
  fixture.requests.push({rpc:name});
  if(name==='membros_da_empresa')return{data:fixture.team,error:null};
  if(name==='crm_presenca')return{data:{online:true,disponivel:true,participa:true,modo:'manual',distribuidos:0},error:null};
  if(name==='buscar_conversas_crm')return{data:{items:[],total:0},error:null};
  return{data:name==='canais_whatsapp'?[]:null,error:null};
 },
 from:table=>{let filtros=[],ordens=[],de=0,limite=1000,um=false,cabeca=false,contar=false,patch=null;
  const q={select:(c,o)=>{if(o?.head)cabeca=true;if(o?.count)contar=true;return q},update:p=>{patch=p;return q},
   eq:(k,v)=>{filtros.push(r=>r[k]===v);return q},gte:(k,v)=>{filtros.push(r=>Date.parse(r[k])>=Date.parse(v));return q},gt:(k,v)=>{filtros.push(r=>Date.parse(r[k])>Date.parse(v));return q},
   in:(k,v)=>{filtros.push(r=>v.includes(r[k]));return q},order:(k,o)=>{ordens.push([k,o?.ascending!==false]);return q},
   range:(a,b)=>{de=a;limite=b-a+1;return q},limit:n=>{limite=n;return q},maybeSingle:()=>{um=true;return q},single:()=>{um=true;return q},
   then:(ok,no)=>Promise.resolve().then(()=>{
    fixture.requests.push({table,cabeca});
    let rows=(fixture.tables[table]||[]).filter(r=>filtros.every(f=>f(r)));
    if(patch)for(const r of rows)Object.assign(r,patch);
    rows=[...rows].sort((a,b)=>{for(const[k,asc]of ordens){const x=String(a[k]??''),y=String(b[k]??'');if(x!==y)return(x<y?-1:1)*(asc?1:-1);}return 0;});
    const total=rows.length;
    if(cabeca)return{data:null,count:total,error:null};
    rows=rows.slice(de,de+Math.min(limite,1000));
    return{data:um?rows[0]||null:structuredClone(rows),count:contar?total:null,error:null};
   }).then(ok,no)};
  return q;}
})};`;

const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe'});
let falhou=false;
try{
 const page=await browser.newPage({viewport:{width:1440,height:960}});
 const erros=[];page.on('pageerror',e=>erros.push(e.message));
 await page.route('**/vendor/supabase.js',route=>route.fulfill({contentType:'text/javascript',body:MOCK}));
 await page.goto(`http://127.0.0.1:${server.address().port}`);
 await page.waitForFunction(()=>typeof entrarNoApp==='function');
 await page.evaluate(async()=>{
  const agora=Date.now(),dia=86400000,leads=[],origens=[];
  for(let i=0;i<3300;i++){
   const importado=i>=300,criado=new Date(agora-(importado?40:1)*dia-i*60000).toISOString();
   const id='l'+String(i).padStart(5,'0');
   const o=importado
    ?{id:'o'+i,empresa_id:'e1',lead_id:id,canal:'manual',recebido_em:criado,dados:{importacao:'histórico do MeChat',respostas:{'Atendente no MeChat':'Julie Daue','Setor':'Orçamentos','Último status':'Em Atendimento','Atendimentos':2}}}
    :{id:'o'+i,empresa_id:'e1',lead_id:id,canal:'site',recebido_em:criado,utm_source:'facebook',utm_campaign:'SITE_TESTE',dados:{}};
   origens.push(o);
   leads.push({id,empresa_id:'e1',nome:(importado?'Importado ':'Site ')+i,telefone:'+55119'+String(10000000+i),etapa:importado?(i%3?'contato':'perdido'):'novo',
    tipo:'comercial',responsavel_id:i%2?'u1':'u2',criado_em:criado,atualizado_em:new Date(agora-3600000).toISOString(),lead_origens:[structuredClone(o)]});
  }
  fixture.session={access_token:'fixture',user:{id:'u1',email:'dono@example.test'}};
  fixture.team=[{user_id:'u1',email:'dono@example.test',papel:'dono'},{user_id:'u2',email:'vendedora@example.test',papel:'vendedor'}];
  fixture.tables={agencia_admins:[{user_id:'u1'}],empresas:[{id:'e1',nome:'Empresa grande',slug:'grande',ativo:true}],membros:[],leads,lead_origens:origens,lead_notas:[]};
  await entrarNoApp(fixture.session);
 });
 await page.waitForFunction(()=>leads.length===3300,null,{timeout:20000});
 const pedidosLeads=await page.evaluate(()=>fixture.requests.filter(r=>r.table==='leads').length);
 assert.equal(pedidosLeads,4,'3.300 leads em páginas de 1.000 = 4 leituras');
 console.log('ok carregou 3.300 leads em',pedidosLeads,'páginas');

 // tempo de desenhar: 150 por coluna no quadro e 150 linhas na lista, com "Mostrar mais"
 for(const vista of ['kanban','leads']){
  await page.locator(`#nav [data-vista="${vista}"]`).click();
  const ms=await page.evaluate(()=>{const t=performance.now();render();return Math.round(performance.now()-t);});
  const itens=vista==='kanban'?'.cartao':'.linha-lead';
  const cartoes=await page.locator(itens).count();
  console.log(`medida ${vista}: ${ms} ms para desenhar ${cartoes} itens`);
  assert.ok(ms<300,`${vista} precisa desenhar em menos de 300 ms (levou ${ms})`);
  if(vista==='leads'){
   assert.equal(cartoes,150);
   assert.match(await page.locator('.resumo-resultados').innerText(),/3300 leads/,'a contagem continua sobre a lista inteira');
   await page.locator('[data-mostrar-mais="lista"]').click();
   assert.equal(await page.locator(itens).count(),300,'Mostrar mais acrescenta 150');
  }else{
   assert.equal(await page.locator('.coluna[data-etapa="contato"] .qtd').innerText(),'2000','coluna mostra o total da etapa');
   assert.equal(await page.locator('.coluna[data-etapa="contato"] .cartao').count(),150);
   await page.locator('[data-mostrar-mais="contato"]').click();
   assert.equal(await page.locator('.coluna[data-etapa="contato"] .cartao').count(),300);
  }
 }
 // a busca procura na lista inteira, não só no que está desenhado
 await page.locator('#busca').fill('Importado 3299');
 assert.equal(await page.locator('.linha-lead').count(),1,'busca acha lead fora dos 150 primeiros');
 await page.locator('#busca').fill('');

 // sincronização sem mudança: 3 leituras pequenas, nada recarrega
 const semMudanca=await page.evaluate(async()=>{
  fixture.requests=[];const antes=leads;await sincronizarLeadsDistribuidos();
  return{mesmo:antes===leads,pedidos:fixture.requests.filter(r=>r.table).map(r=>r.table+(r.cabeca?':contagem':''))};
 });
 assert.ok(semMudanca.mesmo,'sem mudança o array de leads continua o mesmo');
 assert.deepEqual(semMudanca.pedidos.sort(),['lead_origens','leads','leads:contagem']);
 console.log('ok sincronização sem mudança:',semMudanca.pedidos.join(', '));

 // lead mudou de etapa em outro aparelho
 const mudou=await page.evaluate(async()=>{
  const l=fixture.tables.leads.find(x=>x.id==='l00010');l.etapa='qualificado';l.atualizado_em=new Date().toISOString();
  fixture.requests=[];await sincronizarLeadsDistribuidos();
  return{etapa:leads.find(x=>x.id==='l00010').etapa,total:leads.length,leituras:fixture.requests.filter(r=>r.table==='leads'&&!r.cabeca).length};
 });
 assert.equal(mudou.etapa,'qualificado');assert.equal(mudou.total,3300);assert.equal(mudou.leituras,1,'só a leitura do que mudou');
 console.log('ok mudança de etapa chegou com 1 leitura');

 // lead novo distribuído
 const novo=await page.evaluate(async()=>{
  const agora=new Date().toISOString();
  fixture.tables.leads.push({id:'l99999',empresa_id:'e1',nome:'Lead novo',telefone:'+5511988887777',etapa:'novo',tipo:'comercial',responsavel_id:'u1',criado_em:agora,atualizado_em:agora,lead_origens:[]});
  await sincronizarLeadsDistribuidos();return{total:leads.length,primeiro:leads[0].id};
 });
 assert.equal(novo.total,3301);assert.equal(novo.primeiro,'l99999','lead novo entra no topo');
 console.log('ok lead novo apareceu no topo');

 // lead transferido para outra pessoa (some da vista): contagem não bate e relê tudo
 const saiu=await page.evaluate(async()=>{
  fixture.tables.leads=fixture.tables.leads.filter(x=>x.id!=='l00020');
  await sincronizarLeadsDistribuidos();return{total:leads.length,existe:leads.some(x=>x.id==='l00020')};
 });
 assert.equal(saiu.total,3300);assert.equal(saiu.existe,false);
 console.log('ok lead que saiu da vista sumiu');

 // origem nova num lead que já existia, sem mudar a linha do lead
 const origem=await page.evaluate(async()=>{
  const o={id:'o-nova',empresa_id:'e1',lead_id:'l00005',canal:'ctwa',recebido_em:new Date().toISOString(),campanha_nome:'CTWA_TESTE',dados:{}};
  fixture.tables.lead_origens.push(o);fixture.tables.leads.find(x=>x.id==='l00005').lead_origens.push(structuredClone(o));
  await sincronizarLeadsDistribuidos();return leads.find(x=>x.id==='l00005').lead_origens.length;
 });
 assert.equal(origem,2);
 console.log('ok origem nova apareceu');

 // ficha do lead importado mostra o histórico do MeChat
 await page.locator('#nav [data-vista="leads"]').click();
 await page.locator('#busca').fill('Importado 3000');
 await page.locator('[data-abrir-lead="l03000"]').first().click();
 await page.locator('[data-aba="origem"]').click();
 const textoOrigem=await page.locator('.origem').first().innerText();
 assert.match(textoOrigem,/Importado do histórico do MeChat/);assert.match(textoOrigem,/Julie Daue/);assert.match(textoOrigem,/Importado/);
 console.log('ok ficha mostra a importação');

 assert.deepEqual(erros,[],'sem erro de JavaScript');
 console.log('ok sem erro de JavaScript');
}catch(e){falhou=true;console.error(e);}
finally{await browser.close();server.close();}
process.exit(falhou?1:0);
