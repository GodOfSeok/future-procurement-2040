import * as THREE from 'three';
import { CapsuleController } from './physics.js';
import { CanvasScreen, drawRobotFace } from './screens.js';

// 피지컬 AI 로봇(나르미, narmi_robot.glb). 노드 이름 대신 userData로 찾는다:
//  - 루트: type "physical_ai" (extras: max_speed_mps, turn_rate_dps, height_m, joints)
//  - 관절: joint "neck" = 머리, joint "shoulder" ×2 = 날개/팔(로컬 x로 좌우)
//  - 몸 충돌: kind "dynamic"(radius_m, height_m) · 상호작용: type "interact"
//  - 카메라: type "camera_rig"(mode third_person / first_person_robot), type "camera_target"
//  - 얼굴 화면(있으면): ui_slot "robot_face"
//  - 눈(있으면): type "eye" ×2 (피벗 = 눈 중심, 로컬 Y로 눌러 깜빡임), 웃는 눈: type "face_expression" expression "happy"
//  - 씬 앵커: type "robot_home" / "robot_waypoint"(next, dwell_s, order, unit)
// 정면은 glTF −Z. 순찰과 원격조종 모두 캡슐 충돌로 움직인다.

const DEG = Math.PI / 180;
const HEAD_YAW_LIMIT = 90 * DEG;
const LOOK_DISTANCE = 2.0;
const HOLD_LOOK_DISTANCE = 9.0; // 한 자리에서 기다릴 때는 이만큼 떨어진 플레이어도 바라본다
const PATROL_MAX_SPEED = 1.0; // 순찰은 1 m/s 이하, 원격조종은 루트 max_speed_mps
// 물건을 들 때 어깨(날개)를 앞으로 뻗는 각(rad). 로봇 정면이 -Z라 +X 회전이 앞쪽(예전 -0.9는 뒤로 젖혀졌다)
const HOLD_PITCH = 1.3;
const STRIDE = 0.62; // 걸음 한 번(왼발+오른발)에 나아가는 거리(m)
const STEP_FWD = 0.13; // 발이 앞뒤로 움직이는 폭(m)
const STEP_LIFT = 0.07; // 발을 드는 높이(m)
const BLINK_TIME = 0.16; // 한 번 깜빡이는 데 걸리는 시간(s)
const BLINK_GAP = [2.2, 3.5]; // 다음 깜빡임까지 최소 + 무작위 추가(s)
const DOUBLE_BLINK = 0.2; // 가끔 두 번 연속 깜빡인다

// 발 메시(두 발이 한 메시, 주황 M_Char_Orange)를 x 부호로 왼발·오른발 두 메시로 나누고, 각 발 가운데에 피벗을 둔다.
function splitFeet(mesh) {
  const g = mesh.geometry;
  const pos = g.attributes.position;
  const idx = g.index ? g.index.array : Array.from({ length: pos.count }, (_, i) => i);
  const sides = [[], []];
  for (let t = 0; t < idx.length; t += 3) {
    const cx = pos.getX(idx[t]) + pos.getX(idx[t + 1]) + pos.getX(idx[t + 2]);
    sides[cx < 0 ? 0 : 1].push(idx[t], idx[t + 1], idx[t + 2]);
  }
  return sides.map((tris, i) => {
    const sub = g.clone();
    sub.setIndex(tris);
    sub.computeBoundingBox();
    const c = sub.boundingBox.getCenter(new THREE.Vector3());
    c.y = sub.boundingBox.min.y;
    sub.translate(-c.x, -c.y, -c.z);
    const foot = new THREE.Mesh(sub, mesh.material);
    foot.name = `${mesh.name}_FOOT_${i ? 'R' : 'L'}`;
    const pivot = new THREE.Group();
    pivot.name = `${foot.name}_PIVOT`;
    pivot.position.copy(c).applyMatrix4(mesh.matrix);
    pivot.add(foot);
    mesh.parent.add(pivot);
    return { pivot, rest: pivot.position.clone(), sign: i ? -1 : 1 };
  });
}

function wrapAngle(a) {
  return Math.atan2(Math.sin(a), Math.cos(a));
}

export function findAll(root, pred) {
  const out = [];
  root.traverse((o) => { if (pred(o.userData, o)) out.push(o); });
  return out;
}

export function findRobotRoot(scene) {
  return findAll(scene, (ud) => ud.type === 'physical_ai')[0] ?? scene;
}

// joints 문자열 예: "NARMI_HEAD:yaw Z, pitch X (-20..20)"
function headPitchRange(ud, headName) {
  const m = typeof ud.joints === 'string' && ud.joints.match(new RegExp(`${headName}:[^|]*pitch X \\((-?\\d+)\\.\\.(-?\\d+)\\)`));
  return m ? [Number(m[1]) * DEG, Number(m[2]) * DEG] : [-15 * DEG, 20 * DEG];
}

export class Robot {
  // home: 이 로봇을 둘 type:"robot_home" 앵커(씬 안). id = 앵커 이름.
  constructor(gltfScene, sceneRoot, { holo, world, home }) {
    this.root = findRobotRoot(gltfScene);
    const ud = this.root.userData;
    this.id = home?.name ?? this.root.name;
    this.unit = home?.userData.unit ?? ud.unit ?? null;
    this.world = world;
    this.patrolSpeed = Math.min(PATROL_MAX_SPEED, ud.max_speed_mps ?? 1.0);
    // 원격조종은 손맛을 위해 블렌더 기본값보다 빠르게: 속도 2.5배(1.2 → 3.0 m/s), 몸 회전 240°/s
    this.teleopSpeed = (ud.max_speed_mps ?? 1.0) * 2.5;
    this.turnRate = Math.max(ud.turn_rate_dps ?? 90, 240) * DEG;

    this.head = findAll(this.root, (u) => u.joint === 'neck' || u.joint === 'head')[0] ?? null;
    [this.headPitchMin, this.headPitchMax] = headPitchRange(ud, this.head?.name ?? '');
    const arms = findAll(this.root, (u) => u.joint === 'shoulder').sort((a, b) => a.position.x - b.position.x);
    this.arms = arms.map((o, i) => ({ o, restX: o.rotation.x, sign: i === 0 ? 1 : -1 }));
    this.headRest = this.head ? this.head.quaternion.clone() : new THREE.Quaternion();
    // 걷기 모션: 몸통(joint "waist")은 뒤뚱 흔들리고 위아래로 들썩, 발은 번갈아 들고 내딛는다
    this.waist = findAll(this.root, (u) => u.joint === 'waist')[0] ?? null;
    this.waistRest = this.waist ? { pos: this.waist.position.clone(), quat: this.waist.quaternion.clone() } : null;
    const feetMesh = findAll(this.root, (u, o) => o.isMesh && /orange/i.test(o.material?.name ?? '') && !this.waist?.getObjectById(o.id))[0];
    this.feet = feetMesh ? splitFeet(feetMesh) : [];
    if (feetMesh) feetMesh.removeFromParent();
    this.gait = 0;
    this.gaitAmp = 0;
    this.headYaw = 0;
    this.headPitch = 0;

    const body = findAll(this.root, (u, o) => o.isMesh && u.kind === 'dynamic')[0];
    this.radius = body?.userData.radius_m ?? 0.38;
    this.height = body?.userData.height_m ?? ud.height_m ?? 1.4;
    if (body) body.visible = false;
    this.interactAnchor = findAll(this.root, (u) => u.type === 'interact')[0] ?? null;

    // 반투명 바이저 등: 깊이 쓰기를 끄고 불투명 몸체 뒤에 그린다
    this.root.traverse((o) => {
      if (!o.isMesh) return;
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        if (m.transparent) { m.depthWrite = false; o.renderOrder = Math.max(o.renderOrder, 1); }
      }
    });

    // 웨이포인트: 같은 unit(있으면)끼리만
    this.waypoints = new Map();
    for (const o of findAll(sceneRoot, (u) => u.type === 'robot_waypoint' && (this.unit == null || u.unit == null || u.unit === this.unit))) {
      this.waypoints.set(o.name, {
        name: o.name,
        pos: o.getWorldPosition(new THREE.Vector3()),
        next: o.userData.next,
        dwell: o.userData.dwell_s ?? 2,
        order: o.userData.order ?? 0,
      });
    }
    const listed = typeof ud.waypoints === 'string' ? ud.waypoints.split(',').map((n) => this.waypoints.get(n.trim())).filter(Boolean) : [];
    const first = listed[0] ?? [...this.waypoints.values()].sort((a, b) => a.order - b.order)[0];

    this.container = new THREE.Group();
    this.container.name = `${this.id}_INSTANCE`;
    this.container.add(gltfScene);
    const homePos = home ? home.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3();
    this.yaw = home ? new THREE.Euler().setFromQuaternion(home.getWorldQuaternion(new THREE.Quaternion()), 'YXZ').y : 0;

    this.ctrl = new CapsuleController(world, { radius: this.radius, height: this.height, eye: this.height * 0.6, owner: this });
    this.ctrl.setSpawn(homePos, this.yaw);
    const self = this;
    world.dynamic.push({ owner: this, getPosition: () => this.ctrl.feet, get radius() { return self.ctrl.radius; } });
    this.holding = null; // 들고 있는 물체(퀘스트 상자)
    this.holdBlend = 0;
    this.container.position.copy(homePos);
    this.container.rotation.y = this.yaw;

    this.target = first ?? null;
    this.state = first ? 'move' : 'idle';
    this.mode = 'patrol'; // 'patrol' | 'teleop'
    this.teleop = { x: 0, y: 0, camYaw: 0, fp: false, sprint: false }; // fp: 로봇 1인칭 시점(몸이 시선을 따라 돈다)
    this.dwellLeft = 0;
    this.speed = 0;
    this.yielding = false;
    this.legsDistance = 0;
    this.stuck = { t: 0, best: Infinity };

    holo?.registerScene(gltfScene);
    const faceMesh = findAll(this.root, (u, o) => o.isMesh && u.ui_slot === 'robot_face')[0];
    this.face = { blink: false, lookX: 0, nextBlink: 2 };
    if (faceMesh) this.faceScreen = new CanvasScreen(faceMesh, drawRobotFace(this.face), { ppm: 900, holo });
    // 눈 메시: 평소엔 깜빡이고, 대화 중(expression 'happy')엔 웃는 눈 ^ ^ 으로 바꾼다
    this.eyes = findAll(this.root, (u) => u.type === 'eye');
    this.happyEyes = findAll(this.root, (u) => u.type === 'face_expression' && u.expression === 'happy');
    for (const o of this.happyEyes) o.visible = false;
    this.expression = 'normal';
    this.blink = { start: -1, next: 1 + Math.random() * BLINK_GAP[1] };
  }

  setExpression(name) { this.expression = name; }

  get position() { return this.ctrl.feet; }

  // 물건을 들면 앞으로 튀어나온 만큼 캡슐을 넓혀 벽·랙에 물건이 박히지 않게 한다
  setHolding(obj, reach = 0) {
    this.holding = obj;
    this.ctrl.radius = obj ? Math.max(this.radius, reach) : this.radius;
  }

  // 입구 인수인계처럼 한 자리에서 기다릴 때: 순찰을 멈추고 pos에 서서 yaw 방향(보통 플레이어 쪽)을 본다
  hold(pos, yaw) {
    this.holdSpot = true;
    this.ctrl.setSpawn(pos, yaw);
    this.yaw = yaw;
    this.speed = 0;
  }

  // hold 중에 pos까지 걸어간다. 도착하면 onArrive를 부른다
  walkTo(pos, onArrive) {
    this.goal = { pos: pos.clone(), onArrive, t: 0 };
  }

  // 기다림을 끝내고 가장 가까운 웨이포인트부터 다시 순찰한다
  release() {
    this.holdSpot = false;
    this.goal = null;
    this.setTeleop(false);
  }

  setTeleop(on) {
    this.mode = on ? 'teleop' : 'patrol';
    this.teleop.x = this.teleop.y = 0;
    if (!on) {
      // 순찰 복귀: 가장 가까운 웨이포인트부터 다시 돈다
      let best = null, bd = Infinity;
      for (const w of this.waypoints.values()) {
        const d = w.pos.distanceToSquared(this.ctrl.feet);
        if (d < bd) { bd = d; best = w; }
      }
      if (best) { this.target = best; this.state = 'move'; }
      this.stuck = { t: 0, best: Infinity };
    }
  }

  update(dt, playerEye, time) {
    const pos = this.ctrl.feet;
    const toPlayer = _v.set(playerEye.x - pos.x, 0, playerEye.z - pos.z);
    const playerDist = toPlayer.length(); // 다른 씬의 로봇에는 아주 먼 점을 넘긴다
    const ctrl = this.ctrl;

    if (this.mode === 'teleop') {
      // 카메라 기준 WASD
      ctrl.yaw = this.teleop.camYaw;
      ctrl.input.set(this.teleop.x, this.teleop.y);
      ctrl.walkSpeed = this.teleopSpeed * (this.teleop.sprint ? 1.8 : 1); // Shift: 빠르게 달리기
      ctrl.sprint = false;
      ctrl.update(dt);
      const vx = ctrl.velocity.x, vz = ctrl.velocity.z;
      this.speed = Math.hypot(vx, vz);
      // 1인칭: 몸이 곧바로 시선 방향을 향하고 W는 시선 앞쪽, A·D는 옆걸음, S는 뒷걸음(몸을 돌리지 않는다)
      // 3인칭: 몸이 이동 방향으로 turn_rate만큼 돈다
      if (this.teleop.fp) this.yaw = wrapAngle(this.teleop.camYaw);
      else if (this.speed > 0.08) this._turnToward(Math.atan2(-vx, -vz), dt);
      this.yielding = false;
    } else if (this.holdSpot) {
      let desiredSpeed = 0;
      const goal = this.goal;
      if (goal) {
        // 목표 지점까지 걸어간다(순찰보다 살짝 빠르게). 너무 오래 걸리면 그 자리로 옮긴다
        const dx = goal.pos.x - pos.x, dz = goal.pos.z - pos.z;
        const dist = Math.hypot(dx, dz);
        goal.t += dt;
        if (dist < 0.12 || goal.t > 15) {
          if (dist >= 0.12) ctrl.setSpawn(goal.pos, this.yaw);
          this.goal = null;
          goal.onArrive?.();
        } else {
          const err = this._turnToward(Math.atan2(-dx, -dz), dt);
          const align = Math.abs(err) < 35 * DEG ? Math.cos(err) : 0;
          desiredSpeed = Math.min(this.patrolSpeed * 1.25, dist / 0.6 + 0.1) * align;
        }
      } else if (playerDist < HOLD_LOOK_DISTANCE) {
        // 도착해서 기다리는 동안은 한 자리에 서서 가까이 온 플레이어 쪽으로 몸을 돌린다
        this._turnToward(Math.atan2(-toPlayer.x, -toPlayer.z), dt);
      }
      ctrl.yaw = this.yaw;
      ctrl.input.set(0, desiredSpeed > 0 ? 1 : 0);
      ctrl.walkSpeed = desiredSpeed;
      ctrl.update(dt);
      this.speed = Math.hypot(ctrl.velocity.x, ctrl.velocity.z);
    } else {
      let desiredSpeed = 0;
      if (this.state === 'dwell') {
        this.dwellLeft -= dt;
        if (this.dwellLeft <= 0) this._advance();
      }
      if (this.state === 'move') {
        const dx = this.target.pos.x - pos.x;
        const dz = this.target.pos.z - pos.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.12) {
          this.state = 'dwell';
          this.dwellLeft = this.target.dwell;
        } else {
          const err = this._turnToward(Math.atan2(-dx, -dz), dt);
          const align = Math.abs(err) < 35 * DEG ? Math.cos(err) : 0;
          desiredSpeed = Math.min(this.patrolSpeed, dist / 0.6 + 0.1) * align;
          const fwdX = -Math.sin(this.yaw), fwdZ = -Math.cos(this.yaw);
          const ahead = (toPlayer.x * fwdX + toPlayer.z * fwdZ) / Math.max(playerDist, 1e-4);
          this.yielding = playerDist < this.radius + 1.0 && ahead > 0.2;
          if (this.yielding) desiredSpeed = 0;
          // 장애물에 걸려 6초 동안 0.2 m도 못 가까워지면 다음 웨이포인트로
          if (dist < this.stuck.best - 0.2) this.stuck = { t: 0, best: dist };
          else if (!this.yielding && (this.stuck.t += dt) > 6) this._advance();
        }
      }
      ctrl.yaw = this.yaw;
      ctrl.input.set(0, desiredSpeed > 0 ? 1 : 0);
      ctrl.walkSpeed = desiredSpeed;
      ctrl.update(dt);
      this.speed = Math.hypot(ctrl.velocity.x, ctrl.velocity.z);
    }

    this.container.position.copy(pos);
    this.container.rotation.y = this.yaw;
    this.legsDistance += this.speed * dt;
    this._walkPose(dt, time);

    // --- 날개/팔: 이동 속도에 비례한 작은 흔들림 ---
    // 물건을 들면 날개를 앞으로 모은다(흔들림 없음)
    this.holdBlend += ((this.holding ? 1 : 0) - this.holdBlend) * (1 - Math.exp(-8 * dt));
    const swing = Math.sin(this.legsDistance * 4) * 0.25 * Math.min(1, this.speed / this.patrolSpeed) * (1 - this.holdBlend);
    for (const a of this.arms) a.o.rotation.x = a.restX + swing * a.sign + HOLD_PITCH * this.holdBlend;

    // --- 머리: 순찰 중엔 2 m 안의 플레이어, 원격조종 중엔 카메라 방향 ---
    let wantYaw = 0, wantPitch = 0;
    this.lookingAtPlayer = false;
    if (this.head && this.mode === 'teleop') {
      wantYaw = THREE.MathUtils.clamp(wrapAngle(this.teleop.camYaw - this.yaw), -HEAD_YAW_LIMIT, HEAD_YAW_LIMIT);
    } else if (this.head && playerDist < (this.holdSpot ? HOLD_LOOK_DISTANCE : LOOK_DISTANCE + this.radius)) {
      const local = this.head.parent.worldToLocal(_p.copy(playerEye));
      const hl = this.head.position;
      const lx = local.x - hl.x, ly = local.y - hl.y - 0.15, lz = local.z - hl.z;
      wantYaw = THREE.MathUtils.clamp(Math.atan2(-lx, -lz), -HEAD_YAW_LIMIT, HEAD_YAW_LIMIT);
      wantPitch = THREE.MathUtils.clamp(Math.atan2(ly, Math.hypot(lx, lz)), this.headPitchMin, this.headPitchMax);
      this.lookingAtPlayer = true;
    }
    const k = 1 - Math.exp(-6 * dt);
    this.headYaw += (wantYaw - this.headYaw) * k;
    this.headPitch += (wantPitch - this.headPitch) * k;
    _e.set(this.headPitch, this.headYaw, 0, 'YXZ');
    this.head?.quaternion.copy(this.headRest).multiply(_q.setFromEuler(_e));
    // 렌더되지 않는 씬(창고)에 있어도 카메라·피드가 최신 변환을 쓰도록
    this.container.updateMatrixWorld(true);

    // --- 얼굴 화면(있을 때): 눈 깜빡임 + 시선 ---
    if (this.faceScreen) {
      const lookX = THREE.MathUtils.clamp(-this.headYaw / HEAD_YAW_LIMIT, -1, 1) * 0.5;
      let dirty = Math.abs(lookX - this.face.lookX) > 0.05;
      if (time > this.face.nextBlink) {
        this.face.blink = !this.face.blink;
        this.face.nextBlink = time + (this.face.blink ? 0.12 : 2.5 + Math.random() * 2.5);
        dirty = true;
      }
      if (dirty) {
        this.face.lookX = lookX;
        this.faceScreen.redraw();
      }
    }
    if (this.eyes.length) this._updateEyes(time);
  }

  _updateEyes(time) {
    const happy = this.expression === 'happy' && this.happyEyes.length > 0;
    let s = 1;
    if (!happy) {
      if (time >= this.blink.next) {
        this.blink.start = time;
        this.blink.next = time + (Math.random() < DOUBLE_BLINK ? BLINK_TIME + 0.12 : BLINK_GAP[0] + Math.random() * BLINK_GAP[1]);
      }
      const t = (time - this.blink.start) / BLINK_TIME;
      if (t >= 0 && t < 1) s = 1 - 0.92 * Math.sin(Math.PI * t);
    }
    for (const o of this.eyes) { o.visible = !happy; o.scale.y = s; }
    for (const o of this.happyEyes) o.visible = happy;
  }

  // 발: 한쪽이 앞으로 나가며 들리면 반대쪽은 뒤로 밀며 바닥을 짚는다. 몸통: 짚는 발 쪽으로 기울고 걸음마다 들썩.
  _walkPose(dt, time) {
    const want = THREE.MathUtils.clamp(this.speed / 0.7, 0, 1);
    this.gaitAmp += (want - this.gaitAmp) * (1 - Math.exp(-6 * dt));
    const a = this.gaitAmp;
    this.gait += (this.speed * dt / STRIDE) * Math.PI * 2;
    if (a < 0.02) this.gait *= Math.exp(-4 * dt); // 멈추면 두 발을 모은다
    for (const f of this.feet) {
      const ph = this.gait + (f.sign > 0 ? 0 : Math.PI);
      f.pivot.position.set(f.rest.x, f.rest.y + Math.max(0, Math.sin(ph)) * STEP_LIFT * a, f.rest.z - Math.cos(ph) * STEP_FWD * a);
      f.pivot.rotation.x = Math.max(0, Math.sin(ph)) * 0.35 * a; // 들 때 발끝이 살짝 들린다
    }
    if (this.waist) {
      const bob = (1 - Math.cos(this.gait * 2)) * 0.5 * 0.045 * a + Math.sin(time * 2.1) * 0.006 * (1 - a);
      this.waist.position.copy(this.waistRest.pos);
      this.waist.position.y += bob;
      _e.set(-0.06 * a, Math.sin(this.gait) * 0.05 * a, Math.sin(this.gait) * 0.07 * a, 'YXZ');
      this.waist.quaternion.copy(this.waistRest.quat).multiply(_q.setFromEuler(_e));
    }
  }

  _advance() {
    this.target = this.waypoints.get(this.target.next) ?? this.target;
    this.state = 'move';
    this.stuck = { t: 0, best: Infinity };
  }

  _turnToward(desiredYaw, dt) {
    const err = wrapAngle(desiredYaw - this.yaw);
    const maxTurn = this.turnRate * dt;
    this.yaw = wrapAngle(this.yaw + THREE.MathUtils.clamp(err, -maxTurn, maxTurn));
    return err;
  }
}

const _v = new THREE.Vector3();
const _p = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
