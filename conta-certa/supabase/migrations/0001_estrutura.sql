-- Conta Certa: contas a pagar e receitas da casa (Fabioli e Douglas).
-- Projeto Supabase xrvjlhseyqfgyvwwlwwb, schema próprio "contacerta", separado do CRM, do gestor e do financeiro.
-- Só quem está em contacerta.membros enxerga alguma coisa. A tela fala só com as funções public.contacerta_*;
-- as tabelas ficam com RLS ligado e sem política nenhuma (ninguém lê direto).
--
-- Modelo:
--   itens        o que se repete: conta (ativo ou passivo) ou receita; todo mês, parcelada ou só uma vez.
--   lancamentos  uma linha por item por mês, gerada sozinha (contacerta.gerar). Dar baixa marca só a linha do mês.
--                Pular um mês deixa a linha como "pulado" (não volta); parar de repetir grava o fim no item.

create schema contacerta;
revoke all on schema contacerta from public;

-- =========================================================
-- Acesso
-- =========================================================
create table contacerta.membros (
  user_id uuid primary key references auth.users (id) on delete cascade,
  nome text not null check (length(trim(nome)) > 0),
  criado_em timestamptz not null default now()
);

insert into contacerta.membros (user_id, nome)
select id, case lower(email) when 'odouglasestevam@gmail.com' then 'Douglas' else 'Fabioli' end
from auth.users
where lower(email) in ('odouglasestevam@gmail.com', 'fabidsf4@gmail.com');

-- Mesmo critério do gestor e do financeiro: com autenticador cadastrado, a sessão precisa estar em aal2.
create function contacerta.acesso() returns boolean
language sql stable security definer set search_path = '' as $$
  select (coalesce((select auth.jwt()->>'aal') = 'aal2', false)
      or not exists (select 1 from auth.mfa_factors where user_id = (select auth.uid()) and status = 'verified'))
    and exists (select 1 from contacerta.membros where user_id = (select auth.uid()));
$$;

create function contacerta.exigir() returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not contacerta.acesso() then
    raise exception 'Sem acesso ao Conta Certa.' using errcode = '42501';
  end if;
end;
$$;

-- =========================================================
-- Datas e dinheiro (tudo no fuso de São Paulo)
-- =========================================================
create function contacerta.hoje() returns date
language sql stable set search_path = '' as $$
  select (now() at time zone 'America/Sao_Paulo')::date;
$$;

create function contacerta.mes(p date) returns date
language sql immutable set search_path = '' as $$
  select make_date(extract(year from p)::int, extract(month from p)::int, 1);
$$;

create function contacerta.somar_meses(p date, n int) returns date
language sql immutable set search_path = '' as $$
  select (p + make_interval(months => n))::date;
$$;

create function contacerta.meses_entre(p_de date, p_ate date) returns int
language sql immutable set search_path = '' as $$
  select ((extract(year from p_ate) - extract(year from p_de)) * 12
        + extract(month from p_ate) - extract(month from p_de))::int;
$$;

-- Dia 31 em fevereiro vira o último dia do mês.
create function contacerta.vencimento(p_mes date, p_dia int) returns date
language sql immutable set search_path = '' as $$
  select make_date(extract(year from p_mes)::int, extract(month from p_mes)::int,
    least(p_dia, extract(day from (contacerta.mes(p_mes) + interval '1 month' - interval '1 day'))::int));
$$;

create function contacerta.brl(p numeric) returns text
language sql immutable set search_path = '' as $$
  select 'R$ ' || translate(to_char(coalesce(p, 0), 'FM999,999,990.00'), ',.', '.,');
$$;

-- =========================================================
-- Ajustes (níveis bom, médio e ruim)
-- =========================================================
-- Comprometimento = passivos ÷ renda. Investimento = ativos ÷ renda.
-- Padrão pela regra 50/30/20: até 70% de passivos sobra espaço para investir 20% com folga;
-- acima de 85% a casa não fecha o mês investindo o mínimo de 10%.
create table contacerta.ajustes (
  id boolean primary key default true check (id),
  comprometimento_bom numeric(5,2) not null default 70 check (comprometimento_bom between 1 and 100),
  comprometimento_medio numeric(5,2) not null default 85 check (comprometimento_medio between 1 and 200),
  investimento_bom numeric(5,2) not null default 20 check (investimento_bom between 1 and 100),
  investimento_medio numeric(5,2) not null default 10 check (investimento_medio between 0 and 100),
  atualizado_em timestamptz not null default now(),
  check (comprometimento_bom < comprometimento_medio),
  check (investimento_medio < investimento_bom)
);
insert into contacerta.ajustes default values;

-- =========================================================
-- Itens e lançamentos
-- =========================================================
create table contacerta.itens (
  id uuid primary key default gen_random_uuid(),
  tipo text not null check (tipo in ('conta', 'receita')),
  nome text not null check (length(trim(nome)) between 1 and 60),
  valor numeric(12,2) not null check (valor >= 0 and valor < 100000000),
  dia smallint not null check (dia between 1 and 31),
  classe text check (classe in ('ativo', 'passivo')),
  repeticao text not null check (repeticao in ('mensal', 'parcelada', 'unica')),
  parcelas smallint check (parcelas between 2 and 360),
  parcela_inicial smallint not null default 1,
  -- primeiro mês que aparece (sempre dia 1)
  inicio date not null check (extract(day from inicio) = 1),
  -- último mês que aparece; nulo = repete sem fim. Pode ficar antes do início quando a pessoa
  -- para de repetir no primeiro mês e sobra só uma parcela paga adiantada.
  fim date check (fim is null or extract(day from fim) = 1),
  criado_por uuid references auth.users (id) on delete set null,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  check ((tipo = 'conta') = (classe is not null)),
  check ((repeticao = 'parcelada') = (parcelas is not null)),
  check (parcela_inicial between 1 and coalesce(parcelas, 1)),
  check (repeticao = 'mensal' or fim is not null)
);

create table contacerta.lancamentos (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references contacerta.itens (id) on delete cascade,
  mes date not null check (extract(day from mes) = 1),
  -- nome, classe e valor ficam guardados no mês: mudar o item daqui pra frente não reescreve o histórico
  nome text not null,
  classe text check (classe in ('ativo', 'passivo')),
  valor numeric(12,2) not null check (valor >= 0),
  vencimento date not null,
  parcela smallint,
  situacao text not null default 'aberto' check (situacao in ('aberto', 'pago', 'pulado')),
  pago_em date,
  valor_pago numeric(12,2) check (valor_pago >= 0),
  pago_por uuid references auth.users (id) on delete set null,
  -- dia em que saiu o aviso de véspera (evita repetir no mesmo dia)
  avisado_em date,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  unique (item_id, mes),
  check ((situacao = 'pago') = (pago_em is not null and valor_pago is not null))
);
create index lancamentos_mes on contacerta.lancamentos (mes);
create index lancamentos_abertos_vencimento on contacerta.lancamentos (vencimento) where situacao = 'aberto';

-- Gera as linhas que faltam, de cada item, do mês de início até p_ate (ou até o fim do item).
-- Linha que já existe (paga, aberta ou pulada) não é tocada: é por isso que um mês pulado não volta.
create function contacerta.gerar(p_ate date) returns int
language sql security definer set search_path = '' as $$
  with novas as (
    insert into contacerta.lancamentos (item_id, mes, nome, classe, valor, vencimento, parcela)
    select i.id, m.mes::date, i.nome, i.classe, i.valor, contacerta.vencimento(m.mes::date, i.dia),
           case when i.repeticao = 'parcelada' then i.parcela_inicial + contacerta.meses_entre(i.inicio, m.mes::date) end
    from contacerta.itens i
    cross join lateral generate_series(i.inicio::timestamp,
      least(coalesce(i.fim, contacerta.mes(p_ate)), contacerta.mes(p_ate))::timestamp, interval '1 month') as m(mes)
    on conflict (item_id, mes) do nothing
    returning 1
  )
  select count(*)::int from novas;
$$;

-- Totais e níveis de um mês. Pago ou recebido conta pelo valor efetivo (o que foi pago de fato).
create function contacerta.resumo(p_mes date) returns jsonb
language sql stable security definer set search_path = '' as $$
  with l as (
    select i.tipo, l.classe, l.situacao, l.vencimento, coalesce(l.valor_pago, l.valor) as v
    from contacerta.lancamentos l
    join contacerta.itens i on i.id = l.item_id
    where l.mes = contacerta.mes(p_mes) and l.situacao <> 'pulado'
  ), t as (
    select
      coalesce(sum(v) filter (where tipo = 'receita'), 0) as renda,
      coalesce(sum(v) filter (where tipo = 'receita' and situacao = 'pago'), 0) as recebido,
      coalesce(sum(v) filter (where tipo = 'conta' and classe = 'ativo'), 0) as ativos,
      coalesce(sum(v) filter (where tipo = 'conta' and classe = 'passivo'), 0) as passivos,
      coalesce(sum(v) filter (where tipo = 'conta' and situacao = 'pago'), 0) as pago,
      coalesce(sum(v) filter (where tipo = 'conta' and situacao = 'aberto'), 0) as falta,
      count(*) filter (where tipo = 'conta')::int as qtd_contas,
      count(*) filter (where tipo = 'conta' and situacao = 'pago')::int as qtd_pagas,
      count(*) filter (where tipo = 'conta' and situacao = 'aberto' and vencimento < contacerta.hoje())::int as qtd_atrasadas,
      count(*) filter (where tipo = 'receita')::int as qtd_receitas
    from l
  ), p as (
    select t.*,
      case when renda > 0 then round(passivos * 100 / renda, 1) end as comp,
      case when renda > 0 then round(ativos * 100 / renda, 1) end as inv
    from t
  )
  select jsonb_build_object(
    'renda', renda, 'recebido', recebido, 'ativos', ativos, 'passivos', passivos,
    'contas', ativos + passivos, 'pago', pago, 'falta', falta, 'sobra', renda - ativos - passivos,
    'qtd_contas', qtd_contas, 'qtd_pagas', qtd_pagas, 'qtd_atrasadas', qtd_atrasadas, 'qtd_receitas', qtd_receitas,
    'comprometimento', comp, 'investimento', inv,
    'nivel_comprometimento', case when comp is null then null
      when comp <= a.comprometimento_bom then 'bom' when comp <= a.comprometimento_medio then 'medio' else 'ruim' end,
    'nivel_investimento', case when inv is null then null
      when inv >= a.investimento_bom then 'bom' when inv >= a.investimento_medio then 'medio' else 'ruim' end)
  from p cross join contacerta.ajustes a;
$$;

create function contacerta.ajustes_json() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('comprometimento_bom', comprometimento_bom, 'comprometimento_medio', comprometimento_medio,
    'investimento_bom', investimento_bom, 'investimento_medio', investimento_medio)
  from contacerta.ajustes;
$$;

-- Validação com mensagem que a Fabioli entende (em vez do nome da constraint).
create function contacerta.validar(p_nome text, p_valor numeric, p_dia int) returns void
language plpgsql immutable set search_path = '' as $$
begin
  if p_nome is null or length(trim(p_nome)) = 0 then raise exception 'Dê um nome para a conta.' using errcode = '22023'; end if;
  if length(trim(p_nome)) > 60 then raise exception 'Nome muito longo (até 60 letras).' using errcode = '22023'; end if;
  if p_valor is null or p_valor < 0 or p_valor >= 100000000 then raise exception 'Valor inválido.' using errcode = '22023'; end if;
  if p_dia is null or p_dia not between 1 and 31 then raise exception 'O dia do vencimento vai de 1 a 31.' using errcode = '22023'; end if;
end;
$$;

-- =========================================================
-- Funções da tela (membro logado)
-- =========================================================
create function public.contacerta_eu() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform contacerta.exigir();
  return jsonb_build_object(
    'nome', (select nome from contacerta.membros where user_id = auth.uid()),
    'hoje', contacerta.hoje());
end;
$$;

create function public.contacerta_mes(p_mes date) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_mes date := contacerta.mes(coalesce(p_mes, contacerta.hoje()));
  v_hoje date := contacerta.hoje();
begin
  perform contacerta.exigir();
  -- Gera até o mês aberto (no máximo 2 anos à frente).
  perform contacerta.gerar(least(v_mes, contacerta.somar_meses(contacerta.mes(v_hoje), 24)));
  return jsonb_build_object(
    'mes', v_mes,
    'hoje', v_hoje,
    'resumo', contacerta.resumo(v_mes),
    'ajustes', contacerta.ajustes_json(),
    'tem_anterior', exists (select 1 from contacerta.lancamentos where mes < v_mes),
    'lancamentos', coalesce((
      select jsonb_agg(jsonb_build_object(
          'id', l.id, 'item_id', i.id, 'tipo', i.tipo, 'nome', l.nome, 'classe', l.classe,
          'valor', l.valor, 'valor_pago', l.valor_pago, 'efetivo', coalesce(l.valor_pago, l.valor),
          'vencimento', l.vencimento, 'dia', i.dia, 'parcela', l.parcela, 'parcelas', i.parcelas,
          'repeticao', i.repeticao, 'fim', i.fim, 'situacao', l.situacao,
          'estado', case
            when l.situacao = 'pago' then 'pago'
            when l.situacao = 'pulado' then 'pulado'
            when l.vencimento < v_hoje then 'atrasado'
            when l.vencimento = v_hoje then 'hoje'
            when l.vencimento = v_hoje + 1 then 'amanha'
            else 'aberto' end,
          'pago_em', l.pago_em, 'pago_por', m.nome)
        order by l.vencimento, lower(l.nome), l.id)
      from contacerta.lancamentos l
      join contacerta.itens i on i.id = l.item_id
      left join contacerta.membros m on m.user_id = l.pago_por
      where l.mes = v_mes), '[]'::jsonb));
end;
$$;

-- Meses até o atual (no máximo 24), do mais novo para o mais velho.
create function public.contacerta_historico() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_atual date := contacerta.mes(contacerta.hoje());
begin
  perform contacerta.exigir();
  perform contacerta.gerar(v_atual);
  return jsonb_build_object(
    'ajustes', contacerta.ajustes_json(),
    'meses', coalesce((
      select jsonb_agg(jsonb_build_object('mes', m.mes) || contacerta.resumo(m.mes) order by m.mes desc)
      from (select distinct mes from contacerta.lancamentos
            where mes <= v_atual and mes > contacerta.somar_meses(v_atual, -24)) m), '[]'::jsonb));
end;
$$;

-- Nova conta ou receita a partir do mês aberto na tela. Devolve o lançamento desse mês.
-- p: tipo, nome, valor, dia, classe, repeticao (mensal|parcelada|unica), parcelas, parcela_atual, mes
create function public.contacerta_criar(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_tipo text := coalesce(p->>'tipo', 'conta');
  v_rep text := coalesce(p->>'repeticao', 'mensal');
  v_mes date := contacerta.mes(coalesce((p->>'mes')::date, contacerta.hoje()));
  v_nome text := trim(p->>'nome');
  v_valor numeric := (p->>'valor')::numeric;
  v_dia int := (p->>'dia')::int;
  v_parcelas int;
  v_atual int := 1;
  v_fim date;
  v_item uuid;
  v_lanc uuid;
begin
  perform contacerta.exigir();
  perform contacerta.validar(v_nome, v_valor, v_dia);
  if v_tipo not in ('conta', 'receita') then raise exception 'Tipo inválido.' using errcode = '22023'; end if;
  if v_rep not in ('mensal', 'parcelada', 'unica') then raise exception 'Repetição inválida.' using errcode = '22023'; end if;
  if v_tipo = 'conta' and coalesce(nullif(p->>'classe', ''), 'passivo') not in ('ativo', 'passivo') then
    raise exception 'Classificação inválida.' using errcode = '22023';
  end if;
  if v_rep = 'parcelada' then
    v_parcelas := (p->>'parcelas')::int;
    v_atual := coalesce((p->>'parcela_atual')::int, 1);
    if v_parcelas is null or v_parcelas not between 2 and 360 then
      raise exception 'Parcelado precisa de 2 a 360 parcelas.' using errcode = '22023';
    end if;
    if v_atual not between 1 and v_parcelas then
      raise exception 'A parcela deste mês vai de 1 a %.', v_parcelas using errcode = '22023';
    end if;
  end if;
  v_fim := case v_rep when 'unica' then v_mes when 'parcelada' then contacerta.somar_meses(v_mes, v_parcelas - v_atual) end;

  insert into contacerta.itens (tipo, nome, valor, dia, classe, repeticao, parcelas, parcela_inicial, inicio, fim, criado_por)
  values (v_tipo, v_nome, v_valor, v_dia,
          case when v_tipo = 'conta' then coalesce(nullif(p->>'classe', ''), 'passivo') end,
          v_rep, v_parcelas, v_atual, v_mes, v_fim, auth.uid())
  returning id into v_item;

  perform contacerta.gerar(greatest(v_mes, contacerta.mes(contacerta.hoje())));
  select id into v_lanc from contacerta.lancamentos where item_id = v_item and mes = v_mes;
  return v_lanc;
end;
$$;

-- Edita a partir de um lançamento. p_escopo: 'este' (só este mês) ou 'proximos' (este e os seguintes;
-- os meses anteriores ficam como estavam). p: nome, valor, dia, classe.
create function public.contacerta_editar(p_id uuid, p jsonb, p_escopo text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  l contacerta.lancamentos;
  i contacerta.itens;
  v_nome text;
  v_valor numeric;
  v_dia int;
  v_classe text;
begin
  perform contacerta.exigir();
  select * into l from contacerta.lancamentos where id = p_id for update;
  if not found then raise exception 'Lançamento não encontrado.' using errcode = 'P0002'; end if;
  select * into i from contacerta.itens where id = l.item_id for update;

  v_nome := coalesce(nullif(trim(p->>'nome'), ''), l.nome);
  v_valor := coalesce((p->>'valor')::numeric, l.valor);
  v_dia := coalesce((p->>'dia')::int, i.dia);
  v_classe := case when i.tipo = 'conta' then coalesce(nullif(p->>'classe', ''), l.classe) end;
  perform contacerta.validar(v_nome, v_valor, v_dia);
  if v_classe is not null and v_classe not in ('ativo', 'passivo') then
    raise exception 'Classificação inválida.' using errcode = '22023';
  end if;

  if p_escopo = 'este' or i.repeticao = 'unica' then
    update contacerta.lancamentos
    set nome = v_nome, valor = v_valor, classe = v_classe, vencimento = contacerta.vencimento(l.mes, v_dia), atualizado_em = now()
    where id = p_id;
    if i.repeticao = 'unica' then
      update contacerta.itens set nome = v_nome, valor = v_valor, dia = v_dia, classe = v_classe, atualizado_em = now()
      where id = i.id;
    end if;
  elsif p_escopo = 'proximos' then
    update contacerta.itens set nome = v_nome, valor = v_valor, dia = v_dia, classe = v_classe, atualizado_em = now()
    where id = i.id;
    -- Linha paga também recebe o novo nome/valor previsto, mas o que conta nela é o valor pago.
    update contacerta.lancamentos
    set nome = v_nome, valor = v_valor, classe = v_classe, vencimento = contacerta.vencimento(mes, v_dia), atualizado_em = now()
    where item_id = i.id and mes >= l.mes;
  else
    raise exception 'Escolha se vale só para este mês ou para os próximos.' using errcode = '22023';
  end if;
end;
$$;

-- Dá baixa (ou corrige data/valor de quem já está pago). Sem data, vale hoje; sem valor, o previsto.
create function public.contacerta_baixar(p_id uuid, p_pago_em date default null, p_valor numeric default null) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_mes date;
begin
  perform contacerta.exigir();
  if p_valor is not null and (p_valor < 0 or p_valor >= 100000000) then
    raise exception 'Valor inválido.' using errcode = '22023';
  end if;
  update contacerta.lancamentos
  set situacao = 'pago', pago_em = coalesce(p_pago_em, contacerta.hoje()), valor_pago = coalesce(p_valor, valor),
      pago_por = auth.uid(), atualizado_em = now()
  where id = p_id
  returning mes into v_mes;
  if not found then raise exception 'Lançamento não encontrado.' using errcode = 'P0002'; end if;
  -- O mês seguinte já fica pronto (é o que ela vai olhar depois de pagar).
  perform contacerta.gerar(contacerta.somar_meses(v_mes, 1));
end;
$$;

-- Desfaz a baixa ou devolve um mês pulado para a lista.
create function public.contacerta_desfazer(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform contacerta.exigir();
  update contacerta.lancamentos
  set situacao = 'aberto', pago_em = null, valor_pago = null, pago_por = null, atualizado_em = now()
  where id = p_id;
  if not found then raise exception 'Lançamento não encontrado.' using errcode = 'P0002'; end if;
end;
$$;

-- p_escopo 'este': tira só este mês (o item continua nos próximos). Conta de uma vez só é apagada.
-- p_escopo 'proximos': para de repetir a partir deste mês. Se este já foi pago, ele fica e para depois dele.
-- O que já foi pago nunca é apagado: é o histórico.
create function public.contacerta_excluir(p_id uuid, p_escopo text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  l contacerta.lancamentos;
  i contacerta.itens;
  v_fim date;
begin
  perform contacerta.exigir();
  select * into l from contacerta.lancamentos where id = p_id for update;
  if not found then raise exception 'Lançamento não encontrado.' using errcode = 'P0002'; end if;
  select * into i from contacerta.itens where id = l.item_id for update;

  if p_escopo = 'este' then
    if l.situacao = 'pago' then
      raise exception 'Essa já está paga. Desfaça a baixa antes de excluir.' using errcode = '22023';
    end if;
    if i.repeticao = 'unica' then
      delete from contacerta.itens where id = i.id;
    else
      update contacerta.lancamentos set situacao = 'pulado', atualizado_em = now() where id = p_id;
    end if;
  elsif p_escopo = 'proximos' then
    v_fim := case when l.situacao = 'pago' then l.mes else contacerta.somar_meses(l.mes, -1) end;
    delete from contacerta.lancamentos where item_id = i.id and mes > v_fim and situacao <> 'pago';
    if not exists (select 1 from contacerta.lancamentos where item_id = i.id) then
      delete from contacerta.itens where id = i.id;
    else
      update contacerta.itens set fim = v_fim, atualizado_em = now() where id = i.id;
    end if;
  else
    raise exception 'Escolha se exclui só este mês ou daqui pra frente.' using errcode = '22023';
  end if;
end;
$$;

create function public.contacerta_salvar_ajustes(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  a contacerta.ajustes;
begin
  perform contacerta.exigir();
  select * into a from contacerta.ajustes;
  a.comprometimento_bom := coalesce((p->>'comprometimento_bom')::numeric, a.comprometimento_bom);
  a.comprometimento_medio := coalesce((p->>'comprometimento_medio')::numeric, a.comprometimento_medio);
  a.investimento_bom := coalesce((p->>'investimento_bom')::numeric, a.investimento_bom);
  a.investimento_medio := coalesce((p->>'investimento_medio')::numeric, a.investimento_medio);
  if a.comprometimento_bom >= a.comprometimento_medio then
    raise exception 'No comprometimento, o limite do bom precisa ser menor que o do médio.' using errcode = '22023';
  end if;
  if a.investimento_medio >= a.investimento_bom then
    raise exception 'No investimento, o mínimo do médio precisa ser menor que o do bom.' using errcode = '22023';
  end if;
  if a.comprometimento_bom < 1 or a.comprometimento_medio > 200 or a.investimento_medio < 0 or a.investimento_bom > 100 then
    raise exception 'Percentual fora da faixa.' using errcode = '22023';
  end if;
  update contacerta.ajustes
  set comprometimento_bom = a.comprometimento_bom, comprometimento_medio = a.comprometimento_medio,
      investimento_bom = a.investimento_bom, investimento_medio = a.investimento_medio, atualizado_em = now();
  return contacerta.ajustes_json();
end;
$$;

-- Tudo, para o backup em planilha.
create function public.contacerta_exportar() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform contacerta.exigir();
  return coalesce((
    select jsonb_agg(jsonb_build_object(
        'mes', to_char(l.mes, 'YYYY-MM'), 'tipo', i.tipo, 'nome', l.nome, 'classe', l.classe,
        'repeticao', i.repeticao, 'parcela', case when l.parcela is not null then l.parcela || '/' || i.parcelas end,
        'vencimento', l.vencimento, 'valor', l.valor, 'situacao', l.situacao,
        'pago_em', l.pago_em, 'valor_pago', l.valor_pago, 'pago_por', m.nome)
      order by l.mes, i.tipo, l.vencimento, lower(l.nome))
    from contacerta.lancamentos l
    join contacerta.itens i on i.id = l.item_id
    left join contacerta.membros m on m.user_id = l.pago_por), '[]'::jsonb);
end;
$$;

-- =========================================================
-- Avisos no celular
-- =========================================================
create table contacerta.push_inscricoes (
  endpoint text primary key check (
    endpoint ~ '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|[a-z0-9-]+\.notify\.windows\.com|[a-z0-9-]+\.push\.apple\.com)/'
    and length(endpoint) <= 4096),
  user_id uuid not null references contacerta.membros (user_id) on delete cascade,
  p256dh text not null check (length(p256dh) <= 200),
  auth text not null check (length(auth) <= 100),
  -- renovado a cada abertura do app: inscrição velha do iPhone pode ser aceita pela Apple e não entregar
  criado_em timestamptz not null default now()
);

create function public.contacerta_salvar_push(p_endpoint text, p_p256dh text, p_auth text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform contacerta.exigir();
  insert into contacerta.push_inscricoes (endpoint, user_id, p256dh, auth)
  values (p_endpoint, auth.uid(), p_p256dh, p_auth)
  on conflict (endpoint) do update
    set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, criado_em = now();
end;
$$;

create function public.contacerta_remover_push(p_endpoint text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform contacerta.exigir();
  delete from contacerta.push_inscricoes where endpoint = p_endpoint and user_id = auth.uid();
end;
$$;

-- A chave pública não é segredo, mas fica no Vault junto com a privada para nunca descasar.
create function public.contacerta_vapid_publica() returns text
language plpgsql stable security definer set search_path = '' as $$
begin
  perform contacerta.exigir();
  return (select decrypted_secret from vault.decrypted_secrets where name = 'contacerta_vapid_publica');
end;
$$;

-- Do servidor (Edge Function com service_role)
create function public.contacerta_ler_segredo(p_nome text) returns text
language sql stable security definer set search_path = '' as $$
  select decrypted_secret from vault.decrypted_secrets where name = 'contacerta_' || p_nome;
$$;

-- Grava só se ainda não existe (a função gera o par VAPID na primeira vez, sem a chave passar por ninguém).
create function public.contacerta_gravar_segredo(p_nome text, p_valor text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if p_nome not in ('vapid_publica', 'vapid_privada') then raise exception 'Segredo não permitido.'; end if;
  if exists (select 1 from vault.decrypted_secrets where name = 'contacerta_' || p_nome) then return false; end if;
  perform vault.create_secret(p_valor, 'contacerta_' || p_nome, 'Conta Certa: chave do push');
  return true;
end;
$$;

create function public.contacerta_inscricoes(p_user uuid default null) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('endpoint', endpoint, 'p256dh', p256dh, 'auth', auth)), '[]'::jsonb)
  from contacerta.push_inscricoes where p_user is null or user_id = p_user;
$$;

create function public.contacerta_apagar_push(p_endpoint text) returns void
language sql security definer set search_path = '' as $$
  delete from contacerta.push_inscricoes where endpoint = p_endpoint;
$$;

-- Contas abertas que vencem amanhã e ainda não foram avisadas hoje. Marca como avisadas e devolve
-- um aviso só, para todos os aparelhos (um push por dia, não um por conta). Nulo quando não há nada.
create function public.contacerta_reservar_avisos() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_hoje date := contacerta.hoje();
  v_amanha date := contacerta.hoje() + 1;
  v_lista jsonb;
  v_n int;
  v_total numeric;
  v_titulo text;
  v_corpo text;
  v_nomes text[];
begin
  perform contacerta.gerar(contacerta.mes(v_amanha));
  with alvo as (
    select l.id from contacerta.lancamentos l
    join contacerta.itens i on i.id = l.item_id
    where i.tipo = 'conta' and l.situacao = 'aberto' and l.vencimento = v_amanha
      and l.avisado_em is distinct from v_hoje
    for update of l skip locked
  ), marcados as (
    update contacerta.lancamentos l set avisado_em = v_hoje
    from alvo where l.id = alvo.id
    returning l.id, l.nome, l.valor
  )
  select jsonb_agg(jsonb_build_object('id', id, 'nome', nome, 'valor', valor) order by valor desc, lower(nome))
  into v_lista from marcados;

  if v_lista is null then return null; end if;

  v_n := jsonb_array_length(v_lista);
  select sum((x->>'valor')::numeric), array_agg((x->>'nome') || ' (' || contacerta.brl((x->>'valor')::numeric) || ')' order by o)
  into v_total, v_nomes
  from jsonb_array_elements(v_lista) with ordinality as e(x, o);

  if v_n = 1 then
    v_titulo := 'Amanhã vence ' || (v_lista->0->>'nome');
    v_corpo := contacerta.brl(v_total) || ', dia ' || to_char(v_amanha, 'DD/MM') || '. Quando pagar, dê baixa no app.';
  else
    v_titulo := 'Amanhã vencem ' || v_n || ' contas';
    v_corpo := case
      when v_n <= 3 then array_to_string(v_nomes[1:v_n - 1], ', ') || ' e ' || v_nomes[v_n]
      else array_to_string(v_nomes[1:2], ', ') || ' e mais ' || (v_n - 2)
    end || '. Total ' || contacerta.brl(v_total) || '.';
  end if;

  return jsonb_build_object(
    'ids', (select jsonb_agg(x->'id') from jsonb_array_elements(v_lista) x),
    'titulo', v_titulo,
    'corpo', v_corpo,
    'url', '/#/mes/' || to_char(v_amanha, 'YYYY-MM'),
    'inscricoes', public.contacerta_inscricoes(null));
end;
$$;

-- Se nenhum aparelho recebeu, libera para a rodada seguinte tentar de novo.
create function public.contacerta_desmarcar_avisos(p_ids uuid[]) returns void
language sql security definer set search_path = '' as $$
  update contacerta.lancamentos set avisado_em = null where id = any (p_ids) and avisado_em = contacerta.hoje();
$$;

-- =========================================================
-- Permissões
-- =========================================================
alter table contacerta.membros enable row level security;
alter table contacerta.ajustes enable row level security;
alter table contacerta.itens enable row level security;
alter table contacerta.lancamentos enable row level security;
alter table contacerta.push_inscricoes enable row level security;

revoke all on all tables in schema contacerta from public, anon, authenticated;
revoke all on all functions in schema contacerta from public, anon, authenticated;

-- O Supabase dá EXECUTE a anon e authenticated em toda função nova de public: tirar antes de liberar.
revoke all on function
  public.contacerta_eu(), public.contacerta_mes(date), public.contacerta_historico(), public.contacerta_criar(jsonb),
  public.contacerta_editar(uuid, jsonb, text), public.contacerta_baixar(uuid, date, numeric), public.contacerta_desfazer(uuid),
  public.contacerta_excluir(uuid, text), public.contacerta_salvar_ajustes(jsonb), public.contacerta_exportar(),
  public.contacerta_salvar_push(text, text, text), public.contacerta_remover_push(text), public.contacerta_vapid_publica(),
  public.contacerta_ler_segredo(text), public.contacerta_gravar_segredo(text, text), public.contacerta_inscricoes(uuid),
  public.contacerta_apagar_push(text), public.contacerta_reservar_avisos(), public.contacerta_desmarcar_avisos(uuid[])
from public, anon, authenticated;

grant execute on function
  public.contacerta_eu(), public.contacerta_mes(date), public.contacerta_historico(), public.contacerta_criar(jsonb),
  public.contacerta_editar(uuid, jsonb, text), public.contacerta_baixar(uuid, date, numeric), public.contacerta_desfazer(uuid),
  public.contacerta_excluir(uuid, text), public.contacerta_salvar_ajustes(jsonb), public.contacerta_exportar(),
  public.contacerta_salvar_push(text, text, text), public.contacerta_remover_push(text), public.contacerta_vapid_publica()
to authenticated;

grant execute on function
  public.contacerta_ler_segredo(text), public.contacerta_gravar_segredo(text, text), public.contacerta_inscricoes(uuid),
  public.contacerta_apagar_push(text), public.contacerta_reservar_avisos(), public.contacerta_desmarcar_avisos(uuid[])
to service_role;
