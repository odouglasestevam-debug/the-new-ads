# Repaginação do Conta Certa: briefing comum da equipe

Todo agente lê este arquivo antes de começar. O plano consolidado (fase 2 em diante) fica em `plano.md`, nesta mesma pasta, e passa a ser a fonte única da verdade.

## O pedido do Douglas (29/12/2026, literal)

> gostei mas ficou muito mal organizado, precisa ter um menu lateral ficar mais simples principalemnte a navegação cada coisa no seu lugar faça uma repaginação total no app disponibilize pelo menos alguns agentes um fará o front, outro o back, um pensará em como deixar o app produtivo, outro pensará e melhorias de experiencia do usuário, outro será o orquestrador e será o responsável por fazer com que todos os agentes trabalhem em harmonia, outro será o supervisor ele garantirá que todos estejam trabalhando corretamente para alcançarmos o objetivo final, o outro será o desenvolvedor senior e trabalhará para que o app nao tenha códigos desnecessários, o outro será o designer e cuidará da estética do app

Objetivo final, em ordem de prioridade:
1. **Menu lateral.** Pedido explícito, obrigatório. Não trocar por barra de abas.
2. **Navegação mais simples, cada coisa no seu lugar.** Hoje a tela do mês junta numa rolagem só o resumo, as duas réguas, a barra pago/falta, as abas Contas/Receitas e a lista; Ajustes é uma pilha de cartões soltos.
3. **Repaginação total**: estrutura, telas e estética. Ele gostou do visual atual; a crítica é a organização.
4. **Nada do que funciona hoje se perde** (lista abaixo).

## Quem usa

Fabioli (esposa do Douglas), no iPhone, com o app instalado na Tela de Início (PWA, modo standalone: não existe botão voltar do navegador). Douglas também entra, com login próprio, vendo os mesmos dados. Ela usava uma planilha do Google. A rotina: ver o que vence, pagar no app do banco, dar baixa aqui, conferir se as receitas caíram e ver se o mês fecha.

Forma dos dados reais (dezembro de 2026), para projetar na densidade certa:
- 24 contas e 13 receitas por mês.
- 11 contas vencem no dia 15 e 6 no dia 20; o resto fica nos dias 5, 8, 10, 11, 12, 21 e 28.
- Valores de R$ 68 a R$ 4.018. Renda de uns R$ 21 mil e contas de uns R$ 21 mil: o mês fecha quase no zero.
- Duas parceladas (1/5 e 1/3) e três contas classificadas como ativo (investimento).
- As 13 receitas são clientes da agência do Douglas, quase todas nos dias 10 e 15.

## O app hoje

Pasta: `d:/the new ads/conta-certa` (Windows com Git Bash: use barras normais nos caminhos). No ar em https://contacerta-casa.pages.dev (produção).

| Arquivo | O que é |
|---|---|
| `site/index.html` | Casca. CSP só `'self'`: nada de script inline, nada de CDN, nenhuma fonte externa. Estilo inline é permitido. |
| `site/app.js` (~900 linhas) | Todo o front em JS puro, rotas por hash: `#/mes/AAAA-MM`, `#/historico`, `#/ajustes`. |
| `site/estilo.css` (~370 linhas) | Tokens claro e escuro e todos os componentes. |
| `site/instalar.js` | Detecta iPhone, app instalado e suporte a push; passos de instalação. |
| `site/sw.js` | Service worker: cache `contacerta-v1` (rede primeiro), push e clique na notificação. |
| `site/manifest.json`, `site/_headers`, `site/icone.svg`, `site/icons/*.png` | PWA, cabeçalhos de segurança e ícones. |
| `site/vendor/supabase.js` | Supabase JS 2.116.0. Não mexer. |
| `supabase/migrations/0001_estrutura.sql` | Schema `contacerta`, todas as regras (repetir, parcelas, níveis, avisos) e as funções `public.contacerta_*`. |
| `supabase/migrations/0002_agendamento.sql` | pg_cron das 9h e 19h que chama a Edge Function de avisos. |
| `supabase/functions/conta-certa/` | Edge Function do push (Deno). |
| `tests/banco.mjs` | Banco PGlite com os stubs do Supabase (carrega as migrations). |
| `tests/database.test.mjs` | Testes do banco: `npm test` (5 testes, passando). |
| `tests/browser.mjs` | Teste de tela no Playwright com o SQL real por trás; salva capturas em `tests/artifacts`. Rodar com `node tests/browser.mjs`. |

Capturas atuais (390 px, dados inventados) em `tests/artifacts/`: `celular-claro-mes.png`, `celular-claro-detalhe.png`, `celular-claro-baixa-carimbo.png`, `celular-claro-nova-conta.png`, `celular-claro-historico.png`, `celular-claro-ajustes.png`, `celular-claro-receitas.png`, `celular-escuro-mes.png`, `celular-320-mes.png`, `celular-entrar.png`, `celular-convite-instalar.png`. Nas capturas de página inteira a barra de baixo aparece no meio: é efeito da captura, não da tela.

Atenção: o `tests/browser.mjs` atual depende da data do dia. Desde 24/12 ele quebra no passo "tirar só deste mês", porque a conta "Água" (dia 20) já nasce paga nos dados inventados e conta paga não tem esse botão. O app está certo; o teste novo precisa fixar a data (no banco com `hoje(db, ...)` e no navegador com o relógio do Playwright).

API atual (todas exigem membro logado; detalhes na 0001): `contacerta_eu`, `contacerta_mes(p_mes)`, `contacerta_historico`, `contacerta_criar(p)`, `contacerta_editar(p_id, p, p_escopo)`, `contacerta_baixar(p_id, p_pago_em, p_valor)`, `contacerta_desfazer(p_id)`, `contacerta_excluir(p_id, p_escopo)`, `contacerta_salvar_ajustes(p)`, `contacerta_exportar`, `contacerta_salvar_push`, `contacerta_remover_push`, `contacerta_vapid_publica`. Edge Function: ações `chave` e `teste`.

Compatibilidade que não pode quebrar: os avisos já agendados abrem `/#/mes/AAAA-MM` e o `manifest.json` abre `/#/mes`. Essas rotas precisam continuar levando a um lugar que faça sentido.

## O que tem que continuar funcionando

- Entrar com e-mail e senha (com etapa de código quando a pessoa tem autenticador).
- Navegar entre meses (anterior e próximo) e voltar ao mês atual.
- Conta que repete todo mês, parcelada (n/N, some depois da última) e de uma vez só.
- Dar baixa em um toque, com o carimbo PAGO/RECEBIDO e "Desfazer"; baixa com outro valor ou outra data; desfazer baixa.
- Editar só este mês ou este e os próximos.
- Excluir: tirar só deste mês, excluir daqui em diante, parar de repetir depois deste mês. O que foi pago nunca some.
- Nova conta ou receita: nome, valor no formato brasileiro, dia, ativo ou passivo com explicação, todo mês, parcelado ou uma vez.
- Comprometimento (passivos ÷ renda) e investimento (ativos ÷ renda), com nível bom/médio/ruim e régua com as faixas reais; níveis editáveis.
- Totais: renda, contas, sobra, pago e falta. Grupos: atrasadas, vencem hoje, vencem amanhã, a pagar e pagas (nas receitas: a confirmar, caem hoje, caem amanhã, a receber e recebidas).
- Histórico por mês, com médias.
- Avisos no iPhone: ligar, testar e desligar, com os estados precisa instalar, sem suporte, bloqueado, desligado e ligado. Convite para instalar com os passos do Safari.
- Cópia de segurança em planilha (CSV com `;` e BOM).
- Trocar senha e sair.
- Modo escuro, tela de 320 px sem rolagem lateral, movimento reduzido, foco visível e áreas seguras do iPhone (notch e barra de gestos).

## Regras que valem para todos

- Português do Brasil em tudo. Texto de tela: frases curtas, voz ativa, só a primeira letra maiúscula, palavras do dia a dia (ela cuida de "contas", não de "lançamentos").
- **Nunca usar travessão (—)** em texto que a pessoa vê. Use vírgula, ponto, dois pontos ou parênteses.
- Nada da identidade da The New Ads (cores, logo, nome).
- Fonte do sistema. Sem framework, sem etapa de build: JS puro servido como está.
- **Produção não se toca.** Ninguém publica o site (wrangler) nem roda nada no Supabase (nada de ferramenta MCP do Supabase, `apply_migration`, `execute_sql` ou deploy de função). Só o orquestrador publica, no fim, depois do aceite do supervisor.
- Banco: qualquer mudança vira migration nova (`0003_...sql`), **só aditiva e compatível com o front atual**: o banco de produção é compartilhado e o front velho continua rodando no iPhone até o novo carregar.
- Dados reais da casa nunca vão para arquivo do repositório. Testes usam dados inventados.
- Não rodar git (commit, push, reset, checkout): o repositório tem sincronização automática.
- Não apagar nem renomear arquivo sem dizer no relatório.

## Fases

1. **Agora:** cada papel analisa e escreve a própria proposta em `docs/repaginacao/`. Ninguém mexe no código.
2. O orquestrador junta tudo em `docs/repaginacao/plano.md` e o supervisor confere com os critérios de aceite.
3. Back e front implementam pelo plano.
4. Designer e UX revisam o que ficou pronto, o front corrige, o dev sênior enxuga o código e o supervisor dá o aceite final.
5. O orquestrador publica e entrega.

## Hipótese de navegação do orquestrador (ponto de partida, pode ser contestada com argumento)

Menu lateral com: **Resumo** (o mês em números e os dois níveis), **Contas**, **Receitas**, **Histórico** e **Ajustes** (Avisos, Níveis, Instalar no celular, Cópia de segurança, Minha conta). Seletor de mês no topo, valendo para Resumo, Contas e Receitas. Botão de adicionar sempre à mão em Contas e Receitas.
