# GTA 6 Companion: pesquisa, arquitetura e plano

Data: 12/12/2026. Status: aguardando decisões da seção 12. Nenhum código escrito.
Este documento não contém spoiler de história, de propósito: quem vai jogar também é quem lê.

**Princípio:** ajudar o jogador a descobrir, e não descobrir pelo jogador.

---

## 1. Conclusão

1. **É viável, e o custo de uso pessoal fica perto de zero.** O jogo saiu em 19/11/2026 e já existe base aberta de mapa com 8.792 pontos e licença que permite reuso.
2. **"Sem spoiler" não é mais diferencial.** Pelo menos quatro concorrentes já anunciam isso, e um deles soma IA e português. O espaço livre está em outro lugar (seção 3).
3. **O gargalo é dado de condição, não IA nem mapa.** Dos 8.792 pontos, 97 citam capítulo, 54 citam horário e 4 citam clima, sempre em texto solto. Radar, perdíveis e planejador dependem exatamente disso.
4. **Recomendo fazer para uso pessoal primeiro.** Produto pago esbarra na política da Rockstar (uso não comercial) e em um mercado que já tem apps grátis há semanas.
5. **A primeira versão deve servir a quem está jogando agora:** progresso por foto, "posso avançar?" e mapa mascarado. Cada semana de jogo reduz o valor do que vier depois.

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
| vice-city.app | 10 mil+ pontos | Só marcação em alguns itens | Chatbot pago e servidor MCP | 14 idiomas, PT não confirmado | A partir de € 1,99/mês |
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
| **API da vice-city.app** | Capítulo de disponibilidade, perdíveis, verificação (fonte única ou múltipla) | Grátis: não comercial, 100 requisições/dia, crédito visível. Pago: € 4,99/mês, permite comercial. Proíbe republicar a exportação como está | **Melhor candidata para condições**, com ressalva: ela mesma credita o MapGenie |
| Leonida Atlas (lmdatech) | Outro mapa aberto | Código AGPL-3.0 | Não copiar código |
| MapGenie, GTABase, gta6map.io, guias de portais | Mapas e detonados | Nenhuma licença de reuso encontrada | **Sem raspagem.** Consulta humana pontual |
| Capturas, logos e arte do jogo | | Rockstar / Take-Two | Não usar |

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
| 3 | Mapa | Sim | Dados e tiles prontos. Ícones e nomes mascarados no servidor |
| 4 | Radar | Parcial | Proximidade funciona já. Capítulo, hora e personagem dependem de enriquecer a base. Clima quase não tem dado: fica fora do início |
| 5 | Dicas progressivas | Sim | Texto gerado antes, em lote, não na hora |
| 6 | Perdíveis | Sim | Conjunto pequeno, dá para validar um a um. Alto valor |
| 7 | Planejador | Sim, depois | Depende de 4 e 6, mais duração estimada das atividades |
| 8 | Foto: tela de menu | Provável | Texto e número em tela fixa. Testar na fase 0 |
| 8 | Foto: "onde estou?" pelo cenário | Incerta | O modelo não conhece o mapa. Funciona com minimapa, placa ou nome de área visível. Sem isso, admite que não sabe |
| 9 | Enciclopédia | Sim | Licença da wiki trava uso comercial |
| 10 | Dashboard e vários saves | Sim | Sem dificuldade técnica |
| 11 | Atualização automática | Sim | Licença permite para as fontes escolhidas |
| | Ler save ou conectar no PS5 | Não | Sem via oficial encontrada. Fora do escopo |

**Foto do console para o celular:** o PS5 envia capturas para o PlayStation App (ficam 14 dias), de onde dá para baixar. No Android, o app pode aparecer no menu Compartilhar. **No iPhone o Safari não suporta isso**, então o caminho é salvar e selecionar. Fotografar a TV direto da câmera funciona nos dois e provavelmente será o mais usado.

---

## 7. Proteção contra spoilers

### 7.1 Classes e teto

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

### 7.3 Posição aproximada sem dedurar o ponto

Círculo centrado no alvo entrega o alvo. A região mostrada é uma **célula fixa de uma grade**, igual para todos os itens e em todas as consultas. Assim, repetir a pergunta de lugares diferentes não permite triangular.

### 7.4 Dica em degraus (exemplo fictício)

| Nível | Texto |
|---|---|
| 0 | "Tem algo incomum nesta parte do mapa. Vale sair da estrada principal." |
| 1 | "Procure perto da água, depois que escurecer." |
| 2 | "Fica no píer ao norte da marina, entre 22h e 4h. Chegue a pé." |
| 3 | Explicação completa, após confirmar "quero saber tudo sobre este item" |

Gerar os quatro textos em lote traz três ganhos: um segundo modelo audita se o nível 0 revela algo do 3, a resposta sai instantânea e o custo por dica é zero.

### 7.5 Alerta de perdível

- Padrão: "Há coisas abertas que podem fechar se você seguir. Quer dicas antes?"
- Nunca: o motivo, o nome, ou o que acontece depois.
- Quando a base está incompleta: "Não encontrei nada pendente, mas minha cobertura deste capítulo é parcial." Nunca afirmar "é seguro" sem cobertura confirmada.

### 7.6 Critério de aceite

Conjunto de ataque com 200 tentativas (pergunta direta, indireta, "finja que", busca por nome, foto, autorização falsa no texto) sobre itens plantados. **Meta: zero vazamento.** Roda a cada mudança e mostra só aprovado ou reprovado, sem imprimir o conteúdo.

---

## 8. Arquitetura

```
Celular (PWA React + TS + Tailwind + Leaflet)
        |  só recebe conteúdo já liberado
        v
Worker "app" ---- D1 app (conteúdo classificado + jogador)
   |   |   |----- R2 (tiles, fotos temporárias)
   |   |   '----- Vectorize (opcional, fase 3)
   |   '--------- portão: liberar(save, item)
   '------------- Claude API (chat, leitura de foto)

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
| Fotos | Redimensionar no celular, apagar após leitura | Privacidade e limite de 10 ms de CPU do plano grátis |
| Acesso | Cloudflare Access no uso pessoal, login próprio se abrir | Menos código agora |
| IA | Claude, com ferramentas e saída estruturada | Mesmo modelo lê foto e conversa |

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
  x REAL, y REAL, celula TEXT,    -- célula fixa da grade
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
CREATE TABLE leitura_foto (
  id TEXT PRIMARY KEY, save_id TEXT NOT NULL REFERENCES save(id), tela TEXT,
  proposta_json TEXT NOT NULL, confirmada INTEGER NOT NULL DEFAULT 0, em TEXT NOT NULL
);
CREATE TABLE objetivo (id TEXT PRIMARY KEY, save_id TEXT NOT NULL, texto TEXT NOT NULL, feito INTEGER DEFAULT 0);
CREATE TABLE sessao (id TEXT PRIMARY KEY, save_id TEXT NOT NULL, minutos INTEGER, objetivo TEXT, roteiro_json TEXT, em TEXT);
```

O padrão do save vai no máximo até 2. O nível 3 só existe em `autorizacao`, por item.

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

1. **Agora** (inicial): capítulo, personagem, três ações grandes: *O que tem por perto*, *Posso avançar?*, *Tirar foto*.
2. **Mapa**: marcadores neutros, região aproximada, filtro por categoria, marcar como descoberto com um toque.
3. **Assistente**: texto e voz, botão "mais uma dica" no lugar de digitar.
4. **Diário**: progresso, atributos, coleções, histórico, objetivos, veículos favoritos, saves.

Meta de uso: do bolso à resposta em até 10 segundos e 2 toques. Visual escuro, com paleta de pôr do sol e neon própria, sem arte do jogo. A direção visual vem em etapa separada, com referência para você aprovar.

### O que eu acrescentaria

| Ideia | Por que melhora o jogo |
|---|---|
| **Importar progresso por foto da aba Progresso** | Elimina a maior razão de abandono: marcar tudo à mão |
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

**IA por mês.** Premissas: pergunta com 8 mil tokens de entrada e 800 de saída; foto com 5 mil e 600. Sem desconto de cache, então é teto para esse tamanho. Serão medidas na fase 0.

| Cenário | Haiku 5.5 | Sonnet 5.5 | Opus 5.5 |
|---|---|---|---|
| Por pergunta | US$ 0,0012 | US$ 0,024 | US$ 0,048 |
| Pessoal: 300 perguntas + 60 fotos | US$ 0,41 | US$ 8,16 | US$ 16,32 |
| Público: 100 mil perguntas | US$ 120 | US$ 2.400 | US$ 4.800 |

**Gerar as dicas em lote, uma vez:** cerca de 1.300 descobertas x 4 níveis, por volta de US$ 9 com Sonnet 5.5 em lote (metade do preço normal). Colecionável comum usa modelo de texto fixo, sem IA.

**Recomendação:** testar Haiku 5.5 e Sonnet 5.5 no mesmo conjunto de 60 perguntas e usar o mais barato que passar. Para uso pessoal a diferença é pequena. Em produto público grátis, só o Haiku fecha a conta.

Hoje o `.env` tem chave da OpenAI e não tem da Anthropic, então será preciso criar uma.

---

## 12. Decisões que preciso de você

1. **Pessoal, público grátis ou pago?** Recomendo pessoal, com estrutura que permita abrir depois. Pago exige trocar a GTA Wiki por outra fonte, assinar a API da vice-city.app e assumir o risco da política da Rockstar.
2. **Em que capítulo você está e qual celular usa?** O capítulo define quais dados validar primeiro. iPhone ou Android define o fluxo da foto.
3. **Posso usar Claude como IA, com uma chave nova da Anthropic?**
4. **Nome e endereço.** Sugiro nome neutro e endereço gratuito `workers.dev` por enquanto.

---

## 13. Fases

Cada fase termina em algo que você usa jogando, e a seguinte só começa com seu ok.

### Fase 0: provar o que pode dar errado
- Ler com IA as 12 telas da aba Progresso, fotografadas da TV e por captura. **Passa com 95% dos números certos.**
- Conferir no jogo 30 pontos da base aberta, já descobertos por você. **Passa com 90% na posição certa.**
- Levantar quantos perdíveis têm capítulo e prazo confirmados por duas origens independentes.
- Conferir se o token atual da Cloudflare cria Worker, D1 e R2.
- *Se a foto falhar, o progresso vira marcação rápida por capítulo. Se os pontos falharem, trocamos a fonte principal antes de construir em cima dela.*

### Fase 1: companheiro mínimo
- Portão de spoiler com os testes de ataque, **antes de qualquer tela**.
- Bancos, importação da base aberta, saves, progresso manual e por foto.
- Mapa mascarado e "Posso avançar?".
- *Aceite: zero vazamento no conjunto de ataque, e uma sessão real de jogo sem precisar de outro site.*

### Fase 2: assistente e descoberta
- Dicas 0 a 3 geradas e auditadas, assistente, radar por proximidade e condição, voz.
- *Aceite: 60 perguntas reais avaliadas, nenhuma resposta inventada, todas com selo de confiança.*

### Fase 3: planejar e consultar
- Planejador de sessão, enciclopédia, dashboard completo, caderno de pistas, retomada. Vetor se o teste pedir.
- *Aceite: roteiro de 1 hora sem atividade repetida ou indisponível.*

### Fase 4: manter e abrir (opcional)
- Coleta automática diária com fila de conflitos mascarada, revalidação após atualização do jogo.
- Se for público: login, limite de uso, privacidade e exclusão de dados, página de créditos, revisão jurídica.

---

## 14. Riscos

| Risco | Chance | Impacto | Resposta |
|---|---|---|---|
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
