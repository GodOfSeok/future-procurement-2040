import { modernInterior, interiorMaterials, softBox } from './interior-kit.js';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createPlant } from './plant.js';
import { mergeStatic } from './staticmerge.js';

// 곡면 현황판을 바라보는 한 줄 곡선 소파. 양옆으로 출입한다.
export function setupViewingLounge(scene, world) {
  if (scene.getObjectByName('BOARD_VIEWING_LOUNGE')) return;
  const group = new THREE.Group();
  group.name = 'BOARD_VIEWING_LOUNGE';
  group.position.set(10, 0, -10);
  group.rotation.y = -Math.PI / 4;
  const materials = {
    shell: new THREE.MeshStandardMaterial({ color: 0xe4e6e2, roughness: 0.75 }),
    fabric: new THREE.MeshStandardMaterial({ color: 0x354e62, roughness: 0.98 }),
    wood: new THREE.MeshStandardMaterial({ color: 0xc9a275, roughness: 0.78 }),
    metal: new THREE.MeshStandardMaterial({ color: 0x303d46, metalness: 0.4, roughness: 0.55 }),
    rug: new THREE.MeshStandardMaterial({ color: 0xb7b5ab, roughness: 1 }),
  };
  if (modernInterior) {
    const F = interiorMaterials();
    Object.assign(materials, { shell: F.ivory, fabric: F.fabric, wood: F.stone, metal: F.bronze, rug: F.sage });
    group.userData.designedInterior = true;
  }
  const obstacles = [];
  function box(parent, size, at, material) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
    mesh.position.set(...at);
    parent.add(mesh);
    return mesh;
  }
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(6.2, 5.5), materials.rug);
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(0, 0.014, 0.25);
  group.add(rug);
  const sofa = new THREE.Group();
  sofa.name = 'VIEWING_CURVED_SOFA';
  const arc = 0.68, centerZ = -3;
  // 좌판과 등받이를 끊김 없이 이어지는 곡면으로 만든다.
  function curvedBand(inner, outer, bottom, top, material) {
    const vertices = [], indices = [], steps = 48;
    for (let i = 0; i <= steps; i++) {
      const a = -arc + 2 * arc * i / steps;
      for (const [r, y] of [[inner, bottom], [outer, bottom], [inner, top], [outer, top]]) {
        vertices.push(r * Math.sin(a), y, centerZ + r * Math.cos(a));
      }
      if (i < steps) {
        const k = i * 4;
        for (const [a0, b0, a1, b1] of [[0, 2, 4, 6], [1, 5, 3, 7], [2, 3, 6, 7], [0, 4, 1, 5]]) {
          indices.push(k + a0, k + a1, k + b0, k + b0, k + a1, k + b1);
        }
      }
    }
    indices.push(0, 1, 2, 2, 1, 3);
    const end = steps * 4;
    indices.push(end, end + 2, end + 1, end + 1, end + 2, end + 3);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    const mat = material.clone();
    mat.side = THREE.DoubleSide;
    sofa.add(new THREE.Mesh(geometry, mat));
  }
  curvedBand(3.62, 4.58, 0.24, 0.38, materials.wood);
  if (!modernInterior) curvedBand(3.65, 4.42, 0.38, 0.58, materials.fabric);
  else {
    curvedBand(3.7, 4.5, 0.18, 0.21, interiorMaterials().glow);
    for (let i = 0; i < 7; i++) {
      const a = -arc + (i + 0.5) * 2 * arc / 7;
      const cushion = softBox(sofa, [0.78, 0.23, 0.74], [4.02 * Math.sin(a), 0.46, centerZ + 4.02 * Math.cos(a)], materials.fabric, 0.1);
      cushion.rotation.y = a;
      const back = softBox(sofa, [0.8, 0.5, 0.17], [4.4 * Math.sin(a), 0.78, centerZ + 4.4 * Math.cos(a)], materials.fabric, 0.075);
      back.rotation.y = a;
    }
  }
  curvedBand(4.4, 4.62, 0.4, 1.0, materials.fabric);
  for (const side of [-1, 1]) {
    const a = side * arc;
    const arm = new THREE.Mesh(new RoundedBoxGeometry(0.22, 0.4, 0.95, 3, 0.06), materials.fabric);
    arm.position.set(4.12 * Math.sin(a), 0.61, centerZ + 4.12 * Math.cos(a));
    arm.rotation.y = a;
    sofa.add(arm);
  }
  for (let i = 0; i <= 12; i++) {
    const a = -arc + 2 * arc * i / 12;
    const x = 4.12 * Math.sin(a), z = centerZ + 4.12 * Math.cos(a);
    obstacles.push({ x, z, radius: 0.53, top: 0.58 }); // 좌판 높이
    if (i % 3 === 0) box(sofa, [0.09, 0.24, 0.09], [x, 0.12, z], materials.metal);
  }
  group.add(sofa);
  // 낮은 테이블은 양쪽에 나누어 중앙 통로를 막지 않는다.
  for (const x of [-1.25, 1.25]) {
    const table = new THREE.Mesh(new THREE.CylinderGeometry(0.43, 0.43, 0.055, 24), materials.wood);
    table.position.set(x, 0.43, -1.15);
    group.add(table);
    box(group, [0.12, 0.4, 0.12], [x, 0.2, -1.15], materials.metal);
    obstacles.push({ x, z: -1.15, radius: 0.45, top: 0.46 });
  }
  for (const [x, kind] of [[-2.45, 'rubber'], [2.45, 'snake']]) {
    const plant = createPlant(kind);
    plant.position.set(x, 0.025, -0.65);
    plant.scale.setScalar(0.85);
    group.add(plant);
    obstacles.push({ x, z: -0.65, radius: 0.3 });
  }
  group.traverse(o => { o.raycast = () => {}; });
  mergeStatic(group);
  scene.add(group);
  group.updateWorldMatrix(true, true);
  // 걸을 때 가구를 통과하지 않도록 충돌 영역도 등록한다.
  for (const obstacle of obstacles) {
    const position = group.localToWorld(new THREE.Vector3(obstacle.x, 0, obstacle.z));
    world.dynamic.push({ owner: group, getPosition: () => position, radius: obstacle.radius, top: obstacle.top });
  }
  return group;
}
