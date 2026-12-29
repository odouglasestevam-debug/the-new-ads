# Repaginação do Conta Certa: proposta de produtividade

Papel: produtividade. Base: `briefing.md`, `site/app.js`, `supabase/migrations/0001_estrutura.sql` e `0002`, `site/sw.js`, `tests/browser.mjs` e as capturas de `tests/artifacts` (medidas tiradas delas, a 390 × 844 px). Exemplos com dados inventados; a forma segue a de dezembro descrita no briefing.

**Em uma frase:** abrir no que vence, dar baixa no dia inteiro de uma vez, pedir o valor só das contas que mudam, mostrar quanto falta receber e pôr o número de pendências no ícone. O resto espera.

## 1. A rotina de hoje no app

Cenário: 24 contas (11 no dia 15, 6 no dia 20, uma em cada um dos dias 5, 8, 10, 11, 12, 21 e 28) e 13 receitas, quase todas nos dias 10 e 15. Suponho que 2 das 11 do dia 15 mudam de valor todo mês (tipo luz e água).

| Quando | O que ela faz no app | Quanto custa hoje |
|---|---|---|
| Dia 14, 9h | Chega "Amanhã vencem 11 contas". Ela toca e cai na tela do mês. | 1 toque + 1 rolagem. A primeira conta começa a ~590 px do topo: cabem duas linhas e meia e o "+ Conta" cobre o valor da terceira. Com o convite de instalar aberto, cabe uma. |
| Dia 15 | Paga no app do banco e volta. | O código de pagamento vem de fora (DDA do banco, e-mail, WhatsApp). Na volta o mês recarrega sozinho (isso já funciona). |
| Dia 15 | Dá baixa nas 9 de valor fixo, um toque no círculo de cada. | 9 toques e 18 chamadas ao banco (baixa + recarga do mês a cada toque). A conta paga pula para "Pagas", no fim da lista, e a de baixo sobe para baixo do dedo: toque rápido cai na conta errada. O carimbo anima lá embaixo, fora da vista. |
| Dia 15 | Nas 2 que mudam: toca no nome, abre "Paguei outro valor ou em outra data", apaga o valor, digita, toca "Confirmar". | 4 toques + apagar + digitar, por conta. Se ela só tocar no círculo, grava o previsto (errado) e o mês seguinte nasce com o previsto antigo. |
| Dias 10 e 15 | Confere as receitas: rola até as abas (abaixo do cartão), toca "Receitas", toca cada uma que caiu. | 1 rolagem + 1 toque + 1 por receita. "Quanto falta receber" não aparece em lugar nenhum: o banco já devolve `recebido`, a tela não usa. |
| Dia 20 | Repete o dia 15 com 6 contas. | 6 toques ou mais. |
| Qualquer dia | "O mês fecha?": volta ao topo e lê "Sobra". | 1 rolagem. A sobra conta como renda o que ainda não caiu. |
| Virada do mês | Conta sem baixa e receita não confirmada ficam só no mês delas (`contacerta_mes` lê um mês só). | Somem da tela no dia 1º. Nada lembra: o aviso só fala da véspera. |

**Dia 15, hoje:** 17 toques (9 círculos + 4 em cada conta que muda), 2 valores apagados e redigitados, 1 ou 2 rolagens e 22 chamadas ao banco.

**Onde ela perde tempo**, do maior para o menor:
1. Toda abertura começa por números e réguas; a ação fica abaixo da dobra.
2. Uma baixa por toque justo nos dois dias de pico (17 das 24 contas caem nos dias 15 e 20).
3. Valor que muda: caminho longo e fácil de esquecer.
4. Memória: pagou no banco e não voltou para dar baixa; conta e receita do mês passado somem na virada.
5. "Falta receber" é conta de cabeça, num mês que fecha quase no zero.

## 2. Propostas

### Entra agora

| # | Proposta | Onde fica | Impacto | Esforço | Banco |
|---|---|---|---|---|---|
| 1 | Contas abre no que pede atenção | Contas, a tela inicial | alto (toda abertura) | médio | campo novo na resposta de `contacerta_mes` |
| 2 | "Paguei todas" no dia | cabeçalho do grupo em Contas, abre folha | alto (17 das 24 contas) | médio | função nova de baixa em lote |
| 3 | Conta com valor que muda | formulário da conta e círculo da linha | médio a alto | médio | coluna nova + ajuste de funções |
| 4 | Resumo responde "o mês fecha?" | topo do Resumo e cabeçalho de Receitas | médio | baixo | não |
| 5 | Número no ícone | ícone do app na Tela de Início | médio | baixo | não |

#### 1. Contas abre no que pede atenção

- **Problema:** a ação começa a ~590 px; o que ficou de outro mês some.
- **Na tela:**
  - A tela inicial (`#/mes`, `#/mes/AAAA-MM`, o aviso de véspera e o ícone) é **Contas** do mês. Topo: o mês e "Pago R$ X · Falta R$ Y" com a barra. Recibo e réguas vão para o Resumo.
  - Ordem: Atrasadas, Vencem hoje, Vencem amanhã, A pagar separada por dia (cada dia com o seu total: é o que ela precisa ter no banco), Pagas e Fora deste mês recolhidas (só contagem e total).
  - No mês atual, tudo que está em aberto e vence até amanhã, de qualquer mês, entra nesses grupos com a data na linha ("venceu 28/11"). Em Receitas, igual em "A confirmar".
  - Acima da lista, só quando houver, linhas curtas (não cartões): "3 receitas a confirmar" (abre Receitas), "As contas passam da renda em R$ X" (abre Resumo) e o convite de instalar ou de ligar avisos.
  - A conta que recebeu baixa fica no lugar, com o carimbo, até ela sair da tela. Voltar do app do banco recarrega sem perder a rolagem (já faz no mês; manter nas telas novas).
- **Banco:** campo novo na resposta de `contacerta_mes` quando o mês pedido é o atual: as linhas em aberto de outros meses que vencem até amanhã (até 12 meses para trás), com o mesmo `estado` e o mês. Os totais do resumo não mudam (cada linha segue no seu mês). O front velho ignora o campo. Função nova, se o back preferir.
- **Risco de complicar:** baixo, a tela inicial perde coisas. O preço: recibo e réguas a 2 toques, no Resumo.

#### 2. "Paguei todas" no dia

- **Problema:** 11 toques no dia 15 e 6 no dia 20, com a lista andando sob o dedo.
- **Na tela:**
  - Grupo ou dia com 2 ou mais contas em aberto ganha "Paguei todas" no cabeçalho, junto da soma (Atrasadas, Vencem hoje, Vencem amanhã e cada dia de A pagar, para quem paga adiantado).
  - O toque abre uma folha de conferência com as contas do grupo, **todas marcadas**; ela desmarca a que não pagou. Conta que muda de valor vem com o campo de valor (item 3). Data: hoje, num campo só, trocável.
  - Botão "Dar baixa em 11", com a soma, que acompanha as marcas e os valores.
  - Depois, um aviso "11 contas pagas" com "Desfazer", que desfaz todas.
- **Banco:** migration 0003, aditiva. Função nova `public.contacerta_baixar_varias(p_itens jsonb, p_pago_em date default null)`, com `p_itens = [{"id": ..., "valor": ... ou null}]`, tudo ou nada, mesmas regras de `contacerta_baixar` (inclusive gerar o mês seguinte e a regra do item 3). Desfazer em lote por função nova ou por laço de `contacerta_desfazer` no front: o back escolhe. Permissões no padrão da 0001.
- **Risco de complicar:** médio. Um botão a mais por grupo e o perigo de marcar como paga a que não foi. Freios: nunca baixa direta (sempre a folha), valor de cada conta à vista, Desfazer de tudo.

#### 3. Conta com valor que muda

- **Problema:** luz, água e cartão mudam todo mês. O valor certo custa 4 toques + apagar + digitar, e o previsto dos meses seguintes fica velho.
- **Na tela:**
  - Caixa "O valor muda todo mês" no formulário de nova conta e no de editar. Começa desligada.
  - Nessas contas, o círculo abre um pedido curto: "Quanto veio a Luz?", com o previsto já selecionado e o teclado numérico aberto (o foco precisa acontecer no próprio toque, senão o iPhone não abre o teclado), e o botão "Dar baixa". Baixa com o valor certo em 2 toques.
  - Depois da baixa, o previsto dos meses seguintes passa a ser o último valor pago. Em aberto, a linha mostra o previsto com a marca "valor muda"; paga, mostra o valor pago sem o "previsto R$ X".
  - As contas de valor fixo continuam com baixa em um toque.
- **Banco:** migration 0003, aditiva. `alter table contacerta.itens add column variavel boolean not null default false`. `contacerta_mes` devolve `variavel` em cada linha; `contacerta_criar` e `contacerta_editar` aceitam `variavel` (sem a chave, mantém). Na baixa com valor de uma conta que muda, o valor pago vai para `itens.valor` e para as linhas em aberto dos meses seguintes, só se nenhuma linha posterior da mesma conta estiver paga. Desfazer a baixa não volta o previsto (a próxima baixa corrige). O front velho nunca liga a marca, então nada muda para ele.
- **Risco de complicar:** médio. Um campo a mais no formulário e um passo a mais só nas contas marcadas. Tira de propósito a baixa em um toque dessas contas: um toque gravaria o valor errado.

#### 4. Resumo responde "o mês fecha?"

- **Problema:** a renda conta receita que não caiu; "falta receber" é conta de cabeça.
- **Na tela:**
  - Topo do Resumo, nesta ordem: "Sobra prevista R$ X" (em vermelho, como "Falta R$ X", quando negativa); "Recebido R$ A de R$ B, falta receber R$ C"; "Pago R$ D de R$ E, falta pagar R$ F". As réguas vêm depois.
  - Receitas ganha o cabeçalho de Contas com o lado dela: "Recebido R$ X · Falta receber R$ Y" e a barra.
- **Banco:** não. `contacerta.resumo` já devolve `recebido`; a tela só não usa.
- **Risco de complicar:** baixo. Troca números de lugar, não cria tela.

#### 5. Número no ícone

- **Problema:** pagou no banco e esqueceu de voltar; nada lembra sem abrir o app.
- **Na tela:**
  - O ícone mostra quantas contas em aberto vencem até amanhã, de qualquer mês: a soma de Atrasadas, Vencem hoje e Vencem amanhã. Receitas ficam fora (cliente atrasado deixaria o número aceso por semanas).
  - `navigator.setAppBadge(n)`, ou `clearAppBadge()` no zero, ao abrir, ao voltar para o app e depois de cada baixa ou desfazer. "Amanhã" entra porque o número só muda com o app aberto: na noite do dia 14 ele já mostra as 11 do dia 15.
  - Funciona no iPhone com o app instalado e os avisos permitidos (iOS 16.4 ou mais novo). Sem suporte, não faz nada (`"setAppBadge" in navigator`).
  - Limite: se o Douglas der baixa no celular dele, o número dela só acerta quando ela abrir o app.
- **Banco:** não.
- **Risco de complicar:** nenhum na tela.

### Fica para depois

| Ideia | Por que depois | Entra quando |
|---|---|---|
| Aviso de véspera atualiza o número do ícone | Mexe em `contacerta_reservar_avisos`, na Edge Function (a carga hoje só leva título, corpo e url) e no `sw.js`, e pede publicar a função. | Na próxima vez que a função for mexida. |
| Histórico de uma conta (últimos 6 valores pagos, no detalhe) | Bom com as contas que mudam (ver a luz subir), mas precisa de meses de dado e de uma função nova por conta. | Depois de 2 ou 3 meses de uso. |
| Receitas confirmadas sozinhas pelo Asaas | Maior ganho possível em receitas (13 toques por mês viram zero e "falta receber" fica exato): o app Financeiro já recebe o "pagou" do Asaas no mesmo Supabase. Mas liga as contas da casa à cobrança da agência, e o Financeiro ainda roda em modo teste. | Decisão do Douglas, com o Financeiro fora do modo teste. |
| Chave Pix ou código para copiar (um campo opcional na conta, com "Copiar") | Boleto muda todo mês e já aparece no DDA do banco; Pix repetido já fica nos contatos do banco. Só compensa se ela copia o mesmo código todo mês de outro lugar. | Se a Fabioli confirmar que faz isso. Um campo só, na conta (não no mês). |
| Observação na conta ("débito automático", "boleto vem no e-mail do Douglas") | Mais um campo para um ganho pequeno: ela já sabe como paga cada uma. | Se ela pedir. |

## 3. O que não fazer

- **Tela "Hoje" separada:** duplicaria Contas. A própria Contas, com a urgência em cima e as pendências de outros meses, é essa tela. A pagar separada por dia já mostra os próximos dias, sem um corte de "7 dias" a mais.
- **Busca:** 24 contas e 13 receitas por mês, agrupadas por dia, se acham rolando. O campo ocuparia o topo para uso raro, e o que ela procuraria ("quanto deu a luz em outubro") é o histórico de uma conta.
- **Receitas em lote:** cada receita depende de um cliente e se confere no extrato, uma a uma; lote empurra a confirmar dinheiro que não caiu. Um toque por receita já é o mínimo. Na conta é diferente: quem pagou foi ela, minutos antes, todas juntas.
- **Modo de seleção (segurar para escolher várias):** gesto escondido e um modo a mais; "Paguei todas" cobre os dois picos reais.
- **Pedir o valor em toda baixa:** atrasa as contas de valor fixo, que são a maioria.
- **Guardar a linha digitável ou o Pix copia e cola do mês:** o código muda todo mês e chega por fora; colar no app para depois copiar no banco é um passo a mais.
- **Baixa sozinha para débito automático:** se o débito falhar, o app diz "pago" e a conta fica esquecida, o contrário do propósito do app.
- **Mais avisos (no dia, de atrasada, de receita):** aviso demais vira ruído e ela desliga todos. O número no ícone lembra sem som.
- **Fluxo de caixa por dia com saldo do banco:** pede um dado novo para manter (o saldo) e uma tela a mais. "O mês fecha?" se responde com três números.
- **Cartão de previsão do mês seguinte no Resumo:** um toque na seta já mostra, e com a conta que muda essa previsão fica certa sozinha.
- **Deslizar a linha para dar baixa:** gesto escondido, briga com a rolagem; o círculo já é um toque à vista.
- **Atualização em tempo real entre os dois celulares:** recarregar ao voltar para o app já resolve; tempo real é conexão aberta e mais código.

## 4. Métricas

Medidas no teste de tela novo (relógio fixo, dados inventados com a forma de dezembro), menos a última, que é uma consulta no banco depois de um mês de uso.

| Métrica | Hoje | Meta |
|---|---|---|
| Toques para dar baixa nas 11 do dia 15 (todas pagas, 2 que mudam) | 17, mais apagar e redigitar 2 valores e 1 ou 2 rolagens | 4 ("Paguei todas", 2 campos, confirmar) + digitar 2 valores, sem rolagem |
| Chamadas ao banco nessa mesma baixa | 22 | 2 (baixa em lote + recarga) |
| Toques para dar baixa numa conta que muda | 4, mais apagar e digitar | 2 + digitar |
| Topo da primeira conta da lista, ao abrir (390 × 844, sem linhas de aviso) | ~590 px, duas linhas e meia visíveis | até 200 px, 6 linhas ou mais visíveis; igual a 320 px de largura |
| Conta em aberto do mês anterior, vista no dia 2 | não aparece | aparece em Atrasadas e entra no número do ícone |
| Toques para saber quanto falta receber | não existe | até 2 |
| Toques entre Contas e Receitas | 1 | até 2 (o menu lateral não pode custar mais que isso) |
| Toques para saber se o mês fecha | 0, mas sem "falta receber" | até 2; e 0 quando fecha no vermelho (linha de aviso em Contas) |
| No dia 1º, contas do mês anterior ainda em aberto | medir na publicação | só as que de fato não foram pagas |

**Guarda-corpo (para não complicar):** menu com no máximo 5 itens; formulário de conta com no máximo 1 campo a mais que hoje (a caixa "o valor muda todo mês"); primeira tela de Contas sem cartões, só mês, uma linha de status e a lista; nenhum campo novo obrigatório.

**Cenários para o teste de tela** (o briefing já pede data fixa):
1. Relógio no dia 15, 9h. Abre, mede o topo da primeira linha de "Vencem hoje", toca "Paguei todas", digita os 2 valores, confirma. Confere 11 pagas, os 2 valores gravados, o previsto dessas 2 no mês seguinte, no máximo 4 cliques e no máximo 2 chamadas `/__rpc`.
2. Relógio no dia 2 do mês seguinte, com uma conta do dia 28 em aberto: ela aparece em Atrasadas do mês atual e `navigator.setAppBadge` (trocado no teste por uma função que anota a chamada) recebe 1.
3. Conta que muda, sozinha: toque no círculo, digita, "Dar baixa". 2 cliques.

## 5. O que depende de outro papel

- **Orquestrador e UX:** tela inicial é Contas, não Resumo (a hipótese do briefing põe Resumo em primeiro). Motivo: Resumo é consulta; Contas é onde ela age, e o aviso de véspera fala de contas. Ordem do menu que sugiro: Contas, Receitas, Resumo, Histórico, Ajustes. O menu lateral no iPhone precisa caber em 2 toques entre Contas e Receitas. Na entrega, dizer à Fabioli para marcar uma vez as contas que mudam de valor.
- **Back:** se troca o corpo de `contacerta_mes`, `contacerta_criar`, `contacerta_editar` e `contacerta_baixar` mantendo assinatura e comportamento antigo, ou se cria funções novas; desfazer em lote no banco ou no front.
- **Supervisor:** aceitar que conta marcada como "valor muda" perde a baixa em um toque (pede o valor); as outras seguem em um toque.
- **Designer:** cara do "Paguei todas", do separador por dia, da marca "valor muda", das linhas de aviso e do carimbo que fica no lugar.
- **Douglas (pelo orquestrador):** se a Fabioli copia algum código de pagamento todo mês de outro lugar (decide o campo "Chave Pix ou código") e se quer, mais adiante, receitas ligadas ao Asaas.
