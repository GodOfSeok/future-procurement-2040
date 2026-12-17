import * as THREE from 'three';

// 나노테크 슈트: 달이 몸을 그대로 따라 감싸는 얇은 껍질이 발끝부터 머리까지 흘러 덮인다(3인칭 착용 카메라).
//  - 판 조각 모델을 붙이지 않고, 달이의 몸 · 팔 · 머리 · 꼬리 메시를 그대로 복제해 법선 방향으로 살짝 부풀린 껍질을 만든다.
//    그래서 몸 모양 그대로 "온몸을 감싸는" 슈트가 되고, 팔이 흔들려도 같이 움직인다(원래 메시의 자식으로 붙는다).
//  - 표면: 짙은 남색 금속 + 육각형 나노 무늬가 청록으로 빛난다. 덮여 올라가는 경계선은 밝게 빛나는 띠.
//  - 다 덮인 뒤에 vrgear.js가 장갑 · VR 헤드셋을 씌우고 화면이 전환된다(시간표는 vrgear.js WEAR).
const SUIT_TIME = 2.8; // 발끝 → 머리까지 덮이는 시간(초)
const FP_AT = 0.2 + SUIT_TIME; // 다 덮인 시각: 여기서부터 카메라가 달이 눈으로 들어간다
const FP_BLEND = 0.5; // 3인칭 → 1인칭으로 들어가는 시간(초). 끝나면 handedOver = true(장갑 · VR은 1인칭으로)
const THICK = 0.014; // 껍질 두께(m): 몸에서 이만큼 바깥으로
const CYAN = new THREE.Color(0x5ff3ff);

export class NanoSuit {
  constructor({ avatar, world, scene }) {
    Object.assign(this, { avatar, world });
    this.uniforms = { uLevel: { value: -10 }, uTime: { value: 0 }, uCyan: { value: CYAN }, uInv: { value: new THREE.Matrix4() }, uThick: { value: THICK } };
    this.material = this.makeMaterial();
    // 달이 메시마다 같은 모양의 껍질을 자식으로 붙인다(충돌용 COL_ 메시는 뺀다)
    this.shells = [];
    const targets = [];
    avatar.root.traverse((o) => { if (o.isMesh && !o.name.startsWith('COL_') && o.visible) targets.push(o); });
    for (const m of targets) {
      const s = new THREE.Mesh(m.geometry, this.material);
      s.name = `NANO_${m.name}`;
      s.renderOrder = 2;
      s.raycast = () => {};
      s.visible = false;
      m.add(s);
      this.shells.push(s);
    }
    // 덮여 올라가는 높이를 감싸는 빛 고리 + 나노 입자
    this.fx = new THREE.Group(); this.fx.name = 'NANO_ASSEMBLY_FX';
    const light = new THREE.MeshBasicMaterial({ color: CYAN, transparent: true, opacity: 0.9, toneMapped: false, blending: THREE.AdditiveBlending, depthWrite: false });
    this.ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.012, 8, 72), light);
    this.ring.rotation.x = Math.PI / 2;
    this.fx.add(this.ring);
    this.count = 260;
    this.positions = new Float32Array(this.count * 3);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.particles = new THREE.Points(geometry, new THREE.PointsMaterial({ color: 0x9ffbff, size: 0.022, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    this.particles.frustumCulled = false;
    this.fx.add(this.particles);
    this.fx.visible = false;
    scene.add(this.fx);
    this.active = this.worn = false;
    this.ray = new THREE.Ray();
  }

  // 표준 금속 재질에 (1) 법선 방향 부풀리기 (2) 덮인 높이 위는 잘라 내기 (3) 육각 무늬 · 경계 띠 발광을 더한다
  makeMaterial() {
    const mat = new THREE.MeshStandardMaterial({ color: 0x16243a, metalness: 0.85, roughness: 0.28, emissive: 0x000000 });
    mat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.uniforms);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uThick;\nuniform mat4 uInv;\nvarying vec3 vNanoW;\nvarying vec3 vNanoA;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += normalize(objectNormal) * uThick;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvec4 nanoW = modelMatrix * vec4(transformed, 1.0);\nvNanoW = nanoW.xyz;\nvNanoA = (uInv * nanoW).xyz;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>
uniform float uLevel; uniform float uTime; uniform vec3 uCyan;
varying vec3 vNanoW; varying vec3 vNanoA;
// 육각 격자: 가장자리일수록 1
float nanoHex(vec2 p) {
  vec2 r = vec2(1.0, 1.7320508); vec2 h = r * 0.5;
  vec2 a = mod(p, r) - h; vec2 b = mod(p - h, r) - h;
  vec2 g = dot(a, a) < dot(b, b) ? a : b;
  g = abs(g);
  float d = max(dot(g, normalize(r)), g.x);
  return smoothstep(0.40, 0.48, d);
}`)
        .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (vNanoW.y > uLevel) discard;')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{
  // 몸 둘레(각도) · 높이로 무늬를 펴서, 몸 어디서나 고른 크기의 육각 무늬
  vec2 uvN = vec2(atan(vNanoA.x, vNanoA.z) * 0.36, vNanoA.y) * 13.0;
  float edge = nanoHex(uvN);
  float wave = 0.55 + 0.45 * sin(vNanoA.y * 9.0 - uTime * 3.0);
  float band = 1.0 - smoothstep(0.0, 0.09, uLevel - vNanoW.y); // 막 덮인 곳(경계)일수록 밝게
  totalEmissiveRadiance += uCyan * (edge * 0.55 * wave + band * 2.2);
  diffuseColor.rgb = mix(diffuseColor.rgb, uCyan, band * 0.6);
}`);
    };
    mat.customProgramCacheKey = () => 'nano-suit-v1';
    return mat;
  }

  setShells(on) { for (const s of this.shells) s.visible = on; }

  start(camera) {
    this.t = 0; this.active = true; this.worn = false; this.handedOver = false;
    this.fromCamera = camera.position.clone();
    this.avatar.group.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(this.avatar.group);
    this.bottom = box.min.y - 0.05; this.top = box.max.y + 0.08;
    this.setShells(true);
    this.fx.visible = true;
    this.update(0);
  }

  finish() {
    this.active = false; this.worn = true; this.fx.visible = false;
    this.uniforms.uLevel.value = 1e4; // 전부 덮인 상태로
  }

  stop() {
    this.active = this.worn = false;
    this.setShells(false);
    this.fx.visible = false;
  }

  update(dt) {
    if (!this.active && !this.worn) return;
    this.uniforms.uTime.value += dt;
    this.avatar.group.updateMatrixWorld(true);
    this.uniforms.uInv.value.copy(this.avatar.group.matrixWorld).invert();
    if (!this.active) return;
    this.t += dt;
    const k = THREE.MathUtils.smoothstep((this.t - 0.2) / SUIT_TIME, 0, 1);
    const level = this.bottom + k * (this.top - this.bottom);
    this.uniforms.uLevel.value = level;
    // 빛 고리: 덮이는 높이를 따라 올라가고, 몸 굵기에 맞춰 위로 갈수록 살짝 작아진다
    const feet = this.avatar.group.position;
    this.fx.position.copy(feet);
    const h = level - feet.y;
    this.ring.position.y = Math.max(0.02, h);
    this.ring.scale.setScalar(1.05 - 0.25 * k);
    const fade = 1 - THREE.MathUtils.smoothstep(this.t, SUIT_TIME + 0.2, SUIT_TIME + 0.7);
    this.ring.material.opacity = 0.9 * fade;
    this.particles.material.opacity = 0.9 * fade;
    // 나노 입자: 바닥에서 소용돌이치며 경계선으로 빨려 올라가 붙는다
    for (let i = 0; i < this.count; i++) {
      const seed = (i * 0.618034) % 1;
      const life = (this.t * 0.9 + seed) % 1; // 0(바닥) → 1(경계)
      const a = i * 2.39996 + this.t * (2.2 + seed * 2);
      const r = (0.95 - 0.5 * life) * (1.05 - 0.25 * k);
      this.positions[i * 3] = Math.cos(a) * r;
      this.positions[i * 3 + 1] = Math.max(0.01, h * life + Math.sin(i + this.t * 6) * 0.03);
      this.positions[i * 3 + 2] = Math.sin(a) * r;
    }
    this.particles.geometry.attributes.position.needsUpdate = true;
  }

  updateCamera(camera) {
    if (!this.active || this.handedOver) return;
    const feet = this.avatar.group.position;
    const target = feet.clone().add(new THREE.Vector3(0, 1.0, 0));
    const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(this.avatar.group.quaternion);
    let chosen = null, best = -Infinity;
    // 정면 사선 구도를 우선하고, 벽이 가까우면 여유 있는 방향을 고른다.
    for (const angle of [0.65, -0.65, 1.3, -1.3, 2.1, -2.1, Math.PI]) {
      const direction = forward.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), angle);
      const desired = target.clone().addScaledVector(direction, 3.1).add(new THREE.Vector3(0, 0.35, 0));
      const span = desired.clone().sub(target), length = span.length();
      this.ray.origin.copy(target); this.ray.direction.copy(span.normalize());
      const hit = this.world.bvh.raycastFirst(this.ray, THREE.DoubleSide, 0, length);
      const distance = hit ? Math.max(0.35, hit.distance - 0.2) : length;
      const score = distance - Math.abs(angle) * 0.12;
      if (score > best) { best = score; chosen = target.clone().addScaledVector(this.ray.direction, distance); }
    }
    camera.position.lerpVectors(this.fromCamera, chosen, THREE.MathUtils.smoothstep(this.t / 0.75, 0, 1));
    camera.lookAt(target);
    // 다 덮이면 달이 눈 위치 · 정면으로 빨려 들어가 1인칭이 된다
    const b = THREE.MathUtils.smoothstep((this.t - FP_AT) / FP_BLEND, 0, 1);
    if (b > 0) {
      const eye = this.avatar.eyeWorld(new THREE.Vector3());
      const fpQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.12, this.avatar.player.yaw, 0, 'YXZ'));
      camera.position.lerp(eye, b);
      camera.quaternion.slerp(fpQuat, b);
      if (b >= 1) this.handedOver = true;
    }
    camera.updateMatrixWorld();
  }

  // 3인칭 착용 중 장갑 · 헤드셋이 날아가 붙을 자리(달이 머리 · 손)
  gearPose(camera, key, out) {
    const avatar = this.avatar;
    avatar.group.updateMatrixWorld(true);
    out.quat.copy(avatar.group.quaternion);
    if (key === 'headset' && avatar.head) {
      const box = new THREE.Box3().setFromObject(avatar.head);
      box.getCenter(out.pos); out.pos.y -= 0.045;
      out.scale.setScalar(box.getSize(new THREE.Vector3()).x / 0.226);
    } else {
      const hand = key.endsWith('L') ? 0 : 1;
      const arm = avatar.arms[hand]?.o;
      if (arm) {
        const box = new THREE.Box3().setFromObject(arm);
        box.getCenter(out.pos); out.pos.y = box.min.y + 0.035;
      } else out.pos.copy(avatar.group.position).add(new THREE.Vector3(hand ? 0.4 : -0.4, 0.4, 0));
      out.quat.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)));
      out.scale.setScalar(1.5);
    }
    return out;
  }
}
