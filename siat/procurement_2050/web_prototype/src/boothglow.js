import * as THREE from 'three';
import { createPlant } from './plant.js';
import { mergeStatic } from './staticmerge.js';

// 부스 화면을 "벽에 녹아든" 느낌으로: 벽 전체를 덮지 않고
//  1) 뒷벽 메인 화면을 옆으로 약 1.5배 넓히고(높이는 그대로)
//  2) 화면 뒤에 부스 색 빛이 가장자리로 은은하게 번지는 판을 두고
//  3) 부스 천장 · 바닥 둘레(왼쪽 벽 → 뒷벽 → 오른쪽 벽)에 얇은 빛 띠를 두른다.
// 캔버스 · 피드 해상도가 userData 크기로 정해지므로 setupScreens · setupTeleop보다 먼저 부른다.

const BOOTHS = [
  { bid: 'AI_REVIEW', screen: 'SCREEN_AI_REVIEW_MAIN', width: 5.4, color: 0x3fe6ff },
  { bid: 'SUPPLY', screen: 'SCREEN_TELEOP_FEED', width: 4.8, color: 0x4dffa6, hide: ['TELEOP_FEED_BEZEL'] },
  // 홀로 협상실: 홀로그램은 은은한 청록, 둘레 빛 띠는 두르지 않는다(주황은 조작대 · 상호작용 지점에만)
  { bid: 'REQUEST', screen: 'SCREEN_REQUEST_VIDEOCALL', width: 5.1, color: 0x5fe3d6, glow: 0.3, noStrips: true },
];
// 부스 로컬: 뒷벽은 가운데가 깊은 쐐기(가운데 z=−5.85, 양끝 x=±3.9에서 z=−5.0)
const wallZ = (x) => -(5.85 - 0.85 * Math.min(1, Math.abs(x) / 3.9));
const SIDE_X = 3.76, OPEN_Z = -0.35, BACK_Z = -4.98, CEIL_Y = 3.27, FLOOR_Y = 0.025;

export function setupBoothGlow(hall) {
  for (const b of BOOTHS) {
    const root = hall.getObjectByName(`BOOTH_${b.bid}_ROOT`);
    const m = hall.getObjectByName(b.screen);
    if (!root || !m) continue;
    root.updateMatrixWorld(true);
    m.updateWorldMatrix(true, false);
    widen(root, m, b, hall);
    glow(m, b.color, hall, b.glow);
    if (!b.noStrips) strips(root, b.color);
  }
}

// 메인 화면을 옆으로 넓히고, 넓어진 양끝이 쐐기 벽에 묻히지 않게 앞으로 당긴다
function widen(root, m, b, hall) {
  const ud = m.userData;
  const w0 = ud.width_m ?? 3.4;
  m.scale.x *= b.width / w0;
  ud.width_m = b.width;
  const inv = root.matrixWorld.clone().invert();
  const p = m.getWorldPosition(new THREE.Vector3());
  const zNow = p.clone().applyMatrix4(inv).z;
  const zNeed = wallZ(b.width / 2) + 0.16; // 쐐기 벽 끝 · 나무 루버(벽에서 0.05~0.11 m)보다 앞
  const fwd = new THREE.Vector3(0, 0, 1).transformDirection(root.matrixWorld);
  const shift = Math.max(0, zNeed - zNow);
  if (shift > 0) m.position.copy(m.parent.worldToLocal(p.addScaledVector(fwd, shift)));
  m.updateWorldMatrix(true, false);
  // 작은 화면에 맞춰 만든 홀로그램 겹 · 틀은 크기가 안 맞으니 숨긴다(빛 번짐 판이 대신한다)
  const key = b.screen.replace(/^SCREEN_/, '');
  hall.traverse((o) => {
    if (o === m) return;
    if (o.userData.for_screen === b.screen || o.name === `HOLO_FX_${key}` || o.name === `HOLO_LAYER_${key}` || (b.hide ?? []).includes(o.name)) o.visible = false;
  });
}

// 화면 뒤 빛 번짐 판: 캔버스에 흐린 빛 사각형을 그려 더하기 혼합으로 붙인다
function glow(m, color, hall, strength = 0.55) {
  const ud = m.userData;
  const W = ud.width_m + 0.9, H = (ud.height_m ?? 1.9) + 0.8;
  const c = document.createElement('canvas');
  c.width = 512; c.height = Math.round(512 * H / W);
  const ctx = c.getContext('2d');
  const col = new THREE.Color(color);
  const css = `rgb(${Math.round(col.r * 255)},${Math.round(col.g * 255)},${Math.round(col.b * 255)})`;
  const px = c.width / W;
  ctx.shadowColor = css;
  ctx.shadowBlur = 0.32 * px;
  ctx.fillStyle = css;
  ctx.globalAlpha = 0.9;
  ctx.fillRect(0.45 * px, 0.4 * px, ud.width_m * px, (H - 0.8) * px);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({
    map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, opacity: strength,
  }));
  plane.name = `GLOW_${m.name}`;
  plane.raycast = () => {};
  const n = new THREE.Vector3(0, 0, 1).transformDirection(m.matrixWorld);
  m.getWorldPosition(plane.position).addScaledVector(n, -0.02);
  m.getWorldQuaternion(plane.quaternion);
  plane.renderOrder = -1;
  hall.add(plane);
}

// 천장 · 바닥 둘레 빛 띠(부스 로컬 좌표, 왼쪽 벽 · 뒷벽 · 오른쪽 벽)
function strips(root, color) {
  const mat = new THREE.MeshBasicMaterial({ color, toneMapped: false });
  const t = 0.035;
  const add = (w, d, x, y, z) => {
    const s = new THREE.Mesh(new THREE.BoxGeometry(w, t, d), mat);
    s.position.set(x, y, z);
    s.raycast = () => {};
    s.name = 'BOOTH_LIGHT_STRIP';
    root.add(s);
  };
  for (const y of [CEIL_Y, FLOOR_Y]) {
    const len = Math.abs(BACK_Z - OPEN_Z);
    add(t, len, -SIDE_X, y, (BACK_Z + OPEN_Z) / 2);
    add(t, len, SIDE_X, y, (BACK_Z + OPEN_Z) / 2);
    add(SIDE_X * 2, t, 0, y, BACK_Z);
  }
}

// 오른쪽 끝(z -4.35)은 고정하고 왼쪽으로 2m 확장한다. 뒤판도 같은 중심에 맞춘다.
export function enlargeInfoBoard(hall, { w = 9.4, h = 3.6, cy = 2.6, cz = -4.35 - w / 2 } = {}) {
  const m = hall.getObjectByName('SCREEN_EXHIBIT_NE');
  if (!m) return;
  const ud = m.userData;
  // 크기를 바꾼 뒤 "겉모양 상자의 가운데"를 목표 위치로 옮긴다(뒤판은 원점이 가운데가 아니라서 원점 기준으로 옮기면 어긋난다)
  const fit = (o, W, H, w0, h0) => {
    o.scale.x *= W / w0; o.scale.y *= H / h0;
    o.updateWorldMatrix(true, true);
    const c = new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3());
    const p = o.getWorldPosition(new THREE.Vector3());
    const target = p.clone().add(new THREE.Vector3(0, cy - c.y, cz - c.z));
    o.position.copy(o.parent.worldToLocal(target));
    o.updateWorldMatrix(true, true);
  };
  m.updateWorldMatrix(true, false);
  fit(m, w, h, ud.width_m ?? 7, ud.height_m ?? 3.2);
  ud.width_m = w; ud.height_m = h;
  const back = hall.getObjectByName('WALL_EXHIBIT_NE');
  if (back) {
    // 뒤판은 화면 크기 + 여유(원래 7.3 × 3.61)
    back.updateWorldMatrix(true, false);
    fit(back, w + 0.3, h + 0.4, 7.3, 3.61);
    back.scale.z = back.scale.z; // 두께는 그대로
  }
  for (const n of ['HOLO_FX_EXHIBIT_NE', 'HOLO_LAYER_EXHIBIT_NE']) { const o = hall.getObjectByName(n); if (o) o.visible = false; }
  // 평면을 더 늘리면 둥근 외벽 밖으로 빠진다. 북쪽 빈 벽 → 모서리 → 동쪽 벽을 잇는 곡면으로 교체한다.
  const path = [];
  const radius = 3.65;
  // 왼쪽 기둥 바로 뒤로 화면이 들어가지 않게 시작점에 여유를 둔다.
  path.push(new THREE.Vector3(6.5, 0, -12 - radius));
  for (let i = 0; i <= 24; i++) {
    const a = Math.PI / 2 * (1 - i / 24);
    path.push(new THREE.Vector3(12 + radius * Math.cos(a), 0, -12 - radius * Math.sin(a)));
  }
  path.push(new THREE.Vector3(12 + radius, 0, -4.35));
  const distances = [0];
  for (let i = 1; i < path.length; i++) distances.push(distances[i - 1] + path[i].distanceTo(path[i - 1]));
  const length = distances.at(-1);
  const positions = [], uv = [], indices = [];
  m.updateWorldMatrix(true, false);
  const inverse = m.matrixWorld.clone().invert();
  path.forEach((p, i) => {
    for (const top of [false, true]) {
      const v = new THREE.Vector3(p.x, cy + (top ? h / 2 : -h / 2), p.z).applyMatrix4(inverse);
      positions.push(v.x, v.y, v.z);
      uv.push(distances[i] / length, top ? 0 : 1);
    }
    if (i < path.length - 1) {
      const k = i * 2;
      indices.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  // 원본이 다른 화면과 공유될 수 있어 삭제하지 않고 이 화면만 교체한다.
  m.geometry = geometry;
  ud.width_m = length;
  if (back) back.visible = false;
  const backing = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: 0x061822, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }));
  backing.name = 'WRAPPED_INFO_BOARD_BACK';
  backing.raycast = () => {};
  m.add(backing);
}

// ---------- 부스 꾸미기(밋밋함 줄이기) ----------
// 뒷벽 나무 루버(세로 살) · 옆벽 세로 빛 줄 · 천장 빛 판 · 부스 색 바닥 러그 · 뒤쪽 모서리 화분. 모두 보기만 하는 장식(클릭 · 충돌 없음).
const DRESS = { AI_REVIEW: 0x3fe6ff, SUPPLY: 0x4dffa6 }; // 홀로 협상실은 남색 벽 · 밝은 회색 가구로 따로 꾸민다
export function dressBooths(hall) {
  const wood = new THREE.MeshStandardMaterial({ color: 0xc8a57a, roughness: 0.7 });
  const slatGeo = new THREE.BoxGeometry(0.07, 3.28, 0.06);
  for (const [bid, color] of Object.entries(DRESS)) {
    const root = hall.getObjectByName(`BOOTH_${bid}_ROOT`);
    if (!root) continue;
    const g = new THREE.Group();
    g.name = `BOOTH_${bid}_DRESS`;
    const glowMat = new THREE.MeshBasicMaterial({ color, toneMapped: false });
    // 뒷벽 루버: 쐐기 모양 벽을 따라 세로 살을 촘촘히(살 사이로 벽이 보여 깊이감)
    const slats = new THREE.InstancedMesh(slatGeo, wood, 52);
    const m4 = new THREE.Matrix4();
    let i = 0;
    for (let x = -3.6; x <= 3.6 + 1e-6 && i < 52; x += 0.14) {
      m4.makeTranslation(x, 1.66, wallZ(x) + 0.05);
      slats.setMatrixAt(i++, m4);
    }
    slats.count = i;
    g.add(slats);
    // 옆벽 세로 빛 줄(벽마다 3개)
    for (const sx of [-1, 1]) {
      for (const z of [-1.4, -2.6, -3.8]) {
        const rib = new THREE.Mesh(new THREE.BoxGeometry(0.02, 2.6, 0.03), glowMat);
        rib.position.set(sx * (SIDE_X - 0.01), 1.55, z);
        g.add(rib);
      }
    }
    // 천장 빛 판 + 테두리
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 2.4), new THREE.MeshBasicMaterial({ color: 0xf6fbff, toneMapped: false }));
    panel.rotation.x = Math.PI / 2;
    panel.position.set(0, CEIL_Y - 0.005, -2.6);
    g.add(panel);
    for (const [w, d, x, z] of [[4.3, 0.03, 0, -1.38], [4.3, 0.03, 0, -3.82], [0.03, 2.47, -2.15, -2.6], [0.03, 2.47, 2.15, -2.6]]) {
      const e = new THREE.Mesh(new THREE.BoxGeometry(w, 0.02, d), glowMat);
      e.position.set(x, CEIL_Y - 0.01, z);
      g.add(e);
    }
    // 바닥 러그(부스 색을 흰 바닥 위에 옅게) + 빛 테두리
    const tint = new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.72);
    const rug = new THREE.Mesh(new THREE.PlaneGeometry(6.2, 3.9), new THREE.MeshStandardMaterial({ color: tint, roughness: 0.95 }));
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(0, 0.008, -2.55);
    g.add(rug);
    for (const [w, d, x, z] of [[6.2, 0.025, 0, -0.6], [6.2, 0.025, 0, -4.5], [0.025, 3.9, -3.1, -2.55], [0.025, 3.9, 3.1, -2.55]]) {
      const e = new THREE.Mesh(new THREE.BoxGeometry(w, 0.01, d), glowMat);
      e.position.set(x, 0.012, z);
      g.add(e);
    }
    // 뒤쪽 모서리 화분
    for (const sx of [-1, 1]) {
      const varieties = { AI_REVIEW: ['snake', 'rubber'], SUPPLY: ['monstera', 'snake'], REQUEST: ['rubber', 'monstera'] };
      const p = createPlant(varieties[bid][sx < 0 ? 0 : 1]);
      p.position.set(sx * 3.3, 0, wallZ(3.3) + 0.4);
      g.add(p);
    }
    g.traverse((o) => { o.raycast = () => {}; });
    mergeStatic(g);
    root.add(g);
  }
}

// ---------- 홀로 협상실 원탁 위 장식: 반투명 인물 홀로그램 + 작은 소방 드론 모형 ----------
// 간단한 도형만 쓴다(외부 이미지 · 모델 없음). 보기만 하는 장식이라 클릭 · 충돌 없음. update(dt)로 천천히 움직인다.
export function negoTableProps(hall) {
  const table = hall.getObjectByName('BOOTH_REQUEST_NEGO_TABLE');
  const root = hall.getObjectByName('BOOTH_REQUEST_ROOT');
  if (!table || !root) return null;
  const box = new THREE.Box3().setFromObject(table);
  const top = box.max.y, c = box.getCenter(new THREE.Vector3());
  const toLocal = (v) => root.worldToLocal(v.clone());
  const g = new THREE.Group();
  g.name = 'NEGO_TABLE_PROPS';
  root.add(g);
  const base = toLocal(new THREE.Vector3(c.x, top, c.z));
  g.position.copy(base);
  // 인물 홀로그램(청록, 반투명, 더하기 혼합)
  const holoMat = new THREE.MeshBasicMaterial({ color: 0x5fe3d6, transparent: true, opacity: 0.38, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  const person = new THREE.Group();
  const bodyM = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.2, 4, 12), holoMat);
  bodyM.position.y = 0.2;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.065, 16, 12), holoMat);
  head.position.y = 0.42;
  const disc = new THREE.Mesh(new THREE.CircleGeometry(0.14, 32), holoMat);
  disc.rotation.x = -Math.PI / 2; disc.position.y = 0.006;
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.14, 0.5, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0x5fe3d6, transparent: true, opacity: 0.08, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
  beam.position.y = 0.25;
  person.add(bodyM, head, disc, beam);
  person.position.x = -0.2;
  g.add(person);
  // 작은 소방 드론 모형(빨강 · 흰색 몸통 + 프로펠러 4개)
  const red = new THREE.MeshStandardMaterial({ color: 0xd8322a, roughness: 0.5 });
  const white = new THREE.MeshStandardMaterial({ color: 0xf2f2f0, roughness: 0.4 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x2c2f33, roughness: 0.6 });
  const drone = new THREE.Group();
  const hull = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.04, 0.12), red);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.012, 0.03), white);
  stripe.position.y = 0.022;
  drone.add(hull, stripe);
  const rotors = [];
  for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.012, 0.012), dark);
    arm.position.set(x * 0.07, 0, z * 0.07); arm.rotation.y = Math.atan2(z, x) * -1;
    const rotor = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.004, 16), new THREE.MeshStandardMaterial({ color: 0x9aa3ab, transparent: true, opacity: 0.6 }));
    rotor.position.set(x * 0.11, 0.02, z * 0.11);
    drone.add(arm, rotor);
    rotors.push(rotor);
  }
  const cam = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), dark); // 열화상 카메라
  cam.position.set(0, -0.03, 0.04);
  drone.add(cam);
  drone.position.set(0.2, 0.16, 0);
  g.add(drone);
  g.traverse((o) => { o.raycast = () => {}; });
  let t = 0;
  return {
    update(dt) {
      t += dt;
      person.rotation.y = t * 0.6;
      holoMat.opacity = 0.32 + 0.06 * Math.sin(t * 5) + (Math.random() < 0.02 ? -0.15 : 0);
      drone.position.y = 0.16 + 0.025 * Math.sin(t * 2.2);
      drone.rotation.y = Math.sin(t * 0.5) * 0.4;
      for (const r of rotors) r.rotation.y += dt * 40;
    },
  };
}
