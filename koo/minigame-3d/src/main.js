import { launch, loadProps } from './core.js';

const labelFont = new FontFace('GameLabel', 'url(./fonts/Galmuri11-Bold.woff2)', {weight:'700'});
await labelFont.load().then(font => document.fonts.add(font)).catch(() => {});
// 합치기 공·드럼통 이름표용: 고운돋움(OFL, 한글 완성형 2350자 + 영문·숫자만 담은 부분 글꼴)
const ballFont = new FontFace('NameLabel', 'url(./fonts/GowunDodum-Subset.woff2)', {weight:'400'});
await ballFont.load().then(font => document.fonts.add(font)).catch(() => {});
const gameModules = import.meta.glob('./games/*.js');
const GAMES = [
  { id: 'bidding', file: './games/g1_bidding.js', t: '입찰 심사', s: '낮은 금액 순서로 봉투를 배열하라', img: '01-bidding' },
  { id: 'documents', file: './games/g2_documents.js', t: '서류 확인 도장 찍기', s: '올바른 서류에만 승인 도장을', img: '02-documents' },
  { id: 'budget', file: './games/g3_budget.js', t: '사업비 가방 지키기', s: '안전장비를 모아 승인함으로', img: '03-budget' },
  { id: 'crane', file: './games/g4_crane.js', t: '드럼통 비축 크레인', s: '알맞은 위치에 드럼통 낙하', img: '04-crane' },
  { id: 'matching', file: './games/g5_matching.js', t: '서류와 현장 짝 맞추기', s: '서류에 맞는 현장을 찾아라', img: '05-matching' },
  { id: 'audit', file: './games/g6_audit.js', t: '거래망 순찰 감사', s: '문서를 모으고 감시를 피하라', img: '06-audit' },
  { id: 'merge', file: './games/g7_merge.js', t: '혁신제품 합치기', s: '같은 부품을 합쳐 진화시키자', img: '07-merge' },
  { id: 'delivery', file: './games/g8_delivery.js', t: '수송선 도시 비행', s: '빌딩 사이를 누벼 화물을 전달', img: '08-delivery' },
];
const cards = document.getElementById('cards');
GAMES.forEach((g, i) => {
  const best = localStorage.getItem('best-' + g.id);
  const el = document.createElement('div'); el.className = 'gc';
  el.innerHTML = `<img src="./img/concept/${g.img}.jpg" alt=""><div class="n">${i + 1}</div><div class="t"><b>${g.t}</b><span>${g.s}${best ? ' · 최고 ' + Number(best).toLocaleString() : ''}</span></div>`;
  el.onclick = async () => { const m = await gameModules[g.file](); launch(m.default); };
  cards.appendChild(el);
});
loadProps();
const q = new URLSearchParams(location.search).get('game');
if (q) { const g = GAMES.find((x) => x.id === q); if (g) gameModules[g.file]().then((m) => launch(m.default)); }
