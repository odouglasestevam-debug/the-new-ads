---
name: arcan-conteudo
description: Cria os posts e carrosséis do Instagram da Arcan TCG no padrão da marca (manual v4, preto e branco, Archivo) e entrega as imagens prontas numa pasta por mês, uma subpasta por post, com legenda. Puxa produto, preço, estoque e foto da loja Shopify, recorta o fundo das fotos e confere tudo antes de entregar. Use quando o Douglas pedir "post da Arcan", "carrossel da Arcan", "conteúdo da Arcan", "conteúdo do mês da Arcan", "faz os posts da Arcan", "Instagram da Arcan" ou mandar uma pauta da linha editorial da Arcan para produzir.
---

# Conteúdo do Instagram da Arcan TCG

Produz posts estáticos e carrosséis da Arcan a partir de um `roteiro.json` por post. O motor desta skill monta o HTML no padrão da marca, renderiza em PNG 1080 x 1350, confere preço, estoque, travessão e encaixe, e gera uma folha de conferência por post.

## Ler antes (sempre)

1. `clientes/arcan/conteudo/linha-editorial-instagram.md`: pilares, ritmo, voz, regras e calendário
2. `clientes/arcan/docs/design-guide.md`: cores, tipografia e elementos do manual v4
3. `clientes/arcan/CLAUDE.md`: estado da loja (pendências que mudam a copy, como a recusa de cartão)

## Regras que não mudam

- **Sem cabeçalho e sem rodapé na arte** (Douglas, 03/12/2026). Nada de selo de pilar (LOJA, LEILÃO...), rótulo de série ou categoria ("GUIA DE PRESENTE · NATAL"), contador de slide, endereço do site ou logo e lobo pequeno nos cantos. A arte só tem conteúdo: título, texto, produto ou carta, preço e a chamada. Isso vale mesmo onde o manual de marca ainda mostra assinatura no canto e selo
- **A logo só aparece no fechamento do carrossel** (o símbolo grande, centralizado) e em post institucional. O lobo em marca d'água, gigante e quase invisível, pode entrar em slide de texto
- **Identidade é a da logo:** preto `#0A0A0A` e branco `#F2F2F2`, cinzas de apoio, Archivo. Nada do site (laranja, pêssego, lima, Barlow, Manrope), nenhuma cor de destaque, brilho, degradê ou névoa. Destaque é a etiqueta invertida, uma vez por slide
- **O feed alterna fundo preto e branco a cada post.** O carrossel inteiro usa o fundo do post e só o fechamento inverte. Antes de definir, perguntar ou conferir qual foi o fundo do último post publicado
- **Tudo real:** produto da loja com estoque, foto da loja ou da mesa da Arcan. Nunca arte oficial baixada, nunca imagem gerada por IA, nunca produto sem estoque
- **Preço e estoque saem do catálogo do dia**, não da memória. Rodar o `catalogo.py` antes de cada lote
- **Texto:** sem travessão, voz de colecionador para colecionador, nunca prometer valorização. Capa com até 12 palavras. Uma chamada por post. Legenda com até 5 hashtags
- **Fato sobre Pokémon e TCG** (data, número de carta, conteúdo de embalagem) só com fonte. O que depende do Lucas (regra do leilão, conteúdo exato de um produto) vai para a lista de pendências do mês

## Fluxo

### 1. Planejar o lote e pedir tudo de uma vez

Montar a lista de posts (data, pilar, tema, capa e fundo), seguindo o calendário e os pesos da linha editorial. Anunciar o plano e pedir numa mensagem só o que não dá para descobrir sozinho: fundo do último post, foto de carta avulsa, agenda de live, regra do leilão, prazo de entrega. O que faltar vira pendência no LEIA-ME, nunca invenção no slide.

### 2. Atualizar o catálogo e o banco de imagens

```bash
python .claude/skills/arcan-conteudo/motor/catalogo.py
```

Lê os produtos ativos pela Admin API (app cc-os, credenciais `ARCAN_SHOPIFY_*` no `.env`) e grava `clientes/arcan/conteudo/_imagens/catalogo.json`. Baixa a foto de cada produto novo em `_imagens/produtos/_original/` e grava o recorte sem fundo em `_imagens/produtos/<handle>.png`. O site bloqueia acesso automático (403 do Cloudflare), por isso o catálogo vem da API e não do `products.json` público.

**Recortes:** tolerância 8 (com 28 o recorte come a arte quase branca da caixa). 15 produtos usam o recorte limpo à mão que veio dos anúncios de dezembro: **não rodar `--forcar`** sem necessidade, porque ele refaz todos e perde esses ajustes. Problemas conhecidos:
- `etb-chaos-rising-us`: a foto original tem fundo desfocado, não branco. Não usar até ter outra foto
- `box-celebracao-de-30-anos-com-poster-pt-br`: a arte branca encosta na borda e o recorte vaza. **Só em post de fundo branco**

Recorte novo: conferir numa folha antes de usar. Carta avulsa e foto da mesa entram em `_imagens/cartas/` com nome claro.

### 3. Escrever o roteiro

Uma pasta por post (carrossel ou estático): `clientes/arcan/conteudo/<AAAA-MM>/<NN>-<tema>/roteiro.json`. Modelo completo em [referencia/roteiro-exemplo.json](referencia/roteiro-exemplo.json) e posts reais em `clientes/arcan/conteudo/2026-12/`.

```json
{
  "titulo": "nome interno do post",
  "pilar": "loja | leilao | ao-vivo | pokemon | guia-tcg",
  "data": "2026-12-04",
  "fundo": "preto | branco",
  "slides": [ { "tipo": "capa", "...": "..." } ],
  "legenda": ["parágrafo 1 (gancho)", "parágrafo 2", "chamada"],
  "hashtags": ["#pokemontcg", "#pokemontcgbrasil"]
}
```

**Marcação no texto:** `\n` quebra a linha, `[[texto]]` vira a etiqueta invertida, `**texto**` vira negrito.

**Tipos de slide:**

| tipo | Campos | Uso |
|---|---|---|
| `capa` | `titulo`, `texto`, `produtos` (2 ou 3 handles, o do meio fica maior), `tamanho`, `dados` | primeiro slide |
| `texto` | `titulo`, `paragrafos`, `numero` (número gigante embaixo, ex. "1996"), `marcos` (lista curta separada por losango), `tamanho` | contexto, história, regra. Lobo em marca d'água por padrão |
| `produtos` | `titulo`, `texto`, `produtos` (1 a 3 objetos `{handle, nome, dado, preco}`) | vitrine. 3 produtos viram linhas; 1 ou 2 viram painéis lado a lado |
| `lista` | `titulo`, `texto`, `itens` (`[{t, d}]`) | passo a passo e guia numerado |
| `destaque` | `titulo`, `texto`, `produto`, `fatos`, `preco_texto`, `preco_rotulo` | um produto grande com fatos e preço embaixo |
| `fechamento` | `titulo`, `texto`, `garantias`, `cta`, `simbolo` (false tira o lobo) | último slide, fundo invertido |
| `loja` | `dados`, `titulo`, `tamanho`, `produto` (handle), `garantias`, `cta`, `cta_seta` | **post estático** de produto: produto grande à direita, preço grande, garantias e botão no rodapé |
| `cartas` | `dados`, `titulo`, `texto`, `cartas` (2 a 4 `{imagem, nome, dados, valor}`, imagem relativa a `_imagens/`) | **post estático** com foto de carta da mesa: arrematados, prévia, Pokémon |
| `institucional` | os mesmos do `fechamento` | **post estático** de data ou aviso da marca, com o símbolo e no fundo do próprio post |

**Post estático** é um roteiro com um slide só (`"formato": "estatico"` no roteiro, só para leitura). Além de `loja`, `cartas` e `institucional`, os tipos `texto`, `lista`, `produtos` e `destaque` também servem e aceitam a chamada no rodapé: `cta` (texto do botão), `cta_estilo: "linha"` (contornado; sem ele é cheio), `cta_seta: true` e `cta_texto` (frase curta à esquerda do botão). Exemplos reais em `clientes/arcan/conteudo/2026-12/05` a `12`. Ajuste fino de um post só vai em `"css"` no slide, nunca no `marca.css`.

**Foto de carta do leilão:** o banco dos leilões (`automacoes/leilao`, tabelas `vendas` e `cartas`, campo `foto_url`) guarda a foto que o vendedor postou no grupo, mas o link expira em 7 dias. Baixar na semana para `_imagens/cartas/leilao/_original/`, recortar justo na carta (dentro do sleeve, cantos arredondados) e conferir na imagem se a carta é a do título: já houve foto trocada no banco. Valor de arremate e número de leilão só do banco, nunca de cabeça.

`preco` do produto: deixar fora e o motor usa o preço da loja. Se escrever um valor, ele confere com a loja e acusa erro se diferir. `preco: false` esconde o preço. `dados` é a linha pequena acima do título: só informação do produto (idioma, coleção, quantidade), nunca rótulo de série ou categoria.

**Tamanho do título:** a Archivo larga ocupa muito espaço. Em 104 px cabem uns 11 caracteres por linha; etiqueta de 12 a 15 caracteres pede 76 a 88 px. Título comprido: quebrar em 3 linhas curtas em vez de diminuir demais.

### 4. Gerar e conferir

```bash
node .claude/skills/arcan-conteudo/motor/gerar.cjs clientes/arcan/conteudo/2026-12/01-tema [outras pastas]
```

Saída em cada pasta: `01.png`, `02.png`... (prontos para postar), `legenda.txt` e `_fonte/` com os HTMLs, o CSS e a `folha.png`. O motor lista:

- **ERRO** (não entregar assim): produto inativo, fora do site ou sem estoque; preço diferente da loja; travessão; imagem que não existe
- **aviso** (avaliar): estoque de 3 ou menos, capa com mais de 12 palavras, texto encostando no produto, elemento fora da margem, nome de produto com mais de 3 linhas, mais de 5 hashtags

Conferir o visual pela `_fonte/folha.png` de cada post (uma imagem por post, economiza contexto). Abrir um slide sozinho só para olhar um detalhe. Corrigir no roteiro e gerar de novo.

### 5. Montar a pasta de aprovação

Em cada `roteiro.json`, pôr `"hora": "18:00"` junto da `"data"` e, se houver, `"conferir": ["o que falta confirmar"]`. Depois:

```bash
python .claude/skills/arcan-conteudo/motor/aprovacao.py clientes/arcan/conteudo/<AAAA-MM>
```

Cria `APROVACAO/` no mês: uma subpasta por post ("16-12 quarta 21h - Como guardar suas cartas") com as artes em JPG e a legenda, e o `CALENDARIO.html` para abrir primeiro. Post sem `hora` fica de fora. Pergunta que o cliente precisa responder vai em `"perguntas": [...]`, escrita para ele ler. **Versão para o cliente** (só quando o Douglas pedir): somar `--cliente the-new-ads-site calendario-arcan` e publicar pela skill `publicar-site`; sai sem os recados internos, com as perguntas numeradas. É sempre cópia: a correção é no roteiro, nunca dentro de `APROVACAO/`. **Nada é publicado nem programado sem o ok explícito do Douglas.**

### 6. Programar (depois do ok do Douglas)

A publicação é automática: o fluxo n8n `H17dQBO0VRxXObFQ` lê `thenewads.com.br/arcan/instagram-agenda.json` e publica cada post na hora. Detalhes, ensaio e o que fazer se falhar em `clientes/arcan/automacoes/instagram/README.md`.

1. Em cada roteiro aprovado, pôr `"aprovado": "AAAA-MM-DD"` (data do ok) e tirar as `"perguntas"` respondidas
2. Rodar o `aprovacao.py ... --cliente the-new-ads-site calendario-arcan`. Ele grava as artes em JPEG no site e a agenda única (`the-new-ads-site/arcan/instagram-agenda.json`, troca só os posts daquele mês). Post sem `aprovado` não entra
3. Publicar o site inteiro (skill `publicar-site`) e conferir a agenda e as artes no ar
4. Ensaio de cada post, que monta no Instagram sem publicar: `python clientes/arcan/automacoes/instagram/montar_fluxo.py --ensaio <pasta>`. Conferir na execução que todas terminam em "Ensaio Ok" e que o `media_count` do perfil não mudou
5. Hora fora de 12h, 18h e 21h: somar em `HORAS` no montador e rodar `python montar_fluxo.py`

Mudar ou tirar um post programado é o mesmo caminho: roteiro, gerar, `aprovacao.py --cliente`, publicar o site. O fluxo lê a agenda na hora do post.

### 7. Entregar

- `clientes/arcan/conteudo/<AAAA-MM>/LEIA-ME.md`: calendário do mês (data, post, fundo, slides), o que conferir no dia de postar e as pendências com o Lucas
- Responder com o caminho completo da pasta do mês
- **Drive do cliente** (quando o Douglas pedir): no conector do Google Drive, criar `Instagram - <Mês> <AAAA>` dentro da pasta `CLIENTES > Arcan TCG` (id `14NxHHDXEj9leY0fZrMPJKuoZd7cBrsOw`) e uma subpasta por carrossel (`1 - 04.12 - Tema`). Sobem só os slides, com nome por tema (`natal-01.png`), e a `legenda.txt`. `LEIA-ME`, `roteiro.json` e `_fonte/` não sobem. Upload com `base64Content` = `sha256:<hash>:<caminho absoluto>` e `disableConversionToGoogleType: true`. Conferir o tamanho de cada arquivo contra o local e anotar o link no LEIA-ME
- Versão substituída vai para `clientes/arcan/conteudo/_versoes-anteriores/`, nunca apagada

## Arquivos do motor

| Arquivo | O que faz |
|---|---|
| `motor/catalogo.py` | catálogo da loja e banco de imagens recortadas |
| `motor/recortar.py` | tira o fundo branco de uma foto (`python recortar.py origem.jpg destino.png`) |
| `motor/gerar.cjs` | roteiro para HTML e PNG, conferências e folha |
| `motor/aprovacao.py` | pasta de aprovação do mês, por dia e hora, com o calendário; com `--cliente`, a página do cliente, as artes em JPEG no site e a agenda de publicação |
| `motor/marca.css` | o sistema visual sem cabeçalho e rodapé. Mudança de padrão visual é feita aqui |

O Playwright é carregado de qualquer `node_modules` do repositório (`financeiro/`, `gestor-tarefas/`, `sistema-novo/`) ou de `PLAYWRIGHT_PATH`.
