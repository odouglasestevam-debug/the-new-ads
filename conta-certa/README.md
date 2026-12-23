# Conta Certa

Contas a pagar e receitas da casa (Fabioli e Douglas), no lugar da planilha "Contas a Pagar" do Drive.
App instalável no iPhone, com identidade própria (nada da The New Ads), em **https://contacerta-casa.pages.dev**.

## O que faz

- **Mês:** contas e receitas do mês, baixa em um toque (carimbo PAGO, com "Desfazer"), atrasadas, vencem hoje/amanhã, a pagar, pagas.
- **Repete sozinho:** conta "todo mês" volta no mês seguinte até alguém excluir. Parcelada anda a parcela (2/5, 3/5...) e some depois da última. "Só uma vez" não volta.
- **Excluir:** "tirar só deste mês" (o mês fica como "fora deste mês", dá para voltar) ou "daqui em diante" (para de repetir). O que já foi pago nunca é apagado.
- **Editar:** "só este mês" ou "este e os próximos"; os meses anteriores ficam como estavam (nome, valor e classificação são guardados em cada mês).
- **Ativo x passivo:** cada conta é ativo (guardar, investir, previdência) ou passivo (o resto). Receita não tem classificação.
- **Níveis:** comprometimento = passivos ÷ renda; investimento = ativos ÷ renda. Padrão pela regra 50/30/20:
  comprometimento bom até 70%, médio até 85%, ruim acima; investimento bom a partir de 20%, médio a partir de 10%, ruim abaixo. Editável em Ajustes.
- **Aviso de véspera:** push às 9h com as contas abertas que vencem no dia seguinte (um aviso só por dia, todas juntas); às 19h pega o que foi lançado depois das 9h e repete o que não chegou em nenhum aparelho.
- **Histórico:** cada mês com renda, contas, sobra e os dois níveis; média dos meses.
- **Cópia de segurança:** Ajustes > Baixar planilha (CSV com tudo).

## Peças

| Peça | Onde |
|---|---|
| Tela (PWA) | `site/`, Cloudflare Pages, projeto `contacerta-casa` |
| Banco | Supabase `xrvjlhseyqfgyvwwlwwb` (o mesmo do gestor e do financeiro), schema próprio `contacerta`, sem acesso direto às tabelas: a tela só chama as funções `public.contacerta_*` |
| Quem entra | tabela `contacerta.membros` (Douglas e Fabioli, pelos logins que já existem no projeto) |
| Aviso | Edge Function `conta-certa` (`supabase/functions/conta-certa`, sem verify_jwt: cada porta se autentica) + pg_cron `contacerta-avisos` (12h e 22h UTC) |
| Segredos | Vault: `contacerta_cron` (nasce aleatório na migração 0002), `contacerta_vapid_publica` e `contacerta_vapid_privada` (a função gera o par na primeira vez que alguém liga os avisos). Nenhum passa por arquivo ou conversa |

## Testes

```
cd conta-certa
npm install
npm test             # banco (PGlite): acesso, repetição, parcelas, pular, parar, níveis, aviso de véspera
npm run test:ui      # telas no tamanho do iPhone com o banco de verdade por trás, capturas em tests/artifacts
npm run icones       # regera os PNGs a partir de site/icone.svg (PNG não vai para o Git)
npx deno@2.9.5 check --no-config --node-modules-dir=none supabase/functions/conta-certa/index.ts
```

## Publicar mudança

- Banco: nova migração em `supabase/migrations`, aplicada pelo conector `supabase-app` (`apply_migration`).
- Função: `deploy_edge_function` com `index.ts` e `push.ts`, `verify_jwt: false`.
- Tela: subir o `?v=` dos arquivos alterados no `index.html` e rodar de dentro de `site/`:
  `npx wrangler@4.131.0 pages deploy . --project-name contacerta-casa --branch main` (com o `.env` da raiz carregado).

## Desfazer tudo

```sql
select cron.unschedule('contacerta-avisos');
delete from vault.secrets where name like 'contacerta\_%';
drop function public.contacerta_eu(), public.contacerta_mes(date), public.contacerta_historico(), public.contacerta_criar(jsonb),
  public.contacerta_editar(uuid, jsonb, text), public.contacerta_baixar(uuid, date, numeric), public.contacerta_desfazer(uuid),
  public.contacerta_excluir(uuid, text), public.contacerta_salvar_ajustes(jsonb), public.contacerta_exportar(),
  public.contacerta_salvar_push(text, text, text), public.contacerta_remover_push(text), public.contacerta_vapid_publica(),
  public.contacerta_ler_segredo(text), public.contacerta_gravar_segredo(text, text), public.contacerta_inscricoes(uuid),
  public.contacerta_apagar_push(text), public.contacerta_reservar_avisos(), public.contacerta_desmarcar_avisos(uuid[]);
drop schema contacerta cascade;
```
Depois apagar a Edge Function `conta-certa` e o projeto `contacerta-casa` do Pages. Antes, baixar a planilha em Ajustes.
