import * as THREE from 'three';
import { findAll } from './robot.js';

// 플레이어 아바타 달이(dari_player.glb). 루트 type "player_avatar", 1인칭 카메라 type "camera_rig" mode "first_person_player".
// 게임플레이 캡슐은 그대로(r 0.35 / h 1.8). 1인칭에서는 머리(joint "neck")를 숨긴다.
export class Avatar {
  constructor(gltfScene, player, world) {
    this.player = player;
    this.root = findAll(gltfScene, (u) => u.type === 'player_avatar')[0] ?? gltfScene;
    this.root.updateMatrixWorld(true);
    const fp = findAll(this.root, (u) => u.type === 'camera_rig' && u.mode === 'first_person_player')[0];
    this.eyeLocal = fp
      ? this.root.worldToLocal(fp.getWorldPosition(new THREE.Vector3()))
      : new THREE.Vector3(0, this.root.userData.eye_height_m ?? player.eye, 0);
    this.head = findAll(this.root, (u) => u.joint === 'neck')[0] ?? null;
    this.headRest = this.head ? this.head.quaternion.clone() : null;
    const arms = findAll(this.root, (u) => u.joint === 'shoulder').sort((a, b) => a.position.x - b.position.x);
    this.arms = arms.map((o, i) => ({ o, restX: o.rotation.x, sign: i === 0 ? 1 : -1 }));
    for (const o of findAll(this.root, (u, obj) => obj.isMesh && u.collider)) o.visible = false;

    this.group = new THREE.Group();
    this.group.name = 'PLAYER_AVATAR';
    this.group.add(gltfScene);
    this.walk = 0;
    this.firstPerson = true;
    this.seated = false; // 앉기 자세(지금은 앉기 기능을 쓰지 않아 항상 false)
    this.sitBlend = 0;
    this.setFirstPerson(true);

    world.dynamic.push({ owner: 'player', getPosition: () => player.feet, radius: player.radius });
  }

  // 1인칭에서는 머리를 레이어 1로 옮겨 메인 카메라(레이어 0)에서만 숨긴다.
  // 거울(Reflector) 카메라는 레이어 1도 보므로 거울 속 달이는 머리까지 보인다.
  setFirstPerson(fp) {
    this.firstPerson = fp;
    if (this.head) this.head.traverse((o) => o.layers.set(fp ? 1 : 0));
  }

  update(dt) {
    const p = this.player;
    // 앉기: 몸을 의자 높이만큼 내리고 살짝 뒤로 기댄다(다리가 없는 인형탈이라 몸통째 내린다)
    this.sitBlend += ((this.seated ? 1 : 0) - this.sitBlend) * (1 - Math.exp(-8 * dt));
    const sit = this.sitBlend;
    const speed = Math.hypot(p.velocity.x, p.velocity.z);
    this.walk += speed * dt;
    const amp = Math.min(1, speed / p.walkSpeed) * (1 - sit);
    // 3인칭에서만 걸음마다 들썩·뒤뚱(1인칭 카메라는 흔들지 않는다)
    const fp = this.firstPerson;
    const bob = fp ? 0 : Math.abs(Math.sin(this.walk * 2.6)) * 0.05 * amp;
    this.group.position.copy(p.feet);
    this.group.position.y += bob - SIT_DROP * sit;
    this.group.rotation.set(SIT_LEAN * sit, p.yaw, fp ? 0 : Math.sin(this.walk * 2.6) * 0.05 * amp, 'YXZ');
    const swing = Math.sin(this.walk * 5) * 0.45 * amp;
    for (const a of this.arms) a.o.rotation.x = a.restX + swing * a.sign - 0.55 * sit;
    if (this.head && !this.firstPerson) this.head.quaternion.copy(this.headRest).multiply(_q.setFromAxisAngle(_x, p.pitch * 0.5));
    this.group.updateMatrixWorld(true);
  }

  // 1인칭 카메라 위치(DARI_FP_CAMERA)
  eyeWorld(out) {
    return out.copy(this.eyeLocal).applyMatrix4(this.group.matrixWorld);
  }
}

const SIT_DROP = 0.42; // 앉으면 눈높이 1.65 → 1.23 m
const SIT_LEAN = 0.12;
const _q = new THREE.Quaternion();
const _x = new THREE.Vector3(1, 0, 0);
