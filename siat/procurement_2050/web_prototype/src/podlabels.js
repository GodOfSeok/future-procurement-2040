import * as THREE from 'three';

// VR 포드 바닥 원형판에 포드 이름을 적어, 두 포드를 한눈에 구분하게 한다(방 입구에서 바라볼 때 글씨가 바로 읽히는 방향).
// 포드 A = 스마트 비축 창고의 나르미, 포드 B = 본관 체험관의 나르미.
const PODS = [
  { key: 'A', trg: 'TRG_TELEOP_A', title: 'VR 포드 A', sub: '창고 나르미', color: '#4dffa6' },
  { key: 'B', trg: 'TRG_TELEOP_B', title: 'VR 포드 B', sub: '본관 나르미', color: '#ffd166' },
];

function plateTexture(p) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 512, 512);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  // 큰 알파벳 글자(A / B) + 이름. 어두운 원판 위에서 잘 보이도록 밝은 색 + 검은 테두리
  g.font = '900 250px "Malgun Gothic","Noto Sans KR",sans-serif';
  g.lineWidth = 16; g.strokeStyle = 'rgba(0,0,0,0.65)'; g.strokeText(p.key, 256, 170);
  g.fillStyle = p.color; g.fillText(p.key, 256, 170);
  g.font = '900 78px "Malgun Gothic","Noto Sans KR",sans-serif';
  g.strokeText(p.title, 256, 350); g.fillStyle = '#ffffff'; g.fillText(p.title, 256, 350);
  g.font = '900 64px "Malgun Gothic","Noto Sans KR",sans-serif';
  g.strokeText(p.sub, 256, 430); g.fillStyle = p.color; g.fillText(p.sub, 256, 430);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export function addPodLabels(scene) {
  for (const p of PODS) {
    const trg = scene.getObjectByName(p.trg);
    if (!trg) continue;
    const at = trg.getWorldPosition(new THREE.Vector3());
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.3), new THREE.MeshBasicMaterial({ map: plateTexture(p), transparent: true, depthWrite: false, toneMapped: false }));
    m.name = `POD_LABEL_${p.key}`;
    m.renderOrder = 3;
    m.position.set(at.x, 0.075, at.z); // 원형판 윗면 바로 위
    m.rotation.set(-Math.PI / 2, -Math.PI / 2, 0, 'YXZ'); // 바닥에 눕히고, 방 입구(−x쪽)에서 볼 때 왼쪽→오른쪽으로 읽히게
    m.raycast = () => {};
    scene.add(m);
  }
}
