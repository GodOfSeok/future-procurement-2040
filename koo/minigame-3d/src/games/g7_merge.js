import { THREE, canvasTex, glow, prop, addScore, say, mission, endGame, rnd, useEnv, keys, windowTex, mascotSprite, rayPlane, tune } from '../core.js';

// 원본(2D) merge.js 이식: 12단계·반지름(px)·스폰·충돌/병합·경고선·점수·제한시간 규칙은 그대로.
// 물리는 원본과 같은 2D 픽셀 좌표로 계산하고, 3D 장면에는 K(px→월드) 배율로 환산해 표시한다.
// [이름, 반지름(px), 색, 설명, 사용할 3D 모델(0~6 = merge_1..7), 색조]
const TIERS = [
  ['나사 부품', 17, '#ffd9b3', '아주 작은 부품', 0, null],
  ['배터리 셀', 23, '#ffc2c2', '전기를 담는 부품', 0, '#ffb066'],
  ['센서', 29, '#c4e3ff', '주변을 느끼는 부품', 1, null],
  ['AI 칩', 36, '#d4f5c0', '스스로 생각하는 두뇌', 2, null],
  ['시제품 로봇', 44, '#f3cdf8', '아직 시험 중인 로봇', 4, '#e9a8ff'],
  ['산불 감시 드론', 53, '#ffe9a8', '혁신제품! 산불을 먼저 찾아요', 5, null],
  ['자율주행 셔틀', 63, '#a9d0ff', '혁신제품! 운전사 없이 달려요', 4, '#6fb0ff'],
  ['재활 로봇 팔', 74, '#b8f2f0', '혁신제품! 다친 몸을 도와줘요', 6, '#5fe6d6'],
  ['공공 관측 위성', 86, '#ffc8c8', '혁신제품! 하늘에서 재난을 봐요', 3, '#ff9a9a'],
  ['스마트 시티', 99, '#d9f3dd', '혁신제품! 도시 전체를 돌봐요', 6, '#8de89d'],
  ['달 기지 (2050)', 112, '#fff3b0', '이스터에그! 2050년의 꿈', 6, '#ffe58a'],
  ['우주 정거장 (2050)', 126, '#e5c8fb', '이스터에그! 조달청도 우주로', 6, '#cf9bff'],
];
const MAXT = TIERS.length - 1;
const INNO_FROM = 5; // 이 단계부터 혁신제품
const EGG_FROM = 10; // 이 단계부터 이스터에그
const L = 270, R = 590, TOP = 66, BOT = 476, LINE = 112; // 원본 병 안쪽 범위(px)와 경고선
// 원본 파라미터 기본값
const P = { goalTier: 5, time: 180, startMax: 3, gravity: 900 };
const GOAL = Math.max(1, Math.min(MAXT - 1, Math.round(P.goalTier)));
const START_MAX = Math.max(0, Math.min(4, Math.round(P.startMax)));

const BASE = [0.28, 0.34, 0.4, 0.47, 0.55, 0.64, 0.75]; // merge_1..7 모델 기본 반지름
const K = 7.2 / (R - L); // px → 월드 (병 폭 7.2, 표시 전용)
// 단계별 채도 높은 구분 색(공 틴트·링·번호 배지)
const HUE = ['#ff9a3c', '#ff4f5e', '#2fa8ff', '#3fd45a', '#c25bff', '#ffd21f', '#2f6bff', '#14d9c4', '#ff6f9c', '#7ae03a', '#ffe14a', '#a77bff'];
const CX = (L + R) / 2;
const WX = (px) => (px - CX) * K;
const WY = (py) => (BOT - py) * K;
const WR = (R - L) / 2 * K; // 병 안쪽 반지름(월드)
const dotColor = (i) => TIERS[i][2];

export default {
  id: 'merge', title: '혁신제품 합치기', titleHtml: '<em>혁신제품</em> 합치기', sub: '혁신적인 기술이 모여 더 나은 대한민국을 만듭니다.',
  intro: '<b>화면을 움직여(또는 ← →)</b> 놓을 위치를 정하고 <b>클릭(또는 Space)</b>하면 부품이 떨어져요.<br><b>같은 부품 둘이 닿으면 합쳐져서 다음 단계</b>가 돼요. 목표는 <b>산불 감시 드론</b>(첫 혁신제품)! 그 뒤에도 계속 합치면 2050년 이스터에그 제품이 나와요.<br>병이 꽉 차서 경고선을 넘은 채로 오래 있으면 끝나요.',
  time: P.time,
  say: { d: '같은 기술이 만나면 더 큰 혁신이 돼요! 함께 만들어볼까요?', n: '조달로 연결된 혁신이, 더 나은 내일을 만들어요!' },
  layout: { n: 'left:10px;top:150px;max-width:260px', d: 'left:10px;top:236px;max-width:260px', keys: 'left:20px;bottom:18px;display:none' },
  rightHtml: `<div class="pan stat"><div><small>다음 부품</small><b id="g7-next" style="font-size:13px">—</b><small id="g7-nextd" style="display:block;margin-top:2px;font-size:10.5px"></small></div></div>
   <div class="pan mission" style="padding:8px 10px"><h4 style="font-size:12px;margin:0 0 3px">🧬 진화의 길</h4><div id="g7-evo">${TIERS.map((T, i) => `<div style="display:flex;align-items:center;gap:7px;margin:1px 0;font-size:11px;white-space:nowrap" id="g7-e${i}"><i style="width:11px;height:11px;border-radius:50%;background:${dotColor(i)};display:inline-block;flex:none"></i><span>—</span></div>`).join('')}</div><small style="display:block;margin-top:5px;font-size:10px;opacity:.75"><span style="color:#ffc933">◆</span> 혁신제품 · <span style="color:#c18bff">✦</span> 이스터에그</small></div>
   <div class="pan stat"><div><small>최고 점수</small><b id="g7-best" style="font-size:14px">0</b></div></div>`,
  bottomHtml: `<div id="g7-readable" style="position:fixed;left:24px;top:116px;padding:12px 18px;background:#0a1e32;border:1px solid #69c4d4;border-radius:12px;pointer-events:none;color:#fff;font-size:24px;font-weight:900"><small style="display:block;font-size:12px;color:#9ccbd8">이번에 놓을 부품</small><span id="g7-readable-name"></span></div><div id="g7-msg" style="position:fixed;left:42%;top:74px;transform:translateX(-50%);max-width:46vw;padding:6px 16px;border-radius:12px;background:rgba(6,20,48,.88);border:1px solid #38d8ff;color:#fff2a8;font-weight:800;font-size:16px;opacity:0;pointer-events:none;white-space:nowrap;transition:opacity .15s"></div>
   <button class="btn go" id="g7-result" style="display:none;position:fixed;left:42%;bottom:26px;transform:translateX(-50%);pointer-events:auto">이만하고 결과 보기</button>`,
  missionTitle: '오늘의 미션', mission: [`${TIERS[GOAL][0]} 1개 이상 만들기`],
  create(S) {
    const { scene, camera } = S;
    const $ = (id) => document.getElementById(id);
    useEnv(0.25);
    scene.background = new THREE.Color(0x040b22); scene.fog = new THREE.Fog(0x040b22, 30, 80); tune({ s: 0.3, t: 0.92 });
    camera.position.set(0, 5.2, 16); camera.lookAt(0, 5.2, 0); camera.fov = 42; camera.updateProjectionMatrix();
    scene.add(new THREE.HemisphereLight(0xbfe0ff, 0x203060, 0.7));
    const sp = new THREE.SpotLight(0xe6f4ff, 12, 50, 0.7, 0.5, 1.2); sp.position.set(0, 14, 12); sp.target.position.set(0, 3, 0); scene.add(sp, sp.target);
    const p1 = new THREE.PointLight(0x2a8bff, 10, 30); p1.position.set(-8, 4, 5); scene.add(p1);
    const p2 = new THREE.PointLight(0xffa13a, 8, 30); p2.position.set(8, 3, 5); scene.add(p2);
    const p3 = new THREE.PointLight(0x38d8ff, 1, 14); p3.position.set(0, 5, 4); scene.add(p3);
    const fl = new THREE.DirectionalLight(0xffffff, 0.7); fl.position.set(-2, 6, 14); fl.target.position.set(0, 4, 0); scene.add(fl, fl.target);
    for (let i = 0; i < 34; i++) { const h = rnd(5, 22), w = rnd(1.8, 3.4); const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), new THREE.MeshStandardMaterial({ color: 0x060d20, emissive: 0xffffff, emissiveMap: windowTex(i, 0.5), emissiveIntensity: 0.22 })); b.position.set((i - 17) * 3.4 + 1.7, h / 2 - 2, -16 - (i % 3) * 4); scene.add(b); }
    // 원통 뒤 어두운 패널(공이 배경에 묻히지 않게)
    const back = new THREE.Mesh(new THREE.PlaneGeometry(WR * 2 + 2.2, WY(TOP) + 2.4), new THREE.MeshBasicMaterial({ color: 0x050a18, transparent: true, opacity: 0.72, toneMapped: false, fog: false }));
    back.position.set(0, (WY(TOP) + 2.4) / 2 - 0.9, -3.2); scene.add(back);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(30, 64), new THREE.MeshStandardMaterial({ color: 0x08142e, metalness: 0.9, roughness: 0.2 })); floor.rotation.x = -Math.PI / 2; floor.position.y = -0.6; scene.add(floor);

    // 받침대 + 유리 원통 용기
    const GH = WY(TOP) + 0.45; // 원통 높이
    const base = new THREE.Mesh(new THREE.CylinderGeometry(WR + 0.7, WR + 1.2, 0.6, 64), new THREE.MeshStandardMaterial({ color: 0x102a58, metalness: 0.9, roughness: 0.22 })); base.position.y = -0.31; scene.add(base);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(WR + 0.45, 0.05, 10, 80), glow(0xffb62e, 0.55)); ring.rotation.x = Math.PI / 2; ring.position.y = 0.02; scene.add(ring);
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(WR + 0.1, WR + 0.1, GH, 72, 1, true), new THREE.MeshPhysicalMaterial({ color: 0x9fd8ff, transparent: true, opacity: 0.045, roughness: 0.05, metalness: 0, side: THREE.DoubleSide, depthWrite: false }));
    glass.position.y = GH / 2; scene.add(glass);
    for (const yy of [0.02, GH]) { const rim = new THREE.Mesh(new THREE.TorusGeometry(WR + 0.1, 0.035, 10, 96), glow(0x7fe0ff, 0.5)); rim.rotation.x = Math.PI / 2; rim.position.y = yy; scene.add(rim); }
    // 경고선(원본: 흰 점선, 위험 시 붉게 깜박임)
    const lineY = WY(LINE);
    const lineMat = glow(0xffffff, 0.5);
    const line = new THREE.Mesh(new THREE.TorusGeometry(WR + 0.1, 0.018, 8, 96), lineMat); line.rotation.x = Math.PI / 2; line.position.y = lineY; scene.add(line);
    const lblTex = canvasTex(128, 40, (x, w, h) => { x.font = '800 24px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.fillText('경고선', w / 2, h / 2); });
    const lblMat = new THREE.SpriteMaterial({ map: lblTex, transparent: true, toneMapped: false });
    const lbl = new THREE.Sprite(lblMat); lbl.scale.set(1.2, 0.375, 1); lbl.position.set(WR - 0.5, lineY + 0.3, WR + 0.15); scene.add(lbl);
    const claw = prop('claw', 1.1);
    claw.traverse((o) => { if (!o.isMesh || !o.material) return; o.material = Array.isArray(o.material) ? o.material.map((mm) => mm.clone()) : o.material.clone(); [].concat(o.material).forEach((mm) => { if ('emissiveIntensity' in mm) mm.emissiveIntensity = Math.min(mm.emissiveIntensity * 0.1, 0.3); if (mm.isMeshBasicMaterial && mm.color) mm.color.multiplyScalar(0.6); }); }); claw.position.y = WY(TOP) + 1.9; scene.add(claw);
    const dari = mascotSprite('d', 2.3); dari.position.set(-7.4, -0.5, 2.5); scene.add(dari);
    const narmi = mascotSprite('n', 1.9); narmi.position.set(7.0, -0.5, 3); scene.add(narmi);
    // 조준선(원본: 점선 가이드)
    const aimMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x25e3ff).multiplyScalar(0.8), transparent: true, opacity: 0.4, depthTest: false, toneMapped: false });
    const aim = new THREE.Mesh(new THREE.BoxGeometry(0.02, WY(LINE - 40), 0.02), aimMat); aim.renderOrder = 5; scene.add(aim);

    // 공 3D 표시
    const ringGeo = new THREE.TorusGeometry(1, 0.03, 8, 56);
    const goldRing = glow(0xffc933, 0.7), purpleRing = glow(0xb17cf0, 0.7);
    const tierRing = HUE.map((c) => glow(c, 0.8));
    const lblTexs = TIERS.map((T, i) => canvasTex(64, 64, (x, w, h) => { x.beginPath(); x.arc(32, 32, 28, 0, Math.PI * 2); x.fillStyle = 'rgba(8,14,34,.82)'; x.fill(); x.lineWidth = 5; x.strokeStyle = HUE[i]; x.stroke(); x.font = '800 32px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.fillText(String(i + 1), 32, 34); }));
    function mkMesh(tier) {
      const T = TIERS[tier]; const g = new THREE.Group();
      const radius=T[1]*K, m=new THREE.Group();
      const bodyMat=new THREE.MeshStandardMaterial({color:new THREE.Color(HUE[tier]).lerp(new THREE.Color(0xffffff),0.48),roughness:0.85,metalness:0});
      const body=new THREE.Mesh(new THREE.SphereGeometry(radius,32,24),bodyMat);m.add(body);
      const icons=['🔩','🔋','📡','🧠','🤖','🚁','🚐','🦾','🛰️','🏙️','🌙','🚀'];
      const face=canvasTex(512,512,(x)=>{
        x.clearRect(0,0,512,512);x.textAlign='center';x.textBaseline='middle';
        x.font='180px "Apple Color Emoji","Segoe UI Emoji",sans-serif';x.fillText(icons[tier],256,150);
        x.fillStyle='#233d44';
        for(const px of [180,332]){x.beginPath();x.ellipse(px,320,15,22,0,0,Math.PI*2);x.fill();}
        x.strokeStyle='#233d44';x.lineWidth=10;x.lineCap='round';x.beginPath();x.arc(256,330,33,0.15,Math.PI-.15);x.stroke();
        x.fillStyle='#f4aab7';for(const px of [135,377]){x.beginPath();x.ellipse(px,350,27,14,0,0,Math.PI*2);x.fill();}
      });
      // Camera-facing print layer: it must not rotate into the sphere or disappear behind the glass.
      const visor=new THREE.Sprite(new THREE.SpriteMaterial({map:face,transparent:true,toneMapped:false,depthTest:false,depthWrite:false}));
      visor.scale.set(radius*1.8,radius*1.8,1);visor.position.z=radius*1.1;visor.renderOrder=6;g.add(visor);
      const nameTag=new THREE.Sprite(new THREE.SpriteMaterial({map:canvasTex(512,112,(c,w,h)=>{c.clearRect(0,0,w,h);c.fillStyle='#fff0c9';c.shadowColor='#07101e';c.shadowBlur=6;c.shadowOffsetY=3;c.font='400 72px NameLabel,GameLabel,sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(T[0].replace(' (2050)',''),w/2,h/2,w-24);}),toneMapped:false,depthTest:false,depthWrite:false}));
      const labelWidth=Math.max(1.9,radius*1.95),labelHeight=Math.max(.52,radius*.43);nameTag.scale.set(labelWidth,labelHeight,1);nameTag.position.set(0,-radius-.12,radius*1.15);nameTag.renderOrder=7;g.add(nameTag);
      const accent=new THREE.MeshStandardMaterial({color:HUE[tier],roughness:0.4,metalness:0.15});
      // Twelve visual combinations; every accessory stays within the original collision radius.
      g.add(m); g.userData.m = m;
      { const rg = new THREE.Mesh(ringGeo, tier >= EGG_FROM ? purpleRing : tier >= INNO_FROM ? goldRing : tierRing[tier]); rg.scale.setScalar(T[1] * K * 1.02); g.add(rg); }

      scene.add(g);
      return g;
    }
    const killMesh = (g) => { scene.remove(g); };

    // ---- 원본 상태 변수 ----
    let balls = [], pops = [], t = 0, score = 0, maxT = 0, found = new Set(), drop = 0.2, curX = CX, nextT = 0, curT = 0, msgT = 0, reached = false, danger = 0, over = false, evoDirty = true;
    const rt = () => Math.floor(Math.random() * (START_MAX + 1));
    curT = rt(); nextT = rt();
    const mass = (b) => b.r * b.r;
    let pv = null, pvT = -1; // 떨어뜨릴 부품 미리보기

    function add(tier, x, y, vx = 0, vy = 0) {
      const b = { x, y, vx, vy, t: tier, r: TIERS[tier][1], age: 0, m: false, grow: 0.6, mesh: mkMesh(tier) };
      balls.push(b);
      return b;
    }
    function release() {
      if (over || drop > 0) return;
      const r = TIERS[curT][1];
      add(curT, Math.max(L + r, Math.min(R - r, curX)), LINE - 46 - r * 0.2, 0, 60);
      drop = 0.55;
      curT = nextT; nextT = rt();
      setNext();
    }
    function setMsg(text, sec) { msgT = sec; const e = $('g7-msg'); if (e) e.textContent = text; }
    function setNext() {
      const e = $('g7-next'); if (e) e.innerHTML = `<span style="color:${TIERS[nextT][2]}">${TIERS[nextT][0]}</span>`;
      const d = $('g7-nextd'); if (d) d.textContent = TIERS[nextT][3];
    }
    function paintEvo() {
      for (let i = 0; i <= MAXT; i++) {
        const row = $('g7-e' + i); if (!row) continue;
        const seen = found.has(i) || i === 0 || i <= maxT;
        const sp = row.lastChild; const mark = i >= EGG_FROM ? ' <b style="color:#c18bff">✦</b>' : i >= INNO_FROM ? ' <b style="color:#ffc933">◆</b>' : '';
        sp.innerHTML = `${i + 1}. ${seen ? TIERS[i][0].replace(' (2050)', '') : '???'}${seen ? mark : ''}`;
        row.style.opacity = seen ? '1' : '0.4'; row.style.fontWeight = i === maxT ? '900' : '500';
      }
    }
    const toWorldX = (ndc) => { const p = rayPlane(ndc, new THREE.Vector3(0, 0, 1), 0); return p ? p.x / K + CX : curX; };

    function step(dt) {
      const SUB = 6, h = dt / SUB;
      for (let s = 0; s < SUB; s++) {
        for (const b of balls) {
          b.vy += P.gravity * h; b.x += b.vx * h; b.y += b.vy * h; b.vx *= 0.9993; b.vy *= 0.9993;
          if (b.x - b.r < L) { b.x = L + b.r; b.vx = Math.abs(b.vx) * 0.2; }
          if (b.x + b.r > R) { b.x = R - b.r; b.vx = -Math.abs(b.vx) * 0.2; }
          if (b.y + b.r > BOT) { b.y = BOT - b.r; b.vy = -Math.abs(b.vy) * 0.12; b.vx *= 0.96; }
        }
        const merges = [];
        for (let pass = 0; pass < 2; pass++) {
          for (let i = 0; i < balls.length; i++) {
            for (let j = i + 1; j < balls.length; j++) {
              const a = balls[i], b = balls[j];
              const dx = b.x - a.x, dy = b.y - a.y, rs = a.r + b.r;
              if (Math.abs(dx) > rs || Math.abs(dy) > rs) continue;
              const d2 = dx * dx + dy * dy;
              if (d2 >= rs * rs) continue;
              const d = Math.sqrt(d2) || 0.001;
              if (a.t === b.t && a.t < MAXT && !a.m && !b.m) { a.m = b.m = true; merges.push([a, b]); continue; }
              if (a.m || b.m) continue;
              const nx = dx / d, ny = dy / d, ov = rs - d, ma = mass(a), mb = mass(b);
              a.x -= nx * ov * (mb / (ma + mb)) * 0.9; a.y -= ny * ov * (mb / (ma + mb)) * 0.9;
              b.x += nx * ov * (ma / (ma + mb)) * 0.9; b.y += ny * ov * (ma / (ma + mb)) * 0.9;
              const rvn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
              if (rvn < 0) {
                const imp = (-(1.05) * rvn) / (1 / ma + 1 / mb);
                a.vx -= (imp * nx) / ma; a.vy -= (imp * ny) / ma; b.vx += (imp * nx) / mb; b.vy += (imp * ny) / mb;
                const tx = -ny, ty = nx, rvt = (b.vx - a.vx) * tx + (b.vy - a.vy) * ty; // 살짝 마찰
                a.vx += tx * rvt * 0.02; a.vy += ty * rvt * 0.02; b.vx -= tx * rvt * 0.02; b.vy -= ty * rvt * 0.02;
              }
            }
          }
        }
        for (const [a, b] of merges) {
          const nt = a.t + 1;
          const nb = add(nt, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.vx + b.vx) / 2, (a.vy + b.vy) / 2);
          nb.grow = 0; a.dead = b.dead = true; killMesh(a.mesh); killMesh(b.mesh);
          const pm = new THREE.MeshBasicMaterial({ color: new THREE.Color(HUE[nt]), transparent: true, toneMapped: false });
          const pr = new THREE.Mesh(ringGeo, pm); pr.position.set(WX(nb.x), WY(nb.y), 1); scene.add(pr);
          pops.push({ mesh: pr, r: nb.r, life: 0.45 });
          const gain = (nt + 1) * (nt + 1) * 2; addScore(gain); score += gain;
          if (nt > maxT) { maxT = nt; }
          evoDirty = true;
          if (!found.has(nt)) {
            found.add(nt);
            if (nt >= EGG_FROM) setMsg(`✨ 이스터에그! ${TIERS[nt][0]}`, 2.4);
            else if (nt >= INNO_FROM) setMsg(`🎉 혁신제품 탄생! ${TIERS[nt][0]}`, 2.4);
            else setMsg(`${TIERS[nt][0]}로 업그레이드!`, 1);
            say('d', `${TIERS[nt][0]}${nt < MAXT ? ' 완성! 더 큰 혁신을 향해!' : '!'}`);
          }
          if (nt >= GOAL && !reached) {
            reached = true; mission(0, true);
            const rb = $('g7-result'); if (rb) rb.style.display = 'block';
            setMsg(`🎉 목표 달성! ${TIERS[nt][0]} — 더 합쳐 볼까요?`, 3);
            say('n', `${TIERS[nt][0]} 완성! 오늘의 미션 달성이에요!`);
          }
        }
        if (merges.length) balls = balls.filter((b) => !b.dead);
      }
    }

    function finish(msg) { if (over) return; over = true; endGame(reached, msg); }

    return {
      hud() {
        for (const id of ['b-d', 'b-n']) { const e = $(id); if (!e) continue; e.style.padding = '6px 9px'; e.style.gap = '6px'; const im = e.querySelector('img'); if (im) { im.style.width = '32px'; im.style.height = '32px'; im.style.objectFit = 'contain'; } const pp = e.querySelector('p'); if (pp) pp.style.cssText += ';font-size:11px;line-height:1.3;margin:0'; const wh = e.querySelector('.who'); if (wh) wh.style.fontSize = '11px'; }
        setNext(); paintEvo();
        const best = Number(localStorage.getItem('best-merge') || 0); const be = $('g7-best'); if (be) be.textContent = best.toLocaleString();
        const rb = $('g7-result'); if (rb) rb.onclick = () => finish(`최고: ${TIERS[maxT][0]} · 점수 ${score}`);
      },
      move(ndc) { curX = toWorldX(ndc); },
      click(ndc) { curX = toWorldX(ndc); release(); },
      key(code, down) {
        if (!down) return;
        if (code === 'Space') release();
        if (code === 'ArrowLeft' || code === 'KeyA') curX -= 22;
        if (code === 'ArrowRight' || code === 'KeyD') curX += 22;
      },
      update(dt, tt) {
        t += dt; drop = Math.max(0, drop - dt); msgT = Math.max(0, msgT - dt);
        // 키를 계속 누르고 있을 때(원본의 키 반복 입력 대응)
        const kd = (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0);
        this._hold = kd ? (this._hold || 0) + dt : 0;
        if (kd && this._hold > 0.4) curX += kd * 22 * 30 * dt;
        curX = Math.max(L, Math.min(R, curX));
        step(dt);
        for (const b of balls) { b.age += dt; b.grow = Math.min(1, b.grow + dt * 5); }
        for (const p of pops) { p.life -= dt; const f = Math.max(0, p.life) / 0.45; p.mesh.scale.setScalar(p.r * K * (1.1 + (0.45 - p.life) * 1.5)); p.mesh.material.opacity = f; }
        pops = pops.filter((p) => { if (p.life > 0) return true; scene.remove(p.mesh); p.mesh.material.dispose(); return false; });
        // 경고선: 오래 넘어가 있으면 끝
        const over_ = balls.some((b) => b.age > 1.4 && b.y - b.r < LINE && Math.hypot(b.vx, b.vy) < 40);
        danger = over_ ? danger + dt : Math.max(0, danger - dt * 2);
        if (danger > 2.4) { finish(`병이 가득 찼어요 · 최고 ${TIERS[maxT][0]}`); return; }
        // ---- 3D 표시 갱신 ----
        for (const b of balls) {
          const gm = b.mesh, vis = 0.6 + 0.4 * b.grow;
          gm.position.set(WX(b.x), WY(b.y), 0); gm.scale.setScalar(vis);
          const m = gm.userData.m; m.rotation.z += (Math.max(-0.4, Math.min(0.4, -b.vx * 0.003)) - m.rotation.z) * Math.min(1, dt * 8); m.rotation.y = Math.sin(tt + b.t) * 0.12;
        }
        // 미리보기
        if (pvT !== curT) { if (pv) killMesh(pv); pv = mkMesh(curT); pvT = curT; }
        const r = TIERS[curT][1], px = Math.max(L + r, Math.min(R - r, curX)), py = LINE - 46 - r * 0.2;
        const readable=$('g7-readable-name');if(readable) readable.textContent=['🔩','🔋','📡','🧠','🤖','🚁','🚐','🦾','🛰️','🏙️','🌙','🚀'][curT]+' '+TIERS[curT][0];
        pv.visible = !over && drop <= 0; pv.position.set(WX(px), WY(py), 0);
        claw.position.x = WX(px); claw.position.y = WY(py) + r * K + 0.9;
        aim.visible = !over; aim.position.set(WX(px), WY(LINE - 40) / 2, 0);
        // 경고선 색
        if (danger > 0) { const a = 0.5 + 0.5 * Math.sin(t * 12); lineMat.color.setRGB(1.2 * (0.5 + 0.5 * a), 0.2, 0.2); } else lineMat.color.setRGB(0.5, 0.5, 0.5);
        // 메시지/도감
        const me = $('g7-msg'); if (me) me.style.opacity = msgT > 0 ? '1' : '0';
        if (evoDirty) { evoDirty = false; paintEvo(); }
        dari.position.y = -0.5 + Math.sin(t * 2) * 0.06;
      },
      idle(dt, tt) { dari.position.y = -0.5 + Math.sin(tt * 2) * 0.06; },
      timeout() { finish(`시간 종료 · 최고 ${TIERS[maxT][0]}`); },
    };
  },
};
