// 수송선 도시 비행 — 원본 mini/flyer.js 방식 그대로(휘는 하늘길 · 공중 다리 · 마주 오는 비행선 · 게이트 시간 보너스 · 선체 3 · 부스트), 모습만 미래 3D.
// 추가 요청 반영: 건물 다리 사이뿐 아니라 '건물과 건물 사이 틈'으로도 지나가도록 길 위에 타워 쌍을 세워 가운데 틈/양옆으로 누빈다.
import { THREE, canvasTex, glow, prop, setScore, say, mission, endGame, rnd, pick, clamp, toast, useEnv, keys, windowTex, starfield, getTimeLeft, setTimeLeft, tune } from '../core.js';

const XMAX = 34, YMIN = 3, YMAX = 28, SHIP_R = 1.15, HULL = 3;
const P = { gates: 6, time: 38, bonus: 6, bridgeGap: 78, traffic: 2, speed: 30, towerGap: 100 };

export default {
  id: 'delivery', title: '수송선 도시 비행', titleHtml: '수송선 <em>도시 비행</em>', sub: '공공의 가치를 잇는 항로, 더 나은 내일을 향해',
  intro: '<b>마우스 이동 또는 방향키/WASD</b>로 수송선을 위·아래·좌·우로 몰고, <b>Space(또는 마우스 누르기)</b>로 부스트해요.<br>휘는 하늘길에서 <b>공중 다리</b>(가운데 틈·위·아래), <b>건물과 건물 사이 틈</b>, 마주 오는 비행선을 피해 <b>초록 게이트</b>(+6초)를 지나 납품 현장까지!',
  time: P.time,
  say: { n: '건물 사이 틈과 공중 다리를 피해 납품 현장까지! 초록 게이트를 지나면 시간이 늘어나요.' },
  layout: { n: 'right:20px;bottom:150px;max-width:420px', keys: 'display:none' },
  rightHtml: `<div class="pan mission"><h4>🚀 미션</h4><ul id="h-mission"><li>납품 현장까지 안전하게 비행하세요.</li><li>건물 사이·공중 다리를 피해 게이트 통과</li><li>선체 ♥를 지키며 도착</li></ul><div style="margin-top:8px">선체 <b id="h-hull" style="color:#ff6b78;letter-spacing:2px">♥♥♥</b> · 게이트 <b id="h-gates">0/${P.gates - 1}</b></div><div style="margin-top:6px;font-size:12px;color:#9fd4ff">부스트 에너지 <b id="h-boost">40%</b></div></div>`,
  bottomHtml: `<div class="pan bar" style="padding:10px 26px;gap:26px"><div style="text-align:center"><small style="display:block;color:#9fd4ff">속도</small><b id="h-speed" style="font-size:30px">108</b><small style="color:#9fd4ff"> km/h</small></div><div><small style="display:block;color:#9fd4ff">수송 화물</small><b style="font-size:18px">공공가치 장비</b><div id="h-warn" style="font-size:13px;color:#ffb62e;min-height:18px"></div></div><div style="text-align:center"><b id="h-dist">0</b> m<div class="prog" style="margin-top:4px;width:200px"><i id="h-prog"></i></div></div></div>`,
  create(S) {
    const { scene, camera } = S;
    useEnv(0.1); tune({ s: 0.3, t: 0.9 });
    scene.background = new THREE.Color(0x050b22); scene.fog = new THREE.Fog(0x0a1640, 70, 330);
    scene.add(starfield(500, 900));
    scene.add(new THREE.HemisphereLight(0x8fc0ff, 0x1a1030, 0.45));
    const sun = new THREE.DirectionalLight(0x9ac4ff, 0.45); sun.position.set(-40, 120, 60); scene.add(sun);
    const moon = new THREE.Mesh(new THREE.SphereGeometry(18, 24, 16), glow(0xdfe8ff, 1)); moon.position.set(-160, 170, -600); scene.add(moon);

    /* ---------- 길(곡선) ---------- */
    const SEG = 110, M = Math.ceil((P.gates * SEG) / 70) + 3;
    const wp = [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, -45)]; let hd = 0, dir = Math.random() < 0.5 ? 1 : -1;
    for (let i = 0; i < M; i++) { hd += dir * rnd(0.5, 0.85); dir *= -1; const last = wp[wp.length - 1]; wp.push(new THREE.Vector3(last.x + Math.sin(hd) * 70, 0, last.z - Math.cos(hd) * 70)); }
    const curve = new THREE.CatmullRomCurve3(wp, false, 'centripetal'); const CLEN = Math.floor(curve.getLength()); const LEN = CLEN - 60;
    const pos = [], tan = [];
    for (let i = 0; i <= CLEN; i++) { const u = i / CLEN; pos.push(curve.getPointAt(u)); tan.push(curve.getTangentAt(u).setY(0).normalize()); }
    function frame(s) { const c = clamp(s, 0, CLEN - 1), i = Math.floor(c), f = c - i; const p = new THREE.Vector3().lerpVectors(pos[i], pos[i + 1], f); const t = new THREE.Vector3().lerpVectors(tan[i], tan[i + 1], f).normalize(); return { p, t, r: new THREE.Vector3(-t.z, 0, t.x) }; }
    const worldAt = (s, lx, ly) => { const f = frame(s); return new THREE.Vector3(f.p.x + f.r.x * lx, ly, f.p.z + f.r.z * lx); };
    const yawAt = (s) => { const t = frame(s).t; return Math.atan2(-t.x, -t.z); };

    /* ---------- 수송선 (Blender 모델) ---------- */
    const ship = new THREE.Group(); const sm = prop('ship', 2.3); sm.rotation.y = Math.PI; ship.add(sm); scene.add(ship);
    const eng = new THREE.PointLight(0x35c0ff, 1, 12); eng.position.set(0, 0.6, 3); ship.add(eng);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.7, 6, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0x4ad2ff, transparent: true, opacity: 0.18, toneMapped: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })); flame.rotation.x = Math.PI / 2; flame.position.set(0, 0.5, 6.2); ship.add(flame);

    /* ---------- 도시 ---------- */
    const bMat = new THREE.MeshStandardMaterial({ color: 0x0b1832, metalness: 0.6, roughness: 0.4, emissive: 0xffffff, emissiveMap: windowTex(11, 0.45), emissiveIntensity: 1.0 });
    const bGeo = new THREE.BoxGeometry(1, 1, 1);
    const capCols = [0xff5d73, 0x25e3ff, 0xffd166, 0x7aa2ff, 0xc792ea];
    const _d = new THREE.Object3D(), _c = new THREE.Color();
    const batch = (mat, max) => { const im = new THREE.InstancedMesh(bGeo, mat, max); im.count = 0; im.frustumCulled = false; scene.add(im); return { add(x, y, z, sx, sy, sz, ry, col, k = 1) { _d.position.set(x, y, z); _d.scale.set(sx, sy, sz); _d.rotation.set(0, ry, 0); _d.updateMatrix(); im.setMatrixAt(im.count, _d.matrix); if (col !== undefined) im.setColorAt(im.count, _c.set(col).multiplyScalar(k)); im.count++; } }; };
    const capMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    const bodies = batch(bMat, 900), caps = batch(capMat, 900);
    for (let s = -10; s < CLEN + 60; s += 11) for (const sd of [-1, 1]) {
      const w = rnd(9, 16), d = rnd(8, 11), h = rnd(55, 110); const lat = sd * (w / 2 + rnd(38, 46)); const c3 = worldAt(s, lat, -28 + h / 2);
      const yy = yawAt(s); bodies.add(c3.x, c3.y, c3.z, w, h, d, yy); caps.add(c3.x, c3.y + h / 2 + 0.3, c3.z, w + 0.6, 0.7, d + 0.6, yy, pick(capCols), 1.3);
    }
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600), new THREE.MeshStandardMaterial({ color: 0x06142e, metalness: 0.9, roughness: 0.2 })); floor.rotation.x = -Math.PI / 2; floor.position.set(pos[Math.floor(CLEN / 2)].x, -28, pos[Math.floor(CLEN / 2)].z); scene.add(floor);

    /* ---------- 장애물: 길 위 타워 쌍(건물 사이 틈) · 공중 다리 ---------- */
    const towers = [];
    for (let s = 70; s < LEN - 30; s += P.towerGap + rnd(-10, 10)) {
      for (const sd of [-1, 1]) {
        const w = 8, d = 9, top = 42, lat = sd * rnd(15, 19); const c = worldAt(s, lat, -28 + (top + 28) / 2);
        const yy = yawAt(s); bodies.add(c.x, c.y, c.z, w, top + 28, d, yy); caps.add(c.x, top, c.z, w + 0.5, 0.8, d + 0.5, yy, 0xffb62e, 1.6);
        towers.push({ s, lx: lat, w, d, top });
      }
      const ar = new THREE.Mesh(new THREE.ConeGeometry(1.4, 2.4, 3), glow(0x25e3ff, 2)); ar.rotation.x = Math.PI; ar.position.copy(worldAt(s - 4, 0, 33)); scene.add(ar);
    }
    const bridges = []; const bridgeMat = new THREE.MeshStandardMaterial({ color: 0x1b2d52, metalness: 0.8, roughness: 0.3, emissive: 0x2a8bff, emissiveIntensity: 0.5 });
    for (let s = 130; s < LEN - 30; s += P.bridgeGap + rnd(-10, 10)) {
      if (towers.some((b) => Math.abs(b.s - s) < 16)) continue;
      const by = rnd(8, 20), gx = rnd(-9, 9), gapHalf = 6.5, half = 40; const yaw = yawAt(s);
      const seg = (l0, l1) => { const len = l1 - l0, mid = (l0 + l1) / 2; const m = new THREE.Mesh(bGeo, bridgeMat); m.scale.set(len, 2.6, 3.4); m.position.copy(worldAt(s, mid, by)); m.rotation.y = yaw; scene.add(m); const gl = new THREE.Mesh(bGeo, glow(0xffb62e, 1.6)); gl.scale.set(len, 0.22, 3.6); gl.position.copy(worldAt(s, mid, by - 1.4)); gl.rotation.y = yaw; scene.add(gl); };
      seg(-half, gx - gapHalf); seg(gx + gapHalf, half); bridges.push({ s, by, gx, gapHalf });
    }
    const ships = []; for (let s = 100; s < LEN - 20 && P.traffic > 0; s += SEG / P.traffic) { const grp = new THREE.Group(); grp.add(prop('drone', 2.4)); scene.add(grp); ships.push({ grp, s0: s + rnd(-12, 12), lx: rnd(-XMAX * 0.8, XMAX * 0.8), ly: rnd(YMIN + 2, YMAX - 3), v: rnd(10, 18), sway: rnd(0, 4), ph: rnd(0, 6) }); }

    /* ---------- 게이트 · 납품 현장 ---------- */
    const gates = [];
    for (let i = 1; i <= P.gates; i++) {
      const last = i === P.gates; const gs = last ? LEN : (LEN * i) / P.gates; const gx = last ? 0 : rnd(-9, 9), gy = last ? 12 : rnd(7, 20);
      const m = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.32, 14, 48), glow(last ? 0xffd166 : 0x4dffa6, 2.4)); m.position.copy(worldAt(gs, gx, gy)); m.rotation.y = yawAt(gs); if (last) m.scale.setScalar(1.7); scene.add(m);
      gates.push({ mesh: m, s: gs, x: gx, y: gy, passed: false, last, r: last ? 7.4 : 4.0 });
    }
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(15, 15, 1.2, 36), new THREE.MeshStandardMaterial({ color: 0x3a4a8a, emissive: 0x16224a, metalness: 0.6, roughness: 0.3 })); pad.position.copy(worldAt(LEN + 28, 0, -10)); scene.add(pad);
    const hq = new THREE.Mesh(bGeo, bMat); hq.scale.set(14, 60, 14); hq.position.copy(worldAt(LEN + 34, 0, 8)); hq.rotation.y = yawAt(LEN); scene.add(hq);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(26, 6.5), new THREE.MeshBasicMaterial({ map: canvasTex(512, 128, (x, w, h) => { x.fillStyle = 'rgba(8,20,50,.9)'; x.fillRect(0, 0, w, h); x.strokeStyle = '#ffd166'; x.lineWidth = 5; x.strokeRect(3, 3, w - 6, h - 6); x.fillStyle = '#ffd166'; x.font = '900 60px sans-serif'; x.textAlign = 'center'; x.fillText('납품 현장', w / 2, 84); }), transparent: true, toneMapped: false })); sign.position.copy(worldAt(LEN + 14, 0, 24)); sign.rotation.y = yawAt(LEN) + Math.PI; scene.add(sign);

    /* ---------- 게임 상태 ---------- */
    let dist = 0, speed = P.speed, energy = 0.4, hull = HULL, t = 0, inv = 0, shake = 0, gatesDone = 0, done = false;
    let sx = 0, sy = 12, tx = 0, ty = 12, vx = 0, vy = 0, yawPrev = yawAt(0), boostPtr = false;
    const camPos = new THREE.Vector3(); const el = (id) => document.getElementById(id); const set = (id, v) => { const e = el(id); if (e) e.textContent = v; };
    const up = () => { boostPtr = false; };
    window.addEventListener('pointerup', up);
    const finish = (win, skill, note) => { if (done) return; done = true; setScore(Math.round(skill * 100)); endGame(win, note); };
    function crash(why) {
      if (inv > 0 || done) return; hull--; inv = 1.4; shake = 0.45; speed = Math.max(12, speed * 0.55);
      toast(why, 'bad'); say('n', `${why} 선체 ♥ ${Math.max(0, hull)} — 틈을 보고 천천히 지나가요.`); set('h-hull', '♥'.repeat(Math.max(0, hull)) + '♡'.repeat(HULL - Math.max(0, hull)));
      if (hull <= 0) finish(false, clamp(dist / LEN, 0, 0.95) * 0.9, `수송선이 파손됐어요 · ${Math.floor(dist)}m`);
    }
    return {
      move(ndc) { tx = clamp(ndc.x * XMAX, -XMAX, XMAX); ty = clamp(YMIN + (ndc.y * 0.5 + 0.5) * (YMAX - YMIN), YMIN, YMAX); },
      click(ndc) { this.move(ndc); boostPtr = true; },
      timeout() { finish(false, clamp(dist / LEN, 0, 0.95), `시간 종료 · ${Math.floor(dist)}m / ${LEN}m`); },
      update(dt) {
        if (done) return; t += dt; inv = Math.max(0, inv - dt); shake = Math.max(0, shake - dt);
        const kx = (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0); const ky = (keys.has('ArrowUp') || keys.has('KeyW') ? 1 : 0) - (keys.has('ArrowDown') || keys.has('KeyS') ? 1 : 0);
        if (kx || ky) { tx = clamp(tx + kx * 34 * dt, -XMAX, XMAX); ty = clamp(ty + ky * 22 * dt, YMIN, YMAX); }
        const px = sx, py = sy; sx += (tx - sx) * Math.min(1, dt * 7); sy += (ty - sy) * Math.min(1, dt * 6); vx = (sx - px) / Math.max(dt, 1e-4); vy = (sy - py) / Math.max(dt, 1e-4);
        const boosting = (boostPtr || keys.has('Space')) && energy > 0.01;
        if (boosting) { energy = Math.max(0, energy - dt * 0.32); speed += (P.speed * 1.7 - speed) * Math.min(1, dt * 2.2); } else { energy = Math.min(1, energy + dt * 0.04); speed += (P.speed - speed) * Math.min(1, dt * 1.2); }
        dist += speed * dt; const s = dist; const f = frame(s);
        ship.position.copy(worldAt(s, sx, sy)); const yaw = Math.atan2(-f.t.x, -f.t.z); let dyaw = yaw - yawPrev; dyaw = Math.atan2(Math.sin(dyaw), Math.cos(dyaw)); yawPrev = yaw;
        ship.rotation.set(clamp(vy * 0.02, -0.4, 0.4), yaw, clamp(-vx * 0.03 + (dyaw / Math.max(dt, 1e-4)) * 0.9, -0.8, 0.8), 'YXZ');
        ship.visible = !(inv > 0 && Math.floor(inv * 14) % 2); flame.scale.set(1, boosting ? 1.8 : 1, 1); flame.material.opacity = boosting ? 0.4 : 0.18;
        const sh = shake > 0 ? rnd(-0.25, 0.25) : 0; const camTarget = worldAt(s - 11, sx * 0.7 + sh, sy * 0.78 + 4.2 + sh);
        if (t < 0.1) camPos.copy(camTarget); else camPos.lerp(camTarget, 1 - Math.exp(-9 * dt)); camera.position.copy(camPos); camera.lookAt(worldAt(s + 26, sx * 0.45, sy * 0.8 + 0.8)); camera.fov = 64 + (speed - P.speed) * 0.25; camera.updateProjectionMatrix();
        for (const b of towers) if (Math.abs(b.s - s) < b.d / 2 + 1.2 && Math.abs(sx - b.lx) < b.w / 2 + SHIP_R && sy < b.top + SHIP_R) crash('건물에 부딪혔어요!');
        for (const b of bridges) if (Math.abs(b.s - s) < 2.8 && Math.abs(sy - b.by) < 1.3 + SHIP_R * 0.8 && Math.abs(sx - b.gx) > b.gapHalf - SHIP_R * 0.5) crash('공중 다리에 부딪혔어요!');
        for (const o of ships) { const os = o.s0 - o.v * t, ox = o.lx + Math.sin(t * 0.8 + o.ph) * o.sway; o.grp.position.copy(worldAt(os, ox, o.ly)); o.grp.rotation.y = yawAt(os) + Math.PI; if (Math.abs(os - s) < 3.6 && Math.hypot(ox - sx, o.ly - sy) < 2.9) crash('다른 비행선과 부딪혔어요!'); }
        gates.forEach((gt, i) => {
          const near = !gt.passed && i === gatesDone; gt.mesh.rotation.z += dt * (near ? 1.6 : 0.5); gt.mesh.scale.setScalar((gt.last ? 1.7 : 1) * (near ? 1 + Math.sin(t * 6) * 0.04 : 1));
          if (!gt.passed && s >= gt.s) {
            gt.passed = true; const hit = Math.hypot(sx - gt.x, sy - gt.y) < gt.r;
            if (gt.last) { mission(0, true); mission(2, hull > 0); finish(true, clamp(0.86 + 0.047 * hull, 0, 1), `납품 현장 도착! 남은 시간 ${Math.max(0, getTimeLeft()).toFixed(0)}초 · 선체 ♥ ${hull}`); }
            else if (hit) { gatesDone = i + 1; setTimeLeft(getTimeLeft() + P.bonus); energy = Math.min(1, energy + 0.25); toast(`납품 게이트 ${gatesDone}/${P.gates - 1} 통과! +${P.bonus}초`, 'good'); mission(1, true); }
            else { gatesDone = i + 1; toast('게이트를 놓쳤어요! (보너스 없음)', 'bad'); }
            set('h-gates', `${Math.min(gatesDone, P.gates - 1)}/${P.gates - 1}`);
          }
        });
        set('h-speed', Math.round(speed * 3.6)); set('h-dist', `${Math.floor(dist)} / ${LEN}`); const pg = el('h-prog'); if (pg) pg.style.width = clamp(dist / LEN, 0, 1) * 100 + '%'; set('h-boost', Math.round(energy * 100) + '%');
        const warn = [...bridges.map((b) => ({ d: b.s - dist, l: '공중 다리' })), ...towers.map((b) => ({ d: b.s - dist, l: '건물 사이 틈' }))].filter((w) => w.d > 4 && w.d < 60).sort((a, b) => a.d - b.d)[0]; set('h-warn', warn ? `⚠ ${warn.l} ${Math.round(warn.d)}m` : '');
        setScore(Math.round(clamp(dist / LEN, 0, 1) * 100));
      },
      dispose() { window.removeEventListener('pointerup', up); },
    };
  },
};
