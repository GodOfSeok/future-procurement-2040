import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { loadFreightDrone, spinFreightDrone } from './freight-drone.js';
import { createCargoAirship, animateCargoAirship } from './cargo-airship.js';
const airship = document.body.dataset.vehicle === 'airship';
const unit = airship ? 7.5 : 1;
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.append(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color('#091922');
const pmrem = new THREE.PMREMGenerator(renderer);
const room = new RoomEnvironment();
scene.environment = pmrem.fromScene(room, .04).texture;
room.dispose(); pmrem.dispose();
const camera = new THREE.PerspectiveCamera(38, innerWidth / innerHeight, .05, 50);
camera.position.set(2.8, 1.8, 3.6);
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, -.08, 0);
controls.enableDamping = true;
controls.minDistance = 1.2; controls.maxDistance = 16;
function fitCamera() {
  const distance = Math.max(4.5, 1.15 / (Math.tan(THREE.MathUtils.degToRad(19)) * Math.min(camera.aspect, 1)));
  camera.position.set(2.8,1.8,airship ? -3.6 : 3.6).normalize().multiplyScalar(distance).add(controls.target);
}
fitCamera();
const key = new THREE.DirectionalLight(0xe8f6ff, 3);
key.position.set(2, 5, 3); key.castShadow = true;
key.shadow.mapSize.set(1024, 1024);
key.shadow.camera.left = key.shadow.camera.bottom = -2.5;
key.shadow.camera.right = key.shadow.camera.top = 2.5;
key.shadow.bias = -.0002; scene.add(key);
const rim = new THREE.DirectionalLight(0xffc18b, 2);
rim.position.set(-3, 2, -2); scene.add(rim);
scene.add(new THREE.HemisphereLight(0xcceaff, 0x354853, 1));
const ground = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshStandardMaterial({ color: 0x102c36, metalness: .3, roughness: .45 }));
ground.rotation.x = -Math.PI / 2; ground.position.y = -.91; ground.receiveShadow = true; scene.add(ground);
const rig = new THREE.Group(); scene.add(rig);
const controller = { rotors: [] };
let ship, rampOpen = 1, rampTarget = 1;
document.getElementById('ramp-toggle')?.addEventListener('click', event => {
  rampTarget = rampTarget ? 0 : 1;
  event.currentTarget.textContent = rampTarget ? '하역판 닫기' : '하역판 열기';
});
document.getElementById('rotate-toggle')?.addEventListener('click', event => {
  controls.autoRotate = !controls.autoRotate;
  event.currentTarget.textContent = controls.autoRotate ? '자동 회전 끄기' : '자동 회전 켜기';
});
controls.autoRotateSpeed = .6;
try {
  let model;
  if (airship) {
    ship = createCargoAirship();
    await ship.loaded;
    if (ship.error) throw ship.error;
    model = ship.group;
    rig.scale.setScalar(1 / unit);
    ground.position.y = -2.69 / unit;
  } else model = (await loadFreightDrone()).clone(true);
  rig.add(model);
  model.traverse(o => { if (o.name.startsWith('ROTOR_')) controller.rotors.push(o); });
  const cargo = new THREE.Mesh(new THREE.BoxGeometry(.53,.48,.53), new THREE.MeshStandardMaterial({ color: 0x648c8d, metalness: .3, roughness: .4 }));
  cargo.position.y = -.65; cargo.castShadow = cargo.receiveShadow = true;
  if (!airship) rig.add(cargo);
  const tri = []; model.traverse(o => { if (o.isMesh) tri.push((o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3); });
  document.getElementById('status').textContent = `실제 3D 모델 · ${Math.round(tri.reduce((a,b)=>a+b,0)).toLocaleString()} 삼각형 · 추진기 4개 독립 회전${airship ? ' · 하역판 개폐' : ''}`;
} catch (error) { document.getElementById('status').textContent = '모델 로딩 오류: ' + error.message; }
renderer.setAnimationLoop(t => {
  spinFreightDrone(controller, t / 1000);
  if (ship) {
    rampOpen += (rampTarget - rampOpen) * .035;
    animateCargoAirship(ship, t / 1000, rampOpen);
  }
  controls.update(); renderer.render(scene, camera);
});
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); fitCamera(); renderer.setSize(innerWidth,innerHeight); });
