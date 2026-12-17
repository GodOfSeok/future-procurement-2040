import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createSurfaceLibrary, finishMaterial } from './future-materials.js';

export const modernInterior = new URLSearchParams(location.search).get('world') !== 'classic';
let palette;
export function interiorMaterials() {
  if (palette) return palette;
  const surfaces = createSurfaceLibrary();
  palette = {
    ivory: new THREE.MeshPhysicalMaterial({ color: 0xeee8dc, roughness: 0.42, clearcoat: 0.18 }),
    stone: finishMaterial(new THREE.MeshStandardMaterial({ color: 0xe6ddcc, roughness: 0.36 }), surfaces.stone, { color: true }),
    bronze: finishMaterial(new THREE.MeshStandardMaterial({ color: 0xad9878, roughness: 0.32, metalness: 0.78 }), surfaces.metal, { bump: 0.004 }),
    fabric: finishMaterial(new THREE.MeshStandardMaterial({ color: 0xd9d0bb, roughness: 0.96 }), surfaces.fabric, { bump: 0.008 }),
    sage: finishMaterial(new THREE.MeshStandardMaterial({ color: 0x788574, roughness: 0.95 }), surfaces.fabric, { bump: 0.008 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x263936, roughness: 0.55 }),
    glow: new THREE.MeshStandardMaterial({ color: 0xffeed0, emissive: 0xffd9a1, emissiveIntensity: 0.7 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0xbcd8d8, roughness: 0.08, metalness: 0.12, transparent: true, opacity: 0.12, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false }),
  };
  return palette;
}
export function softBox(parent, size, at, material, radius = 0.07) {
  const mesh = new THREE.Mesh(new RoundedBoxGeometry(...size, 3, Math.min(radius, Math.min(...size) * 0.48)), material);
  mesh.position.set(...at); mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh); return mesh;
}
// An elliptical, solid canopy with a genuinely continuous curved perimeter.
export function oval(parent, rx, rz, depth, at, material, inner = 0) {
  const shape = new THREE.Shape(); shape.absellipse(0, 0, rx, rz, 0, Math.PI * 2, false, 0);
  if (inner) { const hole = new THREE.Path(); hole.absellipse(0, 0, rx - inner, rz - inner, 0, Math.PI * 2, true, 0); shape.holes.push(hole); }
  const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: Math.min(0.035, depth / 3), bevelThickness: Math.min(0.025, depth / 3), bevelSegments: 2, curveSegments: 64 }), material);
  mesh.rotation.x = -Math.PI / 2; mesh.position.set(...at); mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh); return mesh;
}
export function arcBand(parent, inner, outer, bottom, height, start, arc, material) {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, outer, start, start + arc, false);
  shape.absarc(0, 0, inner, start + arc, start, true); shape.closePath();
  const m = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 3, curveSegments: 48 }), material);
  m.rotation.x = -Math.PI / 2; m.position.y = bottom; m.receiveShadow = true; m.castShadow = true; parent.add(m); return m;
}
export function upholsteredSeat(parent, width = 2.2) {
  const g = new THREE.Group(); const M = interiorMaterials();
  softBox(g, [width, 0.17, 0.88], [0, 0.22, 0], M.bronze);
  softBox(g, [width - 0.05, 0.045, 0.78], [0, 0.12, 0], M.glow);
  const count = width < 1.2 ? 1 : 3;
  for (let i = 0; i < count; i++) {
    const x = (i - (count - 1) / 2) * (width - 0.24) / count;
    softBox(g, [(width - 0.3) / count, 0.22, 0.7], [x, 0.43, -0.05], M.fabric, 0.1);
    const back = softBox(g, [(width - 0.3) / count, 0.55, 0.22], [x, 0.71, 0.3], M.fabric, 0.1); back.rotation.x = -0.1;
  }
  for (const side of [-1, 1]) softBox(g, [0.14, 0.38, 0.81], [side * (width / 2 - 0.07), 0.55, 0], M.fabric);
  contactShadow(g, width + 0.2, 1.1, [0, 0.035, 0]);
  parent.add(g); return g;
}

let shadowMap;
export function contactShadow(parent, width, depth, at) {
  if (!shadowMap) {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const ctx = c.getContext('2d'), gradient = ctx.createRadialGradient(64, 64, 8, 64, 64, 64);
    gradient.addColorStop(0, 'rgba(28,24,19,0.4)'); gradient.addColorStop(0.55, 'rgba(28,24,19,0.22)'); gradient.addColorStop(1, 'rgba(28,24,19,0)');
    ctx.fillStyle = gradient; ctx.fillRect(0, 0, 128, 128); shadowMap = new THREE.CanvasTexture(c);
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), new THREE.MeshBasicMaterial({ map: shadowMap, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }));
  m.rotation.x = -Math.PI / 2; m.position.set(...at); m.raycast = () => {}; parent.add(m); return m;
}
