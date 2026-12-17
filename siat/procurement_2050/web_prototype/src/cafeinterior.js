import { modernInterior, interiorMaterials, softBox, oval, upholsteredSeat } from './interior-kit.js';
import { raisedText } from './future-booth.js';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createPlant } from './plant.js';

// 기존 코너 벤치와 화분은 새 카페 좌석으로 대체한다. 원본 파일은 건드리지 않는다.
export function prepareCafeCorner(visual, collision) {
  for (const tree of [visual, collision]) {
    for (const name of ['BENCH_W', 'PLANTER_SW', 'COL_BENCH_W', 'COL_PLANTER_SW']) {
      tree.getObjectByName(name)?.removeFromParent();
    }
  }
}

export function dressRobotCafe(cafe, box, cyl) {
  const { root, materials: M } = cafe;
  const blockers = [];
  const block = (x, z, radius, top) => blockers.push({ x, z, radius, top }); // top: 뛰어 올라설 수 있는 윗면 높이(없으면 못 넘음)
  const F = modernInterior ? interiorMaterials() : null;
  // 창가 햇빛이 반들거리는 돌 바닥 · 탁자에 맺혀 번지지 않도록 카페 돌은 조금 무광으로 쓴다.
  const stone = F ? Object.assign(F.stone.clone(), { roughness: 0.72 }) : new THREE.MeshStandardMaterial({ color: 0x797c74, roughness: 0.95 });
  const fabric = F?.fabric ?? new THREE.MeshStandardMaterial({ color: 0x40625c, roughness: 1 });
  const warm = new THREE.MeshBasicMaterial({ color: 0xffdda1, toneMapped: false });
  const glass = new THREE.MeshStandardMaterial({ color: 0xa1e1dd, transparent: true, opacity: 0.14, depthWrite: false, roughness: 0.15, side: THREE.DoubleSide });
  // 로비 바닥과 구분되는 매장 영역. 단차는 없어 걸려 넘어지지 않는다.
  box('CAFE_FLOOR', [6.9, 0.025, 5.8], [0, 0.015, -1.4], stone);
  if (!modernInterior) for (let x = -3; x <= 3; x += 0.6) box('CAFE_FLOOR_JOINT', [0.012, 0.004, 5.7], [x, 0.03, -1.4], M.navy);
  // 둥근 캐노피와 뒤쪽 기둥이 카페 전체를 하나의 건축 요소로 묶는다.
  if (!modernInterior) {
  box('CAFE_CANOPY', [6.8, 0.22, 3.1], [0, 3.35, -0.35], M.cream);
  box('CAFE_CANOPY_INSET', [6.35, 0.045, 2.7], [0, 3.22, -0.35], M.navy);
  for (const x of [-3.12, 3.12]) {
    box('CAFE_FRAME_COLUMN', [0.17, 3.3, 0.17], [x, 1.65, 0.86], M.navy);
    box('CAFE_COLUMN_LIGHT', [0.02, 2.6, 0.02], [x, 1.7, 0.76], M.cyan);
    block(x, 0.86, 0.2);
  }
  box('CAFE_CANOPY_FRONT_LIGHT', [6.35, 0.018, 0.025], [0, 3.23, -1.86], warm);
  for (const x of [-2.3, 0, 2.3]) {
    const light = new THREE.Mesh(new THREE.CircleGeometry(0.12, 18), warm);
    light.rotation.x = Math.PI / 2; light.position.set(x, 3.19, -0.3); root.add(light);
  }
  } else {
    oval(root, 3.65, 2.55, 0.18, [0, 3.5, -0.85], F.ivory);
    oval(root, 3.57, 2.47, 0.055, [0, 3.43, -0.85], F.bronze, 0.18);
    oval(root, 3.46, 2.36, 0.022, [0, 3.39, -0.85], F.glow, 0.055);
    for (const x of [-3.12, 3.12]) {
      softBox(root, [0.13, 3.43, 0.13], [x, 1.72, 0.86], F.bronze); block(x, 0.86, 0.2);
    }
    softBox(root, [3.3, 0.65, 0.12], [0, 3.08, -2.8], F.ivory);
    const letters = raisedText('구름 한 잔', F.dark, 1.6, 0.015);
    letters.rotation.y = Math.PI; letters.position.set(0, 3.15, -2.88); root.add(letters);
    cafe.sign('CLOUD COFFEE  /  ROBOT BAR', 0, 2.88, -2.88, 2.3, 0.12);
    // Fluted bronze fronts give the counter depth under the continuous stone worktop.
    for (let x = -2.86; x < 2.9; x += 0.12) softBox(root, [0.035, 0.65, 0.025], [x, 0.53, -0.47], F.bronze, 0.01);
    softBox(root, [6.32, 0.07, 1.08], [0, 1.005, 0], F.stone);
  }
  // 옆면이 투명한 제조 구역. 뒤쪽에는 나무 세로 장식과 수납장을 배치한다.
  box('CAFE_BACK_WALL', [6.3, 2.05, 0.1], [0, 1.73, 0.92], M.navy);
  for (let x = -3; x <= 3; x += 0.18) box('CAFE_BACK_SLAT', [0.045, 1.8, 0.035], [x, 1.68, 0.85], M.wood);
  for (const x of [-2.45, 2.45]) {
    box('CAFE_BACK_CABINET', [1, 0.8, 0.38], [x, 0.6, 0.7], M.cream);
    for (const y of [1.45, 2.05]) {
      box('CAFE_DISPLAY_SHELF', [0.85, 0.045, 0.25], [x, y, 0.7], M.metal);
      for (const dx of [-0.22, 0, 0.22]) cafe.cup(root, x + dx, y + 0.025, 0.65);
    }
  }
  for (const x of [-2.98, 2.98]) box('CAFE_SAFETY_GLASS', [0.025, 1.4, 1.16], [x, 1.76, 0.18], glass);
  // 실제 매장처럼 주문 / 제조 / 수령을 분리한다. 화면은 큰 메뉴 3개만 표시한다.
  if (!modernInterior) cafe.sign('구름 한 잔', 0, 3.35, -1.93, 2.4, 0.34);
  cafe.sign('ROBOT COFFEE LAB', 0, 3.05, 0.78, 2.8, 0.2);
  cafe.sign('아메리카노   /   라테   /   디카페인', 0, 2.49, 0.8, 3.8, 0.33);
  cafe.sign('01 주문', -2.55, 1.12, -1.05, 0.72, 0.18);
  cafe.sign('02 로봇 제조', -0.1, 1.15, -0.56, 1, 0.17);
  cafe.sign('03 드론 픽업', 1.4, 1.15, -0.56, 1.05, 0.17);
  box('CAFE_ORDER_STAND', [0.66, 1.05, 0.52], [-2.65, 0.525, -1.3], M.cream);
  const screen = cafe.sign('터치 주문 · 메뉴 3종', -2.65, 1.25, -1.48, 0.72, 0.44);
  screen.rotation.x = -0.2;
  block(-2.65, -1.3, 0.5, 1.05);
  // 왼쪽은 긴 창가 벤치, 오른쪽은 작은 테이블. 가운데는 주문/수령 통로다.
  const sofa = modernInterior ? upholsteredSeat(root, 2.15) : new THREE.Group(); sofa.name = 'CAFE_WINDOW_SOFA';
  sofa.position.set(-2.5, 0, -3.15); sofa.rotation.y = -Math.PI / 2;
  const cushion = (size, at) => {
    const mesh = new THREE.Mesh(new RoundedBoxGeometry(...size, 3, 0.07), fabric);
    mesh.position.set(...at); sofa.add(mesh);
  };
  if (!modernInterior) {
  box('CAFE_SOFA_BASE', [2.15, 0.22, 0.74], [0, 0.24, 0], M.wood, sofa);
  cushion([2.1, 0.18, 0.69], [0, 0.44, -0.02]);
  cushion([2.15, 0.56, 0.18], [0, 0.71, 0.32]);
  }
  root.add(sofa);
  for (const z of [-3.9, -3.2, -2.5]) block(-2.5, z, 0.5, 0.53); // 좌판 높이
  for (const z of [-3.7, -2.55]) {
    cyl(0.38, 0.055, [-1.53, 0.68, z], F ? stone : M.wood);
    cyl(0.045, 0.64, [-1.53, 0.33, z], M.metal);
    cyl(0.24, 0.04, [-1.53, 0.04, z], M.navy);
    block(-1.53, z, 0.4, 0.71);
  }
  cyl(0.57, 0.065, [2.4, 0.76, -3.55], F ? stone : M.wood);
  cyl(0.06, 0.72, [2.4, 0.36, -3.55], M.metal);
  block(2.4, -3.55, 0.6, 0.79);
  for (const [x, z] of [[1.6, -3.9], [3.05, -3.1]]) {
    cyl(0.25, 0.13, [x, 0.47, z], fabric);
    if (modernInterior) {
      const back = softBox(root, [0.5, 0.4, 0.14], [x, 0.72, z + (z < -3.5 ? -0.22 : 0.22)], fabric, 0.065);
      back.rotation.y = z < -3.5 ? Math.PI : 0;
    }
    cyl(0.04, 0.39, [x, 0.22, z], M.metal);
    cyl(0.22, 0.035, [x, 0.035, z], M.navy);
    block(x, z, 0.3, 0.6);
  }
  for (const [x, z, kind] of [[-3.15, 0.5, 'rubber'], [3.15, 0.5, 'monstera'], [3.25, -1.75, 'snake']]) {
    const plant = createPlant(kind); plant.position.set(x, 0.03, z); plant.scale.setScalar(0.85);
    root.add(plant); block(x, z, 0.28);
  }
  cafe.seatTargets = new Map();
  const seats = [
    [-2.5, -3.7, -1.53, -3.7, 0.71], [-2.5, -2.55, -1.53, -2.55, 0.71],
    [1.6, -3.9, 2.23, -3.55, 0.8], [3.05, -3.1, 2.57, -3.55, 0.8],
  ];
  seats.forEach(([x, z, tx, tz, ty], i) => {
    const name = `CAFE_SEAT_${i}`;
    const anchor = new THREE.Object3D();
    anchor.name = name; anchor.position.set(x, 0.48, z);
    anchor.rotation.y = Math.atan2(-(tx - x), -(tz - z));
    anchor.userData.seat = true;
    root.add(anchor);
    const cup = cafe.cup(root, tx, ty, tz); cup.visible = false;
    cafe.seatTargets.set(name, { position: new THREE.Vector3(tx, ty, tz), cup });
  });
  return blockers;
}
