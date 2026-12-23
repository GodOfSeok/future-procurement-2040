import * as THREE from 'three';
import { mergeStatic } from './staticmerge.js';
import { interiorMaterials, softBox, oval } from './interior-kit.js';
import { dressBoothInterior } from './future-booth-interior.js';

const BOOTHS = [
  ['AI_REVIEW', 'AI 조달 관제실', '01 · PROCUREMENT CONTROL', 'control'],
  ['REQUEST', '홀로 협상실', '02 · CONTRACT & COLLABORATION', 'talk'],
  ['SUPPLY', '원격 로봇 작전실', '03 · SUPPLY & OPERATIONS', 'robot'],
];
export function setupProcurementBooth(hall) {
  const M = interiorMaterials();
  const signGlow = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x6fe7f0).multiplyScalar(1.2), toneMapped: false });
  for (const [id, name, english, icon] of BOOTHS) {
    const booth = hall.getObjectByName(`BOOTH_${id}_ROOT`); if (!booth) continue;
    for (const suffix of ['SHELL', 'CROWN', 'ACCENT', 'ACCENT_OUTER', 'DRESS', 'NAVY_PANELS']) {
      const old = hall.getObjectByName(`BOOTH_${id}_${suffix}`); if (old) old.visible = false;
    }
    for (const n of [`FUTURE_POD_${id}`, `LABEL_PLATE_${id}`]) { const old = hall.getObjectByName(n); if (old) old.visible = false; }
    hall.traverse(o => {
      if (o.userData.for_screen === `LABEL_PLATE_${id}` || (/^(HOLO_(FX|LAYER)_|GLOW_SCREEN_)/.test(o.name) && o.name.includes(id))) o.visible = false;
    });
    const root = new THREE.Group(); root.name = `FUTURE_PAVILION_${id}`; booth.add(root);
    // Layered elliptical roof: deep rounded eaves, inset bronze reveal, continuous warm cove.
    oval(root, 4.38, 3.52, 0.2, [0, 3.83, -2.55], M.ivory);
    oval(root, 4.3, 3.44, 0.06, [0, 3.74, -2.55], M.bronze, 0.25);
    oval(root, 4.18, 3.32, 0.035, [0, 3.69, -2.55], M.glow, 0.065);
    oval(root, 4.04, 3.18, 0.07, [0, 3.71, -2.55], M.ivory);
    // Preserve the existing clear passage and physical wall footprint.
    for (const side of [-1, 1]) {
      softBox(root, [0.18, 3.68, 0.22], [side * 3.76, 1.84, -0.18], M.bronze);
      // Short return beams connect the front posts to the inset elliptical eave.
      softBox(root, [0.18, 0.12, 1.28], [side * 3.76, 3.65, -0.71], M.bronze);
      softBox(root, [0.15, 0.16, 4.9], [side * 3.77, 0.08, -2.73], M.stone);
      for (let i = 0; i < 4; i++) {
        const z = -0.88 - i * 1.21;
        softBox(root, [0.022, 3.38, 1.18], [side * 3.77, 1.87, z], M.glass, 0.005);
        softBox(root, [0.045, 3.5, 0.045], [side * 3.77, 1.83, z - 0.6], M.bronze, 0.01);
      }
      softBox(root, [0.07, 0.045, 4.9], [side * 3.77, 0.94, -2.73], M.bronze, 0.01);
    }
    // The original rear wall is an arc. Match its radius so the existing collision is accurate.
    const radius = (3.9 * 3.9 + 0.85 * 0.85) / (2 * 0.85), cy = 5.85 - radius;
    for (let i = 0; i < 20; i++) {
      const x = -3.705 + i * 0.39, z = -(cy + Math.sqrt(radius * radius - x * x));
      const panel = softBox(root, [0.385, 3.6, 0.12], [x, 1.8, z], M.ivory, 0.018);
      panel.rotation.y = Math.asin(-x / radius);
    }
    dressBoothInterior(root, id, M);
    // 시안의 유리 파빌리온 간판: 흰 판 위에 아이콘 원판 · 한글 이름 · 영문 부제, 아래에 하늘색 빛줄.
    softBox(root, [5.6, 0.84, 0.16], [0, 3.23, 0.24], M.ivory, 0.08);
    softBox(root, [5.2, 0.03, 0.02], [0, 2.87, 0.34], signGlow, 0.008);
    const title = raisedText(name, M.dark, 3.2, 0.018);
    const sub = signLabel(english, 0.135, '#1d7c82');
    title.geometry.computeBoundingBox();
    const titleW = title.geometry.boundingBox.max.x - title.geometry.boundingBox.min.x;
    const textW = Math.max(titleW, sub.userData.width), iconD = 0.6, gap = 0.2;
    const left = -(iconD + gap + textW) / 2;
    const badge = signIcon(icon, iconD); badge.position.set(left + iconD / 2, 3.23, 0.326); root.add(badge);
    title.position.set(left + iconD + gap + titleW / 2, 3.33, 0.335); root.add(title);
    sub.position.set(left + iconD + gap + sub.userData.width / 2, 3.05, 0.326); root.add(sub);
    booth.traverse(o => { if (o.name === 'BOOTH_LIGHT_STRIP') o.visible = false; });
    const screen = hall.getObjectByName({ AI_REVIEW: 'SCREEN_AI_REVIEW_MAIN', REQUEST: 'SCREEN_REQUEST_VIDEOCALL', SUPPLY: 'SCREEN_TELEOP_FEED' }[id]);
    if (screen) {
      screen.updateWorldMatrix(true, false); booth.updateWorldMatrix(true, false);
      const center = booth.worldToLocal(new THREE.Box3().setFromObject(screen).getCenter(new THREE.Vector3()));
      softBox(root, [(screen.userData.width_m ?? 5.4) + 0.16, (screen.userData.height_m ?? 1.9) + 0.16, 0.13], [center.x, center.y, center.z - 0.1], M.dark);
      screen.material.alphaMap = null; screen.material.transparent = false; screen.material.depthWrite = true; screen.material.needsUpdate = true;
    }
    mergeStatic(root); root.traverse(o => { o.raycast = () => {}; });
  }
}

// 한글을 브라우저 글꼴로 래스터화한 뒤 외곽선을 추출해 실제 두께가 있는 메시로 만든다.
// 미리 로드한 로컬 Pretendard를 사용한다. 메뉴의 픽셀 글꼴과 분리한다.
export function raisedText(text, material, width, depth) {
  const canvas = document.createElement('canvas'); canvas.width = 1536; canvas.height = 192;
  const ctx = canvas.getContext('2d');
  ctx.font = '600 128px "Pretendard", "Apple SD Gothic Neo", sans-serif';
  ctx.fillStyle = '#fff'; ctx.textBaseline = 'alphabetic'; ctx.fillText(text, 8, 148);
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  const occupied = (x, y) => x >= 0 && y >= 0 && x < canvas.width && y < canvas.height && pixels[(y * canvas.width + x) * 4 + 3] >= 128;
  const edges = new Map();
  const edge = (x, y, a, b) => { const key = `${x},${y}`; if (!edges.has(key)) edges.set(key, []); edges.get(key).push([a, b]); };
  for (let y = 0; y < canvas.height; y++) for (let x = 0; x < canvas.width; x++) {
    if (!occupied(x, y)) continue;
    if (!occupied(x, y - 1)) edge(x, y, x + 1, y);
    if (!occupied(x + 1, y)) edge(x + 1, y, x + 1, y + 1);
    if (!occupied(x, y + 1)) edge(x + 1, y + 1, x, y + 1);
    if (!occupied(x - 1, y)) edge(x, y + 1, x, y);
  }
  const paths = new THREE.ShapePath();
  while (edges.size) {
    const first = edges.keys().next().value;
    let key = first, points = [];
    do {
      const [x, y] = key.split(',').map(Number); points.push(new THREE.Vector2(x, -y));
      const outgoing = edges.get(key);
      if (!outgoing?.length) break;
      const next = outgoing.pop(); if (!outgoing.length) edges.delete(key);
      key = `${next[0]},${next[1]}`;
    } while (key !== first);
    if (points.length < 3) continue;
    points = points.filter((p, i, all) => {
      const prev = all[(i + all.length - 1) % all.length], next = all[(i + 1) % all.length];
      return (p.x - prev.x) * (next.y - p.y) !== (p.y - prev.y) * (next.x - p.x);
    });
    paths.moveTo(points[0].x, points[0].y);
    for (const p of points.slice(1)) paths.lineTo(p.x, p.y);
    paths.currentPath.closePath();
  }
  const metrics = ctx.measureText(text);
  // All signs share one cap height; short Korean titles must not grow to fill the lintel.
  const scale = Math.min(width / metrics.width, 0.3 / (metrics.actualBoundingBoxAscent + metrics.actualBoundingBoxDescent));
  const geometry = new THREE.ExtrudeGeometry(paths.toShapes(false), { depth: depth / scale, bevelEnabled: true, bevelSize: 0.4, bevelThickness: 0.4, bevelSegments: 1, curveSegments: 1 });
  geometry.computeBoundingBox();
  const center = geometry.boundingBox.getCenter(new THREE.Vector3());
  geometry.translate(-center.x, -center.y, 0); geometry.scale(scale, scale, scale);
  const mesh = new THREE.Mesh(geometry, material); mesh.castShadow = true; return mesh;
}

export function printedLabel(text, width, height, color = '#394a46') {
  const c = document.createElement('canvas'); c.width = 1536; c.height = Math.max(64, Math.round(1536 * height / width));
  const ctx = c.getContext('2d'); ctx.fillStyle = color;
  let size = Math.round(c.height * 0.62);
  ctx.font = `500 ${size}px Pretendard, sans-serif`;
  while (ctx.measureText(text).width > 1450 && size > 12) { size -= 1; ctx.font = `500 ${size}px Pretendard, sans-serif`; }
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, 768, c.height / 2);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }));
}

// 영문 부제: 글자 폭에 맞춘 평면, 왼쪽 정렬로 한글 이름과 줄을 맞춘다.
function signLabel(text, height, color) {
  const px = 96, c = document.createElement('canvas'), ctx = c.getContext('2d');
  const font = `600 ${px}px Pretendard, sans-serif`;
  ctx.font = font; ctx.letterSpacing = '8px';
  c.width = Math.ceil(ctx.measureText(text).width + 16); c.height = Math.round(px * 1.3);
  ctx.font = font; ctx.letterSpacing = '8px'; ctx.fillStyle = color; ctx.textBaseline = 'middle';
  ctx.fillText(text, 4, c.height / 2);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  const width = height * c.width / c.height;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }));
  mesh.userData.width = width; return mesh;
}

// 부스 아이콘 원판: 청록 원 위에 흰 선 그림(관제 화면 · 대화 · 로봇).
function signIcon(kind, size) {
  const N = 512, c = document.createElement('canvas'); c.width = c.height = N;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, N, N); grad.addColorStop(0, '#36b4b4'); grad.addColorStop(1, '#17737a');
  g.fillStyle = grad; g.beginPath(); g.arc(N / 2, N / 2, N / 2 - 6, 0, Math.PI * 2); g.fill();
  g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 6; g.beginPath(); g.arc(N / 2, N / 2, N / 2 - 26, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.lineWidth = 20; g.lineCap = 'round'; g.lineJoin = 'round';
  const rr = (x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
  if (kind === 'control') {
    rr(126, 150, 260, 170, 20); g.stroke();
    g.beginPath(); g.moveTo(256, 320); g.lineTo(256, 370); g.moveTo(196, 376); g.lineTo(316, 376); g.stroke();
    g.lineWidth = 16; g.beginPath(); g.moveTo(160, 280); g.lineTo(212, 230); g.lineTo(256, 262); g.lineTo(326, 192); g.stroke();
    g.beginPath(); g.arc(326, 192, 14, 0, Math.PI * 2); g.fill();
  } else if (kind === 'talk') {
    rr(110, 140, 190, 130, 34); g.stroke();
    g.beginPath(); g.moveTo(150, 270); g.lineTo(140, 316); g.lineTo(190, 270); g.stroke();
    rr(232, 226, 172, 120, 32); g.fill();
    g.beginPath(); g.moveTo(360, 340); g.lineTo(372, 384); g.lineTo(320, 342); g.closePath(); g.fill();
    g.fillStyle = '#1c8086'; for (const x of [276, 318, 360]) { g.beginPath(); g.arc(x, 286, 12, 0, Math.PI * 2); g.fill(); }
  } else {
    rr(150, 186, 212, 166, 36); g.stroke();
    g.beginPath(); g.moveTo(256, 186); g.lineTo(256, 132); g.stroke();
    g.beginPath(); g.arc(256, 118, 18, 0, Math.PI * 2); g.fill();
    for (const x of [212, 300]) { g.beginPath(); g.arc(x, 256, 20, 0, Math.PI * 2); g.fill(); }
    g.beginPath(); g.moveTo(216, 310); g.lineTo(296, 310); g.stroke();
    g.beginPath(); g.moveTo(150, 250); g.lineTo(118, 250); g.moveTo(362, 250); g.lineTo(394, 250); g.stroke();
  }
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  return new THREE.Mesh(new THREE.CircleGeometry(size / 2, 64), new THREE.MeshBasicMaterial({ map, transparent: true }));
}
