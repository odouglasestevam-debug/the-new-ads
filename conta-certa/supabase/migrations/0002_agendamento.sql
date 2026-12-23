-- Aviso de véspera do Conta Certa (separado da 0001 porque pg_cron, pg_net e o Vault só existem no Supabase).
-- O segredo do cron nasce aqui dentro, aleatório, e nunca sai do banco.
-- Horários em UTC (São Paulo = UTC-3, sem horário de verão).

create extension if not exists pg_cron;
create extension if not exists pg_net;

select vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'contacerta_cron', 'Conta Certa: segredo do pg_cron');

create function contacerta.chamar_avisos() returns void
language sql security definer set search_path = '' as $$
  select net.http_post(
    url := 'https://xrvjlhseyqfgyvwwlwwb.supabase.co/functions/v1/conta-certa',
    headers := jsonb_build_object('Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'contacerta_cron')),
    body := jsonb_build_object('tarefa', 'avisos'),
    timeout_milliseconds := 60000
  );
$$;
revoke all on function contacerta.chamar_avisos() from public, anon, authenticated;

-- 9h: aviso das contas que vencem amanhã. 19h: pega o que foi lançado depois das 9h com vencimento
-- amanhã e repete o que não chegou em nenhum aparelho. Conta já avisada no dia não é avisada de novo.
select cron.schedule('contacerta-avisos', '0 12,22 * * *', $cron$
  select contacerta.chamar_avisos() where exists (select 1 from contacerta.push_inscricoes);
$cron$);
