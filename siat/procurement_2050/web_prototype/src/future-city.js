import * as THREE from 'three';
import { mergeStatic } from './staticmerge.js';

// 본관 바닥은 CITY_BELOW의 지상보다 30m 높다. 가까운 정원은 그 눈높이에 맞춘다.
export function setupGardenCity(city) {
  const root = new THREE.Group(); root.name = 'FUTURE_GARDEN_CITY';
  city.city.add(root);
  const stone = new THREE.MeshStandardMaterial({ color: 0xe1ded0, roughness: 0.6, metalness: 0.12 });
  const frame = new THREE.MeshStandardMaterial({ color: 0xd5e6e7, metalness: 0.55, roughness: 0.3 });
  const grass = new THREE.MeshStandardMaterial({ color: 0x627e54, roughness: 0.95 });
  const bark = new THREE.MeshStandardMaterial({ color: 0x766a56, roughness: 0.9 });
  const leaf = [0x48765b, 0x6d8b61, 0x879c70].map(color => new THREE.MeshStandardMaterial({ color, roughness: 0.9 }));
  const warm = new THREE.MeshStandardMaterial({ color: 0xffe8ba, emissive: 0xffd59a, emissiveIntensity: 0.45 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x8ebac6, metalness: 0.42, roughness: 0.22, clearcoat: 0.7 });
  const blueGlass = new THREE.MeshPhysicalMaterial({ color: 0x5d8da5, metalness: 0.5, roughness: 0.25, clearcoat: 0.6 });
  const far = new THREE.MeshStandardMaterial({ color: 0xa3bdce, roughness: 0.5, metalness: 0.28 });
  const rail = new THREE.MeshStandardMaterial({ color: 0xa4d5dc, roughness: 0.25, metalness: 0.5 });
  const cylinderGeo = new THREE.CylinderGeometry(1, 1, 1, 32);
  const crownGeo = new THREE.IcosahedronGeometry(1, 1);
  const stemGeo = new THREE.CylinderGeometry(0.65, 1, 1, 6);
  const mesh = (parent, geo, material, at, scale) => {
    const m = new THREE.Mesh(geo, material); m.position.set(...at);
    if (scale) m.scale.set(...scale);
    parent.add(m); return m;
  };
  const disk = (parent, x, y, z, rx, rz, height, material) => mesh(parent, cylinderGeo, material, [x, y, z], [rx, height, rz]);
  const tree = (parent, x, y, z, size, index) => {
    mesh(parent, stemGeo, bark, [x, y + size * 0.4, z], [size * 0.07, size * 0.8, size * 0.07]);
    mesh(parent, crownGeo, leaf[index % 3], [x, y + size, z], [size * 0.45, size * 0.6, size * 0.43]);
  };
  const garden = (parent, y, rx, rz, count, seed) => {
    disk(parent, 0, y, 0, rx, rz, 0.55, stone);
    disk(parent, 0, y + 0.32, 0, rx * 0.88, rz * 0.88, 0.12, grass);
    disk(parent, 0, y - 0.32, 0, rx * 0.97, rz * 0.97, 0.08, warm);
    for (let i = 0; i < count; i++) {
      const a = i / count * Math.PI * 2 + seed;
      tree(parent, Math.cos(a) * rx * 0.72, y + 0.4, Math.sin(a) * rz * 0.72, 2.7 + i % 3 * 0.7, i);
    }
    // 간결한 실체 난간: 투명 겹침과 먼 거리 반짝임을 줄인다.
    for (let i = 0; i < 48; i++) {
      const a = i * Math.PI / 24;
      mesh(parent, stemGeo, frame, [Math.cos(a) * rx * 0.96, y + 0.95, Math.sin(a) * rz * 0.96], [0.045, 1.4, 0.045]);
    }
  };

  const towers = [];
  // 근경은 비우고 중경에 서로 다른 실루엣의 타워를 둔다.
  for (let i = 0; i < 28; i++) {
    const a = i * 2.39996 + 0.3, distance = 88 + (i % 4) * 42;
    const x = Math.cos(a) * distance, z = Math.sin(a) * distance;
    const h = 72 + (i * 31 % 101), rx = 9 + i % 4 * 2, rz = rx * 0.7;
    const tower = new THREE.Group(); tower.position.set(x, 0, z); tower.rotation.y = a;
    root.add(tower);
    if (i % 3 === 0) {
      // 단계별로 뒤로 물러나는 정원 테라스 타워.
      for (let tier = 0; tier < 3; tier++) {
        const k = 1 - tier * 0.17, base = tier * h / 3;
        disk(tower, 0, base + h / 6, 0, rx * k, rz * k, h / 3, blueGlass);
        garden(tower, base + h / 3, rx * k + 2.2, rz * k + 2.2, 8, i);
      }
    } else {
      const body = new THREE.CylinderGeometry(rx * 0.65, rx, h, 32);
      const m = mesh(tower, body, i % 2 ? glass : far, [0, h / 2, 0]);
      m.scale.z = rz / rx;
      garden(tower, h, rx * 0.72 + 2, rz * 0.72 + 2, 8, i);
    }
    // 얇은 수평 프레임과 세로 멀리언이 유리 입면의 스케일을 만든다.
    for (let y = 4; y < h - 1; y += 4.2) {
      const k = i % 3 === 0 ? 1 - Math.min(2, Math.floor(y / (h / 3))) * 0.17 : 1 - y / h * 0.35;
      disk(tower, 0, y, 0, rx * k + 0.08, rz * k + 0.08, 0.1, frame);
    }
    towers.push(new THREE.Vector3(x, 37 + i % 3 * 7, z));
  }

  const bridge = (a, b, width = 2.4) => {
    const middle = a.clone().lerp(b, 0.5); middle.y += 2;
    for (const [offset, radius, mat] of [[0, width, stone], [0.7, width * 0.96, rail], [1.35, width + 0.2, frame]]) {
      const curve = new THREE.CatmullRomCurve3([a.clone().add(new THREE.Vector3(0, offset, 0)), middle.clone().add(new THREE.Vector3(0, offset, 0)), b.clone().add(new THREE.Vector3(0, offset, 0))]);
      const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 36, radius, 8, false), mat);
      // 평평한 타원 단면: 복도·난간·차양을 겹쳐 만든 공중 산책로.
      // 경로의 높이 변화도 작으므로 전체 압축 대신 지오메트리의 단면만 납작하게 한다.
      const positions = tube.geometry.attributes.position;
      for (let j = 0; j <= 36; j++) {
        const center = curve.getPointAt(j / 36);
        for (let k = 0; k <= 8; k++) {
          const index = j * 9 + k;
          positions.setY(index, center.y + (positions.getY(index) - center.y) * 0.12);
        }
      }
      tube.geometry.computeVertexNormals(); root.add(tube);
    }
  };
  // 가까운 공중 정원: 본관에서 수평선만 보이던 빈 공간에 깊이를 만든다.
  const gardens = [[44, 27, -12, 12, 8], [28, 29, -45, 11, 9], [-42, 25, -24, 13, 9], [45, 32, 36, 12, 8]];
  for (const [x, y, z, rx, rz] of gardens) {
    const deck = new THREE.Group(); deck.position.set(x, 0, z); root.add(deck);
    disk(deck, 0, y / 2, 0, 3, 2.7, y, stone);
    garden(deck, y, rx, rz, 12, x);
    disk(deck, 0, y + 0.4, 0, rx * 0.48, rz * 0.45, 0.08, stone);
    disk(deck, 0, y + 7, 0, rx * 0.62, rz * 0.6, 0.3, stone);
    for (const s of [-1, 1]) mesh(deck, stemGeo, frame, [s * rx * 0.46, y + 3.6, 0], [0.16, 6.8, 0.16]);
  }
  bridge(new THREE.Vector3(44, 27, -12), new THREE.Vector3(28, 29, -45), 2);
  bridge(new THREE.Vector3(44, 27, -12), new THREE.Vector3(45, 32, 36), 2);
  // 뒤쪽 도시의 연결로는 본관 반경 50m 바깥에서만 잇는다.
  for (let i = 0; i < towers.length; i += 4) {
    const a = towers[i], b = towers[(i + 5) % towers.length];
    const d = b.clone().sub(a);
    const t = THREE.MathUtils.clamp(-a.dot(d) / d.lengthSq(), 0, 1);
    const closest = a.clone().addScaledVector(d, t);
    if (Math.hypot(closest.x, closest.z) > 55) bridge(a, b);
  }
  mergeStatic(root);
  root.traverse(o => { o.raycast = () => {}; });
  return root;
}
