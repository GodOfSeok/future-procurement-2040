import './negotiate.css';

// 홀로 협상실 · 임무 7 혁신제품 — 발표 팩트체크
//  스타트업 대표의 발표 슬라이드가 한 장씩 넘어간다. 주장마다 ← "사실(근거 있음)" / → "과장(근거 없음)"을 빠르게 판정한다.
//  🔍 증거 보기(E · Space)는 두 번까지: 판정하기 전에 근거 자료를 한 줄 보여 준다.
//  다 맞히면 혁신제품 지정 · 시범구매 결정. 기업 · 제품 · 수치는 모두 가상이다.

const SLIDE_SEC = 6;
const PEEKS = 2;
const claims = (thing) => shuffle([
  { t: `공인 시험기관에서 ${thing} 정확도 96%를 인정받았어요`, ok: true, proof: '공인 시험 성적서가 첨부돼 있어요' },
  { t: '시범 설치 3곳에서 6개월 동안 고장 0건이었어요', ok: true, proof: '현장 운영 기록이 있어요' },
  { t: 'KC 인증을 받았어요', ok: true, proof: 'KC 인증 번호가 조회돼요' },
  { t: '국내 특허 2건을 등록했어요', ok: true, proof: '특허 등록 번호가 확인돼요' },
  { t: '전 세계 1위 기술이에요!', ok: false, proof: '비교 자료가 없어요 — 근거 없는 과장' },
  { t: '가격은 기존 제품의 절반이에요', ok: false, proof: '견적서를 보면 기존 제품의 85% — 과장' },
  { t: '배터리 수명 10년을 보장해요', ok: false, proof: '시험 기록은 2년뿐이에요 — 과장' },
  { t: '모든 기관이 벌써 도입하고 싶어 해요', ok: false, proof: '의향서는 1곳뿐이에요 — 과장' },
]);
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

export function createFactCheckGame({ body, onComplete, cases = {} }) {
  let g = null, raf = 0, last = 0;
  const c = cases.innovation ?? {};
  const company = (c.from ?? '신기술 기업').replace(/\s*\d+곳$/, '') + ' 대표(가상)';
  const thing = c.thing ?? '신기술 센서';

  function start() {
    stop();
    g = { phase: 'intro', slides: claims(thing), i: 0, t: 0, peeks: PEEKS, peek: false, res: [] };
    render();
    window.addEventListener('keydown', onKey);
  }
  function stop() { cancelAnimationFrame(raf); window.removeEventListener('keydown', onKey); }

  function render() {
    const view = { intro, play, judged, result }[g.phase]();
    body.innerHTML = `<div class="ng"><div class="ng-top"><span class="ng-tag">홀로 협상실</span><b>${thing} 발표 심사 · 팩트체크</b><span class="ng-round">${g.phase === 'play' || g.phase === 'judged' ? `슬라이드 ${g.i + 1} / ${g.slides.length}` : ''}</span></div>${view}</div>`;
  }

  function intro() {
    return `<div class="ng-partner"><span class="ng-face">🧑‍🔬</span><div><b>${company}의 ${thing} 발표</b><p>혁신제품으로 지정되면 조달청이 먼저 사서 공공기관이 써 봐요(시범구매). 발표 내용 중 <b>근거 있는 사실</b>과 <b>과장</b>을 가려내요!</p></div></div>
      <div class="ng-rounds">
        <div><b>⬅ 사실</b><span>시험 성적서 · 인증 · 운영 기록처럼 확인할 수 있는 주장</span></div>
        <div><b>과장 ➡</b><span>"세계 1위", "모두가 원해요"처럼 근거 없이 부풀린 주장</span></div>
        <div><b>🔍 증거 보기 ×${PEEKS}</b><span>헷갈리면 <kbd>E</kbd> 또는 <kbd>Space</kbd> — 근거 자료를 보여 줘요(두 번까지)</span></div>
      </div>
      <div class="ng-how"><b>하는 법</b> 슬라이드마다 ${SLIDE_SEC}초 안에 <kbd>←</kbd> 사실 / <kbd>→</kbd> 과장 (버튼 클릭도 돼요). 시간이 지나면 판정 못 한 걸로 쳐요.</div>
      <div class="ng-actions"><button class="ng-btn go" data-fc="go">발표 시작 <kbd>Enter</kbd></button></div>`;
  }

  function play() {
    const s = g.slides[g.i];
    return `<div class="fc-slide"><span class="fc-logo">🧑‍🔬 ${company}</span><p class="fc-claim">"${s.t}"</p>${g.peek ? `<p class="fc-proof">🔍 ${s.proof}</p>` : ''}</div>
      <div class="ng-timebar"><i id="fc-t" style="width:${(1 - g.t / SLIDE_SEC) * 100}%"></i></div>
      <div class="ng-actions split">
        <button class="ng-btn fc-yes" data-fc="yes"><kbd>←</kbd> 사실 ✔</button>
        <button class="ng-btn" data-fc="peek" ${g.peeks && !g.peek ? '' : 'disabled'}>🔍 증거 보기 (${g.peeks}) <kbd>E</kbd></button>
        <button class="ng-btn fc-no" data-fc="no">과장 ✘ <kbd>→</kbd></button>
      </div>`;
  }

  function judged() {
    const s = g.slides[g.i], r = g.res[g.i];
    return `<div class="ng-res ${r.right ? 'good' : 'greedy'}"><span class="ng-big">${r.right ? '⭕' : '❌'}</span><div><b>${r.right ? '정확해요!' : r.timeout ? '시간 초과!' : '아쉬워요!'} — 이 주장은 ${s.ok ? '사실' : '과장'}이었어요</b><p>"${s.t}"<br>🔍 ${s.proof}</p></div></div>`;
  }

  function result() {
    const right = g.res.filter((r) => r.right).length, n = g.slides.length;
    const score = calc();
    const fooled = g.res.some((r, i) => !r.right && !g.slides[i].ok);
    const after = score >= 80 ? `${thing}${(thing.charCodeAt(thing.length - 1) - 0xac00) % 28 ? '이' : '가'} 혁신제품으로 지정돼 시범구매를 시작했어요. 근거 있는 기술만 골라 공공기관이 안심하고 써요.`
      : fooled ? '과장된 주장을 믿고 시범구매했더니, 현장에서 성능이 약속과 달랐어요.' : '근거 있는 장점까지 의심해서, 좋은 기술의 첫 고객이 되어 줄 기회를 놓쳤어요.';
    return `<div class="ng-table">${g.slides.map((s, i) => `<div><span>${i + 1}</span><b class="fc-small">${s.t}</b><em class="${g.res[i].right ? 'good' : 'break'}">${s.ok ? '사실' : '과장'}</em><strong>${g.res[i].right ? '⭕' : '❌'}</strong></div>`).join('')}</div>
      <div class="ng-res ${score >= 80 ? 'good' : score >= 55 ? 'soft' : 'greedy'}"><span class="ng-big">${score >= 80 ? '😊' : score >= 55 ? '😐' : '😵'}</span><div><b>6개월 뒤 · 맞힌 판정 ${right}/${n}</b><p>${after}</p></div></div>
      <div class="ng-final">총점 <b>${score}</b> / 100</div>
      <p class="ng-learn"><b>배운 것</b> 혁신제품 심사는 발표가 멋진지가 아니라, <b>시험 성적서 · 인증 · 운영 기록 같은 근거</b>가 있는지를 확인하는 일이에요.</p>
      <div class="ng-actions"><button class="ng-btn" data-fc="again">다시 하기</button></div>`;
  }

  // 맞힌 판정 1개 11점(8개 88점) + 다 맞히면 보너스 12점
  const calc = () => { const right = g.res.filter((r) => r.right).length; return Math.min(100, right * 11 + (right === g.slides.length ? 12 : 0)); };

  function next() {
    if (g.i < g.slides.length - 1) { g.i += 1; g.t = 0; g.peek = false; g.phase = 'play'; render(); last = performance.now(); raf = requestAnimationFrame(loop); }
    else { g.phase = 'result'; render(); onComplete?.(calc(), `${thing} 발표 팩트체크 · ${g.res.filter((r) => r.right).length}/${g.slides.length}`); }
  }

  function begin() { g.phase = 'play'; g.i = 0; g.t = 0; render(); last = performance.now(); raf = requestAnimationFrame(loop); }

  function loop(now) {
    if (g.phase !== 'play') return;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    g.t += dt;
    const tb = body.querySelector('#fc-t'); if (tb) tb.style.width = `${Math.max(0, 1 - g.t / SLIDE_SEC) * 100}%`;
    if (g.t >= SLIDE_SEC) return judge(null);
    raf = requestAnimationFrame(loop);
  }

  function judge(sayOk) {
    if (g.phase !== 'play') return;
    cancelAnimationFrame(raf);
    const s = g.slides[g.i];
    const right = sayOk !== null && sayOk === s.ok;
    g.res[g.i] = { right, timeout: sayOk === null };
    beep(right ? 880 : 150, right ? 0.1 : 0.2);
    g.phase = 'judged';
    render();
    setTimeout(() => { if (g.phase === 'judged') next(); }, right ? 1100 : 2000);
  }

  function peek() {
    if (g.phase !== 'play' || !g.peeks || g.peek) return;
    g.peeks -= 1; g.peek = true;
    const t = g.t; render(); g.t = t;
  }

  body.addEventListener('click', (e) => {
    const b = e.target.closest('[data-fc]');
    if (!b || b.disabled || !g) return;
    const a = b.dataset.fc;
    if (a === 'go') begin();
    else if (a === 'yes') judge(true);
    else if (a === 'no') judge(false);
    else if (a === 'peek') peek();
    else if (a === 'again') start();
  });

  function onKey(e) {
    if (!g || !body.querySelector('.ng')) return;
    if (g.phase === 'intro' && e.code === 'Enter') { e.preventDefault(); begin(); return; }
    if (g.phase !== 'play') return;
    if (e.code === 'ArrowLeft') { e.preventDefault(); judge(true); }
    if (e.code === 'ArrowRight') { e.preventDefault(); judge(false); }
    if (e.code === 'KeyE' || e.code === 'Space') { e.preventDefault(); peek(); }
  }

  let ac = null;
  function beep(freq, dur) {
    try {
      ac ??= new AudioContext();
      const o = ac.createOscillator(), v = ac.createGain();
      o.type = 'triangle'; o.frequency.value = freq;
      v.gain.setValueAtTime(0.06, ac.currentTime);
      v.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
      o.connect(v).connect(ac.destination); o.start(); o.stop(ac.currentTime + dur);
    } catch { /* 소리 없이도 진행 */ }
  }

  return { start, stop };
}
