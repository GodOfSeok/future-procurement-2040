import { interiorMaterials, softBox } from './interior-kit.js';
import * as THREE from 'three';
import { mergeStatic } from './staticmerge.js';
import { setupProcurementBooth } from './future-booth.js';

// 건축 장식은 천장 또는 기존 부스의 벽·가구 영역에만 둔다.
export function setupCampusArchitecture(hall, scene) {
  const root = new THREE.Group(); root.name = 'FUTURE_CAMPUS'; scene.add(root);
  const ivory = new THREE.MeshStandardMaterial({ color: 0xf1eadb, roughness: 0.48, metalness: 0.12 });
  const glow = new THREE.MeshStandardMaterial({ color: 0xffefcb, emissive: 0xffd99a, emissiveIntensity: 0.65 });
  const band = (parent, inner, outer, height, start, arc, y, material) => {
    const shape = new THREE.Shape();
    shape.absarc(0, 0, outer, start, start + arc, false);
    shape.absarc(0, 0, inner, start + arc, start, true);
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: true, bevelSegments: 2, steps: 1, bevelSize: 0.04, bevelThickness: 0.035, curveSegments: 64 });
    const m = new THREE.Mesh(geo, material); m.rotation.x = -Math.PI / 2; m.position.y = y; parent.add(m); return m;
  };
  // 흰색의 넓은 곡면 천장 날개. 원형 조명 장치 대신 건축 자체의 곡선이 보인다.
  for (const [inner, outer, y, start, arc] of [[4.1, 5.8, 5.9, 0.1, 4.7], [7.2, 9.4, 6.05, 0.5, 4.4], [11.0, 13.2, 6.2, 0.8, 3.9]]) {
    const wing = band(root, inner, outer, 0.16, start, arc, y, ivory); wing.position.z = -1;
    const trim = band(root, outer - 0.09, outer, 0.025, start, arc, y - 0.055, glow); trim.position.z = -1;
  }
  // 시야 가운데의 장식 고리와 과도한 바닥 패턴을 덜어 공간을 정돈한다.
  for (const name of ['KIOSK_BALANCE_RING', 'FLOOR_INLAYS', 'FLOOR_SEAMS_DIAGONAL', 'CEILING_COFFER_LIGHT']) {
    const o = hall.getObjectByName(name); if (o) o.visible = false;
  }
  mergeStatic(root);
  root.traverse(o => { o.raycast = () => {}; });
  const M = interiorMaterials();
  const benches = [];
  hall.traverse(o => { if (o.isMesh && /^BENCH_/.test(o.name)) benches.push(o); });
  for (const bench of benches) {
    const g = new THREE.Group(); g.name = `UPHOLSTERY_${bench.name}`;
    // Geometry uses the existing bench's world orientation; original seat detection stays intact.
    bench.getWorldPosition(g.position); bench.getWorldQuaternion(g.quaternion);
    for (const x of [-0.5, 0.5]) softBox(g, [0.96, 0.12, 0.49], [x, 0.49, 0], M.fabric, 0.055);
    softBox(g, [1.9, 0.045, 0.47], [0, 0.35, 0], M.bronze);
    g.traverse(o => { o.raycast = () => {}; }); scene.add(g);
  }
  setupProcurementBooth(hall);
}
