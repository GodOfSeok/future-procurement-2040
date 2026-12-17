import { tune, THREE, canvasTex, glow, setScore, say, mission, endGame, raycast, useEnv, windowTex, getTimeLeft, setTimeLeft, mascotSprite, rnd } from '../core.js';

/* =====================================================================
 * 임무 5 · 국유재산 현장 실사 — 같은 동물 찾기(카드 짝 맞추기)
 * 규칙·데이터·파라미터는 원본 mini/match.js 를 그대로 이식했다.
 *  - 서류 카드 + 현장 카드(이모지 사진) 짝 맞추기, 레벨 3단계(짝 3 / 5 / 8)
 *  - 시작 시 모든 카드를 1.6초 보여 준 뒤 덮는다(외우기)
 *  - 틀리면 0.75초 뒤 다시 뒤집힘, 레벨 사이 1초 대기(그동안 제한시간 정지)
 *  - 레벨 3 에는 "빈 땅(문제 없음)" 서류 ↔ 낡은 건물 현장 = 수상한 곳 포함
 *  - 점수: 원본 score() 의 실력 비율 × 50점 (원본 "실력 50점")
 * 3D 로 바뀐 것은 모습뿐: 카드 판 · 뒤집기 연출 · 홀로 보드 · 조명.
 * ===================================================================== */

// 원본 PAIRS 그대로
const PAIRS = [
  { id: 'forest', doc: '임야 3,200㎡', kind: '지목: 임야', site: '🌲🌳🌲', cap: '나무가 빽빽한 산', bg: '#7fbf7a' },
  { id: 'house', doc: '단독주택 1동', kind: '지목: 대지', site: '🏠🌷', cap: '주택과 마당', bg: '#f3cf9a' },
  { id: 'farm', doc: '농지 5필지', kind: '지목: 전·답', site: '🌾🚜🌾', cap: '논밭과 트랙터', bg: '#e6d56b' },
  { id: 'factory', doc: '공장 부지', kind: '지목: 공장용지', site: '🏭🚛', cap: '굴뚝 있는 공장', bg: '#b6bfcc' },
  { id: 'park', doc: '근린공원', kind: '지목: 공원', site: '🎡🌳⛲', cap: '놀이기구와 분수', bg: '#9fe0b0' },
  { id: 'school', doc: '폐교 부지', kind: '지목: 학교용지', site: '🏫🎒', cap: '문 닫은 학교 건물', bg: '#f0b8a0' },
  { id: 'port', doc: '항만 창고', kind: '지목: 창고용지', site: '⚓🚢📦', cap: '바다 옆 항구', bg: '#8fc8ee' },
  { id: 'empty', doc: '빈 땅 (문제 없음)', kind: '지목: 잡종지', site: '🏚️🪟', cap: '낡은 건물이 서 있음', bg: '#9a7466', trap: true },
];
// 원본 params 기본값
const P = { time: 120, pairs1: 3, pairs2: 5, pairs3: 8 };
// 원본 캔버스 800×500 → 3D 월드 단위 환산(1px = SC)
const W = 800, H = 500, SC = 0.02;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const FONT = '"Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR",sans-serif';
const EMOJI = '"Apple Color Emoji","Segoe UI Emoji",sans-serif';

function rr(x, px, py, w, h, r) {
  x.beginPath(); x.moveTo(px + r, py); x.arcTo(px + w, py, px + w, py + h, r); x.arcTo(px + w, py + h, px, py + h, r); x.arcTo(px, py + h, px, py, r); x.arcTo(px, py, px + w, py, r); x.closePath();
}
function txt(x, s, px, py, size = 24, color = '#fff', align = 'center', weight = 800) {
  x.font = `${weight} ${size}px ${FONT}`; x.textAlign = align; x.fillStyle = color; x.textBaseline = 'middle'; x.fillText(s, px, py);
}
const QUAL = 4; // 텍스처 해상도 배율(원본 px 좌표를 그대로 쓰기 위해 scale)

// 원본 렌더(뒷면 / 서류 / 현장)를 캔버스 텍스처로 — 좌표·글자·색 모두 원본과 동일
function backTex(cw, ch) {
  return canvasTex(Math.round(cw * QUAL), Math.round(ch * QUAL), (x) => {
    x.scale(QUAL, QUAL);
    x.fillStyle = '#102e44'; x.fillRect(0, 0, cw, ch);
    x.strokeStyle = '#41a9b7'; x.lineWidth = 3; rr(x, 6, 6, cw - 12, ch - 12, 8); x.stroke();
    // (3D 연출) 홀로 장식선 — 원본에 없는 글자는 넣지 않음
    x.strokeStyle = 'rgba(160,215,255,0.25)'; x.lineWidth = 1; for (let i = 1; i < 6; i++) { x.beginPath(); x.moveTo(10, (ch / 6) * i); x.lineTo(cw - 10, (ch / 6) * i); x.stroke(); }
    txt(x, '조달청', cw / 2, ch / 2, 18, '#cfe6ff');
  });
}
function docTex(k, cw, ch) {
  return canvasTex(Math.round(cw * QUAL), Math.round(ch * QUAL), (x) => {
    x.scale(QUAL, QUAL);
    x.fillStyle = '#0c263d'; x.fillRect(0, 0, cw, ch);
    x.fillStyle = '#427b92'; x.fillRect(12, 28, cw - 24, 3);
    txt(x, '국유재산 서류', cw / 2, 16, 14, '#72d4e3');
    const lines = k.text.length > 7 ? k.text.split(' ') : [k.text];
    lines.forEach((l, i) => txt(x, l, cw / 2, ch / 2 + 2 + (i - (lines.length - 1) / 2) * 22, Math.min(19,cw/7.5), '#f3f8fc'));
    txt(x, k.sub, cw / 2, ch - 16, 14, '#a9d8e7', 'center', 700);
  });
}
function siteTex(k, cw, ch) {
  const tex = canvasTex(Math.round(cw * QUAL), Math.round(ch * QUAL), () => {});
  const img = new Image();
  img.onload = () => {
    const {ctx:x,canvas} = tex.userData;
    x.save();x.scale(QUAL,QUAL);
    const crop=Math.min(img.width,img.height);
    x.drawImage(img,(img.width-crop)/2,(img.height-crop)/2,crop,crop,0,0,cw,ch);
    x.fillStyle='#071a2ee8';x.fillRect(0,0,cw,23);x.fillRect(0,ch-29,cw,29);
    txt(x,'현장 실사 · 2045',cw/2,12,11,'#9be4ed');
    txt(x,k.cap,cw/2,ch-15,Math.min(13,cw/10),'#fff');
    x.restore();tex.needsUpdate=true;
  };
  img.src = `./img/sites/${k.pid}.jpg`;
  return tex;
}

export default {
  id: 'matching', title: '서류와 현장 짝 맞추기', sub: '서류에 담긴 사업이 어떤 현장인지 짝을 맞춰보세요.',
  intro: '카드를 눌러 뒤집으세요. <b>서류 카드</b>와 그에 맞는 <b>현장 카드</b> 두 장을 연달아 뒤집으면 짝이 맞아요. 틀리면 다시 뒤집혀요.<br>레벨이 오를수록 카드가 많아져요. 처음에 잠깐 보여 줄 때 <b>외워 두세요!</b>',
  time: P.time,
  say: { d: '서류의 내용과 어울리는 현장을 기억해서 짝을 맞춰보세요!', n: '잘 기억해 보세요! 서류 한 장이 멋진 현장으로 완성됩니다!' },
  layout: { d: 'left:20px;bottom:90px;max-width:300px', n: 'right:20px;bottom:90px;max-width:300px', keys: 'display:none' },
  missionTitle: '미션',
  mission: [`레벨 1 · 짝 ${P.pairs1}쌍 맞추기`, `레벨 2 · 짝 ${P.pairs2}쌍 맞추기`, `레벨 3 · 짝 ${P.pairs3}쌍 맞추기`, '"빈 땅"인데 건물이 있는 수상한 곳 찾기'],
  bottomHtml: `<div class="pan bar"><span>레벨 <b id="g5-lv">1</b> / 3</span><span>남은 시간 <b id="g5-t">00:00</b></span><div class="prog"><i id="g5-prog" style="width:100%"></i></div><span>뒤집은 횟수 <b id="g5-mv">0</b></span><span>찾은 짝 <b id="g5-pair">0 / 0</b></span></div>`,
  create(S) {
    const { scene, camera } = S;
    tune({s:0.32,t:0.9});
    useEnv(0.25);
    scene.background = new THREE.Color(0x040a1e); scene.fog = new THREE.Fog(0x040a1e, 26, 70);
    camera.position.set(0, 0.4, 17.5); camera.lookAt(0, 0.2, 0); camera.fov = 30; camera.updateProjectionMatrix();
    scene.add(new THREE.HemisphereLight(0x9ccaff, 0x203060, 0.6));
    const sp = new THREE.SpotLight(0xe6f2ff, 55, 50, 0.8, 0.5, 1.2); sp.position.set(0, 8, 18); scene.add(sp);
    const pl = new THREE.PointLight(0x2a8bff, 18, 40); pl.position.set(-10, 3, 8); scene.add(pl);
    const pr = new THREE.PointLight(0x46e0ff, 14, 40); pr.position.set(10, 3, 8); scene.add(pr);

    // 큰 홀로 보드(카드가 놓이는 판)
    const BW = 16.4, BH = 9.4;
    const board = new THREE.Mesh(new THREE.BoxGeometry(BW, BH, 0.3), new THREE.MeshStandardMaterial({ color: 0x0b2150, metalness: 0.8, roughness: 0.25, emissive: 0x0a2a70, emissiveIntensity: 0.5 }));
    board.position.set(0, 0.2, -0.4); scene.add(board);
    const frame = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(BW + 0.1, BH + 0.1, 0.4)), new THREE.LineBasicMaterial({ color: 0x46c8ff, toneMapped: false }));
    frame.position.copy(board.position); scene.add(frame);
    const grid = new THREE.GridHelper(BW, 24, 0x2a78d8, 0x16407a); grid.rotation.x = Math.PI / 2; grid.position.set(0, 0.2, -0.24); grid.scale.set(1, 1, BH / BW); grid.material.transparent = true; grid.material.opacity = 0.35; scene.add(grid);
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) { const cn = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.12, 0.12), glow(0x46d0ff, 1)); cn.position.set(sx * (BW / 2 - 0.5), 0.2 + sy * (BH / 2 - 0.1), -0.2); scene.add(cn); }
    const bar = new THREE.Mesh(new THREE.BoxGeometry(BW * 0.6, 0.08, 0.1), glow(0x46d0ff, 0.9)); bar.position.set(0, 0.2 - BH / 2 - 0.05, -0.2); scene.add(bar);
    for (let i = 0; i < 30; i++) { const h = rnd(4, 18), w = rnd(1.6, 3); const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), new THREE.MeshStandardMaterial({ color: 0x0a1634, emissive: 0xffffff, emissiveMap: windowTex(i, 0.5), emissiveIntensity: 0.9 })); b.position.set((i - 15) * 3.2, h / 2 - 9, -22 - (i % 3) * 3); scene.add(b); }
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 60), new THREE.MeshStandardMaterial({ color: 0x08142e, metalness: 0.9, roughness: 0.2 })); floor.rotation.x = -Math.PI / 2; floor.position.y = -5.1; scene.add(floor);
    const dari = mascotSprite('d', 2.8); dari.position.set(-7.2, -4.9, 2); scene.add(dari);
    const narmi = mascotSprite('n', 2.6); narmi.position.set(7.2, -4.9, 2); scene.add(narmi);

    /* ---------------- 게임 상태: 원본 변수 그대로 ---------------- */
    const counts = [P.pairs1, P.pairs2, P.pairs3];
    const planned = counts.reduce((a, b) => a + b, 0);
    let level = -1, cards = [], open = [], lock = 0, moves = 0, matched = 0, totalPairs = 0, trapFound = false, msg = '', msgT = 0, peek = 0, wait = 0;
    let over = false, finT = 0, finWin = false, finNote = '', lvMatched = 0, lvN = 0;
    const grp = new THREE.Group(); scene.add(grp);
    let hoverCard = null;
    const $ = (id) => document.getElementById(id);

    function score(win) { // 원본 score(win): 0~1
      const eff = clamp(totalPairs / Math.max(1, moves) * 0.9, 0.25, 1);
      const prog = totalPairs / planned;
      return clamp(prog * (0.5 + 0.5 * eff) + (trapFound ? 0.06 : 0), 0, 1) * (win ? 1 : 0.95);
    }
    const refreshScore = (win = false) => setScore(Math.round(score(win) * 50)); // 원본 "실력 50점"

    function clearCards() {
      grp.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) { o.material.map && o.material.map.dispose(); o.material.dispose(); } });
      grp.clear();
    }
    const BLUE = new THREE.Color(0x3b8cff), DOCC = new THREE.Color(0x46d0ff), SITEC = new THREE.Color(0xffb62e);

    function setup() {
      level += 1;
      const n = counts[level]; lvN = n; lvMatched = 0;
      const pool = PAIRS.filter((p) => !p.trap).sort(() => Math.random() - 0.5);
      let chosen = pool.slice(0, n);
      if (level === 2) chosen = [PAIRS.find((p) => p.trap), ...pool.slice(0, n - 1)];
      cards = [];
      for (const p of chosen) { cards.push({ pid: p.id, kind: 'doc', text: p.doc, sub: p.kind, trap: p.trap }); cards.push({ pid: p.id, kind: 'site', text: p.site, cap: p.cap, bg: p.bg, trap: p.trap }); }
      cards.sort(() => Math.random() - 0.5);
      const cols = cards.length <= 6 ? 3 : cards.length <= 10 ? 5 : 4;
      const rows = Math.ceil(cards.length / cols);
      const cw = Math.min(235, (W - 20) / cols - 8), ch = Math.min(195, (H - 30) / rows - 8);
      const gw = cols * (cw + 14) - 14, gh = rows * (ch + 14) - 14;
      clearCards();
      const bt = backTex(cw, ch);
      cards.forEach((k, i) => {
        k.x = (i % cols) * (cw + 14) + cw / 2 - gw / 2; k.y = -(Math.floor(i / cols) * (ch + 14) + ch / 2 - gh / 2);
        k.w = cw; k.h = ch; k.up = true; k.done = false;
        const w = cw * SC, h = ch * SC;
        const g = new THREE.Group();
        const frameM = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, h + 0.16, 0.1), new THREE.MeshBasicMaterial({ color: 0x3b8cff, toneMapped: false, transparent: true }));
        const front = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: k.kind === 'doc' ? docTex(k, cw, ch) : siteTex(k, cw, ch), color: 0xffffff, toneMapped: false, transparent: true }));
        front.position.z = 0.052;
        const back = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: bt, color: 0xffffff, toneMapped: false, transparent: true }));
        back.rotation.y = Math.PI; back.position.z = -0.052;
        g.add(frameM, front, back);
        g.position.set(k.x * SC, k.y * SC + 0.2, 0);
        k.mesh = g; k.frame = frameM; k.front = front; k.back = back; k.rot = 0; k.lift = 0; frameM.userData.card = k;
        grp.add(g);
      });
      open = []; peek = 1.6; wait = 0;
      msg = `레벨 ${level + 1} · 잠깐 외워 두세요!`; msgT = 1.6;
      refreshHud(); refreshScore(false);
    }

    function refreshHud() {
      if ($('g5-lv')) $('g5-lv').textContent = Math.min(level + 1, 3);
      if ($('g5-mv')) $('g5-mv').textContent = moves;
      if ($('g5-pair')) $('g5-pair').textContent = `${lvMatched} / ${lvN}`;
    }

    function finish(win, note) { // 원본 api.finish: 0.6초 뒤 결과
      if (over) return;
      over = true; finT = 0.6; finWin = win; finNote = note; refreshScore(win);
    }

    setup();

    return {
      hud() {
        const h = document.getElementById('hud');
        if (h && !$('g5-msg')) {
          const m = document.createElement('div'); m.id = 'g5-msg';
          m.style.cssText = 'position:absolute;left:50%;top:132px;transform:translateX(-50%);font-size:clamp(20px,2.4vw,32px);font-weight:900;color:#ffe27a;text-shadow:0 0 16px rgba(255,190,40,.85),0 2px 0 #000;white-space:nowrap;pointer-events:none;opacity:0;transition:opacity .15s';
          h.appendChild(m);
        }
        refreshHud();
      },
      click(ndc) {
        if (over || peek > 0 || lock > 0 || wait > 0) return;
        const h = raycast(cards.map((c) => c.frame), ndc)[0]; if (!h) return;
        const k = h.object.userData.card;
        if (!k || k.done || k.up) return;
        k.up = true; open.push(k);
        if (open.length === 2) {
          moves += 1;
          const [a, b] = open;
          if (a.pid === b.pid && a.kind !== b.kind) {
            a.done = b.done = true; matched += 1; totalPairs += 1; lvMatched += 1; open = [];
            if (a.trap) { trapFound = true; msg = '서류는 "빈 땅"인데 현장엔 건물이! 문제 발견!'; msgT = 2.4; mission(3, true); say('n', '서류는 "빈 땅"인데 현장엔 건물이! 문제 발견!'); }
            else { msg = '짝 맞춤!'; msgT = 0.6; }
            if (cards.every((o) => o.done)) {
              mission(level, true);
              if (level >= 2) finish(true, trapFound ? '수상한 곳도 찾았어요' : '모든 짝을 맞췄어요');
              else wait = 1;
            }
          } else { lock = 0.75; }
          refreshHud(); refreshScore(false);
        }
      },
      move(ndc) {
        if (over || peek > 0 || lock > 0 || wait > 0) { document.body.style.cursor = ''; hoverCard = null; return; }
        const h = raycast(cards.map((c) => c.frame), ndc)[0];
        const k = h && h.object.userData.card;
        hoverCard = k && !k.done && !k.up ? k : null;
        document.body.style.cursor = hoverCard ? 'pointer' : '';
      },
      update(dt, t) {
        // 결과 대기(원본 over 후 0.6초)
        if (over) { finT -= dt; if (finT <= 0) { finT = 99; endGame(finWin, finNote); } }
        // ---- 원본 loop 순서 그대로 ----
        msgT = Math.max(0, msgT - dt);
        if (!over) {
          if (peek > 0) { peek -= dt; if (peek <= 0) cards.forEach((k) => { if (!k.done) k.up = false; }); }
          if (lock > 0) { lock -= dt; if (lock <= 0) { open.forEach((k) => { k.up = false; }); open = []; } }
          if (wait > 0) { wait -= dt; setTimeLeft(getTimeLeft() + dt); if (wait <= 0) setup(); } // 레벨 사이엔 제한시간 정지
        }
        // ---- 모습(3D) 갱신 ----
        const tl = getTimeLeft();
        if ($('g5-t')) { const s = Math.max(0, Math.ceil(tl)); $('g5-t').textContent = String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); }
        if ($('g5-prog')) $('g5-prog').style.width = clamp(tl / P.time, 0, 1) * 100 + '%';
        const m = $('g5-msg'); if (m) { if (m.textContent !== msg) m.textContent = msg; m.style.opacity = msgT > 0 ? 1 : 0; }
        const kd = Math.min(1, dt * 12);
        cards.forEach((k, i) => {
          const target = k.up ? 0 : Math.PI;
          k.rot += (target - k.rot) * kd;
          k.mesh.rotation.y = k.rot;
          const hov = hoverCard === k ? 0.35 : 0;
          k.lift += ((Math.sin(k.rot) * 0.9 + hov) - k.lift) * kd;
          k.mesh.position.z = k.lift + (k.done ? 0.15 : Math.sin(t * 1.4 + i) * 0.03);
          const faceUp = k.rot < Math.PI / 2;
          const col = faceUp ? (k.kind === 'doc' ? DOCC : SITEC) : BLUE;
          k.frame.material.color.copy(col).multiplyScalar(hoverCard === k ? 1 : 0.75);
          const a = k.done ? 0.45 : 1; // 원본: 맞춘 카드 alpha 0.45
          k.frame.material.opacity = a; k.front.material.opacity = a; k.back.material.opacity = a;
        });
        dari.position.y = -4.9 + Math.sin(t * 2) * 0.05; narmi.position.y = -4.9 + Math.sin(t * 2 + 1) * 0.07;
      },
      idle(dt, t) {
        dari.position.y = -4.9 + Math.sin(t * 2) * 0.05; narmi.position.y = -4.9 + Math.sin(t * 2 + 1) * 0.07;
        cards.forEach((k) => { k.mesh.rotation.y = k.rot; });
      },
      timeout() {
        if (over) return;
        finish(false, '시간 초과');
      },
      dispose() { document.body.style.cursor = ''; },
    };
  },
};
