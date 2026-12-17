// 창고 입고 · 출고 도크: 문이 열리면 밖에 미래 도시가 보이고, 수송선이 내려앉아 드론이 상자를 나른다.
// 왼쪽(입고)은 수송선 → 창고, 오른쪽(출고)은 창고 → 수송선. 모든 움직임은 시계(40초 주기)만으로 정해져서 화면(입고 · 출고 작업 화면)과 늘 맞는다.
import * as THREE from 'three';
import { buildDockDistrict, airTrafficGeometry } from './dock-district.js';

import { attachFreightDrone, spinFreightDrone } from './freight-drone.js';
import { createCargoAirship, animateCargoAirship } from './cargo-airship.js';
import { WORKSHOP_EXTENSION } from './workshop-plan.js';

export const DOCK_PERIOD = 40;
const IN_X = -8, OUT_X = 8; // 입고 · 출고 칸의 가운데 x (도크 문 폭 ±10.45 m)
const SHIP_Z = 19.5, SHIP_Y = 2.7, PAD_Z = 10.7;
const CYAN = '#3fe6ff', AMBER = '#ffb547', GREEN = '#4dffa6';
const FONT = '"Pretendard","Malgun Gothic","Apple SD Gothic Neo","Noto Sans KR",sans-serif';
// 시간표(초): 문 열림 · 수송선 도착 · 하역문 · 상자 4개 · 하역문 닫힘 · 출항 · 문 닫힘
const T_DOOR_OPEN = 3, T_DOOR_CLOSE = 35, T_ARRIVE = 3, T_ARRIVED = 9, T_RAMP_OPEN = 9, T_CRATE0 = 10.5, CRATE_GAP = 4.2, CRATE_DUR = 5.2, N_CRATE = 4, T_RAMP_CLOSE = 28.5, T_LEAVE = 31, T_LEFT = 37;

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (v) => { v = clamp(v); return v * v * (3 - 2 * v); };
const easeOut = (v) => 1 - Math.pow(1 - clamp(v), 3);
const easeIn = (v) => Math.pow(clamp(v), 3);
const lerp = (a, b, k) => a + (b - a) * k;

// 시험용: window.__dockT에 숫자(초)를 넣으면 그 시각에 멈춘다
export function dockClock() {
  if (typeof window !== 'undefined' && typeof window.__dockT === 'number') return window.__dockT;
  return (performance.now() / 1000) % DOCK_PERIOD;
}

export const DOCK_CARGO = {
  in: ['공기질 센서 40세트', '방역 마스크 300박스', '비상 식량 120상자', '원자재 드럼 20개'],
  out: ['세종시 ○○센터 · 센서 40', '보건소 · 마스크 300', '소방본부 · 식량 120', '시청 · 드론 10대'],
};

// 지금 어느 단계인가: step 0..3, 처리한 상자 수, 진행률(0..1)
export function dockState(kind, t = dockClock()) {
  let step = 0;
  if (kind === 'in') step = t < T_ARRIVED ? 0 : t < T_CRATE0 ? 1 : t < T_RAMP_CLOSE ? 2 : 3;
  else step = t < T_ARRIVED ? 0 : t < T_CRATE0 ? 1 : t < T_RAMP_CLOSE ? 2 : 3;
  let done = 0;
  for (let i = 0; i < N_CRATE; i++) if (t >= T_CRATE0 + CRATE_GAP * i + CRATE_DUR * 0.9) done++;
  const cur = Math.min(N_CRATE - 1, done);
  return { step, done, cur, progress: clamp((t - T_CRATE0) / (CRATE_GAP * (N_CRATE - 1) + CRATE_DUR)), open: doorAmount(t) };
}

function doorAmount(t) {
  if (t < T_DOOR_OPEN) return smooth(t / T_DOOR_OPEN);
  if (t < T_DOOR_CLOSE) return 1;
  if (t < T_DOOR_CLOSE + 3) return 1 - smooth((t - T_DOOR_CLOSE) / 3);
  return 0;
}

// ───────── 캔버스 그림 ─────────
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function tex(c, repeat) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  return t;
}
function rnd(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

function skyTexture() {
  const [c, g] = canvas(2048, 1024);
  const grd = g.createLinearGradient(0, 0, 0, 1024);
  grd.addColorStop(0, '#030b1a'); grd.addColorStop(0.28, '#0a2146'); grd.addColorStop(0.44, '#1d5a86'); grd.addColorStop(0.5, '#e2799a'); grd.addColorStop(0.505, '#16294a'); grd.addColorStop(1, '#050b16');
  g.fillStyle = grd; g.fillRect(0, 0, 2048, 1024);
  const r = rnd(11);
  for (let i = 0; i < 520; i++) { g.globalAlpha = 0.25 + r() * 0.7; g.fillStyle = '#fff'; const s = r() < 0.1 ? 2.4 : 1.2; g.fillRect(r() * 2048, r() * 470, s, s); }
  g.globalAlpha = 1;
  // 큰 달(고리 행성처럼): +z 방향(가로 25% 쪽)
  const mx = 0.27 * 2048, my = 0.36 * 1024;
  const glow = g.createRadialGradient(mx, my, 20, mx, my, 220);
  glow.addColorStop(0, 'rgba(255,240,210,.55)'); glow.addColorStop(1, 'rgba(255,240,210,0)');
  g.fillStyle = glow; g.fillRect(mx - 240, my - 240, 480, 480);
  const body = g.createRadialGradient(mx - 20, my - 20, 6, mx, my, 74);
  body.addColorStop(0, '#fff7e8'); body.addColorStop(1, '#c9d3e6');
  g.fillStyle = body; g.beginPath(); g.arc(mx, my, 70, 0, Math.PI * 2); g.fill();
  g.strokeStyle = 'rgba(180,230,255,.6)'; g.lineWidth = 4; g.beginPath(); g.ellipse(mx, my, 130, 26, -0.32, 0, Math.PI * 2); g.stroke();
  // 오로라 띠
  for (let k = 0; k < 3; k++) {
    const ag = g.createLinearGradient(0, 140 + k * 40, 0, 330 + k * 40);
    ag.addColorStop(0, 'rgba(77,255,166,0)'); ag.addColorStop(0.5, 'rgba(77,255,200,.13)'); ag.addColorStop(1, 'rgba(120,160,255,0)');
    g.fillStyle = ag;
    g.beginPath(); g.moveTo(0, 240 + k * 40);
    for (let x = 0; x <= 2048; x += 64) g.lineTo(x, 240 + k * 40 + Math.sin(x / 210 + k) * 46);
    g.lineTo(2048, 420); g.lineTo(0, 420); g.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function groundTexture() {
  const [c, g] = canvas(512, 512);
  g.fillStyle = '#304c59'; g.fillRect(0, 0, 512, 512);
  g.strokeStyle = 'rgba(164,203,207,.22)'; g.lineWidth = 2;
  g.strokeRect(0, 0, 512, 512);
  g.strokeStyle = 'rgba(63,230,255,.12)'; g.lineWidth = 1;
  for (let i = 64; i < 512; i += 64) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 512); g.moveTo(0, i); g.lineTo(512, i); g.stroke(); }
  const t = tex(c, true); t.repeat.set(60, 60); return t;
}

function bannerTexture(title, sub, accent, arrowUp) {
  const [c, g] = canvas(1024, 280);
  g.fillStyle = 'rgba(4,20,34,.82)'; g.beginPath(); g.roundRect(0, 0, 1024, 280, 28); g.fill();
  g.strokeStyle = accent; g.lineWidth = 8; g.beginPath(); g.roundRect(6, 6, 1012, 268, 24); g.stroke();
  g.fillStyle = accent; g.beginPath();
  if (arrowUp) { g.moveTo(110, 60); g.lineTo(170, 150); g.lineTo(130, 150); g.lineTo(130, 220); g.lineTo(90, 220); g.lineTo(90, 150); g.lineTo(50, 150); } else { g.moveTo(110, 220); g.lineTo(170, 130); g.lineTo(130, 130); g.lineTo(130, 60); g.lineTo(90, 60); g.lineTo(90, 130); g.lineTo(50, 130); }
  g.closePath(); g.fill();
  g.textBaseline = 'alphabetic'; g.fillStyle = '#ffffff'; g.font = `900 150px ${FONT}`; g.fillText(title, 220, 168);
  g.fillStyle = accent; g.font = `800 52px ${FONT}`; g.fillText(sub, 224, 238);
  return tex(c);
}

// ───────── 수송선 ─────────
function buildCrate(accent) {
  const g = new THREE.Group();
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.55, 0.55), new THREE.MeshStandardMaterial({ color: 0xc89a62, roughness: 0.7, emissive: 0x4a3418, emissiveIntensity: 0.7 }));
  box.position.y = 0.275; g.add(box);
  const band = new THREE.Mesh(new THREE.BoxGeometry(0.57, 0.1, 0.57), new THREE.MeshBasicMaterial({ color: accent, toneMapped: false })); band.position.y = 0.3; g.add(band);
  const drone = new THREE.Group();
  const droneModel = attachFreightDrone(drone);
  drone.position.y = 0.95; g.add(drone);
  const scan = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.05), new THREE.MeshBasicMaterial({ color: GREEN, transparent: true, opacity: 0.9, toneMapped: false, side: THREE.DoubleSide, depthWrite: false }));
  g.add(scan);
  return { group: g, drone, droneModel, scan, box };
}

// ───────── 벽 열기 ─────────
function dropTris(mesh, test) {
  mesh.updateWorldMatrix(true, false);
  const g = mesh.geometry.clone();
  const pos = g.attributes.position, idx = g.index;
  const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
  const keep = [];
  const dropped = new THREE.Box3();
  const n = idx ? idx.count : pos.count;
  for (let i = 0; i < n; i += 3) {
    const ia = idx ? idx.getX(i) : i, ib = idx ? idx.getX(i + 1) : i + 1, ic = idx ? idx.getX(i + 2) : i + 2;
    A.fromBufferAttribute(pos, ia).applyMatrix4(mesh.matrixWorld);
    B.fromBufferAttribute(pos, ib).applyMatrix4(mesh.matrixWorld);
    C.fromBufferAttribute(pos, ic).applyMatrix4(mesh.matrixWorld);
    if (test(A, B, C)) { dropped.expandByPoint(A).expandByPoint(B).expandByPoint(C); } else keep.push(ia, ib, ic);
  }
  g.setIndex(keep);
  mesh.geometry = g;
  return dropped;
}

const _dm = new THREE.Object3D();

export class WarehouseDock {
  constructor(root) {
    this.root = root;
    this.group = new THREE.Group();
    this.group.name = 'WH_DOCK_SCENE';
    this.group.position.z=WORKSHOP_EXTENSION;
    root.add(this.group);
    this.bays = [];
    this.doors = ['WH_DOCK_DOORS_2', 'WH_DOCK_DOORS_3'].map((n) => root.getObjectByName(n)).filter(Boolean);
    this.doorBase = this.doors.map((d) => d.position.y);
    this.doorTop = this.doors.map((d) => new THREE.Box3().setFromObject(d).max.y); // 문이 감기며 올라붙을 때 윗선을 문틀 위(4.7 m)에 맞춘다
    this.doorExtra = ['WH_DOCK_DOORS_5', 'WH_DOCK_DOORS_6'].map((n) => root.getObjectByName(n)).filter(Boolean);
    this.outside = new THREE.Group(); this.outside.name = 'WH_DOCK_OUTSIDE';
    this.group.add(this.outside);
    this._openWall();
    this._buildOutside();
    this._buildBay('in', IN_X, CYAN, false);
    this._buildBay('out', OUT_X, AMBER, true);
    this._signs();
    this.update();
  }

  // 남쪽 벽에 문 크기(폭 20.9 · 높이 4.75 m)의 구멍을 뚫는다: 문 앞 틀과 버팀대는 걷어내고, 구멍 옆 · 위는 새 벽으로 메운다
  _openWall() {
    const root = this.root;
    root.updateMatrixWorld(true);
    const HX = 10.45, HY = 4.75;
    const south = (a, b, c, zmin, zmax) => [a, b, c].every((v) => v.z >= zmin+WORKSHOP_EXTENSION && v.z <= zmax+WORKSHOP_EXTENSION) && Math.max(a.x, b.x, c.x) - Math.min(a.x, b.x, c.x) > 1.0;
    const w1 = root.getObjectByName('WH_WALLS_1');
    if (w1) {
      const bb = dropTris(w1, (a, b, c) => south(a, b, c, 11.79, 12.31));
      if (!bb.isEmpty()) {
        const mk = (x0, x1, y0, y1) => { const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, bb.max.z - bb.min.z), w1.material); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (bb.min.z + bb.max.z) / 2-WORKSHOP_EXTENSION); this.group.add(m); };
        mk(bb.min.x, -HX, bb.min.y, bb.max.y); mk(HX, bb.max.x, bb.min.y, bb.max.y); mk(-HX, HX, HY, bb.max.y);
      }
    }
    const w3 = root.getObjectByName('WH_WALLS_3');
    if (w3) {
      const bb = dropTris(w3, (a, b, c) => south(a, b, c, 11.6, 12.01));
      if (!bb.isEmpty()) {
        const mk = (x0, x1) => { const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, bb.max.y - bb.min.y, bb.max.z - bb.min.z), w3.material); m.position.set((x0 + x1) / 2, (bb.min.y + bb.max.y) / 2, (bb.min.z + bb.max.z) / 2-WORKSHOP_EXTENSION); this.group.add(m); };
        mk(bb.min.x, -HX); mk(HX, bb.max.x);
      }
    }
    const w2 = root.getObjectByName('WH_WALLS_2');
    if (w2) dropTris(w2, (a, b, c) => { const cx = (a.x + b.x + c.x) / 3, cy = (a.y + b.y + c.y) / 3, cz = (a.z + b.z + c.z) / 3; return cz > 11.6+WORKSHOP_EXTENSION && Math.abs(cx) < HX - 0.05 && Math.min(a.y, b.y, c.y) < HY - 0.05; });
  }

  _buildOutside() {
    const out = this.outside;
    // 하늘
    const sky = new THREE.Mesh(new THREE.SphereGeometry(700, 48, 32), new THREE.MeshBasicMaterial({ map: skyTexture(), side: THREE.BackSide, depthWrite: false, depthTest: false, toneMapped: false, fog: false }));
    sky.renderOrder = -20; sky.frustumCulled = false; out.add(sky);
    // 바닥(주기장)
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(1400, 700), new THREE.MeshBasicMaterial({ map: groundTexture(), toneMapped: false }));
    ground.rotation.x = -Math.PI / 2; ground.position.set(0, -0.02, 12.3 + 350); out.add(ground);
    // Same pearl frames, blue glass and planted terraces as the hall's garden city.
    out.add(buildDockDistrict());
    // 하늘길을 다니는 비행 차량(한 번에 그린다: InstancedMesh + 차량별 색)
    const tr = rnd(5);
    this.traffic = [];
    const N = 22;
    this.trafficMesh = new THREE.InstancedMesh(airTrafficGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.45, roughness: 0.32, emissive: 0x314853, emissiveIntensity: 0.4 }), N);
    this.trafficMesh.frustumCulled = false;
    for (let i = 0; i < N; i++) {
      this.trafficMesh.setColorAt(i, new THREE.Color(['#b8d7d9', '#e4d1ac', '#8eafbd', '#eef1e9'][(tr() * 4) | 0]));
      this.traffic.push({ z: 32 + tr() * 80, y: 7 + tr() * 36, sp: (tr() < 0.5 ? -1 : 1) * (5 + tr() * 10), x0: (tr() - 0.5) * 300 });
    }
    out.add(this.trafficMesh);
    // 입고 · 출고 칸 위쪽에 높이 걸린 큰 안내판(수송선 뒤로 멀리서도 보인다)
    for (const [x, title, sub, col, up] of [[IN_X, '입고', 'INBOUND · 수송선 → 창고', CYAN, false], [OUT_X, '출고', 'OUTBOUND · 창고 → 수송선', AMBER, true]]) {
      const b = new THREE.Mesh(new THREE.PlaneGeometry(9, 9 * 280 / 1024), new THREE.MeshBasicMaterial({ map: bannerTexture(title, sub, col, up), transparent: true, toneMapped: false, side: THREE.DoubleSide, depthWrite: false }));
      b.position.set(x, 9.0, 29); b.rotation.y = Math.PI; out.add(b);
      for (const sx of [-1, 1]) { const pole = new THREE.Mesh(new THREE.BoxGeometry(0.2, 9.4, 0.2), new THREE.MeshBasicMaterial({ color: col, toneMapped: false })); pole.position.set(x + sx * 4.6, 4.7, 29); out.add(pole); }
    }
  }

  _buildBay(kind, x, accent, outbound) {
    const out = this.outside;
    const col = new THREE.Color(accent);
    // 착륙장: 둥근 판 + 빛 테두리
    const pad = new THREE.Mesh(new THREE.CircleGeometry(5.6, 40), new THREE.MeshBasicMaterial({ color: 0x0f2233, toneMapped: false }));
    pad.rotation.x = -Math.PI / 2; pad.position.set(x, 0.01, SHIP_Z); out.add(pad);
    const ring = new THREE.Mesh(new THREE.RingGeometry(5.3, 5.6, 48), new THREE.MeshBasicMaterial({ color: col, toneMapped: false, transparent: true, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(x, 0.03, SHIP_Z); out.add(ring);
    // 문 바로 안쪽 스캔 자리(바닥 고리)
    const scanRing = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.62, 36), new THREE.MeshBasicMaterial({ color: col, toneMapped: false, transparent: true, side: THREE.DoubleSide }));
    scanRing.rotation.x = -Math.PI / 2; scanRing.position.set(x, 0.04, PAD_Z); this.group.add(scanRing);
    const scanDisc = new THREE.Mesh(new THREE.CircleGeometry(0.5, 28), new THREE.MeshBasicMaterial({ color: col, toneMapped: false, transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false }));
    scanDisc.rotation.x = -Math.PI / 2; scanDisc.position.set(x, 0.035, PAD_Z); this.group.add(scanDisc);
    const ship = createCargoAirship(accent);
    ship.group.visible = false; out.add(ship.group);
    const crates = [];
    for (let i = 0; i < N_CRATE; i++) { const c = buildCrate(accent); c.group.visible = false; this.group.add(c.group); crates.push(c); }
    this.bays.push({ kind, x, accent, outbound, ship, crates, ring, scanRing, scanDisc, side: outbound ? -1 : 1 });
  }

  // 문 위 안쪽 벽의 표지(들어오는 쪽 · 나가는 쪽을 한눈에)
  _signs() {
    for (const [x, title, sub, col, up] of [[IN_X, '입고', 'INBOUND', CYAN, false], [OUT_X, '출고', 'OUTBOUND', AMBER, true]]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 5.6 * 280 / 1024), new THREE.MeshBasicMaterial({ map: bannerTexture(title, sub, col, up), transparent: true, toneMapped: false, depthWrite: false }));
      m.position.set(x, 6.3, 11.7); m.rotation.y = Math.PI; m.name = `WH_DOCK_SIGN_${title}`; this.group.add(m);
    }
  }

  update() {
    const t = dockClock();
    const open = doorAmount(t);
    this.doors.forEach((d, i) => { const sc = 1 - 0.92 * open, top = this.doorTop[i]; d.scale.y = sc; d.position.y = this.doorBase[i] + lerp(top, 4.7, open) - top * sc; }); // 위로 감겨 올라붙는다
    for (const e of this.doorExtra) e.visible = open < 0.02;
    this.outside.visible = open > 0.001;
    if (open <= 0.001) { for (const b of this.bays) for (const c of b.crates) c.group.visible = false; return; }
    this.traffic.forEach((L, i) => {
      _dm.position.set(((L.x0 + t * L.sp + 150) % 300 + 300) % 300 - 150, L.y, L.z); _dm.rotation.y = L.sp > 0 ? 0 : Math.PI; _dm.scale.setScalar(0.8 + (i % 3) * 0.4); _dm.updateMatrix();
      this.trafficMesh.setMatrixAt(i, _dm.matrix);
    });
    this.trafficMesh.instanceMatrix.needsUpdate = true;
    const now = performance.now() / 1000;
    for (const b of this.bays) this._bay(b, t, now);
  }

  _bay(b, t, now) {
    const { ship, x, outbound } = b;
    const g = ship.group;
    const pulse = 0.55 + 0.45 * Math.sin(now * 3 + (outbound ? 1.5 : 0));
    b.ring.material.opacity = 0.5 + 0.5 * pulse; b.scanRing.material.opacity = 0.4 + 0.6 * pulse;
    // 수송선 위치: 도착(비스듬히 내려오며 제자리 회전) → 정지(출렁) → 출항(위로)
    if (t < T_ARRIVE || t > T_LEFT) g.visible = false;
    else {
      g.visible = true;
      const start = new THREE.Vector3(x + b.side * 36, 40, 120), end = new THREE.Vector3(x, SHIP_Y, SHIP_Z), away = new THREE.Vector3(x - b.side * 20, 46, 150);
      let yaw = 0, pitch = 0, roll = 0;
      if (t < T_ARRIVED) {
        const v = (t - T_ARRIVE) / (T_ARRIVED - T_ARRIVE), e = easeOut(v);
        g.position.lerpVectors(start, end, e);
        yaw = Math.PI * (1 - smooth((v - 0.5) / 0.5)); // 날아올 때는 앞을 보고, 내려앉기 전에 뒤(하역문)를 창고 쪽으로 돌린다
        pitch = 0.18 * (1 - e); roll = b.side * 0.2 * (1 - e);
      } else if (t < T_LEAVE) {
        g.position.copy(end); // 착륙 후에는 접지 패드가 바닥에 고정된다.
      } else {
        const v = (t - T_LEAVE) / (T_LEFT - T_LEAVE), e = easeIn(v);
        g.position.lerpVectors(end, away, e);
        pitch = -0.28 * e; roll = -b.side * 0.15 * e;
      }
      g.rotation.set(pitch, yaw, roll, 'YXZ');
      const ramp = t < T_RAMP_OPEN ? 0 : t < T_RAMP_OPEN + 1.5 ? smooth((t - T_RAMP_OPEN) / 1.5) : t < T_RAMP_CLOSE ? 1 : t < T_RAMP_CLOSE + 1.5 ? 1 - smooth((t - T_RAMP_CLOSE) / 1.5) : 0;
      const flying = t < T_ARRIVED || t >= T_LEAVE;
      animateCargoAirship(ship, now, ramp, flying);
    }
    // 상자 4개
    const hatch = new THREE.Vector3(x, 2.05, SHIP_Z - 5.0);
    const land = new THREE.Vector3(x, 0.08, PAD_Z);
    let scanning = false;
    b.crates.forEach((c, i) => {
      spinFreightDrone(c.droneModel, now + i * .37);
      const u = (t - (T_CRATE0 + CRATE_GAP * i)) / CRATE_DUR;
      const cg = c.group;
      if (u < 0 || u > 1) { cg.visible = false; return; }
      cg.visible = true;
      c.scan.visible = false;
      cg.scale.setScalar(1);
      c.drone.visible = true;
      if (!outbound) {
        if (u < 0.62) { // 수송선 하역문 → 스캔 자리로 드론이 나른다
          const v = smooth(u / 0.62);
          cg.position.lerpVectors(hatch, land, v); cg.position.y += Math.sin(Math.PI * v) * 0.8;
          c.drone.position.y = 0.95 + 0.04 * Math.sin(now * 14);
        } else {
          cg.position.copy(land);
          const k = (u - 0.62) / 0.38;
          c.drone.position.y = 0.95 + Math.min(1, k * 4) * 1.6; c.drone.visible = k < 0.3;
          if (k > 0.15 && k < 0.85) { c.scan.visible = true; c.scan.position.y = 0.05 + 0.55 * (0.5 + 0.5 * Math.sin((k - 0.15) / 0.7 * Math.PI * 4 - Math.PI / 2)); scanning = true; }
          if (k > 0.9) cg.scale.setScalar(Math.max(0.01, 1 - (k - 0.9) * 10)); // 적치 완료: 창고 안으로 사라진다
        }
      } else {
        if (u < 0.3) { // 스캔 자리에 상자가 나타나 검수 · 포장
          cg.position.copy(land);
          const k = u / 0.3;
          cg.scale.setScalar(Math.min(1, 0.05 + k * 3));
          c.drone.position.y = 0.95 + 1.6 * (1 - Math.min(1, k * 2.2)); c.drone.visible = k > 0.25;
          if (k > 0.2 && k < 0.95) { c.scan.visible = true; c.scan.position.y = 0.05 + 0.55 * (0.5 + 0.5 * Math.sin(k * Math.PI * 4)); scanning = true; }
        } else if (u < 0.94) { // 스캔 자리 → 수송선
          const v = smooth((u - 0.3) / 0.64);
          cg.position.lerpVectors(land, hatch, v); cg.position.y += Math.sin(Math.PI * v) * 0.8;
          c.drone.position.y = 0.95 + 0.04 * Math.sin(now * 14);
        } else { cg.position.copy(hatch); cg.scale.setScalar(Math.max(0.01, 1 - (u - 0.94) / 0.06)); }
      }
    });
    b.scanDisc.material.opacity = scanning ? 0.5 : 0.18;
  }
}

// ───────── 입고 · 출고 작업 화면(세로) ─────────
// 가로 0.9×0.5 m이던 화면을 세로 1.0×1.7 m로 바꾼다(화면 · 홀로 틀 함께)
export function makePortrait(root, name) {
  const m = root.getObjectByName(name);
  if (!m) return null;
  m.userData.width_m = 1.0; m.userData.height_m = 1.7;
  const sx = 1.0 / 0.9, sy = 1.7 / 0.5;
  m.scale.set(sx, sy, 1);
  const fx = root.getObjectByName(name.replace('SCREEN_', 'HOLO_FX_'));
  if (fx) { fx.scale.set(sx, sy, 1); }
  return m;
}

export function drawDockWork(kind) {
  const accent = kind === 'in' ? CYAN : AMBER;
  const title = kind === 'in' ? '입고 작업' : '출고 작업';
  const sub = kind === 'in' ? 'INBOUND · 수송선 → 창고' : 'OUTBOUND · 창고 → 수송선';
  const steps = kind === 'in'
    ? ['수송선 도착 · 착륙', '하역문 개방', '드론 하역 · 스캔', '적치 완료 · 출항']
    : ['출고 지시 수신', '피킹 · 포장', '드론 상차', '수송선 출항'];
  const cargo = DOCK_CARGO[kind];
  return (ctx, w, h) => {
    const t = dockClock(), st = dockState(kind, t), now = performance.now() / 1000;
    const u = w / 100;
    const text = (s, x, y, size, color = '#e8f7ff', weight = 700, align = 'left') => { ctx.font = `${weight} ${Math.round(size)}px ${FONT}`; ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'alphabetic'; ctx.fillText(s, x, y); };
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#0d2036'); bg.addColorStop(1, '#06121f');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = accent; ctx.fillRect(0, 0, w, h * 0.012); ctx.fillRect(0, h * 0.988, w, h * 0.012);
    text(title, 6 * u, 17 * u, 14 * u, accent, 900);
    text(sub, 6 * u, 25 * u, 5.2 * u, '#9fc3d4', 700);
    // 그림: 수송선이 내려오고 상자가 오가는 작은 장면
    const sy = 30 * u, sh = 33 * u;
    ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.fillRect(4 * u, sy, w - 8 * u, sh);
    ctx.strokeStyle = accent; ctx.globalAlpha = 0.5; ctx.lineWidth = 0.5 * u; ctx.strokeRect(4 * u, sy, w - 8 * u, sh); ctx.globalAlpha = 1;
    const shipAt = t < 3 || t > 37 ? -1 : t < 9 ? easeOut((t - 3) / 6) : t < 31 ? 1 : 1 - easeIn((t - 31) / 6);
    if (shipAt >= 0) {
      const cx = w * 0.5, cy = sy + sh * (0.12 + 0.26 * (1 - shipAt)) - 2 * u * (1 - shipAt) + Math.sin(now * 2) * 0.4 * u;
      ctx.fillStyle = '#dfe9f2'; ctx.beginPath(); ctx.ellipse(cx, cy + 5 * u, 17 * u, 5.6 * u, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = accent; ctx.fillRect(cx - 16 * u, cy + 5.5 * u, 32 * u, 1 * u);
      ctx.fillStyle = '#2a3745'; ctx.fillRect(cx - 19 * u, cy + 3 * u, 7 * u, 1.6 * u); ctx.fillRect(cx + 12 * u, cy + 3 * u, 7 * u, 1.6 * u);
      ctx.globalAlpha = 0.5 + 0.4 * Math.sin(now * 12); ctx.fillStyle = accent; ctx.fillRect(cx - 18 * u, cy + 4.8 * u, 5 * u, 0.9 * u); ctx.fillRect(cx + 13 * u, cy + 4.8 * u, 5 * u, 0.9 * u); ctx.globalAlpha = 1;
    }
    ctx.fillStyle = '#1b3350'; ctx.fillRect(4 * u, sy + sh - 5 * u, w - 8 * u, 5 * u); // 바닥
    ctx.fillStyle = accent; ctx.globalAlpha = 0.5; ctx.fillRect(w * 0.5 - 9 * u, sy + sh - 5 * u, 18 * u, 0.9 * u); ctx.globalAlpha = 1;
    for (let i = 0; i < N_CRATE; i++) { // 상자 하나하나의 진행
      const k = (t - (T_CRATE0 + CRATE_GAP * i)) / CRATE_DUR;
      if (k < 0 || k > 1) continue;
      const f = kind === 'in' ? Math.min(1, k / 0.62) : Math.max(0, 1 - Math.max(0, k - 0.3) / 0.64);
      const px = w * 0.5, py = lerp(sy + sh * 0.42, sy + sh - 8.5 * u, smooth(f)) - Math.sin(Math.PI * f) * 3 * u;
      ctx.fillStyle = '#c89a62'; ctx.fillRect(px - 2.8 * u, py - 2.8 * u, 5.6 * u, 5.6 * u);
      ctx.fillStyle = accent; ctx.fillRect(px - 2.8 * u, py - 2.8 * u, 5.6 * u, 1 * u);
    }
    // 단계 목록
    const top = 78 * u, rh = 10.6 * u;
    steps.forEach((s, i) => {
      const y = top + i * rh;
      const on = i === st.step, done = i < st.step;
      if (on) { ctx.fillStyle = kind === 'in' ? 'rgba(63,230,255,.16)' : 'rgba(255,181,71,.18)'; ctx.fillRect(4 * u, y - 7.2 * u, w - 8 * u, rh - 0.8 * u); }
      ctx.beginPath(); ctx.arc(11 * u, y - 2 * u, 3.6 * u, 0, Math.PI * 2); ctx.fillStyle = done ? GREEN : on ? accent : '#274057'; ctx.fill();
      text(done ? '✔' : String(i + 1), 11 * u, y - 0.4 * u, 4.4 * u, '#04121c', 900, 'center');
      text(s, 18 * u, y, 6.6 * u, on ? '#ffffff' : done ? '#9bf0c8' : '#7d9bb0', on ? 900 : 700);
    });
    // 지금 다루는 상자 + 진행 막대
    const cy = top + 4 * rh + 6 * u;
    text(`${kind === 'in' ? '입고' : '출고'} ${st.done}/${N_CRATE}건`, 6 * u, cy + 6 * u, 9 * u, accent, 900);
    const cur = st.step >= 2 && st.done < N_CRATE ? cargo[st.cur] : st.done >= N_CRATE ? 'AI 검수 · 이상 없음 ✔' : '대기 중';
    let fs = 6.4 * u; ctx.font = `800 ${Math.round(fs)}px ${FONT}`;
    while (ctx.measureText(cur).width > w - 12 * u && fs > 3 * u) { fs -= 0.2 * u; ctx.font = `800 ${Math.round(fs)}px ${FONT}`; }
    text(cur, 6 * u, cy + 16 * u, fs, '#e8f7ff', 800);
    ctx.fillStyle = '#12304a'; ctx.fillRect(6 * u, cy + 20 * u, w - 12 * u, 3 * u);
    ctx.fillStyle = accent; ctx.fillRect(6 * u, cy + 20 * u, (w - 12 * u) * st.progress, 3 * u);
    text(kind === 'in' ? 'RFID · 비전 스캔 → 위치 자동 배정' : '피킹 로봇 → 드론 상차 → 자동 출항', 6 * u, cy + 29 * u, 4.4 * u, '#7fb0c8', 600);
  };
}
