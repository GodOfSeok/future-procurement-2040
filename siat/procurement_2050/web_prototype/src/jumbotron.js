import * as THREE from 'three';
import { gameNow } from './screens.js';
import { MISSIONS } from './missions.js';

// 로비 천장 가운데에 매단 NBA 경기장식 4면 대형 전광판(점보트론).
//  - 네 면 모두 같은 화면을 보여 준다(캔버스 1장을 4면이 함께 씀 → 업로드 1번).
//  - 장면이 9초마다 바뀐다: ① 오늘의 업무 점수판 ② 2040 시계 ③ 조달 현황 숫자
//  - 위·아래에 글자가 흐르는 LED 띠. 글자는 멀리서도 읽히게 크게, 조명 영향 없이 밝게.

const W = 3.6, H = 2.0; // 한 면 크기(m), 16:9 근처
const SCENE_SEC = 9;
const FONT = '"Malgun Gothic", "Noto Sans KR", sans-serif';
const C = { cyan: '#3fe6ff', green: '#4dffa6', amber: '#ffb547', red: '#ff6b6b', ink: '#ffffff', dim: '#9fc3d4' };
const TICKER = '  공정 · 투명 · 책임  ◆  2040 조달청 체험관  ◆  AI가 정리하고, 사람이 결정합니다  ◆  나라장터 · 혁신조달 · 공공비축 · 품질검사  ◆';

const _vp = new THREE.Matrix4();
const _frustum = new THREE.Frustum();

export class Jumbotron {
  // center: 매달 위치(바닥 x, z), bottom/top: 화면 아래·위 높이, getQuests: () => QuestBook
  constructor({ scene, center = new THREE.Vector3(0, 0, 0), bottom = 4.75, getQuests }) {
    this.getQuests = getQuests;
    this.t = 0;
    this.acc = 0;
    this.group = new THREE.Group();
    this.group.name = 'LOBBY_JUMBOTRON';
    const cy = bottom + H / 2;
    this.group.position.set(center.x, cy, center.z);

    // 화면 캔버스(1280×720)
    this.canvas = document.createElement('canvas');
    this.canvas.width = 1280; this.canvas.height = 720;
    this.ctx = this.canvas.getContext('2d', { willReadFrequently: true });
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 16;
    const screenMat = new THREE.MeshBasicMaterial({ map: this.tex, toneMapped: false });

    // LED 띠 캔버스(가로로 긴 글자 띠, 흐르게 offset만 움직인다)
    const rc = document.createElement('canvas');
    rc.width = 4096; rc.height = 128;
    const r = rc.getContext('2d');
    r.fillStyle = '#02101a'; r.fillRect(0, 0, rc.width, rc.height);
    r.font = `800 78px ${FONT}`; r.textBaseline = 'middle'; r.fillStyle = C.cyan;
    let x = 0;
    while (x < rc.width) { r.fillText(TICKER, x, 66); x += r.measureText(TICKER).width; }
    this.ribbonTex = new THREE.CanvasTexture(rc);
    this.ribbonTex.colorSpace = THREE.SRGBColorSpace;
    this.ribbonTex.wrapS = THREE.RepeatWrapping;
    this.ribbonTex.repeat.set(1.3, 1);
    const ribbonMat = new THREE.MeshBasicMaterial({ map: this.ribbonTex, toneMapped: false });

    const frameMat = new THREE.MeshStandardMaterial({ color: 0x1c232a, roughness: 0.5, metalness: 0.6 });
    const half = W / 2;
    // 네 면: 화면 + 뒤판
    for (let i = 0; i < 4; i++) {
      const yaw = i * Math.PI / 2;
      const face = new THREE.Mesh(new THREE.PlaneGeometry(W, H), screenMat);
      face.position.set(Math.sin(yaw) * (half + 0.012), 0, Math.cos(yaw) * (half + 0.012));
      face.rotation.y = yaw;
      face.name = `JUMBOTRON_FACE_${i}`;
      this.group.add(face);
    }
    // 몸체(틀), 위·아래 LED 띠(원통 대신 4면 띠), 매다는 케이블
    const body = new THREE.Mesh(new THREE.BoxGeometry(W + 0.02, H + 0.06, W + 0.02), frameMat);
    this.group.add(body);
    for (const [y, h] of [[H / 2 + 0.17, 0.26], [-H / 2 - 0.15, 0.22]]) {
      for (let i = 0; i < 4; i++) {
        const yaw = i * Math.PI / 2;
        const band = new THREE.Mesh(new THREE.PlaneGeometry(W + 0.2, h), ribbonMat);
        band.position.set(Math.sin(yaw) * (half + 0.11), y, Math.cos(yaw) * (half + 0.11));
        band.rotation.y = yaw;
        this.group.add(band);
      }
      const box = new THREE.Mesh(new THREE.BoxGeometry(W + 0.2, h + 0.02, W + 0.2), frameMat);
      box.position.y = y;
      box.scale.set(0.995, 1, 0.995);
      this.group.add(box);
    }
    const cableMat = new THREE.MeshStandardMaterial({ color: 0x8a949c, metalness: 0.8, roughness: 0.3 });
    const topY = H / 2 + 0.3;
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const len = 7.0 - (cy + topY); // 천장(약 7 m)까지
      const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, len, 6), cableMat);
      cable.position.set(sx * half * 0.8, topY + len / 2, sz * half * 0.8);
      this.group.add(cable);
    }
    this.group.traverse((o) => { o.raycast = () => {}; }); // 클릭·조준 레이에 걸리지 않게
    scene.add(this.group);
    // 시야 검사용 구(전광판 몸체 + 위아래 띠를 다 덮는 크기)
    this.sphere = new THREE.Sphere(this.group.position.clone(), Math.hypot(W, H + 0.8));
    this.draw();
  }

  update(dt, camera) {
    this.t += dt;
    this.ribbonTex.offset.x = (this.ribbonTex.offset.x + dt * 0.035) % 1;
    // 화면은 초당 6번만 다시 그린다(멀면 2번). 시야 밖이면 그리지 않는다(1280×720 캔버스를 GPU로 올리는 비용을 아낀다)
    const far = camera.position.distanceTo(this.group.position) > 22;
    this.acc += dt;
    if (this.acc < (far ? 0.5 : 1 / 6)) return;
    _vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    if (!_frustum.setFromProjectionMatrix(_vp).intersectsSphere(this.sphere)) return;
    this.acc = 0;
    this.draw();
  }

  draw() {
    const ctx = this.ctx, w = this.canvas.width, h = this.canvas.height;
    const scene = Math.floor(this.t / SCENE_SEC) % 3;
    const local = (this.t % SCENE_SEC) / SCENE_SEC;
    ctx.fillStyle = '#030b12';
    ctx.fillRect(0, 0, w, h);
    // LED 화면 느낌의 아주 옅은 가로줄
    ctx.fillStyle = 'rgba(255,255,255,0.025)';
    for (let y = 0; y < h; y += 4) ctx.fillRect(0, y, w, 1);
    // 위 머리띠: 제목 + 시계
    const t = gameNow();
    ctx.fillStyle = '#0b2a3a';
    ctx.fillRect(0, 0, w, 96);
    txt(ctx, '2040 조달청 체험관', 36, 64, 50, C.cyan, 800);
    txt(ctx, `${t.y}.${pad(t.m)}.${pad(t.d)}  ${pad(t.hh)}:${pad(t.mm)}`, w - 36, 64, 50, C.ink, 800, 'right');

    if (scene === 0) this.drawQuests(ctx, w, h);
    else if (scene === 1) this.drawClock(ctx, w, h, t);
    else this.drawStats(ctx, w, h, local);

    // 장면 진행 막대
    ctx.fillStyle = 'rgba(63,230,255,0.25)';
    ctx.fillRect(0, h - 10, w, 10);
    ctx.fillStyle = C.cyan;
    ctx.fillRect(0, h - 10, w * local, 10);
    this.tex.needsUpdate = true;
  }

  // 오늘 생긴 일 8건(임무 선택창의 임무)을 4열 × 2행 타일로: 처리하면 초록, 아니면 노랑
  drawQuests(ctx, w, h) {
    const qb = this.getQuests?.();
    txt(ctx, '오늘 생긴 일', w / 2, 168, 60, C.ink, 800, 'center');
    const cols = 4, tileW = 290, tileH = 190, gap = 24, x0 = (w - tileW * cols - gap * (cols - 1)) / 2, y0 = 200;
    let done = 0, sum = 0;
    MISSIONS.forEach((m, i) => {
      const st = qb?.state?.[m.sid] ?? {};
      if (st.done) { done++; sum += st.score ?? 0; }
      const x = x0 + (i % cols) * (tileW + gap), y = y0 + Math.floor(i / cols) * (tileH + gap);
      const col = st.done ? C.green : C.amber;
      ctx.fillStyle = st.done ? 'rgba(77,255,166,0.14)' : 'rgba(255,255,255,0.05)';
      ctx.fillRect(x, y, tileW, tileH);
      ctx.strokeStyle = col; ctx.lineWidth = 5; ctx.strokeRect(x, y, tileW, tileH);
      txt(ctx, `임무 ${m.no}`, x + tileW / 2, y + 44, 32, C.dim, 700, 'center');
      txt(ctx, m.tag.split(' · ')[0], x + tileW / 2, y + 98, 38, C.ink, 800, 'center');
      txt(ctx, st.done ? `✔ ${st.score ?? 0}점` : '처리 전', x + tileW / 2, y + 160, 46, col, 800, 'center');
    });
    txt(ctx, `처리 ${done} / ${MISSIONS.length}`, x0, 650, 52, C.ink, 800);
    txt(ctx, done ? `평균 ${Math.round(sum / done)}점` : '평균 -', w - x0, 650, 52, C.green, 800, 'right');
  }
  drawClock(ctx, w, h, t) {
    txt(ctx, `${t.y}년 ${t.m}월 ${t.d}일 (${t.wd})`, w / 2, 250, 76, C.dim, 800, 'center');
    const colon = t.ms < 500 ? ':' : ' ';
    txt(ctx, `${pad(t.hh)}${colon}${pad(t.mm)}`, w / 2, 520, 260, C.cyan, 800, 'center');
    txt(ctx, '첫 출근을 환영합니다!', w / 2, 640, 54, C.ink, 700, 'center');
  }

  drawStats(ctx, w, h, k) {
    txt(ctx, '오늘의 조달 현황', w / 2, 178, 64, C.ink, 800, 'center');
    // 가상 숫자: 장면 동안 0에서 목표까지 올라간다
    const ease = 1 - Math.pow(1 - Math.min(1, k * 2.2), 3);
    const items = [
      ['요청 접수', 128, '건', C.cyan],
      ['계약 체결', 42, '건', C.green],
      ['납품 검수', 37, '건', C.amber],
      ['AI 이상 거래 경보', 3, '건', C.red],
    ];
    const colW = (w - 120) / items.length;
    items.forEach(([label, n, unit, col], i) => {
      const x = 60 + colW * i + colW / 2;
      txt(ctx, String(Math.round(n * ease)), x, 420, 170, col, 800, 'center');
      txt(ctx, unit, x + 120, 420, 48, C.dim, 700, 'left');
      txt(ctx, label, x, 520, 46, C.ink, 700, 'center');
    });
    txt(ctx, '※ 체험용 가상 숫자', w / 2, 640, 38, C.dim, 600, 'center');
  }
}

function pad(n) { return String(n).padStart(2, '0'); }

function txt(ctx, s, x, y, size, color, weight = 700, align = 'left') {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(s, x, y);
}
