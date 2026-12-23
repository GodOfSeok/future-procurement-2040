import './negotiate.css';

// 홀로 협상실 · 임무 1 구매 — 눈치 흥정 (이슈 #95)
//  낙찰 업체와 계약 조건을 가격 → 납기 → 보증 순서로 하나씩 흥정한다.
//   1) 슬라이더(← →)로 우리 제안을 정하고 제안(Enter) — 조건마다 기회 4번
//   2) 업체 표정을 읽는다: 😊 여유(더 밀어도 됨) / 😓 빠듯(적정선!) / 😢 곤란(역제안) / 😠 화남(신뢰 하트 -1)
//   3) 괜찮으면 합의(Space) → 다음 조건
//  협상 기술 5개는 선택. 언제 쓸지는 알려 주지 않고 업체 말 속 단서로 알아채야 한다. 마지막 하나는 특혜 함정이다.
//   - 말끝을 흐리면("어쩔 수 없어요") 속사정이 있다 → 왜요? / 근거 제시는 자료 3개 중 속사정에 맞는 것을 골라야 통한다
//   - "~던데요?"처럼 들은 말은 허세, 계약 번호처럼 출처를 대면 진짜 → 자료 보여 주세요 / 화내면 → 잠깐 쉬어요
//  업체 성격 · 한계선 · 속사정은 판마다 랜덤. 이름 · 숫자는 모두 가상이다.

const TRIES = 4;
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const rnd = (a, b, s) => Math.round((a + Math.random() * (b - a)) / s) * s;
// 조사 '로/으로': 마지막 글자 받침 기준(받침 없음 · ㄹ받침 → 로)
const eun = (w) => { const c = w.charCodeAt(w.length - 1) - 0xac00; return c >= 0 && c <= 11171 && c % 28 ? '은' : '는'; };
const ro = (w) => { const c = w.charCodeAt(w.length - 1) - 0xac00; const b = c >= 0 && c <= 11171 ? c % 28 : 0; return b === 0 || b === 8 ? '로' : '으로'; };

const PERSONAS = [
  // claim: 첫 가격 제안 때 "다른 기관은 더 비싸게 샀다"고 말할 확률 · fake: 그 말이 허세일 확률
  { name: '고집쟁이 팀장', face: '🧔', big: 0.7, claim: 0.5, fake: 0.3, tip: '조금만 세게 밀어도 화를 내요' },
  { name: '급한 신입 대리', face: '🧑‍💼', big: 1.4, claim: 0.5, fake: 0.2, tip: '잘 참지만 빨리 끝내고 싶어 해요' },
  { name: '노련한 영업이사', face: '👩‍💼', big: 1, claim: 1, fake: 0.8, tip: '말솜씨가 좋아요. 다 믿으면 안 돼요' },
];

// low: 숫자가 낮을수록 우리에게 좋은 조건(가격 · 납기) / 높을수록 좋은 조건(보증)
//  limit: 업체가 버틸 수 있는 한계선(판마다 랜덤) · tol: 한계선에서 이만큼까지가 '빠듯함'(적정선) · big: 이보다 더 밀면 화남
const TERMS = [
  { k: '가격', j: '은', start: 6.4, min: 5.0, max: 6.6, step: 0.05, low: true, limit: () => rnd(5.7, 6.0, 0.05), tol: 0.15, big: 0.35, hint: 0.1,
    fmt: (v) => `${v.toFixed(2)}억`, why: [['부품값이 올랐어요', '부품 시세표'], ['운송비가 비싸졌어요', '운송비 내역서'], ['인건비가 올랐어요', '임금 통계']] },
  { k: '납기', j: '는', start: 10, min: 4, max: 12, step: 1, low: true, limit: () => rnd(6, 8, 1), tol: 1, big: 2.5, hint: 1,
    fmt: (v) => `${Math.round(v)}주`, why: [['공장 라인이 꽉 찼어요', '공장 생산 일정표'], ['부품이 해외에서 와요', '부품 수입 일정'], ['설치 기사가 모자라요', '설치 인력 현황']] },
  { k: '보증', j: '은', start: 1, min: 1, max: 5, step: 1, low: false, limit: () => rnd(2, 3, 1), tol: 0.5, big: 1.5, hint: 1,
    fmt: (v) => `${Math.round(v)}년`, why: [['수리 기사가 부족해요', '수리 인력 현황'], ['배터리 교체 비용이 커요', '배터리 교체 단가표'], ['부품 수명이 짧아요', '부품 수명 시험 기록']] },
];

const FACES = {
  calm: ['😐', ''], happy: ['😊', '여유 있음'], tight: ['😓', '빠듯함'], sad: ['😢', '곤란함'], angry: ['😠', '화남'], smug: ['😏', '자신만만'],
};

const SKILLS = [
  { k: 'why', n: '왜 이 조건이죠?', ic: '❓' },
  { k: 'proof', n: '근거 제시', ic: '📄' },
  { k: 'data', n: '자료 보여 주세요', ic: '🔍' },
  { k: 'rest', n: '잠깐 쉬어요', ic: '☕' },
  { k: 'trap', n: '다음에 또 맡길게요', ic: '🤝' },
];

// from: 들어온 임무 id(지금은 purchase만 이 게임), cases: 오늘의 사례(missioncases.js)
export function createNegotiateGame({ body, onComplete, cases = {} }) {
  let g = null;
  const item = cases.purchase?.item ?? '공기질 관리 시스템';

  function start() {
    stop();
    g = {
      phase: 'intro', persona: pick(PERSONAS), st: 0, hearts: 3, used: {}, angry: false, trap: false, okSkills: 0, proofWin: false,
      res: [], log: [], claimDone: false,
      // 조건마다 속사정이 있을 수도, 없을 수도 있다(최소 한 조건은 있음)
      terms: TERMS.map((t) => { const [reason, doc] = pick(t.why); return { ...t, lim: t.limit(), reason, doc, hasReason: Math.random() < 0.6 }; }),
    };
    if (!g.terms.some((t) => t.hasReason)) pick(g.terms).hasReason = true;
    render();
    window.addEventListener('keydown', onKey);
  }

  function stop() { window.removeEventListener('keydown', onKey); }

  const T = () => g.terms[g.st];
  // 한계선 기준으로 얼마나 밀었는지: 0 = 딱 한계선, + = 한계선 넘게 밀어붙임, - = 업체에 여유를 줌
  const push = (t, v) => (t.low ? t.lim - v : v - t.lim);

  function stage() {
    const t = T();
    Object.assign(g, { phase: 'play', tries: TRIES, val: t.start, face: 'calm', say: t.hasReason ? `${t.k}${t.j} ${t.fmt(t.start)}… 이건 저희도 어쩔 수 없어요.` : `${t.k}${t.j} ${t.fmt(t.start)}${ro(t.fmt(t.start))} 해 주세요.`, revealed: false, bluff: false, claim: false, picking: null, canDeal: false, dealVal: null, lastFace: null, hint: null });
    render();
  }

  function log(text, ok) { g.log.unshift([text, ok]); g.log = g.log.slice(0, 3); }

  // ---------- 화면 ----------
  function render() {
    const views = { intro, play, result };
    const top = g.phase === 'play' ? `<span class="ng-round">${'❤️'.repeat(g.hearts)}${'🤍'.repeat(3 - g.hearts)}</span>` : '';
    body.innerHTML = `<div class="ng"><div class="ng-top"><span class="ng-tag">홀로 협상실</span><b>${item} 계약 조건</b>${top}</div>${views[g.phase]()}</div>`;
  }

  function intro() {
    const p = g.persona;
    return `<div class="ng-partner"><span class="ng-face">${p.face}</span><div><b>낙찰 업체 ${p.name}(가상)</b><p>${p.tip}. 계약서에 들어갈 조건을 흥정해요.</p></div></div>
      <div class="ng-rounds">${g.terms.map((t, i) => `<div><b>${i + 1}. ${t.k}</b><span>업체 요구 <em>${t.fmt(t.start)}</em></span></div>`).join('')}</div>
      <div class="ng-how"><b>하는 법</b><p class="ng-how-keys"><kbd>←</kbd> <kbd>→</kbd> 제안 조절 → <kbd>Enter</kbd> 제안 → 표정 보고 <kbd>Space</kbd> 합의</p>
        <span>😓 빠듯해 보일 때가 적정선이에요. 너무 밀면 😠 화내요. 협상 기술은 업체 말 속 단서를 보고 알맞을 때 쓰세요(안 써도 돼요).</span></div>
      <div class="ng-actions"><button class="ng-btn go" data-ng="go">협상 시작 <kbd>Enter</kbd></button></div>`;
  }

  function play() {
    const t = T(), [face, mood] = FACES[g.face];
    const steps = g.terms.map((x, i) => `<span class="ng-step ${i === g.st ? 'on' : i < g.st ? 'done' : ''}">${i < g.st ? '✔ ' : ''}${x.k}</span>`).join('<span class="ng-arrow">▶</span>');
    return `<div class="ng-steps">${steps}</div>
      <div class="ng-ask"><div class="ng-mood"><span class="ng-face">${face}</span><small>${mood}</small></div><p>"${g.say}"</p></div>
      <div class="ng-slide"><span>우리 제안</span><input id="ng-sl" type="range" min="${t.min}" max="${t.max}" step="${t.step}" value="${g.val}"><b id="ng-v">${t.fmt(g.val)}</b></div>
      ${g.hint ? `<p class="ng-hint ng-tip">💡 적정선 ${g.hint}</p>` : ''}
      <div class="ng-actions center">
        <button class="ng-btn" data-ng="prop" ${g.tries ? '' : 'disabled'}>제안하기 (${g.tries}) <kbd>Enter</kbd></button>
        <button class="ng-btn go" data-ng="deal" ${g.canDeal ? '' : 'disabled'}>🤝 ${g.canDeal ? `${t.fmt(g.dealVal)}${ro(t.fmt(g.dealVal))} 합의` : '합의'} <kbd>Space</kbd></button>
      </div>
      ${g.picking ? `<p class="ng-hint">📄 어떤 자료를 내밀까요? 업체 속사정에 맞아야 통해요</p>
      <div class="ng-skills">${g.picking.map((d, i) => `<button class="ng-skill" data-doc="${i}">📄 ${d} <kbd>${i + 1}</kbd></button>`).join('')}<button class="ng-skill" data-doc="x">취소 <kbd>Esc</kbd></button></div>`
    : `<div class="ng-skills">${SKILLS.map((s, i) => `<button class="ng-skill ${g.used[s.k] ? 'used' : ''}" data-sk="${s.k}">${s.ic} ${s.n} <kbd>${i + 1}</kbd></button>`).join('')}</div>`}
      <div class="ng-log">${g.log.map(([text, ok]) => `<p class="${ok ? 'ok' : 'no'}">${ok ? '⭕' : '❌'} ${text}</p>`).join('')}</div>`;
  }

  function result() {
    const r = g.result;
    const rows = g.res.map((x) => `<div><span>${x.t.k}</span><b>${x.t.fmt(x.v)}</b><em class="${x.sc >= 24 ? 'good' : 'soft'}">업체 한계 ${x.t.fmt(x.t.lim)}</em><strong>${x.sc}</strong></div>`).join('');
    const titles = [['근거 협상가', g.proofWin], ['타이밍의 달인', g.okSkills >= 3], ['침착한 협상가', !g.angry && !r.broke], ['공정한 공무원', !g.trap && !r.broke]];
    return `${r.broke ? '<div class="ng-res break"><span class="ng-big">😠</span><div><b>협상 결렬!</b><p>신뢰가 다 떨어져 업체가 자리를 떴어요.</p></div></div>' : `<div class="ng-table">${rows}</div>`}
      ${g.trap ? '<p class="ng-hint ng-bad">🚨 "다음에 또 맡길게요"는 특혜 약속 — 감사 지적 -30</p>' : ''}
      <div class="ng-res ${r.total >= 80 ? 'good' : r.total >= 55 ? 'soft' : 'greedy'}"><span class="ng-big">${r.total >= 80 ? '😊' : r.total >= 55 ? '😐' : '😵'}</span><div><b>6개월 뒤</b><p>${r.after}</p></div></div>
      <div class="ng-final">총점 <b>${r.total}</b> / 100</div>
      <div class="ng-titles">${titles.map(([n, on]) => `<span class="${on ? 'on' : ''}">🏅 ${n}</span>`).join('')}</div>
      <p class="ng-learn"><b>배운 것</b> 협상은 무조건 깎는 게 아니라, 상대 사정을 듣고 <b>근거로 서로 지킬 수 있는 적정선</b>을 찾는 일이에요. 다음 거래 약속 같은 <b>특혜</b>는 안 돼요.</p>
      <div class="ng-actions"><button class="ng-btn" data-ng="again">다시 하기</button></div>`;
  }

  // ---------- 진행 ----------
  function propose() {
    if (g.phase !== 'play' || !g.tries || g.picking) return;
    const t = T(), v = g.val;
    g.tries -= 1;
    if (g.st === 0 && !g.claimDone && g.tries === TRIES - 1 && Math.random() < g.persona.claim) {
      // 비교 이벤트: 첫 가격 제안에 "다른 기관은 더 비싸게 샀다"고 말한다(이번 제안은 횟수에서 빼 준다)
      //  허세면 출처 없이 들은 말("~던데요?"), 진짜면 계약 번호까지 댄다. 허세는 자료 보여 주세요로 깨야 진짜 반응이 나온다
      g.tries += 1; g.claimDone = true; g.claim = true; g.bluff = Math.random() < g.persona.fake;
      Object.assign(g, { face: 'smug', canDeal: false, say: g.bluff ? `잠깐요, 다른 기관은 ${t.fmt(t.start + 0.3)}에 샀다던데요?` : `참고로 작년 이웃 시청은 ${t.fmt(t.start + 0.1)}에 샀어요. 계약 번호도 있어요.` });
    } else if (g.bluff) {
      Object.assign(g, { face: 'smug', canDeal: false, say: '그래도 다른 기관은 더 비싸게 샀다니까요.' });
    } else {
      const u = push(t, v), big = t.big * g.persona.big;
      if (u > big) {
        g.hearts -= 1; g.angry = true;
        Object.assign(g, { face: 'angry', canDeal: false, say: '장난하세요?! 이건 너무하잖아요.' });
        beep(140, 0.25);
      } else if (u > 1e-9) {
        const counter = t.low ? t.lim + 2 * t.tol : t.lim - 2 * t.tol;
        Object.assign(g, { face: 'sad', canDeal: true, dealVal: counter, say: `그건 힘들어요. 대신 ${t.fmt(counter)} 어때요?` });
      } else if (u >= -t.tol - 1e-9) {
        Object.assign(g, { face: 'tight', canDeal: true, dealVal: v, say: '음… 빠듯하지만 해 볼게요.' });
      } else {
        Object.assign(g, { face: 'happy', canDeal: true, dealVal: v, say: '좋아요! 그렇게 하죠.' });
      }
    }
    g.lastFace = g.face;
    if (g.hearts <= 0) return finish(true);
    if (!g.tries && !g.canDeal) Object.assign(g, { canDeal: true, dealVal: t.start, say: '기회가 끝났어요. 제 처음 조건대로 하죠.' });
    render();
  }

  // 합의 점수(조건마다 30점): 한계선에 딱 붙으면 30, 적정선 끝이면 24, 업체에 여유를 많이 줄수록 깎인다(최소 5)
  function deal() {
    if (g.phase !== 'play' || !g.canDeal || g.picking) return;
    const t = T(), v = g.dealVal, u = push(t, v);
    const sc = Math.round(u >= -t.tol ? 24 + (1 + u / t.tol) * 6 : Math.max(5, 24 - ((-u - t.tol) / t.tol) * 6));
    g.res.push({ t, v, sc });
    log(`${t.k} ${t.fmt(v)}${ro(t.fmt(v))} 합의`, sc >= 24);
    beep(sc >= 24 ? 988 : 520, 0.12);
    g.st += 1;
    if (g.st < g.terms.length) stage(); else finish(false);
  }

  // 기술이 통하는 상황인지(화면에는 알려 주지 않는다. 단서는 업체 말과 표정뿐)
  const fits = (k) => ({ why: T().hasReason && !g.revealed, data: g.bluff, rest: g.lastFace === 'angry', trap: false }[k]);

  function skill(k) {
    if (g.phase !== 'play' || g.used[k] || g.picking) return;
    const t = T();
    // 근거 제시: 먼저 자료 3개 중 하나를 고른다(고르기 전엔 기술을 쓴 걸로 치지 않음)
    if (k === 'proof') { g.picking = shuffle(t.why.map(([, d]) => d)); render(); return; }
    const good = fits(k);
    g.used[k] = true;
    if (k === 'why') {
      if (good) { g.revealed = true; g.say = `사실… ${t.reason}`; log('왜요? 통함 — 업체 속사정을 들었어요', true); }
      else { g.say = '특별한 사정은 없어요. 원래 이 정도예요.'; log('왜요? 헛방 — 이번 조건엔 속사정이 없었어요', false); }
    } else if (k === 'data') {
      if (good) {
        g.bluff = false; g.proofWin = true; t.lim = t.low ? t.lim - t.tol : t.lim + t.tol; // 허세가 들통나 업체가 한 발 물러난다
        Object.assign(g, { face: 'sad', say: '…사실 그런 계약은 없어요.' });
        log('자료 보여 주세요 통함 — 출처 없는 허세를 잡았어요', true);
      } else if (g.claim) {
        g.hearts -= 1;
        Object.assign(g, { face: 'angry', say: '여기 계약서 보세요. 절 거짓말쟁이로 보시는 거예요?' });
        log('자료 보여 주세요 헛방 — 계약 번호까지 댄 진짜 말을 의심해 신뢰 -1', false);
      } else log('자료 보여 주세요 헛방 — 아무도 우기지 않았어요', false);
    } else if (k === 'rest') {
      if (good) { g.hearts = Math.min(3, g.hearts + 1); Object.assign(g, { face: 'calm', lastFace: null, say: '네, 차 한잔하고 하죠.' }); log('잠깐 쉬어요 통함 — 신뢰 회복', true); }
      else { g.say = '바쁜데 빨리 하시죠.'; log('잠깐 쉬어요 헛방 — 화난 상황이 아니었어요', false); }
    } else if (k === 'trap') {
      g.trap = true;
      Object.assign(g, { face: 'happy', canDeal: true, dealVal: g.val, say: '정말요? 그럼 지금 조건 그대로 좋아요!' });
      log('다음 거래 약속은 특혜! 감사 지적 -30', false);
      beep(140, 0.25);
    }
    if (good && k !== 'trap') { g.okSkills += 1; beep(880, 0.1); }
    if (g.hearts <= 0) return finish(true);
    render();
  }

  // 근거 자료 고르기: 업체 속사정에 맞는 자료여야 통한다(속사정이 없는 조건이면 어떤 자료도 헛방)
  function pickDoc(i) {
    if (!g.picking) return;
    if (i === 'x') { g.picking = null; render(); return; }
    const t = T(), doc = g.picking[i];
    g.picking = null; g.used.proof = true;
    if (t.hasReason && doc === t.doc) {
      const lo = Math.max(t.min, t.lim - t.hint), hi = Math.min(t.max, t.lim + t.hint);
      g.hint = `${t.fmt(lo)} ~ ${t.fmt(hi)}`; g.proofWin = true; g.okSkills += 1; g.say = '…그 자료라면 할 말이 없네요.';
      log(`근거 제시 통함 — ${doc}${ro(doc)} 적정선을 알아냈어요`, true);
      beep(880, 0.1);
    } else {
      g.hearts -= 1; g.face = 'sad'; g.say = '그 자료는 저희 사정이랑 상관없는데요?';
      log(`근거 제시 헛방 — ${doc}${eun(doc)} 업체 속사정과 안 맞아 신뢰 -1`, false);
      if (g.hearts <= 0) return finish(true);
    }
    render();
  }

  function finish(broke) {
    const sum = g.res.reduce((a, x) => a + x.sc, 0);
    const total = broke ? 0 : Math.max(0, Math.min(100, sum + (g.angry ? 0 : 10) - (g.trap ? 30 : 0)));
    const soft = g.res.filter((x) => x.sc < 24).length;
    const after = broke ? '협상이 결렬돼 입찰을 처음부터 다시 해야 해요. 장비 도입이 몇 달 늦어졌어요.'
      : g.trap ? '감사에서 "다음 거래 약속"이 특혜로 지적됐어요. 계약 과정을 다시 점검해야 해요.'
      : soft >= 2 ? '업체에 여유를 너무 많이 줘서 세금이 더 들고 납품도 늦어졌어요.'
      : '적정한 조건으로 제때 · 좋은 품질로 납품됐어요. 업체도 적정 이윤을 남겨 다음에도 성실히 입찰해요.';
    g.result = { broke, total, after };
    g.phase = 'result';
    render();
    onComplete?.(total, `${item} 눈치 흥정 · ${broke ? '결렬' : `적정 합의 ${3 - soft}/3`}`);
  }

  // ---------- 입력 ----------
  body.addEventListener('click', (e) => {
    if (!g) return;
    const sk = e.target.closest('[data-sk]');
    if (sk) return skill(sk.dataset.sk);
    const doc = e.target.closest('[data-doc]');
    if (doc) return pickDoc(doc.dataset.doc);
    const b = e.target.closest('[data-ng]');
    if (!b || b.disabled) return;
    ({ go: stage, prop: propose, deal, again: start })[b.dataset.ng]?.();
  });
  body.addEventListener('input', (e) => {
    if (e.target.id !== 'ng-sl' || !g) return;
    g.val = Number(e.target.value);
    setValue();
  });

  function setValue() {
    const t = T();
    g.val = Math.round(Math.min(t.max, Math.max(t.min, g.val)) / t.step) * t.step;
    const sl = body.querySelector('#ng-sl'), v = body.querySelector('#ng-v');
    if (sl) sl.value = g.val;
    if (v) v.textContent = t.fmt(g.val);
  }

  function onKey(e) {
    if (!g || !body.querySelector('.ng')) return;
    if (g.phase === 'intro' && e.code === 'Enter') { e.preventDefault(); stage(); return; }
    if (g.phase !== 'play') return;
    if (g.picking) { // 근거 자료 고르는 중: 1~3 고르기, Esc 취소
      if (/^Digit[1-3]$/.test(e.code)) pickDoc(Number(e.code.slice(5)) - 1);
      else if (e.code === 'Escape') { e.preventDefault(); pickDoc('x'); }
      return;
    }
    if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
      if (e.target.id === 'ng-sl') return; // 슬라이더에 포커스가 있으면 브라우저가 알아서 움직인다
      e.preventDefault(); g.val += (e.code === 'ArrowRight' ? 1 : -1) * T().step; setValue();
    } else if (e.code === 'Enter' || e.code === 'NumpadEnter') { e.preventDefault(); propose(); }
    else if (e.code === 'Space') { e.preventDefault(); deal(); }
    else if (/^Digit[1-5]$/.test(e.code)) skill(SKILLS[Number(e.code.slice(5)) - 1].k);
  }

  let ac = null;
  function beep(freq, dur) {
    try {
      ac ??= new AudioContext();
      const o = ac.createOscillator(), v = ac.createGain();
      o.type = 'triangle'; o.frequency.value = freq;
      v.gain.setValueAtTime(0.06, ac.currentTime);
      v.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
      o.connect(v).connect(ac.destination); o.start(); o.stop(ac.currentTime + dur);
    } catch { /* 소리 없이도 진행 */ }
  }

  return { start, stop };
}
