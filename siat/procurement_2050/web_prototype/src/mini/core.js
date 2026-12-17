// 미니게임 공통 뼈대(인게임 임무 2~8 + koo/lab 미니게임 실험실).
// 게임 하나 = def(설명 글 · 조절 값 · 판단 질문) + make(stage, params, api) (실제 게임).
// 흐름: 설명 카드 → 게임(실력 0~50점) → 판단 질문(0~50점) → 결과(총 100점) → 다시 하기
// 점수 = 게임 실력 50 + 업무 판단 50 (인게임 점수표 100점 체계와 같다)

import './mini.css';
import { mountDemo, DEMOS } from './demos.js';

export const W = 800;
export const H = 500;

const KEY = 'koo-minilab-v1';
const readAll = () => { try { return JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { return {}; } };
const writeAll = (v) => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* 저장이 막혀도 계속 동작 */ } };

export const miniEdits = (id) => readAll()[id] ?? {};
export function setMiniEdit(id, key, value, original) {
  const all = readAll();
  const e = (all[id] ??= {});
  if (String(value) === String(original)) delete e[key]; else e[key] = value;
  if (!Object.keys(e).length) delete all[id];
  writeAll(all);
}
export const clearMiniEdits = (id) => { const all = readAll(); delete all[id]; writeAll(all); };
export const miniEditCount = (id) => Object.keys(miniEdits(id)).length;

// 고친 값이 있으면 그 값, 없으면 원본
export const textOf = (def, key) => miniEdits(def.id)[`t.${key}`] ?? def[key];
export const paramsOf = (def) => Object.fromEntries(def.params.map((p) => [p.key, Number(miniEdits(def.id)[`p.${p.key}`] ?? p.value)]));
export const judgeOf = (def) => {
  const e = miniEdits(def.id);
  return {
    q: e['j.q'] ?? def.judge.q,
    options: def.judge.options.map((o, i) => ({ ...o, label: e[`j.${i}.label`] ?? o.label, note: e[`j.${i}.note`] ?? o.note })),
  };
};

export const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// ---- 그리기 도구 ----
export function rr(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
export function txt(g, s, x, y, size = 24, color = '#fff', align = 'center', weight = 800) {
  g.font = `${weight} ${size}px "Malgun Gothic","Noto Sans KR",sans-serif`;
  g.textAlign = align; g.fillStyle = color; g.textBaseline = 'middle';
  g.fillText(s, x, y);
}
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const rand = (a, b) => a + Math.random() * (b - a);
export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

let audio = null;
function beep(freq = 440, dur = 0.08, type = 'square', vol = 0.04) {
  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    const o = audio.createOscillator(), gn = audio.createGain();
    o.type = type; o.frequency.value = freq; gn.gain.value = vol;
    o.connect(gn); gn.connect(audio.destination);
    o.start(); gn.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + dur); o.stop(audio.currentTime + dur);
  } catch { /* 소리를 못 내도 게임은 계속된다 */ }
}
export const sfx = { good: () => beep(660, 0.09, 'triangle'), bad: () => beep(160, 0.18, 'sawtooth'), tick: () => beep(900, 0.04, 'square', 0.02), win: () => { beep(523, 0.1, 'triangle'); setTimeout(() => beep(784, 0.18, 'triangle'), 110); } };

// 게임이 쓰는 창구. 게임이 끝나면 스스로 지우고, 이벤트 · 반복 실행도 한꺼번에 정리한다
function makeApi(stage, params, onFinish) {
  const cleanups = [];
  let rafId = 0;
  let over = false;
  const api = {
    params,
    stage,
    on(target, type, fn, opts) { target.addEventListener(type, fn, opts); cleanups.push(() => target.removeEventListener(type, fn, opts)); },
    // 캔버스 위 클릭 · 터치 좌표를 게임 좌표(800×500)로
    pos(e, el) {
      const r = el.getBoundingClientRect();
      const p = e.touches?.[0] ?? e.changedTouches?.[0] ?? e;
      return { x: ((p.clientX - r.left) / r.width) * W, y: ((p.clientY - r.top) / r.height) * H };
    },
    canvas() {
      const c = document.createElement('canvas');
      c.width = W; c.height = H; c.className = 'mg-canvas';
      stage.appendChild(c);
      return c;
    },
    loop(update, draw) {
      let last = performance.now();
      const tick = (now) => {
        const dt = Math.min(0.05, (now - last) / 1000); last = now;
        if (!over) update(dt);
        draw();
        rafId = requestAnimationFrame(tick);
      };
      rafId = requestAnimationFrame(tick);
    },
    cleanup(fn) { cleanups.push(fn); }, // 게임이 끝나면 3D 장면 같은 자원을 치운다
    hud(text) { const el = stage.querySelector('.mg-hud'); if (el) el.textContent = text; },
    // skill: 0~1 (게임 실력). note: 결과 화면에 보여 줄 한 줄
    finish(skill, note = '') { if (over) return; over = true; setTimeout(() => onFinish(clamp(skill, 0, 1), note), 600); },
    get over() { return over; },
    destroy() { over = true; cancelAnimationFrame(rafId); cleanups.forEach((f) => f()); cleanups.length = 0; },
  };
  return api;
}

// 게임 한 판을 다른 게임 안에서 단계로 돌린다(예: 검수 → 납품 비행). 끝나면 onDone(skill, note)
export function runPhase(stage, def, params, onDone) {
  const api = makeApi(stage, params, onDone);
  def.make(stage, params, api);
  return api;
}

// host 안에 게임 무대를 만들고 흐름을 돌린다. 반환값: { destroy, restart }
export function mountMini(host, def, hooks = {}, opts = {}) {
  host.innerHTML = '<div class="mg-stage" id="mg-stage"></div>';
  const stage = host.querySelector('#mg-stage');
  let api = null;

  const overlay = (html, cls = '') => { stage.querySelector('.mg-card')?.remove(); const d = document.createElement('div'); d.className = `mg-card ${cls}`; d.innerHTML = html; stage.appendChild(d); return d; };
  let stopDemo = null;
  const clear = () => { stopDemo?.(); stopDemo = null; api?.destroy(); api = null; stage.innerHTML = '<div class="mg-hud"></div>'; };

  function intro(page = 0) {
    clear();
    stage.innerHTML = '<div class="mg-hud"></div>';
    const pages = [
      `<p class="mg-kick">임무 ${esc(def.mission)} · 1 / 3 · 업무 안내</p><h2>${esc(def.title)}</h2><p class="mg-say">🤖 나르미: ${esc(textOf(def, 'story'))}</p>`,
      `<p class="mg-kick">임무 ${esc(def.mission)} · 2 / 3 · 조달청 이야기</p><h2>조달청은 이런 일을 해요</h2><p class="mg-say">${esc(textOf(def, 'link'))}</p>`,
      `<p class="mg-kick">임무 ${esc(def.mission)} · 3 / 3 · 이번 임무 — 영상을 보고 따라 해 보세요</p><div class="mg-demo">${DEMOS[def.id] ? '<div class="demo-box"><canvas id="demo-cv" width="640" height="360"></canvas><div class="demo-cap" id="demo-cap"></div></div>' : ''}<div><p class="mg-goal"><b>임무 목표</b> ${esc(textOf(def, 'goal'))}</p><p><b>하는 방법</b> ${esc(textOf(def, 'how'))}</p></div></div>`,
    ];
    const last = page >= 2;
    const d = overlay(`${pages[page]}<div class="mg-nav">${page > 0 ? '<button class="mg-btn ghost" data-a="prev">◀ 이전</button>' : ''}<button class="mg-btn" data-a="${last ? 'start' : 'next'}">${last ? '시작하기' : '다음 ▶'}</button></div>`, 'intro');
    if (last) stopDemo = mountDemo(d.querySelector('#demo-cv'), d.querySelector('#demo-cap'), def.id);
    d.querySelector('[data-a="start"]')?.addEventListener('click', play);
    d.querySelector('[data-a="next"]')?.addEventListener('click', () => intro(page + 1));
    d.querySelector('[data-a="prev"]')?.addEventListener('click', () => intro(page - 1));
  }

  function play() {
    clear();
    stage.innerHTML = '<div class="mg-hud"></div>';
    const params = paramsOf(def);
    api = makeApi(stage, params, result);
    def.make(stage, params, api);
    hooks.onPlay?.();
  }

  function result(skill, note) {
    const raw = Math.round(skill * 50);
    api?.destroy(); api = null;
    const j = judgeOf(def);
    stage.querySelectorAll('canvas').forEach((c) => { c.style.opacity = 0.35; });
    const d = overlay(`
      <p class="mg-kick">게임 실력 <b>${raw}</b> / 50점 ${note ? `· ${esc(note)}` : ''}</p>
      <h2>마지막 판단</h2>
      <p class="mg-say">${esc(j.q)}</p>
      <div class="mg-opts">${j.options.map((o, i) => ({ o, i })).sort(() => Math.random() - 0.5).map(({ o, i }) => `<button class="mg-opt" data-i="${i}">${esc(o.label)}</button>`).join('')}</div>`, 'judge'); // 정답 자리가 늘 같지 않게 섞는다
    d.querySelectorAll('.mg-opt').forEach((b) => {
      b.onclick = () => {
        const o = j.options[+b.dataset.i];
        const total = raw + o.pts;
        const grade = total >= 85 ? '아주 잘했어요!' : total >= 60 ? '잘했어요' : '다음엔 더 잘할 수 있어요';
        const d2 = overlay(`
          <p class="mg-kick">${grade}</p>
          <h2 class="mg-total"><em>${total}</em> / 100점</h2>
          <p class="mg-break">게임 실력 ${raw} + 업무 판단 ${o.pts}</p>
          <p class="mg-say"><b>선택한 판단</b> ${esc(o.label)}<br>${esc(o.note)}</p>
          <p class="mg-learn"><b>오늘의 배움</b> ${esc(textOf(def, 'learn'))}</p>
          <button class="mg-btn" data-a="again">다시 하기</button> <button class="mg-btn ghost" data-a="intro">설명 보기</button>`, 'result');
        d2.querySelector('[data-a="again"]').onclick = play;
        d2.querySelector('[data-a="intro"]').onclick = () => intro(0);
        hooks.onResult?.({ id: def.id, title: def.title, raw, judge: o.pts, total });
      };
    });
  }

  if (opts.autoStart) play(); else intro();
  return { destroy: () => { api?.destroy(); host.innerHTML = ''; }, restart: play, intro };
}
