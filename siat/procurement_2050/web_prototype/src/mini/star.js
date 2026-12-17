import { W, H, rr, txt, rand, sfx } from './core.js';

// 임무 2 · 시설공사 종합심사 — 별따죠(숫자 순서대로 빠르게 누르기) 방식을 서류로
// 서류 10장에 1~10번이 붙어 있다. 번호 순서대로 누르면 그 서류의 번호가 "다음 새 번호"로 바뀌어 계속 이어진다(목표 번호까지).
// 가짜(위조) 서류는 이미 있는 번호를 달고 섞여 있다. 레벨이 오를수록 목표 번호가 커진다.
const DOCS = ['시공 실적', '안전 기록', '기술자 명단', '재무 확인서', '납세 증명', '보험 증권', '건설 면허', '입찰 보증서', '시방서', '공정표', '하도급 계획', '사업자 등록증', '품질 계획서', '환경 서약서', '자격 증명'];

export default {
  id: 'star',
  title: '서류 확인 도장 찍기',
  mission: '2 · 시설공사 종합심사',
  ref: '별따죠 (숫자 순서대로 누르기)',
  goal: '서류의 번호를 1번부터 순서대로 빠르게 확인(도장)하세요. 누른 서류는 다음 새 번호를 달고 계속 이어져요. 번호를 따라 목표 번호까지 가면 레벨 통과!',
  story: '종합심사는 확인할 서류가 정말 많아요. 번호 순서대로 하나씩 도장을 찍어 확인해요. 그런데 위조 서류가 이미 있는 번호를 달고 섞여 있으니 속지 마세요!',
  how: '책상 위 서류의 번호를 1번부터 차례로 눌러요. 누르면 도장이 찍히고, 그 서류는 새 번호로 바뀌어 다음에 또 눌러야 해요(목표 번호까지). 순서가 틀리면 시간이 깎이고, 빨간 "위조 의심" 서류(이미 있는 번호를 달고 있어요)를 누르면 더 깎여요. 레벨이 오를수록 목표 번호가 커져요.',
  link: '종합심사는 가격 · 공사수행능력 · 사회적 책임 서류를 하나도 빠뜨리지 않고 확인해야 해요. 서류를 번호 순서대로 꼼꼼히 확인하고, 위조 서류를 걸러내는 일이 게임의 핵심과 같아요.',
  scoreInfo: '실력 50점 = (통과한 레벨 + 현재 레벨 진행도) ÷ 전체 레벨. 시간이 모자라면 거기서 끝나요.',
  learn: '큰 공사 심사는 서류를 하나라도 빠뜨리면 안 돼요. 서두르더라도 위조 서류에 속지 않는 눈이 필요해요.',
  params: [
    { key: 'levels', label: '레벨 수', value: 3, min: 2, max: 8, step: 1 },
    { key: 'slots', label: '화면에 동시에 보이는 서류 수', value: 10, min: 6, max: 15, step: 1 },
    { key: 'start', label: '첫 레벨 목표 번호(1~이 번호)', value: 10, min: 6, max: 30, step: 1 },
    { key: 'step', label: '레벨마다 목표 번호 늘어나는 수', value: 6, min: 3, max: 20, step: 1 },
    { key: 'secPer', label: '번호 하나당 시간(초)', value: 1.5, min: 0.8, max: 4, step: 0.1 },
    { key: 'fakeFrom', label: '위조 서류가 나오는 레벨', value: 2, min: 1, max: 8, step: 1 },
  ],
  judge: {
    q: 'AI가 "서류 100% 확인 완료"라고 보고했어요. 그런데 방금 위조 서류가 섞여 있는 걸 봤어요. 어떻게 할까요?',
    options: [
      { label: 'AI 보고를 믿지 않고 서류를 직접 한 번 더 대조한다', pts: 50, note: '정답이에요. AI가 놓친 위조 서류가 있을 수 있어서 사람이 직접 확인해야 해요.' },
      { label: '시간이 없으니 AI 보고서를 그대로 결재한다', pts: 10, note: '서둘러 결재하면 위조 서류가 통과될 수 있어요.' },
      { label: '의심스러운 것만 골라 AI에게 다시 맡긴다', pts: 30, note: '절반의 확인이에요. 최종 확인은 사람 몫이에요.' },
    ],
  },
  make(stage, P, api) {
    const c = api.canvas();
    const g = c.getContext('2d');
    const total = P.levels;
    const COLS = 6, ROWS = 3, CW = 128, CH = 118, OX = (W - COLS * CW) / 2, OY = 76, SLOTS = Math.min(15, Math.max(6, Math.round(P.slots)));
    let level = 0, items = [], next = 1, top = 0, target = 0, t = 0, cleared = 0, wait = 0, flash = 0, shake = 0, msg = '', msgT = 0, stamps = [], fakeCount = 0, cellFree = [];

    const cellPos = (cell) => ({ x: OX + (cell % COLS) * CW + CW / 2 + rand(-5, 5), y: OY + Math.floor(cell / COLS) * CH + CH / 2 + rand(-4, 4) });
    function setup() {
      level += 1;
      target = P.start + (level - 1) * P.step;
      const cells = Array.from({ length: COLS * ROWS }, (_, i) => i).sort(() => Math.random() - 0.5);
      const names = [...DOCS].sort(() => Math.random() - 0.5);
      items = [];
      for (let i = 0; i < SLOTS; i++) {
        const p = cellPos(cells[i]);
        items.push({ n: i + 1, fake: false, name: names[i % names.length], cell: cells[i], ...p, w: 114, h: 92, rot: rand(-0.07, 0.07), pop: 0 });
      }
      cellFree = cells.slice(SLOTS);
      top = SLOTS; next = 1; stamps = []; fakeCount = 0;
      t = target * P.secPer + 8 - (level - 1) * 1;
      msg = `레벨 ${level} · 1번 → ${target}번`; msgT = 1.4;
    }
    setup();
    window.__mg = { items: () => items, next: () => next, target: () => target }; // 실험실 점검용(개발 중 확인)

    // 가짜(위조) 서류: 이미 있는 번호를 달고 빈 자리에 나타난다(페이크)
    function spawnFake() {
      if (!cellFree.length || fakeCount >= 3) return;
      const real = items.filter((o) => !o.fake);
      if (!real.length) return;
      const cell = cellFree.pop();
      const copy = real[Math.floor(Math.random() * real.length)];
      items.push({ n: copy.n, fake: true, name: DOCS[Math.floor(Math.random() * DOCS.length)], cell, ...cellPos(cell), w: 114, h: 92, rot: rand(-0.07, 0.07), pop: 0.4, life: 5 });
      fakeCount += 1;
    }

    api.on(c, 'pointerdown', (e) => {
      if (api.over || wait > 0) return;
      const p = api.pos(e, c);
      let hit = null;
      for (const o of items) if (Math.abs(o.x - p.x) <= o.w / 2 && Math.abs(o.y - p.y) <= o.h / 2) hit = o;
      if (!hit) return;
      if (hit.fake) {
        t -= 3; flash = 0.35; shake = 0.3; msg = '위조 서류예요! −3초'; msgT = 0.9; sfx.bad();
        stamps.push({ x: hit.x, y: hit.y, bad: true, life: 0.7 }); cellFree.push(hit.cell); items.splice(items.indexOf(hit), 1); fakeCount -= 1;
        return;
      }
      if (hit.n === next) {
        sfx.good(); stamps.push({ x: hit.x, y: hit.y, bad: false, life: 0.5 });
        next += 1;
        if (top < target) { top += 1; hit.n = top; hit.pop = 0.35; hit.name = DOCS[Math.floor(Math.random() * DOCS.length)]; }
        else { cellFree.push(hit.cell); items.splice(items.indexOf(hit), 1); }
        if (next > target) { cleared += 1; msg = '레벨 클리어! +3초'; msgT = 1; wait = 0.9; sfx.win(); t += 3; }
        else if (level >= P.fakeFrom && Math.random() < 0.35) spawnFake();
      } else { t -= 1.5; flash = 0.2; shake = 0.2; msg = `지금은 ${next}번이에요! −1.5초`; msgT = 0.8; sfx.bad(); }
    });

    api.loop((dt) => {
      flash = Math.max(0, flash - dt); shake = Math.max(0, shake - dt); msgT = Math.max(0, msgT - dt);
      for (const o of items) { o.pop = Math.max(0, (o.pop ?? 0) - dt); if (o.fake) { o.life -= dt; } }
      for (const s of stamps) s.life -= dt;
      stamps = stamps.filter((s) => s.life > 0);
      const gone = items.filter((o) => o.fake && o.life <= 0);
      for (const o of gone) { cellFree.push(o.cell); items.splice(items.indexOf(o), 1); fakeCount -= 1; }
      if (wait > 0) { wait -= dt; if (wait <= 0) { if (level >= total) api.finish(1, `모든 ${total}레벨 통과!`); else setup(); } return; }
      t -= dt;
      if (t <= 0) api.finish((cleared + (next - 1) / target) / total, `시간 초과 · ${cleared}레벨 통과 · ${next - 1}번까지`);
      api.hud(`레벨 ${level} / ${total} · 목표 ${target}번 · 남은 시간 ${Math.max(0, t).toFixed(1)}초 · 다음 번호 ${next > target ? '-' : next}`);
    }, () => {
      const sx = shake ? rand(-5, 5) : 0;
      g.save(); g.translate(sx, 0);
      g.fillStyle = '#7a5c3e'; g.fillRect(-10, 0, W + 20, H);
      for (let i = 0; i < 12; i++) { g.fillStyle = i % 2 ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.04)'; g.fillRect(-10, i * 44, W + 20, 44); }
      g.fillStyle = '#2f3b4f'; g.fillRect(-10, 0, W + 20, 62);
      txt(g, '종합심사 서류함', 24, 31, 22, '#fff', 'left');
      txt(g, `레벨 ${level} · ${next > target ? target : next} / ${target}`, W - 24, 31, 22, '#ffd23f', 'right');
      // 진행 막대
      g.fillStyle = 'rgba(255,255,255,0.15)'; g.fillRect(0, 58, W, 4); g.fillStyle = '#4dffa6'; g.fillRect(0, 58, W * Math.min(1, (next - 1) / target), 4);
      for (const o of items) {
        g.save(); g.translate(o.x, o.y); g.rotate(o.rot);
        const sc = 1 + Math.sin((o.pop ?? 0) * 8) * 0.12; g.scale(sc, sc);
        const isNext = !o.fake && o.n === next;
        g.fillStyle = 'rgba(0,0,0,0.3)'; rr(g, -o.w / 2 + 4, -o.h / 2 + 5, o.w, o.h, 6); g.fill();
        g.fillStyle = '#fbf6e6'; rr(g, -o.w / 2, -o.h / 2, o.w, o.h, 6); g.fill();
        if (isNext) { g.strokeStyle = '#ffd23f'; g.lineWidth = 4; rr(g, -o.w / 2 - 2, -o.h / 2 - 2, o.w + 4, o.h + 4, 8); g.stroke(); }
        g.fillStyle = '#c9b98a'; g.fillRect(-o.w / 2 + 14, 45, o.w - 28, 3);
        if (o.fake) { g.fillStyle = '#d63a3a'; rr(g, -o.w / 2 + 6, -o.h / 2 + 5, o.w - 12, 20, 5); g.fill(); txt(g, '위조 의심', 0, -o.h / 2 + 16, 13, '#fff'); }
        g.fillStyle = o.fake ? '#7a3a3a' : '#2f5fb0'; g.beginPath(); g.arc(0, o.fake ? 0 : -6, o.fake ? 20 : 26, 0, 6.28); g.fill(); // 번호 동그라미는 서류 가운데
        txt(g, String(o.n), 0, o.fake ? 1 : -5, o.n > 9 ? 26 : 31, '#fff');
        txt(g, o.name, 0, 35, 16, o.fake ? '#6a2f2f' : '#3a3320', 'center', 800);
        g.restore();
      }
      for (const s of stamps) {
        g.save(); g.translate(s.x, s.y); g.rotate(-0.25); g.globalAlpha = Math.min(1, s.life * 3);
        g.strokeStyle = s.bad ? '#7a1f1f' : '#c1272d'; g.lineWidth = 4; g.beginPath(); g.arc(0, 4, 28, 0, 6.28); g.stroke();
        txt(g, s.bad ? '반려' : '확인', 0, 4, 20, s.bad ? '#7a1f1f' : '#c1272d'); g.restore();
      }
      if (msgT > 0) txt(g, msg, W / 2, 44, 24, '#ffe27a');
      if (flash > 0) { g.fillStyle = `rgba(255,60,60,${flash})`; g.fillRect(-10, 0, W + 20, H); }
      g.restore();
    });
  },
};
