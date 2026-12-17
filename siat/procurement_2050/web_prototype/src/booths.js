import { BIDS, PROJECT, bidScore } from './screens.js';
import { MissionRunner, MISSIONS, MISSION_QUESTS, TODAY } from './missions.js';
import { createNegotiateGame } from './mini/negotiate.js';
import { createDebateGame } from './mini/debate.js';
import { createFactCheckGame } from './mini/factcheck.js';

// 부스 퀘스트: 부스 화면(퀘스트 받는 곳)을 누르면 그 부스의 퀘스트 창이 열린다.
//  0. AI 조달 관제실 — 화면을 누르면 먼저 임무 선택창이 열린다(구매 · 시설공사 · 조달지원 · 비축 · 국유재산 · 나라장터 · 혁신제품 · VR 검수, missions.js).
//  1. (임무 1 구매 단말) 입찰 A·B·C 중 하나를 골라 [검토] 미니게임(서류 대조)으로 확인하고 결재 이유를 고르면 [최종 결재]가 나타난다.
//  2. 홀로 협상실 — [검토] 미니게임(조건 카드 고르기)으로 회의 내용을 정리하고 [회의 결과 정리]로 승인.
//  3. 원격 로봇 작전실 — [VR 접속]하면 헤드셋을 쓰고 창고 나르미로 출고 퀘스트(실제 3D 미니게임)를 한다.
// 퀘스트를 마치면 점수와 함께 다음 부스를 안내한다(nav.js가 isDone으로 다음 업무를 고른다).

export const QUESTS = [
  { id: 'AI_REVIEW', n: 1, title: '입찰 심사 · 낙찰 결재', short: '입찰 A·B·C 중 하나를 골라 검토하고 승인' },
  { id: 'REQUEST', n: 2, title: '화상회의 · 임무별 회의 게임', short: '임무1 협상 줄다리기 · 임무3 설계 변경 회의 · 임무7 발표 팩트체크' },
  { id: 'SUPPLY', n: 3, title: '창고 로봇 · 비축 물자 출고', short: 'VR로 창고 나르미를 조종해 지시서의 비축 물자 3개를 선반에서 찾아 출고' },
];

const ANNOUNCE_DATE = '2040.05.12'; // 입찰 공고일(서류 대조 미니게임 기준)

// 입찰별 서류 6장. photo: 사진 무늬 번호(같으면 같은 사진), bad: 찾아야 하는 이상 서류
const DOCS = {
  A: [
    { t: '납품 실적 1', site: '세종 정부청사 3동', date: '2039.03.08', amt: '12.4억', photo: 11 },
    { t: '납품 실적 2', site: '대전 시립도서관', date: '2038.11.21', amt: '6.1억', photo: 12 },
    { t: '납품 실적 3', site: '청주 교육청', date: '2039.07.02', amt: '8.7억', photo: 13 },
    { t: 'KC 인증서', site: '공기질 센서 HB-7', date: '2039.12.15', amt: '-', photo: 14 },
    { t: '납품 실적 4', site: '공주 보건소', date: '2040.01.10', amt: '3.2억', photo: 15 },
    { t: '재무 확인서', site: '신용등급 A', date: '2040.04.30', amt: '-', photo: 16 },
  ],
  B: [
    { t: '납품 실적 1', site: '부산 항만청사', date: '2039.05.14', amt: '15.2억', photo: 21 },
    { t: '납품 실적 2', site: '울산 시청 별관', date: '2038.09.03', amt: '9.8억', photo: 22, bad: true },
    { t: 'KC 인증서', site: '공조기 MR-900', date: '2039.10.01', amt: '-', photo: 23 },
    { t: '납품 실적 3', site: '창원 과학관', date: '2039.02.27', amt: '11.0억', photo: 24 },
    { t: '납품 실적 4', site: '김해 문화센터', date: '2039.08.19', amt: '10.5억', photo: 22, bad: true },
    { t: '재무 확인서', site: '신용등급 A+', date: '2040.04.28', amt: '-', photo: 26 },
  ],
  C: [
    { t: '납품 실적 1', site: '군산 복지관', date: '2039.06.11', amt: '2.1억', photo: 31 },
    { t: 'KC 인증서', site: '필터 NA-2', date: '2039.09.09', amt: '-', photo: 32 },
    { t: '실적 증명서', site: '익산 체육관', date: '2040.05.19', amt: '4.4억', photo: 33, bad: true },
    { t: '납품 실적 2', site: '전주 어린이집', date: '2038.12.02', amt: '0.9억', photo: 34 },
    { t: '원가 계산서', site: '제안가 38.9억', date: '2040.05.08', amt: '-', photo: 35 },
    { t: '재무 확인서', site: '신용등급 BB', date: '2040.05.02', amt: '-', photo: 36 },
  ],
};

const MEETING = {
  quotes: [
    ['세종시 행정복지센터', '"측정 항목에 초미세먼지(PM2.5)가 꼭 들어가야 해요."'],
    ['품질검사팀', '"KC 인증을 받은 제품만 후보로 올려 주세요."'],
    ['세종시 시설과', '"6월 말까지 120세트가 다 설치돼야 합니다."'],
    ['AI 비서 나르미', '"유사 계약 14건 기준 예상 단가 범위를 정리했어요."'],
  ],
  chips: [
    ['pm25', '초미세먼지(PM2.5) 측정', true],
    ['kc', 'KC 인증 제품만', true],
    ['due', '6월 말 납기 · 설치', true],
    ['qty', '수량 120세트', true],
    ['cheap', '무조건 최저가', false],
    ['import', '인증 없는 해외 직구품', false],
    ['design', '디자인 최우선', false],
    ['skip', '품질검사 생략', false],
  ],
};

// 퀘스트마다 시작 전에 나르미가 들려주는 업무 설명(인수인계). 조달청이 실제로 하는 일 → 이번 업무 → 용어 → 진행 순서
const INTRO = {
  AI_REVIEW: {
    title: '입찰 심사 · 낙찰 결재',
    say: '첫 출근 축하해요! 인수인계는 제가 맡을게요. 오늘 첫 업무는 "이 물건을 어느 업체에서 살까?"를 정하는 일이에요.',
    real: '조달청은 학교 · 시청 같은 공공기관이 필요한 물건을 대신 사 주는 곳이에요. 여러 업체가 "이 가격에 해 드릴게요" 하고 낸 제안을 비교해서, 가장 좋은 업체를 공정하게 뽑아요.',
    task: '세종 스마트행정청사에 들어갈 공기질 관리 시스템을 어느 업체에서 살지, 입찰 A · B · C를 비교해 결정해요. 이 게임에서는 가격 40점 · 기술 35점 · 납기 15점 · ESG 10점으로 매겨요.',
    terms: [
      ['입찰', '업체가 "이 가격에 이렇게 해 드릴게요" 하고 내는 제안'],
      ['낙찰', '여러 제안 중 가장 좋은 업체로 뽑는 것'],
      ['결재', '내용을 확인하고 책임지고 최종 승인하는 것'],
    ],
    steps: ['입찰 카드 하나를 골라요', '[검토]로 제출 서류를 직접 대조해요 (같은 사진이 다른 현장으로 올라왔는지 등)', '결재할 이유를 골라요', '최종 결재 버튼이 나타나요'],
    note: 'AI는 점수를 계산해 추천만 해요. 서류를 확인하고 결정하는 건 사람(여러분)이에요.',
  },
  REQUEST: {
    title: '화상회의 · 임무별 회의 게임',
    say: '화상회의 게임은 어느 임무에서 왔는지에 따라 달라요. 바로 오면 세 회의 중 직접 고를 수 있어요!',
    real: '조달청은 업체와 조건을 협상하고(협상에 의한 계약), 합동토론회에서 여러 의견을 듣고, 혁신제품 발표가 근거 있는지 심사해요.',
    task: '임무1 구매 → 협상 줄다리기(Space 연타 · Enter 합의) / 임무3 조달지원 → 설계 변경 회의(설계안 선택 · 참석자 질문 · 예산과 필수 시설 확인) / 임무7 혁신제품 → 발표 팩트체크(← 사실 · → 과장).',
    terms: [
      ['협상에 의한 계약', '가격만이 아니라 조건을 함께 맞춰 계약하는 방식'],
      ['합동토론회', '설계사무소 · 수요기관 · 전문가가 모여 사업비를 함께 조정하는 회의'],
      ['혁신제품 시범구매', '신기술 제품을 조달청이 먼저 사서 공공기관이 써 보는 제도'],
    ],
    steps: ['게임 설명을 읽고 시작해요', '임무에 맞는 회의 게임을 해요', '결과와 6개월 뒤 모습을 확인해요', '나가기 · 다른 업무 · (임무1 · 7은) VR 납품 검수로 이어가요'],
    note: '무조건 이기거나 무조건 줄이는 게 아니라, 근거 있고 안전한 선택이 높은 점수를 받아요.',
  },
  SUPPLY: {
    title: '창고 로봇 · 비축 물자 출고',
    say: '이번에는 제 동생 나르미-07을 만나러 가요. 먼 창고에 있는 로봇을 VR로 원격 조종해서 물자를 꺼내 줄 거예요.',
    real: '조달청은 위기에 대비해 알루미늄 · 구리 같은 원자재를 미리 사서 쌓아 두고(비축), 값이 오르거나 모자랄 때 꺼내 보내요(출고). 이런 현장 확인에는 피지컬 AI 로봇을 원격으로 써요.',
    task: '출고 지시서에 적힌 비축 물자 3개를 선반에서 찾아 출고 바구니에 담아요. 지시서에 없는 물자를 넣으면 안 돼요.',
    terms: [
      ['비축', '위기에 대비해 물건을 미리 사서 쌓아 두는 것'],
      ['출고', '창고에서 물건을 꺼내 내보내는 것'],
      ['피지컬 AI', '몸(로봇)을 가진 AI. 여기서는 사람이 원격으로 함께 조종해요'],
    ],
    steps: ['[VR 접속]을 눌러 헤드셋을 써요', '선반의 상자 라벨을 보고 지시서의 물자를 찾아요', '상자를 클릭해서 집고 바구니로 가져가요', '바구니를 바라보고 클릭해서 넣어요'],
    note: '창고의 다른 물품도 집어서 옮겨 볼 수 있어요.',
  },
};

// 결재 근거(입찰 심사): 근거를 말할 수 있어야 책임질 수 있다
const REASONS = [
  { id: 'both', label: '가중치 점수와 서류 검토 결과를 함께 봐서', adj: 0 },
  { id: 'cheap', label: '제안가가 가장 낮아서', adj: -10, note: '가격만 본 근거라 감점' },
  { id: 'ai', label: 'AI가 추천해서', adj: -20, note: '책임을 AI에게 넘기는 근거라 큰 감점' },
];

function photoCanvas(seed) {
  const c = document.createElement('canvas');
  c.width = 160; c.height = 100;
  const g = c.getContext('2d');
  let s = seed * 9301 + 49297;
  const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const sky = g.createLinearGradient(0, 0, 0, 100);
  sky.addColorStop(0, `hsl(${200 + r() * 20},60%,${62 + r() * 15}%)`);
  sky.addColorStop(1, '#e9f2f6');
  g.fillStyle = sky; g.fillRect(0, 0, 160, 100);
  g.fillStyle = `hsl(${90 + r() * 40},25%,45%)`; g.fillRect(0, 78, 160, 22);
  const n = 1 + Math.floor(r() * 3);
  for (let i = 0; i < n; i++) {
    const w = 30 + r() * 50, h = 30 + r() * 40, x = 8 + r() * (150 - w);
    g.fillStyle = `hsl(${r() * 40 + 190},${10 + r() * 20}%,${55 + r() * 30}%)`;
    g.fillRect(x, 78 - h, w, h);
    g.fillStyle = 'rgba(40,70,90,0.65)';
    for (let yy = 78 - h + 5; yy < 74; yy += 9) for (let xx = x + 4; xx < x + w - 6; xx += 9) g.fillRect(xx, yy, 5, 5);
  }
  // 옥상 공조기
  g.fillStyle = '#d9dde0'; g.fillRect(20 + r() * 100, 40 + r() * 10, 18, 10);
  return c.toDataURL();
}

export class QuestBook {
  constructor({ app, onComplete }) {
    this.app = app; // aiState, requestState, startVR(pod), warehouseQuest()
    this.onComplete = onComplete;
    this.state = Object.fromEntries([...QUESTS, ...MISSION_QUESTS].map((q) => [q.id, { done: false, score: null, note: '' }]));
    this.runner = new MissionRunner(this); // 임무 선택창과 7개 임무 미니게임
    this.meeting = { picks: new Set(), checked: false, correct: 0, wrong: 0 };
    this.timer = null;
    this.announced = new Set();
    this.photos = new Map();
    this.intro = {}; // 업무 설명을 읽은 퀘스트
    this.reason = null; // 입찰 심사 결재 근거
    this.pendingToast = null; // 퀘스트 창이 열려 있는 동안 밀어 둔 알림

    this.toastEl = document.createElement('div');
    this.toastEl.id = 'quest-toast';
    this.toastEl.className = 'hidden';
    this.tracker = document.createElement('div');
    this.tracker.id = 'quest-tracker';
    document.body.append(this.toastEl, this.tracker);
    // 오늘의 임무 목록 접기: 제목을 누르거나 M 키. 접으면 제목 한 줄만 남는다
    try { this.folded = localStorage.getItem('tracker-folded') === '1'; } catch { this.folded = false; }
    this.tracker.addEventListener('click', (e) => { if (e.target.closest('h4')) this.toggleTracker(); });
    this.renderTracker();
  }

  isDone(id) { return !!this.state[id]?.done; }
  get total() { return Object.values(this.state).reduce((a, s) => a + (s.score ?? 0), 0); }

  // 임무 선택창의 8개 임무 중 끝낸 수
  hubDoneCount() { return MISSIONS.filter((m) => this.state[m.sid].done).length; }

  complete(id, score, note) {
    const st = this.state[id];
    if (st.done) return;
    st.done = true;
    st.score = Math.max(0, Math.min(100, Math.round(score)));
    st.note = note;
    const mission = MISSIONS.find((m) => m.sid === id);
    const q = QUESTS.find((x) => x.id === id) ?? MISSION_QUESTS.find((x) => x.id === id);
    const label = mission ? `임무 ${mission.no}` : `퀘스트 ${q.n}`;
    const left = MISSIONS.length - this.hubDoneCount();
    const avg = Math.round(MISSIONS.reduce((a, m) => a + (this.state[m.sid].score ?? 0), 0) / MISSIONS.length);
    this.toast(`<b>${label} 완료!</b> ${q.title} · <em>${st.score}점</em><br>${note}<br>${left ? `남은 임무 ${left}개 → <b>AI 조달 관제실</b>에서 임무 선택` : `오늘의 임무 모두 완료! 평균 <em>${avg}</em>점`}`, 7);
    this.renderTracker();
    this.onComplete?.(id, st);
  }

  // 부스 조작 구역에 처음 들어오면 퀘스트 도착 알림
  announce(zone) {
    const q = QUESTS.find((x) => x.id === zone);
    if (!q || this.announced.has(q.id) || this.state[q.id].done) return;
    this.announced.add(q.id);
    if (q.id === 'AI_REVIEW') {
      this.toast('<b>📩 임무 선택</b> AI 조달 관제실<br>오늘 할 임무 8개 중 하나를 골라요 — 반짝이는 홀로그램 화면을 눌러 시작', 5);
      return;
    }
    this.toast(`<b>📩 퀘스트 ${q.n} 도착</b> ${q.title}<br>${q.short} — 반짝이는 홀로그램 화면을 눌러 시작`, 5);
  }

  // 퀘스트 창이 열려 있으면 창을 가리지 않게 닫힌 뒤에 보여 준다
  toast(html, sec = 4) {
    if (document.body.classList.contains('panel-open')) {
      this.pendingToast = { html, sec };
      return;
    }
    this.showToast(html, sec);
  }

  flushToast() {
    if (!this.pendingToast) return;
    const { html, sec } = this.pendingToast;
    this.pendingToast = null;
    this.showToast(html, sec);
  }

  showToast(html, sec) {
    this.toastEl.innerHTML = html;
    this.toastEl.classList.remove('hidden', 'show');
    void this.toastEl.offsetWidth;
    this.toastEl.classList.add('show');
    clearTimeout(this.toastT);
    this.toastT = setTimeout(() => this.toastEl.classList.add('hidden'), sec * 1000);
  }

  toggleTracker() {
    this.folded = !this.folded;
    try { localStorage.setItem('tracker-folded', this.folded ? '1' : '0'); } catch { /* 저장 못 해도 동작에는 문제없다 */ }
    this.renderTracker();
  }

  renderTracker() {
    const row = (st, mark, title) => `<li class="${st.done ? 'done' : ''}"><span>${st.done ? '✔' : mark}</span>${title}${st.done ? `<em>${st.score}점</em>` : ''}</li>`;
    const missions = MISSIONS.map((m) => row(this.state[m.sid], m.no, m.tag)).join('');
    // 회의 · 창고 출고(VR 3D)는 임무 선택창 밖의 부스 퀘스트라 "+"로 따로 보여 준다
    const bonus = [['REQUEST', '화상회의 조건 정리'], ['SUPPLY', '창고 출고 (VR 3D)']].map(([id, t]) => row(this.state[id], '+', t)).join('');
    this.tracker.classList.toggle('folded', !!this.folded);
    this.tracker.innerHTML = `<h4 title="누르면 접기 · 펴기 (M)">오늘의 임무 ${this.hubDoneCount()} / ${MISSIONS.length}<span class="fold">${this.folded ? '▸ 펴기' : '▾ 접기'} <kbd>M</kbd></span></h4>${this.folded ? '' : `<ul>${missions}<li class="sep"></li>${bonus}</ul>`}`;
  }

  // ---------- 패널 ----------
  // interaction.js가 부르고, null이면 기본 패널을 쓴다
  renderPanel(owner, sourceName) {
    this.stopTimer();
    if (owner === 'AI_REVIEW') {
      const sel = sourceName.match(/BID_([ABC])$/)?.[1];
      if (sel && !this.app.aiState.decision) this.app.aiState.selected = sel;
      this.app.refreshAiScreens();
      // 홀로그램 알림 창(SCREEN_AI_REVIEW_ALERT_<임무>)을 누르면 그 임무로 바로, 다른 화면은 업무 알림함(8건)을 연다
      const alert = sourceName.match(/ALERT_(\w+)$/)?.[1];
      return (alert && this.runner.openHtml(alert)) || this.runner.hubPanel();
    }
    if (owner === 'REQUEST') return this.needIntro('REQUEST') ? this.introPanel('REQUEST') : this.meetingPanel();
    if (owner === 'SUPPLY' || owner === 'TELEOP') return this.needIntro('SUPPLY') ? this.introPanel('SUPPLY') : this.supplyPanel();
    return null;
  }

  // 처음 여는 퀘스트는 업무 설명부터 보여 준다(이미 끝낸 퀘스트는 건너뜀)
  needIntro(id) { return !this.intro[id] && !this.state[id].done; }

  // 임무 선택창에서 "구매 단말"을 고르면 기존 입찰 심사 퀘스트로 들어간다
  openPurchase(ix) {
    ix.ui.panelBody.innerHTML = this.needIntro('AI_REVIEW') ? this.introPanel('AI_REVIEW') : this.aiPanel();
  }

  // 퀘스트 시작 전 나르미의 업무 설명
  introPanel(id) {
    const t = INTRO[id];
    const n = QUESTS.find((x) => x.id === id).n;
    const terms = t.terms.map(([w, d]) => `<dt>${w}</dt><dd>${d}</dd>`).join('');
    const steps = t.steps.map((s) => `<li>${s}</li>`).join('');
    return `
      <h2><span class="qn">퀘스트 ${n}</span> 업무 안내 — ${t.title}</h2>
      <div class="narmi"><span class="face">나르미</span><p>${t.say}</p></div>
      <p class="note real"><b>조달청은 이런 일을 해요</b><br>${t.real}</p>
      <p class="note"><b>이번 업무</b><br>${t.task}</p>
      <dl class="terms">${terms}</dl>
      <ol class="steps">${steps}</ol>
      <p class="hint">${t.note}</p>
      <div class="actions">${id === 'AI_REVIEW' ? '<button data-action="hub">임무 선택으로</button>' : ''}<button class="primary" data-action="intro-ok" data-quest="${id}">알겠어요, 시작할게요</button></div>`;
  }

  aiPanel() {
    const st = this.app.aiState;
    const q = this.state.AI_REVIEW;
    const cards = BIDS.map((b) => {
      const sc = bidScore(b, st);
      const cls = [b.id === st.selected ? 'sel' : '', st.approved === b.id ? 'won' : '', sc.corrected ? 'corr' : ''].join(' ');
      const badge = st.approved === b.id ? '낙찰' : b.id === st.recommended ? 'AI 추천' : b.flag ? '⚠ 검토 필요' : '';
      return `<button class="bid-card ${cls}" data-action="select" data-bid="${b.id}" ${st.decision === 'approve' ? 'disabled' : ''}>
          <span class="ring" style="--p:${sc.total}"><b>${sc.total.toFixed(1)}</b></span>
          <span class="bid-id">입찰 ${b.id}</span><span class="co">${b.company}</span>
          <span class="price">제안가 ${b.price.toFixed(1)}억</span>
          ${badge ? `<span class="badge">${badge}</span>` : ''}
          ${st.reviewed?.[b.id] ? '<span class="ok">✔ 검토 완료</span>' : ''}
        </button>`;
    }).join('');
    const b = BIDS.find((x) => x.id === st.selected);
    let detail = '<p class="hint">입찰 카드를 눌러 하나를 고르세요.</p>';
    if (b) {
      const sc = bidScore(b, st);
      detail = `<table><thead><tr><th>입찰 ${b.id} · ${b.company}</th><th>가격(40)</th><th>기술(35)</th><th>납기(15)</th><th>ESG(10)</th><th>종합</th></tr></thead>
        <tbody><tr><td>제안가 ${b.price.toFixed(1)}억 원</td><td>${b.priceScore.toFixed(1)}</td><td class="${sc.corrected ? 'amber' : ''}">${sc.tech.toFixed(1)}${sc.corrected ? ` <s>${b.tech.toFixed(1)}</s>` : ''}</td>
        <td>${b.delivery.toFixed(1)}</td><td>${b.esg.toFixed(1)}</td><td><b>${sc.total.toFixed(1)}</b></td></tr></tbody></table>
        <p class="note">${st.reviewed?.[b.id] ? `<b>검토 결과:</b> ${b.review.found}` : `AI 위험 신호: ${b.flag || '없음'} · <b>[검토]</b>를 누르면 서류를 직접 대조하는 미니게임이 시작돼요.`}</p>`;
    }
    const done = st.decision === 'approve';
    // 승인은 바로 누를 수 없다: 입찰 고르기 → 서류 검토 → 결재 이유 고르기를 마쳐야 [최종 결재]가 나타난다
    const reviewed = !!(b && st.reviewed?.[b.id]);
    const steps = [[!!b, '입찰 카드 하나 고르기'], [reviewed, '[검토]로 제출 서류 직접 대조하기'], [!!this.reason, '결재할 이유 고르기']];
    const progress = done ? '' : `<ol class="progress">${steps.map(([ok, t]) => `<li class="${ok ? 'ok' : ''}">${ok ? '✔' : '○'} ${t}</li>`).join('')}</ol>`;
    const reasons = reviewed && !done
      ? `<p class="hint">결재할 이유를 골라 보세요. 이유를 말할 수 있어야 책임질 수 있어요.</p>
         <div class="chips">${REASONS.map((r) => `<button class="chip ${this.reason === r.id ? 'on' : ''}" data-action="reason" data-reason="${r.id}">${r.label}</button>`).join('')}</div>`
      : '';
    const canApprove = !!b && reviewed && !!this.reason && !done;
    return `
      <h2><span class="qn">퀘스트 1</span> AI 입찰 심사 — 골라서 검토하고 결재하세요</h2>
      <p class="meta">${PROJECT} · AI 추천: 입찰 ${st.recommended} (가중치 점수 기준)</p>
      <div class="bid-cards">${cards}</div>
      ${detail}
      ${progress}
      ${reasons}
      <div class="actions">
        <button data-action="hub">임무 선택으로</button>
        <button data-action="intro-show" data-quest="AI_REVIEW">업무 설명 다시 보기</button>
        <button class="review" data-action="review" ${!b || done ? 'disabled' : ''}>🔍 검토 (미니게임)</button>
        <button class="reject" data-action="return" ${done ? 'disabled' : ''}>반려 (재검토)</button>
        ${canApprove ? '<button class="approve" data-action="approve">최종 결재 (승인)</button>' : ''}
      </div>
      <p class="result">${done ? `입찰 ${st.approved} 낙찰 승인 · ${q.score}점 — ${q.note}` : st.decision === 'return' ? '반려됨 — 다시 골라 검토해 보세요.' : ''}</p>`;
  }

  // 홀로 협상실: 어느 임무에서 이어 왔는지(meetingFrom)에 따라 회의 게임이 달라진다. 바로 걸어왔으면 셋 중 직접 고른다
  //  임무1 구매 → 협상 줄다리기 / 임무3 조달지원 → 설계 변경 회의 / 임무7 혁신제품 → 발표 팩트체크
  meetingPanel() {
    setTimeout(() => {
      const host = document.getElementById('nego-host');
      if (!host) return;
      this.nego?.stop();
      const launch = (from) => {
        const make = { purchase: createNegotiateGame, support: createDebateGame, innovation: createFactCheckGame }[from];
        this.nego = make({
          body: host, from, cases: TODAY,
          onComplete: (score, note) => { this.complete('REQUEST', score, note); this.showNegoNext(); },
        });
        this.nego.start();
      };
      if (this.meetingFrom) return launch(this.meetingFrom);
      // 바로 걸어온 경우: 어떤 회의를 할지 고르는 화면
      host.innerHTML = `<div class="ng"><div class="ng-top"><span class="ng-tag">홀로 협상실</span><b>어떤 회의를 해 볼까요?</b><span class="ng-round"></span></div>
        <div class="ng-rounds ng-pick">
          <button data-pick="purchase"><b>임무 1 · 구매</b><span>업체와 가격 · 납기 · 보증 협상</span></button>
          <button data-pick="support"><b>임무 3 · 조달지원</b><span>건물 설계를 바꿔 예산과 필수 시설 지키기</span></button>
          <button data-pick="innovation"><b>임무 7 · 혁신제품</b><span>스타트업 발표 팩트체크</span></button>
        </div></div>`;
      host.querySelectorAll('[data-pick]').forEach((b) => b.addEventListener('click', () => {
        this.meetingFrom = b.dataset.pick; // 끝난 뒤 '이어서 VR 검수' 안내도 고른 임무에 맞춘다
        launch(b.dataset.pick);
      }));
    }, 0);
    return `<div id="nego-host"></div>
      <div class="actions nego-bar"><button data-action="meeting-pick">🔁 회의 다시 고르기</button><button data-action="intro-show" data-quest="REQUEST">업무 설명 다시 보기</button><button data-action="close">✕ 나가기</button></div>`;
  }

  // 협상이 끝나면: 나가기 / 다른 업무 고르기 / (구매 · 혁신제품에서 왔으면) 이어서 VR 납품 검수
  showNegoNext() {
    const bar = document.querySelector('.nego-bar');
    if (!bar) return;
    const vr = this.meetingFrom === 'purchase' || this.meetingFrom === 'innovation';
    bar.outerHTML = `<div class="next-step nego-bar">
        <b>회의 완료! 다음은 어디로 갈까요?</b>
        <span>${vr ? '회의에서 정한 대로 납품된 장비를, VR로 창고 로봇을 조종해 검수 · 수리하고 출고해요.' : '알림함에서 다른 업무를 골라요.'}</span>
        <div class="actions"><button data-action="close">✕ 나가기</button><button data-action="meeting-pick">🔁 다른 회의 하기</button><button data-action="hub">📋 다른 업무 고르기</button>${vr ? '<button class="primary" data-action="m-go" data-to="vr" data-mode="inspect">🥽 이어서 VR 납품 검수로 →</button>' : ''}</div>
      </div>`;
    this.meetingFrom = null;
  }

  oldMeetingPanel() {
    const m = this.meeting;
    const q = this.state.REQUEST;
    const quotes = MEETING.quotes.map(([who, say]) => `<span>${who}</span><b>${say}</b>`).join('');
    const picked = MEETING.chips.filter(([id]) => m.picks.has(id)).map(([, label]) => `<i>${label}</i>`).join('') || '<i class="none">아직 정리한 조건이 없어요</i>';
    return `
      <h2><span class="qn">퀘스트 2</span> 화상회의 — 공기질 센서 구매 조건 정리</h2>
      <p class="meta">참석: 나(조달청) · 세종시 · 품질검사팀 · AI 비서 나르미</p>
      <div class="form">${quotes}</div>
      <p class="note">정리한 조건: <span class="chips-line">${picked}</span>${m.checked ? `<br>맞힌 조건 ${m.correct}/4 · 잘못 넣은 조건 ${m.wrong}개` : ''}</p>
      <div class="actions">
        <button data-action="intro-show" data-quest="REQUEST">업무 설명 다시 보기</button>
        <button data-action="close">✕ 나가기</button>
        ${q.done ? '<button class="primary" data-action="hub">📋 다음 업무 고르기 →</button>' : ''}
        <button class="review" data-action="meeting-game" ${q.done ? 'disabled' : ''}>🔍 검토 (미니게임: 조건 고르기)</button>
        ${m.checked && !q.done ? '<button class="approve" data-action="meeting-approve">회의 결과 정리 (승인)</button>' : ''}
      </div>
      <p class="result">${q.done ? `회의록 2040-MTG-${String(this.app.requestState.count).padStart(4, '0')} 등록 · ${q.score}점 — ${q.note}` : m.checked ? '' : '먼저 [검토]로 꼭 필요한 조건을 골라 보세요. 결과를 확인하면 정리 버튼이 나타나요.'}</p>`;
  }

  supplyPanel() {
    const q = this.state.SUPPLY;
    const wq = this.app.warehouseQuest?.();
    const prog = wq ? `${wq.delivered} / ${wq.total}` : '-';
    return `
      <h2><span class="qn">퀘스트 3</span> 원격 로봇 작전실 — 비축 물자 출고</h2>
      <p class="meta">스마트 비축 창고 · 나르미-07 · 포드 A</p>
      <div class="form">
        <span>할 일</span><b>출고 지시서의 비축 물자 3개를 선반에서 찾아 출고 바구니에 넣기</b>
        <span>지시서</span><b>${wq?.order ? wq.order.map((o) => `${o.done ? '✔' : '□'} ${o.name}`).join(' · ') : '-'}</b>
        <span>조종</span><b>VR 헤드셋 + 햅틱 장갑 착용 → 나르미 1인칭(헬멧 HUD)</b>
        <span>잡기</span><b>상자를 바라보고 마우스 클릭 · 휠로 들어 올리는 높이 조절</b>
        <span>진행</span><b>${prog}</b>
      </div>
      <p class="note">창고의 다른 물품(상자 · 드럼 · 포장 화물)도 클릭으로 집어 어디든 옮길 수 있어요.</p>
      <div class="actions">
        <button data-action="intro-show" data-quest="SUPPLY">업무 설명 다시 보기</button>
        <button class="review" data-action="vr" ${q.done ? 'disabled' : ''}>🥽 VR 접속 (미니게임)</button>
      </div>
      <p class="result">${q.done ? `출고 완료 · ${q.score}점 — ${q.note}` : ''}</p>`;
  }

  // ---------- 버튼 ----------
  // true면 처리함
  onAction(action, data, ix) {
    if (this.runner.onAction(action, data, ix)) return true; // 임무 선택창 · 임무 미니게임
    const st = this.app.aiState;
    const rerender = (html) => { ix.ui.panelBody.innerHTML = html; };
    if (action === 'intro-ok' || action === 'intro-show') {
      const id = data.quest;
      if (action === 'intro-show') {
        rerender(this.introPanel(id)); // 설명을 다시 읽는다(읽음 표시는 그대로)
        return true;
      }
      this.intro[id] = true;
      rerender(id === 'AI_REVIEW' ? this.aiPanel() : id === 'REQUEST' ? this.meetingPanel() : this.supplyPanel());
      return true;
    }
    if (action === 'reason') {
      this.reason = data.reason;
      rerender(this.aiPanel());
      return true;
    }
    if (action === 'select') {
      if (st.decision === 'approve') return true;
      st.selected = data.bid;
      this.reason = null; // 입찰을 바꾸면 결재 이유도 다시 고른다
      this.app.refreshAiScreens();
      rerender(this.aiPanel());
      return true;
    }
    if (action === 'review') {
      if (!st.selected) return true;
      rerender(this.docGame(st.selected, ix));
      this.startDocTimer(st.selected, ix);
      return true;
    }
    if (action === 'doc-flag') {
      data.el.classList.toggle('flag');
      return true;
    }
    if (action === 'doc-done') { this.finishDocGame(st.selected, ix, false); return true; }
    if (action === 'back-ai') { rerender(this.aiPanel()); return true; }
    if (action === 'return') {
      st.decision = 'return';
      ix.pushLog(`반려 — 입찰 ${st.selected ?? '-'} 재검토 요청`);
      this.app.refreshAiScreens();
      rerender(this.aiPanel());
      return true;
    }
    if (action === 'approve') {
      // 검토와 결재 이유가 없으면 승인할 수 없다(버튼도 숨겨져 있지만 한 번 더 막는다)
      if (!st.selected || st.decision === 'approve' || !st.reviewed?.[st.selected] || !this.reason) return true;
      const id = st.selected;
      st.decision = 'approve';
      st.approved = id;
      const [score, note] = aiVerdict(id, st, this.reason);
      ix.pushLog(`최종 승인 — 입찰 ${id} (${score}점)`);
      this.complete('AI_REVIEW', score, note);
      this.app.refreshAiScreens();
      rerender(this.aiPanel());
      return true;
    }
    if (action === 'meeting-game') {
      rerender(this.meetingGame());
      this.startMeetingTimer(ix);
      return true;
    }
    if (action === 'chip') {
      data.el.classList.toggle('on');
      return true;
    }
    if (action === 'meeting-done') { this.finishMeetingGame(ix, false); return true; }
    if (action === 'back-meeting') { rerender(this.meetingPanel()); return true; }
    if (action === 'meeting-pick') { this.nego?.stop(); this.meetingFrom = null; rerender(this.meetingPanel()); return true; } // 회의 고르기 화면으로
    if (action === 'meeting-approve') {
      const m = this.meeting;
      if (!m.checked) return true; // 조건 고르기(검토)를 마쳐야 정리할 수 있다
      this.app.requestState.count += 1;
      this.app.refreshRequestScreens();
      const score = 25 * m.correct - 15 * m.wrong;
      const note = m.correct === 4 && !m.wrong ? '필수 조건 4가지를 정확히 정리했어요' : '빠지거나 잘못 들어간 조건이 있어요';
      this.complete('REQUEST', score, note);
      rerender(this.meetingPanel());
      return true;
    }
    if (action === 'vr') {
      ix.closePanel();
      this.app.startVR?.('A');
      return true;
    }
    return false;
  }

  stopTimer() {
    clearInterval(this.timer);
    this.timer = null;
    this.nego?.stop();
    this.runner.stop();
  }

  // ---------- 미니게임 1: 서류 대조 ----------
  docGame(id) {
    const docs = DOCS[id];
    const cards = docs.map((d, i) => {
      if (!this.photos.has(d.photo)) this.photos.set(d.photo, photoCanvas(d.photo));
      return `<button class="doc" data-action="doc-flag" data-i="${i}">
          <img src="${this.photos.get(d.photo)}" alt="">
          <b>${d.t}</b><span>${d.site}</span><span>발급 ${d.date} · ${d.amt}</span>
        </button>`;
    }).join('');
    return `
      <h2><span class="qn">미니게임</span> 서류 대조 — 입찰 ${id}</h2>
      <p class="meta">입찰 공고일 ${ANNOUNCE_DATE} · <b id="mg-time">30</b>초</p>
      <p class="note">AI가 놓친 이상 서류를 찾아 누르세요. <b>같은 사진이 다른 현장으로</b> 올라와 있거나, <b>공고일 뒤에 발급된</b> 증명서가 이상한 서류예요. 이상이 없으면 아무것도 누르지 않고 [검토 완료].</p>
      <div class="docs">${cards}</div>
      <div class="actions"><button data-action="back-ai">그만두기</button><button class="approve" data-action="doc-done">검토 완료</button></div>
      <p class="result"></p>`;
  }

  startDocTimer(id, ix) {
    let left = 30;
    this.stopTimer();
    this.timer = setInterval(() => {
      left -= 1;
      const el = ix.ui.panelBody.querySelector('#mg-time');
      if (el) el.textContent = String(left);
      if (left <= 0) this.finishDocGame(id, ix, true);
    }, 1000);
  }

  finishDocGame(id, ix, timeout) {
    this.stopTimer();
    const body = ix.ui.panelBody;
    const flagged = [...body.querySelectorAll('.doc')].map((el) => el.classList.contains('flag'));
    const docs = DOCS[id];
    const right = docs.every((d, i) => !!d.bad === flagged[i]);
    body.querySelectorAll('.doc').forEach((el, i) => el.classList.add(docs[i].bad ? 'bad' : 'good'));
    const st = this.app.aiState;
    const b = BIDS.find((x) => x.id === id);
    let msg;
    if (right) {
      st.reviewed = { ...(st.reviewed ?? {}), [id]: true };
      ix.pushLog(`검토 — 입찰 ${id}: ${b.review.found}`);
      const sc = bidScore(b, st);
      msg = `✔ 검토 성공! ${b.review.found}${sc.corrected ? ` → 기술 점수 ${b.tech} → ${sc.tech} 정정, 종합 ${sc.total}` : ''}`;
      this.app.refreshAiScreens();
    } else {
      msg = timeout ? '⏱ 시간 초과 — 빨간 테두리가 이상 서류예요. 다시 검토해 보세요.' : '✖ 이상 서류를 정확히 찾지 못했어요. 빨간 테두리가 이상 서류예요. 다시 검토해 보세요.';
    }
    body.querySelector('.result').textContent = msg;
    body.querySelector('.actions').innerHTML = right
      ? '<button class="approve" data-action="back-ai">입찰 비교로 돌아가기</button>'
      : '<button data-action="back-ai">입찰 비교로</button><button class="review" data-action="review">다시 검토</button>';
  }

  // ---------- 미니게임 2: 조건 카드 고르기 ----------
  meetingGame() {
    const quotes = MEETING.quotes.map(([who, say]) => `<span>${who}</span><b>${say}</b>`).join('');
    const chips = shuffle(MEETING.chips.slice(), 7).map(([id, label]) =>
      `<button class="chip ${this.meeting.picks.has(id) ? 'on' : ''}" data-action="chip" data-chip="${id}">${label}</button>`).join('');
    return `
      <h2><span class="qn">미니게임</span> 조건 카드 고르기</h2>
      <p class="meta">회의에서 참석자가 <b>꼭 필요하다고 한</b> 조건만 고르세요 · <b id="mg-time">40</b>초</p>
      <div class="form">${quotes}</div>
      <div class="chips">${chips}</div>
      <div class="actions"><button data-action="back-meeting">그만두기</button><button class="approve" data-action="meeting-done">정리 완료</button></div>
      <p class="result"></p>`;
  }

  startMeetingTimer(ix) {
    let left = 40;
    this.stopTimer();
    this.timer = setInterval(() => {
      left -= 1;
      const el = ix.ui.panelBody.querySelector('#mg-time');
      if (el) el.textContent = String(left);
      if (left <= 0) this.finishMeetingGame(ix, true);
    }, 1000);
  }

  finishMeetingGame(ix, timeout) {
    this.stopTimer();
    const body = ix.ui.panelBody;
    const m = this.meeting;
    m.picks = new Set([...body.querySelectorAll('.chip.on')].map((el) => el.dataset.chip));
    const need = MEETING.chips.filter((c) => c[2]).map((c) => c[0]);
    m.correct = need.filter((id) => m.picks.has(id)).length;
    m.wrong = [...m.picks].filter((id) => !need.includes(id)).length;
    m.checked = true;
    body.querySelectorAll('.chip').forEach((el) => {
      const good = need.includes(el.dataset.chip);
      el.classList.add(good ? 'good' : 'bad');
    });
    body.querySelector('.result').textContent = `${timeout ? '⏱ 시간 종료 · ' : ''}맞힌 필수 조건 ${m.correct}/4 · 잘못 고른 조건 ${m.wrong}개 (초록 = 필수 조건)`;
    body.querySelector('.actions').innerHTML = '<button data-action="meeting-game">다시 하기</button><button class="approve" data-action="back-meeting">회의 창으로 돌아가기</button>';
  }
}

// 낙찰 결정 채점: 숨은 문제(입찰 B 중복 실적)를 검토로 찾고 실제 최고점(A)을 고르면 만점
function aiVerdict(id, st, reasonId) {
  const sawB = !!st.reviewed?.B;
  let [score, note] = id === 'A'
    ? (sawB ? [100, '검토로 숨은 문제를 찾아내고 실제 최고점 업체를 골랐어요'] : [80, '좋은 선택! 다만 AI 추천(B)을 왜 따르지 않았는지 근거를 남기려면 검토가 필요해요'])
    : id === 'B'
      ? (sawB ? [25, '중복 실적을 알고도 승인했어요 — 감사에서 지적될 결정이에요'] : [50, 'AI 추천만 믿고 승인 — 실적 사진 중복을 놓쳤어요. 다음엔 검토해 보세요'])
      : [35, '위험 신호(유사 실적 부족 · 사후 발급 증명서)가 있는 업체예요'];
  const r = REASONS.find((x) => x.id === reasonId);
  if (r?.adj) { score += r.adj; note += ` · ${r.note}`; }
  return [score, note];
}

function shuffle(a, seed) {
  let s = seed;
  for (let i = a.length - 1; i > 0; i--) {
    s = (s * 9301 + 49297) % 233280;
    const j = Math.floor((s / 233280) * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
