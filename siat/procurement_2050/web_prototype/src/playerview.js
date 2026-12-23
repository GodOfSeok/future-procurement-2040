import * as THREE from 'three';

// 달이 시점과 앉기
//  - ThirdPersonCam: V로 1인칭 ↔ 3인칭. 3인칭은 어깨 너머(오른쪽 0.35 m) 스프링 암, 벽에 막히면 당겨 온다.
//  - Seats: 회의실 의자(BOOTH_REQUEST_CHAIR_*)와 벤치(BENCH_*)에 Ctrl로 앉는다.
//    의자는 Blender에서 180° 뒤집혀 있었다(등받이가 탁자 쪽). 등받이가 탁자를 보고 있으면 여기서 바로 돌린다
//    (scripts/hall_geometry.py MEETING_CHAIRS도 고쳤으니 다시 내보낸 GLB에는 아무 일도 하지 않는다).

const ARM = 2.7; // 3인칭 카메라 거리
const SHOULDER = 0.38;
const PIVOT_H = 1.55; // 발에서 카메라 피벗(머리 뒤)까지
const MARGIN = 0.22;

export class ThirdPersonCam {
  constructor(world) {
    this.world = world;
    this.dist = ARM;
    this.ray = new THREE.Ray();
  }

  // pivotFeet: 발 위치(앉으면 낮춘 값), yaw/pitch: 플레이어 시선
  update(dt, camera, pivotFeet, yaw, pitch, height = PIVOT_H) {
    const pivot = _a.set(pivotFeet.x, pivotFeet.y + height, pivotFeet.z);
    const cp = Math.cos(pitch);
    const fwd = _f.set(-Math.sin(yaw) * cp, Math.sin(pitch), -Math.cos(yaw) * cp);
    const right = _r.set(Math.cos(yaw), 0, -Math.sin(yaw));
    // 어깨 쪽으로 먼저 옮긴 뒤 뒤로 뺀다(둘 다 벽 검사)
    const shoulder = this._cast(pivot, right, SHOULDER);
    const base = _b.copy(pivot).addScaledVector(right, shoulder);
    const back = _d.copy(fwd).negate();
    const free = this._cast(base, back, ARM);
    if (free < this.dist) this.dist = free;
    else this.dist += (free - this.dist) * (1 - Math.exp(-4 * dt));
    camera.position.copy(base).addScaledVector(back, Math.max(0.3, this.dist));
    camera.rotation.set(pitch, yaw, 0, 'YXZ');
    camera.updateMatrixWorld();
  }

  _cast(origin, dir, len) {
    this.ray.origin.copy(origin);
    this.ray.direction.copy(dir);
    const hit = this.world.bvh.raycastFirst(this.ray, THREE.DoubleSide, 0, len + MARGIN);
    return hit ? Math.max(0, hit.distance - MARGIN) : len;
  }
}

export class Seats {
  constructor(hall) {
    this.list = [];
    const tableC = hall.getObjectByName('BOOTH_REQUEST_MEETING_TABLE');
    const tc = tableC ? new THREE.Box3().setFromObject(tableC).getCenter(new THREE.Vector3()) : null;
    for (const chair of findMeshes(hall, /^BOOTH_REQUEST_CHAIR_\d+$/)) {
      const c = chair.getWorldPosition(new THREE.Vector3());
      let back = backrestDir(chair, c);
      if (tc && back.x * (tc.x - c.x) + back.z * (tc.z - c.z) > 0) {
        chair.rotation.y += Math.PI; // 등받이가 탁자를 향함 → 뒤집기
        chair.updateMatrixWorld(true);
        back = backrestDir(chair, c);
      }
      const fwd = back.clone().negate();
      this.list.push(this._seat(chair.name, c, fwd, 0.49));
    }
    // 벤치: 길이 방향으로 두 자리, 앉는 방향은 다가온 쪽
    for (const bench of findMeshes(hall, /^BENCH_/)) {
      const b = new THREE.Box3().setFromObject(bench);
      const c = b.getCenter(new THREE.Vector3());
      const alongX = b.max.x - b.min.x > b.max.z - b.min.z;
      const half = (alongX ? b.max.x - b.min.x : b.max.z - b.min.z) / 4;
      for (const s of [-1, 1]) {
        const p = c.clone().add(alongX ? new THREE.Vector3(s * half, 0, 0) : new THREE.Vector3(0, 0, s * half));
        p.y = 0;
        this.list.push({ ...this._seat(`${bench.name}_${s > 0 ? 'B' : 'A'}`, p, null, b.max.y), bench: true, alongX });
      }
    }
  }

  _seat(name, pos, fwd, height) {
    const p = new THREE.Vector3(pos.x, 0, pos.z);
    return { name, pos: p, fwd, height, yaw: fwd ? Math.atan2(-fwd.x, -fwd.z) : 0 };
  }

  // feet에서 maxD 안의 가장 가까운 자리. 벤치는 플레이어가 있는 쪽을 보고 앉는다.
  nearest(feet, maxD = 1.4) {
    let best = null, bd = maxD;
    for (const s of this.list) {
      const d = Math.hypot(s.pos.x - feet.x, s.pos.z - feet.z);
      if (d < bd) { bd = d; best = s; }
    }
    if (!best) return null;
    let fwd = best.fwd;
    if (!fwd) {
      const side = best.alongX ? Math.sign(feet.z - best.pos.z) || 1 : Math.sign(feet.x - best.pos.x) || 1;
      fwd = best.alongX ? new THREE.Vector3(0, 0, side) : new THREE.Vector3(side, 0, 0);
    }
    return {
      ...best,
      fwd,
      yaw: Math.atan2(-fwd.x, -fwd.z),
      standPos: best.pos.clone().addScaledVector(fwd, 0.7), // 일어나면 의자 앞으로
    };
  }
}

function findMeshes(root, re) {
  const out = [];
  root.traverse((o) => { if (re.test(o.name) && !re.test(o.parent?.name ?? '')) out.push(o); });
  return out;
}

// 의자 높은 부분(등받이) 정점 평균이 의자 중심에서 어느 쪽인지(수평 단위 벡터)
function backrestDir(chair, center) {
  const sum = new THREE.Vector3();
  let n = 0;
  chair.traverse((m) => {
    if (!m.isMesh) return;
    const pos = m.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      _v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
      if (_v.y > 0.7) { sum.add(_v); n++; }
    }
  });
  if (!n) return new THREE.Vector3(0, 0, 1);
  sum.divideScalar(n).sub(center);
  sum.y = 0;
  return sum.normalize();
}

const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _d = new THREE.Vector3();
const _f = new THREE.Vector3();
const _r = new THREE.Vector3();
const _v = new THREE.Vector3();
