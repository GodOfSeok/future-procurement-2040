import { tune, THREE, canvasTex, roundRect, glow, std, prop, addScore, say, mission, endGame, raycast, toast, useEnv, gridFloor, setStat, setTimeLeft, isRunning, windowTex } from '../core.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/*
 * 임무 2 · 시설공사 종합심사 — 별따죠(숫자 순서대로 누르기) 방식을 서류로 (원본 star.js 규칙 이식)
 * 서류에 붙은 번호를 1번부터 순서대로 누르면 도장이 찍히고, 그 서류는 "다음 새 번호"로 바뀌어 목표 번호까지 이어진다.
 * 위조 서류는 이미 있는 번호를 달고 빈 자리에 나타난다. 틀리면 -1.5초, 위조 -3초, 레벨 클리어 +3초.
 * 원본 캔버스 좌표(셀 128×118, 서류 114×92 px)를 1u = 64px로 환산해 책상(XZ 평면)에 배치한다.
 */
const DOCS = ['시공 실적', '안전 기록', '기술자 명단', '재무 확인서', '납세 증명', '보험 증권', '건설 면허', '입찰 보증서', '시방서', '공정표', '하도급 계획', '사업자 등록증', '품질 계획서', '환경 서약서', '자격 증명'];
const PX = 64;
const COLS = 6, ROWS = 3, CW = 128 / PX, CH = 118 / PX, PW = 114 / PX, PH = 92 / PX;
const rand = (a, b) => a + Math.random() * (b - a);
const pickDoc = () => DOCS[Math.floor(Math.random() * DOCS.length)];
const shuf = (a) => [...a].sort(() => Math.random() - 0.5);

// 정적 소품(prop 복제본)의 하위 메시를 월드 변환을 굽어 (재질, 그림자 설정)별로 하나의 메시로 병합한다.
// 병합이 안전하지 않은 소품(다중 재질·스킨·반전 스케일 등)은 baked에 넣지 않고 원본 그대로 두게 한다.
const KEEP_ATTR = ['position', 'normal', 'uv'];
function bakeProps(groups) {
  const buckets = new Map(), baked = new Set(), meshes = [];
  for (const g of groups) {
    g.updateMatrixWorld(true);
    const ms = []; let ok = true;
    g.traverse((o) => {
      if (!ok || !o.visible && o !== g) return;
      if (o.isMesh) { if (o.isSkinnedMesh || o.isInstancedMesh || Array.isArray(o.material) || !o.geometry.attributes.position || o.matrixWorld.determinant() < 0) ok = false; else ms.push(o); }
      else if (o.isLight || o.isPoints || o.isLine || o.isSprite) ok = false;
    });
    if (!ok || !ms.length) continue;
    baked.add(g);
    for (const o of ms) {
      const key = o.material.uuid + (o.castShadow ? 1 : 0) + (o.receiveShadow ? 1 : 0);
      let b = buckets.get(key); if (!b) buckets.set(key, b = { mat: o.material, cs: o.castShadow, rs: o.receiveShadow, geos: [] });
      const geo = o.geometry.clone(); geo.clearGroups(); geo.applyMatrix4(o.matrixWorld); b.geos.push(geo);
    }
  }
  for (const b of buckets.values()) {
    const geos = b.geos;
    const names = KEEP_ATTR.filter((n) => geos.every((q) => q.attributes[n]));
    for (const q of geos) for (const n of Object.keys(q.attributes)) if (!names.includes(n)) q.deleteAttribute(n);
    let list = geos;
    if (geos.some((q) => !q.index) && geos.some((q) => q.index)) list = geos.map((q) => (q.index ? q.toNonIndexed() : q));
    const merged = list.length > 1 ? mergeGeometries(list, false) : list[0];
    for (const q of geos) if (q !== merged) q.dispose();
    const parts = merged ? [merged] : geos; // 병합 실패 시 개별 메시로(모습 동일)
    for (const geo of parts) { const m = new THREE.Mesh(geo, b.mat); m.castShadow = b.cs; m.receiveShadow = b.rs; meshes.push(m); }
  }
  return { baked, meshes };
}

function drawPaper(item) {
  const { ctx: x, canvas } = item.tex.userData; const w = canvas.width, h = canvas.height, f = item.fake;
  x.clearRect(0, 0, w, h);
  x.fillStyle = f ? '#ffd9dc' : '#f4f1e2'; x.fillRect(0, 0, w, h);
  x.fillStyle = f ? '#fff0f1' : '#fbf8ec'; x.fillRect(10, 10, w - 20, h - 20);
  // 표 줄(원본의 서류 줄무늬 + 콘셉트의 표 느낌)
  x.strokeStyle = f ? '#e8b6bb' : '#d3c79c'; x.lineWidth = 2;
  for (let r = 0; r < 3; r++) x.strokeRect(36, h * 0.66 + r * 26, w - 72, 26);
  x.fillStyle = f ? '#e8b6bb' : '#c9b98a'; x.fillRect(36, h * 0.6, w - 72, 3);
  if (f) {
    x.fillStyle = '#d63a3a'; roundRect(x, 24, 18, w - 48, 58, 12); x.fill();
    x.fillStyle = '#fff'; x.font = '900 40px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('위조 의심', w / 2, 49);
  }
  // 번호 동그라미(서류 가운데)
  const cy = f ? h * 0.5 : h * 0.4, r = f ? 62 : 82;
  x.fillStyle = f ? '#692027' : '#132f53'; x.beginPath(); x.arc(w / 2, cy, r, 0, 7); x.fill();
  x.strokeStyle = f ? '#ff8d96' : '#8fd4ff'; x.lineWidth = 5; x.beginPath(); x.arc(w / 2, cy, r + 4, 0, 7); x.stroke();
  x.fillStyle = '#fff'; x.font = `900 ${item.n > 9 ? 112 : 132}px sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(item.n), w / 2, cy + 4);
  x.fillStyle = f ? '#6a2f2f' : '#3a3320'; x.font = '800 44px sans-serif'; x.textBaseline = 'alphabetic'; x.fillText(item.name, w / 2, h - 34);
  x.textAlign='left'; x.font='700 16px sans-serif'; x.fillStyle='#35546a';
  x.fillText('시설공사 심사 · 2045',24,28);
  x.font='italic 16px serif';x.fillText('Verified / PPS',30,h-12);
  x.strokeStyle='#ab3e4d';x.lineWidth=3;x.strokeRect(w-64,h-60,42,42);
  x.font='700 15px sans-serif';x.fillStyle='#ab3e4d';x.fillText('확인',w-58,h-33);
  item.tex.needsUpdate = true;
}

export default {
  id: 'documents', title: '서류 확인 도장 찍기', titleHtml: '서류 확인 <em>도장 찍기</em>', sub: '서류의 번호를 1번부터 순서대로 확인(도장)하세요.',
  intro: '책상 위 서류의 번호를 <b>1번부터 차례로 눌러요</b>. 누르면 도장이 찍히고, 그 서류는 <b>새 번호</b>로 바뀌어 다음에 또 눌러야 해요(목표 번호까지).<br>순서가 틀리면 시간이 깎이고, 이미 있는 번호를 단 <b style="color:#ff6b78">위조 의심</b> 서류를 누르면 더 깎여요!',
  time: 23, // 레벨1 = 목표 10 × 1.5초 + 8초 (원본: 목표 × 번호당 시간 + 8 − (레벨−1))
  say: { n: '1번부터 순서대로! 이미 있는 번호를 단 빨간 서류는 위조예요.' },
  layout: { n: 'right:20px;bottom:20px', keys: 'display:none' },
  missionTitle: '미션 안내', mission: ['서류의 번호를 1번부터 순서대로 누르세요.', '위조 서류(이미 있는 번호)에는 속지 마세요.', '목표 번호까지 가면 레벨 클리어!'],
  rightHtml: `<div class="pan stat"><div><small>레벨</small><b id="h-lv" style="font-size:24px">1 / 3</b></div><div><small>다음 번호 · 목표</small><b id="h-nx" style="font-size:24px;color:#ffc54a">1 / 10</b></div><div id="h-pgw" style="grid-column:1/-1;width:100%;height:6px;border-radius:4px;background:rgba(255,255,255,.15);overflow:hidden"><div id="h-pg" style="height:100%;width:0%;background:#4dffa6"></div></div></div>`,
  bottomHtml: `<div class="pan bar"><span>공정한 조달</span><span>·</span><span>투명한 행정</span><span>·</span><span>국민의 가치</span><span>·</span><span>지속 가능한 미래</span></div>`,
  create(S) {
    const { scene, camera } = S;
    tune({s:0.32,t:0.9});
    const P = { levels: 3, slots: 10, start: 10, step: 6, secPer: 1.5, fakeFrom: 2 }; // 원본 파라미터 기본값
    const SLOTS = Math.min(15, Math.max(6, Math.round(P.slots)));
    const total = P.levels;

    useEnv(0.1);
    scene.background = new THREE.Color(0x040a1c); scene.fog = new THREE.Fog(0x040a1c, 24, 55);
    camera.position.set(0, 11.5, 8.6); camera.lookAt(0, 0, 0.5); camera.fov = 44; camera.updateProjectionMatrix();
    scene.add(new THREE.HemisphereLight(0x9ccaff, 0x20123a, 0.28));
    const sp = new THREE.SpotLight(0xe6f2ff, 55, 50, 0.85, 0.6, 1.2); sp.position.set(0, 18, 7); sp.target.position.set(0, 0, 0.5); sp.castShadow = true; scene.add(sp, sp.target);
    const p1 = new THREE.PointLight(0x2a8bff, 14, 30); p1.position.set(-11, 4, 2); scene.add(p1);
    const p2 = new THREE.PointLight(0xffa13a, 12, 30); p2.position.set(11, 4, 2); scene.add(p2);
    const flashL = new THREE.PointLight(0xff3030, 0, 26); flashL.position.set(0, 6, 4); scene.add(flashL);

    // ---- 책상 · 테두리 · 격자
    const deskGeo = new THREE.BoxGeometry(17, 0.5, 8.6);
    const desk = new THREE.Mesh(deskGeo, new THREE.MeshStandardMaterial({ color: 0x0b1a38, metalness: 0.75, roughness: 0.32 })); desk.position.set(0, -0.3, 0.3); desk.receiveShadow = true; scene.add(desk);
    const rim = new THREE.LineSegments(new THREE.EdgesGeometry(deskGeo), new THREE.LineBasicMaterial({ color: 0xffb62e })); rim.position.copy(desk.position); scene.add(rim);
    // 책상 위 장식(판정과 무관): 홀로 패널 · 필통 · 서류 더미 · 봉투 · 의사봉
    {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.36, 0.8, 20), new THREE.MeshStandardMaterial({ color: 0x1d3a70, metalness: 0.7, roughness: 0.3 })); cup.position.set(-7.6, 0.4, -3.1); scene.add(cup);
      // 펜 3자루: 정점 색으로 한 메시에 병합(재질 속성 동일, 색만 다름)
      const penGeos = [], dm = new THREE.Object3D();
      [0xffb62e, 0x25e3ff, 0xff5a8a].forEach((c, k) => {
        const pg = new THREE.CylinderGeometry(0.05, 0.05, 1.3, 8);
        dm.position.set(-7.6 + (k - 1) * 0.16, 1.0, -3.1 + (k % 2) * 0.1); dm.rotation.set(0, 0, (k - 1) * 0.18); dm.updateMatrix(); pg.applyMatrix4(dm.matrix);
        const col = new THREE.Color(c), arr = new Float32Array(pg.attributes.position.count * 3);
        for (let i = 0; i < arr.length; i += 3) { arr[i] = col.r; arr[i + 1] = col.g; arr[i + 2] = col.b; }
        pg.setAttribute('color', new THREE.BufferAttribute(arr, 3)); penGeos.push(pg);
      });
      scene.add(new THREE.Mesh(mergeGeometries(penGeos, false), new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.4 })));
      penGeos.forEach((q) => q.dispose());
      const decor = [];
      for (let k = 0; k < 4; k++) { const pp = prop('paper', 1.4); pp.position.set(-7.6 + k * 0.05, k * 0.05, 3.4); pp.rotation.set(-Math.PI / 2, 0, 0.3 * k); pp.children[0].rotation.x = 0; decor.push(pp); }
      const en = prop('envelope', 1.5); en.position.set(-6.3, 0.04, 3.7); en.rotation.set(-Math.PI / 2, 0, 0.4); decor.push(en);
      const gv = prop('gavel', 1.5); gv.position.set(6.6, 0, -2.6); gv.rotation.y = -0.6; decor.push(gv);
      const { baked, meshes } = bakeProps(decor);
      meshes.forEach((m) => scene.add(m));
      decor.forEach((d) => { if (!baked.has(d)) scene.add(d); });
    }
    const gf = gridFloor(17, 0x2a8bff, -0.04); gf.scale.set(1, 1, 0.5); gf.position.z = 0.3; scene.add(gf);
    // 둘레 홀로 구체 + 야경 창
    const gm = () => new THREE.MeshBasicMaterial({ color: 0x2a9bff, wireframe: true, transparent: true, opacity: 0.4, toneMapped: false });
    const globeGeo = new THREE.SphereGeometry(2, 32, 20), globeMat = gm();
    const globe = new THREE.Mesh(globeGeo, globeMat); globe.position.set(-12.5, 4, -6); scene.add(globe);
    const globe2 = new THREE.Mesh(globeGeo, globeMat); globe2.position.set(12.5, 4, -6); scene.add(globe2);
    for (let i = 0; i < 9; i++) {
      const hgt = rand(6, 16), b = new THREE.Mesh(new THREE.BoxGeometry(rand(2, 3.4), hgt, 2), new THREE.MeshBasicMaterial({ map: windowTex(i, 0.45), color: 0x5a6a88, toneMapped: false }));
      b.position.set(-18 + i * 4.5, hgt / 2 - 1, -17); scene.add(b);
    }
    const holo = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 2.8), new THREE.MeshBasicMaterial({ map: canvasTex(540, 280, (x, w, h) => { x.fillStyle = 'rgba(20,90,200,.4)'; x.fillRect(0, 0, w, h); x.strokeStyle = '#46c8ff'; x.lineWidth = 4; x.strokeRect(4, 4, w - 8, h - 8); x.fillStyle = '#e9f6ff'; x.font = '900 40px sans-serif'; x.textAlign = 'left'; x.fillText('공정한 조달,', 36, 100); x.fillText('더 나은 대한민국', 36, 156); x.fillStyle = '#7fd2ff'; x.font = '700 22px sans-serif'; x.fillText('Public Procurement Service', 36, 220); }), transparent: true, toneMapped: false }));
    holo.position.set(-9.8, 1.7, 5.2); holo.rotation.set(-0.5, 0.45, 0); scene.add(holo);

    // ---- 도장(홈 위치 = 책상 오른쪽 아래, 번호를 누를 때마다 서류 위로 찍으러 간다)
    const HOME = new THREE.Vector3(7.6, 0, 4.4);
    const stampProp = prop('stamp', 2.2);
    { // 도장 소품은 통째로 움직이므로 하위 메시를 재질별로 병합(위치는 원점에서 굽고 그룹을 옮긴다)
      const { baked, meshes } = bakeProps([stampProp]);
      if (baked.size) { stampProp.clear(); meshes.forEach((m) => stampProp.add(m)); }
    }
    stampProp.position.copy(HOME); scene.add(stampProp);
    const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.8, 0.3, 40), new THREE.MeshStandardMaterial({ color: 0x102a58, metalness: 0.9, roughness: 0.2 })); pedestal.position.set(HOME.x, -0.1, HOME.z); scene.add(pedestal);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.05, 12, 60), glow(0x25e3ff, 0.7)); ring.rotation.x = Math.PI / 2; ring.position.set(HOME.x, 0.08, HOME.z); scene.add(ring);

    // ---- 게임 상태 (원본과 동일 변수)
    const grp = new THREE.Group(); scene.add(grp);
    const stampGrp = new THREE.Group(); scene.add(stampGrp);
    const progGlow = glow(0xffd23f, 0.8);
    let level = 0, items = [], meshes = [], pool = [], next = 1, top = 0, target = 0, t = 0, cleared = 0, wait = 0, flash = 0, shake = 0, stamps = [], fakeCount = 0, cellFree = [], over = false, finT = 0, stampAnim = null, cursorPtr = false;
    const cellPos = (cell) => ({ x: ((cell % COLS) - (COLS - 1) / 2) * CW + rand(-5, 5) / PX, z: (Math.floor(cell / COLS) - 1) * CH + 0.55 + rand(-4, 4) / PX });

    // 서류 카드 공용 지오메트리/재질: 상판(텍스처)과 나머지 옆·밑면 2개 그룹만 그린다(기존: 면마다 6그룹)
    const cardGeo = new THREE.BoxGeometry(PW, 0.05, PH);
    { // 인덱스를 [상판(py), 나머지]로 재배열 → 그룹 2개, 모습은 동일
      const idx = cardGeo.index.array, out = new idx.constructor(idx.length);
      out.set(idx.subarray(12, 18), 0); out.set(idx.subarray(0, 12), 6); out.set(idx.subarray(18), 18);
      cardGeo.index.array.set(out); cardGeo.clearGroups(); cardGeo.addGroup(0, 6, 1); cardGeo.addGroup(6, 30, 0);
    }
    const frameGeo = new THREE.BoxGeometry(PW + 0.2, 0.03, PH + 0.2);
    const sideMat = std(0xdde4f0);

    function mkItem(o) {
      const it = { w: PW, h: PH, rot: rand(-0.07, 0.07), pop: 0, ...o };
      let sl = pool.pop();
      if (!sl) { // 풀에 없을 때만 새로 만든다(캔버스 텍스처/재질/메시 재사용)
        const tex = canvasTex(456, 368, () => {});
        const mesh = new THREE.Mesh(cardGeo, [sideMat, new THREE.MeshBasicMaterial({ map: tex, color: 0xb0b0b0, toneMapped: false })]);
        mesh.castShadow = true; mesh.receiveShadow = true;
        const frame = new THREE.Mesh(frameGeo, progGlow); frame.position.y = -0.015; frame.visible = false;
        const g = new THREE.Group(); g.add(frame, mesh);
        sl = { tex, mesh, frame, g };
      }
      it.tex = sl.tex; it.sl = sl; drawPaper(it);
      const { mesh, frame, g } = sl;
      frame.visible = false; g.scale.set(1, 1, 1); g.position.set(it.x, 0.03, it.z); g.rotation.y = it.rot;
      mesh.userData.item = it; it.g = g; it.mesh = mesh; it.frame = frame; grp.add(g);
      items.push(it); meshes.push(mesh); return it;
    }
    function dropItem(it) {
      const i = items.indexOf(it); if (i < 0) return;
      items.splice(i, 1); meshes.splice(i, 1); grp.remove(it.g); it.frame.visible = false;
      const sl = it.sl; it.mesh.userData.item = null;
      if (pool.length < 24) pool.push(sl); else { it.tex.dispose(); sl.mesh.material[1].dispose(); }
    }
    let hudLv = '', hudNx = '', hudPg = -1, pgEl = null;
    function refreshHud(force) {
      if (force) { hudLv = hudNx = ''; hudPg = -1; pgEl = null; }
      const lv = `${level} / ${total}`; if (lv !== hudLv) { hudLv = lv; setStat('h-lv', lv); }
      const nx = `<span style="color:#ffc54a">${next > target ? '-' : next}</span> / ${target}`; if (nx !== hudNx) { hudNx = nx; setStat('h-nx', nx); }
      const pw = Math.min(100, ((next - 1) / target) * 100);
      if (pw !== hudPg) { if (!pgEl) pgEl = document.getElementById('h-pg'); if (pgEl) { pgEl.style.width = pw + '%'; hudPg = pw; } }
    }
    function removeStamp(s) { stampGrp.remove(s.mesh); s.mesh.material.dispose(); }

    function setup(silent) {
      level += 1;
      target = P.start + (level - 1) * P.step;
      const cells = shuf(Array.from({ length: COLS * ROWS }, (_, i) => i));
      const names = shuf(DOCS);
      for (let i = items.length - 1; i >= 0; i--) dropItem(items[i]);
      for (let i = 0; i < SLOTS; i++) mkItem({ n: i + 1, fake: false, name: names[i % names.length], cell: cells[i], ...cellPos(cells[i]) });
      cellFree = cells.slice(SLOTS);
      top = SLOTS; next = 1; stamps.forEach(removeStamp); stamps.length = 0; fakeCount = 0;
      t = target * P.secPer + 8 - (level - 1) * 1;
      setTimeLeft(t);
      mission(0, false); mission(2, false);
      refreshHud();
      if (!silent) toast(`레벨 ${level} · 1번 → ${target}번`, 'good');
    }
    setup(true);

    // 가짜(위조) 서류: 이미 있는 번호를 달고 빈 자리에 나타난다
    function spawnFake() {
      if (!cellFree.length || fakeCount >= 3) return;
      const real = items.filter((o) => !o.fake);
      if (!real.length) return;
      const cell = cellFree.pop();
      const copy = real[Math.floor(Math.random() * real.length)];
      mkItem({ n: copy.n, fake: true, name: pickDoc(), cell, ...cellPos(cell), pop: 0.4, life: 5 });
      fakeCount += 1;
    }

    // 도장 자국(원본의 stamps: 확인 0.5초 / 반려 0.7초)
    const stampTexGood = canvasTex(160, 160, (x) => { x.strokeStyle = '#d02a35'; x.lineWidth = 9; x.beginPath(); x.arc(80, 84, 62, 0, 7); x.stroke(); x.beginPath(); x.arc(80, 84, 50, 0, 7); x.lineWidth = 3; x.stroke(); x.fillStyle = '#d02a35'; x.font = '900 46px sans-serif'; x.textAlign = 'center'; x.fillText('확인', 80, 100); });
    const stampTexBad = canvasTex(160, 160, (x) => { x.strokeStyle = '#7a1f1f'; x.lineWidth = 9; x.beginPath(); x.arc(80, 84, 62, 0, 7); x.stroke(); x.fillStyle = '#7a1f1f'; x.font = '900 46px sans-serif'; x.textAlign = 'center'; x.fillText('반려', 80, 100); });
    const stampGeo = new THREE.PlaneGeometry(1.6, 1.6);
    function addStamp(it, bad) {
      const m = new THREE.Mesh(stampGeo, new THREE.MeshBasicMaterial({ map: bad ? stampTexBad : stampTexGood, transparent: true, toneMapped: false, depthWrite: false }));
      m.rotation.set(-Math.PI / 2, 0, 0.25); m.position.set(it.x, 0.12, it.z); stampGrp.add(m);
      stamps.push({ mesh: m, life: bad ? 0.7 : 0.5 });
      stampAnim = { x: it.x, z: it.z, T: 0 };
    }

    function press(hit) {
      if (over || wait > 0 || !isRunning()) return;
      if (hit.fake) {
        t -= 3; flash = 0.35; shake = 0.3; toast('위조 서류예요! −3초', 'bad'); say('n', '위조 서류예요! 이미 있는 번호를 달고 있었어요.');
        addStamp(hit, true); cellFree.push(hit.cell); dropItem(hit); fakeCount -= 1; setTimeLeft(t);
        return;
      }
      if (hit.n === next) {
        addStamp(hit, false); addScore(20);
        next += 1;
        if (top < target) { top += 1; hit.n = top; hit.pop = 0.35; hit.name = pickDoc(); drawPaper(hit); }
        else { cellFree.push(hit.cell); dropItem(hit); }
        if (next > target) { cleared += 1; mission(0, true); mission(2, true); toast('레벨 클리어! +3초', 'good'); say('n', '레벨 클리어! 시간 +3초!'); wait = 0.9; t += 3; addScore(150); setTimeLeft(t); }
        else if (level >= P.fakeFrom && Math.random() < 0.35) spawnFake();
        refreshHud();
      } else { t -= 1.5; flash = 0.2; shake = 0.2; toast(`지금은 ${next}번이에요! −1.5초`, 'bad'); setTimeLeft(t); }
    }
    function fin(win, msg) { if (over) return; over = true; finT = setTimeout(() => endGame(win, msg), 600); }

    return {
      start() { toast(`레벨 ${level} · 1번 → ${target}번`, 'good'); refreshHud(); },
      hud() { refreshHud(true); }, // HUD DOM이 새로 만들어진 직후이므로 캐시 무효화
      click(ndc) {
        if (over || wait > 0 || !isRunning()) return;
        const hits = raycast(meshes, ndc); if (!hits.length) return;
        press(hits[0].object.userData.item);
      },
      move(ndc) { const h = raycast(meshes, ndc).length > 0; if (h !== cursorPtr) { cursorPtr = h; document.body.style.cursor = h ? 'pointer' : ''; } },
      timeout() { fin(false, `시간 초과 · ${cleared}레벨 통과 · ${Math.min(next - 1, target)}번까지`); },
      idle() { for (const it of items) it.frame.visible = !it.fake && it.n === next; },
      update(dt, el) {
        flash = Math.max(0, flash - dt); shake = Math.max(0, shake - dt);
        for (const o of items) { o.pop = Math.max(0, (o.pop ?? 0) - dt); if (o.fake) o.life -= dt; }
        for (let i = 0, k = 0; i < stamps.length; i++) {
          const s = stamps[i]; s.life -= dt;
          if (s.life <= 0) removeStamp(s); else { s.mesh.material.opacity = Math.min(1, s.life * 3); stamps[k++] = s; }
          if (i === stamps.length - 1) stamps.length = k;
        }
        for (let i = items.length - 1; i >= 0; i--) { const o = items[i]; if (o.fake && o.life <= 0) { cellFree.push(o.cell); dropItem(o); fakeCount -= 1; } }
        // 화면 연출: 서류 팝, 다음 번호 금테, 흔들림/붉은 번쩍임, 도장 움직임
        for (const o of items) {
          if (o.pop > 0 || o.scaled) { const sc = 1 + Math.sin(o.pop * 8) * 0.12; o.g.scale.set(sc, 1, sc); o.scaled = o.pop > 0; }
          o.frame.visible = !o.fake && o.n === next && next <= target;
        }
        camera.position.x = shake ? (Math.random() - 0.5) * 0.16 : 0;
        flashL.intensity = flash * 120;
        globe.rotation.y += dt * 0.3; globe2.rotation.y -= dt * 0.3; ring.rotation.z += dt;
        if (stampAnim) {
          const a = stampAnim; a.T += dt; const T = a.T, k = Math.min(1, dt * 18);
          if (T < 0.12) { stampProp.position.x += (a.x + 0.6 - stampProp.position.x) * k; stampProp.position.z += (a.z + 0.4 - stampProp.position.z) * k; stampProp.position.y = 1.4 * Math.sin((T / 0.12) * 1.5); }
          else if (T < 0.2) { stampProp.position.y = Math.max(0.05, 1.4 * (1 - (T - 0.12) / 0.08)); }
          else if (T < 0.4) { stampProp.position.y = (T - 0.2) * 4; }
          else { stampAnim = null; }
        } else {
          stampProp.position.x += (HOME.x - stampProp.position.x) * Math.min(1, dt * 4); stampProp.position.z += (HOME.z - stampProp.position.z) * Math.min(1, dt * 4); stampProp.position.y += (0 - stampProp.position.y) * Math.min(1, dt * 6);
        }
        // 타이머/레벨 진행 (원본 loop 순서 그대로)
        if (over) return;
        if (wait > 0) { wait -= dt; setTimeLeft(t); if (wait <= 0) { if (level >= total) fin(true, `모든 ${total}레벨 통과!`); else { setup(false); } } return; }
        t -= dt;
        if (t <= 0) { fin(false, `시간 초과 · ${cleared}레벨 통과 · ${Math.min(next - 1, target)}번까지`); setTimeLeft(0); return; }
        setTimeLeft(t);
      },
      dispose() {
        clearTimeout(finT); document.body.style.cursor = '';
        // 풀/활성 카드 텍스처·재질과 공용 지오메트리 해제(씬 일괄 해제와 중복되어도 안전)
        for (const sl of [...pool, ...items.map((i) => i.sl)]) { sl.tex.dispose(); sl.mesh.material[1].dispose(); }
        pool.length = 0; cardGeo.dispose(); frameGeo.dispose(); sideMat.dispose(); stampGeo.dispose();
        stamps.forEach(removeStamp); stamps.length = 0; stampTexGood.dispose(); stampTexBad.dispose();
      },
    };
  },
};
