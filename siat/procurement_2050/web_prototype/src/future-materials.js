import * as THREE from 'three';
import marbleColorUrl from './assets/materials/marble_01_diff_1k.jpg';
import marbleRoughUrl from './assets/materials/marble_01_rough_1k.jpg';
import marbleNormalUrl from './assets/materials/marble_01_nor_gl_1k.jpg';

// 외부 다운로드 없이 반복 가능한 미세 표면 맵을 만든다. 색/거칠기/높이는 각각 다른 역할이다.
export function createSurfaceLibrary() {
  const make = (kind) => {
    const size = 512;
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');
    const pixels = ctx.createImageData(size, size);
    let seed = 2040;
    const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const grain = (random() - 0.5);
      let value;
      if (kind === 'stone') {
        const vein = Math.sin(x * 0.018 + Math.sin(y * 0.023) * 1.8 + Math.sin((x + y) * 0.011));
        value = 225 + grain * 9 - Math.pow(Math.max(0, vein), 12) * 15;
        if (x < 2 || y < 2) value = 170;
      } else if (kind === 'metal') {
        value = 210 + Math.sin(y * 2.7) * 9 + grain * 5;
      } else {
        value = 205 + (x % 4 < 2 ? 9 : -9) + (y % 4 < 2 ? 7 : -7) + grain * 10;
      }
      const at = (y * size + x) * 4;
      pixels.data[at] = pixels.data[at + 1] = pixels.data[at + 2] = value;
      pixels.data[at + 3] = 255;
    }
    ctx.putImageData(pixels, 0, 0);
    const map = new THREE.CanvasTexture(canvas);
    map.wrapS = map.wrapT = THREE.RepeatWrapping; map.anisotropy = 4;
    const color = map.clone(); color.colorSpace = THREE.SRGBColorSpace;
    return { color, relief: map };
  };
  const loader = new THREE.TextureLoader();
  const load = (url, color = false) => {
    const texture = loader.load(url);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = 4;
    if (color) texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  };
  // Poly Haven의 실제 촬영 기반 CC0 대리석. 빌드에 포함되며 실행 중 외부 사이트에 접속하지 않는다.
  const stone = { color: load(marbleColorUrl, true), normal: load(marbleNormalUrl), relief: load(marbleRoughUrl) };
  return { stone, metal: make('metal'), fabric: make('fabric') };
}

export function finishMaterial(material, finish, { bump = 0.015, color = false } = {}) {
  if (color) material.map = finish.color;
  if (finish.normal) {
    material.normalMap = finish.normal;
    material.normalScale.setScalar(color ? 0.3 : 0.08);
  } else {
    material.bumpMap = finish.relief;
    material.bumpScale = bump;
  }
  material.roughnessMap = finish.relief;
  return material;
}

export function planarFloorUV(mesh) {
  const geometry = mesh.geometry.clone();
  const positions = geometry.attributes.position;
  const uv = new Float32Array(positions.count * 2);
  mesh.updateWorldMatrix(true, false);
  const point = new THREE.Vector3();
  for (let i = 0; i < positions.count; i++) {
    point.fromBufferAttribute(positions, i).applyMatrix4(mesh.matrixWorld);
    uv[i * 2] = point.x / 2.4; uv[i * 2 + 1] = point.z / 2.4;
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  mesh.geometry = geometry;
}
