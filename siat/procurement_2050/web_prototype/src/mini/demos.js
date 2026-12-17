import { rr, txt, clamp } from './core.js';

// 업무 안내 화면에 보여 주는 짧은 시연 영상(12초 반복). 실제 게임 화면을 흉내 낸 그림 + 아래 한 줄 설명.
// 영상은 글에 의존하지 않고 "이렇게 하면 돼요"를 눈으로 보여 주는 용도다. 게임 코드와는 따로 돌아간다.
const DW = 640, DH = 360, DUR = 12;
const lerp = (a, b, k) => a + (b - a) * clamp(k, 0, 1);
const ease = (k) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
const seg = (t, a, b) => ease((t - a) / (b - a)); // a~b 사이 0→1

function cursor(g, x, y, click) {
  g.save(); g.translate(x, y);
  if (click) { g.strokeStyle = 'rgba(255,255,255,0.8)'; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 8 + click * 14, 0, 6.28); g.stroke(); }
  g.fillStyle = '#fff'; g.strokeStyle = '#111'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 22); g.lineTo(6, 17); g.lineTo(11, 28); g.lineTo(15, 26); g.lineTo(10, 16); g.lineTo(18, 16); g.closePath(); g.fill(); g.stroke();
  g.restore();
}
function keycap(g, label, x, y, down, w = 44) {
  g.fillStyle = down ? '#ffd166' : '#e8eef7'; g.strokeStyle = '#1d2b3a'; g.lineWidth = 3;
  rr(g, x - w / 2, y - 18 + (down ? 3 : 0), w, 36, 7); g.fill(); g.stroke();
  txt(g, label, x, y + (down ? 3 : 0), 15, '#1d2b3a');
}
const emoji = (g, e, x, y, size) => { g.font = `${size}px "Segoe UI Emoji","Apple Color Emoji",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#000'; g.fillText(e, x, y); };
function frame(g, title) {
  g.fillStyle = '#0b1730'; g.fillRect(0, 0, DW, DH);
  g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(0, 0, DW, 30);
  txt(g, `▶ 시연 · ${title}`, 12, 15, 14, '#cfe3ff', 'left');
}

// ---------- 1. 서류 도장 ----------
function demoStar(g, t) {
  frame(g, '서류 확인 도장 찍기');
  g.fillStyle = '#7a5c3e'; g.fillRect(0, 30, DW, DH - 30);
  const cells = [[110, 125], [250, 125], [390, 125], [110, 255], [250, 255], [390, 255]]; // 4칸 중 앞 3칸을 쓰고, 오른쪽 한 칸은 위조 서류 자리 → 화면 가운데에 놓인다
  const nums = [3, 1, 5, 2, 6, 4], names = ['안전 기록', '시공 실적', '재무 확인서', '공정표', '시방서', '납세 증명'];
  const clicks = { 1: 1.6, 2: 3.4, 3: 5.2 }; // 번호 → 누르는 시각
  const swap = { 1: 7, 2: 8, 3: 9 };
  cells.forEach(([x, y], i) => {
    let n = nums[i]; const ct = clicks[n];
    const done = ct && t > ct + 0.2;
    if (done) n = swap[nums[i]];
    g.fillStyle = 'rgba(0,0,0,0.3)'; rr(g, x - 60 + 4, y - 48 + 5, 120, 96, 6); g.fill();
    g.fillStyle = '#fbf6e6'; rr(g, x - 60, y - 48, 120, 96, 6); g.fill();
    const next = Math.min(4, 1 + Object.entries(clicks).filter(([, c]) => t > c).length);
    if (!done && nums[i] === next) { g.strokeStyle = '#ffd23f'; g.lineWidth = 4; rr(g, x - 62, y - 50, 124, 100, 8); g.stroke(); }
    g.fillStyle = '#2f5fb0'; g.beginPath(); g.arc(x, y - 6, 27, 0, 6.28); g.fill(); // 번호 동그라미는 서류 가운데
    txt(g, String(n), x, y - 5, 33, '#fff');
    txt(g, done ? names[(i + 3) % 6] : names[i], x, y + 34, 16, '#3a3320');
    if (ct && t > ct && t < ct + 1.6) { g.save(); g.translate(x, y - 4); g.rotate(-0.25); g.globalAlpha = Math.min(1, (t - ct) * 4); g.strokeStyle = '#c1272d'; g.lineWidth = 4; g.beginPath(); g.arc(0, 0, 30, 0, 6.28); g.stroke(); txt(g, '확인', 0, 0, 20, '#c1272d'); g.restore(); }
  });
  // 위조 서류(이미 있는 번호를 달고 나타남)
  if (t > 7.2 && t < 11.6) {
    const x = 530, y = 255, pop = seg(t, 7.2, 7.6);
    g.save(); g.translate(x, y); g.scale(pop, pop);
    g.fillStyle = '#fbf6e6'; rr(g, -60, -48, 120, 96, 6); g.fill();
    g.fillStyle = '#d63a3a'; rr(g, -54, -43, 108, 20, 5); g.fill(); txt(g, '위조 의심', 0, -33, 13, '#fff');
    g.fillStyle = '#7a3a3a'; g.beginPath(); g.arc(0, 4, 22, 0, 6.28); g.fill(); txt(g, '5', 0, 5, 27, '#fff');
    g.restore();
    if (t > 8.6) { g.fillStyle = 'rgba(214,58,58,0.9)'; rr(g, 435, 160, 190, 34, 10); g.fill(); txt(g, '✖ 위조는 누르면 안 돼요!', 530, 177, 15, '#fff'); }
  }
  // 커서
  const pts = [[320, 335, 0], [250, 117, 1.6], [250, 117, 1.8], [110, 247, 3.4], [110, 247, 3.6], [110, 117, 5.2], [110, 117, 5.4], [470, 335, 7.2], [520, 300, 8.4], [470, 335, 11]];
  let cx = 320, cy = 335;
  for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1]; if (t >= a[2] && t < b[2]) { const k = ease((t - a[2]) / Math.max(0.01, b[2] - a[2])); cx = lerp(a[0], b[0], k); cy = lerp(a[1], b[1], k); } else if (t >= b[2] && i === pts.length - 2) { cx = b[0]; cy = b[1]; } }
  const click = Object.values(clicks).reduce((m, c) => Math.max(m, t > c && t < c + 0.4 ? 1 - (t - c) / 0.4 : 0), 0);
  cursor(g, cx, cy, click);
}
const starSteps = [[0, 4.2, '① 1번부터 순서대로 눌러요'], [4.2, 7.2, '② 누르면 도장이 찍히고, 그 서류는 다음 새 번호로 바뀌어요'], [7.2, 12, '③ 빨간 "위조 의심" 서류는 누르면 안 돼요']];

// ---------- 2. 사업비 가방 ----------
function demoBag(g, t) {
  frame(g, '사업비 가방 지키기');
  g.fillStyle = '#2b3a55'; g.fillRect(0, 30, DW, DH - 30);
  g.fillStyle = '#cfe9d2'; g.fillRect(30, 120, 90, 130); g.fillStyle = '#d5dcea'; g.fillRect(120, 100, 400, 170); g.fillStyle = '#ffe9a8'; g.fillRect(520, 120, 90, 130);
  txt(g, '사업 시작', 75, 235, 12, '#3b6a4a'); emoji(g, '📥', 565, 165, 36); txt(g, '결재함', 565, 215, 13, '#7a5a10');
  // 가위 3개(세로로 왕복)
  const sc = [200, 300, 400].map((x, i) => ({ x, y: 185 + Math.sin(t * 2.2 + i * 2.1) * 70 }));
  sc.forEach((s) => { g.save(); g.translate(s.x, s.y); g.rotate(t * 6); emoji(g, '✂️', 0, 0, 30); g.restore(); });
  // 법정 시설
  const gotCoin = t > 7;
  if (!gotCoin) { g.fillStyle = 'rgba(255,255,255,0.9)'; g.beginPath(); g.arc(450, 185, 18, 0, 6.28); g.fill(); g.strokeStyle = '#2fae68'; g.lineWidth = 3; g.stroke(); emoji(g, '🧯', 450, 186, 22); }
  else if (t < 8.4) txt(g, '법정 시설 확보! ✔', 450, 150 - (t - 7) * 20, 16, '#7dffb8');
  // 가방: 가위가 위에 있으면 아래로, 아래에 있으면 위로 피하며 오른쪽으로 이동
  const prog = clamp((t - 1) / 7.4, 0, 1);
  const bx = lerp(75, 560, ease(prog));
  let by = 185;
  const near = sc.find((s) => Math.abs(s.x - bx) < 70);
  if (near) by = near.y > 185 ? 130 : 240; // 가위가 반대편에 있을 때 지나간다
  const sm = (bagY.v = bagY.v + (by - bagY.v) * 0.15);
  emoji(g, '💼', bx, t < 1 ? 185 : sm, 34);
  // 조작 표시
  const moving = t > 1 && t < 8.4;
  keycap(g, '←', 64, 330, false); keycap(g, '↑', 112, 310, moving && by < 185); keycap(g, '↓', 112, 350, moving && by > 185); keycap(g, '→', 160, 330, moving);
  txt(g, '또는 마우스를 누른 채 이동', 290, 330, 14, '#cfe3ff', 'left');
}
const bagY = { v: 185 };
const bagSteps = [[0, 4, '① 방향키(또는 마우스)로 가방을 움직여요'], [4, 8, '② 날아다니는 삭감 가위를 타이밍 맞춰 피해요'], [8, 12, '③ 법정 시설(🧯)을 챙겨 결재함까지 가요']];

// ---------- 3. 드럼통 크레인 ----------
function demoStack(g, t) {
  frame(g, '드럼통 비축 크레인');
  const bg = g.createLinearGradient(0, 30, 0, DH); bg.addColorStop(0, '#1b2a44'); bg.addColorStop(1, '#2d3f5e'); g.fillStyle = bg; g.fillRect(0, 30, DW, DH - 30);
  g.fillStyle = '#3b4a63'; g.fillRect(0, 320, DW, 40);
  const MATS = [['알루미늄', '#aab8c2'], ['구리', '#c8743a'], ['니켈', '#6f9a88']];
  const drum = (x, y, m) => { g.fillStyle = MATS[m][1]; rr(g, x - 38, y - 42, 76, 84, 10); g.fill(); g.strokeStyle = 'rgba(0,0,0,0.55)'; g.lineWidth = 3; g.stroke(); g.fillStyle = '#fbfaf0'; rr(g, x - 33, y - 10, 66, 26, 4); g.fill(); txt(g, MATS[m][0], x, y + 4, 13, '#1d2630', 'center', 900); };
  // 쌓이는 드럼통: 2.6초, 6.0초에 한 개씩 떨어져 쌓인다
  const drops = [2.6, 6.2];
  g.fillStyle = '#e0a82e'; g.fillRect(250, 30, 140, 12);
  drum(320, 278, 0);
  drops.forEach((d, i) => {
    if (t > d + 0.7) drum(320 + (i ? 4 : -3), 278 - (i + 1) * 78, i + 1);
    else if (t > d) { const k = (t - d) / 0.7; drum(lerp(300 + i * 40, 320, k), lerp(100, 278 - (i + 1) * 78, k * k), i + 1); }
  });
  // 크레인에 매달린 드럼통(시계추처럼 흔들림)
  const nextIdx = t < drops[0] ? 1 : t < drops[1] ? 2 : null;
  if (nextIdx !== null && !(t > 0.0 && t > drops[nextIdx - 1])) {
    const th = 0.8 * Math.sin(t * 1.9); const x = 320 + 110 * Math.sin(th), y = 40 + 110 * Math.cos(th);
    g.strokeStyle = '#222'; g.lineWidth = 3; g.beginPath(); g.moveTo(320, 42); g.lineTo(x, y - 40); g.stroke();
    drum(x, y, nextIdx);
  }
  // ⏱ 보너스
  if (t > 8 && t < 10.4) { const k = seg(t, 8, 10); const bx = lerp(520, 330, k), by = lerp(120, 205, k); emoji(g, '⏱', bx, by, 38); if (k > 0.97) txt(g, '+5초!', 330, 175, 20, '#ffe27a'); }
  else if (t < 8) emoji(g, '⏱', 520, 120, 38);
  // Space 키
  const press = drops.some((d) => t > d - 0.3 && t < d + 0.1) || (t > 9.4 && t < 9.8);
  keycap(g, 'Space', 90, 330, press, 100); txt(g, '(또는 클릭)', 175, 330, 13, '#cfe3ff', 'left');
}
const stackSteps = [[0, 4.5, '① 크레인에 매달린 드럼통이 흔들려요. Space(클릭)로 던져요'], [4.5, 8, '② 아래 드럼통 위에 걸치게 떨어뜨리면 쌓여요 (떨어뜨리면 기회 −1)'], [8, 12, '③ 날아가며 ⏱를 건드리면 시간 +5초!']];

// ---------- 4. 짝 맞추기 ----------
function demoMatch(g, t) {
  frame(g, '서류와 현장 짝 맞추기');
  g.fillStyle = '#173d3a'; g.fillRect(0, 30, DW, DH - 30);
  const pos = [[110, 130], [270, 130], [430, 130], [110, 270], [270, 270], [430, 270]];
  const cards = [{ k: 'doc', a: '임야 3,200㎡' }, { k: 'site', e: '🌲🌳', c: '나무 많은 산', bg: '#7fbf7a' }, { k: 'doc', a: '농지 5필지' }, { k: 'site', e: '🌾🚜', c: '논밭과 트랙터', bg: '#e6d56b' }, { k: 'doc', a: '단독주택' }, { k: 'site', e: '🏫', c: '학교 건물', bg: '#f0b8a0' }];
  // 뒤집는 시각: [카드 번호, 올림, 내림(없으면 맞춤 유지)]
  const flips = [[0, 1.4, null], [1, 2.6, null], [2, 5.0, 6.6], [5, 5.9, 6.6], [4, 8.0, null], [3, 9.2, 10.4]];
  const upAt = (i) => { let up = false; for (const [c, a, b] of flips) if (c === i && t > a && (b === null || t < b)) up = true; return up; };
  cards.forEach((c, i) => {
    const [x, y] = pos[i], up = upAt(i), matched = (i <= 1 && t > 3.2);
    g.globalAlpha = matched ? 0.55 : 1;
    if (!up) { g.fillStyle = '#2d5ea8'; rr(g, x - 70, y - 55, 140, 110, 12); g.fill(); g.strokeStyle = '#8fc0ff'; g.lineWidth = 3; rr(g, x - 64, y - 49, 128, 98, 8); g.stroke(); txt(g, '조달청', x, y, 18, '#cfe6ff'); }
    else if (c.k === 'doc') { g.fillStyle = '#fbf6e6'; rr(g, x - 70, y - 55, 140, 110, 12); g.fill(); txt(g, '📄 서류', x, y - 36, 13, '#8b7a45'); txt(g, c.a, x, y + 4, 19, '#3a3320'); }
    else { g.fillStyle = c.bg; rr(g, x - 70, y - 55, 140, 110, 12); g.fill(); txt(g, '📷 현장 사진', x, y - 40, 12, 'rgba(0,0,0,0.55)'); emoji(g, c.e, x, y - 4, 38); g.fillStyle = 'rgba(0,0,0,0.6)'; rr(g, x - 64, y + 28, 128, 22, 6); g.fill(); txt(g, c.c, x, y + 39, 13, '#fff'); }
    g.globalAlpha = 1;
  });
  if (t > 3.2 && t < 4.8) { txt(g, '짝 맞춤! ✔', 190, 205, 22, '#ffe27a'); }
  if (t > 6.7 && t < 8) txt(g, '짝이 달라서 다시 뒤집혀요', 350, 205, 18, '#ff9d9d');
  // 커서
  const tgt = [[1.0, 110, 130], [1.4, 110, 130], [2.2, 270, 130], [2.6, 270, 130], [4.6, 430, 130], [5.0, 430, 130], [5.6, 430, 270], [5.9, 430, 270], [7.8, 270, 270], [8.0, 270, 270], [9.0, 110, 270], [9.2, 110, 270]];
  let cx = 340, cy = 330;
  for (let i = 0; i < tgt.length - 1; i++) { const a = tgt[i], b = tgt[i + 1]; if (t >= a[0] && t < b[0]) { const k = ease((t - a[0]) / (b[0] - a[0])); cx = lerp(a[1], b[1], k); cy = lerp(a[2], b[2], k); } }
  if (t >= tgt[tgt.length - 1][0]) { cx = tgt[tgt.length - 1][1]; cy = tgt[tgt.length - 1][2]; }
  const clickTimes = [1.4, 2.6, 5.0, 5.9, 8.0, 9.2];
  const click = clickTimes.reduce((m, c) => Math.max(m, t > c && t < c + 0.4 ? 1 - (t - c) / 0.4 : 0), 0);
  cursor(g, cx + 20, cy + 20, click);
}
const matchSteps = [[0, 4.5, '① 카드를 눌러 뒤집고, 서류와 현장 사진 짝을 찾아요'], [4.5, 8.5, '② 짝이 다르면 다시 뒤집혀요. 위치를 기억해 두세요'], [8.5, 12, '③ "빈 땅"인데 건물이 있는 수상한 곳을 찾으면 보너스!']];

// ---------- 5. 순찰 감사 ----------
function demoPatrol(g, t) {
  frame(g, '거래망 순찰 감사');
  g.fillStyle = '#0f1a2b'; g.fillRect(0, 30, DW, DH - 30);
  // 복도 두 줄 + 연결
  const wall = (x, y, w, h) => { g.fillStyle = '#3d6a8a'; rr(g, x, y, w, h, 8); g.fill(); };
  wall(40, 60, 560, 24); wall(40, 276, 560, 24); wall(40, 60, 24, 240); wall(576, 60, 24, 240); wall(140, 140, 360, 24); wall(140, 200, 360, 24);
  // 서류(점)
  const lane = [[90, 112], [140, 112], [190, 112], [240, 112], [290, 112], [340, 112], [390, 112], [440, 112], [490, 112], [540, 112]];
  lane.forEach(([x, y], i) => { const eaten = t > 1 + i * 0.6 && t < 11; if (!eaten) { g.fillStyle = '#f4efe0'; g.fillRect(x - 4, y - 5, 8, 10); } });
  // 🔍 아이템
  const itemEaten = t > 6.2;
  if (!itemEaten) emoji(g, '🔍', 440, 250, 26);
  // 감사관: 위 복도를 오른쪽으로 → 아래 복도 왼쪽으로
  const ax = t < 7 ? lerp(90, 540, ease((t - 1) / 6)) : 440, ay = 112;
  const px = t < 1 ? 90 : ax;
  // 업체(담합): 4초에 나타나 쫓아옴
  const fright = t > 6.2 && t < 9.6;
  if (t > 3.4) { const ex = lerp(60, 400, clamp((t - 3.4) / 5, 0, 1)); const ey = 112; if (!(t > 9.2)) { g.fillStyle = fright ? '#7f9be0' : '#d63a3a'; rr(g, ex - 14, ey - 13, 28, 26, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke(); g.fillStyle = fright ? '#2d3f8a' : '#7a1020'; rr(g, ex - 19, ey - 35, 38, 17, 5); g.fill(); txt(g, fright ? '약함' : '담합', ex, ey - 26, 13, '#fff', 'center', 900); } }
  g.fillStyle = '#ffd21f'; g.beginPath(); g.arc(px, ay, 15, 0, 6.28); g.fill(); g.strokeStyle = '#7a5a00'; g.lineWidth = 2; g.stroke();
  g.fillStyle = '#1b5fd1'; rr(g, px - 18, ay - 34, 36, 17, 5); g.fill(); txt(g, '감사', px, ay - 25, 13, '#fff', 'center', 900);
  keycap(g, '←', 64, 332, false); keycap(g, '↑', 112, 316, false); keycap(g, '↓', 112, 348, false); keycap(g, '→', 160, 332, t > 1 && t < 7);
  if (t > 9.2 && t < 11) txt(g, '업체 적발! ✔', 400, 190, 20, '#ffe27a');
}
const patrolSteps = [[0, 3.4, '① 방향키로 감사관을 움직여 서류(점)를 모두 확인해요'], [3.4, 6.2, '② 수상한 업체(담합 · 허위 · 과다 · 덤핑)가 쫓아와요. 피하세요!'], [6.2, 12, '③ 🔍를 먹으면 업체가 약해져서 부딪히면 적발할 수 있어요']];

// ---------- 6. 혁신제품 합치기 ----------
function demoMerge(g, t) {
  frame(g, '혁신제품 합치기');
  const bg = g.createLinearGradient(0, 30, 0, DH); bg.addColorStop(0, '#f6d9a8'); bg.addColorStop(1, '#e8b878'); g.fillStyle = bg; g.fillRect(0, 30, DW, DH - 30);
  g.fillStyle = 'rgba(255,255,255,0.4)'; rr(g, 190, 60, 260, 270, 14); g.fill(); g.strokeStyle = '#d4a257'; g.lineWidth = 7; g.stroke();
  const T = [['🔩', 18, '#ffd9b3', '나사 부품'], ['🔋', 25, '#ffc2c2', '배터리'], ['📡', 32, '#c4e3ff', '센서'], ['🧠', 40, '#d4f5c0', 'AI 칩'], ['🤖', 50, '#f3cdf8', '시제품 로봇'], ['🚁', 60, '#ffe9a8', '산불 감시 드론']];
  const ball = (tier, x, y, s = 1) => { const [e, r, c] = T[tier]; g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = c; g.beginPath(); g.arc(0, 0, r, 0, 6.28); g.fill(); g.strokeStyle = tier >= 5 ? '#f2b01e' : 'rgba(120,80,40,0.55)'; g.lineWidth = tier >= 5 ? 4 : 2.5; g.stroke(); emoji(g, e, 0, -r * 0.1, r * 1.0); g.fillStyle = '#3a2a1a'; g.beginPath(); g.arc(-r * 0.3, r * 0.5, 2, 0, 6.28); g.arc(r * 0.3, r * 0.5, 2, 0, 6.28); g.fill(); g.restore(); };
  const floor = 322;
  // 같은 것 둘이 닿으면 합쳐져 한 단계 위: [떨어지는 시작 시각, 합쳐지는 시각, 합쳐진 단계]
  const ev = [[0.8, 2.0, 1], [3.4, 4.6, 2], [6.0, 7.2, 3], [8.6, 9.6, 4]];
  let base = 0, bx = 300;
  for (const [d, m, tier] of ev) {
    const r0 = T[tier - 1][1];
    if (t < d) { break; }
    if (t < m) { ball(tier - 1, bx, floor - T[tier - 1][1]); const k = clamp((t - d) / (m - d), 0, 1); ball(tier - 1, lerp(330, bx + r0 * 1.8, k), lerp(90, floor - r0, k * k)); base = -1; break; }
    else if (t < m + 0.35) { ball(tier, bx, floor - T[tier][1], 1 + Math.sin((t - m) * 9) * 0.12); txt(g, `${T[tier][3]}!`, bx, floor - 2 * T[tier][1] - 14, 18, '#7a3a10'); base = -1; break; }
    else { base = tier; }
  }
  if (base >= 0 && !(t > 9.6)) ball(base, bx, floor - T[base][1]);
  if (t >= 9.6) { ball(5, bx, floor - T[5][1], 1 + Math.sin(t * 5) * 0.04); txt(g, '🎉 혁신제품 탄생!', 320, 74, 22, '#7a3a10'); }
  // 마우스로 놓을 위치를 정해 클릭
  const clicking = ev.some(([d]) => t > d - 0.4 && t < d);
  cursor(g, 330, 70, clicking ? 1 : 0);
  txt(g, '진화의 길', 540, 70, 16, '#7a5a2a');
  T.forEach((x, i) => { g.globalAlpha = (i <= Math.max(base, 0) || t > 9.6) ? 1 : 0.4; g.fillStyle = x[2]; g.beginPath(); g.arc(510 + (i % 2) * 70, 110 + Math.floor(i / 2) * 60, 22, 0, 6.28); g.fill(); emoji(g, x[0], 510 + (i % 2) * 70, 110 + Math.floor(i / 2) * 60, 22); g.globalAlpha = 1; });
}
const mergeSteps = [[0, 4, '① 마우스로 위치를 정해 클릭 — 부품이 병 속으로 떨어져요'], [4, 9.5, '② 같은 부품끼리 닿으면 합쳐져 한 단계 위로 업그레이드!'], [9.5, 12, '③ 키워서 ⭐혁신제품을 만들어요. 그 뒤에도 계속 가능!']];

// ---------- 7. 검수 후 납품 ----------
function demoDelivery(g, t) {
  frame(g, '검수 후 수송선 납품');
  if (t < 6) {
    g.fillStyle = '#1b2433'; g.fillRect(0, 30, DW, DH - 30);
    g.fillStyle = '#2b3447'; g.fillRect(0, 260, DW, 100);
    g.fillStyle = '#e0a82e'; g.fillRect(40, 140, 560, 8); g.fillRect(40, 225, 560, 8);
    g.fillStyle = '#4a5468'; for (const x of [50, 330, 590]) g.fillRect(x, 120, 8, 140);
    emoji(g, '🚁', 140, 108, 44); emoji(g, '🤖', 330, 108, 44); emoji(g, '🔌', 500, 108, 44);
    txt(g, '납품 장비 선반', 320, 60, 15, '#9fc3d4');
    // VR 포드 안내
    emoji(g, '🥽', 70, 320, 34); txt(g, 'VR 포드에서 E', 150, 322, 14, '#9fe9ff', 'left');
    // 나르미(로봇)가 선반을 따라 이동하며 스캔
    const nx = t < 1.6 ? 80 : t < 3.4 ? lerp(80, 140, seg(t, 1.6, 2.4)) : t < 4.4 ? lerp(140, 500, seg(t, 3.4, 4.6)) : 500;
    emoji(g, '🦾', nx, 230, 40);
    const scanning = (t > 2.4 && t < 3.6) || (t > 4.7 && t < 6);
    if (scanning) { g.fillStyle = 'rgba(80,230,255,0.25)'; g.beginPath(); g.moveTo(nx, 215); g.lineTo(nx - 30, 150); g.lineTo(nx + 30, 150); g.closePath(); g.fill(); }
    if (t > 3.0 && t < 4.2) { g.fillStyle = 'rgba(30,150,90,0.9)'; rr(g, 95, 152, 90, 28, 8); g.fill(); txt(g, '정상 ✔', 140, 166, 15, '#fff'); }
    if (t > 5.2) { g.fillStyle = 'rgba(214,140,30,0.95)'; rr(g, 450, 152, 100, 28, 8); g.fill(); txt(g, '수리 🔧', 500, 166, 15, '#fff'); }
    txt(g, '🥽 → 창고 나르미를 조종해 검수 · 수리', 320, 334, 15, '#cfe3ff');
  } else {
    const bg = g.createLinearGradient(0, 30, 0, DH); bg.addColorStop(0, '#151a45'); bg.addColorStop(1, '#3a2f7a'); g.fillStyle = bg; g.fillRect(0, 30, DW, DH - 30);
    for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(255,255,255,0.6)'; g.fillRect((i * 97) % DW, 40 + (i * 53) % 300, 2, 2); }
    // 링: 멀리서 다가오며 커짐
    const phase = ((t - 6) % 3) / 3;
    const ringK = phase; const rr_ = lerp(14, 150, ringK * ringK), rx = 320 + 40 * (1 - ringK) * Math.sin(t), ry = 190 - 20 * (1 - ringK);
    g.strokeStyle = '#4dffa6'; g.lineWidth = lerp(2, 16, ringK); g.beginPath(); g.ellipse(rx, ry, rr_, rr_ * 0.9, 0, 0, 6.28); g.stroke();
    // 수송선: 가운데 아래, 링 방향으로 살짝 이동
    const sx = 320 + 40 * Math.sin((t - 6) * 0.9), sy = 280;
    g.fillStyle = '#eaf4ff'; rr(g, sx - 26, sy - 12, 52, 24, 12); g.fill(); g.fillStyle = '#6ea8ff'; g.fillRect(sx - 52, sy + 2, 104, 8);
    g.fillStyle = '#ffc24b'; rr(g, sx - 52, sy + 8, 20, 16, 4); g.fill(); g.fillStyle = '#4dd0a8'; rr(g, sx + 32, sy + 8, 20, 16, 4); g.fill();
    g.fillStyle = '#7be8ff'; g.beginPath(); g.moveTo(sx - 8, sy + 12); g.lineTo(sx, sy + 38 + Math.random() * 6); g.lineTo(sx + 8, sy + 12); g.closePath(); g.fill();
    if (phase > 0.88) txt(g, '게이트 통과! +시간', 320, 120, 22, '#fff2a8');
    cursor(g, 320 + 60 * Math.sin((t - 6) * 0.9), 262, 0);
    txt(g, '🖱 마우스 이동 / 방향키 · Space = 부스트', 320, 336, 15, '#cfe3ff');
  }
}
const deliverySteps = [[0, 2.4, '① 원격 로봇 작전실 VR 포드에서 E — 창고 나르미를 조종해요'], [2.4, 6, '② 납품 장비를 검수하고, 고칠 수 있는 건 수리해요'], [6, 12, '③ 돌아와 임무 8을 열면 수송선 납품 비행! 건물 사이를 꺾어 날며 다리를 피해요']];

export const DEMOS = {
  star: { draw: demoStar, steps: starSteps },
  hardest: { draw: demoBag, steps: bagSteps },
  stack: { draw: demoStack, steps: stackSteps },
  match: { draw: demoMatch, steps: matchSteps },
  pacman: { draw: demoPatrol, steps: patrolSteps },
  merge: { draw: demoMerge, steps: mergeSteps },
  delivery: { draw: demoDelivery, steps: deliverySteps },
};

// canvas에 시연 영상을 틀고 capEl에 지금 단계 설명을 보여 준다. 반환: 정지 함수
export function mountDemo(canvas, capEl, id) {
  const d = DEMOS[id];
  if (!d || !canvas) return () => {};
  canvas.width = DW; canvas.height = DH;
  const g = canvas.getContext('2d');
  let raf = 0, t0 = performance.now(), lastStep = -1, stopped = false;
  const tick = (now) => {
    if (stopped) return;
    const t = ((now - t0) / 1000) % DUR;
    if (t < 0.05) bagY.v = 185;
    d.draw(g, t);
    const si = d.steps.findIndex(([a, b]) => t >= a && t < b);
    if (capEl && si !== lastStep) {
      lastStep = si;
      capEl.innerHTML = d.steps.map(([, , txtS], i) => `<span class="${i === si ? 'on' : ''}">${txtS}</span>`).join('');
    }
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
  return () => { stopped = true; cancelAnimationFrame(raf); };
}
