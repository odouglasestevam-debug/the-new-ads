# Proposta do back: banco, API e avisos

Papel: back. Base: `briefing.md`, as migrations `0001` e `0002`, a Edge Function (`index.ts`, `push.ts`), `tests/banco.mjs`, `tests/database.test.mjs`, as chamadas de `site/app.js` e as propostas de produtividade, UX e dev sênior desta pasta. Tudo foi reproduzido e medido em PGlite com dados inventados no formato de dezembro (24 contas, 11 no dia 15 e 6 no dia 20; 13 receitas). Tempos de PGlite servem para comparar, não são os de produção.

Rascunho validado (pode ser apagado pela limpeza do Windows; o essencial está no anexo): `C:/Users/odoug/AppData/Local/Temp/claude/s/758661610984/scratchpad/back/` (`0003_rascunho.sql`, `novos.test.mjs`, `banco-novo.mjs`, `bugs.mjs`, `medir.mjs`, `medir-lote.mjs`).

## Decisões em uma olhada

1. **Uma chamada por mês serve Contas, Receitas e Resumo.** `contacerta_mes` com 37 lançamentos tem 14,8 KB (3,2 KB com gzip). Não vale ter "resumo leve".
2. **0003 só aditiva:** 1 coluna, 3 funções internas novas, 2 públicas novas e 8 funções com corpo novo e a mesma assinatura. Prova de compatibilidade: os 5 testes de hoje rodam sem mudar uma linha contra 0001 + rascunho da 0003 e passam; os 6 testes novos também (11 de 11).
3. **Três erros reais corrigidos:** mês excluído volta como atrasado; baixa com a tela desatualizada apaga a baixa do outro; dia mudado só no mês se perde na edição seguinte.
4. **Tudo o que a produtividade pôs em "entra agora" cabe no banco:** baixa de várias com valor por conta, conta que muda (previsto segue o último pago), contas de outros meses na tela do mês atual e o número do ícone calculado no banco.
5. **A URL do aviso não muda** (`/#/mes/AAAA-MM`). O roteador novo trata `#/mes` e `#/mes/AAAA-MM` como apelidos, para sempre.
6. **O banco de teste passa a imitar o Supabase** (EXECUTE automático para anon em função nova) e a carregar sozinho toda migration nova.

---

## 1. Auditoria

### 1.1 Erros (reproduzidos)

| # | Erro | Como acontece | Efeito | Correção na 0003 |
|---|---|---|---|---|
| E1 | Mês excluído volta | Paga fevereiro adiantado. Em janeiro, "Excluir de janeiro em diante". Depois, em fevereiro (pago), "Parar de repetir depois de fevereiro": `contacerta_excluir` grava `fim = fevereiro` por cima de `fim = dezembro` e `gerar` recria janeiro. | Janeiro reaparece em aberto, atrasado. | `fim = least(coalesce(fim, v_fim), v_fim)`. A marca d'água do `gerar` (C2) também impede refazer buraco. |
| E2 | Baixa com tela desatualizada apaga a baixa do outro | Douglas paga a Luz dia 12 com R$ 287,45. A tela da Fabioli ainda mostra "aberta"; ela toca a bolinha. `contacerta_baixar` não olha a situação. | Fica R$ 300,00 (previsto), dia 15, "Fabioli". O valor pago de verdade some. | Função nova só baixa o que está em aberto; a tela nova usa ela também no toque único. `contacerta_baixar` continua igual (é também o "corrigir pagamento"). |
| E3 | Dia mudado só no mês se perde | Edita Água "só dezembro" para o dia 18. A lista devolve `dia: 10` (o da conta), o formulário preenche 10 e a próxima edição de dezembro (só o nome) devolve o vencimento ao dia 10. | Vencimento muda sozinho, sem ela ver. | `dia` da lista passa a ser o do mês quando ele foi mudado só no mês (dia 31 continua 31 em fevereiro). Conserta o front velho também. |

### 1.2 Riscos (a API aceita, a tela segura)

- **Baixa em conta tirada do mês vira paga** (`contacerta_baixar` numa linha `pulado`). Fica como está: é coerente ("paguei mesmo assim"). A função nova ignora `pulado`.
- **Data da baixa sem limite:** o banco aceitou 01/01/2099. A função nova limita a hoje + 60 dias, o mesmo limite da tela.
- **Nova conta olhando um mês antigo** gera uma linha atrasada por mês até hoje (janeiro de 2016 gerou 132). É regra de hoje, com teste. A tela nova não deve oferecer "Nova" em mês anterior ao atual, ou deve avisar; a janela de 12 meses das pendências limita o estrago no número do ícone.
- **Mês além de 24 à frente abre vazio** (o banco para de gerar). A seta › para em +24, como o UX já prevê.
- **Aviso perdido sem alarme:** se a Edge Function morrer depois de reservar (estouro de tempo), as contas ficam marcadas como avisadas e o aviso do dia não sai; ninguém confere a resposta do `pg_net`. Raro. Fica registrado, sem mudança agora.

### 1.3 Segurança

**Está certo hoje** (conferido no catálogo do PGlite): as 31 funções `security definer` têm `search_path = ''`; tabelas com RLS ligado, sem política e sem grant; schema `contacerta` sem USAGE para anon e authenticated e fora do PostgREST; anon não executa nenhuma `contacerta_*` (`has_function_privilege`); as 6 funções do servidor só para service_role. Edge Function: cron por segredo do Vault com comparação em tempo constante; membro por JWT + `contacerta_eu` (lista de membros e aal2 com autenticador). Anônimo que bate na função custa uma leitura do Vault ou uma RPC e leva 401/403.

**Cuidados da 0003:**
- No Supabase, toda função nova de `public` nasce com EXECUTE para anon, authenticated e service_role. Cada função nova precisa de `revoke all ... from public, anon, authenticated` e `grant execute ... to authenticated`. O banco de teste de hoje não pega o esquecimento: conferi que uma função só com `revoke ... from public` fica aberta para anon com o padrão do Supabase imitado e fechada sem ele.
- Função que já existe muda só por `create or replace`, com a mesma assinatura: mantém os grants. `drop` + `create` perde os grants e o padrão do Supabase abre para anon.
- Molde de função pública nova: `security definer`, `set search_path = ''`, `perform contacerta.exigir()` na primeira linha.
- Em produção, service_role também executa as funções da tela (padrão do Supabase; a 0001 tirou só de public, anon e authenticated). Inofensivo: `exigir()` barra quem não é membro.

### 1.4 Consultas caras

`gerar()` refaz todos os meses desde o início de cada conta a cada chamada (abrir mês, histórico, nova conta, baixa e cron). Cresce para sempre. Tempo em PGlite (mediana de 25), mesma casa de 37 itens:

| Histórico guardado | `gerar` | `contacerta_mes` | `contacerta_historico` |
|---|---|---|---|
| 1 mês | 2,7 ms | 5,7 ms | 3,8 ms |
| 12 meses | 12,3 ms | 15,6 ms | 19,7 ms |
| 24 meses | 28,4 ms | 24,6 ms | 28,6 ms |
| 60 meses | 52,4 ms | 54,7 ms | 59,6 ms |
| Com a 0003 (qualquer tamanho) | 1,1 a 1,3 ms | 4,9 a 5,1 ms | 2 a 8 ms |

Correção (C2): `gerar` começa no mês seguinte à última linha de cada conta (marca d'água). Mesmo resultado, custo plano.

No front: Ajustes chama `contacerta_historico` (gera e resume 24 meses) só para ler 4 números que já vêm em todo `contacerta_mes`; a abertura faz `contacerta_eu` e `contacerta_mes` em série (duas idas e voltas). Baixa do dia 15 hoje: 24 chamadas (12 baixas + 12 recargas) e 636 ms de banco em PGlite; com a baixa de várias, 2 chamadas e 46 ms.

### 1.5 Regras duplicadas entre front e banco

| Regra | Banco | Front | Decisão |
|---|---|---|---|
| Estado (atrasada, hoje, amanhã) | `case` em `contacerta_mes` | `estadoAberto()`, para desfazer na hora | Fica nos dois (exceção aceita pelo dev sênior), com comentário. |
| Nível bom, médio, ruim | `contacerta.resumo` | `nivelComp`/`nivelInv` nas médias do histórico | Fica (2 linhas). Mover para o banco só se alguém mexer no histórico. |
| Validação de nome, valor, dia, parcelas | `validar()` e `contacerta_criar` | `salvarEdicao` e `abrirNova`, com textos diferentes ("Dê um nome." e "Dê um nome para a conta.") | A tela pode ficar só com `lerValor` e mostrar a mensagem do banco, que já é legível. Decide o dev sênior. |
| Padrão da baixa (previsto, hoje) | `contacerta_baixar` | `alternar()` otimista | Fica. |
| "Hoje" | `contacerta.hoje()` | `hojeSP()` escolhe o mês inicial | Primeira carga com `p_mes: null`: o banco escolhe o mês e devolve `mes` e `hoje`. `hojeSP()` sai. |
| Número do ícone, quantas recebidas | novo: `pendencias`, `qtd_recebidas` | seria contagem na tela | Só no banco. |

### 1.6 O que sobra

- `contacerta_vapid_publica()`: ninguém chama (a tela pega a chave pela Edge Function, ação `chave`). Sai numa 0004 de limpeza, depois que o front novo estiver estável. Não na 0003: tirar não é aditivo.
- `gerar` dentro de `contacerta_baixar` ("o mês seguinte já fica pronto"): redundante, porque o mês nasce quando é aberto e o cron gera o mês de amanhã. Fica: com a marca d'água custa 1 ms, e a baixa de várias faz igual para as duas se comportarem do mesmo jeito.
- Chaves que a tela de hoje não lê: `tem_anterior`, `item_id`, `fim`, `situacao` (uns 3 KB dos 14 KB; 0,9 KB com gzip) e, no resumo, `recebido`, `ativos`, `passivos`, `qtd_atrasadas`, `qtd_receitas`. Ficam: tirar quebra a regra aditiva, e o front novo vai usar `tem_anterior` e `recebido`.
- Edge Function: nada sobrando. A chave publicável fixa de reserva repete a do `app.js` e não é segredo.

---

## 2. A API serve para telas separadas?

**Sim, com uma chamada por mês.** Contas, Receitas e Resumo usam o mesmo objeto de `contacerta_mes`, guardado em memória por mês. Números (37 lançamentos, 24 meses de histórico):

| Resposta | JSON | gzip | brotli |
|---|---|---|---|
| `contacerta_mes` hoje | 14,0 KB | 3,1 KB | 2,8 KB |
| `contacerta_mes` com a 0003 | 14,8 KB | 3,2 KB | 2,8 KB |
| só o resumo (sem a lista) | 0,6 KB | 0,3 KB | 0,3 KB |
| só as contas / só as receitas | 9,2 KB / 5,0 KB | 2,0 KB / 1,2 KB | |
| uma linha, em média | 383 bytes | | |
| `contacerta_historico` (24 meses) | 8,1 KB | 0,4 KB | 0,3 KB |
| `contacerta_exportar` (2 anos, 842 linhas) | 206 KB | 8,6 KB | 3,9 KB |

Um "resumo leve" economizaria 2,9 KB (gzip) por troca de mês e custaria uma ida e volta a mais (100 a 300 ms no 4G) toda vez que ela passasse do Resumo para Contas. Não compensa.

Chamadas por momento, no front novo:

| Momento | Chamadas |
|---|---|
| Abrir o app | `contacerta_eu` e `contacerta_mes(p_mes: null)` **em paralelo** (1 ida e volta; hoje são 2 em série) + `contacerta_salvar_push` em segundo plano |
| Ir de Contas para Receitas ou Resumo no mesmo mês | 0 |
| Trocar de mês | 1 `contacerta_mes` (mês já visitado aparece na hora e atualiza em silêncio) |
| Bolinha (baixa de um toque) | 1 `contacerta_baixar_varias([{id}])` + 1 `contacerta_mes` em silêncio |
| "Paguei todas" | 1 `contacerta_baixar_varias` + 1 `contacerta_mes` |
| Outro valor ou data, corrigir, editar, excluir, nova | 1 + 1 `contacerta_mes` |
| Voltar ao app (`visibilitychange`) | 1 `contacerta_mes` em silêncio nas telas do mês |
| Histórico | 1 `contacerta_historico` |
| Ajustes | 0 (os níveis vêm no `contacerta_mes`); salvar níveis 1; baixar planilha 1 |

---

## 3. Cardápio para o orquestrador

| # | Item | Banco | Compatível com o front no ar | Custo | Recomendo |
|---|---|---|---|---|---|
| C1 | Correções E1 e E3 | `contacerta_excluir` (1 linha); `dia` da lista | Sim; o front velho também melhora | 5 linhas, 1 teste | **Sim** |
| C2 | `gerar` com marca d'água | `contacerta.gerar` (1 junção) | Sim, mesmo resultado | 3 linhas | **Sim** |
| P1 | Contas abre no que pede atenção | `contacerta_mes` + `outros_meses` | Sim, chave nova | 15 linhas | **Sim** |
| P2 | "Paguei todas" e E2 | `contacerta_baixar_varias`, `contacerta_desfazer_varias` | Sim, funções novas | 60 linhas, 1 teste | **Sim** |
| P3 | Conta com valor que muda | `itens.variavel`; criar e editar aceitam; previsto segue o pago | Sim (ver abaixo) | 1 coluna, 25 linhas, 1 teste | **Sim** |
| P5 | Número no ícone | `contacerta_mes` + `pendencias` | Sim, chave nova | 15 linhas | **Sim** |
| R1 | "1 de 3 recebidas" | `resumo` + `qtd_recebidas` | Sim, chave nova | 2 linhas | **Sim** |
| O1 | Número também pelo aviso | `reservar_avisos` + `icone`; Edge Function; `sw.js` | Sim (SW velho ignora a chave) | 1 linha SQL, 2 na função, 3 no SW, publicar a função | Depois, como a produtividade propôs |
| D1 | Chave Pix ou código e observação | `itens.codigo`, `itens.observacao` | Sim | 10 linhas | Depois (só se a Fabioli pedir) |
| N | Resumo leve; boleto do mês; histórico com média; ação devolver o mês pronto | | | | Não |

### P2. Baixa de várias (e o fim do E2)

```
public.contacerta_baixar_varias(p_itens jsonb, p_pago_em date default null) returns jsonb
public.contacerta_desfazer_varias(p_ids uuid[]) returns int
```

- `p_itens`: `[{"id": "<uuid do lançamento>", "valor": 287.45}]`. `valor` ausente ou nulo = previsto. De 1 a 100 itens; id repetido vale o último. `p_pago_em`: nulo = hoje; até hoje + 60.
- Erro de dado (lista vazia ou grande demais, valor negativo ou acima de 100 milhões, id que não é uuid, data longe): exceção com texto legível e **nada gravado**.
- **Só baixa linha em aberto.** Paga (por qualquer um), tirada do mês ou id inexistente não é tocada e volta em `ignorados`. Resposta: `{"baixados": [uuid], "ignorados": [uuid]}`.
- Conta que muda: aplica a regra do P3 em cada baixada. Gera o mês seguinte, como `contacerta_baixar`.
- `contacerta_desfazer_varias`: volta para aberto só o que está pago (até 100); devolve quantas voltaram. Não volta o previsto da conta que muda (decisão da produtividade).
- **Uso na tela nova:** "Paguei todas"; a bolinha (`[{id}]`); "Paguei outro valor ou em outra data" numa conta em aberto (`[{id, valor}]` + data). Se o id voltar em `ignorados`, a tela recarrega e diz que ela já estava paga. `contacerta_baixar` fica só para "Corrigir pagamento" (conta já paga, sobrescreve de propósito). Desfazer da bolinha ou do aviso: `contacerta_desfazer_varias`. "Trazer de volta para dezembro": `contacerta_desfazer`.
- Resposta à pergunta da produtividade: desfazer em lote fica **no banco** (1 chamada e de uma vez, em vez de N).

### P3. Conta com valor que muda

- `alter table contacerta.itens add column variavel boolean not null default false`. Vale para a conta em todos os meses (não é retrato do mês).
- `contacerta_criar(p)` aceita `"variavel": true` (sem a chave: falso). `contacerta_editar(p_id, p, p_escopo)` aceita `"variavel"` (sem a chave: mantém) e aplica na conta inteira, em qualquer escopo: a tela pode salvar só a marca sem perguntar "Vale para quais meses?".
- `contacerta_mes` (cada linha) e `contacerta_exportar` devolvem `variavel`.
- Regra, na função interna `contacerta.seguir_valor_pago(p_lanc uuid)`, chamada por `contacerta_baixar` e `contacerta_baixar_varias`: se a conta muda e nenhum mês depois deste está pago, o valor pago vira o previsto da conta e das linhas em aberto dos meses seguintes. O mês pago guarda o previsto dele. Desfazer não volta o previsto.
- Compatibilidade: o front velho nunca manda `variavel`. Se a Fabioli marcar no novo e o Douglas der baixa com outro valor num celular ainda no velho, a regra vale igual, porque mora no banco.
- Efeito aceito: um previsto ajustado "só fevereiro" numa conta que muda é sobrescrito quando janeiro é pago.
- Resposta à pergunta da produtividade: trocar o corpo de `contacerta_mes`, `contacerta_criar`, `contacerta_editar` e `contacerta_baixar` com a mesma assinatura (sem chave nova, fazem o que faziam; os 5 testes de hoje provam) e criar funções novas só para o lote.

### P1. Contas abre no que pede atenção

`contacerta_mes` ganha `outros_meses`: só quando o mês pedido é o atual (ou nulo); linhas **em aberto** de outros meses (até 12 meses atrás, e o mês seguinte) com vencimento até amanhã, no mesmo formato das linhas mais `mes`. Não entram no `resumo` (cada linha continua no seu mês). Baixa, edição e exclusão funcionam nelas como em qualquer linha. Para o dia 31 mostrar a conta do dia 1º em "Vencem amanhã", `contacerta_mes` passa a gerar também o mês de amanhã. No dia a dia são de 0 a 5 linhas a mais.

### P5. Número no ícone

`contacerta_mes` ganha `pendencias`: `{"icone": 4, "atrasadas": 2, "hoje": 1, "amanha": 1, "receitas_a_confirmar": 1}`. `icone` = contas em aberto que vencem até amanhã, de até 12 meses atrás (a mesma janela de `outros_meses`); receitas ficam fora. A tela faz `navigator.setAppBadge(pendencias.icone)` ou `clearAppBadge()` a cada carga do mês e não conta nada. Funciona no iPhone com o app instalado e os avisos permitidos (iOS 16.4 ou mais novo).

### R1. Quantas recebidas

`contacerta.resumo` ganha `qtd_recebidas` (vale em `contacerta_mes` e em `contacerta_historico`), par do `qtd_pagas` que já existe. Serve a faixa "1 de 3 recebidas" sem contar na tela.

### O1. Número também pelo aviso (depois)

`contacerta_reservar_avisos` devolve `"icone"`; na Edge Function, `Carga` ganha `icone?: number` e `avisos()` repassa; no `sw.js`, o `push` chama `self.navigator.setAppBadge(n)` dentro do `waitUntil`, com `catch`. Pede publicar a função. Se for feito, aproveitar para o aviso de teste abrir `/#/ajustes/avisos` (seguro no front velho: ele olha só o primeiro pedaço da rota e desenha Ajustes).

### D1. Chave Pix ou código e observação (depois)

`itens.codigo text` (até 600 caracteres) e `itens.observacao text` (até 280), na conta e não no mês, pelo mesmo caminho de `variavel` (chaves opcionais em criar e editar, devolvidas no mês e na planilha). A tela escapa com `esc()` e copia com `navigator.clipboard.writeText`. Boleto do mês (`lancamentos.codigo`) não: muda todo mês e chega pelo DDA do banco.

### Não recomendo

- **Resumo leve:** ver a seção 2.
- **Histórico com média e nível:** tira 2 linhas do front, mas pede reescrever `contacerta_historico`. Só se alguém mexer nela.
- **Ação devolver o mês pronto:** economiza uma ida e volta, mas a baixa já aparece na hora (otimista).
- **Guardar quem pagou ao refazer uma baixa desfeita** (pergunta do UX): fica quem refez. Aceitar `pago_por` vindo da tela deixaria um membro atribuir pagamento ao outro, por um ganho pequeno.

---

## 4. URL que os avisos abrem

- **Não muda nada no SQL, no `sw.js` nem no manifest.** O aviso continua `/#/mes/AAAA-MM` (mês do vencimento), o padrão do `sw.js` continua `/#/mes` e o `start_url` continua `/#/mes`.
- **Por quê:** o front velho só desenha o mês em rotas que começam com `#/mes` (`carregarMes`, `app.js:248`). Um aviso com `#/contas/...` tocado numa página velha ainda viva no iPhone abriria um esqueleto sem fim. E o apelido é obrigatório de qualquer jeito: avisos já na central do iPhone e os que estão na fila da Apple (TTL de 24 h) levam a URL velha, e o iPhone guarda o `start_url` de quando o app foi instalado. Trocar a URL no banco não traria ganho nenhum.
- **Aviso velho e aviso novo:** são o mesmo. O roteador novo troca, sempre com `location.replace`: `#/mes/AAAA-MM` para `#/contas/AAAA-MM` (ou `#/contas`, se for o mês atual); `#/mes` e rota vazia para a tela inicial. Com o app aberto, o `sw.js` manda `{tipo: "abrir", url}` e a tela põe o hash: o mesmo apelido resolve.
- **Aviso de teste** (`/#/ajustes`, na Edge Function): a rota `#/ajustes` continua sendo a lista de Ajustes. Trocar para `/#/ajustes/avisos` só junto com o O1.
- O teste "aviso de véspera" de hoje já confere `url = '/#/mes/2026-12'` e continua valendo como trava.

---

## 5. Plano de testes do banco

**`tests/banco.mjs`** (o `tests/browser.mjs` usa o mesmo `novoBanco()` e recebe a 0003 sozinho):

```js
import { readFile, readdir } from 'node:fs/promises';
const SO_SUPABASE = new Set(['0002_agendamento.sql']); // pg_cron, pg_net e Vault de verdade
// ...depois dos stubs de auth e vault:
// Igual ao Supabase: toda função nova de public nasce com EXECUTE para anon, authenticated e service_role.
await db.exec('alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;');
const pasta = new URL('../supabase/migrations/', import.meta.url);
for (const f of (await readdir(pasta)).filter((f) => f.endsWith('.sql') && !SO_SUPABASE.has(f)).sort()) {
  await db.exec(await readFile(new URL(f, pasta), 'utf8'));
}
```

**`tests/database.test.mjs`:** os 5 testes de hoje ficam **intactos** (são o contrato do front no ar). Entram 6, todos com data fixa por `hoje(db, ...)`, já escritos e passando contra o rascunho (`novos.test.mjs` no scratchpad):

1. **Permissões:** anon não executa nenhuma `contacerta_*`; authenticated executa exatamente a lista `TELA` e service_role a lista `SERVIDOR` (as duas no próprio teste: função nova sem classificar derruba o teste); nenhuma função interna aberta; toda `security definer` com `search_path=""`.
2. **Contrato do front no ar:** todas as chaves de hoje em `contacerta_mes` (topo, resumo e linha), `contacerta_historico` e `contacerta_exportar`, mais as novas; `dia` numérico; `qtd_recebidas` no mês e no histórico.
3. **Baixa de várias:** baixa as abertas com valor por conta; ignora a paga pelo outro (valor, data e quem continuam os dele), a tirada do mês e o id inexistente; desfazer volta só as pagas; data a mais de 60 dias, lista vazia, 101 itens, valor negativo e id inválido recusam **sem gravar nada**; estranho e anon barrados.
4. **Conta que muda:** marcada na criação e na edição (em qualquer escopo; sem a chave, mantém); baixa com outro valor muda o previsto da conta e dos meses seguintes em aberto, não o do mês pago; desfazer não volta; com mês posterior pago, não mexe; `contacerta_baixar` segue a mesma regra; conta fixa não muda.
5. **Pendências:** no dia 31, `outros_meses` traz a esquecida de novembro, a receita a confirmar e a conta do dia 1º de janeiro, nessa ordem; a de 13 meses atrás fica fora; paga e tirada do mês não entram; `icone` sem receitas; totais do mês intactos; outro mês devolve `outros_meses` vazio. Com o O1: o aviso leva o mesmo `icone` e a URL de sempre.
6. **Correções:** E1 (janeiro excluído não volta) e E3 (dia 18 só em dezembro aparece na lista, sobrevive a editar o nome, e dia 31 continua 31 em fevereiro).

Tempo do `npm test`: de 20 s para uns 35 s. Se o O1 entrar: `npx deno@2.9.5 check --no-config --node-modules-dir=none supabase/functions/conta-certa/index.ts` (comando do README).

---

## 6. Publicação e volta atrás

1. Aplicar a 0003 (o front velho continua igual).
2. Publicar o front novo (ele chama funções que só existem depois da 0003).
3. Só com o O1: publicar a Edge Function.

Volta atrás da 0003: recriar com `create or replace`, a partir do texto da 0001, as 9 funções trocadas (`contacerta.gerar`, `contacerta.resumo`, `contacerta_mes`, `contacerta_baixar`, `contacerta_criar`, `contacerta_editar`, `contacerta_excluir`, `contacerta_exportar`, `contacerta_reservar_avisos`) e depois apagar as 5 novas e a coluna `variavel`. Atualizar o "Desfazer tudo" do README com `contacerta_baixar_varias(jsonb, date)` e `contacerta_desfazer_varias(uuid[])`.

---

## 7. O que preciso que outro papel decida

- **Orquestrador:** quais itens do cardápio entram na 0003. Recomendo C1, C2, P1, P2, P3, P5 e R1; O1 e D1 depois.
- **Produtividade e UX:** a janela de 12 meses vale para a lista e para o ícone (a produtividade pediu "de qualquer mês" para o ícone; com uma janela só, uma conta lançada por engano num mês antigo não acende dezenas no ícone). É uma constante, fácil de mudar.
- **Front:** usar `contacerta_baixar_varias` na bolinha e no "paguei outro valor" de conta aberta (fim do E2); mandar sempre `dia` no `contacerta_editar` (o valor mostrado); primeira carga com `p_mes: null`; Ajustes lê os níveis do mês carregado, nunca do histórico; tratar `ignorados` e `outros_meses`; `setAppBadge` pelo `pendencias.icone`.
- **Orquestrador e supervisor, se entrar "Esqueci a senha"** (o UX levantou): a configuração de Auth é do projeto Supabase inteiro (CRM, gestor e financeiro usam o mesmo). Só acrescentar a URL do app na lista de redirecionamento, sem trocar a Site URL nem o modelo de e-mail; e o roteador por hash precisa deixar o supabase-js ler `#access_token=...&type=recovery` antes de rotear. É mudança de configuração em produção: só o orquestrador.

---

## Anexo: SQL das peças novas (validado em PGlite)

Trocas de uma linha nas funções da 0001 (copiar o corpo da 0001 e mudar só isto):

| Função | Mudança |
|---|---|
| `contacerta.resumo` | `count(*) filter (where tipo = 'receita' and situacao = 'pago')::int as qtd_recebidas` e a chave `'qtd_recebidas'` |
| `contacerta_baixar` | `perform contacerta.seguir_valor_pago(p_id);` antes do `gerar` |
| `contacerta_criar` | coluna `variavel` no insert com `coalesce((p->>'variavel')::boolean, false)` |
| `contacerta_editar` | no fim: `if p ? 'variavel' then update contacerta.itens set variavel = coalesce((p->>'variavel')::boolean, false), atualizado_em = now() where id = i.id; end if;` |
| `contacerta_excluir` | `set fim = least(coalesce(fim, v_fim), v_fim)` |
| `contacerta_exportar` | chave `'variavel', i.variavel` |
| `contacerta_reservar_avisos` (só O1) | chave `'icone', (contacerta.pendencias()->>'icone')::int`; a `url` não muda |

Peças novas:

```sql
alter table contacerta.itens add column variavel boolean not null default false;

-- Uma linha da lista no formato de hoje (+ variavel). 'dia' é o do mês quando mudado só no mês.
create function contacerta.linha_json(l contacerta.lancamentos, i contacerta.itens, p_pago_por text, p_hoje date) returns jsonb
language sql immutable set search_path = '' as $$
  select jsonb_build_object(
    'id', l.id, 'item_id', i.id, 'tipo', i.tipo, 'nome', l.nome, 'classe', l.classe,
    'valor', l.valor, 'valor_pago', l.valor_pago, 'efetivo', coalesce(l.valor_pago, l.valor),
    'vencimento', l.vencimento,
    'dia', case when l.vencimento = contacerta.vencimento(l.mes, i.dia) then i.dia else extract(day from l.vencimento)::int end,
    'parcela', l.parcela, 'parcelas', i.parcelas, 'repeticao', i.repeticao, 'fim', i.fim, 'situacao', l.situacao,
    'estado', case when l.situacao = 'pago' then 'pago' when l.situacao = 'pulado' then 'pulado'
      when l.vencimento < p_hoje then 'atrasado' when l.vencimento = p_hoje then 'hoje'
      when l.vencimento = p_hoje + 1 then 'amanha' else 'aberto' end,
    'pago_em', l.pago_em, 'pago_por', p_pago_por, 'variavel', i.variavel);
$$;

-- Contas e receitas em aberto que vencem até amanhã, nos últimos 12 meses. 'icone' só conta contas.
create function contacerta.pendencias() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'icone', count(*) filter (where i.tipo = 'conta'),
    'atrasadas', count(*) filter (where i.tipo = 'conta' and l.vencimento < contacerta.hoje()),
    'hoje', count(*) filter (where i.tipo = 'conta' and l.vencimento = contacerta.hoje()),
    'amanha', count(*) filter (where i.tipo = 'conta' and l.vencimento = contacerta.hoje() + 1),
    'receitas_a_confirmar', count(*) filter (where i.tipo = 'receita' and l.vencimento < contacerta.hoje()))
  from contacerta.lancamentos l join contacerta.itens i on i.id = l.item_id
  where l.situacao = 'aberto' and l.vencimento <= contacerta.hoje() + 1
    and l.mes >= contacerta.somar_meses(contacerta.mes(contacerta.hoje()), -12);
$$;

-- Conta que muda: o valor pago vira o previsto da conta e dos meses seguintes em aberto,
-- se nenhum mês depois deste já estiver pago.
create function contacerta.seguir_valor_pago(p_lanc uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  l contacerta.lancamentos;
begin
  select x.* into l from contacerta.lancamentos x join contacerta.itens i on i.id = x.item_id
  where x.id = p_lanc and x.situacao = 'pago' and i.variavel;
  if not found or exists (select 1 from contacerta.lancamentos where item_id = l.item_id and mes > l.mes and situacao = 'pago') then
    return;
  end if;
  update contacerta.itens set valor = l.valor_pago, atualizado_em = now() where id = l.item_id and valor <> l.valor_pago;
  update contacerta.lancamentos set valor = l.valor_pago, atualizado_em = now()
  where item_id = l.item_id and mes > l.mes and situacao = 'aberto' and valor <> l.valor_pago;
end;
$$;

-- gerar: igual à 0001, com esta junção antes do generate_series, que passa a começar em greatest(i.inicio, u.depois):
--   cross join lateral (select contacerta.somar_meses(max(x.mes), 1) as depois
--                       from contacerta.lancamentos x where x.item_id = i.id) u

-- contacerta_mes: mesmo declare e mesmas chaves de antes, com estas diferenças:
--   perform contacerta.gerar(least(greatest(v_mes, contacerta.mes(v_hoje + 1)), contacerta.somar_meses(contacerta.mes(v_hoje), 24)));
--   'pendencias', contacerta.pendencias(),
--   'lancamentos', coalesce((select jsonb_agg(contacerta.linha_json(l, i, m.nome, v_hoje) order by l.vencimento, lower(l.nome), l.id)
--       from contacerta.lancamentos l join contacerta.itens i on i.id = l.item_id
--       left join contacerta.membros m on m.user_id = l.pago_por where l.mes = v_mes), '[]'::jsonb),
--   'outros_meses', coalesce((select jsonb_agg(contacerta.linha_json(l, i, null, v_hoje) || jsonb_build_object('mes', l.mes)
--                                              order by l.vencimento, lower(l.nome), l.id)
--       from contacerta.lancamentos l join contacerta.itens i on i.id = l.item_id
--       where v_mes = contacerta.mes(v_hoje) and l.mes <> v_mes and l.situacao = 'aberto' and l.vencimento <= v_hoje + 1
--         and l.mes >= contacerta.somar_meses(v_mes, -12)), '[]'::jsonb)

create function public.contacerta_baixar_varias(p_itens jsonb, p_pago_em date default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_pedidos jsonb;
  v_baixados uuid[];
  v_mes date;
  v_id uuid;
begin
  perform contacerta.exigir();
  if jsonb_typeof(p_itens) is distinct from 'array' or jsonb_array_length(p_itens) not between 1 and 100 then
    raise exception 'Escolha de 1 a 100 contas.' using errcode = '22023';
  end if;
  if p_pago_em > contacerta.hoje() + 60 then
    raise exception 'A data do pagamento vai até 60 dias à frente.' using errcode = '22023';
  end if;
  if exists (select 1 from jsonb_array_elements(p_itens) e
             where e->>'valor' is not null and ((e->>'valor')::numeric < 0 or (e->>'valor')::numeric >= 100000000)) then
    raise exception 'Valor inválido.' using errcode = '22023';
  end if;
  select jsonb_object_agg(e->>'id', e->'valor') into v_pedidos from jsonb_array_elements(p_itens) e;
  with b as (
    update contacerta.lancamentos l
    set situacao = 'pago', pago_em = coalesce(p_pago_em, contacerta.hoje()),
        valor_pago = coalesce((v_pedidos->>l.id::text)::numeric, l.valor), pago_por = auth.uid(), atualizado_em = now()
    where l.id in (select k::uuid from jsonb_object_keys(v_pedidos) k) and l.situacao = 'aberto'
    returning l.id, l.mes
  )
  select coalesce(array_agg(id), '{}'), max(mes) into v_baixados, v_mes from b;
  foreach v_id in array v_baixados loop
    perform contacerta.seguir_valor_pago(v_id);
  end loop;
  if v_mes is not null then perform contacerta.gerar(contacerta.somar_meses(v_mes, 1)); end if;
  return jsonb_build_object('baixados', to_jsonb(v_baixados),
    'ignorados', coalesce((select jsonb_agg(k) from jsonb_object_keys(v_pedidos) k where k::uuid <> all (v_baixados)), '[]'::jsonb));
end;
$$;

create function public.contacerta_desfazer_varias(p_ids uuid[]) returns int
language plpgsql security definer set search_path = '' as $$
declare
  v_n int;
begin
  perform contacerta.exigir();
  if cardinality(p_ids) > 100 then raise exception 'Escolha até 100 contas.' using errcode = '22023'; end if;
  update contacerta.lancamentos
  set situacao = 'aberto', pago_em = null, valor_pago = null, pago_por = null, atualizado_em = now()
  where id = any (p_ids) and situacao = 'pago';
  get diagnostics v_n = row_count;
  return v_n;
end;
$$;

revoke all on function contacerta.linha_json(contacerta.lancamentos, contacerta.itens, text, date), contacerta.pendencias(),
  contacerta.seguir_valor_pago(uuid) from public, anon, authenticated;
revoke all on function public.contacerta_baixar_varias(jsonb, date), public.contacerta_desfazer_varias(uuid[])
  from public, anon, authenticated;
grant execute on function public.contacerta_baixar_varias(jsonb, date), public.contacerta_desfazer_varias(uuid[]) to authenticated;
```
