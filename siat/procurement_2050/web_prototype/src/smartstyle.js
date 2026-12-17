import * as THREE from 'three';
import { createSurfaceLibrary, finishMaterial, planarFloorUV } from './future-materials.js';
import { contactShadow } from './interior-kit.js';
import { WORKSHOP_EXTENSION, EXPANDED_WORKSHOP } from './workshop-plan.js';

// 스마트 창고 그래픽 — 업무공간(로비) 시안과 같은 느낌으로 맞춘다:
//  흰 대리석 바닥 · 진주색 벽 · 샴페인 금속 · 따뜻한 간접등 띠 · 남색 반투명 홀로그램 패널.
//  창고 물품(WH_CARGO)의 재질은 물품 종류 판별에 쓰이므로 절대 바꾸지 않는다.

let palette;
export function smartPalette() {
  if (palette) return palette;
  const s = createSurfaceLibrary();
  palette = {
    floor: finishMaterial(new THREE.MeshPhysicalMaterial({ name: 'SW_Floor', color: 0xd6dbda, roughness: 0.3, metalness: 0.05, clearcoat: 0.6 }), s.stone, { bump: 0.01, color: true }),
    pearl: finishMaterial(new THREE.MeshPhysicalMaterial({ name: 'SW_Pearl', color: 0xeef2f0, roughness: 0.3, metalness: 0.08, clearcoat: 0.5 }), s.stone, { bump: 0.003 }),
    metal: finishMaterial(new THREE.MeshStandardMaterial({ name: 'SW_Metal', color: 0xc9cfd1, roughness: 0.28, metalness: 0.75 }), s.metal, { bump: 0.006 }),
    bronze: finishMaterial(new THREE.MeshStandardMaterial({ name: 'SW_Bronze', color: 0xc2a77c, roughness: 0.3, metalness: 0.8 }), s.metal, { bump: 0.004 }),
    rack: new THREE.MeshPhysicalMaterial({ name: 'SW_RackWhite', color: 0xf1f3f1, roughness: 0.35, clearcoat: 0.4 }),
    graphite: new THREE.MeshStandardMaterial({ name: 'SW_Graphite', color: 0x1d2c35, roughness: 0.42, metalness: 0.35 }),
    warm: new THREE.MeshBasicMaterial({ name: 'SW_WarmGlow', color: new THREE.Color(0xffd9a1).multiplyScalar(1.25), toneMapped: false }),
    cyan: new THREE.MeshBasicMaterial({ name: 'SW_CyanGlow', color: new THREE.Color(0x57e5ee).multiplyScalar(1.2), toneMapped: false }),
    bin: new THREE.MeshPhysicalMaterial({ name: 'SW_Bin', color: 0x638a8d, roughness: 0.32, metalness: 0.12, clearcoat: 0.45 }),
    kraft: new THREE.MeshStandardMaterial({ name: 'SW_Parcel', color: 0xc9a274, roughness: 0.85 }),
    teal: finishMaterial(new THREE.MeshStandardMaterial({ name: 'SW_Teal', color: 0x2f7f86, roughness: 0.6 }), s.fabric, { bump: 0.006 }),
    glass: new THREE.MeshPhysicalMaterial({ name: 'SW_Glass', color: 0xbfe0e4, roughness: 0.06, transparent: true, opacity: 0.16, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false }),
  };
  return palette;
}

// 창고 GLB의 건축 재질을 시안 재질로 바꾼다(메시마다 재질을 갈아 끼움 · 원본 재질 객체는 그대로)
const SWAP = { M_WH_Concrete: 'floor', M_WH_Panel: 'pearl', M_WH_Steel: 'metal', M_Accent_Amber: 'bronze' };
export function restyleWarehouse(root) {
  const P = smartPalette();
  const racks = root.getObjectByName('WH_RACKS');
  root.traverse((o) => {
    if (!o.isMesh || Array.isArray(o.material)) return;
    o.receiveShadow = true;
    if (!/ROOF|LIGHT|FLOOR|WALL/.test(o.name)) o.castShadow = true;
    for (let p = o; p; p = p.parent) if (p.name === 'WH_CARGO' || p.name === 'SMART_LAYOUT') return;
    const key = SWAP[o.material.name];
    let inRack = false;
    for (let p = o; p; p = p.parent) if (p === racks) inRack = true;
    if (inRack && /Graphite|Navy/.test(o.material.name)) { o.material = P.rack; return; } // 선반 가로보: 흰 분체도장
    if (!key) return;
    o.material = P[key];
    if (key === 'floor') planarFloorUV(o);
  });
}

// 벽 간접등 · 공정 안내 홀로그램 · 화분 · 조명
export function dressWarehouse(g) {
  const P = smartPalette();
  const box = (w, h, d, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); g.add(m); return m; };
  // 따뜻한 간접등: 벽 위쪽(금빛) + 바닥 걸레받이(청록) — 로비와 같은 두 줄
  const side = EXPANDED_WORKSHOP ? 6 : 0;
  for (const x of [-15.82-side, 15.82+side]) { box(0.06, 0.07, 25.6, P.warm, x, 6.6, -1); box(0.05, 0.04, 25.6, P.cyan, x, 0.09, -1); }
  box(31.6+side*2, 0.07, 0.06, P.warm, 0, 6.6, -13.82);
  box(31.6+side*2, 0.04, 0.05, P.cyan, 0, 0.09, -13.82);
  // 공정 안내 패널(남쪽 벽 안쪽, 하역문 위): 입고 → 검수 → 비축 → 로봇 운반 → 포장 → 출고
  const panel = processPanel();
  panel.position.set(0, 6.9, 11.72+WORKSHOP_EXTENSION); panel.rotation.y = Math.PI;
  g.add(panel);
  // 화분: 스테이션 양 끝과 입구 쪽(시안의 식물 느낌)
  for (const [x, z] of [[-15.25-side, 5.8], [-15.25-side, -12.5], [15.25+side, -12.5]]) g.add(planter(x, z));
  // 조명: 차가운 회색 창고 대신 밝고 따뜻한 낮 조명
  const fill = new THREE.HemisphereLight(0xf6fbff, 0x85999b, 0.45); g.add(fill);
  const key = new THREE.DirectionalLight(0xffefd5, 1.1);
  key.position.set(8, 7.8, 6); key.target.position.set(0, 0, -4);
  key.castShadow = true; key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -23, right: 23, top: 23, bottom: -23, near: 0.1, far: 60 });
  key.shadow.bias = -0.0003; key.shadow.normalBias = 0.04;
  g.add(key, key.target);
  for (const [x, z] of [[-8, -6], [8, -6], [0, 4]]) { const l = new THREE.PointLight(0xfff6ea, 10, 18, 2); l.position.set(x, 7.2, z); g.add(l); }
  if(WORKSHOP_EXTENSION)for(const x of [-9,9])for(const z of [13,21]){const light=new THREE.PointLight(0xfff5df,14,19,2);light.position.set(x,6.8,z);g.add(light);}
}

function planter(x, z) {
  const P = smartPalette();
  const g = new THREE.Group(); g.position.set(x, 0, z); g.name = 'SMART_PLANT';
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.34, 0.6, 28), P.pearl); pot.position.y = 0.3; g.add(pot);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.02, 6, 40), P.bronze); rim.rotation.x = Math.PI / 2; rim.position.y = 0.6; g.add(rim);
  const leaf = new THREE.MeshStandardMaterial({ color: 0x4f8a4a, roughness: 0.75 });
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4, r = 0.12 + (i % 3) * 0.08;
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.26 - (i % 3) * 0.04, 10, 8), leaf);
    m.scale.set(1, 1.5, 0.6); m.position.set(Math.cos(a) * r, 0.85 + (i % 4) * 0.18, Math.sin(a) * r); m.rotation.y = a;
    g.add(m);
  }
  contactShadow(g, 1.2, 1.2, [0, 0.02, 0]);
  return g;
}

// 시안의 "조달 업무 프로세스" 판처럼: 남색 반투명 판 + 단계 카드 6장 + 화살표
function processPanel() {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 512;
  const g = c.getContext('2d');
  const F = 'Pretendard, "Malgun Gothic", sans-serif';
  g.fillStyle = 'rgba(14,38,58,0.9)'; rr(g, 8, 8, 2032, 496, 40); g.fill();
  g.strokeStyle = 'rgba(120,230,240,0.85)'; g.lineWidth = 6; rr(g, 8, 8, 2032, 496, 40); g.stroke();
  g.fillStyle = '#ffffff'; g.font = `800 64px ${F}`; g.fillText('스마트 비축 창고 · 물품 흐름', 70, 110);
  g.fillStyle = 'rgba(190,235,245,0.85)'; g.font = `500 34px ${F}`; g.fillText('자율 운반 로봇과 AI 로봇팔이 검수부터 포장까지 함께 처리해요', 72, 165);
  const steps = [['입고', '#3fe6ff'], ['검수', '#ffb547'], ['비축', '#ff8a3d'], ['로봇 운반', '#4d9bff'], ['포장', '#f4d03f'], ['출고', '#4dffa6']];
  steps.forEach(([t, col], i) => {
    const x = 70 + i * 322, y = 220;
    g.fillStyle = 'rgba(30,70,98,0.85)'; rr(g, x, y, 250, 230, 26); g.fill();
    g.strokeStyle = col; g.lineWidth = 5; rr(g, x, y, 250, 230, 26); g.stroke();
    g.fillStyle = col; g.beginPath(); g.arc(x + 125, y + 80, 44, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#0e263a'; g.font = `800 50px ${F}`; g.textAlign = 'center'; g.fillText(String(i + 1), x + 125, y + 98);
    g.fillStyle = '#ffffff'; g.font = `700 44px ${F}`; g.fillText(t, x + 125, y + 190);
    g.textAlign = 'left';
    if (i < steps.length - 1) { g.fillStyle = 'rgba(160,230,240,0.9)'; g.font = `800 48px ${F}`; g.fillText('›', x + 270, y + 130); }
  });
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(12, 3), new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false }));
  m.name = 'SMART_PROCESS_PANEL'; m.raycast = () => {};
  return m;
}

export function rr(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
