import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MeshBVH } from 'three-mesh-bvh';

// 충돌 GLB(COL_* / TRG_*)를 정적 월드로 등록하고, 수직 캡슐 캐릭터를 움직인다.
// COL_*: userData.collider = "box" | "convex", kind = "static" → 보이지 않는 정적 바디.
// TRG_*: kind = "trigger" → 충돌 없이 포함 여부만 검사(OBB).

const GRAVITY = -9.81 * 1.6;
const SUBSTEPS = 5;
const MANTLE = 0.35; // 공중에서 발보다 이만큼 높은 턱까지는 붙잡고 올라선다
const LAND_EPS = 0.1; // 원통 윗면보다 이만큼 아래까지는 "위에 있다"로 본다(한 substep에 떨어지는 거리보다 크게)
const _down = new THREE.Vector3(0, -1, 0);

export class StaticWorld {
  constructor(colliderScene) {
    this.colliders = []; // { name, shape, halfExtents, object }
    this.triggers = []; // { name, data, invMatrix, box }
    // { owner, getPosition(), radius, top? } — 플레이어·로봇처럼 움직이는 원통, 가구 부딪힘 원통.
    // top(바닥 기준 윗면 높이, m)이 있으면 그보다 높이 뛰어 올라 넘거나 위에 설 수 있다. 없으면 끝없이 높다.
    this.dynamic = [];

    colliderScene.updateMatrixWorld(true);
    const geoms = [];
    colliderScene.traverse((o) => {
      if (!o.isMesh) return;
      const ud = o.userData;
      o.visible = false;
      o.geometry.computeBoundingBox();
      const box = o.geometry.boundingBox.clone();
      if (ud.kind === 'trigger') {
        this.triggers.push({
          name: o.name,
          data: ud,
          box,
          matrix: o.matrixWorld.clone(),
          invMatrix: o.matrixWorld.clone().invert(),
          center: box.getCenter(new THREE.Vector3()).applyMatrix4(o.matrixWorld),
        });
        return;
      }
      if (ud.kind !== 'static') return;
      const halfExtents = box.getSize(new THREE.Vector3()).multiplyScalar(0.5);
      this.colliders.push({ name: o.name, shape: ud.collider || 'box', halfExtents, object: o });
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', o.geometry.attributes.position.clone());
      const index = o.geometry.index
        ? o.geometry.index.clone()
        : new THREE.BufferAttribute(Uint32Array.from({ length: g.attributes.position.count }, (_, i) => i), 1);
      g.setIndex(index);
      g.applyMatrix4(o.matrixWorld);
      geoms.push(g);
    });

    this.geometry = mergeGeometries(geoms, false);
    this.bvh = new MeshBVH(this.geometry);
    this.geometry.boundsTree = this.bvh;
  }

  // 점이 들어 있는 트리거(없으면 null)
  triggerAt(point) {
    const p = new THREE.Vector3();
    for (const t of this.triggers) {
      p.copy(point).applyMatrix4(t.invMatrix);
      if (t.box.containsPoint(p)) return t;
    }
    return null;
  }

  // 세그먼트(캡슐 축)와 정적 삼각형의 최소 거리 — 클리핑 검증용
  minDistanceToSegment(segment, maxDist) {
    let best = Infinity;
    const box = new THREE.Box3().setFromPoints([segment.start, segment.end]).expandByScalar(maxDist);
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    this.bvh.shapecast({
      intersectsBounds: (bb) => bb.intersectsBox(box),
      intersectsTriangle: (tri) => {
        const d = tri.closestPointToSegment(segment, a, b);
        if (d < best) best = d;
      },
    });
    return best;
  }
}

export class CapsuleController {
  constructor(world, { radius = 0.35, height = 1.8, eye = 1.65, owner = null } = {}) {
    this.world = world;
    this.owner = owner; // world.dynamic 중 자기 자신은 건너뛴다
    this.radius = radius;
    this.height = height;
    this.eye = eye;
    this.feet = new THREE.Vector3();
    this.velocity = new THREE.Vector3();
    this.onGround = false;
    this.yaw = 0;
    this.pitch = 0;
    this.input = new THREE.Vector2(); // x: 좌우, y: 전후(+ = 앞)
    this.sprint = false;
    this.fast = false; // Shift: 걷는 속도를 더 빠르게(1.55배)
    this.walkSpeed = 2.6;
    this.sprintSpeed = 4.8;
    this.spawn = { pos: new THREE.Vector3(), yaw: 0 };

    this._seg = new THREE.Line3();
    this._box = new THREE.Box3();
    this._tri = new THREE.Vector3();
    this._cap = new THREE.Vector3();
    this._delta = new THREE.Vector3();
    this._wish = new THREE.Vector3(); // 입력이 가리키는 수평 방향(턱 잡기용)
    this._ray = new THREE.Ray();
    this._probe = new THREE.Line3();
  }

  setSpawn(pos, yaw) {
    this.spawn.pos.copy(pos);
    this.spawn.yaw = yaw;
    this.respawn();
  }

  respawn() {
    this.feet.copy(this.spawn.pos);
    this.velocity.set(0, 0, 0);
    this.yaw = this.spawn.yaw;
    this.pitch = 0;
  }

  segmentAt(feet, out = this._seg) {
    out.start.set(feet.x, feet.y + this.radius, feet.z);
    out.end.set(feet.x, feet.y + this.height - this.radius, feet.z);
    return out;
  }

  // 땅에 서 있을 때만 위로 뛴다(Space). 높이 ≈ v² / 2g = 1.07 m, 턱 잡기(MANTLE)까지 치면 약 1.4 m 높이에 올라선다
  jump(speed = 5.8) {
    if (!this.onGround) return false;
    this.velocity.y = speed;
    this.onGround = false;
    return true;
  }

  eyePosition(out) {
    return out.set(this.feet.x, this.feet.y + this.eye, this.feet.z);
  }

  update(dt) {
    dt = Math.min(dt, 0.05);
    const speed = (this.sprint ? this.sprintSpeed : this.walkSpeed) * (this.fast ? 1.55 : 1);
    const len = this.input.length();
    const ix = len > 1 ? this.input.x / len : this.input.x;
    const iy = len > 1 ? this.input.y / len : this.input.y;
    // three.js 기본 forward = −Z. yaw는 Y축 회전.
    const sin = Math.sin(this.yaw);
    const cos = Math.cos(this.yaw);
    const fx = -sin, fz = -cos; // forward
    const rx = cos, rz = -sin; // right
    const targetX = (fx * iy + rx * ix) * speed;
    const targetZ = (fz * iy + rz * ix) * speed;
    const k = 1 - Math.exp(-12 * dt);
    this.velocity.x += (targetX - this.velocity.x) * k;
    this.velocity.z += (targetZ - this.velocity.z) * k;

    const h = dt / SUBSTEPS;
    for (let i = 0; i < SUBSTEPS; i++) this._step(h);
    if (!this.onGround && (ix || iy) && this.velocity.y < 2) {
      this._wish.set(targetX, 0, targetZ).normalize();
      this._mantle();
    }

    if (this.feet.y < -5) this.respawn();
  }

  // 공중에서 앞으로 가려는데 앞쪽 바로 위에 올라설 면(가구 윗면 · 상자 위)이 있으면 그 높이로 올려 준다.
  // 몸 반경만큼 앞을 위에서 아래로 쏘아 윗면을 찾고, 그 높이에 몸이 끼지 않을 때만 올린다.
  _mantle() {
    const f = this.feet, w = this._wish, r = this.radius;
    let top = -Infinity;
    const px = f.x + w.x * (r + 0.12), pz = f.z + w.z * (r + 0.12);
    this._ray.origin.set(px, f.y + MANTLE + 0.02, pz);
    this._ray.direction.copy(_down);
    const hit = this.world.bvh.raycastFirst(this._ray, THREE.DoubleSide, 0, MANTLE + 0.02);
    if (hit && hit.face.normal.y > 0.7) top = hit.point.y;
    for (const dyn of this.world.dynamic) {
      if (dyn.top === undefined || dyn.owner === this.owner || dyn.enabled === false) continue;
      if (dyn.top <= f.y || dyn.top > f.y + MANTLE || dyn.top < top) continue;
      const c = dyn.getPosition();
      if (Math.hypot(px - c.x, pz - c.z) < dyn.radius) top = dyn.top;
    }
    if (top <= f.y) return;
    // 올라선 자리에서 몸(머리까지)이 벽 · 천장에 끼지 않는가
    const seg = this.segmentAt(this._cap.set(f.x, top + 0.02, f.z), this._probe);
    if (this.world.minDistanceToSegment(seg, r) < r - 0.02) return;
    f.y = top + 0.02;
    this.velocity.y = Math.max(this.velocity.y, 0);
  }

  _step(dt) {
    if (this.onGround) this.velocity.y = Math.max(this.velocity.y, -1);
    this.velocity.y += GRAVITY * dt;
    this.feet.addScaledVector(this.velocity, dt);

    const seg = this.segmentAt(this.feet);
    const r = this.radius;
    this._box.makeEmpty().expandByPoint(seg.start).expandByPoint(seg.end).expandByScalar(r);

    this.world.bvh.shapecast({
      intersectsBounds: (box) => box.intersectsBox(this._box),
      intersectsTriangle: (tri) => {
        const d = tri.closestPointToSegment(seg, this._tri, this._cap);
        if (d < r) {
          const depth = r - d;
          const dir = this._cap.sub(this._tri).normalize();
          seg.start.addScaledVector(dir, depth);
          seg.end.addScaledVector(dir, depth);
        }
      },
    });

    // 움직이는 원통(다른 캐릭터 · 가구): 수평으로만 밀어낸다.
    // 윗면(top)이 있는 원통은 발이 윗면 근처 위에 있으면 밀지 않고, 가운데 쪽이면 윗면에 세운다.
    for (const dyn of this.world.dynamic) {
      if (dyn.owner === this.owner || dyn.enabled === false) continue;
      const c = dyn.getPosition();
      const dx = seg.start.x - c.x;
      const dz = seg.start.z - c.z;
      const minD = r + dyn.radius;
      const d2 = dx * dx + dz * dz;
      if (dyn.top !== undefined && d2 < minD * minD) {
        const feetY = seg.start.y - r;
        if (feetY >= dyn.top - LAND_EPS) {
          const support = dyn.radius + r * 0.6;
          if (feetY < dyn.top && this.velocity.y <= 0 && d2 < support * support) {
            seg.start.y += dyn.top - feetY;
            seg.end.y += dyn.top - feetY;
          }
          continue;
        }
      }
      if (d2 < minD * minD && d2 > 1e-8) {
        const d = Math.sqrt(d2);
        const push = (minD - d) / d;
        seg.start.x += dx * push; seg.end.x += dx * push;
        seg.start.z += dz * push; seg.end.z += dz * push;
      }
    }

    const newFeet = this._cap.set(seg.start.x, seg.start.y - r, seg.start.z);
    const delta = this._delta.subVectors(newFeet, this.feet);
    this.onGround = delta.y > Math.abs(dt * this.velocity.y * 0.25);
    this.feet.copy(newFeet);

    if (this.onGround) {
      this.velocity.y = 0;
    } else if (delta.lengthSq() > 1e-12) {
      delta.normalize();
      this.velocity.addScaledVector(delta, -delta.dot(this.velocity));
    }
  }
}
