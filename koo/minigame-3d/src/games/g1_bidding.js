// 입찰 심사 — 원본 mini/purchase.js 방식 그대로(최저가 순서 → 담합 두더지 → 결재 도장 → 6개월 뒤), 모습만 3D
import { THREE, canvasTex, glow, std, prop, setScore, say, mission, endGame, shuffle, rnd, pick, raycast, toast, useEnv, windowTex, gridFloor, tune } from '../core.js';

const ORDER_SEC = 10, MOLE_SEC = 30, N_BIDS = 5;
const NAMES = ['한빛그린텍', '미래공조', '누리에어', '바람솔루션', '맑은숨테크', '하늘정공', '새솔에어텍', '푸른공기산업', '다온환경', '가람테크', '온새미로', '해오름시스템', '별빛에어', '청람기술', '그린웨이브', '숨결과학', '미르공조', '늘봄환경', '이음테크', '단비에어', '나래설비', '여울산업'];
const COLORS = ['#2f9e6a', '#3b6fd6', '#d0702a', '#8e44ad', '#c0392b', '#16a085', '#b7950b', '#2c3e50'];
const KEYS = ['KeyQ', 'KeyW', 'KeyE', 'KeyA', 'KeyS', 'KeyD', 'KeyZ', 'KeyX', 'KeyC'];
const won = (v) => `${v.toFixed(1)}억`;
const STEPS = ['최저가 순서', '담합 두더지', '결재 도장', '6개월 뒤'];

function rr(x, px, py, w, h, r) { x.beginPath(); x.moveTo(px + r, py); x.arcTo(px + w, py, px + w, py + h, r); x.arcTo(px + w, py + h, px, py + h, r); x.arcTo(px, py + h, px, py, r); x.arcTo(px, py, px + w, py, r); x.closePath(); }
function envTex(name, price, col, rank) {
  return canvasTex(768,960,(x,w,h)=>{
    const paper=x.createLinearGradient(0,0,w,h);paper.addColorStop(0,'#e8e8e1');paper.addColorStop(.5,'#d4dde1');paper.addColorStop(1,'#becdd7');
    x.fillStyle=paper;rr(x,8,8,w-16,h-16,28);x.fill();
    x.strokeStyle=col;x.lineWidth=12;rr(x,8,8,w-16,h-16,28);x.stroke();
    x.strokeStyle='#a5b6c1';x.lineWidth=3;x.beginPath();x.moveTo(18,160);x.lineTo(w/2,490);x.lineTo(w-18,160);x.moveTo(18,700);x.lineTo(w/2,490);x.lineTo(w-18,700);x.stroke();
    x.textAlign='center';x.textBaseline='middle';x.fillStyle='#132a40';x.font='900 62px sans-serif';x.fillText(name,w/2,108,w-60);
    // Distinct architectural company emblem, matching the concept envelope.
    x.save();x.translate(w/2,295);x.strokeStyle=col;x.lineWidth=8;
    for(let i=0;i<3;i++){let bx=(i-1)*74,bh=90+i*30;x.strokeRect(bx-28,-bh/2,56,bh);for(let j=0;j<3;j++){x.beginPath();x.moveTo(bx-15,-bh/2+24+j*28);x.lineTo(bx+15,-bh/2+24+j*28);x.stroke();}}
    x.restore();
    const sg=x.createRadialGradient(365,455,8,384,485,76);sg.addColorStop(0,'#f2d18a');sg.addColorStop(.55,'#c79a48');sg.addColorStop(1,'#79551e');x.fillStyle=sg;x.beginPath();x.arc(w/2,485,76,0,7);x.fill();
    x.strokeStyle='#ecd097';x.lineWidth=4;x.beginPath();x.arc(w/2,485,61,0,7);x.stroke();x.fillStyle='#392810';x.font='900 38px sans-serif';x.fillText('입찰',w/2,485);
    x.fillStyle='#dce6eb';rr(x,36,690,w-72,214,18);x.fill();x.fillStyle='#14263d';x.font='900 150px sans-serif';x.fillText(price.toFixed(1),w/2-35,785,560);x.font='800 42px sans-serif';x.fillText('억원',w-103,805);
    x.fillStyle=col;x.fillRect(40,925,w-80,10);
    if(rank){x.fillStyle='#213d50';x.beginPath();x.arc(w-72,193,46,0,7);x.fill();x.fillStyle='#f0d291';x.font='900 50px sans-serif';x.fillText(String(rank),w-72,193);}
  });
}
function panelTex(draw) { return canvasTex(1024, 512, (x, w, h) => { x.fillStyle = 'rgba(5,24,66,.9)'; rr(x, 4, 4, w - 8, h - 8, 28); x.fill(); x.strokeStyle = '#46c8ff'; x.lineWidth = 5; rr(x, 4, 4, w - 8, h - 8, 28); x.stroke(); draw(x, w, h); }); }
const T = (x, s, px, py, size = 36, col = '#e6f3ff', al = 'center', wt = 800) => { x.fillStyle = col; x.textAlign = al; x.font = `${wt} ${size}px sans-serif`; x.fillText(s, px, py); };

export default {
  id: 'bidding', title: '입찰 심사', sub: '가장 합리적인 제안, 우리 교육의 내일을 만듭니다.',
  intro: '<b>① 최저가 순서</b> 입찰가를 싼 순서대로 누르기 → <b>② 담합 두더지</b> 같은 가격 두 업체를 쾅! → <b>③ 결재 도장</b> 체크리스트의 ⚠️에서 멈추고 도장 찍기 → <b>④ 6개월 뒤</b> 결과.<br>스페이스바 · 마우스 · Q W E / A S D / Z X C 키를 써요.',
  time: 0,
  say: { n: '입찰에 업체 5곳이 참가했어요. 싸면서도 정직한 업체를 골라야 해요!' },
  layout: { n: 'right:20px;bottom:80px', keys: 'display:none' },
  rightHtml: `<div class="pan mission"><h4>🚩 진행 단계</h4><ul id="h-mission"><li>1. 최저가 순서 (15점)</li><li>2. 담합 두더지 (60점)</li><li>3. 결재 도장 (25점)</li></ul><div style="margin-top:6px;font-size:12px;color:#9fd4ff" id="h-phase">—</div></div>`,
  bottomHtml: `<div class="pan bar" style="min-width:min(46vw,520px);justify-content:center"><div class="prog" style="flex:1"><i id="h-bar"></i></div><b id="h-left">—</b></div>`,
  create(S) {
    const { scene, camera } = S;
    useEnv(0.18); tune({ s: 0.3, t: 0.92 });
    scene.background = new THREE.Color(0x030b22); scene.fog = new THREE.Fog(0x030b22, 22, 60);
    scene.add(new THREE.HemisphereLight(0x8fc8ff, 0x1a1030, 0.35));
    const key = new THREE.SpotLight(0xdff0ff, 70, 50, 0.8, 0.5); key.position.set(0, 14, 10); key.target.position.set(0, 1.5, 2); scene.add(key, key.target);
    const r1 = new THREE.PointLight(0x2a8bff, 25, 30); r1.position.set(-9, 5, 4); scene.add(r1); const r2 = new THREE.PointLight(0xffa13a, 20, 30); r2.position.set(9, 4, 4); scene.add(r2);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(30, 64), new THREE.MeshStandardMaterial({ color: 0x0a1a3c, metalness: 0.9, roughness: 0.22 })); floor.rotation.x = -Math.PI / 2; floor.position.y = -0.4; scene.add(floor); scene.add(gridFloor(60, 0x2a8bff, -0.38));
    for (let i = 0; i < 30; i++) { const h = rnd(6, 24), w = rnd(1.6, 3.2); const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), new THREE.MeshStandardMaterial({ color: 0x0b1a3d, emissive: 0xffffff, emissiveMap: windowTex(i, 0.4), emissiveIntensity: 0.9 })); const a = (i / 30) * Math.PI * 1.3 - Math.PI * 0.65; m.position.set(Math.sin(a) * 28, h / 2 - 0.4, -Math.cos(a) * 28 - 2); scene.add(m); }
    const pod = prop('podium', 1.3); pod.position.set(9, -0.4, 1); scene.add(pod); const gav = prop('gavel', 2.0); gav.position.set(9, 1.2, 1); gav.rotation.y = -0.5; scene.add(gav);
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 4.8), new THREE.MeshBasicMaterial({ transparent: true, toneMapped: false })); screen.position.set(0, 6.4, -4); scene.add(screen);
    const redraw = (fn) => { screen.material.map = panelTex(fn); screen.material.needsUpdate = true; };
    const stepsDraw = (x, n) => STEPS.forEach((s, i) => T(x, `${i + 1}. ${s}`, 140 + i * 250, 56, 28, i === n ? '#ffd45a' : i < n ? '#6bf0a0' : '#7fa8d0', 'center', i === n ? 900 : 700));

    const content = new THREE.Group(); scene.add(content);
    const timers = []; const later = (sec, fn) => timers.push({ t: sec, fn });
    let phase = 'intro', phaseT = 0; const goCam = { p: new THREE.Vector3(0, 3.6, 15), l: new THREE.Vector3(0, 2.8, 0) };
    camera.fov = 44; camera.updateProjectionMatrix(); camera.position.copy(goCam.p);
    const lk = goCam.l.clone();
    const bar = (k, txt) => { const b = document.getElementById('h-bar'); if (b) b.style.width = (k * 100) + '%'; const l = document.getElementById('h-left'); if (l) l.textContent = txt; };
    const phaseTxt = (s) => { const e = document.getElementById('h-phase'); if (e) e.textContent = s; };

    const names = shuffle(NAMES); const prices = [];
    while (prices.length < N_BIDS) { const p = Math.round(rnd(35, 49) * 10) / 10; if (prices.every((q) => Math.abs(q - p) >= 0.6)) prices.push(p); }
    const bids = prices.map((price, i) => ({ id: i, name: names[i], price, color: COLORS[i] }));
    const cheapest = [...bids].sort((a, b) => a.price - b.price)[0];
    const others = names.slice(N_BIDS).map((name, i) => ({ name, color: COLORS[(i + N_BIDS) % COLORS.length] }));
    const g = { bids, cheapest, others, s1: 0, s2: 0, s3: 0, order: [], wrong: 0, orderLeft: 1, bad: 0, pairsCaught: 0, pairsTotal: 0, caughtCheapest: false, checkCaught: false, combo: 0, winner: null, falseStops: 0, retries: 0, waves: [] };
    const total = () => g.s1 + g.s2 + g.s3;
    const second = () => [...g.bids].sort((x, y) => x.price - y.price)[1];
    const clear = () => { while (content.children.length) content.remove(content.children[0]); };

    function toIntro() {
      phase = 'intro'; clear(); phaseT = 0; phaseTxt('시작 안내');
      redraw((x, w) => { stepsDraw(x, -1); T(x, `물품 구매 입찰에 업체 ${N_BIDS}곳 참가`, w / 2, 150, 44, '#fff', 'center', 900); T(x, '세금으로 사는 물건이니 싸면서도 정직한 업체를 골라야 해요!', w / 2, 210, 28, '#9fe4ff'); T(x, '1. 최저가 순서 — 싼 순서대로 빠르게 누르기', w / 2, 290, 30); T(x, '2. 담합 두더지 — 같은 가격 두 마리를 둘 다 쾅!', w / 2, 340, 30); T(x, '3. 결재 도장 — 잡힌 업체는 빼고 남은 곳 중 가장 싼 곳에', w / 2, 390, 30); T(x, '[Enter] 또는 화면 클릭으로 시작', w / 2, 460, 30, '#ffd45a', 'center', 900); });
    }
    /* 1. 최저가 순서 */
    let envs = [];
    function toOrder() {
      phase = 'order'; clear(); phaseT = 0; envs = []; phaseTxt('1. 최저가 순서'); say('n', '봉투를 열었어요(개찰). 가장 싼 업체부터 순서대로 빠르게 누르세요!');
      goCam.p.set(0, 3.6, 15); goCam.l.set(0, 2.8, 0);
      redraw((x, w) => { stepsDraw(x, 0); T(x, '개찰! 가장 싼 업체부터 순서대로 누르세요', w / 2, 200, 44, '#fff', 'center', 900); T(x, `제한 시간 ${ORDER_SEC}초 · 맞게 누를수록 점수`, w / 2, 270, 30, '#9fe4ff'); });
      g.bids.forEach((b, i) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(1.8, 2.4, 0.07), [std(0xdde6f5), std(0xdde6f5), std(0xdde6f5), std(0xdde6f5), new THREE.MeshBasicMaterial({map:envTex(b.name,b.price,b.color,0),toneMapped:false}), std(0xaab8d0)]);
        m.position.set((i - 2) * 2.5, 2.3, 3); m.userData = { bid: b, hov: 0, shake: 0, up: false }; content.add(m); envs.push(m);
        const gb = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.06, 0.12), glow(b.color, 0.8)); gb.position.set(0, -1.22, 0); m.add(gb);
      });
    }
    function clickBid(m) {
      const b = m.userData.bid; if (g.order.includes(b.id)) return;
      const want = [...g.bids].sort((a, c) => a.price - c.price)[g.order.length].id;
      if (b.id !== want) { g.wrong++; m.userData.shake = 0.4; toast('아직 더 싼 업체가 있어요', 'bad'); return; }
      g.order.push(b.id); m.material[4] = new THREE.MeshBasicMaterial({map:envTex(b.name,b.price,b.color,g.order.length),toneMapped:false}); m.userData.up = true; toast(`${g.order.length}번째 정답!`, 'good');
      if (g.order.length === N_BIDS) endOrder();
    }
    function endOrder() {
      if (phase !== 'order') return; phase = 'orderEnd';
      const right = g.order.length;
      g.s1 = Math.max(0, Math.round(right * 2 + (right === N_BIDS ? g.orderLeft * 5 : 0) - g.wrong)); setScore(total()); mission(0, true);
      later(0.7, toMoleIntro);
    }
    /* 2. 담합 두더지 */
    function toMoleIntro() {
      phase = 'moleIntro'; clear(); phaseT = 0; phaseTxt('2. 담합 두더지 규칙'); const c = g.cheapest;
      say('n', '업체끼리 몰래 짜고 가격을 똑같이 써 내는 걸 담합이라고 해요. 담합한 업체는 낙찰받을 수 없어요!');
      goCam.p.set(0, 3.6, 15); goCam.l.set(0, 2.8, 0);
      redraw((x, w) => { stepsDraw(x, 1); T(x, `최저가 순서 +${g.s1} / 15 · 최저가는 ${c.name} ${won(c.price)}`, w / 2, 130, 30, '#9fe4ff'); T(x, '🔨 이럴 때 때려요: 두더지 둘이 동시에 나왔는데 가격이 똑같을 때', w / 2, 210, 30, '#fff', 'center', 900); T(x, '41.8억 · 41.8억  → 담합! 둘 다 쾅', w / 2, 262, 34, '#ff7a86', 'center', 900); T(x, '✋ 이럴 땐 참아요: 가격이 다르면 정상 경쟁 (때리면 감점)', w / 2, 340, 30, '#fff', 'center', 900); T(x, '41.8억 · 43.2억  → 참기', w / 2, 392, 34, '#6bf0a0', 'center', 900); T(x, `${MOLE_SEC}초 · 클릭 또는 Q W E / A S D / Z X C · [Enter]로 시작`, w / 2, 466, 28, '#ffd45a', 'center', 900); });
    }
    let holeObjs = [], waveQ = [], waveGap = 0, waveNext = 0, waveIdx = 0;
    function toMole() {
      phase = 'mole'; clear(); phaseT = 0; phaseTxt('2. 담합 두더지'); say('n', '같은 가격 두 마리가 동시에 나오면 둘 다 때리세요!');
      goCam.p.set(0, 9.2, 12.8); goCam.l.set(0, 0.4, 2.4);
      redraw((x, w) => { stepsDraw(x, 1); T(x, '같은 가격 둘 = 🔨', w / 2, 270, 60, '#fff', 'center', 900); });
      g.waves = []; g.bad = 0; g.pairsCaught = 0; g.combo = 0; g.caughtCheapest = false;
      const kinds = shuffle([...Array(8).fill('pair'), ...Array(10).fill('honest')]);
      const pairIdx = kinds.map((k, i) => (k === 'pair' ? i : -1)).filter((i) => i >= 0 && i < 9);
      g.cheapWave = pairIdx.length ? pick(pairIdx) : kinds.indexOf('pair'); g.pairsTotal = kinds.filter((k) => k === 'pair').length;
      waveQ = kinds; waveIdx = 0; waveGap = (MOLE_SEC * 1000 - 1600) / kinds.length / 1000; waveNext = 0.5; holeObjs = [];
      const table = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.5, 8.6), new THREE.MeshStandardMaterial({ color: 0x0f2750, metalness: 0.8, roughness: 0.3 })); table.position.set(0, -0.2, 2.4); content.add(table);
      for (let i = 0; i < 9; i++) {
        const cx = ((i % 3) - 1) * 3.6, cz = (Math.floor(i / 3) - 1) * 2.7 + 2.4;
        const rim = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.07, 12, 40), glow(0x25e3ff, 0.8)); rim.rotation.x = Math.PI / 2; rim.position.set(cx, 0.08, cz); content.add(rim);
        const hole = new THREE.Mesh(new THREE.CircleGeometry(0.95, 36), new THREE.MeshBasicMaterial({ color: 0x02060f })); hole.rotation.x = -Math.PI / 2; hole.position.set(cx, 0.07, cz); content.add(hole);
        const kc = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.7), new THREE.MeshBasicMaterial({ map: canvasTex(64, 64, (x) => { x.fillStyle = '#12306a'; rr(x, 4, 4, 56, 56, 10); x.fill(); x.fillStyle = '#9fe4ff'; x.font = '900 36px sans-serif'; x.textAlign = 'center'; x.fillText(KEYS[i].slice(3), 32, 44); }), transparent: true, toneMapped: false })); kc.rotation.x = -Math.PI / 2; kc.position.set(cx, 0.09, cz + 1.3); content.add(kc);
        holeObjs.push({ x: cx, z: cz, mole: null });
      }
    }
    function moleMesh(m) {
      const grp = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.62, 0.7, 8, 20), new THREE.MeshStandardMaterial({ color: new THREE.Color(m.color), roughness: 0.4, metalness: 0.2 })); body.position.y = 0.2; grp.add(body);
      for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), new THREE.MeshBasicMaterial({ color: 0xffffff })); e.position.set(s * 0.25, 0.55, 0.52); grp.add(e); const p = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), new THREE.MeshBasicMaterial({ color: 0 })); p.position.set(s * 0.25, 0.55, 0.62); grp.add(p); }
      const tag = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 1.7), new THREE.MeshBasicMaterial({ color: 0xc4ccd8, map: canvasTex(384, 288, (x, w, h) => { const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#dfe8f6'); x.fillStyle = g; rr(x, 6, 6, w - 12, h - 12, 22); x.fill(); x.strokeStyle = m.color; x.lineWidth = 12; rr(x, 6, 6, w - 12, h - 12, 22); x.stroke(); x.strokeStyle = 'rgba(120,140,170,.5)'; x.lineWidth = 3; x.beginPath(); x.moveTo(16, 16); x.lineTo(w / 2, 120); x.lineTo(w - 16, 16); x.stroke(); x.fillStyle = '#12213f'; x.textAlign = 'center'; x.font = '900 40px sans-serif'; x.fillText(m.name, w / 2, 64); const sg = x.createRadialGradient(w / 2 - 8, 116, 4, w / 2, 122, 28); sg.addColorStop(0, '#ffe08a'); sg.addColorStop(1, '#a8701a'); x.fillStyle = sg; x.beginPath(); x.arc(w / 2, 122, 28, 0, 7); x.fill(); x.fillStyle = '#0a1630'; x.font = '900 82px sans-serif'; x.fillText(won(m.price), w / 2, 238); }), toneMapped: false })); tag.position.set(0, 1.7, 0.5); grp.add(tag);
      return grp;
    }
    function spawnWave(kind, withCheapest, progress) {
      const freeIdx = shuffle(holeObjs.map((h, i) => (h.mole ? -1 : i)).filter((i) => i >= 0));
      const wave = { id: g.waves.length, kind, hit: 0 }; g.waves.push(wave);
      if (freeIdx.length < 2) { if (kind === 'pair') g.pairsTotal -= 1; return; }
      const stay = (1900 - progress * 700) / 1000; let moles;
      if (kind === 'pair') {
        const a = withCheapest ? { name: g.cheapest.name, color: g.cheapest.color } : pick(g.others); let b = pick(g.others); while (b.name === a.name) b = pick(g.others);
        const price = withCheapest ? g.cheapest.price : Math.round(rnd(35, 49) * 10) / 10; moles = [{ ...a, price, bad: true }, { ...b, price, bad: true }];
      } else {
        const n = Math.random() < 0.55 ? 2 : 1; const p1 = Math.round(rnd(35, 49) * 10) / 10; const diff = (Math.random() < 0.5 ? -1 : 1) * Math.max(0.3, rnd(0.3, 4) * (1 - progress * 0.7)); const pool = shuffle(g.others);
        moles = [{ ...pool[0], price: p1, bad: false }]; if (n === 2) moles.push({ ...pool[1], price: Math.round((p1 + diff) * 10) / 10, bad: false });
      }
      moles.forEach((m, k) => { const h = holeObjs[freeIdx[k]]; const mesh = moleMesh(m); mesh.position.set(h.x, -1.3, h.z); content.add(mesh); h.mole = { ...m, wave: wave.id, state: 'up', mesh, y: -1.3, whacked: false, ttl: stay }; });
    }
    function whack(i) {
      if (phase !== 'mole') return; const h = holeObjs[i]; const m = h && h.mole; if (!m || m.whacked) return; m.whacked = true; const wave = g.waves[m.wave];
      if (m.bad) {
        wave.hit++; m.state = 'hit';
        if (wave.hit === 2) { g.pairsCaught++; g.combo++; if (wave.id === g.cheapWave) g.caughtCheapest = true; toast('🔨 담합 적발!', 'good'); say('n', `${won(m.price)} 담합 적발!${wave.id === g.cheapWave ? ` 최저가 업체 ${g.cheapest.name}도 담합이었어요!` : ''}`); }
      } else { g.bad++; g.combo = 0; m.state = 'oops'; toast('정직한 업체예요! 감점', 'bad'); say('n', `앗! ${m.name} — 정직하게 경쟁한 업체예요. 가격이 같을 때만 때려요.`); }
      m.ttl = 0.26;
    }
    function endMole() {
      phase = 'moleEnd'; holeObjs.forEach((h) => { if (h.mole) { content.remove(h.mole.mesh); h.mole = null; } });
      g.s2 = Math.max(0, Math.min(60, Math.round((g.pairsCaught / Math.max(1, g.pairsTotal)) * 60 - g.bad * 5))); setScore(total()); mission(1, true); toStamp();
    }
    /* 3. 결재 도장 */
    let contracts = [];
    function toStamp() {
      phase = 'stamp'; clear(); phaseT = 0; contracts = []; phaseTxt('3. 결재 도장'); goCam.p.set(0, 3.6, 15); goCam.l.set(0, 2.8, 0);
      const line = g.winner != null ? '도장 쾅! 이 선택이 6개월 뒤 어떻게 됐을까요?' : g.checkCaught ? `잘 멈췄어요! ${g.cheapest.name} — 담합 의심 업체예요. 다른 업체를 골라요.` : g.caughtCheapest ? `최저가 ${g.cheapest.name}, 담합하다 걸렸어요! 남은 업체 중 가장 싼 곳을 골라요.` : '낙찰할 업체 계약서를 골라요. 도장 전에 마지막 체크리스트를 확인해요!';
      say('n', line);
      redraw((x, w) => { stepsDraw(x, 2); if (g.winner == null) T(x, `담합 두더지 +${g.s2}/60 · 잡은 담합 ${g.pairsCaught}/${g.pairsTotal}쌍${g.bad ? ` · 정직한 업체 때림 ${g.bad}번` : ''}`, w / 2, 130, 30, '#9fe4ff'); T(x, line.slice(0, 30), w / 2, 230, 36, '#fff', 'center', 900); if (line.length > 30) T(x, line.slice(30), w / 2, 282, 36, '#fff', 'center', 900); T(x, g.winner == null ? '계약서를 눌러 선택하세요' : '[Enter] 6개월 뒤 보기', w / 2, 430, 32, '#ffd45a', 'center', 900); });
      [...g.bids].sort((a, b) => a.price - b.price).forEach((b, k) => {
        const out = b.id === g.cheapest.id && (g.caughtCheapest || g.checkCaught); const isWin = g.winner === b.id;
        const tex = canvasTex(512, 680, (x, w, h) => { x.fillStyle = out ? '#ffe0e0' : '#f6f9ff'; rr(x, 8, 8, w - 16, h - 16, 24); x.fill(); x.strokeStyle = out ? '#d83a4a' : b.color; x.lineWidth = 12; rr(x, 8, 8, w - 16, h - 16, 24); x.stroke(); T(x, `${k + 1}번째로 싼 업체`, w / 2, 90, 34, '#5a6f92', 'center', 700); T(x, b.name, w / 2, 190, 52, '#12213f', 'center', 900); T(x, won(b.price), w / 2, 300, 84, b.color, 'center', 900); if (out) { T(x, `🚩 담합 ${g.caughtCheapest ? '적발' : '의심'}`, w / 2, 420, 46, '#d83a4a', 'center', 900); T(x, '낙찰 불가', w / 2, 480, 40, '#d83a4a', 'center', 900); } if (isWin) { x.save(); x.translate(w / 2, 540); x.rotate(-0.2); x.strokeStyle = '#d02a35'; x.lineWidth = 9; x.beginPath(); x.arc(0, 0, 80, 0, 7); x.stroke(); T(x, '낙찰', 0, 24, 64, '#d02a35', 'center', 900); x.restore(); } });
        const m = new THREE.Mesh(new THREE.BoxGeometry(1.8, 2.4, 0.07), [std(0xdde6f5), std(0xdde6f5), std(0xdde6f5), std(0xdde6f5), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55, emissive: 0xffffff, emissiveIntensity: 0.12 }), std(0xaab8d0)]);
        m.position.set((k - 2) * 2.5, 2.3, 3); m.userData = { bid: b, hov: 0, shake: 0, up: false }; content.add(m); contracts.push(m);
      });
    }
    let checkTimer = 0;
    function pickContract(b) {
      if (g.winner != null) return;
      if (b.id === g.cheapest.id && (g.caughtCheapest || g.checkCaught)) { toast('탈락 업체는 도장을 찍을 수 없어요', 'bad'); contracts.forEach((c) => { if (c.userData.bid === b) c.userData.shake = 0.4; }); return; }
      g.pickId = b.id; const dup = b.id === g.cheapest.id;
      const items = [{ k: '입찰 가격', v: `✔ ${won(b.price)} · 예산 안` }, { k: '참가 자격', v: '✔ 나라장터 등록 업체' }, { k: '납품 기한', v: '✔ 6월 말 설치 가능' }, { k: '담합 여부', v: dup ? `⚠️ 같은 가격(${won(b.price)}) 입찰이 하나 더 있어요!` : '✔ 같은 가격 입찰 없음', warn: dup }];
      let ord; do { ord = shuffle(items); } while (ord[0].warn);
      g.checks = ord; g.ci = -1; g.checkMsg = ''; g.checkHit = null; g.halted = false; g.pressed = false; g.stampQ = '';
      phase = 'check'; clear(); phaseT = 0; contracts = []; phaseTxt('3. 마지막 체크리스트'); say('n', '문제 항목(⚠️)이 보이면 즉시 스페이스바로 멈추세요!');
      const pap = prop('paper', 2.6); pap.position.set(0, 0, 4); content.add(pap);
      checkTimer = 0; stepCheck();
    }
    function drawCheck() {
      const b = g.bids.find((x) => x.id === g.pickId);
      redraw((x, w) => { stepsDraw(x, 2); T(x, `${b.name} 계약서 결재 전 마지막 확인`, w / 2, 120, 38, '#fff', 'center', 900); g.checks.forEach((c, i) => { const y = 190 + i * 62; const now = i === g.ci; x.fillStyle = now ? (c.warn ? 'rgba(255,60,80,.35)' : 'rgba(60,160,255,.3)') : 'rgba(255,255,255,.06)'; rr(x, 70, y - 38, w - 140, 54, 12); x.fill(); T(x, c.k, 110, y, 30, i <= g.ci ? '#9fe4ff' : '#4a5c80', 'left', 700); T(x, i <= g.ci ? c.v : '···', 330, y, 28, c.warn && i <= g.ci ? '#ff7a86' : i <= g.ci ? '#fff' : '#4a5c80', 'left', 800); if (g.checkHit && g.checkHit.i === i) T(x, g.checkHit.kind === 'stop' ? '✋ 멈춤 · 담합 의심' : '✔ 문제없음', w - 100, y - 54, 24, g.checkHit.kind === 'stop' ? '#ffb62e' : '#6bf0a0', 'right', 900); }); T(x, g.checkMsg || '⚠️ 항목이 보이면 스페이스바로 멈춰요', w / 2, 462, 28, '#ffd45a', 'center', 800); });
    }
    function stepCheck() { g.ci++; if (g.ci >= g.checks.length) { phase = 'checkWait'; drawCheck(); later(0.5, startTiming); return; } drawCheck(); }
    function halt() {
      if (phase !== 'check' || g.halted || g.ci < 0 || g.ci >= g.checks.length) return; const c = g.checks[g.ci]; g.checkHit = { i: g.ci, kind: c.warn ? 'stop' : 'ok' };
      if (c.warn) { g.halted = true; g.checkCaught = true; phase = 'checkStop'; drawCheck(); later(1.0, toStamp); }
      else { g.falseStops++; g.checkMsg = `"${c.k}" 항목은 문제가 없다. ⚠️가 보일 때만 멈춘다.`; drawCheck(); }
    }
    let seal = null, sealX = 0.5, tim0 = 0;
    function startTiming() {
      phase = 'timing'; phaseT = 0; clear(); phaseTxt('3. 도장 타이밍'); const b = g.bids.find((x) => x.id === g.pickId); say('n', '결재란(노란 칸)에 도장이 왔을 때 스페이스바로 찍습니다.'); g.pressed = false; g.stampQ = ''; tim0 = 0;
      const paper = new THREE.Mesh(new THREE.BoxGeometry(7, 0.06, 4.6), new THREE.MeshStandardMaterial({ map: canvasTex(700, 460, (x, w) => { x.fillStyle = '#f6f8fc'; x.fillRect(0, 0, w, 460); T(x, '물품 구매 계약서', w / 2, 70, 44, '#14233f', 'center', 900); T(x, `계약 상대: ${b.name} · 금액 ${won(b.price)}`, w / 2, 130, 28, '#4a5c80'); x.fillStyle = 'rgba(255,200,40,.5)'; x.fillRect(w / 2 - 0.08 * w, 220, 0.16 * w, 120); x.strokeStyle = '#8a6a10'; x.lineWidth = 3; x.strokeRect(w / 2 - 0.08 * w, 220, 0.16 * w, 120); x.fillStyle = '#c9d4e6'; x.fillRect(40, 360, w - 80, 8); T(x, '결재란', w / 2, 210, 24, '#8a6a10'); }), roughness: 0.8 })); paper.position.set(0, 0.1, 4); content.add(paper);
      seal = prop('stamp', 2.4); seal.position.set(0, 1.0, 4.3); content.add(seal);
      goCam.p.set(0, 8, 11); goCam.l.set(0, 0, 4);
      redraw((x, w) => { stepsDraw(x, 2); T(x, '노란 결재란에 도장이 왔을 때 스페이스바!', w / 2, 250, 44, '#fff', 'center', 900); });
    }
    function press() {
      if (phase !== 'timing' || g.pressed) return; g.pressed = true; const off = Math.abs(sealX - 0.5); g.stampQ = off < 0.04 ? 'perfect' : off < 0.08 ? 'good' : 'smudge'; seal.position.y = 0.2;
      if (g.stampQ === 'smudge') { g.retries++; toast('결재란을 벗어나 번졌어요 — 다시!', 'bad'); later(1.1, () => { g.pressed = false; g.stampQ = ''; tim0 = 0; }); return; }
      const bonus = { perfect: 5, good: 3 }[g.stampQ]; const id = g.pickId; g.winner = id; toast(g.stampQ === 'perfect' ? '정확히 찍혔다 ★' : '잘 찍혔다', 'good');
      const base = id === second().id ? (g.checkCaught ? 16 : 20) : id === g.cheapest.id ? 0 : 8; g.s3 = Math.max(0, base + bonus - g.falseStops * 2 - g.retries * 2); setScore(total()); mission(2, true); later(1.1, toStamp);
    }
    /* 4. 6개월 뒤 */
    function toAfter() {
      phase = 'after'; clear(); phaseT = 0; phaseTxt('4. 6개월 뒤'); goCam.p.set(0, 3.6, 15); goCam.l.set(0, 2.8, 0);
      const w = g.bids.find((b) => b.id === g.winner); const sec = second();
      const a = w.id === g.cheapest.id ? { good: false, t1: `낙찰받은 ${w.name}은(는) 담합 업체였어요.`, t2: '감사에서 적발돼 계약이 취소되고 설치가 석 달 늦어졌어요.' } : w.id === sec.id ? { good: true, t1: `${w.name}이(가) 제때 설치했어요.`, t2: '정직한 경쟁으로 정한 가격이라 세금도 아꼈어요!' } : { good: false, t1: `${w.name}도 설치는 잘했지만 더 싼 정직한 업체가 있었어요.`, t2: `${(w.price - sec.price).toFixed(1)}억 원의 세금을 더 썼어요.` };
      say('n', a.t1 + ' ' + a.t2);
      redraw((x, wd) => { stepsDraw(x, 3); T(x, a.good ? '😊 6개월 뒤' : '😵 6개월 뒤', wd / 2, 130, 52, '#fff', 'center', 900); T(x, a.t1, wd / 2, 200, 30, '#fff'); T(x, a.t2, wd / 2, 244, 30, '#9fe4ff'); T(x, `최저가 순서 ${g.s1}/15 · 담합 두더지 ${g.s2}/60 · 결재 ${g.s3}/25`, wd / 2, 330, 32, '#ffd45a', 'center', 900); T(x, `총점 ${total()} / 100`, wd / 2, 400, 54, '#ffd45a', 'center', 900); T(x, '조달청은 무조건 가장 싼 업체를 고르지 않아요. 담합을 가려내고 정직한 업체 중에서 골라요.', wd / 2, 470, 22, '#9fe4ff', 'center', 700); });
      later(2.6, () => endGame(g.winner === sec.id, `${a.t1} ${a.t2} (총점 ${total()}/100)`));
    }
    toIntro();
    const trigger = () => { if (phase === 'intro') toOrder(); else if (phase === 'moleIntro') toMole(); else if (phase === 'stamp' && g.winner != null) toAfter(); };
    return {
      key(code, down) {
        if (!down) return;
        if (code === 'Enter') trigger();
        else if (phase === 'mole') { const i = KEYS.indexOf(code); if (i >= 0) whack(i); }
        else if (code === 'Space') { if (phase === 'check') halt(); else if (phase === 'timing') press(); else trigger(); }
      },
      click(ndc) {
        if (phase === 'intro' || phase === 'moleIntro') { trigger(); return; }
        if (phase === 'order') { const h = raycast(envs, ndc)[0]; if (h) clickBid(h.object); }
        else if (phase === 'stamp') { if (g.winner != null) { toAfter(); return; } const h = raycast(contracts, ndc)[0]; if (h) pickContract(h.object.userData.bid); }
        else if (phase === 'mole') { const objs = []; holeObjs.forEach((h, i) => { if (h.mole) h.mole.mesh.traverse((o) => { if (o.isMesh) { o.userData.hi = i; objs.push(o); } }); }); const h = raycast(objs, ndc)[0]; if (h) whack(h.object.userData.hi); }
      },
      move(ndc) { const set = phase === 'order' ? envs : phase === 'stamp' ? contracts : []; const h = set.length ? raycast(set, ndc)[0] : null; document.body.style.cursor = h || phase === 'mole' ? 'pointer' : ''; set.forEach((m) => { m.userData.hov = h && h.object === m ? 1 : 0; }); },
      update(dt, t) {
        phaseT += dt;
        for (let i = timers.length - 1; i >= 0; i--) { timers[i].t -= dt; if (timers[i].t <= 0) { const f = timers.splice(i, 1)[0].fn; f(); } }
        camera.position.lerp(goCam.p, Math.min(1, dt * 3)); lk.lerp(goCam.l, Math.min(1, dt * 3)); camera.lookAt(lk);
        [...envs, ...contracts].forEach((m, i) => { const u = m.userData; if (!m.parent) return; const ty = (u.up ? 2.9 : 2.3) + u.hov * 0.25 + Math.sin(t * 1.6 + i) * 0.06; m.position.y += (ty - m.position.y) * Math.min(1, dt * 10); if (u.shake > 0) { u.shake -= dt; m.rotation.z = Math.sin(u.shake * 60) * 0.08; } else m.rotation.z *= 0.8; });
        gav.rotation.z = Math.sin(t * 1.2) * 0.04;
        if (phase === 'order') { g.orderLeft = Math.max(0, 1 - phaseT / ORDER_SEC); bar(g.orderLeft, `${Math.ceil(g.orderLeft * ORDER_SEC)}초`); if (g.orderLeft <= 0) endOrder(); }
        else if (phase === 'mole') {
          const left = Math.max(0, MOLE_SEC - phaseT); bar(left / MOLE_SEC, `${Math.ceil(left)}초 · 잡은 담합 ${g.pairsCaught}쌍${g.combo > 1 ? ` · COMBO ×${g.combo}` : ''}`);
          waveNext -= dt; if (waveNext <= 0 && waveIdx < waveQ.length) { spawnWave(waveQ[waveIdx], waveIdx === g.cheapWave, waveIdx / waveQ.length); waveIdx++; waveNext = waveGap; }
          holeObjs.forEach((h) => { const m = h.mole; if (!m) return; m.ttl -= dt; const target = m.state === 'up' ? 0.5 : 0.0; m.y += (target - m.y) * Math.min(1, dt * 14); m.mesh.position.y = m.y; if (m.state !== 'up') m.mesh.scale.y = 0.55;
            if (m.ttl <= 0) { if (m.state === 'up' && m.bad) { const wv = g.waves[m.wave]; if (wv.hit < 2 && !wv.missed) { wv.missed = true; g.combo = 0; say('n', `놓쳤어요! ${won(m.price)} 같은 가격 두 업체가 담합이었어요.`); } } content.remove(m.mesh); h.mole = null; } });
          if (left <= 0) endMole();
        } else if (phase === 'check') { checkTimer += dt; if (checkTimer >= 1.15) { checkTimer = 0; stepCheck(); } bar(Math.max(0, (g.ci + 1) / g.checks.length), `체크 ${Math.max(0, g.ci + 1)}/${g.checks.length}`); }
        else if (phase === 'timing' && seal) { if (!g.pressed) { tim0 += dt; sealX = (Math.sin(tim0 * 3.2) + 1) / 2; seal.position.x = (sealX - 0.5) * 6.2; seal.position.y = 1.0 + Math.abs(Math.sin(tim0 * 6)) * 0.1; } bar(sealX, g.pressed ? '찍었어요!' : '스페이스바!'); }
        else bar(0, '—');
      },
      dispose() { document.body.style.cursor = ''; },
    };
  },
};
