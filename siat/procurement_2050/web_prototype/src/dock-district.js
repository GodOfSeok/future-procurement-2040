import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mergeStatic } from './staticmerge.js';

// Dock-facing extension of the garden city: terraced glass towers and sky bridges.
export function buildDockDistrict() {
  const root = new THREE.Group(); root.name = 'DOCK_GARDEN_DISTRICT';
  const material = (color, metalness = 0.2) => new THREE.MeshStandardMaterial({ color, metalness, roughness: 0.36, emissive: color, emissiveIntensity: 0.24 });
  const pearl = material(0xd5e3df, 0.4), glass = material(0x568898, 0.65), green = material(0x5d8064, 0);
  const warm = new THREE.MeshBasicMaterial({ color: 0xc5e6df });
  const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); root.add(m); return m; };
  for (let i = 0; i < 12; i++) {
    const x = (i - 5.5) * 19, z = 82 + (i % 3) * 18, h = 42 + (i * 19 % 55), r = 6 + i % 3;
    for (let tier = 0; tier < 3; tier++) {
      const radius = r * (1 - tier * 0.17), y = tier * h / 3;
      add(new THREE.CylinderGeometry(radius * 0.94, radius, h / 3, 24), glass, x, y + h / 6, z);
      for (let floor = 0; floor <= h / 3; floor += 3.5) add(new THREE.CylinderGeometry(radius + 0.1, radius + 0.1, 0.13, 24), pearl, x, y + floor, z);
      add(new THREE.CylinderGeometry(radius + 1, radius + 1, 0.45, 24), pearl, x, y + h / 3, z);
      add(new THREE.CylinderGeometry(radius + 0.7, radius + 0.7, 0.12, 24), green, x, y + h / 3 + 0.3, z);
      for (let j = 0; j < 7; j++) {
        const a = j / 7 * Math.PI * 2;
        add(new THREE.IcosahedronGeometry(0.85, 1), green, x + Math.cos(a) * radius, y + h / 3 + 1, z + Math.sin(a) * radius).scale.y = 1.5;
      }
    }
    for (let j = 0; j < 8; j++) {
      const a = j * Math.PI / 4;
      add(new THREE.BoxGeometry(0.14, h * 0.3, 0.14), warm, x + Math.cos(a) * r * 0.98, h / 6, z + Math.sin(a) * r * 0.98);
    }
    if (i % 3 === 0) {
      add(new THREE.BoxGeometry(19, 0.55, 3), pearl, x + 9.5, 24, z);
      add(new THREE.BoxGeometry(19, 0.12, 3.15), warm, x + 9.5, 24.4, z);
    }
  }
  mergeStatic(root);
  return root;
}

// One instanced geometry, with a readable hull, dark canopy and twin nacelles.
export function airTrafficGeometry() {
  const parts = [];
  const part = (geo, color, x, y, z) => {
    if (geo.index) geo = geo.toNonIndexed();
    geo.translate(x, y, z);
    const rgb = new THREE.Color(color), values = new Float32Array(geo.attributes.position.count * 3);
    for (let i = 0; i < values.length; i += 3) rgb.toArray(values, i);
    geo.setAttribute('color', new THREE.BufferAttribute(values, 3)); parts.push(geo);
  };
  const hull = new THREE.SphereGeometry(1, 12, 8); hull.scale(1.6, 0.3, 0.5); part(hull, 0xe0e9e4, 0, 0, 0);
  const canopy = new THREE.SphereGeometry(1, 10, 6); canopy.scale(0.7, 0.24, 0.38); part(canopy, 0x244654, 0.35, 0.2, 0);
  for (const side of [-1, 1]) {
    part(new THREE.BoxGeometry(1.4, 0.08, 0.7), 0xa7bfc2, -0.2, 0, side * 0.5);
    const pod = new THREE.CapsuleGeometry(0.15, 0.65, 3, 8); pod.rotateZ(Math.PI / 2); part(pod, 0x5a8793, -0.2, 0, side * 0.83);
  }
  return mergeGeometries(parts);
}
