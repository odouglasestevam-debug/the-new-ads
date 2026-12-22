/* Truco: aulas, exercícios e desafios. [[3c]] vira uma carta pequena no texto. */
(function (G) {
  'use strict';

  const levels = {
    iniciante: {
      titulo: 'Iniciante',
      intro: 'Do zero até jogar uma partida inteira: as cartas, a vira, as rodadas, os empates e o truco.',
      pratica: { mode: '1x1', diff: 'iniciante', coach: 'narrar' },
      praticaTxt: 'Jogar mano a mano com o narrador explicando cada lance',
      licoes: [
        {
          id: 'b1', t: 'O baralho e a força das cartas', body: [
            'O truco usa um baralho comum sem os 8, 9, 10 e coringas. Sobram 40 cartas, o chamado <b>baralho sujo</b>.',
            'Da mais fraca para a mais forte, a ordem é esta:',
            { w: 'ordem' },
            'Repare em duas coisas: a dama (Q) vale menos que o valete (J), e as cartas comuns mais fortes são o 3 e o 2, com o ás logo abaixo.',
            'Nas cartas comuns o naipe não importa. Um [[3c]] e um [[3e]] têm a mesma força: se caírem na mesma rodada, dá empate.',
            { tip: 'Pra decorar: 4, 5, 6, 7, depois as figuras na ordem dama, valete, rei, e no topo ás, 2 e 3.' }
          ]
        },
        {
          id: 'b2', t: 'Vira e manilha', body: [
            'Depois que todo mundo recebe 3 cartas, quem deu as cartas vira a próxima carta do monte pra cima. Essa é a <b>vira</b>.',
            'As <b>manilhas</b> são as cartas de um posto acima da vira, seguindo a ordem da lição anterior. Vira 5, manilha 6. Vira 7, manilha dama. Vira 3, a ordem dá a volta e a manilha é o 4.',
            'Teste aqui, escolhendo a vira:',
            { w: 'vira' },
            'Manilha ganha de qualquer carta comum, até do 3. E entre as manilhas o naipe decide:',
            { w: 'naipes' },
            'A manilha de paus é o <b>zap</b>, a carta mais forte do jogo. Duas manilhas nunca empatam, porque cada naipe tem uma só.',
            { tip: 'No truco mineiro não tem vira: as manilhas são sempre as mesmas (4 de paus, 7 de copas, ás de espadas e 7 de ouros). Veja a aba Regras.' }
          ]
        },
        {
          id: 'b3', t: 'Como funciona uma mão', body: [
            'Cada <b>mão</b> tem até 3 <b>rodadas</b>. Em cada rodada todo mundo joga uma carta e a mais forte ganha. Quem ganhar 2 rodadas leva a mão.',
            'Sem truco, a mão vale 1 ponto (no mineiro, 2). Ganha a partida quem chegar a <b>12 pontos</b> primeiro.',
            'Quem dá as cartas é o <b>pé</b>. O jogador à direita dele é o <b>mão</b>: recebe primeiro e abre a primeira rodada. O jogo corre no sentido anti-horário, então o pé é o último a jogar.',
            'Quem ganha uma rodada abre a próxima.',
            'Em dupla, os parceiros sentam de frente um pro outro. A vez vai alternando: você, adversário, parceiro, adversário.',
            { tip: 'Ganhar a primeira rodada é meio caminho: depois dela, basta mais uma rodada ou um empate.' }
          ]
        },
        {
          id: 'b4', t: 'Empates', body: [
            'A rodada empata quando as cartas mais fortes são do mesmo posto e de lados diferentes, como um 3 contra outro 3. A mão se resolve assim:',
            { w: 'empates' },
            'Resumindo: se tem empate no meio, vale a primeira rodada que alguém ganhou. Se a primeira empatou, a segunda decide.',
            'Depois de uma rodada empatada, quem abriu essa rodada abre a próxima.',
            'Se as duas cartas mais fortes forem da mesma dupla (você e seu parceiro com um 3 cada), não é empate: a rodada é da dupla.'
          ]
        },
        {
          id: 'b5', t: 'Truco!', body: [
            'Na sua vez, antes de jogar a carta, você pode pedir <b>truco</b>. Se o adversário aceitar, a mão passa a valer 3 pontos.',
            'O adversário tem três respostas: <b>aceitar</b> (é comum dizer "cai" ou "vem"), <b>correr</b> (desistir: você leva o que a mão valia antes, 1 ponto) ou <b>aumentar</b>, pedindo seis.',
            { w: 'escada' },
            'Os aumentos se alternam: quem pediu truco não pode pedir seis, só o outro lado. Depois quem pediu truco pode pedir nove, e assim até 12.',
            'Quando alguém corre, quem fez o último pedido leva o valor de antes desse pedido. Truco, seis e corre: quem pediu seis leva 3.',
            'Não vale aumentar se, com o valor atual, você já ganharia a partida. Com 9 pontos e o truco aceito (valendo 3), você não pode pedir seis.',
            'Em dupla, qualquer um dos dois pode responder pela dupla. Vale a primeira resposta.'
          ]
        },
        {
          id: 'b6', t: 'Mão de onze e mão de ferro', body: [
            'Quando uma dupla chega a 11 pontos vem a <b>mão de onze</b>. Antes de jogar, os parceiros dessa dupla olham as cartas um do outro e decidem:',
            { list: ['<b>Jogar</b>: a mão vale 3. Se ganharem, fecham a partida. Se perderem, o adversário leva 3.', '<b>Correr</b>: o adversário leva 1 ponto e segue o jogo.'] },
            'Na mão de onze ninguém pode pedir truco. Em mesa de verdade quem pede costuma ser punido, e cada mesa combina a punição (de 3 pontos até a partida inteira).',
            'Se as duas duplas chegam a 11, vem a <b>mão de ferro</b>: todo mundo joga sem olhar as próprias cartas, virando uma de cada vez. Quem ganhar leva a partida. Se empatar, joga outra.',
            'No mineiro é igual, mas com 10 pontos: a <b>mão de dez</b> vale 4, e quem corre dá 2.'
          ]
        },
        {
          id: 'b7', t: 'Carta coberta', body: [
            'A partir da segunda rodada você pode jogar uma carta virada pra baixo, a <b>carta coberta</b>. Ela não vale nada e perde pra qualquer carta aberta.',
            'Serve pra não mostrar o que você tem. Se a rodada já está perdida, ou já está ganha pelo seu parceiro, cobrir a carta fraca esconde informação do adversário.',
            'Na primeira rodada é proibido cobrir.',
            { tip: 'No jogo: toque em Coberta e depois na carta.' }
          ]
        },
        {
          id: 'b8', t: 'Sinais e conversa na mesa', body: [
            'Em dupla é proibido dizer quais cartas você tem. Por isso os parceiros combinam sinais com o rosto, feitos rápido pra o adversário não ver.',
            'Estes são sinais bem comuns, mas cada mesa combina os seus:',
            { w: 'sinais' },
            'Falar de forma vaga pode: "tô bem", "pode ir", "não tenho nada". Também pode combinar se aceita ou aumenta o truco.',
            'Fique de olho nos adversários. Quem pega o sinal do outro joga sabendo das cartas dele. No jogo, quando você pegar um sinal, ele aparece no histórico.'
          ]
        }
      ],
      exercicios: [
        { id: 'qm', t: 'Exercício: qual é a manilha?', w: 'quiz-manilha' },
        { id: 'qr', t: 'Exercício: quem ganha a rodada?', w: 'quiz-rodada' },
        { id: 'qh', t: 'Exercício: quem leva a mão?', w: 'quiz-mao' }
      ]
    },

    intermediario: {
      titulo: 'Intermediário',
      intro: 'Você já sabe as regras. Agora é jogar bem: gastar carta na hora certa, jogar com o parceiro e saber quando o truco compensa.',
      pratica: { mode: '2x2', diff: 'intermediario', coach: 'dicas' },
      praticaTxt: 'Jogar em dupla com o botão Dica liberado',
      licoes: [
        {
          id: 'm1', t: 'Matar barato', body: [
            'A regra de ouro: ganhe cada rodada com a carta <b>mais fraca que resolve</b>. Se o adversário jogou um rei, um ás já basta. Guarde o 3 e as manilhas.',
            'Quando nenhuma carta sua ganha da que está na mesa, entregue a mais fraca. Gastar carta boa em rodada perdida é desperdício.',
            'O último a jogar na rodada tem a maior vantagem: vê tudo antes de decidir. Aproveite quando for você.'
          ]
        },
        {
          id: 'm2', t: 'Abrir a mão', body: [
            'Quem abre a primeira rodada não sabe nada das outras cartas. Três jeitos comuns de começar:',
            { list: [
              '<b>Mão forte</b> (manilha e 3, por exemplo): abra com a carta média. Se ela ganhar, a manilha garante a próxima e você pode pedir truco sem medo.',
              '<b>Mão média</b>: abra com a melhor carta comum (3 ou 2) pra brigar pela primeira.',
              '<b>Mão fraca</b>: abra com a mais fraca e veja a reação, sem gastar nada.'
            ] },
            'Ganhar a primeira pesa muito: depois dela você precisa só de mais uma rodada ou de um empate.'
          ]
        },
        {
          id: 'm3', t: 'Jogando com o parceiro', body: [
            'Se seu parceiro já está ganhando a rodada e ninguém depois de você pode virar, jogue sua carta mais fraca (ou coberta, a partir da segunda).',
            'Se ainda falta adversário jogar e seu parceiro ganha com carta fraca, pode valer reforçar.',
            'O sinal muda tudo. Se o parceiro sinalizou zap, você pode arriscar a primeira com carta média sabendo que ele garante uma rodada.',
            'Dividam o trabalho: quem tem manilha segura pra matar a carta forte do adversário, quem tem cartas médias briga pela primeira.'
          ]
        },
        {
          id: 'm4', t: 'Depois do empate', body: [
            'Se a primeira empatou, a segunda decide a mão inteira (e, se empatar de novo, a terceira). Não tem motivo pra guardar carta: jogue a mais forte.',
            'Do outro lado: se você ganhou a primeira, empatar a segunda já te dá a mão. Às vezes empatar é tudo que você precisa.',
            'E se você perdeu a primeira, empatar a segunda perde a mão. Aí precisa ganhar as duas.'
          ]
        },
        {
          id: 'm5', t: 'Quando pedir truco', body: [
            'Peça truco quando sua chance de ganhar a mão for boa, algo acima de 2 em cada 3. Situações clássicas:',
            { list: [
              'Ganhou a primeira e tem manilha ou 3 na mão.',
              'Tem duas cartas muito fortes: duas manilhas, ou manilha e 3.',
              'É o último a jogar na rodada que decide e sua carta ganha da que está na mesa. Aí não existe risco.'
            ] },
            'Peça <b>antes</b> de jogar a carta. Depois que ela está na mesa, o adversário decide sabendo dela.',
            'Truco também é pressão: o adversário decide sem ver suas cartas. Pedir com mão ruim é blefe, assunto do nível avançado.'
          ]
        },
        {
          id: 'm6', t: 'Aceitar ou correr: a conta', body: [
            'Correr de um truco custa 1 ponto. Aceitar e perder custa 3, aceitar e ganhar dá 3. Fazendo a conta, aceitar compensa se você ganha a mão mais ou menos <b>1 vez em cada 3</b>.',
            'Quanto mais alto o pedido, menor a chance de que você precisa, porque correr já custa caro:',
            { w: 'aceite' },
            'O placar mexe na conta. Se perder a aposta entrega a partida, você precisa de mais de 50%. Se correr entrega a partida, aceite sempre.',
            'E lembre: quem pede truco costuma ter jogo. O treinador do jogo já desconta isso quando calcula sua chance.'
          ]
        },
        {
          id: 'm7', t: 'Mão de onze: jogar ou correr', body: [
            'Na mão de onze você vê as seis cartas da dupla. Regra prática: com duas cartas fortes na dupla (manilha ou 3), jogue.',
            'Agora olhe o placar do adversário:',
            { list: [
              '<b>Ele tem pouco</b>: correr custa só 1 e vocês seguem na frente. Jogue quando a chance for razoável.',
              '<b>Ele tem 9</b>: perder dá 3 a ele e entrega a partida. Só jogue com mais de 50%.',
              '<b>Ele tem 10</b>: correr leva ele a 11 e vem a mão de ferro, que é pura sorte (50%). Só jogue se sua chance passar disso.'
            ] }
          ]
        },
        {
          id: 'm8', t: 'Usando a carta coberta', body: [
            'Cubra quando a carta não muda o resultado da rodada: rodada perdida, ou já ganha pela sua dupla.',
            'Assim o adversário não sabe o que você guardou, e fica mais difícil pra ele decidir um truco.',
            'Atenção: a coberta queima a carta que você joga, não a que fica. Cubra a fraca e guarde a boa.'
          ]
        }
      ],
      exercicios: [
        { id: 'pi', t: 'Desafios do intermediário', w: 'puzzles-intermediario' }
      ]
    },

    avancado: {
      titulo: 'Avançado',
      intro: 'Contar cartas, calcular chances, blefar com história e jogar o placar. É o que separa quem joga de quem ganha.',
      pratica: { mode: '2x2', diff: 'avancado', coach: 'revisao' },
      praticaTxt: 'Jogar contra bots que blefam, com revisão só no fim de cada mão',
      licoes: [
        {
          id: 'a1', t: 'Contar cartas', body: [
            'São só 4 manilhas por mão, e toda carta aberta é informação. Antes de cada decisão, conte o que já saiu.',
            '<b>Carta viva</b> é a mais forte que ainda pode estar na mão de alguém. Se já saíram o zap e a manilha de copas, a de espadas virou a maior carta viva: com ela, você não perde a rodada.',
            'Conte também os 3. São quatro (a não ser que o 3 seja manilha). Se três já saíram e você tem o último, só manilha ganha dele.',
            { tip: 'No jogo, o botão Contador mostra o que já saiu. Use pra treinar, depois tente contar de cabeça.' }
          ]
        },
        {
          id: 'a2', t: 'Chance de ter manilha', body: [
            'Saber a chance de o adversário ter manilha ajuda em toda decisão. Sem manilha na sua mão, sobram 36 cartas que você não vê (40 menos as suas 3 e a vira), e as 4 manilhas estão entre elas.',
            { w: 'calc' },
            'Na prática: sem manilha na mão, no 2x2 é mais provável que algum adversário tenha uma do que não. Com uma manilha sua, a chance deles cai bastante.'
          ]
        },
        {
          id: 'a3', t: 'Blefe', body: [
            'Pedir truco com mão ruim funciona quando a história faz sentido. Você ganhou a primeira com um 3 e pede truco: o adversário imagina que tem mais, e ele precisa ganhar as duas rodadas que faltam.',
            { list: [
              '<b>Bons momentos</b>: o adversário mostrou fraqueza (jogou baixo ou cobriu), o placar deixa o erro barato, ou ele corre muito.',
              '<b>Maus momentos</b>: quando perder a aposta entrega a partida, ou contra quem aceita tudo.'
            ] },
            'Blefe previsível não é blefe. Misture: às vezes peça cedo com mão forte, às vezes espere.',
            'Os bots do nível avançado blefam e também reparam se você corre demais.'
          ]
        },
        {
          id: 'a4', t: 'Segurar a mão forte', body: [
            'Com mão muito forte, pedir truco cedo pode espantar o adversário: ele corre e você leva 1 ponto. Às vezes vale esperar ele se comprometer, ou deixar ele pedir truco pra você subir pra seis.',
            'O risco é ninguém pedir nada e a mão sair por 1. Funciona melhor contra quem gosta de trucar.'
          ]
        },
        {
          id: 'a5', t: 'O placar manda', body: [
            'A mesma mão se joga diferente conforme o placar:',
            { list: [
              '<b>Na frente com folga</b>: corra mais e evite truco duvidoso. Cada ponto do adversário vale pouco.',
              '<b>Atrás</b>: aceite mais e peça mais. Você precisa de pontos.',
              '<b>Adversário perto de 12</b>: cada truco aceito pode encerrar. Pense na partida, não só na mão.',
              '<b>Perto de 11</b>: chegar lá dá a vantagem de ver as cartas do parceiro na mão de onze.'
            ] }
          ]
        },
        {
          id: 'a6', t: 'Ler e enganar', body: [
            '<b>Pegar sinal</b>: olhe os adversários no começo da mão, quando eles se sinalizam. Mas desconfie: jogador experiente faz sinal falso quando sabe que está sendo observado.',
            '<b>Ritmo</b>: quem demora pra jogar costuma estar em dúvida. Quem joga rápido uma carta alta pode estar querendo assustar.',
            '<b>Padrão</b>: repare se o adversário só pede truco com jogo ou se blefa, e ajuste suas respostas.'
          ]
        },
        {
          id: 'a7', t: 'Truco sem risco', body: [
            'Quando você é o último a jogar na rodada que decide a mão e sua carta ganha da que está na mesa, peça truco antes de jogar. O pior que acontece é o adversário correr e você levar o ponto que já ia levar.',
            'Mesma ideia com a maior carta viva na rodada decisiva: peça e aumente tudo que a regra deixar.'
          ]
        }
      ],
      exercicios: [
        { id: 'pa', t: 'Desafios do avançado', w: 'puzzles-avancado' }
      ]
    }
  };

  /* Desafios: situação de jogo com resposta comentada.
     Jogadores: Você, Tião (parceiro), Dona Lurdes e Chico (adversários). */
  const puzzles = {
    intermediario: [
      {
        id: 'i1', t: 'Matar barato', mode: '1x1', vira: '7o', placar: [3, 4], vale: 1,
        mesa: [{ who: 'Chico', c: 'Ke' }], mao: ['3p', 'Ac', '5e'],
        q: 'Chico abriu a primeira rodada com o rei de espadas. A vira é 7, então as manilhas são as damas. O que você joga?',
        ops: [
          { l: '3♣', ok: 0, why: 'Ganha, mas gasta sua melhor carta comum. Só manilha ganha de um 3.' },
          { l: 'A♥', ok: 1, why: 'O ás ganha do rei e é a carta mais barata que resolve. O 3 fica guardado.' },
          { l: '5♠', ok: 0, why: 'Entrega a primeira à toa e obriga você a ganhar as duas próximas.' }
        ]
      },
      {
        id: 'i2', t: 'O parceiro já ganhou', mode: '2x2', vira: '4c', placar: [5, 5], vale: 1,
        mesa: [{ who: 'Dona Lurdes', c: '7p' }, { who: 'Tião', c: '3o' }, { who: 'Chico', c: 'Kc' }], mao: ['2p', 'Qe', '5c'],
        q: 'Primeira rodada e você é o último. A vira é 4, então as manilhas são os 5. O Tião está ganhando com o 3. O que você joga?',
        ops: [
          { l: 'Q♠', ok: 1, why: 'Ninguém joga depois de você e o 3 do Tião já ganha. Jogue a mais fraca e guarde o 2 e a manilha.' },
          { l: '2♣', ok: 0, why: 'O 2 não muda nada (o 3 do parceiro já é maior) e você queima uma carta boa.' },
          { l: '5♥ (manilha)', ok: 0, why: 'Ganha, mas a rodada já era da dupla. Desperdício de manilha.' }
        ]
      },
      {
        id: 'i3', t: 'Empatou a primeira', mode: '1x1', vira: 'Kp', placar: [7, 6], vale: 1,
        antes: [{ cartas: [{ who: 'Você', c: '3e' }, { who: 'Chico', c: '3c' }], res: 'Empate' }],
        mesa: [], mao: ['Jc', 'Ao'],
        q: 'A primeira empatou (3 contra 3) e você abre a segunda. A vira é rei, então as manilhas são os ases. Qual carta?',
        ops: [
          { l: 'A♦ (manilha)', ok: 1, why: 'Com a primeira empatada, quem ganhar a segunda leva a mão. Vá com a mais forte.' },
          { l: 'J♥', ok: 0, why: 'Guardar a manilha pra terceira não adianta: se a segunda não empatar, a terceira nem acontece.' }
        ]
      },
      {
        id: 'i4', t: 'Mão garantida', mode: '1x1', vira: '6p', placar: [4, 5], vale: 1,
        antes: [{ cartas: [{ who: 'Chico', c: 'Ko' }, { who: 'Você', c: '2e' }], res: 'Nós' }],
        mesa: [], mao: ['7p', '4e'],
        q: 'Você ganhou a primeira e abre a segunda. A vira é 6, então seu 7 de paus é o zap. O que faz?',
        ops: [
          { l: 'Pedir truco antes de jogar', ok: 1, why: 'Você já tem uma rodada e o zap não perde pra nada: a mão é sua. Se o Chico correr, você leva o mesmo 1 ponto; se aceitar, leva 3. E se ele pedir seis, aceite.' },
          { l: 'Jogar o zap sem pedir', ok: 0, why: 'Ganha a mão, mas só 1 ponto. A aposta era de graça.' },
          { l: 'Jogar o 4♠ sem pedir', ok: 0, why: 'Ainda ganha com o zap na terceira, mas também deixa pontos na mesa.' }
        ]
      },
      {
        id: 'i5', t: 'Mão de onze', mode: '2x2', vira: '7e', placar: [11, 6], vale: 3,
        mesa: [], mao: ['4e', '6c', 'Ko'], parceiro: ['3p', '2e', 'Qc'],
        q: 'Vocês têm 11. A vira é 7, então as manilhas são as damas. Olhando as cartas da dupla, jogam ou correm?',
        ops: [
          { l: 'Jogar', ok: 1, why: 'A dupla tem manilha (Q♥), um 3 e um 2: mão forte. E o adversário tem 6, então mesmo perdendo ele chega só a 9.' },
          { l: 'Correr', ok: 0, why: 'Correr dá 1 ponto de graça com uma mão boa. Guarde o correr pra quando a dupla estiver fraca.' }
        ]
      },
      {
        id: 'i6', t: 'Cobrir a carta', mode: '2x2', vira: '5c', placar: [2, 8], vale: 1,
        antes: [{ cartas: [{ who: 'Dona Lurdes', c: '7e' }, { who: 'Tião', c: '2c' }, { who: 'Chico', c: 'Ko' }, { who: 'Você', c: '4p' }], res: 'Nós' }],
        mesa: [{ who: 'Tião', c: 'Qe' }, { who: 'Chico', c: '6p' }], mao: ['3c', '5p'],
        q: 'Sua dupla ganhou a primeira com o 2 do Tião. A vira é 5, então as manilhas são os 6. Na segunda, o Tião abriu com a dama e o Chico jogou o 6 de paus, o zap. O que você faz?',
        ops: [
          { l: '5♣ coberto', ok: 1, why: 'Ninguém ganha do zap. Entregue o 5 coberto, pra não mostrar o que você guardou. Na terceira seu 3 briga pela mão, e como a primeira é de vocês, até um empate lá basta.' },
          { l: '5♣ aberto', ok: 0.5, why: 'É a carta certa pra entregar, mas cobrir não custa nada e esconde informação.' },
          { l: '3♥', ok: 0, why: 'Gasta a carta boa numa rodada perdida e você fica com o 5 pra rodada que decide.' }
        ]
      }
    ],
    avancado: [
      {
        id: 'v1', t: 'Carta viva', mode: '2x2', vira: '2c', placar: [6, 7], vale: 1,
        antes: [
          { cartas: [{ who: 'Chico', c: 'Jc' }, { who: 'Você', c: 'Ko' }, { who: 'Dona Lurdes', c: '3p' }, { who: 'Tião', c: '5e' }], res: 'Eles' },
          { cartas: [{ who: 'Dona Lurdes', c: '2p' }, { who: 'Tião', c: '6o' }, { who: 'Chico', c: 'Ae' }, { who: 'Você', c: '3c' }], res: 'Nós' }
        ],
        mesa: [], mao: ['3e'],
        q: 'Rodadas 1 a 1 e você abre a última. A vira é 2, então as manilhas são os 3. Já saíram o zap (3♣) e o 3♥. O que você faz com o 3♠?',
        ops: [
          { l: 'Pedir truco antes de jogar', ok: 1, why: 'A única manilha que sobrou é o 3♦, mais fraco que o seu. Sua carta não perde: peça truco e aceite qualquer aumento.' },
          { l: 'Jogar sem pedir', ok: 0, why: 'A mão é sua de qualquer jeito, mas você deixa pontos na mesa.' }
        ]
      },
      {
        id: 'v2', t: 'Plano de mão', mode: '1x1', vira: '5p', placar: [3, 3], vale: 1,
        mesa: [], mao: ['6p', '3c', '4e'],
        q: 'Você abre a mão. A vira é 5, então seu 6♣ é o zap. Com zap, 3♥ e 4♠, qual carta abre?',
        ops: [
          { l: '3♥', ok: 1, why: 'Só manilha ganha do 3. Se ele levar a primeira, o zap garante a segunda e a mão é sua: aí você pede truco sem risco. Se o adversário matar o 3 com manilha, você ficou sabendo, e o zap ainda leva uma rodada.' },
          { l: 'Zap', ok: 0, why: 'Leva a primeira, mas você gasta a única carta que não perde e fica sem saber se a mão está garantida.' },
          { l: '4♠', ok: 0, why: 'Entregar a primeira obriga você a ganhar as duas próximas. Se ele tiver manilha, a mão vai embora.' }
        ]
      },
      {
        id: 'v3', t: 'Placar alto', mode: '1x1', vira: '4o', placar: [9, 5], vale: 1,
        mesa: [], mao: ['5c', '3e', 'Kp'],
        q: 'Você tem 9. Chico abre a mão pedindo truco. A vira é 4, então seu 5♥ é manilha. Mão forte. O que você faz?',
        ops: [
          { l: 'Aceitar', ok: 1, why: 'Com o truco aceito a mão vale 3, e 9 mais 3 já fecha a partida. Por isso a regra não deixa você pedir seis: só aumenta quem ainda não ganharia o jogo com o valor atual.' },
          { l: 'Pedir seis', ok: 0, why: 'Não pode. Com 9 pontos e a mão valendo 3, você já ganharia a partida, então aumentar é proibido.' },
          { l: 'Correr', ok: 0, why: 'Com manilha e 3 a chance é boa, e ganhar fecha a partida.' }
        ]
      },
      {
        id: 'v4', t: 'Onze contra dez', mode: '2x2', vira: 'Jo', placar: [11, 10], vale: 3,
        mesa: [], mao: ['5e', '6c', 'Jp'], parceiro: ['2o', '4p', '7e'],
        q: 'Vocês têm 11 e o adversário tem 10. A vira é valete, então as manilhas são os reis. Ninguém da dupla tem manilha nem 3. Jogam ou correm?',
        ops: [
          { l: 'Correr', ok: 1, why: 'Com essa mão vocês ganham bem menos da metade das vezes, e perder dá 3 ao adversário, que fecha com 13. Correndo, ele vai a 11 e vem a mão de ferro: 50%. Correr é a melhor chance.' },
          { l: 'Jogar', ok: 0, why: 'Sem manilha nem 3, a chance de ganhar a mão fica abaixo dos 50% da mão de ferro.' }
        ]
      },
      {
        id: 'v5', t: 'Truco sem risco', mode: '1x1', vira: '6o', placar: [5, 6], vale: 1,
        antes: [
          { cartas: [{ who: 'Chico', c: 'Qp' }, { who: 'Você', c: '3e' }], res: 'Nós' },
          { cartas: [{ who: 'Você', c: '5o' }, { who: 'Chico', c: '7c' }], res: 'Eles' }
        ],
        mesa: [{ who: 'Chico', c: 'Kc' }], mao: ['Ap'],
        q: 'Rodadas 1 a 1. A vira é 6, as manilhas são os 7. Chico abre a última com o rei de copas e você tem o ás de paus. O que faz?',
        ops: [
          { l: 'Pedir truco antes de jogar', ok: 1, why: 'Seu ás ganha do rei com certeza. Se o Chico correr, você leva 1, o mesmo de sempre. Se aceitar, leva 3. Não tem como perder.' },
          { l: 'Jogar o ás direto', ok: 0, why: 'Ganha a mão, mas só 1 ponto. Os pontos extras eram de graça.' }
        ]
      }
    ]
  };

  G.TrucoContent = { levels, puzzles };
})(typeof window !== 'undefined' ? window : globalThis);
