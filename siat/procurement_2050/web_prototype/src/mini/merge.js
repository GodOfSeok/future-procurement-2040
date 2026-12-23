import { W, H, rr, txt, clamp, rand, sfx } from './core.js';

// 임무 7 · 혁신제품 — 수박 게임 방식의 합치기
// 아직 혁신제품이 아닌 부품들이 병 속으로 떨어진다. 같은 것끼리 닿으면 합쳐져 한 단계 위로 업그레이드!
// 2040년에 새로 나올 법한 제품이 "혁신제품"이 되고, 그 뒤에도 계속 합치면 2050년 이스터에그 제품이 나온다.
// [이름, 이모지, 반지름, 색, 설명]
const TIERS = [
  ['나사 부품', '🔩', 17, '#ffd9b3', '아주 작은 부품'],
  ['배터리 셀', '🔋', 23, '#ffc2c2', '전기를 담는 부품'],
  ['센서', '📡', 29, '#c4e3ff', '주변을 느끼는 부품'],
  ['AI 칩', '🧠', 36, '#d4f5c0', '스스로 생각하는 두뇌'],
  ['시제품 로봇', '🤖', 44, '#f3cdf8', '아직 시험 중인 로봇'],
  ['산불 감시 드론', '🚁', 53, '#ffe9a8', '혁신제품! 산불을 먼저 찾아요'],
  ['자율주행 셔틀', '🚌', 63, '#a9d0ff', '혁신제품! 운전사 없이 달려요'],
  ['재활 로봇 팔', '🦾', 74, '#b8f2f0', '혁신제품! 다친 몸을 도와줘요'],
  ['공공 관측 위성', '🛰️', 86, '#ffc8c8', '혁신제품! 하늘에서 재난을 봐요'],
  ['스마트 시티', '🏙️', 99, '#d9f3dd', '혁신제품! 도시 전체를 돌봐요'],
  ['달 기지 (2050)', '🌙', 112, '#fff3b0', '이스터에그! 2050년의 꿈'],
  ['우주 정거장 (2050)', '🚀', 126, '#e5c8fb', '이스터에그! 조달청도 우주로'],
];
const MAXT = TIERS.length - 1;
const INNO_FROM = 5; // 이 단계부터 혁신제품
const EGG_FROM = 10; // 이 단계부터 이스터에그
const L = 270, R = 590, TOP = 66, BOT = 476, LINE = 112; // 병 안쪽 범위와 경고선

export default {
  id: 'merge',
  title: '혁신제품 합치기',
  mission: '7 · 혁신제품',
  ref: '수박 게임 (같은 것끼리 합치기)',
  goal: '같은 부품끼리 합쳐 업그레이드하고, 2040년의 "혁신제품"을 만들어 보세요. 혁신제품이 된 뒤에도 계속 합치면 2050년 이스터에그 제품이 나와요!',
  story: '새 기술은 처음엔 작은 부품이에요. 같은 것끼리 합치면 한 단계 자라나고, 시범 사용을 거쳐 마침내 "혁신제품"이 돼요. 조달청은 이런 제품의 첫 고객이 되어 키워 줘요. 부품을 병에 넣어 키워 볼까요?',
  how: '화면을 움직여 놓을 위치를 정하고 클릭(또는 Space)하면 부품이 떨어져요. 같은 부품 둘이 닿으면 합쳐져서 다음 단계가 돼요. 병이 꽉 차서 경고선을 넘은 채로 오래 있으면 끝나요. 오른쪽 "진화의 길"에서 다음 제품을 확인하세요.',
  link: '혁신제품은 새 기술 제품이 시범 사용과 인증을 거쳐 공공 조달 시장에 들어오도록 키우는 제도예요. 작은 부품이 합쳐져 자라는 모습처럼, 조달청은 신기술이 자라도록 첫 고객이 되어 도와줘요.',
  scoreInfo: '실력 50점 = 만든 가장 높은 단계. 첫 혁신제품(🚁)을 만들면 70% 이상, 그 위로 올라갈수록 만점에 가까워져요(이스터에그까지 가면 만점).',
  learn: '새 기술은 한 번에 완성되지 않아요. 부품이 하나씩 합쳐지듯 시범 사용에서 실패와 개선을 거치며 자라고, 그 과정을 공공이 첫 고객으로서 도와주는 것이 혁신조달이에요.',
  params: [
    { key: 'goalTier', label: '목표 단계(0~9, 5=첫 혁신제품)', value: 5, min: 3, max: 9, step: 1 },
    { key: 'time', label: '제한 시간(초)', value: 180, min: 40, max: 600, step: 10 },
    { key: 'startMax', label: '처음에 떨어지는 가장 큰 단계(0~4)', value: 3, min: 1, max: 4, step: 1 },
    { key: 'gravity', label: '중력 세기', value: 900, min: 400, max: 1600, step: 50 },
  ],
  judge: {
    q: '신기술 기업의 시범 제품이 시험 중 한 번 고장 났어요. 혁신제품으로 키우려면 어떻게 할까요?',
    options: [
      { label: '고장 원인을 같이 찾고, 개선한 뒤 다시 시범 사용 기회를 준다', pts: 50, note: '정답이에요. 혁신조달은 실패를 배움으로 삼아 제품이 자라도록 도와주는 제도예요.' },
      { label: '한 번 고장 났으니 바로 탈락시킨다', pts: 15, note: '실패를 너무 엄하게 보면 새로운 기술이 시장에 들어오기 어려워요.' },
      { label: '고장은 눈감고 그대로 구매한다', pts: 5, note: '안전과 품질 확인 없이 사면 위험해요. 개선 확인이 필요해요.' },
    ],
  },
  make(stage, P, api) {
    const c = api.canvas();
    const g = c.getContext('2d');
    const goal = clamp(Math.round(P.goalTier), 1, MAXT - 1);
    let balls = [], pops = [], t = 0, tLeft = P.time, score = 0, maxT = 0, found = new Set(), over = 0, drop = 0.2, curX = (L + R) / 2, nextT = 0, curT = 0, msg = '', msgT = 0, reached = false, danger = 0;
    const rt = () => Math.floor(Math.random() * (clamp(Math.round(P.startMax), 0, 4) + 1));
    curT = rt(); nextT = rt();
    const mass = (b) => b.r * b.r;

    const resultBtn = document.createElement('button');
    resultBtn.className = 'mg-btn mg-end';
    resultBtn.textContent = '이만하고 결과 보기';
    resultBtn.style.display = 'none';
    resultBtn.onclick = () => api.finish(skill(), `최고: ${TIERS[maxT][0]} · 점수 ${score}`);
    stage.appendChild(resultBtn);

    function skill() {
      if (maxT < goal) return clamp((maxT / goal) * 0.7, 0, 0.7);
      return clamp(0.7 + 0.3 * ((maxT - goal) / Math.max(1, EGG_FROM + 1 - goal)), 0.7, 1);
    }
    function add(tier, x, y, vx = 0, vy = 0) {
      const b = { x, y, vx, vy, t: tier, r: TIERS[tier][2], age: 0, m: false, grow: 0.6 };
      balls.push(b);
      return b;
    }
    function release() {
      if (api.over || drop > 0) return;
      const r = TIERS[curT][2];
      add(curT, clamp(curX, L + r, R - r), LINE - 46 - r * 0.2, 0, 60);
      sfx.tick(); drop = 0.55;
      curT = nextT; nextT = rt();
    }
    api.on(c, 'pointermove', (e) => { curX = api.pos(e, c).x; });
    api.on(c, 'pointerdown', (e) => { curX = api.pos(e, c).x; release(); });
    api.on(window, 'keydown', (e) => {
      if (e.code === 'Space') { e.preventDefault(); release(); }
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') curX -= 22;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') curX += 22;
    });

    function step(dt) {
      const SUB = 6, h = dt / SUB;
      for (let s = 0; s < SUB; s++) {
        for (const b of balls) {
          b.vy += P.gravity * h; b.x += b.vx * h; b.y += b.vy * h; b.vx *= 0.9993; b.vy *= 0.9993;
          if (b.x - b.r < L) { b.x = L + b.r; b.vx = Math.abs(b.vx) * 0.2; }
          if (b.x + b.r > R) { b.x = R - b.r; b.vx = -Math.abs(b.vx) * 0.2; }
          if (b.y + b.r > BOT) { b.y = BOT - b.r; b.vy = -Math.abs(b.vy) * 0.12; b.vx *= 0.96; }
        }
        const merges = [];
        for (let pass = 0; pass < 2; pass++) {
          for (let i = 0; i < balls.length; i++) {
            for (let j = i + 1; j < balls.length; j++) {
              const a = balls[i], b = balls[j];
              const dx = b.x - a.x, dy = b.y - a.y, rs = a.r + b.r;
              if (Math.abs(dx) > rs || Math.abs(dy) > rs) continue;
              const d2 = dx * dx + dy * dy;
              if (d2 >= rs * rs) continue;
              const d = Math.sqrt(d2) || 0.001;
              if (a.t === b.t && a.t < MAXT && !a.m && !b.m) { a.m = b.m = true; merges.push([a, b]); continue; }
              if (a.m || b.m) continue;
              const nx = dx / d, ny = dy / d, ov = rs - d, ma = mass(a), mb = mass(b);
              a.x -= nx * ov * (mb / (ma + mb)) * 0.9; a.y -= ny * ov * (mb / (ma + mb)) * 0.9;
              b.x += nx * ov * (ma / (ma + mb)) * 0.9; b.y += ny * ov * (ma / (ma + mb)) * 0.9;
              const rvn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
              if (rvn < 0) {
                const imp = (-(1.05) * rvn) / (1 / ma + 1 / mb);
                a.vx -= (imp * nx) / ma; a.vy -= (imp * ny) / ma; b.vx += (imp * nx) / mb; b.vy += (imp * ny) / mb;
                const tx = -ny, ty = nx, rvt = (b.vx - a.vx) * tx + (b.vy - a.vy) * ty; // 살짝 마찰
                a.vx += tx * rvt * 0.02; a.vy += ty * rvt * 0.02; b.vx -= tx * rvt * 0.02; b.vy -= ty * rvt * 0.02;
              }
            }
          }
        }
        for (const [a, b] of merges) {
          const nt = a.t + 1;
          const nb = add(nt, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.vx + b.vx) / 2, (a.vy + b.vy) / 2);
          nb.grow = 0; a.dead = b.dead = true;
          pops.push({ x: nb.x, y: nb.y, r: nb.r, life: 0.45, c: TIERS[nt][3] });
          score += (nt + 1) * (nt + 1) * 2;
          if (nt > maxT) maxT = nt;
          if (!found.has(nt)) {
            found.add(nt);
            if (nt >= EGG_FROM) { msg = `✨ 이스터에그! ${TIERS[nt][0]}`; msgT = 2.4; sfx.win(); }
            else if (nt >= INNO_FROM) { msg = `🎉 혁신제품 탄생! ${TIERS[nt][0]}`; msgT = 2.4; sfx.win(); }
            else { msg = `${TIERS[nt][0]}로 업그레이드!`; msgT = 1; sfx.good(); }
          } else sfx.good();
          if (nt >= goal && !reached) { reached = true; resultBtn.style.display = 'block'; msg = `🎉 목표 달성! ${TIERS[nt][0]} — 더 합쳐 볼까요?`; msgT = 3; }
        }
        if (merges.length) balls = balls.filter((b) => !b.dead);
      }
    }

    api.loop((dt) => {
      t += dt; drop = Math.max(0, drop - dt); msgT = Math.max(0, msgT - dt);
      tLeft -= dt;
      if (tLeft <= 0) { api.finish(skill(), `시간 종료 · 최고 ${TIERS[maxT][0]}`); return; }
      step(dt);
      for (const b of balls) { b.age += dt; b.grow = Math.min(1, b.grow + dt * 5); }
      for (const p of pops) p.life -= dt;
      pops = pops.filter((p) => p.life > 0);
      // 경고선: 오래 넘어가 있으면 끝
      const over_ = balls.some((b) => b.age > 1.4 && b.y - b.r < LINE && Math.hypot(b.vx, b.vy) < 40);
      danger = over_ ? danger + dt : Math.max(0, danger - dt * 2);
      if (danger > 2.4) { api.finish(skill(), `병이 가득 찼어요 · 최고 ${TIERS[maxT][0]}`); return; }
      api.hud(`점수 ${score} · 최고 단계 ${TIERS[maxT][0]}${maxT >= INNO_FROM ? ' ⭐' : ''} · 남은 시간 ${Math.max(0, tLeft).toFixed(0)}초`);
    }, () => {
      // 배경(따뜻한 방)
      const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#f6d9a8'); bg.addColorStop(1, '#e8b878');
      g.fillStyle = bg; g.fillRect(0, 0, W, H);
      g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(0, 380, W, 120);
      // 병
      g.fillStyle = 'rgba(255,255,255,0.35)'; rr(g, L - 8, TOP, R - L + 16, BOT - TOP + 10, 14); g.fill();
      g.strokeStyle = '#d4a257'; g.lineWidth = 8; rr(g, L - 8, TOP, R - L + 16, BOT - TOP + 10, 14); g.stroke();
      g.fillStyle = 'rgba(255,255,255,0.4)'; g.fillRect(L - 2, TOP + 8, 8, BOT - TOP - 20);
      const dang = danger > 0;
      g.strokeStyle = dang ? `rgba(255,60,60,${0.5 + 0.5 * Math.sin(t * 12)})` : 'rgba(255,255,255,0.7)'; g.setLineDash([10, 8]); g.lineWidth = 3;
      g.beginPath(); g.moveTo(L, LINE); g.lineTo(R, LINE); g.stroke(); g.setLineDash([]);
      txt(g, '경고선', R - 36, LINE - 10, 12, dang ? '#ff4040' : 'rgba(255,255,255,0.9)');
      // 공 그리기(귀엽게: 동그란 몸 + 이모지 + 얼굴)
      const drawBall = (b, alpha = 1) => {
        const T = TIERS[b.t], r = b.r * (0.6 + 0.4 * (b.grow ?? 1));
        g.save(); g.globalAlpha = alpha; g.translate(b.x, b.y);
        g.fillStyle = 'rgba(0,0,0,0.12)'; g.beginPath(); g.arc(2, 4, r, 0, 6.28); g.fill();
        const gr = g.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.35, T[3]); gr.addColorStop(1, T[3]);
        g.fillStyle = gr; g.beginPath(); g.arc(0, 0, r, 0, 6.28); g.fill();
        g.strokeStyle = b.t >= INNO_FROM ? (b.t >= EGG_FROM ? '#b17cf0' : '#f2b01e') : 'rgba(120,80,40,0.55)'; g.lineWidth = b.t >= INNO_FROM ? 4 : 2.5; g.stroke();
        g.font = `${r * 1.0}px "Segoe UI Emoji","Apple Color Emoji",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#000'; g.fillText(T[1], 0, -r * 0.1);
        // 얼굴
        g.fillStyle = '#3a2a1a'; g.beginPath(); g.arc(-r * 0.3, r * 0.5, Math.max(1.8, r * 0.065), 0, 6.28); g.arc(r * 0.3, r * 0.5, Math.max(1.8, r * 0.065), 0, 6.28); g.fill();
        g.fillStyle = 'rgba(255,120,140,0.55)'; g.beginPath(); g.ellipse(-r * 0.52, r * 0.62, r * 0.12, r * 0.07, 0, 0, 6.28); g.ellipse(r * 0.52, r * 0.62, r * 0.12, r * 0.07, 0, 0, 6.28); g.fill();
        g.strokeStyle = '#3a2a1a'; g.lineWidth = Math.max(1.2, r * 0.035); g.beginPath(); g.arc(0, r * 0.52, r * 0.1, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke();
        if (b.t >= INNO_FROM) { g.font = `${Math.max(12, r * 0.32)}px "Segoe UI Emoji",sans-serif`; g.fillText(b.t >= EGG_FROM ? '✨' : '⭐', r * 0.62, -r * 0.62); }
        g.restore();
      };
      for (const b of balls) drawBall(b);
      for (const p of pops) { g.strokeStyle = p.c; g.lineWidth = 6 * (p.life / 0.45); g.beginPath(); g.arc(p.x, p.y, p.r * (1.1 + (0.45 - p.life) * 1.5), 0, 6.28); g.stroke(); }
      // 떨어뜨릴 부품 미리보기
      if (!api.over) {
        const r = TIERS[curT][2], x = clamp(curX, L + r, R - r);
        g.strokeStyle = 'rgba(255,255,255,0.6)'; g.setLineDash([4, 8]); g.lineWidth = 2; g.beginPath(); g.moveTo(x, LINE - 40); g.lineTo(x, BOT); g.stroke(); g.setLineDash([]);
        if (drop <= 0) drawBall({ x, y: LINE - 46 - r * 0.2, t: curT, r, grow: 1 }, 1);
      }
      // 왼쪽 패널: 점수 · 다음
      g.fillStyle = 'rgba(255,255,255,0.75)'; rr(g, 24, 74, 190, 100, 18); g.fill();
      txt(g, '점수', 119, 98, 18, '#8a5a1a'); txt(g, String(score), 119, 138, 38, '#c0392b');
      g.fillStyle = 'rgba(255,255,255,0.75)'; rr(g, 24, 190, 190, 130, 18); g.fill();
      txt(g, '다음 부품', 119, 212, 16, '#8a5a1a');
      drawBall({ x: 119, y: 268, t: nextT, r: Math.min(34, TIERS[nextT][2] * 1.1), grow: 1 });
      txt(g, TIERS[nextT][0], 119, 306, 13, '#6a4a2a');
      g.fillStyle = 'rgba(255,255,255,0.75)'; rr(g, 24, 336, 190, 130, 18); g.fill();
      txt(g, '목표', 119, 358, 16, '#8a5a1a');
      txt(g, `${TIERS[goal][1]} ${TIERS[goal][0]}`, 119, 388, 15, '#2f5fb0');
      txt(g, goal >= INNO_FROM ? '⭐ 혁신제품 만들기' : '이 단계까지 키우기', 119, 414, 13, '#6a4a2a');
      txt(g, reached ? '달성! 계속 합쳐 보세요 ✨' : '합치고 합쳐서!', 119, 440, 13, reached ? '#2f9a5a' : '#8a6a3a');
      // 오른쪽 패널: 진화의 길
      g.fillStyle = 'rgba(255,255,255,0.75)'; rr(g, 606, 30, 178, 448, 18); g.fill();
      txt(g, '진화의 길', 695, 52, 17, '#8a5a1a');
      TIERS.forEach((T, i) => {
        const col = i % 2, row = Math.floor(i / 2), x = 640 + col * 84, y = 90 + row * 64;
        const seen = found.has(i) || i === 0 || (i <= maxT);
        g.globalAlpha = seen ? 1 : 0.35;
        g.fillStyle = T[3]; g.beginPath(); g.arc(x, y, 22, 0, 6.28); g.fill();
        g.strokeStyle = i >= EGG_FROM ? '#b17cf0' : i >= INNO_FROM ? '#f2b01e' : 'rgba(120,80,40,0.5)'; g.lineWidth = i >= INNO_FROM ? 3.5 : 2; g.stroke();
        g.font = '24px "Segoe UI Emoji",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#000'; g.fillText(seen ? T[1] : '❔', x, y + 1);
        txt(g, seen ? T[0].replace(' (2050)', '') : '???', x, y + 33, 10, '#5a3a1a', 'center', 800);
        g.globalAlpha = 1;
      });
      txt(g, '노란 테두리 ⭐ 혁신제품 · 보라 ✨ 이스터에그', 695, 468, 9, '#7a5a2a', 'center', 800);
      if (msgT > 0) { g.fillStyle = 'rgba(40,24,8,0.8)'; rr(g, W / 2 - 230, 20, 460, 38, 12); g.fill(); txt(g, msg, W / 2, 40, 20, '#fff2a8'); }
    });
  },
};
