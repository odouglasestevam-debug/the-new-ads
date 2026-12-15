# Motor principal: projeto do CapCut (`scripts/capcut.py`)

Decisão do Douglas em 15/12/2026: "o principal mecanismo de edição deve ser a api do capcut". A edição sai como **projeto na lista do CapCut dele**, em camadas editáveis, com a biblioteca do CapCut (transições, animações de entrada e saída, fontes). Ele abre, ajusta o que quiser e exporta. O motor em ffmpeg continua fazendo o que o CapCut não faz por API: transcrição, plano de cortes, conversão de cor, medição de voz, olhar para baixo e a prévia em MP4.

Uma receita só (`capcut.json` na pasta de trabalho) gera as duas saídas, o projeto e a prévia. Nunca mexer em uma sem a outra.

## Instalação (já feita nesta máquina)

- VectCutAPI em `D:\externos\VectCutAPI` (outra pasta: variável `TNA_VECTCUT`), com `.venv` próprio (Python 3.12). `config.json` com `is_capcut_env: true` e `is_upload_draft: false`. Nada sai da máquina.
- A API chama `ffprobe`: o `capcut.py` põe no PATH o ffmpeg do winget sozinho.
- `montar` e `catalogo` se reexecutam dentro do `.venv` do VectCut. `base`, `previa`, `validar` e `tempos` rodam no Python normal (precisam de cv2, PIL e numpy).
- CapCut 10 (Windows). Projetos em `%LOCALAPPDATA%\CapCut\User Data\Projects\com.lveditor.draft`.

## Fluxo

```
python capcut.py base "BRUTO.MOV" --work PASTA [--contraste 1.05]   # bruto inteiro, 1440 px, SDR, voz nivelada (~12 min em 4K de 88 s)
python transcribe.py / plan_cuts.py (etapas 2 a 4 da skill)          # words.json e edl.json na PASTA
python capcut.py tempos   --work PASTA                                # fala com o tempo de cada palavra no vídeo final
# desenhar a arte (uma peça por PNG) e escrever PASTA/capcut.json
python capcut.py validar  --work PASTA                                # tempos resolvidos e avisos, sem gerar nada
python capcut.py previa   --work PASTA --quadros 0.5,6.6,12,...       # folha de quadros em segundos (PASTA/quadros/folha.jpg)
python capcut.py previa   --work PASTA                                # PASTA/previa.mp4, com loudness medido (~5 min para 80 s)
python capcut.py montar   --work PASTA                                # CapCut FECHADO
python capcut.py conferir --work PASTA                                # relê o projeto do disco; depois que ele abrir, mostra o que a biblioteca não carregou
python capcut.py catalogo transicao|entrada|saida|texto_entrada|texto_saida|texto_loop|efeito [filtro]
```

## Segurança do projeto dele

- **CapCut fechado** para montar: aberto, ele regrava a lista de projetos ao fechar e o nosso some. O script recusa.
- **Nunca sobrescreve projeto que ele abriu.** O `montar` guarda o hash do que gravou em `capcut_estado.json`. Se o arquivo no disco mudou (ele abriu e salvou), o próximo nasce como "Nome v2", "v3"...
- Projeto de outra edição (ex.: o de 11/12) nunca é apagado: receita nova ganha nome novo.
- `root_meta_info.json` é copiado para `PASTA/root_meta_info.antes.json` antes de cada registro.
- Não dirigir a interface dele. Não existe exportação por código: ele exporta.

## `capcut.json`

```json
{
 "nome": "Cliente - tema",                       // nome na lista do CapCut, sem acento problemático
 "base": "base.mp4", "cortes": "edl.json", "palavras": "words.json",
 "correcoes": {"Oadiena": "Adhiener"},            // também lê correcoes.json da pasta
 "foco": [0.5, 0.61],                             // centro do rosto (fração da tela): o zoom mantém o rosto parado
 "voz_vol": 1.1,
 "cores": {"ouro": "#E0B84A"},                    // apelidos usados em cor e destaque
 "dividir": [12.7, 39.1],                         // troca de enquadramento sem cortar fala (segundo do vídeo final)
 "zoom": {"padrao": [1.0, 1.18], "trechos": {"7.57": 1.3, "0": [1.0, 1.05], "25.2": {"z": [1.22, 1.28], "y": 0.56}}},
 "transicoes": [{"em": "corte:34.9", "nome": "Pull_in", "dur": 0.4}],
 "efeitos": [{"nome": "Vignette", "de": "não garante", "ate": "+1.5"}],
 "cenas": [{"nome": "Gancho", "de": 0, "ate": "corte:6.9", "sai": "Fade_Out",
            "imagens": [{"arq": "arte/painel.png"}, {"arq": "arte/doc.png", "de": "+0.4", "entra": "Slide_Right", "entra_dur": 0.3}],
            "textos": [{"txt": "QUAL DELES PROVA", "y": 262, "tam": 12.5, "entra": null, "destaque": {"PROVA": "ouro"}},
                       {"txt": "DONO", "esq": 444, "y": 505, "tam": 21, "cor": "ouro", "fonte": "PlayfairDisplay_Bold"}]}],
 "legenda": {"y": 1370, "tam": 12, "palavras": 4, "largura": 800, "destaque": ["matrícula"], "destaque_min": 8, "borda": 40,
             "esconder": [["corte:10.73", "corte:14.03"]]},
 "musica": {"arq": "mixkit_552.mp3", "inicio": 8, "vol": 0.12, "entra": 0.6, "sai": 1.8},
 "sons": [{"t": "dono de verdade>40", "som": "riser_ruido", "vol": 0.22, "termina": true, "motivo": "prepara a revelação"},
          {"t": "dono de verdade>40", "som": "hit_sub", "vol": 0.5, "motivo": "dono de verdade"}]
}
```

**Tempo** (em `de`, `ate`, `em`, `t`): número = segundo do vídeo final; `"+0.4"` = depois do início da cena; `"corte:34.9"` = o corte mais perto (aceita `"corte:34.9-0.1"`); `"fim"`; ou **a própria fala**: `"mas a escritura"` (início da frase), `"um imóvel[1]"` (palavra 1 da frase), `"registrada$"` (fim da palavra), `">40"` (só depois de 40 s, para frase repetida), `"+0.1"`/`"-0.1"` no fim ajusta. Sempre amarrar à fala, não a segundos soltos: se o corte mudar, a receita acompanha.

**Zoom**: chave = segundo em que o trecho começa (vale o trecho mais perto). Número = corte que aproxima e fica; `[1.0, 1.05]` = aproximação lenta por keyframe dentro do trecho; `"y"`/`"x"` = onde o rosto fica (mais alto com 0.56). Sem chave, alterna `padrao`. Painel por cima pede 1.0 a 1.1; sem painel, 1.0 / 1.18 / 1.3 alternando. Conferir na folha de quadros se o zoom não corta a cabeça.

**Textos**: `tam` na unidade do CapCut (10 = 62 px na tela de 1080). `y` = centro em px; `x` = centro, ou `esq` = borda esquerda (alinha coluna). Linha acima de ~860 px o CapCut quebra (o `validar` avisa). Uma linha por texto: duas linhas = dois textos. `destaque` pinta um pedaço; o pedaço tem que existir no texto. Sem travessão.

**Imagens**: cada peça é um PNG 1080x1920 transparente, desenhada no lugar exato da tela. O `montar` recorta a sobra e posiciona: a peça fica clicável e anima no próprio eixo. Ordem na lista = ordem de pintura (a de baixo primeiro). As trilhas são distribuídas sozinhas.

**Legenda**: blocos pela fala (pausa, pontuação, salto de corte e transição quebram), no máximo `palavras` por bloco e `largura` px, quebra equilibrada que evita terminar em "a, de, que, você...". `esconder` tira a legenda onde a tela cheia já mostra o texto. `destaque` acende a palavra no máximo a cada `destaque_min` s.

**Sons**: só do acervo próprio (`assets/sfx/`, pelo id). Som do CapCut não tem licença para anúncio na Meta. `termina: true` faz o riser acabar na revelação. Teto: 1 momento a cada 10 s (o `validar` avisa).

## Arte em camadas

Desenhar em HTML e fotografar com o Chrome sem cabeça, uma peça por PNG (`?l=nome_da_peca`), fundo transparente. Modelo: `clientes/regularize-imoveis/conteudo/videos/regularize-qual-deles-prova.capcut/arte/` (`arte.html` + `gerar.py`).

- O Chrome **trava** sem perfil próprio quando o Chrome do Douglas está aberto: usar `--user-data-dir` temporário, `--no-first-run`, `--disable-extensions` (já no `gerar.py`).
- Fontes: as mesmas que o CapCut usa (`Poppins-Bold.ttf`, `PlayfairDisplay-Bold.ttf`, copiadas do cache do CapCut), para o texto da arte e o texto do CapCut baterem.
- Painel escuro com borda na cor da marca por cima do logo da parede é proposital: tira a disputa com o logo.
- Montar a folha de cenas sobre um quadro real do vídeo antes de escrever a receita.

## O que o arquivo do CapCut exige (aprendido no teste da SDF, 11/12, e na Regularize, 15/12)

- Tempos em microssegundos inteiros e em quadros de 1/30 s. A API arredonda início e duração separados: peça colada na outra estoura "SegmentOverlap" por 1 µs. O `montar` já passa tudo arredondado.
- Ordem das trilhas como o CapCut grava: vídeo principal, artes (vídeo), áudio, efeito, textos; legenda por último. `track_render_index` sequencial; `render_index` 0 no vídeo, 10000+ no efeito, 14000+ no texto.
- A API anexa a todo texto uma referência de velocidade sem material: o `montar` limpa (o CapCut descarta ao abrir).
- Escala 1 de imagem = encaixar na tela; a peça recortada recebe a escala que devolve o tamanho real. `transform` em meia tela, y positivo para cima.
- Sombra de texto junto com destaque por palavra quebra (bug do VectCut): não usar sombra com `destaque`.
- O campo "VIP" do catálogo diz grátis para tudo: não serve. Lista `CONFIRMADOS` no topo do script = o que já abriu no CapCut dele. O resto costuma baixar ao abrir; depois que ele abrir, rodar `conferir` e acrescentar o que carregou.
- Transição `is_overlap` (Mix, Montage Snippets...) encurta o vídeo: preferir as que não sobrepõem (Pull_in, Black_Fade, Dissolve).

## Prévia: o que é fiel e o que não é

Fiel: cortes, enquadramento, posição e tempo de cada texto e arte, legenda, música, sons e loudness (mede o que o CapCut vai exportar com os mesmos volumes). Aproximado: animações da biblioteca (Slide, Zoom, Pop), transições (Pull_in vira zoom com desfoque) e efeitos. Claude não ouve: reportar LUFS e pico.

## Gosto do Douglas que vale aqui também

Zoom é corte que aproxima e fica, ~2 s; sem pulse, shake, flash, whip, glitch. Transição só na virada de assunto (pergunta nova com Pull_in), corte seco no resto. Um elemento gráfico por vez, 2,5 s de fala limpa entre eles. Teto de 1 momento de som a cada 10 s, música sempre. Textos de destaque em caixa alta. CTA com intenção de ação. Sem logo adicionado em criativo de anúncio.
