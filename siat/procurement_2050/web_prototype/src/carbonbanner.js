import * as THREE from 'three';

// 창고 벽에 크게 거는 "2050 탄소중립의 해" 현수막. 멀리서도 읽히게 큰 글씨 + 쉬운 설명.
// 북쪽(안쪽) 벽에 하나만 건다. 벽 위치는 창고 모델 범위(x ±16.3, z −14.3 ~ 12.3)를 기준으로 한다.
function bannerTexture() {
  const c = document.createElement('canvas');
  c.width = 2048; c.height = 640;
  const g = c.getContext('2d');
  const bg = g.createLinearGradient(0, 0, 0, 640);
  bg.addColorStop(0, '#06301f'); bg.addColorStop(1, '#0a4a30');
  g.fillStyle = bg; g.fillRect(0, 0, 2048, 640);
  g.strokeStyle = '#ffd54a'; g.lineWidth = 14; g.strokeRect(14, 14, 2020, 612);
  g.strokeStyle = 'rgba(255,255,255,0.25)'; g.lineWidth = 4; g.strokeRect(34, 34, 1980, 572);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#ffffff'; g.font = '900 210px "Malgun Gothic","Noto Sans KR",sans-serif';
  g.fillText('2050 탄소중립의 해', 1024, 190);
  g.fillStyle = '#ffd54a'; g.font = '800 92px "Malgun Gothic","Noto Sans KR",sans-serif';
  g.fillText('목표: 2050년까지 탄소 순배출 0 (제로)', 1024, 350);
  const items = [['🌱', '녹색제품 우선 구매'], ['♻️', '버리기 전에 수리 · 재활용'], ['🌍', '탄소발자국 낮은 제품에 가점']];
  items.forEach(([e, t], i) => {
    const x = 340 + i * 684;
    g.font = '110px "Segoe UI Emoji","Apple Color Emoji",sans-serif'; g.fillStyle = '#fff'; g.fillText(e, x, 480);
    g.font = '800 54px "Malgun Gothic","Noto Sans KR",sans-serif'; g.fillStyle = '#d8ffe8'; g.fillText(t, x, 574);
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export function addCarbonBanners(root) {
  const map = bannerTexture();
  const mat = new THREE.MeshBasicMaterial({ map, toneMapped: false });
  const geo = new THREE.PlaneGeometry(15, 4.7);
  const spots = [
    { p: [0, 6.3, -13.7], ry: 0, name: 'CARBON_BANNER_N' },
  ];
  for (const s of spots) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(...s.p); m.rotation.y = s.ry; m.name = s.name;
    m.raycast = () => {};
    root.add(m);
  }
}
