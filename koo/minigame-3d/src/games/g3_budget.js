import { THREE, canvasTex, glow, std, prop, setScore, say, mission, endGame, toast, useEnv, gridFloor, keys, windowTex, mascotSprite, rayPlane, clamp, rnd, getTimeLeft, setTimeLeft, tune } from '../core.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// 임무 3 · 조달지원(합동토론회) — '세상에서 제일 어려운 게임' 방식 (원본 hardest.js 규칙·수치 그대로 이식)
// 모든 시뮬레이션은 원본의 픽셀 좌표(800x500 캔버스)로 계산하고, 화면에 그릴 때만 1 unit = 40px 로 환산한다.
const PX = 40, OX = 10, OZ = 6.25; // 월드 = 픽셀 / 40 - (400/40, 250/40)
const wX = (px) => px / PX - OX, wZ = (py) => py / PX - OZ;
const S = 16; // 사용자 요청: 가방과 충돌 영역을 함께 축소

const LEVELS = [
  {
    floors: [[50, 190, 110, 120], [160, 140, 440, 220], [600, 190, 140, 120]],
    start: [100, 250], goal: [600, 190, 140, 120],
    coins: [],
    balls: [[250, 165, 250, 335, 80, 0], [390, 335, 390, 165, 80, 0.5], [530, 165, 530, 335, 80, 0]],
    label: '레벨 1 · 쉬움 · 삭감 가위 피하기',
  },
  {
    // 2단계: ㄹ자로 꺾이는 긴 복도(폭 넉넉하게) · 법정 시설 3개
    floors: [[30, 60, 100, 100], [130, 60, 560, 84], [606, 60, 84, 210], [140, 186, 550, 84], [140, 186, 84, 214], [140, 316, 560, 84], [700, 296, 80, 124]],
    start: [80, 110], goal: [700, 296, 80, 124],
    coins: [[380, 102], [510, 228], [410, 358]],
    balls: [[250, 74, 250, 130, 85, 0], [370, 130, 370, 74, 85, 0.5], [490, 74, 490, 130, 85, 0],
      [618, 165, 678, 165, 85, 0],
      [270, 200, 270, 256, 85, 0], [390, 256, 390, 200, 85, 0.5], [510, 200, 510, 256, 85, 0],
      [152, 290, 212, 290, 85, 0],
      [270, 330, 270, 386, 85, 0], [390, 386, 390, 330, 85, 0.5], [510, 330, 510, 386, 85, 0]],
    label: '레벨 2 · 보통 · 긴 복도와 법정 시설 3개',
  },
  {
    // 3단계: 긴 복도 두 줄(위 · 아래)을 잇고, 복도마다 풍차 4개가 돌아간다. 날개 사이로 타이밍 맞게 지나간다.
    floors: [[30, 60, 100, 100], [130, 50, 600, 120], [640, 170, 90, 150], [130, 320, 600, 120], [30, 330, 100, 100]],
    start: [80, 110], goal: [30, 330, 100, 100],
    coins: [[310, 62], [490, 430], [310, 332]],
    mills: [[220, 110, 50, 0.9, 0, 4], [400, 110, 50, -0.9, 0.4, 4], [580, 110, 50, 0.9, 0.8, 4],
      [580, 380, 50, 0.9, 0, 4], [400, 380, 50, -0.9, 0.4, 4], [220, 380, 50, 0.9, 0.8, 4]], // [중심x, 중심y, 날개 길이, 초당 회전(rad), 시작 각도, 날개 수]
    balls: [[655, 195, 715, 195, 80, 0], [715, 260, 655, 260, 80, 0.5]],
    label: '레벨 3 · 조금 어려움 · 풍차 복도 두 줄',
  },
];
const NAME = ['소화 설비', '장애인 시설', '스프링클러'];
// 원본 기본값(파라미터)
const P = { time: 240, ballSpeed: 100, speed: 190 };

function labelTex(text, w = 256, h = 64, color = '#c8f0ff', bg = null) {
  return canvasTex(w, h, (x, ww, hh) => {
    if (bg) { x.fillStyle = bg; x.fillRect(0, 0, ww, hh); }
    x.fillStyle = color; x.font = '900 34px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.shadowColor = 'rgba(0,0,0,.8)'; x.shadowBlur = 6; x.fillText(text, ww / 2, hh / 2 + 2);
  });
}

export default {
  id: 'budget', title: '사업비 가방 지키기', titleHtml: '<em>사업비</em> 가방 지키기', sub: '법정 시설은 지키고, 삭감 가위는 피해 결재함으로!',
  intro: '<b>방향키 / WASD</b> (또는 <b>마우스를 누르고 있기</b>)로 사업비 가방을 움직여, 날아다니는 <b style="color:#ff6b78">삭감 가위</b>를 피하며 <b>법정 시설</b>(소화 설비·장애인 시설·스프링클러)을 모두 챙긴 뒤 <b>결재함</b>에 넣으세요.<br>가위에 닿으면 처음 자리로 돌아가고 법정 시설도 다시 놓여요. 3레벨을 모두 통과하면 끝!',
  time: 240,
  say: { d: '줄여도 되는 것과 절대 줄이면 안 되는 것을 구분해요!', n: '법정 시설을 모두 챙겨야 결재함에 넣을 수 있어요.' },
  layout: { d: 'left:20px;top:150px;display:none', n: 'left:20px;bottom:120px;transform:scale(.78);transform-origin:left bottom' },
  rightHtml: `<div class="pan stat"><div><small id="g3-lv">레벨 1 / 3</small><b id="g3-fac" style="font-size:22px">법정 시설 0 / 0</b></div><span class="ic">🧯 ♿ 🚿</span></div>
    <div class="pan stat"><div><small>실패</small><b id="g3-fail" style="font-size:22px">0회</b></div></div>`,
  keysHtml: '<kbd>↑↓←→</kbd> 또는 <kbd>WASD</kbd> 이동 · 마우스 누르고 있으면 그쪽으로 이동',
  missionTitle: '미션', mission: ['법정 시설 모두 챙기기', '삭감 가위·풍차에 닿지 않기', '결재함에 넣어 3레벨 통과'],
  bottomHtml: `<div id="g3-msg" style="position:fixed;left:0;right:0;top:130px;text-align:center;pointer-events:none;font:900 26px sans-serif;color:#ffe27a;text-shadow:0 2px 10px #000;opacity:0"></div>
    <div id="g3-flash" style="position:fixed;inset:0;pointer-events:none;background:#f00;opacity:0"></div>`,
  create(sc) {
    const { scene, camera } = sc;
    useEnv(0.2); tune({ s: 0.35, t: 0.9 });
    scene.background = new THREE.Color(0x050c20); scene.fog = new THREE.Fog(0x050c20, 30, 70);
    scene.add(new THREE.HemisphereLight(0x9ccaff, 0x201040, 0.5));
    const sun = new THREE.DirectionalLight(0xdcecff, 1.4); sun.position.set(-8, 22, 10); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 13, bottom: -13, near: 1, far: 60 }); scene.add(sun);

    // 바닥 밖 = 이동 불가 영역: 어두운 서버 도시(추락 연출 없음, 단지 길이 없는 공간)
    const abyss = new THREE.Mesh(new THREE.PlaneGeometry(120, 90), std(0x081430, { metalness: 0.8, roughness: 0.35 })); abyss.rotation.x = -Math.PI / 2; abyss.position.y = -2.6; abyss.receiveShadow = true; scene.add(abyss);
    scene.add(gridFloor(120, 0x2a8bff, -2.58));
    for (let i = 0; i < 46; i++) {
      const h = rnd(0.8, 2.0), w = rnd(0.8, 2.2);
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), new THREE.MeshStandardMaterial({ color: 0x0a1634, emissive: 0xffffff, emissiveMap: windowTex(i, 0.5), emissiveIntensity: 0.8 }));
      b.position.set(rnd(-26, 26), -2.6 + h / 2, rnd(-16, 16)); scene.add(b);
    }

    // 공용 재질/텍스처
    const tileTex = canvasTex(64, 64, (x, w, h) => {
      x.fillStyle = '#c9d6ee'; x.fillRect(0, 0, w, h);
      x.fillStyle = '#d8e3f6'; x.fillRect(2, 2, w - 4, h - 4);
      x.strokeStyle = '#9fb2d4'; x.lineWidth = 3; x.strokeRect(0, 0, w, h);
    });
    tileTex.wrapS = tileTex.wrapT = THREE.RepeatWrapping;
    const mTile = new THREE.MeshStandardMaterial({ map: tileTex, color: 0x8196bd, roughness: 0.5, metalness: 0.25 });
    const mStart = new THREE.MeshStandardMaterial({ map: tileTex, color: 0x74b896, roughness: 0.5, metalness: 0.25 });
    const mGoal = new THREE.MeshStandardMaterial({ map: tileTex, color: 0xcfa862, roughness: 0.5, metalness: 0.25, emissive: 0xffa010, emissiveIntensity: 0.18 });
    const mBody = new THREE.MeshStandardMaterial({ color: 0x0f2a55, emissive: 0x1aa0ff, emissiveIntensity: 0.9, roughness: 0.4, metalness: 0.6 });
    const mArmA = new THREE.MeshStandardMaterial({ color: 0xef476f, emissive: 0xef476f, emissiveIntensity: 0.35, roughness: 0.4 });
    const mArmB = new THREE.MeshStandardMaterial({ color: 0xffd166, emissive: 0xffa010, emissiveIntensity: 0.35, roughness: 0.4 });
    const mHub = std(0xeaf2ff, { roughness: 0.3 });
    const mFan = new THREE.MeshBasicMaterial({ color: 0xff2e3e, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false, toneMapped: false });
    const mCube = new THREE.MeshPhysicalMaterial({ color: 0x4ad2ff, transparent: true, opacity: 0.16, roughness: 0.1, metalness: 0, emissive: 0x1aa0ff, emissiveIntensity: 0.35, depthWrite: false });
    const mRing = glow(0x25e3ff, 0.65);
    const mFloorLbl = (tex) => new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false, depthWrite: false });
    const fanGeo = (() => { const g = new THREE.BufferGeometry(); const L = 1.9, A = 0.5, n = 12, v = [0, 0, 0]; for (let k = 0; k <= n; k++) { const a = -A + (2 * A * k) / n; v.push(Math.cos(a) * L, 0, Math.sin(a) * L); } const idx = []; for (let k = 1; k <= n; k++) idx.push(0, k, k + 1); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(idx); return g; })();
    const armGeo = new THREE.BoxGeometry(1, 0.22, 0.33), hubGeo = new THREE.CylinderGeometry(0.28, 0.3, 0.5, 20), hubTop = new THREE.CylinderGeometry(0.12, 0.12, 0.08, 16);
    const cubeGeo = new THREE.BoxGeometry(0.95, 1.2, 0.95), ringGeo = new THREE.TorusGeometry(0.6, 0.035, 8, 40);
    const iconTex = ['♿', '🚿'].map((ch) => canvasTex(128, 128, (x, w, h) => { x.fillStyle = '#1d6fe0'; x.fillRect(0, 0, w, h); x.strokeStyle = '#fff'; x.lineWidth = 6; x.strokeRect(5, 5, w - 10, h - 10); x.font = '84px "Segoe UI Emoji","Apple Color Emoji",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.fillText(ch, w / 2, h / 2 + 6); }));
    const nameTex = NAME.map((n) => labelTex(n, 256, 64, '#c8ffe0'));


    // ===== 장식 전용 공용 재질/텍스처(게임 로직과 무관) =====
    const PATHS = [ // 바닥 안내 화살표 경로(px)
      [[100, 250], [600, 250], [670, 250]],
      [[80, 110], [648, 102], [648, 228], [182, 228], [182, 358], [740, 358]],
      [[80, 110], [685, 110], [685, 380], [80, 380]],
    ];
    const slabTex = canvasTex(64, 64, (x, w, h) => { x.fillStyle = '#1b2d52'; x.fillRect(0, 0, w, h); x.fillStyle = '#213764'; x.fillRect(2, 2, w - 4, h - 4); x.strokeStyle = '#2f5aa0'; x.lineWidth = 2; x.strokeRect(0, 0, w, h); });
    slabTex.wrapS = slabTex.wrapT = THREE.RepeatWrapping;
    const mSlab = new THREE.MeshStandardMaterial({ map: slabTex, color: 0x9db4dc, roughness: 0.6, metalness: 0.3 });
    const mGlassW = new THREE.MeshStandardMaterial({ color: 0x4ac8ff, transparent: true, opacity: 0.2, roughness: 0.1, metalness: 0.2, emissive: 0x1aa0ff, emissiveIntensity: 0.25, depthWrite: false });
    const mRail = std(0x16223f, { roughness: 0.4, metalness: 0.7 });
    const mLine = glow(0x25c8ff, 0.7), mCap = glow(0xffb640, 0.7);
    const mDesk = std(0x8794b0, { roughness: 0.5 }), mDark = std(0x1c2742, { roughness: 0.5 }), mCab = std(0x76839f, { roughness: 0.5 }), mPaper = std(0xe0e8f4, { roughness: 0.7, metalness: 0.05 });
    const mLeaf = std(0x2f9e5b, { roughness: 0.75, metalness: 0, flatShading: true }), mPot = std(0xdfe8f5, { roughness: 0.5 }), mSofa = std(0x1d2a46, { roughness: 0.8, metalness: 0.1 });
    const mScreen = glow(0x2aa0ff, 0.5), mAmber = glow(0xffb040, 0.55), mCyanL = glow(0x25c8ff, 0.55), mGreenL = glow(0x40ff90, 0.5);
    const mWater = new THREE.MeshStandardMaterial({ color: 0x6ad0ff, transparent: true, opacity: 0.5, roughness: 0.1, depthWrite: false });
    const mArrow = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x25c8ff).multiplyScalar(0.6), transparent: true, opacity: 0.7, depthWrite: false, toneMapped: false });
    const dashGeo = new THREE.PlaneGeometry(0.34, 0.07); dashGeo.rotateX(-Math.PI / 2);
    const chevGeo = (() => { const sh = new THREE.Shape(); sh.moveTo(0.24, 0); sh.lineTo(-0.1, 0.22); sh.lineTo(-0.02, 0); sh.lineTo(-0.1, -0.22); sh.closePath(); const g = new THREE.ShapeGeometry(sh); g.rotateX(-Math.PI / 2); return g; })();
    const glowTex = canvasTex(128, 128, (x, w, h) => { const g = x.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2); g.addColorStop(0, 'rgba(255,200,90,0.9)'); g.addColorStop(0.5, 'rgba(255,160,40,0.35)'); g.addColorStop(1, 'rgba(255,140,20,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); });
    const mGoalGlow = new THREE.MeshBasicMaterial({ map: glowTex, color: new THREE.Color(0xffffff).multiplyScalar(0.6), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
    const mSpark = new THREE.PointsMaterial({ color: new THREE.Color(0xffc860).multiplyScalar(0.8), size: 3, sizeAttenuation: false, transparent: true, opacity: 0.85, depthWrite: false, toneMapped: false });
    const mEdge = new THREE.LineBasicMaterial({ color: new THREE.Color(0x4ad2ff).multiplyScalar(0.8), transparent: true, opacity: 0.75, toneMapped: false });
    const cubeEdgeGeo = new THREE.EdgesGeometry(cubeGeo);
    const signTex = (kind) => canvasTex(512, 256, (x, w, h) => {
      const bg = x.createLinearGradient(0, 0, w, h); bg.addColorStop(0, '#0e2c5e'); bg.addColorStop(1, '#0a1a3c'); x.fillStyle = bg; x.fillRect(0, 0, w, h);
      x.strokeStyle = 'rgba(80,200,255,.10)'; x.lineWidth = 1; for (let k = 0; k < h; k += 6) { x.beginPath(); x.moveTo(0, k); x.lineTo(w, k); x.stroke(); }
      x.strokeStyle = '#4ad2ff'; x.lineWidth = 6; x.strokeRect(6, 6, w - 12, h - 12);
      x.textBaseline = 'middle'; x.fillStyle = '#d6f0ff'; x.shadowColor = 'rgba(0,0,0,.7)'; x.shadowBlur = 6;
      const skyline = (y0) => { x.shadowBlur = 0; x.strokeStyle = 'rgba(110,210,255,.8)'; x.lineWidth = 3; for (let k = 0; k < 10; k++) { const bh = 30 + ((k * 37) % 60), bx = 40 + k * 44; x.strokeRect(bx, y0 - bh, 30, bh); } };
      if (kind === 'logo') {
        x.beginPath(); x.arc(110, h / 2, 62, 0, Math.PI * 2); x.fillStyle = '#fff'; x.fill();
        x.beginPath(); x.arc(110, h / 2, 50, Math.PI, 0); x.fillStyle = '#d8344a'; x.fill(); x.beginPath(); x.arc(110, h / 2, 50, 0, Math.PI); x.fillStyle = '#1f55c0'; x.fill();
        x.fillStyle = '#d6f0ff'; x.textAlign = 'left'; x.font = '900 78px sans-serif'; x.fillText('조달청', 200, 90);
        x.font = '700 28px sans-serif'; x.fillText('국민의 일상에 가치를 더하는', 190, 170); x.fillText('공공조달', 190, 208);
      } else if (kind === 'trans') {
        x.textAlign = 'left'; x.font = '900 46px sans-serif'; x.fillText('투명한 절차,', 30, 80); x.fillText('신뢰받는 공공조달', 30, 140);
        x.shadowBlur = 0; x.fillStyle = 'rgba(110,210,255,.85)'; for (let a = 0; a < 14; a++) for (let b = 0; b < 8; b++) { if (((a * 7 + b * 13) % 5) < 3) x.fillRect(300 + a * 14, 40 + b * 20, 6, 6); }
        x.fillStyle = '#ffd36a'; x.font = '700 26px sans-serif'; x.fillText('조달청 · 나라장터', 30, 210);
      } else if (kind === 'plat') {
        x.textAlign = 'left'; x.font = '700 30px sans-serif'; x.fillStyle = '#7dd8ff'; x.fillText('2040.06', 30, 50);
        x.fillStyle = '#d6f0ff'; x.font = '900 44px sans-serif'; x.fillText('디지털 조달플랫폼', 30, 105); x.fillText('고도화', 30, 160); skyline(235);
      } else {
        x.textAlign = 'left'; x.font = '900 48px sans-serif'; x.fillText('조달로 만드는', 30, 80); x.fillStyle = '#ffd36a'; x.fillText('더 나은 내일', 30, 140); skyline(235);
      }
    });
    const signTexs = { logo: signTex('logo'), trans: signTex('trans'), plat: signTex('plat'), fut: signTex('fut') };
    const mSignFace = (t) => new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(0xffffff).multiplyScalar(0.55), toneMapped: false });
    const mSignFrame = std(0x0d1a36, { roughness: 0.4, metalness: 0.7 });
    const dari = mascotSprite('d', 2.4); scene.add(dari);
    let arrowObjs = [], sparkPts = null, sparkBase = null;

    // ===== 성능: 가위/풍차 공용 재질·합친 지오메트리(인스턴싱) =====
    const mHousing = std(0x233d57, { metalness: 0.7, roughness: 0.3 }), mBlade = std(0x9ac8db, { metalness: 0.8, roughness: 0.25 });
    const mBladeEdge = glow(0x4ce8ff, 0.8), mGrip = std(0xb44f6c), mCore = glow(0xffbb53, 0.8), mWarn = glow(0xffcc20, 0.8);
    const _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _one = new THREE.Vector3(1, 1, 1), _m4 = new THREE.Matrix4(), _Y = new THREE.Vector3(0, 1, 0);
    const part = (geo, x, y, z, ry = 0, rx = 0) => { const g = geo.clone(); _m4.compose(_v.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, 0)), _one); g.applyMatrix4(_m4); return g; };
    const sides = [-1, 1];
    const scGeos = {
      housing: new THREE.SphereGeometry(0.22, 20, 12),
      blade: mergeGeometries(sides.map((sd) => part(new THREE.BoxGeometry(0.09, 0.06, 0.68), sd * 0.15, 0.02, -0.3, sd * 0.28))),
      edge: mergeGeometries(sides.map((sd) => part(new THREE.BoxGeometry(0.025, 0.07, 0.62), sd * 0.15, 0.025, -0.3, sd * 0.28))),
      grip: mergeGeometries(sides.map((sd) => part(new THREE.TorusGeometry(0.14, 0.045, 8, 24), sd * 0.19, 0, 0.3, 0, Math.PI / 2))),
      core: part(new THREE.SphereGeometry(0.08, 12, 8), 0, 0.2, 0),
      warn: new THREE.ConeGeometry(0.1, 0.22, 3),
    };
    const bakeMats = new Set([mTile, mStart, mGoal, mBody, mSlab, mGlassW, mRail, mLine, mCap, mDesk, mDark, mCab, mPaper, mLeaf, mPot, mSofa, mScreen, mAmber, mCyanL, mGreenL, mWater, mArrow, mSignFrame, mHub, mArmA]);
    let scIM = null, mlIM = null, mlArms = [];

    // 레벨 전용 객체 묶음
    let lvGroup = null, lvGeos = [];
    const own = (g) => { lvGeos.push(g); return g; };
    let coinObjs = [], ballObjs = [], millObjs = [], goalBox = null, hl = null, beam = null;

    // 상태(원본 변수 그대로, 좌표는 px)
    let lv = 0, p = { x: 0, y: 0 }, got = [], deaths = 0, cleared = 0, t = 0, msg = '', msgT = 0, flash = 0, wait = 0, waitTime = 0, pointer = null, down = false;

    const hero = new THREE.Group(); const body = prop('briefcase', 0.82); hero.add(body);
    const aura = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.025, 8, 40), mRing); aura.rotation.x = Math.PI / 2; aura.position.y = 0.04; hero.add(aura);
    const hlight = new THREE.PointLight(0x4ad2ff, 2.5, 7); hlight.position.y = 1.4; hero.add(hlight);
    scene.add(hero);
    let face = 0;

    const inside = (L, x, y) => L.floors.some(([fx, fy, fw, fh]) => x >= fx && x <= fx + fw && y >= fy && y <= fy + fh);
    const fits = (L, x, y) => inside(L, x + 1, y + 1) && inside(L, x + S - 1, y + 1) && inside(L, x + 1, y + S - 1) && inside(L, x + S - 1, y + S - 1);
    const ballPos = (b, tt = t) => {
      const [x1, y1, x2, y2, sp, ph] = b;
      if (!sp) return { x: x1, y: y1 };
      const len = Math.hypot(x2 - x1, y2 - y1);
      const k = ((tt * sp * (P.ballSpeed / 100)) / len + ph) % 2;
      const f = k <= 1 ? k : 2 - k;
      return { x: x1 + (x2 - x1) * f, y: y1 + (y2 - y1) * f };
    };

    const el = (id) => document.getElementById(id);
    const cache = {};
    const setTxt = (id, v) => { if (cache[id] === v) return; const e = el(id); if (e) { e.textContent = v; cache[id] = v; } };
    function setMsg(text, dur) { msg = text; msgT = dur; }
    function refreshHud() {
      setTxt('g3-lv', `레벨 ${Math.min(lv + 1, LEVELS.length)} / ${LEVELS.length}`);
      setTxt('g3-fac', `법정 시설 ${got.filter(Boolean).length} / ${got.length}`);
      setTxt('g3-fail', `${deaths}회`);
      const mo = String(Math.min(1, msgT * 3)), fo = String(flash * 0.5);
      if (cache.msg !== msg) { const m = el('g3-msg'); if (m) { m.textContent = msg; cache.msg = msg; } }
      if (cache.mo !== mo) { const m = el('g3-msg'); if (m) { m.style.opacity = mo; cache.mo = mo; } }
      if (cache.fo !== fo) { const f = el('g3-flash'); if (f) { f.style.opacity = fo; cache.fo = fo; } }
    }
    const score = () => clamp((cleared / LEVELS.length) * (1 - Math.min(0.45, deaths * 0.03)), 0, 1);
    const syncScore = () => setScore(Math.round(score() * 50));

    function clearLevel() {
      if (!lvGroup) return;
      lvGroup.traverse((o) => { if (o.isInstancedMesh) o.dispose(); });
      scene.remove(lvGroup); lvGeos.forEach((g) => g.dispose()); lvGeos = []; lvGroup = null; scIM = null; mlIM = null; mlArms = [];
    }
    function buildLevel(i) {
      clearLevel();
      const L = LEVELS[i];
      lvGroup = new THREE.Group(); scene.add(lvGroup);
      // 사무실 바닥 타일/복도
      L.floors.forEach(([x, y, w, h], k) => {
        const isG = L.goal[0] === x && L.goal[1] === y && L.goal[2] === w && L.goal[3] === h, isS = k === 0;
        const cx = wX(x + w / 2), cz = wZ(y + h / 2), ww = w / PX, hh = h / PX;
        const top = own(new THREE.PlaneGeometry(ww, hh)); top.rotateX(-Math.PI / 2); top.translate(cx, 0.001 * (k + 1), cz);
        const pos = top.attributes.position, uv = top.attributes.uv; for (let n = 0; n < pos.count; n++) uv.setXY(n, pos.getX(n), pos.getZ(n));
        const tm = new THREE.Mesh(top, isG ? mGoal : isS ? mStart : mTile); tm.receiveShadow = true; lvGroup.add(tm);
        const bm = new THREE.Mesh(own(new THREE.BoxGeometry(ww + 0.1, 0.3, hh + 0.1)), mBody); bm.position.set(cx, -0.17, cz); bm.receiveShadow = true; lvGroup.add(bm);
      });
      // 시작 자리 표시
      const s0 = L.floors[0];
      const sl = new THREE.Mesh(own(new THREE.PlaneGeometry(2.2, 0.55)), mFloorLbl(labelTex('사업 시작', 256, 64, '#7dffb0'))); sl.rotation.x = -Math.PI / 2; sl.position.set(wX(s0[0] + s0[2] / 2), 0.02, wZ(s0[1] + s0[3] - 14)); lvGroup.add(sl);
      // 결재함
      const [gx, gy, gw, gh] = L.goal; const gcx = wX(gx + gw / 2), gcz = wZ(gy + gh / 2);
      goalBox = new THREE.Group(); goalBox.position.set(gcx, 0, gcz);
      const tray = new THREE.Mesh(own(new THREE.BoxGeometry(1.5, 0.28, 1.1)), new THREE.MeshStandardMaterial({ color: 0xffb62e, metalness: 0.5, roughness: 0.3, emissive: 0xff9a10, emissiveIntensity: 0.6 })); tray.position.y = 0.14; tray.castShadow = true; goalBox.add(tray);
      const stackM = std(0xf4f7ff, { roughness: 0.6, metalness: 0.05 });
      { const pgs = []; for (let k = 0; k < 4; k++) pgs.push(part(new THREE.BoxGeometry(1.15, 0.05, 0.85), 0.02 * k, 0.31 + k * 0.055, 0.015 * k, (k - 1.5) * 0.06));
        const pp = new THREE.Mesh(own(mergeGeometries(pgs)), stackM); pp.castShadow = true; goalBox.add(pp); }
      const lb = new THREE.Mesh(own(new THREE.PlaneGeometry(1.5, 0.4)), new THREE.MeshBasicMaterial({ map: labelTex('결재함', 256, 64, '#ffd36a', '#0a1a3c'), toneMapped: false })); lb.position.set(0, 0.55, 0.57); lb.rotation.x = -0.5; goalBox.add(lb);
      beam = new THREE.Mesh(own(new THREE.CylinderGeometry(0.7, 0.7, 5, 24, 1, true)), new THREE.MeshBasicMaterial({ color: 0xffc040, transparent: true, opacity: 0.16, side: THREE.DoubleSide, toneMapped: false, depthWrite: false })); beam.position.y = 2.5; goalBox.add(beam);
      hl = new THREE.PointLight(0xffb040, 14, 9); hl.position.y = 2.2; goalBox.add(hl);
      const gg = new THREE.Mesh(own(new THREE.PlaneGeometry(4.6, 4.6)), mGoalGlow); gg.rotation.x = -Math.PI / 2; gg.position.y = 0.02; goalBox.add(gg);
      const sp = new Float32Array(30 * 3); sparkBase = [];
      for (let k = 0; k < 30; k++) { const a = rnd(0, 6.283), r = rnd(0.2, 1.3); sparkBase.push({ a, r, y: rnd(0, 3), v: rnd(0.25, 0.6) }); }
      const sg = own(new THREE.BufferGeometry()); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
      sparkPts = new THREE.Points(sg, mSpark); sparkPts.frustumCulled = false; goalBox.add(sparkPts);
      lvGroup.add(goalBox);
      // 법정 시설(투명 큐브 안에 아이콘)
      coinObjs = L.coins.map((cn, ci) => {
        const k = (ci + i) % 3; const g = new THREE.Group(); g.position.set(wX(cn[0]), 0, wZ(cn[1]));
        const inner = new THREE.Group(); g.add(inner);
        if (k === 0) { // 소화기
          const red = std(0xe02b2b, { roughness: 0.35, metalness: 0.3 });
          const b = new THREE.Mesh(own(new THREE.CylinderGeometry(0.14, 0.14, 0.5, 16)), red); b.position.y = 0.25; inner.add(b);
          const nk = new THREE.Mesh(own(new THREE.CylinderGeometry(0.06, 0.1, 0.12, 12)), std(0x222a38)); nk.position.y = 0.56; inner.add(nk);
          const hd = new THREE.Mesh(own(new THREE.BoxGeometry(0.22, 0.05, 0.07)), std(0x222a38)); hd.position.set(0.04, 0.64, 0); inner.add(hd);
          const hs = new THREE.Mesh(own(new THREE.TorusGeometry(0.1, 0.014, 6, 16, Math.PI * 1.3)), std(0x222a38)); hs.position.set(-0.14, 0.4, 0); inner.add(hs);
          inner.position.y = 0.2; inner.scale.setScalar(1.15);
        } else if (k === 1) { // 장애인 시설 표지
          const pl = new THREE.Mesh(own(new THREE.PlaneGeometry(0.6, 0.6)), new THREE.MeshBasicMaterial({ map: iconTex[0], side: THREE.DoubleSide, toneMapped: false })); pl.position.y = 0.55; inner.add(pl);
        } else { // 스프링클러
          const pipe = new THREE.Mesh(own(new THREE.CylinderGeometry(0.04, 0.04, 0.5, 10)), std(0xb8c4d8, { metalness: 0.8 })); pipe.position.y = 0.75; inner.add(pipe);
          const head = new THREE.Mesh(own(new THREE.CylinderGeometry(0.05, 0.09, 0.14, 12)), std(0xd04040)); head.position.y = 0.45; inner.add(head);
          const dfl = new THREE.Mesh(own(new THREE.CylinderGeometry(0.2, 0.2, 0.025, 20)), std(0xe8eef8, { metalness: 0.8 })); dfl.position.y = 0.34; inner.add(dfl);
          const sp = new THREE.Mesh(own(new THREE.ConeGeometry(0.34, 0.3, 20, 1, true)), new THREE.MeshBasicMaterial({ color: 0x6ad0ff, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false, toneMapped: false })); sp.position.y = 0.17; inner.add(sp);
        }
        const cube = new THREE.Mesh(cubeGeo, mCube); cube.position.y = 0.6; g.add(cube);
        const cedge = new THREE.LineSegments(cubeEdgeGeo, mEdge); cedge.position.y = 0.6; g.add(cedge);
        const ped = new THREE.Mesh(own(new THREE.CylinderGeometry(0.5, 0.58, 0.08, 6)), mRail); ped.position.y = 0.0; g.add(ped);
        const rg = new THREE.Mesh(ringGeo, mRing); rg.rotation.x = Math.PI / 2; rg.position.y = 0.04; g.add(rg);
        const nm = new THREE.Sprite(new THREE.SpriteMaterial({ map: nameTex[k], transparent: true, toneMapped: false, depthWrite: false })); nm.scale.set(1.5, 0.375, 1); nm.position.set(0, 1.55, 0); g.add(nm);
        lvGroup.add(g); return { g, inner, ci };
      });
      // 삭감 가위
      // 인스턴싱: 가위 본체 5부위 + 경고 범위 + 경고 삼각형 = 7 호출(가위 개수와 무관)
      const nb = L.balls.length;
      const mkIM = (geo, mat, n, cast = false) => { const im = new THREE.InstancedMesh(geo, mat, n); im.frustumCulled = false; im.castShadow = cast; lvGroup.add(im); return im; };
      scIM = { hs: mkIM(scGeos.housing, mHousing, nb), bl: mkIM(scGeos.blade, mBlade, nb), ed: mkIM(scGeos.edge, mBladeEdge, nb), gr: mkIM(scGeos.grip, mGrip, nb), co: mkIM(scGeos.core, mCore, nb), fan: mkIM(fanGeo, mFan, nb), warn: mkIM(scGeos.warn, mWarn, nb) };
      scIM.body = [scIM.hs, scIM.bl, scIM.ed, scIM.gr, scIM.co];
      ballObjs = L.balls.map((b) => ({ b, fanAng: 0 }));
      // 풍차
      millObjs = L.mills ?? [];
      { let nA = 0, nB = 0; millObjs.forEach((mi) => { nA += Math.ceil(mi[5] / 2); nB += Math.floor(mi[5] / 2); });
        mlIM = { A: mkIM(armGeo, mArmA, nA, true), B: mkIM(armGeo, mArmB, nB, true) }; mlArms = []; let ia = 0, ib = 0;
        millObjs.forEach((mi) => { for (let k = 0; k < mi[5]; k++) mlArms.push({ mi, k, im: k % 2 ? mlIM.B : mlIM.A, idx: k % 2 ? ib++ : ia++ }); }); }
      millObjs.forEach((mi) => {
        const [mx, my] = mi;
        const hub = new THREE.Mesh(hubGeo, mHub); hub.position.set(wX(mx), 0.25, wZ(my)); hub.castShadow = true; lvGroup.add(hub);
        const ht = new THREE.Mesh(hubTop, mArmA); ht.position.set(wX(mx), 0.52, wZ(my)); lvGroup.add(ht);
      });
      // 카메라 맞춤용 영역
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      L.floors.forEach(([x, y, w, h]) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x + w); y0 = Math.min(y0, y); y1 = Math.max(y1, y + h); });
      view = { cx: wX((x0 + x1) / 2), cz: wZ((y0 + y1) / 2), w: (x1 - x0) / PX, d: (y1 - y0) / PX, x0: wX(x0), x1: wX(x1), z0: wZ(y0), z1: wZ(y1) };
      decorate(L, i);
      bakeStatic(new Set([goalBox, ...coinObjs.map((c) => c.g)]));
      placeDyn(0, 0);
    }
    // 정적 메시를 (재질, 그림자 플래그)별로 하나의 지오메트리로 합친다
    function bakeStatic(skip) {
      lvGroup.updateMatrixWorld(true);
      const buckets = new Map(), rem = [];
      const walk = (o) => {
        if (skip.has(o)) return;
        if (o.isMesh && !o.isInstancedMesh && bakeMats.has(o.material)) {
          const key = o.material.uuid + (o.castShadow ? 'c' : '') + (o.receiveShadow ? 'r' : '');
          let bk = buckets.get(key); if (!bk) buckets.set(key, bk = { mat: o.material, cast: o.castShadow, recv: o.receiveShadow, list: [] });
          bk.list.push(o); rem.push(o);
        }
        for (const c of o.children) walk(c);
      };
      lvGroup.children.slice().forEach(walk);
      buckets.forEach((bk) => {
        const geos = bk.list.map((m) => { const g = m.geometry.clone(); for (const n of Object.keys(g.attributes)) if (n !== 'position' && n !== 'normal' && n !== 'uv') g.deleteAttribute(n); g.applyMatrix4(m.matrixWorld); return g; });
        const flat = geos.some((g) => !g.index) ? geos.map((g) => (g.index ? g.toNonIndexed() : g)) : geos;
        const merged = own(mergeGeometries(flat, false));
        geos.forEach((g) => g.dispose()); flat.forEach((g) => g.dispose());
        const mm = new THREE.Mesh(merged, bk.mat); mm.castShadow = bk.cast; mm.receiveShadow = bk.recv; mm.matrixAutoUpdate = false; lvGroup.add(mm);
      });
      rem.forEach((m) => { let o = m, par = m.parent; par.remove(o); while (par !== lvGroup && par.children.length === 0) { o = par; par = o.parent; par.remove(o); } });
    }
    // 가위/풍차 인스턴스 행렬 갱신(원래 개별 오브젝트에 하던 계산과 동일)
    function placeDyn(now, tt) {
      if (scIM) {
        ballObjs.forEach((o, i) => {
          const bp = ballPos(o.b, tt), bn = ballPos(o.b, tt + 0.02), x = wX(bp.x), z = wZ(bp.y);
          _m4.compose(_v.set(x, 0.35, z), _q.setFromAxisAngle(_Y, now * 6 + o.b[5] * 5), _one);
          for (const im of scIM.body) im.setMatrixAt(i, _m4);
          const hx = bn.x - bp.x, hz = bn.y - bp.y; if (Math.hypot(hx, hz) > 1e-4) o.fanAng = -Math.atan2(hz, hx);
          scIM.fan.setMatrixAt(i, _m4.compose(_v.set(x, 0.05, z), _q.setFromAxisAngle(_Y, o.fanAng), _one));
          scIM.warn.setMatrixAt(i, _m4.compose(_v.set(x, 1.15 + Math.sin(now * 5 + o.b[5]) * 0.05, z), _q.setFromEuler(_e.set(Math.PI, 0, 0)), _one));
        });
        scIM.body.forEach((im) => { im.instanceMatrix.needsUpdate = true; }); scIM.fan.instanceMatrix.needsUpdate = true; scIM.warn.instanceMatrix.needsUpdate = true;
      }
      if (mlIM) {
        for (const a of mlArms) {
          const [mx, my, len, spd, ph, arms] = a.mi, th = -(ph + tt * spd) - (a.k * Math.PI * 2) / arms, h = len / PX / 2;
          _m4.compose(_v.set(wX(mx) + Math.cos(th) * h, 0.35, wZ(my) - Math.sin(th) * h), _q.setFromAxisAngle(_Y, th), _one.set(len / PX, 1, 1));
          _one.set(1, 1, 1); a.im.setMatrixAt(a.idx, _m4);
        }
        mlIM.A.instanceMatrix.needsUpdate = true; mlIM.B.instanceMatrix.needsUpdate = true;
      }
    }
    // ===== 사무 공간 장식(이동 영역 바깥에만 배치, 충돌·규칙과 무관) =====
    function decorate(L, li) {
      const B = (par, w, h, d, mat, x, y, z, cast = false) => { const m = new THREE.Mesh(own(new THREE.BoxGeometry(w, h, d)), mat); m.position.set(x, y, z); if (cast) m.castShadow = true; m.receiveShadow = true; par.add(m); return m; };
      const C = (par, rt, rb, h, mat, x, y, z) => { const m = new THREE.Mesh(own(new THREE.CylinderGeometry(rt, rb, h, 16)), mat); m.position.set(x, y, z); par.add(m); return m; };
      const fl = L.floors.map(([x, y, w, h]) => ({ x0: wX(x), x1: wX(x + w), z0: wZ(y), z1: wZ(y + h) }));
      const distFl = (px, pz) => { let best = 1e9, bx = 0, bz = 0; for (const f of fl) { const cx = clamp(px, f.x0, f.x1), cz = clamp(pz, f.z0, f.z1), d = Math.hypot(px - cx, pz - cz); if (d < best) { best = d; bx = cx; bz = cz; } } return { d: best, bx, bz }; };
      // 1) 사무실 바닥판(바닥 타일 아래, 주변 전체)
      const sw = view.w + 8, sd = view.d + 8, slab = own(new THREE.PlaneGeometry(sw, sd)); slab.rotateX(-Math.PI / 2); slab.translate(view.cx, -0.34, view.cz);
      { const pos = slab.attributes.position, uv = slab.attributes.uv; for (let n = 0; n < pos.count; n++) uv.setXY(n, pos.getX(n), pos.getZ(n)); }
      const sm = new THREE.Mesh(slab, mSlab); sm.receiveShadow = true; lvGroup.add(sm);
      // 2) 유리 파티션(바닥 가장자리 중 이웃 바닥이 없는 구간)
      const inside = (x, y) => L.floors.some(([fx, fy, fw, fh]) => x >= fx && x <= fx + fw && y >= fy && y <= fy + fh);
      const wall = (cx, cz, len, alongX) => {
        const g = new THREE.Group(); g.position.set(cx, 0, cz);
        const gl = B(g, alongX ? len : 0.05, 0.42, alongX ? 0.05 : len, mGlassW, 0, 0.23, 0);
        B(g, alongX ? len : 0.12, 0.05, alongX ? 0.12 : len, mRail, 0, 0.025, 0);
        B(g, alongX ? len : 0.04, 0.03, alongX ? 0.04 : len, mLine, 0, 0.46, 0);
        lvGroup.add(g); return gl;
      };
      const STEP = 10, OFF = 0.13;
      L.floors.forEach(([x, y, w, h]) => {
        [[0, -1], [0, 1], [-1, 0], [1, 0]].forEach(([nx, ny]) => {
          const horiz = ny !== 0, n = horiz ? w : h; let s0 = -1;
          const flush = (a, b) => {
            const mid = (a + b) / 2, len = (b - a) / PX;
            const px = horiz ? x + mid : (nx > 0 ? x + w : x), py = horiz ? (ny > 0 ? y + h : y) : y + mid;
            const cx = wX(px) + nx * OFF, cz = wZ(py) + ny * OFF;
            wall(cx, cz, len, horiz);
            for (const e of [a, b]) { const ex = horiz ? wX(x + e) : cx, ez = horiz ? cz : wZ(y + e); B(lvGroup, 0.1, 0.6, 0.1, mCap, ex, 0.3, ez); }
          };
          for (let s = 0; s < n; s += STEP) {
            const e = Math.min(s + STEP, n), m = (s + e) / 2;
            const qx = horiz ? x + m : (nx > 0 ? x + w + 6 : x - 6), qy = horiz ? (ny > 0 ? y + h + 6 : y - 6) : y + m;
            const out = !inside(qx, qy);
            if (out && s0 < 0) s0 = s;
            if ((!out || e >= n) && s0 >= 0) { flush(s0, out ? e : s); s0 = -1; }
          }
        });
      });
      // 3) 홀로 간판(벽면)
      const signBoxes = [];
      const sign = (kind, w, h, x, z, ry) => {
        const g = new THREE.Group(); g.position.set(x, 1.55, z); g.rotation.order = 'YXZ'; g.rotation.y = ry; g.rotation.x = -0.3;
        B(g, w + 0.25, h + 0.25, 0.1, mSignFrame, 0, 0, -0.07);
        const f = new THREE.Mesh(own(new THREE.PlaneGeometry(w, h)), mSignFace(signTexs[kind])); f.position.z = 0.0; g.add(f);
        B(lvGroup, 0.1, 1.5, 0.1, mRail, x - Math.sin(ry) * 0 - w * 0.35 * Math.cos(ry), 0.4, z + w * 0.35 * Math.sin(ry));
        B(lvGroup, 0.1, 1.5, 0.1, mRail, x + w * 0.35 * Math.cos(ry), 0.4, z - w * 0.35 * Math.sin(ry));
        lvGroup.add(g);
        signBoxes.push({ x, z, hx: Math.abs(Math.cos(ry)) * (w / 2 + 0.3) + Math.abs(Math.sin(ry)) * 0.8, hz: Math.abs(Math.sin(ry)) * (w / 2 + 0.3) + Math.abs(Math.cos(ry)) * 0.8 });
      };
      const zb = view.z0 - 2.7, zf = view.z1 + 2.7;
      sign('logo', 5.2, 2.6, view.cx - view.w * 0.25, zb, 0);
      sign('trans', 5.2, 2.6, view.cx + view.w * 0.25, zb, 0);
      sign('plat', 4.2, 2.1, view.x1 + 2.7, view.cz, -Math.PI / 2);
      sign('fut', 4.2, 2.1, view.x0 - 2.7, view.cz, Math.PI / 2);
      // 4) 마스코트(우하단 구석 바닥 근처)
      dari.position.set(view.x1 - 1.6, -0.3, view.z1 + 1.4);
      const occ = [{ x: dari.position.x, z: dari.position.z, r: 1.3 }];
      // 5) 소품(이동 영역과 안 겹치게 바깥 1m 이상)
      const mk = {
        desk() { const g = new THREE.Group(); B(g, 1.3, 0.06, 0.65, mDesk, 0, 0.55, 0, true); B(g, 0.35, 0.5, 0.6, mDark, -0.45, 0.26, 0); B(g, 0.06, 0.5, 0.6, mDark, 0.6, 0.26, 0); B(g, 0.06, 0.18, 0.06, mDark, 0.1, 0.67, -0.15); B(g, 0.52, 0.3, 0.03, mScreen, 0.1, 0.88, -0.18); B(g, 0.3, 0.05, 0.22, mPaper, -0.35, 0.61, 0.05); C(g, 0.2, 0.2, 0.07, mDark, 0, 0.36, 0.7); B(g, 0.36, 0.4, 0.06, mDark, 0, 0.58, 0.9); return g; },
        cabinet() { const g = new THREE.Group(); B(g, 0.75, 1.15, 0.45, mCab, 0, 0.575, 0, true); B(g, 0.8, 0.04, 0.5, mDark, 0, 1.17, 0); B(g, 0.66, 0.03, 0.02, mAmber, 0, 0.9, 0.23); B(g, 0.66, 0.03, 0.02, mAmber, 0, 0.5, 0.23); return g; },
        plant() { const g = new THREE.Group(); C(g, 0.2, 0.16, 0.4, mPot, 0, 0.2, 0); [[0, 0.62, 0, 0.22], [0.1, 0.86, 0.05, 0.17], [-0.11, 0.78, -0.08, 0.15]].forEach(([a, b, c, r]) => { const m = new THREE.Mesh(own(new THREE.IcosahedronGeometry(r, 0)), mLeaf); m.position.set(a, b, c); m.castShadow = true; g.add(m); }); return g; },
        printer() { const g = new THREE.Group(); B(g, 0.7, 0.5, 0.5, mCab, 0, 0.25, 0, true); B(g, 0.55, 0.28, 0.42, mPaper, 0, 0.64, 0, true); B(g, 0.55, 0.04, 0.3, mDark, 0, 0.8, -0.04); B(g, 0.4, 0.02, 0.2, mPaper, 0, 0.82, 0.12); B(g, 0.06, 0.03, 0.03, mGreenL, 0.2, 0.68, 0.22); return g; },
        rack() { const g = new THREE.Group(); B(g, 0.6, 1.5, 0.55, mDark, 0, 0.75, 0, true); for (let k = 0; k < 6; k++) B(g, 0.5, 0.03, 0.02, k % 3 ? mCyanL : mAmber, 0, 0.3 + k * 0.2, 0.28); return g; },
        sofa() { const g = new THREE.Group(); B(g, 1.3, 0.3, 0.6, mSofa, 0, 0.15, 0, true); B(g, 1.3, 0.45, 0.16, mSofa, 0, 0.45, -0.22); B(g, 0.14, 0.4, 0.6, mSofa, -0.62, 0.3, 0); B(g, 0.14, 0.4, 0.6, mSofa, 0.62, 0.3, 0); return g; },
        papers() { const g = new THREE.Group(); B(g, 0.9, 0.5, 0.55, mDesk, 0, 0.25, 0, true); [[-0.25, 0.1, 0.0], [0.05, 0.14, 0.1], [0.28, 0.07, -0.05]].forEach(([a, hh, r], k) => { const m = B(g, 0.28, hh, 0.2, mPaper, a, 0.5 + hh / 2, r * 0.5); m.rotation.y = (k - 1) * 0.3; }); B(g, 0.22, 0.015, 0.14, mAmber, 0.1, 0.51, 0.18); return g; },
        cooler() { const g = new THREE.Group(); C(g, 0.18, 0.18, 0.55, mCab, 0, 0.275, 0); C(g, 0.14, 0.14, 0.34, mWater, 0, 0.72, 0); return g; },
      };
      const kinds = ['desk', 'plant', 'cabinet', 'plant', 'printer', 'desk', 'rack', 'plant', 'sofa', 'papers', 'cabinet', 'cooler'];
      let seed = li * 977 + 13; const rr = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
      let cnt = 0;
      for (let gx = view.x0 - 3.5; gx <= view.x1 + 3.5 && cnt < 70; gx += 1.45) for (let gz = view.z0 - 3.5; gz <= view.z1 + 3.5; gz += 1.45) {
        const px = gx + (rr() - 0.5) * 0.7, pz = gz + (rr() - 0.5) * 0.7, q = distFl(px, pz);
        if (q.d < 1.0 || q.d > 1.9) continue;
        if (signBoxes.some((b) => Math.abs(px - b.x) < b.hx + 0.5 && Math.abs(pz - b.z) < b.hz + 0.5)) continue;
        if (occ.some((o) => Math.hypot(px - o.x, pz - o.z) < (o.r ?? 1.25))) continue;
        const kd = kinds[Math.floor(rr() * kinds.length)], g = mk[kd]();
        g.position.set(px, -0.0, pz);
        g.rotation.y = Math.round(Math.atan2(q.bx - px, q.bz - pz) / (Math.PI / 2)) * (Math.PI / 2);
        if (pz > q.bz + 0.3) g.scale.setScalar(0.8); // 카메라 쪽 소품은 낮게
        lvGroup.add(g); occ.push({ x: px, z: pz }); cnt++;
      }
      // 6) 바닥 방향 안내(점선 + 화살표)
      arrowObjs = [];
      const pts = PATHS[li].map(([a, b]) => [wX(a), wZ(b)]); let acc = 0, k = 0;
      for (let n = 0; n < pts.length - 1; n++) {
        const [ax, az] = pts[n], [bx, bz] = pts[n + 1], len = Math.hypot(bx - ax, bz - az), ang = -Math.atan2(bz - az, bx - ax);
        for (let d = 0.5 - (acc % 0.7); d < len; d += 0.7, k++) {
          const f = d / len, px = ax + (bx - ax) * f, pz = az + (bz - az) * f;
          const m = new THREE.Mesh(k % 4 === 3 ? chevGeo : dashGeo, mArrow); m.position.set(px, 0.012, pz); m.rotation.y = ang; lvGroup.add(m);
        }
        acc += len;
      }
    }
    let view = { cx: 0, cz: 0, w: 18, d: 9 };

    function load(i) {
      const L = LEVELS[i];
      if (!lvGroup || lvGroup.userData.i !== i) { buildLevel(i); lvGroup.userData.i = i; }
      p = { x: L.start[0] - S / 2, y: L.start[1] - S / 2 };
      got = L.coins.map(() => false);
      coinObjs.forEach((c) => { c.g.visible = true; });
      mission(0, got.every(Boolean));
      setMsg(L.label, 2);
    }

    function die() {
      deaths += 1; flash = 0.35;
      load(lv);
      setMsg('부딪혔어요! 처음부터', 0.9);
      toast('가위에 닿았어요! 처음 자리로', 'bad'); say('n', '삭감 가위에 닿았어요! 법정 시설도 다시 놓였어요.');
      syncScore();
    }

    const fitCamera = (dt) => {
      const tanH = Math.tan((camera.fov * Math.PI) / 360), el = (58 * Math.PI) / 180;
      const dW = ((view.w / 2) * 1.2) / (tanH * camera.aspect), dD = ((view.d / 2) * Math.sin(el) * 1.35 + 0.9) / tanH;
      const d = Math.max(dW, dD, 14);
      const tx = view.cx, tz = view.cz + 0.6, k = dt === 0 ? 1 : Math.min(1, dt * 4);
      const px2 = tx, py2 = Math.sin(el) * d, pz2 = tz + Math.cos(el) * d;
      camera.position.x += (px2 - camera.position.x) * k; camera.position.y += (py2 - camera.position.y) * k; camera.position.z += (pz2 - camera.position.z) * k;
      camera.lookAt(tx, 0, tz);
    };

    const onUp = () => { down = false; pointer = null; };
    addEventListener('pointerup', onUp);
    camera.fov = 38; camera.updateProjectionMatrix();
    load(0);
    fitCamera(0);
    syncScore();

    function animate(dt, now) {
      // 가방
      hero.position.set(wX(p.x + S / 2), 0, wZ(p.y + S / 2));
      aura.rotation.z += dt * 2;
      beam && (beam.material.opacity = 0.13 + Math.sin(now * 3) * 0.04);
      mArrow.opacity = 0.55 + Math.sin(now * 4) * 0.2; mGoalGlow.opacity = 0.8 + Math.sin(now * 2.5) * 0.2;
      dari.position.y = -0.3 + Math.abs(Math.sin(now * 1.6)) * 0.05;
      if (sparkPts && sparkBase) { const a = sparkPts.geometry.attributes.position; sparkBase.forEach((q, n) => { const y = (q.y + now * q.v) % 3, ang = q.a + now * 0.4; a.setXYZ(n, Math.cos(ang) * q.r, 0.2 + y, Math.sin(ang) * q.r); }); a.needsUpdate = true; }
      coinObjs.forEach((c) => { if (got[c.ci]) { c.g.visible = false; return; } c.inner.rotation.y += dt * 1.6; c.inner.position.y = Math.sin(now * 2 + c.ci) * 0.07 + 0.1; });
      // 가위/풍차: 원본과 같은 식으로 위치 계산(인스턴스 행렬 갱신)
      placeDyn(now, t);
    }

    return {
      start() { setMsg(LEVELS[lv].label, 2); },
      update(dt, now) {
        t += dt; msgT = Math.max(0, msgT - dt); flash = Math.max(0, flash - dt);
        const L = LEVELS[Math.min(lv, LEVELS.length - 1)];
        if (wait > 0) {
          setTimeLeft(waitTime); // 원본: 레벨 전환 대기 중에는 제한 시간이 줄지 않음
          wait -= dt;
          if (wait <= 0) { if (lv >= LEVELS.length) { endGame(true, '모든 레벨 통과!'); return; } load(lv); }
          animate(dt, now); refreshHud(); fitCamera(dt); return;
        }
        let dx = 0, dy = 0;
        if (keys.has('ArrowLeft') || keys.has('KeyA')) dx -= 1;
        if (keys.has('ArrowRight') || keys.has('KeyD')) dx += 1;
        if (keys.has('ArrowUp') || keys.has('KeyW')) dy -= 1;
        if (keys.has('ArrowDown') || keys.has('KeyS')) dy += 1;
        if (pointer && !dx && !dy) {
          const ex = pointer.x - (p.x + S / 2), ey = pointer.y - (p.y + S / 2);
          const d = Math.hypot(ex, ey);
          if (d > 8) { dx = ex / d; dy = ey / d; }
        }
        const cx0 = p.x + S / 2, cy0 = p.y + S / 2; // 풍차 충돌용(이동 전 중심)
        const len = Math.hypot(dx, dy) || 1;
        const sx = (dx / len) * P.speed * dt, sy = (dy / len) * P.speed * dt;
        if (dx || dy) { const tf = Math.atan2(dx, dy); let dd = tf - face; dd = Math.atan2(Math.sin(dd), Math.cos(dd)); face += dd * Math.min(1, dt * 14); }
        body.rotation.y = face;
        if (fits(L, p.x + sx, p.y)) p.x += sx;
        if (fits(L, p.x, p.y + sy)) p.y += sy;
        // 풍차 날개
        for (const m of L.mills ?? []) {
          const [mx, my, mlen, spd, ph, arms] = m;
          for (let k = 0; k < arms; k++) {
            const a = ph + t * spd + (k * Math.PI * 2) / arms;
            const ex = mx + Math.cos(a) * mlen, ey = my + Math.sin(a) * mlen;
            const ddx = ex - mx, ddy = ey - my, l2 = ddx * ddx + ddy * ddy;
            const u = clamp(((cx0 - mx) * ddx + (cy0 - my) * ddy) / l2, 0, 1);
            if (Math.hypot(cx0 - (mx + ddx * u), cy0 - (my + ddy * u)) < 9) { die(); animate(dt, now); refreshHud(); fitCamera(dt); return; }
          }
        }
        // 공(가위)
        for (const b of L.balls) {
          const bp = ballPos(b);
          const nx = clamp(bp.x, p.x, p.x + S), ny = clamp(bp.y, p.y, p.y + S);
          if (Math.hypot(bp.x - nx, bp.y - ny) < 9) { die(); animate(dt, now); refreshHud(); fitCamera(dt); return; }
        }
        // 법정 시설
        L.coins.forEach((cn, i) => {
          if (!got[i] && Math.hypot(cn[0] - (p.x + S / 2), cn[1] - (p.y + S / 2)) < 18) {
            got[i] = true; setMsg('법정 시설 확보!', 0.8); toast(`${NAME[(i + lv) % 3]} 확보!`, 'good');
            mission(0, got.every(Boolean)); say('n', got.every(Boolean) ? '법정 시설을 모두 챙겼어요! 결재함으로 가요!' : '좋아요! 남은 법정 시설도 챙겨요.');
          }
        });
        // 결재함 도착
        const [gx, gy, gw, gh] = L.goal;
        const cx = p.x + S / 2, cy = p.y + S / 2;
        if (cx > gx && cx < gx + gw && cy > gy && cy < gy + gh) {
          if (got.every(Boolean)) {
            cleared += 1; lv += 1; setMsg('결재함 도착!', 1); wait = 1; waitTime = getTimeLeft(); syncScore();
            toast('결재함 도착!', 'good');
            if (cleared >= LEVELS.length) { mission(1, true); mission(2, true); }
          } else if (msgT <= 0) { setMsg('법정 시설을 모두 챙겨야 해요', 1); }
        }
        animate(dt, now); refreshHud(); fitCamera(dt);
      },
      idle(dt, now) { aura.rotation.z += dt; coinObjs.forEach((c) => { c.inner.rotation.y += dt; }); fitCamera(dt); },
      click(ndc) { const v = rayPlane(ndc, new THREE.Vector3(0, 1, 0), 0); down = true; if (v) pointer = { x: (v.x + OX) * PX, y: (v.z + OZ) * PX }; },
      move(ndc) { if (!down) return; const v = rayPlane(ndc, new THREE.Vector3(0, 1, 0), 0); if (v) pointer = { x: (v.x + OX) * PX, y: (v.z + OZ) * PX }; },
      timeout() { syncScore(); endGame(cleared >= LEVELS.length, `시간 초과 · ${cleared}레벨 통과`); },
      dispose() { removeEventListener('pointerup', onUp); },
    };
  },
};
