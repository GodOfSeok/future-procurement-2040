import * as THREE from 'three';

// 의자 앉기 · 일어나기 (C 키)
//  - 앉을 수 있는 곳: 협상실 의자 · 벤치(playerview.js Seats), 라운지 의자 · 소파(userData.seat 표시가 붙은 물체),
//    안내판 앞 곡선 관람 소파(VIEWING_CURVED_SOFA, 모양에서 자리를 계산).
//  - 앉아 있는 동안은 몸을 자리에 고정한다(가구 부딪힘 원통 안이라도 밀려나지 않게).
//  - 일어날 때는 주변을 돌며 "벽 · 구조물 · 가구 · 로봇에 안 끼고, 자리에서 벽을 뚫지 않고 갈 수 있는" 곳을 고른다.
//    앞쪽을 먼저, 그다음 옆 · 뒤 순서. 모두 막혀 있으면 앉기 전에 서 있던 곳으로 돌아간다.

const SIT_RANGE = 1.3; // 이 거리 안의 자리에 앉을 수 있다
const CLEAR = 0.04; // 일어설 자리 여유(몸 반경에 더함)

export class Sitting {
  constructor({ seats, player, world, hallScene }) {
    this.player = player;
    this.world = world;
    this.list = [...(seats?.list ?? [])];
    this._addMarked(hallScene);
    this._addViewingSofa(hallScene);
    this.seated = null;
    this.near = null;
    this.hint = document.createElement('div');
    this.hint.id = 'sit-hint';
    document.body.appendChild(this.hint);
    this.ray = new THREE.Ray();
  }

  // userData.seat가 붙은 물체: 물체 위치가 엉덩이 자리, 로컬 −z가 앉아서 보는 방향
  _addMarked(root) {
    root.updateMatrixWorld(true);
    root.traverse((o) => {
      if (!o.userData?.seat) return;
      const p = o.getWorldPosition(new THREE.Vector3());
      const fwd = new THREE.Vector3(0, 0, -1).transformDirection(o.matrixWorld);
      fwd.y = 0;
      this.list.push(seat(o.name || 'SEAT', p, fwd.normalize()));
    });
  }

  // 곡선 관람 소파: 둥근 띠(반지름 약 4 m) 위에 5자리, 모두 안쪽(안내판 쪽)을 본다
  _addViewingSofa(root) {
    const sofa = root.getObjectByName('VIEWING_CURVED_SOFA');
    if (!sofa) return;
    const arc = 0.68, centerZ = -3, r = 3.98;
    for (let i = 0; i < 5; i++) {
      const a = -arc * 0.8 + (2 * arc * 0.8 * i) / 4;
      const p = sofa.localToWorld(new THREE.Vector3(r * Math.sin(a), 0, centerZ + r * Math.cos(a)));
      const c = sofa.localToWorld(new THREE.Vector3(0, 0, centerZ));
      const fwd = c.sub(p).setY(0).normalize();
      this.list.push(seat(`VIEWING_SOFA_${i}`, p, fwd));
    }
  }

  nearest(feet) {
    let best = null, bd = Infinity;
    for (const s of this.list) {
      const d = Math.hypot(s.pos.x - feet.x, s.pos.z - feet.z);
      const range = s.name.startsWith('CAFE_SEAT_') ? 1.8 : SIT_RANGE;
      if (d < range && d < bd) { bd = d; best = s; }
    }
    if (!best || best.fwd) return best;
    // 벤치는 다가온 쪽을 보고 앉는다
    const side = best.alongX ? Math.sign(feet.z - best.pos.z) || 1 : Math.sign(feet.x - best.pos.x) || 1;
    const fwd = best.alongX ? new THREE.Vector3(0, 0, side) : new THREE.Vector3(side, 0, 0);
    return { ...best, fwd };
  }

  toggle() { return this.seated ? this.stand() : this.sit(); }

  sit() {
    const s = this.nearest(this.player.feet);
    if (!s) return false;
    const p = this.player;
    this.seated = { ...s, from: p.feet.clone() };
    p.velocity.set(0, 0, 0);
    p.feet.set(s.pos.x, 0, s.pos.z);
    p.yaw = Math.atan2(-s.fwd.x, -s.fwd.z);
    p.pitch = -0.08;
    return true;
  }

  stand() {
    const s = this.seated;
    if (!s) return;
    const spot = this.standSpot(s) ?? s.from;
    this.player.feet.set(spot.x, 0.02, spot.z);
    this.player.velocity.set(0, 0, 0);
    this.seated = null;
  }

  // 일어설 자리 찾기: 앞 → 앞 대각 → 옆 → 뒤, 가까운 거리부터
  standSpot(s) {
    const f = s.fwd, side = new THREE.Vector3(-f.z, 0, f.x);
    const dirs = [[1, 0], [1, 0.6], [1, -0.6], [0, 1], [0, -1], [-1, 0.6], [-1, -0.6], [-1, 0]];
    for (const d of [0.7, 0.95, 1.25, 1.6, 2.0]) {
      for (const [a, b] of dirs) {
        const dir = f.clone().multiplyScalar(a).addScaledVector(side, b).normalize();
        const p = s.pos.clone().addScaledVector(dir, d);
        p.y = 0;
        if (this._free(p) && this._reachable(s.pos, p)) return p;
      }
    }
    return null;
  }

  // 몸(캡슐)이 벽 · 구조물에도, 가구 · 로봇 원통에도 닿지 않는가
  _free(p) {
    const pl = this.player, r = pl.radius + CLEAR;
    const seg = new THREE.Line3(new THREE.Vector3(p.x, pl.radius + 0.05, p.z), new THREE.Vector3(p.x, pl.height - pl.radius, p.z));
    if (this.world.minDistanceToSegment(seg, r + 0.1) <= r) return false;
    for (const dyn of this.world.dynamic) {
      if (dyn.owner === 'player' || dyn.enabled === false) continue;
      const q = dyn.getPosition();
      if (Math.hypot(q.x - p.x, q.z - p.z) < dyn.radius + r) return false;
    }
    return true;
  }

  // 자리에서 일어설 곳까지 가슴 높이로 벽이 가로막지 않는가(벽 너머로 일어나지 않게).
  // 의자 자체의 충돌 상자(등받이 높이까지)에 걸리지 않게 그보다 높은 1.3 m에서 본다
  _reachable(from, to) {
    const o = new THREE.Vector3(from.x, 1.3, from.z);
    const dir = new THREE.Vector3(to.x - from.x, 0, to.z - from.z);
    const len = dir.length();
    this.ray.origin.copy(o);
    this.ray.direction.copy(dir.normalize());
    const hit = this.world.bvh.raycastFirst(this.ray, THREE.DoubleSide, 0, len + this.player.radius);
    return !hit;
  }

  // 매 프레임: 앉아 있으면 자리에 고정, 아니면 가까운 자리 안내
  update(blocked) {
    const p = this.player;
    if (this.seated) {
      p.velocity.set(0, 0, 0);
      p.feet.set(this.seated.pos.x, 0, this.seated.pos.z);
    }
    this.near = !this.seated && !blocked ? this.nearest(p.feet) : null;
    // 앉아 있을 때는 안내를 띄우지 않는다(WASD로 움직이면 저절로 일어난다)
    const html = blocked || this.seated ? '' : this.near ? '<kbd>C</kbd> 앉기' : '';
    if (this.hint.innerHTML !== html) this.hint.innerHTML = html;
    this.hint.classList.toggle('show', !!html);
  }
}

function seat(name, pos, fwd) {
  return { name, pos: new THREE.Vector3(pos.x, 0, pos.z), fwd };
}
