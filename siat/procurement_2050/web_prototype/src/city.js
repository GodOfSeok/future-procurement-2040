import { spatialInstances } from './spatial-instances.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { AD_COUNT, AD_COLS, AD_ROWS, AD_ASPECT, AdAtlas, tickerTexture, shopTextures } from './ads.js';

// 창밖 풍경: 본관 바깥벽(WALL_PERIMETER)을 유리 커튼월로 바꾸고, 바깥에 2040년 도심을 만든다.
//  - 본관은 지상에서 ELEV m 위(중간층)에 있다. 창밖으로 주변 고층 빌딩의 전광판이 눈높이에 가득하고, 아래 거리에는 사람들이 걸어 다닌다.
//  - 빌딩 앞면마다 LED 전광판(콜라 → 자동차 → 스마트폰 …이 계속 바뀌는 광고, 한 번에 그린다)과 세로 전광판, 흐르는 글자 띠
//  - 하늘 돔(낮 → 저녁노을 → 밤, 별과 달) · 아래 거리 · 광화문광장(city_landmarks.glb)과 걸어 다니는 사람들
//  - 하늘길을 따라 날아다니는 자동차(InstancedMesh)
// 바깥 풍경은 충돌이 없다(유리벽 충돌체는 기존 COL_* 그대로). 광고 이름 · 로고는 모두 가상이다.

const HALL = { x0: -16.15, x1: 16.15, z0: -16.15, z1: 14.15, r: 4.15, h: 7 }; // 유리벽 두께 가운데 둘레(둥근 모서리 사각형)
const PLAZA = { x: -24, z0: -34, z1: -150, w: 34 }; // 광화문광장 축(본관 북서쪽, 남쪽을 바라봄)
const KEEP_OUT = 50; // 본관 중심에서 이 거리 안에는 빌딩을 세우지 않는다
const ELEV = 30; // 본관 바닥이 지상에서 떠 있는 높이(m) = 중간층. 도시 전체를 이만큼 내려서 그린다
const BLOCK = 30; // 거리 격자 한 칸(m). 빌딩은 칸 안에 서고 칸 사이가 거리

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---------- 텍스처 ----------
function facadeTextures() {
  const S = 256;
  const make = (fn) => {
    const c = document.createElement('canvas');
    c.width = c.height = S;
    fn(c.getContext('2d'));
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  };
  const r = rng(7);
  // 4열 × 4층 유리창(한 장 = 가로 6 m · 세로 8 m)
  const map = make((g) => {
    g.fillStyle = '#9fb3c4';
    g.fillRect(0, 0, S, S);
    for (let y = 0; y < 4; y++) {
      for (let x = 0; x < 4; x++) {
        const v = 70 + Math.floor(r() * 50);
        g.fillStyle = `rgb(${v - 20},${v + 10},${v + 40})`;
        g.fillRect(x * 64 + 4, y * 64 + 6, 56, 52);
        g.fillStyle = 'rgba(255,255,255,0.18)';
        g.fillRect(x * 64 + 4, y * 64 + 6, 56, 6);
      }
    }
  });
  const emissive = make((g) => {
    g.fillStyle = '#000';
    g.fillRect(0, 0, S, S);
    for (let y = 0; y < 4; y++) {
      for (let x = 0; x < 4; x++) {
        if (r() < 0.45) continue;
        const warm = r() < 0.6;
        g.fillStyle = warm ? 'rgba(255,214,150,0.9)' : 'rgba(150,230,255,0.9)';
        g.fillRect(x * 64 + 6, y * 64 + 14, 52, 40);
      }
    }
  });
  return { map, emissive };
}

function groundTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#a1aaa5';
  g.fillRect(0, 0, 512, 512);
  // 보도 블록 + 빛나는 보행 유도선
  g.strokeStyle = 'rgba(70,82,79,0.16)';
  g.lineWidth = 2;
  for (let i = 0; i <= 512; i += 32) {
    g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 512); g.stroke();
    g.beginPath(); g.moveTo(0, i); g.lineTo(512, i); g.stroke();
  }
  g.fillStyle = 'rgba(195,215,205,0.25)';
  g.fillRect(0, 252, 512, 8);
  g.fillRect(252, 0, 8, 512);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(60, 60);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function plazaTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 1024;
  const g = c.getContext('2d');
  g.fillStyle = '#b9b2a6';
  g.fillRect(0, 0, 256, 1024);
  g.strokeStyle = 'rgba(90,84,76,0.35)';
  for (let y = 0; y < 1024; y += 24) { g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke(); }
  for (let x = 0; x < 256; x += 48) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 1024); g.stroke(); }
  // 가운데 물길(분수 길)과 양옆 빛 줄
  g.fillStyle = '#5d8fa8'; g.fillRect(112, 0, 32, 1024);
  g.fillStyle = 'rgba(140,240,255,0.8)'; g.fillRect(40, 0, 4, 1024); g.fillRect(212, 0, 4, 1024);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// 박스 UV를 면 크기에 맞춰 늘린다(창 무늬 한 장 = tileW × tileH m)
function scaleBoxUV(geo, w, h, d, tileW = 24, tileH = 32) {
  const uv = geo.attributes.uv;
  const faces = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]]; // px nx py ny pz nz
  for (let f = 0; f < 6; f++) {
    const [fw, fh] = faces[f];
    for (let k = 0; k < 4; k++) {
      const i = f * 4 + k;
      uv.setXY(i, uv.getX(i) * fw / tileW, uv.getY(i) * fh / tileH);
    }
  }
}

function paint(geo, color) {
  const n = geo.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) color.toArray(arr, i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geo;
}

// ---------- 전광판(LED) 셰이더 ----------
// 광고 12장이 든 아틀라스에서 칸을 골라 보여 준다. 전광판마다 위상이 달라 서로 다른 광고가 나오고,
// 일정 시간마다 아래에서 위로 쓸어 올리듯 다음 광고로 바뀐다. 픽셀 격자 · 깜빡임으로 LED 느낌을 낸다.
function adMaterial(atlas) {
  return new THREE.ShaderMaterial({
    name: 'M_City_LED',
    transparent: false,
    uniforms: {
      uAtlas: { value: atlas }, uTime: { value: 0 }, uGlow: { value: 1.1 }, uCount: { value: AD_COUNT },
      uGrid: { value: new THREE.Vector2(AD_COLS, AD_ROWS) }, uAdAspect: { value: AD_ASPECT },
    },
    vertexShader: `
      attribute float aPhase; attribute float aPeriod; attribute float aSeed; attribute float aAspect;
      varying vec2 vUv; varying float vPhase; varying float vPeriod; varying float vSeed; varying float vAspect;
      void main() {
        vUv = uv; vPhase = aPhase; vPeriod = aPeriod; vSeed = aSeed; vAspect = aAspect;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform sampler2D uAtlas; uniform float uTime; uniform float uGlow; uniform float uCount; uniform vec2 uGrid; uniform float uAdAspect;
      varying vec2 vUv; varying float vPhase; varying float vPeriod; varying float vSeed; varying float vAspect;
      // 아틀라스 칸 번호 → uv
      vec2 cell(float i, vec2 uv) {
        float col = mod(i, uGrid.x), row = floor(i / uGrid.x);
        return vec2((col + uv.x) / uGrid.x, 1.0 - (row + 1.0 - uv.y) / uGrid.y);
      }
      // 광고 그림(16:9)을 전광판 모양에 맞춰 가운데를 채워 자른다(cover)
      vec2 fitUv(vec2 uv) {
        float ar = vAspect / uAdAspect;
        if (ar > 1.0) uv.y = (uv.y - 0.5) / ar + 0.5; else uv.x = (uv.x - 0.5) * ar + 0.5;
        return clamp(uv, 0.002, 0.998);
      }
      void main() {
        vec2 fu = fitUv(vUv);
        float t = uTime / vPeriod + vPhase;
        float i = floor(t), f = fract(t);
        float a = mod(i + vSeed, uCount), b = mod(i + 1.0 + vSeed, uCount);
        // 마지막 15% 동안 아래에서 위로 쓸어 올리며 다음 광고로 바뀐다
        float wipe = smoothstep(0.85, 1.0, f);
        vec3 ca = texture2D(uAtlas, cell(a, fu)).rgb;
        vec3 cb = texture2D(uAtlas, cell(b, fu)).rgb;
        vec3 col = mix(cb, ca, step(wipe, vUv.y));
        col += vec3(1.0) * smoothstep(0.03, 0.0, abs(vUv.y - wipe)) * step(0.001, wipe) * 0.8;
        // LED 픽셀 격자(판 크기에 상관없이 비슷한 촘촘함)
        vec2 px = fract(vUv * vec2(120.0 * vAspect / 1.78, 68.0));
        float mask = smoothstep(0.0, 0.18, px.x) * smoothstep(0.0, 0.18, px.y) * 0.35 + 0.65;
        float flick = 0.96 + 0.04 * sin(uTime * 30.0 + vSeed * 7.0);
        // 가장자리 테두리(어두운 틀)
        float rim = smoothstep(0.0, 0.02, min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y)));
        gl_FragColor = vec4(col * mask * flick * uGlow * mix(0.12, 1.0, rim), 1.0);
      }`,
  });
}

// 세로 전광판(흐르는 글자): 텍스처를 세로로 흘려 보낸다
function tickerMaterial(tex, color) {
  return new THREE.MeshBasicMaterial({ map: tex, color, toneMapped: false });
}

export class CityView {
  constructor({ scene, hall, landmarks }) {
    this.scene = scene;
    this.group = new THREE.Group(); // 본관과 같은 높이(창틀 등)
    this.group.name = 'CITY_VIEW';
    scene.add(this.group);
    // 도시는 본관 아래로 ELEV m 내려서 그린다: 본관 창이 중간층 높이가 된다
    this.city = new THREE.Group();
    this.city.name = 'CITY_BELOW';
    this.city.position.y = -ELEV;
    this.group.add(this.city);
    this.time = 0;
    this.light = { day: 1, warm: 0 };
    this.makeGlassWalls(hall);
    this.makeSky();
    this.makeGround();
    this.makeBuildings();
    this.makePlaza(landmarks);
    this.makeStreet();
    this.makePeople();
    this.makeCars();
    this.setTime(9 * 60);
  }

  // ---------- 유리 커튼월 ----------
  makeGlassWalls(hall) {
    const wall = hall.getObjectByName('WALL_PERIMETER');
    if (wall) {
      const glass = new THREE.MeshStandardMaterial({
        name: 'M_Glass_Curtain', color: 0xcfe9ff, metalness: 0.1, roughness: 0.04,
        transparent: true, opacity: 0.14, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 1.4,
      });
      wall.traverse((o) => { if (o.isMesh) { o.material = glass; o.renderOrder = 6; } });
    }
    const backdrop = hall.getObjectByName('EXTERIOR_BACKDROP');
    if (backdrop) backdrop.visible = false;

    // 창틀: 둥근 사각형 둘레를 따라 2 m마다 세로 멀리언, 바닥·중간·천장 가로대
    const parts = [];
    const pts = roundedRectPath(HALL, 1.8);
    const post = new THREE.BoxGeometry(0.07, HALL.h, 0.14);
    post.translate(0, HALL.h / 2, 0);
    for (const p of pts) {
      if (p.z > 13.5 && Math.abs(p.x) < 3.2) continue; // 정문 자리
      const g = post.clone();
      g.rotateY(p.yaw);
      g.translate(p.x, 0, p.z);
      parts.push(g);
    }
    for (const y of [0.12, 3.4, 6.85]) {
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], b = pts[(i + 1) % pts.length];
        if ((a.z > 13.5 && Math.abs(a.x) < 3.2) || (b.z > 13.5 && Math.abs(b.x) < 3.2)) continue;
        const len = Math.hypot(b.x - a.x, b.z - a.z);
        const g = new THREE.BoxGeometry(len + 0.02, 0.06, 0.12);
        g.rotateY(Math.atan2(-(b.z - a.z), b.x - a.x));
        g.translate((a.x + b.x) / 2, y, (a.z + b.z) / 2);
        parts.push(g);
      }
    }
    const frame = new THREE.Mesh(mergeGeometries(parts), new THREE.MeshStandardMaterial({ name: 'M_Window_Frame', color: 0xdde3e8, metalness: 0.7, roughness: 0.3 }));
    frame.name = 'WINDOW_FRAMES';
    this.group.add(frame);
  }

  // ---------- 하늘 (낮 → 저녁노을 → 밤) ----------
  makeSky() {
    const mat = new THREE.ShaderMaterial({
      name: 'M_Sky_2040',
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: {
        sunDir: { value: new THREE.Vector3(-0.35, 0.32, -0.88).normalize() },
        uDay: { value: 1 }, uWarm: { value: 0 },
      },
      vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * p; gl_Position.z = gl_Position.w * 0.9999; }',
      fragmentShader: `varying vec3 vDir; uniform vec3 sunDir; uniform float uDay; uniform float uWarm;
        float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
        void main(){
          float h = clamp(vDir.y, -0.2, 1.0);
          vec3 zen = vec3(0.13, 0.33, 0.62), hor = vec3(0.78, 0.86, 0.93), low = vec3(0.98, 0.80, 0.62);
          // 저녁노을: 지평선이 주황 · 자주빛으로
          vec3 duskZen = vec3(0.24, 0.20, 0.45), duskHor = vec3(1.0, 0.55, 0.30);
          // 밤: 짙은 남색
          vec3 nightZen = vec3(0.012, 0.025, 0.07), nightHor = vec3(0.05, 0.08, 0.18);
          vec3 zenC = mix(mix(zen, duskZen, uWarm), nightZen, 1.0 - uDay);
          vec3 horC = mix(mix(hor, duskHor, uWarm), nightHor, 1.0 - uDay);
          vec3 c = mix(horC, zenC, pow(max(h, 0.0), 0.55));
          c = mix(c, mix(low, duskHor, uWarm), smoothstep(0.18, 0.0, h) * 0.55 * uDay);
          float s = max(dot(normalize(vDir), sunDir), 0.0);
          c += vec3(1.0, 0.85, 0.6) * (pow(s, 600.0) * 4.0 + pow(s, 12.0) * 0.25) * uDay;
          // 별: 밤에만. 달: 해 반대쪽
          float n = 1.0 - uDay;
          vec3 cell = floor(vDir * 160.0);
          float star = step(0.9975, hash(cell)) * smoothstep(0.05, 0.4, vDir.y);
          c += vec3(1.0, 0.95, 0.9) * star * n * 1.8;
          float m = max(dot(normalize(vDir), normalize(vec3(0.4, 0.45, 0.8))), 0.0);
          c += vec3(0.85, 0.92, 1.0) * (pow(m, 900.0) * 3.0 + pow(m, 30.0) * 0.12) * n;
          // 2040: 하늘에 떠 있는 홀로 격자 띠
          float band = smoothstep(0.012, 0.0, abs(h - 0.32)) * 0.08;
          c += vec3(0.4, 0.9, 1.0) * band;
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(500, 32, 16), mat);
    this.sky.name = 'SKY_DOME';
    this.sky.renderOrder = -10;
    this.sky.frustumCulled = false;
    this.group.add(this.sky); // 본관 높이 기준(하늘은 카메라를 따라다닌다)
    this.scene.background = new THREE.Color(0x9fc2dc);
  }

  makeGround() {
    this.groundMat = new THREE.MeshStandardMaterial({ name: 'M_City_Ground', map: groundTexture(), roughness: 0.85 });
    const g = new THREE.Mesh(new THREE.CircleGeometry(520, 48), this.groundMat);
    g.rotation.x = -Math.PI / 2;
    g.position.y = -0.04;
    g.name = 'CITY_GROUND';
    this.city.add(g);
  }

  // ---------- 빌딩 + LED 전광판 ----------
  makeBuildings() {
    const r = rng(2040);
    const { map, emissive } = facadeTextures();
    const bodies = [], neon = [], bridges = [];
    const tints = [0xe9eef3, 0xbfd3e6, 0x8fa6bf, 0xd9cdb8, 0x6f8196].map((c) => new THREE.Color(c));
    const neonCols = [0x3fe6ff, 0xff4fd8, 0xffb547, 0x4dffa6].map((c) => new THREE.Color(c).multiplyScalar(2.2));
    const towers = [];
    for (let bx = -8; bx <= 8; bx++) {
      for (let bz = -8; bz <= 8; bz++) {
        const cx = bx * BLOCK, cz = bz * BLOCK;
        const d = Math.hypot(cx, cz);
        if (d < KEEP_OUT || d > 260) continue;
        if (Math.abs(cx - PLAZA.x) < PLAZA.w + 6 && cz < -20) continue; // 광장 축은 비운다
        const n = 1 + Math.floor(r() * 2);
        for (let k = 0; k < n; k++) {
          const w = 10 + r() * 12, dp = 10 + r() * 12;
          const x = cx + (r() - 0.5) * (BLOCK - w - 6), z = cz + (r() - 0.5) * (BLOCK - dp - 6);
          if (Math.hypot(x, z) < KEEP_OUT) continue;
          const dist = Math.hypot(x, z);
          const far = THREE.MathUtils.clamp((dist - KEEP_OUT) / 160, 0, 1);
          // 중간층 시점이라 가까운 빌딩은 눈높이(약 30 m)보다 높게, 전광판을 달 만큼 높게 세운다
          const h = 62 + r() * (70 + far * 120);
          const tint = tints[Math.floor(r() * tints.length)];
          const geo = new THREE.BoxGeometry(w, h, dp);
          scaleBoxUV(geo, w, h, dp);
          geo.translate(x, h / 2, z);
          bodies.push(paint(geo, tint));
          // 위로 갈수록 좁아지는 셋백 층
          if (h > 90 && r() < 0.6) {
            const h2 = h * (0.15 + r() * 0.2);
            const g2 = new THREE.BoxGeometry(w * 0.65, h2, dp * 0.65);
            scaleBoxUV(g2, w * 0.65, h2, dp * 0.65);
            g2.translate(x, h + h2 / 2, z);
            bodies.push(paint(g2, tint));
          }
          // 네온 모서리 띠
          if (r() < 0.4) {
            const col = neonCols[Math.floor(r() * neonCols.length)];
            for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
              const strip = new THREE.BoxGeometry(0.35, h, 0.35);
              strip.translate(x + (sx * w) / 2, h / 2, z + (sz * dp) / 2);
              neon.push(paint(strip, col));
            }
          }
          towers.push({ x, z, h, w, dp, dist });
        }
      }
    }
    // 이웃한 높은 빌딩 사이 하늘다리
    for (let i = 0; i < towers.length; i++) {
      const a = towers[i];
      if (a.h < 80) continue;
      const b = towers.find((t) => t !== a && t.h > 80 && Math.hypot(t.x - a.x, t.z - a.z) < 34 && Math.hypot(t.x - a.x, t.z - a.z) > 14);
      if (!b || r() < 0.5) continue;
      const y = Math.min(a.h, b.h) * (0.5 + r() * 0.3);
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      const g = new THREE.BoxGeometry(len, 2.2, 3);
      g.rotateY(Math.atan2(-(b.z - a.z), b.x - a.x));
      g.translate((a.x + b.x) / 2, y, (a.z + b.z) / 2);
      bridges.push(paint(g, new THREE.Color(0xdfe8ef)));
      const glow = new THREE.BoxGeometry(len, 0.2, 3.1);
      glow.rotateY(Math.atan2(-(b.z - a.z), b.x - a.x));
      glow.translate((a.x + b.x) / 2, y - 1.15, (a.z + b.z) / 2);
      neon.push(paint(glow, neonCols[0]));
    }
    this.towerMat = new THREE.MeshStandardMaterial({
      name: 'M_City_Tower', map, emissiveMap: emissive, emissive: 0xffffff, emissiveIntensity: 0.2,
      vertexColors: true, metalness: 0.45, roughness: 0.28, envMapIntensity: 1.2,
    });
    const towersMesh = new THREE.Mesh(mergeGeometries([...bodies, ...bridges]), this.towerMat);
    towersMesh.name = 'CITY_TOWERS';
    this.city.add(towersMesh);
    if (neon.length) {
      const nm = new THREE.Mesh(mergeGeometries(neon), new THREE.MeshBasicMaterial({ name: 'M_City_Neon', vertexColors: true, toneMapped: false }));
      nm.name = 'CITY_NEON';
      this.city.add(nm);
    }
    this.makeBoards(towers, r);
    this.makeShops(towers);
  }

  // 빌딩 벽에 전광판을 맞춰 붙인다(벽에 딱 붙은 격자, 칸 사이 0.5 m 틀). 눈높이에 몰리지 않게 낮은 띠 · 가운데(드문드문) · 높은 띠로 나눈다.
  // 본관에서 가까운 큰 빌딩 14채는 네 면 모두, 나머지는 본관을 보는 면에만 단다.
  makeBoards(towers, r) {
    const panels = [];
    const sorted = [...towers].sort((a, b) => a.dist - b.dist);
    sorted.forEach((t, rank) => {
      if (t.dist > 190) return;
      const mega = rank < 14;
      const faces = [
        { nx: 1, nz: 0, len: t.dp, off: t.w / 2, lat: 'z' }, { nx: -1, nz: 0, len: t.dp, off: t.w / 2, lat: 'z' },
        { nx: 0, nz: 1, len: t.w, off: t.dp / 2, lat: 'x' }, { nx: 0, nz: -1, len: t.w, off: t.dp / 2, lat: 'x' },
      ].filter((f) => mega || (f.nx !== 0 ? Math.sign(-t.x) === f.nx && Math.abs(t.x) > 8 : Math.sign(-t.z) === f.nz && Math.abs(t.z) > 8));
      for (const f of faces) {
        const cols = Math.max(1, Math.round(f.len / (mega ? 10 : 13)));
        const gap = 0.5, cw = (f.len - gap * (cols + 1)) / cols, ch = (cw * 9) / 16;
        // 눈높이(본관 창 높이)에 전광판이 빽빽하게 모이지 않도록 세 띠로 나눠 단다. 실제 도시처럼 낮은 곳 · 높은 곳에 많고 가운데는 드문드문.
        //  - 낮은 띠: 1층 상점가(8 m) 바로 위에 간판 한 줄
        //  - 가운데 띠(본관 눈높이 근처): 몇 장만 드문드문
        //  - 높은 띠: 빌딩 윗부분에 큰 화면 1~3줄 (키가 큰 빌딩만)
        const place = (lateral, py, bw, bh) => {
          const px = t.x + f.nx * (f.off + 0.18) + (f.lat === 'x' ? lateral : 0);
          const pz = t.z + f.nz * (f.off + 0.18) + (f.lat === 'z' ? lateral : 0);
          panels.push({ px, py, pz, nx: f.nx, nz: f.nz, bw, bh });
        };
        const row = (y, fill, stagger = false) => {
          for (let c = 0; c < cols; c++) {
            if (r() > fill) continue;
            const lateral = -f.len / 2 + gap + cw / 2 + c * (cw + gap);
            place(lateral, y + (stagger ? (r() - 0.5) * ch * 0.8 : 0), cw, ch);
          }
        };
        if (r() < 0.8) row(10 + r() * 2 + ch / 2, 0.75);
        row(ELEV - 6 + r() * 14 + ch / 2, mega ? 0.2 : 0.12, true);
        const topY = Math.max(ELEV + 24, t.h * 0.55) + r() * 6;
        const topRows = Math.min(mega ? 3 : 2, Math.floor((t.h - topY - 3) / (ch + gap)));
        if (topRows > 0) {
          if (mega && topRows >= 2 && r() < 0.2) {
            // 윗부분 전체를 한 장으로 덮는 초대형 화면
            const bh = topRows * (ch + gap) - gap;
            place(0, topY + bh / 2, f.len - gap * 2, bh);
          } else {
            for (let rw = 0; rw < topRows; rw++) row(topY + rw * (ch + gap) + ch / 2, 0.8);
          }
        }
      }
    });
    const N = panels.length;
    this.adAtlas = new AdAtlas();
    this.adMat = adMaterial(this.adAtlas.texture);
    const geo = new THREE.PlaneGeometry(1, 1);
    const phase = new Float32Array(N), period = new Float32Array(N), seed = new Float32Array(N), aspect = new Float32Array(N);
    const mesh = new THREE.InstancedMesh(geo, this.adMat, N);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), zAxis = new THREE.Vector3(0, 0, 1), nrm = new THREE.Vector3();
    panels.forEach((b, i) => {
      // 평면의 앞면(+Z)이 벽 바깥 방향(nx,nz)을 보게
      q.setFromUnitVectors(zAxis, nrm.set(b.nx, 0, b.nz));
      p.set(b.px, b.py, b.pz);
      s.set(b.bw, b.bh, 1);
      m.compose(p, q, s);
      mesh.setMatrixAt(i, m);
      phase[i] = r(); period[i] = 3.5 + r() * 4; seed[i] = Math.floor(r() * AD_COUNT); aspect[i] = b.bw / b.bh;
    });
    geo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phase, 1));
    geo.setAttribute('aPeriod', new THREE.InstancedBufferAttribute(period, 1));
    geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seed, 1));
    geo.setAttribute('aAspect', new THREE.InstancedBufferAttribute(aspect, 1));
    mesh.frustumCulled = false;
    mesh.name = 'CITY_LED_BOARDS';
    this.city.add(mesh);

    // 세로 전광판(빌딩 모서리에서 튀어나온 간판)과 위아래로 흐르는 글자 띠: 가까운 빌딩 몇 곳
    this.tickers = [];
    const eye = ELEV + 2;
    const near = sorted.filter((t) => t.dist < 120).slice(0, 14);
    const colors = [0xff4fd8, 0x3fe6ff, 0xffb547, 0x4dffa6, 0xff6a5c];
    near.forEach((t, i) => {
      const tex = tickerTexture(i);
      const h = 26 + r() * 20;
      const mat = tickerMaterial(tex, colors[i % colors.length]);
      const sx = Math.sign(-t.x) || 1, sz = Math.sign(-t.z) || 1;
      const blade = new THREE.Mesh(new THREE.PlaneGeometry(3.2, h), mat);
      blade.position.set(t.x + sx * (t.w / 2 + 1.0), Math.min(t.h - h / 2 - 1, eye + 8 + r() * 12), t.z + sz * (t.dp / 2 + 1.0));
      blade.lookAt(blade.position.x + sx, blade.position.y, blade.position.z + sz);
      blade.name = `CITY_TICKER_${i}`;
      this.city.add(blade);
      this.tickers.push({ tex, speed: 0.06 + r() * 0.08 });
    });
  }
  // ---------- 1층 상점가 ----------
  // 모든 빌딩 밑에 높이 8 m의 상점층(차양 · 간판 · 쇼윈도 · 윗층 창)을 두른다. 정면 텍스처 4종을 돌려 쓴다.
  makeShops(towers) {
    const variants = [0, 1, 2, 3].map((v) => shopTextures(v));
    this.shopMats = variants.map((tx, i) => new THREE.MeshStandardMaterial({
      name: `M_City_Shop_${i}`, map: tx.map, emissiveMap: tx.emissive, emissive: 0xffffff, emissiveIntensity: 0.5, roughness: 0.6, metalness: 0.1,
    }));
    const groups = [[], [], [], []];
    towers.forEach((t, i) => {
      const w = t.w + 2.2, d = t.dp + 2.2, h = 8;
      const geo = new THREE.BoxGeometry(w, h, d);
      scaleBoxUV(geo, w, h, d, 16, 8);
      geo.translate(t.x, h / 2, t.z);
      groups[i % 4].push(geo);
    });
    groups.forEach((gs, i) => {
      if (!gs.length) return;
      const mesh = new THREE.Mesh(mergeGeometries(gs), this.shopMats[i]);
      mesh.name = `CITY_SHOPS_${i}`;
      this.city.add(mesh);
    });
  }

  // ---------- 거리: 가로등 · 가로수 · 횡단보도 · 도로 위 자동차 ----------
  makeStreet() {
    const r = rng(777);
    const lines = [];
    for (let k = -6; k <= 5; k++) lines.push(k * BLOCK + BLOCK / 2); // 거리 중심선
    const inHall = (x, z) => Math.hypot(x, z) < KEEP_OUT - 6;
    const dummy = new THREE.Object3D();

    // Separate asphalt, curbs and dashed lanes from the stone pedestrian surface.
    const asphalt = [], curbs = [], markings = [];
    for (const L of lines) for (const turn of [false, true]) {
      const strip = (width, height, length, offset, y, along = 0) => {
        const geo = new THREE.BoxGeometry(width, height, length);
        geo.translate(L + offset, y, along);
        if (turn) geo.rotateY(Math.PI / 2);
        return geo;
      };
      asphalt.push(strip(8, 0.02, 320, 0, -0.015));
      for (const side of [-1, 1]) curbs.push(strip(0.22, 0.12, 320, side * 4.25, 0));
      for (let z = -155; z < 155; z += 6) {
        if (lines.some(cross => Math.abs(z - cross) < 6)) continue;
        markings.push(strip(0.1, 0.025, 2.2, 0, 0.005, z));
      }
    }
    for (const [geos, color] of [[asphalt, 0x536570], [curbs, 0xd2d9d1], [markings, 0xcdd5cd]]) {
      this.city.add(new THREE.Mesh(mergeGeometries(geos), new THREE.MeshStandardMaterial({ color, roughness: 0.9 })));
    }

    // 가로등: 기둥 + 불빛. 거리 양쪽 인도에 14 m마다
    const poleGeo = new THREE.CylinderGeometry(0.1, 0.14, 6.2, 6); poleGeo.translate(0, 3.1, 0);
    const lampGeo = new THREE.SphereGeometry(0.36, 8, 6); lampGeo.translate(0, 6.35, 0);
    const spots = [];
    for (const L of lines) {
      for (let s = -150; s <= 150; s += 14) {
        for (const side of [-5.2, 5.2]) {
          const a = [L + side, s], b = [s, L + side];
          if (!inHall(a[0], a[1])) spots.push(a);
          if (!inHall(b[0], b[1])) spots.push(b);
        }
      }
    }
    this.lampMat = new THREE.MeshBasicMaterial({ color: 0x666666, toneMapped: false });
    const poles = new THREE.InstancedMesh(poleGeo, new THREE.MeshStandardMaterial({ color: 0x59636d, roughness: 0.6, metalness: 0.5 }), spots.length);
    const lamps = new THREE.InstancedMesh(lampGeo, this.lampMat, spots.length);
    spots.forEach(([x, z], i) => { dummy.position.set(x, 0, z); dummy.updateMatrix(); poles.setMatrixAt(i, dummy.matrix); lamps.setMatrixAt(i, dummy.matrix); });
    poles.frustumCulled = lamps.frustumCulled = false;
    poles.name = 'STREET_POLES'; lamps.name = 'STREET_LAMPS';
    this.city.add(spatialInstances(poles), spatialInstances(lamps, { lowGeometry: new THREE.SphereGeometry(0.36, 6, 4).translate(0, 6.35, 0) }));

    // 가로수: 줄기 + 둥근 잎(색 변주). 가로등 사이 인도에 16 m마다
    const trunk = new THREE.CylinderGeometry(0.16, 0.2, 2.2, 6); trunk.translate(0, 1.1, 0);
    const crowns = [], lowCrowns = [];
    for (let i = 0; i < 5; i++) {
      const crown = new THREE.IcosahedronGeometry(1.08, 1);
      const a = i * 2.4;
      crown.scale(1, 1.18, 0.9);
      crown.translate(Math.cos(a) * 0.65, 3.1 + (i % 3) * 0.48, Math.sin(a) * 0.65);
      crowns.push(crown);
      const low = new THREE.IcosahedronGeometry(1.08, 0);
      low.scale(1, 1.18, 0.9);
      low.translate(Math.cos(a) * 0.65, 3.1 + (i % 3) * 0.48, Math.sin(a) * 0.65);
      lowCrowns.push(low);
    }
    const crown = mergeGeometries(crowns);
    const treeGeo = mergeGeometries([paint(trunk.toNonIndexed(), new THREE.Color(0x70634e)), paint(crown, new THREE.Color(1, 1, 1))]);
    const tspots = [];
    for (const L of lines) {
      for (let s = -146; s <= 146; s += 16) {
        for (const side of [-4.2, 4.2]) {
          const a = [L + side, s + 7], b = [s + 7, L + side];
          if (!inHall(a[0], a[1])) tspots.push(a);
          if (!inHall(b[0], b[1])) tspots.push(b);
        }
      }
    }
    const trees = new THREE.InstancedMesh(treeGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), tspots.length);
    const greens = [0x58785e, 0x71896a, 0x496c59, 0x88986d, 0xa29b73].map((c) => new THREE.Color(c));
    tspots.forEach(([x, z], i) => { dummy.position.set(x, 0, z); dummy.scale.setScalar(0.8 + r() * 0.5); dummy.updateMatrix(); trees.setMatrixAt(i, dummy.matrix); trees.setColorAt(i, greens[Math.floor(r() * greens.length)]); });
    trees.frustumCulled = false; trees.name = 'STREET_TREES';
    const lowTreeGeo = mergeGeometries([paint(trunk.toNonIndexed(), new THREE.Color(0x70634e)), paint(mergeGeometries(lowCrowns), new THREE.Color(1, 1, 1))]);
    this.city.add(spatialInstances(trees, { lowGeometry: lowTreeGeo }));
    this.trees = trees;

    // 횡단보도: 교차로 네 방향 줄무늬
    const stripe = new THREE.BoxGeometry(0.55, 0.03, 3.4);
    const cw = [];
    for (const lx of lines) for (const lz of lines) {
      if (inHall(lx, lz) || Math.abs(lx) > 160 || Math.abs(lz) > 160) continue;
      for (const [dx, dz, rot] of [[0, 9, 0], [0, -9, 0], [9, 0, 1], [-9, 0, 1]]) {
        for (let k = -3; k <= 3; k++) cw.push([lx + dx + (rot ? 0 : k * 1.1), lz + dz + (rot ? k * 1.1 : 0), rot]);
      }
    }
    const cross = new THREE.InstancedMesh(stripe, new THREE.MeshBasicMaterial({ color: 0xdfe3e6 }), cw.length);
    this.crossMat = cross.material;
    cw.forEach(([x, z, rot], i) => { dummy.position.set(x, 0.02, z); dummy.rotation.set(0, rot ? Math.PI / 2 : 0, 0); dummy.scale.setScalar(1); dummy.updateMatrix(); cross.setMatrixAt(i, dummy.matrix); });
    cross.frustumCulled = false; cross.name = 'STREET_CROSSWALKS';
    this.city.add(cross);

    // 도로 위 자동차(택시 · 승용차 · 트럭): 거리 중심선을 따라 달린다. 오른쪽 차선, 양방향
    const body = new THREE.BoxGeometry(4.4, 1.0, 1.9); body.translate(0, 0.75, 0);
    const cab = new THREE.BoxGeometry(2.3, 0.8, 1.7); cab.translate(-0.2, 1.6, 0);
    const win = new THREE.BoxGeometry(2.35, 0.5, 1.72); win.translate(-0.2, 1.62, 0);
    const wheels = [[-1.4, -0.95], [-1.4, 0.95], [1.4, -0.95], [1.4, 0.95]].map(([x, z]) => { const g = new THREE.CylinderGeometry(0.38, 0.38, 0.3, 8); g.rotateX(Math.PI / 2); g.translate(x, 0.38, z); return paint(g, new THREE.Color(0.08, 0.08, 0.09)); });
    const carGeo = mergeGeometries([paint(body, new THREE.Color(1, 1, 1)), paint(cab, new THREE.Color(1, 1, 1)), paint(win, new THREE.Color(0.12, 0.16, 0.22)), ...wheels]);
    const lts = [];
    const hl = new THREE.BoxGeometry(0.1, 0.22, 1.5); hl.translate(2.2, 0.8, 0); lts.push(paint(hl, new THREE.Color(2.4, 2.4, 2.0)));
    const tl = new THREE.BoxGeometry(0.1, 0.22, 1.5); tl.translate(-2.2, 0.8, 0); lts.push(paint(tl, new THREE.Color(2.6, 0.2, 0.2)));
    const NC = 170;
    this.roadCars = new THREE.InstancedMesh(carGeo, new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.4, roughness: 0.4 }), NC);
    this.roadLights = new THREE.InstancedMesh(mergeGeometries(lts), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), NC);
    this.roadCars.frustumCulled = this.roadLights.frustumCulled = false;
    this.roadCars.name = 'ROAD_CARS';
    const paints = [0xf2c230, 0xf2c230, 0xf4f4f6, 0xc9ced4, 0x23262e, 0xd94f4f, 0x3f7fd9, 0x4fb286, 0xe58a3a].map((c) => new THREE.Color(c));
    this.roadState = [];
    for (let i = 0; i < NC; i++) {
      this.roadCars.setColorAt(i, paints[Math.floor(r() * paints.length)]);
      const axis = r() < 0.5 ? 'x' : 'z', L = lines[Math.floor(r() * lines.length)];
      const dir = r() < 0.5 ? 1 : -1;
      this.roadState.push({ axis, fixed: L + dir * (1.8 + r() * 1.2), s: -150 + r() * 300, v: dir * (7 + r() * 7) });
    }
    this.city.add(this.roadCars, this.roadLights);
  }
  // ---------- 광화문광장 ----------
  makePlaza(landmarks) {
    const len = PLAZA.z0 - PLAZA.z1;
    const plaza = new THREE.Mesh(new THREE.PlaneGeometry(PLAZA.w, len), new THREE.MeshStandardMaterial({ name: 'M_Plaza_Stone', map: plazaTexture(), roughness: 0.7 }));
    plaza.rotation.x = -Math.PI / 2;
    plaza.position.set(PLAZA.x, -0.02, (PLAZA.z0 + PLAZA.z1) / 2);
    plaza.name = 'GWANGHWAMUN_PLAZA';
    this.city.add(plaza);

    const place = (name, x, z, yaw = Math.PI) => {
      const o = landmarks?.getObjectByName(name);
      if (!o) return null;
      o.position.set(x, 0, z);
      o.rotation.set(0, yaw, 0); // glTF 정면 −Z → π 돌리면 남쪽(+Z, 본관 쪽)을 본다
      this.city.add(o);
      return o;
    };
    this.statue = place('YI_SUNSIN_STATUE', PLAZA.x, -56);
    place('TURTLE_SHIP', PLAZA.x, -43);
    place('GWANGHWAMUN_GATE', PLAZA.x, -132);

    // 동상 둘레를 도는 2040 홀로그램 고리
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x5ff0ff, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
    this.halo = new THREE.Group();
    for (const [rad, y] of [[4.6, 12.5], [3.6, 16.2]]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(rad, 0.07, 6, 80), ringMat);
      ring.rotation.x = Math.PI / 2 + 0.2;
      ring.position.y = y;
      this.halo.add(ring);
    }
    this.halo.position.set(PLAZA.x, 0, -56);
    this.city.add(this.halo);

    // 광장 양옆 나무줄(낮은 원뿔)과 뒤쪽 산(북악산 느낌)
    const trees = [];
    for (let z = PLAZA.z0 - 4; z > PLAZA.z1 + 10; z -= 7) {
      for (const sx of [-1, 1]) {
        const g = new THREE.ConeGeometry(1.6, 5, 7);
        g.translate(PLAZA.x + sx * (PLAZA.w / 2 - 2), 3.2, z);
        trees.push(paint(g, new THREE.Color(0x4f7f52)));
      }
    }
    const tr = new THREE.Mesh(mergeGeometries(trees), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }));
    tr.name = 'PLAZA_TREES';
    this.city.add(tr);
    const rr = rng(11);
    const hills = [];
    for (const [x, z, s, h] of [[-30, -330, 120, 95], [-130, -360, 140, 120], [90, -370, 150, 105], [220, -300, 110, 70], [-250, -280, 110, 80]]) {
      const g = new THREE.ConeGeometry(s, h, 9, 3);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        if (p.getY(i) > -h / 2 + 0.1 && p.getY(i) < h / 2 - 0.1) { p.setX(i, p.getX(i) * (0.85 + rr() * 0.3)); p.setZ(i, p.getZ(i) * (0.85 + rr() * 0.3)); }
      }
      g.computeVertexNormals();
      g.translate(x, h / 2 - 2, z);
      hills.push(paint(g, new THREE.Color(0x6f8a74)));
    }
    this.hillMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true });
    const hm = new THREE.Mesh(mergeGeometries(hills), this.hillMat);
    hm.name = 'CITY_MOUNTAINS';
    this.city.add(hm);
  }

  // ---------- 거리를 걸어 다니는 사람들 ----------
  // 몸(팔 포함) · 다리 · 머리를 따로 그려서 옷 색 · 바지 색 · 피부색이 사람마다 다르다. 한 번에 그리고, 매 프레임 위치만 갱신한다.
  makePeople() {
    const r = rng(404);
    const S = 1.12; // 멀리서도 보이도록 조금 크게
    const torso = new THREE.CapsuleGeometry(0.23, 0.26, 3, 8); torso.translate(0, 1.16, 0);
    const armL = new THREE.CapsuleGeometry(0.065, 0.39, 2, 6); armL.translate(-0.31, 1.12, 0);
    const armR = armL.clone(); armR.translate(0.62, 0, 0);
    const bodyGeo = mergeGeometries([torso, armL, armR]); bodyGeo.scale(S, S, S);
    const legA = new THREE.BoxGeometry(0.19, 0.86, 0.2); legA.translate(-0.12, 0.43, 0);
    const legB = legA.clone(); legB.translate(0.24, 0, 0);
    const legGeo = mergeGeometries([legA, legB]); legGeo.scale(S, S, S);
    const headGeo = new THREE.SphereGeometry(0.15, 8, 6); headGeo.translate(0, 1.64, 0); headGeo.scale(S, S, S);
    const N = 600;
    const mk = (geo) => new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: 0.9 }), N);
    this.peopleBody = mk(bodyGeo); this.peopleLegs = mk(legGeo); this.peopleHead = mk(headGeo);
    this.peopleParts = [this.peopleBody, this.peopleLegs, this.peopleHead];
    const clothes = [0x91675f, 0x577a91, 0xb7a47a, 0x628779, 0xe6e7de, 0x354852, 0x81788b, 0xaa866b, 0xb48c92, 0x58878a, 0x80876c, 0xc1c9c7].map((c) => new THREE.Color(c));
    const pants = [0x23262e, 0x2f4f8f, 0x4b4036, 0xc9ccd4, 0x1b1b1f, 0x5a6a3a, 0xf4f4f6].map((c) => new THREE.Color(c));
    const skins = [0xf3d2b8, 0xe2b48f, 0xc58c64, 0x8d5a3c, 0xf6dcc7].map((c) => new THREE.Color(c));
    for (let i = 0; i < N; i++) {
      this.peopleBody.setColorAt(i, clothes[Math.floor(r() * clothes.length)]);
      this.peopleLegs.setColorAt(i, pants[Math.floor(r() * pants.length)]);
      this.peopleHead.setColorAt(i, skins[Math.floor(r() * skins.length)]);
    }
    for (const m of this.peopleParts) { m.frustumCulled = false; this.city.add(m); }
    this.peopleBody.name = 'CITY_PEOPLE';
    this.walkers = [];
    for (let i = 0; i < N; i++) {
      // 거리: x = 15 + 30k 또는 z = 15 + 30k 선 위. 일부는 광장 축을 따라
      const kind = r();
      let axis, fixed, lo, hi;
      if (kind < 0.18) { axis = 'z'; fixed = PLAZA.x + (r() - 0.5) * 24; lo = PLAZA.z1 + 5; hi = PLAZA.z0 - 3; }
      else if (kind < 0.59) { axis = 'z'; fixed = (Math.floor(r() * 10) - 5) * BLOCK + BLOCK / 2 + (r() < 0.5 ? -1 : 1) * (5.5 + r() * 1.7); lo = -140; hi = 140; }
      else { axis = 'x'; fixed = (Math.floor(r() * 10) - 5) * BLOCK + BLOCK / 2 + (r() < 0.5 ? -1 : 1) * (5.5 + r() * 1.7); lo = -140; hi = 140; }
      const speed = (0.9 + r() * 0.9) * (r() < 0.5 ? 1 : -1);
      this.walkers.push({ axis, fixed, lo, hi, s: lo + r() * (hi - lo), speed, bob: r() * 6.28 });
    }
  }
  // ---------- 날아다니는 자동차 ----------
  makeCars() {
    const r = rng(99);
    // 차체(캡슐) + 유리 지붕 + 양옆 추진 팟
    const body = new THREE.CapsuleGeometry(0.85, 2.6, 4, 10);
    body.rotateX(Math.PI / 2);
    body.scale(1.15, 0.62, 1);
    const canopy = new THREE.SphereGeometry(0.75, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2);
    canopy.scale(1, 0.7, 1.6);
    canopy.translate(0, 0.35, -0.3);
    const pods = [-1, 1].map((s) => { const g = new THREE.CylinderGeometry(0.32, 0.32, 1.6, 10); g.rotateX(Math.PI / 2); g.translate(s * 1.25, -0.1, 0.6); return g; });
    const white = new THREE.Color(1, 1, 1);
    const carGeo = mergeGeometries([paint(body, white), paint(canopy, new THREE.Color(0.25, 0.35, 0.45)), ...pods.map((g) => paint(g, new THREE.Color(0.55, 0.6, 0.66)))]);
    // 빛: 뒤쪽 빨간 띠 + 앞쪽 하늘색 띠 + 추진 팟 끝
    const lights = [];
    const tail = new THREE.BoxGeometry(1.6, 0.14, 0.08); tail.translate(0, 0.05, 2.15); lights.push(paint(tail, new THREE.Color(3, 0.25, 0.25)));
    const head = new THREE.BoxGeometry(1.2, 0.1, 0.08); head.translate(0, 0.05, -2.15); lights.push(paint(head, new THREE.Color(1.6, 2.6, 3)));
    for (const s of [-1, 1]) { const t = new THREE.CircleGeometry(0.26, 10); t.translate(s * 1.25, -0.1, 1.41); lights.push(paint(t, new THREE.Color(0.6, 2.2, 3.2))); }
    const lightGeo = mergeGeometries(lights);

    const N = 64;
    this.cars = new THREE.InstancedMesh(carGeo, new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.6, roughness: 0.25 }), N);
    this.carLights = new THREE.InstancedMesh(lightGeo, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), N);
    this.cars.name = 'FLYING_CARS';
    this.carLights.name = 'FLYING_CAR_LIGHTS';
    this.cars.frustumCulled = this.carLights.frustumCulled = false;
    const paints = [0xf2f4f7, 0x2b6cb0, 0xe2362c, 0x1f2933, 0xf39a1e, 0x2fb37a, 0xb7c2cc].map((c) => new THREE.Color(c));
    for (let i = 0; i < N; i++) this.cars.setColorAt(i, paints[Math.floor(r() * paints.length)]);

    // 하늘길: 본관(지상 ELEV m 위) 눈높이 근처를 빙 도는 고리들 + 창문 가까이 스쳐 가는 낮은 길. y는 지상 기준
    const lane = (cx, cz, rx, rz, y, wob, n = 10) => {
      const pts = [];
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2;
        pts.push(new THREE.Vector3(cx + Math.cos(a) * rx * (0.9 + r() * 0.2), y + (r() - 0.5) * wob, cz + Math.sin(a) * rz * (0.9 + r() * 0.2)));
      }
      const c = new THREE.CatmullRomCurve3(pts, true, 'centripetal');
      c.arcLengthDivisions = 400;
      c.len = c.getLength();
      return c;
    };
    this.lanes = [
      lane(0, 0, 44, 40, ELEV + 3, 3, 12), // 창문 바로 앞
      lane(0, -4, 60, 56, ELEV + 10, 6),
      lane(10, 0, 95, 80, ELEV + 22, 10),
      lane(-30, -60, 70, 110, ELEV + 36, 12),
      lane(0, 0, 150, 140, ELEV + 50, 16),
      lane(40, 30, 120, 90, ELEV - 6, 8),
    ];
    // 각 길 위에 빛나는 점선(교통 유도선)
    const dots = [];
    for (const c of this.lanes) {
      const n = Math.floor(c.len / 6);
      for (let k = 0; k < n; k++) dots.push(c.getPointAt(k / n));
    }
    const dg = new THREE.BufferGeometry().setFromPoints(dots);
    const dm = new THREE.Points(dg, new THREE.PointsMaterial({ color: 0x8ff4ff, size: 0.6, transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false }));
    dm.name = 'SKY_LANE_MARKERS';
    this.city.add(dm);

    this.carState = [];
    for (let i = 0; i < N; i++) {
      const li = i % this.lanes.length;
      const v = 14 + r() * 18; // m/s
      this.carState.push({ lane: this.lanes[li], u: r(), du: (r() < 0.5 ? 1 : -1) * v / this.lanes[li].len, bob: r() * 6.28, lift: (r() - 0.5) * 4 });
    }
    this.city.add(this.cars, this.carLights);
  }

  // 게임 속 시각(분)에 맞춰 하늘 · 창문 불빛 · 전광판 밝기를 바꾼다. 낮(9~16:30) → 저녁노을(~19:00) → 밤(20:00~)
  setTime(minutes) {
    const day = 1 - smooth(16.5 * 60, 20 * 60, minutes);
    const warm = smooth(16 * 60, 18.5 * 60, minutes) * (1 - smooth(18.5 * 60, 20 * 60, minutes));
    const night = 1 - day;
    this.light.day = day;
    this.light.warm = warm;
    this.sky.material.uniforms.uDay.value = day;
    this.sky.material.uniforms.uWarm.value = warm;
    // 밤에는 빌딩 벽 · 땅이 어두워지고 창문 불빛과 전광판이 더 눈에 띈다. 저녁노을에는 따뜻한 빛이 돈다
    this.towerMat.color.setScalar(1 - 0.8 * night - 0.1 * warm);
    this.towerMat.emissiveIntensity = 0.2 + 1.5 * night + 0.3 * warm;
    this.adMat.uniforms.uGlow.value = 1.1 + 0.9 * night + 0.2 * warm;
    this.groundMat.color.setScalar(1 - 0.75 * night - 0.1 * warm);
    this.hillMat.color.setScalar(1 - 0.8 * night);
    for (const part of this.peopleParts) part.material.color.setScalar(1 - 0.45 * night);
    // 상점 간판 · 쇼윈도 · 가로등은 밤에 켜진다
    for (const m of this.shopMats) m.emissiveIntensity = 0.45 + 1.4 * night + 0.3 * warm;
    this.lampMat.color.setRGB(0.4 + 2.8 * night + 1.0 * warm, 0.4 + 2.2 * night + 0.6 * warm, 0.4 + 1.2 * night);
    this.crossMat.color.setScalar(1 - 0.6 * night);
    this.trees.material.color.setScalar(1 - 0.6 * night);
  }

  update(dt) {
    this.time += dt;
    const t = this.time;
    this.adMat.uniforms.uTime.value = t;
    for (const k of this.tickers) k.tex.offset.y = (k.tex.offset.y + k.speed * dt) % 1;
    for (let i = 0; i < this.carState.length; i++) {
      const c = this.carState[i];
      c.u = (c.u + c.du * dt + 1) % 1;
      c.lane.getPointAt(c.u, _p);
      c.lane.getTangentAt(c.u, _t);
      if (c.du < 0) _t.negate();
      _p.y += c.lift + Math.sin(t * 1.3 + c.bob) * 0.35;
      // 차 앞(−Z)을 진행 방향으로, 회전 방향으로 살짝 기울인다
      _q.setFromUnitVectors(_fwd, _t.normalize());
      _m.compose(_p, _q, _one);
      this.cars.setMatrixAt(i, _m);
      this.carLights.setMatrixAt(i, _m);
    }
    this.cars.instanceMatrix.needsUpdate = true;
    this.carLights.instanceMatrix.needsUpdate = true;
    // 사람들: 거리를 따라 걷고, 끝에 닿으면 반대로 돌아선다
    for (let i = 0; i < this.walkers.length; i++) {
      const w = this.walkers[i];
      w.s += w.speed * dt;
      if (w.s > w.hi) { w.s = w.hi; w.speed = -Math.abs(w.speed); } else if (w.s < w.lo) { w.s = w.lo; w.speed = Math.abs(w.speed); }
      const x = w.axis === 'x' ? w.s : w.fixed, z = w.axis === 'x' ? w.fixed : w.s;
      const yaw = w.axis === 'x' ? (w.speed > 0 ? -Math.PI / 2 : Math.PI / 2) : (w.speed > 0 ? Math.PI : 0);
      _p.set(x, Math.abs(Math.sin(t * 5 + w.bob)) * 0.08, z);
      _q.setFromAxisAngle(_up, yaw);
      _m.compose(_p, _q, _one);
      for (const part of this.peopleParts) part.setMatrixAt(i, _m);
    }
    for (const part of this.peopleParts) part.instanceMatrix.needsUpdate = true;
    // 도로 위 자동차: 거리 중심선을 따라 달리고, 끝에 닿으면 반대편에서 다시 나온다
    for (let i = 0; i < this.roadState.length; i++) {
      const c = this.roadState[i];
      c.s += c.v * dt;
      if (c.s > 160) c.s = -160; else if (c.s < -160) c.s = 160;
      const x = c.axis === 'x' ? c.s : c.fixed, z = c.axis === 'x' ? c.fixed : c.s;
      const yaw = c.axis === 'x' ? (c.v > 0 ? 0 : Math.PI) : (c.v > 0 ? -Math.PI / 2 : Math.PI / 2); // 차 앞은 +X
      _p.set(x, 0, z);
      _q.setFromAxisAngle(_up, yaw);
      _m.compose(_p, _q, _one);
      this.roadCars.setMatrixAt(i, _m);
      this.roadLights.setMatrixAt(i, _m);
    }
    this.roadCars.instanceMatrix.needsUpdate = true;
    this.roadLights.instanceMatrix.needsUpdate = true;
    // 광고는 1초에 한 번쯤 칸 하나를 새 광고(새 브랜드)로 바꾼다
    this.adTimer = (this.adTimer ?? 0) + dt;
    if (this.adTimer > 0.9) { this.adTimer = 0; this.adAtlas.step(); }
    if (this.halo) this.halo.rotation.y = t * 0.25;
  }

  // 하늘 돔은 카메라를 따라다닌다(멀리 있는 것처럼). 하늘은 본관 높이 기준 그룹에 있다
  follow(camera) {
    this.sky.position.copy(camera.position);
  }
}

// 둥근 사각형 둘레 위 점들(step m 간격)과 그 점의 바깥 방향 yaw
function roundedRectPath({ x0, x1, z0, z1, r }, step) {
  const segs = [];
  const line = (ax, az, bx, bz) => segs.push({ kind: 'l', ax, az, bx, bz, len: Math.hypot(bx - ax, bz - az) });
  const arc = (cx, cz, a0) => segs.push({ kind: 'a', cx, cz, a0, len: (Math.PI / 2) * r });
  line(x0 + r, z1, x1 - r, z1); arc(x1 - r, z1 - r, Math.PI / 2);
  line(x1, z1 - r, x1, z0 + r); arc(x1 - r, z0 + r, 0);
  line(x1 - r, z0, x0 + r, z0); arc(x0 + r, z0 + r, -Math.PI / 2);
  line(x0, z0 + r, x0, z1 - r); arc(x0 + r, z1 - r, Math.PI);
  const out = [];
  for (const s of segs) {
    const n = Math.max(1, Math.round(s.len / step));
    for (let k = 0; k < n; k++) {
      const f = k / n;
      if (s.kind === 'l') {
        const x = s.ax + (s.bx - s.ax) * f, z = s.az + (s.bz - s.az) * f;
        out.push({ x, z, yaw: Math.atan2(s.bx - s.ax, s.bz - s.az) + Math.PI / 2 });
      } else {
        const a = s.a0 - f * (Math.PI / 2);
        out.push({ x: s.cx + Math.cos(a) * r, z: s.cz + Math.sin(a) * r, yaw: -a + Math.PI / 2 });
      }
    }
  }
  return out;
}

const _p = new THREE.Vector3();
const _t = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _m = new THREE.Matrix4();
const _one = new THREE.Vector3(1, 1, 1);
const _up = new THREE.Vector3(0, 1, 0);
const _fwd = new THREE.Vector3(0, 0, -1);
