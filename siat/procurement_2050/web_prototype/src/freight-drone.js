// 블렌더 원본: art/freight-drone/freight-drone-v1.blend
// 지오메트리와 재질은 공유하고, 프로펠러의 회전 상태만 기체마다 따로 유지한다.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

let template;
export function loadFreightDrone() {
  template ??= new GLTFLoader().loadAsync(`${import.meta.env.BASE_URL}assets/vehicles/freight-drone-v1.glb`)
    .then(({ scene }) => {
      scene.traverse(o => {
        if (!o.isMesh) return;
        o.castShadow = true;
        o.receiveShadow = true;
        o.material.envMapIntensity = 1.2;
      });
      return scene;
    }).catch(error => { template = null; throw error; });
  return template;
}

export function attachFreightDrone(parent) {
  const controller = { rotors: [], ready: false, error: null };
  loadFreightDrone().then(model => {
    const body = model.clone(true);
    body.name = 'BLENDER_FREIGHT_DRONE';
    body.traverse(o => { if (o.name.startsWith('ROTOR_')) controller.rotors.push(o); });
    parent.add(body);
    controller.ready = true;
  }).catch(error => {
    controller.error = error;
    console.warn('운반 드론 모델을 불러오지 못했습니다.', error);
  });
  return controller;
}

export function spinFreightDrone(controller, seconds) {
  controller.rotors.forEach((rotor, i) => {
    // 원본 날개 각도를 보존하면서 부모 좌표의 수직축으로 돌린다.
    rotor.userData.restQuaternion ??= rotor.quaternion.clone();
    rotor.quaternion.setFromAxisAngle(UP, seconds * (i % 2 ? -1 : 1) * 65)
      .multiply(rotor.userData.restQuaternion);
  });
}
const UP = new THREE.Vector3(0, 1, 0);
