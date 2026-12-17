import * as THREE from 'three';

// SCREEN_* 규약: 로컬 XY 평면, +Z를 향함, UV 0..1, 크기 width_m × height_m.
// 같은 메시에 CanvasTexture 재질을 씌워 UI를 그린다. 데이터는 모두 시연용 임시 값이다.

const FONT = '"Pretendard","Malgun Gothic","Apple SD Gothic Neo","Noto Sans KR",sans-serif';
const ACCENT = { CYAN: '#3fe6ff', AMBER: '#ffb547', GREEN: '#4dffa6' };

// review: 검토(서류 대조 미니게임)에서 드러나는 숨은 사실. tech가 있으면 기술 점수를 그 값으로 정정한다.
export const BIDS = [
  { id: 'A', company: '(주)한빛그린텍', price: 41.8, priceScore: 37.2, tech: 30.1, delivery: 12.5, esg: 6.4, total: 86.2, flag: '',
    review: { found: '서류 이상 없음 — 납품 실적 6건 모두 확인', tech: null } },
  { id: 'B', company: '미래공조시스템(주)', price: 43.5, priceScore: 35.8, tech: 33.6, delivery: 13.8, esg: 8.2, total: 91.4, flag: '',
    review: { found: '납품 실적 사진 2장이 같은 사진 — 다른 현장으로 꾸민 중복 실적', tech: 26.4 } },
  { id: 'C', company: '누리에어솔루션', price: 38.9, priceScore: 40.0, tech: 22.4, delivery: 10.1, esg: 6.4, total: 78.9, flag: '유사 납품 실적 부족',
    review: { found: '실적 증명서 발급일이 입찰 공고일보다 늦음 — 사후 발급 의심', tech: 18.2 } },
];

// 검토 결과를 반영한 점수(검토 전에는 AI가 낸 원래 점수)
export function bidScore(b, state) {
  const r = !!state?.reviewed?.[b.id] && b.review.tech != null;
  const tech = r ? b.review.tech : b.tech;
  return { tech, total: +(b.total - b.tech + tech).toFixed(1), corrected: r };
}
export const PROJECT = '세종 스마트행정청사 공기질 관리 시스템 구매';

export class CanvasScreen {
  constructor(mesh, draw, { ppm = 380, maxPx = 4096, holo } = {}) {
    const ud = mesh.userData;
    const w = ud.width_m ?? 1;
    const h = ud.height_m ?? 1;
    const s = Math.min(ppm, maxPx / Math.max(w, h));
    this.canvas = document.createElement('canvas');
    this.canvas.width = Math.round(w * s);
    this.canvas.height = Math.round(h * s);
    // CPU 캔버스: GPU 가속 캔버스는 WebGL 텍스처로 올릴 때마다 GPU 동기화가 생겨, 자주 다시 그리는 화면이 프레임을 크게 잡아먹는다
    this.ctx = this.canvas.getContext('2d', { willReadFrequently: true });
    this.mesh = mesh;
    this.drawFn = draw;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.flipY = false; // glTF UV 규약(v=0이 위)
    this.texture.anisotropy = 16; // 비스듬히·멀리서 볼 때 글씨가 덜 뭉개지게(GPU 최대치로 자동 제한)
    // 기존 M_Holo_Screen은 다른 화면들과 공유되므로 HoloSystem 등록을 그대로 둔다.
    this.material = new THREE.MeshBasicMaterial({
      name: `UI_${mesh.name}`,
      map: this.texture,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      side: THREE.FrontSide,
    });
    mesh.material = this.material;
    holo?.registerMaterial(this.material, 'canvas');
    this.redraw();
  }

  // 뒤에서 봐도 글씨가 바로 읽히게 같은 그림을 뒷면에도 붙인다(앞면만 그리면 뒤에서는 안 보이고, 양면으로 그리면 거꾸로 보인다)
  twoSided() {
    const back = new THREE.Mesh(this.mesh.geometry, this.material);
    back.name = `${this.mesh.name}_BACK`;
    back.rotation.y = Math.PI;
    back.position.z = -0.004;
    back.raycast = () => {};
    this.mesh.add(back);
    return this;
  }

  redraw() {
    const { ctx, canvas } = this;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    this.drawFn(ctx, canvas.width, canvas.height);
    this.texture.needsUpdate = true;
  }
}

// ---------- 그리기 도우미 ----------
function frame(ctx, w, h, accent) {
  if (ctx.seamless) return; // 이어진 곡면 화면(walls.js)의 한 구간일 때는 바탕 · 테두리를 곡면 화면이 그린다
  if (document.body.classList.contains('future-ui')) {
    // 게임 속 모니터도 같은 남색 유리와 가는 안내선으로 통일한다.
    const radius = Math.min(w, h) * .025;
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#142f47'); bg.addColorStop(1, '#09192b');
    ctx.fillStyle = bg; ctx.beginPath(); ctx.roundRect(0, 0, w, h, radius); ctx.fill();
    ctx.strokeStyle = '#6dcfe459'; ctx.lineWidth = Math.max(1, h * .003);
    ctx.stroke();
    ctx.fillStyle = accent; ctx.fillRect(w * .025, h * .028, w * .09, Math.max(2, h * .006));
    return;
  }
  // 홀로그램 유리: 위는 조금 진하고 아래로 옅어지는 청록 바탕 + 모서리 꺾쇠
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, 'rgba(4, 28, 42, 0.80)');
  bg.addColorStop(1, 'rgba(2, 18, 28, 0.62)');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = accent;
  ctx.globalAlpha = 0.12;
  ctx.lineWidth = 1;
  const step = Math.max(16, Math.round(h / 24));
  for (let x = 0; x < w; x += step) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
  for (let y = 0; y < h; y += step) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
  ctx.globalAlpha = 1;
  const b = Math.max(3, Math.round(h * 0.012));
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = Math.max(1.5, b * 0.5);
  ctx.strokeRect(b / 2, b / 2, w - b, h - b);
  ctx.globalAlpha = 1;
  brackets(ctx, w, h, accent, b);
}

// 네 모서리의 굵은 꺾쇠(아이언맨 HUD 느낌)
function brackets(ctx, w, h, color, b) {
  const L = Math.min(w, h) * 0.12;
  ctx.strokeStyle = color;
  ctx.lineWidth = b * 1.4;
  ctx.beginPath();
  for (const [x, y, sx, sy] of [[b, b, 1, 1], [w - b, b, -1, 1], [b, h - b, 1, -1], [w - b, h - b, -1, -1]]) {
    ctx.moveTo(x, y + sy * L); ctx.lineTo(x, y); ctx.lineTo(x + sx * L, y);
  }
  ctx.stroke();
}

function text(ctx, str, x, y, size, color = '#e8f7ff', weight = 600, align = 'left') {
  ctx.font = `${weight} ${Math.round(size)}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  // 멀리서도 읽히도록 글자 뒤에 어두운 번짐을 깔아 배경과 대비를 높인다
  ctx.shadowColor = 'rgba(0, 8, 14, 0.9)';
  ctx.shadowBlur = size * 0.18;
  ctx.fillText(str, x, y);
  ctx.shadowBlur = 0;
}

// 화면 머리의 날짜 · 시각: 게임 속 오늘(gameNow)을 쓴다(실제 날짜 · 시각을 쓰면 시작 화면 · 벽시계와 어긋난다)
function clock() {
  const t = gameNow();
  return `${t.y}.${pad2(t.m)}.${pad2(t.d)} ${pad2(t.hh)}:${pad2(t.mm)}`;
}

// ---------- 화면별 그리기 ----------
export function drawAiMain(state) {
  return (ctx, w, h) => {
    const c = ACCENT.CYAN;
    frame(ctx, w, h, c);
    const u = h / 100;
    text(ctx, 'AI 입찰·평가 — 공정·투명 심사', 5 * u, 11 * u, 7 * u, c, 800);
    text(ctx, clock(), w - 5 * u, 11 * u, 4.2 * u, '#8fb3c4', 500, 'right');
    text(ctx, `사업: ${PROJECT}`, 5 * u, 19 * u, 4.4 * u, '#cfe9f5', 500);

    const barX = 26 * u, barW = w - barX - 22 * u;
    BIDS.forEach((b, i) => {
      const y = 31 * u + i * 15 * u;
      const rec = b.id === state.recommended;
      const sc = bidScore(b, state);
      text(ctx, `입찰 ${b.id}`, 5 * u, y + 7 * u, 5.4 * u, rec ? c : '#e8f7ff', 700);
      ctx.fillStyle = 'rgba(63,230,255,0.12)';
      ctx.fillRect(barX, y, barW, 9 * u);
      ctx.fillStyle = sc.corrected ? ACCENT.AMBER : rec ? c : 'rgba(232,247,255,0.55)';
      ctx.fillRect(barX, y, barW * (sc.total / 100), 9 * u);
      text(ctx, `${sc.corrected ? '정정 ' : ''}${sc.total.toFixed(1)}`, w - 5 * u, y + 7 * u, 5.4 * u, rec ? c : '#e8f7ff', 700, 'right');
      if (b.flag) text(ctx, `⚠ ${b.flag}`, barX + 1.5 * u, y + 6.6 * u, 3.6 * u, '#3a2600', 700);
    });

    const status = state.decision === 'approve'
      ? [`최종 승인 완료 — 입찰 ${state.approved ?? state.recommended} 낙찰 (담당관 결재)`, ACCENT.GREEN]
      : state.decision === 'return'
        ? ['반려 — 평가 기준 재검토 요청됨', '#ff8a8a']
        : [`AI 추천: 입찰 ${state.recommended} · 사람의 최종 승인을 기다리는 중`, ACCENT.AMBER];
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(5 * u, 80 * u, w - 10 * u, 13 * u);
    text(ctx, status[0], 8 * u, 89 * u, 5 * u, status[1], 700);
  };
}

export function drawBid(bid, state) {
  return (ctx, w, h) => {
    const rec = bid.id === state.recommended;
    const c = rec ? ACCENT.CYAN : '#9fd8e8';
    frame(ctx, w, h, c);
    const u = h / 100;
    text(ctx, `입찰 ${bid.id}`, 6 * u, 24 * u, 17 * u, c, 800);
    text(ctx, bid.company, 6 * u, 40 * u, 9 * u, '#e8f7ff', 600);
    text(ctx, `제안가 ${bid.price.toFixed(1)}억 원`, 6 * u, 58 * u, 9 * u, '#cfe9f5', 500);
    text(ctx, `AI 종합 ${bid.total.toFixed(1)}점`, 6 * u, 78 * u, 11 * u, c, 700);
    text(ctx, rec ? 'AI 추천' : bid.flag ? '⚠ 검토 필요' : '', w - 6 * u, 24 * u, 8 * u, rec ? ACCENT.GREEN : ACCENT.AMBER, 700, 'right');
    text(ctx, '클릭하여 비교', w - 6 * u, 93 * u, 7 * u, '#8fb3c4', 500, 'right');
  };
}

export function drawDesk(state) {
  return (ctx, w, h) => {
    frame(ctx, w, h, ACCENT.CYAN);
    const u = h / 100;
    text(ctx, '평가 가중치  가격 40 · 기술 35 · 납기 15 · ESG 10', 4 * u, 42 * u, 22 * u, '#e8f7ff', 600);
    const s = state.decision === 'approve' ? '결재 완료' : state.decision === 'return' ? '반려됨' : '승인 / 반려 버튼으로 최종 결정';
    text(ctx, s, 4 * u, 82 * u, 22 * u, ACCENT.AMBER, 700);
  };
}

export function drawList(title, lines, accent = ACCENT.CYAN, k = 1) {
  return (ctx, w, h) => {
    frame(ctx, w, h, accent);
    const u = Math.min(w, h) / 100;
    text(ctx, title, 7 * u, 13 * u * k, 8 * u * k, accent, 800);
    const resolved = typeof lines === 'function' ? lines() : lines;
    resolved.forEach((ln, i) => text(ctx, ln, 7 * u, (26 * k + i * 9.5 * k) * u, 5.6 * u * k, '#e8f7ff', 600));
  };
}

// 랙 구역 보관 목록 판: 제목 한 줄 + 품목별 수량("산불 대응 드론 30대"). 줄 수에 맞춰 글자 크기를 정한다
export function drawShelfList(title, linesFn, accent = ACCENT.GREEN) {
  return (ctx, w, h) => {
    const lines = linesFn();
    ctx.fillStyle = 'rgba(3,20,30,0.82)';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = accent;
    ctx.fillRect(0, 0, w, h * 0.04);
    ctx.fillRect(0, h * 0.96, w, h * 0.04);
    const head = h * 0.2;
    text(ctx, title, w * 0.04, h * 0.18, head * 0.82, accent, 800);
    const rows = Math.max(lines.length, 4);
    const rh = (h * 0.76) / rows;
    lines.forEach((ln, i) => {
      const y = h * 0.24 + (i + 1) * rh - rh * 0.22;
      ctx.fillStyle = accent;
      ctx.fillRect(w * 0.04, y - rh * 0.5, rh * 0.18, rh * 0.5);
      let size = rh * 0.7;
      ctx.font = `700 ${size}px ${FONT}`;
      while (ctx.measureText(ln).width > w * 0.9 && size > 8) { size -= 1; ctx.font = `700 ${size}px ${FONT}`; }
      text(ctx, ln, w * 0.04 + rh * 0.4, y, size, '#e8f7ff', 700);
    });
  };
}

export function drawLabel(title, accent) {
  return (ctx, w, h) => {
    ctx.fillStyle = 'rgba(3,20,30,0.6)';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = accent;
    ctx.fillRect(0, h - h * 0.08, w, h * 0.08);
    text(ctx, title, w / 2, h * 0.7, h * 0.58, accent, 800, 'center');
  };
}

export function drawRobotFace(state) {
  return (ctx, w, h) => {
    ctx.fillStyle = 'rgba(0,16,24,0.92)';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = ACCENT.CYAN;
    const eh = state.blink ? h * 0.06 : h * 0.42;
    const ew = w * 0.13;
    const lookX = state.lookX * w * 0.06;
    for (const cx of [w * 0.33, w * 0.67]) {
      ctx.beginPath();
      ctx.roundRect(cx - ew / 2 + lookX, h / 2 - eh / 2, ew, eh, Math.min(ew, eh) / 2);
      ctx.fill();
    }
  };
}

// ---------- round 6: 2040 벽시계 · 업무 진행 현황판 · 화상회의 ----------
const WEEK = ['일', '월', '화', '수', '목', '금', '토'];
const pad2 = (n) => String(n).padStart(2, '0');

// 게임 속 시간: 오전 9시 첫 출근에서 시작해, 오늘의 임무를 끝낸 만큼(진행도)에 비례해 흘러 모두 끝내면 밤 9시가 된다.
// 평소에는 아주 천천히 흐르고, 임무를 끝내면 다음 시각까지 빠르게 감긴다.
export const DAY_START_MIN = 9 * 60;
export const DAY_END_MIN = 21 * 60;
const gameClock = { min: DAY_START_MIN, target: DAY_START_MIN, step: 72, last: null };

// progress: 0(출근) ~ 1(모두 끝냄 = 밤). step: 임무 하나가 흐르게 하는 시간(분)
export function setClockProgress(progress, step = 72) {
  gameClock.target = DAY_START_MIN + Math.max(0, Math.min(1, progress)) * (DAY_END_MIN - DAY_START_MIN);
  gameClock.step = step;
}

// 지금 게임 속 시각(분). 하늘 · 조명이 이 값을 따른다
export function clockMinutes() {
  tickClock();
  return gameClock.min;
}

function tickClock() {
  const now = performance.now();
  const dt = gameClock.last === null ? 0 : Math.min(1, (now - gameClock.last) / 1000);
  gameClock.last = now;
  if (gameClock.min < gameClock.target) gameClock.min = Math.min(gameClock.target, gameClock.min + dt * 40);
  else gameClock.min = Math.min(Math.min(gameClock.target + gameClock.step - 1, DAY_END_MIN), gameClock.min + dt * 0.5);
}

// 게임 속 오늘: 2040년 5월 22일 화요일 첫 출근(시작 화면 intro와 같은 날, 실제 날짜와 무관), 시각은 위의 게임 시간
const GAME_DAY = new Date(2040, 4, 22);
export function gameNow() {
  tickClock();
  const hh = Math.floor(gameClock.min / 60), mm = Math.floor(gameClock.min % 60);
  return { y: 2040, m: 5, d: GAME_DAY.getDate(), wd: WEEK[GAME_DAY.getDay()], hh, mm, ss: Math.floor((gameClock.min % 1) * 60), ms: new Date().getMilliseconds() };
}

export function drawClock() {
  return (ctx, w, h) => {
    const t = gameNow();
    frame(ctx, w, h, ACCENT.CYAN);
    const u = h / 100;
    text(ctx, `${t.y}년 ${t.m}월 ${t.d}일 (${t.wd})`, w / 2, 30 * u, 17 * u, '#cfe9f5', 700, 'center');
    const colon = t.ms < 500 ? ':' : ' '; // 초는 표시하지 않고 콜론만 깜빡인다
    text(ctx, `${pad2(t.hh)}${colon}${pad2(t.mm)}`, w / 2, 84 * u, 52 * u, ACCENT.CYAN, 800, 'center');
    text(ctx, '조달청 2040', 5 * u, 93 * u, 7 * u, '#8fb3c4', 600, 'left');
  };
}

// 업무 진행 현황판: 날짜별로 업무가 단계(요청→공고→심사→계약→납품→검수)를 지나가는 예시. 데이터는 모두 가상.
const STAGES = ['요청', '공고', '심사', '계약', '납품', '검수'];
const CASES = [
  { kind: '물품 구매', title: '푸른산 소방서 · 산불 대응 드론 20대', start: 12, stage: 3.55, note: 'B업체 계약 · 6/3 납품 예정', color: ACCENT.CYAN },
  { kind: '납품 검수', title: '한빛 물류센터 · 드론 출고 전 검수', start: 19, stage: 5.2, note: 'VR 원격 검수 진행 중', color: ACCENT.CYAN },
  { kind: '시설공사', title: '새솔초 체육관 신축 · 120억', start: 8, stage: 2.4, note: '종합심사 · 서류 대조 중', color: ACCENT.AMBER },
  { kind: '조달지원', title: '바다빛시 청소년수련관 설계 검토', start: 15, stage: 2.7, note: '합동토론회 5/23 14:00', color: ACCENT.AMBER },
  { kind: '원자재 비축', title: '니켈 비축분 방출 · 해람국 수출 중단 경보', start: 18, stage: 4.6, note: '중소기업 단지 400톤 출고', color: ACCENT.GREEN },
  { kind: '국유재산', title: '해오름리 소방서 부지 · 현장 실사', start: 16, stage: 2.9, note: '근거 협상 2/3턴', color: ACCENT.GREEN },
  { kind: '나라장터', title: 'AI 거래 감사 · 담합 의심 패턴 3건', start: 20, stage: 2.2, note: '공정조달팀 조사 요청', color: '#ff8a8a' },
];
const TICKER = [
  '09:12  푸른산 소방서 · 산불 드론 20대 계약 체결 (사람 결재)',
  '09:40  나라장터 · 같은 3개 업체가 번갈아 낙찰 — 감사 요청',
  '10:05  해람국 니켈 수출 중단 경보 (확신도 70%) → 뉴스 확인 후 방출 결정',
  '10:31  새솔초 체육관 · 1위 업체 실적 사진 중복 발견, 점수 정정',
  '11:02  한빛 물류센터 · 빈 상자 2개 반려, 18대 인수',
  '11:20  바다빛시 · 스프링클러는 법정 시설이라 유지 — 30억 절감안 확정',
];

export function drawProgressBoard() {
  return (ctx, w, h) => {
    const now = performance.now() / 1000;
    const t = gameNow();
    const u = h / 100;
    frame(ctx, w, h, ACCENT.CYAN);
    text(ctx, '2040 조달 업무 진행 현황', 3 * u, 9 * u, 6.2 * u, ACCENT.CYAN, 800);
    text(ctx, `${t.y}.${pad2(t.m)}.${pad2(t.d)} ${pad2(t.hh)}:${pad2(t.mm)} 기준 · 예시 데이터`, 3 * u, 14.5 * u, 3.2 * u, '#8fb3c4', 500);
    // 오른쪽 위 실시간 카운터 (천천히 늘어남)
    const base = Math.floor(now / 4);
    const counters = [['AI 자동 처리', 1284 + base], ['사람 판단·결재', 37 + Math.floor(base / 6)], ['감사 요청', 3]];
    counters.forEach(([k, v], i) => {
      const x = w - 3 * u - (2 - i) * 24 * u;
      text(ctx, k, x, 7 * u, 2.8 * u, '#8fb3c4', 600, 'right');
      text(ctx, v.toLocaleString('ko-KR'), x, 14 * u, 5.4 * u, i === 1 ? ACCENT.AMBER : '#e8f7ff', 800, 'right');
    });

    // 표 머리: 단계 이름
    const x0 = 48 * u, x1 = w - 30 * u;
    const sx = (s) => x0 + (x1 - x0) * (s / (STAGES.length - 1));
    STAGES.forEach((s, i) => text(ctx, s, sx(i), 21 * u, 3.0 * u, '#8fb3c4', 700, 'center'));
    ctx.fillStyle = 'rgba(63,230,255,0.25)';
    ctx.fillRect(3 * u, 22.8 * u, w - 6 * u, 0.25 * u);

    const rowH = 9.2 * u, top = 25 * u;
    CASES.forEach((c, r) => {
      const y = top + r * rowH;
      // 행 배경 (번갈아)
      if (r % 2 === 0) { ctx.fillStyle = 'rgba(255,255,255,0.03)'; ctx.fillRect(3 * u, y, w - 6 * u, rowH); }
      text(ctx, c.kind, 4 * u, y + 3.9 * u, 2.7 * u, c.color, 800);
      text(ctx, c.title, 4 * u, y + 7.6 * u, 2.8 * u, '#e8f7ff', 600);
      // 진행선: 천천히 앞으로 갔다가 제자리로 (살아 있는 느낌)
      const p = Math.min(STAGES.length - 1, c.stage + 0.08 * Math.sin(now * 0.7 + r));
      const cy = y + rowH / 2;
      ctx.fillStyle = 'rgba(232,247,255,0.12)';
      ctx.fillRect(x0, cy - 0.35 * u, x1 - x0, 0.7 * u);
      const grad = ctx.createLinearGradient(x0, 0, sx(p), 0);
      grad.addColorStop(0, 'rgba(63,230,255,0.15)');
      grad.addColorStop(1, c.color);
      ctx.fillStyle = grad;
      ctx.fillRect(x0, cy - 0.35 * u, sx(p) - x0, 0.7 * u);
      // 흐르는 빛
      const flow = x0 + ((now * 0.25 + r * 0.17) % 1) * (sx(p) - x0);
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.fillRect(flow - 1.2 * u, cy - 0.35 * u, 2.4 * u, 0.7 * u);
      STAGES.forEach((_, i) => {
        const done = i <= Math.floor(p);
        ctx.beginPath();
        ctx.arc(sx(i), cy, 1.1 * u, 0, Math.PI * 2);
        ctx.fillStyle = done ? c.color : 'rgba(232,247,255,0.25)';
        ctx.fill();
      });
      // 지금 단계 깜빡임
      const pulse = 1.6 + 0.8 * (0.5 + 0.5 * Math.sin(now * 4 + r));
      ctx.beginPath();
      ctx.arc(sx(p), cy, pulse * u, 0, Math.PI * 2);
      ctx.strokeStyle = c.color;
      ctx.lineWidth = 0.35 * u;
      ctx.stroke();
      text(ctx, `5/${c.start} 시작`, x1 + 2 * u, y + 3.9 * u, 2.5 * u, '#8fb3c4', 500);
      text(ctx, c.note, x1 + 2 * u, y + 7.6 * u, 2.6 * u, '#cfe9f5', 600);
    });

    // 아래 흐르는 소식 (티커)
    const ty = top + CASES.length * rowH + 4.5 * u;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(3 * u, ty - 4 * u, w - 6 * u, 6 * u);
    ctx.save();
    ctx.beginPath();
    ctx.rect(3 * u, ty - 4 * u, w - 6 * u, 6 * u);
    ctx.clip();
    const line = TICKER.join('      ·      ');
    ctx.font = `600 ${Math.round(3 * u)}px ${FONT}`;
    const lw = ctx.measureText(line).width + 60 * u;
    const off = (now * 9 * u) % lw;
    for (let k = 0; k < 3; k++) text(ctx, line, 4 * u - off + k * lw, ty, 3 * u, '#e8f7ff', 600);
    ctx.restore();
  };
}

// 화상회의 참석자(가상 인물). skin·hair·bg는 영상 속 사람·방 색, line은 자막으로 나오는 발언
const PEOPLE = [
  { name: '바다빛시 담당자', tag: '수요기관', color: ACCENT.AMBER, photo: 'faces/officer.jpg', skin: '#f1c7a5', hair: '#3b2a22', bg: ['#2b3a4a', '#1a2430'], line: '수련관 2층 강당은 학생 300명이 써요. 비상구 폭이 꼭 넉넉해야 해요.' },
  { name: '설계사', tag: '설계', color: '#c9a7ff', photo: 'faces/architect.jpg', skin: '#e9b98f', hair: '#1f1a17', bg: ['#3a2f45', '#221b2b'], line: '비상구를 1.8 m로 넓히면 공사비가 약 3% 늘어납니다. 도면 공유할게요.' },
  { name: '외부 안전 전문가', tag: '안전', color: ACCENT.GREEN, photo: 'faces/safety.jpg', skin: '#d9a982', hair: '#7a7a7a', bg: ['#24403a', '#152622'], line: '학생 시설은 대피 시간이 중요합니다. 넓히는 쪽을 권합니다.' },
  { name: 'AI 조수 나르미', tag: 'AI', color: ACCENT.CYAN, robot: true, bg: ['#123040', '#0a1b25'], line: '유사 시설 14곳 기준, 1.8 m 비상구가 표준이에요. 예산 범위 안입니다.' },
];
const CALL_START = performance.now();

// 영상 타일 하나: 방 배경 + 사람(또는 로봇) + 이름표. talk: 말하는 중이면 입이 움직인다
// 참석자 사진(AI로 만든 가상 인물, public/faces). 불러오기 전이나 실패하면 그림 얼굴로 그린다
const PHOTOS = new Map();
function photoOf(p) {
  if (!p.photo) return null;
  let img = PHOTOS.get(p.photo);
  if (!img) {
    img = new Image();
    img.src = `${import.meta.env.BASE_URL}${p.photo}`;
    PHOTOS.set(p.photo, img);
  }
  return img.complete && img.naturalWidth ? img : null;
}

function drawPerson(ctx, p, x, y, w, h, now, talk, idx) {
  const img = photoOf(p);
  if (img) {
    // 칸을 꽉 채우도록 잘라 그린다(cover). 말할 때는 아주 살짝 움직여 생방송 느낌
    const s = Math.max(w / img.naturalWidth, h / img.naturalHeight) * (talk ? 1.02 + 0.006 * Math.sin(now * 2.3) : 1.0);
    const dw = img.naturalWidth * s, dh = img.naturalHeight * s;
    ctx.save();
    ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
    ctx.restore();
    return;
  }
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, p.bg[0]); g.addColorStop(1, p.bg[1]);
  ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  // 방 소품: 창문 빛과 선반
  ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.fillRect(x + w * 0.08, y + h * 0.12, w * 0.22, h * 0.32);
  ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(x + w * 0.66, y + h * 0.3, w * 0.28, h * 0.03);
  const bob = Math.sin(now * 1.3 + idx) * h * 0.006 + (talk ? Math.sin(now * 7) * h * 0.004 : 0);
  const cx = x + w / 2, r = Math.min(w, h) * 0.17, hy = y + h * 0.47 + bob;
  // 어깨(옷)
  ctx.fillStyle = p.robot ? '#e8eef2' : p.color;
  ctx.beginPath(); ctx.ellipse(cx, y + h * 1.0, r * 2.3, r * 1.55, 0, Math.PI, 0); ctx.fill();
  // 얼굴
  ctx.fillStyle = p.robot ? '#f4f7f9' : p.skin;
  ctx.beginPath(); ctx.arc(cx, hy, r, 0, Math.PI * 2); ctx.fill();
  if (p.robot) {
    // 나르미: 고글 바이저 + 귀
    ctx.fillStyle = '#f4f7f9';
    ctx.beginPath(); ctx.arc(cx - r * 0.75, hy - r * 0.8, r * 0.28, 0, Math.PI * 2); ctx.arc(cx + r * 0.75, hy - r * 0.8, r * 0.28, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#123040'; ctx.fillRect(cx - r * 0.8, hy - r * 0.3, r * 1.6, r * 0.5);
  } else {
    // 머리카락
    ctx.fillStyle = p.hair;
    ctx.beginPath(); ctx.arc(cx, hy - r * 0.15, r * 1.04, Math.PI * 1.05, Math.PI * 1.95); ctx.fill();
  }
  // 눈: 가끔 깜빡임
  const blink = (now + idx * 1.7) % 4 < 0.12;
  ctx.fillStyle = p.robot ? ACCENT.CYAN : '#1b1b1b';
  for (const s of [-1, 1]) {
    ctx.beginPath(); ctx.ellipse(cx + s * r * 0.36, hy - r * 0.05, r * 0.09, blink ? r * 0.015 : r * 0.11, 0, 0, Math.PI * 2); ctx.fill();
  }
  // 입: 말할 때 열렸다 닫혔다
  const open = talk ? (0.04 + 0.12 * Math.abs(Math.sin(now * 11 + Math.sin(now * 3)))) : 0.02;
  ctx.fillStyle = p.robot ? ACCENT.CYAN : '#7a2f2f';
  ctx.beginPath(); ctx.ellipse(cx, hy + r * 0.45, r * 0.22, r * open + 1, 0, 0, Math.PI * 2); ctx.fill();
}

// ---------- 협상실 벽 화면용 미래형 HUD 조각 ----------
// 벽 전체를 덮는 화면이라 바탕을 불투명하게 깔고(뒤 벽이 비쳐 뿌옇게 보이지 않게) 그 위에 홀로그램 장식을 얹는다.
function wallBase(ctx, w, h, accent) {
  if (ctx.seamless) return; // 이어진 곡면 벽 화면(walls.js)의 한 구간으로 그릴 때는 바탕·테두리를 벽이 그린다
  ctx.fillStyle = '#03111b';
  ctx.fillRect(0, 0, w, h);
  frame(ctx, w, h, accent);
  const now = performance.now() / 1000;
  // 아래로 천천히 지나가는 스캔 띠
  const sy = ((now * 0.12) % 1) * h;
  const g = ctx.createLinearGradient(0, sy - h * 0.06, 0, sy);
  g.addColorStop(0, 'rgba(63,230,255,0)');
  g.addColorStop(1, 'rgba(63,230,255,0.10)');
  ctx.fillStyle = g;
  ctx.fillRect(0, sy - h * 0.06, w, h * 0.06);
}

// 꺾쇠 테두리 상자(패널)
function hudBox(ctx, x, y, w, h, color, label, u) {
  ctx.fillStyle = 'rgba(8,34,50,0.85)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = color; ctx.globalAlpha = 0.35; ctx.lineWidth = 0.25 * u;
  ctx.strokeRect(x, y, w, h);
  ctx.globalAlpha = 1; ctx.lineWidth = 0.6 * u;
  const c = Math.min(w, h) * 0.12;
  for (const [cx, cy, dx, dy] of [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]]) {
    ctx.beginPath(); ctx.moveTo(cx + dx * c, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + dy * c); ctx.stroke();
  }
  if (label) text(ctx, label, x + 1.6 * u, y + 4.2 * u, 2.9 * u, color, 800);
}

// 둥근 게이지(합의도 등)
function ring(ctx, cx, cy, r, v, color, u, label) {
  ctx.lineWidth = r * 0.18;
  ctx.strokeStyle = 'rgba(143,179,196,0.2)';
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = color;
  ctx.beginPath(); ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * v); ctx.stroke();
  text(ctx, `${Math.round(v * 100)}%`, cx, cy + r * 0.25, r * 0.7, '#ffffff', 800, 'center');
  if (label) text(ctx, label, cx, cy + r * 1.75, r * 0.42, '#9fc3d4', 700, 'center');
}

// 오디오 파형
function wave(ctx, x, y, w, h, color, now, amp = 1) {
  ctx.strokeStyle = color; ctx.lineWidth = Math.max(1, h * 0.06);
  ctx.beginPath();
  for (let i = 0; i <= 80; i++) {
    const t = i / 80;
    const v = Math.sin(t * 22 + now * 7) * Math.sin(t * 5.3 - now * 2.1) * Math.sin(t * Math.PI) * amp;
    const px = x + t * w, py = y + h / 2 + v * h * 0.45;
    if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
  }
  ctx.stroke();
}

export function drawVideoCall() {
  return (ctx, w, h) => {
    const now = performance.now() / 1000;
    const t = gameNow();
    const u = h / 100;
    wallBase(ctx, w, h, ACCENT.AMBER);
    // 맨 위: 회의 제목 · 보안 연결 · 녹화 · 경과 시간
    const el = Math.floor((performance.now() - CALL_START) / 1000) + 754;
    text(ctx, '화상회의 · 청소년수련관 설계 검토', 2.5 * u, 7.5 * u, 4.6 * u, ACCENT.AMBER, 800);
    const recOn = Math.floor(now * 1.5) % 2 === 0;
    text(ctx, `🔒 E2E 암호화 · 지연 ${12 + Math.round(Math.sin(now) * 3)}ms   ${recOn ? '●' : '○'} REC ${pad2(Math.floor(el / 60))}:${pad2(el % 60)}   ${t.y}.${pad2(t.m)}.${pad2(t.d)}`, w - 2.5 * u, 7.5 * u, 3.1 * u, '#ff9a9a', 700, 'right');

    const wide = w / h > 1.9;
    const top = 10.5 * u, bottom = h - 18 * u;
    const aiW = wide ? w * 0.2 : 0;
    const right = w - aiW - (wide ? 2 * u : 0);
    const mainW = (right - 2.5 * u) * 0.78;
    const mainH = bottom - top;
    const speaking = Math.floor(now / 5) % PEOPLE.length;
    const p = PEOPLE[speaking];
    const mx = 2.5 * u;
    drawPerson(ctx, p, mx, top, mainW, mainH, now, true, speaking);
    // 말하는 사람 테두리 + 얼굴 인식 꺾쇠 + 이름표
    ctx.strokeStyle = p.color; ctx.lineWidth = 0.6 * u; ctx.strokeRect(mx, top, mainW, mainH);
    const fx = mx + mainW * 0.38, fy = top + mainH * 0.12, fw = mainW * 0.24, fh = mainH * 0.55;
    ctx.strokeStyle = 'rgba(63,230,255,0.8)'; ctx.lineWidth = 0.35 * u;
    const c = fw * 0.15;
    for (const [cx, cy, dx, dy] of [[fx, fy, 1, 1], [fx + fw, fy, -1, 1], [fx, fy + fh, 1, -1], [fx + fw, fy + fh, -1, -1]]) {
      ctx.beginPath(); ctx.moveTo(cx + dx * c, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + dy * c); ctx.stroke();
    }
    text(ctx, 'ID 확인 · 발언 중', fx + fw / 2, fy - 1.2 * u, 2.4 * u, '#5ff0ff', 700, 'center');
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(mx, bottom - 6 * u, mainW, 6 * u);
    text(ctx, `${p.name} · ${p.tag}`, mx + 1.6 * u, bottom - 1.8 * u, 3.4 * u, '#ffffff', 700);
    wave(ctx, mx + mainW - 26 * u, bottom - 5.5 * u, 24 * u, 5 * u, p.color, now);

    // 나머지 참석자(오른쪽 세로 썸네일)
    const others = PEOPLE.map((q, i) => i).filter((i) => i !== speaking);
    const tx = mx + mainW + 1.6 * u, tw = right - tx, th = (mainH - 2 * 1.6 * u) / 3;
    others.forEach((i, k) => {
      const ty = top + k * (th + 1.6 * u);
      drawPerson(ctx, PEOPLE[i], tx, ty, tw, th, now, false, i);
      ctx.strokeStyle = 'rgba(232,247,255,0.3)'; ctx.lineWidth = 0.3 * u; ctx.strokeRect(tx, ty, tw, th);
      ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(tx, ty + th - 4.2 * u, tw, 4.2 * u);
      text(ctx, PEOPLE[i].name, tx + 1.2 * u, ty + th - 1.3 * u, 2.6 * u, '#e8f7ff', 600);
    });

    // AI 분석 패널(넓은 벽일 때)
    if (wide) {
      const ax = w - aiW - 1.5 * u;
      hudBox(ctx, ax, top, aiW, mainH * 0.42, ACCENT.CYAN, 'AI 실시간 분석 · 발언 비율', u);
      const share = [0.34, 0.27, 0.21, 0.18];
      PEOPLE.forEach((q, i) => {
        const yy = top + 8 * u + i * 5.6 * u;
        text(ctx, q.name.replace(' 담당자', ''), ax + 1.6 * u, yy + 2.4 * u, 2.4 * u, '#cfe9f5', 600);
        const bx = ax + aiW * 0.5, bw = aiW * 0.42;
        ctx.fillStyle = 'rgba(63,230,255,0.15)'; ctx.fillRect(bx, yy, bw, 2.8 * u);
        ctx.fillStyle = q.color; ctx.fillRect(bx, yy, bw * (share[i] + 0.02 * Math.sin(now + i)), 2.8 * u);
      });
      const gy = top + mainH * 0.42 + 1.6 * u, gh = mainH * 0.58 - 1.6 * u;
      hudBox(ctx, ax, gy, aiW, gh, ACCENT.GREEN, '합의도 · 핵심 쟁점', u);
      ring(ctx, ax + aiW * 0.28, gy + gh * 0.42, Math.min(aiW * 0.16, gh * 0.22), 0.72 + 0.04 * Math.sin(now * 0.7), ACCENT.GREEN, u, '합의도');
      const tags = ['비상구 1.8m', '공사비 +3%', '대피 시간', '학생 300명'];
      tags.forEach((tg, i) => {
        const yy = gy + 9 * u + i * 5.4 * u;
        ctx.strokeStyle = i === speaking % tags.length ? ACCENT.AMBER : 'rgba(143,179,196,0.5)';
        ctx.lineWidth = 0.3 * u;
        ctx.strokeRect(ax + aiW * 0.54, yy, aiW * 0.42, 4.2 * u);
        text(ctx, `# ${tg}`, ax + aiW * 0.56, yy + 3 * u, 2.4 * u, '#e8f7ff', 700);
      });
    }

    // 실시간 자막(글자가 하나씩 나타남)
    const shown = Math.min(p.line.length, Math.floor(((now % 5) / 3.2) * p.line.length));
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(2.5 * u, bottom + 1.2 * u, w - 5 * u, 7.5 * u);
    text(ctx, `AI 자막  ${p.line.slice(0, shown)}${Math.floor(now * 2) % 2 ? '▌' : ''}`, 4 * u, bottom + 6.4 * u, 3.6 * u, '#ffffff', 600);
    // 아래 도구 막대
    const tools = ['🎤 음소거', '📷 카메라', '🖥 화면 공유', '💬 채팅 3', '📝 AI 회의록', '🌐 실시간 번역'];
    tools.forEach((t2, i) => text(ctx, t2, 4 * u + i * (w - 26 * u) / tools.length, h - 3.6 * u, 3 * u, '#cfe9f5', 600));
    text(ctx, '나가기', w - 4 * u, h - 3.6 * u, 3.2 * u, '#ff8a8a', 800, 'right');
  };
}

// 왼쪽 벽: 공유 자료(수련관 2층 평면도) — 비상구가 깜빡이고 대피 경로가 흐른다
export function drawSharedDoc() {
  return (ctx, w, h) => {
    const now = performance.now() / 1000;
    const u = h / 100;
    wallBase(ctx, w, h, ACCENT.CYAN);
    text(ctx, '화면 공유 · 설계사', 3 * u, 8 * u, 3.4 * u, '#9fc3d4', 700);
    text(ctx, '바다빛시 청소년수련관 2층 평면도', 3 * u, 15 * u, 5.6 * u, ACCENT.CYAN, 800);
    // 평면도
    const x0 = 5 * u, y0 = 22 * u, pw = w - 10 * u, ph = h * 0.5;
    ctx.strokeStyle = 'rgba(63,230,255,0.85)'; ctx.lineWidth = 0.5 * u;
    ctx.strokeRect(x0, y0, pw, ph);
    ctx.lineWidth = 0.3 * u; ctx.strokeStyle = 'rgba(63,230,255,0.5)';
    const rooms = [[0, 0, 0.55, 1, '강당 (학생 300명)'], [0.55, 0, 0.45, 0.5, '세미나실'], [0.55, 0.5, 0.25, 0.5, '창고'], [0.8, 0.5, 0.2, 0.5, '계단']];
    for (const [rx, ry, rw, rh, name] of rooms) {
      ctx.strokeRect(x0 + rx * pw, y0 + ry * ph, rw * pw, rh * ph);
      text(ctx, name, x0 + (rx + rw / 2) * pw, y0 + (ry + rh / 2) * ph, 3 * u, '#cfe9f5', 700, 'center');
    }
    // 비상구(깜빡임) + 흐르는 대피 화살표
    const blink = Math.floor(now * 2) % 2 === 0;
    for (const [ex, ey] of [[0, 0.5], [0.55, 1]]) {
      ctx.fillStyle = blink ? '#4dffa6' : 'rgba(77,255,166,0.35)';
      ctx.fillRect(x0 + ex * pw - 1.2 * u, y0 + ey * ph - 3 * u, 2.4 * u, 6 * u);
    }
    text(ctx, '비상구 1.8 m (변경안)', x0 + 2 * u, y0 + ph * 0.5 - 4 * u, 2.8 * u, '#4dffa6', 800);
    ctx.fillStyle = '#4dffa6';
    for (let k = 0; k < 6; k++) {
      const f = ((now * 0.25 + k / 6) % 1);
      ctx.beginPath(); ctx.arc(x0 + pw * (0.3 - f * 0.28), y0 + ph * 0.5, 0.8 * u, 0, Math.PI * 2); ctx.fill();
    }
    // 아래: 비교 표
    const by = y0 + ph + 5 * u;
    hudBox(ctx, x0, by, pw * 0.48, h - by - 5 * u, ACCENT.AMBER, '현재안', u);
    hudBox(ctx, x0 + pw * 0.52, by, pw * 0.48, h - by - 5 * u, ACCENT.GREEN, '변경안 (AI 추천 + 안전 검토)', u);
    text(ctx, '비상구 1.2 m · 대피 4분 10초', x0 + 1.6 * u, by + 10 * u, 3 * u, '#ffffff', 700);
    text(ctx, '비상구 1.8 m · 대피 2분 40초', x0 + pw * 0.52 + 1.6 * u, by + 10 * u, 3 * u, '#ffffff', 700);
    text(ctx, '공사비 +3% (예산 범위 안)', x0 + pw * 0.52 + 1.6 * u, by + 15 * u, 2.6 * u, '#4dffa6', 700);
  };
}

// 오른쪽 벽: AI 회의록 — 발언이 한 줄씩 쌓이고 결정 사항에 체크가 붙는다
export function drawMinutes() {
  return (ctx, w, h) => {
    const now = performance.now() / 1000;
    const u = h / 100;
    wallBase(ctx, w, h, ACCENT.GREEN);
    text(ctx, 'AI 회의록 · 실시간', 3 * u, 8 * u, 3.4 * u, '#9fc3d4', 700);
    text(ctx, '오늘의 결정 사항', 3 * u, 15 * u, 5.6 * u, ACCENT.GREEN, 800);
    const shown = Math.floor(now / 5) % (PEOPLE.length + 1);
    const lx = 4 * u;
    let y = 22 * u;
    PEOPLE.forEach((q, i) => {
      if (i > shown) return;
      ctx.fillStyle = q.color; ctx.fillRect(lx, y, 0.8 * u, 9 * u);
      text(ctx, q.name, lx + 2 * u, y + 3 * u, 2.8 * u, q.color, 800);
      const words = q.line;
      const half = Math.ceil(words.length / 2);
      text(ctx, words.slice(0, half), lx + 2 * u, y + 6.4 * u, 2.6 * u, '#e8f7ff', 600);
      text(ctx, words.slice(half), lx + 2 * u, y + 9.4 * u, 2.6 * u, '#e8f7ff', 600);
      y += 12.5 * u;
    });
    const dy = h - 26 * u;
    hudBox(ctx, lx, dy, w - 8 * u, 21 * u, ACCENT.GREEN, '결정 · 할 일', u);
    const items = [['비상구 1.8 m로 설계 변경', shown >= 2], ['공사비 3% 증액 검토', shown >= 1], ['안전 전문가 최종 확인', shown >= 3]];
    items.forEach(([tx, ok], i) => text(ctx, `${ok ? '✔' : '□'} ${tx}`, lx + 2 * u, dy + 10 * u + i * 4.6 * u, 3 * u, ok ? '#4dffa6' : '#cfe9f5', 700));
  };
}

export function drawMeetingConsole() {
  return (ctx, w, h) => {
    frame(ctx, w, h, ACCENT.AMBER);
    const u = h / 100;
    text(ctx, '화상회의 콘솔', 5 * u, 30 * u, 18 * u, ACCENT.AMBER, 800);
    text(ctx, '참여자 4명 · 팀채팅 3개 · 안건 2개', 5 * u, 58 * u, 11 * u, '#e8f7ff', 600);
    text(ctx, '클릭해서 회의 참여', 5 * u, 86 * u, 12 * u, '#8fb3c4', 600);
  };
}

export { ACCENT };

// ---- 로비 전시 화면: 조달 상식 슬라이드 (7초마다 넘어감) ----
export const EXHIBITS = {
  exhibit_nw: {
    title: '조달청, 이런 일을 해요',
    accent: ACCENT.CYAN,
    slides: [
      ['조달청은 무슨 일을 할까?', '학교·소방서·병원이 쓰는 물건과 공사를', '나라를 대신해 사고 계약해요.'],
      ['나라장터', '공공기관의 입찰·구매가 모이는 온라인 장터.', '누구나 같은 조건으로 공정하게 경쟁해요.'],
      ['혁신제품 시범구매', '새 기술 제품을 조달청이 먼저 사서', '공공기관 현장에서 써 보며 검증해요.'],
      ['원자재 비축', '알루미늄·구리 같은 원자재를 미리 쌓아 두고', '공급 위기 때 기업에 풀어 줘요.'],
      ['공정조달', '서류만 있는 페이퍼컴퍼니 같은 불공정 업체를', '찾아내 입찰에서 막아요.'],
      ['품질 검사', '납품된 물건이 약속한 품질인지', '조달품질원이 꼼꼼히 검사해요.'],
      ['2040년의 조달청', 'AI가 비교·정리하고 로봇이 현장을 뛰지만,', '최종 판단과 책임은 사람이 져요.'],
    ],
  },
  exhibit_s_w: {
    title: '조달의 세 가지 약속',
    accent: ACCENT.AMBER,
    slides: [
      ['싸게', '같은 품질이면', '세금을 아끼는 쪽으로'],
      ['빠르게', '필요한 곳에', '제때 도착하도록'],
      ['바르게', '누구에게나 공정하게,', '기록은 투명하게'],
    ],
  },
  exhibit_s_e: {
    title: '오늘의 체험 안내',
    accent: ACCENT.GREEN,
    slides: [
      ['① AI 조달 관제실', '북쪽 · AI가 비교한 입찰을', '검토하고 결재해요'],
      ['② 홀로 협상실', '서쪽 · 기관과 화상회의로', '구매 조건을 맞춰요'],
      ['③ 원격 로봇 작전실', '동쪽 · VR 포드에서', '창고 로봇을 조종해요'],
    ],
  },
};

export function drawFacts(ex) {
  return (ctx, w, h) => {
    frame(ctx, w, h, ex.accent);
    const u = h / 100;
    const i = Math.floor(Date.now() / 7000) % ex.slides.length;
    const [head, ...lines] = ex.slides[i];
    const wide = w / h > 1.4;
    text(ctx, ex.title, 6 * u, 15 * u, (wide ? 8 : 9) * u, '#8fb3c4', 700);
    text(ctx, head, 6 * u, (wide ? 38 : 40) * u, (wide ? 15 : 14) * u, ex.accent, 800);
    lines.forEach((ln, k) => text(ctx, ln, 6 * u, (wide ? 58 : 60) * u + k * (wide ? 13 : 14) * u, (wide ? 9.5 : 10) * u, '#e8f7ff', 500));
    // 아래쪽 점: 지금 몇 번째 슬라이드인지
    ex.slides.forEach((_, k) => {
      ctx.fillStyle = k === i ? ex.accent : 'rgba(143,179,196,0.4)';
      ctx.beginPath(); ctx.arc(w - (ex.slides.length - k) * 5 * u, 91 * u, 1.6 * u, 0, Math.PI * 2); ctx.fill();
    });
  };
}

// ---------- round 7: 아이언맨 홀로그램 입찰 화면 ----------
// 바탕은 거의 투명하고 선·글씨만 빛난다. 점수 고리와 회전 눈금은 15 fps로 다시 그려 움직인다.
// alerts: () => [{ lv, short, done, score }] — 이 화면 아래쪽에 나눠 띄우는 "오늘 들어온 일"(없으면 입찰 비교만 크게)
export function drawHoloBid(bid, state, alerts) {
  return (ctx, w, h) => {
    const now = performance.now() / 1000;
    const sel = state.selected === bid.id;
    const rec = bid.id === state.recommended;
    const sc = bidScore(bid, state);
    const c = sc.corrected ? ACCENT.AMBER : sel ? ACCENT.GREEN : ACCENT.CYAN;
    const u = h / 100;
    const g = ctx.createRadialGradient(w / 2, h / 2, h * 0.1, w / 2, h / 2, w * 0.7);
    g.addColorStop(0, 'rgba(8,70,96,0.78)');
    g.addColorStop(1, 'rgba(4,36,56,0.58)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    // 육각 점 격자
    ctx.fillStyle = 'rgba(120,240,255,0.16)';
    for (let y = 6 * u; y < h; y += 6 * u) {
      for (let x = (Math.round(y / (6 * u)) % 2) * 3 * u; x < w; x += 6 * u) ctx.fillRect(x, y, 0.6 * u, 0.6 * u);
    }
    // 흐르는 스캔 줄
    const sy = ((now * 0.35) % 1) * h;
    ctx.fillStyle = 'rgba(160,250,255,0.18)';
    ctx.fillRect(0, sy, w, 1.2 * u);
    brackets(ctx, w, h, c, Math.max(2, h * 0.012));

    // 위 40%: 오늘 들어온 일(임무가 먼저) · 아래 60%: 그 일에 쓰이는 입찰 비교
    const top = h * 0.4, ub = (h * 0.6) / 100;
    ctx.save();
    ctx.translate(0, top);

    text(ctx, `입찰 ${bid.id}`, 5 * ub, 20 * ub, 15 * ub, c, 800);
    text(ctx, bid.company, 5 * ub, 33 * ub, 7.5 * ub, '#e8f7ff', 700);
    text(ctx, `제안가 ${bid.price.toFixed(1)}억 원`, 5 * ub, 44 * ub, 6.2 * ub, '#cfe9f5', 500);
    // 항목 막대(가격 40 · 기술 35 · 납기 15 · ESG 10)
    const items = [['가격', bid.priceScore, 40], ['기술', sc.tech, 35], ['납기', bid.delivery, 15], ['ESG', bid.esg, 10]];
    items.forEach(([k, v, max], i) => {
      const y = 53 * ub + i * 9.5 * ub;
      text(ctx, k, 5 * ub, y + 4.6 * ub, 4.6 * ub, '#8fb3c4', 600);
      ctx.fillStyle = 'rgba(63,230,255,0.14)';
      ctx.fillRect(16 * ub, y, 42 * ub, 5 * ub);
      const k2 = 0.92 + 0.08 * Math.sin(now * 3 + i);
      ctx.fillStyle = k === '기술' && sc.corrected ? ACCENT.AMBER : c;
      ctx.fillRect(16 * ub, y, 42 * ub * (v / max) * k2, 5 * ub);
      text(ctx, v.toFixed(1), 61 * ub, y + 4.6 * ub, 4.6 * ub, '#e8f7ff', 700);
    });
    // 오른쪽 점수 고리
    const cx = w - 30 * ub, cy = 52 * ub, R = 24 * ub;
    ctx.lineWidth = 3 * ub;
    ctx.strokeStyle = 'rgba(63,230,255,0.15)';
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = c;
    ctx.beginPath(); ctx.arc(cx, cy, R, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (sc.total / 100)); ctx.stroke();
    ctx.lineWidth = 0.6 * ub;
    for (let k = 0; k < 24; k++) { // 바깥 회전 눈금
      const a = now * 0.6 + (k / 24) * Math.PI * 2;
      ctx.globalAlpha = k % 3 ? 0.35 : 0.9;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * (R + 3 * ub), cy + Math.sin(a) * (R + 3 * ub));
      ctx.lineTo(cx + Math.cos(a) * (R + 5.5 * ub), cy + Math.sin(a) * (R + 5.5 * ub));
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    text(ctx, sc.total.toFixed(1), cx, cy + 4 * ub, 12 * ub, '#ffffff', 800, 'center');
    text(ctx, sc.corrected ? '정정 점수' : 'AI 종합', cx, cy + 12 * ub, 4.4 * ub, '#8fb3c4', 600, 'center');
    // 배지
    const badge = state.decision === 'approve' && state.approved === bid.id ? ['낙찰', ACCENT.GREEN]
      : sel ? ['선택됨', ACCENT.GREEN] : sc.corrected ? ['⚠ 정정', ACCENT.AMBER] : rec ? ['AI 추천', ACCENT.CYAN] : bid.flag ? ['⚠ 검토 필요', ACCENT.AMBER] : null;
    if (badge) text(ctx, badge[0], w - 5 * ub, 14 * ub, 6.5 * ub, badge[1], 800, 'right');
    if (state.reviewed?.[bid.id]) text(ctx, '✔ 검토 완료', w - 5 * ub, 94 * ub, 5 * ub, ACCENT.GREEN, 700, 'right');
    else text(ctx, '손으로 터치 · 클릭', w - 5 * ub, 94 * ub, 5 * ub, '#8fb3c4', 600, 'right');

    ctx.restore();
    // 위쪽: 오늘 들어온 일. 8건을 세 화면이 나눠 맡는다. 자세한 내용은 눌러서 알림함에서 본다
    const rows = alerts?.() ?? [];
    const ay = 0;
    ctx.fillStyle = 'rgba(120,240,255,0.35)';
    ctx.fillRect(5 * u, top - 0.5 * u, w - 10 * u, 0.5 * u);
    text(ctx, `오늘 들어온 일 ${rows.length}건`, 5 * u, ay + 7.4 * u, 4.4 * u, '#8fb3c4', 700);
    text(ctx, '눌러서 알림함 열기 ▸', w - 5 * u, ay + 7.4 * u, 4.4 * u, c, 700, 'right');
    const LVC = { 긴급: '#ff7a7a', 보통: ACCENT.AMBER, 예정: '#9bb2bd' };
    rows.forEach((a, i) => {
      const y = ay + 10.5 * u + i * 9.8 * u;
      ctx.fillStyle = 'rgba(63,230,255,0.07)';
      ctx.beginPath(); ctx.roundRect(4 * u, y - 0.8 * u, w - 8 * u, 9 * u, 2 * u); ctx.fill();
      ctx.fillStyle = a.done ? ACCENT.GREEN : LVC[a.lv] ?? '#9bb2bd';
      ctx.beginPath(); ctx.roundRect(5.5 * u, y, 11 * u, 7.4 * u, 3.7 * u); ctx.fill();
      text(ctx, a.done ? '완료' : a.lv, 11 * u, y + 5.5 * u, 4.4 * u, '#00131a', 800, 'center');
      const right = a.done ? `${a.score ?? ''}점` : '';
      let size = 5.6 * u;
      const maxW = w - 20 * u - 10 * u - (right ? 14 * u : 0);
      ctx.font = `700 ${size}px ${FONT}`;
      while (ctx.measureText(a.short).width > maxW && size > 3 * u) { size -= 0.2 * u; ctx.font = `700 ${size}px ${FONT}`; }
      text(ctx, a.short, 19.5 * u, y + 5.7 * u, size, a.done ? '#9fe8c5' : '#e8f7ff', 700);
      if (right) text(ctx, right, w - 6 * u, y + 5.7 * u, 5 * u, ACCENT.GREEN, 800, 'right');
    });
  };
}

// 책상 위로 떠오르는 홀로그램 띠(입찰 비교로 들어가는 곳)
export function drawHoloDesk(state) {
  return (ctx, w, h) => {
    const now = performance.now() / 1000;
    const u = h / 100;
    ctx.fillStyle = 'rgba(20,150,190,0.22)';
    ctx.fillRect(0, 0, w, h);
    brackets(ctx, w, h, ACCENT.CYAN, Math.max(2, h * 0.03));
    const s = state.decision === 'approve' ? `결재 완료 — 입찰 ${state.approved} 낙찰`
      : state.selected ? `입찰 ${state.selected} 선택됨 · 검토 또는 승인` : '홀로그램을 눌러 입찰 A · B · C 비교';
    text(ctx, '평가 가중치  가격 40 · 기술 35 · 납기 15 · ESG 10', 4 * u, 40 * u, 21 * u, '#e8f7ff', 600);
    text(ctx, s, 4 * u, 82 * u, 22 * u, state.decision === 'approve' ? ACCENT.GREEN : ACCENT.AMBER, 700);
    const x = ((now * 0.25) % 1) * w;
    ctx.fillStyle = 'rgba(180,250,255,0.35)';
    ctx.fillRect(x, 0, 2 * u, h);
  };
}

// ---------- round 7: 순환 화면 — 실제 조달청 업무 소식이 시간이 지나면 바뀐다 ----------
// page: { head, lines?, bars?: [[이름, 값, 최대, 단위]], kpis?: [[이름, 값]] } 또는 그것을 돌려주는 함수
export function drawCycle(title, pages, accent = ACCENT.CYAN, { period = 8000, offset = 0 } = {}) {
  return (ctx, w, h) => {
    const t = Date.now() + offset;
    const i = Math.floor(t / period) % pages.length;
    const ph = (t % period) / period;
    const page = typeof pages[i] === 'function' ? pages[i]() : pages[i];
    frame(ctx, w, h, accent);
    const wide = w / h > 3.2;
    const intro = Math.min(1, (ph * period) / 600); // 0.6초 동안 새 페이지가 스캔되며 나타난다
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, w * (wide ? intro : 1), h * (wide ? 1 : intro));
    ctx.clip();
    if (wide) drawWidePage(ctx, w, h, title, page, accent);
    else drawPage(ctx, w, h, title, page, accent);
    ctx.restore();
    if (intro < 1) {
      ctx.fillStyle = 'rgba(180,250,255,0.6)';
      if (wide) ctx.fillRect(w * intro - 3, 0, 6, h);
      else ctx.fillRect(0, h * intro - 3, w, 6);
    }
    // 진행 점 + 다음 페이지까지 남은 시간 막대
    const u = Math.min(w, h) / 100;
    ctx.fillStyle = 'rgba(63,230,255,0.25)';
    ctx.fillRect(0, h - 1.4 * u, w, 1.4 * u);
    ctx.fillStyle = accent;
    ctx.fillRect(0, h - 1.4 * u, w * ph, 1.4 * u);
    if (!wide) {
      pages.forEach((_, k) => {
        ctx.fillStyle = k === i ? accent : 'rgba(143,179,196,0.4)';
        ctx.beginPath(); ctx.arc(w - (pages.length - k) * 4.5 * u, 6.5 * u, 1.3 * u, 0, Math.PI * 2); ctx.fill();
      });
    }
  };
}

// 한 페이지를 화면 크기에 맞춰 꽉 차게: 줄마다 상대 크기를 정하고, 세로(높이)와 가로(가장 긴 줄) 둘 다
// 들어가는 가장 큰 글자 크기를 고른 뒤 세로 가운데에 놓는다. 세로로 긴 화면은 가운데 정렬.
function drawPage(ctx, w, h, title, p, accent) {
  const pad = Math.min(w, h) * 0.07;
  const portrait = h > w * 1.05;
  const align = portrait ? 'center' : 'left';
  const rows = [];
  rows.push({ t: title, k: 0.55, c: '#8fb3c4', wt: 700 });
  rows.push({ t: p.head, k: 1.0, c: accent, wt: 800, gap: 0.35 });
  if (p.kpis) {
    const cols = portrait ? 1 : Math.min(p.kpis.length, 3);
    for (let j = 0; j < p.kpis.length; j += cols) rows.push({ kpi: p.kpis.slice(j, j + cols), k: 1.45, cols });
  }
  if (p.bars) for (const bar of p.bars) rows.push({ bar, k: 0.6 });
  for (const ln of p.lines ?? []) rows.push({ t: ln, k: 0.66, c: '#e8f7ff', wt: 600 });
  // 크기 1(px)일 때 높이·폭을 재고 맞는 배율을 구한다
  const LINE = 1.32;
  const totalH = rows.reduce((a, r) => a + r.k * LINE + (r.gap ?? 0), 0);
  let fs = (h - 2 * pad) / totalH;
  const avail = w - 2 * pad;
  for (const r of rows) {
    let wid = 0;
    if (r.t) { ctx.font = `${r.wt} 100px ${FONT}`; wid = ctx.measureText(r.t).width / 100 * r.k; }
    if (r.kpi) {
      ctx.font = `800 100px ${FONT}`;
      wid = r.kpi.reduce((m, [kk, v]) => Math.max(m, ctx.measureText(String(v)).width / 100 * 0.9, ctx.measureText(kk).width / 100 * 0.45), 0) * r.cols * 1.15;
    }
    if (r.bar) { ctx.font = `600 100px ${FONT}`; wid = (ctx.measureText(r.bar[0]).width + ctx.measureText(String(r.bar[1])).width) / 100 * r.k * 2.2; }
    if (wid > 0) fs = Math.min(fs, avail / wid);
  }
  let y = (h - totalH * fs) / 2;
  const x = portrait ? w / 2 : pad;
  for (const r of rows) {
    const sz = r.k * fs;
    if (r.t != null) {
      text(ctx, r.t, x, y + sz, sz, r.c, r.wt, align);
    } else if (r.kpi) {
      const cw = avail / r.cols;
      r.kpi.forEach(([kk, v], j) => {
        const kx = portrait ? x : pad + j * cw;
        text(ctx, kk, kx, y + sz * 0.36, sz * 0.32, '#8fb3c4', 600, align);
        text(ctx, String(v), kx, y + sz * 0.95, sz * 0.6, '#ffffff', 800, align);
      });
    } else if (r.bar) {
      const [k, v, max, unit] = r.bar;
      const now = performance.now() / 1000;
      ctx.font = `600 ${Math.round(sz)}px ${FONT}`;
      const lw = ctx.measureText(k).width + sz * 0.5;
      const vw = ctx.measureText(`${v.toLocaleString('ko-KR')}${unit ?? ''}`).width + sz * 0.5;
      text(ctx, k, pad, y + sz, sz, '#cfe9f5', 600);
      const bx = pad + lw, bw = Math.max(sz, w - pad - vw - bx);
      ctx.fillStyle = 'rgba(63,230,255,0.14)';
      ctx.fillRect(bx, y + sz * 0.2, bw, sz * 0.85);
      ctx.fillStyle = accent;
      ctx.fillRect(bx, y + sz * 0.2, bw * Math.min(1, v / max) * (0.97 + 0.03 * Math.sin(now * 2)), sz * 0.85);
      text(ctx, `${v.toLocaleString('ko-KR')}${unit ?? ''}`, w - pad, y + sz, sz, '#e8f7ff', 700, 'right');
    }
    y += sz * LINE + (r.gap ?? 0) * fs;
  }
}

function drawWidePage(ctx, w, h, title, p, accent) {
  const u = h / 100;
  text(ctx, title, 3 * u, 36 * u, 22 * u, '#8fb3c4', 700);
  text(ctx, p.head, 3 * u, 80 * u, 34 * u, accent, 800);
  const items = p.kpis ? p.kpis.map(([k, v]) => `${k} ${v}`)
    : p.bars ? p.bars.map(([k, v, , un]) => `${k} ${v.toLocaleString('ko-KR')}${un ?? ''}`) : p.lines ?? [];
  ctx.font = `800 ${Math.round(34 * u)}px ${FONT}`;
  let x = 3 * u + ctx.measureText(p.head).width + 12 * u;
  ctx.font = `700 ${Math.round(22 * u)}px ${FONT}`;
  x = Math.max(x, ctx.measureText(title).width + 10 * u);
  for (const it of items) {
    ctx.font = `600 ${Math.round(28 * u)}px ${FONT}`;
    const iw = ctx.measureText(it).width;
    if (x + iw > w - 3 * u) break;
    ctx.fillStyle = accent;
    ctx.fillRect(x, 52 * u, 1.6 * u, 34 * u);
    text(ctx, it, x + 4 * u, 78 * u, 28 * u, '#e8f7ff', 600);
    x += iw + 12 * u;
  }
}

// 화면별 순환 내용: [제목, 페이지들, 색, 넘김 간격(ms), 시작 어긋남(ms)].
// 숫자는 2040년을 가정한 시연용 예시이고, 업무 이름과 제도는 실제 조달청 업무다.
// 페이지 자리에 'LOG' · 'MEETING'을 두면 main.js가 살아 있는 데이터 페이지로 바꿔 끼운다.
export const FEEDS = {
  SCREEN_AI_REVIEW_CRITERIA: ['평가 기준 · 제도', [
    { head: '이번 심사 가중치', lines: ['가격 40점 — 최저가 대비', '기술 35점 — 성능 · 인증', '납기 15점 — 일정 신뢰도', 'ESG 10점 — 탄소 · 지역상생', '가중치 변경은 이력에 남아요'] },
    { head: '종합심사낙찰제', lines: ['공사수행능력 + 입찰가격', '+ 사회적 책임 점수 합산', '대형 공사에 적용', '가장 높은 점수가 낙찰'] },
    { head: '적격심사', lines: ['이행능력 · 입찰가격 평가', '기준 점수 이상이면 낙찰', '중소기업 보호 장치 포함'] },
    { head: '협상에 의한 계약', lines: ['기술 · 가격 분리 평가', '제안서 평가 → 우선협상', '2040: AI가 제안서 요약,', '평가는 위원이 직접'] },
    { head: '녹색 · 탄소 평가', lines: ['녹색제품 의무구매', '탄소발자국 낮은 제품 가점', '2040 탄소 평가는 기본 항목'] },
  ], ACCENT.CYAN, 8000, 0],
  SCREEN_AI_REVIEW_AUDIT: ['결정 · 감사 로그', [
    'LOG',
    { head: 'AI 공정성 점검', kpis: [['지역별 낙찰률 편차', '1.2%p'], ['기업 규모 편차', '0.8%p'], ['설명 가능 판정', '100%']], lines: ['AI 추천은 근거와 함께 기록'] },
    { head: '담합 의심 탐지', lines: ['같은 3개 업체 번갈아 낙찰', '투찰가 끝자리 패턴 일치', '→ 공정조달팀 직권조사 요청'] },
    { head: '계약 정보 공개', lines: ['모든 계약은 나라장터에', '실시간으로 공개돼요', '누구나 확인 가능'] },
  ], ACCENT.CYAN, 8000, 2500],
  SCREEN_REQUEST_STATUS: ['홀로 협상실', [
    'MEETING',
    { head: '수요기관 요청 접수', bars: [['세종시', 14, 20, '건'], ['교육청', 9, 20, '건'], ['소방본부', 6, 20, '건'], ['보건소', 4, 20, '건']] },
    { head: 'AI 회의록 요약', lines: ['참석자 발언을 실시간 기록', '필수 · 선택 조건 구분', '결정은 담당자가 확인 후 확정'] },
    { head: '조달지원 합동토론회', lines: ['바다빛시 수련관 설계 검토', '5/23 14:00 · 참석 6기관', '안전 · 비용 · 일정 조율'] },
  ], ACCENT.AMBER, 8000, 1200],
  SCREEN_SUPPLY_FLOW_L: ['국가 비축', [
    { head: '원자재 재고', kpis: [['알루미늄', '2.1만 t'], ['구리', '1.4만 t'], ['니켈', '6,200 t'], ['주석', '1,800 t']] },
    { head: '긴급 방출', lines: ['니켈 400 t → 중소기업 단지', '방출 단가 시장가 −4%'] },
    { head: '비축 기지', lines: ['군산 · 부산 · 인천 · 세종 연결', '자율 운반 로봇 42대 가동'] },
  ], ACCENT.GREEN, 9000, 0],
  SCREEN_SUPPLY_FLOW_R: ['원자재 시세', [
    { head: 'LME 시세 (톤)', kpis: [['알루미늄', '$2,640 ▲'], ['구리', '$9,120 ▼'], ['아연', '$2,880 ▲']] },
    { head: '공급망 경보', lines: ['해람국 니켈 수출 중단 70%', '대체 수입처 2곳 확보'] },
    { head: '물류', lines: ['오늘 출고 9건 · 입고 12건', '평균 리드타임 1.6일'] },
  ], ACCENT.GREEN, 9000, 4500],
  // 중앙 키오스크 홀로그램은 한눈에 읽히게 짧게만. 자세한 설명은 화면을 눌러 열리는 창(KIOSK_DETAIL)에서 본다
  SCREEN_KIOSK_N: ['나라장터 오늘', [
    { head: '오늘의 입찰공고', kpis: [['물품', '1,284'], ['용역', '612'], ['공사', '207']] },
    { head: '전자 입찰', lines: ['입찰부터 계약까지', '모두 온라인으로'] },
  ], ACCENT.CYAN, 7000, 0],
  SCREEN_KIOSK_E: ['혁신 조달', [
    { head: '혁신제품', lines: ['새 기술을 공공이', '먼저 써 봐요'] },
    { head: '시범구매', lines: ['써 보고 검증해요'] },
  ], ACCENT.GREEN, 7000, 1800],
  SCREEN_KIOSK_S: ['조달청 2040', [
    { head: '환영합니다!', lines: ['부스를 돌며', '조달 업무를 해 보세요'] },
    { head: '공정 · 투명', lines: ['AI는 돕고,', '책임은 사람이'] },
    { head: '3개 업무', lines: ['북 · 서 · 동 부스로', '가 보세요'] },
  ], ACCENT.AMBER, 7000, 3600],
  SCREEN_KIOSK_W: ['우수조달 · 품질', [
    { head: '우수조달물품', lines: ['품질 좋은 제품을', '먼저 사요'] },
    { head: '오늘 검사', kpis: [['검사', '186건'], ['불합격', '3건']] },
    { head: '다수공급자계약', lines: ['여러 업체 제품을', '비교해서 구매'] },
  ], ACCENT.CYAN, 7000, 5400],
  SCREEN_WELCOME: ['체험 안내', [
    { head: '2040 조달청', lines: ['미래의 조달청', '직원이 되어', '보세요'] },
    { head: '퀘스트 3개', lines: ['① 입찰 심사', '② 화상회의', '③ 창고 로봇'] },
    { head: '조작', lines: ['WASD 이동', 'Space 점프', 'V 시점 전환', 'I 조작법'] },
  ], ACCENT.CYAN, 6000, 0],
};

// 키오스크 화면을 눌렀을 때 열리는 창의 자세한 설명(홀로그램에는 짧은 말만 나오고, 풀이는 여기서)
export const KIOSK_DETAIL = {
  SCREEN_KIOSK_N: { title: '나라장터 오늘', rows: [
    ['나라장터란?', '정부와 공공기관이 물건 · 서비스 · 공사를 살 때 쓰는 온라인 시장이에요. 입찰 공고부터 계약, 대금 지급까지 한곳에서 해결해요. (조달청이 운영하는 국가종합전자조달시스템이에요.)'],
    ['오늘의 입찰공고', '물품 1,284건 · 용역 612건 · 공사 207건이 올라왔어요. 물품은 컴퓨터 · 가구 같은 "물건", 용역은 청소 · 시스템 개발 같은 "일", 공사는 건물 · 도로를 짓는 일이에요. (2040년 가상 숫자)'],
    ['공고 한 건 살펴보기', '공고 2040-0521-173 · 세종 스마트 가로등 유지보수 · 개찰 5/24 · 예정가 18.6억 원. 개찰은 입찰서를 한꺼번에 열어 보는 날이고, 예정가는 "이 정도가 적당하다"고 정부가 미리 정해 둔 기준 가격이에요.'],
    ['입찰은 이런 순서예요', '① 공고 → ② 업체가 입찰서 제출 → ③ 개찰(마감 뒤 한꺼번에 열기) → ④ 서류 심사 → ⑤ 낙찰자 결정 → ⑥ 계약 → ⑦ 납품 · 검수 → ⑧ 대금 지급'],
    ['왜 온라인으로 하나요?', '누가 언제 어떤 가격을 냈는지 모두 기록으로 남아 공정해요. 종이 서류 없이 어디서든 참여할 수 있고, 계약 내용도 공개돼서 누구나 확인할 수 있어요.'],
    ['쉬운 낱말', '개찰 = 입찰서 열어 보기 · 낙찰 = 선정된 업체 · 예정가 = 기준 가격 · 용역 = 사람이 하는 일(서비스)'],
    ['2040년에는', 'AI가 서류를 먼저 읽고 가격 · 실적 · 위험 신호를 정리해 줘요. 하지만 낙찰을 결정하고 책임지는 사람은 담당관이에요. (임무 1 입찰 심사에서 직접 해 봐요)'],
  ] },
  SCREEN_KIOSK_E: { title: '혁신 조달', rows: [
    ['혁신제품이란?', '새로운 기술로 만든 제품 가운데, 조달청이 심사해서 "혁신제품"으로 지정한 것이에요. 갓 나온 제품은 팔린 실적이 없어서 사 주는 곳이 없어요. 그래서 공공이 첫 고객이 되어 줘요.'],
    ['지정되는 과정', '① 기업이 신청 → ② 얼마나 새로운지(혁신성) · 기술 · 공공에 도움이 되는지 심사 → ③ 혁신제품 지정 → ④ 공공기관이 우선해서 구매할 수 있어요.'],
    ['시범구매란?', '지정된 제품을 공공기관이 먼저 사서 현장에서 써 보고, 정말 잘 되는지 확인하는 일이에요. 문제가 생기면 고쳐서 다시 도전할 수 있어요. 실패도 배움으로 보는 제도예요.'],
    ['숫자로 보기(2040 가상)', '지정된 혁신제품은 누계 5,000개가 넘고, 시범구매는 312건이에요.'],
    ['오늘 새로 지정된 제품', '자율주행 방역 로봇 — 사람이 없는 밤에 병원 복도를 혼자 소독해요. / AI 누수 감지 센서 — 수도관에서 물이 새는 작은 소리까지 찾아내요.'],
    ['왜 중요한가요?', '새 기술 기업은 첫 판매가 가장 어려워요. 공공이 첫 고객이 되면 기업이 자라고, 시민은 더 좋은 서비스를 빨리 쓸 수 있어요.'],
    ['2040년에는', '혁신제품도 AI가 성능 자료를 먼저 정리해 줘요. 하지만 첫 고객이 될지는 사람이 정해요. (임무 7 혁신제품 합치기에서 직접 키워 봐요)'],
  ] },
  SCREEN_KIOSK_S: { title: '조달청 2040', rows: [
    ['이곳은 어디인가요?', '2040년의 조달청 체험관이에요. 직원이 되어 미래의 조달 업무를 해 보는 곳이에요.'],
    ['조달청은 무슨 일을 하나요?', '정부와 공공기관이 쓸 물건 · 서비스 · 공사를 대신 사 주고, 위기에 대비한 비상 물자를 비축하고, 나라 물건과 땅(국유재산)을 관리해요.'],
    ['오늘의 업무', '① AI 조달 관제실(북): 업무 알림함에서 임무를 골라 해결해요. ② 홀로 협상실(서): 구매 조건을 정리해요. ③ 원격 로봇 작전실(동): VR로 창고 로봇 나르미를 조종해요.'],
    ['지켜야 할 원칙', '공정 · 투명 · 책임. AI는 돕고, 판단과 책임은 사람이 져요.'],
    ['게임 진행 방법', '임무를 끝낼 때마다 시간이 흘러 하루가 저물어요. 모든 임무를 끝내면 밤이 돼요. 화면을 바라보고 "클릭 / E"를 누르면 조작할 수 있어요.'],
    ['조작 팁', 'W A S D 이동 · Space 점프 · V 시점 전환 · I 조작법 · M 오늘의 임무 목록 접기'],
  ] },
  SCREEN_KIOSK_W: { title: '우수조달 · 품질', rows: [
    ['우수조달물품이란?', '기술과 품질이 뛰어난 제품을 심사해서 지정하고, 공공기관이 우선 구매하게 하는 제도예요. 좋은 제품을 만든 중소기업이 인정받아요.'],
    ['오늘의 품질 검사(2040 가상)', '오늘 검사 186건 중 불합격이 3건이에요. 불합격이면 납품을 멈추고 왜 그런지 원인부터 찾아요.'],
    ['다수공급자계약(MAS)이란?', '같은 종류의 제품을 여러 업체와 미리 계약해 두는 방식이에요. 수요기관은 마트에서 고르듯 여러 제품을 비교해서 골라 살 수 있어요.'],
    ['왜 품질 검사를 하나요?', '세금으로 산 물건이 불량이면 현장이 멈추고 시민이 불편해져요. 받을 때 확인하는 검수와, 사고 난 뒤 점검하는 사후 품질 점검으로 지켜요.'],
    ['쉬운 낱말', '검수 = 받는 물건을 확인하기 · 불합격 = 기준에 못 미침 · 다수공급자 = 여러 업체가 함께 계약'],
    ['2040년에는', '센서와 로봇이 먼저 검사하고, 사람이 원격으로 최종 판정해요. 불량이 사고로 이어지기 전에 걸러 내요.'],
  ] },
};

// AI 관제실 큰 화면: 퀘스트 현황판(drawAiMain)과 번갈아 보여 줄 페이지
export const MAIN_EXTRA_PAGES = [
  { head: '나라장터 실시간', kpis: [['오늘 계약', '3,912건'], ['계약 금액', '1.8조 원'], ['AI 자동 처리', '87%'], ['사람 결재', '13%']], lines: ['대형 · 복잡한 계약은 반드시 사람이 결재'] },
  { head: '공공조달 2040', bars: [['물품', 41, 100, '%'], ['공사', 33, 100, '%'], ['용역', 19, 100, '%'], ['비축', 7, 100, '%']], lines: ['공공조달 규모 비율 (2040 전망, 예시)'] },
];

// 창고 화면
export const WH_FEEDS = {
  SCREEN_WH_PICK_IN: ['입고 작업', [
    { head: '방역 마스크 KF94', lines: ['120 박스 → 랙 A-3'] },
    { head: '공기질 센서', lines: ['40 세트 → 랙 B-1'] },
    { head: '비상 식량', lines: ['300 상자 → 랙 C-2'] },
  ], ACCENT.GREEN, 7000, 0],
};

// 두 그리기 함수를 period마다 번갈아 쓴다(현황판 ↔ 소식)
export function alternate(drawA, drawB, period = 12000, share = 0.6) {
  return (ctx, w, h) => ((Date.now() % period) / period < share ? drawA : drawB)(ctx, w, h);
}

// 창고 출고 퀘스트 현황판: 화면 가득, 가운데 정렬로 크게. 지시서 품목은 큰 체크 칸으로.
// q: WarehouseQuest (order, delivered, total, elapsed, cleared, carried)
export function drawQuestBoard(q) {
  return (ctx, w, h) => {
    frame(ctx, w, h, ACCENT.GREEN);
    const u = h / 100;
    const cx = w / 2;
    text(ctx, '출고 퀘스트', cx, 17 * u, 12 * u, ACCENT.GREEN, 800, 'center');
    const t = Math.floor(q.cleared ? q.clearTime : q.elapsed);
    const time = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
    text(ctx, q.cleared ? `✔ 출고 완료 · ${time}` : `${q.delivered} / ${q.total}  ·  ${time}`, cx, 35 * u, 11 * u, '#ffffff', 800, 'center');
    const items = q.order ?? [];
    if (items.length) {
      // 품목 칸: 가로로 고르게, 화면 폭의 대부분을 쓴다
      const gap = 3 * u, bw = Math.min((w - 10 * u - gap * (items.length - 1)) / items.length, 60 * u), bh = 34 * u;
      const x0 = cx - (bw * items.length + gap * (items.length - 1)) / 2, y0 = 44 * u;
      items.forEach((o, i) => {
        const x = x0 + i * (bw + gap);
        ctx.fillStyle = o.done ? 'rgba(77,255,166,0.22)' : 'rgba(255,255,255,0.06)';
        ctx.fillRect(x, y0, bw, bh);
        ctx.strokeStyle = o.done ? ACCENT.GREEN : (o.color ?? '#8fb3c4');
        ctx.lineWidth = 0.9 * u;
        ctx.strokeRect(x, y0, bw, bh);
        ctx.fillStyle = o.color ?? '#8fb3c4';
        ctx.fillRect(x, y0, bw, 3 * u);
        text(ctx, o.sym ?? '', x + bw / 2, y0 + 15 * u, 9 * u, '#cfe9f5', 800, 'center');
        text(ctx, `${o.done ? '✔ ' : ''}${o.name}`, x + bw / 2, y0 + 28 * u, 8.5 * u, o.done ? ACCENT.GREEN : '#ffffff', 800, 'center');
      });
    }
    const status = q.carried ? `운반 중: ${q.carried.label}` : q.cleared ? 'R: 다시 하기' : '앞쪽 낮은 수납장에서 찾기 → 출고 구역에 놓기';
    text(ctx, status, cx, 91 * u, 6.5 * u, '#cfe9f5', 600, 'center');
  };
}

// ---------- 홀로 협상실 ----------
// 큰 화면: 가상의 협상 상대 + 세 조건(가격 / 납품 날짜 / 품질)을 크게. 설명은 2줄 이하.
// 업체 · 제품 이름은 모두 가상이다. 협상 계산 로직은 없고, [E]는 기존 퀘스트 창(조건 정리)을 연다.
const NEGO = {
  partner: '새벽하늘 에어로',
  rep: '영업팀장 (가상 인물)',
  item: '산불 감시 소방 드론 20대',
  terms: [
    { k: '가격', ours: '6.0억 이하', theirs: '6.4억' },
    { k: '납품 날짜', ours: '6주 안', theirs: '9주' },
    { k: '품질', ours: '방수 IP55 · 열화상', theirs: '방수 IP54' },
  ],
};
const TEAL = '#5fe3d6';
// 칸 폭을 넘으면 글자 크기를 줄여서 잘리지 않게
function fitText(ctx, str, x, y, size, maxW, color, weight = 700, align = 'left') {
  ctx.font = `${weight} ${Math.round(size)}px ${FONT}`;
  const wd = ctx.measureText(str).width;
  text(ctx, str, x, y, wd > maxW ? size * maxW / wd : size, color, weight, align);
}

export function drawNegotiation() {
  return (ctx, w, h) => {
    const now = performance.now() / 1000;
    const u = h / 100;
    ctx.fillStyle = '#0d1a2e';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = TEAL; ctx.globalAlpha = 0.06; ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 6 * u) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
    ctx.globalAlpha = 1;
    // 위: 협상 상대(가상) — 홀로그램 실루엣 + 이름
    const ax = 9 * u, ay = 15 * u;
    ctx.strokeStyle = TEAL; ctx.lineWidth = 0.5 * u;
    ctx.globalAlpha = 0.75 + 0.2 * Math.sin(now * 2);
    ctx.beginPath(); ctx.arc(ax, ay - 3 * u, 4.2 * u, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(ax, ay + 9 * u, 8 * u, 6 * u, 0, Math.PI, 0); ctx.stroke();
    ctx.globalAlpha = 1;
    text(ctx, '협상 상대', 20 * u, 9 * u, 4.4 * u, '#9fc3d4', 700);
    fitText(ctx, NEGO.partner, 20 * u, 19 * u, 8.5 * u, w - 23 * u, '#ffffff', 800);
    fitText(ctx, `${NEGO.rep} · ${NEGO.item}`, 20 * u, 26 * u, 4.2 * u, w - 23 * u, TEAL, 700);
    // 가운데: 세 조건 카드(크게)
    const top = 33 * u, cardH = 46 * u, gap = 2.5 * u;
    const cw = (w - 6 * u - gap * 2) / 3;
    NEGO.terms.forEach((t2, i) => {
      const x = 3 * u + i * (cw + gap);
      ctx.fillStyle = 'rgba(95,227,214,0.08)'; ctx.fillRect(x, top, cw, cardH);
      ctx.strokeStyle = TEAL; ctx.lineWidth = 0.4 * u; ctx.strokeRect(x, top, cw, cardH);
      fitText(ctx, t2.k, x + cw / 2, top + 11 * u, 8 * u, cw - 6 * u, TEAL, 800, 'center');
      // 값은 칸 가운데에 크게, 이름표는 그 위에 작게(옆으로 나란히 두면 좁은 칸에서 잘린다)
      text(ctx, '상대 제안', x + cw / 2, top + 18 * u, 3.6 * u, '#9fc3d4', 700, 'center');
      fitText(ctx, t2.theirs, x + cw / 2, top + 26 * u, 6.5 * u, cw - 6 * u, '#ffffff', 800, 'center');
      text(ctx, '우리 조건', x + cw / 2, top + 33.5 * u, 3.6 * u, '#9fc3d4', 700, 'center');
      fitText(ctx, t2.ours, x + cw / 2, top + 41.5 * u, 6.5 * u, cw - 6 * u, '#ffd27a', 800, 'center');
    });
    // 아래 2줄 안내(주황은 행동 안내에만)
    fitText(ctx, '세 조건이 모두 맞아야 계약할 수 있어요.', 3 * u, 88 * u, 4.6 * u, w - 6 * u, '#e8f7ff', 700);
    const blink = 0.75 + 0.25 * Math.sin(now * 3);
    ctx.globalAlpha = blink;
    fitText(ctx, '조작대 앞에서 [E] 협상 시작', 3 * u, 96 * u, 5 * u, w - 6 * u, '#ffb547', 800);
    ctx.globalAlpha = 1;
  };
}

// 조작대 화면(작고 기울어짐): 큰 글자로 행동만
export function drawNegoConsole() {
  return (ctx, w, h) => {
    const now = performance.now() / 1000;
    const u = h / 100;
    ctx.fillStyle = '#0d1a2e';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#ffb547'; ctx.lineWidth = 2 * u;
    ctx.globalAlpha = 0.6 + 0.4 * Math.sin(now * 3);
    ctx.strokeRect(2 * u, 3 * u, w - 4 * u, h - 6 * u);
    ctx.globalAlpha = 1;
    fitText(ctx, '[E] 협상 시작', w / 2, 52 * u, 30 * u, w * 0.9, '#ffb547', 800, 'center');
    fitText(ctx, '가격 · 납품 날짜 · 품질', w / 2, 82 * u, 15 * u, w * 0.9, TEAL, 700, 'center');
  };
}
