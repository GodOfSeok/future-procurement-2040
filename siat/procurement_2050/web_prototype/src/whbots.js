// 창고 자동화 나르미 10대: 바닥에서 상자를 나르는 6대 + 3 · 4층 선반 높이를 날며 입고 · 출고하는 4대.
// 퀘스트에 방해가 되지 않게 작게(약 1 m) 만들고, 사람(또는 원격조종 나르미)이 가까워지면 느려지거나 멈추고 옆으로 비켜 간다.
// 부품 모양별로 InstancedMesh 하나씩만 그려서(총 약 15번) 10대를 그려도 draw call이 거의 늘지 않는다.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SMART_LAYOUT, RACK_NEW_X } from './smartlayout.js';

const CYAN = 0x3fe6ff, AMBER = 0xffb547, GREEN = 0x4dffa6;
const AVOID_R = 2.3; // 이 거리 안에서 비켜 간다
const STOP_R = 0.9; // 이 거리 안이면 멈춘다
// 스마트 창고(smartlayout.js)에서는 선반 4줄이 왼쪽에 모여 있으므로 그 사이 통로를 다닌다. ?wh=old 면 예전 값
const RACK_X = SMART_LAYOUT ? RACK_NEW_X : [-10.5, -3.5, 3.5, 10.5]; // 랙 가운데 x (폭 약 ±1.3), z < 2.8 구간
const RACK_Z_FRONT = 2.8;
const AISLES = SMART_LAYOUT ? { L: 11.65, C: 7.75, R: 3.85 } : { L: -7, C: 0, R: 7 };
const SIDE_X = SMART_LAYOUT ? [15.4, 0] : [-12.8, 12.8]; // 오른쪽 수납장 점검 통로
// 출고 쪽으로 가는 길: 스마트 창고는 스테이션 · 벨트를 피해 벨트 뒤(z 5.5)로 돌아간다
const OUT_PATH = SMART_LAYOUT ? (z) => [[0, z], [0, 5.5], [5.4, 5.5]] : (z) => [[5.4, z]];
const OUT_BACK = SMART_LAYOUT ? (z) => [[5.4, 5.5], [0, 5.5], [0, z]] : (z) => [[5.4, z]];

// ───────── 모양 ─────────
const sph = (r, sx, sy, sz, x, y, z) => { const g = new THREE.SphereGeometry(r, 14, 10); g.scale(sx, sy, sz); g.translate(x, y, z); return g; };
const place = (g, x, y, z, rx = 0, ry = 0, rz = 0) => { g.rotateX(rx); g.rotateY(ry); g.rotateZ(rz); g.translate(x, y, z); return g; };

function parts(flying) {
  const white = [], dark = [], orange = [], red = [], glow = [];
  // 몸통 · 머리 · 팔(상자를 받쳐 든 모양)
  white.push(sph(1, 0.3, 0.34, 0.28, 0, 0.4, 0), sph(1, 0.25, 0.23, 0.23, 0, 0.8, 0));
  for (const sx of [-1, 1]) white.push(place(sph(1, 0.07, 0.2, 0.07, 0, 0, 0), sx * 0.3, 0.42, 0.14, -1.0));
  // 일체형 센서 바이저와 관절 하우징. 안내 캐릭터의 부리·스카프 대신 산업용 외장을 쓴다.
  const band = new THREE.TorusGeometry(0.23, 0.035, 8, 24); band.rotateX(Math.PI / 2); band.translate(0, 0.82, 0); dark.push(band);
  dark.push(sph(1, 0.19, 0.12, 0.07, 0, 0.82, 0.2));
  for (const sx of [-1, 1]) glow.push(sph(1, 0.035, 0.045, 0.03, sx * 0.075, 0.83, 0.255));
  const collar = new THREE.TorusGeometry(0.19, 0.025, 8, 24); collar.rotateX(Math.PI / 2); collar.translate(0, 0.64, 0); dark.push(collar);
  for (const sx of [-1, 1]) {
    const joint = new THREE.CylinderGeometry(0.07, 0.07, 0.08, 12); joint.rotateZ(Math.PI / 2); joint.translate(sx * 0.3, 0.55, 0.1); orange.push(joint);
  }
  if (!flying) {
    dark.push(new THREE.BoxGeometry(0.54, 0.11, 0.48).translate(0, 0.08, 0));
    for (const sx of [-1, 1]) {
      const wheel = new THREE.CylinderGeometry(0.105, 0.105, 0.07, 16); wheel.rotateZ(Math.PI / 2); wheel.translate(sx * 0.27, 0.105, 0); dark.push(wheel);
    }
    glow.push(new THREE.BoxGeometry(0.32, 0.018, 0.015).translate(0, 0.12, 0.25));
  } else {
    // 날개 고리(프로펠러 보호대) 둘 + 바닥 추진 빛
    for (const sx of [-1, 1]) {
      const ring = new THREE.TorusGeometry(0.2, 0.025, 8, 24); ring.rotateX(Math.PI / 2); ring.translate(sx * 0.42, 0.62, 0); glow.push(ring);
      dark.push(new THREE.CylinderGeometry(0.03, 0.03, 0.16, 8).rotateZ(Math.PI / 2).translate(sx * 0.3, 0.62, 0));
    }
    const jet = new THREE.CircleGeometry(0.2, 18); jet.rotateX(Math.PI / 2); jet.translate(0, 0.1, 0); glow.push(jet);
  }
  return { white, dark, orange, red, glow };
}

function mergedMeshes(flying, count) {
  const p = parts(flying);
  const mats = {
    white: new THREE.MeshStandardMaterial({ color: 0xf2f4f6, roughness: 0.5, emissive: 0x2a3340, emissiveIntensity: 0.35 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x1d2a38, roughness: 0.35, metalness: 0.3 }),
    orange: new THREE.MeshStandardMaterial({ color: 0xb4a181, roughness: 0.28, metalness: 0.7 }),
    red: new THREE.MeshStandardMaterial({ color: 0xd9382f, roughness: 0.6, emissive: 0x4a0f0c, emissiveIntensity: 0.4 }),
    glow: new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }),
  };
  const out = {};
  for (const k of Object.keys(p)) {
    if (!p[k].length) continue;
    const geo = mergeGeometries(p[k].map((g) => (g.index ? g.toNonIndexed() : g)));
    const im = new THREE.InstancedMesh(geo, mats[k], count);
    im.frustumCulled = false; im.raycast = () => {};
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    out[k] = im;
  }
  return out;
}

// ───────── 일 ─────────
// 정류장: [x, z, 동작, 머무는 초]  동작: pick(상자 집기) · drop(내려놓기) · scan(재고 스캔) · wait
const P_IN = [-8, 10.7], P_OUT = [8, 10.7];
const ROUTES = {
  // 입고 운반: 입고 자리에서 상자를 받아 통로 안쪽 랙으로 갖다 놓는다
  G1: [[...P_IN, 'pick', 1.6], [-5.4, 10.7], [-5.4, 4.2], [AISLES.L, 4.2], [AISLES.L, -3, 'drop', 1.8], [AISLES.L, 4.2], [-5.4, 4.2], [-5.4, 10.7]],
  G2: [[...P_IN, 'pick', 1.6], [-5.4, 10.7], [-5.4, 4.6], [AISLES.C, 4.6], [AISLES.C, -6, 'drop', 1.8], [AISLES.C, 4.6], [-5.4, 4.6], [-5.4, 10.7]],
  // 출고 운반: 랙에서 상자를 꺼내 출고 자리에 내려놓는다
  G3: [[AISLES.R, -4, 'pick', 1.8], [AISLES.R, 4.2], ...OUT_PATH(4.2), [5.4, 10.7], [...P_OUT, 'drop', 1.6], [5.4, 10.7], ...OUT_BACK(4.2), [AISLES.R, 4.2]],
  G4: [[AISLES.C, -8, 'pick', 1.8], [AISLES.C, 4.6], ...OUT_PATH(4.6), [5.4, 10.7], [...P_OUT, 'drop', 1.6], [5.4, 10.7], ...OUT_BACK(4.6), [AISLES.C, 4.6]],
  // 재고 점검: 랙 앞을 천천히 돌며 스캔
  G5: [[AISLES.L, 3.4], [AISLES.L, -2, 'scan', 1.4], [AISLES.L, -8, 'scan', 1.4], [AISLES.L, -2], [AISLES.L, 3.4], [SIDE_X[0], 3.4], [SIDE_X[0], -9, 'scan', 1.4], [SIDE_X[0], 3.4]],
  G6: [[AISLES.R, 3.4], [AISLES.R, -2, 'scan', 1.4], [AISLES.R, -8, 'scan', 1.4], [AISLES.R, -2], [AISLES.R, 3.4], [SIDE_X[1], 3.4], [SIDE_X[1], -9, 'scan', 1.4], [SIDE_X[1], 3.4]],
  // 3 · 4층을 나는 입고 · 출고 드론형: [x, z, 동작, 초, 높이]
  F1: [[AISLES.L, 1.5, 'pick', 1.4, 3.7], [AISLES.L, -6, 'drop', 1.6, 5.3], [AISLES.L, -9, 'pick', 1.4, 5.3], [AISLES.L, 0, 'drop', 1.6, 3.7]],
  F2: [[AISLES.C, 1.0, 'pick', 1.4, 5.3], [AISLES.C, -8, 'drop', 1.6, 3.7], [AISLES.C, -5, 'pick', 1.4, 3.7], [AISLES.C, 1.5, 'drop', 1.6, 5.3]],
  F3: [[AISLES.R, 1.5, 'pick', 1.4, 5.3], [AISLES.R, -7, 'drop', 1.6, 3.7], [AISLES.R, -3, 'pick', 1.4, 3.7], [AISLES.R, 1.0, 'drop', 1.6, 5.3]],
  // 통로 사이를 가로질러 옮기는 높은 길(랙 위)
  F4: [[-7, -4, 'pick', 1.4, 6.2], [0, -4, 'drop', 1.6, 6.2], [7, -4, 'pick', 1.4, 6.2], [0, -7, 'drop', 1.6, 6.2]],
};
const COLORS = { G1: CYAN, G2: CYAN, G3: AMBER, G4: AMBER, G5: GREEN, G6: GREEN, F1: CYAN, F2: CYAN, F3: AMBER, F4: GREEN };
const SPEED = { G1: 1.05, G2: 1.0, G3: 1.05, G4: 1.0, G5: 0.7, G6: 0.7, F1: 1.4, F2: 1.3, F3: 1.4, F4: 1.6 };

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1), _zero = new THREE.Vector3(0.0001, 0.0001, 0.0001), _c = new THREE.Color();

export class WarehouseBots {
  constructor(parent) {
    this.group = new THREE.Group();
    this.group.name = 'WH_AUTO_BOTS';
    parent.add(this.group);
    const names = Object.keys(ROUTES);
    this.bots = names.map((id, i) => {
      const flying = id.startsWith('F');
      const r = ROUTES[id];
      const start = r[0];
      return { id, flying, route: r, i: 1, wait: 0, carry: false, scanT: 0, speedF: 1, color: COLORS[id], pos: new THREE.Vector3(start[0], flying ? start[4] : 0, start[1]), yaw: 0, phase: i * 1.7, slot: 0 };
    });
    const g = this.bots.filter((b) => !b.flying), f = this.bots.filter((b) => b.flying);
    g.forEach((b, i) => { b.slot = i; }); f.forEach((b, i) => { b.slot = i; });
    this.gMesh = mergedMeshes(false, g.length);
    this.fMesh = mergedMeshes(true, f.length);
    this.crates = new THREE.InstancedMesh(new THREE.BoxGeometry(0.3, 0.3, 0.3), new THREE.MeshStandardMaterial({ color: 0xc89a62, roughness: 0.7, emissive: 0x4a3418, emissiveIntensity: 0.6 }), this.bots.length);
    this.crates.frustumCulled = false; this.crates.raycast = () => {};
    this.crates.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.scan = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.9, 0.04), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, toneMapped: false, side: THREE.DoubleSide, depthWrite: false }), g.length);
    this.scan.frustumCulled = false; this.scan.raycast = () => {};
    for (const m of [...Object.values(this.gMesh), ...Object.values(this.fMesh), this.crates, this.scan]) this.group.add(m);
    // 눈 · 고리 불빛 색(작업 종류별: 입고 청록 · 출고 주황 · 점검 초록)
    for (const b of this.bots) { const set = b.flying ? this.fMesh : this.gMesh; if (set.glow) set.glow.setColorAt(b.slot, _c.setHex(b.color)); }
    for (const b of g) this.scan.setColorAt(b.slot, _c.setHex(b.color));
    this.t = 0;
    this.update(0, []);
  }

  // dt: 초, threats: 피해야 할 위치들(플레이어 · 원격조종 나르미)의 THREE.Vector3[]
  update(dt, threats) {
    dt = Math.min(dt, 0.1);
    this.t += dt;
    for (const b of this.bots) this._step(b, dt, threats);
    this._write();
  }

  _step(b, dt, threats) {
    const r = b.route;
    const tgt = r[b.i];
    // 머무는 중: 상자를 집거나 내려놓는 동안
    if (b.wait > 0) {
      b.wait -= dt;
      if (b.wait <= 0) {
        const act = r[(b.i - 1 + r.length) % r.length][2];
        if (act === 'pick') b.carry = true; else if (act === 'drop') b.carry = false;
      }
      b.scanning = r[(b.i - 1 + r.length) % r.length][2] === 'scan';
      return;
    }
    b.scanning = false;
    const ty = b.flying ? tgt[4] ?? b.pos.y : 0;
    let dx = tgt[0] - b.pos.x, dz = tgt[1] - b.pos.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.12 && Math.abs(ty - b.pos.y) < 0.15) {
      // 도착: 동작이 있으면 머문다
      const act = tgt[2];
      if (act) { b.wait = tgt[3] ?? 1; b.scanning = act === 'scan'; }
      b.i = (b.i + 1) % r.length;
      return;
    }
    // 사람 피하기: 가까우면 느려지고 옆으로 비켜 선다
    let speedF = 1, ax = 0, az = 0;
    for (const th of threats) {
      const px = b.pos.x - th.x, pz = b.pos.z - th.z;
      const d = Math.hypot(px, pz);
      if (b.flying && d > 1.0) continue; // 높이 나는 드론형은 바로 아래까지 올 때만 비킨다
      if (d < AVOID_R) {
        const k = (AVOID_R - d) / AVOID_R;
        ax += (px / (d || 1)) * k * 1.4; az += (pz / (d || 1)) * k * 1.4;
        speedF = Math.min(speedF, Math.max(0, (d - STOP_R) / (AVOID_R - STOP_R)));
      }
    }
    b.speedF += (speedF - b.speedF) * Math.min(1, dt * 6);
    const inv = 1 / (dist || 1);
    let vx = dx * inv + ax, vz = dz * inv + az;
    const vl = Math.hypot(vx, vz) || 1; vx /= vl; vz /= vl;
    const sp = SPEED[b.id] * b.speedF * dt;
    const px0 = b.pos.x, pz0 = b.pos.z;
    if (b.speedF < 0.15 && (ax || az)) { const al = Math.hypot(ax, az); b.pos.x += (ax / al) * 0.7 * dt; b.pos.z += (az / al) * 0.7 * dt; } // 너무 가까우면 멈추고 천천히 물러나 길을 터 준다
    b.pos.x += vx * Math.min(sp, dist + 0.05); b.pos.z += vz * Math.min(sp, dist + 0.05);
    if (b.flying) { b.pos.y += Math.sign(ty - b.pos.y) * Math.min(Math.abs(ty - b.pos.y), 1.0 * dt * Math.max(0.3, b.speedF)); }
    else if (b.pos.z < RACK_Z_FRONT + 0.2 && RACK_X.some((x) => Math.abs(b.pos.x - x) < 1.35)) { b.pos.x = px0; b.pos.z = pz0; } // 랙 안으로 밀려 들어가지 않게
    if (Math.hypot(vx, vz) > 0.01 && b.speedF > 0.05) {
      const want = Math.atan2(vx, vz);
      let d = Math.atan2(Math.sin(want - b.yaw), Math.cos(want - b.yaw));
      b.yaw += d * Math.min(1, dt * 7);
    }
  }

  _write() {
    this.bots.forEach((b, n) => {
      const bob = b.flying ? Math.sin(this.t * 2.2 + b.phase) * 0.06 : Math.abs(Math.sin(this.t * 6 * b.speedF + b.phase)) * 0.025 * (b.wait > 0 ? 0 : 1);
      _e.set(b.flying ? 0.12 * b.speedF : 0, b.yaw, 0, 'YXZ');
      _q.setFromEuler(_e);
      _v.set(b.pos.x, b.pos.y + bob, b.pos.z);
      _m.compose(_v, _q, _s);
      const set = b.flying ? this.fMesh : this.gMesh;
      for (const im of Object.values(set)) im.setMatrixAt(b.slot, _m);
      // 상자: 바닥형은 팔 앞, 드론형은 배 아래에 든다. 안 들었으면 크기 0
      _v2.set(0, b.flying ? -0.15 : 0.42, b.flying ? 0.02 : 0.38).applyQuaternion(_q).add(_v.set(b.pos.x, b.pos.y + bob, b.pos.z));
      _m.compose(_v2, _q, b.carry ? _s : _zero);
      this.crates.setMatrixAt(n, _m);
      if (!b.flying) {
        // 점검 빛줄: 스캔 동작 중에만, 앞쪽 허공에서 위아래로 훑는다
        _v2.set(0, 0.25 + (0.5 + 0.5 * Math.sin(this.t * 5 + b.phase)) * 0.7, 0.62).applyQuaternion(_q).add(_v.set(b.pos.x, b.pos.y, b.pos.z));
        _m.compose(_v2, _q, b.scanning ? _s : _zero);
        this.scan.setMatrixAt(b.slot, _m);
      }
    });
    for (const im of [...Object.values(this.gMesh), ...Object.values(this.fMesh), this.crates, this.scan]) {
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
    }
  }
}
