import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { smartPalette, restyleWarehouse, dressWarehouse } from './smartstyle.js';
import { softBox } from './interior-kit.js';
import { PackingArm } from './logistics-robot.js';
import { PhysicalFlow } from './physical-flow.js';
import { mergeStatic } from './staticmerge.js';
import { EXPANDED_WORKSHOP, WORKSHOP_STATION_Z, WORKSHOP_BELT_Z } from './workshop-plan.js';
import { workshopAsset } from './workshop-assets.js';
import { layoutWorkshopFloor } from './workshop-floor.js';

// 스마트 창고 배치 — 레퍼런스 사진(물류센터)처럼 구조를 바꾼다. 창고 GLB 원본은 그대로 두고, 불러온 뒤 코드로 옮긴다.
//  오른쪽: 비축 수납 A~D와 넓은 퀘스트 통로. 왼쪽: 자율 보관 모듈과 소형 로봇팔 작업 셀 2개.
//  PhysicalFlow는 보관 위치의 같은 상자를 운반 → 집게 → 벨트 → 출고 받침까지 이동시킨다.
//  예전 창고로 바로 돌아가기: 주소 뒤에 ?wh=old 를 붙이면 이 배치를 건너뛴다(예: http://localhost:5173/?wh=old).
export const SMART_LAYOUT = new URLSearchParams(location.search).get('wh') !== 'old';

// 선반은 오른쪽에 두고 폭을 65%로 줄인다. 충돌 모델 기준 줄 사이 최소 2.1m.
export const RACK_NEW_X = EXPANDED_WORKSHOP ? [18, 12.8, 7.6, 2.4] : [13.6, 9.7, 5.8, 1.9]; // A, B, C, D
const RACK_HALF = 1.7; // 이 폭 안의 물건은 그 선반에 붙은 것으로 본다(선반 반폭 1.3 + 여유)

// 로봇 격자: 오른쪽에 두 블록. 선반 옆(x 1.0, 나르미는 x 0) · 블록 사이(x 7) · 오른쪽 벽 옆(x 15.25)이 운반 로봇 통로
const GRID_BLOCKS = EXPANDED_WORKSHOP ? [[5.6,8.7],[10.6,14.6]] : [[4.8, 8.2], [10.6, 14.6]];
const GRID_Z = [-12.8, 2.0];
const CROSS_AISLE = [-6.4, -3.6]; // 로봇 정비용 가로 통로도 2.8m 확보
const BIN = 0.9, PITCH = 1.04;

const ST_X = [6.2, 12.2];
const ZONES = [
  { name: '③ 비축 랙', rect: [0.4, -11.0, 15.8, 3.0], label: [7.75, 6.9, -4], color: '#ff8a3d' },
  { name: '④ 자율 물류 구역', rect: [-15.6, -13.0, -4.0, 2.2], label: [-10, 3.2, -7.5], color: '#76b8b4' },
];

export function layoutSmartWarehouse(root, colliders) {
  root.updateMatrixWorld(true); colliders.updateMatrixWorld(true);
  moveRacks(root, colliders);
  restyleWarehouse(root); // 바닥 · 벽 · 선반 재질을 업무공간 시안 느낌으로
  const g = new THREE.Group();
  g.name = 'SMART_LAYOUT';
  // 자동화는 그룹 전체를 왼쪽으로 반전한다. 내부 로봇·팔 경로는 로컬 좌표로 함께 이동한다.
  g.scale.x = -1;
  root.add(g);
  const solid = (name, w, h, d, x, y, z) => { // 보이지 않는 충돌 상자
    const c = new THREE.Mesh(new THREE.BoxGeometry(w, h, d));
    c.name = `COL_SMART_${name}`; c.position.set(-x, y + h / 2, z);
    c.userData = { kind: 'static', collider: 'box' };
    colliders.add(c);
  };
  const box = (w, h, d, mat, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); b.position.set(x, y + h / 2, z); b.castShadow = true; b.receiveShadow = true; g.add(b); return b; };

  zonesAndSigns(root);
  dressWarehouse(root);
  const grid = robotGrid(g, solid);
  const stations = [];

  // ---------- ⑤ 스테이션: 샴페인 프레임 + 작업대 + 관절형 포장 로봇팔 ----------
  const P = smartPalette();
  ST_X.forEach((x, i) => {
    const stage=new THREE.Group();stage.name=`WORKSHOP_STATION_${i}`;stage.position.z=WORKSHOP_STATION_Z-3.52;g.add(stage);
    softBox(stage, [1.45, 0.82, 0.7], [x, 0.41, 3.52], P.pearl, 0.16);
    softBox(stage, [1.4, 0.055, 0.69], [x, 0.85, 3.52], P.metal, 0.025);
    box(1.32, 0.025, 0.02, P.warm, x, 0.12, WORKSHOP_STATION_Z+.36);
    // 상자는 여기에 잠깐 놓이며 별도 복제품을 만들지 않는다.
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.3), stationScreen(i)); // 작업 화면(남색 홀로그램)
    screen.scale.x = -1; // 위치 반전 후에도 글자가 거꾸로 보이지 않게 한다.
    screen.position.set(x + 0.45, 1.13, 3.3); screen.rotation.y = Math.PI; screen.rotation.x = 0.25; g.add(screen);
    solid(`STATION_${i}`, 1.45, 0.85, 0.7, x, 0, WORKSHOP_STATION_Z);
    const arm = new PackingArm(g, x + 0.35, WORKSHOP_STATION_Z-.17);
    stations.push({ x, arm, index: i, outputCount: 0,z:WORKSHOP_STATION_Z,beltZ:WORKSHOP_BELT_Z });
    screen.position.z+=WORKSHOP_STATION_Z-3.52;
    g.add(signSprite(`ST-0${i + 1}`, '#d6bd94', [x + 0.45, 1.38, WORKSHOP_STATION_Z-.17], 0.52, true));
  });

  // ---------- ⑥ 컨베이어: 스테이션 앞 벨트 두 줄(가운데 통로는 비운다) ----------
  for (const x of ST_X) {
    const w = 1.9, z = WORKSHOP_BELT_Z;
    const detailed=workshopAsset('CONVEYOR');
    if(detailed){detailed.position.set(x+.05,0,z);g.add(detailed);}
    if(!detailed){
    softBox(g, [w, 0.16, 0.55], [x + 0.05, 0.54, z], P.graphite, 0.035);
    for (const sx of [-0.7, 0.7]) box(0.07, 0.46, 0.42, P.metal, x + sx, 0, z);
    for (const sz of [-1, 1]) box(w, 0.045, 0.025, P.metal, x + 0.05, 0.64, z + sz * 0.29);
    for (let dx = -0.85; dx <= 0.95; dx += 0.1) {
      const roller = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.5, 10), P.metal);
      roller.rotation.x = Math.PI / 2; roller.position.set(x + dx, 0.62, z); g.add(roller);
    }
    }
    solid(`BELT_${x}`, w, 0.65, 0.6, x + 0.05, 0, z);
    softBox(g, [0.75, 0.25, 0.7], [x + 1.3, 0.125, z], P.pearl, 0.10);
    solid(`OUTPUT_${x}`, 0.75, 0.25, 0.7, x + 1.3, 0, z);
  }
  dressModularDepot(g, solid);
  layoutWorkshopFloor(root,colliders);
  return new PhysicalFlow(g, grid, stations,colliders);
}

// ---------- ③ 선반 4줄 옮기기 ----------
// 선반 · 물품은 재질별로 합쳐진 메시라(한 메시에 4줄이 다 들어 있음) 꼭짓점마다 어느 줄인지 보고 그 줄만큼 x로 민다.
// 이름판 · 화면 · 소품 · 충돌 상자는 물체째로 민다. 물품 목록 · 재고 상자 · 선반 이름표는 게임이 이 위치를 읽어서 만든다.
function moveRacks(root, colliders) {
  const oldX = 'ABCD'.split('').map((z) => {
    const c = colliders.getObjectByName(`COL_WH_RACK_${z}`);
    return c ? new THREE.Box3().setFromObject(c).getCenter(new THREE.Vector3()).x : null;
  });
  if (oldX.some((x) => x === null)) return;
  const dxAt = (x) => { const i = oldX.findIndex((ox) => Math.abs(x - ox) < RACK_HALF); return i < 0 ? 0 : RACK_NEW_X[i] - oldX[i]; };

  // 꼭짓점 단위로 밀기(WH_RACKS · WH_CARGO · 선반 바닥 표시)
  const meshes = [];
  for (const name of ['WH_RACKS', 'WH_CARGO', 'WH_FLOOR_MARKS_1']) root.getObjectByName(name)?.traverse((o) => { if (o.isMesh) meshes.push(o); });
  const v = new THREE.Vector3(), inv = new THREE.Matrix4();
  for (const mesh of meshes) {
    const pos = mesh.geometry.attributes.position;
    inv.copy(mesh.matrixWorld).invert();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
      if (v.z > 3.4) continue; // 선반 앞쪽 바깥(작업 구역)의 표시는 그대로
      const dx = dxAt(v.x);
      if (!dx) continue;
      const rackIndex = oldX.findIndex(ox => Math.abs(v.x - ox) < RACK_HALF);
      // 깊은 랙을 65% 폭으로 줄여 물품·선반·충돌체 사이에 실제 보행 여유를 확보한다.
      v.x = RACK_NEW_X[rackIndex] + (v.x - oldX[rackIndex]) * 0.65; v.applyMatrix4(inv);
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    pos.needsUpdate = true;
    mesh.geometry.computeBoundingBox(); mesh.geometry.computeBoundingSphere();
  }

  // 물체째로 밀기
  const objs = [];
  root.children.forEach((o) => { if (/^SCREEN_WH_ZONE_|^HOLO_FX_WH_ZONE_|^PROP_/.test(o.name)) objs.push(o); });
  colliders.children.forEach((o) => { if (/^COL_WH_RACK_/.test(o.name)) objs.push(o); });
  // 선반 앞에 걸려 있던 '① 수납장에서 찾기' 안내판(양면 두 장)도 선반 구역 가운데 통로 앞으로
  root.getObjectByName('QUEST_WORK_AREA')?.children.forEach((o) => {
    const c = new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3());
    if (o.material?.map && c.z < 3.5 && Math.abs(c.x + 3.5) < 2) { o.position.x += 7.75 - c.x; o.position.z += 3.4 - c.z; o.updateMatrixWorld(true); }
  });
  for (const o of objs) {
    const c = new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3());
    if (/^PROP_/.test(o.name) && c.z > 3.4) continue; // 선반 위 소품만
    const dx = dxAt(c.x);
    if (dx) {
      const i = oldX.findIndex(ox => Math.abs(c.x - ox) < RACK_HALF);
      o.position.x += RACK_NEW_X[i] + (c.x - oldX[i]) * 0.65 - c.x;
      o.scale.x *= 0.65;
      o.updateMatrixWorld(true);
    }
  }
}

// ---------- ④ 로봇 격자 ----------
function robotGrid(g, solid) {
  const slots = [];
  const [z0, z1] = GRID_Z;
  for (const [x0, x1] of GRID_BLOCKS) {
    for (let x = x0 + BIN / 2 + 0.05; x <= x1 - BIN / 2; x += PITCH) {
      for (let z = z0 + BIN / 2; z <= z1 - BIN / 2; z += PITCH) {
        if (z + BIN / 2 > CROSS_AISLE[0] && z - BIN / 2 < CROSS_AISLE[1]) continue;
        const h = 1; // 낮은 자동화 보관 모듈: 반대편 로봇 동작까지 보이게 한다
        for (let k = 0; k < h; k++) slots.push([x, 0.02 + k * 0.6, z]);
      }
    }
  }
  const bins = new THREE.InstancedMesh(new RoundedBoxGeometry(BIN, 0.56, BIN, 2, 0.05), smartPalette().bin, slots.length);
  bins.name = 'SMART_BINS';
  const tmp = new THREE.Object3D();
  slots.forEach(([x, y, z], i) => { tmp.position.set(x, y + 0.28, z); tmp.updateMatrix(); bins.setMatrixAt(i, tmp.matrix); });
  bins.castShadow = true; bins.receiveShadow = true;
  g.add(bins);
  // 가로 통로에 맞닿은 두 줄(북쪽 · 남쪽)의 상자 더미만 로봇이 꺼낸다. 더미 = 같은 x · z에 쌓인 상자 번호들(아래 → 위)
  const zs = [...new Set(slots.map((s) => s[2]))];
  const northZ = Math.max(...zs.filter((z) => z + BIN / 2 <= CROSS_AISLE[0] + 1e-6));
  const southZ = Math.min(...zs.filter((z) => z - BIN / 2 >= CROSS_AISLE[1] - 1e-6));
  const stacks = new Map();
  slots.forEach(([x, , z], i) => {
    if (z !== northZ && z !== southZ) return;
    const key = `${x.toFixed(2)}|${z}`;
    if (!stacks.has(key)) stacks.set(key, { x, z, side: z === northZ ? -1 : 1, idx: [], out: [], busy: false });
    stacks.get(key).idx.push(i);
  });
  const sources = [...stacks.values()].map(c => ({
    position: new THREE.Vector3(c.x, 0.76, c.z), side: c.side > 0 ? -1 : 1,
    station: c.x < 9 ? 0 : 1,
  }));
  for (const [x0, x1] of GRID_BLOCKS) {
    for (const [a, b] of [[z0, CROSS_AISLE[0]], [CROSS_AISLE[1], z1]]) solid('GRID', x1 - x0, 0.6, b - a, (x0 + x1) / 2, 0, (a + b) / 2);
  }
  return { sources };
}

function dressModularDepot(parent, solid) {
  const P = smartPalette(), g = new THREE.Group(); g.name = 'MODULAR_DEPOT_ARCHITECTURE'; parent.add(g);
  const box = (size, at, mat) => { const m = new THREE.Mesh(new THREE.BoxGeometry(...size), mat); m.position.set(...at); m.castShadow = true; m.receiveShadow = true; g.add(m); return m; };
  RACK_NEW_X.forEach((worldX, i) => {
    const x = -worldX;
    box([1.9, 0.12, 13], [x, 6.6, -5.2], P.pearl);
    for (const s of [-1, 1]) box([0.025, 0.025, 12.5], [x + s * 0.88, 6.5, -5.2], P.warm);
    parent.add(signSprite(`${'ABCD'[i]} · 비축 수납`, '#c2a77c', [x, 4.5, 2.3], 1.7, true));
  });
  for (const x of [0.2, 3.6]) box([0.035, 0.008, 19], [x, 0.027, -3.5], P.cyan);
  for (const [a,b] of [[-12.8, CROSS_AISLE[0]], [CROSS_AISLE[1], 1.5]]) {
    const len = b-a, z=(a+b)/2;
    box([0.035, 1.25, len], [3.95, 1.18, z], P.glass);
    box([0.045, 0.045, len], [3.95, 1.82, z], P.bronze);
    solid(`GLASS_${a}`, 0.08, 1.85, len, 3.95, 0, z);
  }
  for (const x of ST_X) {
    softBox(g, [2.05, 0.09, 0.85], [x, 3.1, WORKSHOP_STATION_Z+.03], P.pearl, 0.04);
    box([1.9, 0.02, 0.04], [x, 3.04, WORKSHOP_STATION_Z+.43], P.warm);
  }
  mergeStatic(g);
}

function zonesAndSigns(root) {
  root.add(signSprite('자율 물류 · 검수 / 포장', '#7baba7', [-9.5, 3.55, 1.6], 3));
  // 기존 입고·검수·출고 간판은 유지하고 중복 공중 팻말을 만들지 않는다.
  for (const zone of ZONES.slice(0,2)) {
    const [x0,z0,x1,z1]=zone.rect;
    const material = new THREE.MeshBasicMaterial({color: zone.color, toneMapped:false});
    for (const [w,d,x,z] of [[x1-x0,0.025,(x0+x1)/2,z0],[x1-x0,0.025,(x0+x1)/2,z1],[0.025,z1-z0,x0,(z0+z1)/2],[0.025,z1-z0,x1,(z0+z1)/2]]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w,d),material); m.rotation.x=-Math.PI/2; m.position.set(x,0.03,z); root.add(m);
    }
  }
}

// 고정된 실제 간판: 카메라를 따라 커지거나 돌아가며 다른 글씨를 가리지 않는다.
function signSprite(text, color, [x,y,z], width=2.4, mirrored=false) {
  const c=document.createElement('canvas'); c.width=768; c.height=160;
  const ctx=c.getContext('2d'); ctx.fillStyle='#f0f0e9'; ctx.fillRect(0,0,768,160);
  ctx.fillStyle=color; ctx.fillRect(0,151,768,9);
  ctx.fillStyle='#233b40'; ctx.font='700 65px Pretendard, "Malgun Gothic", sans-serif'; ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.fillText(text,384,78);
  const texture=new THREE.CanvasTexture(c); texture.colorSpace=THREE.SRGBColorSpace; texture.anisotropy=8;
  if(mirrored) {texture.repeat.x=-1; texture.offset.x=1;}
  const m=new THREE.Mesh(new THREE.PlaneGeometry(width,width*160/768),new THREE.MeshBasicMaterial({map:texture,toneMapped:false,side:THREE.DoubleSide}));
  m.name='SMART_FIXED_SIGN'; m.position.set(x,y,z); return m;
}

function stationScreen(i) {
  const c=document.createElement('canvas'); c.width=256;c.height=180;const ctx=c.getContext('2d');
  ctx.fillStyle='#142d38';ctx.fillRect(0,0,256,180);
  ctx.fillStyle='#f1eee4';ctx.font='700 30px Pretendard, sans-serif';ctx.fillText(`CELL 0${i+1}`,20,48);
  ctx.fillStyle='#7ac7bd';ctx.fillRect(20,80,210,8);
  ctx.font='500 25px Pretendard, sans-serif';ctx.fillText('AI SORTING',20,135);
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({map:t,toneMapped:false,side:THREE.DoubleSide});
}
