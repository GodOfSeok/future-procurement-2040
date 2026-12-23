import { W, H, rr, txt, clamp, sfx } from './core.js';

// 임무 6 · 나라장터 감사 — 미로 순찰 방식
// 감사관이 거래망 미로를 돌며 정상 거래(점)를 확인한다. 담합 유령을 피하고, AI 감사 아이템을 먹으면 잠깐 유령을 잡을 수 있다.
const MAP = [
  '###################',
  '#........#........#',
  '#o##.###.#.###.##o#',
  '#.................#',
  '#.##.#.#####.#.##.#',
  '#....#...#...#....#',
  '####.### # ###.####',
  '#....#.G.G.G.#....#',
  '#.####.#####.####.#',
  '#........P........#',
  '#.##.###.#.###.##.#',
  '#o.#.....#.....#.o#',
  '###################',
];
const TS = 32, OX = (W - 19 * TS) / 2, OY = (H - 13 * TS) / 2 + 8;
const GCOL = ['#ff5a5a', '#ff9be6', '#5ad7ff', '#ffb347'];

export default {
  id: 'pacman',
  title: '거래망 순찰 감사',
  mission: '6 · 나라장터',
  ref: '미로 순찰·피하기 게임 (방식만 참고)',
  goal: '거래망 미로의 거래 서류를 모두 확인하세요. 시간이 갈수록 수상한 업체(담합 · 허위 · 과다 · 덤핑)가 하나씩 늘어나 최대 4곳까지 쫓아와요! 빨간 이름표가 업체 종류예요 — 담합(짜고 가격을 맞춤) · 허위(거짓 서류) · 과다(가격 부풀림) · 덤핑(너무 싼 가격).',
  story: '나라장터에는 오늘도 거래가 아주 많아요. 감사관이 거래 길을 돌며 서류를 확인해야 해요. 시간이 지나면 수상한 업체가 하나씩 나타나 감사관을 쫓아와요. 잡히면 처음부터 다시 감사를 시작해야 해요!',
  how: '방향키(또는 WASD)로 감사관을 움직여요. 모바일은 화면을 쓸어 넘겨요. 작은 서류는 확인할 거래, 🔍는 AI 감사 아이템이에요. 먹으면 잠깐 수상한 업체가 약해지고, 이때 닿으면 "적발"할 수 있어요. 수상한 업체에게 잡히면 처음부터 다시 시작이에요.',
  link: '나라장터 감사는 수많은 거래 가운데 이상 거래와 담합을 찾아내는 일이에요. AI가 의심 신호를 주지만, 최종 확인은 사람이 해요.',
  scoreInfo: '실력 50점 = (가장 멀리 간 시도의 확인 비율) × 70% + 모두 확인 보너스 25% + 적발 보너스. 시간 제한 안에 몇 번이고 다시 도전할 수 있어요.',
  learn: '이상 거래는 가만히 있지 않고 계속 움직여요. 감사는 꾸준히 순찰하고, AI 도구를 알맞은 때 쓰는 일이에요.',
  params: [
    { key: 'ghosts', label: '쫓아오는 수상한 업체 최대 수', value: 4, min: 1, max: 4, step: 1 },
    { key: 'addEvery', label: '업체가 하나씩 늘어나는 간격(초)', value: 18, min: 5, max: 60, step: 1 },
    { key: 'ghostSpeed', label: '수상한 업체 속도(칸/초)', value: 3.2, min: 2, max: 5, step: 0.2 },
    { key: 'time', label: '제한 시간(초)', value: 150, min: 40, max: 300, step: 10 },
  ],
  judge: {
    q: 'AI가 "이 업체 거래가 의심스럽다"고 알려 줬어요. 거래 기록을 확인해 보니 이유가 분명하지 않아요.',
    options: [
      { label: '근거를 더 모아 확인하고, 확실해지면 감사를 진행한다', pts: 50, note: '정답이에요. AI 신호는 단서일 뿐이라 사람이 근거를 확인해야 해요.' },
      { label: 'AI가 의심하니 바로 거래를 중지시킨다', pts: 10, note: '근거 없이 중지하면 정상 업체에 큰 피해를 줄 수 있어요.' },
      { label: '근거가 불분명하니 그냥 넘어간다', pts: 20, note: '의심 신호를 무시하면 담합을 놓칠 수 있어요.' },
    ],
  },
  make(stage, P, api) {
    const c = api.canvas();
    const g = c.getContext('2d');
    let grid = [];
    let dots = 0, eaten = 0, ghostsCaught = 0, attempts = 1, bestFrac = 0, tLeft = P.time, fright = 0, msg = '', msgT = 0, hit = 0, runT = 0;
    let pStart = null;
    const gStarts = [];
    function build() {
      grid = MAP.map((r) => r.split(''));
      dots = 0; eaten = 0;
      gStarts.length = 0;
      for (let y = 0; y < 13; y++) for (let x = 0; x < 19; x++) {
        const ch = grid[y][x];
        if (ch === '.' || ch === 'o') dots += 1;
        if (ch === 'P') { pStart = { x, y }; grid[y][x] = ' '; }
        if (ch === 'G') { gStarts.push({ x, y }); grid[y][x] = ' '; }
      }
    }
    build();
    const wall = (x, y) => y < 0 || y > 12 || x < 0 || x > 18 || grid[y][x] === '#';
    const player = { x: pStart.x, y: pStart.y, dx: 0, dy: 0, want: null, speed: 4.4, mouth: 0 };
    const ghosts = [];
    // 업체는 처음엔 하나. 시간이 지날수록 하나씩 늘어난다(최대 4)
    const NAMES = ['담합', '허위', '과다', '덤핑'];
    for (let i = 0; i < Math.min(4, P.ghosts); i++) {
      const s = gStarts[i % gStarts.length];
      ghosts.push({ x: s.x, y: s.y, sx: s.x, sy: s.y, dx: 0, dy: 0, speed: P.ghostSpeed, kind: i, home: 1.2, on: i === 0, name: NAMES[i] });
    }
    const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

    const setWant = (dx, dy) => { player.want = [dx, dy]; };
    api.on(window, 'keydown', (e) => {
      const m = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1] }[e.code];
      if (m) { e.preventDefault(); setWant(...m); }
    });
    let down = null;
    api.on(c, 'pointerdown', (e) => { down = api.pos(e, c); });
    api.on(c, 'pointerup', (e) => {
      if (!down) return;
      const p = api.pos(e, c);
      const dx = p.x - down.x, dy = p.y - down.y;
      if (Math.hypot(dx, dy) > 25) setWant(...(Math.abs(dx) > Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy)]));
      else { const ex = p.x - (OX + (player.x + 0.5) * TS), ey = p.y - (OY + (player.y + 0.5) * TS); setWant(...(Math.abs(ex) > Math.abs(ey) ? [Math.sign(ex), 0] : [0, Math.sign(ey)])); }
      down = null;
    });

    function advance(e, dt, decide) {
      let d = e.speed * dt;
      while (d > 1e-6) {
        const cx = Math.round(e.x), cy = Math.round(e.y);
        if (Math.abs(e.x - cx) < 1e-4 && Math.abs(e.y - cy) < 1e-4) {
          e.x = cx; e.y = cy;
          decide(e);
          if (!e.dx && !e.dy) break;
          if (wall(cx + e.dx, cy + e.dy)) { e.dx = 0; e.dy = 0; break; }
        }
        const along = e.dx ? e.x : e.y, dir = e.dx || e.dy;
        const nxt = dir > 0 ? Math.floor(along + 1e-4) + 1 : Math.ceil(along - 1e-4) - 1;
        const step = Math.min(d, Math.abs(nxt - along));
        e.x += e.dx * step; e.y += e.dy * step; d -= step;
      }
    }

    // 잡히면 새로 시작: 서류도 다시 놓이고, 업체도 하나부터 다시 나온다
    function restart() {
      bestFrac = Math.max(bestFrac, eaten / dots);
      build(); runT = 0; fright = 0; attempts += 1;
      player.x = pStart.x; player.y = pStart.y; player.dx = player.dy = 0; player.want = null;
      ghosts.forEach((gh, i) => { gh.x = gh.sx; gh.y = gh.sy; gh.dx = gh.dy = 0; gh.home = 1.2; gh.on = i === 0; });
    }

    api.loop((dt) => {
      msgT = Math.max(0, msgT - dt); hit = Math.max(0, hit - dt);
      tLeft -= dt; runT += dt; fright = Math.max(0, fright - dt);
      ghosts.forEach((gh, i) => { if (!gh.on && runT >= i * P.addEvery) { gh.on = true; gh.home = 0.6; msg = `수상한 업체 "${gh.name}" 등장!`; msgT = 1.6; sfx.bad(); } });
      if (tLeft <= 0) { api.finish(score(false), '시간 초과'); return; }
      // 플레이어: 정지 중이거나 반대 방향이면 바로 바꾼다
      if (player.want) {
        const [wx, wy] = player.want;
        if (player.dx === -wx && player.dy === -wy && (wx || wy)) { player.dx = wx; player.dy = wy; player.want = null; }
      }
      advance(player, dt, (e) => {
        if (e.want && !wall(e.x + e.want[0], e.y + e.want[1])) { e.dx = e.want[0]; e.dy = e.want[1]; e.want = null; }
        else if (e.dx || e.dy) { if (wall(e.x + e.dx, e.y + e.dy)) { e.dx = 0; e.dy = 0; } }
      });
      player.mouth += dt * 12;
      const tx = Math.round(player.x), ty = Math.round(player.y);
      if (Math.abs(player.x - tx) < 0.3 && Math.abs(player.y - ty) < 0.3) {
        const ch = grid[ty][tx];
        if (ch === '.' || ch === 'o') {
          grid[ty][tx] = ' '; eaten += 1; sfx.tick();
          if (ch === 'o') { fright = 6; msg = '🔍 감사 개시! 수상한 업체를 적발하세요'; msgT = 1.4; sfx.win(); }
          if (eaten >= dots) { api.finish(score(true), '모든 거래를 확인했어요!'); return; }
        }
      }
      for (const gh of ghosts) {
        if (!gh.on) continue;
        if (gh.home > 0) { gh.home -= dt; continue; }
        gh.speed = fright > 0 ? P.ghostSpeed * 0.6 : P.ghostSpeed;
        advance(gh, dt, (e) => {
          const opts = DIRS.filter(([dx, dy]) => !wall(e.x + dx, e.y + dy) && !(dx === -e.dx && dy === -e.dy && (e.dx || e.dy)));
          const list = opts.length ? opts : DIRS.filter(([dx, dy]) => !wall(e.x + dx, e.y + dy));
          if (!list.length) { e.dx = e.dy = 0; return; }
          let pick;
          const targetX = e.kind === 1 ? player.x + player.dx * 3 : player.x, targetY = e.kind === 1 ? player.y + player.dy * 3 : player.y;
          if (fright > 0 || e.kind === 2 || Math.random() < 0.2) pick = list[Math.floor(Math.random() * list.length)];
          else pick = list.reduce((b, d) => (Math.hypot(e.x + d[0] - targetX, e.y + d[1] - targetY) < Math.hypot(e.x + b[0] - targetX, e.y + b[1] - targetY) ? d : b));
          e.dx = pick[0]; e.dy = pick[1];
        });
        if (Math.hypot(gh.x - player.x, gh.y - player.y) < 0.6 && hit <= 0) {
          if (fright > 0) { ghostsCaught += 1; gh.x = gh.sx; gh.y = gh.sy; gh.dx = gh.dy = 0; gh.home = 2.5; msg = `"${gh.name}" 업체 적발!`; msgT = 1; sfx.win(); }
          else { sfx.bad(); hit = 1; msg = `"${gh.name}" 업체에게 잡혔어요! 처음부터`; msgT = 1.4; restart(); break; }
        }
      }
      api.hud(`확인한 서류 ${eaten} / ${dots} · 도전 ${attempts}번째 · 쫓아오는 업체 ${ghosts.filter((x) => x.on).length}곳 · 남은 시간 ${Math.max(0, tLeft).toFixed(0)}초`);
    }, () => {
      g.fillStyle = '#0f1a2b'; g.fillRect(0, 0, W, H);
      for (let y = 0; y < 13; y++) for (let x = 0; x < 19; x++) {
        const ch = grid[y][x], px = OX + x * TS, py = OY + y * TS;
        if (ch === '#') { g.fillStyle = '#2c4a63'; rr(g, px + 1, py + 1, TS - 2, TS - 2, 6); g.fill(); g.fillStyle = '#3d6a8a'; rr(g, px + 4, py + 4, TS - 8, TS - 8, 4); g.fill(); }
        else if (ch === '.') { g.fillStyle = '#f4efe0'; g.fillRect(px + TS / 2 - 4, py + TS / 2 - 5, 8, 10); g.fillStyle = '#9aa6b8'; g.fillRect(px + TS / 2 - 2, py + TS / 2 - 3, 4, 1); g.fillRect(px + TS / 2 - 2, py + TS / 2, 4, 1); }
        else if (ch === 'o') { g.font = `${20 + Math.sin(performance.now() / 150) * 2}px "Segoe UI Emoji",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('🔍', px + TS / 2, py + TS / 2); }
      }
      // 수상한 업체: 서류 가방을 든 수상한 사람 모양(둥근 네모 몸통 + 눈 + 이름표)
      ghosts.forEach((gh, i) => {
        if (!gh.on) return;
        const px = OX + (gh.x + 0.5) * TS, py = OY + (gh.y + 0.5) * TS;
        const scared = fright > 0;
        const walk = Math.sin(performance.now() / 110 + i) * 2;
        const body = scared ? (fright < 2 && Math.floor(fright * 5) % 2 ? '#ffffff' : '#7f9be0') : GCOL[i % 4];
        g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.ellipse(px, py + 14, 11, 3.5, 0, 0, 6.28); g.fill();
        g.fillStyle = '#2a2f3a'; g.fillRect(px - 8, py + 8 + (walk > 0 ? 0 : 2), 5, 6); g.fillRect(px + 3, py + 8 + (walk > 0 ? 2 : 0), 5, 6); // 다리
        g.fillStyle = body; rr(g, px - 13, py - 13, 26, 24, 7); g.fill();
        g.strokeStyle = 'rgba(0,0,0,0.55)'; g.lineWidth = 2; rr(g, px - 13, py - 13, 26, 24, 7); g.stroke();
        // 눈(수상하게 곁눈질)
        g.fillStyle = '#fff'; g.beginPath(); g.ellipse(px - 5, py - 6, 4, 3.4, 0, 0, 6.28); g.ellipse(px + 5, py - 6, 4, 3.4, 0, 0, 6.28); g.fill();
        g.fillStyle = '#111'; g.beginPath(); g.arc(px - 5 + gh.dx * 1.6, py - 6 + gh.dy * 1.2, 1.7, 0, 6.28); g.arc(px + 5 + gh.dx * 1.6, py - 6 + gh.dy * 1.2, 1.7, 0, 6.28); g.fill();
        g.strokeStyle = '#111'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(px - 9, py - 11); g.lineTo(px - 2, py - 9.5); g.moveTo(px + 9, py - 11); g.lineTo(px + 2, py - 9.5); g.stroke(); // 찌푸린 눈썹
        if (scared) { g.fillStyle = '#9fd8ff'; g.beginPath(); g.moveTo(px + 11, py - 14); g.quadraticCurveTo(px + 15, py - 8, px + 11, py - 6); g.quadraticCurveTo(px + 7, py - 8, px + 11, py - 14); g.fill(); }
        // 이름표: 머리 위에 크게(무슨 업체인지 바로 읽히게)
        g.fillStyle = scared ? '#2d3f8a' : '#7a1020'; rr(g, px - 18, py - 33, 36, 16, 5); g.fill();
        g.strokeStyle = '#fff'; g.lineWidth = 1.5; rr(g, px - 18, py - 33, 36, 16, 5); g.stroke();
        txt(g, scared ? '약함' : gh.name, px, py - 24.5, 13, '#fff', 'center', 900);
        // 서류 가방
        g.fillStyle = '#6b4a2a'; rr(g, px + 8 + (gh.dx > 0 ? 3 : 0), py + 2, 9, 8, 2); g.fill(); g.fillStyle = '#c9a063'; g.fillRect(px + 11 + (gh.dx > 0 ? 3 : 0), py, 3, 3);
      });
      // 감사관: 모자와 안경을 쓴 둥근 얼굴 + 돋보기 + 머리 위 "감사" 배지
      const px = OX + (player.x + 0.5) * TS, moving = player.dx || player.dy;
      const py = OY + (player.y + 0.5) * TS + (moving ? Math.sin(player.mouth * 1.3) * 1.5 : 0);
      const flicker = hit > 0 && Math.floor(hit * 8) % 2;
      g.globalAlpha = flicker ? 0.35 : 1;
      g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.ellipse(px, py + 14, 11, 3.5, 0, 0, 6.28); g.fill();
      g.fillStyle = '#1f3a6b'; rr(g, px - 10, py + 5, 20, 10, 4); g.fill(); // 정장
      g.fillStyle = '#fff'; g.fillRect(px - 2, py + 5, 4, 7); g.fillStyle = '#d33'; g.fillRect(px - 1, py + 6, 2, 5);
      g.fillStyle = '#ffd9b3'; g.beginPath(); g.arc(px, py - 1, 11, 0, 6.28); g.fill();
      g.strokeStyle = '#8a5a30'; g.lineWidth = 1.6; g.stroke();
      g.fillStyle = '#1f3a6b'; g.beginPath(); g.arc(px, py - 4, 11.5, Math.PI, 0); g.closePath(); g.fill(); // 모자
      g.fillRect(px - 14 + (player.dx < 0 ? -3 : 0), py - 5, 28, 3.5);
      g.fillStyle = '#ffd21f'; g.beginPath(); g.arc(px, py - 9, 2.5, 0, 6.28); g.fill();
      g.strokeStyle = '#222'; g.lineWidth = 1.6; g.beginPath(); g.arc(px - 4.5, py, 3.6, 0, 6.28); g.arc(px + 4.5, py, 3.6, 0, 6.28); g.moveTo(px - 0.9, py); g.lineTo(px + 0.9, py); g.stroke(); // 안경
      g.fillStyle = '#111'; g.beginPath(); g.arc(px - 4.5 + player.dx * 1.2, py + player.dy * 1.2, 1.4, 0, 6.28); g.arc(px + 4.5 + player.dx * 1.2, py + player.dy * 1.2, 1.4, 0, 6.28); g.fill();
      g.strokeStyle = '#8a3a2a'; g.lineWidth = 1.4; g.beginPath(); g.arc(px, py + 4, 3, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke();
      // 돋보기
      const mx = px + (player.dx > 0 ? 12 : player.dx < 0 ? -12 : 11), my = py + 6;
      g.strokeStyle = '#7a5a2a'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(mx, my); g.lineTo(mx + (mx > px ? 6 : -6), my + 6); g.stroke();
      g.strokeStyle = '#4aa3df'; g.lineWidth = 2; g.fillStyle = 'rgba(170,220,255,0.55)'; g.beginPath(); g.arc(mx, my, 5, 0, 6.28); g.fill(); g.stroke();
      g.globalAlpha = 1;
      g.fillStyle = '#1b5fd1'; rr(g, px - 16, py - 31, 32, 15, 5); g.fill(); txt(g, '감사', px, py - 23, 12, '#fff', 'center', 900);
      txt(g, '수상한 업체  담합=짜고 가격 맞춤 · 허위=거짓 서류 · 과다=가격 부풀림 · 덤핑=너무 싼 가격', W / 2, 12, 12.5, '#cfe3ff', 'center', 800);
      if (msgT > 0) txt(g, msg, W / 2, 33, 19, '#ffe27a');
    });

    function score(win) {
      const base = Math.max(bestFrac, eaten / dots) * 0.7 + (win ? 0.25 : 0) + Math.min(0.05, ghostsCaught * 0.02);
      return clamp(base, 0, 1);
    }
  },
};
