# Repaginação do Conta Certa: critérios de aceite

Papel: supervisor. Escrito na fase 1 (29/12/2026), vale para todos os papéis. Cada critério tem um ID: propostas, relatórios e revisões citam o ID. Todo critério bloqueia o aceite, menos os marcados **(alerta)**, que pedem justificativa escrita aceita pelo supervisor.

Como verificar: **teste** = passo num teste do `npm test` ou em `tests/browser.mjs` (ver T5); **captura** = arquivo em `tests/artifacts` (conjunto em T6); **[g1]**, **[i1]** etc. = comandos do item 5; **script** = conferência do supervisor no scratchpad, fora do repositório; **toques** = contagem a partir da tela inicial com o app aberto (digitar e rolar não contam); **plano** = `plano.md`.

## 1. Objetivo final

A Fabioli abre o Conta Certa no iPhone, acha cada coisa no seu lugar por um menu lateral simples e faz a rotina do mês (ver o que vence, dar baixa, conferir as receitas, ver se o mês fecha) com no máximo o esforço de hoje, sem perder nada do que já funciona, no visual que o Douglas aprovou, mais organizado e com código sem sobras.

## 2. Critérios

### 2.1 Menu lateral e navegação

| ID | Critério | Como verificar |
|---|---|---|
| A1 | Em 390 e 320 px, toda seção do menu tem o botão de menu no topo, sempre no mesmo lugar, com rótulo acessível, `aria-expanded` e `aria-controls`. Subtela e formulário põem no mesmo lugar "Voltar" ou "Cancelar". Não existe barra de abas embaixo. | captura de cada tela; teste confere o botão em cada rota; [g8] |
| A2 | O botão abre uma gaveta que entra pela esquerda, com até 5 seções, cada uma com ícone e nome; a atual tem `aria-current="page"` e destaque visível. | captura do menu (claro, escuro, 320); teste |
| A3 | No celular, a gaveta deixa à vista pelo menos 15% da largura (o véu) e fecha por 5 caminhos: escolher seção, tocar no véu, botão fechar, Esc e rota trocada sem toque (aviso tocado com o app aberto). | teste dos 5 caminhos |
| A4 | Aberta: o fundo não rola, o foco entra nela e não sai (resto da página inerte) e o leitor de tela anuncia o menu. Fechada por qualquer caminho: a página volta a rolar e, se ninguém escolheu seção, o foco volta ao botão de menu. | teste: Tab dentro da gaveta; depois de cada fechamento, `body` sem trava, `scrollTo` funciona, `activeElement` certo |
| A5 | Em tela de computador (corte do plano, no máximo 1024 px), o menu fica fixo à esquerda, sempre visível, sem botão de abrir e sem cobrir o conteúdo. | captura em 1280 px |
| A6 | Nome no menu = título da tela = palavra da rota (menu "Contas", título "Contas", rota `#/contas...`). | captura; leitura do roteador |
| A7 | Nenhuma tela é beco sem saída no app instalado (não existe voltar do navegador). | captura de cada tela, subtela e formulário |
| A8 | O endereço diz onde se está: recarregar mantém a seção e o mês. | teste recarrega cada seção |
| A9 | Rotas antigas: vazio e `#/mes` abrem a tela inicial no mês atual; `#/mes/AAAA-MM` abre aquele mês numa tela com as contas dele e o círculo de baixa; `#/historico` e `#/ajustes` (destino do aviso de teste) abrem as seções; rota desconhecida cai na tela inicial, sem tela branca nem erro. | teste visita cada uma |
| A10 | Aviso tocado com o app aberto (mensagem `{tipo: "abrir", url}` do service worker) leva ao mês do aviso; com o app fechado, `/#/mes/AAAA-MM` abre direto. A URL gravada pelo banco continua `/#/mes/AAAA-MM`: o front velho só desenha o mês em rota que começa com `#/mes`. | teste dispara a mensagem; `npm test` mantém o assert da URL |
| A11 | Um seletor de mês só, no mesmo lugar em Resumo, Contas e Receitas: anterior e próximo com 1 toque, "Voltar para <mês atual>" fora dele, e o mês escolhido vale para as três. Não aparece em Histórico nem Ajustes. | teste: mês seguinte em Contas, Resumo pelo menu, confere o mês |
| A12 | Trocar entre Resumo, Contas e Receitas do mesmo mês mostra os dados na hora, sem esqueleto (pode atualizar em silêncio depois). | teste: nenhum esqueleto logo após a troca |

### 2.2 Cada coisa no seu lugar

| ID | Critério | Como verificar |
|---|---|---|
| B1 | Resumo: renda, contas, sobra ou falta, pago, falta e as duas réguas, sem lista de contas. Em 390 x 844, números e réguas inteiros na primeira tela. | captura; teste mede a caixa da última régua |
| B2 | Contas: só contas, nos grupos atrasadas, vencem hoje, vencem amanhã, a pagar, pagas e fora deste mês, nessa ordem, com quantidade e soma; nenhuma régua. Em 390 x 844, pelo menos 6 contas inteiras sem rolar (hoje: 2). | teste com data fixa em que os 6 grupos aparecem; conta as linhas dentro da tela |
| B3 | Receitas: a mesma estrutura, com a confirmar, caem hoje, caem amanhã, a receber, recebidas e fora deste mês. | igual a B2 |
| B4 | Histórico: as duas médias com nível e um mês por linha (sobra, níveis, pagas de total, renda, contas); tocar num mês abre aquele mês. | teste toca o mês mais antigo e confere o seletor |
| B5 | Ajustes: Avisos, Níveis, Instalar no celular, Cópia de segurança e Minha conta aparecem todos na primeira tela em 390 x 844, cada um com o seu lugar. | captura; teste acha os 5 nomes dentro da tela |
| B6 | Cada função da lista do briefing tem um lugar só, registrado no plano; atalho a mais só se estiver no plano (ex.: convite que leva aos passos de instalar). | plano; passeio pelas telas |
| B7 | Os números batem: soma dos grupos de Contas = Contas do Resumo; Pago + Falta = Contas; conta de outro mês que apareça na lista mostra a data e fica fora dessas somas (ou a soma diz que a inclui). | teste soma os grupos com a massa |

### 2.3 Produtividade e escopo

Toques a partir da tela inicial, no mês atual. "Hoje" é o app no ar.

| ID | Tarefa | Hoje | Máximo |
|---|---|---|---|
| C1 | Dar baixa numa conta atrasada ou que vence hoje | 1 | 2 |
| C2 | Desfazer a baixa que acabou de dar | 1 | 1 |
| C3 | Do aviso tocado até a baixa da conta avisada | 1 | 1 |
| C4 | Ver se o mês fecha e os dois níveis | 0 | 2 |
| C5 | Marcar uma receita como recebida | 2 | 3 |
| C6 | Abrir o formulário de nova conta (estando em Contas: 1) | 1 | 2 |
| C7 | Salvar conta de todo mês: só nome, valor e dia (passivo e todo mês já vêm marcados) | 1 | 1 |
| C8 | Mês anterior ou seguinte; voltar ao mês atual | 1 | 1 |
| C9 | Ir de uma seção a outra | 1 | 2 no celular, 1 no computador |
| C10 | Baixa com outro valor ou outra data | 3 | 3 |
| C11 | Tirar uma conta só deste mês, com confirmação | 3 | 3 |
| C12 | Qualquer ação de Ajustes (ligar avisos, níveis, instalar, planilha, senha, sair), fora confirmação e telas do iPhone | 2 a 3 | 4 |

C1 a C12 se verificam por toques, no passo a passo do teste (cada clique conta). Com Resumo como tela inicial (hipótese do briefing), C1 e C3 só passam se o Resumo levar à baixa em 1 toque; com Contas como tela inicial (propostas de produtividade e UX), C4 custa 2 e passa.

| ID | Critério | Como verificar |
|---|---|---|
| S1 | Novidade fora da lista do briefing só entra se o plano trouxer o problema da rotina que ela resolve, a métrica de antes e depois, o custo (linhas e migration) e o teste. O resto vai para "fica para depois". | plano |
| S2 | Nenhuma novidade tira a baixa em um toque das contas comuns nem cria campo obrigatório. Conta marcada como "valor muda" (se entrar) pode pedir o valor no toque: marca desligada por padrão, escolha dela conta a conta, valor previsto já preenchido, no máximo 2 toques e com "Desfazer". | teste; formulário |
| S3 | Nenhuma tela além das seções do menu, das subtelas de Ajustes, dos formulários e das folhas. | captura; roteador |

### 2.4 Experiência

| ID | Critério | Como verificar |
|---|---|---|
| D1 | Todo controle tocável tem área de pelo menos 44 x 44 px. Hoje ficam abaixo: fechar da folha (36), "Voltar para <mês>", botões do convite, "Desfazer" do aviso curto, abas Contas/Receitas, "Paguei outro valor..." e as opções de escolha. | teste mede todo controle visível em cada tela |
| D2 | Em 320 px, valor, data ou estado e parcela (n/N) de cada linha aparecem inteiros; só o nome corta com reticências (inteiro no detalhe). Hoje, em 320 px, o "1/3" e quem pagou somem. | captura 320 com a massa densa; teste confere `scrollWidth <= clientWidth` nesses pedaços |
| D3 | Dar baixa não mexe a lista sob o dedo: logo após o toque, a linha seguinte continua onde estava (a paga muda de grupo depois). | teste compara a posição antes e depois |
| D4 | Aviso curto não cobre campo nem botão de folha, formulário ou gaveta abertos, fica acima da barra de gestos e some sozinho; o da baixa mantém "Desfazer" por 6 s. Hoje ele cobre campos da folha. | teste compara as caixas; captura |
| D5 | Estados vazios com frase e ação: mês sem contas (com adicionar), sem receitas, Resumo sem renda (mensagem no lugar das réguas, nunca "NaN"), histórico vazio. | teste abre um mês anterior à massa |
| D6 | Carregando: esqueleto. Falha: frase curta e "Tentar de novo". Sem internet: diz que está sem conexão e oferece "Tentar de novo". | teste derruba a RPC uma vez |
| D7 | Baixa otimista: muda na hora; se o banco recusar, volta ao que era e mostra o erro. Dois toques rápidos no mesmo círculo dão uma baixa só. | teste com falha simulada em `contacerta_baixar` e toque duplo |
| D8 | Toda exclusão pede confirmação dizendo o que acontece com este mês, com os próximos e com o que já foi pago. | teste lê o texto |
| D9 | Textos da tabela aprovada no plano: frases curtas, voz ativa, só a primeira letra maiúscula, palavras do dia a dia ("conta", "receita", "dar baixa"; nunca "lançamento" ou "transação" na tela). | [g7]; capturas |
| D10 | Voltar ao app recarrega em silêncio Resumo, Contas e Receitas (os dois mexem nos mesmos dados), sem esqueleto, sem perder a rolagem e sem fechar folha aberta. | teste dispara `visibilitychange` e confere a chamada |
| D11 | Convite: iPhone sem o app instalado é convidado a instalar e chega aos passos em 1 toque; aviso ainda não pedido: convite para ligar; "Agora não" esconde por 7 dias. | teste com agente de iPhone e permissão "default" |
| D12 | Aparece quem entrou (menu ou Minha conta); linha paga mostra data e quem deu baixa. | captura |

### 2.5 Estética

| ID | Critério | Como verificar |
|---|---|---|
| E1 | Identidade aprovada mantida: papel, tinta, violeta e o carimbo PAGO/RECEBIDO; verde, mostarda e vermelho só em nível, prazo (atrasada, hoje, amanhã), ação de perigo e aviso ligado. | leitura do CSS; capturas |
| E2 | Repaginação total: topo, navegação e organização de todas as telas logadas mudaram. | capturas novas lado a lado com `tests/artifacts/antes/` |
| E3 | Cor só por variável: nenhum hex fora dos blocos de tokens (claro e escuro) e nenhuma cor da paleta escrita à mão (hoje duas sombras repetem o violeta em `rgba(90, 62, 200, ...)`). | script |
| E4 | Escuro tão cuidado quanto o claro: menu, Resumo, Contas e detalhe sem texto apagado nem fundo claro fixo. | capturas no escuro |
| E5 | Contraste de texto de pelo menos 4,5:1 (3:1 em texto grande e borda de campo), no claro e no escuro. | script de contraste nos pares de tokens usados em texto |
| E6 | Só fonte do sistema: nenhum `@font-face`, arquivo de fonte ou fonte externa. | [g6] |
| E7 | Movimento curto (gaveta e folha em até 300 ms) e nenhum com movimento reduzido; foco visível em todo controle. | teste com `reducedMotion: "reduce"` lê a duração; teste com Tab confere o contorno |
| E8 | Áreas seguras: topo, gaveta (inclusive a lateral, com o iPhone deitado), botões fixos, aviso curto, folhas e último item respeitam notch e barra de gestos, sempre pelas variáveis do `:root`. | captura com as variáveis forçadas (topo 59 px, base 34 px, lado 47 px) em Contas, menu e folha |
| E9 | No fim da rolagem, nada fixo cobre o valor ou o círculo da última linha. | teste rola até o fim e compara as caixas |

### 2.6 Código sem sobras

| ID | Critério | Como verificar |
|---|---|---|
| F1 | JS puro servido como está: sem framework, sem etapa de build, sem dependência nova no `package.json`. | leitura de `index.html` e `package.json` |
| F2 | `site/vendor/supabase.js` intocado. | [i1] |
| F3 | Zero sobra: classe CSS sem uso (hoje `.num`, `.oculto`, `.seta:disabled`), `data-acao` sem tratamento ou tratamento sem `data-acao`, função sem uso, `console.log`, `debugger`, `TODO`, código comentado. | script; [g5] |
| F4 (alerta) | Código do site dentro do orçamento do plano e, em qualquer caso, `site/*.js` (sem vendor) mais `site/estilo.css` até 1.600 linhas (hoje 1.377). Acima disso, o dev sênior justifica bloco a bloco. O orçamento não corta teste. | [c1] |
| F5 | Regra de negócio continua no banco; a tela não recalcula o que o banco já devolve (estado, totais, nível do mês). | leitura do código |
| F6 | Todo JS do site passa no `node --check`; se a Edge Function mudar, `npx deno@2.9.5 check` passa. | [c2] |

### 2.7 O que tem que continuar funcionando

| ID | Critério | Como verificar |
|---|---|---|
| G1 | Entrar com e-mail e senha, com mensagem clara para senha errada e para login sem acesso; com autenticador, etapa do código (certo entra, errado avisa). | teste: dublê com `aal2` para o código, RPC como estranho para o sem acesso |
| G2 | Mês anterior, próximo e voltar ao atual. | teste (A11) |
| G3 | Todo mês volta; parcelada anda n/N e some depois da última; uma vez só não volta. | `npm test`; teste no mês seguinte |
| G4 | Baixa em um toque com carimbo PAGO (conta) ou RECEBIDO (receita) e "Desfazer"; tocar numa paga desfaz; baixa com outro valor e outra data (a linha mostra o previsto); desfazer pelo detalhe. | teste confere tela e banco (`situacao`, `valor_pago`, `pago_em`) |
| G5 | Editar só este mês, e este e os próximos; os meses anteriores ficam. | teste nos dois escopos; `npm test` |
| G6 | Tirar só deste mês (vai para "fora deste mês" e volta pelo detalhe), excluir daqui em diante, parar de repetir depois deste mês numa paga; o que foi pago nunca some. | teste; `npm test` |
| G7 | Nova conta e nova receita: nome, valor brasileiro ("1.250,00" grava 1250), dia de 1 a 31, ativo ou passivo com a explicação (só conta), todo mês, parcelado (total e parcela atual) ou uma vez; erro de cada campo na tela. | teste cria conta parcelada, receita e conta de uma vez |
| G8 | Comprometimento e investimento com nível e régua nas faixas reais; mudar os níveis em Ajustes muda as marcas da régua; o erro de nível bom acima do médio aparece. | teste salva 65 e acha "65%" na régua |
| G9 | Renda, contas, sobra (falta em vermelho quando negativa), pago e falta conferem com o banco. | teste num mês positivo e num negativo |
| G10 | Histórico por mês com médias (B4). | teste |
| G11 | Avisos: os 5 estados (precisa instalar, sem suporte, bloqueado, desligado, ligado) com o texto certo; ligar pede permissão e grava com `contacerta_salvar_push`; testar chama a função com `teste`; desligar chama `contacerta_remover_push`; cada abertura regrava a inscrição. | teste com dublês de `Notification`, `pushManager` e `functions.invoke` |
| G12 | Instalar: passos do Safari no iPhone, botão "Instalar app" quando o navegador oferece, aviso de que já está instalado. | teste com agente de iPhone |
| G13 | Cópia de segurança: `conta-certa-AAAA-MM-DD.csv` começando pelo BOM, separado por `;`, com as 12 colunas de hoje. | teste pega o download e lê os bytes |
| G14 | Trocar senha (menos de 8 caracteres avisa, certa confirma) e sair (volta para Entrar). | teste |
| G15 | Escuro, 320 px sem rolagem lateral em toda tela (menu, folhas e formulários inclusive), movimento reduzido, foco visível, áreas seguras. | E4, E7, E8; teste de rolagem lateral em cada tela a 320 |

### 2.8 Regras do projeto

| ID | Critério | Como verificar |
|---|---|---|
| H1 | Português do Brasil em toda tela, `lang="pt-BR"`, dinheiro "R$ 1.234,56", data dd/mm. | capturas |
| H2 | Nenhum travessão em tela, documentos da repaginação, testes e mensagens do banco. | [g1]: só a linha da regra no briefing |
| H3 | Nada da The New Ads: nome, logo, cores (#FF6A00, #FFA24D, #0A0A0A) e fontes (Clash Display, Switzer, Space Grotesk). | [g2] vazio |
| H4 | CSP: `_headers` igual ou mais restrito; nenhum `<script>` inline, `on...=` em HTML gerado, `eval` ou `new Function`; nenhuma origem externa além do Supabase. O teste roda com o `_headers` aplicado e termina com zero erro de console. | [i1], [g3], [g4]; teste |
| H5 | Produção intocada até o aceite. | [p1] igual à linha de base; nenhum relatório cita wrangler, `apply_migration`, `execute_sql` ou deploy |
| H6 | Banco só por migration nova (`0003_...sql`), aditiva e compatível com o front no ar: 0001 e 0002 intocadas; nada de `drop`, `rename`, `alter column`, troca de tipo; função existente mantém os parâmetros (outra lista cria sobrecarga e a chamada antiga pode falhar por ambiguidade) e cumpre o contrato abaixo; função ou tabela nova no padrão da 0001 (`security definer`, `set search_path = ''`, `contacerta.exigir()`, RLS ligado, `revoke` de `public, anon, authenticated`, `grant` só a quem precisa). | [i1], [g10]; `npm test` com a 0003 carregada, teste de contrato e teste de acesso às funções novas (estranho: "Sem acesso"; anônimo: "permission denied") |
| H7 | Dado real fora do repositório: testes, capturas e documentos só com dado inventado; ninguém consulta o banco de produção para ver dados. | leitura |
| H8 (alerta) | Os testes de banco de hoje têm nomes e valores com cara de reais (um deles é nome de cliente da agência): trocar por inventados quando mexer neles. | leitura de `tests/database.test.mjs` |
| H9 | Nenhum arquivo apagado ou renomeado sem constar no relatório de quem fez. | [i2] contra a lista do item 6 |
| H10 | A versão nova chega ao iPhone sem mistura: `Cache-Control: no-cache` mantido, `CACHE` do `sw.js` diferente de `contacerta-v1` já na versão aceita, regra de `?v=` do plano seguida à risca (todos os arquivos próprios com `?v=` novo, ou nenhum) e nenhum arquivo carregado por dois endereços (`/x.js` e `/x.js?v=2` viram dois módulos). | [g9] |

**Contrato do front no ar.** A 0003 pode acrescentar chave e função; nunca tirar, renomear ou mudar o sentido do que segue.
- `contacerta_eu`: `nome`.
- `contacerta_mes`: `mes`, `hoje`, `ajustes` (`comprometimento_bom`, `comprometimento_medio`, `investimento_bom`, `investimento_medio`), `resumo` (`renda`, `contas`, `sobra`, `pago`, `falta`, `qtd_contas`, `comprometimento`, `investimento`, `nivel_comprometimento`, `nivel_investimento`) e `lancamentos[]` (`id`, `tipo`, `nome`, `classe`, `valor`, `valor_pago`, `efetivo`, `vencimento`, `dia`, `parcela`, `parcelas`, `repeticao`, `situacao`, `pago_em`, `pago_por`, `estado`). `lancamentos[]` traz só linhas do mês pedido (linha de outro mês vai em chave nova) e `estado` só os valores de hoje: atrasado, hoje, amanha, aberto, pago, pulado.
- `contacerta_historico`: `ajustes` e `meses[]` (`mes`, `renda`, `contas`, `sobra`, `comprometimento`, `investimento`, `nivel_comprometimento`, `nivel_investimento`, `qtd_pagas`, `qtd_contas`).
- `contacerta_exportar`: as 12 chaves de hoje. `contacerta_salvar_ajustes`: devolve os 4 limites. Erro de acesso continua com "Sem acesso" no texto.
- `contacerta_reservar_avisos` (lido pela Edge Function): `ids`, `titulo`, `corpo`, `url` = `/#/mes/AAAA-MM`, `inscricoes`. Edge Function: `{acao: "chave"}` devolve `chave`; `{acao: "teste"}` devolve `enviados` e `erros` e o aviso de teste abre `/#/ajustes`.
- As 19 funções `public.contacerta_*` da 0001 com os mesmos parâmetros e o mesmo efeito para quem não manda campo novo.

### 2.9 Testes e capturas

| ID | Critério | Como verificar |
|---|---|---|
| T1 | `npm test` passa; nenhum teste ou assert de hoje apagado ou afrouxado sem equivalente; teste de contrato com a lista acima; a 0003, se existir, carregada em `tests/banco.mjs`. | [t1]; comparação com a cópia em `tests/artifacts/antes/` |
| T2 | `node tests/browser.mjs` passa em qualquer dia: data numa constante, a mesma no banco (`hoje(db, ...)`) e no navegador (`page.clock.setFixedTime`, fuso de São Paulo); passa duas vezes seguidas. | [t2]; nenhum `new Date()` sem argumento monta a massa |
| T3 | Massa inventada com a forma real: 24 contas e 13 receitas no mês, 11 contas num dia e 6 noutro, 2 parceladas, 3 ativos, nomes longos, valores de dezenas a alguns milhares de reais; mais um mês que fecha negativo e um mês vazio. | leitura do teste |
| T4 | Zero erro de console, zero resposta HTTP inesperada e zero requisição a `*.supabase.co`. Depois de uma recarga, o service worker busca `vendor/supabase.js` por fora do `page.route` e o teste falaria com a produção: usar `serviceWorkers: "block"` (ou `context.route`) onde o service worker não está em teste. | o próprio teste conta e falha |
| T5 | Cada linha de 2.7 e os critérios A9, A10, B7 e D7 têm passo no teste. Os outros critérios com "teste" na verificação entram no teste ou, se o plano disser quais, no script do supervisor. | leitura do teste contra esta lista |
| T6 | Capturas de uma rodada só, sem aviso curto de passo anterior por cima (menos a da baixa, que mostra o "Desfazer"), cobrindo o conjunto abaixo (nomes livres). | olhar as capturas e a hora de gravação |

Conjunto de capturas. Em 390 x 844, claro: entrar, código do autenticador, menu aberto, Resumo, Contas, Receitas, detalhe em aberto, detalhe pago, baixa com carimbo, nova conta, nova receita, Histórico, Ajustes e cada subtela, avisos ligados, avisos com "precisa instalar", convite de instalar, mês vazio, mês negativo. Escuro: menu, Resumo, Contas, detalhe. Em 320 px: menu, Resumo, Contas, nova conta, Ajustes. Áreas seguras forçadas: Contas e menu. Em 1280 px: Contas com o menu fixo.

## 3. Definição de pronto por fase

**Fase 1, análise.** Pronta quando:
- cada papel (front, back, produtividade, UX, designer, dev sênior) entregou o seu arquivo em `docs/repaginacao/`, mais este, em pt-BR e sem travessão;
- cada proposta diz o que muda, o que fica, o que sai e os riscos, e cita os IDs daqui que atende ou contesta (contestar com argumento);
- nenhum arquivo de código mudou: hashes do item 6.

**Fase 2, plano.** Pronta quando:
- `plano.md` traz: (a) seções, rotas e tela inicial, com o porquê na rotina dela; (b) tabela rota antiga → destino; (c) tabela item do briefing → onde mora → passo de teste, sem linha vazia; (d) metas de toques iguais ou melhores que as de 2.3; (e) migration: se precisa, o que acrescenta e por que o front no ar não quebra (contrato de 2.8); (f) tabela de textos da tela; (g) arquivos de cada papel e a ordem quando dois mexem no mesmo; (h) "fica para depois", com o que foi proposto e não entra; (i) orçamento de linhas;
- o estado de hoje copiado para `tests/artifacts/antes/` (capturas, `site/` e os 3 arquivos de `tests/`) antes da primeira rodada nova do teste: a pasta está fora do Git e a rodada sobrescreve as capturas;
- o supervisor conferiu o plano contra este arquivo e registrou no item 7 "plano conferido" ou as lacunas. Lacuna aberta trava a fase 3.

**Fase 3, implementação.** Pronta quando:
- o código segue o plano e os relatórios de front e back listam arquivos criados, alterados e apagados;
- [t1] passa, [t2] passa duas vezes e as capturas saem de uma rodada só;
- [g1] a [g10] limpos e [p1] igual à linha de base.

**Fase 4, revisão.** Pronta quando:
- designer e UX entregaram achados ligados a captura e a ID; o front corrigiu os aceitos; achado recusado tem motivo escrito;
- o dev sênior entregou o enxugamento (o que saiu, linhas antes e depois, script de sobras zerado) e os testes passaram de novo depois dele;
- o supervisor rodou o item 5 inteiro e registrou no item 7 "aceite" ou os bloqueios, cada um com ID e dono.

**Fase 5, publicação**, só com "aceite" no item 7:
- ordem: 0003 (se houver), Edge Function (se mudou), site;
- em produção: cada arquivo próprio do site com o mesmo sha256 da versão aceita, `/sw.js` respondendo 200 com o cache novo, CSP igual, tela de entrar sem erro de console em 390 px;
- no iPhone (Douglas ou Fabioli): o app instalado abre no layout novo depois de fechar e abrir; "Mandar teste" chega e o toque abre Ajustes;
- volta atrás anotada: reimplantar a versão anterior do Pages desfaz só a tela (a migration aditiva fica);
- entrega ao Douglas com o link e onde ficou cada coisa (se o ícone mudou: só troca reinstalando).

**Todo relatório traz:** arquivos criados, alterados, apagados ou renomeados; IDs atendidos; comandos rodados com o resultado copiado; e a frase "não publiquei, não rodei git, não usei ferramenta do Supabase".

## 4. Riscos que vou vigiar

| Risco | Sinal de alerta |
|---|---|
| Service worker servindo versão velha ou misturando versões | `CACHE` continua `contacerta-v1`; regra de `?v=` cumprida pela metade ou módulo importado por dois endereços; `Cache-Control: no-cache` some do `_headers`; depois de publicar, o app instalado abre no layout antigo mesmo após fechar e abrir; tela branca ou "is not a function" no console; `/sw.js` em produção sem 200. |
| Aviso já agendado (ou parado na central de notificações) abrindo rota que não existe | Plano sem a linha `#/mes/AAAA-MM`; app novo sem o ouvinte de `message` com `tipo: "abrir"`; `/#/mes/2027-01` abrindo o mês atual, tela vazia ou erro; URL do aviso trocada no banco; `start_url` trocado sem manter `#/mes` (o iPhone guarda o da instalação). |
| Gaveta prendendo a rolagem no iPhone | Trava do `body` que sobra depois de algum dos 5 fechamentos; gaveta e folha abertas juntas; só `overflow: hidden` como trava (no iOS o fundo rola assim mesmo); gaveta sem `overscroll-behavior: contain`; altura em `100vh` cortando o último item. |
| Migration quebrando o front no ar | `drop`, `rename`, `alter column` ou troca de tipo na 0003; `create or replace` de função existente com outros parâmetros (sobrecarga); chave do contrato tirada ou renomeada; linha de outro mês dentro de `lancamentos[]`; `estado` com valor novo; função nova sem `exigir()`, `revoke` e `grant`; 0001 ou 0002 com hash diferente; 0003 que não carrega no banco de teste. |
| Escopo inchado, contra o "mais simples" | Tela, campo, tabela ou dependência que não sai do pedido nem da lista do briefing sem passar por S1 (inclusive as 5 propostas de produtividade); dois jeitos para a mesma ação; gesto escondido; código acima de 1.600 linhas; proposta que só soma e não diz o que sai. |
| Ficar mais lento que hoje | Toques acima de 2.3; baixa exigindo abrir o menu; esqueleto a cada troca de seção no mesmo mês; mês escolhido perdido ao trocar de seção. |
| Teste dependendo do dia (já aconteceu em 24/12) | Massa montada com `new Date()`; passa hoje e falha amanhã; capturas de rodadas diferentes (hoje `tests/artifacts` mistura 23/12 e 29/12). |
| Teste falando com o Supabase de produção | Requisição a `*.supabase.co` durante o teste; recarga com o service worker ativo e o dublê do Supabase fora do caminho. |
| Perda calada do que existe no código e não está na lista | Some: recarga ao voltar para o app, baixa otimista com volta atrás, trava contra toque duplo, aviso de login sem acesso, sessão expirada levando a Entrar, "Agora não" por 7 dias, Esc e troca de rota fechando a folha. |
| Foco e leitor de tela na gaveta | Foco escapando para trás da gaveta; ao fechar, foco no topo da página; `aria-expanded` parado; seção atual sem `aria-current`; alvo menor que 44 px. |
| Densidade real quebrando o layout | Valor ou "n/N" cortado em 320 px (já acontece hoje); linha quebrando em 3; massa de teste pequena (hoje 12 contas e 3 receitas). |
| Aviso curto atrapalhando | Cobrindo campo, botão, gaveta ou última linha; "Desfazer" sumindo antes de 6 s. |
| Dois agentes no mesmo arquivo | Front e back mexendo em `tests/browser.mjs`, `tests/banco.mjs` ou `site/app.js` sem ordem no plano; relatório sem lista de arquivos; arquivo sumido ou renomeado sem aviso. |
| Dado real vazando | Nome de cliente ou valor da casa em teste, captura ou documento; agente lendo o banco de produção; captura do app em produção salva na pasta. |
| Produção tocada antes do aceite | [p1] com hash diferente da linha de base antes do aceite; relatório citando wrangler, `apply_migration`, `execute_sql` ou deploy. |

## 5. Roteiro da conferência final

Comandos no Git Bash, de dentro de `d:/the new ads/conta-certa`:

```bash
# [i1] integridade: iguais ao item 6 (o _headers só pode mudar para ficar mais restrito)
sha256sum site/vendor/supabase.js supabase/migrations/0001_estrutura.sql supabase/migrations/0002_agendamento.sql site/_headers
# [i2] arquivos: comparar com a lista do item 6
find . -path ./node_modules -prune -o -path ./tests/artifacts -prune -o -type f -print | sort
# [g1] travessão: caractere ou entidade HTML só na linha da regra no briefing; escape de JS nenhum no site
LC_ALL=C.UTF-8 grep -rnP '\x{2014}|&md[a]sh;' site supabase docs tests README.md --exclude-dir=vendor --exclude-dir=artifacts
grep -rnF '\u2014' site --exclude-dir=vendor
# [g2] The New Ads: vazio
grep -rniE 'new ads|thenewads|ff6a00|ffa24d|0a0a0a|clash|switzer|space grotesk' site --exclude-dir=vendor
# [g3] script inline, handler inline, eval: vazio
grep -nE '<script>|<script[^>]*>[^<]' site/index.html; grep -nE '\son[a-z]+=|eval\(|new Function' site/*.js site/index.html
# [g4] origens: só o Supabase e o xmlns do SVG
grep -noE "https?://[^\"' )]+" site/*.js site/*.css site/index.html site/manifest.json
# [g5] sobras: vazio
grep -nE 'console\.log|debugger|TODO|FIXME' site/*.js
# [g6] fontes: vazio
grep -rnE '@font-face|\.woff2?|\.ttf|fonts\.googleapis|fontshare' site --exclude-dir=vendor
# [g7] palavras: só em comentário
grep -niE 'lançamento|transaç' site/*.js
# [g8] barra de abas: vazio
grep -n 'class="abas"' site/app.js
# [g9] versão: regra de ?v= do plano, sem endereço duplo; CACHE diferente de contacerta-v1; no-cache mantido
grep -n '?v=' site/index.html site/*.js; grep -n 'const CACHE' site/sw.js; grep -n 'Cache-Control' site/_headers
# [g10] migration: ler cada linha que aparecer
ls supabase/migrations; grep -niE '\bdrop\b|\brename\b|alter\s+column|data\s+type|create\s+or\s+replace' supabase/migrations/0003*.sql
# [c1] orçamento e [c2] sintaxe
wc -l site/*.js site/estilo.css
for f in site/*.js; do node --check "$f" || echo "FALHOU $f"; done
# [t1] banco e [t2] telas, duas vezes
npm test
node tests/browser.mjs && node tests/browser.mjs
# [p1] produção intocada até o aceite: hash do item 6
curl -s https://contacerta-casa.pages.dev/app.js | sha256sum
```

Passo a passo:
1. Ler `plano.md`, as propostas e os relatórios; montar a lista ID → evidência; anotar o que cada relatório diz que criou, apagou ou renomeou.
2. [i1] e [i2]: toda diferença na lista de arquivos tem dono num relatório (F2, H6, H9).
3. [g1] a [g10]: varredura; ler cada linha que aparecer em [g7], [g9] e [g10] (H2 a H4, H10, D9, E6, F3, A1).
4. Script de sobras (classe CSS sem uso, `data-acao` sem `case` e o contrário, função sem uso, cor fora dos tokens) e script de contraste (pares de texto, claro e escuro): tudo zero e contraste ok (F3, E3, E5).
5. [c1] e [c2] (F4, F6).
6. [t1]: todos passam; conferir que existem o teste de contrato, o da URL do aviso e o de acesso às funções novas (T1, H6, A10).
7. [t2]: passa duas vezes; ler o teste e marcar cada ID coberto (T5); conferir data fixa (T2), massa (T3) e o contador de `*.supabase.co` (T4).
8. Abrir todas as capturas (T6) e conferir A1, A2, A5, A7, B1 a B5, D1, D2, D4, D5, D12, E1 a E4, E8, E9, mais o lado a lado com `tests/artifacts/antes/` (E2).
9. Refazer C1 a C12 pelo passo a passo do teste e anotar cada número.
10. O que o teste não cobrir: script Playwright próprio no scratchpad, com o servidor do teste e `serviceWorkers: "block"`, para rotas antigas e mensagem do service worker (A9, A10), os 5 fechamentos da gaveta com rolagem e foco (A3, A4), alvos de 44 px (D1) e movimento reduzido (E7).
11. 0003, se existir: ler linha a linha contra o contrato de 2.8 e o padrão da 0001 (H6).
12. [p1]: produção com o hash da linha de base (H5).
13. Dados reais: ler testes, capturas e documentos novos (H7, H8).
14. Registrar no item 7 cada ID como "ok" ou "falhou", com a evidência. Aceite só com todos os bloqueantes ok e os alertas justificados; cada bloqueio volta ao papel dono, com o ID.

## 6. Linha de base (29/12/2026)

```text
# nunca mudam (sha256 inteiro)
84ee9bf45695c1dd3ba1595b6bcfb0f09672434631351ffc8ebe9140545d5ff6  site/vendor/supabase.js
4c795d8bfb05dc17c68ad1296ccb700026bd2c93119c06ebc29ff776fd8ad617  supabase/migrations/0001_estrutura.sql
19a88d08a8bc247e4a11124517b0b0449dd2acf6165a7335e4566177cf6d75bc  supabase/migrations/0002_agendamento.sql
40f2b64b520c571692e003677c7af4b15844df36ee624bcb54ad70f210949191  site/_headers (só pode ficar mais restrito)
# não mudam na fase 1 (16 primeiros caracteres)
50130abe84637644 site/app.js
30ebb68f8dc4830f site/estilo.css
19dd7b154f691890 site/index.html
79bbdf67ad272844 site/instalar.js
602da8104bf2210d site/sw.js
a13af92089358a22 site/manifest.json
b66a9088fab1f80f supabase/functions/conta-certa/index.ts
60f1c5ae663cd668 supabase/functions/conta-certa/push.ts
36c6871abd3566b9 tests/browser.mjs
c57c5eb17df4295d tests/database.test.mjs
e8b14071a26e0cfb tests/banco.mjs
fe24953d91acb303 package.json
# produção hoje: app.js igual ao local
50130abe8463764407fa416702cf52c1cb0240849a00a2b3d0e61ffe4165db86  https://contacerta-casa.pages.dev/app.js
```

- Produção: `index.html` com `?v=1` em `estilo.css`, `instalar.js` e `app.js`; `sw.js` com `contacerta-v1`; CSP igual ao `_headers`.
- Arquivos (fora `node_modules` e `tests/artifacts`): `.gitignore`, `README.md`, `package.json`, `package-lock.json`, `scripts/gerar-icones.mjs`, `docs/repaginacao/` (briefing e propostas); `site/`: `_headers`, `app.js`, `estilo.css`, `icone.svg`, `icons/` (4 PNG), `index.html`, `instalar.js`, `manifest.json`, `sw.js`, `vendor/README.txt`, `vendor/supabase.js`; `supabase/functions/conta-certa/`: `index.ts`, `push.ts`; `supabase/migrations/`: `0001_estrutura.sql`, `0002_agendamento.sql`; `tests/`: `banco.mjs`, `browser.mjs`, `database.test.mjs`.
- Números: `site/*.js` mais `estilo.css` = 1.377 linhas (app 899, instalar 49, sw 56, css 373); `npm test` 5 de 5; `tests/browser.mjs` quebra desde 24/12 em "tirar só deste mês"; 2 contas inteiras na primeira tela em 390 x 844; massa do teste com 12 contas e 3 receitas; classes sem uso `.num`, `.oculto`, `.seta:disabled`; 7 controles abaixo de 44 px (D1); "1/3" cortado em 320 px; aviso curto cobrindo campos de folha; capturas misturando rodadas de 23/12 e 29/12.

## 7. Registro do supervisor

- 29/12/2026, fase 1: critérios escritos e linha de base registrada. Lidas as propostas que já existiam (produtividade, UX, auditoria do dev sênior):
  - conta "valor muda" perdendo a baixa em um toque (pergunta da produtividade): aceito nas condições de S2;
  - tela inicial: fica para o plano; as metas de 2.3 valem para qualquer escolha;
  - tirar o `?v=` dos arquivos próprios (dev sênior): aceito; H10 cobra o resultado, não o mecanismo;
  - `confirm()` nativo (dev sênior) ou confirmação própria (UX): os dois passam em D8; decide o plano;
  - corte do menu fixo no computador (900 px na UX, 932 px no dev sênior): os dois passam em A5.
- Plano conferido: pendente.
- Aceite final: pendente.
