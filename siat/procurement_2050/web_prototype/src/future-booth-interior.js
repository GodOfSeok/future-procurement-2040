import * as THREE from 'three';
import { softBox, oval, arcBand, contactShadow } from './interior-kit.js';
import { createPlant } from './plant.js';

// 부스 안쪽 마감: 충돌체는 이미 만들어진 뒤라, 벽에 붙이거나 머리 위에만 둔다(동선을 막지 않는다).
// 뒷벽은 future-booth.js와 같은 원호(반지름 R, 중심 z = -CY)를 따른다.
const R = (3.9 * 3.9 + 0.85 * 0.85) / (2 * 0.85), CY = 5.85 - R;
const wallZ = (x) => -(CY + Math.sqrt(R * R - x * x));
const SCREEN_W = { AI_REVIEW: 5.4, REQUEST: 5.1, SUPPLY: 4.8 };

export function dressBoothInterior(root, id, M) {
  const sw = SCREEN_W[id];
  // 화면 양옆 뒷벽의 청동 세로 루버
  for (const side of [-1, 1]) {
    for (let x = sw / 2 + 0.32; x < 3.5; x += 0.13) {
      const slat = softBox(root, [0.04, 2.9, 0.05], [side * x, 1.75, wallZ(x) + 0.1], M.bronze, 0.01);
      slat.rotation.y = Math.asin((-side * x) / R);
    }
  }
  // 화면 아래 낮은 곡면 수납장(벽 원호를 그대로 따른다)
  const half = Math.asin(Math.min(sw - 0.6, 4.4) / 2 / R);
  for (const [inner, outer, bottom, height, mat] of [
    [R - 0.5, R - 0.08, 0.06, 0.56, M.ivory],
    [R - 0.52, R - 0.08, 0.62, 0.035, M.stone],
    [R - 0.505, R - 0.495, 0.14, 0.03, M.glow],
  ]) {
    const band = arcBand(root, inner, outer, bottom, height, Math.PI / 2 - half, half * 2, mat);
    band.position.z = -CY;
  }
  contactShadow(root, Math.min(sw - 0.6, 4.4) + 0.3, 0.9, [0, 0.02, wallZ(0) + 0.35]);

  if (id === 'AI_REVIEW') {
    // 관제 책상 위 긴 선형 조명(시선에서 화면 위쪽으로 벗어나는 높이)
    pendantBar(root, M, 2.7, [0, 3.02, -2.5]);
    cornerPlants(root);
  } else if (id === 'REQUEST') {
    // 원탁 아래 러그와 고리형 펜던트
    oval(root, 2.85, 1.2, 0.012, [0, 0.004, -4.0], M.sage);
    oval(root, 2.85, 1.2, 0.014, [0, 0.005, -4.0], M.bronze, 0.05);
    pendantRing(root, M, 0.72, [0, 3.22, -4.05]);
    cornerPlants(root);
  } else if (id === 'SUPPLY') {
    // 뒷벽 모서리 장비 보관함(헤드셋 · 장갑 충전) + 바닥 케이블 덮개
    for (const side of [-1, 1]) {
      const x = side * 3.02, z = wallZ(3.02) + 0.22;
      const locker = new THREE.Group(); locker.position.set(x, 0, z); locker.rotation.y = Math.asin(-x / R); root.add(locker);
      softBox(locker, [0.62, 2.1, 0.34], [0, 1.08, 0], M.ivory, 0.03);
      for (const y of [0.55, 1.15, 1.75]) {
        softBox(locker, [0.5, 0.42, 0.02], [0, y, 0.17], M.dark, 0.012);
        softBox(locker, [0.3, 0.012, 0.012], [0, y - 0.17, 0.185], M.glow, 0.004);
        softBox(locker, [0.26, 0.11, 0.06], [0, y + 0.03, 0.19], M.bronze, 0.03); // 헤드셋 모형
      }
      contactShadow(root, 0.9, 0.6, [x, 0.02, z]);
    }
    for (const x of [-1.7, 1.7]) {
      const z0 = -3.35, z1 = wallZ(x) + 0.3;
      softBox(root, [0.16, 0.018, z0 - z1], [x, 0.009, (z0 + z1) / 2], M.dark, 0.008);
      softBox(root, [0.03, 0.02, z0 - z1], [x, 0.012, (z0 + z1) / 2], M.glow, 0.006);
    }
  }
}

function cornerPlants(root) {
  for (const side of [-1, 1]) {
    const plant = createPlant(side < 0 ? 'monstera' : 'snake');
    plant.position.set(side * 3.12, 0, wallZ(3.12) + 0.5); plant.scale.set(1.25, 1.2, 1.25);
    root.add(plant);
  }
}

function pendantBar(root, M, length, [x, y, z]) {
  softBox(root, [length, 0.07, 0.16], [x, y, z], M.bronze, 0.03);
  softBox(root, [length - 0.08, 0.02, 0.11], [x, y - 0.04, z], M.glow, 0.008);
  for (const s of [-1, 1]) softBox(root, [0.012, 3.68 - y, 0.012], [x + s * (length / 2 - 0.25), (y + 3.68) / 2, z], M.dark, 0.004);
}

function pendantRing(root, M, radius, [x, y, z]) {
  const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.035, 12, 96), M.bronze);
  ring.rotation.x = Math.PI / 2; ring.position.set(x, y, z); root.add(ring);
  const light = new THREE.Mesh(new THREE.TorusGeometry(radius - 0.03, 0.014, 8, 96), M.glow);
  light.rotation.x = Math.PI / 2; light.position.set(x, y - 0.03, z); root.add(light);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    softBox(root, [0.01, 3.68 - y, 0.01], [x + Math.cos(a) * radius, (y + 3.68) / 2, z + Math.sin(a) * radius], M.dark, 0.004);
  }
}
