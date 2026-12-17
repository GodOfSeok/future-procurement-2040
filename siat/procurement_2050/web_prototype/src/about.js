// 조달청 알아보기: 게임만 하는 것이 아니라 "조달청이 무엇이고 왜 있는지"를 함께 배우게 한다.
// 내용은 docs/game-plan.md 2번(2040 조달청)·9번(임무와 존재 이유 · 하는 일 · 주요 정책)에서 가져왔다.
//  - AboutPanel: 언제든 G 키 또는 화면 버튼으로 여는 안내 창(탭 5개)
//  - drawAgencyWall: 로비 곡면 전광판의 한 구간에 같은 내용을 8초마다 넘기며 크게 보여 준다

export const AGENCY = [
  {
    tab: '조달청은?',
    head: '조달청은 어떤 곳일까?',
    lead: '학교 · 소방서 · 병원 같은 공공기관이 쓰는 물건 · 서비스 · 공사를 나라를 대신해 사고 계약하는 "나라의 구매 담당"이에요.',
    kpis: [['2024년 계약', '70.7조 원'], ['공공조달 중 비중', '31.4%'], ['경쟁계약 비율', '80.8%']],
    note: '2020년 48조 원 → 2024년 71조 원으로 커졌어요. (조달청 홈페이지 기준)',
    future: ['반복 구매는 AI가 자동 처리', '사람은 대형 · 복잡한 계약을 판단하고 책임', '나라장터 = AI 거래 감사가 붙은 실시간 장터'],
  },
  {
    tab: '존재 이유',
    head: '왜 있을까? — 임무와 청훈',
    lead: '청훈: "좋은 제품을 보다 싸고, 빠르고, 바르게"',
    items: [
      ['고객에게 최고 가치', '공공기관이 꼭 맞는 좋은 제품을 제때 받게'],
      ['국가예산 절감', '국민의 세금을 아껴 쓰도록 싸고 공정하게'],
      ['국민경제 발전', '중소 · 혁신 기업이 공공시장에서 클 수 있게'],
    ],
    note: '전망: 세계 최고의 공공부문 물적자원 조달 · 관리 전문기관',
    future: ['기술이 바뀌어도 그대로: 공정 · 투명 · 설명 책임', 'AI는 돕고, 판단과 책임은 사람이', '국민 세금을 쓰는 일이라 결정 이유를 남긴다'],
  },
  {
    tab: '하는 일',
    head: '조달청이 하는 일 6가지',
    items: [
      ['물품 · 용역 구매', '약 43조 원 — 공공기관에 필요한 물건 · 서비스'],
      ['시설공사 계약', '약 27조 원 — 도로 · 건물 같은 공공시설'],
      ['조달지원사업', '약 29조 원 — 대형공사 총사업비 검토'],
      ['원자재 비축', '약 8천억 원 — 알루미늄 등을 쌓아 두고 위기 때 풀기'],
      ['정부물품 · 국유재산', '물품 약 26.5조 원 — 나라 물건과 땅 관리'],
      ['나라장터 운영', '공공기관 7만 1천 곳 · 업체 60만 곳이 쓰는 전자조달'],
    ],
    future: ['구매 → AI가 비교 · 정리, 사람이 기준 정하고 결재', '비축 → 실시간 공급망 상황판으로 위기 예측', '검수 → 로봇 · 센서 검수 + 원격 확인'],
  },
  {
    tab: '주요 정책',
    head: '요즘 조달청이 힘쓰는 정책',
    items: [
      ['혁신조달', '새 기술 제품을 먼저 사서 공공기관이 써 보게(시범구매)'],
      ['공정조달', '페이퍼컴퍼니 · 담합 차단, 익명 신고, 심의 생중계'],
      ['안전 · 품질', '조달 전 과정의 안전 · 품질 관리, 안전물자 점검'],
      ['공공비축', '원자재와 마스크 · 요소수 같은 생활 품목 비축'],
      ['AI 산업 육성', '공공구매로 AI 제품을 키우고 조달에 AI 도입'],
      ['초보기업 지원', '"공공조달 길잡이" 컨설팅으로 시장 진입 도움'],
    ],
    future: ['혁신제품 누계 5,000개(2030 목표) → 공공이 미래 기술의 첫 고객', '공공조달 AI 전환 기본계획(2026) → 조달 전 과정 AI', '계약 정보 실시간 공개 → AI 거래를 사람이 실시간 감사'],
  },
  {
    tab: '2040년',
    head: '2040년, 사람의 역할',
    lead: '반복 구매는 AI가 처리하고, 사람은 세 가지에 집중해요.',
    items: [
      ['최종 판단자', '대형 · 복잡한 계약을 검토하고 기준을 정해 결정, 책임'],
      ['감독자', 'AI가 처리한 거래의 공정성을 감사하고 담합 · 가짜 업체 적발'],
      ['위기 대응자', '공급망 상황판으로 위기를 미리 보고 비축물자 배분'],
    ],
    note: '핵심 메시지: "AI는 돕고, 판단과 책임은 사람이 한다." (2040년 모습은 팀의 전망)',
    future: ['근거: 조달청 2026 업무계획 · AI 전환 계획', '탄소 평가가 가격 · 품질과 함께 기본 항목', '센서 · 로봇 검수를 사람이 원격으로 판정'],
  },
];

export class AboutPanel {
  constructor({ onOpen, onClose } = {}) {
    this.onOpen = onOpen;
    this.onClose = onClose;
    this.page = 0;
    this.btn = document.createElement('button');
    this.btn.id = 'about-btn';
    this.btn.innerHTML = '<i class="pxi pxi-book"></i>조달청 알아보기 <kbd>G</kbd>';
    this.btn.addEventListener('click', (e) => { e.stopPropagation(); this.toggle(); });
    this.el = document.createElement('div');
    this.el.id = 'about';
    this.el.className = 'hidden';
    this.el.addEventListener('click', (e) => {
      const t = e.target.closest('[data-p]');
      if (t) { this.page = Number(t.dataset.p); this.render(); }
      if (e.target.closest('[data-close]') || e.target === this.el) this.close();
    });
    document.body.append(this.btn, this.el);
  }

  get open() { return !this.el.classList.contains('hidden'); }

  toggle() { if (this.open) this.close(); else this.show(); }

  show(page = this.page) {
    this.page = page;
    this.render();
    this.el.classList.remove('hidden');
    this.onOpen?.();
  }

  close() {
    if (!this.open) return;
    this.el.classList.add('hidden');
    this.onClose?.();
  }

  render() {
    const p = AGENCY[this.page];
    const tabs = AGENCY.map((a, i) => `<button data-p="${i}" class="${i === this.page ? 'on' : ''}">${a.tab}</button>`).join('');
    const kpis = p.kpis ? `<div class="ab-kpis">${p.kpis.map(([k, v]) => `<div><b>${v}</b><span>${k}</span></div>`).join('')}</div>` : '';
    const items = p.items ? `<div class="ab-items">${p.items.map(([k, v]) => `<div><b>${k}</b><span>${v}</span></div>`).join('')}</div>` : '';
    this.el.innerHTML = `
      <div class="ab-card">
        <button class="ab-close" data-close aria-label="닫기">×</button>
        <div class="ab-tabs">${tabs}</div>
        <h2>${p.head}</h2>
        ${p.lead ? `<p class="ab-lead">${p.lead}</p>` : ''}
        ${kpis}${items}
        ${p.note ? `<p class="ab-note">${p.note}</p>` : ''}
        <p class="ab-foot">← → 로 넘기기 · G / Esc 닫기 · 자료: 조달청 홈페이지(기획안 9번)</p>
      </div>`;
  }

  key(code) {
    if (!this.open) return false;
    if (code === 'ArrowRight') { this.page = (this.page + 1) % AGENCY.length; this.render(); return true; }
    if (code === 'ArrowLeft') { this.page = (this.page + AGENCY.length - 1) % AGENCY.length; this.render(); return true; }
    if (code === 'Escape') { this.close(); return true; }
    return false;
  }
}

// 곡면 전광판 구간용: 페이지를 8초마다 넘기며 크게
const FONT = '"Malgun Gothic", "Noto Sans KR", sans-serif';
export function drawAgencyWall(accent = '#3fe6ff') {
  return (ctx, w, h) => {
    const now = performance.now() / 1000;
    const i = Math.floor(now / 8) % AGENCY.length;
    const k = (now % 8) / 8;
    const p = AGENCY[i];
    const u = h / 100;
    const t = (s, x, y, size, color, weight = 700, align = 'left') => {
      ctx.font = `${weight} ${Math.round(size)}px ${FONT}`; ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'alphabetic'; ctx.fillText(s, x, y);
    };
    // 진행 막대 + 탭 표시
    AGENCY.forEach((a, j) => {
      const x = 3 * u + j * (w - 6 * u) / AGENCY.length;
      t(a.tab, x, 8 * u, 3.6 * u, j === i ? accent : '#5e7e8e', 800);
      ctx.fillStyle = j === i ? accent : 'rgba(94,126,142,0.4)';
      ctx.fillRect(x, 10 * u, ((w - 6 * u) / AGENCY.length - 2 * u) * (j === i ? k : j < i ? 1 : 0.15), 0.6 * u);
    });
    t(p.head, 3 * u, 24 * u, 9 * u, '#ffffff', 800);
    let y = 32 * u;
    if (p.lead) { t(p.lead, 3 * u, y + 3 * u, 4 * u, accent, 700); y += 9 * u; }
    if (p.kpis) {
      const cw = (w - 6 * u) / p.kpis.length;
      p.kpis.forEach(([kk, v], j) => {
        t(v, 3 * u + cw * j, y + 16 * u, 14 * u, '#ffffff', 800);
        t(kk, 3 * u + cw * j, y + 24 * u, 4 * u, '#9fc3d4', 700);
      });
      y += 30 * u;
    }
    if (p.items) {
      const cols = p.items.length > 3 ? 2 : 1;
      const rows = Math.ceil(p.items.length / cols);
      const cw = (w - 6 * u) / cols, rh = Math.min(16 * u, (h - y - 10 * u) / rows);
      p.items.forEach(([kk, v], j) => {
        const x = 3 * u + (j % cols) * cw, yy = y + Math.floor(j / cols) * rh;
        ctx.fillStyle = accent; ctx.fillRect(x, yy + rh * 0.12, 0.7 * u, rh * 0.7);
        t(kk, x + 2.2 * u, yy + rh * 0.42, rh * 0.32, accent, 800);
        t(v, x + 2.2 * u, yy + rh * 0.8, rh * 0.26, '#e8f7ff', 600);
      });
      y += rows * rh;
    }
    if (p.note) t(p.note, 3 * u, h - 4 * u, 3.4 * u, '#9fc3d4', 600);
  };
}

// 로비 북동쪽 큰 안내판: 왼쪽은 업무 진행 현황 그래프(계속), 오른쪽은 조달청 이야기(지금 + 2040)를 10초마다 넘긴다.
const SCENE_MS = 10000;
export function drawInfoBoard(progressDraw) {
  return (ctx, w, h) => {
    ctx.fillStyle = '#04141f';
    ctx.fillRect(0, 0, w, h);
    const pw = Math.round(w * 0.62); // 왼쪽 현황판은 제목 · 숫자가 겹치지 않게 조금 넓게
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, pw, h); ctx.clip();
    progressDraw(ctx, pw, h);
    ctx.restore();
    ctx.fillStyle = 'rgba(63,230,255,0.5)';
    ctx.fillRect(pw, h * 0.04, 2, h * 0.92);
    const k = Math.floor(Date.now() / SCENE_MS) % AGENCY.length;
    ctx.save();
    ctx.translate(pw + 2, 0);
    drawAgencyCompact(ctx, w - pw - 2, h, AGENCY[k], k, (Date.now() % SCENE_MS) / SCENE_MS);
    ctx.restore();
  };
}

// 오른쪽 칸용: 한 줄로 쌓는 좁은 배치(지금의 조달청 → 2040년엔)
function drawAgencyCompact(ctx, w, h, p, idx, prog) {
  const now = performance.now() / 1000;
  const u = h / 100;
  const cyan = '#3fe6ff', green = '#4dffa6';
  const t = (s2, x, y, size, color, weight = 700, align = 'left', maxW = w - 6 * u) => {
    ctx.font = `${weight} ${Math.round(size)}px ${FONT}`;
    const wd = ctx.measureText(s2).width;
    const sz = wd > maxW ? size * maxW / wd : size;
    ctx.font = `${weight} ${Math.round(sz)}px ${FONT}`; ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'alphabetic'; ctx.fillText(s2, x, y);
  };
  t('조달청 이야기', 3 * u, 7 * u, 3.6 * u, cyan, 800);
  t(`${idx + 1} / ${AGENCY.length} · ${p.tab}`, w - 3 * u, 7 * u, 3.2 * u, '#9fc3d4', 700, 'right');
  ctx.fillStyle = 'rgba(63,230,255,0.2)'; ctx.fillRect(3 * u, 9 * u, w - 6 * u, 0.5 * u);
  ctx.fillStyle = cyan; ctx.fillRect(3 * u, 9 * u, (w - 6 * u) * prog, 0.5 * u);
  t(p.head, 3 * u, 18 * u, 6.4 * u, '#ffffff', 800);
  let y = 22 * u;
  if (p.lead) { t(p.lead, 3 * u, y + 3.6 * u, 3.4 * u, cyan, 700); y += 6.5 * u; }
  if (p.kpis) {
    const cw = (w - 6 * u) / p.kpis.length;
    p.kpis.forEach(([kk, v], j) => {
      t(v, 3 * u + cw * j, y + 9 * u, 7.5 * u, '#ffffff', 800, 'left', cw - 2 * u);
      t(kk, 3 * u + cw * j, y + 13.5 * u, 2.9 * u, '#9fc3d4', 700, 'left', cw - 2 * u);
    });
    y += 17 * u;
  }
  if (p.items) {
    const n = Math.min(p.items.length, 6);
    const rh = Math.min(7.2 * u, (h * 0.62 - y) / n);
    p.items.slice(0, n).forEach(([kk, v], j) => {
      const yy = y + j * rh;
      ctx.fillStyle = cyan; ctx.fillRect(3 * u, yy + rh * 0.15, 0.5 * u, rh * 0.7);
      t(kk, 5 * u, yy + rh * 0.55, rh * 0.42, cyan, 800, 'left', w * 0.36);
      t(v, w * 0.42, yy + rh * 0.55, rh * 0.34, '#e8f7ff', 600, 'left', w * 0.55);
    });
    y += n * rh;
  }
  // 2040년엔(아래 빛나는 상자)
  const by = Math.max(y + 2 * u, h * 0.64), bh = h - by - 4 * u;
  ctx.fillStyle = 'rgba(77,255,166,0.07)'; ctx.fillRect(3 * u, by, w - 6 * u, bh);
  ctx.strokeStyle = green; ctx.lineWidth = 0.35 * u; ctx.globalAlpha = 0.6 + 0.3 * Math.sin(now * 2);
  ctx.strokeRect(3 * u, by, w - 6 * u, bh); ctx.globalAlpha = 1;
  t('2040년엔', 5 * u, by + 5.5 * u, 4 * u, green, 800);
  const lines = p.future ?? [];
  const lh = Math.min(6.2 * u, (bh - 8 * u) / Math.max(1, lines.length));
  lines.forEach((ln, j) => t(`· ${ln}`, 5 * u, by + 10.5 * u + j * lh, Math.min(3.3 * u, lh * 0.7), '#e8f7ff', 700, 'left', w - 10 * u));
}

function drawAgencyPage(ctx, w, h, p, idx, prog) {
  const now = performance.now() / 1000;
  const u = h / 100;
  const cyan = '#3fe6ff', green = '#4dffa6';
  const t = (s, x, y, size, color, weight = 700, align = 'left') => {
    ctx.font = `${weight} ${Math.round(size)}px ${FONT}`; ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'alphabetic'; ctx.fillText(s, x, y);
  };
  // 바탕(홀로그램 유리 + 격자 + 흐르는 스캔)
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, 'rgba(4,28,42,0.92)'); bg.addColorStop(1, 'rgba(2,16,26,0.92)');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = cyan; ctx.globalAlpha = 0.07; ctx.lineWidth = 1;
  for (let x = 0; x < w; x += 4 * u) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
  for (let y = 0; y < h; y += 4 * u) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
  ctx.globalAlpha = 1;
  const sy = ((now * 0.15) % 1) * h;
  ctx.fillStyle = 'rgba(63,230,255,0.08)'; ctx.fillRect(0, sy, w, 1.2 * u);
  // 머리띠: 조달청 이야기 + 페이지 점 + 진행 막대
  t('조달청 이야기', 2.5 * u, 7.5 * u, 4.2 * u, cyan, 800);
  t(`${idx + 1} / ${AGENCY.length} · ${p.tab}`, w - 2.5 * u, 7.5 * u, 3.6 * u, '#9fc3d4', 700, 'right');
  ctx.fillStyle = 'rgba(63,230,255,0.2)'; ctx.fillRect(2.5 * u, 9.5 * u, w - 5 * u, 0.5 * u);
  ctx.fillStyle = cyan; ctx.fillRect(2.5 * u, 9.5 * u, (w - 5 * u) * prog, 0.5 * u);
  t(p.head, 2.5 * u, 20 * u, 8 * u, '#ffffff', 800);
  // 왼쪽(약 60%): 지금의 조달청
  const L = w * 0.6;
  let y = 27 * u;
  if (p.lead) { t(p.lead, 2.5 * u, y + 3 * u, 3.6 * u, cyan, 700); y += 7.5 * u; }
  if (p.kpis) {
    const cw = (L - 5 * u) / p.kpis.length;
    p.kpis.forEach(([kk, v], j) => {
      t(v, 2.5 * u + cw * j, y + 13 * u, 11 * u, '#ffffff', 800);
      t(kk, 2.5 * u + cw * j, y + 19 * u, 3.4 * u, '#9fc3d4', 700);
    });
    y += 24 * u;
  }
  if (p.items) {
    const cols = p.items.length > 3 ? 2 : 1;
    const rows = Math.ceil(p.items.length / cols);
    const cw = (L - 5 * u) / cols, rh = Math.min(15 * u, (h - y - 9 * u) / rows);
    p.items.forEach(([kk, v], j) => {
      const x = 2.5 * u + (j % cols) * cw, yy = y + Math.floor(j / cols) * rh;
      ctx.fillStyle = cyan; ctx.fillRect(x, yy + rh * 0.14, 0.6 * u, rh * 0.68);
      t(kk, x + 2 * u, yy + rh * 0.44, rh * 0.32, cyan, 800);
      t(v, x + 2 * u, yy + rh * 0.8, Math.min(rh * 0.25, cw * 0.035), '#e8f7ff', 600);
    });
  }
  if (p.note) t(p.note, 2.5 * u, h - 3.5 * u, 3 * u, '#9fc3d4', 600);
  // 오른쪽(약 40%): 2040년엔 — 빛나는 패널
  const rx = L + 1.5 * u, rw = w - rx - 2.5 * u, ry = 26 * u, rh2 = h - ry - 8 * u;
  ctx.fillStyle = 'rgba(77,255,166,0.06)'; ctx.fillRect(rx, ry, rw, rh2);
  ctx.strokeStyle = green; ctx.lineWidth = 0.4 * u; ctx.globalAlpha = 0.6 + 0.3 * Math.sin(now * 2);
  ctx.strokeRect(rx, ry, rw, rh2); ctx.globalAlpha = 1;
  t('2040년엔', rx + 2 * u, ry + 7 * u, 5 * u, green, 800);
  // 회전하는 고리 장식
  const cx = rx + rw - 7 * u, cy = ry + 5.5 * u;
  ctx.strokeStyle = green; ctx.lineWidth = 0.4 * u;
  ctx.beginPath(); ctx.arc(cx, cy, 3.4 * u, now, now + Math.PI * 1.4); ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, 2.2 * u, -now * 1.6, -now * 1.6 + Math.PI); ctx.stroke();
  (p.future ?? []).forEach((ln, j) => {
    const yy = ry + 16 * u + j * 15 * u;
    ctx.fillStyle = green; ctx.beginPath(); ctx.arc(rx + 3 * u, yy - 1.2 * u, 0.9 * u, 0, Math.PI * 2); ctx.fill();
    const words = ln.split(' ');
    let line = '', ly = yy;
    ctx.font = `700 ${Math.round(3.4 * u)}px ${FONT}`;
    for (const wd of words) {
      const test = line ? `${line} ${wd}` : wd;
      if (ctx.measureText(test).width > rw - 8 * u && line) { t(line, rx + 5.5 * u, ly, 3.4 * u, '#e8f7ff', 700); line = wd; ly += 4.6 * u; } else line = test;
    }
    t(line, rx + 5.5 * u, ly, 3.4 * u, '#e8f7ff', 700);
  });
}
