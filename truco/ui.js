/* Truco: interface (mesa, aulas e regras). */
{
  const T = window.Truco, AI = T.AI, C = window.TrucoContent;
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* sem armazenamento */ } }
  };
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const pct = x => Math.round(x * 100) + '%';
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const pts = n => n + (n === 1 ? ' ponto' : ' pontos');
  const ord = n => (n + 1) + 'ª';

  const DEFAULTS = { variant: 'paulista', mode: '2x2', diff: 'iniciante', coach: 'narrar', speed: 'normal' };
  const DIFF_LABEL = { iniciante: 'iniciantes', intermediario: 'intermediários', avancado: 'avançados' };
  const COACH_LABEL = { narrar: 'Narrador', dicas: 'Dicas', revisao: 'Revisão no fim', off: 'Desligado' };
  const VIEWS = ['mesa', 'iniciante', 'intermediario', 'avancado', 'regras'];

  const S = {
    settings: Object.assign({}, DEFAULTS, store.get('truco.settings', {})),
    match: null, log: [], review: [],
    stats: Object.assign({ partidas: 0, vitorias: 0, faced: 0, ran: 0 }, store.get('truco.stats', {})),
    progress: Object.assign({ done: {} }, store.get('truco.progress', {}))
  };
  const ui = { busy: null, showTrick: null, bubbles: {}, faces: {}, cover: false, advice: null, lastPlay: null, modal: null, counter: false, logOpen: false, lesson: {}, view: 'mesa' };

  /* ---------- personagens ---------- */
  const CH = {
    voce: { nome: 'Você', skin: '#e3b07a', hair: '#3a2618', look: 'curto' },
    tiao: { nome: 'Tião', skin: '#b97a45', hair: '#24170f', look: 'bone', bigode: 1 },
    lurdes: { nome: 'Dona Lurdes', curto: 'Lurdes', skin: '#f0c99a', hair: '#b9b3ab', look: 'coque', oculos: 1 },
    chico: { nome: 'Chico', skin: '#7a4a26', hair: '#15100c', look: 'careca', barba: 1 }
  };
  const charOf = p => {
    const m = S.match;
    if (!m || m.n === 2) return p === 0 ? CH.voce : CH.chico;
    return [CH.voce, CH.lurdes, CH.tiao, CH.chico][p];
  };
  const nome = p => charOf(p).nome;
  const curto = p => charOf(p).curto || charOf(p).nome;
  const posOf = p => S.match.n === 2 ? (p === 0 ? 'bottom' : 'top') : ['bottom', 'right', 'top', 'left'][p];

  function face(ch, ex) {
    const k = '#2a1a10', sw = 'stroke="' + k + '" stroke-width="2.2" fill="none" stroke-linecap="round"';
    let back = '', front = '', extra = '';
    if (ch.look === 'coque') back = `<circle cx="32" cy="8" r="7" fill="${ch.hair}"/><path d="M11 32 Q10 9 32 9 Q54 9 53 32 Q50 19 32 18 Q14 19 11 32Z" fill="${ch.hair}"/>`;
    if (ch.look === 'curto') front = `<path d="M12 29 Q11 8 32 8 Q53 8 52 29 Q47 16 32 16 Q19 16 12 29Z" fill="${ch.hair}"/>`;
    if (ch.look === 'bone') front = `<path d="M12 24 Q13 7 32 7 Q51 7 52 24Z" fill="#c8372d"/><path d="M38 21 Q56 19 61 25 L42 26Z" fill="#9e281f"/><rect x="12" y="22" width="40" height="4" rx="2" fill="#9e281f"/>`;
    if (ch.look === 'careca') front = `<path d="M12 31 Q11 22 15 18 L17 31Z M52 31 Q53 22 49 18 L47 31Z" fill="${ch.hair}"/>`;
    const head = `<ellipse cx="12.5" cy="35" rx="3.6" ry="5" fill="${ch.skin}"/><ellipse cx="51.5" cy="35" rx="3.6" ry="5" fill="${ch.skin}"/><ellipse cx="32" cy="34" rx="20" ry="22" fill="${ch.skin}"/>`;
    const cheeks = ex === 'dois' ? `<circle cx="19" cy="42" r="6.5" fill="${ch.skin}" stroke="${k}" stroke-opacity=".3"/><circle cx="45" cy="42" r="6.5" fill="${ch.skin}" stroke="${k}" stroke-opacity=".3"/>` : '';
    if (ch.barba) extra += `<path d="M13 36 Q14 57 32 58 Q50 57 51 36 Q47 51 32 52 Q17 51 13 36Z" fill="${ch.hair}"/>`;
    if (ch.bigode) extra += `<path d="M22 41 Q32 35 42 41 Q32 44 22 41Z" fill="${ch.hair}"/>`;
    if (ch.oculos) extra += `<circle cx="24" cy="31" r="6.2" ${sw.replace('2.2', '1.6')}/><circle cx="40" cy="31" r="6.2" ${sw.replace('2.2', '1.6')}/><path d="M30 31 h4" ${sw.replace('2.2', '1.6')}/>`;
    let eyes;
    if (ex === 'nada') eyes = `<path d="M20 31 q4 3 8 0 M36 31 q4 3 8 0" ${sw}/>`;
    else if (ex === 'zap') eyes = `<circle cx="24" cy="31" r="2.8" fill="${k}"/><path d="M36 31 q4 3 8 0" ${sw}/>`;
    else eyes = `<circle cx="24" cy="31" r="2.8" fill="${k}"/><circle cx="40" cy="31" r="2.8" fill="${k}"/>`;
    const brows = ex === 'copas' ? `<path d="M19 22 q5 -5 10 0 M35 22 q5 -5 10 0" ${sw}/>` : `<path d="M19 24.5 h10 M35 24.5 h10" ${sw}/>`;
    let mouth;
    if (ex === 'espadas') mouth = `<path d="M26 47 q8 1 13 -6" ${sw}/>`;
    else if (ex === 'ouros') mouth = `<path d="M25 44 q7 5 14 0" ${sw}/><ellipse cx="33" cy="48" rx="3.6" ry="3" fill="#d9475a"/>`;
    else if (ex === 'tres') mouth = `<path d="M25 45.5 h14" ${sw}/><rect x="28.5" y="42.6" width="7" height="3.4" rx="1" fill="#fff" stroke="${k}" stroke-width="1"/>`;
    else if (ex === 'dois') mouth = `<circle cx="32" cy="46" r="2.4" fill="${k}"/>`;
    else if (ex === 'fala') mouth = `<ellipse cx="32" cy="46" rx="5" ry="4.2" fill="#5a1d14"/>`;
    else mouth = `<path d="M25 44 q7 5 14 0" ${sw}/>`;
    return `<svg viewBox="0 0 64 64" aria-hidden="true">${back}${head}${cheeks}${front}${extra}${eyes}${brows}${mouth}</svg>`;
  }

  /* ---------- cartas ---------- */
  const PIPS = {
    '2': [[50, 18], [50, 82]], '3': [[50, 16], [50, 50], [50, 84]],
    '4': [[28, 18], [72, 18], [28, 82], [72, 82]], '5': [[28, 18], [72, 18], [50, 50], [28, 82], [72, 82]],
    '6': [[28, 16], [72, 16], [28, 50], [72, 50], [28, 84], [72, 84]],
    '7': [[28, 16], [72, 16], [50, 33], [28, 50], [72, 50], [28, 84], [72, 84]]
  };
  function faceArt(r, red) {
    const c = red ? '#c8102e' : '#1c1c1c', g = '#e2a400';
    const hat = r === 'K'
      ? `<path d="M13 16 L15 7 L18.5 12 L21 5 L23.5 12 L27 7 L29 16Z" fill="${g}" stroke="#6b4a00" stroke-width=".8"/>`
      : r === 'Q'
        ? `<path d="M12 19 Q10 34 14 41 L16 22Z M30 19 Q32 34 28 41 L26 22Z" fill="${c}" opacity=".85"/><path d="M14 16 Q21 7 28 16" fill="none" stroke="${g}" stroke-width="2.2"/><circle cx="21" cy="9" r="2" fill="${g}"/>`
        : `<path d="M12 16 Q21 5 30 16Z" fill="${c}"/><path d="M28 12 Q37 2 33 15" fill="none" stroke="${g}" stroke-width="1.6"/>`;
    const beard = r === 'K' ? '<path d="M16.5 25.5 q4.5 7 9 0 q-4.5 3 -9 0Z" fill="#7d5a3a"/>' : '';
    return `<svg viewBox="0 0 42 54" aria-hidden="true"><rect x="2" y="2" width="38" height="50" rx="3" fill="none" stroke="${c}" opacity=".45"/><path d="M6 52 Q8 33 21 31 Q34 33 36 52Z" fill="${c}"/><path d="M15 34 L21 44 L27 34" fill="${g}"/><circle cx="21" cy="22" r="7.5" fill="#f3d3b1" stroke="${c}" stroke-width=".8"/>${hat}<circle cx="18.5" cy="21.5" r=".9" fill="#222"/><circle cx="23.5" cy="21.5" r=".9" fill="#222"/><path d="M18.5 25.5 q2.5 1.6 5 0" stroke="#7a3b2a" stroke-width=".8" fill="none"/>${beard}</svg>`;
  }
  function cardHTML(c, o) {
    o = o || {};
    if (o.back || !c) return `<span class="card back ${o.cls || ''}" aria-label="carta virada"></span>`;
    const r = c[0], s = c[1], red = s === 'c' || s === 'o', sym = T.SUIT_SYM[s];
    let mid;
    if ('QJK'.includes(r)) mid = `<span class="art">${faceArt(r, red)}</span>`;
    else if (r === 'A') mid = `<span class="pips"><i class="pa" style="left:50%;top:50%">${sym}</i></span>`;
    else mid = `<span class="pips">${PIPS[r].map(([x, y]) => `<i style="left:${x}%;top:${y}%"${y > 55 ? ' class="f"' : ''}>${sym}</i>`).join('')}</span>`;
    const nmTxt = o.h ? T.cardName(c, o.h) : (T.RANK_NAME[r] + ' de ' + T.SUIT_NAME[s]);
    return `<span class="card ${red ? 'red' : ''} ${o.man ? 'man' : ''} ${o.cls || ''}" role="img" aria-label="${esc(nmTxt)}"><span class="ix">${r}<i>${sym}</i></span>${mid}<span class="ix b">${r}<i>${sym}</i></span>${o.man ? '<b class="mtag">M</b>' : ''}</span>`;
  }
  const chip = c => `<span class="cchip ${c[1] === 'c' || c[1] === 'o' ? 'red' : ''}">${c[0]}${T.SUIT_SYM[c[1]]}</span>`;
  const RANK_LABEL = { Q: 'dama (Q)', J: 'valete (J)', K: 'rei (K)', A: 'ás' };
  const rankLabel = r => RANK_LABEL[r] || r;
  const MAN_TXT = { Q: 'as damas', J: 'os valetes', K: 'os reis', A: 'os ases' };
  const manTxt = r => MAN_TXT[r] || 'os ' + r;

  function tally(n, color) {
    n = Math.max(0, Math.min(12, n));
    let d = '';
    for (let i = 0; i < n; i++) {
      const g = Math.floor(i / 5), j = i % 5, gx = g * 30 + 3;
      d += j < 4 ? `M${gx + j * 5} 5 l${(i % 3) - 1} 21 ` : `M${gx - 3} 22 L${gx + 20} 8 `;
    }
    const w = Math.max(1, Math.ceil(Math.max(n, 1) / 5)) * 30;
    return `<svg class="tally" viewBox="0 0 ${w} 30" style="width:${w * 0.8}px" aria-hidden="true"><path d="${d}" stroke="${color}" stroke-width="2.6" stroke-linecap="round" fill="none"/></svg>`;
  }

  /* ---------- registro ---------- */
  function log(k, t) { S.log.push({ k, t }); if (S.log.length > 150) S.log.splice(0, S.log.length - 150); }
  function narr(t) { if (S.settings.coach === 'narrar') log('narr', t); }
  function bubble(p, text, big) {
    ui.bubbles[p] = { text, big: !!big, until: Date.now() + 1700 };
    setTimeout(render, 1760);
  }
  function showFace(p, ex, ms) {
    ui.faces[p] = { ex, until: Date.now() + (ms || 1900) };
    setTimeout(render, (ms || 1900) + 60);
  }
  const delay = () => ({ calma: 1300, normal: 850, rapida: 420 }[S.settings.speed] || 850);
  const trickPause = () => ({ calma: 2300, normal: 1500, rapida: 850 }[S.settings.speed] || 1500);

  /* ---------- explicações ---------- */
  function trickReason(cards, h) {
    const j = T.judge(cards, h);
    if (j.win === -1) {
      if (j.best === -1) return 'Todas as cartas cobertas: empate.';
      const r = j.tops[0].card[0];
      return `Empate: ${rankLabel(r)} contra ${rankLabel(r)}. Fora das manilhas, o naipe não conta.`;
    }
    const top = j.tops[0].card;
    const others = cards.filter(x => !x.covered && T.team(x.p) !== j.win).map(x => x.card).sort((a, b) => T.power(b, h) - T.power(a, h));
    const second = others[0];
    let why;
    if (!second) why = 'o outro lado só jogou carta coberta.';
    else if (T.isManilha(top, h) && T.isManilha(second, h)) why = 'entre manilhas vale o naipe: paus, copas, espadas, ouros.';
    else if (T.isManilha(top, h)) why = 'manilha ganha de qualquer carta comum.';
    else why = `na ordem, ${rankLabel(top[0])} é mais forte que ${rankLabel(second[0])}.`;
    return `${nome(j.tops[0].p)} ganhou com ${AI.nm(top, h)}: ${why}`;
  }
  function seqRule(seq) {
    if (seq.length === 3 && seq.every(x => x === -1)) return 'As três rodadas empataram, então ninguém marca.';
    if (seq[0] === -1 && seq[1] === -1) return 'As duas primeiras empataram e a terceira decidiu.';
    if (seq[0] === -1) return 'A primeira empatou, então a segunda decidiu.';
    if (seq.includes(-1)) return 'Teve empate depois da primeira, então vale quem ganhou a primeira.';
    return 'Quem ganha duas rodadas leva a mão.';
  }
  function handStory(m, h, r) {
    const V = T.VARIANTS[m.v], who = t => t === 0 ? 'vocês' : 'eles';
    if (r.reason === 'run') {
      const last = h.raises[h.raises.length - 1];
      const call = last ? V.calls[V.ladder.indexOf(last.value) - 1] : 'Truco';
      const runner = h.ranBy != null ? nome(h.ranBy) : cap(who(1 - r.win));
      return `${runner} correu do ${call}. Quem pediu leva o valor de antes do pedido: ${pts(r.pts)}.`;
    }
    if (r.reason === 'specialRun') return `${cap(who(1 - r.win))} correram da ${V.specialName}: ${who(r.win)} levam ${pts(r.pts)}.`;
    const seq = h.tricks.map(t => t.win);
    const nm = x => x === -1 ? 'empate' : x === 0 ? 'nós' : 'eles';
    let s = seq.map((x, i) => `${ord(i)}: ${nm(x)}`).join(', ') + '. ' + seqRule(seq);
    if (h.special === 'ferro') s += ' Na mão de ferro, quem ganha leva a partida.';
    else if (h.special === 'onze') s += ` A ${V.specialName} valia ${V.specialPlay}.`;
    else if (h.step > 0) s += ` A mão valia ${h.value} por causa do ${V.calls[h.step - 1]}.`;
    return s;
  }

  /* ---------- fluxo do jogo ---------- */
  function newGame(set) {
    S.settings = Object.assign({}, S.settings, set || {});
    clearTimeout(ui.busy); ui.busy = null; ui.showTrick = null; ui.advice = null; ui.cover = false;
    closeModal();
    const m = T.newMatch({ variant: S.settings.variant, mode: S.settings.mode });
    m.dealer = Math.floor(Math.random() * m.n);
    S.match = m; S.log = []; S.review = [];
    T.startHand(m);
    log('sys', `Nova partida: truco ${T.VARIANTS[m.v].nome}, ${m.n === 2 ? 'mano a mano' : 'em dupla'}, adversários ${DIFF_LABEL[S.settings.diff]}.`);
    narr('O narrador vai explicar cada lance aqui. Quer estudar antes? Abra a aba Iniciante.');
    beginHand();
  }

  function beginHand() {
    const m = S.match, h = m.hand, V = T.VARIANTS[m.v];
    ui.advice = null; ui.cover = false; S.review = [];
    log('sys', `Mão ${m.handNo + 1}. ${nome(h.dealer)} deu as cartas (é o pé) e ${h.mao === 0 ? 'você abre' : nome(h.mao) + ' abre'}.`);
    if (V.vira) {
      log('sys', `Vira: ${T.short(h.vira)}. Manilhas: ${manTxt(h.manRank)}.`);
      narr(`A vira é ${rankLabel(h.vira[0])}, então a manilha é o posto seguinte: ${manTxt(h.manRank)}. A mais forte é a de paus (o zap).`);
    } else narr('No mineiro as manilhas são fixas: zap (4♣), sete copas (7♥), espadilha (A♠) e pica-fumo (7♦).');
    if (h.special === 'ferro') {
      log('bet', 'Mão de ferro! Ninguém olha as cartas e quem ganhar leva a partida.');
      narr('Escolha uma carta às cegas. Aqui é pura sorte.');
    } else if (h.special === 'onze') {
      log('bet', `${cap(V.specialName)}: ${h.specialTeam === 0 ? 'vocês decidem' : 'eles decidem'} se jogam valendo ${V.specialPlay} ou correm.`);
    }
    if (S.settings.coach === 'narrar' && h.special !== 'ferro') {
      const mine = h.hands[0].filter(c => T.isManilha(c, h));
      narr(mine.length ? `Você tem ${mine.length === 1 ? 'uma manilha' : mine.length + ' manilhas'} (marcadas com M): ${mine.map(c => T.short(c)).join(', ')}.` : 'Você não tem manilha nesta mão.');
    }
    const ev = AI.dealSignals(m, S.settings.diff);
    for (const e of ev) {
      const sg = AI.SIGNALS[e.type];
      if (e.t === 'partnerSignal') {
        showFace(2, e.type, 2300);
        log('sinal', `${nome(2)} fez sinal: ${sg.gesto}. Quer dizer ${sg.carta}.`);
      } else if (e.t === 'caught') {
        showFace(e.from, e.type, 1500);
        log('sinal', `Você pegou ${nome(e.from)} fazendo sinal pro parceiro: ${sg.gesto} (${sg.carta}).${S.settings.diff === 'avancado' ? ' Cuidado, pode ser sinal falso.' : ''}`);
      }
    }
    if (m.n === 4 && h.special !== 'ferro' && S.settings.coach === 'narrar' && m.handNo === 0) narr('Use o botão Sinal pra avisar o Tião do que você tem. Mas cuidado: o adversário pode ver.');
    save();
  }

  function fold() { return S.stats.faced >= 5 ? S.stats.ran / S.stats.faced : null; }

  function decisionKey() {
    const m = S.match, h = m.hand;
    return `${m.handNo}-${h.trick}-${h.table.length}-${h.pending ? h.pending.type + h.pending.value : ''}`;
  }

  function step() {
    if (!S.match) return;
    render();
    if (ui.view !== 'mesa' || ui.busy || ui.modal) return;
    const m = S.match, h = m.hand;
    if (h.over) { openSummary(); return; }
    const a = T.actor(m);
    const human = a.kind === 'play' ? a.p === 0 : a.team === 0;
    if (human) { onHumanTurn(a); return; }
    const first = h.trick === 0 && h.table.length === 0 && !h.pending;
    ui.busy = setTimeout(() => {
      ui.busy = null;
      if (ui.view !== 'mesa' || S.match !== m) return;
      const diff = T.team(a.p) === 0 ? 'avancado' : S.settings.diff;
      let d;
      try { d = AI.decide(m, a.p, diff, { humanFold: fold() }); } catch (err) { console.error(err); return; }
      doAct(a.p, d);
    }, delay() * (first ? 1.5 : 1));
    render();
  }

  function onHumanTurn(a) {
    const h = S.match.hand;
    if (a.kind === 'respond') return openRespond();
    if (a.kind === 'special') return openSpecial();
    if (S.settings.coach === 'narrar' && h.special !== 'ferro') showAdvice();
  }

  function showAdvice() {
    const key = decisionKey();
    if (ui.advice && ui.advice.key === key) return;
    setTimeout(() => {
      if (!S.match || S.match.hand.over || decisionKey() !== key) return;
      const adv = AI.coach(S.match, 0, 400);
      if (!adv) return;
      adv.key = key;
      ui.advice = adv;
      const box = document.querySelector('#modal .adv');
      if (box && adv.kind !== 'play') box.innerHTML = `<b>Treinador</b> ${esc(adv.text)}`;
      render();
    }, 40);
  }

  function reviewDecision(a) {
    const m = S.match, h = m.hand, V = T.VARIANTS[m.v];
    if (S.settings.coach === 'off' || h.special === 'ferro') return;
    const adv = AI.coach(m, 0, 300);
    if (!adv) return;
    let txt = '';
    if (adv.kind === 'play') {
      if (a.type === 'play') {
        const ch = adv.options.find(o => o.card === a.card && o.covered === !!a.covered) || adv.options.find(o => o.card === a.card);
        const b = adv.best;
        if (ch && (b.w - b.l) - (ch.w - ch.l) > 0.12) txt = `${ord(h.trick)} rodada: você jogou ${AI.label(ch, h)}, que levava a mão em ${pct(ch.w)} das simulações. ${AI.label(b, h)} levava em ${pct(b.w)}.`;
        else if (adv.raiseW >= 0.93 && h.step === 0 && h.trick >= 1) txt = `${ord(h.trick)} rodada: com ${pct(adv.raiseW)} de chance de levar a mão, dava pra pedir ${V.calls[0]}.`;
      } else if (a.type === 'raise' && adv.raiseW != null && adv.raiseW < 0.4) {
        txt = `Você pediu ${V.calls[h.step]} com ${pct(adv.raiseW)} de chance de ganhar a mão. Isso é blefe: às vezes funciona, mas custa caro se virar hábito.`;
      }
    } else if (adv.kind === 'respond') {
      const verb = { accept: 'aceitar', run: 'correr', raise: 'aumentar' };
      const same = a.type === adv.best || (a.type === 'accept' && adv.best === 'raise') || (a.type === 'raise' && adv.best === 'accept' && adv.w > 0.6);
      if (!same) txt = `No ${V.calls[h.pending.step - 1]}: você escolheu ${verb[a.type]}, o treinador recomendava ${verb[adv.best]}. ${adv.text}`;
    } else if (adv.kind === 'special') {
      if ((a.play ? 'play' : 'run') !== adv.best) txt = `${cap(V.specialName)}: ${adv.text}`;
    }
    if (txt) S.review.push(txt);
  }

  function doAct(p, a) {
    const m = S.match, h = m.hand;
    const wasRespond = !!(h.pending && h.pending.type === 'raise' && T.team(p) === h.pending.to);
    if (p === 0) reviewDecision(a);
    let ev;
    try { ev = T.act(m, p, a); } catch (err) { console.warn(err); step(); return; }
    if (p === 0 && wasRespond) { S.stats.faced++; if (a.type === 'run') S.stats.ran++; }
    if (p === 0) ui.advice = null;
    handle(ev);
    save();
    step();
  }

  function partnerHint() {
    const m = S.match;
    let e;
    try { e = AI.evaluate(m, 2, AI.infoFor(m, 2), 80); } catch (err) { return; }
    const t = e.w >= 0.6 ? 'Tô bem!' : e.w >= 0.4 ? 'Tô mais ou menos.' : 'Tô fraco.';
    ui.partnerSay = t;
    setTimeout(() => bubble(2, t), 500);
    log('talk', `${nome(2)}: "${t}"`);
  }

  function handle(ev) {
    const m = S.match, h = m.hand, V = T.VARIANTS[m.v];
    let pause = 0;
    for (const e of ev) {
      if (e.t === 'play') {
        ui.lastPlay = m.handNo + ':' + e.card;
        if (e.covered) { log('play', `${nome(e.p)} jogou uma carta coberta.`); narr('Carta coberta não vale nada: perde pra qualquer carta aberta.'); }
        else log('play', `${nome(e.p)} jogou ${AI.nm(e.card, h)}.`);
      } else if (e.t === 'raise') {
        bubble(e.p, e.call + '!', true);
        log('bet', `${nome(e.p)} pediu ${e.call}! Se aceitarem, a mão vale ${e.value}.`);
        narr(`Quem responde pode aceitar (vale ${e.value}), correr (o outro lado leva ${e.prev}) ou aumentar.`);
        ui.partnerSay = null;
        if (T.team(e.p) === 1 && m.n === 4) partnerHint();
      } else if (e.t === 'accept') {
        bubble(e.p, e.p === 0 ? 'Cai!' : pick(['Cai!', 'Vem!', 'Joga!']));
        log('bet', `${nome(e.p)} aceitou. A mão vale ${e.value}.`);
      } else if (e.t === 'run') {
        h.ranBy = e.p;
        bubble(e.p, 'Corro.');
        log('bet', `${nome(e.p)} correu.`);
        pause = Math.max(pause, 1200);
      } else if (e.t === 'specialPlay') {
        bubble(e.p, 'Vamos jogar!');
        log('bet', `${e.team === 0 ? 'Vocês' : 'Eles'} vão jogar a ${V.specialName}, valendo ${V.specialPlay}.`);
      } else if (e.t === 'specialRun') {
        bubble(e.p, 'Corremos.');
        log('bet', `${e.team === 0 ? 'Vocês correram' : 'Eles correram'} da ${V.specialName}.`);
        pause = Math.max(pause, 1200);
      } else if (e.t === 'trick') {
        ui.showTrick = { cards: e.cards };
        log('trick', `${ord(e.n)} rodada: ${trickReason(e.cards, h)}`);
        pause = Math.max(pause, trickPause());
      } else if (e.t === 'handEnd') {
        const r = h.result;
        log('hand', r.win === -1 ? 'Mão empatada: ninguém marca.' : `${r.win === 0 ? 'Vocês levaram' : 'Eles levaram'} ${pts(r.pts)}. Placar: ${m.score[0]} x ${m.score[1]}.`);
      } else if (e.t === 'matchEnd') {
        if (!m.counted) { m.counted = true; S.stats.partidas++; if (e.win === 0) S.stats.vitorias++; }
      }
    }
    if (pause) {
      clearTimeout(ui.busy);
      ui.busy = setTimeout(() => { ui.busy = null; ui.showTrick = null; step(); }, pause);
    }
  }

  /* ---------- desenho da mesa ---------- */
  function render() {
    if (!S.match || ui.view !== 'mesa') return;
    renderBar(); renderTable(); renderHand(); renderActions(); renderTip();
    if (ui.flown) { ui.lastPlay = null; ui.flown = false; }
  }

  function renderBar() {
    const m = S.match, h = m.hand, V = T.VARIANTS[m.v];
    const pips = [0, 1, 2].map(i => {
      const t = h.tricks[i];
      const c = !t ? '' : t.win === -1 ? 'emp' : t.win === 0 ? 'nos' : 'eles';
      const tt = !t ? 'ainda não jogada' : t.win === -1 ? 'empate' : t.win === 0 ? 'nossa' : 'deles';
      return `<i class="pip ${c}" title="${i + 1}ª rodada: ${tt}"></i>`;
    }).join('');
    const pend = h.pending && h.pending.type === 'raise' ? `<small>→ ${h.pending.value}?</small>` : '';
    $('placar').innerHTML =
      `<div class="lado nos"><span class="lbl">Nós</span>${tally(m.score[0], '#ffd54a')}<b>${m.score[0]}</b></div>` +
      `<div class="lado eles"><span class="lbl">Eles</span>${tally(m.score[1], '#ff9fb3')}<b>${m.score[1]}</b></div>` +
      `<div class="vale"><span class="lbl">Vale</span><b>${h.value}</b>${pend}</div>` +
      `<div class="rod"><span class="lbl">Rodadas</span><span class="pips3">${pips}</span></div>`;
    $('info').textContent = `Truco ${V.nome} · ${m.n === 2 ? 'mano a mano' : 'em dupla'} · adversários ${DIFF_LABEL[S.settings.diff]} · treinador: ${COACH_LABEL[S.settings.coach].toLowerCase()}`;
  }

  function seatHTML(p) {
    const m = S.match, h = m.hand, ch = charOf(p), now = Date.now();
    const a = !h.over ? T.actor(m) : null;
    const turn = a && !ui.showTrick && a.kind === 'play' && a.p === p;
    const fx = ui.faces[p], bb = ui.bubbles[p];
    const ex = fx && fx.until > now ? fx.ex : (bb && bb.until > now ? 'fala' : '');
    const bub = bb && bb.until > now ? `<span class="bubble ${bb.big ? 'big' : ''}">${esc(bb.text)}</span>` : '';
    const backs = p === 0 ? '' : `<span class="backs">${h.hands[p].map(() => '<i></i>').join('')}</span>`;
    const tags = (h.dealer === p ? '<em>pé</em>' : '') + (h.mao === p ? '<em>mão</em>' : '');
    return `<div class="seat s-${posOf(p)} t${T.team(p)} ${turn ? 'turn' : ''}"><span class="av">${face(ch, ex)}</span><span class="nm">${esc(ch.nome)}${tags}</span>${backs}${bub}</div>`;
  }

  function hl() { return S.settings.coach === 'narrar' || S.settings.coach === 'dicas'; }

  function renderTable() {
    const m = S.match, h = m.hand, V = T.VARIANTS[m.v];
    const cards = ui.showTrick ? ui.showTrick.cards : h.table;
    const res = ui.showTrick ? T.judge(ui.showTrick.cards, h) : null;
    let c = '';
    for (let p = 0; p < m.n; p++) {
      const x = cards.find(y => y.p === p);
      let inner = '';
      if (x) {
        let cls = 'tc';
        if (ui.lastPlay === m.handNo + ':' + x.card) { cls += ' fly-' + posOf(p); ui.flown = true; }
        if (res && res.win >= 0 && res.tops[0].p === p) cls += ' win';
        if (res && res.win === -1 && res.tops.some(t => t.p === p)) cls += ' tie';
        inner = x.covered ? cardHTML(null, { back: true, cls }) : cardHTML(x.card, { cls, h, man: hl() && T.isManilha(x.card, h) });
      }
      c += `<div class="slot slot-${posOf(p)}">${inner}</div>`;
    }
    if (V.vira) c += `<div class="vira"><span class="deck"></span>${cardHTML(h.vira, { cls: 'tc vc', h })}<span class="cap">manilha: ${h.manRank}</span></div>`;
    else c += `<div class="vira mineiro"><span class="cap">manilhas fixas</span><span class="fix">${T.manilhaCards(h).map(x => chip(x)).join('')}</span></div>`;
    if (res) {
      const lbl = res.win === -1 ? 'Empate' : res.win === 0 ? 'Nossa!' : 'Deles';
      c += `<div class="result r${res.win}">${lbl}</div>`;
    }
    if (h.special) c += `<div class="sp-tag">${h.special === 'ferro' ? 'Mão de ferro' : cap(V.specialName)}</div>`;
    let html = '';
    for (let p = 1; p < m.n; p++) html += seatHTML(p);
    html += `<div class="centro n${m.n}">${c}</div>` + seatHTML(0);
    const mesa = $('mesa');
    mesa.className = 'mesa n' + m.n;
    mesa.innerHTML = html;
  }

  function renderHand() {
    const m = S.match, h = m.hand, o = T.options(m, 0);
    const can = !ui.busy && !ui.modal && !ui.showTrick && o.play.length > 0;
    const ferro = h.special === 'ferro';
    const adv = ui.advice && ui.advice.kind === 'play' && ui.advice.key === decisionKey() ? ui.advice.best : null;
    $('mao').innerHTML = h.hands[0].map((c, i) => {
      const rec = adv && adv.card === c ? (adv.covered ? ' rec cov' : ' rec') : '';
      const label = ferro ? `Carta ${i + 1} (virada)` : T.cardName(c, h);
      return `<button class="hc${rec}" data-i="${i}" ${can ? '' : 'disabled'} aria-label="Jogar ${esc(label)}${ui.cover ? ' coberta' : ''}">${ferro ? cardHTML(null, { back: true }) : cardHTML(c, { h, man: hl() && T.isManilha(c, h) })}${rec ? `<span class="rtag">${adv.covered ? 'jogue coberta' : 'sugestão'}</span>` : ''}</button>`;
    }).join('') || `<p class="empty">${h.over ? 'Mão encerrada.' : 'Sem cartas na mão.'}</p>`;
    $('mao').classList.toggle('covering', ui.cover);
  }

  function renderActions() {
    const m = S.match, h = m.hand, V = T.VARIANTS[m.v], o = T.options(m, 0), a = !h.over ? T.actor(m) : null;
    const mine = !ui.busy && !ui.modal && !ui.showTrick && a && a.kind === 'play' && a.p === 0;
    const coach = S.settings.coach;
    const hot = ui.advice && ui.advice.key === decisionKey() && ui.advice.raise;
    const btn = (id, label, on, cls, extra) => `<button id="${id}" class="${cls || ''}" ${on ? '' : 'disabled'} ${extra || ''}>${label}</button>`;
    let html = btn('b-truco', (V.calls[h.step] || 'Doze') + '!', mine && o.raise, 'truco' + (hot ? ' hot' : ''));
    html += btn('b-cober', 'Coberta', mine && o.cover, 'tog', `aria-pressed="${ui.cover}"`);
    if (m.n === 4) html += btn('b-sinal', 'Sinal', !h.over && h.special !== 'ferro' && h.hands[0].length > 0 && !ui.modal, '');
    html += btn('b-cont', 'Contador', true, 'tog only-d', `aria-pressed="${ui.counter}"`);
    html += btn('b-mais', 'Mais', true, 'only-m', 'aria-haspopup="dialog"');
    $('acoes').innerHTML = html;
  }

  function counterHTML() {
    const h = S.match.hand;
    const seen = new Set(h.played), mine = new Set(h.hands[0]);
    const st = c => mine.has(c) ? 'sua' : seen.has(c) ? 'saiu' : (h.vira === c ? 'vira' : 'viva');
    const comm = r => T.makeDeck().filter(c => c[0] === r && !T.isManilha(c, h) && c !== h.vira);
    const cnt = r => { const all = comm(r); return `${all.filter(c => seen.has(c)).length} de ${all.length}`; };
    return `<div class="counter"><b>Contador</b><div class="mc">${T.manilhaCards(h).map(c => `<span class="ct ${st(c)}">${chip(c)}<small>${st(c)}</small></span>`).join('')}</div><p>3 que já saíram: ${cnt('3')}. 2 que já saíram: ${cnt('2')}.</p></div>`;
  }

  function renderTip() {
    let html = '';
    if (ui.counter) html += counterHTML();
    const adv = ui.advice && ui.advice.key === decisionKey() && ui.advice.kind === 'play' ? ui.advice : null;
    if (adv) html += `<div class="advice"><b>${esc(adv.head)}</b>${adv.raise ? `<p class="hot">${esc(adv.raise)}</p>` : ''}<p class="why">${esc(adv.text)}</p></div>`;
    else {
      const m = S.match, h = m.hand, a = !h.over ? T.actor(m) : null;
      const mine = !ui.busy && !ui.modal && !ui.showTrick && a && a.kind === 'play' && a.p === 0;
      const canTip = mine && (S.settings.coach === 'dicas' || S.settings.coach === 'narrar') && h.special !== 'ferro';
      const last = S.log[S.log.length - 1];
      html += `<div class="tip-row"><p class="last k-${last ? last.k : 'sys'}">${last ? esc(last.t) : ''}</p>${canTip ? '<button id="b-dica" class="ghost sm">Dica</button>' : ''}</div>`;
    }
    $('tip').innerHTML = html;
    $('log').innerHTML = S.log.slice(-80).reverse().map(l => `<li class="k-${l.k}">${esc(l.t)}</li>`).join('');
    $('coach').classList.toggle('open', ui.logOpen);
  }

  /* ---------- janelas ---------- */
  function openModal(name, html) {
    ui.modal = name;
    const md = $('modal');
    md.innerHTML = `<div class="sheet" role="dialog" aria-modal="true">${html}</div>`;
    md.hidden = false;
    const f = md.querySelector('button:not([disabled])');
    if (f) f.focus({ preventScroll: true });
    render();
  }
  function closeModal() {
    ui.modal = null;
    const md = $('modal');
    if (md) { md.hidden = true; md.innerHTML = ''; }
  }

  function advSlot(kind) {
    const c = S.settings.coach;
    if (c === 'narrar') { showAdvice(); return '<div class="adv">Treinador calculando…</div>'; }
    if (c === 'dicas') return '<div class="adv"><button class="link" data-a="tip">Ver dica do treinador</button></div>';
    return '';
  }

  function openRespond() {
    const m = S.match, h = m.hand, V = T.VARIANTS[m.v], pd = h.pending, o = T.options(m, 0);
    const nextCall = V.calls[pd.step], nextV = V.ladder[pd.step + 1];
    const noRaise = !o.raise && pd.step < V.ladder.length - 1 && m.score[0] + pd.value >= V.target
      ? '<p class="small">Vocês não podem aumentar: com esse valor a partida já seria de vocês.</p>' : '';
    const say = m.n === 4 && ui.partnerSay ? `<p class="say"><span class="av sm">${face(CH.tiao, 'fala')}</span>${esc(nome(2))}: "${esc(ui.partnerSay)}"</p>` : '';
    openModal('respond', `<h2 class="shout">${esc(nome(pd.caller))} pediu ${esc(V.calls[pd.step - 1])}!</h2>
      <p>Se vocês aceitarem, a mão vale <b>${pd.value}</b>. Se correrem, eles levam <b>${h.value}</b>.</p>
      ${say}
      <div class="mini-hand">${h.hands[0].map(c => cardHTML(c, { cls: 'mid', h, man: hl() && T.isManilha(c, h) })).join('')}</div>
      <div class="row-btn"><button data-a="accept" class="ok">Aceitar</button>${o.raise ? `<button data-a="raise" class="truco">${esc(nextCall)}! (vale ${nextV})</button>` : ''}<button data-a="run" class="ghost">Correr</button></div>
      ${noRaise}${advSlot('respond')}`);
  }

  function openSpecial() {
    const m = S.match, h = m.hand, V = T.VARIANTS[m.v];
    const mate = m.n === 4 ? `<p class="small">Cartas do ${esc(nome(2))}:</p><div class="mini-hand">${h.hands[2].map(c => cardHTML(c, { cls: 'mid', h, man: hl() && T.isManilha(c, h) })).join('')}</div>` : '';
    openModal('special', `<h2 class="shout">${cap(V.specialName)}!</h2>
      <p>Vocês têm ${m.score[0]} pontos. ${m.n === 4 ? 'Olhem as cartas da dupla e decidam' : 'Olhe suas cartas e decida'}: jogando, a mão vale <b>${V.specialPlay}</b> e quem ganhar ${m.score[0] + V.specialPlay >= V.target ? 'dos dois lados pode fechar' : 'marca'}. Correndo, eles levam <b>${V.specialRun}</b>. Nesta mão ninguém pede truco.</p>
      <p class="small">Suas cartas:</p><div class="mini-hand">${h.hands[0].map(c => cardHTML(c, { cls: 'mid', h, man: hl() && T.isManilha(c, h) })).join('')}</div>${mate}
      <div class="row-btn"><button data-a="sp-play" class="ok">Jogar (vale ${V.specialPlay})</button><button data-a="sp-run" class="ghost">Correr (eles levam ${V.specialRun})</button></div>
      ${advSlot('special')}`);
  }

  function openSignal() {
    const keys = Object.keys(AI.SIGNALS);
    openModal('sinal', `<h2>Sinal pro ${esc(nome(2))}</h2>
      <p class="small">Escolha o que quer mostrar. O Tião entende, mas os adversários podem ver.</p>
      <div class="sig-grid">${keys.map(k => `<button data-sig="${k}" class="sig"><span class="av">${face(CH.voce, k)}</span><b>${AI.SIGNALS[k].nome}</b><small>${AI.SIGNALS[k].gesto}</small></button>`).join('')}</div>
      <div class="row-btn"><button data-a="close" class="ghost">Cancelar</button></div>`);
  }

  function openMais() {
    openModal('mais', `<h2>Partida</h2><p class="small">${esc($('info').textContent)}</p>
      <div class="row-btn col">
        <button data-a="m-cont" class="ghost">${ui.counter ? 'Esconder' : 'Mostrar'} o contador de cartas</button>
        <button data-a="m-log" class="ghost">${ui.logOpen ? 'Esconder' : 'Mostrar'} o histórico</button>
        <button data-a="setup" class="ok">Nova partida</button>
        <button data-a="close" class="ghost">Fechar</button>
      </div>`);
  }

  function openSummary() {
    if (ui.modal) return;
    const m = S.match, h = m.hand, r = h.result;
    if (!r) return;
    const title = r.win === -1 ? 'Empate: ninguém marca' : `${r.win === 0 ? 'Vocês levaram' : 'Eles levaram'} ${pts(r.pts)}`;
    const tricks = h.tricks.map((t, i) => `<li><span class="rn">${ord(i)}</span><span class="cs">${t.cards.map(x => `<span class="pc">${x.covered ? cardHTML(null, { back: true, cls: 'mini' }) : cardHTML(x.card, { cls: 'mini', h })}<small>${esc(curto(x.p))}</small></span>`).join('')}</span><b class="${t.win === -1 ? 'emp' : t.win === 0 ? 'nos' : 'eles'}">${t.win === -1 ? 'empate' : t.win === 0 ? 'nós' : 'eles'}</b></li>`).join('');
    let rev = '';
    if (S.settings.coach !== 'off' && h.special !== 'ferro') {
      rev = S.review.length
        ? `<div class="review"><b>Lances pra revisar</b><ul>${S.review.map(t => `<li>${esc(t)}</li>`).join('')}</ul></div>`
        : '<div class="review ok"><b>Treinador</b><p>Nenhum lance ruim nesta mão.</p></div>';
    }
    let head = '', btns;
    if (m.over) {
      const w = m.winner === 0;
      head = `<div class="final ${w ? 'w' : 'l'}"><h2>${w ? 'Vocês venceram!' : 'Eles venceram.'}</h2><p class="big">${m.score[0]} x ${m.score[1]}</p><p class="small">Seu histórico: ${S.stats.vitorias} vitórias em ${S.stats.partidas} partidas.</p></div>`;
      btns = '<button data-a="again" class="ok">Jogar de novo</button><button data-a="setup" class="ghost">Mudar configuração</button>';
    } else btns = '<button data-a="next" class="ok">Próxima mão</button>';
    openModal('summary', `${head}<h3 class="${r.win === 0 ? 'nos' : r.win === 1 ? 'eles' : ''}">${title}</h3><p>${esc(handStory(m, h, r))}</p>${tricks ? `<ol class="tricks">${tricks}</ol>` : ''}${rev}<div class="row-btn">${btns}</div>`);
  }

  function openSetup() {
    const s = S.settings;
    const seg = (name, opts) => `<div class="seg" role="radiogroup" aria-label="${name}">${opts.map(([v, l]) => `<label><input type="radio" name="${name}" id="${name}-${v}" value="${v}" ${s[name] === v ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div>`;
    openModal('setup', `<h2>Nova partida</h2>
      <p class="small">Seu histórico: ${S.stats.vitorias} vitórias em ${S.stats.partidas} partidas.</p>
      <form id="f-setup">
      <h4>Variante</h4>${seg('variant', [['paulista', 'Paulista (com vira)'], ['mineiro', 'Mineiro (manilha fixa)']])}
      <h4>Mesa</h4>${seg('mode', [['2x2', 'Em dupla'], ['1x1', 'Mano a mano']])}
      <h4>Adversários</h4>${seg('diff', [['iniciante', 'Iniciante'], ['intermediario', 'Intermediário'], ['avancado', 'Avançado']])}
      <h4>Treinador</h4>${seg('coach', [['narrar', 'Narrador'], ['dicas', 'Dicas'], ['revisao', 'Revisão no fim'], ['off', 'Desligado']])}
      <p class="small">Narrador explica cada lance e sugere jogadas. Dicas: só quando você pedir. Revisão: comenta seus erros no fim da mão.</p>
      <h4>Velocidade</h4>${seg('speed', [['calma', 'Calma'], ['normal', 'Normal'], ['rapida', 'Rápida']])}
      <div class="row-btn"><button type="submit" class="ok">Começar</button><button type="button" data-a="close" class="ghost">Cancelar</button></div>
      </form>`);
  }

  /* ---------- eventos da mesa ---------- */
  function bindMesa() {
    $('mao').addEventListener('click', e => {
      const b = e.target.closest('button.hc');
      if (!b || b.disabled) return;
      const card = S.match.hand.hands[0][+b.dataset.i];
      if (!card) return;
      const covered = ui.cover;
      ui.cover = false;
      doAct(0, { type: 'play', card, covered });
    });
    $('acoes').addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b || b.disabled) return;
      if (b.id === 'b-truco') doAct(0, { type: 'raise' });
      else if (b.id === 'b-cober') { ui.cover = !ui.cover; render(); }
      else if (b.id === 'b-sinal') openSignal();
      else if (b.id === 'b-cont') { ui.counter = !ui.counter; render(); }
      else if (b.id === 'b-mais') openMais();
    });
    $('tip').addEventListener('click', e => {
      if (e.target.closest('#b-dica')) { e.target.closest('#b-dica').textContent = 'Calculando…'; showAdvice(); return; }
      ui.logOpen = !ui.logOpen; render();
    });
    $('b-nova').addEventListener('click', openSetup);
    $('modal').addEventListener('click', e => {
      const sg = e.target.closest('[data-sig]');
      if (sg) {
        const type = sg.dataset.sig;
        const ev = AI.humanSignal(S.match, type, S.settings.diff);
        closeModal();
        showFace(0, type, 1700);
        log('sinal', `Você fez sinal pro ${nome(2)}: ${AI.SIGNALS[type].gesto} (${AI.SIGNALS[type].carta}).`);
        for (const x of ev) log('sinal', `Parece que ${nome(x.by)} viu seu sinal.`);
        save(); step();
        return;
      }
      const b = e.target.closest('[data-a]');
      if (!b) return;
      const a = b.dataset.a;
      if (a === 'tip') { b.textContent = 'Calculando…'; showAdvice(); return; }
      if (a === 'close') { closeModal(); step(); return; }
      if (a === 'next') { closeModal(); T.nextHand(S.match); beginHand(); step(); return; }
      if (a === 'again') { newGame(); step(); return; }
      if (a === 'setup') { closeModal(); openSetup(); return; }
      if (a === 'm-cont') { ui.counter = !ui.counter; closeModal(); step(); return; }
      if (a === 'm-log') { ui.logOpen = !ui.logOpen; closeModal(); step(); return; }
      const map = { accept: { type: 'accept' }, run: { type: 'run' }, raise: { type: 'raise' }, 'sp-play': { type: 'special', play: true }, 'sp-run': { type: 'special', play: false } };
      if (map[a]) { closeModal(); doAct(0, map[a]); }
    });
    $('modal').addEventListener('submit', e => {
      e.preventDefault();
      const f = e.target, v = n => (f.querySelector(`input[name=${n}]:checked`) || {}).value;
      newGame({ variant: v('variant'), mode: v('mode'), diff: v('diff'), coach: v('coach'), speed: v('speed') });
      step();
    });
    document.addEventListener('keydown', e => {
      if (ui.view !== 'mesa' || e.target.closest('input,textarea') || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Escape' && ui.modal === 'sinal') { closeModal(); step(); return; }
      if (ui.modal) return;
      if ('123'.includes(e.key) && e.key) {
        const b = document.querySelector(`#mao button.hc[data-i="${+e.key - 1}"]`);
        if (b && !b.disabled) b.click();
      } else if (e.key === 't' || e.key === 'T') { const b = $('b-truco'); if (b && !b.disabled) b.click(); }
      else if (e.key === 'c' || e.key === 'C') { const b = $('b-cober'); if (b && !b.disabled) b.click(); }
    });
  }

  /* ---------- aulas ---------- */
  function fmt(s) { return s.replace(/\[\[(\w\w)\]\]/g, (_, c) => chip(c)); }

  function renderLevel(level) {
    const L = C.levels[level], el = $('v-' + level);
    const items = [...L.licoes, ...L.exercicios];
    const cur = ui.lesson[level] || items[0].id;
    const done = S.progress.done;
    const n = items.filter(i => done[i.id]).length;
    const idx = items.findIndex(i => i.id === cur);
    const it = items[idx];
    const menu = items.map((i, k) => `<li><button data-l="${i.id}" class="${i.id === cur ? 'on' : ''}" aria-current="${i.id === cur}">${done[i.id] ? '✓ ' : ''}${esc(i.t)}</button></li>`).join('');
    let body;
    if (it.body) body = it.body.map(b => typeof b === 'string' ? `<p>${fmt(b)}</p>` : b.list ? `<ul>${b.list.map(x => `<li>${fmt(x)}</li>`).join('')}</ul>` : b.tip ? `<p class="tipbox">${fmt(b.tip)}</p>` : b.w ? `<div class="widget" data-w="${b.w}"></div>` : '').join('');
    else body = `<div class="widget" data-w="${it.w}"></div>`;
    const prev = items[idx - 1], next = items[idx + 1];
    el.innerHTML = `<div class="lv-head"><div class="wrap"><div><h1>${esc(L.titulo)}</h1><p>${esc(L.intro)}</p></div>
      <div class="lv-prog"><div class="pbar"><i style="width:${Math.round(n / items.length * 100)}%"></i></div><span>${n} de ${items.length} concluídas</span>
      <button class="ok" data-practice="${level}">Praticar na mesa</button><small>${esc(L.praticaTxt)}</small></div></div></div>
      <div class="lv-body wrap"><nav class="chalk" aria-label="Aulas"><b>Aulas</b><ol>${menu}</ol></nav>
      <article class="paper"><p class="crumb">${idx + 1} de ${items.length}</p><h2>${esc(it.t)}</h2>${body}
      <div class="row-btn nav-l">${prev ? `<button class="ghost" data-l="${prev.id}">← ${esc(prev.t)}</button>` : '<span></span>'}${next ? `<button class="ok" data-l="${next.id}" data-done="${it.id}">${esc(next.t)} →</button>` : `<button class="ok" data-done="${it.id}" data-practice="${level}">Concluir e praticar</button>`}</div>
      </article></div>`;
    el.querySelectorAll('.widget').forEach(w => (WIDGETS[w.dataset.w] || (() => {}))(w, level));
  }

  function markDone(id) {
    if (!S.progress.done[id]) { S.progress.done[id] = 1; store.set('truco.progress', S.progress); }
  }

  function bindLearn() {
    for (const level of ['iniciante', 'intermediario', 'avancado']) {
      $('v-' + level).addEventListener('click', e => {
        const b = e.target.closest('button');
        if (!b) return;
        if (b.dataset.done) markDone(b.dataset.done);
        if (b.dataset.practice) {
          const L = C.levels[b.dataset.practice];
          newGame(L.pratica);
          location.hash = '#mesa';
          return;
        }
        if (b.dataset.l) {
          ui.lesson[level] = b.dataset.l;
          renderLevel(level);
          const art = $('v-' + level).querySelector('article');
          if (art && art.getBoundingClientRect().top < 0) art.scrollIntoView({ block: 'start' });
        }
      });
    }
  }

  /* ---------- widgets das aulas ---------- */
  const shuffle = a => T.shuffle(a.slice());
  const comb = (n, k) => { if (k < 0 || k > n) return 0; let r = 1; for (let i = 1; i <= k; i++) r = r * (n - k + i) / i; return r; };

  const WIDGETS = {
    ordem(el) {
      const suits = ['o', 'e', 'c', 'p'];
      el.innerHTML = `<div class="scroll"><div class="ordem">${T.RANKS.map((r, i) => `<div class="o-it">${cardHTML(r + suits[i % 4], { cls: 'mid' })}<i style="height:${8 + i * 7}px"></i><small>${i === 0 ? 'mais fraca' : i === 9 ? 'mais forte' : ''}</small></div>`).join('')}</div></div>`;
    },
    vira(el) {
      let v = '5';
      const draw = () => {
        const mr = T.nextRank(v), h = { variant: 'paulista', manRank: mr };
        el.innerHTML = `<div class="vira-w"><div class="seg small" role="radiogroup" aria-label="Escolha a vira">${T.RANKS.map(r => `<button data-v="${r}" class="${r === v ? 'on' : ''}" aria-pressed="${r === v}">${r}</button>`).join('')}</div>
          <div class="vw-row"><div><small>Vira</small>${cardHTML(v + 'o', { cls: 'mid' })}</div><span class="arrow">→</span><div><small>Manilhas, da mais forte pra mais fraca</small><div class="mrow">${['p', 'c', 'e', 'o'].map(s => cardHTML(mr + s, { cls: 'mid', h, man: true })).join('')}</div></div></div>
          <p class="small">Vira ${esc(rankLabel(v))}: as manilhas são ${manTxt(mr)}.${v === '3' ? ' Depois do 3 a ordem volta pro 4.' : ''}</p></div>`;
      };
      el.addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (b) { v = b.dataset.v; draw(); } });
      draw();
    },
    naipes(el) {
      const h = { variant: 'paulista', manRank: '6' };
      const nm = ['zap (paus)', 'copas', 'espadas', 'ouros'];
      el.innerHTML = `<div class="naipes">${['6p', '6c', '6e', '6o'].map((c, i) => `<div>${cardHTML(c, { cls: 'mid', h, man: true })}<small>${i + 1}º ${nm[i]}</small></div>`).join('<span class="gt">&gt;</span>')}</div><p class="small">Exemplo com vira 5, manilhas 6.</p>`;
    },
    empates(el) {
      const rows = [[[-1, 0], 0, 'A primeira empatou: a segunda decide.'], [[0, -1], 0, 'Empatou depois: vale quem ganhou a primeira.'], [[0, 1, -1], 0, 'Uma pra cada e empate na terceira: vale a primeira.'], [[-1, -1, 1], 1, 'Duas empatadas: a terceira decide.'], [[-1, -1, -1], -1, 'Tudo empatado: ninguém marca.']];
      const pip = x => `<i class="pip ${x === -1 ? 'emp' : x === 0 ? 'nos' : 'eles'}">${x === -1 ? '=' : x === 0 ? 'N' : 'E'}</i>`;
      el.innerHTML = `<div class="emp-list">${rows.map(([s, r, t]) => `<div class="er"><span class="pips3 lg">${s.map(pip).join('')}</span><b class="${r === -1 ? 'emp' : r === 0 ? 'nos' : 'eles'}">${r === -1 ? 'ninguém' : r === 0 ? 'Nós' : 'Eles'}</b><span>${t}</span></div>`).join('')}</div><p class="small">N = nós ganhamos a rodada, E = eles, = é empate.</p>`;
    },
    escada(el) {
      const row = v => { const V = T.VARIANTS[v]; return `<div class="esc"><b>${V.nome}</b><span class="st">${V.ladder[0]}<small>normal</small></span>${V.calls.map((c, i) => `<span class="ar">→</span><span class="st">${V.ladder[i + 1]}<small>${c}</small></span>`).join('')}</div>`; };
      el.innerHTML = `<div class="scroll">${row('paulista')}${row('mineiro')}</div><p class="small">Correu? Quem pediu leva o valor da casa anterior.</p>`;
    },
    sinais(el) {
      el.innerHTML = `<div class="sig-grid ro">${Object.entries(AI.SIGNALS).map(([k, s]) => `<div class="sig"><span class="av">${face(CH.tiao, k)}</span><b>${s.nome}</b><small>${s.gesto}: ${s.carta}</small></div>`).join('')}</div>`;
    },
    aceite(el) {
      const V = T.VARIANTS.paulista;
      el.innerHTML = `<div class="bars">${V.calls.map((c, i) => { const cur = V.ladder[i], nv = V.ladder[i + 1], need = (nv - cur) / (2 * nv); return `<div class="br"><span>${c} (${cur} → ${nv})</span><span class="track"><i style="width:${need * 200}%"></i></span><b>${pct(need)}</b></div>`; }).join('')}</div><p class="small">Chance mínima de ganhar a mão pra valer a pena aceitar (truco paulista, sem contar o placar).</p>`;
    },
    calc(el) {
      let mode = '2x2', mine = 0, gone = 0;
      const draw = () => {
        gone = Math.min(gone, 4 - mine);
        const U = 36 - gone, M = 4 - mine - gone;
        const p1 = 1 - comb(U - M, 3) / comb(U, 3);
        const pAny = mode === '2x2' ? 1 - comb(U - M, 6) / comb(U, 6) : p1;
        const bar = (l, v) => `<div class="br"><span>${l}</span><span class="track"><i style="width:${v * 100}%"></i></span><b>${pct(v)}</b></div>`;
        el.innerHTML = `<div class="calc"><div class="cl"><small>Mesa</small><div class="seg small">${[['2x2', 'Em dupla'], ['1x1', 'Mano a mano']].map(([v, l]) => `<button data-m="${v}" class="${mode === v ? 'on' : ''}" aria-pressed="${mode === v}">${l}</button>`).join('')}</div></div>
          <div class="cl"><small>Manilhas na sua mão</small><div class="seg small">${[0, 1, 2, 3].map(v => `<button data-k="${v}" class="${mine === v ? 'on' : ''}" aria-pressed="${mine === v}">${v}</button>`).join('')}</div></div>
          <div class="cl"><small>Manilhas que já saíram na mesa</small><div class="seg small">${[0, 1, 2, 3, 4].filter(v => v <= 4 - mine).map(v => `<button data-g="${v}" class="${gone === v ? 'on' : ''}" aria-pressed="${gone === v}">${v}</button>`).join('')}</div></div>
          <div class="bars">${bar('Um adversário tem pelo menos uma', p1)}${mode === '2x2' ? bar('Algum dos dois adversários tem', pAny) + bar('Seu parceiro tem pelo menos uma', p1) : ''}</div>
          <p class="small">Conta feita com as cartas que você não vê no começo da mão: ${U} cartas, ${M} manilhas entre elas, 3 cartas por jogador.</p></div>`;
      };
      el.addEventListener('click', e => {
        const b = e.target.closest('button');
        if (!b) return;
        if (b.dataset.m) mode = b.dataset.m;
        if (b.dataset.k) mine = +b.dataset.k;
        if (b.dataset.g) gone = +b.dataset.g;
        draw();
      });
      draw();
    },
    'quiz-manilha': (el) => quiz(el, 'qm', () => {
      const vira = pick(T.makeDeck()), r = T.nextRank(vira[0]);
      const set = new Set([r, vira[0], T.nextRank(r)]);
      while (set.size < 4) set.add(pick(T.RANKS));
      return {
        html: `<div class="qcards"><div><small>Vira</small>${cardHTML(vira, { cls: 'mid' })}</div></div><p>Qual é a manilha?</p>`,
        ops: shuffle([...set]).map(x => ({ l: cap(rankLabel(x)), ok: x === r })),
        why: `Vira ${rankLabel(vira[0])}, o posto seguinte é ${rankLabel(r)}${vira[0] === '3' ? ' (depois do 3 a ordem volta pro 4)' : ''}. As manilhas são ${manTxt(r)}.`
      };
    }),
    'quiz-rodada': (el) => quiz(el, 'qr', () => {
      const deck = shuffle(T.makeDeck());
      const vira = deck.pop(), h = { variant: 'paulista', manRank: T.nextRank(vira[0]) };
      let a = deck.pop(), b = deck.pop();
      const roll = Math.random();
      if (roll < 0.25) { const t = deck.find(c => !T.isManilha(c, h) && deck.some(d => d !== c && d[0] === c[0])); if (t) { a = t; b = deck.find(d => d !== t && d[0] === t[0]); } }
      else if (roll < 0.55) { const mc = deck.find(c => T.isManilha(c, h)); if (mc) a = mc; if (Math.random() < 0.4) { const m2 = deck.find(c => T.isManilha(c, h) && c !== a); if (m2) b = m2; } }
      if (Math.random() < 0.5) { const x = a; a = b; b = x; }
      const j = T.judge([{ p: 0, card: a }, { p: 1, card: b }], h);
      const tr = cap(trickReasonQuiz(j, a, b, h));
      return {
        html: `<div class="qcards"><div><small>Vira</small>${cardHTML(vira, { cls: 'mid' })}</div><div><small>Você</small>${cardHTML(a, { cls: 'mid' })}</div><div><small>Chico</small>${cardHTML(b, { cls: 'mid' })}</div></div><p>Quem ganha a rodada?</p>`,
        ops: [{ l: 'Você', ok: j.win === 0 }, { l: 'Chico', ok: j.win === 1 }, { l: 'Empate', ok: j.win === -1 }],
        why: `Manilhas: ${manTxt(h.manRank)}. ${tr}`
      };
    }),
    'quiz-mao': (el) => quiz(el, 'qh', () => {
      let seq, r;
      do {
        seq = [];
        do { const x = Math.random(); seq.push(x < 0.38 ? 0 : x < 0.76 ? 1 : -1); r = T.handWinner(seq); } while (r === null);
      } while (!seq.includes(-1) && Math.random() < 0.75);
      const nm = x => x === -1 ? 'empate' : x === 0 ? 'nós' : 'eles';
      return {
        html: `<div class="emp-list">${seq.map((x, i) => `<div class="er"><b>${ord(i)} rodada</b><span class="pips3 lg"><i class="pip ${x === -1 ? 'emp' : x === 0 ? 'nos' : 'eles'}">${x === -1 ? '=' : x === 0 ? 'N' : 'E'}</i></span><span>${nm(x)}</span></div>`).join('')}</div><p>Quem leva a mão?</p>`,
        ops: [{ l: 'Nós', ok: r === 0 }, { l: 'Eles', ok: r === 1 }, { l: 'Ninguém marca', ok: r === -1 }],
        why: seqRule(seq)
      };
    }),
    'puzzles-intermediario': (el) => puzzles(el, 'intermediario'),
    'puzzles-avancado': (el) => puzzles(el, 'avancado')
  };

  function trickReasonQuiz(j, a, b, h) {
    if (j.win === -1) return `${rankLabel(a[0])} contra ${rankLabel(b[0])}: mesmo posto e nenhum é manilha, então empata. Naipe só conta nas manilhas.`;
    const w = j.win === 0 ? a : b, l = j.win === 0 ? b : a;
    if (T.isManilha(w, h) && T.isManilha(l, h)) return `As duas são manilhas, então vale o naipe: ${T.SUIT_NAME[w[1]]} ganha de ${T.SUIT_NAME[l[1]]}.`;
    if (T.isManilha(w, h)) return `${T.short(w)} é manilha e ganha de qualquer carta comum.`;
    return `Na ordem, ${rankLabel(w[0])} é mais forte que ${rankLabel(l[0])}.`;
  }

  function quiz(el, id, gen) {
    const TOTAL = 8;
    let n = 0, ok = 0, q = null, ans = null;
    const next = () => { q = gen(); n++; ans = null; draw(); };
    const draw = () => {
      if (n > TOTAL) {
        if (ok >= 6) markDone(id);
        el.innerHTML = `<div class="quiz end"><p class="big">${ok} de ${TOTAL}</p><p>${ok >= 6 ? 'Mandou bem. Exercício concluído.' : 'Faltou pouco. Releia a lição e tente de novo (6 acertos concluem).'}</p><button class="ok" data-q="again">Fazer de novo</button></div>`;
        return;
      }
      el.innerHTML = `<div class="quiz"><div class="qhead"><b>Pergunta ${n} de ${TOTAL}</b><span>${ok} ${ok === 1 ? 'acerto' : 'acertos'}</span></div>${q.html}
        <div class="ops">${q.ops.map((o, i) => `<button data-i="${i}" class="op ${ans != null ? (o.ok ? 'right' : i === ans ? 'wrong' : '') : ''}" ${ans != null ? 'disabled' : ''}>${esc(o.l)}</button>`).join('')}</div>
        ${ans != null ? `<p class="fb ${q.ops[ans].ok ? 'good' : 'bad'}">${q.ops[ans].ok ? 'Certo! ' : 'Não. '}${esc(q.why)}</p><button class="ok" data-q="next">${n === TOTAL ? 'Ver resultado' : 'Próxima'}</button>` : ''}</div>`;
    };
    el.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.q === 'again') { n = 0; ok = 0; next(); return; }
      if (b.dataset.q === 'next') { if (n === TOTAL) { n++; draw(); } else next(); return; }
      if (b.dataset.i != null && ans == null) { ans = +b.dataset.i; if (q.ops[ans].ok) ok++; draw(); }
    });
    next();
  }

  function puzzles(el, level) {
    const list = C.puzzles[level];
    let i = 0, ans = null;
    const draw = () => {
      const p = list[i], h = { variant: 'paulista', manRank: T.nextRank(p.vira[0]) };
      const cc = (c, cls) => cardHTML(c, { cls: cls || 'mini', h, man: T.isManilha(c, h) });
      const who = (x, cls) => `<span class="pc">${cc(x.c, cls)}<small>${esc(x.who)}</small></span>`;
      const tabs = list.map((x, k) => `<button data-p="${k}" class="${k === i ? 'on' : ''}" aria-pressed="${k === i}">${S.progress.done[x.id] ? '✓ ' : ''}${k + 1}. ${esc(x.t)}</button>`).join('');
      const feedback = ans == null ? '' : `<div class="pz-fb">${p.ops.map((o, k) => `<p class="${o.ok === 1 ? 'good' : o.ok > 0 ? 'mid' : 'bad'} ${k === ans ? 'chosen' : ''}"><b>${esc(o.l)}${k === ans ? ' (sua escolha)' : ''}:</b> ${esc(o.why)}</p>`).join('')}${i < list.length - 1 ? '<button class="ok" data-p-next="1">Próximo desafio</button>' : ''}</div>`;
      el.innerHTML = `<div class="pz-tabs scroll">${tabs}</div>
        <div class="pz"><div class="pz-top"><h4>${esc(p.t)}</h4><span class="chipx">Placar ${p.placar[0]} x ${p.placar[1]}</span><span class="chipx">Vale ${p.vale}</span><span class="chipx">${p.mode === '1x1' ? 'Mano a mano' : 'Em dupla'}</span></div>
        <div class="pz-mesa"><div class="pz-t"><small>Vira</small><div>${cardHTML(p.vira, { cls: 'mini' })}</div></div>
        ${(p.antes || []).map((t, k) => `<div class="pz-t"><small>${ord(k)} rodada: ${esc(t.res)}</small><div>${t.cartas.map(x => who(x)).join('')}</div></div>`).join('')}
        ${p.mesa.length ? `<div class="pz-t now"><small>Na mesa agora</small><div>${p.mesa.map(x => who(x)).join('')}</div></div>` : ''}</div>
        <div class="pz-hand"><small>Sua mão</small><div>${p.mao.map(c => cc(c, 'mid')).join('')}</div></div>
        ${p.parceiro ? `<div class="pz-hand"><small>Mão do Tião</small><div>${p.parceiro.map(c => cc(c, 'mid')).join('')}</div></div>` : ''}
        <p class="q">${esc(p.q)}</p>
        <div class="ops">${p.ops.map((o, k) => `<button data-o="${k}" class="op ${ans != null ? (o.ok === 1 ? 'right' : k === ans ? 'wrong' : '') : ''}" ${ans != null ? 'disabled' : ''}>${esc(o.l)}</button>`).join('')}</div>${feedback}</div>`;
    };
    el.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.p != null) { i = +b.dataset.p; ans = null; draw(); }
      else if (b.dataset.pNext) { i = Math.min(list.length - 1, i + 1); ans = null; draw(); }
      else if (b.dataset.o != null && ans == null) {
        ans = +b.dataset.o;
        if (list[i].ops[ans].ok === 1) markDone(list[i].id);
        if (list.every(x => S.progress.done[x.id])) markDone(level === 'intermediario' ? 'pi' : 'pa');
        draw();
      }
    });
    draw();
  }

  /* ---------- navegação, gravação e início ---------- */
  function route() {
    const v = VIEWS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'mesa';
    ui.view = v;
    for (const x of VIEWS) $('v-' + x).hidden = x !== v;
    document.querySelectorAll('#nav a').forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + v));
    document.body.dataset.view = v;
    document.querySelector('main').scrollTop = 0;
    if (C.levels[v]) renderLevel(v);
    if (v === 'mesa') step();
    else { clearTimeout(ui.busy); ui.busy = null; ui.showTrick = null; closeModal(); }
  }

  function snapshot() { return { settings: S.settings, match: S.match, log: S.log.slice(-80), review: S.review }; }
  function save() {
    store.set('truco.game', snapshot());
    store.set('truco.settings', S.settings);
    store.set('truco.stats', S.stats);
  }

  function valid(d) {
    try {
      const m = d.match, h = m.hand;
      return m && h && Array.isArray(h.hands) && h.hands.length === m.n && T.VARIANTS[m.v] && Array.isArray(m.score) && Array.isArray(h.seen);
    } catch (e) { return false; }
  }

  function start(data) {
    const d = data && data.match ? data : store.get('truco.game', null);
    bindMesa(); bindLearn();
    if (d && valid(d)) {
      S.match = d.match; S.log = d.log || []; S.review = d.review || [];
      if (d.settings) S.settings = Object.assign({}, DEFAULTS, d.settings);
    } else newGame();
    addEventListener('hashchange', route);
    route();
  }

  if (window.claude && window.claude.hot) window.claude.hot.snapshot(snapshot);
  if (window.claude && window.claude.hot && window.claude.hot.ready) window.claude.hot.ready(start);
  else start((window.claude && window.claude.hot && window.claude.hot.data) || {});
}
