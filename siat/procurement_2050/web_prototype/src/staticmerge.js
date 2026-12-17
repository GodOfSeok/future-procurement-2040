import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// 움직이지 않는 장식 메시를 재질별로 한 덩어리로 합친다(draw call 줄이기: 내장 GPU에서는 메시 수가 프레임 시간을 좌우한다).
//  - root 아래에서 보이는 Mesh만 합친다. skip에 든 물체는 그 아래 전체를 건너뛴다(움직이거나 보였다 숨는 것).
//  - 텍스처가 있는 재질(캔버스 간판 등), 투명 재질(그리는 순서가 바뀜), onBeforeRender가 붙은 메시는 그대로 둔다.
//  - 합친 메시는 root 바로 아래에 붙고 원래 메시는 빠진다. 빈 Group · Object3D(앉을 자리 표시 등)는 그대로 남는다.
//  - skipIf(o)가 참인 물체도 그 아래 전체를 건너뛴다(이름 규칙으로 고를 때).
//  - 재질은 객체가 달라도 값이 모두 같으면 같은 재질로 본다(materialKey). 코드로 물건마다 new 한 재질도 합쳐진다.
export function mergeStatic(root, { skip = [], skipIf = null } = {}) {
  const skipSet = new Set(skip.filter(Boolean));
  root.updateMatrixWorld(true);
  const toRoot = root.matrixWorld.clone().invert();
  const buckets = new Map(); // key → { material, geos, meshes }
  const visit = (o) => {
    if (skipSet.has(o) || !o.visible || skipIf?.(o)) return;
    if (mergeable(o)) {
      const g = o.geometry;
      const key = `${materialKey(o.material)}|${g.index ? 'i' : 'n'}|${Object.keys(g.attributes).sort().join(',')}`;
      let b = buckets.get(key);
      if (!b) buckets.set(key, (b = { material: o.material, geos: [], meshes: [] }));
      b.geos.push(g.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(toRoot, o.matrixWorld)));
      b.meshes.push(o);
    }
    for (const c of o.children) visit(c);
  };
  for (const c of root.children) visit(c);

  let merged = 0;
  const removed = new Set();
  for (const b of buckets.values()) {
    if (b.meshes.length < 2) continue;
    const geo = mergeGeometries(b.geos, false);
    if (!geo) continue;
    const first = b.meshes[0];
    const mesh = new THREE.Mesh(geo, b.material);
    mesh.name = `${root.name}_MERGED_${b.material.name || merged}`;
    mesh.raycast = first.raycast;
    mesh.castShadow = first.castShadow;
    mesh.receiveShadow = first.receiveShadow;
    root.add(mesh);
    for (const m of b.meshes) {
      m.removeFromParent();
      removed.add(m.geometry);
    }
    merged += b.meshes.length;
  }
  // 남은 메시가 같이 쓰는 지오메트리는 버리지 않는다
  root.traverse((o) => { if (o.geometry) removed.delete(o.geometry); });
  for (const g of removed) g.dispose();
  return merged;
}

// 재질 비교 키: 값(색 · 수치 · 텍스처 uuid · defines)이 모두 같으면 같은 키. 셰이더를 고치는 재질(onBeforeCompile),
// 잘라 그리는 재질(clippingPlanes), 함수 · 모르는 객체 값을 가진 재질은 자기 uuid를 키로 써서 다른 재질과 섞지 않는다
const matKeys = new WeakMap();
function materialKey(m) {
  let key = matKeys.get(m);
  if (key) return key;
  try { key = valueKey(m); } catch { /* 직렬화 못 하는 값(순환 참조 등) */ }
  key ??= m.uuid;
  matKeys.set(m, key);
  return key;
}
function valueKey(m) {
  if (m.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile || m.clippingPlanes?.length) return null;
  const parts = [];
  for (const [p, v] of Object.entries(m)) {
    if (p === 'uuid' || p === 'name' || p === 'id' || p === 'version' || p === '_listeners') continue;
    if (v == null || typeof v === 'number' || typeof v === 'string' || typeof v === 'boolean') parts.push(`${p}=${v}`);
    else if (v.isColor) parts.push(`${p}=${v.getHexString()}`);
    else if (v.isTexture) parts.push(`${p}=${v.uuid}`);
    else if (v.isVector2 || v.isVector3 || v.isEuler) parts.push(`${p}=${v.toArray()}`);
    else if ((p === 'defines' || p === 'userData') && Object.getPrototypeOf(v) === Object.prototype) parts.push(`${p}=${JSON.stringify(v)}`);
    else return null;
  }
  return parts.join('|');
}

function mergeable(o) {
  if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || Array.isArray(o.material)) return false;
  const m = o.material;
  if (m.map || m.transparent || m.isShaderMaterial) return false;
  if (o.onBeforeRender !== THREE.Object3D.prototype.onBeforeRender) return false;
  if (o.renderOrder !== 0 || o.layers.mask !== 1) return false; // 그리는 순서 · 카메라 레이어를 따로 쓰는 메시
  if (o.geometry.morphAttributes && Object.keys(o.geometry.morphAttributes).length) return false;
  return true;
}
