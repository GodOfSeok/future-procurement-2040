import * as THREE from 'three';

// 원격조종 중 아이언맨 헬멧 HUD (DOM + SVG). 로봇 1인칭일 때는 헬멧 테두리까지, 3인칭이면 가벼운 HUD만.
//  - 위: 나침반 띠(카메라 방향) · 가운데: 도는 조준선 · 왼쪽: 로봇 상태 · 오른쪽: 바라보는 물품 정보
//  - 왼쪽 아래: 레이더(퀘스트 상자 · 출고 바구니) · 아래: 퀘스트 진행 · 대상 물품에 꺾쇠 테두리
//  - 접속하면 부팅 글자가 지나가며 켜진다(boot)

const BOOT_LINES = [
  'NARMI LINK v7.2 — 원격 신경 동기화',
  '햅틱 장갑 L/R ······ 연결됨',
  '시각 센서 4K · 깊이 센서 ······ 정상',
  '창고 지도 동기화 ······ 100%',
  '조종 권한 확인: 조달청 직원 달이',
];

export class TeleopHud {
  constructor() {
    const el = document.createElement('div');
    el.id = 'hud';
    el.className = 'hidden';
    el.innerHTML = `
      <div class="hud-visor"></div>
      <svg class="hud-frame" viewBox="0 0 1600 900" preserveAspectRatio="none" aria-hidden="true">
        <path d="M60 140 Q20 450 60 760" /><path d="M1540 140 Q1580 450 1540 760" />
        <path d="M420 40 Q800 0 1180 40" /><path d="M520 868 Q800 900 1080 868" />
        <path class="thin" d="M100 200 L160 160 L360 160" /><path class="thin" d="M1500 200 L1440 160 L1240 160" />
        <path class="thin" d="M100 700 L160 740 L330 740" /><path class="thin" d="M1500 700 L1440 740 L1270 740" />
      </svg>
      <div class="hud-compass"><div class="hud-strip"></div><i></i><b class="hud-heading">000°</b></div>
      <svg class="hud-reticle" viewBox="-60 -60 120 120" aria-hidden="true">
        <circle r="3" class="dot" />
        <g class="spin"><path d="M0 -38 A38 38 0 0 1 33 -19" /><path d="M0 38 A38 38 0 0 1 -33 19" /><path d="M-38 0 A38 38 0 0 1 -19 -33" class="dim" /></g>
        <g class="spin2"><path d="M-50 0 L-44 0 M50 0 L44 0 M0 -50 L0 -44 M0 50 L0 44" /></g>
      </svg>
      <div class="hud-panel hud-left"></div>
      <div class="hud-panel hud-right"></div>
      <div class="hud-radar"><canvas width="180" height="180"></canvas><span>LIDAR 8 m</span></div>
      <div class="hud-bottom"></div>
      <div class="hud-bracket hidden"><i></i><i></i><i></i><i></i><span></span></div>
      <div class="hud-boot hidden"></div>`;
    document.body.appendChild(el);
    this.el = el;
    this.left = el.querySelector('.hud-left');
    this.right = el.querySelector('.hud-right');
    this.bottom = el.querySelector('.hud-bottom');
    this.strip = el.querySelector('.hud-strip');
    this.heading = el.querySelector('.hud-heading');
    this.bracket = el.querySelector('.hud-bracket');
    this.bracketLabel = this.bracket.querySelector('span');
    this.bootEl = el.querySelector('.hud-boot');
    this.radar = el.querySelector('canvas').getContext('2d');
    this.buildStrip();
    this.cache = {};
    this.t = 0;
    this.battery = 82;
  }

  buildStrip() {
    // 0~360°를 두 번 이어 붙인 눈금(가운데를 기준으로 밀어서 보여 준다)
    const names = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
    let html = '';
    for (let k = 0; k < 2; k++) {
      for (let d = 0; d < 360; d += 15) {
        html += `<span class="${names[d] ? 'major' : ''}">${names[d] ?? (d % 45 === 0 ? d : '·')}</span>`;
      }
    }
    this.strip.innerHTML = html;
  }

  show(on, { fp = true } = {}) {
    this.el.classList.toggle('hidden', !on);
    this.el.classList.toggle('fp', fp);
    document.body.classList.toggle('hud-on', on);
    if (!on) this.bracket.classList.add('hidden');
  }

  boot() {
    this.bootEl.classList.remove('hidden');
    this.bootEl.innerHTML = BOOT_LINES.map((l, i) => `<div style="animation-delay:${i * 0.22}s">${l}</div>`).join('') +
      '<div class="ok" style="animation-delay:1.2s">▶ 접속 완료 — 나르미-07</div>';
    this.el.classList.remove('booted');
    void this.el.offsetWidth;
    this.el.classList.add('booted');
    clearTimeout(this.bootT);
    this.bootT = setTimeout(() => this.bootEl.classList.add('hidden'), 2300);
  }

  set(key, node, html) {
    if (this.cache[key] === html) return;
    this.cache[key] = html;
    node.innerHTML = html;
  }

  // info: { robot, camera, yaw, fp, quest, sceneLabel }
  update(dt, { robot, camera, yaw, fp, quest, sceneLabel }) {
    this.t += dt;
    this.el.classList.toggle('fp', fp);
    // 나침반: 북(−Z)이 0°, 시계 방향(동 = +X)이 90°
    const deg = ((-THREE.MathUtils.radToDeg(yaw) % 360) + 360) % 360;
    this.heading.textContent = `${String(Math.round(deg)).padStart(3, '0')}°`;
    const step = 15, cell = 42; // 한 칸 = 15° = 42 px
    this.strip.style.transform = `translateX(${-(deg / step) * cell - (cell / 2)}px)`;

    this.battery = Math.max(12, this.battery - dt * 0.05);
    const hold = quest?.carried;
    this.set('left', this.left, `
      <h5>NARMI-07 · ${sceneLabel}</h5>
      <div class="row"><span>링크</span><b>${(97 + Math.sin(this.t * 0.7) * 1.5).toFixed(1)}%</b></div>
      <div class="row"><span>배터리</span><b>${this.battery.toFixed(0)}%</b></div>
      <div class="bar"><i style="width:${this.battery}%"></i></div>
      <div class="row"><span>속도</span><b>${robot.speed.toFixed(1)} m/s</b></div>
      <div class="row"><span>손 높이</span><b>${quest ? (quest.socketLocal.y + quest.lift).toFixed(2) : '-'} m</b></div>
      <div class="row"><span>적재</span><b>${hold ? hold.label : '없음'}</b></div>
      <div class="row"><span>위치</span><b>${robot.position.x.toFixed(1)}, ${robot.position.z.toFixed(1)}</b></div>`);

    const tg = quest?.target;
    if (hold) {
      this.set('right', this.right, `<h5>운반 중</h5><p class="big">${hold.label}</p>
        <div class="row"><span>무게</span><b>${hold.kg} kg</b></div>
        <div class="row"><span>그립</span><b>햅틱 ${hold.kg > 100 ? '강' : '중'}</b></div>
        <p class="tip">클릭 내려놓기 · 휠 높이</p>`);
    } else if (tg) {
      this.set('right', this.right, `<h5>대상 분석</h5><p class="big">${tg.label}</p>
        <div class="row"><span>거리</span><b>${(tg.dist ?? 0).toFixed(1)} m</b></div>
        <div class="row"><span>무게(추정)</span><b>${tg.kg ?? 8} kg</b></div>
        ${tg.note ? `<div class="row"><span>분류</span><b>${tg.note}</b></div>` : ''}
        <div class="row"><span>상태</span><b>${tg.quest ? '출고 대상' : '보관 중'}</b></div>
        <p class="tip">클릭으로 집기</p>`);
    } else {
      this.set('right', this.right, '<h5>대상 분석</h5><p class="dim">스캔 중…</p><p class="tip">물품을 화면 가운데로 바라보세요</p>');
    }

    if (quest) {
      const q = quest.cleared ? `✔ ${quest.title} 클리어 · ${fmtT(quest.clearTime)}` : quest.progressLine?.() ?? `출고 퀘스트 ${quest.delivered} / ${quest.total} · ${fmtT(quest.elapsed)}`;
      const msg = quest.messageT > 0 ? `<div class="msg">${quest.message}</div>` : '';
      this.set('bottom', this.bottom, `<div class="q">${q}</div><div class="hint">${quest.hint()}</div>${msg}`);
    } else {
      this.set('bottom', this.bottom, '<div class="q">본관 순찰 · 자유 조종</div>');
    }

    this.drawBracket(camera, tg && !hold ? tg : null);
    this.drawRadar(robot, yaw, quest);
  }

  drawBracket(camera, target) {
    if (!target) { this.bracket.classList.add('hidden'); return; }
    const box = target.box;
    if (!box || box.isEmpty()) { this.bracket.classList.add('hidden'); return; }
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    const W = window.innerWidth, H = window.innerHeight;
    for (let i = 0; i < 8; i++) {
      _v.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).project(camera);
      if (_v.z > 1) { this.bracket.classList.add('hidden'); return; }
      const sx = (_v.x * 0.5 + 0.5) * W, sy = (-_v.y * 0.5 + 0.5) * H;
      x0 = Math.min(x0, sx); y0 = Math.min(y0, sy); x1 = Math.max(x1, sx); y1 = Math.max(y1, sy);
    }
    this.bracket.classList.remove('hidden');
    this.bracket.style.transform = `translate(${x0 - 8}px, ${y0 - 8}px)`;
    this.bracket.style.width = `${x1 - x0 + 16}px`;
    this.bracket.style.height = `${y1 - y0 + 16}px`;
    this.bracketLabel.textContent = `${target.label} · ${(target.dist ?? 0).toFixed(1)} m`;
  }

  drawRadar(robot, yaw, quest) {
    const g = this.radar, S = 180, R = 84, k = R / 8;
    g.clearRect(0, 0, S, S);
    g.save();
    g.translate(S / 2, S / 2);
    g.strokeStyle = 'rgba(95,240,255,0.35)';
    g.lineWidth = 1;
    for (const r of [R, R * 0.66, R * 0.33]) { g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.stroke(); }
    // 회전하는 스캔 부채꼴
    const a = (this.t * 2) % (Math.PI * 2);
    const grd = g.createConicGradient ? g.createConicGradient(a, 0, 0) : null;
    if (grd) {
      grd.addColorStop(0, 'rgba(95,240,255,0.35)');
      grd.addColorStop(0.12, 'rgba(95,240,255,0)');
      grd.addColorStop(1, 'rgba(95,240,255,0)');
      g.fillStyle = grd;
      g.beginPath(); g.arc(0, 0, R, 0, Math.PI * 2); g.fill();
    }
    // 화면 위 = 카메라가 보는 방향
    const plot = (p, color, size) => {
      const dx = p.x - robot.position.x, dz = p.z - robot.position.z;
      const c = Math.cos(yaw), s = Math.sin(yaw);
      const rx = dx * c - dz * s, rz = dx * s + dz * c; // 카메라 방향 기준으로 돌림
      const x = rx * k, y = rz * k;
      if (Math.hypot(x, y) > R) return;
      g.fillStyle = color;
      g.beginPath(); g.arc(x, y, size, 0, Math.PI * 2); g.fill();
    };
    if (quest) {
      for (const it of quest.items) if (it.quest && it.state === 'free') plot(it.mesh.position, '#ffb547', 3.5);
      plot(quest.zoneCenterWorld, '#4dffa6', 5);
    }
    g.fillStyle = '#e8f7ff';
    g.beginPath(); g.moveTo(0, -7); g.lineTo(5, 5); g.lineTo(-5, 5); g.closePath(); g.fill();
    g.restore();
  }
}

function fmtT(t) {
  const s = Math.floor(t);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

const _v = new THREE.Vector3();
