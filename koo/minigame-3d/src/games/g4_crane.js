import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { THREE, canvasTex, glow, std, prop, addScore, say, mission, endGame, toast, useEnv, tune, setStat, getTimeLeft, setTimeLeft, isRunning, windowTex } from '../core.js';

/*
 * 임무 4 · 원자재 비축 — 드럼통 크레인 쌓기 (원본 stack.js 규칙 이식)
 * 물리/판정은 원본 캔버스 좌표계(W=800, 아래가 +y, 픽셀)를 그대로 쓰고, 화면에 그릴 때만 월드 단위(1u = 80px)로 환산한다.
 *   월드 X = (x - 400) / 80      프레임 Y = (GROUND - y) / 80   (프레임 = 카메라와 함께 오르는 '화면' 좌표)
 */
const MATS = [['알루미늄', 'blue'], ['구리', 'red'], ['니켈', 'green'], ['주석', 'yellow'], ['아연', 'blue'], ['요소수 원료', 'green']];
const W = 800, GROUND = 468, DW = 80, DH = 84, STEP = 78, U = 80;
const PIV = { x: W / 2, y: -50 }, L = 150, G = 1050;
const X = (px) => (px - W / 2) / U;
const YF = (py) => (GROUND - py) / U;
const DSX = 1.15, DSY = 1.06; // 드럼통 프롭 표시 스케일(가로 살짝 크게, 높이 ≈ STEP/U 라서 쌓이는 느낌) — 판정 좌표와 무관
const CAM_X = 0, CAM_Z = 14.5, CAM_Y0 = 3.3; // 카메라 고정 x/z, 최저 높이(sync 와 동일)
// 위치만 옮긴 박스 지오메트리(정적 배경 합치기용)
const boxG = (w, h, d, x, y, z) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return g; };
const mergeMesh = (geos, mat, scene) => { const m = new THREE.Mesh(mergeGeometries(geos, false), mat); scene.add(m); geos.forEach((g) => g.dispose()); return m; };

/*
 * 배경 드럼통 전체를 한 개의 정적 메시로 굽는다.
 * 원래 InstancedMesh 4겹(몸통/링 2/뚜껑) = 같은 모양이므로 정점 색(색 × 겹별 밝기)으로 합치고,
 * 카메라(x,z 고정)에서 뒷면이 되는 옆면 삼각형과 절대 보일 수 없는 면(뚜껑 밑면, 카메라보다 낮은 드럼의 밑면)은 아예 만들지 않는다.
 * 뒷면 컬링으로 어차피 안 그려지던 면이라 화면은 동일하다. 먼 드럼통(z ≤ -13)만 분할 수를 10 → 8 로 줄이고 링 테두리 캡을 생략한다.
 */
function buildBgDrumGeo(drums) {
  const pos = [], nor = [], colr = [], idx = [];
  const c = new THREE.Color();
  const addCyl = (cx, cy, cz, r, h, n, k, top, bottom) => {
    const y0 = cy - h / 2, y1 = cy + h / 2;
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2, am = (a0 + a1) / 2;
      const nx = Math.sin(am), nz = Math.cos(am);
      const px = cx + r * nx, pz = cz + r * nz;
      const dx = CAM_X - px, dz = CAM_Z - pz;
      if (nx * dx + nz * dz <= -0.03 * Math.hypot(dx, dz)) continue; // 뒷면
      const b = pos.length / 3;
      for (const [a, y] of [[a0, y0], [a1, y0], [a1, y1], [a0, y1]]) {
        const sx = Math.sin(a), sz = Math.cos(a);
        pos.push(cx + r * sx, y, cz + r * sz); nor.push(sx, 0, sz); colr.push(c.r * k, c.g * k, c.b * k);
      }
      idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    const cap = (y, ny, up) => {
      const b = pos.length / 3;
      pos.push(cx, y, cz); nor.push(0, ny, 0); colr.push(c.r * k, c.g * k, c.b * k);
      for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; pos.push(cx + r * Math.sin(a), y, cz + r * Math.cos(a)); nor.push(0, ny, 0); colr.push(c.r * k, c.g * k, c.b * k); }
      for (let i = 0; i < n; i++) { const p0 = b + 1 + i, p1 = b + 1 + ((i + 1) % n); if (up) idx.push(b, p0, p1); else idx.push(b, p1, p0); }
    };
    if (top) cap(y1, 1, true);
    if (bottom) cap(y0, -1, false);
  };
  for (const d of drums) {
    c.set(d[3]);
    const n = d[2] <= -13 ? 8 : 10;
    const [x, y, z] = d;
    const low = (cy, h) => cy - h / 2 > CAM_Y0; // 밑면이 카메라 최저 높이보다 위일 때만 아래에서 보일 수 있다
    addCyl(x, y, z, 0.47, 0.9, n, 0.5, true, low(y, 0.9));
    const far = n === 8; // 먼 드럼통: 링 위·아래 테두리 면(폭 0.03u)은 1px 미만이라 생략
    addCyl(x, y + 0.22, z, 0.5, 0.05, n, 0.58, !far, !far && low(y + 0.22, 0.05));
    addCyl(x, y - 0.22, z, 0.5, 0.05, n, 0.58, !far, !far && low(y - 0.22, 0.05));
    addCyl(x, y + 0.46, z, 0.44, 0.04, n, 0.8, true, false); // 뚜껑 밑면은 몸통 안쪽
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3));
  g.setIndex(new THREE.BufferAttribute(new Uint32Array(idx), 1));
  return g;
}

export default {
  id: 'crane', title: '드럼통 비축 크레인', titleHtml: '드럼통 <em>비축</em> 크레인', sub: '필요한 자원을 안전하게 비축해, 국가와 국민의 내일을 준비합니다.',
  intro: '크레인에 매달린 드럼통이 시계추처럼 흔들려요. <b>클릭(또는 Space)</b>하면 흔들리던 방향으로 휘어져 날아가요.<br>아래 드럼통 위에 걸치게 떨어뜨리면 쌓여요! 빗나가면 <b>기회(❤)가 줄고</b>, 날아가는 도중 <b>⏱</b>를 맞히면 <b>+5초</b>!',
  time: 60,
  say: { d: '드럼통이 흔들리는 방향으로 휘어져 날아가요. 점선을 보고 던져요!', n: '완벽하게 정렬하면 +1초! 공중의 ⏱를 맞히면 +5초예요.' },
  layout: { d: 'right:20px;bottom:250px', n: 'right:20px;bottom:150px', keys: 'right:20px;bottom:18px' },
  keysHtml: '<b style="color:#25e3ff">조작 방법</b><br><kbd>클릭</kbd> / <kbd>Space</kbd> 드럼통 던지기',
  rightHtml: `<div class="pan stat"><div><small>쌓은 드럼통 (만점 기준 15)</small><b id="h-stock" style="font-size:24px">0 / 15</b></div><div><small>기회</small><b id="h-lives" style="font-size:24px;color:#ff6b78">❤</b></div></div>`,
  missionTitle: '미션', mission: ['아래 드럼통 위에 걸치게 던지기', '공중의 ⏱를 맞혀 시간 늘리기', '드럼통 15개 쌓기'],
  create(S) {
    const { scene, camera } = S;
    const P = { goal: 15, lives: 1, tol: 80, bonus: 5 }; // 원본 파라미터 기본값
    const tolPx = (DW * P.tol) / 100;

    useEnv(0.15); tune({ s: 0.35, t: 0.9 });
    scene.background = new THREE.Color(0x050b1a); scene.fog = new THREE.Fog(0x070e20, 22, 70);
    scene.add(new THREE.HemisphereLight(0x8fb8f0, 0x2a2010, 0.3));
    const key = new THREE.SpotLight(0xfff0d4, 45, 60, 0.75, 0.6, 1.2); key.position.set(2, 14, 10); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0004;
    const keyT = new THREE.Object3D(); key.target = keyT; scene.add(key, keyT);
    const pl = new THREE.PointLight(0xffa13a, 12, 24); pl.position.set(-7, 6, 4); scene.add(pl);
    const pr = new THREE.PointLight(0xffa13a, 12, 24); pr.position.set(7, 6, 4); scene.add(pr);
    const warn = new THREE.PointLight(0xff3030, 0, 30); warn.position.set(0, 4, 9); scene.add(warn);

    // ---- 바닥 + 노랑/검정 경고 줄무늬
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 60), new THREE.MeshStandardMaterial({ color: 0x0c1730, metalness: 0.6, roughness: 0.4 }));
    floor.rotation.x = -Math.PI / 2; floor.position.z = -6; floor.receiveShadow = true; scene.add(floor);
    const stripeTex = canvasTex(256, 32, (x, w, h) => { x.fillStyle = '#111'; x.fillRect(0, 0, w, h); for (let i = 0; i < 16; i++) { x.fillStyle = '#ffc400'; x.beginPath(); x.moveTo(i * 16 + 4, h); x.lineTo(i * 16 + 12, h); x.lineTo(i * 16 + 28, 0); x.lineTo(i * 16 + 20, 0); x.fill(); } });
    stripeTex.wrapS = THREE.RepeatWrapping; stripeTex.repeat.set(5, 1);
    const stripeMat = new THREE.MeshBasicMaterial({ map: stripeTex, color: 0xa0a0a0, toneMapped: false });
    const stripeGeos = [boxG(30, 0.04, 0.6, 0, 0.02, 0.95), boxG(30, 0.04, 0.5, 0, 0.02, -1.15)];
    const baseGlow = new THREE.Mesh(new THREE.BoxGeometry(30, 0.03, 0.05), glow(0x25e3ff, 0.8)); baseGlow.position.set(0, 0.03, 0.55); scene.add(baseGlow);
    for (const sx of [-1, 1]) stripeGeos.push(boxG(0.5, 0.04, 22, sx * 11.2, 0.02, -12));
    mergeMesh(stripeGeos, stripeMat, scene);

    // ---- 뒤쪽 창고: 안쪽으로 이어지는 선반 랙(드럼통 가득) + 노란 철골
    const shelfMat = new THREE.MeshStandardMaterial({ color: 0xd9a416, metalness: 0.5, roughness: 0.55 });
    const beamMat = new THREE.MeshStandardMaterial({ color: 0xc86a14, metalness: 0.45, roughness: 0.55 });
    const postMat = new THREE.MeshStandardMaterial({ color: 0x1a2748, metalness: 0.5, roughness: 0.5 });
    const DCOL = [0x2a56b8, 0x3a70d2, 0xcfd6e2, 0x2a56b8, 0xbfc8d8, 0x2f9a58, 0xc8a02a, 0x3a70d2];
    const LV = 1.7, NL = 17, DP = 1.15;
    const bgDrums = [];
    const hash = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
    const addDrum = (x, lv, z, i) => { if (hash(x + z * 0.37, lv) < 0.14) return; bgDrums.push([x, lv * LV + 0.62, z, DCOL[Math.floor(hash(i, lv * 1.7) * DCOL.length)]]); };
    const beamGeos = [], postGeos = [];
    const addBeam = (len, x, lv, z, alongZ) => { beamGeos.push(boxG(alongZ ? 0.16 : len, 0.14, alongZ ? len : 0.16, x, lv * LV + 0.07, z)); };
    const addPost = (x, z) => { postGeos.push(boxG(0.2, NL * LV + 1.5, 0.2, x, (NL * LV + 1.5) / 2, z)); };
    // 뒤 벽(맨 안쪽)
    for (let lv = 0; lv < NL; lv++) { addBeam(30, 0, lv, -22, false); for (let i = 0, x = -14; x <= 14; x += DP, i++) addDrum(x, lv, -22, i); }
    for (let x = -13.8; x <= 14; x += 4.6) addPost(x, -22.4);
    // 양쪽 통로 랙(카메라 쪽에서 안쪽으로 소실)
    for (const sx of [-1, 1]) {
      for (const dx of [12.8, 14.3]) {
        for (let lv = 0; lv < NL; lv++) { addBeam(20, sx * dx, lv, -13, true); for (let i = 0, z = -3.5; z >= -22; z -= DP, i++) addDrum(sx * (dx + 0.0), lv, z, i + (dx > 13 ? 40 : 0) + (sx > 0 ? 80 : 0)); }
        for (let z = -3.5; z >= -22.5; z -= 4.6) addPost(sx * (dx - 0.62), z);
      }
      // 통로 가운데쪽 중간 랙(깊이감)
      for (let lv = 0; lv < 13; lv++) { addBeam(6.5, sx * 7.8, lv, -14, false); for (let i = 0, x = 4.8; x <= 10.8; x += DP, i++) addDrum(sx * x, lv, -14, i + 200 + (sx > 0 ? 30 : 0)); }
      addPost(sx * 4.5, -14.4); addPost(sx * 11.1, -14.4);
    }
    mergeMesh(beamGeos, beamMat, scene); mergeMesh(postGeos, postMat, scene);
    const bgMesh = new THREE.Mesh(buildBgDrumGeo(bgDrums), new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0.35, vertexColors: true }));
    bgMesh.frustumCulled = false; scene.add(bgMesh);
    // 크레인 노란 철골(좌우 기둥 + 가로 보)
    const pilGeos = [], pil2Geos = [];
    [-8.6, 8.6].forEach((px) => { pilGeos.push(boxG(0.6, 48, 0.6, px, 22, -2.4)); pil2Geos.push(boxG(0.3, 48, 0.3, px * 1.2, 22, -3.6)); });
    for (let i = 0; i < 5; i++) pil2Geos.push(boxG(17.4, 0.3, 0.3, 0, 4 + i * 9, -2.4));
    mergeMesh(pilGeos, shelfMat, scene).castShadow = true; mergeMesh(pil2Geos, shelfMat, scene);

    // ---- 구역 표지판(노란 판) · 카메라를 따라 오르는 간판/홀로 스크린/조명
    const zoneTex = (a, b) => canvasTex(160, 256, (x, w, h) => {
      x.fillStyle = '#e8b01a'; x.fillRect(0, 0, w, h); x.strokeStyle = '#222'; x.lineWidth = 8; x.strokeRect(6, 6, w - 12, h - 12);
      x.fillStyle = '#1a1a1a'; x.textAlign = 'center'; x.font = '900 84px sans-serif'; x.fillText(a, w / 2, 100); x.font = '900 34px sans-serif';
      x.fillText(b.slice(0, 2), w / 2, 160); x.fillText(b.slice(2), w / 2, 204);
    });
    const ZONES = [['A1', '자원비축'], ['A2', '국민생활'], ['A3', '산업안정']];
    const zoneMats = ZONES.map(([a, b]) => new THREE.MeshBasicMaterial({ map: zoneTex(a, b), color: 0xb0b0b0, toneMapped: false }));
    const zoneGeos = ZONES.map(() => []), zoneDummy = new THREE.Object3D(), zoneBase = new THREE.PlaneGeometry(1.5, 2.4);
    for (let k = 0; k < 4; k++) ZONES.forEach(([a, b], zi) => {
      const side = (zi + k) % 2 ? 1 : -1;
      zoneDummy.position.set(side * (zi === 1 ? 6.2 : 11.4), 3.2 + k * 8.5 + zi * 1.2, zi === 1 ? -6.5 : -3.4); zoneDummy.rotation.set(0, -side * 0.5, 0); zoneDummy.updateMatrix();
      zoneGeos[zi].push(zoneBase.clone().applyMatrix4(zoneDummy.matrix));
    });
    zoneGeos.forEach((gs, zi) => mergeMesh(gs, zoneMats[zi], scene)); zoneBase.dispose();
    const follow = new THREE.Group(); scene.add(follow);
    const holoMat = (draw, tint = 0xb8b8b8) => new THREE.MeshBasicMaterial({ map: canvasTex(700, 400, draw), color: tint, transparent: true, toneMapped: false, opacity: 0.92 });
    // 오른쪽 홀로 스크린: 슬로건 + 한반도 지도 + 국회 실루엣
    const holo = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 3.9), holoMat((x, w, h) => {
      const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(16,70,170,.55)'); g.addColorStop(1, 'rgba(8,30,90,.65)'); x.fillStyle = g; x.fillRect(0, 0, w, h);
      x.strokeStyle = 'rgba(70,200,255,.18)'; x.lineWidth = 1; for (let i = 0; i < w; i += 35) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, h); x.stroke(); } for (let j = 0; j < h; j += 35) { x.beginPath(); x.moveTo(0, j); x.lineTo(w, j); x.stroke(); }
      x.strokeStyle = '#46c8ff'; x.lineWidth = 4; x.strokeRect(4, 4, w - 8, h - 8);
      x.fillStyle = '#e1f2ff'; x.font = '900 50px sans-serif'; x.textAlign = 'left'; x.fillText('안정적 조달,', 46, 110); x.fillText('튼튼한 대한민국', 46, 176);
      // 한반도 지도(단순 다각형)
      const map = [[0, 0], [.5, -.2], [1.1, -.1], [1.4, .35], [1.3, .9], [1.7, 1.4], [1.6, 2.0], [1.2, 2.5], [.9, 3.2], [.3, 3.4], [-.2, 3.0], [-.5, 2.3], [-.4, 1.7], [-.8, 1.2], [-.6, .6], [-.3, .2]];
      x.save(); x.translate(520, 70); x.scale(52, 52); x.beginPath(); map.forEach(([px, py], i) => (i ? x.lineTo(px, py) : x.moveTo(px, py))); x.closePath(); x.fillStyle = 'rgba(70,170,255,.4)'; x.fill(); x.lineWidth = 0.06; x.strokeStyle = '#7fe0ff'; x.stroke(); x.restore();
      // 국회 돔 + 도시 스카이라인
      x.fillStyle = 'rgba(80,190,255,.75)'; x.fillRect(40, 345, 360, 8);
      x.beginPath(); x.arc(150, 330, 42, Math.PI, 0); x.fill(); x.fillRect(60, 330, 180, 16);
      for (let i = 0; i < 9; i++) x.fillRect(66 + i * 20, 316, 6, 16);
      const bars = [[290, 50], [316, 90], [340, 64], [366, 120], [392, 70], [418, 100], [444, 56]];
      bars.forEach(([bx, bh]) => x.fillRect(bx, 346 - bh, 18, bh));
      x.font = '700 24px sans-serif'; x.fillStyle = '#9fdcff'; x.fillText('Public Procurement Service', 46, 232);
    }));
    holo.position.set(7.3, 6.2, 0.5); holo.scale.setScalar(.68); holo.rotation.y = -0.4; follow.add(holo);
    // 왼쪽 '조달청' 대형 간판
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 4.0), holoMat((x, w, h) => {
      const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#1b2f5c'); g.addColorStop(1, '#0f1e40'); x.fillStyle = g; x.fillRect(0, 0, w, h);
      x.strokeStyle = '#6aa6e8'; x.lineWidth = 5; x.strokeRect(5, 5, w - 10, h - 10);
      x.save(); x.translate(135, 165); x.fillStyle = '#e8eaf0'; x.beginPath(); x.arc(0, 0, 82, 0, 7); x.fill();
      x.fillStyle = '#d2312e'; x.beginPath(); x.arc(0, 0, 66, Math.PI, 0); x.fill(); x.fillStyle = '#1f4fa8'; x.beginPath(); x.arc(0, 0, 66, 0, Math.PI); x.fill();
      x.fillStyle = '#d2312e'; x.beginPath(); x.arc(-33, 0, 33, 0, 7); x.fill(); x.fillStyle = '#1f4fa8'; x.beginPath(); x.arc(33, 0, 33, 0, 7); x.fill(); x.restore();
      x.fillStyle = '#e6eefc'; x.textAlign = 'left'; x.font = '900 104px sans-serif'; x.fillText('조달청', 250, 195); x.font = '700 32px sans-serif'; x.fillStyle = '#9fc4f0'; x.fillText('Public Procurement Service', 252, 250);
    }));
    sign.position.set(-6.8, 6.2, 0.5); sign.scale.setScalar(.62); sign.rotation.y = 0.36; follow.add(sign);
    // Suspended brushed-metal sign housings and cyan edge strips.
    const backGeos = [], cableGeos = [], cableBase = new THREE.CylinderGeometry(.025, .025, 2, 8), backDummy = new THREE.Object3D();
    for (const panel of [sign,holo]) {
      const bg = new THREE.BoxGeometry(panel===sign?8.8:7,4.15,.18);
      backDummy.position.copy(panel.position); backDummy.position.z -= .16; backDummy.rotation.copy(panel.rotation); backDummy.scale.copy(panel.scale); backDummy.updateMatrix();
      backGeos.push(bg.applyMatrix4(backDummy.matrix));
      for(const side of [-1,1]) cableGeos.push(cableBase.clone().translate(panel.position.x+side*2.4,panel.position.y+3,panel.position.z));
    }
    follow.add(mergeMesh(backGeos, std(0x13283d,{metalness:.75,roughness:.35}), scene)); follow.add(mergeMesh(cableGeos, std(0x8294a1), scene)); cableBase.dispose();
    const holo2 = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.7), holoMat((x, w, h) => {
      x.fillStyle = 'rgba(14,26,52,.9)'; x.fillRect(0, 0, w, h); x.strokeStyle = '#ffb62e'; x.lineWidth = 4; x.strokeRect(4, 4, w - 8, h - 8);
      x.fillStyle = '#ffe3a8'; x.textAlign = 'left'; x.font = '900 70px sans-serif'; x.fillText('2040', 50, 120); x.font = '800 54px sans-serif'; x.fillText('공공조달로', 50, 210); x.fillText('더 나은 내일', 50, 285);
    }));
    holo2.position.set(12.1, 6.6, -2.6); holo2.rotation.y = -0.75; follow.add(holo2);
    follow.add(mergeMesh([-11, -6.5, 6.5, 11].map((sx) => boxG(2.0, 0.08, 0.3, sx, 6.6, -3)), glow(0xfff2d8, 0.8), scene));
    const ceil = new THREE.Mesh(new THREE.BoxGeometry(40, 0.5, 0.8), shelfMat); ceil.position.set(0, 7.4, -3.2); follow.add(ceil);
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(80, 90), new THREE.MeshBasicMaterial({ map: windowTex(3, 0.4), color: 0x1c2436, toneMapped: false })); sky.position.set(0, 6, -30); follow.add(sky);

    // ---- 크레인(프레임: 카메라와 함께 오르는 '화면' 좌표) — 원본의 PIV/흔들림/던지기 좌표를 그대로 쓴다
    const frame = new THREE.Group(); scene.add(frame);
    const girder = new THREE.Mesh(new THREE.BoxGeometry(20, 0.34, 0.6), shelfMat); girder.position.set(0, YF(PIV.y) + 0.45, -0.3); frame.add(girder);
    const girderGlow = new THREE.Mesh(new THREE.BoxGeometry(19.6, 0.06, 0.06), glow(0x25e3ff, 0.9)); girderGlow.position.set(0, YF(PIV.y) + 0.24, 0.05); frame.add(girderGlow);
    const trolley = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.6, 0.9), new THREE.MeshStandardMaterial({ color: 0xb8801a, metalness: 0.5, roughness: 0.5 }));
    trolley.position.set(0, YF(PIV.y) + 0.1, 0); trolley.castShadow = true; frame.add(trolley);
    const ropeTop = YF(PIV.y) - 0.2;
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1, 8), std(0x2a2f3a)); frame.add(rope);
    const hangG = new THREE.Group(); frame.add(hangG);
    const claw = prop('claw', 1.3); claw.position.y = 0.46; hangG.add(claw);
    const CAP_TOP = 0.46 + 0.75 * 1.3;
    const aimGeo = new THREE.BufferGeometry(); const aimPos = new Float32Array(25 * 3); aimGeo.setAttribute('position', new THREE.BufferAttribute(aimPos, 3));
    const aim = new THREE.Points(aimGeo, new THREE.PointsMaterial({ color: 0x9ff4ff, size: 5, sizeAttenuation: false, toneMapped: false, transparent: true, opacity: 0.85 }));
    aim.frustumCulled = false; frame.add(aim);

    // ---- 드럼통 / 라벨
    const labelCache = {};
    const ICON = {
      blue: (x, cx, cy) => { x.beginPath(); x.moveTo(cx, cy - 34); x.bezierCurveTo(cx + 12, cy - 12, cx + 28, cy + 2, cx + 28, cy + 14); x.arc(cx, cy + 14, 28, 0, Math.PI); x.bezierCurveTo(cx - 28, cy + 2, cx - 12, cy - 12, cx, cy - 34); x.fill(); },
      red: (x, cx, cy) => { x.fillRect(cx - 9, cy - 30, 18, 60); x.fillRect(cx - 30, cy - 9, 60, 18); },
      green: (x, cx, cy) => { x.beginPath(); x.moveTo(cx - 28, cy + 28); x.bezierCurveTo(cx - 34, cy - 20, cx + 4, cy - 38, cx + 30, cy - 32); x.bezierCurveTo(cx + 34, cy + 4, cx + 6, cy + 30, cx - 28, cy + 28); x.fill(); x.strokeStyle = 'rgba(0,0,0,.35)'; x.lineWidth = 4; x.beginPath(); x.moveTo(cx - 28, cy + 28); x.lineTo(cx + 10, cy - 12); x.stroke(); },
      yellow: (x, cx, cy) => { for (let i = 0; i < 8; i++) { x.save(); x.translate(cx, cy); x.rotate(i * Math.PI / 4); x.fillRect(-7, -34, 14, 16); x.restore(); } x.beginPath(); x.arc(cx, cy, 25, 0, 7); x.fill(); x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.arc(cx, cy, 10, 0, 7); x.fill(); x.globalCompositeOperation = 'source-over'; },
    };
    const labelTex = (name, colr) => labelCache[name] || (labelCache[name] = canvasTex(448, 256, (x, w, h) => {
      x.fillStyle='#f5f9fb';x.fillRect(0,0,w,h);
      x.fillStyle={blue:'#2565a3',red:'#ad4049',green:'#237957',yellow:'#906d13'}[colr];x.fillRect(0,0,w,22);
      x.fillStyle='#14263c';x.textAlign='center';x.textBaseline='middle';
      const words=name==='요소수 원료'?['요소수','원료']:[name];
      x.font=`900 ${words.length>1?74:90}px sans-serif`;
      words.forEach((word,i)=>x.fillText(word,w/2,h/2+(i-(words.length-1)/2)*80,w-24));

    }));
    const RCOL = { blue: 0x4a7ee0, red: 0xd04a4a, green: 0x3fb06a, yellow: 0xe0b030 };
    const ringGeo = new THREE.TorusGeometry(0.5, 0.032, 8, 36), lidGeo2 = new THREE.CircleGeometry(0.45, 32);
    const lidTex = canvasTex(128, 128, (x, w, h) => { x.fillStyle = '#c9d2de'; x.fillRect(0, 0, w, h); x.strokeStyle = '#6b7788'; x.lineWidth = 3; for (const r of [56, 40, 24]) { x.beginPath(); x.arc(64, 64, r, 0, 7); x.stroke(); } x.fillStyle = '#e8edf5'; x.beginPath(); x.arc(86, 50, 9, 0, 7); x.fill(); x.stroke(); });
    const lidMat = new THREE.MeshStandardMaterial({ map: lidTex, roughness: 0.4, metalness: 0.5 });
    const ringMats = {}, labelMats = {}; const labelGeo = new THREE.CylinderGeometry(0.54, 0.54, 0.65, 28, 1, true, -0.8, 1.6);
    function mkDrum(m) {
      const colr = MATS[m][1];
      const g = new THREE.Group(); const d = prop('drum_' + colr, 1); d.scale.set(DSX, DSY, DSX); d.position.y = -DH / U / 2; g.add(d);
      const lb = new THREE.Mesh(labelGeo, labelMats[m] || (labelMats[m] = new THREE.MeshBasicMaterial({ map: labelTex(MATS[m][0], colr), transparent: true, toneMapped: false, color: 0xdddddd })));
      lb.position.y = -0.05; g.add(lb);
      const tag = new THREE.Sprite(new THREE.SpriteMaterial({map:canvasTex(512,128,(x,w,h)=>{
        x.clearRect(0,0,w,h);x.fillStyle='#fff0c9';x.shadowColor='#07101e';x.shadowBlur=6;x.shadowOffsetY=3;x.font='400 70px NameLabel,GameLabel,sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText(MATS[m][0],w/2,h/2,w-24);
      }),toneMapped:false,depthTest:false,depthWrite:false}));tag.renderOrder=15;tag.scale.set(3.1,0.775,1);tag.position.set(0,-0.83,0.8);g.add(tag);
      const rm = ringMats[colr] || (ringMats[colr] = new THREE.MeshStandardMaterial({ color: RCOL[colr], roughness: 0.35, metalness: 0.6 }));
      const top = new THREE.Mesh(ringGeo, rm); top.rotation.x = Math.PI / 2; top.position.y = 0.455; g.add(top);
      const bot = new THREE.Mesh(ringGeo, rm); bot.rotation.x = Math.PI / 2; bot.position.y = -0.49; bot.scale.set(1.02, 1.02, 1); g.add(bot);
      const lid = new THREE.Mesh(lidGeo2, lidMat); lid.rotation.x = -Math.PI / 2; lid.position.y = 0.468; g.add(lid);
      g.traverse((o) => { if (o.isMesh) { o.castShadow = true; } });
      return g;
    }
    const stackGrp = new THREE.Group(); scene.add(stackGrp);
    const clockGrp = new THREE.Group(); scene.add(clockGrp);
    const clockTex = canvasTex(128, 160, (x, w, h) => {
      x.fillStyle = 'rgba(255,226,120,.28)'; x.beginPath(); x.arc(64, 62, 58, 0, 7); x.fill();
      x.fillStyle = '#0a2a52'; x.beginPath(); x.arc(64, 62, 40, 0, 7); x.fill(); x.strokeStyle = '#ffd96a'; x.lineWidth = 6; x.stroke();
      x.strokeStyle = '#fff'; x.lineWidth = 5; x.lineCap = 'round'; x.beginPath(); x.moveTo(64, 62); x.lineTo(64, 38); x.moveTo(64, 62); x.lineTo(82, 70); x.stroke();
      x.fillStyle = '#ffe27a'; x.font = '900 24px sans-serif'; x.textAlign = 'center'; x.fillText(`+${P.bonus}초`, 64, 148);
    });

    // ---- 게임 상태 (원본과 동일 변수)
    let stack = [], proj = null, junk = [], clocks = [], lives = P.lives, t = 0, mat = 0, cam = 0, nextDrum = 0, clockT = 2.5, over = false, hangDrum = null, finT = 0;
    const topY = () => GROUND - stack.length * STEP;
    const topX = () => (stack.length ? stack[stack.length - 1].x : W / 2);
    const amp = () => Math.min(1.05, 0.62 + stack.length * 0.03);
    const omega = () => 1.5 + stack.length * 0.07;
    const swing = () => { const th = amp() * Math.sin(t * omega()); return { th, thd: amp() * omega() * Math.cos(t * omega()) }; };
    const hang = () => { const { th } = swing(); return { x: PIV.x + L * Math.sin(th), y: PIV.y + L * Math.cos(th) }; };
    const launchV = () => { const { th, thd } = swing(); return { vx: L * thd * Math.cos(th) * 0.7, vy: -L * thd * Math.sin(th) * 0.3 }; };
    const skill = () => Math.max(0, Math.min(1, stack.length / P.goal));

    let hudStock = '', hudLives = '';
    function refreshHud() {
      const a = `${stack.length} / ${P.goal}`, b = '❤'.repeat(Math.max(0, lives)) || '–';
      if (a !== hudStock) { hudStock = a; setStat('h-stock', a); }
      if (b !== hudLives) { hudLives = b; setStat('h-lives', b); }
    }
    function fin(win, msg) {
      if (over) return; over = true;
      finT = setTimeout(() => endGame(win, msg), 600);
    }
    function lose(why) {
      lives -= 1; toast(`${why} 기회 −1 (남은 ❤ ${Math.max(0, lives)})`, 'bad'); say('d', '앗! 아래 드럼통 위에 걸치게 던져야 해요.'); refreshHud();
      if (lives <= 0) fin(stack.length >= P.goal, `기회를 모두 썼어요 · ${stack.length}개 비축`);
    }
    function release() {
      if (over || !isRunning() || proj || nextDrum > 0 || !hangDrum) return;
      const h = hang();
      proj = { x: h.x, y: h.y + 4, py: h.y + 4, ...launchV(), mat, rot: 0, mesh: hangDrum };
      hangDrum.rotation.z = 0; frame.add(hangDrum); hangDrum = null; // 매달린 드럼통이 그대로 날아간다
    }
    function land() {
      const dx = proj.x - topX();
      const ok = stack.length === 0 ? Math.abs(proj.x - W / 2) < 230 : Math.abs(dx) <= tolPx;
      if (ok) {
        const perfect = stack.length > 0 && Math.abs(dx) < 8;
        const sx = perfect ? topX() : proj.x;
        stack.push({ x: sx, mat: proj.mat });
        const m = proj.mesh; frame.remove(m); m.rotation.set(0, 0, 0); m.position.set(X(sx), ((stack.length - 1) * STEP + DH / 2) / U, 0); stackGrp.add(m);
        addScore(100); mission(0, true);
        if (perfect) { setTimeLeft(getTimeLeft() + 1); addScore(50); toast('완벽! +1초', 'good'); say('n', '완벽한 정렬이에요! 시간 +1초!'); }
        if (stack.length === P.goal) { toast(`만점 기준 ${P.goal}개 달성! 더 쌓아 보세요`, 'good'); say('n', `${P.goal}개 달성! 시간이 남았다면 더 쌓아 보세요.`); }
        if (stack.length >= P.goal) mission(2, true);
        refreshHud();
      } else {
        junk.push({ ...proj, vx: proj.vx + (dx > 0 ? 120 : -120), spin: dx > 0 ? 3 : -3 });
        lose('빗나갔어요!');
      }
      proj = null; mat = (mat + 1) % MATS.length; nextDrum = 0.35;
    }

    let lastCamY = NaN;
    function sync() {
      const camY = cam / U;
      if (camY !== lastCamY) { // 카메라 높이가 바뀔 때만 갱신
        lastCamY = camY;
        frame.position.y = camY; follow.position.y = camY + 3.2;
        camera.position.set(0, 3.3 + camY, 14.5); camera.lookAt(0, 3.7 + camY, 0);
        key.position.set(2, 14 + camY, 10); keyT.position.set(0, 2 + camY, 0); keyT.updateMatrixWorld();
      }
      // 흔들리는 크레인
      const h = hang(), { th } = swing();
      hangG.position.set(X(h.x), YF(h.y + 4), 0); hangG.rotation.z = th * 0.4; // 원본: 드럼통 회전 = −th·0.4 (화면 시계방향 +) → 3D(반시계 +)로 부호 반전
      hangG.visible = !proj;
      rope.visible = !proj;
      if (!proj) {
        const cx = hangG.position.x - Math.sin(hangG.rotation.z) * CAP_TOP, cy = hangG.position.y + Math.cos(hangG.rotation.z) * CAP_TOP;
        const dx = cx - 0, dy = cy - ropeTop, len = Math.hypot(dx, dy);
        rope.scale.y = len; rope.position.set(dx / 2, ropeTop + dy / 2, 0); rope.rotation.z = Math.atan2(dx, -dy);
        // 조준 점선: 지금 놓으면 가는 방향 (원본과 같은 24스텝 · 0.04s)
        let px = h.x, py = h.y, { vx, vy } = launchV(); let n = 0;
        aimPos[n++] = X(px); aimPos[n++] = YF(py + 4); aimPos[n++] = 0.2;
        for (let i = 0; i < 24; i++) { vy += G * 0.04; px += vx * 0.04; py += vy * 0.04; aimPos[n++] = X(px); aimPos[n++] = YF(py); aimPos[n++] = 0.2; }
        aimGeo.attributes.position.needsUpdate = true;
      }
      aim.visible = !proj;
      if (!proj && !hangDrum && nextDrum <= 0 && !over) { hangDrum = mkDrum(mat); hangG.add(hangDrum); }
      if (proj) { proj.mesh.position.set(X(proj.x), YF(proj.y), 0); proj.mesh.rotation.z = -proj.rot; }
      for (const j of junk) { j.mesh.position.set(X(j.x), YF(j.y), 0); j.mesh.rotation.z = -j.rot; }
      // 보너스 시계
      for (const k of clocks) { k.sp.position.set(X(k.x), YF(k.y) + Math.sin(t * 4 + k.x) * 4 / U, 0.2); k.sp.visible = true; }
    }

    return {
      start() { toast('드럼통을 던져 쌓아요!', 'good'); refreshHud(); },
      hud() { refreshHud(); },
      click() { release(); },
      key(code, down) { if (down && code === 'Space') release(); },
      timeout() { fin(stack.length >= P.goal, `시간 종료 · ${stack.length}개 비축`); },
      idle() { sync(); },
      update(dt) {
        t += dt; nextDrum = Math.max(0, nextDrum - dt);
        const tLeft = getTimeLeft();
        const targetCam = Math.max(0, stack.length * STEP - 190);
        cam += (targetCam - cam) * Math.min(1, dt * 4);
        clockT -= dt;
        if (clockT <= 0 && clocks.length < 2) {
          clockT = 2.5 + Math.random() * 1.5;
          // 보너스는 탑 가운데 근처에 우선 나오고, 아주 가끔(20%)만 멀리 나온다
          const far = Math.random() < 0.2;
          const cx = far ? 150 + Math.random() * (W - 300) : W / 2 + (Math.random() * 220 - 110);
          const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: clockTex, transparent: true, toneMapped: false })); sp.scale.set(1.25, 1.25 * 160 / 128, 1);
          clockGrp.add(sp);
          clocks.push({ x: cx, y: topY() - (far ? 150 + Math.random() * 110 : 120 + Math.random() * 70), life: 8, sp });
        }
        for (const k of clocks) k.life -= dt;
        for (const k of clocks) if (k.life <= 0) clockGrp.remove(k.sp);
        clocks = clocks.filter((k) => k.life > 0);
        if (proj) {
          proj.py = proj.y;
          proj.vy += G * dt; proj.x += proj.vx * dt; proj.y += proj.vy * dt; proj.rot += proj.vx * dt * 0.004;
          for (let i = clocks.length - 1; i >= 0; i--) {
            const k = clocks[i];
            if (Math.hypot(proj.x - k.x, proj.y - (k.y + cam)) < 56) { clockGrp.remove(k.sp); clocks.splice(i, 1); setTimeLeft(getTimeLeft() + P.bonus); addScore(30); toast(`⏱ +${P.bonus}초!`, 'good'); mission(1, true); }
          }
          if (proj.x < -60 || proj.x > W + 60) { junk.push(proj); proj = null; lose('밖으로 날아갔어요!'); mat = (mat + 1) % MATS.length; nextDrum = 0.35; }
          else if (proj.vy > 0 && proj.py + DH / 2 - cam < topY() + 6 && proj.y + DH / 2 - cam >= topY() + 6) land();
          else if (proj.y - cam > GROUND + 40) { junk.push(proj); proj = null; lose('빗나갔어요!'); mat = (mat + 1) % MATS.length; nextDrum = 0.35; }
        }
        for (const j of junk) { j.vy += G * dt; j.x += j.vx * dt; j.y += j.vy * dt; j.rot += (j.spin ?? 2) * dt; }
        for (const j of junk) if (!(j.y < GROUND + cam + 200)) frame.remove(j.mesh);
        junk = junk.filter((j) => j.y < GROUND + cam + 200);
        warn.intensity = tLeft < 10 ? 14 * (0.12 + 0.1 * Math.sin(t * 8)) / 0.22 : 0;
        sync();
      },
      dispose() { clearTimeout(finT); },
    };
  },
};
