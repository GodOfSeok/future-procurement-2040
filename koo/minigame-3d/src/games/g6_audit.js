import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { tune, THREE, canvasTex, glow, prop, setScore, say, mission, endGame, useEnv, gridFloor, windowTex, mascotSprite, rnd } from '../core.js';

/* =====================================================================
 * 임무 6 · 나라장터 감사 — 미로 순찰(팩맨식) 방식
 * 원본 mini/pacman.js 의 맵(19×13)·이동 판정(격자 중심에서만 방향 결정, 방향 예약,
 * 반대 방향 즉시 전환)·수상한 업체 AI(추격/예측/무작위, 20% 무작위, 겁먹으면 무작위)·
 * 업체 순차 등장·잡히면 처음부터·파워펠릿(🔍)=6초 약화·적발·점수 공식을 그대로 이식했다.
 * 3D 로 바뀐 것은 모습뿐이다(타일 1칸 = 월드 CELL 단위).
 * 점수는 원본 score() 의 실력 비율 × 50점.
 * ===================================================================== */

// 원본 MAP 그대로 (# 벽, . 서류, o 🔍 확대경, P 감사관 시작, G 업체 시작, 공백 빈 길)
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
const COLS = 19, ROWS = 13;
const GCOL = ['#ff5a5a', '#ff9be6', '#5ad7ff', '#ffb347']; // 원본 업체 색
const NAMES = ['담합', '허위', '과다', '덤핑'];                // 원본 업체 이름
// 원본 params 기본값
const P = { ghosts: 4, addEvery: 18, ghostSpeed: 3.2, time: 150 };
const CELL = 2; // 3D: 타일 1칸 = 2 월드단위 (원본 TS=32px → 1/16)
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const wxT = (x) => (x - (COLS - 1) / 2) * CELL;
const wzT = (y) => (y - (ROWS - 1) / 2) * CELL;
const FONT = '"Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR",sans-serif';

function rr(x, px, py, w, h, r) {
  x.beginPath(); x.moveTo(px + r, py); x.arcTo(px + w, py, px + w, py + h, r); x.arcTo(px + w, py + h, px, py + h, r); x.arcTo(px, py + h, px, py, r); x.arcTo(px, py, px + w, py, r); x.closePath();
}
const docTex = () => canvasTex(256,320,(x,w,h)=>{
  x.clearRect(0,0,w,h);
  const grad=x.createLinearGradient(0,0,w,h);grad.addColorStop(0,'#173f58');grad.addColorStop(1,'#081c31');
  x.fillStyle=grad;rr(x,24,16,208,288,24);x.fill();x.strokeStyle='#6cdbdf';x.lineWidth=6;x.stroke();
  x.fillStyle='#a7f4ee';x.fillRect(48,44,92,12);
  x.strokeStyle='#7ca6bd';x.lineWidth=8;for(let i=0;i<4;i++){x.beginPath();x.moveTo(48,90+i*28);x.lineTo(i%2?164:208,90+i*28);x.stroke();}
  x.fillStyle='#d2a95c';x.beginPath();x.arc(170,244,30,0,7);x.fill();x.strokeStyle='#102438';x.lineWidth=8;x.beginPath();x.moveTo(153,244);x.lineTo(166,256);x.lineTo(188,231);x.stroke();
});
const tagTex = (text, bg) => canvasTex(160, 64, (x, w, h) => {
  x.clearRect(0, 0, w, h); x.fillStyle = bg; rr(x, 8, 8, w - 16, h - 16, 14); x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 4; rr(x, 8, 8, w - 16, h - 16, 14); x.stroke();
  x.font = `900 34px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.fillText(text, w / 2, h / 2 + 2);
});
const bangTex = () => canvasTex(64, 64, (x, w, h) => {
  x.clearRect(0, 0, w, h); x.fillStyle = '#ff2e3e'; x.font = '900 60px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('!', w / 2, h / 2 + 4);
});
const floorTex = () => canvasTex(256, 256, (x, w, h) => {
  x.fillStyle = '#16233b'; x.fillRect(0, 0, w, h);
  x.strokeStyle = '#27405f'; x.lineWidth = 3; x.strokeRect(2, 2, w - 4, h - 4);
  x.strokeStyle = 'rgba(80,170,255,0.18)'; x.lineWidth = 1; x.strokeRect(24, 24, w - 48, h - 48);
  x.fillStyle = '#233652'; for (const [a, b] of [[12, 12], [w - 12, 12], [12, h - 12], [w - 12, h - 12]]) { x.beginPath(); x.arc(a, b, 3, 0, 7); x.fill(); }
});
const hash = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };

export default {
  id: 'audit', title: '거래망 순찰 감사', sub: '공정한 조달, 신뢰하는 대한민국',
  intro: '<b>방향키 / WASD</b>로 감사관 달이를 움직여 거래망 길의 <b>거래 서류</b>를 모두 확인하세요. 모바일은 화면을 쓸어 넘겨요.<br>시간이 갈수록 수상한 업체(담합 · 허위 · 과다 · 덤핑)가 하나씩 늘어나 최대 4곳까지 쫓아와요. <b>🔍 확대경</b>을 먹으면 잠깐 업체가 약해져요 — 이때 닿으면 <b>적발</b>! 잡히면 <b>처음부터 다시</b> 시작이에요.',
  time: P.time,
  say: { d: '거래망을 순찰해요! 단서를 놓치지 마요.', n: '서류를 모으고 수상한 업체를 피해요!' },
  layout: { d: 'left:226px;bottom:62px', n: 'left:226px;bottom:14px', keys: 'right:20px;bottom:18px;max-width:360px' },
  keysHtml: '<kbd>WASD</kbd> / <kbd>↑↓←→</kbd> 이동<br><span style="font-size:11.5px;color:#9fd4ff">수상한 업체 — 담합: 짜고 가격을 맞춤 · 허위: 거짓 서류 · 과다: 가격 부풀림 · 덤핑: 너무 싼 가격</span>',
  rightHtml: `<div class="pan stat"><div><small>확인한 서류</small><b id="g6-docs" style="font-size:24px">0 / 0</b></div><div style="text-align:right"><small>도전</small><b id="g6-try" style="font-size:24px">1번째</b></div></div>
    <div class="pan stat"><div><small>🔍 확대경 · 적발</small><b id="g6-lens" style="font-size:24px;color:#ffc54a">0 · 0</b></div><div style="text-align:right"><small>쫓아오는 업체</small><b id="g6-gh" style="font-size:24px;color:#ff7a86">0곳</b></div></div>`,
  missionTitle: '미션', mission: ['모든 거래 서류 확인하기', '🔍 확대경으로 수상한 업체 적발하기'],
  bottomHtml: `<div class="pan" id="mini"><canvas id="mm" width="190" height="190"></canvas></div>`,
  create(S) {
    const { scene, camera } = S;
    tune({s:0.32,t:0.9});
    useEnv(0.2);

    /* ---------------- 원본 게임 상태 ---------------- */
    let grid = [];
    let dots = 0, eaten = 0, ghostsCaught = 0, attempts = 1, bestFrac = 0, fright = 0, msg = '', msgT = 0, hit = 0, runT = 0, lensEaten = 0;
    let pStart = null; const gStarts = [];
    let over = false, finT = 0, finWin = false, finNote = '';
    function build() {
      grid = MAP.map((r) => r.split(''));
      dots = 0; eaten = 0; gStarts.length = 0;
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
        const ch = grid[y][x];
        if (ch === '.' || ch === 'o') dots += 1;
        if (ch === 'P') { pStart = { x, y }; grid[y][x] = ' '; }
        if (ch === 'G') { gStarts.push({ x, y }); grid[y][x] = ' '; }
      }
    }
    build();
    const wall = (x, y) => y < 0 || y > ROWS - 1 || x < 0 || x > COLS - 1 || grid[y][x] === '#';
    const player = { x: pStart.x, y: pStart.y, dx: 0, dy: 0, want: null, speed: 4.4, mouth: 0 };
    const ghosts = [];
    for (let i = 0; i < Math.min(4, P.ghosts); i++) {
      const s = gStarts[i % gStarts.length];
      ghosts.push({ x: s.x, y: s.y, sx: s.x, sy: s.y, dx: 0, dy: 0, speed: P.ghostSpeed, kind: i, home: 1.2, on: i === 0, name: NAMES[i] });
    }
    const setWant = (dx, dy) => { player.want = [dx, dy]; };
    function score(win) { // 원본 score(win): 0~1
      const base = Math.max(bestFrac, eaten / dots) * 0.7 + (win ? 0.25 : 0) + Math.min(0.05, ghostsCaught * 0.02);
      return clamp(base, 0, 1);
    }
    function finish(win, note) { if (over) return; over = true; finT = 0.6; finWin = win; finNote = note; setScore(Math.round(score(win) * 50)); }

    // 원본 advance(): 격자 중심에 도착했을 때만 방향을 정하고, 칸 경계에서 멈춰 판정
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

    /* ---------------- 3D 장면(모습) ---------------- */
    scene.background = new THREE.Color(0x050c20); scene.fog = new THREE.Fog(0x050c20, 50, 120);
    scene.add(new THREE.HemisphereLight(0x9ccaff, 0x24394e, 0.95));
    const sun = new THREE.DirectionalLight(0xdcecff, 1.6); sun.position.set(-14, 34, 16); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 22, bottom: -22, near: 1, far: 90 }); scene.add(sun);
    for (const [px, pz, c] of [[-14, -8, 0x2a8bff], [14, -8, 0x25e3ff], [-14, 9, 0xffb62e], [14, 9, 0x2a8bff], [0, 0, 0x25e3ff]]) { const l = new THREE.PointLight(c, 8, 20); l.position.set(px, 3.5, pz); scene.add(l); }
    const ft = floorTex(); ft.wrapS = ft.wrapT = THREE.RepeatWrapping; ft.repeat.set(COLS, ROWS);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(COLS * CELL, ROWS * CELL), new THREE.MeshStandardMaterial({ map: ft, color: 0x8a98ac, metalness: 0.6, roughness: 0.4 }));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
    const base = new THREE.Mesh(new THREE.PlaneGeometry(COLS * CELL + 80, ROWS * CELL + 80), new THREE.MeshStandardMaterial({ color: 0x07122a, metalness: 0.8, roughness: 0.35 })); base.rotation.x = -Math.PI / 2; base.position.y = -0.05; scene.add(base);
    scene.add(gridFloor(160, 0x2a8bff, -0.02));
    const WALLH = 1.45;
    const walls = []; MAP.forEach((row, r) => [...row].forEach((ch, c) => { if (ch === '#') walls.push([r, c]); }));
    const wm = new THREE.InstancedMesh(new THREE.BoxGeometry(CELL, WALLH, CELL), new THREE.MeshStandardMaterial({ color: 0x3d586d, metalness: 0.35, roughness: 0.45, emissive:0x112335, emissiveIntensity:0.35 }), walls.length);
    const tm = new THREE.InstancedMesh(new THREE.BoxGeometry(CELL * 0.16, 0.05, CELL * 0.96), glow(0x2a9fd6, 0.5), walls.length);
    const hm = new THREE.InstancedMesh(new THREE.BoxGeometry(CELL * 0.5, 0.1, CELL + 0.02), glow(0xd9a21e, 0.6), walls.length);
    const m4 = new THREE.Matrix4();
    walls.forEach(([r, c], i) => {
      m4.makeTranslation(wxT(c), WALLH / 2, wzT(r)); wm.setMatrixAt(i, m4);
      m4.makeTranslation(wxT(c), WALLH + 0.05, wzT(r)); tm.setMatrixAt(i, m4);
      m4.makeTranslation(wxT(c), 0.55 + Math.floor(hash(r, c) * 3) * 0.2, wzT(r)); hm.setMatrixAt(i, m4);
    });
    wm.castShadow = wm.receiveShadow = true; scene.add(wm, tm, hm);
    // 벽 위 소품(화분·상자) — 길 위에는 두지 않음(게임에 영향 없음)
    const crateM = new THREE.MeshStandardMaterial({ color: 0x9a8b6a, roughness: 0.7, metalness: 0.1 }), leafM = new THREE.MeshStandardMaterial({ color: 0x2f9a4a, roughness: 0.8, emissive: 0x0b3a18 });
    // (정적 장식은 재질별로 하나의 지오메트리로 병합 — 모습은 동일)
    const crateGeos = [], leafGeos = [];
    walls.forEach(([r, c]) => {
      if (r === 0 || r === ROWS - 1 || c === 0 || c === COLS - 1) return;
      const h = hash(r + 7, c + 3);
      if (h < 0.12) { crateGeos.push(new THREE.BoxGeometry(0.9, 0.7, 0.9).translate(wxT(c) + (h - 0.06) * 6, WALLH + 0.45, wzT(r))); }
      else if (h > 0.9) { leafGeos.push(new THREE.IcosahedronGeometry(0.5, 0).translate(wxT(c), WALLH + 0.6, wzT(r))); }
    });
    for (const [geos, mat] of [[crateGeos, crateM], [leafGeos, leafM]]) {
      if (!geos.length) continue;
      const mesh = new THREE.Mesh(mergeGeometries(geos), mat); mesh.castShadow = true; scene.add(mesh);
      geos.forEach((g) => g.dispose());
    }
    // 외곽 도시 + 조달청 간판
    {
      // 44동 빌딩: 창문 텍스처를 아틀라스 한 장에 모아 하나의 지오메트리로 병합
      const NB = 44, AC = 8, AR = 6, TW = 128, TH = 256;
      const atlas = canvasTex(AC * TW, AR * TH, (x) => { for (let i = 0; i < NB; i++) x.drawImage(windowTex(i + 3, 0.5).userData.canvas, (i % AC) * TW, Math.floor(i / AC) * TH); });
      const bgeos = [];
      for (let i = 0; i < NB; i++) {
        const h = rnd(8, 30), w = rnd(2.5, 5); const a = (i / 44) * 6.283;
        const g = new THREE.BoxGeometry(w, h, w);
        const uv = g.attributes.uv, col = i % AC, row = Math.floor(i / AC);
        for (let k = 0; k < uv.count; k++) uv.setXY(k, (col + uv.getX(k)) / AC, 1 - (row + 1) / AR + uv.getY(k) / AR);
        g.translate(Math.cos(a) * 66 + 2, h / 2 - 3, Math.sin(a) * 50 - 10);
        bgeos.push(g);
      }
      scene.add(new THREE.Mesh(mergeGeometries(bgeos), new THREE.MeshStandardMaterial({ color: 0x0a1634, emissive: 0xffffff, emissiveMap: atlas, emissiveIntensity: 0.9 })));
      bgeos.forEach((g) => g.dispose());
    }
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(14, 3.2), new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, map: canvasTex(512, 116, (x, w, h) => { x.clearRect(0, 0, w, h); x.fillStyle = 'rgba(8,24,60,0.75)'; rr(x, 2, 2, w - 4, h - 4, 18); x.fill(); x.strokeStyle = '#46d0ff'; x.lineWidth = 4; x.stroke(); x.fillStyle = '#fff'; x.font = `900 44px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('조달청', w / 2, h * 0.38); x.font = `700 24px ${FONT}`; x.fillStyle = '#9fd4ff'; x.fillText('공정한 조달, 신뢰하는 대한민국', w / 2, h * 0.76); }) }));
    sign.position.set(0, 3.2, -ROWS * CELL / 2 - 4); scene.add(sign);

    // 서류 · 확대경 (맵 문자와 1:1 대응; 먹으면 grid 가 바뀌어 사라짐)
    const dtex = docTex(); const items = [];
    const dotList = [];
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) { const ch = grid[y][x]; if (ch === '.' || ch === 'o') dotList.push([x, y, ch]); }
    const nDocs = dotList.filter((d) => d[2] === '.').length;
    // 서류 아이콘(카메라를 향하는 판)과 후광은 각각 InstancedMesh 한 개 — 먹으면 크기 0 으로 숨김
    const docIM = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: dtex, transparent: true, toneMapped: false }), Math.max(1, nDocs));
    const haloIM = new THREE.InstancedMesh(new THREE.RingGeometry(0.28, 0.4, 20), new THREE.MeshBasicMaterial({ color: 0xb08a3a, transparent: true, opacity: 0.35, toneMapped: false, depthWrite: false }), Math.max(1, nDocs));
    docIM.frustumCulled = haloIM.frustumCulled = false; docIM.count = haloIM.count = nDocs;
    scene.add(docIM, haloIM);
    const dq = new THREE.Quaternion(), dv = new THREE.Vector3(), ds = new THREE.Vector3(), dm = new THREE.Matrix4(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
    const hq = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2), hs = new THREE.Vector3(1, 1, 1);
    const badgeMat = new THREE.SpriteMaterial({map:canvasTex(384,192,(c,w,h)=>{c.fillStyle='#fff0a8';c.beginPath();c.roundRect(4,4,w-8,h-8,28);c.fill();c.strokeStyle='#deaa23';c.lineWidth=8;c.stroke();c.textAlign='center';c.textBaseline='middle';c.fillStyle='#14283a';c.font='900 58px sans-serif';c.fillText('🔍 약화',w/2,64);c.font='800 42px sans-serif';c.fillText('획득 아이템',w/2,136);}),toneMapped:false,depthTest:false,depthWrite:false});
    let di = 0;
    for (const [x, y, ch] of dotList) {
      if (ch === '.') {
        const idx = di++;
        dv.set(wxT(x), 0.04, wzT(y)); dm.compose(dv, hq, hs); haloIM.setMatrixAt(idx, dm);
        items.push({ x, y, ch, idx, ph: x * 0.7 + y, vis: true });
      } else {
        const g = new THREE.Group(); g.position.set(wxT(x), 0, wzT(y));
        const m = prop('magnifier', 2); m.position.y = 0.8; g.add(m);
        const badge = new THREE.Sprite(badgeMat);badge.scale.set(2.8,1.4,1);badge.position.y=2.4;badge.renderOrder=12;g.add(badge);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.06, 8, 30), glow(0x25e3ff, 0.9)); ring.rotation.x = Math.PI / 2; ring.position.y = 0.08; g.add(ring);
        items.push({ x, y, ch, g, m, ring, ph: x + y });
        scene.add(g);
      }
    }
    haloIM.instanceMatrix.needsUpdate = true;
    function syncDocs(t) {
      dq.copy(camera.quaternion); ds.set(0.95, 1.18, 1);
      for (const it of items) {
        if (it.ch !== '.') continue;
        const vis = grid[it.y][it.x] === it.ch;
        if (vis) { dv.set(wxT(it.x), 0.85 + Math.sin(t * 3 + it.ph) * 0.1, wzT(it.y)); dm.compose(dv, dq, ds); docIM.setMatrixAt(it.idx, dm); }
        else if (it.vis) docIM.setMatrixAt(it.idx, ZERO);
        if (vis !== it.vis) {
          it.vis = vis;
          if (vis) { dv.set(wxT(it.x), 0.04, wzT(it.y)); dm.compose(dv, hq, hs); haloIM.setMatrixAt(it.idx, dm); } else haloIM.setMatrixAt(it.idx, ZERO);
          haloIM.instanceMatrix.needsUpdate = true;
        }
      }
      docIM.instanceMatrix.needsUpdate = true;
    }
    // 감사관(공식 달이 스프라이트)
    const hero = new THREE.Group(); const sp = mascotSprite('d', 3.7); sp.material.depthTest=false; sp.material.depthWrite=false; sp.renderOrder=30; sp.position.y=.2; hero.add(sp);
    const aura = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.05, 8, 40), glow(0x25e3ff, 0.9)); aura.rotation.x = Math.PI / 2; aura.position.y = 0.05; hero.add(aura);
    const hl = new THREE.PointLight(0x4ad2ff, 10, 8); hl.position.y = 1.8; hero.add(hl); scene.add(hero);
    // 수상한 업체 4곳(등장 전엔 숨김)
    const fanGeo = (() => { const g = new THREE.BufferGeometry(); const v = [0, 0, 0]; const L = 2.6, A = 0.55, N = 12; for (let k = 0; k <= N; k++) { const a = -A + (2 * A * k) / N; v.push(Math.sin(a) * L, 0, -Math.cos(a) * L); } const idx = []; for (let k = 1; k <= N; k++) idx.push(0, k, k + 1); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(idx); return g; })();
    const bt = bangTex();
    const TAGBG = ['#a82434', '#b43d92', '#1f78a8', '#b06c18'];
    // 검은 정장 + 선글라스 업체 캐릭터(프리미티브 조합). 정면은 -Z(부채꼴 방향)
    function makeGuard(i) {
      const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
      const mk = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.55, metalness: 0.15, ...o });
      const skin = mk(0xf1c7a0, { roughness: 0.7 }), suit = mk(GCOL[i % 4]), hair = mk(0x08090c, { roughness: 0.4 }), shirt = mk(0xdfe6ee), lens = mk(0x050507, { roughness: 0.12, metalness: 0.9 });
      const tie = mk(GCOL[i % 4], { emissive: new THREE.Color(GCOL[i % 4]).multiplyScalar(0.25) });
      const add = (geo, mat, x, y, z, par = body) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; par.add(m); return m; };
      const legs = [-1, 1].map((sx) => { const p = new THREE.Group(); p.position.set(sx * 0.17, 0.72, 0); body.add(p); add(new THREE.BoxGeometry(0.24, 0.72, 0.28), suit, 0, -0.36, 0, p); add(new THREE.BoxGeometry(0.28, 0.12, 0.42), hair, 0, -0.68, -0.06, p); return p; });
      add(new THREE.CapsuleGeometry(0.4, 0.5, 4, 12), suit, 0, 1.28, 0);
      add(new THREE.BoxGeometry(0.3, 0.46, 0.05), shirt, 0, 1.45, -0.385).rotation.x = 0.1;
      add(new THREE.BoxGeometry(0.13, 0.52, 0.05), tie, 0, 1.3, -0.415);
      const arms = [-1, 1].map((sx) => { const p = new THREE.Group(); p.position.set(sx * 0.55, 1.6, 0); body.add(p); add(new THREE.CapsuleGeometry(0.11, 0.5, 4, 8), suit, 0, -0.32, 0, p); add(new THREE.SphereGeometry(0.1, 10, 8), skin, 0, -0.68, 0, p); if (sx < 0) add(new THREE.CylinderGeometry(0.125, 0.125, 0.12, 12), tie, 0, -0.3, 0, p); return p; });
      add(new THREE.SphereGeometry(0.42, 18, 14), skin, 0, 2.18, 0);
      add(new THREE.SphereGeometry(0.45, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), hair, 0, 2.2, 0.05);
      add(new THREE.BoxGeometry(0.66, 0.17, 0.1), lens, 0, 2.2, -0.38);
      add(new THREE.BoxGeometry(0.12, 0.05, 0.1), lens, 0, 2.22, -0.4);
      add(new THREE.BoxGeometry(0.14, 0.04, 0.04), mk(0x6a3a30), 0, 2.02, -0.41);
      const tintMats = [[suit, GCOL[i % 4], 0x2c4890], [hair, 0x08090c, 0x1a2a60], [shirt, 0xdfe6ee, 0xbcd0ff], [tie, GCOL[i % 4], 0x8fb4ff]];
      const tint = (scared) => tintMats.forEach(([m, a, b]) => m.color.set(scared ? b : a));
      return { root, body, legs, arms, tint };
    }
    const gv = ghosts.map((gh, i) => {
      const g = new THREE.Group(); g.visible = false;
      const gd = makeGuard(i); const model = gd.root; g.add(model);
      const ringC = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.06, 8, 30), new THREE.MeshBasicMaterial({ color: GCOL[i % 4], toneMapped: false })); ringC.rotation.x = Math.PI / 2; ringC.position.y = 0.06; g.add(ringC);
      // 붉은 시야 표시: 실제 판정 반경(0.6칸) 링 + 진행 방향 부채꼴
      const catchR = new THREE.Mesh(new THREE.RingGeometry(0.6 * CELL - 0.08, 0.6 * CELL, 36), new THREE.MeshBasicMaterial({ color: 0xff2e3e, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false, toneMapped: false })); catchR.rotation.x = -Math.PI / 2; catchR.position.y = 0.04; g.add(catchR);
      const fan = new THREE.Mesh(fanGeo, new THREE.MeshBasicMaterial({ color: 0xff2e3e, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false, toneMapped: false })); fan.position.y = 0.05; g.add(fan);
      const tN = tagTex(NAMES[i], TAGBG[i % 4]), tS = tagTex('약함', '#2d3f8a');
      const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: tN, toneMapped: false, depthTest: false })); tag.scale.set(1.9, 0.76, 1); tag.position.y = 3.15; tag.renderOrder = 11; g.add(tag);
      const bang = new THREE.Sprite(new THREE.SpriteMaterial({ map: bt, toneMapped: false, depthTest: false })); bang.scale.set(0.8, 0.8, 1); bang.position.y = 3.9; bang.renderOrder = 11; g.add(bang);
      scene.add(g);
      return { g, model, gd, ringC, catchR, fan, tag, tN, tS, bang, face: 0, face0: false };
    });

    // 카메라: 미로 전체가 보이는 등각 시점(고정)
    const camTarget = new THREE.Vector3(0, 0, 0);
    let lastAsp = 0;
    function placeCam() {
      const asp = camera.userData.playAspect || innerWidth / innerHeight;
      if (Math.abs(asp - lastAsp) < 1e-3) return; lastAsp = asp;
      const need = COLS * CELL * 1.04; // 가로 38칸 폭이 항상 들어오게
      const D = Math.max(48, need / (2 * Math.tan((38 * Math.PI) / 360) * asp));
      const tilt = 60 * Math.PI / 180;
      camera.position.set(camTarget.x, camTarget.y + D * Math.sin(tilt), camTarget.z + D * Math.cos(tilt));
      camera.fov = 38; camera.updateProjectionMatrix(); camera.lookAt(camTarget);
    }
    placeCam();
    syncDocs(0);

    const heroW = new THREE.Vector3();
    function syncHero() { hero.position.set(wxT(player.x), 0, wzT(player.y)); }
    syncHero();

    /* ---------------- 입력(원본: 키보드 + 스와이프/탭) ---------------- */
    const KEYMAP = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1] };
    let down = null;
    const onUp = (e) => {
      if (!down || over) { down = null; return; }
      const dx = e.clientX - down.x, dy = e.clientY - down.y;
      if (Math.hypot(dx, dy) > 25) setWant(...(Math.abs(dx) > Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy)]));
      else {
        heroW.copy(hero.position); heroW.y = 0.8; heroW.project(camera);
        const ex = e.clientX - (heroW.x + 1) / 2 * innerWidth, ey = e.clientY - (1 - heroW.y) / 2 * innerHeight;
        setWant(...(Math.abs(ex) > Math.abs(ey) ? [Math.sign(ex), 0] : [0, Math.sign(ey)]));
      }
      down = null;
    };
    addEventListener('pointerup', onUp);

    // HUD
    const $ = (id) => document.getElementById(id);
    let mmT = 0;
    const statC = {};
    const stat = (id, v) => { // 값이 바뀔 때만 DOM 갱신
      let c = statC[id]; if (!c || !c.el.isConnected) { const el = $(id); if (!el) return; c = statC[id] = { el, v: null }; }
      if (c.v !== v) { c.v = v; c.el.innerHTML = v; }
    };
    let msgShown = null, msgOp = -1;
    function drawMini() {
      const cv = $('mm'); if (!cv) return; const x = cv.getContext('2d'); const w = cv.width, h = cv.height;
      x.fillStyle = '#071634'; x.fillRect(0, 0, w, h);
      const s = Math.min(w / COLS, h / ROWS); const ox = (w - s * COLS) / 2, oy = (h - s * ROWS) / 2;
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
        const ch = grid[r][c];
        if (ch === '#') { x.fillStyle = '#1f4a8a'; x.fillRect(ox + c * s, oy + r * s, s - 0.5, s - 0.5); }
        else if (ch === '.') { x.fillStyle = '#e8f1ff'; x.fillRect(ox + (c + 0.5) * s - 1.2, oy + (r + 0.5) * s - 1.6, 2.4, 3.2); }
        else if (ch === 'o') { x.strokeStyle = '#ffc54a'; x.lineWidth = 2; x.beginPath(); x.arc(ox + (c + 0.5) * s, oy + (r + 0.5) * s, 3.4, 0, 7); x.stroke(); }
      }
      const PT = (e) => [ox + (e.x + 0.5) * s, oy + (e.y + 0.5) * s];
      ghosts.forEach((gh, i) => { if (!gh.on) return; const [a, b] = PT(gh); x.fillStyle = fright > 0 ? '#6f8fff' : '#ff4b5c'; x.beginPath(); x.moveTo(a, b - 5); x.lineTo(a + 4.5, b + 4); x.lineTo(a - 4.5, b + 4); x.fill(); });
      const [a, b] = PT(player); x.fillStyle = '#4ad2ff'; x.beginPath(); x.arc(a, b, 4, 0, 7); x.fill();
    }

    return {
      hud() {
        const h = $('hud');
        if (h && !$('g6-msg')) {
          const m = document.createElement('div'); m.id = 'g6-msg';
          m.style.cssText = 'position:absolute;left:50%;top:128px;transform:translateX(-50%);font-size:clamp(18px,2.1vw,28px);font-weight:900;color:#ffe27a;text-shadow:0 0 16px rgba(255,190,40,.85),0 2px 0 #000;white-space:nowrap;pointer-events:none;opacity:0;transition:opacity .15s';
          h.appendChild(m);
        }
        // 말풍선 축소(전역 CSS 대신 이 게임에서만 인라인으로)
        for (const w of ['n', 'd']) {
          const b = $(`b-${w}`); if (!b) continue;
          b.style.padding = '3px 12px 3px 4px'; b.style.gap = '8px'; b.style.maxWidth = '340px'; b.style.borderRadius = '12px';
          const im = b.querySelector('img'); if (im) im.style.height = '34px';
          const who = b.querySelector('.who'); if (who) { who.style.fontSize = '12px'; who.style.marginBottom = '0'; const sp2 = who.querySelector('span'); if (sp2) sp2.style.display = 'none'; }
          const pp = b.querySelector('p'); if (pp) { pp.style.fontSize = '12.5px'; pp.style.lineHeight = '1.3'; pp.style.whiteSpace = 'nowrap'; pp.style.overflow = 'hidden'; pp.style.textOverflow = 'ellipsis'; }
        }
        const mini = $('mini'); if (mini && !mini.querySelector('.mm-t')) { const t = document.createElement('div'); t.className = 'mm-t'; t.textContent = '거래망 MAP'; t.style.cssText = 'position:absolute;left:14px;top:-22px;font-size:12px;font-weight:800;color:#8fd6ff;text-shadow:0 0 8px #1a8bff'; mini.appendChild(t); }
      },
      key(code, isDown) {
        if (!isDown || over) return;
        const m = KEYMAP[code]; if (m) setWant(...m);
      },
      click(ndc, e) { if (e) down = { x: e.clientX, y: e.clientY }; },
      update(dt, t) {
        placeCam();
        if (over) { finT -= dt; if (finT <= 0) { finT = 99; endGame(finWin, finNote); } }
        if (!over) {
          // ---------- 원본 loop 그대로 ----------
          msgT = Math.max(0, msgT - dt); hit = Math.max(0, hit - dt);
          runT += dt; fright = Math.max(0, fright - dt);
          ghosts.forEach((gh, i) => { if (!gh.on && runT >= i * P.addEvery) { gh.on = true; gh.home = 0.6; msg = `수상한 업체 "${gh.name}" 등장!`; msgT = 1.6; } });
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
          let won = false;
          if (Math.abs(player.x - tx) < 0.3 && Math.abs(player.y - ty) < 0.3) {
            const ch = grid[ty][tx];
            if (ch === '.' || ch === 'o') {
              grid[ty][tx] = ' '; eaten += 1;
              if (ch === 'o') { fright = 6; lensEaten += 1; msg = '🔍 감사 개시! 수상한 업체를 적발하세요'; msgT = 1.4; }
              if (eaten >= dots) { mission(0, true); finish(true, '모든 거래를 확인했어요!'); won = true; }
            }
          }
          if (!won) {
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
                if (fright > 0) { ghostsCaught += 1; gh.x = gh.sx; gh.y = gh.sy; gh.dx = gh.dy = 0; gh.home = 2.5; msg = `"${gh.name}" 업체 적발!`; msgT = 1; mission(1, true); say('n', `"${gh.name}" 업체 적발!`); }
                else { hit = 1; msg = `"${gh.name}" 업체에게 잡혔어요! 처음부터`; msgT = 1.4; say('d', '앗! 잡혔어요. 처음부터!'); restart(); break; }
              }
            }
          }
          setScore(Math.round(score(false) * 50)); // 원본 "실력 50점"
        }

        /* ---------- 3D 모습 갱신 ---------- */
        syncHero();
        const moving = player.dx || player.dy;
        sp.position.y = moving ? Math.abs(Math.sin(player.mouth * 0.9)) * 0.12 : 0; aura.rotation.z += dt * 2;
        const flick = hit > 0 && Math.floor(hit * 8) % 2;
        sp.material.opacity = flick ? 0.35 : 1; sp.material.transparent = true;
        aura.material.color.set(fright > 0 ? 0xffc54a : 0x25e3ff).multiplyScalar(0.9);
        syncDocs(t);
        items.forEach((it) => {
          if (it.ch === '.') return;
          const vis = grid[it.y][it.x] === it.ch; it.g.visible = vis; if (!vis) return;
          it.m.rotation.y += dt * 2; it.ring.rotation.z += dt * 1.5; it.m.position.y = 0.3 + Math.sin(t * 3 + it.ph) * 0.1;
        });
        ghosts.forEach((gh, i) => {
          const v = gv[i]; v.g.visible = gh.on;
          if (!gh.on) return;
          v.g.position.set(wxT(gh.x), 0, wzT(gh.y));
          if (gh.dx || gh.dy) { v.face0 = true; const target = Math.atan2(-gh.dx, -gh.dy); let d = target - v.face; d = Math.atan2(Math.sin(d), Math.cos(d)); v.face += d * Math.min(1, dt * 12); }
          v.g.rotation.y = v.face;
          v.model.position.y = 0.05 + Math.abs(Math.sin(t * 7 + i)) * 0.1;
          const scared = fright > 0;
          const flashWhite = scared && fright < 2 && Math.floor(fright * 5) % 2;
          v.tag.material.map = scared ? v.tS : v.tN;
          v.ringC.material.color.set(scared ? (flashWhite ? 0xffffff : 0x7f9be0) : GCOL[i % 4]);
          v.fan.visible = !scared; v.bang.visible = !scared && gh.home <= 0;
          v.catchR.material.color.set(scared ? 0x6f8fff : 0xff2e3e); v.catchR.material.opacity = scared ? 0.4 : 0.35 + Math.sin(t * 6) * 0.2;
          v.fan.material.opacity = 0.2 + Math.sin(t * 5 + i) * 0.06;
          v.bang.position.y = 3.85 + Math.sin(t * 6 + i) * 0.1;
          v.model.scale.setScalar(1);
          if (v.tintS !== scared) { v.tintS = scared; v.gd.tint(scared); }
          const sw = (gh.dx || gh.dy) ? Math.sin(t * 11 + i) * 0.6 : 0; v.gd.legs[0].rotation.x = sw; v.gd.legs[1].rotation.x = -sw; v.gd.arms[0].rotation.x = -sw * 0.8; v.gd.arms[1].rotation.x = sw * 0.8;
        });
        const m = $('g6-msg'); if (m) { if (msgShown !== msg || m.textContent !== msg) { m.textContent = msg; msgShown = msg; } const op = msgT > 0 ? 1 : 0; if (op !== msgOp || m.style.opacity === '') { m.style.opacity = op; msgOp = op; } }
        stat('g6-docs', `${eaten} / ${dots}`); stat('g6-try', `${attempts}번째`);
        stat('g6-lens', `${lensEaten} · ${ghostsCaught}`); stat('g6-gh', `${ghosts.reduce((n, x) => n + (x.on ? 1 : 0), 0)}곳`);
        mmT += dt; if (mmT > 0.08) { mmT = 0; drawMini(); }
      },
      idle(dt, t) { placeCam(); syncHero(); items.forEach((it) => { if (it.ch === 'o') it.m.rotation.y += dt * 2; }); drawMini(); },
      timeout() { if (over) return; finish(false, '시간 초과'); },
      dispose() { removeEventListener('pointerup', onUp); },
    };
  },
};
