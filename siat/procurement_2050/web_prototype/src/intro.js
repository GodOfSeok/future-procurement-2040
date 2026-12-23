import './intro.css';

// 시작 화면(index.html의 #start): ① 첫 출근 환영 · 게임 목표 · 용어 → ② 조작법 · 설정 → [시작하기] → 엘리베이터 문이 열린다.
//  - 플레이어 스폰(PLAYER_SPAWN)은 정문 엘리베이터 바로 앞이라, 32층에 막 도착해 문이 열리는 장면으로 시작한다.
//  - 설정은 이 브라우저에 저장한다(localStorage, 못 써도 기본값으로). 마우스 감도만 main.js가 원래 쓰던 키에 저장한다.
//  - onStart는 [시작하기] 클릭 안에서 바로 부른다(마우스 잠금 · 전체화면은 사용자 제스처 안에서만 된다).
const KEY = 'proto.settings';
const DEFAULTS = { invertY: false, view: 1, nav: true, bloom: false, fullscreen: false };
const DOOR_WAIT = 0.9; // 문이 열리기 전 잠깐(층 표시가 깜빡이고 '띵')
const DOOR_OPEN = 1.5; // 문이 양옆으로 열리는 시간(intro.css의 transition과 같게)

export class StartFlow {
  // sens: 지금 마우스 감도, sensSteps: 고를 수 있는 감도들, onSens(v): 감도를 바꿀 때
  // onStart(settings): [시작하기] 클릭 순간, onDoorsOpen(): 엘리베이터 문이 다 열렸을 때
  constructor({ el, sens, sensSteps, onSens, onStart, onDoorsOpen }) {
    this.el = el;
    this.onStart = onStart;
    this.onDoorsOpen = onDoorsOpen;
    this.settings = { ...DEFAULTS };
    try { Object.assign(this.settings, JSON.parse(localStorage.getItem(KEY)) ?? {}); } catch { /* 기본값으로 */ }

    this.pages = Object.fromEntries([...el.querySelectorAll('.intro-page')].map((p) => [p.dataset.page, p]));
    el.addEventListener('click', (e) => {
      const go = e.target.closest('[data-go]');
      if (go) this.show(go.dataset.go);
      if (e.target.closest('[data-start]')) this.start();
    });

    // --- 설정 폼 ---
    const form = this.pages.tutorial;
    const q = (name) => form.querySelectorAll(`[name="${name}"]`);
    const [range] = q('sens'), [out] = q('sensOut');
    range.max = String(sensSteps.length - 1);
    const near = sensSteps.reduce((bi, v, i) => (Math.abs(v - sens) < Math.abs(sensSteps[bi] - sens) ? i : bi), 0);
    range.value = String(near);
    const showSens = () => { out.textContent = `${Math.round(sensSteps[+range.value] * 100)}%`; };
    showSens();
    range.addEventListener('input', () => { showSens(); onSens(sensSteps[+range.value]); });
    for (const name of ['invertY', 'nav', 'bloom', 'fullscreen']) {
      const [box] = q(name);
      box.checked = !!this.settings[name];
      box.addEventListener('change', () => this.set(name, box.checked));
    }
    for (const r of q('view')) {
      r.checked = +r.value === this.settings.view;
      r.addEventListener('change', () => r.checked && this.set('view', +r.value));
    }

    this.button = form.querySelector('[data-start]');
    this.status = form.querySelector('#load-status');
    this.elevator = buildElevator();
    this.started = false;
  }

  set(name, value) {
    this.settings[name] = value;
    try { localStorage.setItem(KEY, JSON.stringify(this.settings)); } catch { /* 저장 못 해도 이번 판은 적용 */ }
  }

  show(page) {
    for (const [k, p] of Object.entries(this.pages)) p.classList.toggle('hidden', k !== page);
    this.pages[page].scrollTop = 0;
    this.pages[page].querySelector('.intro-btn.primary:not(:disabled)')?.focus({ preventScroll: true });
  }

  // 불러오는 중 상태 문구
  progress(text) { this.status.textContent = text; }

  // 에셋을 다 불러오면 [시작하기]를 켠다
  ready(text) {
    this.status.textContent = text;
    this.status.classList.add('ok');
    this.button.disabled = false;
  }

  fail(text) { this.status.textContent = text; this.status.classList.add('err'); }

  start() {
    if (this.started || this.button.disabled) return;
    this.started = true;
    this.el.classList.add('hidden');
    this.onStart?.(this.settings);
    const ev = this.elevator;
    ev.classList.remove('hidden');
    setTimeout(() => { ding(); ev.classList.add('open'); }, DOOR_WAIT * 1000);
    setTimeout(() => { ev.classList.add('hidden'); this.onDoorsOpen?.(); }, (DOOR_WAIT + DOOR_OPEN) * 1000);
  }
}

// 화면을 덮는 엘리베이터 문 두 짝 + 위쪽 층 표시. 문 틈으로 체험관이 보이며 열린다
function buildElevator() {
  const ev = document.createElement('div');
  ev.id = 'elevator';
  ev.className = 'hidden';
  ev.innerHTML = '<div class="ev-door l"></div><div class="ev-door r"></div><div class="ev-floor"><span>▲</span>32F</div>';
  document.body.appendChild(ev);
  return ev;
}

// 도착 '띵동'(WebAudio, 외부 파일 없음). 소리를 못 내는 환경이면 조용히 넘어간다
function ding() {
  try {
    const ac = new AudioContext();
    [[1318.5, 0], [1046.5, 0.32]].forEach(([f, at]) => {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0, ac.currentTime + at);
      g.gain.linearRampToValueAtTime(0.12, ac.currentTime + at + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + at + 1.1);
      o.connect(g).connect(ac.destination);
      o.start(ac.currentTime + at); o.stop(ac.currentTime + at + 1.2);
    });
    setTimeout(() => ac.close(), 2000);
  } catch { /* 무음 */ }
}
