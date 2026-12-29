# Auditoria e arquitetura do front (desenvolvedor sênior)

Base: código de 23/12. `site/app.js` 899 linhas, `estilo.css` 373, `instalar.js` 49, `sw.js` 56, `tests/browser.mjs` 300. `app.js:123` quer dizer linha 123 do arquivo.

## 1. Auditoria do código atual

### 1.1 Morto (sai)

| Onde | O quê |
|---|---|
| `app.js:61` | `estado.historico`: declarado e nunca lido nem gravado. |
| `app.js:294`, `app.js:316` | Parâmetro `hoje` de `metaDe` e `linhaHTML`: não é usado. |
| `app.js:723` | `estado.dados.ajustes = novo`: a linha seguinte zera `estado.dados`. |
| `app.js:3` | `"use strict"`: módulo ES já é estrito. |
| `app.js:623-624` | Classe `rot` na marcação, sem regra no CSS. |
| `estilo.css:60-61` | `.num` e `.oculto`: nenhuma marcação usa. |
| `estilo.css:101` | `.seta:disabled`: a seta nunca é desabilitada. |
| `estilo.css:56, 273` | `select`: o app não tem `<select>`. |
| `estilo.css:295` | `-webkit-overflow-scrolling: touch`: sem efeito desde o iOS 13. |
| `estilo.css:229, 231` | `-webkit-mask-image` e `-webkit-mask-size` repetem a versão sem prefixo (Safari aceita sem prefixo desde 15.4; se a textura do carimbo sumir no iPhone, o prefixo volta). Manter `-webkit-backdrop-filter`: sem prefixo só no Safari 18. |

Morre com o menu lateral: `.abas` e `--abas` (`estilo.css:22, 70-86` e os usos em 67, 249, 359), `.segmento` (177-183), `estado.aba`, a ação `aba`, `marcarAba`.

Dado pronto que o banco já manda e o front ignora: `tem_anterior`, `resumo.recebido`, `ativos`, `passivos`, `qtd_atrasadas`, `qtd_receitas`. O Resumo novo pode usar sem pedir nada ao back.

### 1.2 Duplicado

| Onde | O quê | Fica |
|---|---|---|
| `app.js:486-488` e `558-560` | Mesma validação de nome, valor e dia. | Uma `validar(form)` que devolve a mensagem ou "". |
| `app.js:487, 559, 873` | "Valor inválido. Exemplo: 1.250,00" três vezes. | Constante. |
| `app.js:178, 251, 609` | Mesmo bloco de falha com "Tentar de novo", com três ações de recarregar. | `telas.falha(msg)` e uma ação `recarregar`. |
| `app.js:206, 225` | Leitura da rota repetida. | `lerRota()`. |
| `app.js:458, 594` | Maiúscula do mês feita à mão. | Helper ou texto que não começa pelo mês. |
| `app.js:688-695` | `String(a.x).replace(".", ",")` quatro vezes; a lista dos campos já existe em `716`. | Um laço sobre a lista. |
| `app.js:617-618` | Regra de nível copiada do banco (`0001:199-202`) para as médias do histórico. | Fica (2 linhas) até o back devolver a média com nível (§6). |
| `app.js:677` | Níveis 70/85/20/10 chumbados, cópia do padrão do banco. Se a chamada falha, a tela mostra números inventados e deixa salvar por cima. | Sai. Erro com "Tentar de novo". |
| `app.js:20` x `contacerta_eu.hoje` | Duas fontes de "hoje": o relógio do aparelho escolhe o mês inicial, o banco decide atrasada, hoje e amanhã. Celular com data errada abre o mês errado; é também por isso que o teste depende do dia. | Só o `hoje` do banco (`contacerta_eu` e `contacerta_mes` já mandam). `hojeSP()` sai. |

### 1.3 Complicado ou frágil

- Dois padrões de evento: clique por delegação (`app.js:853`), mas seis `addEventListener("submit")` e um `change` refeitos a cada desenho (`125, 154, 479, 551, 552, 712, 731`).
- Seis guardas de corrida diferentes: `pedido !== estado.mes` (`246`) e `location.hash.startsWith(...)` (`248, 612, 680, 885, 893`).
- `desenharMes()` refaz a tela toda (topo, recibo, réguas, convite, abas, lista) a cada toque na bolinha. O botão tocado é recriado e o VoiceOver perde o lugar.
- `linhaHTML` altera o dado enquanto desenha (`delete l._carimbar`, `319-320`).
- Ajustes: chama `contacerta_historico` (gera e resume até 24 meses) só para ler 4 números (`675-677`), que já vêm em todo `contacerta_mes`; a tela anterior fica parada na frente, sem esqueleto, enquanto isso; salvar níveis, instalar ou o evento `instalacao-mudou` redesenham a página inteira e apagam o que estava digitado em "Nova senha".
- `case "ir-ajustes"` (`881`): `setTimeout(300)` para rolar até um bloco depois de trocar de tela.
- Erro da baixa com outro valor vai para o toast (`873-874`); os demais formulários mostram o erro na linha.
- Texto de excluir com ternário de quatro níveis (`465-472`, `589-595`).
- `convite()` mistura localStorage, detecção do aparelho e HTML (`274-287`). `passosInstalar()` monta HTML dentro do módulo de detecção (`instalar.js:35-47`), que fala com o app pelo global `window.instalacao`.
- Estilo inline estático: `app.js:232` (esqueleto), `373` (espaçador), `469` (dica), `475` (seção). `.desc` dentro da folha (`434, 471`) fica sem estilo porque a regra é `.bloco .desc`; a dica da `469` ganhou estilo inline pelo mesmo motivo.
- Sombras com o violeta claro fixo (`estilo.css:253, 347`): no escuro não acompanham `--carimbo`. Usar `color-mix` com `var(--carimbo)`.
- 46 linhas de `app.js` passam de 160 caracteres (a maior tem 265).

### 1.4 Reaproveitar como está (copiar, não reescrever)

| Peça | Onde | Observação |
|---|---|---|
| Cliente Supabase | `app.js:5-9` | Não mudar `storageKey: "contacerta-sessao"`: mudar desloga os dois. |
| `chamar`, `mensagemErro`, `esc`, `$` | `app.js:12-13, 75-86` | |
| Formatos | `app.js:16-31, 41` | `dinheiro`, `pct`, `MESES`, `somarMes`, `nomeMes`, `nomeMesAno`, `ddmm`, `somarDias`, `valorCampo`, `NIVEL`. |
| `lerValor` | `app.js:33-40` | Certo; ganha teste de unidade (§3). |
| Ícones | `app.js:43-52` | SVG inline com `currentColor`. |
| `regua()` | `app.js:255-272` | A conta das faixas está certa. |
| `GRUPOS`, `metaDe` | `app.js:289-314` | Sem o parâmetro morto. |
| Baixa otimista | `app.js:383-415` | `alternar` e `estadoAberto`: muda na hora, volta se o banco recusar, toast com "Desfazer". É o coração do app. |
| Entrar, segundo fator, início | `app.js:114-184` | Só troca o `addEventListener` por `data-form`. |
| Push | `app.js:647-654, 749-825` | `estadoPush`, `base64ParaBytes`, `invocar`, `salvarInscricao`, `ligarPush`, `desligarPush`, `testarPush`, `renovarPush`. Funciona em produção. |
| `exportar` | `app.js:828-850` | CSV com `;` e BOM; nome do arquivo passa a usar `estado.hoje`. |
| `toast` | `app.js:65-73` | |
| Detecções e instalação | `instalar.js:4-33` | `appInstalado`, `ehIphone`, `pushSuportado`, `beforeinstallprompt`, `instalarApp`. A chave `cc_convite_fechado` não muda. |
| `sw.js` | inteiro | Muda só o nome do cache (§5). |
| CSS | `estilo.css` | Tokens claro e escuro, `.carimbo` e animações, `.nivel`, régua, recibo, linha, botões, campos, `.escolha`, esqueleto, toast, movimento reduzido. |
| Teste | `tests/browser.mjs:48-111, 128-134` | Servidor com o SQL real em PGlite, Supabase simulado, `sql()`, `semRolagemLateral`, coleta de erros de console e HTTP. |

## 2. Arquitetura do front novo

### 2.1 Decisões

1. **Três módulos ES mais o vendor clássico.** Separa o que desenha (puro) do que mexe (rede, DOM, estado), sem build. `telas.js` não importa nada, então não alcança o estado nem o cliente do banco, e o designer e o UX acham toda a marcação num lugar só.
2. **Template string, `innerHTML` por região e delegação de eventos.** O mês tem 24 contas e 13 receitas; refazer uma lista de 40 linhas custa milissegundos. Diff por linha ou "componente" seria código para um problema que não existe.
3. **Rota por hash, como hoje.** Mantém vivos `/#/mes` (manifest) e `/#/mes/AAAA-MM` (avisos já agendados).
4. **Navegar é link, agir é botão.** Menu, setas do mês, "voltar para o mês atual", voltar de subpágina, meses do histórico e itens de Ajustes são `<a href="#/...">`: o roteador resolve e o switch de clique não ganha caso. Ação é `<button data-acao>`; formulário é `<form data-form>`.
5. **Elemento nativo no lugar de código.** `<dialog>` com `showModal()` para a folha (foco, Esc e fundo inerte de graça); `<details>` para "paguei outro valor"; `:has()` no CSS mostra os campos de parcela (some o ouvinte de `change`); `confirm()` para excluir.
6. **Base: Safari 16.4** (mínimo do push no iPhone). Pode: módulos, `<dialog>`, `inert`, `:has()`, `color-mix()`, `dvh`. Não usar: `Object.groupBy` (17.4), `popover` (17), `@starting-style` (17.5), CSS aninhado (16.5), View Transitions (18). Sem polyfill.

### 2.2 Arquivos

```
site/
  index.html     casca: #app, <dialog id="folha">, #toast, vendor clássico, app.js como módulo, modulepreload
  estilo.css     um arquivo só: tokens, casca (menu, topo), componentes, telas, folha, toast, largura grande, movimento reduzido
  app.js         módulo de entrada: Supabase, estado, roteador, carregar, ações, push, exportar, folha, menu, toast, eventos, início
  telas.js       módulo puro: HTML, formatos, ícones. Não importa nada; não toca em DOM, rede, estado nem localStorage
  instalar.js    módulo do aparelho: registra o SW, percebe versão nova, detecções, pedido de instalação, estado do push
  sw.js          igual; só o nome do cache sobe a cada publicação
  manifest.json, _headers, vendor/supabase.js, icone.svg, icons/   sem mudança
```

Corpo do `index.html`:

```html
<div id="app"></div>
<dialog id="folha" aria-labelledby="folha-titulo"></dialog>
<div id="toast" role="status" aria-live="polite"></div>
<script src="/vendor/supabase.js?v=2.116.0"></script>
<script type="module" src="/app.js"></script>
```

No `<head>`: `<link rel="modulepreload">` para `/telas.js` e `/instalar.js` (corta a espera em cascata no iOS 17 em diante; o 16 ignora) e o CSS sem `?v=`. O vendor clássico roda antes do módulo, então `window.supabase` existe quando `app.js` começa.

### 2.3 Quem faz o quê

| Responsabilidade | Onde |
|---|---|
| Regras: repetir, parcelas, níveis, estado da conta, totais | banco (`0001`), como hoje |
| Falar com o banco, estado, rotas, ações, eventos, textos de toast e confirmação | `app.js` |
| HTML e texto das telas, formatos, `lerValor`, ícones | `telas.js` |
| Service worker, instalação, detecções, inscrição de push do aparelho, versão nova | `instalar.js` |
| Cache, push recebido, clique na notificação | `sw.js` |
| Aparência, claro e escuro, 320 px, áreas seguras, movimento reduzido, mostrar ou esconder campo | `estilo.css` |

**`telas.js`** (tudo devolve string):
- `esc, dinheiro, pct, nomeMes, nomeMesAno, ddmm, somarMes, somarDias, lerValor, valorCampo, NIVEL, ICONE`
- `casca(nome)`: menu lateral, fundo do menu, `#topo`, `#conteudo`. Desenhada uma vez depois do login.
- `topo(rota, mes, hoje)`: botão do menu, título, seletor de mês (links) nas telas do mês, voltar nas subpáginas.
- `entrar(msg)`, `codigo()`
- `resumo(dados, convite)`: recibo, réguas, pago e falta, convite (`convite` chega pronto: `"instalar"`, `"avisos"` ou `null`).
- `lista(tipo, dados)`: grupos de contas ou de receitas, linhas, vazio, botão de adicionar.
- `historico(h)`
- `ajustes(sub, ctx)`: índice e subpáginas; `ctx` traz `push`, `ajustes`, `aparelho`, `nome`.
- `detalhe(l, dados)`, `nova(tipo, mes)`: miolo da folha.
- `carregando()`, `falha(msg)`

**`app.js`**:
- `sb`, `chamar(nome, args)`, `invocar(acao)`, `mensagemErro(e)`
- `estado = { nome, hoje, mes, rota, dados, historico, push, ocupado: new Set() }`. Só dado. Menu aberto, folha aberta e `<details>` aberto vivem no DOM e não são copiados para o estado.
- `ir()`, no `hashchange`: fecha folha e menu, lê a rota, marca `aria-current` no menu, refaz `#topo`, desenha `#conteudo` com o que já tem (ou esqueleto), busca o que a tela usa e redesenha se a rota ainda for a mesma.
- `desenhar()`: refaz só `#conteudo` da rota atual a partir do estado, guardando rolagem e foco.
- `carregarMes()`, `carregarHistorico()`: gravam no estado (o mês só entra se ainda for o escolhido) e chamam `desenhar()` só se a rota atual usa aquele dado.
- `convite()`: qual convite o Resumo mostra (lê `cc_convite_fechado`, o aparelho e a permissão de aviso); o HTML fica em `telas.resumo`.
- `alternar(id)` (baixa otimista), `salvar(form)` (switch por `data-form`: `entrar, codigo, baixa, editar, nova, niveis, senha`), `excluir(id, escopo)`
- `ligarPush, desligarPush, testarPush, renovarPush, exportar`
- `abrirFolha(html, id)`, `fecharFolha()`, `menu(abrir)`, `toast(texto, desfazer)`
- `iniciar()`: sessão, segundo fator, `contacerta_eu` (nome e hoje), casca, `ir()`, `renovarPush()`
- Ouvintes: `click`, `submit` e `keydown` (Esc fecha o menu) no `document`; `hashchange` e `visibilitychange`; `message` do SW; `instalacao-mudou`.

**`instalar.js`**: registra `/sw.js` ao carregar, guarda o `beforeinstallprompt`, marca `controllerchange`; exporta `appInstalado, ehIphone, pushSuportado, podeInstalar, instalarApp, estadoPush, temVersaoNova, procurarVersao`; avisa mudança com o evento `instalacao-mudou`, como hoje.

### 2.4 Rotas

| Hash | Tela | Dado |
|---|---|---|
| `#/resumo[/AAAA-MM]` | Resumo | mês |
| `#/contas[/AAAA-MM]` | Contas | mês |
| `#/receitas[/AAAA-MM]` | Receitas | mês |
| `#/historico` | Histórico | histórico |
| `#/ajustes` | Índice de Ajustes | |
| `#/ajustes/avisos`, `/niveis`, `/instalar`, `/copia`, `/conta` | Subpáginas | push, mês (os níveis vêm junto), aparelho, nada, nada |
| `#/mes` (manifest) e rota vazia ou desconhecida | tela inicial | |
| `#/mes/AAAA-MM` (avisos agendados) | Contas daquele mês | |

```js
// cada tela: o dado que ela usa e o HTML dela (telas.js recebe tudo pronto)
const ROTAS = {
  resumo: { dado: "mes", html: () => telas.resumo(estado.dados, convite()) },
  contas: { dado: "mes", html: () => telas.lista("conta", estado.dados) },
  receitas: { dado: "mes", html: () => telas.lista("receita", estado.dados) },
  historico: { dado: "historico", html: () => telas.historico(estado.historico) },
  ajustes: { dado: "ajustes", html: () => telas.ajustes(estado.rota.sub, {   // avisos pede estadoPush(); níveis usa o mês
    nome: estado.nome, push: estado.push, ajustes: estado.dados?.ajustes,
    aparelho: { instalado: appInstalado(), podeInstalar: podeInstalar(), iphone: ehIphone() } }) },
};
function lerRota() {
  const [tela, arg = ""] = location.hash.replace(/^#\/?/, "").split("/");
  const mes = /^\d{4}-\d{2}$/.test(arg) ? arg : null;
  if (tela === "mes") return { tela: mes ? "contas" : INICIAL, mes };
  if (!ROTAS[tela]) return { tela: INICIAL, mes: null };
  return { tela, mes, sub: tela === "ajustes" ? arg : "" };
}
```

Regras: o mês só vai na rota quando vem de link (setas, histórico, aviso); link do menu não leva mês e mantém `estado.mes`, que é o seletor valendo para Resumo, Contas e Receitas. Voltar de subpágina é link para `#/ajustes`, nunca `history.back()` (no app instalado pode não haver para onde voltar). O aviso de teste da Edge Function abre `/#/ajustes` e continua servindo.

### 2.5 Como não redesenhar tudo a cada toque

- A casca (menu, fundo, topo, conteúdo) nasce uma vez. Trocar de tela mexe em `aria-current`, em `#topo` e em `#conteudo`; o menu nunca é redesenhado.
- Toque na bolinha: muda o dado, `desenhar()` refaz só a lista daquela tela, a rolagem fica e o foco volta ao botão da mesma linha com `preventScroll` (a linha paga muda de grupo e o `focus()` comum pularia a tela até ela). O carimbo anima porque `alternar` põe a classe na linha depois do desenho, sem marcar o dado.

```js
function desenhar() {
  const f = document.activeElement;
  const volta = f?.dataset.acao && `[data-id="${f.closest("[data-id]")?.dataset.id}"] [data-acao="${f.dataset.acao}"]`;
  const y = scrollY;
  conteudo.innerHTML = ROTAS[estado.rota.tela].html();
  scrollTo(0, y);
  if (volta) conteudo.querySelector(volta)?.focus({ preventScroll: true });
}
```

- Dado que chega em segundo plano (volta ao app, recarga depois de salvar) só redesenha a tela que usa aquele dado. Subpágina com formulário nunca é redesenhada por dado de mês. O `visibilitychange` recarrega o dado da tela atual (hoje só recarrega o mês), e nada se há folha aberta.
- Troca de tela: rolagem no topo e foco no `h1` da tela (`tabindex="-1"`), para o VoiceOver anunciar onde está.
- Corrida: depois de qualquer `await`, conferir se `estado.rota` ainda é a mesma antes de desenhar. Uma regra, um lugar, no lugar das seis guardas de hoje. Trocar de mês zera `estado.dados`: a tela mostra o esqueleto até o mês novo chegar, nunca os números do mês anterior com o título do novo.
- Folha: `<dialog id="folha">` fixo no HTML; abrir troca o miolo e chama `showModal()`; o primeiro elemento focável é o botão fechar, para o teclado do iPhone não subir sozinho. Fundo travado só com CSS: `html:has(dialog[open]) { overflow: hidden }`. O `id` da conta fica em `data-id` no próprio dialog, como hoje na `.folha`.
- Menu no celular: gaveta sobre a tela. `menu(true)` põe a classe no `body`, `aria-expanded` no botão, `inert` em `#topo` e `#conteudo` e foco no item atual; `menu(false)` desfaz e devolve o foco ao botão. Barra fixa no computador, se o designer quiser, é só CSS e a partir de uma largura acima de 932 px: o iPhone deitado nunca chega lá, então o menu nunca troca de modo aberto no celular e não precisa de código para isso.
- Números no menu (ex.: atrasadas), se o UX pedir: troca só o `textContent` do contador.

## 3. Regras de "nada desnecessário"

1. Nenhuma dependência nova. Só `vendor/supabase.js`. Sem framework, build, biblioteca de ícones, fonte externa ou polyfill.
2. Só entra código do que está no `plano.md`. Ideia boa fora do plano vira linha numa lista do plano, não código.
3. Nenhuma abstração para um uso só. Função usada uma vez fica no lugar, a não ser que dê nome a um bloco grande (uma tela, uma folha). Sem classe, store, event bus, fábrica de componentes ou camada de serviço.
4. Regra de negócio mora no banco. O front não recalcula estado, totais nem níveis que o banco devolve. Exceções aceitas, com comentário: `estadoAberto` (desfazer otimista), soma por grupo na lista e média do histórico (até o back mandar).
5. Um jeito para cada coisa: um ouvinte por tipo de evento; navegação por link, ação por `data-acao`, formulário por `data-form`; erro de formulário sempre na linha (`.erro-form`), erro de ação solta sempre no toast; uma folha, um toast, um esqueleto, um bloco de falha.
6. Classe é só estilo. Gancho de JS é `data-*` ou id de peça única (`#app`, `#topo`, `#conteudo`, `#menu`, `#folha`, `#toast`). Gancho de teste é papel, rótulo ou texto (§4). O designer renomeia classe sem quebrar nada.
7. Nada sem uso: classe, ícone, parâmetro, campo de estado, função, código comentado, `console.log`.
8. `style=""` só para valor calculado (posição na régua, largura da barra). Espaço e variação vão para classe.
9. Comentário só para o porquê: regra do banco, limitação do iPhone, decisão não óbvia (bom exemplo hoje: `app.js:817`). Nunca para repetir a linha. No máximo um separador por seção.
10. Texto repetido três vezes ou mais vira constante; menos que isso fica no lugar.
11. Todo texto vindo do banco passa por `esc()`; número e data passam pelos formatos.
12. Nenhum `?v=` em arquivo próprio (§5).
13. Nenhum travessão (U+2014) em arquivo do site nem do teste.

Orçamento:

| | Hoje | Teto | Meta |
|---|---|---|---|
| JS próprio (`app.js` + `telas.js` + `instalar.js`) | 948 linhas, 52,8 KB | 1.000 linhas, 55 KB | 900 linhas |
| por arquivo | | `telas.js` 500, `app.js` 440, `instalar.js` 60 | |
| `estilo.css` | 373 linhas, 21,9 KB | 420 linhas, 24 KB | 390 linhas |
| `sw.js` | 56 | 60 | |
| `index.html` | 27 | 35 | |
| `tests/browser.mjs` | 300 | 380 | 330 |

Estourou o teto: corta antes de pedir mais. O limite em KB existe para ninguém "economizar linha" com linha de 250 caracteres: linha de código até 140 caracteres (texto de tela e SVG podem passar).

Checagem automática: `tests/front.test.mjs`, umas 60 linhas, em Node e sem navegador, entrando no `npm test` (`node --test tests/database.test.mjs tests/front.test.mjs`):
- nenhum travessão em `site/` (fora o vendor) e em `tests/` (no teste, escrito como `"\u2014"`, senão ele acusa a si mesmo);
- toda classe definida em `estilo.css` aparece como palavra em `app.js`, `telas.js`, `instalar.js` ou `index.html` (tirando antes os `url(...)` do CSS; foi assim que achei os itens de 1.1);
- toda chave de `ICONE` aparece como `ICONE.chave` em `telas.js`;
- nenhum `style="` sem `${` dentro, nenhum `console.log`, nenhum `?v=` em arquivo próprio;
- orçamento da tabela;
- `lerValor` importado direto de `site/telas.js`: "1.250,00", "1250", "1.250", "12,5", "R$ 68,00", "1.234.567,89" certos; "" nulo; "abc" e "-5" inválidos. Importar no Node também prova que `telas.js` é puro: se tocar em `window` ao carregar, quebra.

## 4. Teste de tela (`tests/browser.mjs` reescrito)

Como fica determinístico:
- **Data fixa `2026-12-14`.** No banco, `await hoje(db, "2026-12-14")` antes de criar os dados. No navegador, `await ctx.clock.setFixedTime("2026-12-14T10:00:00-03:00")` em `abrir()`, antes de abrir a página: fixa `Date` e deixa os timers correrem (o `install()` é para avançar o tempo à mão, e o teste não precisa disso). Por que essa data: o dia 15 é o dia pesado da casa (vira um "Vencem amanhã" cheio) e dezembro testa a virada para janeiro de 2027 no seletor. Como o app passa a usar o `hoje` do banco (§1.2), o relógio do navegador vira garantia, não muleta.
- **Casa inventada com a forma da real:** 24 contas (11 no dia 15, 6 no dia 20, o resto em 5, 8, 10, 11, 12, 21 e 28), 13 receitas (quase todas nos dias 10 e 15), valores de 68 a 4.018, duas parceladas (1/5 e 1/3), três ativos, renda perto das contas. Mais uma conta no dia 14 (vence hoje), uma no dia 11 aberta (atrasada), uma receita no dia 12 aberta (a confirmar) e uma de uma vez só. Tudo começa em outubro (três meses de histórico). Pagas: tudo antes de dezembro e, em dezembro, o que vence até o dia 10. Regra fixa, sem `HOJE - 4`. As capturas saem na densidade real, que é o que o designer precisa ver.
- **`serviceWorkers: "block"` no contexto.** Com o SW ativo, uma segunda carga da página passa por ele e o `route` do Playwright não intercepta mais o vendor: o Supabase de verdade (produção) carregaria dentro do teste. Hoje só não acontece porque cada contexto carrega a página uma vez. Com o bloqueio, o `register` só escreve um aviso no console (não erro, o teste já ignora) e o estado dos avisos sai "desligado", que é o que o teste confere.
- **`reducedMotion: "reduce"`** em todo contexto: animação vira instantânea e nenhum `waitForTimeout` é necessário. Esperar por estado (`waitFor`), nunca por tempo.
- **Seletor por papel, rótulo e texto**: `getByRole("button", { name: "Dar baixa em Luz" })`, `getByRole("link", { name: "Contas" })`, `getByRole("dialog")`, `getByLabel("Valor")`, `getByRole("region", { name: /^Pagas/ })` (grupo como `<section aria-labelledby>`). `data-acao` só onde não há texto. Nenhuma classe: testa a acessibilidade junto e não quebra quando o designer renomeia.
- Toda ação confere o banco com `sql()`, como hoje.
- Uma `abrir({ tema, largura, logado, iphone, convite })` só, com `ctx.route` para o vendor; o bloco do convite para de repetir a configuração à mão.
- Capturas: o teste limpa `tests/artifacts` no começo (só fica o que a versão atual gera; as capturas antigas somem na primeira rodada). Padrão: a tela visível, que é o que ela vê ao abrir. Captura inteira: aumenta o viewport até a altura do conteúdo antes de fotografar, para barra e botão fixos ficarem no lugar certo.

O que cobrir (um bloco curto cada, uma conferência no banco por ação):
1. Entrar: senha errada mostra a mensagem; certa abre a tela inicial.
2. Rotas antigas: `/#/mes` abre a tela inicial; `/#/mes/2027-01` abre Contas de janeiro de 2027 (destinos conforme §6); `/#/ajustes` abre Ajustes.
3. Menu: abre pelo botão, tem os cinco itens, marca o atual, Esc fecha, cada item leva à sua tela (título confere) e fecha o menu.
4. Resumo: renda, contas e sobra com o valor exato da casa inventada; os dois níveis aparecem.
5. Contas: grupos na ordem (Atrasadas, Vencem hoje, Vencem amanhã, A pagar, Pagas); baixa em um toque (toast, banco `pago` com `pago_em = 2026-12-14`, foco continua no botão da linha); "Desfazer" do toast volta para `aberto`.
6. Folha da conta: baixa com outro valor e data (banco `valor_pago` e `pago_em`), com o erro de valor na linha; editar "este e os próximos" (meses anteriores intactos); "tirar só deste mês" numa conta aberta (vai para "Fora deste mês"); "excluir daqui em diante" numa mensal (some em janeiro).
7. Nova: validação na linha; parcelada em 3 aparece "1/3"; nova receita pela tela de Receitas.
8. Janeiro pelo seletor: "2/3", a de uma vez só não volta, a tirada de dezembro volta, "voltar para dezembro" aparece e funciona.
9. Receitas: grupos próprios (A confirmar, Caem amanhã, A receber, Recebidas); marcar recebida grava no banco.
10. Histórico: três meses e as médias; tocar num mês abre aquele mês.
11. Ajustes: níveis (erro do banco na linha, salva e confere no banco, volta ao padrão); avisos mostra "desligados"; cópia baixa o CSV (`waitForEvent("download")`: BOM, `;`, cabeçalho, uma linha por lançamento do banco); senha curta dá erro na linha; Sair volta para Entrar.
12. iPhone (agente de usuário do Safari, sem "agora não" guardado): convite de instalar no Resumo; "Como instalar" leva aos passos do Safari; avisos mostra que precisa instalar.
13. Varredura: todas as rotas em 320 px claro e 390 px escuro sem rolagem lateral (um laço); zero erro de console; respostas 4xx só as provocadas de propósito.

Fica de fora de propósito: ligar o push de verdade (depende do serviço de push do navegador; confere no iPhone na entrega), troca de versão do SW (§5), segundo fator (a lógica não muda) e áreas seguras (não existem no Chromium).

Capturas, com nome fixo para designer e UX acharem: `celular-entrar`, `celular-menu`, `celular-claro-resumo`, `celular-claro-contas`, `celular-claro-baixa-carimbo`, `celular-claro-detalhe`, `celular-claro-nova-conta`, `celular-claro-receitas`, `celular-claro-janeiro`, `celular-claro-historico`, `celular-claro-ajustes`, `celular-claro-ajustes-avisos`, `celular-claro-ajustes-niveis`, `celular-escuro-resumo`, `celular-escuro-contas`, `celular-320-contas`, `celular-320-menu`, `celular-convite-instalar`.

## 5. Cache e atualização no iPhone

O que já funciona e fica: `_headers` manda `Cache-Control: no-cache` para tudo (o navegador sempre confere com o servidor e recebe 304 quando nada mudou) e o `sw.js` busca na rede primeiro, guardando cópia só para abrir sem internet. Toda vez que o app abre do zero, ele já carrega o que está publicado. O que segura versão velha é o iOS manter o app vivo na memória: ela volta para ele sem recarregar.

Decisões:
1. **Sai o `?v=` dos arquivos próprios** (`estilo.css`, `app.js`, `telas.js`, `instalar.js`). Com `no-cache` ele não acrescenta nada, e com módulos ele é perigoso: `/telas.js` e `/telas.js?v=2` são dois módulos diferentes para o navegador (carga e estado em dobro). O vendor fica com `?v=2.116.0`: é a versão da biblioteca e não muda.
2. **No `sw.js`, o nome do cache é a versão.** `contacerta-v1` vira `contacerta-v2` nesta publicação e sobe a cada publicação que mexe em `site/`. Muda os bytes do `sw.js` (o navegador instala o novo) e o `activate` que já existe apaga o cache velho. Sem lista de pré-cache: uma lista que cite arquivo inexistente faz o SW novo falhar na instalação e o velho ficar para sempre.
3. **Versão nova com o app aberto** (da v2 em diante), umas 8 linhas:

```js
// instalar.js
const tinhaSW = !!navigator.serviceWorker?.controller;
let versaoNova = false;
navigator.serviceWorker?.addEventListener("controllerchange", () => { versaoNova = tinhaSW; });
export const temVersaoNova = () => versaoNova;
export const procurarVersao = () => navigator.serviceWorker?.getRegistration().then((r) => r?.update()).catch(() => {});

// app.js, no visibilitychange visível e com a casca montada (nunca na tela de entrar)
if (temVersaoNova() && !$("#folha").open && document.activeElement?.tagName !== "INPUT") return location.reload();
procurarVersao();
```

   O `skipWaiting` e o `clients.claim` que já existem fazem o SW novo assumir na hora; a página marca e recarrega na volta seguinte, sem folha aberta e sem campo em foco, então nada digitado se perde. Na prática, a versão nova aparece no máximo na segunda volta ao app depois da publicação. Na primeira instalação não marca (não havia SW antes). Logo depois de uma publicação, quem abriu o app do zero já pega a versão nova e ainda vê uma recarga a mais na volta seguinte (o SW novo assumindo): esperado e sem perda.
4. `_headers` e `manifest.json` sem mudança (o `start_url: /#/mes` vira um apelido no roteador; mudar o manifest nem chegaria ao ícone já instalado). Não renomear `sw.js`, não mudar `storageKey` nem `cc_convite_fechado`.
5. Esquecer de subir o cache não quebra nada: só atrasa a troca até o iOS reabrir o app do zero.
6. README, "Publicar mudança": trocar "subir o `?v=` dos arquivos alterados no `index.html`" por "subir o número do cache no `sw.js`".

**Primeira troca (v1 para v2):** a página velha viva no iPhone não tem o item 3 e troca quando o iOS reabrir o app do zero (costuma levar horas). Se a Fabioli ainda vir a barra de baixo: fechar o app no seletor de apps (arrastar para cima) e abrir pelo ícone. Não precisa reinstalar nem entrar de novo: a sessão continua na mesma chave. Conferência depois de publicar, no Chrome do computador: DevTools, Application, SW ativo com o cache `contacerta-v2` e nenhum `contacerta-v1`.

## 6. O que outro papel decide

- **UX ou orquestrador:** tela inicial (`INICIAL`, usada por `#/mes` e rota vazia). Proponho Resumo, como na hipótese. E `#/mes/AAAA-MM` (aviso) abrindo Contas daquele mês, porque o aviso fala de conta para pagar.
- **UX:** botão de adicionar sem a escolha Conta ou Receita (o tipo vem da tela). Proponho que sim: menos código e uma decisão a menos para ela.
- **UX:** `confirm()` nativo para excluir. Proponho manter: zero código e acessível; confirmação própria custa umas 30 linhas.
- **UX:** a conta paga pula para "Pagas" na hora (como hoje, o carimbo anima longe da vista) ou fica no lugar até a próxima visita (custa um `Set` no estado).
- **Designer:** menu só como gaveta ou gaveta no celular e barra fixa acima de 932 px; animação de saída da folha (o `<dialog>` fecha seco; animar a saída custa umas 3 linhas).
- **Back:** nada obrigatório para o front. Opcional e aditivo: `contacerta_historico` mandar a média com o nível, o que tira do front a regra de nível copiada. Só vale se já for mexer nessa função.
- **Orquestrador:** aceitar `tests/front.test.mjs` no `npm test` e o orçamento; publicar com `contacerta-v2` e avisar o Douglas sobre a primeira troca.
