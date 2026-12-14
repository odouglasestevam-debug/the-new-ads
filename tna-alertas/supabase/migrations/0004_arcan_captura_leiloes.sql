-- TNA Alertas passa a vigiar a captura dos leilões de WhatsApp da Arcan (14/12/2026).
-- A página responde 200 quando os grupos estão sendo lidos e 503 quando não. Quem decide é public.saude_captura no banco da Arcan.
insert into public.sites_monitorados (slug, nome, url, origem) values
  ('arcan', 'Arcan: leitura dos leilões',            'https://flow-hook.neoai.systems/webhook/16d0fc8a-e1b5-4979-9cb4-65148bff8c54?ver=captura', 'fixo'),
  ('arcan', 'Arcan: um dos números dos leilões',     'https://flow-hook.neoai.systems/webhook/16d0fc8a-e1b5-4979-9cb4-65148bff8c54?ver=numeros', 'fixo')
on conflict (url) do update set nome = excluded.nome, ativo = true;
