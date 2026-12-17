import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// 수납장에 올려 두는 조달 물품 모형. 도형을 이어 붙여 만든 간단한 모형이라 한 종류당 지오메트리 하나(정점 색)로 합쳐 그린다.
//  - 발은 y = 0, 가로 · 세로는 가운데 기준
//  - 크기는 실제와 비슷하게 만들되, 칸에 맞춰 줄이는 일은 호출하는 쪽(quest.js)이 한다(너무 큰 것은 줄인다)
// 만든 물품: 드론 · 방역 로봇 · 이동식 발전기 · 전기차 충전기 · 스마트 가로등 · 공기질 관리 장치 · 누수 감지 센서 · 구급 키트 · 잉곳(알루미늄 · 구리)
//   + 사무용 컴퓨터 · 서버 · 의자(조달청 다수공급자계약에서 많이 거래되는 사무용 물품 예시)
const C = (hex) => new THREE.Color(hex);

class Kit {
  constructor() { this.parts = []; }
  add(geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    g.rotateX(rx); g.rotateY(ry); g.rotateZ(rz);
    g.translate(x, y, z);
    const col = C(color), n = g.attributes.position.count, arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) col.toArray(arr, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k);
    this.parts.push(g);
    return this;
  }
  box(w, h, d, color, x, y, z, ...r) { return this.add(new THREE.BoxGeometry(w, h, d), color, x, y + h / 2, z, ...r); }
  cyl(rt, rb, h, color, x, y, z, seg = 14, ...r) { return this.add(new THREE.CylinderGeometry(rt, rb, h, seg), color, x, y + h / 2, z, ...r); }
  ball(r, color, x, y, z, sx = 1, sy = 1, sz = 1) {
    const g = new THREE.SphereGeometry(r, 14, 10);
    g.scale(sx, sy, sz);
    return this.add(g, color, x, y, z);
  }
  build() {
    const geo = mergeGeometries(this.parts, false);
    geo.computeBoundingBox();
    const b = geo.boundingBox;
    // 바닥 가운데 기준으로 맞춘다
    geo.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2);
    geo.computeBoundingBox();
    return geo;
  }
}

const BUILDERS = {
  '산불 대응 드론'() {
    const k = new Kit();
    k.box(0.34, 0.1, 0.34, '#2f3a46', 0, 0.12, 0);
    k.box(0.22, 0.05, 0.22, '#f2f4f6', 0, 0.22, 0);
    k.ball(0.07, '#1b1f26', 0, 0.1, 0.18, 1, 1, 1); // 카메라
    k.box(0.1, 0.05, 0.06, '#d9482b', 0, 0.26, -0.1); // 경고 표시등 자리
    for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      k.box(0.5, 0.03, 0.04, '#2f3a46', sx * 0.2, 0.17, sz * 0.2, 0, sx * sz * Math.PI / 4, 0);
      k.cyl(0.03, 0.03, 0.08, '#1b1f26', sx * 0.4, 0.15, sz * 0.4);
      k.cyl(0.17, 0.17, 0.012, '#9fb3c2', sx * 0.4, 0.24, sz * 0.4, 20);
      k.box(0.03, 0.12, 0.03, '#2f3a46', sx * 0.12, 0, sz * 0.12); // 다리
    }
    k.box(0.5, 0.02, 0.03, '#2f3a46', 0, 0.01, 0.12);
    k.box(0.5, 0.02, 0.03, '#2f3a46', 0, 0.01, -0.12);
    return k.build();
  },
  '방역 로봇'() {
    const k = new Kit();
    k.box(0.5, 0.1, 0.6, '#3c4652', 0, 0.12, 0);
    k.cyl(0.16, 0.16, 0.14, '#1b1f26', 0.28, 0, 0.2, 14, 0, 0, Math.PI / 2);
    k.cyl(0.16, 0.16, 0.14, '#1b1f26', -0.28, 0, 0.2, 14, 0, 0, Math.PI / 2);
    k.cyl(0.16, 0.16, 0.14, '#1b1f26', 0.28, 0, -0.2, 14, 0, 0, Math.PI / 2);
    k.cyl(0.16, 0.16, 0.14, '#1b1f26', -0.28, 0, -0.2, 14, 0, 0, Math.PI / 2);
    k.cyl(0.22, 0.26, 0.42, '#f4f6f8', 0, 0.22, 0, 20);
    k.ball(0.22, '#f4f6f8', 0, 0.64, 0, 1, 0.7, 1);
    k.box(0.3, 0.1, 0.05, '#2fb7d6', 0, 0.58, 0.2); // 얼굴 화면
    k.cyl(0.03, 0.03, 0.3, '#9fb3c2', 0.18, 0.64, 0, 8, 0, 0, -0.5);
    k.cyl(0.04, 0.02, 0.1, '#d9482b', 0.3, 0.88, 0, 8);
    k.box(0.5, 0.03, 0.04, '#d9482b', 0, 0.3, 0.26);
    return k.build();
  },
  '이동식 발전기'() {
    const k = new Kit();
    k.box(0.9, 0.06, 0.55, '#2c3138', 0, 0.12, 0);
    k.box(0.04, 0.14, 0.04, '#2c3138', 0.4, 0, 0.22); k.box(0.04, 0.14, 0.04, '#2c3138', -0.4, 0, 0.22);
    k.box(0.04, 0.14, 0.04, '#2c3138', 0.4, 0, -0.22); k.box(0.04, 0.14, 0.04, '#2c3138', -0.4, 0, -0.22);
    k.box(0.82, 0.42, 0.5, '#e0a21e', 0, 0.18, 0);
    k.box(0.5, 0.06, 0.52, '#2c3138', 0.0, 0.58, 0);
    k.cyl(0.14, 0.14, 0.22, '#c4361f', -0.28, 0.6, 0, 16);
    k.box(0.3, 0.2, 0.02, '#1b1f26', 0.2, 0.3, 0.26);
    k.cyl(0.03, 0.03, 0.04, '#d9482b', 0.12, 0.34, 0.28, 8, Math.PI / 2);
    k.cyl(0.03, 0.03, 0.04, '#4dd08a', 0.28, 0.34, 0.28, 8, Math.PI / 2);
    k.box(0.04, 0.5, 0.04, '#2c3138', 0.4, 0.42, -0.22); k.box(0.04, 0.5, 0.04, '#2c3138', -0.4, 0.42, -0.22);
    k.box(0.84, 0.04, 0.04, '#2c3138', 0, 0.92, -0.22);
    return k.build();
  },
  '전기차 충전기'() {
    const k = new Kit();
    k.box(0.4, 0.06, 0.3, '#59616b', 0, 0, 0);
    k.box(0.3, 1.2, 0.2, '#e9edf0', 0, 0.06, 0);
    k.box(0.26, 0.5, 0.02, '#161a20', 0, 0.62, 0.11);
    k.box(0.2, 0.1, 0.02, '#2fd69a', 0, 0.9, 0.12);
    k.box(0.3, 0.12, 0.21, '#2fd69a', 0, 1.12, 0);
    k.box(0.08, 0.2, 0.06, '#1b1f26', 0.18, 0.5, 0.06);
    k.cyl(0.015, 0.015, 0.6, '#1b1f26', 0.2, 0.2, 0.08, 6);
    return k.build();
  },
  '스마트 가로등 모듈'() {
    const k = new Kit();
    k.cyl(0.1, 0.12, 0.08, '#59616b', 0, 0, 0, 12);
    k.cyl(0.04, 0.05, 1.1, '#d3d9de', 0, 0.08, 0, 12);
    k.box(0.5, 0.05, 0.05, '#d3d9de', 0.2, 1.1, 0);
    k.box(0.26, 0.05, 0.14, '#fff2b5', 0.42, 1.08, 0);
    k.box(0.28, 0.04, 0.16, '#59616b', 0.42, 1.13, 0);
    k.box(0.12, 0.1, 0.1, '#2fb7d6', -0.04, 0.9, 0); // 센서 · 통신 모듈
    return k.build();
  },
  '공기질 관리 장치'() {
    const k = new Kit();
    k.cyl(0.24, 0.26, 0.9, '#eef1f3', 0, 0.04, 0, 24);
    k.cyl(0.25, 0.25, 0.04, '#59616b', 0, 0, 0, 24);
    k.cyl(0.2, 0.2, 0.03, '#2fb7d6', 0, 0.94, 0, 24);
    k.box(0.24, 0.1, 0.02, '#161a20', 0, 0.74, 0.24);
    k.box(0.1, 0.03, 0.02, '#4dd08a', -0.05, 0.74, 0.25);
    for (let i = 0; i < 5; i++) k.box(0.3, 0.012, 0.012, '#c3cad0', 0, 0.2 + i * 0.07, 0.25);
    return k.build();
  },
  'AI 누수 감지 센서'() {
    const k = new Kit();
    k.box(0.7, 0.04, 0.5, '#59616b', 0, 0, 0);
    for (let i = 0; i < 6; i++) {
      const x = -0.22 + (i % 3) * 0.22, z = -0.12 + Math.floor(i / 3) * 0.24;
      k.cyl(0.07, 0.07, 0.08, '#2fb7d6', x, 0.04, z, 14);
      k.cyl(0.01, 0.01, 0.1, '#1b1f26', x + 0.04, 0.12, z, 6);
      k.cyl(0.035, 0.035, 0.01, '#f4f6f8', x, 0.12, z, 14);
    }
    return k.build();
  },
  '구급 키트'() {
    const k = new Kit();
    for (let i = 0; i < 3; i++) {
      const y = i * 0.2;
      k.box(0.5, 0.18, 0.34, '#f4f6f8', (i - 1) * 0.04, y, 0);
      k.box(0.52, 0.03, 0.36, '#d9482b', (i - 1) * 0.04, y + 0.17, 0);
      k.box(0.14, 0.02, 0.04, '#d9482b', (i - 1) * 0.04, y + 0.19, 0.0);
      k.box(0.04, 0.02, 0.14, '#d9482b', (i - 1) * 0.04, y + 0.19, 0.0);
      k.box(0.1, 0.07, 0.04, '#9fb3c2', (i - 1) * 0.04, y + 0.05, 0.18);
    }
    return k.build();
  },
  '알루미늄 잉곳'() { return ingots('#c9d2d9'); },
  '구리 잉곳'() { return ingots('#c9763a'); },
  '사무용 컴퓨터'() {
    const k = new Kit();
    k.box(0.22, 0.45, 0.45, '#2f3640', -0.36, 0, 0);
    k.box(0.14, 0.02, 0.02, '#4dd08a', -0.36, 0.38, 0.23);
    k.box(0.5, 0.32, 0.03, '#15191f', 0.1, 0.32, 0);
    k.box(0.47, 0.28, 0.02, '#2f8fd6', 0.1, 0.34, 0.02);
    k.box(0.05, 0.12, 0.05, '#59616b', 0.1, 0.2, -0.02);
    k.box(0.22, 0.02, 0.14, '#59616b', 0.1, 0.18, -0.03);
    k.box(0.4, 0.02, 0.14, '#3c4652', 0.1, 0.0, 0.22);
    return k.build();
  },
  '서버'() {
    const k = new Kit();
    k.box(0.6, 1.1, 0.8, '#232a33', 0, 0, 0);
    for (let i = 0; i < 8; i++) {
      k.box(0.54, 0.09, 0.02, '#3a4552', 0, 0.06 + i * 0.125, 0.41);
      k.box(0.04, 0.02, 0.02, i % 3 ? '#4dd08a' : '#f2b23e', 0.2, 0.09 + i * 0.125, 0.42);
    }
    return k.build();
  },
  '사무용 의자'() {
    const k = new Kit();
    k.cyl(0.03, 0.03, 0.4, '#59616b', 0, 0.08, 0, 8);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      k.box(0.3, 0.03, 0.05, '#2c3138', Math.cos(a) * 0.15, 0.04, Math.sin(a) * 0.15, 0, -a, 0);
      k.cyl(0.03, 0.03, 0.04, '#1b1f26', Math.cos(a) * 0.3, 0, Math.sin(a) * 0.3, 8);
    }
    k.box(0.5, 0.08, 0.5, '#2f5f8a', 0, 0.48, 0);
    k.box(0.46, 0.5, 0.06, '#2f5f8a', 0, 0.56, -0.22);
    k.box(0.04, 0.04, 0.3, '#2c3138', 0.26, 0.64, -0.02); k.box(0.04, 0.04, 0.3, '#2c3138', -0.26, 0.64, -0.02);
    return k.build();
  },
};

function ingots(color) {
  const k = new Kit();
  const rows = [3, 2, 1];
  rows.forEach((n, row) => {
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * 0.34;
      k.box(0.3, 0.12, 0.5, color, x, row * 0.12, 0);
      k.box(0.24, 0.02, 0.42, '#ffffff', x, row * 0.12 + 0.12, 0); // 윗면 반사
    }
  });
  return k.build();
}

const cache = new Map();
let material = null;
export function propMaterial() {
  return (material ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.15, emissive: 0x000000 }));
}

// 이름에 맞는 모형 지오메트리(없으면 null). 같은 이름은 하나를 함께 쓴다
export function propGeometry(name) {
  if (!BUILDERS[name]) return null;
  let g = cache.get(name);
  if (!g) { g = BUILDERS[name](); cache.set(name, g); }
  return g;
}

// 수납 선반에 놓는 이름표 판: "방역 로봇" + "4대 보관". 모형 앞쪽 선반 가장자리에 세워 둔다. 같은 물품은 재질 하나를 함께 쓴다
const tagCache = new Map();
let tagGeometry = null;
export function shelfTag(goods) {
  tagGeometry ??= new THREE.PlaneGeometry(0.62, 0.22);
  let mat = tagCache.get(goods.name);
  if (!mat) {
    const c = document.createElement('canvas');
    c.width = 1024; c.height = 220;
    const g = c.getContext('2d');
    g.fillStyle = '#10232e'; g.beginPath(); g.roundRect(0, 0, 1024, 220, 12); g.fill();
    g.fillStyle = '#91beb6'; g.fillRect(12, 12, 5, 196);
    g.strokeStyle = '#617b82'; g.lineWidth = 3; g.strokeRect(2, 2, 1020, 216);
    g.textAlign = 'center'; g.fillStyle = '#ffffff';
    let fs = 80;
    const f = (n) => `900 ${n}px "Malgun Gothic","Noto Sans KR",sans-serif`;
    g.font = f(fs);
    while (g.measureText(goods.name).width > 940 && fs > 30) { fs -= 4; g.font = f(fs); }
    g.fillText(goods.name, 512, 112);
    g.fillStyle = '#9fc3d4'; g.font = '800 40px "Malgun Gothic","Noto Sans KR",sans-serif';
    g.fillText(goods.qty ? `${goods.qty}${goods.unit} 보관 · ${goods.note}` : goods.note, 512, 180);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    mat = new THREE.MeshBasicMaterial({ map: t, toneMapped: false });
    tagCache.set(goods.name, mat);
  }
  const m = new THREE.Mesh(tagGeometry, mat);
  m.raycast = () => {};
  return m;
}
