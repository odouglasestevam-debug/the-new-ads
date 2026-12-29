# Proposta de UX: organização e navegação

Papel: experiência do usuário. Fase 1. Aqui fica o que vai onde e como se chega lá. Cor, tipo e ícone final são do designer; função nova é do agente de produtividade.

## Decisões em uma olhada

1. Menu lateral com 5 itens: **Contas, Receitas, Resumo**, separador, **Histórico, Ajustes**. O app abre em **Contas** do mês atual.
2. Contas, Receitas e Resumo são as três telas do mês: o mesmo seletor de mês (preso no topo) e os mesmos dados (uma chamada `contacerta_mes` serve as três).
3. Ajustes vira uma lista curta, como os Ajustes do iPhone, com uma página para cada assunto.
4. Regra fixa: **tem campo para digitar, é página própria; só toques, é folha que sobe.**
5. Fim do `confirm()`: o que dá para desfazer age na hora e oferece "Desfazer"; o que não dá pede confirmação numa folha.
6. Dar baixa pela bolinha não mexe na ordem da lista enquanto ela está na tela: nada pula debaixo do dedo.

---

## 1. Arquitetura de informação

### 1.1 Menu lateral

| Ordem | Item | Ícone sugerido | Contém | Não contém |
|---|---|---|---|---|
| 1 | Contas | recibo (folha com a borda de baixo serrilhada) | seletor de mês; convite (instalar ou ligar avisos), quando houver; faixa "Pago / Falta pagar / 9 de 12 pagas"; grupos Atrasadas, Vencem hoje, Vencem amanhã, A pagar, Pagas, Fora de dezembro; botão + (nova conta) | renda, sobra, réguas, receitas |
| 2 | Receitas | seta entrando numa bandeja | seletor de mês; faixa "Recebido / Falta receber / 1 de 3 recebidas"; grupos A confirmar, Caem hoje, Caem amanhã, A receber, Recebidas, Fora de dezembro; botão + (nova receita) | contas, réguas, convite |
| 3 | Resumo | gráfico de rosca | seletor de mês; recibo Renda, Contas, Sobra (ou Falta para fechar); Andamento: "Contas pagas" e "Receitas recebidas", cada linha leva à lista do mesmo mês; as duas réguas com o nível | listas, botão +, edição dos níveis |
| | separador | | | |
| 4 | Histórico | barras (o de hoje) | médias de comprometimento e investimento; um cartão por mês; tocar abre o **Resumo** daquele mês | seletor de mês |
| 5 | Ajustes | controles deslizantes (o de hoje) | lista: Avisos de vencimento, Níveis, Instalar no celular (só sem o app instalado), Cópia de segurança, Login e senha | nada do mês |

- Cabeçalho da gaveta: "Conta Certa" e o nome de quem entrou ("Fabioli"). Sem contadores nem valores na gaveta: o menu é sempre igual, então ela decora onde cada coisa fica.
- "Sua conta" vira **"Login e senha"**: no app, "conta" é sempre boleto.
- No computador (900 px ou mais) o menu fica fixo à esquerda, sempre aberto, sem botão de menu e sem véu.

### 1.2 Seletor de mês

- Faixa presa logo abaixo da barra do topo, só em Contas, Receitas e Resumo: `‹  Dezembro de 2026  ›`.
- Um mês só para as três telas: foi para janeiro em Contas e abriu Receitas, vê receitas de janeiro.
- Fora do mês atual aparece, no começo do conteúdo (não preso), o botão "Voltar para dezembro". A faixa presa fica com uma linha só.
- `‹` fica desligado quando não há nada antes (a API já manda `tem_anterior` e a tela de hoje não usa). `›` vai até 24 meses à frente, o limite que o banco gera.
- Abrir o app do zero cai sempre no mês atual. Voltar do segundo plano mantém tela e mês.

### 1.3 Onde abre

- **Ao entrar** (ícone, login, `#/mes` do manifest): Contas do mês atual. Hoje a primeira conta aparece a uns 620 px do topo (730 com o convite): numa tela de 844 px, sobra lugar para uma linha. Em Contas novo, com a faixa compacta, cabem umas 8 linhas sem rolar.
- **Ao tocar num aviso de vencimento**: Contas do mês do vencimento. A conta avisada está em "Vencem amanhã" (ou "Vencem hoje", se ela tocar no dia seguinte), no topo.
- **Aviso de teste** (`/#/ajustes`): lista de Ajustes, onde "Avisos de vencimento" mostra "Ligados neste aparelho".

### 1.4 Hipótese do orquestrador

Valido: menu lateral com esses 5 destinos; Ajustes juntando Avisos, Níveis, Instalar, Cópia e o login; seletor de mês valendo para as três telas do mês; adicionar só em Contas e Receitas.

Contesto:
1. **Ordem e tela inicial: Contas, não Resumo.** A rotina dela é ver o que vence, pagar no banco e dar baixa: tudo em Contas, que também é o destino do aviso. Resumo vem depois de Receitas porque é a soma das duas, e fica colado no Histórico, que é o resumo de vários meses. Custo assumido: "ver se o mês fecha" passa de 0 para 2 toques.
2. **Ajustes é lista com páginas**, não uma página comprida. É o que resolve a "pilha de cartões soltos".
3. **"Sempre à mão" é o + na barra do topo**, não o botão flutuante. O flutuante cobre o valor das linhas (em `celular-320-mes.png` ele tapa a linha Luz) e disputa o rodapé com o "Desfazer" da baixa. Adicionar é raro depois da carga inicial; dar baixa é diário. Na barra, o + nunca cobre nada e nunca sai da vista.
4. **Histórico abre o Resumo do mês tocado**, não as Contas: quem está no histórico está olhando números. Do Resumo, as linhas de Andamento levam às listas.

### 1.5 Onde fica cada coisa que existe hoje

| Hoje | Lugar novo |
|---|---|
| Entrar, código do autenticador | Tela Entrar (fora do menu) |
| Mês anterior, próximo, voltar ao atual | Seletor de mês em Contas, Receitas e Resumo |
| Baixa em um toque, carimbo, Desfazer | Bolinha em Contas e Receitas; aviso com Desfazer |
| Baixa com outro valor ou data | Detalhe > "Paguei outro valor ou em outra data" (página) |
| Desfazer baixa | Bolinha, ou Detalhe > "Desfazer baixa" |
| Editar só este mês ou este e os próximos | Detalhe > Editar (página) > Salvar > escolha do período |
| Tirar só deste mês | Detalhe > "Tirar só de dezembro" |
| Excluir daqui em diante, parar de repetir | Detalhe > "Parar de repetir" > confirmação |
| Nova conta ou receita (todos os campos) | + em Contas ou em Receitas (página) |
| Renda, contas, sobra; réguas e níveis | Resumo |
| Pago e falta | Faixa de Contas; Andamento do Resumo |
| Grupos atrasadas, hoje, amanhã, a pagar, pagas (e os das receitas) | Contas e Receitas |
| Histórico com médias | Histórico |
| Níveis editáveis | Ajustes > Níveis |
| Avisos: ligar, testar, desligar e os 5 estados | Ajustes > Avisos de vencimento; convite em Contas |
| Convite e passos para instalar | Convite em Contas; Ajustes > Instalar no celular |
| Cópia de segurança (CSV) | Ajustes > Cópia de segurança |
| Trocar senha, sair | Ajustes > Login e senha |
| Escuro, 320 px, movimento reduzido, foco, áreas seguras | Seção 8 |

---

## 2. Rotas

| Rota | Tela |
|---|---|
| `#/contas` | Contas do mês atual (início) |
| `#/contas/AAAA-MM` | Contas do mês |
| `#/contas/AAAA-MM/nova` | Nova conta, começando no mês |
| `#/contas/AAAA-MM/editar/<id>` | Editar conta (`id` = lançamento daquele mês) |
| `#/contas/AAAA-MM/pagar/<id>` | Pagar com outro valor ou data; se já paga, corrigir pagamento |
| `#/receitas`, `#/receitas/AAAA-MM`, `.../nova`, `.../editar/<id>`, `.../receber/<id>` | O mesmo para receitas |
| `#/resumo`, `#/resumo/AAAA-MM` | Resumo |
| `#/historico` | Histórico |
| `#/ajustes` | Lista de ajustes |
| `#/ajustes/avisos`, `/niveis`, `/instalar`, `/copia`, `/login` | Uma página por assunto |

Regras:
- **Mês atual não vai na rota.** Em dezembro, Contas é `#/contas`; assim, quando o mês vira com o app parado em segundo plano, ele abre no mês novo sozinho. Ir para outro mês põe o mês na rota; "Voltar para dezembro" tira. Rota que chega com o mês atual escrito é trocada pela forma curta (replace).
- **Histórico de navegação:** trocar de mês usa replace (não empilha). Menu e abrir formulário usam push. Cancelar e salvar voltam para a lista de onde vieram, na mesma rolagem (`history.back()` quando a entrada anterior é a lista; senão replace para a lista).
- **Folhas não entram na rota** (detalhe, confirmação). No app instalado não existe voltar do navegador, recarregar com folha aberta não ajuda ninguém e é menos código.
- **Rotas antigas**, sempre por replace:

| Chega | Vai para | Quem usa |
|---|---|---|
| `#/mes/AAAA-MM` | `#/contas/AAAA-MM` (ou `#/contas` se for o mês atual) | Avisos já agendados (contas que vencem amanhã) |
| `#/mes` | `#/contas` | `start_url` do manifest, padrão do `sw.js` |
| vazio ou `#/` | `#/contas` | Abrir pelo endereço |
| `#/historico` | Igual | Links antigos |
| `#/ajustes` | Igual (agora é a lista) | Aviso de teste da Edge Function |
| Qualquer outra | `#/contas` | |
| Mês inválido (`2026-13`, texto) | Mesma tela no mês atual | |
| `editar`, `pagar` ou `receber` com id que não está naquele mês | Lista do mês + aviso "Essa conta não está mais em dezembro." | |

- **Não trocar** a URL do aviso no SQL (`/#/mes/...`), nem no `sw.js` nem no manifest. O front velho só desenha o mês em rotas que começam com `#/mes` (`carregarMes`, linha 248 do `app.js`): um aviso com `#/contas` abriria nele um esqueleto sem fim, e o front velho segue no iPhone até o novo carregar. O apelido resolve.
- Aviso tocado com o app aberto: fecha gaveta e folha e navega. Formulário aberto se perde; é raro e não vale código a mais.

---

## 3. Menu lateral no iPhone instalado

- **Abrir:** botão de menu (três linhas) no canto de cima à esquerda, 44 x 44, `aria-label="Abrir menu"`, `aria-expanded`, `aria-controls="menu"`. Só o botão: **sem gesto de arrastar da borda** (abre sem querer ao rolar, briga com o gesto do sistema e é código a mais).
- **Gaveta:** entra pela esquerda, largura de até 84% da tela e no máximo 320 px, altura toda. Os 16% que sobram mostram o véu, então sempre há onde tocar para fechar.
- **Fechar:** tocar no véu; botão "Fechar menu" (X, 44 x 44) no topo da gaveta; Esc; escolher um item. Sem arrastar para fechar na primeira versão.
- **Véu** cobre também a barra do topo, para nada atrás receber toque.
- **Rolagem:** com a gaveta aberta o fundo não rola (ver seção 8). Se a gaveta precisar rolar (celular deitado), ela rola sozinha com `overscroll-behavior: contain`.
- **Foco preso:** ao abrir, o resto da página ganha `inert` (some do foco e do VoiceOver; o iPhone aceita desde o iOS 15.5) e o foco vai para o item da tela atual. Tab e Shift+Tab ficam dentro da gaveta.
- **Leitor de tela:** a gaveta é `role="dialog"`, `aria-modal="true"`, `aria-label="Menu"`, com um `<nav aria-label="Seções">` dentro; o item atual tem `aria-current="page"`. No computador, com o menu fixo, é só o `<nav>`, sem `dialog` e sem `inert`.
- **Escolher um item:** a gaveta fecha junto com a troca de tela, a página nova começa no topo, o foco vai para o título da tela (`h1` com `tabindex="-1"`) para o VoiceOver anunciar onde ela chegou, e o `document.title` vira "Contas · Conta Certa". Tocar no item da tela em que já está só fecha a gaveta, sem mexer na rolagem.
- **Ao fechar sem escolher:** o foco volta para o botão de menu.
- **Voltar de uma subpágina:** nas páginas de Ajustes, o lugar do botão de menu vira "‹ Ajustes" (sempre leva à lista de Ajustes). Nos formulários, vira "Cancelar". Nessas páginas não há botão de menu no celular.
- **Movimento reduzido:** a gaveta aparece sem deslizar.

---

## 4. Fluxos

Contagem: cada toque na tela, inclusive para entrar num campo; digitar não conta; o "OK" do teclado conta quando é preciso fechar o teclado para alcançar o botão (por isso alguns fluxos têm faixa, "5 a 6"). Rolagem anotada à parte.

| # | Fluxo | Jeito novo | Novo | Hoje |
|---|---|---|---|---|
| 1 | Dar baixa | Abre em Contas > bolinha | **1**, sem rolar (atrasadas, hoje e amanhã ficam no topo) | 1 + rolar (a lista começa a uns 620 px do topo; só a primeira linha aparece sem rolar) |
| 2 | Desfazer | "Desfazer" no aviso (8 s) ou a bolinha de novo (a linha continua no lugar) | **1** | 1 no aviso; depois dele, rolar até Pagas + 1, e refazer perde a data e o valor pagos |
| 3 | Pagar com outro valor ou data | Toca a linha > "Paguei outro valor ou em outra data" > Valor > (OK) > "Confirmar baixa". Mudar a data: +2 | **4 a 5** | 4 a 5 + rolar a lista |
| 4 | Conferir receita | Menu > Receitas > bolinha ("A confirmar" fica no topo) | **3** | 2 + rolar a lista |
| 5 | Adicionar conta mensal | + > Nome > Valor > Dia > (OK) > "Adicionar conta" ("Todo mês" e "Passivo" já vêm marcados) | **5 a 6** | 5 a 6 |
| 6 | Adicionar parcelada | + > Nome > Valor > Dia > Parcelado > Total de parcelas > (OK) > "Adicionar conta" | **7 a 8** | 7 a 8 |
| 7 | Mudar o valor dos próximos meses | Toca a linha > Editar > Valor > (OK) > "Salvar alterações" > "Dezembro e os próximos" | **5 a 6** | 4 a 5 + rolar a lista e a folha |
| 8 | Tirar só deste mês | Toca a linha > "Tirar só de dezembro" (aviso com Desfazer) | **2** | 3 + rolar a folha + OK do navegador |
| 9 | Parar de repetir | Toca a linha > "Parar de repetir" > confirma | **3** | 3 + rolar a folha |
| 10 | Mudar de mês e voltar | `›` > "Voltar para dezembro" (ou `‹` se for o vizinho) | **2** (1 no vizinho), setas sempre à vista | 2, mas as setas só existem no topo da rolagem |
| 11 | Ver se o mês fecha | Menu > Resumo (Sobra ou Falta é a primeira linha) | **2** | 0 (topo da tela do mês) |
| 12 | Ligar os avisos | Convite em Contas: "Ligar avisos" > Permitir. Ou Menu > Ajustes > Avisos > "Ligar avisos neste aparelho" > Permitir | **2** (ou 5) | 2 (ou 3) |
| 13 | Instalar no iPhone | Convite: "Como instalar" (abre direto a página dos passos) > Compartilhar > Adicionar à Tela de Início > Adicionar | **4** + entrar de novo pelo ícone | 4 + rolar Ajustes + entrar de novo |
| 14 | Baixar planilha | Menu > Ajustes > Cópia de segurança > "Baixar planilha" > Salvar em Arquivos > Salvar | **6** | 2 + rolar + o que o iPhone pedir |
| 15 | Trocar senha | Menu > Ajustes > Login e senha > Nova senha > "Trocar senha" | **5** | 3 + rolar |
| 16 | Sair | Menu > Ajustes > Login e senha > "Sair" > "Sair" na confirmação | **5**, de propósito | 2, sem confirmação |

Saldo: o uso diário (1, 2, 3, 8) fica igual ou mais curto e sem rolar; ir de uma tela do mês para outra custa 1 toque a mais (4, 11); o que é raro custa 1 ou 2 toques a mais (12 a 15); sair fica mais difícil de propósito, porque a senha dela é provisória.

---

## 5. Detalhe e formulários

### 5.1 Regra

**Só toques: folha que sobe. Tem campo: página própria.**
- Folha para o detalhe e para as confirmações: é uma olhada e um toque, a lista continua atrás e, ao fechar, ela está na mesma rolagem.
- Página para nova conta, editar e pagar com outro valor: no iPhone, campo dentro de folha fixa no rodapé fica atrás do teclado (o teclado não encolhe a tela e a folha está presa embaixo). Página em fluxo normal rola até o campo sozinha. Também dá para recarregar sem perder o lugar.

### 5.2 Folha de detalhe

Abre ao tocar em qualquer parte da linha menos a bolinha (nome, meta **e valor**; hoje o valor não responde). Título = nome. Linha de apoio: "R$ 2.180,40 · vence 15/12 · todo mês · passivo" (parcelada: "parcela 2 de 6"; de uma vez: "só este mês"; receita: "cai 15/12", sem classificação). Fecha com X (44 x 44), toque fora ou Esc. Sem o puxador: ele promete arrastar e a folha não arrasta.

| Situação | Bloco de cima | Lista de ações (linhas com ›) |
|---|---|---|
| Em aberto, repete | [Dar baixa hoje] + link "Paguei outro valor ou em outra data" | Editar · Tirar só de dezembro · Parar de repetir (vermelho) |
| Em aberto, de uma vez | Igual | Editar · Excluir conta (vermelho) |
| Paga, repete | Carimbo + "R$ 312,90 em 20/12, por Fabioli" + [Desfazer baixa] + link "Corrigir valor ou data" | Editar · Parar de repetir |
| Paga, de uma vez | Igual | Editar + texto "Para excluir, desfaça a baixa primeiro." |
| Fora de dezembro | "Tirada de dezembro. Nos outros meses ela continua." + [Trazer de volta para dezembro] | Editar · Parar de repetir |

Receita troca os textos: "Marcar como recebida hoje", "Recebi outro valor ou em outra data", "Desfazer recebimento", "Excluir receita".

Confirmação vinda do detalhe troca o conteúdo da mesma folha (não empilha folha sobre folha). "Editar" e os dois links fecham a folha e abrem a página.

"Corrigir valor ou data" e "Trazer de volta" usam funções que já existem (`contacerta_baixar` corrige quem já está pago; `contacerta_desfazer` devolve o mês).

### 5.3 Páginas de formulário

Barra do topo: "Cancelar" à esquerda, título no meio. Botão grande no fim do formulário (o mesmo de hoje), sem botão repetido na barra. Enquanto salva, o botão fica desligado com o texto da ação em andamento.

- **Nova conta / Nova receita** (`.../nova`). Linha de apoio "Começa em dezembro de 2026." Campos, nesta ordem: Nome; Valor (vira "Valor da parcela" com Parcelado); Dia do vencimento (receita: Dia do recebimento); Repete: Todo mês | Parcelado | Só uma vez; com Parcelado, Total de parcelas e Parcela de dezembro (vem 1); Classificação: Passivo | Ativo, com a explicação (só conta). **Sai a escolha Conta/Receita**: quem decide é a tela de onde veio. Hoje uma receita criada a partir de Contas some da lista em que ela está e parece que não salvou. Depois de salvar: volta para a lista, rola até a linha nova e destaca a linha por 2 s.
- **Editar** (`.../editar/<id>`). Nome, Valor previsto, Dia, Classificação (só conta). Se já paga: "O valor pago não muda aqui. Para isso, use Corrigir valor ou data." **Sai a escolha "Vale para" de dentro do formulário**: ao tocar "Salvar alterações" numa conta que repete, sobe a folha "Vale para quais meses?" com "Só dezembro", "Dezembro e os próximos" e "Cancelar". É o padrão do Calendário do iPhone para evento que repete, e obriga uma escolha consciente (hoje "Só dezembro" vem marcado e passa despercebido). Conta de uma vez salva direto.
- **Pagar / Receber** (`.../pagar/<id>`, `.../receber/<id>`). Título "Pagar Cartão Roxo"; apoio "Previsto R$ 2.180,40 · vence 15/12". Valor pago (vem o previsto) e Data do pagamento (vem hoje, até 60 dias à frente como hoje). Botão "Confirmar baixa". Se a conta já está paga, a mesma página vira "Corrigir pagamento de Luz", com o que foi gravado, e o botão "Salvar correção".

### 5.4 Confirmar sem `confirm()`

| Ação | Proteção | Por quê |
|---|---|---|
| Dar baixa, marcar recebida | Nenhuma; aviso com "Desfazer" por 8 s | Diária e reversível |
| Desfazer baixa (bolinha ou folha) | Aviso com "Desfazer", que refaz a baixa **com a data e o valor originais** | Hoje um toque sem querer numa conta paga apaga data e valor pagos sem volta |
| Tirar só de dezembro (conta que repete) | Aviso com "Desfazer" | Reversível pelo `contacerta_desfazer` |
| Parar de repetir | Folha de confirmação | Apaga os meses seguintes, sem volta |
| Excluir conta de uma vez | Folha de confirmação | Apaga o item |
| Salvar edição de conta que repete | Folha "Vale para quais meses?" | A escolha já é a confirmação |
| Sair | Folha de confirmação | A senha dela é provisória: sair sem querer pode deixar ela do lado de fora |
| Desligar avisos, salvar níveis, trocar senha | Nenhuma, só o aviso de pronto | Reversíveis |

Folha de confirmação: título em pergunta, uma frase com o efeito, botão da ação (vermelho quando apaga) e "Cancelar" embaixo dele, os dois com largura toda. **O foco inicial vai para "Cancelar"**, para Enter ou toque duplo não apagar nada. Fecha com Esc, toque fora ou "Cancelar".

### 5.5 Baixa pela bolinha não mexe na lista

- A linha marcada fica onde está, com bolinha cheia e carimbo, até a próxima vez que a lista for montada (trocar de tela ou de mês, voltar do segundo plano, salvar um formulário). Na hora mudam só a faixa (Pago, Falta pagar, "x de y pagas") e a linha. Os cabeçalhos dos grupos mudam no reagrupamento, junto com a ordem.
- Por quê: no dia 15 são 11 contas seguidas. Se cada uma desce para "Pagas" na hora, a de baixo sobe para baixo do dedo e um toque duplo dá baixa na conta errada. E o carimbo, a assinatura do app, aparece onde ela tocou (hoje ele carimba lá embaixo, fora da vista).
- Enquanto a chamada não volta, a bolinha não aceita outro toque (já é assim). Deu erro: a linha volta ao que era e o aviso diz o que houve.

---

## 6. Estados

| Estado | Onde | O que aparece |
|---|---|---|
| Primeiro uso (nada lançado) | Contas | Vazio "Comece pelas contas da casa" + texto + [Adicionar conta]. Receitas, Resumo e Histórico com os vazios deles (seção 7) |
| Mês sem contas ou sem receitas | Contas, Receitas | "Nenhuma conta em agosto" + [Adicionar conta] |
| Mês sem nada | Resumo | "Nada lançado em agosto" + [Ver contas] |
| Mês sem receita | Resumo | Recibo normal; no lugar das réguas, "Lance as receitas de dezembro para ver o comprometimento e o investimento." + [Ver receitas] |
| Carregando | Telas com dados | Barra, seletor e título aparecem na hora; esqueleto só no conteúdo e só se passar de 300 ms. Mês já carregado aparece na hora e atualiza em silêncio (trocar entre Contas, Receitas e Resumo do mesmo mês não carrega de novo). `aria-busy` no conteúdo |
| Sem internet ao abrir | Qualquer | Barra e menu funcionam. Conteúdo: "Sem internet" / "Confira a conexão e toque em Tentar de novo." / [Tentar de novo]. Tenta sozinho quando a conexão volta (evento `online`) |
| Sem internet com dados na tela | Qualquer | Faixa fina sob a barra: "Sem internet. O que aparece pode estar desatualizado." |
| Ação sem internet | Bolinha, formulários | Bolinha volta ao que era + aviso "Sem internet. Luz continua em aberto." Formulário continua preenchido, com o erro embaixo do botão |
| Erro do servidor | Conteúdo ou aviso | "Não deu certo. Tente de novo." + [Tentar de novo]. Erro de regra vem do banco já em português e aparece como veio |
| Sessão expirada | Qualquer | Vai para Entrar com "Sua sessão expirou. Entre de novo." Depois de entrar, volta para a mesma tela e mês (a rota fica guardada) |
| Login sem acesso | Entrar | "Esse login não tem acesso ao Conta Certa." |
| Ação pendente | Botões e bolinha | Botão desligado com o texto da ação em andamento; bolinha não aceita outro toque até a resposta |

---

## 7. Textos

Só a primeira letra maiúscula, voz ativa, "conta" e "receita" (nunca "lançamento"). Nos exemplos, dezembro é o mês aberto e Luz é a conta.

### Menu, barra e seletor

| Onde | Texto |
|---|---|
| Botão de menu (leitor de tela) | Abrir menu |
| Cabeçalho da gaveta | Conta Certa / Fabioli |
| Fechar a gaveta (leitor de tela) | Fechar menu |
| Itens | Contas · Receitas · Resumo · Histórico · Ajustes |
| Títulos das telas | Contas · Receitas · Resumo · Histórico · Ajustes · Avisos de vencimento · Níveis · Instalar no celular · Cópia de segurança · Login e senha · Nova conta · Nova receita · Editar conta · Editar receita · Pagar Luz · Receber Cliente X · Corrigir pagamento de Luz |
| Botão + (leitor de tela) | Adicionar conta / Adicionar receita |
| Voltar das páginas de Ajustes | ‹ Ajustes |
| Voltar dos formulários | Cancelar |
| Setas (leitor de tela) | Mês anterior: novembro / Próximo mês: janeiro |
| Mês | Dezembro de 2026 |
| Fora do mês atual | Voltar para dezembro |

### Contas e Receitas

| Onde | Texto |
|---|---|
| Faixa de Contas | Pago R$ 7.670,80 · Falta pagar R$ 2.649,40 · 9 de 12 pagas |
| Faixa de Contas, tudo pago | Tudo pago em dezembro. |
| Faixa de Receitas | Recebido R$ 9.800,00 · Falta receber R$ 5.500,00 · 1 de 3 recebidas |
| Faixa de Receitas, tudo recebido | Tudo recebido em dezembro. |
| Grupos de contas | Atrasadas · Vencem hoje · Vencem amanhã · A pagar · Pagas · Fora de dezembro |
| Grupos de receitas | A confirmar · Caem hoje · Caem amanhã · A receber · Recebidas · Fora de dezembro |
| Linha (meta), sem mudança | venceu dia 15/12 · vence hoje · vence amanhã · dia 28 · PAGO 15/12 Fabioli · previsto R$ 2.180,40 · 2/5 · ativo · só este mês (receita: era dia 10/12 · cai hoje · cai amanhã · RECEBIDO) |
| Bolinha (leitor de tela), sem mudança | Dar baixa em Luz · Desfazer baixa de Luz · Marcar recebida: Cliente X · Desfazer recebimento de Cliente X |

### Detalhe e confirmações

| Onde | Texto |
|---|---|
| Botões | Dar baixa hoje · Paguei outro valor ou em outra data · Desfazer baixa · Corrigir valor ou data · Trazer de volta para dezembro (receita: Marcar como recebida hoje · Recebi outro valor ou em outra data · Desfazer recebimento) |
| Ações | Editar · Tirar só de dezembro · Parar de repetir · Excluir conta / Excluir receita |
| Paga, de uma vez | Para excluir, desfaça a baixa primeiro. |
| Fora do mês | Tirada de dezembro. Nos outros meses ela continua. |
| Parar de repetir, em aberto | **Parar de repetir Internet?** Ela sai de dezembro e dos próximos meses. O que já foi pago continua no histórico. [Parar de repetir] [Cancelar] |
| Parar de repetir, paga | **Parar de repetir Internet?** Dezembro fica como está, já paga. De janeiro em diante ela não aparece mais. [Parar de repetir] [Cancelar] |
| Parar de repetir, parcelada | **Parar de repetir Sofá novo?** A parcela de dezembro (2/6) e as seguintes saem. As pagas continuam no histórico. [Parar de repetir] [Cancelar] |
| Parar de repetir, receita | **Parar de repetir Cliente X?** Ela sai de dezembro e dos próximos meses. O que já foi recebido continua no histórico. [Parar de repetir] [Cancelar] |
| Excluir de uma vez | **Excluir Presente de Natal?** Ela sai de dezembro. Não dá para desfazer. [Excluir conta] [Cancelar] |
| Período da edição | **Vale para quais meses?** Os meses anteriores ficam como estão. [Só dezembro] [Dezembro e os próximos] [Cancelar] |
| Sair | **Sair do Conta Certa?** Para entrar de novo, você vai precisar do e-mail e da senha. [Sair] [Cancelar] |

### Formulários

| Onde | Texto |
|---|---|
| Nova, apoio | Começa em dezembro de 2026. |
| Campos | Nome (exemplo: "Ex.: Luz, cartão, escola" / receita: "Ex.: Salário, Cliente X") · Valor ("0,00") · Valor da parcela · Dia do vencimento / Dia do recebimento ("10") · Repete: Todo mês, Parcelado, Só uma vez · Total de parcelas · Parcela de dezembro · Classificação: Passivo, Ativo |
| Explicação da classificação, sem mudança | Passivo: sai e não volta (contas da casa, cartão, parcelas). Ativo: o dinheiro continua de vocês ou rende (guardar, investir, previdência). |
| Botões | Adicionar conta / Adicionar receita · Salvar alterações · Confirmar baixa / Confirmar recebimento · Salvar correção |
| Pagar, campos | Valor pago / Valor recebido · Data do pagamento / Data do recebimento · apoio "Previsto R$ 2.180,40 · vence 15/12" |
| Editar paga | O valor pago não muda aqui. Para isso, use Corrigir valor ou data. |
| Em andamento | Adicionando… · Salvando… · Entrando… · Ligando… · Preparando a planilha… · Saindo… |
| Erros, sem mudança | Dê um nome. · Valor inválido. Exemplo: 1.250,00 · O dia vai de 1 a 31. · Informe o total de parcelas (2 ou mais). · A parcela de dezembro vai de 1 a 6. · Escolha a data. |

### Avisos rápidos (rodapé)

| Quando | Texto | Ação |
|---|---|---|
| Baixa | Luz: paga. / Cliente X: recebida. | Desfazer |
| Baixa com outro valor | Luz: paga com R$ 330,50 em 18/12. | Desfazer |
| Desfazer baixa | Luz: baixa desfeita. / Cliente X: recebimento desfeito. | Desfazer (refaz com data e valor originais) |
| Correção | Luz: pagamento corrigido. | |
| Tirar do mês | Água: tirada de dezembro. | Desfazer |
| Trazer de volta | Água: de volta em dezembro. | |
| Editar | Luz: alterada só em dezembro. / Luz: alterada de dezembro em diante. | |
| Nova | Luz: adicionada. Volta sozinha todo mês. / Geladeira: adicionada em 3 parcelas. / Presente de Natal: adicionada só em dezembro. | |
| Parar de repetir | Internet: não repete mais. | |
| Excluir | Conta excluída. / Receita excluída. | |
| Link velho | Essa conta não está mais em dezembro. | |
| Ajustes, sem mudança | Níveis salvos. · Senha trocada. · Avisos ligados neste aparelho. · Avisos desligados neste aparelho. · Teste enviado. Deve chegar em segundos. · Sem permissão, o celular não mostra os avisos. | |
| Erros | Sem internet. Luz continua em aberto. · Não deu certo. Tente de novo. · Sua sessão expirou. Entre de novo. | |

### Resumo e Histórico

| Onde | Texto |
|---|---|
| Recibo | Renda · Contas · Sobra (negativo: Falta para fechar). "Falta" sozinho não é usado, para não confundir com "Falta pagar" |
| Andamento | Contas pagas: R$ 7.670,80 de R$ 10.320,20 · 9 de 12 › / Receitas recebidas: R$ 9.800,00 de R$ 15.300,00 · 1 de 3 › |
| Réguas, sem mudança | Comprometimento, da renda vai para passivos · Investimento, da renda vai para ativos · Bom / Médio / Ruim |
| Histórico, apoio | Como cada mês fechou. Toque num mês para ver o resumo. |

### Ajustes

| Linha da lista | Descrição (lado direito ou embaixo) |
|---|---|
| Avisos de vencimento | Ligados neste aparelho / Desligados neste aparelho / Bloqueados neste aparelho / Precisa instalar o app / Este navegador não recebe |
| Níveis | Bom, médio e ruim do comprometimento e do investimento |
| Instalar no celular (só sem o app instalado) | Ícone na Tela de Início e avisos no iPhone |
| Cópia de segurança | Todos os meses numa planilha |
| Login e senha | Fabioli · trocar senha ou sair |

- Topo da lista: "Você entrou como Fabioli."
- **Avisos de vencimento:** os textos de cada estado continuam os de hoje, com "Ajustes do iPhone" no lugar de "Ajustes do celular" no bloqueado e um botão "Ver como instalar" no estado precisa instalar. Linha nova no fim: "Vale só para este aparelho. Quem usa outro celular liga lá também."
- **Níveis:** explicação e campos de hoje. Linha nova: "Os níveis valem para todos que usam o Conta Certa."
- **Instalar no celular:** os passos de hoje (`instalar.js`), com "Tela de Início" em maiúsculas como no iPhone.
- **Cópia de segurança:** "Baixa todos os meses numa planilha que abre no Excel e no Google Planilhas." [Baixar planilha] "No iPhone, escolha Salvar em Arquivos."
- **Login e senha:** "Você entrou como Fabioli." e o e-mail do login; Nova senha (com botão "Mostrar") e a dica "Pelo menos 8 caracteres."; [Trocar senha]; mais abaixo, separado, [Sair].

### Convites, vazios e entrar

| Onde | Texto |
|---|---|
| Convite instalar (só em Contas) | Instale na Tela de Início do iPhone para receber o aviso um dia antes de cada vencimento. [Como instalar] [Agora não] |
| Convite avisos (só em Contas) | Ligue os avisos: um dia antes de cada vencimento, o celular avisa. [Ligar avisos] [Agora não] |
| Primeiro uso | **Comece pelas contas da casa** Lance cada conta uma vez. As que repetem voltam sozinhas todo mês. [Adicionar conta] |
| Contas vazio | **Nenhuma conta em agosto** Lance cada conta uma vez. As que repetem voltam sozinhas todo mês. [Adicionar conta] |
| Receitas vazio | **Nenhuma receita em agosto** Lance o que entra no mês para ver se ele fecha. [Adicionar receita] |
| Resumo vazio | **Nada lançado em agosto** Lance as contas e as receitas do mês para ver se ele fecha. [Ver contas] |
| Histórico vazio, sem mudança | **Ainda sem meses** Os meses aparecem aqui conforme as contas forem lançadas. |
| Sem internet | **Sem internet** Confira a conexão e toque em Tentar de novo. [Tentar de novo] |
| Faixa sem internet | Sem internet. O que aparece pode estar desatualizado. |
| Entrar | Os textos de hoje, mais o botão "Mostrar" no campo Senha |

---

## 8. Acessibilidade e iPhone

- **Alvos de 44 x 44 px** em tudo que se toca. Hoje ficam abaixo e precisam crescer: "Voltar para dezembro" (uns 30 px de altura), "Como instalar" e "Agora não" do convite (uns 29 px), "Desfazer" do aviso (uns 27 px), X da folha (36 px), "Paguei outro valor" (uns 36 px). Itens do menu com 48 px de altura; bolinha continua 52 x 64; linhas de ação do detalhe com 48 px.
- **Áreas seguras:** barra do topo e gaveta com `env(safe-area-inset-top)` (a barra pinta atrás do relógio); gaveta, folha e aviso com `env(safe-area-inset-bottom)`; gaveta e conteúdo com `env(safe-area-inset-left/right)` com o celular deitado. O aviso fica acima da barra de gestos e, sem barra de abas e sem botão flutuante, nada mais disputa o rodapé. A lista termina com uns 96 px livres para o aviso nunca tapar a última linha.
- **Teclado certo:**

| Campo | Atributos |
|---|---|
| Valor, valor pago, níveis | `inputmode="decimal"` (o iPhone em português mostra a vírgula), `autocomplete="off"` |
| Dia, parcelas, parcela atual | `inputmode="numeric"`, `pattern="[0-9]*"`, `maxlength` |
| Data do pagamento | `type="date"` (roda do iPhone) |
| Nome | `autocapitalize="sentences"`, `autocomplete="off"`, `enterkeyhint="next"` |
| E-mail | `type="email"`, `autocomplete="username"` |
| Senha nova | `type="password"`, `autocomplete="new-password"`, botão "Mostrar" |
| Código | `inputmode="numeric"`, `autocomplete="one-time-code"` |

  Todo campo com fonte de 16 px ou mais (abaixo disso o iPhone dá zoom ao tocar).
- **Rolagem que não briga com a gaveta:** com gaveta ou folha aberta, o fundo não rola. No iPhone, `overflow: hidden` no body sozinho não segura; usar `position: fixed` no body com `top` igual à rolagem negativa e devolver a rolagem ao fechar (testar no aparelho). Gaveta e folha com `overscroll-behavior: contain`. Nenhum gesto de arrastar para o lado na lista: rolar nunca abre gaveta nem dá baixa. Ao trocar de tela pelo menu, começa no topo; ao voltar de um formulário, na mesma rolagem; ao trocar de mês, no topo.
- **Foco visível:** o contorno de 3 px de hoje em tudo, inclusive itens do menu, linhas e botões da folha. Foco programático (título da tela, título da folha) sem contorno para quem tocou, só `:focus-visible`.
- **Leitor de tela:** `h1` é o nome da tela; o nome do mês num elemento com `aria-live="polite"` (anuncia "Janeiro de 2027" ao tocar na seta); cabeçalhos de grupo como `h2`; folha com `role="dialog"`, `aria-modal="true"` e `aria-labelledby` no título, foco no título ao abrir e de volta à linha que abriu ao fechar; aviso rápido com `role="status"` (já é); bolinha com `aria-pressed` (já é).
- **Movimento reduzido:** gaveta e folha aparecem sem deslizar; carimbo sem o salto de escala; linha nova destacada sem piscar; sem rolagem suave.
- **320 px:** a barra cabe (menu 44 + título + botão + 44); o seletor cabe "Setembro de 2026" entre as setas; nada rola de lado.
- **Teclado físico (computador ou iPad):** Esc fecha gaveta e folha; Tab fica preso nelas; um link "Ir para o conteúdo" antes do menu fixo.

---

## 9. O que preciso que outros papéis decidam

- **Orquestrador:** aceitar Contas como tela inicial e a ordem Contas, Receitas, Resumo, Histórico, Ajustes (contesta a hipótese, seção 1.4); aceitar a regra folha sem campo, página com campo.
- **Designer:** ícones dos 5 itens; aparência da gaveta, do véu e do menu fixo no computador; o + da barra (pode ganhar fundo de destaque, mas fica na barra); faixa do mês presa; o carimbo na linha que fica no lugar; destaque da linha nova.
- **Front:** `inert` e trava de rolagem no iPhone; volta de formulário pela história; reagrupar só na próxima montagem (5.5); cache do mês para as três telas; testar no aparelho o teclado com a barra presa e o "Baixar planilha" (ver abaixo).
- **Front e dev sênior:** no app instalado, baixar arquivo por link `download` pode abrir o CSV como página, e no modo instalado não há como voltar. Recomendo usar a folha de compartilhar do iPhone (`navigator.share` com arquivo; ela oferece "Salvar em Arquivos") quando `navigator.canShare({ files })` aceitar, e o link de download no resto. Precisa de teste no iPhone dela.
- **Back:** nada obrigatório. Não trocar a URL do aviso no SQL nem no `sw.js` (seção 2). Opcional: a Edge Function mandar o aviso de teste para `/#/ajustes/avisos`. Refazer uma baixa desfeita grava o `pago_por` de quem refez; se isso importar, é com o back.
- **Produtividade:** se entrar baixa em lote (11 contas no dia 15), o lugar é o cabeçalho do grupo "Vencem hoje", com Desfazer, sem confirmação. "Esqueci a senha" na tela Entrar vale avaliar, porque a senha dela é provisória.
