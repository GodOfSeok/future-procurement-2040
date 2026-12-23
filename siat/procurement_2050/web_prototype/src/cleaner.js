import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { CapsuleController } from './physics.js';
import { mergeStatic } from './staticmerge.js';

// 이미지 시안을 간단한 입체 도형으로 재현한다. 정면은 -Z.
export function createCleanerModel() {
  const root = new THREE.Group();
  root.name = 'AI_CLEANING_ROBOT';
  const shell = new THREE.MeshStandardMaterial({ color: 0xeee4d4, roughness: 0.55 });
  const navy = new THREE.MeshStandardMaterial({ color: 0x293440, roughness: 0.7 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x07151c, roughness: 0.22 });
  const cyan = new THREE.MeshBasicMaterial({ color: 0x55e8ef, toneMapped: false });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x20272b, roughness: 0.95 });
  function rounded(name, size, at, mat, radius = 0.04) {
    const mesh = new THREE.Mesh(new RoundedBoxGeometry(...size, 3, radius), mat);
    mesh.name = name;
    mesh.position.set(...at);
    root.add(mesh);
    return mesh;
  }
  rounded('CLEANER_BUMPER', [0.65, 0.19, 0.7], [0, 0.19, 0], navy);
  rounded('CLEANER_BODY', [0.59, 0.43, 0.59], [0, 0.47, -0.015], shell, 0.07);
  const face = rounded('CLEANER_FACE', [0.43, 0.23, 0.025], [0, 0.565, -0.303], glass, 0.012);
  face.rotation.x = -0.15;
  const eyes = [];
  for (const x of [-0.09, 0.09]) {
    const eye = rounded('CLEANER_EYE', [0.047, 0.062, 0.012], [x, 0.57, -0.326], cyan, 0.006);
    eyes.push(eye);
  }
  rounded('CLEANER_STATUS_LIGHT', [0.46, 0.014, 0.016], [0, 0.385, -0.317], cyan, 0.006);
  rounded('CLEANER_SENSOR', [0.07, 0.027, 0.012], [0, 0.325, -0.326], glass, 0.006);
  rounded('CLEANER_WATER_TANK', [0.45, 0.34, 0.09], [0, 0.43, 0.32], navy);
  rounded('CLEANER_WATER_LEVEL', [0.014, 0.19, 0.012], [0.13, 0.44, 0.37], cyan, 0.005);
  const lidar = new THREE.Mesh(new THREE.CylinderGeometry(0.073, 0.073, 0.065, 20), glass);
  lidar.name = 'CLEANER_LIDAR'; lidar.position.set(0, 0.72, -0.04); root.add(lidar);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.076, 0.076, 0.012, 20), shell);
  cap.position.set(0, 0.757, -0.04); root.add(cap);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.074, 0.004, 5, 20), cyan);
  ring.rotation.x = Math.PI / 2; ring.position.set(0, 0.7, -0.04); root.add(ring);
  const wheels = [], brushes = [];
  for (const side of [-1, 1]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.125, 0.055, 20), rubber);
    wheel.rotation.z = Math.PI / 2; wheel.position.set(side * 0.31, 0.13, 0.13);
    root.add(wheel); wheels.push(wheel);
    const brush = new THREE.Group();
    brush.name = 'CLEANER_SPINNING_BRUSH';
    brush.position.set(side * 0.25, 0.055, -0.33);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.06, 12), shell);
    hub.position.y = 0.04; brush.add(hub);
    for (let i = 0; i < 12; i++) {
      const bristle = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.025, 0.022), rubber);
      const a = i * Math.PI / 6;
      bristle.position.set(Math.cos(a) * 0.075, 0, Math.sin(a) * 0.075);
      bristle.rotation.y = -a; brush.add(bristle);
    }
    root.add(brush); brushes.push(brush);
  }
  root.traverse(o => { o.raycast = () => {}; });
  // draw call 줄이기(40 → 12쯤): 솔은 통째로 도니 솔마다 허브 · 털 13조각을 합치고, 몸체는 도는 바퀴 · 깜빡이는 눈 · 솔을 뺀 나머지를 합친다
  for (const brush of brushes) mergeStatic(brush);
  mergeStatic(root, { skip: [...wheels, ...eyes, ...brushes] });
  return { root, eyes, wheels, brushes };
}

const CELL = 0.75, LIMIT = 9;
const ROUTE = [[-4.5, 6], [4.5, 6], [6.75, 0], [5.25, -6], [-5.25, -6], [-6.75, 0]];
export class CleaningRobot {
  constructor(scene, world) {
    Object.assign(this, createCleanerModel());
    this.world = world;
    this.ctrl = new CapsuleController(world, { radius: 0.42, height: 0.88, eye: 0.6, owner: this });
    this.ctrl.walkSpeed = 0.65;
    this.ctrl.spawn.pos.set(-4.5, 0.02, 6);
    this.ctrl.respawn();
    this.position = this.ctrl.feet;
    this.segment = new THREE.Line3();
    this.staticCells = new Map();
    this.path = [];
    this.destination = 1;
    this.retry = 0;
    this.blink = 0;
    this.root.position.copy(this.position);
    scene.add(this.root);
    world.dynamic.push({ owner: this, getPosition: () => this.position, radius: 0.42 });
  }

  blocked(x, z, moving = true) {
    const key = `${x},${z}`;
    if (!this.staticCells.has(key)) {
      const p = new THREE.Vector3(x, 0, z);
      const distance = this.world.minDistanceToSegment(this.ctrl.segmentAt(p, this.segment), this.ctrl.radius);
      this.staticCells.set(key, distance < this.ctrl.radius - 0.015);
    }
    if (this.staticCells.get(key)) return true;
    return moving && this.world.dynamic.some(o => {
      if (o.owner === this || o.enabled === false) return false;
      const p = o.getPosition();
      return Math.hypot(x - p.x, z - p.z) < this.ctrl.radius + o.radius + 0.15;
    });
  }

  // 바닥을 작은 격자로 나누어 가구를 피하는 길을 찾는다(A*: 지도에서 빈 칸을 따라 길 찾기).
  plan() {
    const target = ROUTE[this.destination];
    const snap = v => Math.round(v / CELL);
    const start = [snap(this.position.x), snap(this.position.z)];
    const goal = [snap(target[0]), snap(target[1])];
    const key = (x, z) => `${x},${z}`;
    const open = [{ x: start[0], z: start[1], g: 0, f: 0, parent: null }];
    const costs = new Map([[key(...start), 0]]);
    while (open.length) {
      open.sort((a, b) => a.f - b.f);
      const current = open.shift();
      if (current.x === goal[0] && current.z === goal[1]) {
        const path = [];
        for (let node = current; node.parent; node = node.parent) path.push(new THREE.Vector3(node.x * CELL, 0, node.z * CELL));
        this.path = path.reverse();
        return true;
      }
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const x = current.x + dx, z = current.z + dz, g = current.g + 1;
        if (Math.abs(x * CELL) > LIMIT || Math.abs(z * CELL) > LIMIT || g >= (costs.get(key(x, z)) ?? Infinity)) continue;
        if (this.blocked(x * CELL, z * CELL)) continue;
        costs.set(key(x, z), g);
        open.push({ x, z, g, f: g + Math.abs(x - goal[0]) + Math.abs(z - goal[1]), parent: current });
      }
    }
    this.path = [];
    return false;
  }

  update(dt) {
    dt = Math.min(dt, 0.05);
    this.retry -= dt;
    this.blink += dt;
    if (!this.path.length && this.retry <= 0) {
      if (Math.hypot(this.position.x - ROUTE[this.destination][0], this.position.z - ROUTE[this.destination][1]) < 0.5) this.destination = (this.destination + 1) % ROUTE.length;
      this.plan();
      this.retry = 2;
    }
    const next = this.path[0];
    this.ctrl.input.set(0, 0);
    if (next) {
      const dx = next.x - this.position.x, dz = next.z - this.position.z;
      if (Math.hypot(dx, dz) < 0.16) this.path.shift();
      else {
        const yaw = Math.atan2(-dx, -dz);
        const difference = Math.atan2(Math.sin(yaw - this.ctrl.yaw), Math.cos(yaw - this.ctrl.yaw));
        this.ctrl.yaw += THREE.MathUtils.clamp(difference, -dt * 2.4, dt * 2.4);
        if (!this.blocked(next.x, next.z) && Math.abs(difference) < 0.45) this.ctrl.input.y = 1;
        else if (this.retry <= 0) { this.path = []; this.retry = 0; }
      }
    }
    this.ctrl.update(dt);
    this.root.position.copy(this.position);
    this.root.rotation.y = this.ctrl.yaw;
    const speed = Math.hypot(this.ctrl.velocity.x, this.ctrl.velocity.z);
    for (const [i, brush] of this.brushes.entries()) brush.rotation.y += dt * (speed > 0.05 ? 7 : 1.2) * (i ? -1 : 1);
    for (const wheel of this.wheels) wheel.rotation.x += speed * dt / 0.125;
    for (const eye of this.eyes) eye.scale.y = this.blink % 4.6 > 4.45 ? 0.12 : 1;
  }
}
