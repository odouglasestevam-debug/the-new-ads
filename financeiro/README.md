# Financeiro | The New Ads

Central de recebimentos em `financeiro.thenewads.com.br`. Só o Douglas acessa (mesma conta do gestor de tarefas).
O dinheiro continua entrando pelo Asaas; o app lê de lá, avisa no celular quem pagou e, depois da virada,
manda a cobrança pelo WhatsApp de um número próprio (NeoGo), no lugar do WhatsApp pago do Asaas.

Tubarão Ads fica de fora: os clientes de lá não cobram por esta conta do Asaas.

## Peças

| Peça | Onde |
|---|---|
| Tela (PWA) | `site/public`, Worker `tna-financeiro` na Cloudflare, domínio próprio |
| Banco | Supabase `xrvjlhseyqfgyvwwlwwb` (mesmo do gestor e do CRM), schema `financeiro`, views `public.financeiro_*` |
| Servidor | Edge Function `financeiro` (`supabase/functions/financeiro`), sem verify_jwt: cada porta se autentica |
| Agendamentos | pg_cron (`supabase/migrations/0002_agendamentos.sql`) |
| Envio do WhatsApp | direto na API do NeoGo (`POST https://api.neoai.systems/send/text`, header `apikey`). O fluxo `n8n/financeiro-envia-whatsapp.json` ficou sem uso em 14/12/2026 |
| Scripts | `scripts/webhook-asaas.py`, `scripts/notificacoes-asaas.py`, `scripts/gerar-icones.mjs`, `scripts/preparar-funcao.mjs` |

### Como o dado anda

1. **Webhook do Asaas** (`/functions/v1/financeiro/asaas`, header `asaas-access-token`): cada evento de cobrança ou assinatura é gravado e deduplicado. Pagamento novo vira aviso no celular na hora.
2. **Conferência** às 6h, 12h e 18h: lê clientes, assinaturas e cobranças (13 meses pra trás, 70 dias pra frente). É a rede de segurança do webhook. O que sumiu da lista do Asaas é marcado como excluído.
3. **Cobrança** de hora em hora das 9h às 18h: o banco (`financeiro_envios_de_hoje`) decide quem recebe o quê; antes de cada envio a função confere a cobrança no Asaas (quem acabou de pagar não é cobrado). Teto de 12 envios por rodada, pausa de 2 a 4 s entre clientes. Falha tenta de novo até 3 vezes no dia e depois vira aviso.
4. **Dia 1, 8h:** aviso com o previsto do mês.

### Regras de cobrança (editáveis na tela Cobrança)

- 10 dias antes: fatura com link (e Pix copia e cola numa mensagem separada, menos no cartão).
- No vencimento: lembrete.
- Em atraso: uma mensagem por dia até pagar.
- Aviso no celular do Douglas quando o atraso chega a 10 dias.
- Cliente pausado no app não recebe nada. Linha de texto com variável vazia some da mensagem.
- **Modo teste** (padrão): nada sai pelo WhatsApp, o app registra como "simulada" o que mandaria.
- Na virada, quem já estava dentro da janela dos 10 dias não recebe a primeira mensagem de novo (o Asaas já mandou).

### Segredos (Vault, nome `financeiro_<x>`; nunca em arquivo)

`asaas_token` (chave de API do Asaas), `webhook_token` (o mesmo cadastrado no webhook do Asaas), `cron`,
`vapid_publica`, `vapid_privada` (par próprio do Financeiro, não reaproveitar o do gestor),
`whatsapp_url` (`https://api.neoai.systems/send/text`) e `whatsapp_token` (token da instância NeoGo que vai cobrar).

## Testes

```
cd financeiro
npm install
npm test            # banco (PGlite) e montagem da mensagem
npm run test:ui     # telas com Supabase simulado e dados inventados, capturas em tests/artifacts
npx deno@2.9.5 check --no-config --node-modules-dir=none supabase/functions/financeiro/index.ts
```

## Estado

No ar em **modo teste** desde 15/12/2026: banco, função, webhook do Asaas, agendamentos e tela publicados; primeira leitura com 25 clientes, 15 assinaturas e 146 cobranças. Nada sai para cliente: `cobranca_ativa` está desligada e `whatsapp_url`/`whatsapp_token` ainda não existem no Vault. As notificações do Asaas continuam ligadas até a virada.

Decidido em 15/12/2026: a cobrança sai de um chip novo, só do financeiro, e a virada vale para as faturas de janeiro (fazer até 30/12, porque o aviso de 10 dias antes das faturas de 10/01 sai em 31/12).

Os segredos foram para o Vault por uma função de uso único (senha aleatória, só o hash no SQL, apagada em seguida), para a chave do Asaas não passar por comando nem conversa. Repetir esse caminho ao gravar os do WhatsApp.

## Publicação (pede o ok do Douglas a cada passo)

1. `apply_migration` da `0001_estrutura.sql`.
2. Gerar o par VAPID, o `cron` e o `webhook_token` e gravar no Vault (`vault.create_secret`).
3. `node scripts/preparar-funcao.mjs` e publicar a Edge Function `financeiro` com `verify_jwt: false`.
4. Tela: `npx wrangler deploy` dentro de `site/`, com o `.env` da raiz carregado. Ao mudar um arquivo, subir o `?v=` no `index.html`.
5. Com a chave do Asaas: gravar `asaas_token`, rodar `webhook-asaas.py --criar`, disparar a primeira conferência com `{"tarefa":"sincronizar","inicial":true}` (não gera aviso de pagamento antigo) e aplicar a `0002_agendamentos.sql`.

## Virada (depois que o último cliente do ciclo pagar)

1. Número de cobrança conectado no NeoGo. Gravar `whatsapp_url` e `whatsapp_token` e testar com o próprio celular.
2. Só se for número novo: avisar os clientes, pelo número que eles já conhecem, que a cobrança passa a vir do número novo (cobrança com Pix vinda de número desconhecido parece golpe).
3. `python -I financeiro/scripts/notificacoes-asaas.py` (prévia) e depois `--desligar`. Desliga WhatsApp, SMS e e-mail, inclusive os avisos para o Douglas: o Asaas cobra R$ 0,99 por cobrança recebida se sobrar qualquer e-mail ou SMS ligado. O backup fica em `dados/`. Cliente novo no Asaas nasce com as notificações ligadas: criar com `notificationDisabled: true` ou rodar o script de novo.
4. No app, Cobrança > Ligar cobrança.

**Desfazer:** Cobrança > Voltar ao modo teste e `notificacoes-asaas.py --religar dados/asaas-notificacoes-backup-<data>.json`.
