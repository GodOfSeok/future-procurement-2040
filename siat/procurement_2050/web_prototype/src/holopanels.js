import * as THREE from 'three';

// 모니터 대신 "공중에 떠 있는" 아이언맨식 홀로그램 화면
//  - 화면(SCREEN_*)을 받침대 위로 띄우고 세운다(아래로 내려다보지 않고 눈높이에서 본다).
//  - 책상 · 키오스크 표면에 빛나는 투사기(퍽 + 도는 고리)를 두고, 투사기에서 화면 아래 모서리까지 빛 부채꼴을 그린다.
//  - 평소엔 살짝 둥실거리고, 화면 가운데 점이 닿으면(손으로 만지듯) 커지며 앞으로 다가온다.
// 화면 메시는 그대로 클릭 대상(interaction.js)이라 이름 · userData를 건드리지 않는다.

const CYAN = new THREE.Color(0x5ff0ff);

function beamMaterial(color = CYAN) {
  return new THREE.ShaderMaterial({
    name: 'M_Holo_Projection',
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false,
    uniforms: { color: { value: color.clone() }, time: { value: 0 }, power: { value: 1 } },
    vertexShader: 'attribute float along; varying float vA; varying vec2 vUv; void main(){ vA = along; vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 color; uniform float time; uniform float power; varying float vA; varying vec2 vUv;
      void main(){
        float a = mix(0.42, 0.05, vA);                         // 투사기 쪽이 밝다
        a *= 0.75 + 0.25 * sin(vA * 40.0 - time * 6.0);        // 위로 흐르는 빛결
        a *= smoothstep(0.0, 0.25, vUv.x) * smoothstep(1.0, 0.75, vUv.x);
        gl_FragColor = vec4(color * a * power, 1.0);
      }`,
  });
}

// 투사기 점(emitter, 화면 로컬 좌표)에서 화면 아래 모서리(±w/2, −h/2)까지의 부채꼴
function beamGeometry(emitterLocal, w, h, spread = 0.05) {
  const e = emitterLocal;
  const pos = [e.x - spread, e.y, e.z, e.x + spread, e.y, e.z, w / 2, -h / 2, 0, -w / 2, -h / 2, 0];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  g.setAttribute('along', new THREE.Float32BufferAttribute([0, 0, 1, 1], 1));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  return g;
}

function emitter(color = CYAN) {
  const g = new THREE.Group();
  g.name = 'HOLO_EMITTER';
  const puck = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.016, 28), new THREE.MeshStandardMaterial({ color: 0x2b3138, metalness: 0.6, roughness: 0.3 }));
  puck.position.y = 0.008;
  const glow = new THREE.Mesh(new THREE.CircleGeometry(0.045, 28), new THREE.MeshBasicMaterial({ color, toneMapped: false }));
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = 0.0175;
  const ringMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.004, 6, 40, Math.PI * 1.4), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.03;
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.003, 6, 40, Math.PI * 0.8), ringMat);
  ring2.rotation.x = -Math.PI / 2;
  ring2.position.y = 0.045;
  g.add(puck, glow, ring, ring2);
  g.userData.rings = [ring, ring2];
  g.traverse((o) => { o.raycast = () => {}; });
  return g;
}

// 부모 공간을 고려해 월드 위치 · 회전을 지정
function setWorldPose(obj, pos, quat) {
  obj.parent.updateWorldMatrix(true, false);
  obj.position.copy(obj.parent.worldToLocal(pos.clone()));
  const pq = obj.parent.getWorldQuaternion(new THREE.Quaternion()).invert();
  obj.quaternion.copy(pq.multiply(quat));
  obj.updateMatrixWorld(true);
}

export class HoloPanels {
  constructor({ scene }) {
    this.scene = scene;
    this.items = [];
    this.time = 0;
  }

  // mesh: SCREEN_* · base: 투사기를 둘 월드 점(표면) · center: 화면 가운데 월드 점 · yaw/tilt: 화면 방향
  project(mesh, { base, center, yaw, tilt = -0.06, scale = 1, color = CYAN }) {
    const ud = mesh.userData;
    const w = (ud.width_m ?? 1), h = (ud.height_m ?? 1);
    mesh.scale.setScalar(scale);
    const quat = new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, yaw, 0, 'YXZ'));
    setWorldPose(mesh, center, quat);

    const em = emitter(color);
    em.position.copy(base);
    em.rotation.y = yaw;
    this.scene.add(em);

    // 빛 부채꼴: 화면을 따라 움직이도록 화면의 자식으로 (스케일은 빼고 넣는다)
    const local = mesh.worldToLocal(base.clone().add(new THREE.Vector3(0, 0.03, 0)));
    const beam = new THREE.Mesh(beamGeometry(local, w, h), beamMaterial(color));
    beam.name = `HOLO_BEAM_${mesh.name}`;
    beam.raycast = () => {};
    beam.renderOrder = 3;
    mesh.add(beam);
    // 화면 뒤 은은한 빛번짐(블룸 없이도 빛나 보이게)
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.12, h * 1.18), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.08, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    halo.position.z = -0.01;
    halo.raycast = () => {};
    mesh.add(halo);

    const item = { mesh, em, beam, halo, basePos: mesh.position.clone(), baseScale: scale, phase: Math.random() * 6.28, hover: 0, normal: new THREE.Vector3(0, 0, 1) };
    this.items.push(item);
    return item;
  }

  isHolo(obj) { return this.items.some((i) => i.mesh === obj); }

  update(dt, hoverObj) {
    this.time += dt;
    const t = this.time;
    for (const it of this.items) {
      const want = it.mesh === hoverObj ? 1 : 0;
      it.hover += (want - it.hover) * (1 - Math.exp(-10 * dt));
      // 둥실 + 만지면 앞으로(화면 로컬 +Z) 다가오며 커짐
      it.mesh.position.copy(it.basePos);
      it.mesh.position.y += Math.sin(t * 1.4 + it.phase) * 0.008;
      _n.set(0, 0, 1).applyQuaternion(it.mesh.quaternion).multiplyScalar(0.05 * it.hover);
      it.mesh.position.add(_n);
      it.mesh.scale.setScalar(it.baseScale * (1 + 0.06 * it.hover));
      it.beam.material.uniforms.time.value = t;
      it.beam.material.uniforms.power.value = 1 + it.hover * 0.8;
      it.halo.material.opacity = 0.08 + 0.12 * it.hover + 0.02 * Math.sin(t * 5 + it.phase);
      it.em.userData.rings[0].rotation.z = t * 1.2 + it.phase;
      it.em.userData.rings[1].rotation.z = -t * 0.8;
    }
  }
}

// 이 메시의 지금 월드 yaw(화면 정면 +Z 기준)
export function screenYaw(mesh) {
  const n = new THREE.Vector3(0, 0, 1).applyQuaternion(mesh.getWorldQuaternion(new THREE.Quaternion()));
  return Math.atan2(n.x, n.z);
}

const _n = new THREE.Vector3();
