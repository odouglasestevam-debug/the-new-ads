/* Truco: adversários, parceiro, sinais e treinador.
   A força de uma mão é estimada simulando centenas de distribuições possíveis
   das cartas que o jogador não vê (Monte Carlo). */
(function (G) {
  'use strict';
  const T = G.Truco;
  const { team, power, isManilha, manilhaCards, judge, handWinner, options, actor, canRaise, VARIANTS, short } = T;
  const ALL = T.makeDeck();

  const DIFF = {
    iniciante: { n: 60, random: 0.3, askThr: 0.84, bluff: 0, caution: 0.12, raiseThr: 0.93, catchHuman: 0.6, catchAI: 0.05, fake: 0, cover: 0.2 },
    intermediario: { n: 150, random: 0.05, askThr: 0.7, bluff: 0.05, caution: 0.05, raiseThr: 0.84, catchHuman: 0.35, catchAI: 0.2, fake: 0.1, cover: 0.7 },
    avancado: { n: 260, random: 0, askThr: 0.62, bluff: 0.15, caution: 0, raiseThr: 0.78, catchHuman: 0.18, catchAI: 0.35, fake: 0.3, cover: 1 }
  };

  /* ---------- sinais ---------- */
  const SIGNALS = {
    zap: { nome: 'Zap', gesto: 'piscar um olho', carta: 'manilha de paus' },
    copas: { nome: 'Copas', gesto: 'levantar as sobrancelhas', carta: 'manilha de copas' },
    espadas: { nome: 'Espadas', gesto: 'entortar a boca de lado', carta: 'manilha de espadas' },
    ouros: { nome: 'Ouros', gesto: 'mostrar a ponta da língua', carta: 'manilha de ouros' },
    tres: { nome: 'Três', gesto: 'morder o lábio', carta: 'um 3' },
    dois: { nome: 'Dois', gesto: 'encher as bochechas', carta: 'um 2' },
    nada: { nome: 'Nada', gesto: 'fechar os olhos', carta: 'mão fraca, sem manilha nem 3 ou 2' }
  };
  const SIG_ORDER = ['zap', 'copas', 'espadas', 'ouros'];

  function signalFor(hand, h) {
    const mc = manilhaCards(h);
    for (let i = 0; i < 4; i++) if (hand.includes(mc[i])) return SIG_ORDER[i];
    if (hand.some(c => c[0] === '3' && !isManilha(c, h))) return 'tres';
    if (hand.some(c => c[0] === '2' && !isManilha(c, h))) return 'dois';
    return 'nada';
  }
  function hintCard(type, h) {
    const i = SIG_ORDER.indexOf(type);
    return i >= 0 ? manilhaCards(h)[i] : null;
  }

  // Sinais do começo da mão (só em dupla). Devolve eventos para a tela.
  function dealSignals(m, diff, rnd) {
    rnd = rnd || Math.random;
    const h = m.hand, D = DIFF[diff], ev = [];
    if (m.n !== 4 || h.special === 'ferro') return ev;
    for (const p of [1, 2, 3]) {
      const type = signalFor(h.hands[p], h);
      h.sig[p] = type;
      const mate = (p + 2) % 4;
      h.seen[mate].push({ from: p, type });
      if (p === 2) {
        ev.push({ t: 'partnerSignal', from: 2, type });
        for (const o of [1, 3]) if (rnd() < D.catchAI) h.seen[o].push({ from: 2, type, caught: true });
      } else if (rnd() < D.catchHuman) {
        let shown = type, fake = false;
        if (rnd() < D.fake) {
          const others = Object.keys(SIGNALS).filter(k => k !== type);
          shown = others[Math.floor(rnd() * others.length)];
          fake = true;
        }
        h.seen[0].push({ from: p, type: shown, caught: true, fake });
        ev.push({ t: 'caught', from: p, type: shown, fake });
      }
    }
    return ev;
  }

  // O humano faz um sinal pro parceiro; adversários podem ver
  function humanSignal(m, type, diff, rnd) {
    rnd = rnd || Math.random;
    const h = m.hand, D = DIFF[diff], ev = [];
    if (m.n !== 4 || !h || h.over) return ev;
    h.sig[0] = type;
    h.seen[2].push({ from: 0, type });
    for (const o of [1, 3]) {
      if (rnd() < D.catchAI) { h.seen[o].push({ from: 0, type, caught: true }); ev.push({ t: 'oppSaw', by: o }); }
    }
    return ev;
  }

  /* ---------- conhecimento e amostragem ---------- */
  function infoFor(m, p, pool) {
    const h = m.hand, known = {}, hints = [];
    if (m.n === 4) {
      const mate = (p + 2) % 4;
      if ((h.special === 'onze' && team(p) === h.specialTeam) || pool) known[mate] = h.hands[mate].slice();
    }
    for (const s of h.seen[p] || []) if (!known[s.from] && s.from !== p) hints.push({ q: s.from, type: s.type });
    return { known, hints };
  }

  function playedBy(h, q) {
    const out = [];
    for (const tr of h.tricks) for (const x of tr.cards) if (x.p === q && !x.covered) out.push(x.card);
    for (const x of h.table) if (x.p === q && !x.covered) out.push(x.card);
    return out;
  }

  function sampleWorld(m, p, info, rnd) {
    const h = m.hand, n = m.n;
    const vis = new Set(h.hands[p]);
    for (const c of h.played) vis.add(c);
    if (h.vira) vis.add(h.vira);
    for (const tr of h.tricks) for (const x of tr.cards) if (x.p === p) vis.add(x.card);
    for (const x of h.table) if (x.p === p) vis.add(x.card);
    for (const q in info.known) for (const c of info.known[q]) vis.add(c);
    const pool = ALL.filter(c => !vis.has(c));
    let hands = null;
    for (let tries = 0; tries < 25; tries++) {
      const P = T.shuffle(pool.slice(), rnd);
      const used = new Set();
      hands = [];
      for (let q = 0; q < n; q++) {
        if (q === p) hands[q] = h.hands[p].slice();
        else if (info.known[q]) hands[q] = info.known[q].slice();
        else hands[q] = [];
      }
      for (const hi of info.hints) {
        const q = hi.q;
        if (q === p || info.known[q] || hands[q].length >= h.hands[q].length) continue;
        const c = hintCard(hi.type, h);
        if (c) {
          if (!vis.has(c) && !used.has(c)) { hands[q].push(c); used.add(c); }
        } else if (hi.type === 'tres' || hi.type === 'dois') {
          const r = hi.type === 'tres' ? '3' : '2';
          if (playedBy(h, q).some(x => x[0] === r)) continue;
          const cand = P.find(x => x[0] === r && !isManilha(x, h) && !used.has(x));
          if (cand) { hands[q].push(cand); used.add(cand); }
        }
      }
      let k = 0;
      for (let q = 0; q < n; q++) {
        if (q === p || info.known[q]) continue;
        while (hands[q].length < h.hands[q].length && k < P.length) {
          if (!used.has(P[k])) { hands[q].push(P[k]); used.add(P[k]); }
          k++;
        }
      }
      let ok = true;
      for (const hi of info.hints) {
        if (hi.type !== 'nada' || info.known[hi.q]) continue;
        if (hands[hi.q].some(c => isManilha(c, h) || c[0] === '3' || c[0] === '2')) { ok = false; break; }
      }
      if (ok) return hands;
    }
    return hands;
  }

  /* ---------- simulação rápida ---------- */
  function simPick(s, p, h, n) {
    const hand = s.hands[p];
    if (hand.length === 1) return hand[0];
    const sorted = hand.slice().sort((a, b) => power(a, h) - power(b, h));
    const my = team(p);
    const decisive = s.res.length > 0 && s.res[0] === -1 && s.res.length === 1;
    if (decisive) return sorted[sorted.length - 1];
    if (s.table.length === 0) {
      if (s.res.length === 0) return sorted[Math.floor(sorted.length / 2)];
      return sorted[sorted.length - 1];
    }
    let best = -2, bt = -1, tie = false;
    for (const x of s.table) {
      const pw = x.covered ? -1 : power(x.card, h);
      if (pw > best) { best = pw; bt = team(x.p); tie = false; }
      else if (pw === best && team(x.p) !== bt) tie = true;
    }
    if (bt === my && !tie) return sorted[0];
    const beat = sorted.find(c => power(c, h) > best);
    if (beat) return beat;
    const eq = sorted.find(c => power(c, h) === best);
    const lostFirst = s.res.length > 0 && s.res[0] >= 0 && s.res[0] !== my;
    if (eq && !lostFirst) return eq;
    return sorted[0];
  }

  function simulate(m, world, first) {
    const h = m.hand, n = m.n, V = VARIANTS[m.v];
    const s = {
      hands: world.map(x => x.slice()), table: h.table.map(x => ({ p: x.p, card: x.card, covered: x.covered })),
      res: h.tricks.map(x => x.win), leader: h.leader, turn: h.turn
    };
    const play = (p, card, covered) => {
      const i = s.hands[p].indexOf(card);
      if (i >= 0) s.hands[p].splice(i, 1);
      s.table.push({ p, card, covered: !!covered });
      if (s.table.length === n) {
        const j = judge(s.table, h);
        let next = j.win >= 0 ? j.tops[0].p : (V.tieLeader === 'leader' ? s.leader : j.tops[0].p);
        s.res.push(j.win);
        s.table = [];
        s.leader = next; s.turn = next;
      } else s.turn = (p + 1) % n;
    };
    if (first) play(first.p, first.card, first.covered);
    for (let guard = 0; guard < 20; guard++) {
      const r = handWinner(s.res);
      if (r !== null) return r;
      const p = s.turn;
      if (!s.hands[p].length) return -1;
      play(p, simPick(s, p, h, n), false);
    }
    return -1;
  }

  // wf: peso opcional de cada distribuição (leitura do adversário)
  function evaluate(m, p, info, N, rnd, wf) {
    rnd = rnd || Math.random;
    let w = 0, l = 0, t = 0, tot = 0;
    const my = team(p);
    for (let i = 0; i < N; i++) {
      const world = sampleWorld(m, p, info, rnd);
      const k = wf ? wf(world) : 1;
      const r = simulate(m, world);
      tot += k;
      if (r === my) w += k; else if (r === -1) t += k; else l += k;
    }
    return { w: w / tot, l: l / tot, t: t / tot };
  }

  // Quem pede truco costuma ter jogo: pesa mais as distribuições em que o pedinte está forte
  function cardValue(c, h) {
    if (isManilha(c, h)) return 1;
    return { '3': 0.7, '2': 0.45, A: 0.25 }[c[0]] || 0.05;
  }
  function askerWeight(m, asker, k) {
    const h = m.hand, at = team(asker);
    const won = h.tricks.filter(x => x.win === at).length * 0.8;
    return world => {
      let s = won;
      for (let q = 0; q < m.n; q++) if (team(q) === at) for (const c of world[q]) s += cardValue(c, h);
      return Math.pow(0.2 + s, k);
    };
  }

  function candidates(m, p) {
    const o = options(m, p), h = m.hand;
    const c = o.play.map(card => ({ card, covered: false }));
    if (o.cover && o.play.length > 1) {
      const low = o.play.slice().sort((a, b) => power(a, h) - power(b, h))[0];
      c.push({ card: low, covered: true });
    }
    return c;
  }

  function evaluatePlays(m, p, info, N, rnd) {
    rnd = rnd || Math.random;
    const cands = candidates(m, p).map(c => ({ ...c, w: 0, l: 0, t: 0 }));
    const my = team(p);
    for (let i = 0; i < N; i++) {
      const world = sampleWorld(m, p, info, rnd);
      for (const c of cands) {
        const r = simulate(m, world, { p, card: c.card, covered: c.covered });
        if (r === my) c.w++; else if (r === -1) c.t++; else c.l++;
      }
    }
    for (const c of cands) { c.w /= N; c.l /= N; c.t /= N; }
    const h = m.hand;
    cands.sort((a, b) => (b.w - b.l) - (a.w - a.l) || (b.covered - a.covered) || (power(a.card, h) - power(b.card, h)));
    return cands;
  }

  /* ---------- decisões dos bots ---------- */
  function heuristicPlay(m, p, D, rnd) {
    const h = m.hand, hand = h.hands[p], my = team(p);
    if (rnd() < D.random) return { type: 'play', card: hand[Math.floor(rnd() * hand.length)] };
    const sorted = hand.slice().sort((a, b) => power(a, h) - power(b, h));
    const s = { hands: [], table: h.table, res: h.tricks.map(x => x.win) };
    s.hands[p] = hand;
    const card = simPick(s, p, h, m.n);
    let covered = false;
    if (h.trick > 0 && card === sorted[0] && hand.length > 1 && h.table.length && rnd() < D.cover) {
      const j = judge(h.table, h);
      // cobre quando a carta não ganha nada ou quando a dupla já está ganhando
      if (power(card, h) < j.best || (j.win === my && power(card, h) < 6)) covered = true;
    }
    return { type: 'play', card, covered };
  }

  function decide(m, p, diff, ctx, rnd) {
    rnd = rnd || Math.random;
    ctx = ctx || {};
    const h = m.hand, a = actor(m), D = DIFF[diff], V = VARIANTS[m.v], my = team(p);
    if (h.special === 'ferro' && a.kind === 'play') {
      return { type: 'play', card: h.hands[p][Math.floor(rnd() * h.hands[p].length)] };
    }
    if (a.kind === 'special') {
      const e = evaluate(m, p, infoFor(m, p), D.n, rnd);
      const opp = m.score[1 - my];
      let thr = opp + V.specialPlay >= V.target ? 0.5 : 0.4;
      if (diff === 'iniciante') thr = 0.32;
      return { type: 'special', play: e.w >= thr };
    }
    if (a.kind === 'respond') {
      const pd = h.pending, cur = h.value, nv = pd.value;
      const wf = diff === 'iniciante' ? null : askerWeight(m, pd.caller, diff === 'avancado' ? 1.5 : 0.8);
      const e = evaluate(m, p, infoFor(m, p), D.n, rnd, wf);
      const edge = e.w - e.l;
      const opp = m.score[1 - my];
      let thr = -cur / nv + D.caution;
      if (diff !== 'iniciante') {
        if (opp + cur >= V.target) thr = -2;
        else if (opp + nv >= V.target) thr = Math.max(thr, 0);
      }
      if (canRaise(m, p) && e.w >= D.raiseThr) return { type: 'raise' };
      if (diff === 'avancado' && canRaise(m, p) && e.w >= 0.55 && rnd() < 0.12) return { type: 'raise' };
      let ok = edge > thr;
      if (diff === 'iniciante' && rnd() < 0.15) ok = !ok;
      return { type: ok ? 'accept' : 'run' };
    }
    // vez de jogar: pedir truco?
    if (canRaise(m, p)) {
      const e = evaluate(m, p, infoFor(m, p), Math.max(40, D.n >> 1), rnd);
      const strong = e.w >= D.askThr;
      const slow = diff === 'avancado' && e.w > 0.9 && h.trick === 0 && rnd() < 0.35; // segura pra pegar o adversário depois
      if (strong && !slow) return { type: 'raise' };
      if (D.bluff > 0 && e.w < 0.45 && h.step === 0) {
        const wonFirst = h.tricks.length > 0 && h.tricks[0].win === my;
        const fold = ctx.humanFold != null ? Math.max(0, ctx.humanFold - 0.35) * 0.6 : 0;
        const chance = D.bluff * (wonFirst ? 1.6 : 0.6) + (diff === 'avancado' ? fold : 0);
        if (rnd() < chance) return { type: 'raise', bluff: true };
      }
    }
    if (diff === 'avancado') {
      const ev = evaluatePlays(m, p, infoFor(m, p), D.n, rnd);
      return { type: 'play', card: ev[0].card, covered: ev[0].covered };
    }
    return heuristicPlay(m, p, D, rnd);
  }

  /* ---------- treinador ---------- */
  const pct = x => Math.round(x * 100) + '%';
  function nm(c, h) {
    let s = short(c);
    if (isManilha(c, h)) s += h.variant === 'paulista' && c[1] === 'p' ? ' (zap)' : (h.variant === 'mineiro' ? ' (' + T.MINEIRO_NAMES[c] + ')' : ' (manilha)');
    return s;
  }
  function label(c, h) { return c.covered ? nm(c.card, h) + ' coberta' : nm(c.card, h); }

  function explainPlay(m, p, ev) {
    const h = m.hand, my = team(p), best = ev[0], hand = h.hands[p];
    const sorted = hand.slice().sort((a, b) => power(a, h) - power(b, h));
    const tbl = h.table;
    const cover = h.trick > 0;
    let why = '';
    if (h.trick === 1 && h.tricks[0].win === -1) {
      why = 'A primeira rodada empatou: quem ganhar esta leva a mão. Não adianta guardar, vá com a mais forte.';
    } else if (!tbl.length) {
      if (h.trick === 0) {
        why = best.card === sorted[sorted.length - 1]
          ? 'Você abre a mão. Abrir forte obriga o adversário a gastar carta boa se quiser a primeira.'
          : 'Você abre a mão. Uma carta média ainda briga pela primeira e guarda a mais forte pro fim.';
      } else {
        const won = h.tricks.filter(x => x.win === my).length;
        why = won ? 'Você já tem uma rodada. Mais uma (ou um empate) e a mão é sua.' : 'Você precisa ganhar esta rodada pra continuar vivo na mão.';
      }
    } else {
      const j = judge(tbl, h), top = j.tops[0].card;
      const left = m.n - tbl.length - 1;
      const oppLeft = [...Array(left)].map((_, i) => (p + 1 + i) % m.n).filter(q => team(q) !== my).length;
      const beaters = sorted.filter(c => power(c, h) > j.best);
      if (j.win === my) {
        why = oppLeft === 0
          ? `Sua dupla já ganha a rodada com ${nm(top, h)}. Descarte a mais fraca${cover ? ', de preferência coberta' : ''}.`
          : `Seu parceiro está ganhando com ${nm(top, h)}, mas ainda falta adversário jogar.`;
      } else if (!beaters.length) {
        why = `Nenhuma carta sua ganha de ${nm(top, h)}. Entregue a mais fraca${cover ? ' e cubra, pra não mostrar o que sobrou' : ''}.`;
      } else if (best.card === beaters[0] && !best.covered) {
        why = `${nm(best.card, h)} é a carta mais barata que ganha de ${nm(top, h)}. As mais fortes ficam guardadas.`;
      } else if (beaters.includes(best.card)) {
        why = `Aqui vale matar com ${nm(best.card, h)}: a simulação mostra que garantir esta rodada pesa mais.`;
      } else {
        why = `Dá pra ganhar de ${nm(top, h)}, mas compensa mais guardar suas cartas boas pras próximas rodadas.`;
      }
    }
    if (best.w <= 0.01) why = 'Essa mão já está perdida. ' + (cover ? 'Entregue a mais fraca coberta, pra não mostrar nada ao adversário.' : 'Entregue a mais fraca.');
    else if (best.w >= 0.99) why = 'A mão já está garantida. ' + why;
    return why;
  }

  function coach(m, p, N, rnd) {
    N = N || 400;
    rnd = rnd || Math.random;
    const h = m.hand, a = actor(m), V = VARIANTS[m.v], my = team(p);
    if (!a || h.special === 'ferro') return null;
    const info = infoFor(m, p);
    if (a.kind === 'special') {
      const e = evaluate(m, p, info, N, rnd);
      const opp = m.score[1 - my];
      const thr = opp + V.specialPlay >= V.target ? 0.5 : 0.4;
      const play = e.w >= thr;
      let txt = `Com as cartas da dupla, vocês ganham a mão em ${pct(e.w)} das simulações. Jogar: se ganhar, a partida é sua; se perder, o adversário leva ${V.specialPlay}. Correr: ele leva ${V.specialRun}.`;
      if (opp + V.specialRun >= V.special && opp < V.special) txt += ` Se correr agora, o adversário chega a ${opp + V.specialRun} e vem a mão de ferro, que é quase cara ou coroa.`;
      else if (opp + V.specialPlay >= V.target) txt += ' Perder aqui entrega a partida, então só jogue com mais de 50% de chance.';
      return { kind: 'special', best: play ? 'play' : 'run', w: e.w, text: txt + (play ? ' Recomendo jogar.' : ' Recomendo correr.') };
    }
    if (a.kind === 'respond') {
      const pd = h.pending, cur = h.value, nv = pd.value;
      const e = evaluate(m, p, info, N, rnd, askerWeight(m, pd.caller, 1.2));
      const edge = e.w - e.l;
      const opp = m.score[1 - my];
      let thr = -cur / nv;
      let note = '';
      if (opp + cur >= V.target) { thr = -2; note = ' Correr agora entrega a partida, então aceite.'; }
      else if (opp + nv >= V.target) { thr = Math.max(thr, 0); note = ' Atenção: perder essa aposta entrega a partida.'; }
      const need = (nv - cur) / (2 * nv);
      let best = edge > thr ? 'accept' : 'run';
      if (canRaise(m, p) && e.w >= 0.8) best = 'raise';
      const txt = `Correr entrega ${cur} ${cur === 1 ? 'ponto' : 'pontos'}; aceitar e perder custa ${nv}. A conta fecha se você ganhar mais de ${pct(need)} das vezes. Sua chance estimada, já contando que quem pede costuma ter jogo: ${pct(e.w)}${e.t > 0.05 ? ` (e ${pct(e.t)} de empate)` : ''}.${note}`;
      const rec = { accept: ' Recomendo aceitar.', run: ' Recomendo correr.', raise: ' Mão forte: dá pra aumentar.' }[best];
      return { kind: 'respond', best, w: e.w, l: e.l, text: txt + rec };
    }
    // vez de jogar
    const ev = evaluatePlays(m, p, info, N, rnd);
    const out = { kind: 'play', options: ev, best: ev[0], head: `Sugestão: ${label(ev[0], h)}. Chance de levar a mão: ${pct(ev[0].w)}.`, text: explainPlay(m, p, ev) };
    if (canRaise(m, p)) {
      const e = evaluate(m, p, info, Math.round(N / 2), rnd);
      out.raiseW = e.w;
      if (e.w >= 0.9) out.raise = `Mão praticamente ganha (${pct(e.w)}): peça ${V.calls[h.step]} antes de jogar.`;
      else if (e.w >= 0.66) out.raise = `Sua chance de ganhar a mão é ${pct(e.w)}: boa hora pra pedir ${V.calls[h.step]}.`;
    }
    return out;
  }

  T.AI = { DIFF, SIGNALS, signalFor, dealSignals, humanSignal, infoFor, sampleWorld, simulate, evaluate, evaluatePlays, decide, coach, nm, label };
})(typeof window !== 'undefined' ? window : globalThis);
