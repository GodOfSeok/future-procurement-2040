import * as THREE from 'three';
import { BOOTH_TITLE } from './interaction.js';

// 업무 네비게이션: 오늘 할 업무를 순서대로 안내한다.
//  - 화면 위쪽 카드: 다음 업무 이름 + 방향 화살표 + 남은 거리
//  - 바닥 길안내: 걸어갈 수 있는 길(격자 A*)을 따라 화살표 점선(➤ ➤ ➤)이 목적지 쪽으로 흘러가고, 도착점에 링
// 업무가 끝났는지는 done() 함수로 판단하고, 끝나면 다음 업무로 넘어간다. N 키로 숨기기/보이기.

const TASKS = [
  { booth: 'AI_REVIEW', task: '업무 알림함 · 오늘 생긴 일 8건 중 골라 해결' },
  { booth: 'REQUEST', task: '퀘스트 2 · 화상회의 구매 조건 정리' },
  { booth: 'SUPPLY', task: '퀘스트 3 · VR로 창고 나르미 출고' },
];
const ARRIVE_M = 2.2; // 이 거리 안이면 "도착"으로 보고 바닥 화살표를 숨긴다
const CELL = 0.5; // 길찾기 격자 한 칸(m)
const BOUNDS = { x0: -16.5, x1: 16.5, z0: -16.5, z1: 19.5 }; // 본관 + 입구 홀(three 좌표)
const CLEAR = 0.45; // 벽·물체에서 이만큼은 떨어진 칸만 걸을 수 있다고 본다
const DASH = 0.75; // 화살표 간격(m)
const MAX_ARROWS = 90;

export class Navigator {
  // done: { AI_REVIEW: () => bool, ... } 업무 완료 판정, world: 충돌 정보(길찾기용)
  constructor({ hall, scene, world, done }) {
    this.done = done;
    this.visible = true;
    this.finishedAt = null;
    this.path = null;
    this.pathKey = '';
    this.flow = 0;
    this.tasks = TASKS.map((t) => {
      const stand = hall.getObjectByName(`ANCHOR_STAND_${t.booth}`);
      return stand ? { ...t, pos: stand.getWorldPosition(new THREE.Vector3()) } : null;
    }).filter(Boolean);
    this.buildGrid(world);

    this.el = document.createElement('div');
    this.el.id = 'nav';
    this.el.innerHTML = '<div class="nav-arrow">▲</div><div class="nav-text"><small></small><b></b><span></span></div><div class="nav-dist"></div>';
    document.body.appendChild(this.el);
    this.arrow = this.el.querySelector('.nav-arrow');
    this.step = this.el.querySelector('small');
    this.title = this.el.querySelector('b');
    this.desc = this.el.querySelector('span');
    this.dist = this.el.querySelector('.nav-dist');

    // 바닥 화살표(인스턴스로 한 번에 그림) + 도착점 링. 조명 영향 없이 은은하게 빛난다
    const glow = { color: 0x38e1ff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
    const chevron = new THREE.Shape();
    chevron.moveTo(-0.16, -0.14); chevron.lineTo(0, 0.02); chevron.lineTo(0.16, -0.14);
    chevron.lineTo(0.16, -0.02); chevron.lineTo(0, 0.14); chevron.lineTo(-0.16, -0.02); chevron.closePath();
    const geo = new THREE.ShapeGeometry(chevron);
    geo.rotateX(-Math.PI / 2); // 바닥에 눕힘: 화살표 끝이 -Z(앞)를 향한다
    // 밝은 바닥에서 하얗게 날아가지 않도록 화살표는 더하기 혼합 대신 진한 하늘색으로 칠한다
    this.arrows = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: 0x00a8d8, transparent: true, opacity: 0.9, depthWrite: false }), MAX_ARROWS);
    this.arrows.frustumCulled = false;
    this.arrows.count = 0;
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.6, 40), new THREE.MeshBasicMaterial({ ...glow, opacity: 0.7 }));
    this.ring.rotation.x = -Math.PI / 2;
    this.guide = new THREE.Group();
    this.guide.name = 'NAV_GUIDE';
    this.guide.add(this.arrows, this.ring);
    scene.add(this.guide);
  }

  // 업무 결과 화면의 "이어서 ○○로": 순서와 상관없이 그 부스로 길을 안내한다(도착해서 시작하면 원래 안내로 돌아감)
  goTo(booth, task) {
    const base = this.tasks.find((t) => t.booth === booth);
    if (!base) return false;
    this.override = { ...base, task: task ?? base.task };
    this.visible = true;
    return true;
  }

  // 엔딩 안내: 업무 부스가 아니라 정해진 자리(퇴근 엘리베이터 앞 원)로 길을 안내한다
  guideTo(booth, pos, task) { this.override = { booth, pos: pos.clone(), task, ending: true }; this.visible = true; }
  clearGuide() { if (this.override?.ending) this.override = null; }

  current() { return this.override ?? this.tasks.find((t) => !this.done[t.booth]?.()) ?? null; }

  toggle() { this.visible = !this.visible; }

  // feet: 플레이어 발 위치, yaw: 플레이어 시선(라디안), hidden: 패널·원격조종 중이면 true
  update(dt, feet, yaw, hidden, elapsed) {
    // 이어서 가는 부스에 도착해 시작했으면(창 · 원격조종이 열림) 안내를 원래대로
    if (this.override && !this.override.ending && hidden && Math.hypot(this.override.pos.x - feet.x, this.override.pos.z - feet.z) < ARRIVE_M + 1.5) this.override = null;
    const t = this.current();
    const index = t ? this.tasks.indexOf(t) : this.tasks.length;
    if (!t && this.finishedAt === null) this.finishedAt = elapsed;
    // 모든 업무 완료 후 5초 동안만 축하 문구를 보여 준다
    const show = this.visible && !hidden && (t || elapsed - this.finishedAt < 5);
    this.el.classList.toggle('hidden', !show);
    this.guide.visible = false;
    if (!show) return;

    if (!t) {
      this.el.classList.add('done');
      this.arrow.textContent = '✔';
      this.arrow.style.transform = '';
      this.step.textContent = `오늘 업무 ${this.tasks.length}/${this.tasks.length}`;
      this.title.textContent = '오늘 업무 완료!';
      this.desc.textContent = '수고했어요. 나르미에게 들러 보세요.';
      this.dist.textContent = '';
      return;
    }
    this.el.classList.remove('done');
    const dx = t.pos.x - feet.x, dz = t.pos.z - feet.z;
    const d = Math.hypot(dx, dz);
    const arrived = d < ARRIVE_M;
    // 위쪽 카드 화살표는 바닥 길의 다음 꺾임점을 가리킨다(벽 너머 직선 방향이 아니라 실제로 갈 방향)
    const next = !arrived && this.path ? this.nextPoint(feet) : t.pos;
    const want = Math.atan2(-(next.x - feet.x), -(next.z - feet.z));
    // 플레이어 정면은 (-sin yaw, -cos yaw). 왼쪽으로 돌아야 하면 rel > 0 → 화살표를 왼쪽(반시계)으로 돌린다
    const rel = Math.atan2(Math.sin(want - yaw), Math.cos(want - yaw));
    this.arrow.textContent = arrived ? '●' : '▲';
    this.arrow.style.transform = arrived ? '' : `rotate(${-rel}rad)`;
    this.step.textContent = this.override?.ending ? '퇴근 시간!' : this.override ? '이어서 하는 업무' : `다음 업무 ${index + 1}/${this.tasks.length}`;
    this.title.textContent = t.ending ? '퇴근 엘리베이터' : BOOTH_TITLE[t.booth] ?? t.booth;
    this.desc.textContent = t.ending ? t.task : arrived ? `도착! 반짝이는 장치를 눌러 시작 — ${t.task}` : t.task;
    this.dist.textContent = arrived ? '' : `${Math.round(this.pathLength(feet) || d)} m`;

    this.guide.visible = !arrived;
    if (!arrived) this.drawPath(dt, feet, t.pos, elapsed);
  }

  nextPoint(feet) {
    for (let i = 1; i < this.path.length; i++) {
      const p = this.path[i];
      if (Math.hypot(p.x - feet.x, p.z - feet.z) > 0.6) return p;
    }
    return this.path[this.path.length - 1];
  }

  pathLength(feet) {
    if (!this.path) return 0;
    let L = Math.hypot(this.path[0].x - feet.x, this.path[0].z - feet.z);
    for (let i = 0; i < this.path.length - 1; i++) L += this.path[i].distanceTo(this.path[i + 1]);
    return L;
  }

  // ---- 길찾기 ----
  // 처음 한 번, 격자 칸마다 캡슐이 들어갈 수 있는지(벽·물체와 CLEAR 이상 떨어졌는지) 미리 계산
  buildGrid(world) {
    this.nx = Math.round((BOUNDS.x1 - BOUNDS.x0) / CELL);
    this.nz = Math.round((BOUNDS.z1 - BOUNDS.z0) / CELL);
    this.free = new Uint8Array(this.nx * this.nz);
    const seg = new THREE.Line3(new THREE.Vector3(), new THREE.Vector3());
    for (let iz = 0; iz < this.nz; iz++) {
      for (let ix = 0; ix < this.nx; ix++) {
        const x = BOUNDS.x0 + (ix + 0.5) * CELL, z = BOUNDS.z0 + (iz + 0.5) * CELL;
        seg.start.set(x, 0.5, z); seg.end.set(x, 1.5, z); // 바닥은 피해서 허리~머리 높이만 검사
        this.free[iz * this.nx + ix] = world.minDistanceToSegment(seg, CLEAR) > CLEAR ? 1 : 0;
      }
    }
  }

  cellOf(p) {
    const ix = THREE.MathUtils.clamp(Math.floor((p.x - BOUNDS.x0) / CELL), 0, this.nx - 1);
    const iz = THREE.MathUtils.clamp(Math.floor((p.z - BOUNDS.z0) / CELL), 0, this.nz - 1);
    return iz * this.nx + ix;
  }

  centerOf(c) {
    return new THREE.Vector3(BOUNDS.x0 + ((c % this.nx) + 0.5) * CELL, 0, BOUNDS.z0 + (Math.floor(c / this.nx) + 0.5) * CELL);
  }

  // 막힌 칸이면 가장 가까운 빈 칸으로 옮긴다(부스 안 조작 위치가 책상에 가까운 경우 등)
  nearestFree(c) {
    if (this.free[c]) return c;
    const cx = c % this.nx, cz = Math.floor(c / this.nx);
    for (let r = 1; r < 8; r++) {
      for (let dz = -r; dz <= r; dz++) {
        for (let dx = -r; dx <= r; dx++) {
          const x = cx + dx, z = cz + dz;
          if (x >= 0 && z >= 0 && x < this.nx && z < this.nz && this.free[z * this.nx + x]) return z * this.nx + x;
        }
      }
    }
    return c;
  }

  // A* (8방향). 결과: 칸 번호 배열, 길이 없으면 null
  findPath(from, to) {
    const n = this.nx * this.nz, nx = this.nx;
    const g = new Float32Array(n).fill(Infinity), f = new Float32Array(n).fill(Infinity);
    const came = new Int32Array(n).fill(-1), closed = new Uint8Array(n);
    const tx = to % nx, tz = Math.floor(to / nx);
    const h = (c) => Math.hypot((c % nx) - tx, Math.floor(c / nx) - tz);
    const open = [from];
    g[from] = 0; f[from] = h(from);
    while (open.length) {
      let bi = 0;
      for (let i = 1; i < open.length; i++) if (f[open[i]] < f[open[bi]]) bi = i;
      const c = open[bi];
      open[bi] = open[open.length - 1]; open.pop();
      if (c === to) break;
      if (closed[c]) continue;
      closed[c] = 1;
      const cx = c % nx, cz = Math.floor(c / nx);
      for (let dz = -1; dz <= 1; dz++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dz) continue;
          const x = cx + dx, z = cz + dz;
          if (x < 0 || z < 0 || x >= nx || z >= this.nz) continue;
          const nc = z * nx + x;
          if (!this.free[nc] || closed[nc]) continue;
          if (dx && dz && (!this.free[cz * nx + x] || !this.free[z * nx + cx])) continue; // 모서리 끼기 방지
          const ng = g[c] + (dx && dz ? Math.SQRT2 : 1);
          if (ng < g[nc]) { g[nc] = ng; f[nc] = ng + h(nc); came[nc] = c; open.push(nc); }
        }
      }
    }
    if (from !== to && came[to] === -1) return null;
    const out = [];
    for (let c = to; c !== -1; c = came[c]) out.push(c);
    return out.reverse();
  }

  // 칸 경로 → 직선으로 이어도 막히지 않는 점만 남겨 부드럽게(줄 당기기)
  smooth(cells, start, goal) {
    const pts = cells.map((c) => this.centerOf(c));
    pts[0] = new THREE.Vector3(start.x, 0, start.z);
    pts[pts.length - 1] = new THREE.Vector3(goal.x, 0, goal.z);
    const out = [pts[0]];
    let i = 0;
    while (i < pts.length - 1) {
      let j = pts.length - 1;
      while (j > i + 1 && !this.lineFree(pts[i], pts[j])) j--;
      out.push(pts[j]);
      i = j;
    }
    return out;
  }

  lineFree(a, b) {
    const steps = Math.ceil(a.distanceTo(b) / (CELL * 0.5));
    for (let k = 1; k < steps; k++) {
      const t = k / steps;
      const c = this.cellOf({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t });
      if (!this.free[c]) return false;
    }
    return true;
  }

  drawPath(dt, feet, goal, elapsed) {
    const from = this.nearestFree(this.cellOf(feet)), to = this.nearestFree(this.cellOf(goal));
    const key = `${from}-${to}`;
    if (key !== this.pathKey) { // 플레이어가 다른 칸으로 옮겼을 때만 다시 계산
      this.pathKey = key;
      const cells = this.findPath(from, to);
      this.path = cells && cells.length > 1
        ? this.smooth(cells, feet, goal)
        : [new THREE.Vector3(feet.x, 0, feet.z), new THREE.Vector3(goal.x, 0, goal.z)];
    }
    // 화살표가 목적지 쪽으로 흘러가게 시작 위치를 조금씩 민다
    this.flow = (this.flow + dt * 1.2) % DASH;
    let count = 0;
    let along = 0.9 + this.flow; // 길 시작점부터 잰 거리. 발밑 0.9 m는 비워 둔다
    let base = 0; // 지금 선분이 시작하는 누적 거리
    for (let i = 0; i < this.path.length - 1 && count < MAX_ARROWS; i++) {
      const a = this.path[i], b = this.path[i + 1];
      const len = a.distanceTo(b);
      _q.setFromAxisAngle(_up, Math.atan2(-(b.x - a.x), -(b.z - a.z)));
      while (along < base + len && count < MAX_ARROWS) {
        _p.lerpVectors(a, b, (along - base) / len);
        _p.y = feet.y + 0.025;
        if (Math.hypot(_p.x - goal.x, _p.z - goal.z) < 0.7) break; // 도착 링과 겹치지 않게
        const s = 0.9 + 0.2 * Math.sin(elapsed * 4 - count * 0.6); // 물결치듯 살짝 커졌다 작아짐
        _m.compose(_p, _q, _s.set(s, 1, s));
        this.arrows.setMatrixAt(count++, _m);
        along += DASH;
      }
      base += len;
    }
    this.arrows.count = count;
    this.arrows.instanceMatrix.needsUpdate = true;
    this.ring.position.set(goal.x, feet.y + 0.03, goal.z);
    this.ring.scale.setScalar(1 + 0.2 * Math.sin(elapsed * 3));
  }
}

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
