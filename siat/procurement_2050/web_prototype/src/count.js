import * as THREE from 'three';

// 창고 재고 실사 리듬게임: 원격조종 나르미가 바닥의 "재고 실사" 표시 위에 서면 UI가 뜬다.
// 선반 칸이 박자에 맞춰 오른쪽에서 판정선으로 흘러온다. 물자가 있는 칸이 선에 닿을 때 Space/F/클릭 → 개수 +1.
// 빈 칸·불량(빨강) 칸은 누르면 안 된다. 끝나면 "AI 집계 vs 내 집계 vs 실제"를 비교해 100점 만점으로 점수를 준다.
// 데이터는 모두 가상. 소리는 브라우저 내장 WebAudio로 짧은 비프만 낸다(외부 파일 없음).

const BPM = 104;
const BEAT = 60 / BPM;
const LEAD = 2.2; // 칸이 화면 오른쪽 끝에서 판정선까지 오는 데 걸리는 시간(초)
const PERFECT = 0.07, GOOD = 0.15; // 판정 창(초)
const SPOT_R = 1.1; // 로봇이 실사 지점에서 이 거리 안이면 시작 안내
// 칸 종류: 'box' 정상 물자(눌러야 함), 'empty' 빈 칸, 'bad' 파손·불량(누르면 안 됨, 정상 재고 아님)
const PATTERN = ['box', 'box', 'empty', 'box', 'bad', 'box', 'box', 'empty',
  'box', 'box', 'box', 'empty', 'bad', 'box', 'box', 'box', 'empty', 'box', 'box', 'box'];
const ITEM = '비상 식량 상자';
const AI_COUNT_BIAS = 2; // AI는 가려진 불량 상자까지 정상으로 셌다(가상 설정)

export class StockCount {
  // scene: 창고 장면, spot: 실사 지점(월드 좌표), face: 선반을 바라보는 방향(yaw)
  constructor({ scene, spot, robot }) {
    this.robot = robot;
    this.spot = spot.clone();
    this.state = 'idle'; // idle → ready(지점 위) → play → result
    this.best = null;

    // 바닥 표시: 노란 원 + 글자 대신 깜빡이는 링
    const mat = new THREE.MeshBasicMaterial({ color: 0xffb547, transparent: true, opacity: 0.85, depthWrite: false });
    this.marker = new THREE.Group();
    this.marker.name = 'STOCK_COUNT_SPOT';
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.75, 0.9, 48), mat);
    ring.rotation.x = -Math.PI / 2;
    const dot = new THREE.Mesh(new THREE.CircleGeometry(0.22, 32), mat);
    dot.rotation.x = -Math.PI / 2;
    this.marker.add(ring, dot);
    this.marker.position.set(spot.x, spot.y + 0.02, spot.z);
    this.ring = ring;
    // 멀리서도 보이게: 위로 솟는 빛기둥(반짝임) + 떠 있는 "재고 실사" 표지(벽 · 선반에 가려도 보인다)
    const beamMat = new THREE.MeshBasicMaterial({ color: 0xffd36b, transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.85, 4.2, 32, 1, true), beamMat);
    beam.position.y = 2.1;
    this.marker.add(beam);
    this.beam = beam;
    const c = document.createElement('canvas'); c.width = 512; c.height = 192;
    const x = c.getContext('2d');
    x.fillStyle = 'rgba(29, 43, 58, 0.92)'; x.fillRect(8, 8, 496, 140);
    x.strokeStyle = '#ffb547'; x.lineWidth = 8; x.strokeRect(8, 8, 496, 140);
    x.fillStyle = '#ffb547'; x.beginPath(); x.moveTo(226, 148); x.lineTo(286, 148); x.lineTo(256, 186); x.fill();
    x.fillStyle = '#ffffff'; x.font = '800 58px "Pretendard","Malgun Gothic",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText('📦 재고 실사', 256, 62);
    x.fillStyle = '#ffd36b'; x.font = '700 36px "Pretendard","Malgun Gothic",sans-serif';
    x.fillText('여기 서서 Space', 256, 116);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const sign = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, toneMapped: false }));
    sign.scale.set(2.7, 1.01, 1);
    sign.position.y = 3.2;
    sign.renderOrder = 50;
    this.marker.add(sign);
    this.sign = sign;
    this.marker.traverse((o) => { o.raycast = () => {}; });
    scene.add(this.marker);

    // HUD
    this.el = document.createElement('div');
    this.el.id = 'count';
    this.el.className = 'hidden';
    document.body.appendChild(this.el);
    this.el.addEventListener('pointerdown', (e) => { if (this.state === 'play') { e.preventDefault(); this.hit(); } });
  }

  get active() { return this.state === 'play' || this.state === 'result'; }

  near() {
    const p = this.robot.position;
    return Math.hypot(p.x - this.spot.x, p.z - this.spot.z) < SPOT_R;
  }

  // ---- 진행 ----
  start() {
    this.notes = PATTERN.map((kind, i) => ({ kind, t: 1.5 + i * BEAT, judged: null }));
    this.time = 0;
    this.count = 0;
    this.combo = 0;
    this.stats = { perfect: 0, good: 0, miss: 0, wrong: 0 };
    this.flash = null;
    this.state = 'play';
    this.beep(660, 0.05);
  }

  // 키 입력(Space/F/클릭). 판정선에 가장 가까운 아직 판정 안 된 칸을 본다
  hit() {
    if (this.state === 'ready') return this.start();
    if (this.state === 'result') { this.state = this.near() ? 'ready' : 'idle'; return; }
    if (this.state !== 'play') return;
    let best = null, bd = Infinity;
    for (const n of this.notes) {
      if (n.judged) continue;
      const d = Math.abs(n.t - this.time);
      if (d < bd) { bd = d; best = n; }
    }
    if (!best || bd > GOOD) { this.say('너무 일러요', '#8fb3c4'); return; }
    if (best.kind !== 'box') {
      best.judged = 'wrong';
      this.stats.wrong++; this.combo = 0;
      this.say(best.kind === 'bad' ? '불량품은 세면 안 돼요!' : '빈 칸이에요!', '#ff8a8a');
      this.beep(180, 0.12);
      return;
    }
    best.judged = bd <= PERFECT ? 'perfect' : 'good';
    this.stats[best.judged]++;
    this.count++; this.combo++;
    this.say(best.judged === 'perfect' ? 'Perfect!' : 'Good', best.judged === 'perfect' ? '#4dffa6' : '#3fe6ff');
    this.beep(best.judged === 'perfect' ? 880 : 740, 0.06);
  }

  say(text, color) { this.flash = { text, color, t: 0.6 }; }

  finish() {
    const real = PATTERN.filter((k) => k === 'box').length;
    const ai = real + AI_COUNT_BIAS;
    const { perfect, good, miss, wrong } = this.stats;
    // 점수: 판단(정확히 센 개수) 90 + 리듬(Perfect 비율) 10, 틀린 누름은 감점
    const judge = Math.max(0, 90 * (this.count - wrong) / real);
    const rhythm = 10 * perfect / real;
    const score = Math.round(Math.min(100, judge + rhythm));
    this.result = { real, ai, mine: this.count, perfect, good, miss, wrong, score };
    this.best = Math.max(this.best ?? 0, score);
    this.state = 'result';
    this.beep(523, 0.08); setTimeout(() => this.beep(784, 0.12), 110);
  }

  // active: 이 로봇을 원격조종 중인지
  update(dt, active) {
    this.marker.visible = active || this.state === 'idle';
    const t = performance.now() / 1000;
    this.ring.scale.setScalar(1 + 0.12 * Math.sin(t * 4.5));
    // 반짝임: 빛기둥이 숨 쉬듯 밝아졌다 어두워지고, 표지는 위아래로 둥실. 실사 중에는 시야를 가리지 않게 끈다
    const playing = this.state === 'play' || this.state === 'result';
    this.beam.visible = this.sign.visible = !playing;
    this.beam.material.opacity = 0.18 + 0.22 * (0.5 + 0.5 * Math.sin(t * 5));
    this.sign.position.y = 3.2 + 0.12 * Math.sin(t * 2.4);
    if (!active) { if (this.state !== 'idle') this.state = 'idle'; this.render(false); return; }
    if (this.state === 'idle' && this.near()) this.state = 'ready';
    if (this.state === 'ready' && !this.near()) this.state = 'idle';
    if (this.state === 'play') {
      this.time += dt;
      // 박자 소리(메트로놈)
      const beatNow = Math.floor((this.time - 1.5) / BEAT), beatPrev = Math.floor((this.time - dt - 1.5) / BEAT);
      if (this.time > 1.5 && beatNow !== beatPrev && beatNow < PATTERN.length) this.beep(440, 0.025, 0.03);
      for (const n of this.notes) {
        if (n.judged || this.time - n.t <= GOOD) continue;
        // 지나간 칸: 물자 칸을 놓쳤으면 Miss, 빈 칸·불량을 안 눌렀으면 정답(통과)
        n.judged = n.kind === 'box' ? 'miss' : 'pass';
        if (n.kind === 'box') { this.stats.miss++; this.combo = 0; this.say('Miss', '#ffb547'); }
      }
      if (this.flash) this.flash.t -= dt;
      if (this.time > this.notes[this.notes.length - 1].t + 0.8) this.finish();
    }
    this.render(true);
  }

  // ---- 화면 ----
  render(on) {
    const show = on && this.state !== 'idle';
    this.el.classList.toggle('hidden', !show);
    if (!show) return;
    if (this.state === 'ready') {
      this.html(`<div class="c-title">재고 실사 · ${ITEM}</div>
        <p>선반 칸이 박자에 맞춰 흘러와요. <b>물자가 있는 칸</b>이 판정선에 닿을 때 누르세요.<br>
        <span class="c-bad">빈 칸</span>과 <span class="c-bad">불량(빨강)</span>은 누르면 안 돼요.</p>
        <div class="c-start"><kbd>Space / F / 클릭</kbd> 시작${this.best !== null ? ` · 최고 ${this.best}점` : ''}</div>`);
      return;
    }
    if (this.state === 'result') {
      const r = this.result;
      const verdict = r.mine === r.real ? '정확해요! AI보다 꼼꼼하게 셌어요.' : r.mine < r.real ? '조금 놓쳤어요. 다시 세어 볼까요?' : '빈 칸·불량까지 셌어요.';
      this.html(`<div class="c-title">재고 실사 결과 · ${r.score}점</div>
        <table class="c-table">
          <tr><td>AI 자동 집계</td><td><b>${r.ai}</b>개</td><td class="c-bad">가려진 불량까지 셈</td></tr>
          <tr><td>내가 센 개수</td><td><b>${r.mine}</b>개</td><td>Perfect ${r.perfect} · Good ${r.good} · Miss ${r.miss} · 잘못 누름 ${r.wrong}</td></tr>
          <tr><td>실제 정상 재고</td><td><b>${r.real}</b>개</td><td></td></tr>
        </table>
        <p>${verdict}<br><small>AI 숫자를 그대로 믿지 않고 현장에서 직접 확인하는 것, 2040년에도 사람의 몫이에요.</small></p>
        <div class="c-start"><kbd>Space / F / 클릭</kbd> 다시 하기</div>`);
      return;
    }
    // play: 레인 그리기 (판정선은 왼쪽 20% 지점)
    const lane = this.notes.map((n) => {
      const x = 20 + (n.t - this.time) / LEAD * 80; // %
      if (x < -8 || x > 108) return '';
      const cls = `c-note ${n.kind}${n.judged ? ` j-${n.judged}` : ''}`;
      const icon = n.kind === 'box' ? '📦' : n.kind === 'bad' ? '⚠' : '';
      return `<div class="${cls}" style="left:${x}%">${icon}</div>`;
    }).join('');
    const f = this.flash && this.flash.t > 0 ? `<div class="c-flash" style="color:${this.flash.color}">${this.flash.text}</div>` : '';
    this.html(`<div class="c-title">재고 실사 · ${ITEM}</div>
      <div class="c-hud"><span>센 개수 <b>${this.count}</b></span><span>콤보 ${this.combo}</span></div>
      <div class="c-lane"><div class="c-line"></div>${lane}${f}</div>
      <div class="c-hint"><kbd>Space / F / 클릭</kbd> 물자 칸이 선에 닿을 때</div>`);
  }

  html(h) { if (h !== this._last) { this.el.innerHTML = h; this._last = h; } }

  beep(freq, dur, vol = 0.06) {
    try {
      this.ac ??= new AudioContext();
      const o = this.ac.createOscillator(), g = this.ac.createGain();
      o.frequency.value = freq; g.gain.value = vol;
      g.gain.exponentialRampToValueAtTime(0.0001, this.ac.currentTime + dur);
      o.connect(g).connect(this.ac.destination);
      o.start(); o.stop(this.ac.currentTime + dur);
    } catch { /* 소리를 못 내도 게임은 진행 */ }
  }
}
