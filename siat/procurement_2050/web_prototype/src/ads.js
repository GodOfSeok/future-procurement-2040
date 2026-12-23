import * as THREE from 'three';

// 창밖 빌딩 전광판에 나오는 광고. 가상 브랜드 수천 개 조합을 규칙으로 만들어 그린다(실제 회사 · 로고와 무관).
//  - 광고 한 장 = 320 × 180 캔버스. 업종 12가지(옷 · 음료 · 음식 · 전자 · 자동차 · 화장품 · 여행 · 게임 · 음악 · 운동 · 금융 · 가전)마다
//    그림이 다르고, 옷 · 화장품 · 음악 · 운동 광고에는 옷차림이 서로 다른 사람이 나온다.
//  - 광고 36장을 6 × 6 아틀라스 한 장에 담아 두고, 시간이 지나면 칸을 하나씩 새 광고로 다시 그려 계속 다른 광고가 나오게 한다.
//  - 브랜드 이름은 접두사 40개 × 업종별 접미사 + 한글 이름으로 1,000개가 훨씬 넘는다(BRAND_COUNT).
export const AD_COLS = 6;
export const AD_ROWS = 6;
export const AD_COUNT = AD_COLS * AD_ROWS;
export const AD_ASPECT = 16 / 9;
const CW = 320, CH = 180;
const FONT = '"Arial Black", "Malgun Gothic", "Noto Sans KR", sans-serif';
const KFONT = '"Malgun Gothic", "Noto Sans KR", sans-serif';

function rngOf(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- 브랜드 이름 ----------
const PRE = ['NEO', 'LUMI', 'KOVA', 'AERO', 'ZENI', 'MIRA', 'SOLA', 'VANTA', 'ORBI', 'PLEX', 'ARCA', 'NOVA', 'KIRA', 'ELIO', 'TORA', 'VERA', 'ONYX', 'HALO', 'RIVA', 'LYRA',
  'ZORA', 'BRIO', 'CIEL', 'DUNE', 'ECHO', 'FLUX', 'GLEN', 'HYPE', 'IRIS', 'JOLT', 'KOMO', 'LUXE', 'MOCA', 'NIMB', 'OPAL', 'PIXI', 'QUIN', 'RUBY', 'SAGE', 'TEMPO'];
const CATS = [
  { id: 'fashion', w: 4, suf: ['WEAR', 'STYLE', 'DENIM', 'MODE', 'ATELIER', 'LOOK', 'CLOSET', 'THREAD'], tag: ['SEASON SALE 30%', '새 시즌, 새 스타일', '오늘의 룩', '입는 순간 달라져요', 'NEW COLLECTION'] },
  { id: 'drink', w: 2, suf: ['COLA', 'SODA', 'TEA', 'JUICE', 'WATER', 'BREW', 'FIZZ'], tag: ['차갑게, 짜릿하게!', '한 모금의 여유', '갈증을 날려요', '지금 시원하게'] },
  { id: 'food', w: 2, suf: ['BURGER', 'PIZZA', 'NOODLE', 'SUSHI', 'CAFE', 'KITCHEN', 'BAKERY', 'GRILL'], tag: ['오늘은 내가 쏜다!', '맛있으면 0칼로리', '갓 구운 행복', '1+1 이벤트'] },
  { id: 'tech', w: 2, suf: ['MOBILE', 'TECH', 'LABS', 'SMART', 'CLOUD', 'PHONE', 'SOUND'], tag: ['더 얇게. 더 밝게.', '미래를 손안에', '지금 예약하세요', '2040 신제품'] },
  { id: 'car', w: 1, suf: ['MOTORS', 'EV', 'AUTO', 'DRIVE', 'AIRCAR'], tag: ['하늘길 신형 전기차', '조용히, 더 멀리', '시승 예약 접수 중', '배터리 1,000km'] },
  { id: 'beauty', w: 2, suf: ['BEAUTY', 'SKIN', 'GLOW', 'COSME', 'PARFUM'], tag: ['오늘의 색을 입다', '촉촉한 하루', '자연스럽게 빛나게', '신상 립 컬러'] },
  { id: 'travel', w: 1, suf: ['AIR', 'TRAVEL', 'TOURS', 'HOTEL', 'CRUISE', 'STAY'], tag: ['제주까지 하늘길 20분', '떠나요, 지금', '얼리버드 특가', '달 호텔 예약'] },
  { id: 'game', w: 1, suf: ['GAMES', 'QUEST', 'PLAY', 'ARENA', 'WORLD'], tag: ['지금 접속하세요', '친구와 함께 레벨업', '신규 서버 오픈', '이벤트 진행 중'] },
  { id: 'music', w: 1, suf: ['MUSIC', 'LIVE', 'RECORDS', 'SOUND', 'FEST'], tag: ['월드 투어 서울', '라이브로 만나요', '신곡 공개', '티켓 오픈'] },
  { id: 'sport', w: 2, suf: ['FIT', 'RUN', 'SPORTS', 'ACTIVE', 'STRIDE', 'PRO'], tag: ['한계를 넘어 달려', '오늘도 한 걸음 더', '러닝 페스티벌', '신발 1+1'] },
  { id: 'finance', w: 1, suf: ['PAY', 'BANK', 'CARD', 'COIN', 'INVEST'], tag: ['혜택은 더 크게', '카드 한 장으로 끝', '적금 연 5%', '쉽고 안전한 결제'] },
  { id: 'home', w: 1, suf: ['HOME', 'LIVING', 'CLEAN', 'AIR', 'FRESH'], tag: ['집이 달라져요', '조용한 냉방', '스마트 가전 세일', '깨끗함의 기준'] },
];
const HAN_A = ['하나', '다온', '별빛', '푸른', '가람', '새봄', '한울', '미래', '누리', '소담', '마루', '나래', '초록', '하늘', '아침', '온새', '든든', '반짝', '햇살', '바다'];
const HAN_B = ['치킨', '커피', '패션', '마트', '약국', '분식', '베이커리', '화장품', '안경', '서점', '꽃집', '세탁소', '떡집', '한복', '문구', '가전', '여행사', '미용실', '정육점', '과일'];
// 접두사 40 × 업종별 접미사(합 약 56) = 2,200개 + 한글 이름 400개 이상
export const BRAND_COUNT = PRE.length * CATS.reduce((a, c) => a + c.suf.length, 0) + HAN_A.length * HAN_B.length;

const pick = (r, a) => a[Math.floor(r() * a.length)];
const SKIN = ['#f3d2b8', '#e2b48f', '#c58c64', '#8d5a3c', '#f6dcc7', '#6f4529'];
const HAIR = ['#1b1b1f', '#3b2416', '#7a4a22', '#d9b25c', '#b4452d', '#e9e9ee', '#2c3e8f'];
const CLOTH = ['#e8403c', '#2f7ee0', '#f2c230', '#2fb37a', '#f4f4f6', '#23262e', '#a055e0', '#ff7ab0', '#ff8a2a', '#1fb7c9', '#7a8a3a', '#c9ccd4'];

// ---------- 그리기 도구 ----------
function rr(g, x, y, w, h, rad, fill) { g.fillStyle = fill; g.beginPath(); g.roundRect(x, y, w, h, rad); g.fill(); }
function circ(g, x, y, rad, fill) { g.fillStyle = fill; g.beginPath(); g.arc(x, y, rad, 0, 6.2832); g.fill(); }

// 사람(발 가운데 x, y 기준). 옷차림 · 머리 · 피부가 사람마다 다르다
function person(g, x, y, s, r, o = {}) {
  const skin = o.skin ?? pick(r, SKIN), hair = o.hair ?? pick(r, HAIR);
  const top = o.top ?? pick(r, CLOTH), bottom = o.bottom ?? pick(r, CLOTH);
  const style = o.style ?? pick(r, ['dress', 'jacket', 'hoodie', 'stripe', 'tee', 'coat']);
  const long = r() < 0.5; // 긴 머리
  // 다리 + 신발
  if (style !== 'dress' && style !== 'coat') {
    rr(g, x - 11 * s, y - 40 * s, 10 * s, 40 * s, 4 * s, bottom);
    rr(g, x + 1 * s, y - 40 * s, 10 * s, 40 * s, 4 * s, bottom);
  } else {
    rr(g, x - 9 * s, y - 24 * s, 7 * s, 24 * s, 3 * s, skin);
    rr(g, x + 2 * s, y - 24 * s, 7 * s, 24 * s, 3 * s, skin);
  }
  rr(g, x - 13 * s, y - 4 * s, 13 * s, 5 * s, 2 * s, '#1c1c22');
  rr(g, x + 0 * s, y - 4 * s, 13 * s, 5 * s, 2 * s, '#1c1c22');
  // 몸통 + 옷
  g.fillStyle = top;
  if (style === 'dress') { g.beginPath(); g.moveTo(x - 14 * s, y - 80 * s); g.lineTo(x + 14 * s, y - 80 * s); g.lineTo(x + 22 * s, y - 28 * s); g.lineTo(x - 22 * s, y - 28 * s); g.closePath(); g.fill(); }
  else if (style === 'coat') { g.beginPath(); g.moveTo(x - 15 * s, y - 80 * s); g.lineTo(x + 15 * s, y - 80 * s); g.lineTo(x + 19 * s, y - 20 * s); g.lineTo(x - 19 * s, y - 20 * s); g.closePath(); g.fill(); rr(g, x - 2 * s, y - 80 * s, 4 * s, 60 * s, 1, 'rgba(0,0,0,0.25)'); }
  else { rr(g, x - 15 * s, y - 80 * s, 30 * s, 42 * s, 7 * s, top); }
  if (style === 'stripe') { g.fillStyle = 'rgba(255,255,255,0.8)'; for (let i = 0; i < 5; i++) g.fillRect(x - 15 * s, y - 76 * s + i * 8 * s, 30 * s, 3 * s); }
  if (style === 'jacket') { g.fillStyle = 'rgba(255,255,255,0.9)'; g.beginPath(); g.moveTo(x - 4 * s, y - 80 * s); g.lineTo(x + 4 * s, y - 80 * s); g.lineTo(x, y - 62 * s); g.closePath(); g.fill(); }
  if (style === 'hoodie') { circ(g, x, y - 82 * s, 10 * s, top); }
  // 팔
  rr(g, x - 22 * s, y - 78 * s, 8 * s, 34 * s, 4 * s, style === 'tee' || style === 'dress' ? skin : top);
  rr(g, x + 14 * s, y - 78 * s, 8 * s, 34 * s, 4 * s, style === 'tee' || style === 'dress' ? skin : top);
  // 목 + 머리 + 머리카락
  rr(g, x - 3.5 * s, y - 88 * s, 7 * s, 10 * s, 2 * s, skin);
  circ(g, x, y - 98 * s, 11 * s, skin);
  g.fillStyle = hair; g.beginPath(); g.arc(x, y - 100 * s, 12 * s, Math.PI, 0); g.fill();
  if (long) { rr(g, x - 13 * s, y - 100 * s, 5 * s, 24 * s, 3 * s, hair); rr(g, x + 8 * s, y - 100 * s, 5 * s, 24 * s, 3 * s, hair); }
  if (r() < 0.3) { g.fillStyle = 'rgba(20,20,30,0.85)'; g.fillRect(x - 8 * s, y - 100 * s, 16 * s, 4 * s); } // 선글라스
}

function background(g, r, hue, mode) {
  const a = `hsl(${hue},75%,${mode ? 28 : 52}%)`, b = `hsl(${(hue + 40) % 360},80%,${mode ? 14 : 36}%)`;
  const gr = g.createLinearGradient(0, 0, CW, CH); gr.addColorStop(0, a); gr.addColorStop(1, b);
  g.fillStyle = gr; g.fillRect(0, 0, CW, CH);
  const k = Math.floor(r() * 3);
  g.fillStyle = 'rgba(255,255,255,0.10)';
  if (k === 0) for (let i = -2; i < 8; i++) { g.beginPath(); g.moveTo(i * 60, CH); g.lineTo(i * 60 + 24, CH); g.lineTo(i * 60 + 110, 0); g.lineTo(i * 60 + 86, 0); g.fill(); }
  else if (k === 1) for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(r() * CW, r() * CH, 20 + r() * 50, 0, 6.28); g.fill(); }
  else for (let i = 0; i < CW; i += 16) g.fillRect(i, 0, 2, CH);
}

function brandText(g, o, x, y, size, color = '#fff', align = 'left') {
  g.textAlign = align; g.fillStyle = color;
  const f = /[가-힣]/.test(o.brand) ? KFONT : FONT;
  g.font = `900 ${size}px ${f}`;
  let sz = size;
  while (g.measureText(o.brand).width > (o.maxW ?? 190) && sz > 12) { sz -= 2; g.font = `900 ${sz}px ${f}`; }
  g.fillText(o.brand, x, y);
  g.font = `800 ${Math.round(sz * 0.36)}px ${KFONT}`;
  g.fillStyle = o.sub ?? '#ffffffdd';
  g.fillText(o.tag, x, y + sz * 0.5);
}

// ---------- 업종별 그림 ----------
const ART = {
  fashion(g, o, r) {
    background(g, r, o.hue, 0);
    const n = r() < 0.55 ? 2 : 1;
    person(g, 232, 176, 1.25, r); if (n === 2) person(g, 286, 178, 1.1, r);
    if (r() < 0.5) person(g, 270, 176, 0.95, r);
    brandText(g, o, 14, 78, 40); rr(g, 14, 128, 92, 26, 6, '#ffe14a'); g.fillStyle = '#222'; g.font = `900 16px ${KFONT}`; g.textAlign = 'center'; g.fillText(o.sale, 60, 147);
  },
  drink(g, o, r) {
    background(g, r, o.hue, 0);
    circ(g, 80, 90, 64, 'rgba(255,255,255,0.18)');
    const col = `hsl(${o.hue},85%,45%)`;
    if (r() < 0.5) { rr(g, 52, 28, 56, 128, 10, '#f4f4f6'); rr(g, 52, 70, 56, 52, 0, col); g.fillStyle = '#fff'; g.font = `900 14px ${FONT}`; g.textAlign = 'center'; g.fillText(o.brand.slice(0, 5), 80, 102); rr(g, 56, 22, 48, 10, 4, '#c9ced4'); }
    else { rr(g, 62, 70, 36, 86, 8, col); rr(g, 70, 36, 20, 38, 6, '#e7eef5'); rr(g, 66, 26, 28, 12, 4, '#c9ced4'); rr(g, 66, 100, 28, 30, 3, '#fff'); }
    for (let i = 0; i < 12; i++) circ(g, 20 + r() * 130, 20 + r() * 140, 3 + r() * 6, 'rgba(255,255,255,0.55)');
    brandText(g, o, 150, 86, 36);
  },
  food(g, o, r) {
    background(g, r, o.hue, 0);
    const k = Math.floor(r() * 3);
    if (k === 0) { g.fillStyle = '#c98a3a'; g.beginPath(); g.ellipse(64, 72, 50, 28, 0, Math.PI, 0); g.fill(); rr(g, 14, 72, 100, 8, 3, '#4fb23a'); rr(g, 14, 80, 100, 8, 3, '#ffd23a'); rr(g, 14, 88, 100, 16, 6, '#5a2a14'); rr(g, 14, 104, 100, 18, 8, '#c98a3a'); }
    else if (k === 1) { g.fillStyle = '#ffcf5a'; g.beginPath(); g.moveTo(14, 40); g.lineTo(118, 40); g.lineTo(66, 142); g.closePath(); g.fill(); for (const [x, y] of [[48, 62], [76, 66], [60, 92]]) circ(g, x, y, 9, '#d6402c'); }
    else { g.fillStyle = '#fff4d8'; g.beginPath(); g.ellipse(64, 110, 52, 24, 0, 0, Math.PI); g.fill(); for (let i = 0; i < 6; i++) { g.strokeStyle = '#e6b94a'; g.lineWidth = 3; g.beginPath(); g.moveTo(30 + i * 14, 108); g.bezierCurveTo(30 + i * 14, 70, 40 + i * 14, 80, 36 + i * 14, 50); g.stroke(); } }
    brandText(g, o, 140, 86, 34);
  },
  tech(g, o, r) {
    background(g, r, o.hue, 1);
    const gr = g.createLinearGradient(30, 0, 120, 180); gr.addColorStop(0, `hsl(${o.hue},90%,60%)`); gr.addColorStop(1, `hsl(${(o.hue + 90) % 360},90%,55%)`);
    if (r() < 0.6) { rr(g, 34, 22, 70, 138, 14, gr); rr(g, 39, 30, 60, 122, 10, '#0a0d14'); rr(g, 42, 34, 54, 114, 8, gr); circ(g, 69, 90, 14, 'rgba(255,255,255,0.5)'); }
    else { rr(g, 14, 36, 112, 74, 6, gr); rr(g, 18, 40, 104, 66, 3, '#0a0d14'); rr(g, 4, 112, 132, 8, 4, '#cfd6de'); }
    brandText(g, o, 148, 86, 36);
  },
  car(g, o, r) {
    background(g, r, o.hue, 1);
    for (let i = 0; i < 6; i++) { g.fillStyle = `rgba(255,255,255,${0.5 - i * 0.07})`; g.fillRect(4 - i * 2, 112 + i * 8, 40 + i * 8, 3); }
    g.fillStyle = '#e8eef5'; g.beginPath(); g.moveTo(26, 128); g.quadraticCurveTo(44, 90, 90, 84); g.lineTo(146, 68); g.quadraticCurveTo(178, 68, 196, 84); g.lineTo(240, 94); g.quadraticCurveTo(270, 102, 270, 128); g.closePath(); g.fill();
    g.fillStyle = '#7fc2ee'; g.beginPath(); g.moveTo(96, 86); g.lineTo(148, 72); g.lineTo(190, 86); g.lineTo(170, 98); g.lineTo(104, 98); g.fill();
    for (const x of [78, 218]) { circ(g, x, 130, 19, '#12202c'); circ(g, x, 130, 8, '#9fb3c4'); }
    brandText(g, o, 14, 44, 34);
  },
  beauty(g, o, r) {
    background(g, r, o.hue, 0);
    rr(g, 28, 70, 44, 90, 10, `hsl(${o.hue},60%,25%)`); rr(g, 30, 46, 40, 28, 4, '#e0e0ea'); g.fillStyle = `hsl(${(o.hue + 330) % 360},90%,55%)`; g.beginPath(); g.moveTo(32, 46); g.lineTo(68, 46); g.lineTo(60, 12); g.lineTo(40, 12); g.fill();
    person(g, 258, 178, 1.3, r, { style: pick(r, ['dress', 'jacket']) });
    brandText(g, o, 84, 84, 34);
  },
  travel(g, o, r) {
    const gr = g.createLinearGradient(0, 0, 0, CH); gr.addColorStop(0, '#2d8fff'); gr.addColorStop(1, '#bfe6ff'); g.fillStyle = gr; g.fillRect(0, 0, CW, CH);
    g.fillStyle = 'rgba(255,255,255,0.9)'; for (const [x, y] of [[50, 40], [190, 28], [250, 120]]) { g.beginPath(); g.ellipse(x, y, 36, 11, 0, 0, 6.28); g.fill(); g.beginPath(); g.ellipse(x + 16, y - 7, 20, 10, 0, 0, 6.28); g.fill(); }
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(170, 120); g.lineTo(290, 104); g.lineTo(298, 112); g.lineTo(196, 134); g.fill();
    g.beginPath(); g.moveTo(244, 108); g.lineTo(216, 70); g.lineTo(232, 68); g.lineTo(266, 104); g.fill();
    rr(g, 16, 118, 88, 40, 6, '#ffb547'); rr(g, 40, 108, 40, 14, 4, '#c47a0c');
    brandText(g, o, 14, 64, 36, '#07407a');
  },
  game(g, o, r) {
    g.fillStyle = '#04081a'; g.fillRect(0, 0, CW, CH);
    g.strokeStyle = 'rgba(63,230,255,0.25)'; g.lineWidth = 1; for (let i = 0; i < CW; i += 14) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, CH); g.stroke(); } for (let j = 0; j < CH; j += 14) { g.beginPath(); g.moveTo(0, j); g.lineTo(CW, j); g.stroke(); }
    const inv = ['0011100', '0111110', '1101011', '1111111', '0101010', '1000001'];
    g.fillStyle = `hsl(${o.hue},90%,60%)`; inv.forEach((row, y) => [...row].forEach((c, x) => { if (c === '1') g.fillRect(200 + x * 12, 30 + y * 12, 10, 10); }));
    g.fillStyle = '#ff4fd8'; for (let i = 0; i < 4; i++) g.fillRect(206 + i * 20, 130, 6, 14);
    brandText(g, o, 14, 84, 38, `hsl(${o.hue},95%,65%)`);
  },
  music(g, o, r) {
    g.fillStyle = '#10041f'; g.fillRect(0, 0, CW, CH);
    const cols = ['rgba(255,79,216,0.5)', 'rgba(63,230,255,0.5)', 'rgba(255,181,71,0.45)'];
    cols.forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.moveTo(60 + i * 100, 0); g.lineTo(10 + i * 100, CH); g.lineTo(110 + i * 100, CH); g.closePath(); g.fill(); });
    person(g, 250, 176, 1.3, r, { style: pick(r, ['jacket', 'hoodie', 'stripe']) });
    g.fillStyle = '#05010a'; for (let i = 0; i < 12; i++) { g.beginPath(); g.arc(i * 30, 182, 16 + (i % 3) * 5, 0, 6.28); g.fill(); }
    brandText(g, o, 14, 78, 38);
  },
  sport(g, o, r) {
    g.fillStyle = '#101010'; g.fillRect(0, 0, CW, CH);
    g.fillStyle = `hsl(${o.hue},95%,52%)`; for (let i = -2; i < 8; i++) { g.beginPath(); g.moveTo(i * 56, CH); g.lineTo(i * 56 + 28, CH); g.lineTo(i * 56 + 118, 0); g.lineTo(i * 56 + 90, 0); g.fill(); }
    person(g, 252, 176, 1.3, r, { style: pick(r, ['stripe', 'tee', 'hoodie']) });
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(24, 150); g.lineTo(30, 110); g.quadraticCurveTo(60, 100, 82, 122); g.lineTo(130, 128); g.quadraticCurveTo(148, 134, 146, 152); g.closePath(); g.fill();
    brandText(g, o, 14, 64, 36);
  },
  finance(g, o, r) {
    background(g, r, o.hue, 1);
    const gr = g.createLinearGradient(20, 40, 140, 130); gr.addColorStop(0, '#ffd75a'); gr.addColorStop(1, '#c98a12'); rr(g, 22, 50, 130, 82, 10, gr); rr(g, 22, 70, 130, 14, 0, 'rgba(0,0,0,0.5)'); rr(g, 34, 100, 36, 22, 4, 'rgba(255,255,255,0.7)');
    for (let i = 0; i < 4; i++) { circ(g, 200 + i * 22, 140 - i * 16, 16, '#ffd75a'); circ(g, 200 + i * 22, 140 - i * 16, 10, '#c98a12'); }
    brandText(g, o, 14, 40, 34);
  },
  home(g, o, r) {
    background(g, r, o.hue, 0);
    rr(g, 18, 36, 120, 76, 6, '#1b2430'); rr(g, 22, 40, 112, 68, 3, `hsl(${o.hue},80%,60%)`); rr(g, 60, 112, 36, 8, 3, '#c9ced4');
    rr(g, 166, 30, 56, 120, 8, '#e8eef4'); rr(g, 172, 80, 44, 3, 0, '#9fb0c0');
    brandText(g, o, 14, 160, 30);
  },
};

// 광고 한 장. seed가 다르면 브랜드 · 업종 · 색 · 사람이 다르다
export function drawAd(g, seed) {
  const r = rngOf(seed * 2654435761);
  // 업종: 가중치(옷 광고 비중이 높다)
  let total = CATS.reduce((a, c) => a + c.w, 0), t = r() * total, cat = CATS[0];
  for (const c of CATS) { if ((t -= c.w) < 0) { cat = c; break; } }
  const brand = r() < 0.2 ? `${pick(r, HAN_A)}${pick(r, HAN_B)}` : `${pick(r, PRE)} ${pick(r, cat.suf)}`;
  const o = { brand, tag: pick(r, cat.tag), hue: Math.floor(r() * 360), sale: pick(r, ['SALE 30%', '1+1', 'NEW', 'BEST', '50% OFF']), cat: cat.id };
  g.save();
  g.beginPath(); g.rect(0, 0, CW, CH); g.clip();
  ART[cat.id](g, o, r);
  g.restore();
  return o;
}

// 광고 36장이 든 아틀라스 + 칸을 하나씩 새 광고로 바꾸는 갱신
export class AdAtlas {
  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = CW * AD_COLS; this.canvas.height = CH * AD_ROWS;
    this.g = this.canvas.getContext('2d');
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 4;
    this.texture.generateMipmaps = false; // 칸 경계에서 번지지 않게
    this.texture.minFilter = THREE.LinearFilter;
    this.seed = 1;
    this.next = 0;
    this.count = 0; // 지금까지 그린 광고 수
    for (let i = 0; i < AD_COUNT; i++) this.paint(i);
  }

  paint(i) {
    const g = this.g;
    g.save();
    g.translate((i % AD_COLS) * CW, Math.floor(i / AD_COLS) * CH);
    drawAd(g, this.seed++);
    g.restore();
    this.count++;
  }

  // 칸 하나를 새 광고로 다시 그린다(호출할 때마다 다음 칸)
  step() {
    this.paint(this.next);
    this.next = (this.next + 1) % AD_COUNT;
    this.texture.needsUpdate = true;
  }
}

// 세로 전광판: 위아래로 흐르는 글자 띠(흰 글씨 + 색은 재질 색으로). 텍스처를 세로로 반복해 offset만 움직인다
const TICKER_TEXTS = ['SALE 50%', 'NEON NIGHT', '조달청 2040', 'LIVE NOW', 'OPEN 24H', 'NEW ARRIVAL', 'PULSE COLA', 'AURORA EV', 'FREE WIFI', 'LUMINA'];
export function tickerTexture(i) {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 1024;
  const g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, 128, 1024);
  g.strokeStyle = '#fff'; g.lineWidth = 6; g.strokeRect(5, 0, 118, 1024);
  g.save();
  g.translate(64, 512); g.rotate(-Math.PI / 2);
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `900 70px ${FONT}`;
  g.fillText(TICKER_TEXTS[i % TICKER_TEXTS.length], 0, 0);
  g.restore();
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// 1층 상점가 정면 텍스처 4종(가로 16 m × 세로 8 m 한 장). 차양 · 간판 · 쇼윈도. 창과 간판은 밤에 빛난다(emissive)
const SHOP_NAMES = ['카페 모모', '치킨 24', '약국', '편의점', '미용실', '분식천국', '서점', '꽃집', '안경', '베이커리', '세탁소', '노래방', '피자 하우스', '네일', '떡집', '마트', '핸드폰', '와인바', 'PUB', 'BOOKS', 'COFFEE', 'SUSHI', 'NOODLE', 'FASHION', 'ZONE', 'GYM', 'TEA', 'BBQ', 'PHARM', 'TAILOR'];
export function shopTextures(variant) {
  const W = 512, H = 256;
  const r = rngOf(900 + variant * 77);
  const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; };
  const base = mk(), glow = mk();
  const g = base.getContext('2d'), e = glow.getContext('2d');
  g.fillStyle = '#7e8791'; g.fillRect(0, 0, W, H);
  e.fillStyle = '#000'; e.fillRect(0, 0, W, H);
  const bays = 4, bw = W / bays;
  for (let b = 0; b < bays; b++) {
    const x = b * bw, hue = Math.floor(r() * 360);
    // 윗층 창(2줄)
    for (let row = 0; row < 2; row++) for (let k = 0; k < 4; k++) {
      const wx = x + 10 + k * 30, wy = 12 + row * 36;
      g.fillStyle = '#2e4252'; g.fillRect(wx, wy, 24, 26);
      if (r() < 0.6) { e.fillStyle = r() < 0.7 ? 'rgba(255,214,150,0.9)' : 'rgba(150,230,255,0.9)'; e.fillRect(wx + 1, wy + 1, 22, 24); }
    }
    // 간판(밝은 글씨)
    const sy = 100, name = SHOP_NAMES[Math.floor(r() * SHOP_NAMES.length)];
    g.fillStyle = `hsl(${hue},70%,30%)`; g.fillRect(x + 6, sy, bw - 12, 26);
    e.fillStyle = `hsl(${hue},95%,60%)`; e.fillRect(x + 8, sy + 2, bw - 16, 22);
    g.fillStyle = '#fff'; g.font = `800 17px ${KFONT}`; g.textAlign = 'center'; g.fillText(name, x + bw / 2, sy + 19);
    e.fillStyle = '#fff'; e.font = `800 17px ${KFONT}`; e.textAlign = 'center'; e.fillText(name, x + bw / 2, sy + 19);
    // 차양
    g.fillStyle = `hsl(${(hue + 30) % 360},75%,50%)`; g.beginPath(); g.moveTo(x + 6, 132); g.lineTo(x + bw - 6, 132); g.lineTo(x + bw - 2, 160); g.lineTo(x + 2, 160); g.closePath(); g.fill();
    for (let s = 0; s < 6; s++) { g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(x + 6 + s * 20, 132, 10, 28); }
    // 쇼윈도 + 문
    g.fillStyle = '#243541'; g.fillRect(x + 8, 164, bw - 16, 84);
    const grd = e.createLinearGradient(0, 164, 0, 248); grd.addColorStop(0, 'rgba(255,236,190,0.95)'); grd.addColorStop(1, 'rgba(255,180,110,0.75)');
    e.fillStyle = grd; e.fillRect(x + 12, 168, bw - 62, 76);
    g.fillStyle = '#16212a'; g.fillRect(x + bw - 44, 168, 32, 80);
    e.fillStyle = 'rgba(255,200,140,0.6)'; e.fillRect(x + bw - 42, 172, 28, 72);
    // 진열 실루엣
    for (let k = 0; k < 3; k++) { g.fillStyle = 'rgba(20,24,30,0.6)'; g.fillRect(x + 20 + k * 26, 200 + (k % 2) * 8, 14, 44 - (k % 2) * 8); }
  }
  g.fillStyle = '#4b535c'; g.fillRect(0, 250, W, 6);
  const mkTex = (c, srgb) => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  return { map: mkTex(base, true), emissive: mkTex(glow, true) };
}
