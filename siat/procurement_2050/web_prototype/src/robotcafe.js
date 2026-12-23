import { modernInterior, interiorMaterials } from './interior-kit.js';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { dressRobotCafe } from './cafeinterior.js';
import { mergeStatic } from './staticmerge.js';

export const CAFE_MENU = [
  { id: 'americano', name: '아메리카노', note: '맑고 깊은 향 · 원두 본연의 맛', icon: '☕' },
  { id: 'latte', name: '카페 라테', note: '부드러운 우유 · 고소한 에스프레소', icon: '🥛' },
  { id: 'decaf', name: '디카페인', note: '편안한 휴식 · 은은한 커피 향', icon: '🌙' },
];

// 남서쪽 빈 코너의 무인 카페: 제조 → 이륙 → 픽업대 배송 → 복귀를 반복한다.
export class RobotCafe {
  constructor(scene, world) {
    this.root = new THREE.Group();
    this.root.name = 'UNMANNED_ROBOT_CAFE';
    this.root.position.set(-10.5, 0, 10.8);
    this.root.rotation.y = -Math.PI / 4;
    this.time = 0;
    this.materials = {
      cream: new THREE.MeshStandardMaterial({ color: 0xece3d1, roughness: 0.65 }),
      navy: new THREE.MeshStandardMaterial({ color: 0x20343d, roughness: 0.6 }),
      wood: new THREE.MeshStandardMaterial({ color: 0xbe9166, roughness: 0.8 }),
      metal: new THREE.MeshStandardMaterial({ color: 0x96a9ad, metalness: 0.65, roughness: 0.35 }),
      cyan: new THREE.MeshBasicMaterial({ color: 0x67e6df, toneMapped: false }),
      coffee: new THREE.MeshStandardMaterial({ color: 0x573a24, roughness: 0.7 }),
    };
    if (modernInterior) {
      const F = interiorMaterials();
      Object.assign(this.materials, { cream: F.ivory, metal: F.bronze, wood: F.stone, cyan: F.glow });
    }
    const M = this.materials;
    const box = (name, size, at, mat, parent = this.root) => {
      const mesh = new THREE.Mesh(new RoundedBoxGeometry(...size, 2, Math.min(0.045, Math.min(...size) / 3)), mat);
      mesh.name = name; mesh.position.set(...at); parent.add(mesh); return mesh;
    };
    const cyl = (r, height, at, mat, parent = this.root) => {
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, height, 20), mat);
      mesh.position.set(...at); parent.add(mesh); return mesh;
    };
    this.cup = (parent, x, y, z) => {
      const cup = new THREE.Group(); cup.position.set(x, y, z);
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.046, 0.13, 16), M.cream);
      body.position.y = 0.065; cup.add(body);
      const lid = cyl(0.066, 0.015, [0, 0.137, 0], M.navy, cup);
      lid.name = 'CUP_LID';
      const drink = cyl(0.055, 0.008, [0, 0.123, 0], M.coffee, cup);
      drink.name = 'CUP_COFFEE';
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.053, 0.045, 16), M.wood);
      band.position.y = 0.065; cup.add(band);
      parent.add(cup); return cup;
    };
    box('CAFE_COUNTER', [6.1, 0.95, 0.85], [0, 0.475, 0], M.cream);
    box('CAFE_WOOD_TOP', [6.25, 0.09, 1.02], [0, 0.99, 0], M.wood);
    box('CAFE_FRONT_PANEL', [5.8, 0.59, 0.035], [0, 0.53, -0.44], M.navy);
    box('CAFE_FRONT_LIGHT', [5.5, 0.018, 0.018], [0, 0.19, -0.465], M.cyan);
    if (!modernInterior) this.sign('자동 제조   /   주문 대기 02   /   배송 준비', 0, 0.58, -0.47, 4.9, 0.3);
    // 기계 전면에 컵이 들어갈 빈 공간을 남긴다.
    box('COFFEE_MACHINE_BACK', [0.77, 0.92, 0.21], [-1.25, 1.5, 0.3], M.navy);
    for (const x of [-1.57, -0.93]) box('COFFEE_MACHINE_SIDE', [0.12, 0.8, 0.55], [x, 1.46, 0.1], M.cream);
    box('COFFEE_MACHINE_TOP', [0.8, 0.17, 0.61], [-1.25, 1.88, 0.1], M.cream);
    cyl(0.025, 0.1, [-1.25, 1.71, -0.13], M.metal);
    box('COFFEE_DRIP_TRAY', [0.56, 0.035, 0.4], [-1.25, 1.06, -0.07], M.metal);
    this.sign('COFFEE', -1.25, 1.88, -0.215, 0.55, 0.1);
    this.machineCup = this.cup(this.root, -1.25, 1.09, -0.08);
    cyl(0.1, 0.22, [-1.25, 2.07, 0.15], M.coffee);
    // 작은 제조 로봇팔: 바닥 회전축 → 어깨 → 팔꿈치 → 집게.
    cyl(0.22, 0.1, [-0.2, 1.09, 0.1], M.navy);
    this.arm = new THREE.Group(); this.arm.position.set(-0.2, 1.16, 0.1); this.root.add(this.arm);
    this.shoulder = new THREE.Group(); this.arm.add(this.shoulder);
    cyl(0.095, 0.15, [0, 0, 0], M.metal, this.shoulder);
    box('CAFE_ARM_UPPER', [0.12, 0.49, 0.12], [0, 0.245, 0], M.cream, this.shoulder);
    this.elbow = new THREE.Group(); this.elbow.position.y = 0.49; this.shoulder.add(this.elbow);
    box('CAFE_ARM_FORE', [0.1, 0.42, 0.1], [0, 0.21, 0], M.cream, this.elbow);
    for (const x of [-0.052, 0.052]) box('CAFE_GRIPPER', [0.025, 0.12, 0.055], [x, 0.47, 0], M.navy, this.elbow);
    // 오른쪽 이착륙대와 별도의 낮은 컵 픽업대.
    cyl(0.38, 0.035, [1.35, 1.055, 0], M.navy);
    this.sign('DRONE PORT', 1.35, 1.23, 0.28, 0.8, 0.17);
    box('CAFE_PICKUP_STAND', [0.95, 0.9, 0.75], [0.6, 0.45, -2.6], M.cream);
    box('CAFE_PICKUP_TOP', [1.04, 0.07, 0.83], [0.6, 0.94, -2.6], M.wood);
    this.sign('커피 픽업', 0.6, 0.64, -2.99, 0.76, 0.24);
    this.pickupCup = this.cup(this.root, 0.6, 0.99, -2.6);
    this.pickupCup.visible = false;
    this.drone = new THREE.Group(); this.drone.name = 'COFFEE_DELIVERY_DRONE';
    this.root.add(this.drone);
    box('DRONE_BODY', [0.27, 0.11, 0.32], [0, 0, 0], M.cream, this.drone);
    box('DRONE_EYES', [0.12, 0.025, 0.015], [0, 0, -0.168], M.cyan, this.drone);
    this.rotors = [];
    for (const x of [-0.23, 0.23]) for (const z of [-0.23, 0.23]) {
      const arm = box('DRONE_ARM', [0.055, 0.035, 0.35], [x / 2, 0, z / 2], M.navy, this.drone);
      arm.rotation.y = Math.atan2(x, z);
      const guard = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.012, 6, 24), M.navy);
      guard.rotation.x = Math.PI / 2; guard.position.set(x, 0.015, z); this.drone.add(guard);
      const rotor = new THREE.Group(); rotor.position.set(x, 0.025, z);
      box('DRONE_PROPELLER', [0.18, 0.008, 0.025], [0, 0, 0], M.metal, rotor);
      box('DRONE_PROPELLER', [0.025, 0.008, 0.18], [0, 0, 0], M.metal, rotor);
      this.drone.add(rotor); this.rotors.push(rotor);
    }
    for (const x of [-0.12, 0.12]) box('DRONE_LANDING_LEG', [0.025, 0.2, 0.24], [x, -0.13, 0], M.navy, this.drone);
    this.flightCup = this.cup(this.drone, 0, -0.23, 0);
    const cafeObstacles = dressRobotCafe(this, box, cyl);
    // 같은 컵을 연속 이동시킨다. 예전 위치별 컵 복사본은 사용하지 않는다.
    this.machineCup.visible = false;
    this.flightCup.visible = false;
    this.pickupCup.visible = false;
    this.activeCup = this.machineCup;
    this.arm.visible = false;
    this.armBase = new THREE.Vector3(0, 1.18, 0.1);
    this.armParts = [];
    for (let i = 0; i < 2; i++) {
      const part = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, 1, 12), M.cream);
      part.name = `CAFE_IK_ARM_${i}`; this.root.add(part); this.armParts.push(part);
    }
    this.armJoints = [];
    for (let i = 0; i < 3; i++) {
      const joint = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 8), M.metal);
      this.root.add(joint); this.armJoints.push(joint);
    }
    this.gripper = new THREE.Group(); this.root.add(this.gripper);
    this.fingers = [];
    for (const side of [-1, 1]) this.fingers.push(box('CAFE_MOVING_FINGER', [0.022, 0.13, 0.07], [side * 0.073, -0.04, 0], M.navy, this.gripper));
    this.stream = cyl(0.007, 0.43, [-1.25, 1.48, -0.08], M.coffee);
    this.stream.visible = false;
    // 컵 공급대에서 다음 빈 컵을 집는다.
    cyl(0.12, 0.08, [-1.6, 1.07, 0.28], M.metal);
    for (let i = 0; i < 4; i++) {
      const cup = this.cup(this.root, -1.6, 1.11 + i * 0.035, 0.28);
      cup.getObjectByName('CUP_LID').visible = false;
      cup.getObjectByName('CUP_COFFEE').visible = false;
    }
    this.root.traverse(o => { o.raycast = () => {}; });
    // 고정된 매장 가구 · 진열 컵은 합치고, 움직이거나 보였다 숨는 것(로봇팔 · 드론 · 배송 컵)은 그대로 둔다
    mergeStatic(this.root, { skip: [this.arm, this.drone, this.gripper, this.stream, this.machineCup, this.pickupCup, this.flightCup, ...this.armParts, ...this.armJoints, ...[...this.seatTargets.values()].map(t => t.cup)] });
    scene.add(this.root); this.root.updateWorldMatrix(true, true);
    const counterObstacles = [-2.7, -1.8, -0.9, 0, 0.9, 1.8, 2.7].map(x => ({ x, z: 0, radius: 0.6, top: 0.95 }));
    for (const { x, z, radius, top } of [...counterObstacles, { x: 0.6, z: -2.6, radius: 0.62, top: 0.98 }, ...cafeObstacles]) {
      const p = this.root.localToWorld(new THREE.Vector3(x, 0, z));
      world.dynamic.push({ owner: this, getPosition: () => p, radius, top });
    }
    this.update(0);
  }

  requestOrder(menuId, seatName) {
    if (this.order && this.order.elapsed < 30) return { ok: false, message: '먼저 접수한 커피를 배송 중이에요.' };
    const menu = CAFE_MENU.find(item => item.id === menuId);
    const target = this.seatTargets.get(seatName);
    if (!menu || !target) return { ok: false, message: '카페 좌석에 앉은 뒤 메뉴를 골라 주세요.' };
    if (target.cup.visible && !target.cup.userData.received) return { ok: false, message: '테이블의 커피를 먼저 마셔 주세요.' };
    const cup = this.cup(this.root, -1.6, 1.25, 0.28);
    cup.name = 'CAFE_ORDER_CUP';
    target.cup.removeFromParent();
    target.cup = cup;
    this.activeCup = cup;
    this.pickupCup.visible = false;
    this.order = { menu, seatName, target, elapsed: 0, status: 'preparing' };
    this.update(0);
    return { ok: true };
  }

  receiveCup(seatName) {
    const cup = this.seatTargets.get(seatName)?.cup;
    if (!cup?.userData.delivered || cup.userData.received) return false;
    cup.userData.received = true;
    cup.visible = false;
    return true;
  }

  beginDrink(seatName) {
    const cup = this.seatTargets.get(seatName)?.cup;
    if (this.drinking || !cup?.userData.delivered || cup.userData.received) return false;
    this.drinking = { cup, seatName, elapsed: 0, home: cup.position.clone(), rotation: cup.rotation.clone() };
    return true;
  }

  cancelDrink() {
    if (!this.drinking) return;
    this.drinking.cup.position.copy(this.drinking.home);
    this.drinking.cup.rotation.copy(this.drinking.rotation);
    this.drinking = null;
  }

  updateDrinking(dt, camera) {
    const drink = this.drinking;
    if (!drink || !camera) return;
    drink.elapsed += dt;
    const t = drink.elapsed;
    // 테이블의 실제 컵을 시점 앞으로 가져왔다가 같은 자리에 빈 컵으로 돌려놓는다.
    camera.updateWorldMatrix(true, false);
    const mouth = this.root.worldToLocal(camera.localToWorld(new THREE.Vector3(0.16, -0.2, -0.38)));
    const amount = t < 0.8 ? THREE.MathUtils.smoothstep(t / 0.8, 0, 1) : t < 2.4 ? 1 : 1 - THREE.MathUtils.smoothstep((t - 2.4) / 0.9, 0, 1);
    drink.cup.position.lerpVectors(drink.home, mouth, amount);
    drink.cup.rotation.copy(drink.rotation);
    drink.cup.rotation.x = -0.55 * amount;
    drink.cup.rotation.z = 0.16 * amount;
    if (t >= 3.3) {
      drink.cup.position.copy(drink.home); drink.cup.rotation.copy(drink.rotation);
      drink.cup.userData.received = true; drink.cup.userData.drank = true;
      drink.cup.getObjectByName('CUP_COFFEE').visible = false;
      this.drinking = null;
      this.drinkEvent = (this.drinkEvent ?? 0) + 1;
    }
  }

  moveArm(target, gripping) {
    // 팔 길이로 도달 가능한 팔꿈치 위치를 계산한다(두 관절로 컵을 따라가는 방식).
    const delta = target.clone().sub(this.armBase);
    const distance = Math.min(delta.length(), 1.59);
    const direction = delta.normalize();
    const up = new THREE.Vector3(0, 1, 0).addScaledVector(direction, -direction.y).normalize();
    const elbow = this.armBase.clone().addScaledVector(direction, distance / 2)
      .addScaledVector(up, Math.sqrt(Math.max(0, 0.8 ** 2 - (distance / 2) ** 2)));
    const points = [this.armBase, elbow, target];
    for (let i = 0; i < 2; i++) {
      const span = points[i + 1].clone().sub(points[i]);
      this.armParts[i].position.copy(points[i]).add(points[i + 1]).multiplyScalar(0.5);
      this.armParts[i].scale.y = span.length();
      this.armParts[i].quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), span.normalize());
    }
    this.armJoints.forEach((joint, i) => joint.position.copy(points[i]));
    this.gripper.position.copy(target);
    this.fingers.forEach((finger, i) => { finger.position.x = (i ? 1 : -1) * (gripping ? 0.073 : 0.11); });
  }

  sign(label, x, y, z, width, height) {
    const canvas = document.createElement('canvas'); canvas.width = 1024; canvas.height = Math.max(64, Math.round(1024 * height / width));
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = modernInterior ? '#e8e2d5' : '#18333c'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = modernInterior ? '#293c38' : '#eee5d3'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    let size = Math.round(canvas.height * 0.58); ctx.font = `600 ${size}px "Pretendard", "Malgun Gothic", sans-serif`;
    while (ctx.measureText(label).width > 950 && size > 12) { size -= 2; ctx.font = `600 ${size}px "Pretendard", "Malgun Gothic", sans-serif`; }
    ctx.fillText(label, 512, canvas.height / 2);
    const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide, toneMapped: false }));
    mesh.rotation.y = Math.PI; mesh.position.set(x, y, z); this.root.add(mesh);
    return mesh;
  }

  update(dt, camera) {
    this.time += dt;
    if (this.order) this.order.elapsed = Math.min(30, this.order.elapsed + dt);
    const t = this.order ? this.order.elapsed : this.time % 30;
    const smooth = value => THREE.MathUtils.smoothstep(value, 0, 1);
    const start = new THREE.Vector3(1.35, 1.32, 0), cruise = new THREE.Vector3(1.35, 2.7, 0);
    const target = this.order?.target.position ?? new THREE.Vector3(0.6, 0.99, -2.6);
    const above = new THREE.Vector3(target.x, 2.7, target.z), delivery = new THREE.Vector3(target.x, target.y + 0.23, target.z);
    if (t < 8) this.drone.position.copy(start);
    else if (t < 11) this.drone.position.lerpVectors(start, cruise, smooth((t - 8) / 3));
    else if (t < 17) this.drone.position.lerpVectors(cruise, above, smooth((t - 11) / 6));
    else if (t < 20) this.drone.position.lerpVectors(above, delivery, smooth((t - 17) / 3));
    else if (t < 23) this.drone.position.lerpVectors(delivery, above, smooth((t - 20) / 3));
    else if (t < 28) this.drone.position.lerpVectors(above, cruise, smooth((t - 23) / 5));
    else this.drone.position.lerpVectors(cruise, start, smooth((t - 28) / 2));
    this.flightCup.visible = false;
    this.pickupCup.visible = false;
    const supply = new THREE.Vector3(-1.6, 1.25, 0.28);
    const machine = new THREE.Vector3(-1.25, 1.09, -0.08);
    const handoff = start.clone().add(new THREE.Vector3(0, -0.23, 0));
    const carriedByArm = !!this.order && (t < 2 || (t >= 4 && t < 8));
    if (this.order) {
      this.activeCup.visible = !this.activeCup.userData.received || !!this.activeCup.userData.drank;
      this.activeCup.userData.delivered = t >= 20;
      if (t < 2) {
        const a = smooth(t / 2);
        this.activeCup.position.lerpVectors(supply, machine, a);
        this.activeCup.position.y += Math.sin(a * Math.PI) * 0.25;
      } else if (t < 4) this.activeCup.position.copy(machine);
      else if (t < 8) {
        const a = smooth((t - 4) / 4);
        this.activeCup.position.lerpVectors(machine, handoff, a);
        this.activeCup.position.y += Math.sin(a * Math.PI) * 0.4;
      } else if (t < 20) this.activeCup.position.copy(this.drone.position).add(new THREE.Vector3(0, -0.23, 0));
      else if (!this.drinking) this.activeCup.position.copy(target);
      this.activeCup.getObjectByName('CUP_LID').visible = t >= 6;
      this.activeCup.getObjectByName('CUP_COFFEE').visible = t >= 2 && !this.activeCup.userData.drank;
    } else {
      this.drone.position.copy(start);
    }
    this.stream.visible = !!this.order && t >= 2 && t < 4;
    const grip = carriedByArm ? this.activeCup.position.clone().add(new THREE.Vector3(0, 0.16, 0)) : new THREE.Vector3(0.2, 1.75, 0.2);
    this.moveArm(grip, carriedByArm);
    if (this.order) {
      this.order.status = t < 8 ? 'preparing' : t < 20 ? 'delivering' : t < 30 ? 'returning' : 'complete';
    }
    for (const rotor of this.rotors) rotor.rotation.y += dt * (t >= 8 ? 45 : 2);
    this.updateDrinking(dt, camera);
  }
}
