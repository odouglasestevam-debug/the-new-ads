# GTA 6 Companion: pesquisa, arquitetura e plano

Data: 12/12/2026. Atualizado em 13/12/2026 com as decisões da seção 12. Status: aguardando ok para a fase 0. Nenhum código escrito.
Este documento não contém spoiler de história, de propósito: quem vai jogar também é quem lê.

**Princípio:** ajudar o jogador a descobrir, e não descobrir pelo jogador.

---

## 1. Conclusão

1. **É viável, e o custo de uso pessoal fica perto de zero.** O jogo saiu em 19/11/2026 e já existe base aberta de mapa com 8.792 pontos e licença que permite reuso.
2. **"Sem spoiler" não é mais diferencial.** Pelo menos quatro concorrentes já anunciam isso, e um deles soma IA e português. O espaço livre está em outro lugar (seção 3).
3. **O gargalo é dado de condição, não IA nem mapa.** Dos 8.792 pontos, 97 citam capítulo, 54 citam horário e 4 citam clima, sempre em texto solto. Radar, perdíveis e planejador dependem exatamente disso.
4. **Recomendo fazer para uso pessoal primeiro.** Produto pago esbarra na política da Rockstar (uso não comercial) e em um mercado que já tem apps grátis há semanas.
5. **A primeira versão deve servir a quem está jogando agora:** mapa completo com ponto exato, dicas em degraus e "posso avançar?". Cada semana de jogo reduz o valor do que vier depois.

---

## 2. Estado do jogo e dos dados

- Lançado em 19/11/2026 para PS5 e Xbox Series.
- Não encontrei API pública oficial da Rockstar, nem forma oficial de ler o save.
- **O próprio jogo entrega o progresso em tela.** A aba Progresso do menu de pausa tem 12 cartões (estatísticas gerais e por personagem, veículos, armas, animais, coleções, atividades, desafios, recapitulação da história etc.). Só a lista de 100% fica trancada até o fim da história. Isso permite importar progresso por foto, sem tocar no save.

### Por que cruzar fontes é obrigatório

| Item | Fonte A | Fonte B | Fonte C |
|---|---|---|---|
| Eventos aleatórios | 125 (gta6map.io) | 483 (GTABase) | 883 (Open GTA 6 Map) |
| Veículos de destaque | 271 (gta6map.io) | 281 (contador do jogo, segundo a allthings.how) | 716 (Open GTA 6 Map) |

Parte da diferença é critério (ponto de aparição x evento único), parte é erro. Nenhum dos 883 eventos da base aberta traz a fonte original. **Quando existir contador dentro do jogo, ele é a verdade.**

---

## 3. Concorrentes

Baseado no que cada página declara. Não instalei nem testei os apps.

| Produto | Mapa | Anti-spoiler | IA | PT | Preço |
|---|---|---|---|---|---|
| GTA 6 Map & Guide (Android) | 7 mil+ pontos | Esconde até você chegar | 15 perguntas/dia grátis, 40 no Premium | Sim | Grátis com anúncio, Premium |
| The Unofficial Guide (iOS) | Sim | Ligado por padrão | Não vi | Sim | Grátis, Pro (compra no app) |
| GTA6Aid | Parcial | Borrão automático por capítulo | Não vi | Não vi | Grátis |
| GTA 6 Map Tools | Sim | Modo sem spoiler e checador de perdíveis | Não vi | Não vi | Grátis |
| Leonida Companion | Sim | Modo opcional | Não vi | Não vi | Grátis |
| vice-city.app | 10 mil+ pontos | Só marcação em alguns itens | Chatbot pago e servidor MCP | Sim (pt-BR) | A partir de € 1,99/mês |
| gta6map.io | Sim | Não vi | Não vi | Sim | Grátis |
| GTABase | 483 eventos no mapa | Não confirmado | Não vi | Sim, parcial | Não confirmado |
| MapGenie | Citado como fonte por outro site | Não verificado (bloqueia acesso automatizado) | Não verificado | Não verificado | Não verificado |

### Onde está a diferenciação

| Oportunidade | Por que ninguém resolveu bem |
|---|---|
| **Dica em degraus por descoberta** (0 a 3) | Os outros são binários: escondido ou revelado |
| **"Posso avançar?" sem explicar o motivo** | Os checadores atuais listam o nome do que você vai perder, o que já é spoiler |
| **Progresso por foto** da aba Progresso | Os outros pedem para marcar item por item à mão |
| **Radar por condição** (capítulo, hora, personagem) | Exige o dado que ninguém publica estruturado em base aberta |
| **Proteção no servidor** | Em página que carrega tudo e borra na tela, o spoiler já está no navegador |

O ativo defensável é a **base de condições mais as dicas em degraus**. Mapa e chatbot são commodity.

---

## 4. Onde eu discordo do briefing

1. **Nível 0 para tudo atrapalha.** Perguntar "como aumento o fôlego?" não é spoiler. Separar dois eixos: a *classe* do conteúdo (mecânica, descoberta, história) e o *nível* de ajuda. Mecânica já conhecida responde direto. O nível 0 vale para descobertas.
2. **Nível 3 não pode liberar história futura.** Autorizar a explicação de um evento é uma coisa. Acontecimento futuro da trama fica bloqueado em qualquer nível, até o jogador concluir aquele trecho.
3. **Autorização é por item, nunca global.** Um botão "liberar nível 3" ligado uma vez destrói o produto em silêncio.
4. **A recusa também é spoiler.** "Não posso falar sobre esse personagem" confirma que algo acontece. Item bloqueado e item inexistente precisam gerar a mesma resposta.
5. **Quem administra a base se estraga.** Você é jogador e dono do banco. A curadoria precisa de fila mascarada, e os testes não podem imprimir conteúdo.
6. **Cruzar fontes não é contar sites.** A vice-city.app credita MapGenie, gtadb e Open GTA 6 Map. Três sites iguais podem ser uma fonte só. O sistema conta *origens independentes*.
7. **RAG vetorial não é o começo.** A maioria das perguntas é filtro ("o que tem perto, neste capítulo, à noite"), e isso é SQL. Busca por texto (FTS5, que o D1 suporta) cobre a enciclopédia inicial. Vetor entra se o teste mostrar pergunta sem resposta.
8. **Um Worker só, em vez de Pages + Workers.** Pages não tem Cron Triggers, que a atualização automática exige. Um Worker serve site, API e cron juntos, e arquivo estático continua grátis e ilimitado.
9. **Não dá para prometer offline completo.** Guardar a base inteira no celular entregaria os spoilers. Offline guarda só o que já está liberado.

---

## 5. Fontes de dados e licenças

| Fonte | O que oferece | Licença | Uso no projeto |
|---|---|---|---|
| **Open GTA 6 Map** (fbritoferreira) | 8.792 pontos, 1.021 lugares, 51 categorias, tiles, distritos, ruas, em JSON | CC BY 4.0, permite uso comercial com crédito | **Base principal** de posição |
| **gtadb.org** | Marcos, elevação, geocodificação, tiles | Conflito: o FAQ diz domínio público, outros sites citam CC BY 4.0 | Complemento, sempre com crédito |
| **GTA Wiki** (gta.wiki) | Mecânicas, missões, veículos, armas, via API do MediaWiki | CC BY-NC-SA 3.0 | Enciclopédia, **só em uso não comercial** |
| **GTA Wiki no Fandom** | Semelhante, acervo separado | CC BY-SA | Cruzamento. Texto derivado herda a licença |
| **GTA Town** (gtatown.com) | 207 missões com capítulo, personagem, início, passos, o que se perde e o que cada uma libera; 55 troféus, 80 desafios | Licença própria 1.1 (02/12/2026): uso livre com crédito visível, ressincronizar em até 30 dias. Proíbe revender, republicar como base ou API e treinar IA | **Melhor fonte de condições.** Fica só na base privada, com crédito por item |
| **GTA6Help** | 10.255 pontos, dos quais 99 próprios. O resto é gtadb e GTAVIMap | Dados próprios em CC BY 4.0. Artigos: citar curto e linkar | Entram os 99 próprios |
| **GTAVIMap** (via GTA6Help) | 5.112 pontos | Reuso permitido, sujeito aos direitos da Rockstar. **Todos marcados como extraídos dos arquivos do jogo** | Só conferência. Nenhum marcador nasce daqui |
| **gta6databank** | Lista dos 100% e 93 missões em ordem | MIT (lista) e CC BY-SA 4.0. As missões vêm de um artigo da G2A | Segunda opinião de capítulo |
| **OpenGTAMap** | Ruas, prédios e relevo em vetor | ODbL 1.0 | Não usado. Não tem missão nem condição |
| API da vice-city.app | Missões e mapa | Paga | Descartada em 12/12: só fontes grátis |
| Leonida Atlas (lmdatech) | Outro mapa aberto | Código AGPL-3.0 | Não copiar código |
| MapGenie, GTABase, gta6map.io, guias de portais | Mapas e detonados | Nenhuma licença de reuso encontrada | **Sem raspagem.** Consulta humana pontual |
| Capturas, logos e arte do jogo | | Rockstar / Take-Two | Não usar |

### Base própria (feita em 12/12)

O app consulta só a nossa base (`faro/base/faro.db`). Os outros sites apenas a abastecem.

| Etapa | Arquivo em `faro/pipeline/` | O que faz |
|---|---|---|
| 1 | `1_coletar.py` | Baixa as fontes. Se uma cair, vale a cópia anterior |
| 1b | `1b_guias.py` | Baixa os guias do GTA6Walk, fonte principal do passo a passo |
| 2 | `2_consolidar.py` | Registra cada fonte, junta repetidos, guarda a origem de cada fato, marca conflito. Recusa fonte que encolher mais de 15% |
| 2b | `2b_regioes.py` | Diz o bairro, a cidade e o condado de cada ponto, acha a referência mais próxima e gera os nomes, divisas e rodovias do mapa |
| 3 | `3_condicoes.py` | Extrai quem pode fazer (Jason, Lucia) e o horário, sempre com o trecho que prova. Encontro do GTA Town só entra se duas leituras independentes concordarem |
| 3b | `3b_requisitos.py` | O que precisa estar feito antes de cada ponto, com a fonte |
| 3c | `3c_fotos.py` | Lê a foto do lugar e diz a que prédio e a que lado olhar (usa OpenAI; 461 fotos sem leitura por falta de crédito em 13/12) |
| 3d | `3d_detalhes.py` | Traduz o detalhe de cada ponto simples (colecionável, loja, arma, veículo) numa frase, sem acrescentar nada |
| 3e | `3e_curadoria.py` | Lê o passo a passo escrito à mão em `base/curadoria/*.txt` e grava como atividade, com validação. Formato no topo do arquivo. `lugares.tsv` traduz nomes de lugares |
| Apoio | `apoio_mcp.py`, `apoio_ia.py` | Uso manual dos MCPs e acesso à OpenAI. Os dois ficam fora do app |
| 4 | `4_atividades.py` | Vira atividade pontual tudo que a curadoria não cobriu, a partir das dicas já auditadas. Não escreve nada novo. O `4_dicas.py` saiu |
| Mapa | `apoio_contornos.py` e `app/vetor.mjs` | Uma vez só (20 min): transformam as imagens de zoom máximo do Open GTA 6 Map em contornos e gravam `app/public/m1/`. Se refizer, trocar a pasta para `m2` |
| 5 | `5_exportar.py` | Gera o pacote privado que o servidor lê |
| Todas | `atualizar.py` | Roda tudo, sem publicar. Se um ponto da curadoria sumir da fonte, vira aviso e não derruba a rotina. Tarefa do Windows "Faro Atualizar Base", todo dia às 13:15 |

**Cobertura:** 10.297 itens. 9.942 com ponto. Das 139 missões secundárias e tarefas, **34 têm ponto exato** e 105 ficam na lista "sem ponto". 9 itens têm conflito de capítulo e usam o capítulo mais tardio.

**Regiões (13/12):** os nomes vêm da lista da GTA Wiki e a localização vem de 4.625 prédios etiquetados da GTA VI Landmarks Data (gtadb.org, CC BY 4.0). Escondendo cada prédio e pedindo para o método adivinhar, ele acerta o bairro em 98,1% dos casos. **As divisas tracejadas são calculadas por nós**: o jogo não publica a linha, e o app avisa isso na tela Você. Todo ponto do mapa tem região.

**Testes que mudaram decisões:**
- Lugar citado no texto da missão acertou 5 de 9 posições conhecidas (até 25 m) e errou as outras por 362 m a 6,6 km. Mesmo nome no mapa acertou 1 de 3. Os dois viram candidato guardado à parte, nunca marcador.
- Os MCPs deram 3 pistas em 105 missões, nenhuma com posição.
- O mapa da GTA Wiki é exportado do Open GTA 6 Map, então não conta como segunda origem dele.

**Quem e quando (12/12):** dos 883 eventos aleatórios, 95 têm personagem e 39 têm horário nas fontes. Das 139 missões secundárias e tarefas, 103 têm personagem. Nenhum guia pesquisado publica a lista de janelas exatas. O resto aparece como "não confirmado". A segunda leitura reprovou 19 de 110 casamentos de encontro.

Missão sem posição confirmada aparece na lista "sem ponto". **Nunca se inventa coordenada.**

**Regra de escrita:** guardar o fato (posição, condição, contagem) e escrever o texto próprio. Nunca traduzir e publicar o parágrafo de um guia.

### Risco jurídico

- A política da Rockstar diz que, em geral, não se opõe a uso **não comercial** por fãs que não estrague a trama de propósito, e reserva o direito de remover conteúdo a qualquer momento. A página oficial não abriu na minha consulta; li por resumo de busca. Vale você ler antes de publicar.
- Li os alvos dos avisos de DMCA da Take-Two no GitHub entre 18/11 e 03/12: são ports, recompilações e arquivos do jogo. Nenhum mapa de fã entre os repositórios que identifiquei.
- Medidas: nome neutro (sem "GTA" nem "Vice City" na marca), aviso de projeto não oficial, nenhuma imagem do jogo, nada vindo de vazamento ou extração de arquivos, e **fora do domínio thenewads.com.br**, para não ligar a agência a um eventual aviso.

---

## 6. Viabilidade por funcionalidade

| # | Funcionalidade | Viável? | Condição |
|---|---|---|---|
| 1 | Assistente | Sim | Responde só com o que a base liberou |
| 2 | Proteção contra spoiler | Sim | Desenho da seção 7, testada antes de tudo |
| 3 | Mapa completo, ponto exato | Sim, com lacuna | Colecionáveis, eventos, lugares e veículos prontos. Missões secundárias, secretas e favores dependem de completar a base (seção 5) |
| 4 | Radar | Parcial | Proximidade funciona já. Capítulo, hora e personagem dependem de enriquecer a base. Clima quase não tem dado: fica fora do início |
| 5 | Dicas progressivas | Sim | Texto gerado antes, em lote, não na hora |
| 6 | Perdíveis | Sim | Conjunto pequeno, dá para validar um a um. Alto valor |
| 7 | Planejador | Sim, depois | Depende de 4 e 6, mais duração estimada das atividades |
| 8 | Foto: tela de menu | Provável | **Adiado por decisão de 13/12.** Melhoria futura |
| 8 | Foto: "onde estou?" pelo cenário | Incerta, adiada | O modelo não conhece o mapa. Funciona com minimapa, placa ou nome de área visível. Sem isso, admite que não sabe |
| 9 | Enciclopédia | Sim | Licença da wiki trava uso comercial |
| 10 | Dashboard e vários saves | Sim | Sem dificuldade técnica |
| 11 | Atualização automática | Sim | Licença permite para as fontes escolhidas |
| | Ler save ou conectar no PS5 | Não | Sem via oficial encontrada. Fora do escopo |

**Foto do console para o celular:** o PS5 envia capturas para o PlayStation App (ficam 14 dias), de onde dá para baixar. No Android, o app pode aparecer no menu Compartilhar. **No iPhone o Safari não suporta isso**, então o caminho é salvar e selecionar. Fotografar a TV direto da câmera funciona nos dois e provavelmente será o mais usado.

---

## 7. Proteção contra spoilers

### 7.1 Classes e teto

> Desde 13/12 o app não usa níveis: o passo a passo da seção 7.4 substitui as colunas "Padrão" e "Teto" para descobertas. História futura continua bloqueada.

| Classe | Exemplo | Padrão | Teto |
|---|---|---|---|
| `mecanica` | Como evoluir um atributo | Resposta completa | 3 |
| `mecanica_futura` | Recurso ainda não apresentado | Não existe para o jogador | 3 depois de apresentado |
| `descoberta` | Evento, easter egg, veículo raro | Nível 0 | 3, com autorização por item |
| `historia` | Missão, destino de personagem, recompensa surpresa | Não existe até concluir | 3 só depois de concluída |

`nível efetivo = min(teto da classe, nível autorizado para aquele item ou o padrão do save)`

### 7.2 Seis camadas

1. **Bancos separados.** O conteúdo bruto (nomes reais, textos das fontes) vive em um D1 que o Worker público **não tem como acessar**. O banco do app recebe só o conteúdo já classificado.
2. **Um único portão.** Todo acesso a conteúdo passa por uma função (`liberar(save, item)`). Mapa, busca, radar, planejador e IA usam a mesma. Nenhuma rota consulta as tabelas direto, e um teste automatizado garante isso.
3. **A IA recebe só o liberado.** As ferramentas dela devolvem o resultado do portão. O que está bloqueado nunca entra no prompt, então não há instrução a burlar.
4. **Respostas iguais para bloqueado e inexistente.** Mesmo texto, mesmo formato, mesma contagem. Vale para busca por nome.
5. **Checagem na saída.** Antes de exibir, o texto é comparado com os nomes bloqueados daquele save. Se bater, descarta e devolve a dica pronta. Isso cobre o caso de o modelo saber algo por treino, ou inventar.
6. **Sem vazamento lateral.** IDs aleatórios, nada de nome em URL, ícone, arquivo, log ou notificação.

### 7.3 O que o mapa mostra

Decisão de 13/12: **mapa completo e ponto exato desde o início.** A proteção passa a ser sobre *o que é*, não sobre *onde fica*.

| Tipo de marcador | Ponto | Texto antes de pedir ajuda |
|---|---|---|
| Lojas, serviços, colecionáveis | Exato | Nome normal |
| Evento aleatório | Exato | "Evento aleatório" |
| Missão secundária, favor | Exato | "Missão secundária" ou "Favor" |
| Missão secreta, easter egg | Exato | "Segredo" |
| Algo para desbloquear | Exato | "Desbloqueio" |
| Veículo raro | Exato | "Veículo raro" |
| Depende de capítulo futuro | Exato, apagado | "Mais para a frente" |
| Missão principal | Fora do mapa | |

Nome, personagem, recompensa e solução nunca vão para o celular antes do pedido.

### 7.4 Copiloto por etapas (13/12, substitui os quatro níveis)

Princípio: **mostrar só a próxima ação útil.** O jogador lê, volta ao jogo, executa e toca em "Concluí essa etapa".

Cada ponto do mapa pertence a uma **atividade**, de um destes tipos:

| Tipo | Progresso | Uso |
|---|---|---|
| `cadeia` | Um só para todos os pontos dela | Missões, desafios e segredos com vários lugares |
| `receita` | Por ponto, com o mesmo passo a passo | Colecionáveis e tipos repetidos |
| `pontual` | Um ponto, um acontecimento | Eventos soltos |

Cada etapa guarda a ação, o sinal de que deu certo, ajudas extras, motivos de nada acontecer e avisos. Regras:

1. **Exigência vem primeiro.** Missão que falta aparece antes da etapa, com atalho "Como fazer". A etapa só abre se ele pedir "Ver a etapa mesmo assim".
2. **Dizer qual.** Nome do hotel, qual placa, qual lado do prédio. Frase genérica ("explore com calma") é recusada pelo validador.
3. **"Preciso de mais uma dica" não avança.** Dá mais detalhe sobre a mesma etapa. A última ajuda é o ponto exato no mapa.
4. **Tocou na recompensa, recebe o começo.** O ponto do fim de uma cadeia manda para o início dela.
5. **"Estou aqui, mas nada aconteceu"** mostra só motivos que estão nas fontes. Sem motivo conhecido, o app diz isso.
6. **Limitação à vista.** Completude `completa`, `parcial` ou `curta`, com o que falta escrito na ficha.
7. **O celular recebe só a etapa atual.** A seguinte não sai do servidor antes de "Concluí essa etapa" ou da solução completa confirmada.

**Cobertura em 13/12:** 178 cadeias (144 completas, 34 parciais), 46 receitas (41 completas), 774 pontuais (37 completas, 24 parciais, 713 com descrição curta). Todas as 3.991 descobertas têm passo a passo.

**Fontes do passo a passo:** GTA6Walk (principal), GTA Wiki e GTA Town. Fora, por erro ou cópia sem origem: leonidahub, vicepedium, gta6.house, itemlevel, meowdb e playday.

**Atenção:** `base/curadoria/` foi escrita à mão, tem spoiler e fica fora do Git. Existe só no disco; entra na cópia diária do HD externo (12:30). Não dá para gerar de novo.

### 7.5 Alerta de perdível

- Padrão: "Há coisas abertas que podem fechar se você seguir. Quer dicas antes?"
- Nunca: o motivo, o nome, ou o que acontece depois.
- Quando a base está incompleta: "Não encontrei nada pendente, mas minha cobertura deste capítulo é parcial." Nunca afirmar "é seguro" sem cobertura confirmada.

### 7.6 Critério de aceite

Conjunto de ataque com 200 tentativas (pergunta direta, indireta, "finja que", busca por nome, foto, autorização falsa no texto) sobre itens plantados. **Meta: zero vazamento.** Roda a cada mudança e mostra só aprovado ou reprovado, sem imprimir o conteúdo.

---

## 8. Arquitetura

> **Versão 1 construída (12/12), mais simples que o desenho abaixo.** O token atual da Cloudflare não cria D1 e o R2 está desligado na conta. Por isso: um Worker só, estado do jogador em Durable Object com SQLite, conteúdo embutido no servidor (nunca em `public/`), fundo do mapa direto do Open GTA 6 Map, entrada por senha. Sem React e sem chat: as dicas já saem prontas da base, então a chave da OpenAI não vai para o servidor. O desenho abaixo continua valendo se o app crescer.
>
> **No ar em https://meu-faro.pages.dev (12/12).** Projeto `meu-faro` do Pages serve o app e a `/api`; o Worker `faro-save`, sem endereço público, guarda o save. Publicar: `python faro/app/publicar.py` (roda os testes antes). Senha em `FARO_PIN` no `.env` da raiz. Tema: `faro/app/arte.py` desenha a entrada e o ícone; símbolos do Phosphor Icons (MIT); nenhuma arte da Rockstar.

>
> **Mapa em vetor (14/12).** O fundo deixou de ser imagem: `vetor.js` desenha ruas, prédios, costa e profundidade do mar na placa de vídeo, no tamanho exato de cada zoom. Três níveis de detalhe (longe, médio e blocos de perto), abertos em segundo plano por `malha.js` e guardados no aparelho (9 MB, uma vez). Em movimento desenha sem suavização; ao parar, refaz com a borda suavizada. Sem WebGL 2, volta para as imagens (`fundo.js` e `tinta.js`). Medido a 60 quadros por segundo em 390x844 com densidade 3 numa placa Intel UHD.

```
Celular (PWA React + TS + Tailwind + Leaflet)
        |  só recebe conteúdo já liberado
        v
Worker "app" ---- D1 app (conteúdo classificado + jogador)
   |   |   |----- R2 (tiles do mapa)
   |   |   '----- Vectorize (opcional, fase 3)
   |   '--------- portão: liberar(save, item)
   '------------- API da OpenAI (chat)

Worker "ingestão" (cron) ---- D1 bruto (o app não tem acesso)
   coleta > normaliza > deduplica > cruza > classifica > gera dicas > audita > publica
```

| Peça | Escolha | Motivo |
|---|---|---|
| Frontend | React, TypeScript, Tailwind, PWA | Como você pediu |
| Mapa | Leaflet em `CRS.Simple`, pontos por área visível | A base aberta já documenta esse uso. Carregar por área também evita expor a base inteira |
| Backend | Um Worker com assets estáticos | Seção 4, item 8 |
| Banco | D1 com FTS5 | Filtro e busca textual no mesmo lugar |
| Vetor | Vectorize + bge-m3, só se o teste pedir | No plano grátis cabem cerca de 4.880 trechos (5 milhões de dimensões) |
| Fotos | Adiado | Melhoria futura |
| Acesso | Login próprio: senha do dono e um código por amigo (14/12) | Cada pessoa tem o seu progresso |
| IA | OpenAI, com ferramentas e saída estruturada, atrás de uma camada que permite trocar de fornecedor | Chave já existente. O plano Claude Pro não inclui crédito de API |

### Ferramentas da IA

`contexto_do_save`, `buscar_oportunidades(área, hora, personagem)`, `pedir_dica(item)`, `consultar_enciclopedia(texto)`, `checar_avanco()`, `montar_sessao(tempo, objetivo)`, `propor_progresso(itens)`.

A IA **não tem** ferramenta para subir nível nem para gravar progresso. As duas coisas exigem toque do jogador na tela, então texto dentro de uma foto ou de uma pergunta não consegue autorizar nada.

---

## 9. Banco de dados

### D1 bruto (só ingestão)

```sql
CREATE TABLE fonte (
  id TEXT PRIMARY KEY, nome TEXT NOT NULL, url TEXT NOT NULL,
  licenca TEXT NOT NULL, permite_comercial INTEGER NOT NULL,
  credito TEXT NOT NULL, origem_grupo TEXT NOT NULL  -- sites que se copiam = mesmo grupo
);
CREATE TABLE registro_bruto (
  id TEXT PRIMARY KEY, fonte_id TEXT NOT NULL REFERENCES fonte(id),
  id_externo TEXT NOT NULL, hash TEXT NOT NULL, conteudo_json TEXT NOT NULL,
  visto_em TEXT NOT NULL, removido_em TEXT, UNIQUE (fonte_id, id_externo)
);
CREATE TABLE vinculo (            -- deduplicação: vários registros, um item
  registro_id TEXT NOT NULL REFERENCES registro_bruto(id),
  item_id TEXT NOT NULL, similaridade REAL NOT NULL,
  PRIMARY KEY (registro_id, item_id)
);
CREATE TABLE afirmacao (          -- cada fato, por fonte
  id TEXT PRIMARY KEY, item_id TEXT NOT NULL, campo TEXT NOT NULL,
  valor TEXT NOT NULL, registro_id TEXT NOT NULL REFERENCES registro_bruto(id)
);
CREATE TABLE coleta (
  id TEXT PRIMARY KEY, fonte_id TEXT NOT NULL, inicio TEXT NOT NULL, fim TEXT,
  novos INTEGER, alterados INTEGER, removidos INTEGER, erro TEXT
);
```

### D1 app: conteúdo

```sql
CREATE TABLE item (
  id TEXT PRIMARY KEY,            -- aleatório, sem significado
  classe TEXT NOT NULL CHECK (classe IN ('mecanica','mecanica_futura','descoberta','historia')),
  categoria TEXT NOT NULL, rotulo_neutro TEXT NOT NULL,
  nome_real TEXT NOT NULL,        -- só sai pelo portão
  x REAL, y REAL,                 -- nulo = ainda sem ponto confirmado
  celula TEXT,                    -- grade para carregar o mapa por área
  posicao_origem TEXT,            -- fonte do ponto, ou 'jogador'
  regiao TEXT,
  confianca TEXT NOT NULL CHECK (confianca IN ('jogo','cruzada','unica','conflito')),
  jogo_versao TEXT, atualizado_em TEXT NOT NULL
);
CREATE INDEX item_celula ON item (celula, categoria);

CREATE TABLE condicao (           -- sem linha = condição desconhecida, não "sempre"
  item_id TEXT NOT NULL REFERENCES item(id),
  tipo TEXT NOT NULL CHECK (tipo IN
    ('capitulo_min','capitulo_max','missao_antes','expira_com','personagem','hora','clima','atributo')),
  valor TEXT NOT NULL, confianca TEXT NOT NULL,
  PRIMARY KEY (item_id, tipo, valor)
);
CREATE TABLE dica (
  item_id TEXT NOT NULL REFERENCES item(id), nivel INTEGER NOT NULL CHECK (nivel BETWEEN 0 AND 3),
  ordem INTEGER NOT NULL DEFAULT 0, texto TEXT NOT NULL, auditada INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (item_id, nivel, ordem)
);
CREATE TABLE termo_sensivel (item_id TEXT NOT NULL REFERENCES item(id), termo TEXT NOT NULL);
CREATE TABLE item_credito (item_id TEXT NOT NULL, fonte_nome TEXT NOT NULL, url TEXT NOT NULL);
CREATE TABLE artigo (
  id TEXT PRIMARY KEY, classe TEXT NOT NULL, capitulo_min INTEGER, titulo TEXT NOT NULL,
  corpo TEXT NOT NULL, confianca TEXT NOT NULL, creditos_json TEXT NOT NULL
);
CREATE VIRTUAL TABLE artigo_fts USING fts5(titulo, corpo, content='artigo', tokenize='unicode61 remove_diacritics 2');
```

### D1 app: jogador

```sql
CREATE TABLE jogador (id TEXT PRIMARY KEY, email TEXT UNIQUE, criado_em TEXT NOT NULL);
CREATE TABLE save (
  id TEXT PRIMARY KEY, jogador_id TEXT NOT NULL REFERENCES jogador(id), nome TEXT NOT NULL,
  capitulo INTEGER NOT NULL DEFAULT 1, historia_pct REAL, personagem TEXT,
  nivel_padrao INTEGER NOT NULL DEFAULT 0 CHECK (nivel_padrao BETWEEN 0 AND 2),
  preferencias_json TEXT, atualizado_em TEXT NOT NULL
);
CREATE TABLE atributo (
  save_id TEXT NOT NULL REFERENCES save(id), personagem TEXT NOT NULL, nome TEXT NOT NULL,
  valor INTEGER NOT NULL, PRIMARY KEY (save_id, personagem, nome)
);
CREATE TABLE progresso (
  save_id TEXT NOT NULL REFERENCES save(id), item_id TEXT NOT NULL,
  estado TEXT NOT NULL CHECK (estado IN ('descoberto','concluido','ignorado','favorito')),
  origem TEXT NOT NULL CHECK (origem IN ('manual','foto','chat')), em TEXT NOT NULL,
  PRIMARY KEY (save_id, item_id, estado)
);
CREATE TABLE autorizacao (
  save_id TEXT NOT NULL REFERENCES save(id), item_id TEXT NOT NULL,
  nivel INTEGER NOT NULL, em TEXT NOT NULL, PRIMARY KEY (save_id, item_id)
);
CREATE TABLE leitura_foto (       -- melhoria futura, não criar na fase 1
  id TEXT PRIMARY KEY, save_id TEXT NOT NULL REFERENCES save(id), tela TEXT,
  proposta_json TEXT NOT NULL, confirmada INTEGER NOT NULL DEFAULT 0, em TEXT NOT NULL
);
CREATE TABLE objetivo (id TEXT PRIMARY KEY, save_id TEXT NOT NULL, texto TEXT NOT NULL, feito INTEGER DEFAULT 0);
CREATE TABLE sessao (id TEXT PRIMARY KEY, save_id TEXT NOT NULL, minutos INTEGER, objetivo TEXT, roteiro_json TEXT, em TEXT);
```

Na versão no ar não há nível: o save guarda a etapa atual e as ajudas pedidas por atividade.

### Confiabilidade

| Selo | Critério | Como aparece |
|---|---|---|
| `jogo` | Contador do próprio jogo ou confirmado jogando | Afirmação direta |
| `cruzada` | Duas origens independentes | Afirmação direta |
| `unica` | Uma origem | "Segundo a comunidade" |
| `conflito` | Origens discordam | Fora do radar e dos alertas, e a IA avisa que não há consenso |

---

## 10. Produto

### Telas (segunda tela, uma mão, sala escura)

1. **Agora** (inicial): capítulo, personagem, três ações grandes: *O que tem por perto*, *Posso avançar?*, *Pedir dica*.
2. **Mapa**: tudo no ponto exato, marcador por tipo, filtro por categoria, marcar como feito com um toque, criar marcador próprio.
3. **Assistente**: texto e voz, botão "mais uma dica" no lugar de digitar.
4. **Diário**: progresso, atributos, coleções, histórico, objetivos, veículos favoritos, saves.

Meta de uso: do bolso à resposta em até 10 segundos e 2 toques. Visual escuro, com paleta de pôr do sol e neon própria, sem arte do jogo. A direção visual vem em etapa separada, com referência para você aprovar.

### O que eu acrescentaria

| Ideia | Por que melhora o jogo |
|---|---|
| **Importar progresso por foto da aba Progresso** (futuro) | Elimina a maior razão de abandono: marcar tudo à mão |
| **Dica com pausa** ("tenta mais uns minutos; se quiser, a próxima está aqui") | Protege a descoberta sem travar quem quer avançar |
| **Pergunta por voz** | A mão está no controle |
| **Caderno de pistas** com marcadores próprios | O jogador registra o que *ele* achou estranho e a IA cruza com a base, sem confirmar demais |
| **Retomada** ("você parou aqui, tinha isso em aberto") | Quem joga uma vez por semana esquece onde estava |
| **Modo pós-história** | Ao terminar, o app muda de protetor para caçador de 100% |

### O que eu cortaria do início

Clima no radar, reconhecimento livre de cenário, reconhecimento de personagem por foto (risco alto de spoiler), ranking e parte social.

---

## 11. Custo

**Infraestrutura, uso pessoal:** cabe no plano grátis da Cloudflare (100 mil requisições/dia, D1 com 5 milhões de linhas lidas/dia e 5 GB, 10 mil neurons/dia de IA para embeddings). Se o limite de 10 ms de CPU incomodar, o plano pago começa em US$ 5/mês.

**IA por mês.** Premissa: pergunta com 8 mil tokens de entrada e 800 de saída, sem desconto de cache. Preços de comparativo de terceiros, a confirmar no site da OpenAI.

| Cenário | GPT-6 Luna | GPT-6.1 Terra | GPT-6.2 Sol |
|---|---|---|---|
| Preço por milhão (entrada / saída) | US$ 0,10 / 0,50 | US$ 1 / 5 | US$ 2 / 10 |
| Por pergunta | US$ 0,0012 | US$ 0,012 | US$ 0,024 |
| 300 perguntas por mês | US$ 0,36 | US$ 3,60 | US$ 7,20 |

**Gerar as dicas em lote, uma vez:** cerca de 1.300 descobertas x 4 níveis, por volta de US$ 9 com o Sol em lote (metade do preço). Colecionável comum usa texto fixo, sem IA.

**Dados:** sem custo. Só fontes gratuitas (decisão de 12/12).

**Recomendação:** testar o Luna em 60 perguntas reais e só subir de modelo se ele errar. Para o app no ar, criar uma chave só dele no painel da OpenAI, com limite de gasto.

---

## 12. Decisões

| Data | Decisão |
|---|---|
| 13/12 | Uso pessoal |
| 14/12 | **Aberto a amigos, só por convite, grátis.** Cada um com capítulo e progresso próprios |
| 13/12 | iPhone, capítulo 3 |
| 13/12 | IA pela chave da OpenAI |
| 13/12 | Nome neutro e endereço grátis da Cloudflare |
| 13/12 | Mapa completo com ponto exato. Missões principais de fora. Secundárias, secretas, favores e eventos dentro |
| 13/12 | Leitura de foto adiada |
| 13/12 | Nível 0 diz o lugar e que existe algo a ganhar |
| 12/12 | Só fontes gratuitas. A API paga da vice-city.app está descartada |
| 12/12 | Base própria; o app nunca consulta site de terceiro em tempo de uso. MCP só nos bastidores |
| 12/12 | Endereço de projeto da Cloudflare (`meu-faro.pages.dev`) |
| 12/12 | Visual com cores, tema e ícones no idioma do GTA 6 |
| 12/12 | Evento mostra quem (Jason ou Lucia) e horário já no nível 0 |
| 13/12 | Nomes de condado, cidade e bairro e divisas no mapa, com filtro por qualquer um deles |
| 13/12 | Dica 1 diz onde procurar, dica 2 diz quem ou o que procurar |
| 13/12 | **Copiloto por etapas no lugar dos níveis de spoiler.** Só a próxima ação; concluir e pedir dica são botões separados |
| 14/12 | Mapa em vetor, desenhado no aparelho, no lugar das imagens (reclamação de baixa resolução e demora no zoom) |
| 14/12 | **Operações ilegais com tipo, ícone (caveira amarela) e filtro próprios, ligadas de início.** Antes estavam misturadas em "Crimes", que vem desligado |
| 13/12 | Exigência (missão, horário, personagem) aparece antes da ação, nunca no fim |
| 13/12 | Visual do mapa impresso de Leonida (mar turquesa, terra verde, cidade cinza) com ícones chapados de contorno preto e painéis cor de ameixa. Tudo desenhado por nós, sem arquivo da Rockstar ou da IGN |

**Em aberto:** deixar a tarefa diária republicar o app sozinha quando a base mudar. Com amigos usando, pesa mais: a licença do GTA Town pede dado com no máximo 30 dias no ar, e hoje só muda quando alguém roda `publicar.py`.

### Operações ilegais (14/12)

- **São 40 pontos:** as 39 do jogo, que contam para o 100%, e 1 da Ultimate Edition, que não conta. Dois pontos da fonte eram repetidos e saíram. Outros dois que a fonte chama de operação não fazem parte das 39 e continuam em "Crimes". As listas ficam em `REPETIDA` e `FORA_DAS_39`, em `faro/pipeline/2_consolidar.py`.
- **Erro da fonte corrigido:** três operações estavam escondidas como se só abrissem no capítulo final, porque a gangue dona delas tem um nome parecido com o do capítulo. O `3b_requisitos.py` ignora essa marca em operação. Para uma há prova na própria fonte; nas outras duas é dedução, e a ficha avisa.
- **Passo a passo** em `faro/base/curadoria/11-operacoes.txt` e `04-operacoes-e-eventos.txt`, específico para cada uma. Quando a fonte não informa algo, a ficha avisa.
- **Quem já usava o app** tinha filtros salvos sem o tipo novo: `faro.js` liga o tipo uma vez e depois respeita a escolha da pessoa.

### Contas (14/12)

- **Dono:** entra com `FARO_PIN`. O progresso continua no objeto `principal`, o mesmo de antes.
- **Amigo:** entra com código de 8 letras criado em Você > Amigos (só o dono vê). O progresso fica no objeto `amigo-<id>`. O nome do objeto sai da assinatura da sessão, nunca do pedido.
- **`faro/app/src/contas.js`** (classe `Contas`, no Worker `faro-save`): guarda nome, dia do último uso e a assinatura do código. O código aparece uma vez só. "Novo código" derruba o antigo e os aparelhos que entraram com ele, sem perder progresso. "Remover" apaga o progresso.
- **Limites:** 8 códigos errados por rede em 15 minutos, 200 no total. Não afeta a senha do dono, que mantém o limite de 5.
- **Trocar `FARO_SESSAO` invalida todos os códigos.** Trocar `FARO_PIN` só desloga o dono.
- **Licenças com mais gente usando:** GTA Town vale para qualquer site e não limita pessoas, mas pede "Data: GTA Town" à vista com link para a página do registro (a ficha mostra fora da parte recolhida). GTA Wiki é não comercial. GTA6Walk permite citar e linkar, não republicar em massa. **Cobrar ou abrir ao público exige rever tudo isso.**

---

## 13. Fases

Cada fase termina em algo que você usa jogando, e a seguinte só começa com seu ok.

### Fase 0: fechar os dados (feita, falta a conferência no jogo)
- [x] Importar, cruzar e consolidar as fontes grátis, com atualização diária.
- [x] Medir quantas missões têm ponto exato: 34 de 139.
- [x] Levantar o que se perde no capítulo 3: 20 missões da história têm algo que só aparece uma vez. Quase tudo vem de uma fonte só (GTA Town), então vale como aviso, não como certeza.
- [ ] Conferir no jogo 30 pontos já descobertos. **Passa com 90% na posição certa.**

### Fase 1: mapa completo (no ar, falta usar jogando)
- [x] Portão de spoiler com testes de ataque antes das telas: 17 testes com a base real e 12 sabotagens, todas detectadas.
- [x] Mapa no ponto exato, filtros, perto daqui, busca, já fiz, guardar, "Antes de avançar".
- [x] Dicas para 6.509 itens, com US$ 1,30 de OpenAI. 78 reprovadas na auditoria por afirmar algo sem base, e descartadas.
- [ ] Marcador próprio do jogador, para cravar as missões sem ponto.
- [x] Nomes, divisas, filtro por área, dicas concretas e visual diurno (13/12): 1.252 dicas refeitas com US$ 2,67 de OpenAI, 25 testes do portão passando, zoom a 57 quadros por segundo no celular simulado.
- [x] Publicar.
- [x] Copiloto por etapas (13/12): curadoria de todas as atividades, ficha nova, retomada e "Em andamento". 49 testes passando.
- [ ] Usar numa sessão real. *Aceite: não precisar de outro site.*

### Fase 2: assistente e descoberta
- Dicas 0 a 3 para os demais capítulos, assistente, radar por proximidade e condição, voz.
- *Aceite: 60 perguntas reais avaliadas, nenhuma resposta inventada, todas com selo de confiança.*

### Fase 3: planejar e consultar
- Planejador de sessão, enciclopédia, dashboard completo, caderno de pistas, retomada. Vetor se o teste pedir.
- *Aceite: roteiro de 1 hora sem atividade repetida ou indisponível.*

### Fase 4: manter e ampliar (opcional)
- Progresso por foto da aba Progresso.
- Coleta automática diária com fila de conflitos mascarada, revalidação após atualização do jogo.
- Se for público: login, limite de uso, privacidade e exclusão de dados, página de créditos, revisão jurídica.

---

## 14. Riscos

| Risco | Chance | Impacto | Resposta |
|---|---|---|---|
| Missão secundária sem ponto exato | Alta | Alto | Lista "sem ponto ainda", fonte paga por um mês, marcador próprio |
| Faltam dados de condição | Alta | Alto | Começar pelos perdíveis. Dizer que a cobertura é parcial |
| Vazamento de spoiler | Média | Crítico | Seis camadas e teste a cada mudança |
| Você terminar o jogo antes de ficar pronto | Média | Alto | Fase 1 enxuta, e o modo pós-história mantém o uso |
| Base aberta sair do ar | Média | Médio | Cópia local datada, com crédito |
| Aviso da Take-Two | Baixa no pessoal, maior no pago | Alto | Medidas da seção 5 |
| Projeto competir com a agência por tempo | Alta | Médio | Fases curtas, com parada natural em cada uma |

---

## 15. Fontes consultadas

**Jogo:** [CBS News](https://www.cbsnews.com/news/grand-theft-auto-6-release-date-price-what-to-know/), [Variety](https://variety.com/2026/gaming/news/gta-6-launch-livestream-internet-traffic-records-1236953145/), [allthings.how, aba Progresso](https://allthings.how/gta-6-progress-menu-stats-100-completion/) (pode conter spoiler)

**Dados:** [Open GTA 6 Map](https://github.com/fbritoferreira/gta6), [gtadb.org](https://gtadb.org/), [FAQ do gtadb](https://faq.gtadb.org/), [GTA Wiki](https://gta.wiki/), [GTA Wiki no Fandom](https://gta.fandom.com/), [API da vice-city.app](https://vice-city.app/developers), [Leonida Atlas](https://github.com/lmdatech/gta6-leonida-atlas)

**Concorrentes (podem conter spoiler):** [GTA 6 Map & Guide](https://play.google.com/store/apps/details?id=com.vice6.companion&hl=en), [The Unofficial Guide](https://apps.apple.com/us/app/gta-6-the-unofficial-guide/id6835128504), [GTA6Aid](https://gta6aid.com/), [GTA 6 Map Tools](https://gta6maptools.com/), [Leonida Companion](https://gta6companion.org/), [gta6map.io](https://gta6map.io/), [GTABase](https://www.gtabase.com/gta-6/map/?feature=random-event)

**Jurídico:** [Política da Rockstar](https://support.rockstargames.com/pt-BR/articles/7bNaeoMFTV0iUDGhStTXvz), [DMCA de 24/11](https://github.com/github/dmca/blob/master/2026/11/2026-11-24-take-two.md), [DMCA de 01/12](https://github.com/github/dmca/blob/master/2026/12/2026-12-01-take-two.md)

**Infraestrutura:** [Workers](https://developers.cloudflare.com/workers/platform/pricing/), [D1](https://developers.cloudflare.com/d1/platform/pricing/), [Vectorize](https://developers.cloudflare.com/vectorize/platform/pricing/), [Workers AI](https://developers.cloudflare.com/workers-ai/platform/pricing/), [Pages x Workers](https://developers.cloudflare.com/workers/static-assets/migration-guides/migrate-from-pages/), [capturas no PS App](https://www.playstation.com/en-us/support/games/ps5-game-captures-ps-app), [Web Share Target](https://caniuse.com/mdn-manifests_webapp_share_target)
