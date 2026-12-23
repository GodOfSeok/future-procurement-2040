import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

let template;
const UP = new THREE.Vector3(0, 1, 0);
export function loadCargoAirship() {
  template ??= new GLTFLoader().loadAsync(`${import.meta.env.BASE_URL}assets/vehicles/cargo-airship-v1.glb`)
    .then(({ scene }) => scene)
    .catch(error => { template = null; throw error; });
  return template;
}

export function createCargoAirship(accent = '#3fe6ff') {
  const group = new THREE.Group(); group.name = 'BLENDER_CARGO_AIRSHIP';
  const ship = { group, ramp: new THREE.Group(), rotors: [], lights: [], ready: false, error: null };
  ship.loaded = loadCargoAirship().then(template => {
    const model = template.clone(true);
    model.traverse(o => {
      if (o.name === 'CARGO_RAMP') ship.ramp = o;
      if (o.name.startsWith('SHIP_ROTOR_')) {
        ship.rotors.push({ node: o, rest: o.quaternion.clone() });
      }
      if (!o.isMesh) return;
      o.castShadow = o.receiveShadow = true;
      if (o.material.name === 'Cyan navigation') {
        o.material = o.material.clone();
        o.material.color.set(accent); o.material.emissive.set(accent);
        ship.lights.push(o.material);
      }
    });
    group.add(model);
    ship.ready = true;
    return ship;
  }).catch(error => {
    ship.error = error;
    console.warn('수송선 모델을 불러오지 못했습니다.', error);
    return ship;
  });
  return ship;
}

export function animateCargoAirship(ship, seconds, rampOpen, flying = false) {
  if (!ship.ready) return;
  ship.ramp.rotation.x = THREE.MathUtils.lerp(Math.PI / 2 - .025, -.45, THREE.MathUtils.clamp(rampOpen, 0, 1));
  ship.rotors.forEach(({ node, rest }, i) => {
    node.quaternion.setFromAxisAngle(UP, seconds * (flying ? 35 : 18) * (i % 2 ? -1 : 1)).multiply(rest);
  });
  for (const material of ship.lights) material.emissiveIntensity = 2.3 + .15 * Math.sin(seconds * 2);
}
