import * as THREE from 'three';
import './remotegear.css';

// VR 포드의 착용 장비(vr_gear.glb, Blender scripts/vr_gear.py): 거치대 + VR 헤드셋 + 햅틱 장갑 한 쌍. 조이스틱은 없다.
// E를 누르면:  ① 장갑이 떠올라 두 손(화면 아래 양쪽)에 끼워지고  ② 헤드셋이 들려 얼굴로 올라오며
//              ③ 렌즈 안쪽이 시야를 덮어 검게 닫힌 뒤  ④ main.js가 창고 나르미로 넘어가 HUD가 부팅된다.
// 벗을 때는 거꾸로 헤드셋과 장갑이 거치대로 돌아간다.
// 예전 GLB에는 받침대 위에 상자 모양 헤드셋이 붙어 있어, 그 삼각형만 지운다(scripts/hall_narmi.py에서도 뺐다).

const PEDESTAL_TOP = 1.05;
// 슈트(nanosuit.js, 약 3초)가 다 덮이고 1인칭으로 들어간(약 3.5초) 뒤 장갑 → 헤드셋 → 화면 전환
const WEAR = { gloves: [3.6, 4.4], headset: [4.2, 5.2], close: [5.2, 5.55], total: 5.8 };
const OFF = 1.0;
const GLOVE_POSE = { L: new THREE.Vector3(-0.17, -0.19, -0.34), R: new THREE.Vector3(0.17, -0.19, -0.34) };

const ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const span = (t, [a, b]) => ease((t - a) / (b - a));

export class VRGear {
  constructor({ gltfScene, hall, scene, anchors }) {
    this.scene = scene;
    this.pods = new Map(); // anchor → pod
    this.seq = null;
    this.overlay = document.createElement('div');
    this.overlay.id = 'vrwear';
    this.overlay.innerHTML = '<div class="visor-scan"></div><div class="visor-corners"></div><div class="vw-text"></div>';
    document.body.appendChild(this.overlay);
    this.text = this.overlay.querySelector('.vw-text');

    const station = hall.getObjectByName('TELEOP_STATION');
    for (const a of anchors) {
      const p = a.getWorldPosition(new THREE.Vector3());
      if (station) removeOldHeadset(station, p);
      const stand = nearestStand(hall, p);
      const root = gltfScene.clone(true);
      root.name = `VR_GEAR_${a.name.replace(/^ANCHOR_INTERACT_/, '')}`;
      root.position.set(p.x, PEDESTAL_TOP, p.z);
      // 헤드셋 앞(−Z)은 플레이어 반대쪽(벽 쪽)을 본다 → 들어 올리면 그대로 쓸 수 있는 방향
      root.rotation.y = stand ? Math.atan2(-(p.x - stand.x), -(p.z - stand.z)) : 0;
      scene.add(root);
      root.updateMatrixWorld(true);
      const parts = {};
      root.traverse((o) => {
        const t = o.userData.type;
        if (t === 'vr_headset') parts.headset = o;
        if (t === 'vr_glove') parts[`glove${o.userData.hand}`] = o;
        if (o.isMesh) {
          o.raycast = () => {};
          // 얼굴에 가까이 오면 껍데기 안쪽이 하얗게 보이지 않도록 앞면만 그린다(렌즈 · 쿠션만 보임)
          const cloneMaterial = material => {
            const m = material.clone();
            m.side = m.transparent ? THREE.DoubleSide : THREE.FrontSide;
            if (m.transparent) m.depthWrite = false;
            return m;
          };
          o.material = Array.isArray(o.material) ? o.material.map(cloneMaterial) : cloneMaterial(o.material);
        }
      });
      const rest = {};
      for (const [k, o] of Object.entries(parts)) rest[k] = { pos: o.position.clone(), quat: o.quaternion.clone(), scale: o.scale.clone() };
      this.pods.set(a, { anchor: a, root, parts, rest });
    }
  }

  get busy() { return !!this.seq; }

  pod(anchor) { return this.pods.get(anchor) ?? null; }

  // 받침대 위 헤드셋 월드 위치(카메라를 그쪽으로 돌릴 때)
  lookPoint(anchor) {
    const p = this.pod(anchor);
    return p?.parts.headset ? p.parts.headset.getWorldPosition(new THREE.Vector3()) : null;
  }

  wear(anchor, onDone) {
    const pod = this.pod(anchor);
    if (!pod || this.seq) { onDone(); return; }
    this.seq = { kind: 'wear', pod, t: 0, onDone, from: this.capture(pod) };
    this.overlay.className = 'on';
    document.body.classList.add('wearing');
    this.say('촉각 제어 장갑 연결 중…');
  }

  takeOff(anchor) {
    const pod = this.pod(anchor);
    if (!pod) return;
    this.reset(pod);
    this.seq = { kind: 'off', pod, t: 0 };
    this.overlay.className = 'on closed';
    this.say('원격 연결 해제 · 장비 반납 중');
  }

  // 원격조종 중엔 장비가 "머리 위에" 있으니 거치대에서 숨긴다
  setWorn(anchor, worn) {
    const pod = this.pod(anchor);
    if (pod) pod.root.visible = !worn;
  }

  capture(pod) {
    const out = {};
    for (const [k, o] of Object.entries(pod.parts)) {
      out[k] = { pos: o.getWorldPosition(new THREE.Vector3()), quat: o.getWorldQuaternion(new THREE.Quaternion()), scale: o.scale.clone() };
    }
    return out;
  }

  reset(pod) {
    pod.root.visible = true;
    for (const [k, o] of Object.entries(pod.parts)) {
      o.position.copy(pod.rest[k].pos);
      o.quaternion.copy(pod.rest[k].quat);
      o.scale.copy(pod.rest[k].scale);
    }
    pod.root.updateMatrixWorld(true);
  }

  say(t) { this.text.textContent = t; }

  // 착용 자세: 헤드셋은 카메라 자리(눈) · 카메라 방향, 장갑은 화면 아래 양쪽에서 손가락이 앞을 본다
  wornPose(camera, key, out) {
    if (this.poseResolver) return this.poseResolver(camera, key, out);
    out.scale.set(1, 1, 1);
    camera.updateMatrixWorld();
    const cq = camera.getWorldQuaternion(_cq);
    if (key === 'headset') {
      out.pos.set(0, -0.01, -0.03).applyQuaternion(cq).add(camera.position);
      out.quat.copy(cq);
    } else {
      const hand = key.endsWith('L') ? 'L' : 'R';
      out.pos.copy(GLOVE_POSE[hand]).applyQuaternion(cq).add(camera.position);
      out.quat.copy(cq).multiply(_e.setFromEuler(new THREE.Euler(-0.35, hand === 'L' ? 0.25 : -0.25, hand === 'L' ? 0.2 : -0.2)));
    }
    return out;
  }

  update(dt, camera) {
    const s = this.seq;
    if (!s) return;
    s.t += dt;
    if (s.kind === 'wear') this.updateWear(s, camera);
    else this.updateOff(s, camera);
  }

  updateWear(s, camera) {
    const { pod, t } = s;
    for (const [k, o] of Object.entries(pod.parts)) {
      const range = k === 'headset' ? WEAR.headset : WEAR.gloves;
      const f = span(t, range);
      const target = this.wornPose(camera, k, _pose);
      // 위로 살짝 들렸다가 손 · 얼굴로 다가오는 곡선
      _w.copy(s.from[k].pos).lerp(target.pos, f);
      _w.y += Math.sin(f * Math.PI) * (k === 'headset' ? 0.18 : 0.12);
      _wq.copy(s.from[k].quat).slerp(target.quat, f);
      setWorld(o, _w, _wq);
      o.scale.copy(s.from[k].scale).lerp(target.scale, f);
    }
    if (t > WEAR.gloves[1] && !s.glovesDone) { s.glovesDone = true; this.say('촉각 장갑 연결 ✓ · 투명 바이저 착용'); }
    if (t > WEAR.close[0]) this.overlay.className = 'on closing';
    if (t > WEAR.close[1]) { this.overlay.className = 'on closed'; this.say('NARMI LINK · 로봇 시야 동기화 중…'); }
    if (t >= WEAR.total) {
      this.seq = null;
      this.reset(pod);
      pod.root.visible = false;
      document.body.classList.remove('wearing');
      s.onDone();
      // 다음 프레임에 렌즈가 열리며 HUD가 보인다
      setTimeout(() => { this.overlay.className = 'on opening'; setTimeout(() => { this.overlay.className = ''; }, 700); }, 30);
    }
  }

  updateOff(s, camera) {
    const { pod, t } = s;
    if (t < 0.05) { this.overlay.className = 'on opening'; }
    for (const [k, o] of Object.entries(pod.parts)) {
      const f = ease(t / (k === 'headset' ? OFF * 0.9 : OFF));
      const from = this.wornPose(camera, k, _pose);
      _w.copy(from.pos).lerp(_restW(pod, k), f);
      _w.y += Math.sin(f * Math.PI) * 0.12;
      _wq.copy(from.quat).slerp(_restQ(pod, k), f);
      setWorld(o, _w, _wq);
    }
    if (t >= OFF) {
      this.reset(pod);
      this.seq = null;
      this.overlay.className = '';
    }
  }
}

function _restW(pod, k) {
  return pod.rest[k].pos.clone().applyMatrix4(pod.root.matrixWorld);
}
function _restQ(pod, k) {
  return pod.root.getWorldQuaternion(new THREE.Quaternion()).multiply(pod.rest[k].quat);
}

function setWorld(obj, pos, quat) {
  const parent = obj.parent;
  parent.updateWorldMatrix(true, false);
  obj.position.copy(parent.worldToLocal(_l.copy(pos)));
  obj.quaternion.copy(parent.getWorldQuaternion(_pq).invert().multiply(quat));
  obj.updateMatrixWorld(true);
}

function nearestStand(hall, p) {
  let best = null, bd = 9;
  hall.traverse((o) => {
    if (o.userData.type !== 'stand') return;
    const q = o.getWorldPosition(new THREE.Vector3());
    const d = (q.x - p.x) ** 2 + (q.z - p.z) ** 2;
    if (d < bd) { bd = d; best = q; }
  });
  return best;
}

// 받침대 윗면(1.05 m) 위, 앵커 둘레 0.2 m 안에 세 꼭짓점이 모두 있는 삼각형 = 옛 상자 헤드셋 → 지운다
function removeOldHeadset(station, p) {
  station.updateMatrixWorld(true);
  station.traverse((m) => {
    if (!m.isMesh || !m.geometry.index) return;
    const pos = m.geometry.attributes.position, idx = m.geometry.index;
    let changed = false;
    const inside = (i) => {
      _l.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
      return _l.y > PEDESTAL_TOP + 0.01 && _l.y < 1.3 && Math.hypot(_l.x - p.x, _l.z - p.z) < 0.2;
    };
    for (let t = 0; t < idx.count; t += 3) {
      const a = idx.getX(t), b = idx.getX(t + 1), c = idx.getX(t + 2);
      if (a === b && b === c) continue;
      if (inside(a) && inside(b) && inside(c)) { idx.setXYZ(t, a, a, a); changed = true; }
    }
    if (changed) idx.needsUpdate = true;
  });
}

const _cq = new THREE.Quaternion();
const _e = new THREE.Quaternion();
const _w = new THREE.Vector3();
const _wq = new THREE.Quaternion();
const _l = new THREE.Vector3();
const _pq = new THREE.Quaternion();
const _pose = { pos: new THREE.Vector3(), quat: new THREE.Quaternion(), scale: new THREE.Vector3(1, 1, 1) };
