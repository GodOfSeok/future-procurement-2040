import * as THREE from 'three';
import { drawCartonSide, drawCartonTop } from './cartons.js';

// 창고 선반의 비축 물자 상자: 조달청이 공공비축하는 품목(비철금속 6종 + 요소)을 라벨로 그린 상자.
// 라벨은 캔버스로 그려 상자 옆면 4곳에 붙이고, 윗면은 크라프트 종이 + 테이프. 같은 품목은 텍스처를 함께 쓴다.

export const STOCK_ITEMS = [
  { id: 'al', name: '알루미늄', sym: 'Al', group: '비철금속', color: '#b8c4cc' },
  { id: 'cu', name: '구리', sym: 'Cu', group: '비철금속', color: '#c8743a' },
  { id: 'ni', name: '니켈', sym: 'Ni', group: '비철금속', color: '#7fa392' },
  { id: 'zn', name: '아연', sym: 'Zn', group: '비철금속', color: '#7d93b2' },
  { id: 'sn', name: '주석', sym: 'Sn', group: '비철금속', color: '#a3a3b8' },
  { id: 'pb', name: '납', sym: 'Pb', group: '비철금속', color: '#6b6f7a' },
  { id: 'urea', name: '요소', sym: '요소', group: '요소수 원료', color: '#5fa8d3' },
];

const cache = new Map();

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}

function texture(c) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// 옆면: 실제 상자처럼 크라프트 종이에 찍은 조달청 마크 · 품목 이름 · 취급 표시 · 바코드(cartons.js)
function sideTexture(item) {
  const [c, ctx] = canvas(256, 256);
  drawCartonSide(ctx, 256, { name: item.name, sub: `${item.group} · 25 kg`, color: item.color, note: `공공비축 · ${item.sym}` }, STOCK_ITEMS.indexOf(item) + 40);
  return texture(c);
}

// 수납대 명찰: 상자 위에 떠서 늘 이쪽을 보는 이름표(스프라이트). 거리에 따라 커 보이지만 글자는 크고 굵다
export function stockNameplate(item) {
  const [c, ctx] = canvas(512, 160);
  ctx.fillStyle = 'rgba(8,24,34,0.92)';
  ctx.beginPath(); ctx.roundRect(4, 4, 504, 152, 30); ctx.fill();
  ctx.lineWidth = 8; ctx.strokeStyle = item.color;
  ctx.beginPath(); ctx.roundRect(4, 4, 504, 152, 30); ctx.stroke();
  ctx.fillStyle = item.color;
  ctx.beginPath(); ctx.roundRect(24, 30, 120, 100, 20); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center';
  ctx.font = `900 ${item.sym.length > 2 ? 44 : 60}px "Malgun Gothic", "Noto Sans KR", sans-serif`;
  ctx.fillText(item.sym, 84, item.sym.length > 2 ? 94 : 100);
  ctx.textAlign = 'left'; ctx.fillStyle = '#ffffff';
  const f = (n) => `900 ${n}px "Malgun Gothic", "Noto Sans KR", sans-serif`;
  let fs = 72; ctx.font = f(fs);
  while (ctx.measureText(item.name).width > 340 && fs > 34) { fs -= 4; ctx.font = f(fs); }
  ctx.fillText(item.name, 160, 92);
  ctx.fillStyle = '#9fc3d4'; ctx.font = '700 26px "Malgun Gothic", "Noto Sans KR", sans-serif';
  ctx.fillText(item.group, 162, 130);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture(c), transparent: true, depthWrite: false, depthTest: true, toneMapped: false }));
  sp.scale.set(1.55, 0.485, 1);
  sp.renderOrder = 40;
  sp.name = `STOCK_NAMEPLATE_${item.id}`;
  sp.raycast = () => {};
  return sp;
}

function topTexture() {
  if (cache.has('top')) return cache.get('top');
  const [c, ctx] = canvas(256, 256);
  drawCartonTop(ctx, 256);
  const t = texture(c);
  cache.set('top', t);
  return t;
}

// BoxGeometry 면 순서: +x, -x, +y, -y, +z, -z
export function stockBoxMaterials(item) {
  let side = cache.get(item.id);
  if (!side) { side = sideTexture(item); cache.set(item.id, side); }
  const mk = (map) => new THREE.MeshStandardMaterial({ map, roughness: 0.85, metalness: 0, emissive: 0x000000 });
  const s = mk(side), top = mk(topTexture());
  return [s, s, top, top, s, s];
}

export function stockItem(id) { return STOCK_ITEMS.find((i) => i.id === id); }
