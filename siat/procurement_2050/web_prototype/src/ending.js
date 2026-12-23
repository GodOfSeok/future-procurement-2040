// 퇴근 엔딩: 오늘의 임무를 모두 끝내면 엘리베이터 앞 빛나는 원으로 안내하고, 원에 서면 엘리베이터를 타고 퇴근하는 엔딩이 나온다.
import * as THREE from 'three';

const NEAR_M = 1.3; // 원 안으로 보는 거리

export class EndingFlow {
  // spot: 엘리베이터 앞 원의 바닥 위치, getSummary: () => { done, total, avg }
  constructor({ scene, spot, nav, toast, getSummary }) {
    this.scene = scene;
    this.spot = spot.clone();
    this.nav = nav;
    this.toast = toast;
    this.getSummary = getSummary;
    this.armed = false;
    this.open = false;
    this.t = 0;
    // 원 + 빛기둥(퇴근 때만 보인다)
    this.group = new THREE.Group();
    this.group.name = 'ENDING_BEACON';
    const gold = { color: 0xffd34d, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide };
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.2, 48), new THREE.MeshBasicMaterial({ ...gold, opacity: 0.9 }));
    this.ring.rotation.x = -Math.PI / 2; this.ring.position.y = 0.04;
    this.disc = new THREE.Mesh(new THREE.CircleGeometry(0.95, 40), new THREE.MeshBasicMaterial({ ...gold, opacity: 0.25 }));
    this.disc.rotation.x = -Math.PI / 2; this.disc.position.y = 0.035;
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 3.2, 32, 1, true), new THREE.MeshBasicMaterial({ ...gold, opacity: 0.18 }));
    this.beam.position.y = 1.6;
    for (const m of [this.ring, this.disc, this.beam]) { m.raycast = () => {}; m.frustumCulled = false; this.group.add(m); }
    this.group.position.set(this.spot.x, this.spot.y, this.spot.z);
    this.group.visible = false;
    scene.add(this.group);
    this._build();
  }

  _build() {
    const el = document.createElement('div');
    el.id = 'ending';
    el.className = 'hidden';
    el.innerHTML = `
      <div class="en-doors"><i></i><i></i></div>
      <div class="en-card">
        <div class="en-floor">▼ 1F</div>
        <h1>퇴근이다! 🎉</h1>
        <p class="en-main">오늘도 수고했어요, 달이님.<br><b>내일도 화이팅!</b></p>
        <p class="en-sum"></p>
        <div class="en-actions"><button type="button" data-e="stay">계속 둘러보기</button><button type="button" data-e="again" class="primary">처음부터 다시 하기</button></div>
      </div>`;
    document.body.appendChild(el);
    this.el = el;
    el.querySelector('[data-e="stay"]').onclick = () => this.close();
    el.querySelector('[data-e="again"]').onclick = () => location.reload();
  }

  // 모든 임무를 끝냈다: 원을 켜고 길 안내를 원으로 바꾼다
  arm() {
    if (this.armed || this.ended) return;
    this.armed = true;
    this.away = false;
    this.group.visible = true;
    this.nav?.guideTo?.('ENDING', this.spot, '엘리베이터 앞 빛나는 원에 서면 퇴근해요');
    this.toast?.('<b>🌇 퇴근 시간!</b> 오늘의 임무를 모두 끝냈어요<br>엘리베이터 앞 <b>빛나는 원</b>으로 가서 퇴근해요', 9);
  }

  update(dt, feet, blocked) {
    if (!this.armed || this.open) return;
    this.t += dt;
    const k = 0.5 + 0.5 * Math.sin(this.t * 3);
    this.ring.material.opacity = 0.6 + 0.4 * k;
    this.ring.scale.setScalar(1 + 0.04 * k);
    this.beam.material.opacity = 0.12 + 0.1 * k;
    if (blocked) return;
    const d = Math.hypot(feet.x - this.spot.x, feet.z - this.spot.z);
    if (d > NEAR_M + 1) this.away = true; // 원에 서 있던 채로 안내가 뜨면 바로 끝나 버리지 않게, 한 번 벗어났다가 들어와야 한다
    else if (d < NEAR_M && this.away) this.play();
  }

  play() {
    const s = this.getSummary?.() ?? { done: 0, total: 0, avg: 0 };
    this.el.querySelector('.en-sum').innerHTML = `오늘의 임무 <b>${s.done}/${s.total}</b> 완료 · 평균 <b>${s.avg}</b>점`;
    this.open = true;
    this.group.visible = false;
    this.nav?.clearGuide?.();
    if (document.pointerLockElement) document.exitPointerLock();
    this.el.classList.remove('hidden', 'show');
    void this.el.offsetWidth;
    this.el.classList.add('play');
    this._ding();
    clearTimeout(this._t);
    this._t = setTimeout(() => this.el.classList.add('show'), 2600); // 문이 열린 뒤 퇴근 문구
  }

  close() {
    this.open = false; this.ended = true; this.armed = false;
    this.el.classList.add('hidden');
    this.el.classList.remove('play', 'show');
    this.onClose?.();
  }

  _ding() {
    try {
      const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
      const ctx = new C();
      [[880, 0], [660, 0.35], [1046, 2.2]].forEach(([f, t]) => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'sine'; o.frequency.value = f; g.gain.value = 0.0001; o.connect(g); g.connect(ctx.destination);
        const at = ctx.currentTime + t; g.gain.exponentialRampToValueAtTime(0.12, at + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.7); o.start(at); o.stop(at + 0.8);
      });
      setTimeout(() => ctx.close?.(), 4000);
    } catch { /* 소리가 안 나도 엔딩은 계속 */ }
  }
}
