import { W, H, rr, txt, clamp, rand, pick, sfx } from './core.js';

// 임무 8 · VR 원격 검수 — 컨베이어 불량 판정(반응 게임)
// 드론 상자가 컨베이어를 따라 흐른다. 가장 앞의 상자(노란 테두리)가 이번 검수 대상. 기준에 맞으면 [통과], 어긋나면 [반려].
const BAD = [
  { kind: 'model', why: '모델명이 달라요 (SKY-B30)' },
  { kind: 'light', why: '무게가 너무 가벼워요 (빈 상자 의심)' },
  { kind: 'heavy', why: '무게가 너무 무거워요' },
  { kind: 'dent', why: '상자가 찌그러졌어요 (충격 의심)' },
  { kind: 'seal', why: '봉인 스티커가 없어요' },
];

export default {
  id: 'conveyor',
  title: '출고 전 불량 검수',
  mission: '8 · VR 원격 검수',
  ref: '컨베이어 판정 · 반응 게임',
  goal: '컨베이어 위 드론 상자를 빠르게 판정해, 불량품은 반려하고 정상품은 통과시키세요.',
  story: '출고 전 검수예요! 상자가 계속 흘러오니 기준 카드를 눈에 익히고 빠르게 판정해야 해요. 불량이 새어 나가면 현장에서 큰일이 나요.',
  how: '화면 가운데 노란 테두리 상자가 이번 검수 대상이에요. 아래 [통과]/[반려] 버튼(또는 ← 반려 · → 통과 키, A/D)으로 판정하세요. 기준: 모델명 SKY-B45 · 무게 약 4kg · 봉인 스티커 있음 · 상자 멀쩡. 하나라도 어긋나면 반려! 상자가 오른쪽 끝을 지나가기 전에 판정해야 해요.',
  link: 'VR 원격 검수에서는 로봇과 AI가 상자를 스캔하고, 사람이 최종 판정을 해요. 모델 · 무게 · 외관이 기준과 맞는지 빠르게 걸러내는 일이에요.',
  scoreInfo: '실력 50점 = 정확도 75% + 연속 정답(콤보) 25%. 판정을 놓치면 틀린 것으로 계산해요.',
  learn: '출고 전 검수가 마지막 방어선이에요. AI가 "정상 98%"라고 해도 모델명 · 무게 · 외관은 사람이 한 번 더 확인해야 해요.',
  params: [
    { key: 'boxes', label: '상자 수', value: 24, min: 8, max: 60, step: 2 },
    { key: 'speed', label: '시작 속도(px/초)', value: 110, min: 60, max: 300, step: 10 },
    { key: 'badRate', label: '불량 비율(%)', value: 40, min: 10, max: 70, step: 5 },
  ],
  judge: {
    q: 'AI 스캐너는 "정상 97%"라고 하는데, 상자 한 귀퉁이가 찌그러져 있어요. 어떻게 할까요?',
    options: [
      { label: '찌그러짐은 내부 충격 신호이니 반려하고 다시 확인한다', pts: 50, note: '정답이에요. 눈에 보이는 이상은 AI 점수와 상관없이 사람이 걸러야 해요.' },
      { label: 'AI가 정상이라니 통과시킨다', pts: 5, note: 'AI는 외관 손상을 놓칠 수 있어요. 최종 판정은 사람 몫이에요.' },
      { label: '일단 통과시키고 나중에 현장에서 확인한다', pts: 20, note: '나중에 발견하면 교체 비용과 일정 지연이 더 커져요.' },
    ],
  },
  make(stage, P, api) {
    const c = api.canvas();
    const g = c.getContext('2d');
    const BW = 150, BHT = 112, BY = 150, BELT = BY + BHT - 8;
    let boxes = [], spawned = 0, judged = 0, correct = 0, combo = 0, maxCombo = 0, spawnT = 0, speed = P.speed, feedback = '', fbT = 0, t = 0;
    const btns = document.createElement('div');
    btns.className = 'cv-btns';
    btns.innerHTML = '<button class="cv-rej" data-a="reject">← 반려</button><button class="cv-ok" data-a="pass">통과 →</button>';
    stage.appendChild(btns);

    function spawn() {
      const bad = Math.random() * 100 < P.badRate ? pick(BAD) : null;
      const b = { x: -BW - 10, bad, kg: +(4 + rand(-0.25, 0.25)).toFixed(1), model: 'SKY-B45', seal: true, dent: false, done: false, serial: String(100 + spawned + 1).padStart(4, '0') };
      if (bad?.kind === 'model') b.model = 'SKY-B30';
      if (bad?.kind === 'light') b.kg = +(0.4 + rand(0, 0.3)).toFixed(1);
      if (bad?.kind === 'heavy') b.kg = +(8.5 + rand(0, 1.2)).toFixed(1);
      if (bad?.kind === 'dent') b.dent = true;
      if (bad?.kind === 'seal') b.seal = false;
      boxes.push(b); spawned += 1;
    }
    const front = () => { let f = null; for (const b of boxes) if (!b.done && b.x > -BW * 0.3 && (!f || b.x > f.x)) f = b; return f; };

    function judge(action) {
      if (api.over) return;
      const b = front();
      if (!b) return;
      b.done = true; judged += 1;
      const ok = (action === 'reject') === !!b.bad;
      b.result = ok; b.fly = action === 'reject' ? -1 : 1;
      if (ok) { correct += 1; combo += 1; maxCombo = Math.max(maxCombo, combo); sfx.good(); feedback = b.bad ? `✔ 반려 · ${b.bad.why}` : '✔ 통과'; }
      else { combo = 0; sfx.bad(); feedback = b.bad ? `✖ 불량이었어요 · ${b.bad.why}` : '✖ 정상품이었어요'; }
      fbT = 1.5;
      checkEnd();
    }
    function checkEnd() { if (judged >= P.boxes) api.finish(score(), `정확도 ${Math.round((correct / P.boxes) * 100)}% · 최고 콤보 ${maxCombo}`); }
    const score = () => clamp((correct / P.boxes) * 0.75 + Math.min(1, maxCombo / Math.max(6, P.boxes * 0.6)) * 0.25, 0, 1);

    api.on(window, 'keydown', (e) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') { e.preventDefault(); judge('reject'); }
      if (e.code === 'ArrowRight' || e.code === 'KeyD') { e.preventDefault(); judge('pass'); }
    });
    btns.addEventListener('click', (e) => { const a = e.target.closest('[data-a]')?.dataset.a; if (a) judge(a); });

    api.loop((dt) => {
      t += dt; fbT = Math.max(0, fbT - dt);
      spawnT -= dt;
      const last = boxes.length ? Math.min(...boxes.filter((b) => !b.gone).map((b) => b.x)) : 999;
      if (spawned < P.boxes && (spawnT <= 0 || last > BW + 60) && last > 40) { spawn(); spawnT = (BW + 50) / speed; }
      for (const b of boxes) {
        if (b.done) { b.y = (b.y ?? 0) + b.fly * 520 * dt * 0 ; b.dy = (b.dy ?? 0) + b.fly * 260 * dt; b.alpha = Math.max(0, 1 - Math.abs(b.dy) / 120); if (b.alpha <= 0) b.gone = true; b.x += speed * dt * 0.6; }
        else {
          b.x += speed * dt;
          if (b.x > W - 10) { b.done = true; b.result = false; b.fly = 1; judged += 1; combo = 0; feedback = '✖ 판정을 놓쳤어요'; fbT = 1.3; sfx.bad(); checkEnd(); }
        }
      }
      boxes = boxes.filter((b) => !b.gone && b.x < W + 60);
      speed = P.speed * (1 + Math.floor(judged / 6) * 0.12);
      api.hud(`판정 ${judged} / ${P.boxes} · 정답 ${correct} · 연속 ${combo}콤보`);
    }, () => {
      g.fillStyle = '#182532'; g.fillRect(0, 0, W, H);
      // 기준 카드
      g.fillStyle = '#fff7d8'; rr(g, 20, 14, W - 40, 62, 12); g.fill();
      txt(g, '정상 기준', 92, 34, 16, '#8a6a00');
      txt(g, '모델명 SKY-B45  ·  무게 약 4kg  ·  봉인 스티커 있음  ·  상자 멀쩡', W / 2 + 44, 46, 20, '#3a2e10');
      // 벽 · 창고 느낌
      g.fillStyle = '#213447'; g.fillRect(0, 90, W, 200);
      g.fillStyle = 'rgba(255,255,255,0.05)'; for (let x = 0; x < W; x += 100) g.fillRect(x, 90, 4, 200);
      txt(g, '🛰 VR 원격 검수 라인', 24, 106, 15, '#7fd6ff', 'left', 700);
      // 벨트
      g.fillStyle = '#3a4756'; g.fillRect(0, BELT, W, 46);
      g.fillStyle = '#556678'; for (let x = -((t * speed) % 36); x < W; x += 36) g.fillRect(x, BELT + 8, 18, 6);
      g.fillStyle = '#2a3440'; g.fillRect(0, BELT + 46, W, 12);
      g.fillStyle = '#ff9d2e'; for (let x = 0; x < W; x += 50) g.fillRect(x, BELT + 52, 26, 3);
      const f = front();
      for (const b of boxes) {
        const y = BY + (b.dy ?? 0);
        g.globalAlpha = b.done ? (b.alpha ?? 1) : 1;
        g.save(); if (b.done) { g.translate(b.x + BW / 2, y + BHT / 2); g.rotate((b.fly ?? 0) * 0.3); g.translate(-(b.x + BW / 2), -(y + BHT / 2)); }
        g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(b.x + 6, y + BHT - 2, BW - 8, 8);
        g.fillStyle = '#c99f6a'; rr(g, b.x, y, BW, BHT, 8); g.fill();
        g.fillStyle = '#a57d4a'; g.fillRect(b.x, y + 12, BW, 10);
        g.fillStyle = '#e8d3a8'; g.fillRect(b.x + BW / 2 - 12, y, 24, BHT);
        if (b.dent) { g.fillStyle = '#5e4222'; g.beginPath(); g.moveTo(b.x + BW - 40, y); g.lineTo(b.x + BW, y + 38); g.lineTo(b.x + BW - 14, y + 62); g.lineTo(b.x + BW - 54, y + 26); g.closePath(); g.fill(); g.strokeStyle = '#3a2812'; g.lineWidth = 2; g.beginPath(); g.moveTo(b.x + BW - 40, y); g.lineTo(b.x + BW - 28, y + 40); g.stroke(); }
        g.fillStyle = '#fbfaf0'; rr(g, b.x + 10, y + 30, 86, 50, 5); g.fill();
        txt(g, '🚁 ' + b.model, b.x + 53, y + 45, 13, '#222', 'center', 800);
        txt(g, `${b.kg}kg`, b.x + 53, y + 66, 19, '#c0392b', 'center', 900);
        txt(g, `#${b.serial}`, b.x + 48, y + BHT - 12, 12, '#fff', 'center', 700);
        if (b.seal) { g.fillStyle = '#2ecc71'; g.beginPath(); g.arc(b.x + BW - 28, y + 70, 15, 0, 6.28); g.fill(); txt(g, '봉인', b.x + BW - 28, y + 70, 12, '#fff'); }
        else { g.strokeStyle = 'rgba(255,255,255,0.5)'; g.setLineDash([4, 4]); g.lineWidth = 2; g.beginPath(); g.arc(b.x + BW - 28, y + 70, 15, 0, 6.28); g.stroke(); g.setLineDash([]); }
        g.restore(); g.globalAlpha = 1;
        if (!b.done && b === f) {
          g.strokeStyle = '#ffd23f'; g.lineWidth = 4; rr(g, b.x - 4, y - 4, BW + 8, BHT + 8, 10); g.stroke();
          txt(g, '▼ 검수 대상', b.x + BW / 2, y - 18 + Math.sin(t * 8) * 3, 16, '#ffd23f');
        }
        if (b.done && b.result !== undefined && b.alpha > 0.3) txt(g, b.result ? '✔' : '✖', b.x + BW / 2, y - 14, 30, b.result ? '#4dffa6' : '#ff6b6b');
      }
      if (fbT > 0) txt(g, feedback, W / 2, 340, 22, feedback.startsWith('✔') ? '#4dffa6' : '#ff8a8a');
    });
  },
};
