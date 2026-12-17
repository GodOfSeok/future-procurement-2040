import * as THREE from 'three';

// 상호작용할 수 있는 것 표시
// 1) SCREEN_* / BTN_* 화면·버튼 테두리에 얇게 반짝이는 선(EdgesGeometry)
// 2) 가까이 있는 장치의 왼쪽 위에 작은 "클릭" 글씨(DOM). 조작 가능 상태면 "클릭 · E"로 밝아진다.

const SHOW_TAG_DIST = 3.6; // m, 이보다 멀면 "클릭" 글씨를 숨긴다(가까이 가면 가장 가까운 하나만 뜬다)
const LINE_COLOR = 0x3fe6ff;

const _v = new THREE.Vector3();
const _box = new THREE.Box3();

export class Highlights {
  constructor({ clickables, robots = [], camera }) {
    this.camera = camera;
    this.targets = [];

    this.layer = document.createElement('div');
    this.layer.id = 'tags';
    document.body.appendChild(this.layer);

    // 화면·버튼: 테두리 선 + 글씨
    for (const mesh of clickables) {
      if (!/^(SCREEN|BTN)_/.test(mesh.name)) continue;
      const geo = mesh.geometry;
      if (!geo.boundingBox) geo.computeBoundingBox();
      const edges = new THREE.LineSegments(
        new THREE.EdgesGeometry(geo, 30),
        new THREE.LineBasicMaterial({ color: LINE_COLOR, transparent: true, opacity: 0.4, depthWrite: false, toneMapped: false }),
      );
      edges.name = `HL_${mesh.name}`;
      edges.renderOrder = 20;
      edges.raycast = () => {}; // 레이캐스트에는 안 걸리게
      mesh.add(edges);
      this.targets.push({ kind: 'mesh', object: mesh, edges, tag: this.makeTag(), phase: Math.random() * Math.PI * 2 });
    }

    // 로봇(나르미): 몸 전체가 조작 대상이라 테두리 대신 글씨만
    for (const r of robots) {
      this.targets.push({ kind: 'robot', object: r.root, tag: this.makeTag(), phase: 0, owner: 'ROBOT_GUIDE' });
    }
  }

  makeTag() {
    const el = document.createElement('div');
    el.className = 'tag hidden';
    el.textContent = '클릭';
    this.layer.appendChild(el);
    return el;
  }

  // hidden: 원격조종 중이거나 패널이 열려 있으면 글씨를 숨긴다
  update(time, { hidden, hover }) {
    const cam = this.camera;
    const w = window.innerWidth;
    const h = window.innerHeight;
    const hoverObj = hover?.allowed ? hover.object : null;
    const hoverRobot = hover?.allowed && hover.owner === 'ROBOT_GUIDE';

    // "클릭" 글씨는 한 번에 하나만: 조준 중인(조작 가능한) 장치가 있으면 그것, 없으면 가까이 있는 가장 가까운 장치
    let best = null;
    for (const t of this.targets) {
      const isHover = t.kind === 'robot' ? hoverRobot : t.object === hoverObj;
      t.tag.classList.add('hidden');

      // 반짝임: 평소엔 은은하게 숨 쉬듯, 조작 가능하면 또렷하게
      if (t.edges) {
        t.edges.material.opacity = isHover ? 0.95 : 0.22 + 0.28 * (0.5 + 0.5 * Math.sin(time * 2.6 + t.phase));
      }
      if (hidden) continue;

      // 물체의 화면상 왼쪽 위 모서리 찾기
      t.object.updateWorldMatrix(true, false);
      if (t.kind === 'robot') _box.setFromObject(t.object);
      else _box.copy(t.object.geometry.boundingBox).applyMatrix4(t.object.matrixWorld);

      _box.getCenter(_v);
      const dist = _v.distanceTo(cam.position);
      _v.project(cam);
      if (dist > SHOW_TAG_DIST || _v.z > 1 || Math.abs(_v.x) > 1.05 || Math.abs(_v.y) > 1.05) continue;

      let minX = Infinity;
      let minY = Infinity;
      let ok = false;
      for (let i = 0; i < 8; i++) {
        _v.set(i & 1 ? _box.max.x : _box.min.x, i & 2 ? _box.max.y : _box.min.y, i & 4 ? _box.max.z : _box.min.z).project(cam);
        if (_v.z > 1) continue; // 카메라 뒤
        ok = true;
        minX = Math.min(minX, (_v.x * 0.5 + 0.5) * w);
        minY = Math.min(minY, (-_v.y * 0.5 + 0.5) * h);
      }
      if (!ok) continue;

      const rank = isHover ? -1 : dist; // 조준 중인 것이 가장 우선
      if (!best || rank < best.rank) best = { t, rank, isHover, minX, minY };
    }
    if (!best) return;
    const { t, isHover, minX, minY } = best;
    t.tag.classList.remove('hidden');
    t.tag.classList.toggle('on', !!isHover);
    t.tag.textContent = isHover ? '클릭 · E' : '클릭';
    t.tag.style.transform = `translate(${Math.max(4, Math.min(w - 60, minX))}px, ${Math.max(4, Math.min(h - 20, minY - 18))}px)`;
  }
}
