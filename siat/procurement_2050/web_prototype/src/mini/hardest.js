import { W, H, txt, clamp, sfx } from './core.js';

// 임무 3 · 조달지원(합동토론회) — 세상에서 제일 어려운 게임 방식
// 사업비 가방을 움직여 날아다니는 삭감 가위를 피해 결재함까지 간다. 법정 시설 아이콘은 꼭 챙겨야 한다.
const LEVELS = [
  {
    floors: [[50, 190, 110, 120], [160, 140, 440, 220], [600, 190, 140, 120]],
    start: [100, 250], goal: [600, 190, 140, 120],
    coins: [],
    balls: [[250, 165, 250, 335, 80, 0], [390, 335, 390, 165, 80, 0.5], [530, 165, 530, 335, 80, 0]],
    label: '레벨 1 · 쉬움 · 삭감 가위 피하기',
  },
  {
    // 2단계: ㄹ자로 꺾이는 긴 복도(폭 넉넉하게) · 법정 시설 3개
    floors: [[30, 60, 100, 100], [130, 60, 560, 84], [606, 60, 84, 210], [140, 186, 550, 84], [140, 186, 84, 214], [140, 316, 560, 84], [700, 296, 80, 124]],
    start: [80, 110], goal: [700, 296, 80, 124],
    coins: [[380, 102], [510, 228], [410, 358]],
    balls: [[250, 74, 250, 130, 85, 0], [370, 130, 370, 74, 85, 0.5], [490, 74, 490, 130, 85, 0],
      [618, 165, 678, 165, 85, 0],
      [270, 200, 270, 256, 85, 0], [390, 256, 390, 200, 85, 0.5], [510, 200, 510, 256, 85, 0],
      [152, 290, 212, 290, 85, 0],
      [270, 330, 270, 386, 85, 0], [390, 386, 390, 330, 85, 0.5], [510, 330, 510, 386, 85, 0]],
    label: '레벨 2 · 보통 · 긴 복도와 법정 시설 3개',
  },
  {
    // 3단계: 긴 복도 두 줄(위 · 아래)을 잇고, 복도마다 풍차 4개가 돌아간다. 날개 사이로 타이밍 맞게 지나간다.
    floors: [[30, 60, 100, 100], [130, 50, 600, 120], [640, 170, 90, 150], [130, 320, 600, 120], [30, 330, 100, 100]],
    start: [80, 110], goal: [30, 330, 100, 100],
    coins: [[310, 62], [490, 430], [310, 332]],
    mills: [[220, 110, 50, 0.9, 0, 4], [400, 110, 50, -0.9, 0.4, 4], [580, 110, 50, 0.9, 0.8, 4],
      [580, 380, 50, 0.9, 0, 4], [400, 380, 50, -0.9, 0.4, 4], [220, 380, 50, 0.9, 0.8, 4]], // [중심x, 중심y, 날개 길이, 초당 회전(rad), 시작 각도, 날개 수]
    balls: [[655, 195, 715, 195, 80, 0], [715, 260, 655, 260, 80, 0.5]],
    label: '레벨 3 · 조금 어려움 · 풍차 복도 두 줄',
  },
];

export default {
  id: 'hardest',
  title: '사업비 가방 지키기',
  mission: '3 · 조달지원(합동토론회)',
  ref: '세상에서 제일 어려운 게임 (조작 방식만 참고)',
  goal: '사업비 가방(💼)을 날아다니는 예산 삭감 가위(✂️)를 피해, 법정 시설 아이콘을 챙기며 결재함(📥)까지 옮기세요.',
  story: '예산은 줄여야 하는데 청사 복도에는 삭감 가위가 쌩쌩 날아다녀요. 가위를 피해 사업비 가방을 지키면서, 줄이면 안 되는 법정 시설(소화 설비 · 장애인 시설 · 스프링클러)은 꼭 챙겨 가요!',
  how: '방향키(또는 WASD)로 가방을 움직여요. 마우스를 누르고 있으면 그쪽으로 이동해요. 가위에 닿으면 처음 자리로 돌아가고 법정 시설도 다시 놓여요. 법정 시설을 모두 챙겨야 결재함에 넣을 수 있어요.',
  link: '합동토론회에서는 사업비를 줄여야 하지만 스프링클러, 장애인 엘리베이터 같은 법정 시설은 줄이면 안 돼요. 압박을 피하면서 꼭 지킬 것을 챙기는 일이에요.',
  scoreInfo: '실력 50점 = 통과한 레벨 ÷ 3 × (1 − 실패 횟수 × 3%, 최대 45% 감점).',
  learn: '예산을 줄일 때는 줄여도 되는 것과 절대 줄이면 안 되는 것(안전 · 법정 시설)을 구분해야 해요.',
  params: [
    { key: 'time', label: '전체 제한 시간(초)', value: 240, min: 40, max: 600, step: 10 },
    { key: 'ballSpeed', label: '공 속도 배율(%)', value: 100, min: 50, max: 200, step: 10 },
    { key: 'speed', label: '내 속도(px/초)', value: 190, min: 100, max: 300, step: 5 },
  ],
  judge: {
    q: '사업비를 30억 줄여야 해요. AI가 "스프링클러와 장애인 엘리베이터도 줄이면 비용이 많이 절감된다"고 제안했어요.',
    options: [
      { label: '법정 시설은 지키고, 다른 항목에서 줄일 방법을 찾는다', pts: 50, note: '정답이에요. 안전과 법으로 정해진 시설은 비용 때문에 줄일 수 없어요.' },
      { label: 'AI 제안대로 가장 큰 금액부터 줄인다', pts: 5, note: 'AI는 금액만 봤어요. 사람이 안전 기준을 확인해야 해요.' },
      { label: '전체 항목을 똑같은 비율로 줄인다', pts: 25, note: '공평해 보여도 꼭 필요한 시설까지 줄어들 수 있어요.' },
    ],
  },
  make(stage, P, api) {
    const c = api.canvas();
    const g = c.getContext('2d');
    const S = 22;
    let lv = 0, p = { x: 0, y: 0 }, got = [], deaths = 0, cleared = 0, tLeft = P.time, t = 0, msg = '', msgT = 0, flash = 0, wait = 0, pointer = null;
    const keys = new Set();

    function load(i) {
      const L = LEVELS[i];
      p = { x: L.start[0] - S / 2, y: L.start[1] - S / 2 };
      got = L.coins.map(() => false);
      msg = L.label; msgT = 2;
    }
    load(0);
    window.__mgHard = { jump: (i) => { lv = i; load(i); } }; // 실험실 점검용: 원하는 레벨로 바로 이동
    const inside = (L, x, y) => L.floors.some(([fx, fy, fw, fh]) => x >= fx && x <= fx + fw && y >= fy && y <= fy + fh);
    const fits = (L, x, y) => inside(L, x + 1, y + 1) && inside(L, x + S - 1, y + 1) && inside(L, x + 1, y + S - 1) && inside(L, x + S - 1, y + S - 1);

    api.on(window, 'keydown', (e) => { if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault(); keys.add(e.code); });
    api.on(window, 'keyup', (e) => keys.delete(e.code));
    api.on(c, 'pointerdown', (e) => { pointer = api.pos(e, c); c.setPointerCapture?.(e.pointerId); });
    api.on(c, 'pointermove', (e) => { if (pointer) pointer = api.pos(e, c); });
    api.on(window, 'pointerup', () => { pointer = null; });

    const ballPos = (b) => {
      const [x1, y1, x2, y2, sp, ph] = b;
      if (!sp) return { x: x1, y: y1 };
      const len = Math.hypot(x2 - x1, y2 - y1);
      const k = ((t * sp * (P.ballSpeed / 100)) / len + ph) % 2;
      const f = k <= 1 ? k : 2 - k;
      return { x: x1 + (x2 - x1) * f, y: y1 + (y2 - y1) * f };
    };

    function die() {
      deaths += 1; flash = 0.35; sfx.bad();
      load(lv);
      msg = '부딪혔어요! 처음부터'; msgT = 0.9;
    }

    api.loop((dt) => {
      t += dt; msgT = Math.max(0, msgT - dt); flash = Math.max(0, flash - dt);
      if (wait > 0) { wait -= dt; if (wait <= 0) { if (lv >= LEVELS.length) api.finish(score(), '모든 레벨 통과!'); else load(lv); } return; }
      tLeft -= dt;
      if (tLeft <= 0) { api.finish(score(), `시간 초과 · ${cleared}레벨 통과`); return; }
      const L = LEVELS[lv];
      let dx = 0, dy = 0;
      if (keys.has('ArrowLeft') || keys.has('KeyA')) dx -= 1;
      if (keys.has('ArrowRight') || keys.has('KeyD')) dx += 1;
      if (keys.has('ArrowUp') || keys.has('KeyW')) dy -= 1;
      if (keys.has('ArrowDown') || keys.has('KeyS')) dy += 1;
      if (pointer && !dx && !dy) {
        const ex = pointer.x - (p.x + S / 2), ey = pointer.y - (p.y + S / 2);
        const d = Math.hypot(ex, ey);
        if (d > 8) { dx = ex / d; dy = ey / d; }
      }
      const cx0 = p.x + S / 2, cy0 = p.y + S / 2; // 풍차 충돌용(이동 전 중심)
      const len = Math.hypot(dx, dy) || 1;
      const sx = (dx / len) * P.speed * dt, sy = (dy / len) * P.speed * dt;
      if (fits(L, p.x + sx, p.y)) p.x += sx;
      if (fits(L, p.x, p.y + sy)) p.y += sy;
      // 풍차 날개
      for (const m of L.mills ?? []) {
        const [mx, my, len, spd, ph, arms] = m;
        for (let k = 0; k < arms; k++) {
          const a = ph + t * spd + (k * Math.PI * 2) / arms;
          const ex = mx + Math.cos(a) * len, ey = my + Math.sin(a) * len;
          const dx = ex - mx, dy = ey - my, l2 = dx * dx + dy * dy;
          const u = clamp(((cx0 - mx) * dx + (cy0 - my) * dy) / l2, 0, 1);
          if (Math.hypot(cx0 - (mx + dx * u), cy0 - (my + dy * u)) < 12) { die(); return; }
        }
      }
      // 공
      for (const b of L.balls) {
        const bp = ballPos(b);
        const nx = clamp(bp.x, p.x, p.x + S), ny = clamp(bp.y, p.y, p.y + S);
        if (Math.hypot(bp.x - nx, bp.y - ny) < 9) { die(); return; }
      }
      // 동전
      L.coins.forEach((cn, i) => { if (!got[i] && Math.hypot(cn[0] - (p.x + S / 2), cn[1] - (p.y + S / 2)) < 18) { got[i] = true; sfx.good(); msg = '법정 시설 확보!'; msgT = 0.8; } });
      // 도착
      const [gx, gy, gw, gh] = L.goal;
      const cx = p.x + S / 2, cy = p.y + S / 2;
      if (cx > gx && cx < gx + gw && cy > gy && cy < gy + gh) {
        if (got.every(Boolean)) { cleared += 1; lv += 1; sfx.win(); msg = '결재함 도착!'; msgT = 1; wait = 1; }
        else if (msgT <= 0) { msg = '법정 시설을 모두 챙겨야 해요'; msgT = 1; }
      }
      api.hud(`${LEVELS[Math.min(lv, 2)].label} · 실패 ${deaths}회 · 남은 시간 ${Math.max(0, tLeft).toFixed(0)}초`);
    }, () => {
      const L = LEVELS[Math.min(lv, LEVELS.length - 1)];
      const now = performance.now() / 1000;
      // 청사 복도 배경
      g.fillStyle = '#2b3a55'; g.fillRect(0, 0, W, H);
      g.fillStyle = 'rgba(255,255,255,0.04)'; for (let x = 0; x < W; x += 40) g.fillRect(x, 0, 1, H); for (let y = 0; y < H; y += 40) g.fillRect(0, y, W, 1);
      g.fillStyle = '#1b2640'; g.fillRect(0, 0, W, 36);
      txt(g, `🏛 ${L.label}`, 16, 18, 17, '#cfe3ff', 'left', 700);
      txt(g, `실패 ${deaths}`, W - 16, 18, 17, '#ffb3b3', 'right', 700);
      // 복도(카펫)
      for (const [x, y, w, h] of L.floors) { g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(x - 4, y - 4, w + 8, h + 10); }
      L.floors.forEach(([x, y, w, h], i) => {
        const isG = L.goal[0] === x && L.goal[1] === y, isS = i === 0;
        g.fillStyle = isG ? '#ffe9a8' : isS ? '#cfe9d2' : '#d5dcea'; g.fillRect(x, y, w, h);
        if (!isG && !isS) { g.fillStyle = '#c3cce0'; for (let xx = 0; xx < w; xx += 24) g.fillRect(x + xx, y, 2, h); g.fillStyle = '#e9edf7'; g.fillRect(x, y + h / 2 - 1, w, 2); }
      });
      const [gx, gy, gw, gh] = L.goal;
      g.font = '40px "Segoe UI Emoji",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('📥', gx + gw / 2, gy + gh / 2 - 10);
      txt(g, '결재함', gx + gw / 2, gy + gh / 2 + 28, 16, '#7a5a10');
      const s0 = L.floors[0]; txt(g, '사업 시작', s0[0] + s0[2] / 2, s0[1] + s0[3] - 12, 14, '#3b6a4a');
      // 법정 시설 아이콘
      const ICON = ['🧯', '♿', '🚿'], NAME = ['소화 설비', '장애인 시설', '스프링클러'];
      L.coins.forEach((cn, i) => {
        if (got[i]) return;
        const k = (i + lv) % 3; const bob = Math.sin(now * 4 + i) * 3;
        g.fillStyle = 'rgba(255,255,255,0.85)'; g.beginPath(); g.arc(cn[0], cn[1] + bob, 17, 0, 6.28); g.fill();
        g.strokeStyle = '#2fae68'; g.lineWidth = 3; g.stroke();
        g.font = '22px "Segoe UI Emoji",sans-serif'; g.fillStyle = '#000'; g.fillText(ICON[k], cn[0], cn[1] + bob + 1);
        txt(g, NAME[k], cn[0], cn[1] + bob + 30, 12, '#1d5a3a', 'center', 800);
      });
      // 풍차(돌아가는 날개)
      for (const m of L.mills ?? []) {
        const [mx, my, len, spd, ph, arms] = m;
        g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.arc(mx + 3, my + 4, len * 0.25, 0, 6.28); g.fill();
        for (let k = 0; k < arms; k++) {
          const a = ph + t * spd + (k * Math.PI * 2) / arms;
          g.strokeStyle = '#5b3b2a'; g.lineWidth = 13; g.lineCap = 'round'; g.beginPath(); g.moveTo(mx, my); g.lineTo(mx + Math.cos(a) * len, my + Math.sin(a) * len); g.stroke();
          g.strokeStyle = k % 2 ? '#ffd166' : '#ef476f'; g.lineWidth = 8; g.beginPath(); g.moveTo(mx, my); g.lineTo(mx + Math.cos(a) * len, my + Math.sin(a) * len); g.stroke();
        }
        g.lineCap = 'butt';
        g.fillStyle = '#fff'; g.beginPath(); g.arc(mx, my, 11, 0, 6.28); g.fill(); g.strokeStyle = '#333'; g.lineWidth = 3; g.stroke();
        g.fillStyle = '#ef476f'; g.beginPath(); g.arc(mx, my, 5, 0, 6.28); g.fill();
      }
      // 예산 삭감 가위(회전)
      for (const b of L.balls) {
        const bp = ballPos(b);
        g.save(); g.translate(bp.x, bp.y); g.rotate(now * 6 + b[5] * 5);
        g.font = '32px "Segoe UI Emoji",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('✂️', 0, 0);
        g.restore();
      }
      // 사업비 가방
      g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.ellipse(p.x + S / 2, p.y + S + 2, 12, 4, 0, 0, 6.28); g.fill();
      g.font = '34px "Segoe UI Emoji",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('💼', p.x + S / 2, p.y + S / 2);
      if (msgT > 0) txt(g, msg, W / 2, 62, 24, '#ffe27a');
      if (flash > 0) { g.fillStyle = `rgba(255,0,0,${flash * 0.5})`; g.fillRect(0, 0, W, H); }
    });

    function score() { return clamp((cleared / LEVELS.length) * (1 - Math.min(0.45, deaths * 0.03)), 0, 1); }
  },
};
