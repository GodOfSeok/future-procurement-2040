import * as THREE from 'three';
import { mergeStatic } from './staticmerge.js';

// 협상실 입구의 고무나무 한 그루. 외부 이미지 없이 곡면 잎을 만든다.
export function createPlant(kind = 'rubber') {
  const plant = new THREE.Group();
  plant.name = `PLANT_${kind.toUpperCase()}`;
  plant.userData.plantKind = kind;
  const ceramic = new THREE.MeshStandardMaterial({ color: 0xdce7e2, roughness: 0.38, metalness: 0.12 });
  const soil = new THREE.MeshStandardMaterial({ color: 0x30271f, roughness: 1 });
  const bark = new THREE.MeshStandardMaterial({ color: 0x706044, roughness: 0.95 });
  const greens = [0x365b49, 0x52765b, 0x799168].map(color =>
    new THREE.MeshStandardMaterial({ color, roughness: 0.7, side: THREE.DoubleSide }));
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.19, 0.43, 24, 1, true), ceramic);
  pot.position.y = 0.25;
  plant.add(pot);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.045, 24), bark);
  base.position.y = 0.045;
  plant.add(base);
  const dirt = new THREE.Mesh(new THREE.CylinderGeometry(0.237, 0.237, 0.025, 24), soil);
  dirt.position.y = 0.435;
  plant.add(dirt);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.246, 0.012, 6, 24), ceramic);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.465;
  plant.add(rim);

  function stem(a, b, radius) {
    const delta = b.clone().sub(a);
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.65, radius, delta.length(), 7), bark);
    mesh.position.copy(a).add(b).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize());
    plant.add(mesh);
  }
  if (kind === 'rubber') stem(new THREE.Vector3(0, 0.44, 0), new THREE.Vector3(0.04, 1.37, 0), 0.023);
  // 잎의 양 끝은 가늘게 하고 가운데 잎맥 부분은 살짝 높인다.
  const count = kind === 'rubber' ? 12 : kind === 'snake' ? 9 : 7;
  for (let i = 0; i < count; i++) {
    const angle = i * 2.4;
    const y = kind === 'rubber' ? 0.59 + i * 0.063 : 0.44;
    const length = kind === 'snake' ? 0.65 + (i % 3) * 0.12 : kind === 'monstera' ? 0.43 : 0.38 - i * 0.008;
    const start = new THREE.Vector3(0.02, y, 0);
    const radius = kind === 'monstera' ? 0.12 : 0.095;
    const attach = new THREE.Vector3(Math.cos(angle) * radius, y + (kind === 'monstera' ? 0.34 + (i % 3) * 0.14 : 0.065), Math.sin(angle) * radius);
    if (kind !== 'snake') stem(start, attach, 0.008);
    const vertices = [], indices = [];
    const rows = kind === 'monstera' ? 32 : 12;
    for (let r = 0; r <= rows; r++) {
      const t = r / rows;
      // 넓은 갈라진 잎 / 길고 곧은 잎 / 둥근 잎으로 종류를 구분한다.
      const lobes = kind === 'monstera' ? 0.58 + 0.42 * Math.pow(Math.cos(t * Math.PI * 5), 2) : 1;
      const width = Math.pow(Math.sin(Math.PI * t), kind === 'snake' ? 0.45 : 0.85) * length * (kind === 'snake' ? 0.065 : kind === 'monstera' ? 0.49 : 0.31) * lobes;
      for (const side of [-1, 0, 1]) {
        vertices.push(side * width, Math.sin(t * Math.PI) * 0.085 + t * 0.07 - t * t * 0.11 + (side === 0 ? 0.015 * Math.sin(t * Math.PI) : 0), t * length);
      }
    }
    for (let r = 0; r < rows; r++) for (let c = 0; c < 2; c++) {
      const a = r * 3 + c, b = a + 3;
      indices.push(a, b, a + 1, a + 1, b, b + 1);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    const leaf = new THREE.Mesh(geometry, greens[i % 3]);
    leaf.position.copy(attach);
    leaf.rotation.y = Math.PI / 2 - angle;
    leaf.rotation.x = kind === 'snake' ? -1.38 + (i % 3) * 0.08 : kind === 'monstera' ? -0.32 - (i % 3) * 0.12 : -(0.15 + i * 0.045);
    plant.add(leaf);
  }
  // 벽 가까운 장식이라 화면 클릭 판정에는 끼어들지 않는다.
  plant.traverse(o => { o.raycast = () => {}; });
  mergeStatic(plant); // 잎 · 줄기 20~30개를 재질별 몇 덩어리로
  return plant;
}

export function addBoothPlant(hall) {
  if (hall.getObjectByName('PLANT_STYLE_REPLACEMENTS')) return;
  const replacements = new THREE.Group();
  replacements.name = 'PLANT_STYLE_REPLACEMENTS';
  hall.updateWorldMatrix(true, true);
  const originals = [];
  // GLTF material primitives share one planter parent; replace the whole object once.
  hall.traverse(o => {
    if (!(o.userData.module === 'MOD_PLANTER' || /^PLANTER_/.test(o.name))) return;
    for (let parent = o.parent; parent && parent !== hall; parent = parent.parent) {
      if (parent.userData.module === 'MOD_PLANTER' || /^PLANTER_/.test(parent.name)) return;
    }
    originals.push(o);
  });
  const kinds = ['rubber', 'snake', 'monstera'];
  // 원본 모델은 지우지 않고 숨긴다. 기존 충돌 영역과 위치는 유지한다.
  originals.sort((a, b) => a.name.localeCompare(b.name)).forEach((o, i) => {
    const box = new THREE.Box3().setFromObject(o);
    const center = box.getCenter(new THREE.Vector3());
    const plant = createPlant(kinds[i % 3]);
    plant.position.copy(hall.worldToLocal(new THREE.Vector3(center.x, box.min.y, center.z)));
    plant.scale.set(1.7, 1.25, 1.7);
    replacements.add(plant);
    o.visible = false;
  });
  hall.add(replacements);
  const root = hall.getObjectByName('BOOTH_REQUEST_ROOT');
  if (root) {
    const plant = createPlant('rubber');
    plant.position.set(-3.05, 0.025, -1.05);
    root.add(plant);
  }
}
