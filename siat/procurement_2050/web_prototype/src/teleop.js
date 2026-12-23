import * as THREE from 'three';
import { findAll } from './robot.js';

// 로봇 3인칭 추적 카메라. CAM3P_ANCHOR(type "camera_rig", mode "third_person", look_at)에서
// CAM3P_TARGET까지의 팔을 그대로 쓰고, 카메라 yaw/pitch로 팔을 돌린다.
// collision "spring_arm": 타깃→앵커 방향으로 레이(중앙 + 상하좌우 4개)를 쏴서 벽·랙에 막히면 당겨온다.
// 최소 거리는 min_distance_m. 당길 때는 즉시, 다시 늘릴 때는 스프링처럼 천천히 늘린다.

const PROBE = 0.2; // 레이 다발 반경(카메라 근접면 여유)
const MARGIN = 0.25; // 벽에서 띄우는 거리
const LIFT_MAX = 0.95; // 팔이 다 접히면 이만큼(rad) 위로 들어 로봇 머리 너머를 내려다본다
const LOOK_AHEAD = 1.6; // 팔이 다 접히면 시선을 로봇 앞쪽으로 이만큼(m) 옮겨 로봇이 보는 곳(바구니 등)을 보여 준다

export class ChaseCam {
  constructor(robot) {
    this.robot = robot;
    const root = robot.root;
    root.updateMatrixWorld(true);
    const rig = findAll(root, (u) => u.type === 'camera_rig' && u.mode === 'third_person')[0];
    const target = (rig?.userData.look_at && root.getObjectByName(rig.userData.look_at)) ?? findAll(root, (u) => u.type === 'camera_target')[0];
    const local = (o, fallback) => (o ? root.worldToLocal(o.getWorldPosition(new THREE.Vector3())) : fallback);
    this.targetLocal = local(target, new THREE.Vector3(0, robot.height * 0.65, 0));
    const anchorLocal = local(rig, new THREE.Vector3(0, robot.height * 1.2, 3.5));
    const arm = anchorLocal.clone().sub(this.targetLocal);
    this.length = arm.length();
    this.armDir = arm.normalize();
    this.fov = rig?.userData.fov_deg ?? 70;
    this.minDist = rig?.userData.min_distance_m ?? 1.0;
    this.lag = rig?.userData.follow_lag_s ?? 0.15;
    this.springArm = (rig?.userData.collision ?? 'spring_arm') === 'spring_arm';

    const fp = findAll(root, (u) => u.type === 'camera_rig' && u.mode === 'first_person_robot')[0];
    this.fpLocal = fp ? local(fp, null) : null;
    this.fpFov = fp?.userData.fov_deg ?? 80;

    this.yaw = robot.yaw;
    this.pitch = 0;
    this.lift = 0;
    this.dist = this.length;
    this.free = this.length;
    this.smooth = new THREE.Vector3();
    this.inited = false;
    this.ray = new THREE.Ray();
  }

  reset() {
    this.yaw = this.robot.yaw;
    this.pitch = 0;
    this.inited = false;
  }

  // 조종하지 않는 동안에는 로봇 뒤로 천천히 돌아간다(피드 화면용)
  follow(dt) {
    const err = Math.atan2(Math.sin(this.robot.yaw - this.yaw), Math.cos(this.robot.yaw - this.yaw));
    this.yaw += err * (1 - Math.exp(-2 * dt));
    this.pitch *= Math.exp(-2 * dt);
  }

  update(dt, camera, world) {
    const target = _t.copy(this.targetLocal).applyMatrix4(this.robot.root.matrixWorld);
    if (!this.inited) {
      this.smooth.copy(target);
      this.dist = this.length;
      this.inited = true;
    } else {
      this.smooth.lerp(target, 1 - Math.exp(-dt / Math.max(this.lag, 1e-3)));
    }
    // 뒤가 막혀 팔이 접힐수록 카메라를 위로 든다(직전 프레임의 여유 거리 기준, 부드럽게)
    const squeeze = THREE.MathUtils.clamp((this.length - this.free) / (this.length - this.minDist), 0, 1);
    this.lift += (squeeze * LIFT_MAX - this.lift) * (1 - Math.exp(-4 * dt));
    const dir = _d.copy(this.armDir).applyAxisAngle(_X, this.pitch - this.lift).applyAxisAngle(_Y, this.yaw).normalize();

    let free = this.length;
    if (this.springArm) {
      const side = _s.set(dir.z, 0, -dir.x).normalize();
      for (const [a, b] of PROBES) {
        this.ray.origin.copy(this.smooth).addScaledVector(side, a * PROBE).addScaledVector(_Y, b * PROBE);
        this.ray.direction.copy(dir);
        const hit = world.bvh.raycastFirst(this.ray, THREE.DoubleSide, 0, this.length + MARGIN);
        if (hit) free = Math.min(free, hit.distance - MARGIN);
      }
    }
    this.free = free;
    const allowed = THREE.MathUtils.clamp(free, this.minDist, this.length);
    if (allowed < this.dist) this.dist = allowed;
    else this.dist += (allowed - this.dist) * (1 - Math.exp(-3 * dt));

    camera.position.copy(this.smooth).addScaledVector(dir, this.dist);
    const ahead = (this.lift / LIFT_MAX) * LOOK_AHEAD;
    camera.lookAt(_s.set(-dir.x, 0, -dir.z).normalize().multiplyScalar(ahead).add(this.smooth));
    if (camera.fov !== this.fov) { camera.fov = this.fov; camera.updateProjectionMatrix(); }
    camera.updateMatrixWorld();
  }

  // 선택: 로봇 시점(CAMFP_VISOR)
  updateFirstPerson(camera) {
    if (!this.fpLocal) return false;
    camera.position.copy(this.fpLocal).applyMatrix4(this.robot.root.matrixWorld);
    camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ'); // pitch>0: 3인칭에선 카메라가 내려가 위를 봄 = 1인칭에선 위를 봄
    if (camera.fov !== this.fpFov) { camera.fov = this.fpFov; camera.updateProjectionMatrix(); }
    camera.updateMatrixWorld();
    return true;
  }
}

const PROBES = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]];
const _t = new THREE.Vector3();
const _d = new THREE.Vector3();
const _s = new THREE.Vector3();
const _X = new THREE.Vector3(1, 0, 0);
const _Y = new THREE.Vector3(0, 1, 0);
