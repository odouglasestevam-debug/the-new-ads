# Repaginação do Conta Certa: proposta de design

Papel: designer. Fase 1, só proposta. Ler junto com `briefing.md`.

## 0. Direção

- **A alma fica.** Papel de carnê, tinta verde-escura, violeta de carimbo, réguas com as faixas reais, recibo pontilhado, números em SF Rounded, dias e parcelas em mono, modo escuro.
- **A ousadia continua num lugar só: o carimbo.** Ele sobe de nível em três pontos: o grande vira carimbo datador (PAGO com a data dentro) batendo na borda da ficha da conta; o pequeno muda um pouco de giro e de desgaste em cada linha, para não parecer clonado; e, quando tudo do mês está pago, ele aparece no lugar do "falta pagar". Menu, barra e listas ficam quietos.
- **Acabamento.** Papel plano sobre papel, com fio de 1 px e sem sombra difusa; sombra só no que flutua (gaveta, folha, FAB, toast). "R$" menor que o número. Sublinhado duplo de contabilidade embaixo da sobra. A barra pago/falta vira a **fita do mês**: uma tira por conta, larga como o valor, na ordem do vencimento.
- **Cada tela tem um molde.** Resumo: recibo, medidores e réguas. Contas e Receitas: lista. Histórico: planilha. Ajustes: índice. Ficha da conta: canhoto com caixas. Editar e Nova: formulário.
- **Descartado na crítica contra o genérico:** grade de cartões tipo painel; coluna escura de painel administrativo; borda serrilhada ou picotada (enfeite sem função); faixa de meses rolando (ruído no topo); carimbo no item ativo do menu (dilui a assinatura e confunde com "pago"); calendário do mês no Resumo (é escopo novo, não estética).
- Tudo foi testado num mock estático, capturado a 390, 320 e 1280 px, claro e escuro. O mock não vai para o repositório.

## 1. Tokens

### 1.1 Cores

| Token | Claro | Escuro | Papel |
|---|---|---|---|
| `--papel` | #EDF1EE | #101613 | fundo do app |
| `--folha` | #FBFCFA | #18201C | pilhas, cartões, coluna do menu no computador |
| `--elevada` (novo) | #FBFCFA | #1E2722 | gaveta e folha que sobe (no escuro sobem um tom) |
| `--tinta` | #17231E | #E4EBE7 | texto principal, ponteiro da régua, fio do total |
| `--tinta-2` | #5E6B64 | #97A39C | apoio, rótulos, ícones em repouso, meta das linhas |
| `--linha` | #D3DCD6 | #2A3530 | fios, trilho do segmento, tira em aberto da fita |
| `--linha-forte` | #A9B7AF | #4A5851 | só decoração: pontilhado do recibo, puxador, tracejado do vazio |
| `--contorno` (novo) | #7F8D86 | #6B7A72 | anel do círculo de baixa, borda de campo, de botão secundário e da ficha |
| `--carimbo` | #5A3EC8 | #A08BFF | ação primária, item ativo, foco, carimbo, tira paga |
| `--carimbo-forte` (novo) | #4B31B5 | #B6A6FF | primário pressionado |
| `--carimbo-suave` | #E9E4FA | #29234A | fundo do item ativo, convite, pílula "Voltar para dezembro" |
| `--sobre-carimbo` | #FFFFFF | #140F2E | texto sobre violeta |
| `--bom` / `--bom-suave` | #1A6B43 / #D9EFE2 | #4CC285 / #163527 | nível bom, avisos ligados |
| `--medio` / `--medio-suave` | #8A5B00 / #F5E8C8 | #E2AB3D / #382D12 | nível médio, vence hoje ou amanhã |
| `--ruim` / `--ruim-suave` | #B0352A / #F7DEDA | #F07A6A / #3D1E1A | nível ruim, atrasada, erro, perigo |
| `--veu` | rgba(10,16,13,.42) | rgba(0,0,0,.55) | atrás da gaveta e da folha |
| `--toast-fundo` / `-texto` / `-acao` | #17231E / #EDF1EE / #C9BCFF | #E4EBE7 / #101613 / #4A30B0 | aviso curto e o "Desfazer" |

Regras:
- Verde, mostarda e vermelho são o semáforo: nível (bom, médio, ruim) e prazo (vence hoje ou amanhã, atrasada); o vermelho também marca erro e perigo. Nunca enfeite.
- Violeta é ação e carimbo. Sai de rótulo: a etiqueta "ativo" deixa de ser violeta.
- `--contorno` é novo porque o `--linha-forte` (2,0:1 sobre a folha) não serve para anel e borda de campo, que pedem 3:1.
- Os três níveis do claro escurecem um pouco, no mesmo tom (#1E7A4C, #9A6600 e #BE3A2B viram #1A6B43, #8A5B00 e #B0352A): as pílulas de nível reprovavam (4,4, 4,0 e 4,3 sobre o fundo suave). É o único ajuste de cor da identidade.

Contraste conferido (texto pede 4,5:1; peça de interface pede 3:1):

| Par | Claro | Escuro |
|---|---|---|
| tinta sobre papel / folha / elevada | 14,2 / 15,8 / 15,8 | 15,1 / 13,7 / 12,7 |
| tinta-2 sobre papel / folha / elevada | 4,9 / 5,4 / 5,4 | 7,0 / 6,4 / 5,9 |
| tinta-2 sobre carimbo-suave (convite) | 4,5 | 5,6 |
| carimbo sobre folha / carimbo-suave (item ativo) | 6,9 / 5,7 | 6,1 / 5,3 |
| sobre-carimbo sobre carimbo / carimbo-forte | 7,1 / 8,7 | 6,7 / 8,7 |
| bom sobre folha / bom-suave | 6,3 / 5,4 | 7,4 / 6,0 |
| médio sobre folha / médio-suave | 5,7 / 4,8 | 8,0 / 6,5 |
| ruim sobre folha / ruim-suave / papel | 6,0 / 4,8 / 5,4 | 6,1 / 5,5 / 6,7 |
| texto de opção não marcada e contador neutro (tinta sobre linha) | 11,6 | 10,5 |
| toast: texto / "Desfazer" | 14,2 / 9,4 | 15,1 / 7,4 |
| confirmar exclusão (sobre-carimbo do perigo: branco sobre ruim; no escuro #140F2E sobre ruim) | 6,2 | 6,8 |
| contorno sobre folha / papel / elevada (interface) | 3,4 / 3,0 / 3,4 | 3,7 / 4,1 / 3,4 |

Hoje reprovam e ficam corrigidos: pílulas de nível; texto da opção não marcada no segmento (tinta-2 sobre linha, 4,0); anel do círculo (2,0); borda de campo (1,4); linha "fora deste mês" com opacidade .55 (passa a usar cor explícita).

### 1.2 Tipografia

Só fontes do sistema, com `font-variant-numeric: tabular-nums` em todo valor.
- **Arredondada** (títulos e valores): `ui-rounded, "SF Pro Rounded", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`
- **Texto**: `system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`
- **Mono** (dias, parcelas, contagens, datas do carimbo): `ui-monospace, "SF Mono", Menlo, Consolas, monospace`

| Papel | Família | Tamanho / altura | Peso | Onde |
|---|---|---|---|---|
| Tese | arredondada | clamp(34px, 11vw, 44px) / 1 | 750 | sobra (ou falta) no Resumo |
| Marca | arredondada | 34 / 1,05 | 800 | "Conta Certa" na tela Entrar |
| Total da lista | arredondada | 28 / 1,05 | 750 | "Falta pagar" no topo de Contas e Receitas |
| Folha | arredondada | 24 / 1,15 | 750 | nome da conta, título da etapa, nome em Minha conta |
| Percentual | arredondada | 24 / 1 | 750 | réguas (16 na planilha do Histórico) |
| Barra | arredondada | 21 / 1,1 | 750 | título da tela (18 abaixo de 360 px, 24 a partir de 900 px) |
| Medidor | arredondada | 19 / 1,2 | 700 | "Falta pagar" no Resumo; valor dentro do campo de valor |
| Valor | arredondada | 17 / 1 | 650 | valor da linha e do recibo |
| Mês do seletor | arredondada | 16 / 1 | 750 | "Dezembro" na barra |
| Nome | texto | 16 / 1,25 | 600 | nome da conta, item do menu |
| Corpo | texto | 16 / 1,4 | 400 | parágrafos |
| Apoio | texto | 15 / 1,4 | 400 | explicações em tinta-2 |
| Rótulo | texto | 13 / 1,3 | 650 | rótulo de campo, em tinta-2 |
| Dica e erro | texto | 13 / 1,35 | 400 (erro 600) | abaixo do campo |
| Cabeçalho | texto | 12 / 1 | 700, caixa alta, .06em | cabeçalho de grupo e de bloco |
| Célula | texto | 10,5 / 1 | 700, caixa alta, .08em | rótulo das caixas da ficha e colunas da planilha |
| Dado | mono | 12 / 1,3 | 500 | meta da linha, contagens, somas de grupo (13 na sobra da planilha) |
| Marca de régua | mono | 11 / 1 | 500 | 0%, 70%, 85%; ano do seletor em 10 com .16em |
| Carimbo | arredondada | 10,5 na linha, 24 no grande | 800, caixa alta, .14em | a data do datador vai em mono 10, 700, .14em |
| R$ | a do número | .72em | 600, tinta-2 | antes de todo valor (no número-tese, tinta) |
| Campo | texto | 17 | 400 | 16 ou mais evita o zoom do iPhone ao focar |

### 1.3 Espaço, raios, sombras e camadas

- **Espaço** (base 4): 4, 8, 12, 16, 24, 32. Margem lateral 16 no celular e 24 a partir de 900 px; coluna de conteúdo com no máximo 640 px. Entre blocos do Resumo, 12; entre grupos da lista, 24; título de bloco com 28 em cima e 10 embaixo. Toda área de toque tem 44 px ou mais.
- **Raios:** carimbo 4 (linha) e 8 (grande); etiqueta 6; controle 12 (campo, botão, item de menu, botão de ícone, ficha); trilho do segmento 13 com opção 10; cartão 18 (pilha, medidor, planilha, vazio, recibo); folha 24; pílula 999 (contador, FAB, pílula de voltar ao mês). Botão e campo passam a ter o mesmo raio (hoje 14 e 12).
- **Sombras:**
  - `--sombra-papel`: `0 1px 0 rgba(23,35,30,.05)` nos cartões; no escuro, nenhuma (o fio basta).
  - `--sombra-flutua`: `0 1px 2px rgba(23,35,30,.08), 0 12px 28px -10px rgba(23,35,30,.32)` no FAB e no toast; escuro `0 1px 2px rgba(0,0,0,.4), 0 14px 30px -12px rgba(0,0,0,.8)`.
  - `--sombra-camada`: `0 24px 60px -18px rgba(23,35,30,.38)` na gaveta e na folha; escuro com `rgba(0,0,0,.9)`.
  - Opção marcada do segmento: `0 1px 2px rgba(0,0,0,.14)`.
- **Camadas (z-index):** barra 10, FAB 20, véu 25, gaveta 30, folha 40, toast 60.

### 1.4 Movimento

Curvas: **chega** `cubic-bezier(.2,.9,.3,1)`; **sai** `cubic-bezier(.4,0,1,1)`; **carimbo** `cubic-bezier(.2,1.4,.4,1)` (passa do ponto e volta).

| O quê | Duração | Como |
|---|---|---|
| Toque em botão, linha, FAB | 120 ms | botão e FAB `scale(.98)`; linha ganha fundo `--linha` |
| Véu | 180 ms | opacidade, linear |
| Gaveta | entra 260 ms, sai 200 ms | desliza da esquerda (chega / sai) |
| Folha | entra 280 ms, sai 200 ms | sobe de baixo (chega / sai) |
| Etapa da folha (ficha, editar, excluir) | 160 ms | troca com 16 px de deslize no sentido de ir ou voltar |
| Troca de mês | 180 ms | conteúdo troca com 12 px de deslize no sentido da seta |
| Toast | entra 180 ms, sai 140 ms | sobe 12 px e aparece |
| Carimbo | 340 ms | de `scale(2.4)` e giro mais forte até assentar no giro dele, opacidade 0 até .92 |
| Anel ao dar baixa | 300 ms | pulso 1, 1,18, 1 enquanto enche de violeta |
| Fita e medidores | 200 ms | cor e largura das tiras |
| Esqueleto | 1,2 s | brilho linear contínuo |

**Movimento reduzido:** continua a regra global que já existe (animações e transições a .01ms). O efeito: gaveta, folha, toast, etapa e troca de mês aparecem no lugar, sem deslizar; o carimbo aparece já batido, sem escala; o anel enche sem pulso; o esqueleto fica parado; `scroll-behavior` volta a `auto`. Regra para o front: o último quadro de toda animação tem de ser o estado de repouso (carimbo visível, gaveta aberta), senão algo some com movimento reduzido.

## 2. Menu lateral

- **Celular (até 899 px):** gaveta à esquerda, largura `min(296px, 82vw)`, fundo `--elevada`, `--sombra-camada`, encostada nas bordas da tela (sem raio). Abre pelo ≡ da barra; fecha no ×, no véu, no Esc e ao escolher um item. Aberta: conteúdo atrás com `inert`, rolagem travada, foco no item ativo; ao fechar, o foco volta ao ≡.
- **A partir de 900 px:** coluna fixa de 264 px, fundo `--folha`, fio de 1 px à direita, sem sombra, sem × e sem ≡ na barra. A folha que sobe vira diálogo central (seção 5.7).
- **Topo:** ícone do app em 34 px (o próprio `/icone.svg`, raio 10), "Conta Certa" em 18/750 arredondada e "Contas da casa" em 13 tinta-2; × de 44 px à direita (só no celular). Espaço de cima: área segura + 10 px.
- **Itens:** Resumo, Contas, Receitas, Histórico, um fio, Ajustes. Linha de 50 px, raio 12, ícone 22 px em tinta-2, rótulo 16/600. **Ativo:** fundo `--carimbo-suave`, rótulo e ícone em `--carimbo`, peso 700. Pressionado: fundo `--linha`. Subpágina de Ajustes e folha aberta mantêm ativo o item da tela de baixo.
- **Contador** (pílula de 22 px, mono 12/700, à direita do rótulo): em Contas, o número de atrasadas (`--ruim` sobre `--ruim-suave`); sem atrasadas, o que vence hoje (`--medio` sobre `--medio-suave`); sem nenhuma, nada. Em Receitas, o número a confirmar (`--tinta` sobre `--linha`, neutro). O link leva o texto completo no `aria-label` ("Contas, 2 atrasadas").
- **Rodapé:** fio e "Entrou como Fabioli" em 13 px; o toque abre Minha conta. Importa porque os dois entram e a baixa registra quem pagou.
- **Por que gaveta clara e não "capa escura de carnê":** coluna escura com conteúdo claro tem cara de painel administrativo e pesa num app de casa; no escuro a diferença some. Papel claro com sombra separa bem e deixa o carimbo como a única nota forte.

**Menu aberto no celular (gaveta de 296 px sobre o véu)**

```
┌─────────────────────────────┐░░░░░░░░░
│ [ícone] Conta Certa       × │░░░░░░░░░  topo: ícone do app, nome e fechar
│         Contas da casa      │░░░░░░░░░
│                             │░░░░░░░░░
│  [recibo]   Resumo          │░░░░░░░░░
│▐ [boleto]   Contas      (2) │░░░░░░░░░  item ativo: fundo violeta suave, texto violeta
│  [cédula]   Receitas    (7) │░░░░░░░░░  contador: atrasadas (vermelho) ou a confirmar (neutro)
│  [barras]   Histórico       │░░░░░░░░░
│  ─────────────────────────  │░░░░░░░░░  fio separa as telas do mês de Ajustes
│  [ajustes]  Ajustes         │░░░░░░░░░
│                             │░░░░░░░░░
│                             │░░░░░░░░░
│ ─────────────────────────── │░░░░░░░░░
│ Entrou como Fabioli         │░░░░░░░░░  rodapé: quem entrou; toque abre Minha conta
└─────────────────────────────┘░░░░░░░░░
```

**Ícones** (desenhados por nós; `viewBox="0 0 24 24"`, `fill="none"`, `stroke="currentColor"`, `stroke-width="1.9"`, pontas e junções redondas; 22 px no menu, 24 na barra):

| Ícone | O que desenha | Caminho |
|---|---|---|
| Menu | três linhas de recibo, a última curta (traço 2) | `<path d="M4 7h16M4 12h16M4 17h10"/>` |
| Resumo | recibo com a borda de baixo serrilhada | `<path d="M6 3.5h12v17l-2-1.3-2 1.3-2-1.3-2 1.3-2-1.3-2 1.3z"/><path d="M9 8h6M9 11.5h6M9 15h3"/>` |
| Contas | boleto com código de barras | `<rect x="2.5" y="5.5" width="19" height="13" rx="2.5"/><path d="M6.5 9v6M8.8 9v6M12 9v6M14.3 9v6M17.5 9v6"/>` |
| Receitas | cédula com a seta entrando | `<rect x="2.5" y="10" width="19" height="10.5" rx="2.5"/><path d="M6 15.25h.01M18 15.25h.01"/><circle cx="12" cy="15.25" r="2"/><path d="M12 2.5v4.5M9.8 4.9 12 7.1l2.2-2.2"/>` |
| Histórico | barras (o de hoje, que ela já conhece) | `<path d="M4 19.5h16M7 16v-5M12 16V6M17 16v-8"/>` |
| Ajustes | controles deslizantes (o de hoje) | `<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2.3"/><circle cx="10" cy="17" r="2.3"/>` |
| Avisos | sino | `<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15z"/><path d="M10 21.2a2 2 0 0 0 4 0"/>` |
| Níveis | trilho com ponteiro | `<rect x="2.5" y="10" width="19" height="4.5" rx="2.25"/><path d="M14.5 6.5v11.5"/>` |
| Instalar | celular com seta para dentro | `<rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M12 7v6.5M9.5 11 12 13.5 14.5 11M10.5 18.5h3"/>` |
| Cópia | planilha | `<rect x="4" y="3.5" width="16" height="17" rx="2.5"/><path d="M4 9h16M4 14.5h16M10 9v11.5"/>` |
| Minha conta | pessoa | `<circle cx="12" cy="8.5" r="3.5"/><path d="M5 20c1.2-3.6 4-5.5 7-5.5s5.8 1.9 7 5.5"/>` |
| Editar | lápis | `<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>` |
| Excluir | lixeira | `<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13"/>` |
| Voltar ao mês | seta curva | `<path d="M9 14l-4-4 4-4"/><path d="M5 10h9a5 5 0 0 1 0 10h-2"/>` |
| Compartilhar do iPhone (passo da instalação) | quadrado com seta para cima | `<path d="M12 3v12M8 7l4-4 4 4"/><path d="M8 11H6.5A1.5 1.5 0 0 0 5 12.5v7A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5v-7a1.5 1.5 0 0 0-1.5-1.5H16"/>` |

Seta, ×, + e ✓ continuam os de hoje (`ICONE.esq`, `dir`, `x`, `mais`, `check`).

## 3. Barra do topo

- Fixa no topo (`position: sticky`), altura 60 px + área segura, fundo `--papel` a 88% com desfoque de 16 px, fio de 1 px embaixo.
- **Esquerda:** ≡ em botão de 44 px (raio 12). Em subpágina de Ajustes, no lugar do ≡ vem ‹ ("Voltar para Ajustes").
- **Título:** 21/750 arredondada, uma linha, com reticências.
- **Seletor de mês** (só em Resumo, Contas e Receitas): `‹` (36 × 44), rótulo de duas linhas e `›` (36 × 44), uns 150 px no total, sem borda e sem fundo: o mês é texto, não um botão gordo. O rótulo põe o ano em mono 10 com .16em em tinta-2 e embaixo o mês em 16/750 com inicial maiúscula (é a mesma assinatura do cabeçalho de hoje, "2026" sobre "Dezembro", em tamanho de barra). As setas ficam em tinta-2. Cabe a 320 px ao lado de "Receitas" em 18 px.
- **Fora do mês atual:** o nome do mês fica violeta e aparece no topo do conteúdo a pílula "Voltar para dezembro" (ícone de seta curva, `--carimbo` sobre `--carimbo-suave`, 14/650). O rótulo do mês não é botão, para não ter botão que às vezes não faz nada.
- **Histórico e Ajustes:** sem seletor; o Histórico já é a navegação entre meses.
- **A partir de 900 px:** o conteúdo da barra alinha com a coluna de 640 px (título em 24), em vez de esticar de ponta a ponta.
- Acessibilidade: o seletor é `role="group"` com `aria-label="Mês"`; as setas dizem o destino ("Mês anterior: novembro"); o rótulo tem `aria-live="polite"` para anunciar a troca.

## 4. Telas a 390 px

Moldes, para nenhuma tela vizinha repetir a outra: **Resumo** é um painel com uma tese (recibo com a sobra grande), dois medidores lado a lado e as réguas, sem nenhuma linha de lista. **Contas e Receitas** são lista e usam o mesmo molde de propósito: é a mesma tarefa (dar baixa) nos dois sentidos do dinheiro, e o que muda é a palavra (pagar, receber), o carimbo e a ausência de vermelho nas receitas. **Histórico** é planilha, com colunas alinhadas e linha de média. **Ajustes** é índice com o estado de cada item. Na folha, a **ficha** é um canhoto de caixas (lê-se, não se preenche) e **editar** é formulário.

Legenda: `≡` menu, `‹ ›` setas, `◯` anel em aberto, `●` anel pago, `[PAGO]` carimbo pequeno, `▮` tira paga, `▯` tira em aberto, `╔═╗` primário, `┌─┐` secundário, `░` véu.

**Resumo (o mês fecha?)**

```
┌────────────────────────────────────────┐
│ ≡  Resumo               ‹  2026   ›    │  barra 60 px, fixa
│                             Dezembro   │
├────────────────────────────────────────┤
│ ┌────────────────────────────────────┐ │  convite: só quando cabe, some com Agora não
│ │ Ligue os avisos: um dia antes de   │ │
│ │ cada vencimento, o celular avisa.  │ │
│ │                  Ligar   Agora não │ │
│ └────────────────────────────────────┘ │
│ ┌────────────────────────────────────┐ │  recibo: a tese da tela
│ │ Renda ............... R$ 18.400,00 │ │
│ │ Contas .............. R$ 17.730,50 │ │
│ │ ────────────────────────────────── │ │
│ │ Sobra                 R$ 669,50    │ │
│ │                       ══════════   │ │  sobra 44 px, sublinhado duplo
│ └────────────────────────────────────┘ │
│ ┌─────────────────┐┌─────────────────┐ │  medidores: são links
│ │ Contas         ›││ Receitas       ›│ │
│ │ 14 de 24 pagas  ││ 6 de 13 receb.  │ │
│ │ ▮▮▮▮▮▮▮▮▯▯▯▯▯▯▯ ││ ▮▮▮▮▮▮▯▯▯▯▯▯▯   │ │  fita: uma tira por conta
│ │ Falta pagar     ││ Falta receber   │ │
│ │ R$ 7.180,50     ││ R$ 7.700,00     │ │
│ └─────────────────┘└─────────────────┘ │
│ NÍVEIS                        Ajustar  │
│ ┌────────────────────────────────────┐ │
│ │ Comprometimento              74,2% │ │  réguas num cartão só
│ │ da renda vai p/ passivos   [Médio] │ │
│ │ ░░░░░░░░░░░░░░░░░░░▓▓▓█▓░░░░░░     │ │
│ │ 0%                 70%  85%        │ │
│ │ ────────────────────────────────── │ │
│ │ Investimento                 22,4% │ │
│ │ da renda vai p/ ativos       [Bom] │ │
│ │ ░░░░░░░▒▒▒▒▒▒▒█▓▓▓▓▓▓▓▓▓▓▓▓▓▓      │ │
│ │ 0%     10%    20%                  │ │
│ └────────────────────────────────────┘ │
└────────────────────────────────────────┘
```
- Medidor com tudo pago: no lugar de "Falta pagar R$ 0,00" entra o carimbo grande "PAGO / DEZ 2026" (em Receitas, "RECEBIDO"). Testado no mock: lê como "conjunto fechado" sem cobrir número nenhum.
- Mês sem receita: o recibo mostra "Falta" em vermelho e, no lugar das réguas, "Lance as receitas de dezembro para ver o comprometimento e o investimento." com o link "Ir para Receitas".
- Abaixo de 360 px os dois medidores empilham (o "6 de 13 recebidas" quebrava e desalinhava).

**Contas (o que pagar e o que já foi)**

```
┌────────────────────────────────────────┐
│ ≡  Contas               ‹  2026   ›    │
│                             Dezembro   │
├────────────────────────────────────────┤
│ Falta pagar                  14 de 24  │  total 28 px
│ R$ 7.180,50                     pagas  │
│ ▮▮▮▮▮▮▮▮▮▮▮▮▮▯▯▯▯▯▯▯▯▯▯▯▯▯▯▯▯▯▯▯▯▯▯▯▯  │  fita 8 px, mesma ordem do mês
│                                        │
│ ATRASADAS              2 · R$ 2.140,00 │  grupo atrasado em vermelho
│ ┌────────────────────────────────────┐ │
│ │ ◯  Condomínio           R$ 890,00  │ │  anel vermelho, meta vermelha
│ │    venceu 10/12                    │ │
│ │    ─────────────────────────────── │ │
│ │ ◯  Geladeira          R$ 1.250,00  │ │
│ │    venceu 12/12 · 1/3              │ │
│ └────────────────────────────────────┘ │
│ VENCEM HOJE            5 · R$ 4.609,30 │
│ ┌────────────────────────────────────┐ │
│ │ ◯  Cartão Roxo         R$ 2.180,40 │ │  vence hoje: anel e meta mostarda
│ │    vence hoje                      │ │
│ │    ...                             │ │
│ └────────────────────────────────────┘ │
│ A PAGAR                8 · R$ 4.683,20 │
│ ┌────────────────────────────────────┐ │
│ │ ◯  Reserva de emerg.   R$ 1.500,00 │ │
│ │    dia 20 · [ativo]                │ │  ativo: etiqueta neutra
│ │    ...                             │ │
│ └────────────────────────────────────┘ │
│ PAGAS                  9 · R$ 6.593,00 │
│ ┌────────────────────────────────────┐ │
│ │ ●  Escola              R$ 1.480,00 │ │  anel cheio violeta, nome e valor apagados
│ │    [PAGO] 05/12 Fabioli            │ │  carimbo pequeno, giro varia por conta
│ │    ...                             │ │
│ └────────────────────────────────────┘ │
│ FORA DESTE MÊS         1 · R$ 148,00   │
│                          ╭──────────╮  │
│                          │ + Conta  │  │  FAB fixo, acima da barra de gestos
│                          ╰──────────╯  │
└────────────────────────────────────────┘
```
- Toque no anel: baixa com carimbo e toast. Toque no nome ou no valor: abre a ficha.
- Grupos na ordem de hoje: Atrasadas, Vencem hoje, Vencem amanhã, A pagar, Pagas, Fora deste mês.

**Receitas (mesmo molde de Contas, de propósito)**

```
┌────────────────────────────────────────┐
│ ≡  Receitas             ‹  2026   ›    │
│                             Dezembro   │
├────────────────────────────────────────┤
│ Falta receber                 6 de 13  │
│ R$ 7.700,00                 recebidas  │
│ ▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▮▯▯▯▯▯▯▯▯▯▯▯▯▯▯▯▯▯▯▯▯  │
│                                        │
│ A CONFIRMAR            3 · R$ 4.500,00 │  A confirmar é neutro: anel e texto sem vermelho
│ ┌────────────────────────────────────┐ │
│ │ ◯  Cliente Padaria     R$ 2.200,00 │ │
│ │    era dia 10                      │ │
│ │    ...                             │ │
│ └────────────────────────────────────┘ │
│ CAEM HOJE · CAEM AMANHÃ · A RECEBER    │
│ RECEBIDAS             6 · R$ 13.918,00 │
│ ┌────────────────────────────────────┐ │
│ │ ●  Salário             R$ 4.018,00 │ │
│ │    [RECEBIDO] 05/12 Fabioli        │ │  carimbo RECEBIDO
│ │    ...                             │ │
│ └────────────────────────────────────┘ │
│                          ╭──────────╮  │
│                          │+ Receita │  │
│                          ╰──────────╯  │
└────────────────────────────────────────┘
```

**Histórico (planilha, não lista)**

```
┌────────────────────────────────────────┐
│ ≡  Histórico                           │
│                                        │
├────────────────────────────────────────┤
│ ┌────────────────────────────────────┐ │
│ │ MÊS        COMPR. INVEST.     SOBRA│ │  cabeçalho em caixa alta, fundo papel
│ │════════════════════════════════════│ │
│ │ Média       75,7%   16,2%    304,25│ │  linha Média só com 2 meses ou mais
│ │ 4 meses     médio   médio          │ │
│ │════════════════════════════════════│ │
│ │ Dezembro    74,2%   22,4%    669,50│ │  cada linha abre o Resumo do mês
│ │ 14 de 24    médio     bom          │ │
│ │ ───────────────────────────────────│ │
│ │ Novembro    68,9%   18,1%  1.240,00│ │
│ │ 24 de 24      bom   médio          │ │
│ │ ───────────────────────────────────│ │
│ │ Outubro     88,3%    9,4% -1.105,30│ │  sobra negativa em vermelho
│ │ 23 de 23     ruim    ruim          │ │
│ └────────────────────────────────────┘ │
└────────────────────────────────────────┘
```
- Com um mês só, a linha Média some (repetiria o próprio mês).

**Ajustes (índice com o estado de cada item)**

```
┌────────────────────────────────────────┐
│ ≡  Ajustes                             │
│                                        │
├────────────────────────────────────────┤
│ ┌────────────────────────────────────┐ │
│ │ [sino]    Avisos de vencimento   › │ │  linha de 60 px: ícone, nome, estado, seta
│ │           ● Ligados neste aparelho │ │  ponto: verde ligado, contorno desligado, vermelho bloqueado
│ │           ─────────────────────────│ │
│ │ [régua]   Níveis                 › │ │
│ │           Bom até 70% e desde 20%  │ │
│ │           ─────────────────────────│ │
│ │ [celular] Instalar no celular    › │ │
│ │           Instalado                │ │
│ │           ─────────────────────────│ │
│ │ [tabela]  Cópia de segurança     › │ │
│ │           Planilha com os meses    │ │
│ │           ─────────────────────────│ │
│ │ [pessoa]  Minha conta            › │ │
│ │           Fabioli · senha e sair   │ │
│ └────────────────────────────────────┘ │
└────────────────────────────────────────┘
```

Subpáginas de Ajustes: mesma composição nas cinco (barra com ‹, texto de apoio curto, um bloco, uma ação). São páginas e não folhas, porque têm rota própria e o ‹ da barra resolve a volta no app instalado.

**Avisos de vencimento**

```
┌────────────────────────────────────────┐
│ ‹  Avisos de vencimento                │
│                                        │
├────────────────────────────────────────┤
│ ● Ligados neste aparelho               │  estado com ponto colorido; os 5 estados usam o mesmo molde
│                                        │
│ Um dia antes de cada vencimento, às    │
│ 9h, o celular avisa quais contas       │
│ vencem. Conta lançada depois das 9h    │
│ com vencimento no dia seguinte é       │
│ avisada às 19h.                        │
│                                        │
│ ┌────────────────┐  ┌────────────────┐ │
│ │ Mandar teste   │  │   Desligar     │ │  desligado: um primário Ligar avisos neste aparelho
│ └────────────────┘  └────────────────┘ │
└────────────────────────────────────────┘
```
**Níveis**

```
┌────────────────────────────────────────┐
│ ‹  Níveis                              │
│                                        │
├────────────────────────────────────────┤
│ Comprometimento é quanto da renda vai  │
│ para passivos. Investimento, quanto    │
│ vai para ativos.                       │
│                                        │
│ ┌────────────────────────────────────┐ │
│ │ Comprometimento                    │ │
│ │ ░░░░░░░░░░░░░░░░░░░░▒▒▒▒▒▓▓▓▓▓     │ │  a régua é a prévia: mexe junto com os campos
│ │ 0%                  70%  85%       │ │
│ │ Bom até [ 70 %]   Médio até [ 85 %]│ │
│ │ Acima de 85% é ruim.               │ │  campos com sufixo %
│ └────────────────────────────────────┘ │
│ ┌ Investimento: mesmo molde ─────────┐ │
│ └────────────────────────────────────┘ │
│                                        │
│ ╔════════════════════════════════════╗ │
│ ║            Salvar níveis           ║ │
│ ╚════════════════════════════════════╝ │
└────────────────────────────────────────┘
```
**Instalar no celular**

```
┌────────────────────────────────────────┐
│ ‹  Instalar no celular                 │
│                                        │
├────────────────────────────────────────┤
│ No iPhone, o aviso só funciona com o   │
│ app aberto pelo ícone da tela de       │
│ início.                                │
│                                        │
│ 1  Abra contacerta-casa.pages.dev      │  números em mono 15 px: é uma sequência de verdade
│    no Safari                           │
│ 2  Toque em [compartilhar]             │  ícone de compartilhar desenhado no texto
│    Compartilhar                        │
│ 3  Escolha Adicionar à Tela de Início  │
│ 4  Abra pelo ícone novo e entre        │
└────────────────────────────────────────┘
```
**Cópia de segurança**

```
┌────────────────────────────────────────┐
│ ‹  Cópia de segurança                  │
│                                        │
├────────────────────────────────────────┤
│ Baixa todos os meses numa planilha     │
│ (abre no Excel e no Google             │
│ Planilhas).                            │
│                                        │
│ ┌────────────────────────────────────┐ │
│ │  [tabela]  Baixar planilha         │ │  secundário largo
│ └────────────────────────────────────┘ │
└────────────────────────────────────────┘
```
**Minha conta**

```
┌────────────────────────────────────────┐
│ ‹  Minha conta                         │
│                                        │
├────────────────────────────────────────┤
│ Fabioli                                │  nome em 24 px arredondado
│ fabi@exemplo.com                       │
│                                        │
│ Nova senha                             │
│ ┌────────────────────────────────────┐ │
│ │                                    │ │
│ └────────────────────────────────────┘ │
│ ┌────────────────────────────────────┐ │
│ │            Trocar senha            │ │  secundário
│ └────────────────────────────────────┘ │
│                                        │
│ ────────────────────────────────────   │
│ ┌────────────────────────────────────┐ │
│ │        Sair deste aparelho         │ │  perigo, isolado no fim
│ └────────────────────────────────────┘ │
└────────────────────────────────────────┘
```
**Entrar (sem barra e sem menu)**

```
┌────────────────────────────────────────┐
│                                        │  topo a 14% da altura + área segura
│                                        │
│                                        │
│ [ícone 64]                             │
│                                        │
│ Conta Certa                            │  34 px arredondado 800
│ As contas da casa, com baixa, aviso    │
│ de vencimento e histórico.             │
│                                        │
│ E-mail                                 │
│ ┌────────────────────────────────────┐ │
│ │ fabi@exemplo.com                   │ │
│ └────────────────────────────────────┘ │
│ Senha                                  │
│ ┌────────────────────────────────────┐ │
│ │ ••••••                             │ │
│ └────────────────────────────────────┘ │
│ E-mail ou senha não conferem.          │  erro sob o campo, borda do campo em vermelho
│                                        │
│ ╔════════════════════════════════════╗ │
│ ║               Entrar               ║ │  primário
│ ╚════════════════════════════════════╝ │
└────────────────────────────────────────┘
```
Código do autenticador: mesmo molde, título "Código do autenticador", um campo de 6 dígitos em mono 24 px com espaçamento .3em e o primário "Confirmar".

**Ficha da conta (detalhe).** Abre como folha sobre a lista. A primeira etapa só mostra e age: nada de formulário à vista.

**Ficha da conta em aberto (folha que sobe)**

```
┌────────────────────────────────────────┐
│░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░│
│                 ──────                 │  puxador (só se arrastar fechar existir)
│ Geladeira                            × │  nome 24 px
│                                        │
│ ┌────────────────────────────────────┐ │  ficha: caixas de carnê, rótulo 10,5 px
│ │ VENCIMENTO       │ VALOR           │ │
│ │ 12/12            │ R$ 1.250,00     │ │
│ │──────────────────┼─────────────────│ │
│ │ PARCELA          │ TIPO            │ │
│ │ 1 de 3           │ Passivo         │ │
│ └────────────────────────────────────┘ │
│                                        │
│ Venceu há 3 dias. Última parcela em    │  situação: vermelho se atrasada
│ fevereiro.                             │
│                                        │
│ ╔════════════════════════════════════╗ │
│ ║           Dar baixa hoje           ║ │  primário: uma ação principal
│ ╚════════════════════════════════════╝ │
│ Paguei outro valor ou em outra data    │  link: abre valor e data
│ ────────────────────────────────────   │
│ ┌────────────────┐  ┌────────────────┐ │
│ │    Editar      │  │    Excluir     │ │  Excluir: secundário com texto vermelho
│ └────────────────┘  └────────────────┘ │
└────────────────────────────────────────┘
```
**Ficha da conta paga**

```
┌────────────────────────────────────────┐
│░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░│
│                 ──────                 │
│ Escola                               × │
│                                        │
│ ┌────────────────────────────────────┐ │
│ │ VENCIMENTO       │ VALOR           │ │
│ │ 05/12            │ R$ 1.480,00     │ │
│ │──────────────────┼─────────────────│ │
│ │ REPETE           │ TIPO            │ │
│ │ Todo mês         │ Passivo         │ │
│ └──────────────────────╱  PAGO  ╱────┘ │  carimbo datador: PAGO + data, cruza a borda da ficha
│ Paga em 05/12        ╱05 DEZ 2026╱     │  texto ao lado do carimbo, nunca embaixo dele
│ por Fabioli.                           │
│                                        │
│ ┌────────────────────────────────────┐ │
│ │           Desfazer baixa           │ │  secundário
│ └────────────────────────────────────┘ │
│ ────────────────────────────────────   │
│ ┌────────────────┐  ┌────────────────┐ │
│ │    Editar      │  │    Excluir     │ │
│ └────────────────┘  └────────────────┘ │
└────────────────────────────────────────┘
```
- Fora deste mês: mesma ficha, sem carimbo, com "Tirada de dezembro. Nos outros meses ela continua." e um secundário para trazer de volta.
- Pago com outro valor: "Pagos R$ 1.500,00 em 05/12 por Fabioli (previsto R$ 1.480,00)."

**Nova conta (o botão da tela já define conta ou receita)**

```
┌────────────────────────────────────────┐
│░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░│
│                 ──────                 │
│ Nova conta                           × │
│                                        │  subtítulo some: o mês já está na barra
│ Nome                                   │
│ ┌────────────────────────────────────┐ │
│ │ Ex.: Luz, Cartão Nubank            │ │
│ └────────────────────────────────────┘ │
│ Valor                   Dia do venc.   │
│ ┌──────────────────────┐ ┌───────────┐ │
│ │ R$ 0,00              │ │ 10        │ │
│ └──────────────────────┘ └───────────┘ │
│ Tipo                                   │
│ [▐   Passivo   ▌      Ativo          ] │
│ Ativo: o dinheiro continua de vocês    │  dica em 13 px, peso normal
│ ou rende. Passivo: sai e não volta.    │
│ Repete                                 │
│ [▐ Todo mês ▌ Parcelado   Só uma vez ] │
│ Total de parcelas    Parcela de dez.   │  só aparece com Parcelado
│ ┌─────────────────┐  ┌───────────────┐ │
│ │ 10              │  │ 1             │ │
│ └─────────────────┘  └───────────────┘ │
│                                        │
│ ╔════════════════════════════════════╗ │
│ ║          Adicionar conta           ║ │  o rótulo diz o que nasce: Adicionar conta
│ ╚════════════════════════════════════╝ │
└────────────────────────────────────────┘
```
**Editar (segunda etapa da mesma folha)**

```
┌────────────────────────────────────────┐
│░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░│
│                 ──────                 │
│ ‹  Editar Geladeira                  × │  ‹ volta para a ficha sem fechar a folha
│                                        │
│ Nome                                   │
│ ┌────────────────────────────────────┐ │
│ │ Geladeira                          │ │
│ └────────────────────────────────────┘ │
│ Valor previsto          Dia            │
│ ┌──────────────────────┐ ┌───────────┐ │
│ │ R$ 1.250,00          │ │ 12        │ │  R$ por dentro do campo; valor em 19 px arredondado
│ └──────────────────────┘ └───────────┘ │
│ Tipo                                   │
│ ┌────────────────────────────────────┐ │
│ │▐   Passivo   ▌      Ativo          │ │  escolha segmentada: fundo linha, opção ativa em papel
│ └────────────────────────────────────┘ │
│ Vale para                              │
│ ┌────────────────────────────────────┐ │
│ │▐ Só dezembro ▌ Dezembro e próximos │ │
│ └────────────────────────────────────┘ │
│ Os meses anteriores ficam como estão.  │
│                                        │
│ ╔════════════════════════════════════╗ │
│ ║         Salvar alterações          ║ │  primário: única ação desta etapa
│ ╚════════════════════════════════════╝ │
└────────────────────────────────────────┘
```
**Excluir (terceira etapa da mesma folha)**

```
┌────────────────────────────────────────┐
│░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░│
│                 ──────                 │
│ ‹  Excluir Geladeira                 × │
│                                        │
│ Geladeira está na parcela 1 de 3.      │
│                                        │
│ ┌────────────────────────────────────┐ │
│ │ Tirar só de dezembro               │ │  opção secundária: título + explicação, 64 px
│ │ Nos outros meses ela continua.     │ │
│ └────────────────────────────────────┘ │
│ ┌────────────────────────────────────┐ │
│ │ Excluir de dezembro em diante      │ │  opção de perigo: título em vermelho
│ │ O que já foi pago fica no histórico│ │
│ └────────────────────────────────────┘ │
│                                        │
│ Depois do primeiro toque:              │
│ ╔════════════════════════════════════╗ │
│ ║ Toque de novo para excluir         ║ │  confirma na própria folha: fundo vermelho por 4 s
│ ╚════════════════════════════════════╝ │
└────────────────────────────────────────┘
```

## 5. Componentes

### 5.1 Linha de conta

- Grade: anel (54 px) · corpo (flexível) · valor; altura mínima 66 px; respiro de 16 px à direita. O fio entre linhas começa em 54 px, alinhado ao nome.
- **Anel:** círculo de 28 px com borda de 2 px; a área de toque é a coluna toda (54 × 66) e só faz a baixa.
- **Corpo** (botão que abre a ficha; o valor faz parte dele): nome em 16/600 numa linha com reticências; meta em mono 12 tinta-2, nesta ordem: situação · parcela `1/3` · etiqueta `ativo` · `só este mês` · `previsto R$ X` (quando pago com outro valor).
- **Valor:** arredondada 17/650 tabular, "R$" menor; mostra o valor efetivo (o pago, se já foi pago). Nunca corta.

| Estado | Anel | Meta | Nome e valor |
|---|---|---|---|
| A pagar | contorno | `dia 20` | tinta |
| Vence hoje ou amanhã | mostarda | `vence hoje` em mostarda 600 | tinta |
| Atrasada | vermelho | `venceu 10/12` em vermelho 600 | tinta |
| Paga | cheio de violeta, ✓ em sobre-carimbo | `[PAGO] 05/12 Fabioli` | tinta-2 |
| Receita a confirmar | contorno (neutro, sem vermelho) | `era dia 10` em tinta-2 600 | tinta |
| Recebida | cheio de violeta | `[RECEBIDO] 05/12 Fabioli` | tinta-2 |
| Fora deste mês | tracejado, desligado | `fora de dezembro` | tinta-2, valor riscado |
| Parcelada | conforme o estado | inclui `1/3` | conforme o estado |
| Ativo | conforme o estado | inclui etiqueta `ativo` neutra (11/600, fundo linha, texto tinta, raio 6) | conforme o estado |

Pressionar a linha dá fundo `--linha` por 120 ms. Abaixo de 360 px a meta corta com reticências: por isso o texto curto "venceu 10/12" (sem "dia").

### 5.2 Cabeçalho de grupo

`h2` em 12/700, caixa alta, .06em, tinta-2; à direita "2 · R$ 2.140,00" em mono 12, sem caixa alta. Atrasadas fica todo em vermelho; nas receitas, "A confirmar" fica neutro. 24 px acima, 8 abaixo, 6 px de recuo lateral.

### 5.3 Totais

- **Recibo (Resumo):** Renda e Contas com rótulo 15 tinta-2, pontilhado de 2 px em `--linha-forte` e valor 17/650. Fio de 1,5 px em tinta. Linha de soma: "Sobra" em 16/700 à esquerda e o número-tese à direita, com sublinhado duplo (`border-bottom: 4px double`), como total fechado em livro-caixa. Negativo: o rótulo vira "Falta" e rótulo, número e sublinhado ficam em vermelho. Se o número não couber ao lado do rótulo, desce para a linha de baixo, alinhado à direita.
- **Cabeçalho da lista:** "Falta pagar" em 14 tinta-2 e o valor em 28/750; à direita a contagem em mono 12 ("14 de 24" e "pagas" embaixo); a fita de 8 px logo abaixo. Tudo pago: o carimbo grande entra no lugar do valor.
- **Medidor (Resumo):** cartão que é link para a lista: nome 14/650 com › à direita, contagem em mono 12, fita de 10 px, "Falta pagar" em 13 e valor em 19/700.
- **Soma de grupo:** no cabeçalho de grupo (5.2).

### 5.4 Fita do mês

- Uma tira por conta (ou receita) do mês, na ordem do vencimento; a largura é proporcional ao valor (`flex-grow` igual ao valor), mínimo 3 px, vão de 2 px, altura 8 (lista) ou 10 (medidor), raio 2.
- Cor: paga em violeta, atrasada em vermelho, o resto em `--linha`. Nas receitas: recebida em violeta e o resto em `--linha` (a confirmar não vira vermelho). "Fora deste mês" não entra.
- Mostra numa olhada quantas faltam, quanto pesam e onde estão no mês. Com mais de 60 itens vira barra contínua, sem vãos.
- `aria-hidden="true"`: os números estão no texto ao lado.

### 5.5 Régua de nível

- Cabeçalho: nome 16/650 e percentual 24/750. Embaixo, legenda 13 tinta-2 ("da renda vai para passivos") e a pílula de nível (12/700, ponto de 7 px, cor sobre o suave).
- Trilho de 12 px com as três faixas reais (escala como hoje). **Novo:** a faixa onde o ponteiro está fica cheia; as outras ficam a .5 de opacidade no claro e .75 no escuro. O nível passa a ser lido pela posição e pela faixa acesa, não só pela cor da pílula.
- Ponteiro 4 × 24 em tinta, com anel de 2 px da cor do cartão. Marcas em mono 11 nos limites (0%, 70%, 85%).
- `role="img"` com `aria-label="Comprometimento 74,2%, nível médio"`.
- Em Ajustes › Níveis a mesma régua é a prévia e se move enquanto ela digita os limites.

### 5.6 Carimbo

- **Pequeno (na linha):** 10,5/800 arredondada, caixa alta, .14em, borda de 1,5 px, raio 4, padding 2 3 1 5, opacidade .92, máscara de ruído de hoje. Novo: giro entre -4° e -9° e posição da máscara variam por conta (um hash simples do id em `--giro` e `--gasto`), para cada carimbo parecer batido à mão. No claro, `mix-blend-mode: multiply` (tinta sobre papel); no escuro, normal.
- **Grande (carimbo datador):** palavra em 24/800, .16em, e embaixo a data em mono 10/700 ("05 DEZ 2026"); borda de 3 px com um fio interno de 1 px a 7 px da borda (`outline` com deslocamento negativo), raio 8, giro de -9° com a mesma variação. Mora em dois lugares:
  1. Ficha paga: cruzando a borda de baixo da ficha, à direita; o texto "Paga em 05/12 por Fabioli" fica à esquerda, nunca embaixo dele.
  2. Medidor do Resumo e cabeçalho da lista quando tudo do mês está pago: "PAGO / DEZ 2026" (receitas: "RECEBIDO").
- **Animação:** 340 ms ao dar baixa, na linha e na ficha. Na ficha, a folha espera o carimbo assentar (uns 0,45 s) e então fecha; com movimento reduzido, fecha na hora.
- **Onde nunca:** menu, botões, toast, títulos. Palavras: só PAGO e RECEBIDO.
- A máscara continua em `data:` (a CSP já permite `img-src 'self' data:`). Se a máscara não carregar, o elemento some: não trocar por URL externa.

### 5.7 Folha que sobe

- **Celular:** sobe de baixo, largura total (máximo 560), raio 24 no topo, fundo `--elevada`, `--sombra-camada`, véu atrás. Altura pelo conteúdo, no máximo a tela menos a área segura e mais 28 px; rola por dentro. Respiro 8 18 e embaixo 22 + área segura.
- **Puxador** (36 × 5, `--linha-forte`): só se o arrastar para fechar for feito; sem gesto, sai (hoje ele promete um gesto que não existe).
- **Cabeçalho:** ‹ (só nas etapas internas), título 24/750, × de 36 px em fundo `--linha` com área de toque de 44.
- **Etapas na mesma folha:** ficha, editar, excluir. O ‹ volta para a ficha sem fechar.
- **A partir de 900 px:** diálogo central de 480 px, raio 24 nos quatro cantos, sem puxador.
- Foco preso dentro; Esc e véu fecham; ao fechar, o foco volta para a linha que abriu.
- **Ficha:** grade de duas colunas de caixas com borda de 1 px `--contorno` e raio 12, como os campos de um carnê. Rótulo 10,5/700 caixa alta tinta-2; valor 18/650 arredondada (dia e parcela em mono 17/600). Caixas: Vencimento, Valor, Repete (ou Parcela), Tipo. Receita: Dia, Valor e Repete (quando sobra uma caixa, ela ocupa as duas colunas). Embaixo, a situação em 15 px ("Venceu há 3 dias." em vermelho).

### 5.8 Campos

- Rótulo em cima (13/650 tinta-2). Campo com 50 px de altura mínima, raio 12, borda de 1 px `--contorno`, fundo `--papel` (lê como espaço para preencher dentro da folha), texto 17.
- **Foco:** borda `--carimbo` e anel de 3 px `--carimbo-suave`. **Erro:** borda `--ruim`, mensagem embaixo do próprio campo em 13/600 vermelho ligada por `aria-describedby`; com foco, anel `--ruim-suave`. A mensagem de erro sai do pé do formulário e vai para o campo.
- **Valor:** "R$" dentro do campo à esquerda (15/600 tinta-2) e o número em arredondada 19/650 tabular; `inputmode="decimal"`. **Dia:** `inputmode="numeric"`, 2 dígitos. **Níveis:** sufixo "%" dentro do campo.
- **Escolha (segmento):** trilho `--linha`, padding 3, raio 13; opções de 44 px, 15/650 em `--tinta`; a marcada ganha fundo `--folha` e a sombra do segmento. Foco visível na opção marcada.
- **Dica:** 13/400 tinta-2 embaixo do campo.
- Cuidado para o front: dar classe ao rótulo (`.rotulo`) e não estilizar `.campo > span`, que pega também a dica e o erro (aconteceu no mock: a dica saiu em negrito).

### 5.9 Botões

| Tipo | Aparência | Uso |
|---|---|---|
| Primário | fundo `--carimbo`, texto `--sobre-carimbo`, 50 px, raio 12, 16/700; pressionado `--carimbo-forte` e `scale(.98)` | uma ação principal por tela ou etapa: Dar baixa hoje, Adicionar conta, Salvar alterações, Entrar |
| Secundário | transparente, borda 1 px `--contorno`, texto `--tinta`; pressionado fundo `--linha` | Desfazer baixa, Editar, Mandar teste, Baixar planilha, Trocar senha |
| Perigo | fundo `--ruim-suave`, texto `--ruim`; na confirmação, fundo `--ruim` e texto `--sobre-carimbo` | Excluir de dezembro em diante, Sair deste aparelho |
| Texto | sem caixa, `--carimbo` 15/650, 44 px de altura de toque | Paguei outro valor ou em outra data, Ajustar, Agora não |
| Ícone | 44 × 44, raio 12, ícone de 24 | ≡, ‹, × |
| FAB | pílula de 56 px, `--carimbo`, 17/750 arredondada, "+ Conta" ou "+ Receita", `--sombra-flutua`; 16 px da direita e área segura + 18 px de baixo | só em Contas e Receitas; some quando o vazio já mostra o botão |

O "Excluir" da ficha é secundário com texto vermelho: abre as opções, não exclui. Desabilitado: opacidade .5. Salvando: o rótulo fica, `aria-busy="true"`, sem girar nada.

### 5.10 Toast com desfazer

- Fundo `--toast-fundo`, texto `--toast-texto` 15, ação "Desfazer" em `--toast-acao` 15/750 com 44 px de toque; raio 14, respiro 14 16, `--sombra-flutua`.
- Posição: 16 px das laterais (máximo 420, centrado); de baixo, área segura + 88 px onde há FAB (fica acima dele) e área segura + 16 px nas outras telas. No computador, 32 px do fundo, centrado na coluna.
- Fica 6 s com ação e 3,5 s sem. `role="status"`. O texto repete o nome da ação: "Cartão Roxo: paga." e "Baixa desfeita."

### 5.11 Vazio, carregando e erro

**Vazio e mês fora do atual**

```
┌────────────────────────────────────────┐
│ ≡  Receitas             ‹  2027   ›    │
│                             Janeiro    │  mês em violeta quando não é o atual
├────────────────────────────────────────┤
│          ╭───────────────────────╮     │
│          │↶ Voltar para dezembro │     │  pílula volta ao mês atual (só fora dele)
│          ╰───────────────────────╯     │
│ ┌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌┐ │  folha tracejada: espaço para preencher
│ ╎   Nenhuma receita em janeiro       ╎ │
│ ╎ Lance o que entra no mês para ver  ╎ │
│ ╎ quanto da renda está comprometido. ╎ │
│ ╎      ╔═══════════════════════╗     ╎ │
│ ╎      ║  + Adicionar receita  ║     ╎ │  o FAB some enquanto o vazio mostra o botão
│ ╎      ╚═══════════════════════╝     ╎ │
│ └╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌┘ │
└────────────────────────────────────────┘
```
- **Vazio:** folha tracejada (1,5 px `--linha-forte`, raio 18): título 19/750, uma frase do que fazer e o primário. O FAB some enquanto ele aparece.
- **Carregando:** barra e menu reais desde o primeiro quadro (a navegação nunca espera). O conteúdo vira esqueleto com a forma da tela: no Resumo, recibo de 190 px, dois medidores de 150 e réguas de 260; nas listas, cabeçalho de 70 e seis linhas de 66 dentro de uma pilha. Brilho de 1,2 s.
- **Erro ao carregar:** no lugar do conteúdo, "Não deu para carregar dezembro." em 17/700, a causa em 15 tinta-2 (as mensagens de `mensagemErro` de hoje) e o secundário "Tentar de novo". Barra e menu continuam funcionando.
- **Erro de ação:** toast sem "Desfazer" com a causa. **Erro de campo:** embaixo do campo (5.8).

### 5.12 Convite (instalar ou ligar avisos)

Só no topo do Resumo, quando cabe (regra de hoje). Faixa `--carimbo-suave`, raio 16, texto 14 à esquerda e duas ações de texto à direita ("Ligar" ou "Como instalar" em violeta e "Agora não" em tinta-2).

## 6. O que sai do visual atual

| Sai | Por quê |
|---|---|
| Barra de abas de baixo (Mês, Histórico, Ajustes) | Pedido do menu lateral. Libera o rodapé para o FAB e o toast. |
| Cabeçalho gigante "2026 / Dezembro" com setas em círculo | Vira o seletor compacto da barra, mantendo o ano em mono sobre o mês. |
| Cartão único com recibo, duas réguas, barra pago/falta e abas na mesma rolagem | Era a queixa ("muito mal organizado"). Recibo, medidores e réguas vão para o Resumo; a lista fica só com o "falta pagar". |
| Abas Contas/Receitas (segmento) dentro do mês | Viram itens do menu. |
| Barra contínua pago/falta | Vira a fita do mês: o mesmo dado mais quantas faltam e quais. |
| Sombra difusa em todo cartão (`0 8px 24px`) | Papel sobre papel fica plano, com fio. Sombra só no que flutua: hierarquia mais clara e menos ruído. |
| Botão "claro" (violeta suave) | Quarto estilo de botão sem papel próprio. Ficam primário, secundário, perigo e texto. |
| Etiqueta "ativo" em violeta | Violeta é ação e carimbo. "ativo" vira etiqueta neutra. |
| Faixa lilás "pago-info" com o carimbo dentro | O carimbo grande passa a bater na ficha, com a data dentro, como carimbo de caixa. |
| Formulário de editar e opções de excluir empilhados abaixo do detalhe | Viram etapas da mesma folha; a primeira etapa só mostra e age. |
| `confirm()` do navegador para excluir | Caixa cinza do sistema, fora do visual e do tom. A confirmação vai para a própria folha. |
| Dois cartões de média no Histórico (o rótulo quebrava em duas linhas) | Vira a linha "Média" da planilha. |
| Ajustes como pilha de cartões com textos longos | Vira índice com o estado de cada item e cinco subpáginas. |
| Seletor Conta/Receita dentro de "Nova" | O botão da tela já diz o que nasce. Depende do aceite do UX. |
| "R$" do mesmo tamanho e peso do número | Fica menor e mais claro; o número manda. |
| Mensagem de erro no pé do formulário | Vai para baixo do campo com problema. |
| Opacidade .55 na linha "fora deste mês" | Derrubava o contraste; passa a usar cor explícita. |
| Anel e bordas em `--linha-forte` e `--linha` | Reprovavam 3:1; passam para `--contorno`. |
| Puxador sem gesto | Só fica se o arrastar para fechar existir. |

## 7. O que outros papéis precisam decidir

1. **UX e orquestrador:** qual tela abre pelo ícone (`#/mes`) e pelo aviso (`#/mes/AAAA-MM`). Recomendo Contas do mês nos dois, porque a rotina dela começa por "o que vence" e a baixa mora lá; o Resumo fica a um toque. Se for isso, vale pôr Contas em primeiro no menu.
2. **UX:** confirmação de exclusão em dois toques dentro da folha; "outro valor ou outra data" abrindo os campos acima do primário, que passa a dizer "Dar baixa"; a folha esperar o carimbo assentar antes de fechar; tirar o seletor Conta/Receita da Nova; o texto do botão que traz de volta uma conta tirada do mês (hoje "Voltar para dezembro", que colide com a pílula de voltar ao mês: sugiro "Trazer de volta para dezembro").
3. **Produtividade:** o que o contador do menu conta (proposta: atrasadas, ou as que vencem hoje; em Receitas, as a confirmar) e se o grupo Pagas recolhe quando passa de uns 10 itens.
4. **Front:** fazer ou não o arrastar para fechar (decide o puxador); `Intl.NumberFormat(...).formatToParts` para separar o "R$"; giro e desgaste do carimbo por hash do id; classes próprias para rótulo, dica e erro.
5. **Back:** nada novo para o visual. Fita e medidores usam o que `contacerta_mes` já devolve (vencimento, estado e efetivo de cada item); o recebido das receitas é somado no front.
