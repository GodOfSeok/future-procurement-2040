import { W, H, rr, txt, clamp, rand, pick, sfx } from './core.js';

// 부스 퀘스트 · 창고 출고 뒤 납품 배송 — 길 건너 친구들 방식
// 납품 트럭이 도로 · 철길 · 강을 건너 납품 현장까지 간다. 부딪히거나 물에 빠지면 처음부터 다시 시작한다.
const CELL = 50;
const COLS = W / CELL;
const VEHICLES = [['🚗', 60, 1], ['🚕', 60, 1], ['🚙', 62, 1], ['🚓', 62, 1.15], ['🚑', 64, 1.2], ['🚌', 120, 0.8], ['🚚', 104, 0.9], ['🚜', 66, 0.7], ['🏍️', 44, 1.5], ['🚐', 70, 1]];
const SCENERY = ['🌲', '🌳', '🌻', '🪨', '🏠', '⛽', '🐄', '🌷', '🛖', '🪵'];
const BLOCKS = new Set(['🌲', '🌳', '🪨', '🏠', '⛽', '🛖']);

export default {
  id: 'crossy',
  title: '납품 배송 길 건너기',
  mission: '+ · 창고 출고 후 납품',
  ref: '길 건너 친구들',
  goal: '납품 트럭을 도로 · 철길 · 강을 건너 납품 현장까지 안전하게 도착시키세요. 부딪히면 처음부터 다시예요!',
  story: '출고한 물자를 현장에 배달해야 해요! 길에는 차와 기차가 쌩쌩, 강에는 통나무가 둥둥 떠다녀요. 한 번이라도 사고가 나면 처음부터 다시 출발해야 해요.',
  how: '방향키(또는 WASD)로 한 칸씩 움직여요. 화면을 누르면 앞으로, 왼쪽/오른쪽 끝을 누르면 옆으로 가요. 도로의 차와 철길의 기차를 피하고, 강에서는 통나무 위에 올라 건너요. 늦으면 뒤에서 따라오는 납품 마감선에 잡혀요.',
  link: '조달청은 물품을 출고한 뒤 납기일까지 현장에 안전하게 납품되도록 챙겨요. 서두르되 안전하게, 납기와 안전을 함께 지키는 일이에요.',
  scoreInfo: '실력 50점 = 가장 멀리 간 줄 수 ÷ 목표 줄 수. 도착하면 만점이에요. 사고가 나면 처음부터 다시 도전하고, 제한 시간 안에 몇 번이든 도전할 수 있어요.',
  learn: '납품은 빠르게 하는 것만큼 안전하게 하는 것이 중요해요. 납기를 지키려고 안전을 버리면 처음부터 다시 해야 할 수도 있어요.',
  params: [
    { key: 'goal', label: '목표 줄 수', value: 24, min: 8, max: 60, step: 2 },
    { key: 'time', label: '전체 제한 시간(초)', value: 180, min: 40, max: 400, step: 10 },
    { key: 'carSpeed', label: '차 속도 배율(%)', value: 100, min: 50, max: 200, step: 10 },
    { key: 'chase', label: '마감선 속도(줄/초)', value: 0.22, min: 0, max: 1, step: 0.02 },
  ],
  judge: {
    q: '납기가 하루 남았는데 출고 검수에서 일부 물품에 이상이 발견됐어요. 어떻게 할까요?',
    options: [
      { label: '이상 물품은 빼고 교체를 요청하면서 정상 물품부터 납품한다', pts: 50, note: '정답이에요. 납기도 챙기고 안전과 품질도 지키는 방법이에요.' },
      { label: '납기가 급하니 그대로 전부 납품한다', pts: 5, note: '이상 물품이 현장에서 사고로 이어질 수 있어요.' },
      { label: '전부 멈추고 납기를 어긴다', pts: 25, note: '안전은 지켰지만 정상 물품까지 늦어져요. 나눠서 처리하는 편이 좋아요.' },
    ],
  },
  make(stage, P, api) {
    const c = api.canvas();
    const g = c.getContext('2d');
    let rows = [], pl, camRow, chaseRow, flash = 0, msg = '', msgT = 0, dead = 0, attempts = 1, best = 0, tLeft = P.time, t = 0, face = 1;

    function makeRow(r, prev) {
      if (r === 0) return { type: 'grass', items: [] };
      if (r >= P.goal) return { type: 'goal' };
      const waterRun = prev?.type === 'water' ? (prev.run ?? 1) : 0;
      let type;
      if (r % 6 === 0) type = 'grass';
      else { const x = Math.random(); type = x < 0.3 ? 'grass' : x < 0.68 ? 'road' : x < 0.8 ? 'rail' : 'water'; if (type === 'water' && waterRun >= 2) type = 'grass'; }
      if (type === 'grass') {
        const items = [];
        for (let i = 0; i < Math.floor(rand(3, 6)); i++) { const col = Math.floor(rand(0, COLS)); if (col === Math.floor(COLS / 2)) continue; const e = pick(SCENERY); items.push({ col, e, block: BLOCKS.has(e) }); }
        return { type, items };
      }
      const dir = Math.random() < 0.5 ? 1 : -1;
      const sp = (P.carSpeed / 100) * (1 + r / 90);
      if (type === 'road') {
        const speed = rand(80, 170) * sp, cars = [], gap = rand(210, 340) / (0.8 + r / 70);
        for (let x = rand(0, 200); x < W + 400; x += gap) { const v = pick(VEHICLES); cars.push({ x, w: v[1], e: v[0], k: v[2] }); }
        return { type, dir, speed, cars, span: W + 400 };
      }
      if (type === 'rail') return { type, dir, x: dir > 0 ? -700 : W + 700, state: 'wait', timer: rand(1.5, 4), len: 640 };
      const speed = rand(50, 100) * sp, logs = [], gap = rand(230, 320);
      for (let x = rand(0, 150); x < W + 400; x += gap) logs.push({ x, w: pick([110, 150, 190]) });
      return { type, dir, speed, logs, span: W + 400, run: waterRun + 1 };
    }

    function newRun() {
      rows = [];
      for (let r = 0; r <= P.goal; r++) rows.push(makeRow(r, rows[r - 1]));
      pl = { col: Math.floor(COLS / 2), x: (Math.floor(COLS / 2) + 0.5) * CELL, row: 0, hop: 0 };
      camRow = -1; chaseRow = -3;
    }
    newRun();

    const rowAt = (r) => rows[r];
    function move(dc, dr) {
      if (api.over || dead > 0 || pl.hop > 0) return;
      const nc = clamp(pl.col + dc, 0, COLS - 1), nr = clamp(pl.row + dr, 0, P.goal);
      const target = rowAt(nr);
      if (dc !== 0) { if (rowAt(pl.row)?.type === 'water') { pl.x = clamp(pl.x + dc * CELL, CELL / 2, W - CELL / 2); pl.col = Math.floor(pl.x / CELL); pl.hop = 0.1; return; } }
      if (target?.type === 'grass' && target.items.some((i) => i.block && i.col === nc)) return;
      if (dc !== 0) face = dc;
      pl.col = nc; pl.row = nr; pl.hop = 0.12;
      if (dc === 0 || target?.type !== 'water') pl.x = (nc + 0.5) * CELL;
      else pl.x = (pl.col + 0.5) * CELL;
      if (nr > best) { best = nr; sfx.tick(); }
      if (nr >= P.goal) { api.finish(1, `납품 현장 도착! (${attempts}번째 도전)`); sfx.win(); }
    }
    api.on(window, 'keydown', (e) => {
      const m = { ArrowUp: [0, 1], KeyW: [0, 1], ArrowDown: [0, -1], KeyS: [0, -1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], Space: [0, 1] }[e.code];
      if (m) { e.preventDefault(); move(...m); }
    });
    let down = null;
    api.on(c, 'pointerdown', (e) => { down = api.pos(e, c); });
    api.on(c, 'pointerup', (e) => {
      if (!down) return;
      const p = api.pos(e, c), dx = p.x - down.x, dy = p.y - down.y;
      if (Math.hypot(dx, dy) > 30) move(...(Math.abs(dx) > Math.abs(dy) ? [Math.sign(dx), 0] : [0, -Math.sign(dy)]));
      else if (p.x < W * 0.2) move(-1, 0);
      else if (p.x > W * 0.8) move(1, 0);
      else move(0, 1);
      down = null;
    });

    const screenY = (row) => H - 120 - (row - camRow) * CELL;
    function die(why) {
      if (dead > 0) return;
      dead = 0.9; flash = 0.4; sfx.bad(); msg = `${why} 처음부터 다시!`; msgT = 1.2;
    }

    api.loop((dt) => {
      t += dt; msgT = Math.max(0, msgT - dt); flash = Math.max(0, flash - dt); pl.hop = Math.max(0, pl.hop - dt);
      tLeft -= dt;
      if (tLeft <= 0) { api.finish(clamp(best / P.goal, 0, 0.95), `${best}줄까지 갔어요 (${attempts}번 도전)`); return; }
      if (dead > 0) { dead -= dt; if (dead <= 0) { attempts += 1; newRun(); } return; }
      chaseRow += P.chase * dt * (1 + pl.row / 40);
      const targetCam = Math.max(pl.row - 1.5, chaseRow + 1);
      camRow += (Math.max(targetCam, camRow) - camRow) * Math.min(1, dt * 5);
      if (pl.row <= chaseRow + 0.2) { die('납품 마감선에 잡혔어요.'); return; }
      for (const r of rows) {
        if (r.type === 'road') for (const car of r.cars) { car.x += r.dir * r.speed * dt * car.k; if (r.dir > 0 && car.x > W + 200) car.x -= r.span; if (r.dir < 0 && car.x < -200) car.x += r.span; }
        else if (r.type === 'water') for (const lg of r.logs) { lg.x += r.dir * r.speed * dt; if (r.dir > 0 && lg.x > W + 200) lg.x -= r.span; if (r.dir < 0 && lg.x < -200) lg.x += r.span; }
        else if (r.type === 'rail') {
          r.timer -= dt;
          if (r.state === 'wait' && r.timer <= 0) { r.state = 'warn'; r.timer = 1.3; }
          else if (r.state === 'warn' && r.timer <= 0) { r.state = 'go'; r.x = r.dir > 0 ? -r.len : W; }
          else if (r.state === 'go') { r.x += r.dir * 1100 * dt; if (r.x > W + 100 || r.x < -r.len - 100) { r.state = 'wait'; r.timer = rand(2.5, 5); } }
        }
      }
      const row = rows[pl.row];
      const px = pl.x;
      if (row?.type === 'road') for (const car of row.cars) { if (px > car.x + 10 && px < car.x + car.w - 10 && pl.hop <= 0) { die('차에 부딪혔어요.'); break; } }
      if (row?.type === 'rail' && row.state === 'go' && px > row.x && px < row.x + row.len && pl.hop <= 0) die('기차에 부딪혔어요.');
      if (row?.type === 'water' && pl.hop <= 0) {
        const lg = row.logs.find((l) => px > l.x && px < l.x + l.w);
        if (!lg) die('강에 빠졌어요.');
        else { pl.x += row.dir * row.speed * dt; pl.col = clamp(Math.floor(pl.x / CELL), 0, COLS - 1); if (pl.x < 0 || pl.x > W) die('통나무에 실려 떠내려갔어요.'); }
      }
      api.hud(`${attempts}번째 도전 · 지금 ${pl.row} / ${P.goal}줄 · 최고 ${best}줄 · 남은 시간 ${Math.max(0, tLeft).toFixed(0)}초`);
    }, () => {
      const emoji = (e, x, y, size, flip) => { g.save(); g.translate(x, y); if (flip) g.scale(-1, 1); g.font = `${size}px "Segoe UI Emoji","Apple Color Emoji",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(e, 0, 0); g.restore(); };
      g.fillStyle = '#7bc96f'; g.fillRect(0, 0, W, H);
      for (let r = Math.floor(camRow) - 1; r < camRow + 11; r++) {
        const row = rows[r]; if (!row) continue;
        const y = screenY(r);
        if (row.type === 'road') {
          g.fillStyle = '#3b3f46'; g.fillRect(0, y, W, CELL);
          g.fillStyle = '#e8e8e8'; for (let x = 10; x < W; x += 60) g.fillRect(x, y + CELL / 2 - 2, 30, 4);
          for (const car of row.cars) emoji(car.e, car.x + car.w / 2, y + CELL / 2 + 2, car.w > 100 ? 46 : 40, row.dir > 0);
        } else if (row.type === 'rail') {
          g.fillStyle = '#7a6a58'; g.fillRect(0, y, W, CELL);
          g.fillStyle = '#4a4036'; for (let x = 0; x < W; x += 22) g.fillRect(x, y + 6, 8, CELL - 12);
          g.fillStyle = '#b8bcc4'; g.fillRect(0, y + 14, W, 4); g.fillRect(0, y + CELL - 18, W, 4);
          if (row.state === 'warn') { const on = Math.floor(t * 8) % 2; g.fillStyle = on ? '#ff3b3b' : '#6a1a1a'; g.beginPath(); g.arc(30, y + CELL / 2, 10, 0, 6.28); g.arc(W - 30, y + CELL / 2, 10, 0, 6.28); g.fill(); txt(g, '⚠ 기차 접근', W / 2, y + CELL / 2, 18, '#fff'); }
          if (row.state === 'go') { for (let i = 0; i < 7; i++) emoji(i === 0 && row.dir > 0 || i === 6 && row.dir < 0 ? '🚆' : '🚃', row.x + 45 + i * 90, y + CELL / 2, 46, row.dir > 0); }
        } else if (row.type === 'water') {
          g.fillStyle = '#3d8fd6'; g.fillRect(0, y, W, CELL);
          g.fillStyle = 'rgba(255,255,255,0.25)'; for (let x = 0; x < W; x += 70) g.fillRect(x + ((t * 20 * row.dir) % 70), y + 12, 28, 3);
          for (const lg of row.logs) { g.fillStyle = '#8a5a2b'; rr(g, lg.x, y + 6, lg.w, CELL - 12, 12); g.fill(); g.fillStyle = '#a8763c'; rr(g, lg.x + 4, y + 10, lg.w - 8, 8, 4); g.fill(); g.fillStyle = '#c99a5a'; g.beginPath(); g.arc(lg.x + 10, y + CELL / 2, 8, 0, 6.28); g.fill(); }
        } else if (row.type === 'goal') {
          g.fillStyle = '#ffe9a8'; g.fillRect(0, y, W, CELL);
          ['🏗️', '🏫', '🏥', '🏢', '🏛️'].forEach((e, i) => emoji(e, 80 + i * 160, y + CELL / 2, 40));
          txt(g, '납품 현장', W / 2, y + CELL - 4, 15, '#7a5a10');
        } else {
          g.fillStyle = r % 2 ? '#8fd67f' : '#7bc96f'; g.fillRect(0, y, W, CELL);
          for (const it of row.items) emoji(it.e, it.col * CELL + CELL / 2, y + CELL / 2 + 2, 34);
        }
      }
      const cy = screenY(chaseRow);
      g.fillStyle = 'rgba(200,20,20,0.5)'; g.fillRect(0, cy, W, H);
      txt(g, '납품 마감선', W / 2, cy - 4, 14, '#fff');
      if (dead <= 0 || Math.floor(dead * 10) % 2) {
        const hopK = pl.hop > 0 ? Math.sin((1 - pl.hop / 0.12) * Math.PI) * 14 : 0;
        emoji('🚚', pl.x, screenY(pl.row) + CELL / 2 - hopK, 42, face > 0);
      }
      if (msgT > 0) txt(g, msg, W / 2, 40, 26, '#fff');
      if (flash > 0) { g.fillStyle = `rgba(255,0,0,${flash})`; g.fillRect(0, 0, W, H); }
    });
  },
};
