/* Truco: motor de regras (Paulista e Mineiro). Não depende da tela.
   Cartas são textos de 2 letras: posto + naipe. Ex.: '3c' = 3 de copas, '4p' = 4 de paus.
   Naipes: o = ouros, e = espadas, c = copas, p = paus. */
(function (G) {
  'use strict';
  const T = G.Truco = G.Truco || {};

  const RANKS = ['4', '5', '6', '7', 'Q', 'J', 'K', 'A', '2', '3'];
  const SUITS = ['o', 'e', 'c', 'p']; // força entre manilhas: ouros < espadas < copas < paus
  const SUIT_NAME = { o: 'ouros', e: 'espadas', c: 'copas', p: 'paus' };
  const SUIT_SYM = { o: '♦', e: '♠', c: '♥', p: '♣' };
  const RANK_NAME = { '4': '4', '5': '5', '6': '6', '7': '7', Q: 'dama', J: 'valete', K: 'rei', A: 'ás', '2': '2', '3': '3' };

  const VARIANTS = {
    paulista: {
      id: 'paulista', nome: 'Paulista', vira: true,
      ladder: [1, 3, 6, 9, 12], calls: ['Truco', 'Seis', 'Nove', 'Doze'],
      special: 11, specialPlay: 3, specialRun: 1, target: 12, tieLeader: 'leader',
      specialName: 'mão de onze'
    },
    mineiro: {
      id: 'mineiro', nome: 'Mineiro', vira: false,
      ladder: [2, 4, 6, 10, 12], calls: ['Truco', 'Seis', 'Dez', 'Doze'],
      special: 10, specialPlay: 4, specialRun: 2, target: 12, tieLeader: 'firstTie',
      specialName: 'mão de dez',
      fixed: { '4p': 103, '7c': 102, 'Ae': 101, '7o': 100 }
    }
  };
  const MINEIRO_NAMES = { '4p': 'zap', '7c': 'sete copas', 'Ae': 'espadilha', '7o': 'pica-fumo' };

  const team = p => p % 2;

  function makeDeck() {
    const d = [];
    for (const r of RANKS) for (const s of SUITS) d.push(r + s);
    return d;
  }
  function shuffle(a, rnd) {
    rnd = rnd || Math.random;
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      const x = a[i]; a[i] = a[j]; a[j] = x;
    }
    return a;
  }
  const nextRank = r => RANKS[(RANKS.indexOf(r) + 1) % RANKS.length];

  // h: qualquer objeto com variant e manRank (a mão em jogo serve)
  function isManilha(card, h) {
    if (h.variant === 'mineiro') return card in VARIANTS.mineiro.fixed;
    return card[0] === h.manRank;
  }
  function power(card, h) {
    if (h.variant === 'mineiro') {
      const f = VARIANTS.mineiro.fixed[card];
      return f || RANKS.indexOf(card[0]);
    }
    if (card[0] === h.manRank) return 100 + SUITS.indexOf(card[1]);
    return RANKS.indexOf(card[0]);
  }
  function manilhaCards(h) {
    if (h.variant === 'mineiro') return ['4p', '7c', 'Ae', '7o'];
    return ['p', 'c', 'e', 'o'].map(s => h.manRank + s);
  }
  function cardName(card, h) {
    const base = RANK_NAME[card[0]] + ' de ' + SUIT_NAME[card[1]];
    if (h && isManilha(card, h)) {
      if (h.variant === 'mineiro') return MINEIRO_NAMES[card] + ' (' + base + ')';
      if (card[1] === 'p') return 'zap (' + base + ')';
      return base + ' (manilha)';
    }
    return base;
  }
  const short = card => card[0] + SUIT_SYM[card[1]];

  function newMatch(o) {
    o = o || {};
    const n = o.mode === '1x1' ? 2 : 4;
    return {
      v: o.variant || 'paulista', mode: n === 2 ? '1x1' : '2x2', n,
      score: [0, 0], dealer: o.dealer != null ? o.dealer : n - 1,
      handNo: 0, over: false, winner: -1, hand: null, history: []
    };
  }

  function startHand(m, opts) {
    opts = opts || {};
    const V = VARIANTS[m.v], n = m.n;
    const deck = opts.deck ? opts.deck.slice() : shuffle(makeDeck(), opts.rnd);
    const mao = (m.dealer + 1) % n; // quem está à direita do pé (anti-horário)
    const hands = Array.from({ length: n }, () => []);
    let k = 0;
    for (let r = 0; r < 3; r++) for (let i = 0; i < n; i++) hands[(mao + i) % n].push(deck[k++]);
    const vira = V.vira ? deck[k++] : null;
    const h = {
      variant: m.v, vira, manRank: vira ? nextRank(vira[0]) : null,
      hands, initial: hands.map(x => x.slice()),
      trick: 0, table: [], tricks: [], leader: mao, turn: mao, mao, dealer: m.dealer,
      value: V.ladder[0], step: 0, lastRaise: -1, pending: null,
      special: null, specialTeam: -1, played: [], over: false, result: null,
      raises: [], sig: [], seen: Array.from({ length: n }, () => [])
    };
    const sp = [0, 1].filter(t => m.score[t] >= V.special && m.score[t] < V.target);
    if (sp.length === 2) {
      h.special = 'ferro';
      h.value = V.target - V.special;
    } else if (sp.length === 1) {
      h.special = 'onze';
      h.specialTeam = sp[0];
      h.value = V.specialPlay;
      h.pending = { type: 'special', team: sp[0] };
    }
    m.hand = h;
    return h;
  }

  function nextHand(m, opts) {
    m.dealer = (m.dealer + 1) % m.n;
    m.handNo++;
    return startHand(m, opts);
  }

  // Quem pode aumentar a aposta agora
  function canRaise(m, p) {
    const h = m.hand, V = VARIANTS[m.v];
    if (!h || h.over || h.special) return false;
    const t = team(p);
    let cur, step, last;
    if (h.pending) {
      if (h.pending.type !== 'raise' || h.pending.to !== t) return false;
      cur = h.pending.value; step = h.pending.step; last = h.pending.by;
    } else {
      if (h.turn !== p) return false;
      cur = h.value; step = h.step; last = h.lastRaise;
    }
    if (last === t) return false; // a mesma dupla não aumenta duas vezes seguidas
    if (step + 1 >= V.ladder.length) return false;
    if (m.score[t] + cur >= V.target) return false; // já ganharia a partida com o valor atual
    return true;
  }

  function options(m, p) {
    const h = m.hand;
    const o = { play: [], cover: false, raise: false, accept: false, run: false, special: false };
    if (!h || h.over) return o;
    if (h.pending) {
      if (h.pending.type === 'special') { o.special = team(p) === h.pending.team; return o; }
      if (h.pending.to === team(p)) { o.accept = true; o.run = true; o.raise = canRaise(m, p); }
      return o;
    }
    if (h.turn === p) {
      o.play = h.hands[p].slice();
      o.cover = h.trick > 0 && h.special !== 'ferro';
      o.raise = canRaise(m, p);
    }
    return o;
  }

  // Primeiro jogador da dupla t a partir de quem está na vez
  function rep(m, t) {
    const h = m.hand;
    const start = h.turn;
    for (let i = 0; i < m.n; i++) {
      const q = (start + i) % m.n;
      if (team(q) === t) return q;
    }
    return t;
  }

  // Quem precisa agir agora: {team, p, kind}
  function actor(m) {
    const h = m.hand;
    if (!h || h.over) return null;
    if (h.pending) {
      const t = h.pending.type === 'special' ? h.pending.team : h.pending.to;
      return { team: t, p: rep(m, t), kind: h.pending.type === 'special' ? 'special' : 'respond' };
    }
    return { team: team(h.turn), p: h.turn, kind: 'play' };
  }

  function act(m, p, a) {
    const h = m.hand, V = VARIANTS[m.v], ev = [];
    if (!h || h.over) throw new Error('Mão encerrada');
    const t = team(p);

    if (a.type === 'special') {
      if (!h.pending || h.pending.type !== 'special' || h.pending.team !== t) throw new Error('Decisão fora de hora');
      h.pending = null;
      if (a.play) ev.push({ t: 'specialPlay', p, team: t });
      else { ev.push({ t: 'specialRun', p, team: t }); endHand(m, 1 - t, V.specialRun, 'specialRun', ev); }
      return ev;
    }

    if (a.type === 'raise') {
      if (!canRaise(m, p)) throw new Error('Não pode aumentar agora');
      if (h.pending) { // aumentar por cima aceita o pedido anterior
        h.value = h.pending.value; h.step = h.pending.step; h.lastRaise = h.pending.by;
      }
      const step = h.step + 1;
      h.pending = { type: 'raise', by: t, to: 1 - t, value: V.ladder[step], step, caller: p };
      h.raises.push({ p, value: V.ladder[step], trick: h.trick });
      ev.push({ t: 'raise', p, team: t, value: V.ladder[step], call: V.calls[step - 1], prev: h.value });
      return ev;
    }

    if (a.type === 'accept' || a.type === 'run') {
      if (!h.pending || h.pending.type !== 'raise' || h.pending.to !== t) throw new Error('Nada para responder');
      const pd = h.pending;
      if (a.type === 'accept') {
        h.value = pd.value; h.step = pd.step; h.lastRaise = pd.by; h.pending = null;
        ev.push({ t: 'accept', p, team: t, value: h.value });
      } else {
        h.pending = null;
        ev.push({ t: 'run', p, team: t, pts: h.value });
        endHand(m, pd.by, h.value, 'run', ev);
      }
      return ev;
    }

    if (a.type === 'play') {
      if (h.pending) throw new Error('Responda o pedido primeiro');
      if (h.turn !== p) throw new Error('Não é a sua vez');
      const i = h.hands[p].indexOf(a.card);
      if (i < 0) throw new Error('Carta não está na mão');
      const covered = !!a.covered;
      if (covered && (h.trick === 0 || h.special === 'ferro')) throw new Error('Carta coberta só a partir da 2ª rodada');
      h.hands[p].splice(i, 1);
      h.table.push({ p, card: a.card, covered });
      if (!covered) h.played.push(a.card);
      ev.push({ t: 'play', p, card: a.card, covered });
      if (h.table.length === m.n) resolveTrick(m, ev);
      else h.turn = (p + 1) % m.n;
      return ev;
    }
    throw new Error('Ação desconhecida');
  }

  // Avalia uma rodada completa: {win, tops, best}
  function judge(table, h) {
    let best = -2, tops = [];
    for (const x of table) {
      const pw = x.covered ? -1 : power(x.card, h);
      if (pw > best) { best = pw; tops = [x]; }
      else if (pw === best) tops.push(x);
    }
    const ts = new Set(tops.map(x => team(x.p)));
    return { win: ts.size === 1 ? team(tops[0].p) : -1, tops, best };
  }

  function resolveTrick(m, ev) {
    const h = m.hand, V = VARIANTS[m.v];
    const j = judge(h.table, h);
    let next;
    if (j.win >= 0) next = j.tops[0].p;
    else next = V.tieLeader === 'leader' ? h.leader : j.tops[0].p;
    h.tricks.push({ cards: h.table.slice(), win: j.win, by: j.win >= 0 ? j.tops[0].p : -1, leader: h.leader });
    ev.push({ t: 'trick', n: h.trick, win: j.win, by: j.win >= 0 ? j.tops[0].p : -1, cards: h.table.slice() });
    h.table = [];
    h.trick++;
    const r = handWinner(h.tricks.map(x => x.win));
    if (r === null) { h.leader = next; h.turn = next; }
    else if (r === -1) endHand(m, -1, 0, 'tie', ev);
    else endHand(m, r, h.value, 'tricks', ev);
  }

  // Resultado da mão a partir das rodadas: dupla vencedora, -1 (ninguém marca) ou null (segue)
  function handWinner(res) {
    const w = [0, 0];
    let first = -1, tie = false;
    for (const r of res) {
      if (r === -1) tie = true;
      else { w[r]++; if (first < 0) first = r; }
    }
    if (w[0] >= 2) return 0;
    if (w[1] >= 2) return 1;
    if (tie && first >= 0) return first;
    if (res.length >= 3) return -1;
    return null;
  }

  function endHand(m, win, pts, reason, ev) {
    const h = m.hand, V = VARIANTS[m.v];
    h.over = true; h.pending = null;
    if (win >= 0) m.score[win] += pts;
    h.result = { win, pts, reason };
    m.history.push({ hand: m.handNo, win, pts, reason, score: m.score.slice() });
    ev.push({ t: 'handEnd', win, pts, reason });
    if (win >= 0 && m.score[win] >= V.target) {
      m.over = true; m.winner = win;
      ev.push({ t: 'matchEnd', win });
    }
  }

  Object.assign(T, {
    RANKS, SUITS, SUIT_NAME, SUIT_SYM, RANK_NAME, VARIANTS, MINEIRO_NAMES,
    team, makeDeck, shuffle, nextRank, isManilha, power, manilhaCards, cardName, short,
    newMatch, startHand, nextHand, canRaise, options, actor, rep, act, judge, handWinner
  });
})(typeof window !== 'undefined' ? window : globalThis);
