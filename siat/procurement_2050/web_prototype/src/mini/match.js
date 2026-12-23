import { W, H, rr, txt, clamp, sfx } from './core.js';

// 임무 5 · 국유재산 현장 실사 — 같은 동물 찾기(카드 짝 맞추기)
// 서류 카드와 현장 카드를 뒤집어 짝을 맞춘다. "빈 땅"이라고 적힌 서류의 짝이 건물이면 그것이 숨은 문제다.
const PAIRS = [
  { id: 'forest', doc: '임야 3,200㎡', kind: '지목: 임야', site: '🌲🌳🌲', cap: '나무가 빽빽한 산', bg: '#7fbf7a' },
  { id: 'house', doc: '단독주택 1동', kind: '지목: 대지', site: '🏠🌷', cap: '주택과 마당', bg: '#f3cf9a' },
  { id: 'farm', doc: '농지 5필지', kind: '지목: 전·답', site: '🌾🚜🌾', cap: '논밭과 트랙터', bg: '#e6d56b' },
  { id: 'factory', doc: '공장 부지', kind: '지목: 공장용지', site: '🏭🚛', cap: '굴뚝 있는 공장', bg: '#b6bfcc' },
  { id: 'park', doc: '근린공원', kind: '지목: 공원', site: '🎡🌳⛲', cap: '놀이기구와 분수', bg: '#9fe0b0' },
  { id: 'school', doc: '폐교 부지', kind: '지목: 학교용지', site: '🏫🎒', cap: '문 닫은 학교 건물', bg: '#f0b8a0' },
  { id: 'port', doc: '항만 창고', kind: '지목: 창고용지', site: '⚓🚢📦', cap: '바다 옆 항구', bg: '#8fc8ee' },
  { id: 'empty', doc: '빈 땅 (문제 없음)', kind: '지목: 잡종지', site: '🏚️🪟', cap: '낡은 건물이 서 있음', bg: '#9a7466', trap: true },
];

export default {
  id: 'match',
  title: '서류와 현장 짝 맞추기',
  mission: '5 · 국유재산 현장 실사',
  ref: '같은 동물 찾기 (카드 짝 맞추기)',
  goal: '서류 카드와 현장 카드의 짝을 모두 맞추고, "빈 땅"인데 건물이 있는 수상한 곳을 찾아내세요.',
  story: '땅을 사기 전에는 서류와 현장이 정말 같은지 직접 가서 봐야 해요. 서류 카드와 현장 카드를 뒤집어 짝을 맞춰 보세요.',
  how: '카드를 눌러 뒤집으세요. 서류 카드와 그에 맞는 현장 카드 두 장을 연달아 뒤집으면 짝이 맞아요. 틀리면 다시 뒤집혀요. 레벨이 오를수록 카드가 많아져요.',
  link: '국유재산을 사거나 팔기 전에 서류(지목 · 면적)와 현장이 같은지 실사로 확인해요. 서류에는 "빈 땅"인데 현장에 건물이 있는 식의 불일치를 찾는 일이 핵심이에요.',
  scoreInfo: '실력 50점 = 맞춘 짝 비율 × (기억력 효율) + 수상한 곳을 찾은 보너스. 걸린 뒤집기 횟수가 적을수록 효율이 높아요.',
  learn: '서류만 보고 사면 위험해요. 현장에 직접 가서 서류와 같은지 확인해야 나중에 문제가 생기지 않아요.',
  params: [
    { key: 'time', label: '전체 제한 시간(초)', value: 120, min: 30, max: 300, step: 5 },
    { key: 'pairs1', label: '레벨 1 짝 수', value: 3, min: 2, max: 8, step: 1 },
    { key: 'pairs2', label: '레벨 2 짝 수', value: 5, min: 2, max: 8, step: 1 },
    { key: 'pairs3', label: '레벨 3 짝 수(수상한 곳 포함)', value: 8, min: 3, max: 8, step: 1 },
  ],
  judge: {
    q: '현장에 가 보니 서류에는 "빈 땅"인데 낡은 건물이 서 있어요. 매입을 어떻게 할까요?',
    options: [
      { label: '매입을 멈추고 건물의 소유자와 철거 비용부터 확인한다', pts: 50, note: '정답이에요. 서류와 현장이 다르면 먼저 원인을 확인하고 가격을 다시 따져야 해요.' },
      { label: '싸게 살 기회이니 서류대로 매입한다', pts: 5, note: '나중에 철거 비용과 분쟁이 생길 수 있어요.' },
      { label: '건물은 무시하고 땅값만 깎아 달라고 한다', pts: 25, note: '건물 문제가 가격 하나로 해결되진 않아요.' },
    ],
  },
  make(stage, P, api) {
    const c = api.canvas();
    const g = c.getContext('2d');
    const counts = [P.pairs1, P.pairs2, P.pairs3];
    let level = -1, cards = [], open = [], lock = 0, tLeft = P.time, moves = 0, matched = 0, totalPairs = 0, trapFound = false, msg = '', msgT = 0, peek = 0, wait = 0;
    const planned = counts.reduce((a, b) => a + b, 0);

    function setup() {
      level += 1;
      const n = counts[level];
      const pool = PAIRS.filter((p) => !p.trap).sort(() => Math.random() - 0.5);
      let chosen = pool.slice(0, n);
      if (level === 2) chosen = [PAIRS.find((p) => p.trap), ...pool.slice(0, n - 1)];
      cards = [];
      for (const p of chosen) { cards.push({ pid: p.id, kind: 'doc', text: p.doc, sub: p.kind, trap: p.trap }); cards.push({ pid: p.id, kind: 'site', text: p.site, cap: p.cap, bg: p.bg, trap: p.trap }); }
      cards.sort(() => Math.random() - 0.5);
      const cols = cards.length <= 6 ? 3 : cards.length <= 10 ? 5 : 4;
      const rows = Math.ceil(cards.length / cols);
      const cw = Math.min(150, (W - 80) / cols - 14), ch = Math.min(130, (H - 130) / rows - 14);
      const ox = (W - cols * (cw + 14) + 14) / 2, oy = 80 + (H - 110 - rows * (ch + 14) + 14) / 2;
      cards.forEach((k, i) => { k.x = ox + (i % cols) * (cw + 14); k.y = oy + Math.floor(i / cols) * (ch + 14); k.w = cw; k.h = ch; k.up = true; k.done = false; });
      open = []; peek = 1.6; wait = 0;
      msg = `레벨 ${level + 1} · 잠깐 외워 두세요!`; msgT = 1.6;
    }
    setup();

    api.on(c, 'pointerdown', (e) => {
      if (api.over || peek > 0 || lock > 0 || wait > 0) return;
      const p = api.pos(e, c);
      const k = cards.find((o) => !o.done && !o.up && p.x >= o.x && p.x <= o.x + o.w && p.y >= o.y && p.y <= o.y + o.h);
      if (!k) return;
      k.up = true; open.push(k); sfx.tick();
      if (open.length === 2) {
        moves += 1;
        const [a, b] = open;
        if (a.pid === b.pid && a.kind !== b.kind) {
          a.done = b.done = true; matched += 1; totalPairs += 1; open = []; sfx.good();
          if (a.trap) { trapFound = true; msg = '서류는 "빈 땅"인데 현장엔 건물이! 문제 발견!'; msgT = 2.4; sfx.win(); }
          else { msg = '짝 맞춤!'; msgT = 0.6; }
          if (cards.every((o) => o.done)) { if (level >= 2) api.finish(score(true), trapFound ? '수상한 곳도 찾았어요' : '모든 짝을 맞췄어요'); else wait = 1; }
        } else { lock = 0.75; sfx.bad(); }
      }
    });

    function score(win) {
      const eff = clamp(totalPairs / Math.max(1, moves) * 0.9, 0.25, 1);
      const prog = totalPairs / planned;
      return clamp(prog * (0.5 + 0.5 * eff) + (trapFound ? 0.06 : 0), 0, 1) * (win ? 1 : 0.95);
    }

    api.loop((dt) => {
      msgT = Math.max(0, msgT - dt);
      if (peek > 0) { peek -= dt; if (peek <= 0) cards.forEach((k) => { if (!k.done) k.up = false; }); }
      if (lock > 0) { lock -= dt; if (lock <= 0) { open.forEach((k) => { k.up = false; }); open = []; } }
      if (wait > 0) { wait -= dt; if (wait <= 0) setup(); return; }
      tLeft -= dt;
      if (tLeft <= 0) api.finish(score(false), '시간 초과');
      api.hud(`레벨 ${level + 1} / 3 · 남은 시간 ${Math.max(0, tLeft).toFixed(0)}초 · 뒤집은 횟수 ${moves}`);
    }, () => {
      const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#173d3a'); bg.addColorStop(1, '#0f2a2e');
      g.fillStyle = bg; g.fillRect(0, 0, W, H);
      for (const k of cards) {
        if (k.done) g.globalAlpha = 0.45;
        if (!k.up) {
          g.fillStyle = '#2d5ea8'; rr(g, k.x, k.y, k.w, k.h, 12); g.fill();
          g.strokeStyle = '#8fc0ff'; g.lineWidth = 3; rr(g, k.x + 6, k.y + 6, k.w - 12, k.h - 12, 8); g.stroke();
          txt(g, '조달청', k.x + k.w / 2, k.y + k.h / 2, 18, '#cfe6ff');
        } else if (k.kind === 'doc') {
          g.fillStyle = '#fbf6e6'; rr(g, k.x, k.y, k.w, k.h, 12); g.fill();
          g.fillStyle = '#c9b98a'; g.fillRect(k.x + 12, k.y + 28, k.w - 24, 3);
          txt(g, '📄 서류', k.x + k.w / 2, k.y + 16, 14, '#8b7a45');
          const lines = k.text.length > 7 ? [k.text.slice(0, Math.ceil(k.text.length / 2)), k.text.slice(Math.ceil(k.text.length / 2))] : [k.text];
          lines.forEach((l, i) => txt(g, l, k.x + k.w / 2, k.y + k.h / 2 + 2 + (i - (lines.length - 1) / 2) * 24, 21, '#3a3320'));
          txt(g, k.sub, k.x + k.w / 2, k.y + k.h - 16, 14, '#6a5a2a', 'center', 700);
        } else {
          g.fillStyle = k.bg; rr(g, k.x, k.y, k.w, k.h, 12); g.fill();
          g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(k.x, k.y + k.h * 0.62, k.w, k.h * 0.38);
          txt(g, '📷 현장 사진', k.x + k.w / 2, k.y + 15, 13, 'rgba(0,0,0,0.55)');
          g.font = `${Math.min(46, k.w / (k.text.length > 4 ? 3.3 : 2.4))}px "Segoe UI Emoji","Apple Color Emoji",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#000'; g.fillText(k.text, k.x + k.w / 2, k.y + k.h * 0.42);
          g.fillStyle = 'rgba(0,0,0,0.6)'; rr(g, k.x + 6, k.y + k.h - 30, k.w - 12, 24, 6); g.fill();
          txt(g, k.cap, k.x + k.w / 2, k.y + k.h - 18, 14, '#fff', 'center', 800);
        }
        g.globalAlpha = 1;
      }
      if (msgT > 0) txt(g, msg, W / 2, 50, msg.length > 14 ? 24 : 30, '#ffe27a');
    });
  },
};
