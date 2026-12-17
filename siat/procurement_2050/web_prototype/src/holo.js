import * as THREE from 'three';

// 홀로그램 재질 규약(exports/README): BLEND 홀로 재질은 depthWrite=false, 겹치는 판은 renderOrder로 정렬.
// 움직임은 GLB에 없으므로 여기서 추가한다:
//  - 스캔라인: 공용 스캔라인 텍스처를 alphaMap으로 붙이고 texture.offset.y를 흘린다.
//  - 깜빡임: 가끔 짧게 opacity를 떨어뜨린다.

const RENDER_ORDER = { SCREEN: 1, LABEL: 1, HOLO_LAYER: 2, HOLO_FX: 3, HOLO_BEAM: 4, HOLO_MASCOT: 5 };
const SCROLL_SPEED = { M_Holo_Screen: 0.12, M_Holo_Layer: 0.22, M_Holo_Beam: 0.55, M_Holo_Mascot: 0.3, canvas: 0.1 };

let scanSource = null;

function makeScanCanvas() {
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 256;
  const g = c.getContext('2d');
  for (let y = 0; y < 256; y++) {
    let a = y % 4 < 2 ? 0.9 : 0.74; // 가는 주사선
    const d = Math.abs(y - 48);
    if (d < 28) a += (1 - d / 28) * 0.3; // 흐르는 밝은 띠
    const v = Math.round(Math.min(1, a) * 255);
    g.fillStyle = `rgb(${v},${v},${v})`;
    g.fillRect(0, y, 4, 1);
  }
  return c;
}

export function makeScanTexture(repeatY = 1) {
  if (!scanSource) scanSource = makeScanCanvas();
  const t = new THREE.CanvasTexture(scanSource);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1, repeatY);
  return t;
}

function orderFor(name) {
  for (const key of Object.keys(RENDER_ORDER)) if (name.startsWith(key)) return RENDER_ORDER[key];
  return 0;
}

export class HoloSystem {
  constructor() {
    this.entries = []; // { mat, scan, speed, baseOpacity, flicker }
    this.byMaterial = new Map();
    this.layerMeshes = [];
    this.billboards = [];
    this.time = 0;
  }

  // GLB의 HOLO_* / SCREEN_* / LABEL_PLATE_* 메시를 등록
  registerScene(root) {
    root.traverse((o) => {
      if (!o.isMesh) return;
      const n = o.name;
      const isHolo = n.startsWith('HOLO_') || n.startsWith('SCREEN_') || n.startsWith('LABEL_PLATE_');
      if (!isHolo) return;
      o.renderOrder = orderFor(n);
      if (n.startsWith('HOLO_LAYER_')) this.layerMeshes.push(o);
      if (o.userData.billboard === 'y_axis') this.billboards.push(o);
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) this.registerMaterial(m);
    });
  }

  registerMaterial(mat, kind = mat.name) {
    if (!mat.transparent || this.byMaterial.has(mat)) return; // M_Holo_Edge 등 불투명 재질은 depth 유지
    mat.depthWrite = false;
    const scan = makeScanTexture(kind === 'M_Holo_Beam' ? 3 : 1);
    scan.offset.y = Math.random();
    mat.alphaMap = scan;
    mat.needsUpdate = true;
    const e = { mat, scan, speed: SCROLL_SPEED[kind] ?? 0.15, baseOpacity: mat.opacity, flicker: 0 };
    this.entries.push(e);
    this.byMaterial.set(mat, e);
    return e;
  }

  setLayersVisible(v) {
    for (const m of this.layerMeshes) m.visible = v;
  }

  update(dt, camera) {
    this.time += dt;
    for (const e of this.entries) {
      e.scan.offset.y = (e.scan.offset.y - e.speed * dt) % 1;
      if (e.flicker > 0) {
        e.flicker -= dt;
        e.mat.opacity = e.baseOpacity * (0.35 + 0.45 * Math.random());
        if (e.flicker <= 0) e.mat.opacity = e.baseOpacity;
      } else if (Math.random() < dt * 0.07) {
        e.flicker = 0.05 + Math.random() * 0.16;
      }
    }
    // Y축 빌보드: 평면은 로컬 +Z를 향하므로 카메라 쪽으로 yaw만 돌린다.
    const camPos = camera.getWorldPosition(_v);
    for (const o of this.billboards) {
      const p = o.getWorldPosition(_w);
      const yaw = Math.atan2(camPos.x - p.x, camPos.z - p.z);
      const parentYaw = o.parent ? _e.setFromQuaternion(o.parent.getWorldQuaternion(_q), 'YXZ').y : 0;
      o.rotation.set(0, yaw - parentYaw, 0);
    }
  }
}

const _v = new THREE.Vector3();
const _w = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
