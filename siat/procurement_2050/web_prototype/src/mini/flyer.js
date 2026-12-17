import * as THREE from 'three';
import { W, H, rr, txt, clamp, rand, sfx } from './core.js';

// 임무 8 · 납품 — 수송선 도시 비행 (3D)
// 2040년의 빌딩 숲 사이로 난 하늘길을 수송선으로 날아간다. 길은 좌회전 · 우회전으로 휘어지고,
// 길을 막고 튀어나온 건물(좌우로 피하기), 건물 사이를 잇는 공중 다리(위 · 아래 · 가운데 틈으로 지나가기),
// 떠다니는 드론 · 구름을 피하며 초록 게이트(시간 보너스)를 지나 납품 현장에 물자를 내려놓는다.
// 길은 곡선을 따라 정해지고, 수송선 위치는 (길 따라 간 거리 s, 좌우 x, 높이 y)로 다룬다.
const XMAX = 16, YMIN = 3, YMAX = 28, SHIP_R = 1.15;

export default {
  id: 'flyer',
  title: '수송선 도시 비행',
  mission: '8 · 납품 · 납기 지키기',
  ref: '3D 비행 게임 (방식만 참고)',
  goal: '수송선을 몰고 빌딩 숲 사이 하늘길을 좌회전 · 우회전하며 자유롭게 날아, 건물 사이를 잇는 공중 다리와 마주 오는 다른 비행선을 피해 납품 현장까지 물자를 배송하세요!',
  story: '2040년의 납품은 하늘길로 해요! 높은 빌딩 사이로 난 길은 구불구불하고, 건물과 건물을 잇는 공중 다리가 길을 가로질러요. 다른 비행선들도 오가니 서로 부딪히지 않게 조심! 수송선을 넓은 하늘길에서 자유롭게 몰아 납품 현장까지 가 주세요. 초록 게이트를 지나면 납기 시간이 늘어나요.',
  how: '마우스를 움직이거나 방향키(또는 WASD)로 수송선을 위 · 아래 · 좌 · 우로 넓게 움직여요(길이 휘어도 자동으로 따라가요). 공중 다리는 가운데 틈으로 지나거나 위 · 아래로 지나가고, 마주 오는 비행선은 옆으로 피해요. Space(또는 마우스 누르기)로 부스트해요. 초록 게이트를 지나면 시간이 늘고, 부딪히면 선체 ❤가 줄어요. 화면 가장자리 화살표가 다음 게이트 방향이에요.',
  link: '조달청은 물품을 출고한 뒤 납기일까지 현장에 안전하게 납품되도록 챙겨요. 2040년에는 드론과 수송선이 도시 하늘길로 물자를 나르고, 사람은 납기와 안전을 함께 관제해요.',
  scoreInfo: '실력 50점 = 날아간 거리 ÷ 전체 거리(납품 현장까지 가면 거의 만점, 선체가 온전할수록 높아요). 시간이 0이 되거나 선체가 모두 상하면 거기서 끝나요.',
  learn: '납기를 지키려고 무리하게 서두르면 사고가 나서 더 늦어져요. 장애물을 미리 보고 피하며 안전하게 가는 것이 좋은 납품이에요.',
  params: [
    { key: 'gates', label: '납품 게이트 수(마지막이 납품 현장)', value: 6, min: 3, max: 14, step: 1 },
    { key: 'time', label: '처음 시간(초)', value: 38, min: 20, max: 120, step: 2 },
    { key: 'bonus', label: '게이트 통과 시간 보너스(초)', value: 6, min: 3, max: 20, step: 1 },
    { key: 'blockGap', label: '튀어나온 건물 간격(m, 0이면 없음)', value: 0, min: 0, max: 120, step: 2 },
    { key: 'bridgeGap', label: '공중 다리 간격(m, 작을수록 많음)', value: 78, min: 40, max: 160, step: 2 },
    { key: 'traffic', label: '구간마다 마주 오는 비행선 수', value: 2, min: 0, max: 8, step: 1 },
    { key: 'speed', label: '기본 속도(m/초)', value: 30, min: 18, max: 60, step: 2 },
  ],
  judge: {
    q: '납기가 하루 남았는데 출고 검수에서 일부 물품에 이상이 발견됐어요. 어떻게 할까요?',
    options: [
      { label: '이상 물품은 빼고 교체를 요청하면서 정상 물품부터 납품한다', pts: 50, note: '정답이에요. 납기도 챙기고 안전과 품질도 지키는 방법이에요.' },
      { label: '납기가 급하니 그대로 전부 납품한다', pts: 5, note: '이상 물품이 현장에서 사고로 이어질 수 있어요.' },
      { label: '전부 멈추고 납기를 어긴다', pts: 25, note: '안전은 지켰지만 정상 물품까지 늦어져요. 나눠서 처리하는 편이 좋아요.' },
    ],
  },
  make(stage, P, api) {
    // ---------- 렌더러 · 장면 ----------
    const gl = new THREE.WebGLRenderer({ antialias: true });
    gl.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    gl.setSize(W, H, false);
    gl.domElement.className = 'mg-canvas';
    stage.appendChild(gl.domElement);
    const hud = api.canvas();
    hud.classList.add('mg-overlay');
    const g = hud.getContext('2d');

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x9fb8d8);
    scene.fog = new THREE.Fog(0x9fb8d8, 60, 260);
    scene.add(new THREE.HemisphereLight(0xdfeaff, 0x56627a, 1.0));
    const sun = new THREE.DirectionalLight(0xfff1d6, 1.2); sun.position.set(40, 80, 30); scene.add(sun);
    const camera = new THREE.PerspectiveCamera(68, W / H, 0.1, 500);

    const disposables = [];
    const track = (o) => { disposables.push(o); return o; };
    const mat = (color, extra = {}) => track(new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.15, ...extra }));

    // ---------- 길(곡선) ----------
    const SEG = 110;
    const M = Math.ceil((P.gates * SEG) / 70) + 3;
    const wp = [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, -45)];
    let hd = 0, dir = Math.random() < 0.5 ? 1 : -1;
    for (let i = 0; i < M; i++) {
      hd += dir * rand(0.5, 0.85); dir *= -1; // 좌 · 우로 번갈아 꺾는다
      const last = wp[wp.length - 1];
      wp.push(new THREE.Vector3(last.x + Math.sin(hd) * 70, 0, last.z - Math.cos(hd) * 70));
    }
    const curve = new THREE.CatmullRomCurve3(wp, false, 'centripetal');
    const CLEN = Math.floor(curve.getLength());
    const LEN = CLEN - 60; // 끝 60m는 납품 현장
    const pos = [], tan = [];
    for (let i = 0; i <= CLEN; i++) { const u = i / CLEN; pos.push(curve.getPointAt(u)); tan.push(curve.getTangentAt(u).setY(0).normalize()); }
    function frame(s) {
      const c = clamp(s, 0, CLEN - 1), i = Math.floor(c), f = c - i;
      const p = new THREE.Vector3().lerpVectors(pos[i], pos[i + 1], f);
      const t = new THREE.Vector3().lerpVectors(tan[i], tan[i + 1], f).normalize();
      return { p, t, r: new THREE.Vector3(-t.z, 0, t.x) };
    }
    const worldAt = (s, lx, ly) => { const f = frame(s); return new THREE.Vector3(f.p.x + f.r.x * lx, ly, f.p.z + f.r.z * lx); };
    const yawAt = (s) => { const t = frame(s).t; return Math.atan2(-t.x, -t.z); };

    // ---------- 수송선 ----------
    const ship = new THREE.Group();
    const body = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.62, 2.4, 6, 12)), mat(0xeaf4ff)); body.rotation.x = Math.PI / 2; ship.add(body);
    const nose = new THREE.Mesh(track(new THREE.ConeGeometry(0.55, 1.2, 14)), mat(0xff8a3d)); nose.rotation.x = -Math.PI / 2; nose.position.z = -2.3; ship.add(nose);
    const canopy = new THREE.Mesh(track(new THREE.SphereGeometry(0.5, 14, 10)), mat(0x2b4a7a, { transparent: true, opacity: 0.9 })); canopy.position.set(0, 0.5, -0.5); canopy.scale.set(1, 0.75, 1.5); ship.add(canopy);
    const wing = new THREE.Mesh(track(new THREE.BoxGeometry(4.6, 0.14, 1.5)), mat(0x6ea8ff)); wing.position.z = 0.5; ship.add(wing);
    for (const sx of [-1, 1]) {
      const pod = new THREE.Mesh(track(new THREE.BoxGeometry(0.95, 0.95, 1.9)), mat(sx < 0 ? 0xffc24b : 0x4dd0a8)); pod.position.set(sx * 1.55, -0.35, 0.3); ship.add(pod);
      const stripe = new THREE.Mesh(track(new THREE.BoxGeometry(0.98, 0.18, 1.2)), mat(0xffffff)); stripe.position.set(sx * 1.55, -0.1, 0.3); ship.add(stripe);
      const eng = new THREE.Mesh(track(new THREE.SphereGeometry(0.32, 10, 8)), mat(0x9ff1ff, { emissive: 0x39d8ff, emissiveIntensity: 1.6 })); eng.position.set(sx * 0.7, 0, 1.9); ship.add(eng);
    }
    const flame = new THREE.Mesh(track(new THREE.ConeGeometry(0.4, 2.2, 10)), track(new THREE.MeshBasicMaterial({ color: 0x7be8ff, transparent: true, opacity: 0.7 })));
    flame.rotation.x = Math.PI / 2; flame.position.z = 3.1; ship.add(flame);
    scene.add(ship);

    // ---------- 도시: 건물 · 광고판 ----------
    const wc = document.createElement('canvas'); wc.width = 64; wc.height = 128;
    const wg = wc.getContext('2d'); wg.fillStyle = '#6f7d96'; wg.fillRect(0, 0, 64, 128);
    for (let y = 6; y < 124; y += 12) for (let x = 6; x < 58; x += 12) { wg.fillStyle = Math.random() < 0.6 ? '#bfd6ee' : '#8aa0bb'; wg.fillRect(x, y, 8, 8); }
    const winTex = track(new THREE.CanvasTexture(wc));
    const bMat = track(new THREE.MeshStandardMaterial({ map: winTex, roughness: 0.7, metalness: 0.1 }));
    const bGeo = track(new THREE.BoxGeometry(1, 1, 1));
    const capMats = [0xff5d73, 0x6ee7b7, 0xffd166, 0x7aa2ff, 0xc792ea].map((c) => mat(c, { emissive: c, emissiveIntensity: 0.35 }));
    const ads = ['HYPE PIZZA', 'TEMPO DENIM', 'MIRA ATELIER', 'AURORA EV', 'NOVA INK', 'HANUL 한우'].map((name, i) => {
      const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d');
      x.fillStyle = ['#c2185b', '#1e5bb8', '#8e24aa', '#101820', '#e65100', '#2e7d32'][i]; x.fillRect(0, 0, 256, 128);
      x.fillStyle = 'rgba(255,255,255,0.15)'; for (let k = 0; k < 8; k++) x.fillRect(k * 40, 0, 18, 128);
      x.fillStyle = '#fff'; x.font = '900 40px "Malgun Gothic",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(name, 128, 64);
      return track(new THREE.MeshBasicMaterial({ map: track(new THREE.CanvasTexture(c)) }));
    });
    const adGeo = track(new THREE.PlaneGeometry(14, 7));
    for (let s = -10; s < CLEN + 60; s += 11) {
      for (const sd of [-1, 1]) {
        const w = rand(9, 16), d = rand(8, 11), h = rand(45, 85);
        const lat = sd * (w / 2 + rand(21, 28));
        const c3 = worldAt(s, lat, -28 + h / 2);
        const m = new THREE.Mesh(bGeo, bMat);
        m.scale.set(w, h, d); m.position.copy(c3); m.rotation.y = yawAt(s); scene.add(m);
        const cap = new THREE.Mesh(bGeo, capMats[Math.floor(Math.random() * capMats.length)]);
        cap.scale.set(w + 0.6, 0.7, d + 0.6); cap.position.set(c3.x, c3.y + h / 2 + 0.3, c3.z); cap.rotation.y = m.rotation.y; scene.add(cap);
        if (Math.random() < 0.45) { // 건물 안쪽 면에 광고판
          const ad = new THREE.Mesh(adGeo, ads[Math.floor(Math.random() * ads.length)]);
          ad.position.copy(worldAt(s, sd * (Math.abs(lat) - w / 2 - 0.15), rand(2, 22))); ad.rotation.y = m.rotation.y + (sd > 0 ? -Math.PI / 2 : Math.PI / 2); scene.add(ad);
        }
      }
    }
    const floor = new THREE.Mesh(track(new THREE.PlaneGeometry(1400, 1400)), track(new THREE.MeshBasicMaterial({ color: 0x57657f })));
    floor.rotation.x = -Math.PI / 2; floor.position.set(pos[Math.floor(CLEN / 2)].x, -28, pos[Math.floor(CLEN / 2)].z); scene.add(floor);

    // ---------- 장애물 ----------
    const blocks = []; // 길을 막고 튀어나온 건물: 좌우로 번갈아 나온다
    let side = Math.random() < 0.5 ? 1 : -1;
    for (let s = 90; P.blockGap > 0 && s < LEN - 30; s += P.blockGap + rand(-8, 8)) {
      const w = rand(6, 9), d = rand(7, 10), top = rand(10, 30), lat = side * rand(5.5, 7.5);
      const c = worldAt(s, lat, -28 + (top + 28) / 2);
      const m = new THREE.Mesh(bGeo, bMat); m.scale.set(w, top + 28, d); m.position.copy(c); m.rotation.y = yawAt(s); scene.add(m);
      const cap = new THREE.Mesh(bGeo, mat(0xffd166, { emissive: 0xffa000, emissiveIntensity: 0.6 })); cap.scale.set(w + 0.5, 0.8, d + 0.5); cap.position.set(c.x, top + 0.4, c.z); cap.rotation.y = m.rotation.y; scene.add(cap);
      blocks.push({ s, lx: lat, w, d, top });
      side *= -1;
    }
    const bridges = []; // 건물 사이를 잇는 공중 다리: 가운데 틈으로 지나거나 위 · 아래로 지나간다
    const bridgeMat = mat(0xcfe8ff, { transparent: true, opacity: 0.85, emissive: 0x4a90d9, emissiveIntensity: 0.35 });
    const frameMat = mat(0x39465f);
    for (let s = 130; s < LEN - 30; s += P.bridgeGap + rand(-10, 10)) {
      if (blocks.some((b) => Math.abs(b.s - s) < 18)) continue;
      const by = rand(8, 20), gx = rand(-9, 9), gapHalf = 6.5, half = 40;
      const yaw = yawAt(s);
      const seg = (l0, l1) => {
        const len = l1 - l0, mid = (l0 + l1) / 2;
        const m = new THREE.Mesh(bGeo, bridgeMat); m.scale.set(len, 2.6, 3.4); m.position.copy(worldAt(s, mid, by)); m.rotation.y = yaw; scene.add(m);
        for (const dy of [1.4, -1.4]) { const fr = new THREE.Mesh(bGeo, frameMat); fr.scale.set(len, 0.35, 3.8); fr.position.copy(worldAt(s, mid, by + dy)); fr.rotation.y = yaw; scene.add(fr); }
      };
      seg(-half, gx - gapHalf); seg(gx + gapHalf, half);
      bridges.push({ s, by, gx, gapHalf });
    }
    // 마주 오는 비행선: 길 앞쪽에서 이쪽으로 날아온다(좌우 · 높이는 제각각). 옆으로 피한다
    const ships = [];
    const shipColors = [0xff6b6b, 0xffd166, 0x6ee7b7, 0xc792ea, 0x7aa2ff];
    const airGeo = track(new THREE.CapsuleGeometry(0.9, 4.2, 6, 12)), finGeo = track(new THREE.BoxGeometry(0.2, 1.8, 1.6)), wGeo = track(new THREE.BoxGeometry(6.4, 0.18, 1.6));
    const lightMat = track(new THREE.MeshBasicMaterial({ color: 0xff4455 }));
    const makeAirship = (color) => {
      const grp = new THREE.Group();
      const m = mat(color);
      const body = new THREE.Mesh(airGeo, m); body.rotation.x = Math.PI / 2; grp.add(body);
      const wing = new THREE.Mesh(wGeo, mat(0xeef3ff)); wing.position.z = 0.4; grp.add(wing);
      const fin = new THREE.Mesh(finGeo, m); fin.position.set(0, 1.0, 2.6); grp.add(fin);
      const lamp = new THREE.Mesh(track(new THREE.SphereGeometry(0.28, 8, 6)), lightMat); lamp.position.set(0, 0, -3.1); grp.add(lamp);
      return grp;
    };
    if (P.traffic > 0) {
      for (let s = 100; s < LEN - 20; s += SEG / P.traffic) {
        const grp = makeAirship(shipColors[Math.floor(Math.random() * shipColors.length)]);
        scene.add(grp);
        ships.push({ grp, s0: s + rand(-12, 12), lx: rand(-XMAX * 0.85, XMAX * 0.85), ly: rand(YMIN + 2, YMAX - 3), v: rand(10, 18), sway: rand(0, 4), ph: rand(0, 6) });
      }
    }

    // ---------- 게이트(시간 보너스) · 납품 현장 ----------
    const ringGeo = track(new THREE.TorusGeometry(4.2, 0.32, 14, 40));
    const gates = [];
    for (let i = 1; i <= P.gates; i++) {
      const last = i === P.gates;
      const gs = last ? LEN : (LEN * i) / P.gates;
      const gx = last ? 0 : rand(-9, 9), gy = last ? 12 : rand(7, 20);
      const m = new THREE.Mesh(ringGeo, track(new THREE.MeshStandardMaterial({ color: last ? 0xffd166 : 0x4dffa6, emissive: last ? 0xffb300 : 0x1fd68a, emissiveIntensity: 1.2 })));
      m.position.copy(worldAt(gs, gx, gy)); m.rotation.y = yawAt(gs);
      if (last) m.scale.setScalar(1.7);
      scene.add(m);
      gates.push({ mesh: m, s: gs, x: gx, y: gy, passed: false, last, r: last ? 7.4 : 4.0, wpos: m.position.clone() });
    }
    const pad = new THREE.Mesh(track(new THREE.CylinderGeometry(15, 15, 1.2, 28)), mat(0x3a4a8a, { emissive: 0x16224a })); pad.position.copy(worldAt(LEN + 28, 0, -10)); scene.add(pad);
    const hq = new THREE.Mesh(bGeo, bMat); hq.scale.set(14, 40, 14); hq.position.copy(worldAt(LEN + 34, 0, 8)); hq.rotation.y = yawAt(LEN); scene.add(hq);
    const sc = document.createElement('canvas'); sc.width = 512; sc.height = 128; const sg = sc.getContext('2d');
    sg.fillStyle = 'rgba(8,20,50,0.88)'; sg.fillRect(0, 0, 512, 128); sg.fillStyle = '#ffd166'; sg.font = '800 62px "Malgun Gothic",sans-serif'; sg.textAlign = 'center'; sg.textBaseline = 'middle'; sg.fillText('🏁 납품 현장', 256, 66);
    const sign = new THREE.Sprite(track(new THREE.SpriteMaterial({ map: track(new THREE.CanvasTexture(sc)) })));
    sign.scale.set(26, 6.5, 1); sign.position.copy(worldAt(LEN + 14, 0, 22)); scene.add(sign);

    // ---------- 게임 상태 ----------
    const HULL = 3;
    let dist = 0, speed = P.speed, energy = 0.4, hull = HULL, tLeft = P.time, t = 0, inv = 0, shake = 0, flash = 0, msg = '', msgT = 0, gatesDone = 0;
    let sx = 0, sy = 12, tx = 0, ty = 12, vx = 0, vy = 0, yawPrev = yawAt(0), ptrBoost = false;
    const keys = new Set();
    const camPos = new THREE.Vector3();
    api.on(window, 'keydown', (e) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
      keys.add(e.code);
    });
    api.on(window, 'keyup', (e) => keys.delete(e.code));
    const place = (e) => { const p = api.pos(e, gl.domElement); tx = clamp(((p.x / W) - 0.5) * 2 * XMAX, -XMAX, XMAX); ty = clamp(YMIN + (1 - p.y / H) * (YMAX - YMIN), YMIN, YMAX); };
    api.on(gl.domElement, 'pointermove', place);
    api.on(gl.domElement, 'pointerdown', (e) => { place(e); ptrBoost = true; gl.domElement.setPointerCapture?.(e.pointerId); });
    api.on(window, 'pointerup', () => { ptrBoost = false; });
    api.cleanup(() => {
      for (const d of disposables) d.dispose?.();
      gl.dispose();
      gl.domElement.remove();
    });

    const v3 = new THREE.Vector3();
    function crash(why) {
      if (inv > 0) return;
      hull -= 1; inv = 1.4; shake = 0.45; flash = 0.35; speed = Math.max(12, speed * 0.55); sfx.bad();
      msg = `${why} 선체 ❤ ${Math.max(0, hull)}`; msgT = 1.2;
      if (hull <= 0) api.finish(clamp(dist / LEN, 0, 0.95) * 0.9, `수송선이 파손됐어요 · ${Math.floor(dist)}m`);
    }

    api.loop((dt) => {
      t += dt; msgT = Math.max(0, msgT - dt); shake = Math.max(0, shake - dt); flash = Math.max(0, flash - dt); inv = Math.max(0, inv - dt);
      tLeft -= dt;
      if (tLeft <= 0) { api.finish(clamp(dist / LEN, 0, 0.95), `시간 종료 · ${Math.floor(dist)}m / ${LEN}m`); return; }
      const kx = (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0);
      const ky = (keys.has('ArrowUp') || keys.has('KeyW') ? 1 : 0) - (keys.has('ArrowDown') || keys.has('KeyS') ? 1 : 0);
      if (kx || ky) { tx = clamp(tx + kx * 34 * dt, -XMAX, XMAX); ty = clamp(ty + ky * 22 * dt, YMIN, YMAX); }
      const px = sx, py = sy;
      sx += (tx - sx) * Math.min(1, dt * 7); sy += (ty - sy) * Math.min(1, dt * 6);
      vx = (sx - px) / Math.max(dt, 1e-4); vy = (sy - py) / Math.max(dt, 1e-4);
      const boosting = (ptrBoost || keys.has('Space')) && energy > 0.01;
      if (boosting) { energy = Math.max(0, energy - dt * 0.32); speed += (P.speed * 1.7 - speed) * Math.min(1, dt * 2.2); }
      else { energy = Math.min(1, energy + dt * 0.04); speed += (P.speed - speed) * Math.min(1, dt * 1.2); }
      dist += speed * dt;
      const s = dist;
      const f = frame(s);
      ship.position.copy(worldAt(s, sx, sy));
      const yaw = Math.atan2(-f.t.x, -f.t.z);
      let dyaw = yaw - yawPrev; dyaw = Math.atan2(Math.sin(dyaw), Math.cos(dyaw)); yawPrev = yaw;
      ship.rotation.set(clamp(vy * 0.02, -0.4, 0.4), yaw, clamp(-vx * 0.03 + (dyaw / Math.max(dt, 1e-4)) * 0.9, -0.8, 0.8), 'YXZ');
      ship.visible = !(inv > 0 && Math.floor(inv * 14) % 2);
      flame.scale.set(1, boosting ? 1.8 : 1, 1); flame.material.opacity = boosting ? 0.9 : 0.55;
      // 카메라: 길을 따라 뒤에서, 휘는 길에서는 살짝 늦게 따라가며 흔들림
      const sh = shake > 0 ? rand(-0.25, 0.25) : 0;
      const camTarget = worldAt(s - 9, sx * 0.7 + sh, sy * 0.6 + 3.2 + sh);
      if (t < 0.1) camPos.copy(camTarget); else camPos.lerp(camTarget, 1 - Math.exp(-9 * dt));
      camera.position.copy(camPos);
      camera.lookAt(worldAt(s + 24, sx * 0.45, sy * 0.55 + 0.6));
      camera.fov = 68 + (speed - P.speed) * 0.25; camera.updateProjectionMatrix();
      // 충돌 1: 튀어나온 건물
      for (const b of blocks) {
        if (Math.abs(b.s - s) < b.d / 2 + 1.2 && Math.abs(sx - b.lx) < b.w / 2 + SHIP_R && sy < b.top + SHIP_R) crash('건물에 부딪혔어요!');
      }
      // 충돌 2: 공중 다리(가운데 틈으로는 지나갈 수 있어요)
      for (const b of bridges) {
        if (Math.abs(b.s - s) < 2.8 && Math.abs(sy - b.by) < 1.3 + SHIP_R * 0.8 && Math.abs(sx - b.gx) > b.gapHalf - SHIP_R * 0.5) crash('공중 다리에 부딪혔어요!');
      }
      // 충돌 3: 마주 오는 다른 비행선
      for (const o of ships) {
        const os = o.s0 - o.v * t, ox = o.lx + Math.sin(t * 0.8 + o.ph) * o.sway;
        o.grp.position.copy(worldAt(os, ox, o.ly)); o.grp.rotation.y = yawAt(os) + Math.PI;
        if (Math.abs(os - s) < 3.6 && Math.hypot(ox - sx, o.ly - sy) < 2.9) crash('다른 비행선과 부딪혔어요!');
      }
      // 게이트
      gates.forEach((gt, i) => {
        const near = !gt.passed && i === gatesDone;
        gt.mesh.rotation.z += dt * (near ? 1.6 : 0.5);
        gt.mesh.scale.setScalar((gt.last ? 1.7 : 1) * (near ? 1 + Math.sin(t * 6) * 0.04 : 1));
        if (!gt.passed && s >= gt.s) {
          gt.passed = true;
          const hit = Math.hypot(sx - gt.x, sy - gt.y) < gt.r;
          if (gt.last) { api.finish(clamp(0.86 + 0.047 * hull, 0, 1), `납품 현장 도착! 남은 시간 ${Math.max(0, tLeft).toFixed(0)}초 · 선체 ❤ ${hull}`); sfx.win(); }
          else if (hit) { gatesDone = i + 1; tLeft += P.bonus; energy = Math.min(1, energy + 0.25); msg = `납품 게이트 ${gatesDone}/${P.gates - 1} 통과! +${P.bonus}초`; msgT = 1.4; sfx.good(); }
          else { gatesDone = i + 1; msg = '게이트를 놓쳤어요! (보너스 없음)'; msgT = 1.2; sfx.tick(); }
        }
      });
      api.hud(`거리 ${Math.floor(dist)} / ${LEN}m · 속도 ${Math.round(speed * 3.6)}km/h · 게이트 ${Math.min(gatesDone, P.gates - 1)}/${P.gates - 1} · 남은 시간 ${Math.max(0, tLeft).toFixed(1)}초`);
    }, () => {
      gl.render(scene, camera);
      g.clearRect(0, 0, W, H);
      const next = gates[Math.min(gatesDone, gates.length - 1)];
      v3.copy(next.wpos).project(camera);
      const behind = v3.z > 1;
      let ax = (v3.x * 0.5 + 0.5) * W, ay = (-v3.y * 0.5 + 0.5) * H;
      if (behind) { ax = W - ax; ay = H - 40; }
      const inView = !behind && ax > 40 && ax < W - 40 && ay > 40 && ay < H - 40;
      const cx = clamp(ax, 40, W - 40), cy = clamp(ay, 40, H - 70);
      g.strokeStyle = next.last ? '#ffd166' : '#1fae6a'; g.fillStyle = g.strokeStyle; g.lineWidth = 3;
      if (inView) { g.beginPath(); g.arc(cx, cy, 30 + Math.sin(t * 6) * 3, 0, 6.28); g.stroke(); txt(g, `${Math.max(0, Math.ceil(next.s - dist))}m`, cx, cy + 46, 14, g.fillStyle); }
      else { const ang = Math.atan2(cy - H / 2, cx - W / 2); g.save(); g.translate(cx, cy); g.rotate(ang); g.beginPath(); g.moveTo(16, 0); g.lineTo(-10, -12); g.lineTo(-10, 12); g.closePath(); g.fill(); g.restore(); txt(g, '다음 게이트', cx, cy + (cy > H / 2 ? -22 : 24), 13, g.fillStyle); }
      // 앞쪽 위험 알림: 곧 나오는 다리 · 건물
      const warn = [...bridges.map((b) => ({ d: b.s - dist, label: '공중 다리!' })), ...blocks.map((b) => ({ d: b.s - dist, label: '건물!' }))].filter((w) => w.d > 4 && w.d < 55).sort((a, b) => a.d - b.d)[0];
      if (warn) txt(g, `⚠ ${warn.label} ${Math.round(warn.d)}m`, W / 2, H - 100, 22, '#ff9d1f');
      g.fillStyle = 'rgba(8,14,40,0.75)'; rr(g, 16, 14, 190, 64, 12); g.fill();
      txt(g, '남은 시간', 62, 32, 13, '#ffd166'); txt(g, `${Math.max(0, tLeft).toFixed(1)}초`, 132, 58, 28, tLeft < 10 ? '#ff7a7a' : '#fff');
      g.fillStyle = 'rgba(8,14,40,0.75)'; rr(g, W - 206, 14, 190, 64, 12); g.fill();
      txt(g, '선체', W - 170, 32, 13, '#ff9db0'); txt(g, '❤'.repeat(Math.max(0, hull)) + '🖤'.repeat(Math.max(0, HULL - hull)), W - 100, 58, 24, '#fff');
      g.fillStyle = 'rgba(8,14,40,0.75)'; rr(g, W / 2 - 130, H - 62, 260, 30, 10); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.15)'; rr(g, W / 2 - 120, H - 52, 240, 10, 5); g.fill();
      g.fillStyle = energy > 0.25 ? '#6ee7ff' : '#ff7a7a'; rr(g, W / 2 - 120, H - 52, 240 * energy, 10, 5); g.fill();
      txt(g, `부스트 에너지 ${Math.round(energy * 100)}% (Space)`, W / 2, H - 70, 12, '#10203f');
      g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(W / 2 - 130, 16, 260, 6); g.fillStyle = '#2fae68'; g.fillRect(W / 2 - 130, 16, 260 * clamp(dist / LEN, 0, 1), 6);
      if (msgT > 0) txt(g, msg, W / 2, 120, 26, '#10203f');
      if (flash > 0) { g.fillStyle = `rgba(255,60,60,${flash})`; g.fillRect(0, 0, W, H); }
    });
  },
};
