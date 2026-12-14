---
name: resumo
description: >
  Monta o resumo semanal do que foi feito em cada conta, um texto de WhatsApp por cliente, para
  mostrar ao cliente que a conta está sendo trabalhada mesmo quando o Douglas fala pouco com ele.
  Junta as revisões de otimização da semana com as tarefas concluídas no gestor, reescreve em
  linguagem de cliente e passa por um filtro de segurança que corta tudo o que pode comprometer
  o Douglas. Gera rascunho; envia pelo WhatsApp só os clientes que ele mandar. Use quando o Douglas disser "resumo",
  "resumo semanal", "/resumo", "o que foi feito na semana pros clientes", "monta o resumo dos
  clientes" ou "resumo do cliente X".
---

# Resumo semanal por cliente

Objetivo: o cliente que quase não conversa com o Douglas ver, toda semana, que a conta dele foi
trabalhada. É um texto de confiança, não relatório de performance. Relatório com número completo
é a skill `relatorio-cliente`.

**Envio só por lote, com ordem do Douglas.** A skill gera os rascunhos, salva e mostra. Só envia
para os clientes que ele citar pelo nome naquela conversa ("manda pra Arcan e Agari"), nunca para
os demais, e a ordem de uma semana não vale para a seguinte. Ver passo 6. (14/12/2026)

## Arquivos da skill

| Arquivo | Para quê |
|---|---|
| `clientes.json` | Quem recebe resumo: nome que aparece pro cliente, agência que assina, pasta local, pasta no gestor, nome na carteira da otimização, destinatário. |
| `regras-por-cliente.md` | O que nunca dizer a cada cliente (assunto sensível, combinado, problema aberto). Ler sempre, inteiro. |
| `registro/AAAA-Www.md` | Ações da semana por cliente, uma linha cada, gravadas pelas conversas. Fonte principal. Fora do Git. |
| `registro/bruto/` | Cópia do que cada conversa fez, gravada pelo hook Stop (`scripts/registrar.py`). Rede de segurança. |
| `registro/contatos.json`, `registro/envios.json` | Número ou grupo de cada cliente e o que já foi enviado. Fora do Git. |
| `scripts/enviar.py` | Envia o rascunho salvo pelo WhatsApp do Douglas. Sem `--enviar`, só simula. |
| `scripts/sessoes.py` | Lista pedidos, ações e desfecho das conversas do Claude num período (horário local). |

## Período

Semana fechada de segunda a domingo. Rodando de segunda a quinta: semana anterior. Rodando na
sexta, sábado ou domingo: a semana corrente até hoje. Se o Douglas disser um período, usar o dele.
Anunciar o período em uma linha e seguir sem perguntar.

## Passo a passo

### 1. Juntar o que foi feito (sem perguntar nada)

Para cada cliente de `clientes.json` com `ativo: true`:

Fontes, na ordem de peso (decisão do Douglas, 11/12/2026): **o que foi feito aqui dentro do
Claude é a base principal; o gestor de tarefas complementa.** Ação que está só no Claude entra;
ação que está só no gestor entra também. Juntar as duas e tirar o que for repetido.

**a) Registro da semana (principal).** `registro/AAAA-Www.md` da semana do período: uma linha por
ação, gravada pelas próprias conversas (regra no CLAUDE.md). A coluna de detalhe interno avisa o
que é erro nosso, problema aberto ou proposta: usar no filtro do passo 3, nunca copiar pro texto.

**b) Conversas do Claude (conferência e lacunas).** Sempre rodar, pra pegar ação que alguma
conversa esqueceu de registrar:

```bash
python .claude/skills/resumo/scripts/sessoes.py <início> <fim> > "$TEMP/resumo-sessoes.txt"
```

Lê os registros de conversa das pastas de projeto deste workspace (a atual em D: e a antiga do
OneDrive) e lista, por conversa, os pedidos do Douglas, as ações e o **DESFECHO** (última resposta).
Ação tentada não é ação feita: só vale o que o desfecho confirma. Os registros do Claude duram
cerca de 30 dias; `registro/bruto/` guarda uma cópia de cada conversa (hook Stop), então rodar
sobre ela se a semana for antiga. Ignorar conversa pessoal do Douglas (casa, computador,
estudos), financeiro (Asaas, fatura) e organização interna. O que for de cliente e não estiver no
registro: acrescentar a linha no `registro/AAAA-Www.md` antes de escrever o resumo.

**c) Revisões de otimização.** Os `.claude/skills/otimizacao/historico/AAAA-MM-DD.md` do período
detalham o que mudou nas contas. Aproveitar só a tabela **Aplicado**, as **Tarefas lançadas** já
concluídas e o **Conferir na próxima revisão** (só pra saber o que está em acompanhamento). Nunca
aproveitar **Proposto e não aplicado** (proposta recusada, sem resposta ou retirada não existe
para o cliente).

**d) Tarefas concluídas no gestor (complemento).** (conector `supabase-app`, `execute_sql`):

```sql
select p.nome espaco, pa.nome pasta, l.nome lista, t.titulo, t.descricao, t.data_entrega,
  (t.concluida_em at time zone 'America/Sao_Paulo')::timestamp(0) concluida
from tarefas.tarefas t
join tarefas.listas l on l.id = t.lista_id
join tarefas.projetos p on p.id = l.projeto_id
left join tarefas.pastas pa on pa.id = l.pasta_id
where t.concluida_em >= '<início> 00:00-03' and t.concluida_em < '<fim + 1 dia> 00:00-03'
  and p.nome in ('The New Ads', 'Tubarão Ads')
order by pa.nome, t.concluida_em;
```

Espaços `Churn` e `Modelos` nunca entram. Casar a pasta com `pasta_gestor` de `clientes.json`.
Pasta concluindo tarefa que não está em `clientes.json`: listar no fim pro Douglas decidir, não
gerar resumo.

**e) Números (só para decidir se entram).** Se houver revisão da otimização na semana, os dados
estão em `%TEMP%/otimizacao/<data>/analise.txt`; se não houver, não buscar número e fazer o resumo
só com ações.

**f) Memórias e contexto do cliente.** Abrir as memórias do MEMORY.md que citam o cliente e o
`clientes/<pasta>/CLAUDE.md` se existir. Servem pra entender, nunca pra copiar para o texto.

### 1.5. Provar que foi feito, e que foi nesta semana (obrigatório)

O texto vai pro cliente com o nome do Douglas: frase falsa compromete mais do que frase faltando.
Na primeira rodada (dezembro/2026), três coisas quase saíram erradas por falta desta etapa.

1. **Baixa em lote no gestor.** Várias tarefas concluídas com segundos de diferença, ou com
   `data_entrega` de semanas antes, são limpeza de lista: a data de conclusão não é a data do
   trabalho. Só entra com prova de que foi feito na semana (conversa do Claude, ALTERAÇÕES do
   `analise.txt`, histórico em `clientes/<pasta>/CLAUDE.md` ou `docs/`). Sem prova: "Cortado".
   Caso real: 6 tarefas da loja da Arcan baixadas em 33 segundos em 07/12, feitas entre 25/11 e
   04/12, e o upsell nem estava feito. Outro: "Responder comentários" da Regularize, vencida em
   25/11 e baixada em 07/12 no mesmo lote, entrou no primeiro texto sem prova.
2. **Ação citada na conversa.** Conferir o desfecho: criou mesmo, ativou mesmo, ou parou no meio?
3. **Tarefa pedida a outra pessoa** (ex.: Pedro) só conta quando concluída.
4. **"Precisamos de..."**: procurar no gestor se o item não é tarefa nossa em aberto. Caso real: o
   pixel da Orbya ia ser cobrado do Allan, mas criar o pixel era tarefa nossa, não feita.
5. **Cliente sem certeza** (conversa não diz de quem é): não entra no texto, vai pro fim como
   pergunta, com a linha pronta pra encaixar.
6. **Tarefa aberta de título genérico** ("subir os criativos novos") não vira "Em acompanhamento"
   sem saber qual é a peça. Caso real: a linha da Fátima Esportes que o Douglas não reconheceu
   em 14/12/2026; as peças que ele ia subir eram os anúncios da raquete.

Responder sozinho o que dá pra checar. Só perguntar ao Douglas o que não está em lugar nenhum.

Cliente com onboarding atrasado (muitas tarefas abertas e vencidas) e só uma linha na semana:
recomendar **não mandar**, porque o resumo magro chama atenção pro atraso.

### 1.6. Semana com pouca ação: detalhar a otimização (Douglas, 14/12/2026)

Se sobrarem menos de 4 linhas em "O que fizemos", o texto ganha volume **detalhando o trabalho de
otimização que existiu**, nunca repetindo nem inventando. Alvo: 4 a 6 linhas. De onde tirar, em
`historico/*.md` e no `%TEMP%/otimizacao/<data>/analise.txt` cujo período é a semana do resumo:

| Detalhe | Exemplo | Só vale se |
|---|---|---|
| O que mudou e o motivo | "Pausamos o público que quase não trazia leads e passamos a verba pro que mais rende" | está na tabela Aplicado |
| Qual criativo puxa o resultado | "O anúncio da camisa do Criciúma é o que mais traz leads" | lidera na semana e em 14 dias, com 5 resultados ou mais; a peça foi conferida pela arte ou pela legenda, não pelo nome |
| Análise que terminou em manter | "Comparamos os 3 anúncios: custo parecido, mantivemos todos" | a comparação está no histórico; a proposta que o Douglas recusou não é citada |
| O que começou a rodar | "Os criativos de Natal começaram a aparecer" | o gasto por dia (`diario_campaign` do `meta.json`) começa dentro da semana |
| O que encerrou no prazo | "A campanha corporativa terminou em 10/12, como programado" | gasto parou na data |

Limites:
- Uma ação é uma linha. Não partir a mesma ação em duas pra render.
- Nada de frase vazia ("otimizamos as campanhas", "ajustes finos"): toda linha diz o quê.
- Trabalho da semana anterior não volta. "Acompanhamos a primeira semana completa dos criativos
  novos" pode, se eles entraram no fim da semana anterior.
- Continua valendo o filtro do passo 3: sem valor, sem custo, sem problema aberto.
- Campanha que parou por falta de saldo: dizer só que voltou a rodar e a data, nunca o motivo.
- Se mesmo assim ficar com menos de 3 linhas, recomendar não mandar.

### 2. Transformar em texto de cliente

Agrupar por tema, não por tarefa. Rotina repetida vira uma linha só:
- "Revisão diária de orçamento e performance" (qualquer quantidade) → "Fizemos o acompanhamento
  diário da conta durante toda a semana". Nunca citar quantas revisões nem os dias de
  otimização: o cliente leria que só se trabalhou naqueles dias. O ritmo de mudanças é 3 vezes
  por semana porque mudança precisa de anúncio rodando pra mostrar efeito (e não há verba pra
  mexer todo dia), mas isso é bastidor e não vai pro texto. (Douglas, 11/12/2026)
- "Responder avaliações do Google" + "Fazer uma postagem no perfil do Google" → "Respondemos as
  avaliações e publicamos no perfil do Google da empresa".

**No texto do cliente é sempre "lead" ou "leads", nunca "conversa" nem "contato"** (Douglas,
14/12/2026): "traz mais leads", "lead mais caro", "o ritmo de leads segue estável".

Ação de anúncio é traduzida para o efeito, sem jargão:
- "AD01 pausado, R$ 7,33 contra R$ 4,43" → "Pausamos o anúncio que estava trazendo lead mais
  caro e concentramos a verba nos que rendem mais".
- "Conjunto teste AD14 ativo" → "Colocamos um criativo novo em teste".
- Ajuste de regra, nome de anúncio, ID, acionador do GTM → só entra se tiver efeito que o cliente
  entende ("corrigimos a medição das compras no site"), senão sai.

### 3. Filtro de segurança (obrigatório, item por item)

Cada frase só passa se nenhuma regra abaixo a barrar. Na dúvida, corta e lista em "Cortado" pro
Douglas ver (passo 5).

**Sempre cortar:**
1. Proposta recusada, sem resposta ou retirada, e o motivo.
2. Erro que foi nosso, mesmo corrigido: anúncio subido errado, número trocado, campanha com
   configuração errada, "julguei por pouco tempo". Correção de erro nosso não vira "melhoria".
3. Problema técnico ainda aberto (pixel parado, servidor fora, rastreio caído, conta bloqueada,
   verificação pendente), salvo exceção que o Douglas liberou em `regras-por-cliente.md`. Problema técnico **já resolvido** e que não foi erro nosso pode entrar
   como "identificamos e corrigimos X".
4. Bastidor: "API", "Claude", "IA", "PH Machado", nome de regra automática, ID, nome técnico de
   campanha/conjunto/anúncio, nome de ferramenta interna (n8n, NeoGo, Supabase, Stape, gestor).
5. Valor de verba, teto, lance ou limite que o cliente não definiu com o Douglas. Gasto da semana
   não entra.
6. Promessa ou previsão: "vai baixar o custo", "deve vender mais", "esperamos dobrar". Pode dizer
   o que está sendo acompanhado, nunca o resultado esperado.
7. Tarefa interna da agência: nota fiscal, cobrança, recarga de saldo, contrato, organização
   interna, teste de ferramenta nossa.
8. Qualquer coisa de outro cliente, inclusive comparação ("em outro cliente funcionou").
9. Concorrente citado por nome.
10. O que estiver em `regras-por-cliente.md` para aquele cliente.

**Números (decisão do Douglas em 11/12/2026): só quando melhoraram.**
- Pode entrar no máximo 1 ou 2 números, e só se melhoraram contra a semana anterior **e** contra
  a média de 30 dias da otimização. Melhora dentro da oscilação normal (veredito `OSCILAÇÃO`,
  `volume pequeno, conclusão fraca`, `sem base`) não entra.
- Número de lead/conversa só se vier da fonte que o cliente reconhece (planilha ou CRM dele); se
  for só "resultado" da Meta, preferir não usar. Ver [[padrao-metricas-leads-dashboard]].
- Semana ruim: o resumo sai só com ações, sem justificar ausência de número.
- Nunca número de semana com medição quebrada (ver `regras-por-cliente.md` e a seção
  "Conferir na próxima revisão").

**Pendência do cliente (decisão do Douglas): cobrar em tom leve.** Se uma ação depende do
cliente (foto, vídeo, aprovação, acesso, resposta, estoque), fechar o resumo com
"Pra seguir avançando, precisamos de: ...". Sem cobrança de prazo, sem culpa, uma linha por item.
Só entra pendência que o Douglas de fato pediu ao cliente; se não houver registro de que foi
pedida, listar em "Cortado" com a pergunta "isso já foi pedido a ele?".

### 4. Formato do texto (WhatsApp)

```
<abertura conforme o canal> Resumo da semana de <dd/mm> a <dd/mm> na <nome do cliente>:

*O que fizemos*
• ...
• ...

*Em acompanhamento*
• ...

*Pra seguir avançando, precisamos de:*
• ...
```

- 5 a 10 linhas no total (semana magra: ver 1.6). Seções vazias somem (sem "Em acompanhamento" se não houver nada).
- Negrito do WhatsApp com `*um asterisco*`, bullet `•`. Sem emoji, sem hashtag, sem markdown de
  título.
- **Sem assinatura**: a mensagem já sai do número do Douglas. (11/12/2026) Cliente da Tubarão Ads
  nunca vê "The New Ads" em nenhuma parte do texto.

**Primeiro envio: mensagem de apresentação (Douglas, 14/12/2026)**

Cliente com `apresentacao_enviada: null` recebe duas mensagens: a apresentação e, em seguida, o
resumo (que nesse caso começa direto em "Resumo da semana de...", sem "Oi, <nome>!").

```
Bom dia, <destinatario>! A partir de hoje estou implementando um novo processo: toda semana vou te mandar um resumo das atividades realizadas na conta, pra você ficar mais por dentro do trabalho desenvolvido.

Às vezes ficamos uns dias sem nos comunicar, mas do lado de cá seguimos focados em trazer a melhor performance pra conta da <empresa>.

Segue o resumo da última semana:
```

- Grupo: "Bom dia, pessoal!", sem citar nomes (Douglas, 14/12/2026), com "mandar pra vocês", "pra
  vocês ficarem". "Bom dia" ou "Boa tarde" conforme a hora do envio.
- A apresentação é por pessoa, não por cliente: quem já recebeu por outra conta ganha uma versão
  curta (ex.: o Allan recebe no grupo da Entretec e, no privado da Orbya, só uma frase).
- Igor não recebe apresentação, só o resumo (Douglas, 14/12/2026).
- Só depois que o Douglas disser que enviou, gravar a data em `apresentacao_enviada`. Da segunda
  semana em diante, só o resumo, abrindo com "Oi, <destinatario>!".

**Canal (`canal` em `clientes.json`)**
- `privado`: vai pro WhatsApp de quem está em `destinatario`. Abre com "Oi, <destinatario>!".
  Os clientes da Tubarão Ads (e a Zeza) vão pro Igor, sócio da Tubarão: abre com "Oi, Igor!" e
  o texto passa pelo mesmo filtro, porque ele pode repassar ao cliente.
- `nenhum`: não gera resumo (Fabioli, decisão de 11/12/2026).
- `grupo`: vai pro grupo do cliente, onde a equipe lê. Abre com "Oi, pessoal!". Cuidado extra:
  nada que exponha funcionário ou unidade (atendimento, nota, demora pra responder lead),
  nada de valor financeiro, e a pendência é pedida ao grupo, nunca a uma pessoa pelo nome.
  Assunto que só o dono deve saber vai pra "Cortado" com a observação "só no privado".
- `null`: perguntar ao Douglas na primeira vez e gravar em `clientes.json`.
- Tom: primeira pessoa do plural, concreto, sem "seguimos firmes", "com muito carinho",
  "estamos sempre buscando". **Nunca travessão (—).**
- Canal privado sem nome do dono em `clientes.json`: começar com "Oi!" e marcar no fim pro Douglas
  preencher.
- Cliente com `grupo` igual (ex.: as 3 Sapatarias): um texto só, uma seção por unidade, se o
  `destinatario` for o mesmo. Os 4 do Igor também saem num texto só, uma seção por cliente. O
  mesmo rascunho é salvo na pasta de cada um.

### 5. Revisar, salvar e mostrar

1. Reler cada texto procurando: travessão, número sem regra 3 cumprida, palavra da regra 4,
   promessa. Corrigir antes de mostrar.
2. Salvar cada rascunho em `clientes/<pasta>/relatorios/resumo-semanal/AAAA-MM-DD.md` (data =
   último dia do período), criando a pasta se não existir. Dentro do arquivo: o texto pronto no
   topo e, abaixo de uma linha `---`, a seção **Cortado** com o que ficou de fora e por quê.
3. Mostrar no chat, cliente por cliente: o texto pronto em bloco de código (pra copiar sem
   quebrar o negrito) e, logo abaixo, "Cortado: ..." em uma ou duas linhas.
4. No fim: clientes sem nada na semana (dizer, não inventar resumo), pastas do gestor fora do
   cadastro e destinatários sem nome.

### 6. Enviar (só o que o Douglas mandou)

1. Destino em `registro/contatos.json`. Cliente sem destino: achar em `/group/list` e
   `/user/contacts` da NeoGo e confirmar pela conversa ativa (`/chat/messages/<jid>`), porque há
   nomes repetidos (dois Lucas na Arcan, dois números da Pâmela). Na dúvida, perguntar.
2. Reler o texto contra o que mudou desde o rascunho (linha "conferir antes de enviar" do Cortado).
3. Simular e depois enviar:
   `python .claude/skills/resumo/scripts/enviar.py <data> <pasta> [<pasta>...]` e então `--enviar`.
   Sai do WhatsApp do Douglas, com "Bom dia/Boa tarde/Boa noite" pela hora. O que já saiu fica em
   `registro/envios.json` e não repete.
4. Conferir a entrega em `/chat/messages/<jid>`, gravar `apresentacao_enviada` e contar ao Douglas.

O Douglas revisa. Correção dele que vale pra sempre ("nunca fala X pra esse cliente") entra
em `regras-por-cliente.md` no mesmo momento, com a data.

## Cliente novo ou que saiu

- Novo: adicionar em `clientes.json` (ver `carteira.json` da otimização e a pasta do gestor).
- Saiu (churn): `ativo: false` no mesmo dia. Resumo nunca é gerado nem citado pra ex-cliente.
