import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { interiorMaterials, softBox } from './interior-kit.js';
import { mergeStatic } from './staticmerge.js';

// 로비 중앙 키오스크를 홀로그램 지도 테이블로 감싼다.
// 기존 카운터 충돌체(COL_KIOSK_COUNTER, 지름 3.56 m)와 키오스크 화면 4개의 클릭 · 내용은 그대로 둔다.
const R = 1.82; // 지도 원판 반지름
const PROJ = 1.52; // 가운데 투사기 윗면
const TOP = 1.23; // 기존 카운터와 화면 받침(최고 1.20 m)을 덮는 높이
const LON0 = 128.4, LAT0 = 35.9, K = 0.5; // 대전(본청)이 가운데 투사기에 가리지 않게 중심을 동쪽으로 // 경위도 → 테이블 좌표

// 남한 본토 해안선을 단순화한 점(경도, 위도)
const MAINLAND = [
  [126.1, 37.75], [126.7, 37.95], [127.1, 38.3], [127.6, 38.33], [128.1, 38.3], [128.36, 38.6], [128.6, 38.2],
  [129.0, 37.65], [129.4, 37.05], [129.45, 36.4], [129.6, 35.95], [129.4, 35.45], [129.0, 35.05], [128.6, 34.85],
  [128.0, 34.8], [127.6, 34.7], [127.3, 34.45], [126.8, 34.35], [126.4, 34.35], [126.25, 34.6], [126.35, 35.0],
  [126.45, 35.5], [126.75, 35.95], [126.55, 36.3], [126.35, 36.6], [126.15, 36.85], [126.6, 37.05], [126.8, 37.2],
  [126.55, 37.45],
];
const HQ = { name: '조달청 본청', lon: 127.38, lat: 36.35 }; // 정부대전청사
const CITIES = [
  { name: '서울', lon: 126.98, lat: 37.57, size: 6 }, { name: '인천', lon: 126.7, lat: 37.46, size: 3 },
  { name: '세종', lon: 127.29, lat: 36.48, size: 2 }, { name: '청주', lon: 127.49, lat: 36.64, size: 2 },
  { name: '강릉', lon: 128.9, lat: 37.75, size: 2 }, { name: '전주', lon: 127.15, lat: 35.82, size: 2 },
  { name: '대구', lon: 128.6, lat: 35.87, size: 4 }, { name: '광주', lon: 126.85, lat: 35.16, size: 3 },
  { name: '울산', lon: 129.31, lat: 35.54, size: 3 }, { name: '부산', lon: 129.07, lat: 35.18, size: 5 },
  { name: '제주', lon: 126.53, lat: 33.5, size: 2 },
];
const ARC_TO = ['서울', '인천', '강릉', '대구', '광주', '울산', '부산', '제주'];

// 북쪽이 AI 조달 관제실(-z) 방향을 보도록 눕힌다.
const toTable = (lon, lat) => new THREE.Vector2((lon - LON0) * Math.cos(THREE.MathUtils.degToRad(lat)) * K, -(lat - LAT0) * K);

export function setupLobbyHoloTable(hall, scene) {
  const root = new THREE.Group(); root.name = 'FUTURE_LOBBY_HOLO_TABLE'; scene.add(root);
  const M = interiorMaterials();
  const steel = new THREE.MeshPhysicalMaterial({ color: 0xd3d7da, metalness: 0.88, roughness: 0.22, clearcoat: 0.4 });
  const satin = new THREE.MeshStandardMaterial({ color: 0x9aa3a8, metalness: 0.9, roughness: 0.34 });
  const cyanLine = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x7ff2ff).multiplyScalar(1.2), toneMapped: false });
  const add = (geo, mat, y = 0) => { const m = new THREE.Mesh(geo, mat); m.position.y = y; m.castShadow = m.receiveShadow = true; root.add(m); return m; };

  // 받침: 아래가 살짝 좁은 금속 원통 + 위 테두리 + 테두리 아래 간접광
  add(new THREE.CylinderGeometry(R + 0.12, R + 0.02, TOP - 0.06, 96), steel, (TOP - 0.06) / 2);
  add(new THREE.CylinderGeometry(R + 0.2, R + 0.2, 0.06, 96), satin, TOP - 0.03);
  add(new THREE.TorusGeometry(R + 0.2, 0.03, 10, 128), steel, TOP).rotation.x = Math.PI / 2;
  add(new THREE.TorusGeometry(R + 0.17, 0.012, 6, 128), cyanLine, TOP - 0.075).rotation.x = Math.PI / 2;
  add(new THREE.TorusGeometry(R + 0.04, 0.01, 6, 128), cyanLine, 0.03).rotation.x = Math.PI / 2;

  // 지도 원판(캔버스): 남한 지도 · 격자 · 도시 · 본청
  const mapTex = drawMap();
  const disc = new THREE.Mesh(new THREE.CircleGeometry(R, 128), new THREE.MeshBasicMaterial({ map: mapTex, toneMapped: false }));
  disc.rotation.x = -Math.PI / 2; disc.position.y = TOP + 0.004; root.add(disc);

  // 도시마다 작은 유리 빌딩 모형
  const towers = [];
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const c of [...CITIES, { ...HQ, size: 4 }]) {
    const p = toTable(c.lon, c.lat);
    for (let i = 0; i < c.size; i++) {
      const w = 0.035 + rnd() * 0.03, h = 0.05 + rnd() * (c.size > 3 ? 0.2 : 0.11);
      const g = new THREE.BoxGeometry(w, h, w * (0.8 + rnd() * 0.5));
      g.translate(p.x + (rnd() - 0.5) * 0.14, TOP + h / 2 + 0.006, p.y + (rnd() - 0.5) * 0.14);
      towers.push(g);
    }
  }
  const hq = toTable(HQ.lon, HQ.lat);
  const spire = new THREE.CylinderGeometry(0.03, 0.05, 0.32, 16); spire.translate(hq.x, TOP + 0.165, hq.y); towers.push(spire);
  const towerMat = new THREE.MeshStandardMaterial({ color: 0xbff8ff, emissive: 0x4fd8f0, emissiveIntensity: 0.55, transparent: true, opacity: 0.72, roughness: 0.15, metalness: 0.2 });
  const towerMesh = new THREE.Mesh(mergeGeometries(towers), towerMat); towerMesh.renderOrder = 2; root.add(towerMesh);

  // 본청에서 각 도시로 뻗는 빛 줄기와 그 위를 흐르는 점
  const arcMat = new THREE.MeshBasicMaterial({ color: 0x8ff6ff, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const pulseMat = new THREE.MeshBasicMaterial({ color: 0xe9ffff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const pulses = [], tubes = [];
  const from = new THREE.Vector3(hq.x, TOP + 0.33, hq.y);
  ARC_TO.forEach((name, i) => {
    const c = CITIES.find((x) => x.name === name); const p = toTable(c.lon, c.lat);
    const to = new THREE.Vector3(p.x, TOP + 0.02, p.y);
    const mid = from.clone().lerp(to, 0.5); mid.y = TOP + 0.38 + from.distanceTo(to) * 0.35;
    const curve = new THREE.QuadraticBezierCurve3(from, mid, to);
    tubes.push(new THREE.TubeGeometry(curve, 32, 0.0055, 5, false));
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.02, 10, 8), pulseMat); dot.renderOrder = 4; root.add(dot);
    pulses.push({ curve, dot, t: i / ARC_TO.length });
  });
  // 호 11개는 한 번에 그린다(같은 재질 · 움직이지 않음)
  const arcs = new THREE.Mesh(mergeGeometries(tubes), arcMat); arcs.renderOrder = 3; root.add(arcs);
  // 본청 위 표지 고리
  const beacon = new THREE.Mesh(new THREE.RingGeometry(0.09, 0.115, 48), pulseMat.clone());
  beacon.rotation.x = -Math.PI / 2; beacon.position.set(hq.x, TOP + 0.012, hq.y); root.add(beacon);

  // 나르미 홀로그램: 지도 위로 올리고, 지도에서 올라오는 빛기둥으로 받친다
  const mascot = hall.getObjectByName('HOLO_MASCOT');
  if (mascot) mascot.position.y += 0.5;
  for (const n of ['HOLO_MASCOT_BEAM', 'HOLO_MASCOT_EMITTER']) { const o = hall.getObjectByName(n); if (o) o.visible = false; }
  // 가운데 기둥(기존 마스코트 투사대, 지름 0.6 m · 높이 1.41 m)을 투사기로 감싼다
  add(new THREE.CylinderGeometry(0.36, 0.4, PROJ - TOP, 64), steel, (TOP + PROJ) / 2);
  add(new THREE.CylinderGeometry(0.3, 0.36, 0.04, 64), M.dark, PROJ + 0.02);
  add(new THREE.TorusGeometry(0.33, 0.012, 6, 96), cyanLine, PROJ + 0.045).rotation.x = Math.PI / 2;
  add(new THREE.TorusGeometry(0.4, 0.01, 6, 96), cyanLine, TOP + 0.02).rotation.x = Math.PI / 2;
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.22, 0.62, 48, 1, true), new THREE.MeshBasicMaterial({ map: beamFade(), color: 0x8ff6ff, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
  cone.position.y = PROJ + 0.36; cone.renderOrder = 3; root.add(cone);

  mountKioskConsoles(hall, root, steel, M);
  // 움직이는 점 · 표지 고리 · 빛기둥만 빼고 재질별로 합친다(draw call 37 → 약 10)
  mergeStatic(root, { skip: [beacon, cone, ...pulses.map((p) => p.dot)] });
  root.traverse((o) => { o.raycast = () => {}; });

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let time = 0;
  return { update(dt) {
    if (reduced) return;
    time += dt;
    for (const p of pulses) { p.t = (p.t + dt * 0.28) % 1; p.dot.position.copy(p.curve.getPoint(p.t)); }
    const s = 1 + ((time * 0.6) % 1) * 1.6; beacon.scale.set(s, s, s); beacon.material.opacity = 0.9 * (1 - ((time * 0.6) % 1));
    cone.material.opacity = 0.28 + Math.sin(time * 1.7) * 0.05;
  } };
}

// 떠 있던 키오스크 화면 4개를 테이블 테두리에 비스듬히 세운 조작대로 옮긴다(클릭 · 내용 유지).
function mountKioskConsoles(hall, root, steel, M) {
  const tilt = 0.6, scale = 0.72;
  for (const [side, dir] of [['N', [0, -1]], ['E', [1, 0]], ['S', [0, 1]], ['W', [-1, 0]]]) {
    const mesh = hall.getObjectByName(`SCREEN_KIOSK_${side}`); if (!mesh) continue;
    const w = (mesh.userData.width_m ?? 1.1) * scale, h = (mesh.userData.height_m ?? 0.66) * scale;
    const out = new THREE.Vector3(dir[0], 0, dir[1]);
    const yaw = Math.atan2(out.x, out.z);
    const quat = new THREE.Quaternion().setFromEuler(new THREE.Euler(-tilt, yaw, 0, 'YXZ'));
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(quat), normal = new THREE.Vector3(0, 0, 1).applyQuaternion(quat);
    const bottom = out.clone().multiplyScalar(R + 0.1).setY(TOP + 0.05);
    const center = bottom.clone().addScaledVector(up, h / 2 + 0.03);
    // 화면 뒤 금속 틀과 받침
    const frame = softBox(root, [w + 0.1, h + 0.1, 0.06], [0, 0, 0], steel, 0.03);
    frame.position.copy(center).addScaledVector(normal, -0.035); frame.quaternion.copy(quat);
    const lip = softBox(root, [w + 0.1, 0.05, 0.12], [0, 0, 0], M.dark, 0.02);
    lip.position.copy(bottom).addScaledVector(normal, 0.02); lip.quaternion.copy(quat);
    // 화면 본체 이동
    for (const child of mesh.children) child.visible = false; // 예전 빛 부채꼴 · 테두리 판
    mesh.scale.setScalar(scale);
    mesh.parent.updateWorldMatrix(true, false);
    mesh.position.copy(mesh.parent.worldToLocal(center.clone().addScaledVector(normal, 0.004)));
    mesh.quaternion.copy(mesh.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(quat));
    for (const n of [`HOLO_FX_KIOSK_${side}`]) { const o = hall.getObjectByName(n); if (o) o.visible = false; }
  }
  hall.traverse((o) => {
    if (o.name !== 'HOLO_EMITTER') return;
    const p = o.getWorldPosition(new THREE.Vector3());
    if (Math.hypot(p.x, p.z) < 1.6) o.visible = false;
  });
}

function drawMap() {
  const N = 2048, c = document.createElement('canvas'); c.width = c.height = N;
  const g = c.getContext('2d');
  const px = (v) => ({ x: (v.x / R + 1) / 2 * N, y: (v.y / R + 1) / 2 * N });
  const bg = g.createRadialGradient(N / 2, N / 2, N * 0.05, N / 2, N / 2, N / 2);
  bg.addColorStop(0, '#103a5a'); bg.addColorStop(0.75, '#0a2740'); bg.addColorStop(1, '#061727');
  g.fillStyle = bg; g.fillRect(0, 0, N, N);
  // 격자와 동심원
  g.strokeStyle = 'rgba(120,230,255,0.10)'; g.lineWidth = 2;
  for (let i = 0; i <= N; i += 96) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, N); g.moveTo(0, i); g.lineTo(N, i); g.stroke(); }
  g.strokeStyle = 'rgba(120,230,255,0.22)';
  for (const r of [0.3, 0.6, 0.9]) { g.beginPath(); g.arc(N / 2, N / 2, r * N / 2, 0, Math.PI * 2); g.stroke(); }
  g.lineWidth = 10; g.strokeStyle = 'rgba(160,245,255,0.55)'; g.beginPath(); g.arc(N / 2, N / 2, N / 2 - 10, 0, Math.PI * 2); g.stroke();
  // 남한 본토 · 제주 · 울릉도 · 독도
  const land = (draw) => {
    g.save(); g.shadowColor = 'rgba(110,240,255,0.95)'; g.shadowBlur = 36;
    g.fillStyle = 'rgba(64,196,228,0.42)'; g.strokeStyle = '#9ff6ff'; g.lineWidth = 6; g.lineJoin = 'round';
    g.beginPath(); draw(); g.fill(); g.stroke(); g.restore();
  };
  land(() => MAINLAND.forEach(([lon, lat], i) => { const p = px(toTable(lon, lat)); i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y); }));
  const jeju = px(toTable(126.55, 33.38));
  const ppm = N / (2 * R); // 캔버스 픽셀 / m
  land(() => g.ellipse(jeju.x, jeju.y, 0.27 * 0.84 * K * ppm, 0.12 * K * ppm, 0, 0, Math.PI * 2));
  for (const [lon, lat, r] of [[130.87, 37.5, 12], [131.87, 37.24, 7]]) { const p = px(toTable(lon, lat)); land(() => g.arc(p.x, p.y, r, 0, Math.PI * 2)); }
  // 내륙 점무늬
  g.fillStyle = 'rgba(200,255,255,0.28)';
  for (let y = 0; y < N; y += 22) for (let x = 0; x < N; x += 22) {
    if (inside(MAINLAND, x, y, px)) g.fillRect(x, y, 4, 4);
  }
  // 도시 이름과 점
  g.textAlign = 'center'; g.textBaseline = 'top';
  for (const ct of CITIES) {
    const p = px(toTable(ct.lon, ct.lat));
    g.fillStyle = '#e8ffff'; g.beginPath(); g.arc(p.x, p.y, 9, 0, Math.PI * 2); g.fill();
    g.font = '600 46px Pretendard, sans-serif'; g.fillStyle = 'rgba(225,252,255,0.95)'; g.fillText(ct.name, p.x, p.y + 26);
  }
  const h = px(toTable(HQ.lon, HQ.lat));
  g.save(); g.shadowColor = '#ffd98c'; g.shadowBlur = 30; g.fillStyle = '#ffe3a3'; g.beginPath(); g.arc(h.x, h.y, 16, 0, Math.PI * 2); g.fill(); g.restore();
  g.font = '700 54px Pretendard, sans-serif'; g.fillStyle = '#ffe9b8'; g.textAlign = 'left'; g.fillText(HQ.name, h.x + 34, h.y - 26);
  // 테두리 문구
  g.textAlign = 'center'; g.font = '600 40px Pretendard, sans-serif'; g.fillStyle = 'rgba(170,245,255,0.8)';
  g.fillText('2040 국가 조달 관제 · 실시간 공급망', N / 2, N * 0.9);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

function inside(poly, x, y, px) {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = px(toTable(...poly[i])), b = px(toTable(...poly[j]));
    if ((a.y > y) !== (b.y > y) && x < (b.x - a.x) * (y - a.y) / (b.y - a.y) + a.x) hit = !hit;
  }
  return hit;
}

function beamFade() {
  const c = document.createElement('canvas'); c.width = 4; c.height = 128;
  const g = c.getContext('2d'), grad = g.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, 'rgba(255,255,255,0)'); grad.addColorStop(0.6, 'rgba(255,255,255,0.5)'); grad.addColorStop(1, 'rgba(255,255,255,1)');
  g.fillStyle = grad; g.fillRect(0, 0, 4, 128);
  return new THREE.CanvasTexture(c);
}
