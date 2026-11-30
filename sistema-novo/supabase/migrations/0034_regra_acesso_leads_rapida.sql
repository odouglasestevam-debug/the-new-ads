-- 0034: regra de leitura de leads, origens e anotações rápida (30/11/2026)
--
-- Motivo: com 3 mil leads na Agari, a regra antiga chamava privado.pode_ver_lead() (e
-- pode_ver_lead_id() nas origens e anotações) linha a linha. Cada chamada faz várias
-- consultas (empresa ativa, 2FA, agência, papel). Medido em 30/11: 3,2 s por página de
-- 1.000 leads e 1,9 s na contagem da sincronização de 25 s.
--
-- Agora as empresas visíveis são calculadas uma vez por consulta (subconsulta com
-- `in (select ...)`) e cada linha só confere se a empresa está na lista. Mesmo resultado
-- da regra antiga, conferido lead por lead para dona, vendedora, agência e usuário sem
-- empresa (mesmo md5 dos ids visíveis antes e depois): 4.962 ms para 24 ms (dona) e
-- 6.286 ms para 15 ms (vendedora).
--
-- Equivalência:
--   pode_ver_lead(empresa, resp) = empresa ativa e sessão ok e (agência ou papel dono,
--   gestor ou leitura ou (papel vendedor e resp = usuário)).
--   Origens e anotações têm chave (lead_id, empresa_id) -> leads(id, empresa_id), então
--   a empresa delas é sempre a do lead.
-- pode_ver_lead e pode_ver_lead_id continuam existindo: conversas, mensagens e
-- lead_etapas_log ainda usam (mesmo problema quando o volume de conversas crescer).

create or replace function privado.empresas_lead_total() returns setof uuid
language sql stable security definer set search_path = '' as $$
  -- empresas ativas em que o usuário vê todos os leads: agência, dono, gestor, leitura
  select e.id from public.empresas e
  where e.ativo and privado.crm_sessao_ok() and (
    exists (select 1 from public.agencia_admins a where a.user_id = auth.uid())
    or exists (select 1 from public.membros m
               where m.empresa_id = e.id and m.user_id = auth.uid() and m.papel in ('dono', 'gestor', 'leitura')))
$$;

create or replace function privado.empresas_lead_vendedor() returns setof uuid
language sql stable security definer set search_path = '' as $$
  -- empresas ativas em que o usuário é vendedor: vê só os leads em que é responsável
  select m.empresa_id from public.membros m join public.empresas e on e.id = m.empresa_id
  where e.ativo and m.user_id = auth.uid() and m.papel = 'vendedor' and privado.crm_sessao_ok()
$$;

revoke all on function privado.empresas_lead_total() from public;
revoke all on function privado.empresas_lead_vendedor() from public;
grant execute on function privado.empresas_lead_total() to authenticated;
grant execute on function privado.empresas_lead_vendedor() to authenticated;

alter policy leads_ver on public.leads using (
  empresa_id in (select privado.empresas_lead_total())
  or (responsavel_id = (select auth.uid()) and empresa_id in (select privado.empresas_lead_vendedor()))
);

alter policy lead_origens_ver on public.lead_origens using (
  empresa_id in (select privado.empresas_lead_total())
  or (empresa_id in (select privado.empresas_lead_vendedor())
      and lead_id in (select l.id from public.leads l where l.responsavel_id = (select auth.uid())))
);

alter policy lead_notas_ver on public.lead_notas using (
  empresa_id in (select privado.empresas_lead_total())
  or (empresa_id in (select privado.empresas_lead_vendedor())
      and lead_id in (select l.id from public.leads l where l.responsavel_id = (select auth.uid())))
);
