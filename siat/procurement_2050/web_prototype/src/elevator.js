import * as THREE from 'three';
import { mergeStatic } from './staticmerge.js';

// 정문(입구 홀 남쪽 끝)의 유리문 → 엘리베이터 2대. 고층 건물이라 유리문 밖이 바로 하늘이면 어색하다.
//  - 유리문(VESTIBULE_DOOR_GLASS)은 숨기고, 같은 자리(폭 4 m × 높이 3 m)를 금속 벽 + 엘리베이터 문 2쌍으로 채운다.
//  - 문 위 층 표시(32F, 화살표가 깜빡임) · 가운데 호출 버튼. 보기만 하는 장식이다.
//  - 이동은 원래 있던 남쪽 벽 충돌체(COL_VEST_WALL_S)가 막으므로 밖으로 나갈 수 없다.
export function setupElevators(hall) {
  const glass = hall.getObjectByName('VESTIBULE_DOOR_GLASS');
  if (!glass) return null;
  const box = new THREE.Box3().setFromObject(glass);
  glass.visible = false;
  // 유리문 손잡이 · 가운데 틀은 입구 벽 메시에 붙어 있어(따로 숨길 수 없음) 그보다 조금 앞(18.9 m)에 세워 가린다.
  // 걸어서는 18.65 m까지만 갈 수 있어(남쪽 벽 충돌체) 몸이 문에 박히지 않는다.
  const z = Math.min(box.min.z - 0.01, 18.9);
  const cx = (box.min.x + box.max.x) / 2, W = box.max.x - box.min.x, H = box.max.y - box.min.y;
  const g = new THREE.Group();
  g.name = 'ENTRANCE_ELEVATORS';
  g.position.set(cx, box.min.y, z);
  g.rotation.y = Math.PI; // 문 앞면이 입구 홀(−z 쪽)을 바라보게

  const wallMat = new THREE.MeshStandardMaterial({ color: 0x8e979f, metalness: 0.5, roughness: 0.45 });
  const doorMat = new THREE.MeshStandardMaterial({ color: 0xc3cad1, metalness: 0.8, roughness: 0.25 });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x3b4047, metalness: 0.4, roughness: 0.5 });
  const add = (geo, mat, x, y, zz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, zz); g.add(m); return m; };

  add(new THREE.BoxGeometry(W, H, 0.04), wallMat, 0, H / 2, -0.02); // 뒤 금속 벽
  const doorW = 1.3, doorH = 2.35;
  const screens = [];
  for (const ex of [-W / 4, W / 4]) {
    // 문틀 + 문 두 짝(가운데 틈)
    add(new THREE.BoxGeometry(doorW + 0.16, doorH + 0.1, 0.06), frameMat, ex, (doorH + 0.1) / 2, 0.01);
    for (const s of [-1, 1]) add(new THREE.BoxGeometry(doorW / 2 - 0.01, doorH, 0.03), doorMat, ex + s * doorW / 4, doorH / 2, 0.05);
    // 층 표시
    const c = document.createElement('canvas'); c.width = 256; c.height = 96;
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    add(new THREE.PlaneGeometry(0.62, 0.23), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }), ex, doorH + 0.32, 0.05);
    screens.push({ c, tex, up: ex < 0 });
  }
  // 호출 버튼(가운데)
  add(new THREE.BoxGeometry(0.16, 0.36, 0.03), frameMat, 0, 1.15, 0.03);
  const btnMat = new THREE.MeshBasicMaterial({ color: 0x5fe3d6, toneMapped: false });
  for (const y of [1.23, 1.07]) { const b = add(new THREE.CylinderGeometry(0.035, 0.035, 0.02, 20), btnMat, 0, y, 0.055); b.rotation.x = Math.PI / 2; }
  g.traverse((o) => { o.raycast = () => {}; });
  mergeStatic(g); // 벽 · 문틀 · 문짝 · 버튼을 재질별로 합친다(층 표시 화면은 텍스처라 그대로)
  hall.add(g);

  let t = 0, acc = 1;
  const draw = () => {
    for (const s of screens) {
      const ctx = s.c.getContext('2d');
      ctx.fillStyle = '#071019'; ctx.fillRect(0, 0, 256, 96);
      ctx.fillStyle = '#ffb547'; ctx.font = '800 64px "Pretendard","Malgun Gothic",sans-serif'; ctx.textBaseline = 'middle';
      ctx.textAlign = 'right'; ctx.fillText('32F', 236, 52);
      if (Math.floor(t * 1.5) % 2 === 0) { ctx.textAlign = 'left'; ctx.fillText(s.up ? '▲' : '▼', 18, 50); }
      s.tex.needsUpdate = true;
    }
  };
  draw();
  return { update(dt) { t += dt; acc += dt; if (acc > 0.33) { acc = 0; draw(); } } };
}
