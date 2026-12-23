import './purchase.css';
import { PROJECT } from '../screens.js';

// 구매 단말 · 입찰 심사 — 인게임 임무 1(아케이드 버전). 실험실도 같은 파일을 쓴다
//  1) 최저가 순서: 판마다 랜덤인 업체 5곳의 입찰가를 싼 순서대로 빠르게 누르기   (15점)
//  2) 담합 두더지: 똑같은 가격표를 든 두더지 둘이 동시에 나오면 둘 다 때리기     (60점)
//  3) 결재 도장: 담합으로 잡힌 업체는 탈락, 남은 업체 중 가장 싼 곳에 도장      (25점)
//  4) 6개월 뒤: 고른 업체 때문에 생긴 일
// 1단계의 최저가 업체는 늘 담합 업체다(2단계 두더지에 짝과 함께 나온다). 잡으면 3단계에서 🚩 탈락 표시가 붙는다.
// 점수는 onComplete → qb.complete('AI_REVIEW', …)로 임무 점수에 남긴다(인게임 missions.js · 실험실 stage.js).

const ORDER_SEC = 10; // 1단계 제한 시간
const MOLE_SEC = 30; // 2단계 제한 시간
const N_BIDS = 5;

// 가상 업체 이름(실제 기업과 무관)
const NAMES = ['한빛그린텍', '미래공조', '누리에어', '바람솔루션', '맑은숨테크', '하늘정공', '새솔에어텍', '푸른공기산업', '다온환경', '가람테크',
  '온새미로', '해오름시스템', '별빛에어', '청람기술', '그린웨이브', '숨결과학', '미르공조', '늘봄환경', '이음테크', '단비에어', '나래설비', '여울산업'];
const COLORS = ['#2f9e6a', '#3b6fd6', '#d0702a', '#8e44ad', '#c0392b', '#16a085', '#b7950b', '#2c3e50'];
const KEYS = ['KeyQ', 'KeyW', 'KeyE', 'KeyA', 'KeyS', 'KeyD', 'KeyZ', 'KeyX', 'KeyC']; // 구멍 1~9

const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const shuffle = (arr) => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const won = (v) => `${v.toFixed(1)}억`;

// project: 구매 사례 { item, place, unit } (인게임은 판마다 다름, 실험실은 기본값)
export function createPurchaseGame({ body, onComplete, project = { item: PROJECT, place: '세종 청사', unit: '센서 120세트' } }) {
  let g = null;
  let timer = null;
  let raf = 0;
  const timeouts = new Set();
  const later = (fn, ms) => { const t = setTimeout(() => { timeouts.delete(t); fn(); }, ms); timeouts.add(t); return t; };

  // 한 판 만들기: 업체 5곳(가격은 서로 0.6억 이상 차이). 최저가 업체가 담합 업체다
  function makeRound() {
    const names = shuffle(NAMES);
    const prices = [];
    while (prices.length < N_BIDS) {
      const p = Math.round(rand(35, 49) * 10) / 10;
      if (prices.every((q) => Math.abs(q - p) >= 0.6)) prices.push(p);
    }
    const bids = prices.map((price, i) => ({ id: i, name: names[i], price, color: COLORS[i] }));
    const cheapest = [...bids].sort((a, b) => a.price - b.price)[0];
    // 2단계용 다른 업체(정상 · 담합 상대)
    const others = names.slice(N_BIDS).map((name, i) => ({ name, color: COLORS[(i + N_BIDS) % COLORS.length] }));
    return { bids, cheapest, others };
  }

  function start() {
    stop();
    const r = makeRound();
    g = { phase: 'intro', ...r, s1: 0, s2: 0, s3: 0, order: [], wrong: 0, orderLeft: 0,
      holes: Array(9).fill(null), waves: [], bad: 0, pairsCaught: 0, pairsTotal: 0, caughtCheapest: false, checkCaught: false, combo: 0, winner: null, msg: '', stampQ: '' };
    render();
    window.addEventListener('keydown', onKey);
  }

  function stop() {
    clearInterval(timer); timer = null;
    cancelAnimationFrame(raf);
    for (const t of timeouts) clearTimeout(t);
    timeouts.clear();
    window.removeEventListener('keydown', onKey);
  }

  // ---------- 화면 ----------
  function render() {
    const view = { intro, order, moleIntro, mole, stamp, check, timing, after }[g.phase]();
    body.innerHTML = `<div class="p2 ph-${g.phase}"><div class="p2-top"><span class="p2-tag">구매 단말</span><b>입찰 심사</b><span class="p2-score">SCORE ${String(g.s1 + g.s2 + g.s3).padStart(3, '0')}</span></div>${view}</div>`;
  }

  const say = (html) => `<div class="p2-say"><span class="p2-face">나르미</span><p>${html}</p></div>`;
  // 결재 도장(체크리스트 · 도장 타이밍)은 스페이스바로만 판단한다. 안내 탭의 키캡은 누르는 순간 살짝 눌린다(pressKey)
  const spaceTab = (sub) => `<div class="p2-spacetab" id="p2-space"><kbd>Space</kbd><span><b>스페이스바를 눌러 판단</b><small>${sub}</small></span></div>`;
  const steps = (n) => `<ol class="p2-steps">${['최저가 순서', '담합 두더지', '결재 도장', '6개월 뒤'].map((s, i) => `<li class="${i < n ? 'done' : i === n ? 'now' : ''}">${i + 1}. ${s}</li>`).join('')}</ol>`;

  function intro() {
    return `${steps(-1)}
      ${say(`<b>${project.item}</b> 입찰에 업체 ${N_BIDS}곳이 참가했어요.<br>세금으로 사는 물건이니 <b>싸면서도 정직한</b> 업체를 골라야 해요!`)}
      <div class="p2-howto">
        <div><b>1. 최저가 순서</b><span>입찰 가격을 <b>싼 순서대로</b> 빠르게 누르기</span></div>
        <div><b>2. 담합 두더지</b><span><b>똑같은 가격</b>을 든 두더지 둘이 나오면 둘 다 쾅!</span></div>
        <div><b>3. 결재 도장</b><span>잡힌 업체는 빼고, 남은 업체 중 가장 싼 곳에 도장</span></div>
      </div>
      <div class="p2-actions"><button class="p2-btn go" data-p2="to-order">시작! <kbd>Enter</kbd></button></div>`;
  }

  // 1) 최저가 순서
  function order() {
    const cards = g.bids.map((b) => {
      const k = g.order.indexOf(b.id);
      return `<button class="p2-env open ${k >= 0 ? 'picked' : ''}" data-p2="bid" data-id="${b.id}" style="--c:${b.color}">
          <span class="p2-env-id">${b.name}</span><span class="p2-price">${b.price.toFixed(1)}<small>억</small></span>
          ${k >= 0 ? `<span class="p2-rank">${k + 1}</span>` : ''}
        </button>`;
    }).join('');
    return `${steps(0)}${say('봉투를 열었어요(<b>개찰</b>). <b>가장 싼 업체부터</b> 순서대로 빠르게 누르세요!')}
      <div class="p2-envs five">${cards}</div><div class="p2-timebar"><i id="p2-t"></i></div>`;
  }

  // 2) 담합 두더지 규칙
  function moleIntro() {
    const c = g.cheapest;
    return `${steps(1)}
      <div class="p2-result">최저가 순서 점수 <b>+${g.s1}</b> / 15 · 최저가는 <b style="color:${c.color}">${c.name} ${won(c.price)}</b></div>
      ${say('잠깐! 업체끼리 <b>몰래 짜고 가격을 똑같이</b> 써 내는 걸 <b>담합</b>이라고 해요. 경쟁이 없어져서 세금이 더 들어요.<br>담합한 업체는 낙찰받을 수 없어요. 두더지로 잡아 봐요!')}
      <div class="p2-rulecards">
        <div class="p2-rulecard"><b>🔨 이럴 때 때려요</b>
          <div class="p2-exmoles"><span class="m bad">41.8억</span><span class="m bad">41.8억</span></div>
          <p>두더지 <b>둘이 동시에</b> 나왔는데 <b>가격이 똑같으면</b> 담합! 둘 다 때려요.</p></div>
        <div class="p2-rulecard"><b>✋ 이럴 땐 참아요</b>
          <div class="p2-exmoles"><span class="m">41.8억</span><span class="m">43.2억</span></div>
          <p>가격이 다르면 정상 경쟁이에요. 정직한 업체를 때리면 감점!</p></div>
      </div>
      <p class="p2-ok">${MOLE_SEC}초 · 마우스 클릭 또는 <kbd>Q</kbd><kbd>W</kbd><kbd>E</kbd> / <kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> / <kbd>Z</kbd><kbd>X</kbd><kbd>C</kbd></p>
      <div class="p2-actions"><button class="p2-btn go" data-p2="to-mole">두더지 시작 <kbd>Enter</kbd></button></div>`;
  }

  function mole() {
    const holes = g.holes.map((m, i) => {
      const inner = m ? `<span class="p2-mole ${m.state} ${performance.now() - m.born < 150 ? 'fresh' : ''}" style="--c:${m.color}"><span class="eyes">• •</span><span class="tag">${won(m.price)}</span><span class="nm">${m.name}</span></span>` : '';
      return `<button class="p2-hole" data-p2="whack" data-i="${i}"><kbd>${KEYS[i].slice(3)}</kbd>${inner}</button>`;
    }).join('');
    return `<div class="p2-molebar"><span>⏱ <b id="p2-left">${Math.ceil(g.left ?? MOLE_SEC)}</b>초</span><span>잡은 담합 <b>${g.pairsCaught}</b>쌍</span><span>${g.combo > 1 ? `COMBO ×${g.combo}` : ''}</span><span class="p2-moleinfo">같은 가격 둘 = 🔨</span></div>
      <div class="p2-holes">${holes}</div>
      <div class="p2-molemsg">${g.msg}</div>`;
  }

  // 3) 결재 도장: 계약서 고르기 → 마지막 체크리스트(⚠️에서 멈춤) → 도장 타이밍
  function stamp() {
    const sorted = [...g.bids].sort((a, b) => a.price - b.price);
    const cards = sorted.map((b, k) => {
      const out = b.id === g.cheapest.id && (g.caughtCheapest || g.checkCaught);
      const isWin = g.winner === b.id;
      const tag = out ? `<span class="p2-warn">🚩 담합 ${g.caughtCheapest ? '적발' : '의심'} · 낙찰 불가</span>` : '';
      return `<button class="p2-contract ${out ? 'out' : ''} ${isWin ? 'won' : ''}" data-p2="stamp" data-id="${b.id}" ${g.winner != null ? 'disabled' : ''} style="--c:${b.color}">
          <span class="p2-ct">${k + 1}번째로 싼 업체</span><b>${b.name}</b><span>${won(b.price)}</span>${tag}
          ${isWin ? `<span class="p2-stampmark ${g.stampQ}">낙찰</span>` : ''}
        </button>`;
    }).join('');
    const line = g.winner != null ? '도장 쾅! 이 선택이 6개월 뒤 어떻게 됐을까요?'
      : g.checkCaught ? `잘 멈췄어요! <b>${g.cheapest.name}</b> — 담합 의심 업체예요. <b>다른 업체</b>를 골라 다시 결재해요.`
        : g.caughtCheapest ? `최저가 업체 <b>${g.cheapest.name}</b>, 담합하다 걸렸어요! <b>남은 업체 중 가장 싼 곳</b>을 골라요.`
          : '낙찰할 업체 계약서를 골라요. 도장 찍기 전에 <b>마지막 체크리스트</b>를 확인해요!';
    const head = g.winner == null
      ? `<div class="p2-result">담합 두더지 점수 <b>+${g.s2}</b> / 60 · 잡은 담합 ${g.pairsCaught} / ${g.pairsTotal}쌍${g.bad ? ` · 정직한 업체 때림 ${g.bad}번` : ''}</div>`
      : steps(2);
    return `${head}
      ${say(line)}
      <div class="p2-contracts five">${cards}</div>
      ${g.winner != null ? '<div class="p2-actions"><button class="p2-btn go" data-p2="to-after">6개월 뒤 보기 <kbd>Enter</kbd></button></div>' : ''}`;
  }

  // 3-1) 마지막 체크리스트: 항목이 하나씩 지나간다. ⚠️ 항목에서 [멈춤](Space)
  function check() {
    const b = g.bids.find((x) => x.id === g.pickId);
    const rows = g.checks.map((c, i) => {
      const st = i < g.ci ? 'past' : i === g.ci ? 'now' : 'next';
      // 스페이스바가 눌린 줄에는 잔잔하게 표시가 나타난다: ⚠️에서 멈춤 · 문제없는 줄에서 멈춤
      const hit = g.checkHit?.i === i ? `<em class="p2-hitmark ${g.checkHit.kind}">${g.checkHit.kind === 'stop' ? '✋ 멈춤 · 담합 의심' : '✔ 문제없음'}</em>` : '';
      return `<li class="${st} ${c.warn ? 'warn' : ''}"><span>${c.k}</span><b>${i <= g.ci ? c.v : '···'}</b>${hit}</li>`;
    }).join('');
    return `${steps(2)}
      ${say(`<b>${b.name}</b> 계약서 결재 전 마지막 확인입니다. 문제 항목(⚠️)이 보이면 <b>즉시 멈춰야 합니다</b>.`)}
      <ol class="p2-checks">${rows}</ol>
      <div class="p2-checkmsg">${g.checkMsg ?? ''}</div>
      ${spaceTab('⚠️ 항목이 보이면 멈춘다')}`;
  }

  // 3-2) 도장 타이밍: 움직이는 도장을 결재란에 맞춰 Space
  function timing() {
    const b = g.bids.find((x) => x.id === g.pickId);
    const x = `left:${(g.sealX ?? 0) * 100}%`;
    // 찍은 뒤(g.pressed)에는 움직이던 도장 대신 그 자리에 인주 자국이 천천히 나타난다
    const mark = g.pressed
      ? `<i class="imprint ${g.stampQ}" style="${x}">印</i>`
      : `<i class="seal" id="p2-seal" style="${x}">印</i>`;
    const q = { perfect: '정확히 찍혔다 ★', good: '잘 찍혔다', smudge: '결재란을 벗어나 번졌다 — 다시 찍어요' }[g.stampQ] ?? '';
    return `${steps(2)}
      ${say('결재란(노란 칸)에 도장이 왔을 때 <b>스페이스바</b>로 찍습니다.')}
      <div class="p2-paper">
        <b>물품 구매 계약서</b>
        <span>${project.item}</span><span>계약 상대: <b>${b.name}</b> · 금액 ${won(b.price)}</span>
        <div class="p2-track"><i class="zone"></i>${mark}</div>
        <div class="p2-stampq ${g.stampQ}">${g.pressed ? q : ''}</div>
      </div>
      ${spaceTab('노란 결재란에서 찍는다')}`;
  }

  // 4) 6개월 뒤
  function after() {
    const w = g.bids.find((b) => b.id === g.winner);
    const sec = second();
    const a = w.id === g.cheapest.id
      ? { mood: 'bad', face: '😵', text: `알고 보니 낙찰받은 업체(${w.name})는 다른 업체와 짜고 가격을 맞춘 담합 업체였어요. 감사에서 적발돼 계약이 취소되고, 다시 입찰하느라 설치가 석 달 늦어졌어요.` }
      : w.id === sec.id
        ? { mood: 'good', face: '😊', text: `낙찰받은 업체(${w.name})가 ${project.unit}를 제때 설치했어요. 정직한 경쟁으로 정한 가격이라 세금도 아꼈어요!` }
        : { mood: 'meh', face: '😐', text: `낙찰받은 업체(${w.name})도 설치는 잘했지만, 더 싼 정직한 업체가 있었어요. ${(w.price - sec.price).toFixed(1)}억 원의 세금을 더 썼어요.` };
    const sum = g.s1 + g.s2 + g.s3;
    return `${steps(3)}
      <div class="p2-after ${a.mood}"><span class="p2-big">${a.face}</span><div><b>6개월 뒤 · ${project.place}</b><p>${a.text}</p></div></div>
      <div class="p2-final">
        <div><span>최저가 순서</span><b>${g.s1}<small>/15</small></b></div>
        <div><span>담합 두더지</span><b>${g.s2}<small>/60</small></b></div>
        <div><span>결재</span><b>${g.s3}<small>/25</small></b></div>
        <div class="sum"><span>총점</span><b>${sum}<small>/100</small></b></div>
      </div>
      <p class="p2-learn"><b>배운 것</b> 조달청은 무조건 가장 싼 업체를 고르지 않아요. 업체끼리 짜고 가격을 맞추는 <b>담합</b>을 찾아내 빼고, <b>정직하게 경쟁한 업체</b> 중에서 골라요. 업체가 바뀌니 다시 하면 매번 달라요!</p>
      <div class="p2-actions"><button class="p2-btn go" data-p2="restart">다시 하기 <kbd>R</kbd></button></div>`;
  }

  // ---------- 진행 ----------
  function act(a, data = {}) {
    if (a === 'to-order') { g.phase = 'order'; render(); startOrderTimer(); return; }
    if (a === 'bid') return clickBid(Number(data.id));
    if (a === 'to-mole') { g.phase = 'mole'; startMole(); return; }
    if (a === 'whack') return whack(Number(data.i));
    if (a === 'stamp') return pickContract(Number(data.id));
    if (a === 'halt') return halt();
    if (a === 'press') return press();
    if (a === 'to-after') { g.phase = 'after'; render(); finish(); return; }
    if (a === 'restart') start();
  }

  // 1) 최저가 순서
  function startOrderTimer() {
    const t0 = performance.now();
    clearInterval(timer);
    timer = setInterval(() => {
      const k = Math.max(0, 1 - (performance.now() - t0) / (ORDER_SEC * 1000));
      g.orderLeft = k;
      const el = body.querySelector('#p2-t'); if (el) el.style.width = `${k * 100}%`;
      if (k <= 0) endOrder();
    }, 50);
  }

  function clickBid(id) {
    if (g.phase !== 'order' || g.order.includes(id)) return;
    const want = [...g.bids].sort((a, b) => a.price - b.price)[g.order.length].id;
    if (id !== want) { g.wrong += 1; beep(140, 0.15, 'square'); shake(); return; }
    g.order.push(id); beep(560 + g.order.length * 120, 0.07);
    if (g.order.length === N_BIDS) endOrder(); else render();
  }

  function endOrder() {
    clearInterval(timer);
    const right = g.order.length;
    // 맞게 누른 업체 1곳당 2점(최대 10) + 다 맞히면 남은 시간 보너스(최대 5) − 틀린 클릭 1점
    g.s1 = Math.max(0, Math.round(right * 2 + (right === N_BIDS ? g.orderLeft * 5 : 0) - g.wrong));
    g.phase = 'moleIntro';
    render();
  }

  // 2) 담합 두더지: 1.5초 남짓마다 한 번씩(웨이브) 두더지가 나온다
  //    담합 웨이브: 같은 가격 두 마리(때려야 함) / 정상 웨이브: 가격이 다른 1~2마리(참아야 함)
  function startMole() {
    g.left = MOLE_SEC;
    const t0 = performance.now();
    // 웨이브: 담합 8번 + 정상 10번을 섞는다. 최저가 업체의 담합은 앞쪽(첫 9번 안)에 한 번
    const kinds = shuffle([...Array(8).fill('pair'), ...Array(10).fill('honest')]);
    const pairIdx = kinds.map((k, i) => (k === 'pair' ? i : -1)).filter((i) => i >= 0 && i < 9);
    g.cheapWave = pairIdx.length ? pick(pairIdx) : kinds.indexOf('pair');
    g.pairsTotal = kinds.filter((k) => k === 'pair').length;
    let w = 0;
    const gap = (MOLE_SEC * 1000 - 1600) / kinds.length;
    const spawnNext = () => {
      if (g.phase !== 'mole' || w >= kinds.length) return;
      spawnWave(kinds[w], w === g.cheapWave, w / kinds.length);
      w += 1;
      later(spawnNext, gap);
    };
    render();
    later(spawnNext, 500);
    clearInterval(timer);
    timer = setInterval(() => {
      g.left = Math.max(0, MOLE_SEC - (performance.now() - t0) / 1000);
      const el = body.querySelector('#p2-left'); if (el) el.textContent = String(Math.ceil(g.left));
      if (g.left <= 0) endMole();
    }, 100);
  }

  function spawnWave(kind, withCheapest, progress) {
    const free = shuffle(g.holes.map((m, i) => (m ? -1 : i)).filter((i) => i >= 0));
    const wave = { id: g.waves.length, kind, hit: 0 };
    g.waves.push(wave);
    if (free.length < 2) { if (kind === 'pair') g.pairsTotal -= 1; return; }
    const stay = 1900 - progress * 700; // 갈수록 빨리 들어간다
    let moles;
    if (kind === 'pair') {
      const a = withCheapest ? { name: g.cheapest.name, color: g.cheapest.color } : pick(g.others);
      let b = pick(g.others); while (b.name === a.name) b = pick(g.others);
      const price = withCheapest ? g.cheapest.price : Math.round(rand(35, 49) * 10) / 10;
      moles = [{ ...a, price, bad: true }, { ...b, price, bad: true }];
    } else {
      const n = Math.random() < 0.55 ? 2 : 1;
      const p1 = Math.round(rand(35, 49) * 10) / 10;
      // 헷갈리게: 뒤로 갈수록 가격 차이를 작게(그래도 0.3억 이상)
      const diff = (Math.random() < 0.5 ? -1 : 1) * Math.max(0.3, rand(0.3, 4) * (1 - progress * 0.7));
      const pool = shuffle(g.others);
      moles = [{ ...pool[0], price: p1, bad: false }];
      if (n === 2) moles.push({ ...pool[1], price: Math.round((p1 + diff) * 10) / 10, bad: false });
    }
    moles.forEach((m, k) => {
      const hole = free[k];
      g.holes[hole] = { ...m, wave: wave.id, state: 'up', born: performance.now() };
      later(() => {
        const cur = g.holes[hole];
        if (cur && cur.wave === wave.id) {
          g.holes[hole] = null;
          if (cur.bad && wave.hit < 2 && !wave.missed) { wave.missed = true; g.combo = 0; g.msg = `놓쳤어요! <b>${won(cur.price)}</b> 같은 가격 두 업체가 담합이었어요.`; }
          if (g.phase === 'mole') render();
        }
      }, stay);
    });
    if (g.phase === 'mole') render();
  }

  function whack(i) {
    if (g.phase !== 'mole') return;
    const m = g.holes[i];
    if (!m || m.whacked) return;
    m.whacked = true;
    const wave = g.waves[m.wave];
    if (m.bad) {
      wave.hit += 1;
      beep(780, 0.06, 'square');
      m.state = 'hit';
      if (wave.hit === 2) {
        g.pairsCaught += 1; g.combo += 1;
        if (wave.id === g.cheapWave) g.caughtCheapest = true;
        g.msg = `🔨 담합 적발! <b>${won(m.price)}</b>${wave.id === g.cheapWave ? ` — 최저가 업체 <b>${g.cheapest.name}</b>도 담합이었어요!` : ''}`;
        beep(1040, 0.12, 'triangle');
      }
    } else {
      g.bad += 1; g.combo = 0;
      m.state = 'oops';
      g.msg = `앗! <b>${m.name}</b> — 정직하게 경쟁한 업체예요. 가격이 같을 때만 때려요.`;
      beep(150, 0.2, 'square'); shake();
    }
    later(() => { if (g.holes[i] === m) { g.holes[i] = null; if (g.phase === 'mole') render(); } }, 260);
    render();
  }

  function endMole() {
    clearInterval(timer);
    for (const t of timeouts) clearTimeout(t);
    timeouts.clear();
    g.holes.fill(null);
    // 잡은 담합 쌍 비율 × 60 − 정직한 업체 때린 수 × 5
    g.s2 = Math.max(0, Math.min(60, Math.round((g.pairsCaught / Math.max(1, g.pairsTotal)) * 60 - g.bad * 5)));
    g.phase = 'stamp';
    g.msg = '';
    render();
  }

  // 3) 결재
  const second = () => [...g.bids].sort((x, y) => x.price - y.price)[1];

  function pickContract(id) {
    if (g.winner != null) return;
    if (id === g.cheapest.id && (g.caughtCheapest || g.checkCaught)) { beep(150, 0.2, 'square'); shake(); return; } // 탈락 업체는 도장이 안 찍힌다
    g.pickId = id;
    const b = g.bids.find((x) => x.id === id);
    const dup = id === g.cheapest.id; // 두더지에서 놓친 담합: 체크리스트에 ⚠️가 나온다
    const items = [
      { k: '입찰 가격', v: `✔ ${won(b.price)} · 예산 안` },
      { k: '참가 자격', v: '✔ 나라장터 등록 업체' },
      { k: '납품 기한', v: '✔ 6월 말 설치 가능' },
      { k: '담합 여부', v: dup ? `⚠️ 같은 가격(${won(b.price)}) 입찰이 하나 더 있어요!` : '✔ 같은 가격 입찰 없음', warn: dup },
    ];
    // ⚠️가 맨 앞에 오지 않게 섞는다(첫 칸부터 멈추면 너무 쉽다)
    let order;
    do { order = shuffle(items); } while (order[0].warn);
    g.retries = 0; g.checks = order; g.ci = -1; g.checkMsg = ''; g.falseStops = 0; g.checkHit = null; g.halted = false; g.pressed = false; g.stampQ = '';
    g.phase = 'check';
    clearInterval(timer);
    const step = () => {
      g.ci += 1;
      if (g.ci >= g.checks.length) { clearInterval(timer); later(startTiming, 500); return; }
      beep(g.checks[g.ci].warn ? 300 : 620, 0.05);
      render();
    };
    step();
    timer = setInterval(step, 1150);
  }

  // ⚠️에서 멈추면 그 줄에 '멈춤' 표시를 1초 보여 준 뒤 계약서 고르기로 돌아간다
  function halt() {
    if (g.phase !== 'check' || g.halted || g.ci < 0 || g.ci >= g.checks.length) return;
    const c = g.checks[g.ci];
    g.checkHit = { i: g.ci, kind: c.warn ? 'stop' : 'ok' };
    if (c.warn) {
      clearInterval(timer);
      g.halted = true;
      g.checkCaught = true;
      beep(1040, 0.12, 'triangle');
      later(() => { g.phase = 'stamp'; render(); }, 1000);
    } else {
      g.falseStops += 1;
      g.checkMsg = `"${c.k}" 항목은 문제가 없다. ⚠️가 보일 때만 멈춘다.`;
      beep(150, 0.15, 'square');
    }
    render(); pressKey();
  }

  function startTiming() {
    if (g.phase !== 'check') return;
    g.phase = 'timing';
    render();
    const t0 = performance.now();
    const loop = () => {
      if (g.phase !== 'timing') return;
      g.sealX = (Math.sin(((performance.now() - t0) / 1000) * 3.2) + 1) / 2; // 0~1 왕복
      const el = body.querySelector('#p2-seal'); if (el) el.style.left = `${g.sealX * 100}%`;
      raf = requestAnimationFrame(loop);
    };
    loop();
  }

  // 찍으면 그 자리에 인주 자국 · 결과 글이 천천히 나타나고, 1.1초 뒤 계약서 화면으로 돌아간다
  function press() {
    if (g.phase !== 'timing' || g.pressed) return;
    cancelAnimationFrame(raf);
    g.pressed = true;
    const off = Math.abs(g.sealX - 0.5); // 결재란은 가운데(0.5 ± 0.08)
    g.stampQ = off < 0.04 ? 'perfect' : off < 0.08 ? 'good' : 'smudge';
    // 결재란을 벗어나 번지면 도장이 찍힌 것으로 치지 않는다: 낙찰되지 않고 도장을 다시 찍는다
    if (g.stampQ === 'smudge') {
      g.retries = (g.retries ?? 0) + 1;
      beep(150, 0.2, 'square'); shake();
      render();
      later(() => { g.pressed = false; g.stampQ = ''; g.phase = 'check'; startTiming(); }, 1100);
      return;
    }
    const bonus = { perfect: 5, good: 3, smudge: 0 }[g.stampQ];
    const id = g.pickId;
    g.winner = id;
    // 결재 25점 = 고른 업체(두더지에서 잡음 20 · 체크리스트에서 잡음 16 · 더 비싼 곳 8 · 담합 업체 0) + 도장 타이밍(최대 5) − 괜히 멈춘 횟수 × 2
    const base = id === second().id ? (g.checkCaught ? 16 : 20) : id === g.cheapest.id ? 0 : 8;
    g.s3 = Math.max(0, base + bonus - g.falseStops * 2 - (g.retries ?? 0) * 2);
    beep(90, 0.25, 'square');
    render(); pressKey();
    later(() => { g.phase = 'stamp'; render(); }, 1100);
  }

  function finish() {
    const note = g.winner === second().id ? '담합 업체를 빼고 정직한 최저가 업체를 골랐어요'
      : g.winner === g.cheapest.id ? '담합 업체를 놓치고 낙찰했어요' : '정직한 업체지만 더 싼 곳이 있었어요';
    onComplete?.(g.s1 + g.s2 + g.s3, note);
  }

  // ---------- 입력 ----------
  body.addEventListener('click', (e) => {
    const b = e.target.closest('[data-p2]');
    if (!b || b.disabled || !g) return;
    act(b.dataset.p2, b.dataset);
  });

  function onKey(e) {
    if (!g || !body.querySelector('.p2')) return;
    if (g.phase === 'mole') {
      const i = KEYS.indexOf(e.code);
      if (i >= 0) { e.preventDefault(); whack(i); }
      return;
    }
    if (e.code === 'Space' && (g.phase === 'check' || g.phase === 'timing')) { e.preventDefault(); if (!e.repeat) act(g.phase === 'check' ? 'halt' : 'press'); return; }
    if (e.code === 'Enter') {
      const next = { intro: 'to-order', moleIntro: 'to-mole' }[g.phase] ?? (g.phase === 'stamp' && g.winner != null ? 'to-after' : null);
      if (next) { e.preventDefault(); act(next); }
    }
    if (g.phase === 'after' && e.code === 'KeyR') start();
  }

  // ---------- 효과 ----------
  function shake() { const el = body.querySelector('.p2'); el?.classList.remove('shake'); void el?.offsetWidth; el?.classList.add('shake'); }
  function pressKey() { body.querySelector('#p2-space')?.classList.add('down'); later(() => body.querySelector('#p2-space')?.classList.remove('down'), 160); }

  let ac = null;
  function beep(freq, dur, type = 'triangle') {
    try {
      ac ??= new AudioContext();
      const o = ac.createOscillator(), v = ac.createGain();
      o.type = type; o.frequency.value = freq;
      v.gain.setValueAtTime(0.08, ac.currentTime);
      v.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
      o.connect(v).connect(ac.destination);
      o.start(); o.stop(ac.currentTime + dur);
    } catch { /* 소리를 못 내도 게임은 계속 */ }
  }

  return { start, stop, get state() { return g; } };
}
