import * as THREE from 'three';

// 실제 택배 · 화물 상자처럼 보이게 그린 골판지 상자 무늬.
//  - 크라프트 종이 결과 골판지 줄, 잉크로 찍은 조달청 마크 · 품목 이름 · 취급 표시(ISO 780: 위쪽 화살표, 깨짐 주의, 물기 주의) · 재활용 표시 · 바코드 · LOT 번호
//  - 위 · 아래 면은 테이프가 가운데를 지나는 무늬
//  - 마크는 이 게임용으로 새로 그린 것이다(실제 기관 · 회사 로고가 아니다).
const INK = '#20344f';
const INK_RED = '#a8322b';
const FONT = '"Malgun Gothic", "Noto Sans KR", sans-serif';

function rngOf(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function kraftBase(g, S, r) {
  g.fillStyle = '#c59a69';
  g.fillRect(0, 0, S, S);
  // 골판지 결(가로 줄)과 종이 얼룩
  for (let y = 0; y < S; y += 5) {
    g.fillStyle = `rgba(110,72,36,${0.05 + r() * 0.05})`;
    g.fillRect(0, y, S, 2);
  }
  for (let i = 0; i < 80; i++) {
    g.fillStyle = `rgba(255,236,200,${0.03 + r() * 0.05})`;
    g.fillRect(r() * S, r() * S, 10 + r() * 40, 1 + r() * 2);
  }
  // 가장자리 눌린 모서리
  const grd = g.createLinearGradient(0, 0, 0, S);
  grd.addColorStop(0, 'rgba(60,35,10,0.18)');
  grd.addColorStop(0.08, 'rgba(60,35,10,0)');
  grd.addColorStop(0.92, 'rgba(60,35,10,0)');
  grd.addColorStop(1, 'rgba(60,35,10,0.22)');
  g.fillStyle = grd;
  g.fillRect(0, 0, S, S);
}

// 조달청 느낌의 둥근 마크(가상): 파란 원 + 체크 + 'PPS'
function emblem(g, x, y, R) {
  g.fillStyle = INK;
  g.beginPath(); g.arc(x, y, R, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#e8d9bd'; g.lineWidth = R * 0.14;
  g.beginPath(); g.arc(x, y, R * 0.8, 0, Math.PI * 2); g.stroke();
  g.lineWidth = R * 0.2; g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(x - R * 0.38, y - R * 0.05); g.lineTo(x - R * 0.08, y + R * 0.25); g.lineTo(x + R * 0.42, y - R * 0.3); g.stroke();
  g.fillStyle = '#e8d9bd'; g.textAlign = 'center';
  g.font = `900 ${R * 0.42}px ${FONT}`;
  g.fillText('PPS', x, y + R * 0.72);
}

function arrowsUp(g, x, y, s) {
  g.strokeStyle = INK; g.fillStyle = INK; g.lineWidth = s * 0.09; g.lineCap = 'round';
  for (const dx of [-s * 0.2, s * 0.2]) {
    g.beginPath(); g.moveTo(x + dx, y + s * 0.5); g.lineTo(x + dx, y - s * 0.28); g.stroke();
    g.beginPath(); g.moveTo(x + dx - s * 0.14, y - s * 0.18); g.lineTo(x + dx, y - s * 0.5); g.lineTo(x + dx + s * 0.14, y - s * 0.18); g.closePath(); g.fill();
  }
  g.beginPath(); g.moveTo(x - s * 0.38, y + s * 0.58); g.lineTo(x + s * 0.38, y + s * 0.58); g.stroke();
}

function wineGlass(g, x, y, s) {
  g.strokeStyle = INK; g.lineWidth = s * 0.08; g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(x - s * 0.34, y - s * 0.5); g.lineTo(x + s * 0.34, y - s * 0.5); g.lineTo(x + s * 0.06, y); g.lineTo(x - s * 0.06, y); g.closePath(); g.stroke();
  g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + s * 0.42); g.moveTo(x - s * 0.22, y + s * 0.5); g.lineTo(x + s * 0.22, y + s * 0.5); g.stroke();
  g.strokeStyle = INK_RED;
  g.beginPath(); g.moveTo(x - s * 0.1, y - s * 0.5); g.lineTo(x + s * 0.02, y - s * 0.28); g.lineTo(x - s * 0.06, y - s * 0.16); g.lineTo(x + s * 0.08, y); g.stroke();
}

function umbrella(g, x, y, s) {
  g.strokeStyle = INK; g.fillStyle = INK; g.lineWidth = s * 0.08; g.lineCap = 'round';
  g.beginPath(); g.arc(x, y - s * 0.05, s * 0.42, Math.PI, 0); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(x, y - s * 0.05); g.lineTo(x, y + s * 0.4); g.quadraticCurveTo(x, y + s * 0.55, x - s * 0.14, y + s * 0.5); g.stroke();
  for (const dx of [-0.3, 0, 0.3]) { g.beginPath(); g.moveTo(x + s * dx, y - s * 0.62); g.lineTo(x + s * dx - s * 0.04, y - s * 0.52); g.stroke(); }
}

function recycleMark(g, x, y, s) {
  g.strokeStyle = INK; g.lineWidth = s * 0.1; g.lineJoin = 'round'; g.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const a = -Math.PI / 2 + (i * Math.PI * 2) / 3;
    const a2 = a + (Math.PI * 2) / 3;
    const p = [x + Math.cos(a) * s * 0.42, y + Math.sin(a) * s * 0.42];
    const q = [x + Math.cos(a2) * s * 0.42, y + Math.sin(a2) * s * 0.42];
    g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke();
    const m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    const d = Math.atan2(q[1] - p[1], q[0] - p[0]);
    g.beginPath();
    g.moveTo(m[0] + Math.cos(d) * s * 0.12, m[1] + Math.sin(d) * s * 0.12);
    g.lineTo(m[0] + Math.cos(d + 2.4) * s * 0.14, m[1] + Math.sin(d + 2.4) * s * 0.14);
    g.lineTo(m[0] + Math.cos(d - 2.4) * s * 0.14, m[1] + Math.sin(d - 2.4) * s * 0.14);
    g.closePath(); g.fillStyle = INK; g.fill();
  }
}

function barcode(g, x, y, w, h, seed) {
  const r = rngOf(seed);
  g.fillStyle = '#f2ead8';
  g.fillRect(x - 4, y - 4, w + 8, h + 8);
  g.fillStyle = '#17212c';
  let cx = x;
  while (cx < x + w - 2) {
    const bw = 1 + Math.floor(r() * 3);
    g.fillRect(cx, y, bw, h);
    cx += bw + 1 + Math.floor(r() * 3);
  }
}

// 상자 옆면 한 칸(S × S). item: { name, sub, color, sym }
export function drawCartonSide(g, S, item, seed = 1) {
  const r = rngOf(seed);
  kraftBase(g, S, r);
  g.textAlign = 'left';
  // 위쪽 마크 줄: 조달청 마크 + 기관 이름
  emblem(g, S * 0.13, S * 0.14, S * 0.085);
  g.fillStyle = INK;
  g.font = `900 ${S * 0.082}px ${FONT}`;
  g.fillText('조달청 공공조달', S * 0.25, S * 0.145);
  g.font = `700 ${S * 0.05}px ${FONT}`;
  g.fillText('PUBLIC PROCUREMENT SERVICE', S * 0.25, S * 0.205);
  g.fillRect(S * 0.05, S * 0.255, S * 0.9, S * 0.012);
  // 품목 이름: 폭에 맞춰 가장 크게
  g.textAlign = 'center';
  g.fillStyle = INK;
  let fs = S * 0.2;
  const f = (n) => `900 ${n}px ${FONT}`;
  g.font = f(fs);
  while (g.measureText(item.name).width > S * 0.86 && fs > S * 0.08) { fs -= S * 0.01; g.font = f(fs); }
  g.fillText(item.name, S / 2, S * 0.46);
  // 분류 띠(잉크로 찍은 색 띠)
  g.fillStyle = item.color;
  g.fillRect(S * 0.05, S * 0.53, S * 0.9, S * 0.075);
  g.fillStyle = '#fff8e8';
  g.font = `800 ${S * 0.052}px ${FONT}`;
  g.fillText(item.sub ?? '', S / 2, S * 0.585);
  // 취급 표시 4개
  const sy = S * 0.74, ss = S * 0.13;
  arrowsUp(g, S * 0.13, sy, ss);
  wineGlass(g, S * 0.29, sy, ss);
  umbrella(g, S * 0.45, sy, ss);
  recycleMark(g, S * 0.61, sy, ss);
  // 바코드 + LOT
  barcode(g, S * 0.7, S * 0.66, S * 0.25, S * 0.13, seed * 7 + 3);
  g.fillStyle = INK; g.textAlign = 'right';
  g.font = `700 ${S * 0.04}px ${FONT}`;
  g.fillText(`LOT 2040-${String(100 + (seed * 37) % 900)}`, S * 0.95, S * 0.855);
  g.textAlign = 'left';
  g.fillText(item.note ?? '공공조달 물품', S * 0.05, S * 0.91);
  // 아래 모서리의 테이프 자국
  g.fillStyle = 'rgba(232,214,176,0.55)';
  g.fillRect(S * 0.46, 0, S * 0.08, S * 0.035);
}

// 상자 위 · 아래 면: 가운데를 지나는 포장 테이프
export function drawCartonTop(g, S) {
  const r = rngOf(99);
  kraftBase(g, S, r);
  g.fillStyle = 'rgba(214,190,146,0.82)';
  g.fillRect(S * 0.42, 0, S * 0.16, S);
  g.fillStyle = 'rgba(120,90,50,0.35)';
  g.fillRect(S * 0.42, 0, 2, S);
  g.fillRect(S * 0.58, 0, 2, S);
  g.save();
  g.translate(S * 0.5, S * 0.5);
  g.rotate(-Math.PI / 2);
  g.fillStyle = 'rgba(32,52,79,0.55)';
  g.textAlign = 'center';
  g.font = `900 ${S * 0.06}px ${FONT}`;
  g.fillText('조달청 · 취급주의 · 조달청 · 취급주의', 0, S * 0.02);
  g.restore();
}

// 아틀라스: 칸 0 = 위 · 아래, 칸 1..N = 품목 옆면(인쇄면), 칸 N+1 = 옆면 끝(인쇄 없이 작은 표시만). 각 칸 CELL px
const CELL = 256, COLS = 4;

// 끝면: 실제 상자의 짧은 옆면처럼 인쇄가 거의 없고 화살표와 작은 마크, 바코드만
function drawCartonEnd(g, S) {
  const r = rngOf(7);
  kraftBase(g, S, r);
  emblem(g, S * 0.2, S * 0.22, S * 0.08);
  g.fillStyle = INK; g.textAlign = 'left';
  g.font = `900 ${S * 0.07}px ${FONT}`;
  g.fillText('조달청', S * 0.32, S * 0.25);
  arrowsUp(g, S * 0.75, S * 0.24, S * 0.13);
  barcode(g, S * 0.1, S * 0.72, S * 0.3, S * 0.12, 91);
  recycleMark(g, S * 0.78, S * 0.78, S * 0.13);
}

export function cartonAtlas(items) {
  const rows = Math.ceil((items.length + 2) / COLS);
  const c = document.createElement('canvas');
  c.width = CELL * COLS; c.height = CELL * rows;
  const g = c.getContext('2d');
  const cell = (i, draw) => {
    g.save();
    g.translate((i % COLS) * CELL, Math.floor(i / COLS) * CELL);
    g.beginPath(); g.rect(0, 0, CELL, CELL); g.clip();
    draw();
    g.restore();
  };
  cell(0, () => drawCartonTop(g, CELL));
  items.forEach((it, i) => cell(i + 1, () => drawCartonSide(g, CELL, it, i + 2)));
  cell(items.length + 1, () => drawCartonEnd(g, CELL));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return { texture: t, cols: COLS, rows, endCell: items.length + 1 };
}

// 상자(AABB) 삼각형의 UV를 아틀라스 칸으로 다시 쓴다. 한 면이 정점 4개를 따로 가진 상자(정점 24개)만 쓸 수 있다.
// faceCell: 인쇄면 칸 번호(1부터), 0번 칸은 위 · 아래. printX: true면 ±x 면이 인쇄면이고 ±z 면이 끝면(상자를 90° 돌려 둔 것처럼 보인다)
// 지오메트리 로컬 좌표로 계산한다(월드 변환이 있어도 면 방향은 같다)
export function remapBoxUV(geometry, tris, faceCell, atlas, printX = false) {
  const pos = geometry.attributes.position, nor = geometry.attributes.normal, uv = geometry.attributes.uv, idx = geometry.index.array;
  const min = new THREE.Vector3(Infinity, Infinity, Infinity), max = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
  const verts = new Set();
  for (const t of tris) for (let k = 0; k < 3; k++) verts.add(idx[t * 3 + k]);
  for (const v of verts) {
    min.set(Math.min(min.x, pos.getX(v)), Math.min(min.y, pos.getY(v)), Math.min(min.z, pos.getZ(v)));
    max.set(Math.max(max.x, pos.getX(v)), Math.max(max.y, pos.getY(v)), Math.max(max.z, pos.getZ(v)));
  }
  const size = max.clone().sub(min);
  for (const v of verts) {
    const nx = nor.getX(v), ny = nor.getY(v), nz = nor.getZ(v);
    const ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz);
    const px = pos.getX(v), py = pos.getY(v), pz = pos.getZ(v);
    let cell, u, w;
    if (ay >= ax && ay >= az) {
      cell = 0; u = (px - min.x) / size.x; w = (pz - min.z) / size.z;
    } else {
      const alongZ = az >= ax;
      cell = alongZ === !printX ? faceCell : atlas.endCell;
      w = (py - min.y) / size.y;
      if (alongZ) u = nz > 0 ? (px - min.x) / size.x : (max.x - px) / size.x;
      else u = nx > 0 ? (max.z - pz) / size.z : (pz - min.z) / size.z;
    }
    const col = cell % atlas.cols, row = Math.floor(cell / atlas.cols);
    const cu = Math.min(Math.max(u, 0.004), 0.996), cv = Math.min(Math.max(w, 0.004), 0.996);
    uv.setXY(v, (col + cu) / atlas.cols, 1 - (row + 1 - cv) / atlas.rows);
  }
  uv.needsUpdate = true;
}

// ---------- 원자재 드럼 ----------
// 드럼 옆면: 철판 + 가로 보강 띠 + 앞쪽에 붙인 세로 라벨(품목 이름 · 분류 · 무게 · 취급 표시 · 바코드). 라벨은 칸 가운데 40 %.
// 실제 창고처럼 드럼 색이 여러 가지이되, 같은 품목은 늘 같은 색이다(품목마다 색 하나).
export const DRUM_COLORS = [
  { name: 'blue', shade: ['#3a6791', '#4f81ad'], lid: ['#46749d', '#5b8bb6'] },
  { name: 'green', shade: ['#34714a', '#4f9566'], lid: ['#3d7f55', '#5aa373'] },
  { name: 'red', shade: ['#8f3830', '#b94f45'], lid: ['#a0443b', '#c65b50'] },
  { name: 'yellow', shade: ['#b8962f', '#dcb94d'], lid: ['#c6a43a', '#e6c65a'] },
  { name: 'gray', shade: ['#626b73', '#87919a'], lid: ['#6e777f', '#929ca5'] },
  { name: 'black', shade: ['#23282d', '#3a4148'], lid: ['#2c3238', '#444b53'] },
  { name: 'white', shade: ['#c9cdd1', '#eceff1'], lid: ['#d3d7da', '#f3f5f6'] },
  { name: 'orange', shade: ['#b9622a', '#dc8040'], lid: ['#c7712f', '#e68f4c'] },
];
const DRUM_CELL = 512, DRUM_COLS = 4, DRUM_VARIANTS = 1;
// 품목 gi가 쓰는 색 번호(같은 품목은 같은 색)
export const drumColorOf = (gi) => gi % 8;
export const DRUM_VARIANT_COUNT = DRUM_VARIANTS;

export function drumAtlas(items) {
  const cells = 8 + items.length * DRUM_VARIANTS;
  const rows = Math.ceil(cells / DRUM_COLS);
  const c = document.createElement('canvas');
  c.width = DRUM_CELL * DRUM_COLS; c.height = DRUM_CELL * rows;
  const g = c.getContext('2d');
  const S = DRUM_CELL;
  const steel = (shade) => {
    const gr = g.createLinearGradient(0, 0, S, 0);
    gr.addColorStop(0, shade[0]); gr.addColorStop(0.5, shade[1]); gr.addColorStop(1, shade[0]);
    g.fillStyle = gr; g.fillRect(0, 0, S, S);
  };
  const cell = (i, draw) => {
    g.save();
    g.translate((i % DRUM_COLS) * S, Math.floor(i / DRUM_COLS) * S);
    g.beginPath(); g.rect(0, 0, S, S); g.clip();
    draw();
    g.restore();
  };
  // 칸 0~7: 색별 뚜껑(철판 + 동심원)
  DRUM_COLORS.forEach((col, i) => cell(i, () => {
    steel(col.lid);
    g.strokeStyle = 'rgba(20,30,40,0.4)'; g.lineWidth = 5;
    for (const r of [0.46, 0.32, 0.12]) { g.beginPath(); g.arc(S / 2, S / 2, S * r, 0, Math.PI * 2); g.stroke(); }
  }));
  const dark = (n) => n === 'black' || n === 'blue' || n === 'red' || n === 'green';
  items.forEach((it, gi) => {
    for (let v = 0; v < DRUM_VARIANTS; v++) {
      const col = DRUM_COLORS[drumColorOf(gi, v)];
      cell(8 + gi * DRUM_VARIANTS + v, () => {
        steel(col.shade);
        // 가로 보강 띠 + 녹 자국(색마다 조금씩 다르게)
        for (const y of [0.18, 0.5, 0.82]) {
          g.fillStyle = 'rgba(10,20,30,0.42)'; g.fillRect(0, S * y - 4, S, 8);
          g.fillStyle = 'rgba(255,255,255,0.2)'; g.fillRect(0, S * y - 6, S, 3);
        }
        const rr = rngOf(gi * 17 + v * 5 + 3);
        for (let k = 0; k < 14; k++) {
          g.fillStyle = `rgba(110,60,25,${0.05 + rr() * 0.1})`;
          g.fillRect(rr() * S, rr() * S, 4 + rr() * 14, 10 + rr() * 40);
        }
        // 앞쪽 라벨(칸 가운데 40 %)
        const lx = S * 0.3, lw = S * 0.4, ly = S * 0.08, lh = S * 0.84;
        g.fillStyle = dark(col.name) ? '#f1ead9' : '#f7f4ec';
        g.beginPath(); g.roundRect(lx, ly, lw, lh, 7); g.fill();
        g.fillStyle = it.color; g.fillRect(lx, ly, lw, lh * 0.075);
        emblem(g, lx + lw / 2, ly + lh * 0.17, lw * 0.15);
        g.fillStyle = INK; g.textAlign = 'center';
        g.font = `800 ${lw * 0.095}px ${FONT}`;
        g.fillText('조달청 비축', lx + lw / 2, ly + lh * 0.3);
        const words = it.name.split(' ');
        const lines = words.length > 2 ? [words.slice(0, words.length - 1).join(' '), words[words.length - 1]] : words;
        let fs = lw * 0.3;
        const font = (n) => `900 ${n}px ${FONT}`;
        g.font = font(fs);
        while (Math.max(...lines.map((l) => g.measureText(l).width)) > lw * 0.9 && fs > 10) { fs -= 2; g.font = font(fs); }
        lines.forEach((l, k) => g.fillText(l, lx + lw / 2, ly + lh * 0.4 + fs * (0.95 + k * 1.05)));
        const by = ly + lh * 0.4 + fs * (0.95 + lines.length * 1.05) + lh * 0.02;
        g.fillStyle = it.color; g.fillRect(lx + lw * 0.08, by, lw * 0.84, lh * 0.06);
        g.fillStyle = '#fff8e8'; g.font = `800 ${lw * 0.085}px ${FONT}`;
        g.fillText(it.sub ?? '', lx + lw / 2, by + lh * 0.045);
        g.fillStyle = INK; g.font = `900 ${lw * 0.13}px ${FONT}`;
        g.fillText('180 kg', lx + lw / 2, by + lh * 0.14);
        const hy = by + lh * 0.2;
        arrowsUp(g, lx + lw * 0.2, hy, lw * 0.18);
        umbrella(g, lx + lw * 0.5, hy, lw * 0.18);
        recycleMark(g, lx + lw * 0.8, hy, lw * 0.18);
        barcode(g, lx + lw * 0.1, Math.min(hy + lh * 0.07, ly + lh - lh * 0.1), lw * 0.8, lh * 0.055, gi * 11 + 5);
      });
    }
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return { texture: t, cols: DRUM_COLS, rows };
}

// 원통(드럼) 삼각형의 UV를 아틀라스 칸으로 다시 쓴다. 옆면의 라벨은 base + offset 방향(라디안, 0 = +z)을 향하고, 이음매는 그 반대쪽에 온다.
// offset이 ±80°를 넘으면 이음매가 앞쪽에 보이므로 그 안에서만 돌린다.
export function remapDrumUV(geometry, tris, sideCell, lidCell, atlas, base = 0, offset = 0) {
  const pos = geometry.attributes.position, nor = geometry.attributes.normal, uv = geometry.attributes.uv, idx = geometry.index.array;
  const verts = new Set();
  for (const t of tris) for (let k = 0; k < 3; k++) verts.add(idx[t * 3 + k]);
  const min = new THREE.Vector3(Infinity, Infinity, Infinity), max = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
  for (const v of verts) {
    min.set(Math.min(min.x, pos.getX(v)), Math.min(min.y, pos.getY(v)), Math.min(min.z, pos.getZ(v)));
    max.set(Math.max(max.x, pos.getX(v)), Math.max(max.y, pos.getY(v)), Math.max(max.z, pos.getZ(v)));
  }
  const cx = (min.x + max.x) / 2, cz = (min.z + max.z) / 2, size = max.clone().sub(min);
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  for (const v of verts) {
    const ay = Math.abs(nor.getY(v));
    const px = pos.getX(v), py = pos.getY(v), pz = pos.getZ(v);
    let cell, u, w;
    if (ay > 0.7) { cell = lidCell; u = (px - min.x) / size.x; w = (pz - min.z) / size.z; }
    else {
      cell = sideCell;
      u = (wrap(Math.atan2(px - cx, pz - cz) - base - offset) + Math.PI) / (Math.PI * 2);
      w = (py - min.y) / size.y;
    }
    const col = cell % atlas.cols, row = Math.floor(cell / atlas.cols);
    const cu = Math.min(Math.max(u, 0.003), 0.997), cv = Math.min(Math.max(w, 0.003), 0.997);
    uv.setXY(v, (col + cu) / atlas.cols, 1 - (row + 1 - cv) / atlas.rows);
  }
  uv.needsUpdate = true;
}
