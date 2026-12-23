import * as THREE from 'three';
import { interiorMaterials, softBox, oval, arcBand, upholsteredSeat, contactShadow } from './interior-kit.js';
import { createPlant } from './plant.js';
import { mergeStatic } from './staticmerge.js';
import { printedLabel } from './future-booth.js';

export function setupGardenLounge(scene, world) {
  const root = new THREE.Group(); root.name = 'LOBBY_LOUNGE'; root.userData.designedInterior = true;
  const M = interiorMaterials(), obstacles = [];
  const block = (x, z, radius, top) => obstacles.push({ x, z, radius, top });
  // Floating oval ceiling, with a continuous recessed light and smaller suspended pendants.
  oval(root, 4.1, 4, 0.13, [-10.3, 4.35, -10.2], M.ivory);
  oval(root, 3.98, 3.88, 0.025, [-10.3, 4.3, -10.2], M.glow, 0.055);
  oval(root, 3.8, 3.65, 0.012, [-10.3, 0.016, -10.2], M.stone);
  const label = printedLabel('GARDEN LOUNGE   /   잠시, 쉬어가는 곳', 3.1, 0.16);
  label.position.set(-10.3, 4.38, -6.22); root.add(label);
  // Low, thick upholstered crescent seats. Every seam separates an individual cushion.
  for (const [x, z, yaw] of [[-12.25, -12.25, Math.PI / 4], [-13, -7.7, Math.PI / 2]]) {
    const pod = new THREE.Group(); pod.position.set(x, 0, z); pod.rotation.y = yaw; root.add(pod);
    contactShadow(pod, 2.65, 2.65, [0, 0.035, 0]);
    const start = Math.PI * 0.7, arc = Math.PI * 1.6;
    arcBand(pod, 0.66, 1.22, 0.17, 0.12, start, arc, M.bronze);
    arcBand(pod, 1.08, 1.24, 0.36, 0.59, start, arc, M.fabric);
    arcBand(pod, 0.68, 1.17, 0.13, 0.018, start, arc, M.glow);
    for (let i = 0; i < 7; i++) arcBand(pod, 0.64, 1.08, 0.32, 0.19, start + i * arc / 7 + 0.015, arc / 7 - 0.03, M.fabric);
    oval(pod, 0.39, 0.39, 0.045, [0, 0.69, 0], M.stone);
    softBox(pod, [0.14, 0.65, 0.14], [0, 0.34, 0], M.bronze);
    for (const theta of [Math.PI / 2, Math.PI, Math.PI * 1.5]) {
      const seat = new THREE.Object3D(); seat.name = 'LOUNGE_POD_SEAT'; seat.userData.seat = true;
      seat.position.set(Math.sin(theta) * 0.86, 0, Math.cos(theta) * 0.86); seat.rotation.y = theta; pod.add(seat);
    }
    for (let i = 0; i <= 12; i++) {
      const a = Math.PI * 0.2 + i / 12 * Math.PI * 1.6 + yaw;
      block(x + Math.sin(a) * 1.06, z + Math.cos(a) * 1.06, 0.27, 0.97);
    }
    block(x, z, 0.4, 0.74);
  }
  // Sofa along the north side, low coffee table and two upholstered occasional chairs.
  const sofa = upholsteredSeat(root, 2.9); sofa.position.set(-8.3, 0, -13.6); sofa.rotation.y = Math.PI;
  for (let i = 0; i < 3; i++) {
    const s = new THREE.Object3D(); s.name = `GARDEN_SOFA_${i}`; s.userData.seat = true;
    s.position.set((i - 1) * 0.8, 0, 0); sofa.add(s); block(-8.3 + (i - 1) * 0.8, -13.6, 0.5, 0.55);
  }
  // 소파 · 탁자 · 안락의자를 한 자리로 묶는 러그
  oval(root, 2.05, 1.65, 0.012, [-8.3, 0.02, -11.9], M.sage);
  oval(root, 2.05, 1.65, 0.014, [-8.3, 0.021, -11.9], M.bronze, 0.045);
  oval(root, 1.3, 0.56, 0.065, [-8.3, 0.48, -11.9], M.stone);
  for (const x of [-9, -7.6]) { softBox(root, [0.16, 0.44, 0.5], [x, 0.23, -11.9], M.bronze); block(x, -11.9, 0.58, 0.56); }
  for (const x of [-9.3, -7.3]) {
    const chair = upholsteredSeat(root, 0.83); chair.position.set(x, 0, -10.2);
    const s = new THREE.Object3D(); s.name = 'GARDEN_ARMCHAIR'; s.userData.seat = true; chair.add(s);
    block(x, -10.2, 0.48, 0.56);
  }
  // Continuous planted sideboard: stone edging, recessed bronze plinth, individual leaves.
  softBox(root, [0.68, 0.6, 3.6], [-6.15, 0.3, -11.8], M.ivory, 0.18);
  softBox(root, [0.5, 0.055, 3.4], [-6.15, 0.62, -11.8], M.dark);
  for (let i = 0; i < 5; i++) {
    const plant = createPlant(i % 2 ? 'monstera' : 'rubber');
    plant.position.set(-6.15, 0.32, -13.1 + i * 0.65); plant.scale.setScalar(0.9); root.add(plant);
    block(-6.15, -13.1 + i * 0.65, 0.42);
  }
  // 입구 쪽 화분은 작게 두어 들어올 때 잎이 시야를 가리지 않게 한다.
  for (const [x, z, scale] of [[-14.5, -10, 1.5], [-11.5, -14.8, 1.3], [-6.5, -7.3, 1.05]]) {
    const plant = createPlant('rubber'); plant.position.set(x, 0, z); plant.scale.setScalar(scale); root.add(plant); block(x, z, 0.3 * scale);
  }
  for (const x of [-9.1, -7.5]) {
    softBox(root, [0.012, 1.7, 0.012], [x, 3.5, -11.9], M.bronze);
    oval(root, 0.24, 0.24, 0.12, [x, 2.58, -11.9], M.ivory);
    oval(root, 0.19, 0.19, 0.018, [x, 2.56, -11.9], M.glow);
  }
  mergeStatic(root); root.traverse(o => { o.raycast = () => {}; }); scene.add(root);
  for (const b of obstacles) {
    const position = new THREE.Vector3(b.x, 0, b.z);
    world.dynamic.push({ owner: root, getPosition: () => position, radius: b.radius, top: b.top });
  }
  return root;
}
