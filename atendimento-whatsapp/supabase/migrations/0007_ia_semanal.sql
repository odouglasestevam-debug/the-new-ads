-- 0007: leitura da IA passa de diária para semanal (30/11/2026, pedido do Douglas pra economizar tokens).
-- Domingo 23:00 de Brasília (segunda 02:00 UTC): as lojas fecham às 20h no domingo, então o lote
-- pega a semana inteira (segunda a domingo). O lote da OpenAI volta em até 24h, o coletar (a cada 30 min)
-- grava o resultado e o fechar_semanas de terça 08:00 congela a semana já com a leitura da IA.
-- Transcrição de áudio e descrição de foto continuam a cada 5 min: o custo é por mídia, igual em
-- qualquer frequência, e o link da mídia no WhatsApp expira com o tempo.
-- Já aplicado direto no banco em 30/11/2026 com cron.alter_job.
select cron.alter_job(
  job_id := (select jobid from cron.job where jobname = 'atendimento-ia-enviar'),
  schedule := '0 2 * * 1');
