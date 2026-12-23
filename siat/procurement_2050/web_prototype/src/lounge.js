import { modernInterior } from './interior-kit.js';
import { setupGardenLounge } from './future-lounge.js';
import * as THREE from 'three';
import { mergeStatic } from './staticmerge.js';

// 로비 북서쪽 구석(홀로 협상실과 AI 조달 관제실 사이) 직원 휴게 라운지.
// 참고 이미지 느낌: 매달린 천장 판(가장자리 간접 조명) · 둥근 부스 소파 2개 · 원목 긴 테이블과 의자 · 펜던트 조명 ·
// 원목 칸 책장 · 검은 철제 선반 · 나무 루버 칸막이 · 화분. 간단한 도형만 쓴다(외부 이미지 · 모델 없음).
// 부딪힘은 world.dynamic의 원통(가구 바닥 모양을 원 여러 개로 덮음)으로 막는다. 클릭 대상은 아니다.
// 좌표는 three(월드): 서쪽 = −x, 북쪽 = −z. 홀 벽은 x = −16, z = −16, 북서 모서리는 (−12, −12) 중심 반지름 4 곡선.

const M = {
  wood: new THREE.MeshStandardMaterial({ color: 0xc89f72, roughness: 0.65 }),
  woodDark: new THREE.MeshStandardMaterial({ color: 0x9c7650, roughness: 0.7 }),
  fabric: new THREE.MeshStandardMaterial({ color: 0x9da3a8, roughness: 0.95 }),
  fabricDark: new THREE.MeshStandardMaterial({ color: 0x5f666c, roughness: 0.95 }),
  black: new THREE.MeshStandardMaterial({ color: 0x23262a, roughness: 0.5, metalness: 0.4 }),
  white: new THREE.MeshStandardMaterial({ color: 0xf3f3f1, roughness: 0.5 }),
  pot: new THREE.MeshStandardMaterial({ color: 0xe9e6e1, roughness: 0.6 }),
  leaf: new THREE.MeshStandardMaterial({ color: 0x4f8f5a, roughness: 0.85, flatShading: true }),
  floor: new THREE.MeshStandardMaterial({ color: 0xb9b3aa, roughness: 0.9 }),
  glow: new THREE.MeshBasicMaterial({ color: 0xfff1d6, toneMapped: false }),
  books: [0x3b5b8c, 0xc9634b, 0xe0b54a, 0x5d8a6b, 0xf0ece4].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 })),
};

export function setupLounge(scene, world) {
  if (modernInterior) return setupGardenLounge(scene, world);
  const g = new THREE.Group();
  g.name = 'LOBBY_LOUNGE';
  const box = (w, h, d, mat, x, y, z, ry = 0) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z); m.rotation.y = ry; g.add(m); return m;
  };
  const cyl = (rt, rb, h, mat, x, y, z, seg = 24) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
    m.position.set(x, y, z); g.add(m); return m;
  };
  const blockers = [];
  const block = (x, z, r, top) => blockers.push({ x, z, r, top }); // top: 뛰어 올라설 수 있는 윗면 높이(없으면 못 넘음)

  // 바닥 깔개(따뜻한 회색) — 라운지 영역 표시
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 7.2), M.floor);
  rug.rotation.x = -Math.PI / 2; rug.position.set(-10.0, 0.006, -10.2);
  g.add(rug);

  // 매달린 천장 판 + 가장자리 간접 조명 + 다운라이트
  const ceilY = 4.3, cx = -10.0, cz = -10.2, cw = 7.8, cd = 7.4;
  box(cw, 0.12, cd, M.white, cx, ceilY, cz);
  for (const [w, d, x, z] of [[cw, 0.05, cx, cz - cd / 2], [cw, 0.05, cx, cz + cd / 2], [0.05, cd, cx - cw / 2, cz], [0.05, cd, cx + cw / 2, cz]]) {
    box(w + 0.04, 0.04, d + 0.04, M.glow, x, ceilY - 0.07, z);
  }
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
    const d = new THREE.Mesh(new THREE.CircleGeometry(0.08, 16), M.glow);
    d.rotation.x = Math.PI / 2; d.position.set(cx - 2.6 + i * 2.6, ceilY - 0.065, cz - 2.4 + j * 2.4); g.add(d);
  }
  for (const [x, z] of [[cx - 3.6, cz - 3.4], [cx + 3.6, cz - 3.4], [cx - 3.6, cz + 3.4], [cx + 3.6, cz + 3.4]]) {
    cyl(0.01, 0.01, 7 - ceilY, M.black, x, (7 + ceilY) / 2, z, 6); // 매다는 줄
  }

  // 원목 긴 테이블 + 의자 6개 + 펜던트 조명 2개
  const tx = -8.2, tz = -12.6;
  box(2.6, 0.06, 0.95, M.wood, tx, 0.75, tz);
  for (const sx of [-1, 1]) {
    box(0.06, 0.72, 0.7, M.black, tx + sx * 1.05, 0.36, tz);
    box(0.5, 0.04, 0.06, M.black, tx + sx * 1.05, 0.04, tz);
  }
  for (let k = 0; k < 3; k++) for (const s of [-1, 1]) chair(g, tx - 0.85 + k * 0.85, tz + s * 0.72, s > 0 ? 0 : Math.PI);
  for (const dx of [-0.65, 0.65]) {
    cyl(0.006, 0.006, ceilY - 2.0, M.black, tx + dx, (ceilY + 2.0) / 2, tz, 6);
    const shade = cyl(0.04, 0.22, 0.14, M.white, tx + dx, 1.95, tz, 24);
    shade.material = M.white;
    const bulb = new THREE.Mesh(new THREE.CircleGeometry(0.17, 20), M.glow);
    bulb.rotation.x = Math.PI / 2; bulb.position.set(tx + dx, 1.875, tz); g.add(bulb);
  }
  for (const dx of [-0.9, 0, 0.9]) block(tx + dx, tz, 0.85, 0.78);

  // 둥근 부스 소파 2개(높은 등받이 반원 + 작은 원탁)
  pod(g, -12.25, -12.25, Math.PI * 0.25, block);   // 모서리, 열린 쪽이 홀 가운데(남동)
  pod(g, -13.0, -7.7, Math.PI * 0.5, block);       // 서쪽 벽 정보 화면 앞, 열린 쪽이 동쪽

  // 원목 칸 책장(북쪽 벽 앞)
  const bx = -9.6, bz = -15.0;
  const bw = 2.6, bh = 2.1, bdp = 0.36;
  for (let i = 0; i <= 4; i++) box(0.03, bh, bdp, M.woodDark, bx - bw / 2 + i * (bw / 4), bh / 2, bz);
  for (let j = 0; j <= 5; j++) box(bw, 0.03, bdp, M.woodDark, bx, j * (bh / 5) + 0.015, bz);
  let n = 0;
  for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) {
    if ((i + j) % 3 === 0) continue;
    const cnt = 3 + ((i * 7 + j) % 3);
    for (let b = 0; b < cnt; b++) {
      const h = 0.22 + ((b + n) % 3) * 0.03;
      box(0.05, h, 0.24, M.books[(b + n++) % M.books.length], bx - bw / 2 + i * (bw / 4) + 0.1 + b * 0.065, j * (bh / 5) + 0.03 + h / 2, bz);
    }
  }
  for (const dx of [-0.9, 0, 0.9]) block(bx + dx, bz, 0.4);

  // 검은 철제 격자 선반(라운지와 관제실 쪽 통로 사이 칸막이 역할)
  const mx = -6.1, mz = -11.8;
  for (const dz of [-1.0, 0, 1.0]) for (const dx of [-0.18, 0.18]) box(0.03, 2.0, 0.03, M.black, mx + dx, 1.0, mz + dz);
  for (let j = 0; j < 5; j++) box(0.4, 0.025, 2.03, M.black, mx, 0.05 + j * 0.48, mz);
  for (let j = 1; j < 5; j++) {
    if (j % 2) { const p = cyl(0.09, 0.07, 0.14, M.pot, mx, 0.05 + j * 0.48 + 0.07, mz - 0.6); const l = new THREE.Mesh(new THREE.IcosahedronGeometry(0.14, 0), M.leaf); l.position.set(mx, p.position.y + 0.16, mz - 0.6); g.add(l); }
    else box(0.22, 0.22, 0.3, M.woodDark, mx, 0.05 + j * 0.48 + 0.11, mz + 0.5);
  }
  for (const dz of [-0.8, 0, 0.8]) block(mx, mz + dz, 0.4);

  // 나무 루버 칸막이(라운지 남쪽, 협상실 쪽 길과 나눔)
  for (let i = 0; i < 16; i++) box(0.05, 2.3, 0.09, M.wood, -14.6 + i * 0.16, 1.15, -6.15);
  box(2.6, 0.06, 0.14, M.woodDark, -13.4, 0.03, -6.15);
  for (let i = 0; i < 5; i++) block(-14.4 + i * 0.55, -6.15, 0.25);

  // 화분
  for (const [x, z, s] of [[-6.6, -14.4, 1.2], [-14.6, -9.9, 1.0], [-6.7, -7.0, 0.9], [-11.6, -14.8, 0.8]]) {
    cyl(0.24 * s, 0.19 * s, 0.55 * s, M.pot, x, 0.275 * s, z);
    for (let k = 0; k < 3; k++) {
      const l = new THREE.Mesh(new THREE.IcosahedronGeometry(0.32 * s, 1), M.leaf);
      l.position.set(x + Math.sin(k * 2.1) * 0.12 * s, (0.75 + k * 0.32) * s, z + Math.cos(k * 2.1) * 0.12 * s);
      l.scale.set(1, 1.15, 1); g.add(l);
    }
    block(x, z, 0.3 * s);
  }

  g.traverse((o) => { o.raycast = () => {}; });
  mergeStatic(g); // 가구 · 책 200여 개를 재질별로 합친다(draw call 약 −190)
  scene.add(g);
  for (const b of blockers) {
    const p = new THREE.Vector3(b.x, 0, b.z);
    world.dynamic.push({ owner: g, getPosition: () => p, radius: b.r, top: b.top });
  }
  return g;
}

// 원목 의자(등받이 둥근 막대 느낌)
function chair(g, x, z, ry) {
  const c = new THREE.Group();
  const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.04, 20), M.wood);
  seat.position.y = 0.46; c.add(seat);
  for (const [lx, lz] of [[0.14, 0.14], [-0.14, 0.14], [0.14, -0.14], [-0.14, -0.14]]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.46, 8), M.woodDark);
    leg.position.set(lx, 0.23, lz); c.add(leg);
  }
  const back = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.02, 8, 20, Math.PI), M.wood);
  back.position.set(0, 0.78, 0.17); c.add(back);
  for (const sx of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.34, 8), M.woodDark);
    post.position.set(sx * 0.19, 0.62, 0.17); c.add(post);
  }
  c.position.set(x, 0, z); c.rotation.y = ry;
  c.name = 'LOUNGE_CHAIR';
  c.userData.seat = true; // 앉을 수 있는 자리(sitting.js). 등받이가 +z라 앉으면 −z를 본다
  g.add(c);
}

// 둥근 부스 소파: 높은 등받이 반원 + 둥근 좌석 + 가운데 작은 원탁. openYaw = 열린 쪽이 향하는 방향
function pod(g, x, z, openYaw, block) {
  const p = new THREE.Group();
  const R = 1.15;
  const backGeo = new THREE.CylinderGeometry(R, R, 1.25, 40, 1, true, Math.PI * 0.2, Math.PI * 1.6);
  const back = new THREE.Mesh(backGeo, M.fabric);
  back.material.side = THREE.DoubleSide;
  back.position.y = 0.625; p.add(back);
  const top = new THREE.Mesh(new THREE.TorusGeometry(R, 0.06, 8, 40, Math.PI * 1.6), M.fabric);
  top.rotation.x = Math.PI / 2; top.rotation.z = Math.PI * 0.7; top.position.y = 1.25; p.add(top);
  const seatGeo = new THREE.RingGeometry(R - 0.5, R, 40, 1, Math.PI * 0.2 + Math.PI / 2, Math.PI * 1.6);
  const seatTop = new THREE.Mesh(seatGeo, M.fabricDark);
  seatTop.rotation.x = -Math.PI / 2; seatTop.position.y = 0.45; p.add(seatTop);
  const seatSide = new THREE.Mesh(new THREE.CylinderGeometry(R - 0.5, R - 0.5, 0.45, 40, 1, true, Math.PI * 0.2, Math.PI * 1.6), M.fabricDark);
  seatSide.material.side = THREE.DoubleSide;
  seatSide.position.y = 0.225; p.add(seatSide);
  const table = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.04, 28), M.wood);
  table.position.y = 0.72; p.add(table);
  const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.2, 0.7, 12), M.black);
  leg.position.y = 0.35; p.add(leg);
  p.position.set(x, 0, z);
  // 원통의 열린 틈(각도 0 근처)이 +z를 향하므로 openYaw로 돌린다
  p.rotation.y = openYaw;
  // 앉을 자리 3곳(왼쪽 · 안쪽 · 오른쪽 좌석), 모두 가운데 원탁을 본다. 로컬 −z가 보는 방향이라 θ만큼 돌리면 된다
  for (const th of [Math.PI * 0.5, Math.PI, Math.PI * 1.5]) {
    const s = new THREE.Object3D();
    s.name = 'LOUNGE_POD_SEAT';
    s.position.set(Math.sin(th) * 0.85, 0, Math.cos(th) * 0.85);
    s.rotation.y = th;
    s.userData.seat = true;
    p.add(s);
  }
  g.add(p);
  // 부딪힘: 등받이 둘레 + 가운데
  for (let k = 0; k < 9; k++) {
    const a = Math.PI * 0.25 + (k / 8) * Math.PI * 1.5 + openYaw;
    block(x + Math.sin(a) * R * 0.9, z + Math.cos(a) * R * 0.9, 0.38, 1.31);
  }
  block(x, z, 0.4, 0.74); // 가운데 원탁(일어날 때 탁자 속으로 서지 않게)
  block(x, z, 0.5, 0.74);
}
