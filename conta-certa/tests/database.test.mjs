// Migração e regras do Conta Certa num PostgreSQL isolado (PGlite), com dados inventados.
import test from 'node:test';
import assert from 'node:assert/strict';

import { novoBanco, hoje, como, DOUGLAS, FABIOLI, ESTRANHO } from './banco.mjs';
const PUSH = 'https://web.push.apple.com/QGt1ZXN0';

const um = async (db, sql, params = []) => Object.values((await db.query(sql, params)).rows[0])[0];
const criar = (db, p) => um(db, 'select public.contacerta_criar($1)', [JSON.stringify(p)]);
const mes = (db, m) => um(db, 'select public.contacerta_mes($1)', [m]);
const porNome = (m, nome) => m.lancamentos.filter((l) => l.nome === nome);
const so = (m, nome) => { const a = porNome(m, nome); assert.equal(a.length, 1, `${nome} aparece ${a.length} vezes`); return a[0]; };

test('acesso só para Douglas e Fabioli', async () => {
  const db = await novoBanco();
  assert.deepEqual((await db.query('select nome from contacerta.membros order by nome')).rows.map((r) => r.nome), ['Douglas', 'Fabioli'],
    'achados pelo e-mail sem diferenciar maiúscula');
  await como(db, 'authenticated', ESTRANHO);
  await assert.rejects(mes(db, '2026-12-01'), /Sem acesso ao Conta Certa/);
  await como(db, 'anon');
  await assert.rejects(mes(db, '2026-12-01'), /permission denied/);
  await como(db, 'authenticated', FABIOLI);
  assert.equal((await um(db, 'select public.contacerta_eu()')).nome, 'Fabioli');
  await assert.rejects(um(db, 'select public.contacerta_reservar_avisos()'), /permission denied/, 'função do servidor fechada para a tela');
  await assert.rejects(db.query('select * from contacerta.itens'), /permission denied/, 'tabela fechada para leitura direta');
  // Com autenticador cadastrado, sessão aal1 não entra.
  await db.exec(`reset role; insert into auth.mfa_factors(user_id, status) values ('${FABIOLI}', 'verified')`);
  await como(db, 'authenticated', FABIOLI);
  await assert.rejects(mes(db, '2026-12-01'), /Sem acesso/);
});

test('repete todo mês, parcela, pula mês, para de repetir e guarda o histórico', async () => {
  const db = await novoBanco();
  await hoje(db, '2026-12-23');
  await como(db, 'authenticated', FABIOLI);
  const dez = '2026-12-01';
  const luz = await criar(db, { tipo: 'conta', nome: 'Luz', valor: 270, dia: 20, classe: 'passivo', repeticao: 'mensal', mes: dez });
  await criar(db, { tipo: 'conta', nome: 'Guardar', valor: 1600, dia: 20, classe: 'ativo', mes: dez });
  await criar(db, { tipo: 'conta', nome: 'Portão', valor: 800, dia: 11, repeticao: 'parcelada', parcelas: 5, parcela_atual: 1, mes: dez });
  await criar(db, { tipo: 'conta', nome: 'Placa solar', valor: 2896, dia: 28, classe: 'ativo', repeticao: 'parcelada', parcelas: 3, parcela_atual: 1, mes: dez });
  await criar(db, { tipo: 'conta', nome: 'Presente', valor: 100, dia: 30, repeticao: 'unica', mes: dez });
  await criar(db, { tipo: 'conta', nome: 'Aluguel', valor: 1000, dia: 31, mes: dez });
  await criar(db, { tipo: 'receita', nome: 'Cílios', valor: 5400, dia: 15, classe: 'ativo', mes: dez });
  await criar(db, { tipo: 'receita', nome: 'Entretec', valor: 1500, dia: 10, mes: dez });

  let m = await mes(db, dez);
  assert.equal(m.lancamentos.length, 8);
  assert.equal(so(m, 'Luz').estado, 'atrasado');
  assert.equal(so(m, 'Placa solar').estado, 'aberto');
  assert.equal(so(m, 'Portão').classe, 'passivo', 'sem classe vira passivo');
  assert.equal(so(m, 'Cílios').classe, null, 'receita não tem classe');
  assert.equal(so(m, 'Aluguel').vencimento, '2026-12-31');
  assert.equal(m.resumo.renda, 6900);
  assert.equal(m.resumo.ativos, 4496);
  assert.equal(m.resumo.passivos, 2170);
  assert.equal(m.resumo.qtd_atrasadas, 3, 'Portão (11), Luz e Guardar (20)');

  // Dá baixa: o mês seguinte já fica pronto com a conta de novo.
  await db.query('select public.contacerta_baixar($1)', [luz]);
  m = await mes(db, dez);
  assert.deepEqual([so(m, 'Luz').estado, so(m, 'Luz').pago_em, so(m, 'Luz').pago_por, so(m, 'Luz').efetivo], ['pago', '2026-12-23', 'Fabioli', 270]);
  await db.exec('reset role');
  assert.equal(await um(db, "select count(*)::int from contacerta.lancamentos l join contacerta.itens i on i.id = l.item_id where i.nome = 'Luz' and l.mes = '2027-01-01'"), 1);
  await como(db, 'authenticated', FABIOLI);

  const jan = await mes(db, '2027-01-01');
  assert.equal(so(jan, 'Luz').estado, 'aberto');
  assert.equal(so(jan, 'Portão').parcela, 2);
  assert.equal(so(jan, 'Placa solar').parcela, 2);
  assert.equal(porNome(jan, 'Presente').length, 0, 'conta de uma vez só não volta');
  assert.equal(so(jan, 'Cílios').valor, 5400);

  const fev = await mes(db, '2027-02-01');
  assert.equal(so(fev, 'Aluguel').vencimento, '2027-02-28', 'dia 31 em fevereiro cai no último dia');
  assert.equal(so(fev, 'Placa solar').parcela, 3);
  const mar = await mes(db, '2027-03-01');
  assert.equal(porNome(mar, 'Placa solar').length, 0, 'terminou na 3ª parcela');
  assert.equal(so(mar, 'Portão').parcela, 4);
  const mai = await mes(db, '2027-05-01');
  assert.equal(porNome(mai, 'Portão').length, 0, 'portão acaba em abril (5/5)');

  // Pular só janeiro: some do total, não volta ao reabrir o mês e dá para desfazer.
  const luzJan = so(jan, 'Luz').id;
  await db.query("select public.contacerta_excluir($1, 'este')", [luzJan]);
  let j = await mes(db, '2027-01-01');
  assert.equal(so(j, 'Luz').estado, 'pulado');
  assert.equal(j.resumo.passivos, jan.resumo.passivos - 270);
  await db.query('select public.contacerta_desfazer($1)', [luzJan]);
  assert.equal(so(await mes(db, '2027-01-01'), 'Luz').estado, 'aberto');

  // Parar de repetir a partir de fevereiro (em aberto): janeiro fica, fevereiro em diante some, dezembro pago fica.
  await db.query("select public.contacerta_excluir($1, 'proximos')", [so(fev, 'Luz').id]);
  assert.equal(porNome(await mes(db, '2027-02-01'), 'Luz').length, 0);
  assert.equal(porNome(await mes(db, '2027-06-01'), 'Luz').length, 0, 'não volta em mês novo');
  assert.equal(porNome(await mes(db, '2027-01-01'), 'Luz').length, 1);
  assert.equal(so(await mes(db, dez), 'Luz').estado, 'pago');

  // Excluir uma paga só este mês: recusa (é histórico).
  await assert.rejects(db.query("select public.contacerta_excluir($1, 'este')", [luz]), /Desfaça a baixa/);

  // Parar de repetir numa paga: ela fica e para depois dela.
  const guardarDez = so(await mes(db, dez), 'Guardar').id;
  await db.query('select public.contacerta_baixar($1, $2, $3)', [guardarDez, '2026-12-20', 1500]);
  await db.query("select public.contacerta_excluir($1, 'proximos')", [guardarDez]);
  m = await mes(db, dez);
  assert.equal(so(m, 'Guardar').efetivo, 1500, 'valor pago diferente do previsto conta no total');
  assert.equal(m.resumo.ativos, 1500 + 2896);
  assert.equal(porNome(await mes(db, '2027-01-01'), 'Guardar').length, 0);

  // Conta de uma vez só excluída some de vez.
  await db.query("select public.contacerta_excluir($1, 'este')", [so(m, 'Presente').id]);
  await db.exec('reset role');
  assert.equal(await um(db, "select count(*)::int from contacerta.itens where nome = 'Presente'"), 0);
  await como(db, 'authenticated', DOUGLAS);

  // Parar no primeiro mês sem nada pago apaga o item.
  const teste = await criar(db, { tipo: 'conta', nome: 'Teste', valor: 10, dia: 5, mes: '2027-01-01' });
  await db.query("select public.contacerta_excluir($1, 'proximos')", [teste]);
  await db.exec('reset role');
  assert.equal(await um(db, "select count(*)::int from contacerta.itens where nome = 'Teste'"), 0);
  await como(db, 'authenticated', DOUGLAS);

  // Editar daqui pra frente: dezembro fica com o valor antigo; janeiro e meses novos com o novo.
  const cJan = so(await mes(db, '2027-01-01'), 'Cílios').id;
  await db.query("select public.contacerta_editar($1, $2, 'proximos')", [cJan, JSON.stringify({ valor: 6000, dia: 12 })]);
  assert.equal(so(await mes(db, dez), 'Cílios').valor, 5400);
  const cj = so(await mes(db, '2027-01-01'), 'Cílios');
  assert.deepEqual([cj.valor, cj.vencimento], [6000, '2027-01-12']);
  assert.equal(so(await mes(db, '2027-08-01'), 'Cílios').valor, 6000, 'mês gerado depois já nasce com o novo valor');

  // Editar só este mês.
  const eJan = so(await mes(db, '2027-01-01'), 'Entretec').id;
  await db.query("select public.contacerta_editar($1, $2, 'este')", [eJan, JSON.stringify({ valor: 1800, nome: 'Entretec extra' })]);
  assert.equal(so(await mes(db, '2027-01-01'), 'Entretec extra').valor, 1800);
  assert.equal(so(await mes(db, '2027-02-01'), 'Entretec').valor, 1500);

  // Mudar a classificação daqui pra frente.
  const pJan = so(await mes(db, '2027-01-01'), 'Portão').id;
  await db.query("select public.contacerta_editar($1, $2, 'proximos')", [pJan, JSON.stringify({ classe: 'ativo' })]);
  assert.equal(so(await mes(db, dez), 'Portão').classe, 'passivo');
  assert.equal(so(await mes(db, '2027-02-01'), 'Portão').classe, 'ativo');

  // Validações com mensagem legível.
  await assert.rejects(criar(db, { tipo: 'conta', nome: ' ', valor: 1, dia: 1 }), /Dê um nome/);
  await assert.rejects(criar(db, { tipo: 'conta', nome: 'X', valor: 1, dia: 32 }), /dia do vencimento/);
  await assert.rejects(criar(db, { tipo: 'conta', nome: 'X', valor: 1, dia: 1, repeticao: 'parcelada', parcelas: 3, parcela_atual: 4 }), /vai de 1 a 3/);
  await assert.rejects(db.query("select public.contacerta_editar($1, '{}', 'tudo')", [pJan]), /só para este mês/);

  // Conta criada olhando um mês passado vale até hoje (fica atrasada se não paga).
  await criar(db, { tipo: 'conta', nome: 'Antiga', valor: 50, dia: 5, mes: '2026-10-01' });
  assert.equal(so(await mes(db, '2026-11-01'), 'Antiga').estado, 'atrasado');
  assert.equal(so(await mes(db, dez), 'Antiga').estado, 'atrasado');

  // Histórico: meses até o atual, do mais novo para o mais velho, com resumo.
  const h = await um(db, 'select public.contacerta_historico()');
  assert.deepEqual(h.meses.map((x) => x.mes), ['2026-12-01', '2026-11-01', '2026-10-01']);
  assert.equal(h.meses[0].renda, 6900);

  const exp = await um(db, 'select public.contacerta_exportar()');
  assert.ok(exp.some((r) => r.nome === 'Portão' && r.parcela === '1/5' && r.mes === '2026-12'));
});

test('níveis de comprometimento e investimento', async () => {
  const db = await novoBanco();
  await hoje(db, '2027-03-10');
  await como(db, 'authenticated', DOUGLAS);
  const m0 = '2027-03-01';
  await criar(db, { tipo: 'receita', nome: 'Salário', valor: 10000, dia: 5, mes: m0 });
  const casa = await criar(db, { tipo: 'conta', nome: 'Casa', valor: 7000, dia: 10, classe: 'passivo', mes: m0 });
  const inv = await criar(db, { tipo: 'conta', nome: 'Investir', valor: 2000, dia: 10, classe: 'ativo', mes: m0 });
  let r = (await mes(db, m0)).resumo;
  assert.deepEqual([r.comprometimento, r.nivel_comprometimento, r.investimento, r.nivel_investimento, r.sobra], [70, 'bom', 20, 'bom', 1000]);
  await db.query("select public.contacerta_editar($1, $2, 'este')", [casa, JSON.stringify({ valor: 7010 })]);
  await db.query("select public.contacerta_editar($1, $2, 'este')", [inv, JSON.stringify({ valor: 1990 })]);
  r = (await mes(db, m0)).resumo;
  assert.deepEqual([r.nivel_comprometimento, r.nivel_investimento], ['medio', 'medio']);
  await db.query("select public.contacerta_editar($1, $2, 'este')", [casa, JSON.stringify({ valor: 8600 })]);
  await db.query("select public.contacerta_editar($1, $2, 'este')", [inv, JSON.stringify({ valor: 900 })]);
  r = (await mes(db, m0)).resumo;
  assert.deepEqual([r.comprometimento, r.nivel_comprometimento, r.investimento, r.nivel_investimento, r.sobra], [86, 'ruim', 9, 'ruim', 500]);

  // Ajustes mudam a régua na hora.
  const a = await um(db, 'select public.contacerta_salvar_ajustes($1)', [JSON.stringify({ comprometimento_bom: 80, comprometimento_medio: 90, investimento_bom: 15, investimento_medio: 8 })]);
  assert.equal(a.comprometimento_bom, 80);
  r = (await mes(db, m0)).resumo;
  assert.deepEqual([r.nivel_comprometimento, r.nivel_investimento], ['medio', 'medio']);
  await assert.rejects(um(db, 'select public.contacerta_salvar_ajustes($1)', [JSON.stringify({ comprometimento_bom: 95 })]), /menor que o do médio/);
  await assert.rejects(um(db, 'select public.contacerta_salvar_ajustes($1)', [JSON.stringify({ investimento_medio: 20 })]), /menor que o do bom/);

  // Sem renda no mês: sem percentual nem nível.
  r = (await mes(db, '2027-01-01')).resumo;
  assert.deepEqual([r.renda, r.comprometimento, r.nivel_comprometimento], [0, null, null]);
});

test('aviso de véspera: um push por dia, só conta aberta, atravessa o mês', async () => {
  const db = await novoBanco();
  await hoje(db, '2026-12-27');
  await como(db, 'authenticated', FABIOLI);
  const dez = '2026-12-01';
  await criar(db, { tipo: 'conta', nome: 'Placa solar', valor: 2896, dia: 28, classe: 'ativo', repeticao: 'parcelada', parcelas: 3, mes: dez });
  await criar(db, { tipo: 'receita', nome: 'Pet Shop', valor: 600, dia: 28, mes: dez });
  const paga = await criar(db, { tipo: 'conta', nome: 'Já paga', valor: 10, dia: 28, mes: dez });
  await db.query('select public.contacerta_baixar($1)', [paga]);
  await criar(db, { tipo: 'conta', nome: 'Aluguel', valor: 1824, dia: 1, mes: dez });

  await assert.rejects(db.query('select public.contacerta_salvar_push($1, $2, $3)', ['https://evil.example.com/x', 'k', 'a']), /check constraint|violates/);
  await db.query('select public.contacerta_salvar_push($1, $2, $3)', [PUSH, 'chave', 'auth']);
  await como(db, 'authenticated', DOUGLAS);
  await db.query('select public.contacerta_remover_push($1)', [PUSH]);
  await como(db, 'service_role');
  assert.equal((await um(db, 'select public.contacerta_inscricoes(null)')).length, 1, 'um membro não apaga o aparelho do outro');

  let a = await um(db, 'select public.contacerta_reservar_avisos()');
  assert.equal(a.titulo, 'Amanhã vence Placa solar');
  assert.equal(a.corpo, 'R$ 2.896,00, dia 28/12. Quando pagar, dê baixa no app.');
  assert.equal(a.url, '/#/mes/2026-12');
  assert.equal(a.inscricoes[0].endpoint, PUSH);
  assert.equal(await um(db, 'select public.contacerta_reservar_avisos()'), null, 'não repete no mesmo dia');

  // Ninguém recebeu: libera para a rodada das 19h.
  await db.query('select public.contacerta_desmarcar_avisos($1)', [a.ids]);
  a = await um(db, 'select public.contacerta_reservar_avisos()');
  assert.equal(a.titulo, 'Amanhã vence Placa solar');

  // Várias no mesmo dia viram um aviso só, a maior primeiro.
  await como(db, 'authenticated', FABIOLI);
  for (const [nome, valor] of [['Luz', 270], ['Água', 185], ['Internet', 139]]) await criar(db, { tipo: 'conta', nome, valor, dia: 29, mes: dez });
  await hoje(db, '2026-12-28');
  await como(db, 'service_role');
  a = await um(db, 'select public.contacerta_reservar_avisos()');
  assert.equal(a.titulo, 'Amanhã vencem 3 contas');
  assert.equal(a.corpo, 'Luz (R$ 270,00), Água (R$ 185,00) e Internet (R$ 139,00). Total R$ 594,00.');

  // Virada do mês: dia 31 avisa o que vence dia 1 do mês seguinte (gera o mês sozinho).
  await como(db, 'authenticated', FABIOLI);
  for (const [nome, valor] of [['A', 10], ['B', 20], ['C', 30]]) await criar(db, { tipo: 'conta', nome, valor, dia: 1, mes: '2027-01-01' });
  await hoje(db, '2026-12-31');
  await como(db, 'service_role');
  a = await um(db, 'select public.contacerta_reservar_avisos()');
  assert.equal(a.titulo, 'Amanhã vencem 4 contas');
  assert.equal(a.corpo, 'Aluguel (R$ 1.824,00), C (R$ 30,00) e mais 2. Total R$ 1.884,00.');
  assert.equal(a.url, '/#/mes/2027-01');
});

test('segredos do push: só grava uma vez e só os permitidos', async () => {
  const db = await novoBanco();
  await como(db, 'service_role');
  assert.equal(await um(db, "select public.contacerta_gravar_segredo('vapid_publica', 'BPUB')"), true);
  assert.equal(await um(db, "select public.contacerta_gravar_segredo('vapid_publica', 'OUTRA')"), false, 'não sobrescreve');
  assert.equal(await um(db, "select public.contacerta_ler_segredo('vapid_publica')"), 'BPUB');
  await assert.rejects(db.query("select public.contacerta_gravar_segredo('cron', 'x')"), /não permitido/);
  await como(db, 'authenticated', DOUGLAS);
  assert.equal(await um(db, 'select public.contacerta_vapid_publica()'), 'BPUB');
  await assert.rejects(db.query("select public.contacerta_ler_segredo('vapid_privada')"), /permission denied/);
});
