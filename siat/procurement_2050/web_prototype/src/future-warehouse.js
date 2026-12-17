import * as THREE from 'three';

// 창고 안내판의 시안형 그림: 흰 판 + 색 아이콘 원판 + 한글 이름 + 영문 부제 + 아래 색 줄.
// 위치와 글자는 기존 안내판(warehousequestlayout.js · repairbay.js)을 그대로 쓰고 그림만 바꾼다.
const ENGLISH = {
  '① 수납장에서 찾기': 'STORAGE RACKS',
  '② 출고 구역': 'DISPATCH · 출고 배치',
  '③ 검수 · 수리': 'INSPECTION & REPAIR',
  '출고 벨트 ▶': 'DISPATCH LINE',
  '◀ 재활용 벨트': 'RECOVERY LINE',
  '출고 게이트': 'OUTBOUND GATE',
  '♻ 분해기': 'DISASSEMBLY',
  '회수 원자재 → 비축': 'RECOVERED STOCK',
};

export function futureSignCanvas(text, color) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#f3f6f4'; g.fillRect(0, 0, 1024, 256);
  g.fillStyle = color; g.fillRect(40, 236, 944, 8);
  // 아이콘 원판
  const cx = 128, cy = 124, r = 84;
  g.fillStyle = color; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.lineWidth = 12; g.lineCap = 'round'; g.lineJoin = 'round';
  drawGlyph(g, glyphFor(text), cx, cy);
  // 글자: 한 줄에 안 들어가면 줄인다
  const english = ENGLISH[text] ?? '';
  let size = english ? 86 : 100;
  const fit = () => { g.font = `800 ${size}px Pretendard, "Apple SD Gothic Neo", sans-serif`; };
  fit(); while (g.measureText(text).width > 720 && size > 40) { size -= 2; fit(); }
  g.fillStyle = '#1b2a30'; g.textBaseline = 'middle';
  g.fillText(text, 250, english ? 104 : 128);
  if (english) {
    g.font = '600 36px Pretendard, sans-serif'; g.letterSpacing = '5px';
    g.fillStyle = '#2b7f84'; g.fillText(english, 254, 184);
  }
  return c;
}

function glyphFor(text) {
  if (/수납장|원자재 →/.test(text)) return 'rack';
  if (/검수|수리/.test(text)) return 'wrench';
  if (/재활용|분해/.test(text)) return 'recycle';
  return 'dispatch';
}

function drawGlyph(g, kind, cx, cy) {
  g.save(); g.translate(cx, cy);
  if (kind === 'rack') {
    g.strokeRect(-44, -42, 88, 84);
    g.beginPath(); g.moveTo(-44, 0); g.lineTo(44, 0); g.stroke();
    g.fillRect(-30, -30, 24, 20); g.fillRect(4, 12, 26, 20);
  } else if (kind === 'wrench') {
    g.rotate(-Math.PI / 4);
    g.lineWidth = 18; g.beginPath(); g.moveTo(0, -8); g.lineTo(0, 50); g.stroke();
    g.lineWidth = 14; g.beginPath(); g.arc(0, -26, 24, Math.PI * 0.32, Math.PI * 2.68); g.stroke();
  } else if (kind === 'recycle') {
    for (let i = 0; i < 3; i++) {
      g.rotate((Math.PI * 2) / 3);
      g.beginPath(); g.arc(0, 0, 40, -0.35, 1.25); g.stroke();
      const ex = Math.cos(1.25) * 40, ey = Math.sin(1.25) * 40;
      g.beginPath(); g.moveTo(ex - 14, ey - 4); g.lineTo(ex, ey); g.lineTo(ex + 6, ey - 15); g.stroke();
    }
  } else {
    g.strokeRect(-46, -22, 56, 50);
    g.beginPath(); g.moveTo(-46, -4); g.lineTo(10, -4); g.stroke();
    g.beginPath(); g.moveTo(22, 2); g.lineTo(48, 2); g.moveTo(36, -12); g.lineTo(50, 2); g.lineTo(36, 16); g.stroke();
  }
  g.restore();
}

// 바닥 동선: 출고 · 배치(민트)는 수리대 앞에서 출고 구역으로, 재자원화(노랑)는 회수 원자재 팔레트로.
export function setupWarehouseLanes(parent) {
  const group = new THREE.Group(); group.name = 'FUTURE_WAREHOUSE_LANES'; parent.add(group);
  const lane = (x0, x1, z, color, label, labelX) => {
    const dir = Math.sign(x1 - x0), len = Math.abs(x1 - x0), cx = (x0 + x1) / 2;
    const band = new THREE.Mesh(new THREE.PlaneGeometry(len, 0.62), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.2, depthWrite: false, toneMapped: false }));
    band.rotation.x = -Math.PI / 2; band.position.set(cx, 0.03, z); group.add(band);
    const edge = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(1.15), toneMapped: false });
    for (const s of [-1, 1]) {
      const line = new THREE.Mesh(new THREE.PlaneGeometry(len, 0.04), edge);
      line.rotation.x = -Math.PI / 2; line.position.set(cx, 0.032, z + s * 0.31); group.add(line);
    }
    // 진행 방향 갈매기 표시(라벨 자리는 비운다)
    const chevron = new THREE.Shape();
    chevron.moveTo(-0.12, -0.2); chevron.lineTo(0.02, 0); chevron.lineTo(-0.12, 0.2); chevron.lineTo(0.0, 0.2); chevron.lineTo(0.14, 0); chevron.lineTo(0.0, -0.2); chevron.closePath();
    const chevronGeo = new THREE.ShapeGeometry(chevron);
    for (let x = Math.min(x0, x1) + 0.5; x < Math.max(x0, x1) - 0.3; x += 0.7) {
      if (Math.abs(x - labelX) < 1.1) continue;
      const m = new THREE.Mesh(chevronGeo, edge);
      m.rotation.set(-Math.PI / 2, 0, dir < 0 ? Math.PI : 0); m.position.set(x, 0.034, z); group.add(m);
    }
    // 바닥 글씨: 랙에서 돌아오는 방향(+z를 보며)에서 바로 읽힌다
    const c = document.createElement('canvas'); c.width = 512; c.height = 128;
    const g = c.getContext('2d');
    g.font = '800 84px Pretendard, sans-serif'; g.fillStyle = new THREE.Color(color).getStyle(); g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(label, 256, 68);
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
    const text = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.45), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false }));
    text.rotation.set(-Math.PI / 2, 0, 0); text.position.set(labelX, 0.036, z); group.add(text);
  };
  lane(9.2, 1.9, 6.05, 0x5ee6b2, '출고 · 배치', 4.6);
  lane(9.8, 14.6, 6.05, 0xffc85a, '재자원화', 12.0);
  group.traverse((o) => { o.raycast = () => {}; });
  return group;
}
