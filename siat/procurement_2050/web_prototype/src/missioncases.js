// 업무 알림함 8건의 "예시"를 판마다 바꾼다(게임을 켤 때마다 기관 · 장소 · 품목 · 숫자가 달라진다).
//  - 게임 규칙은 그대로, 알림 카드 · 짧은 제목 · 업무 안내의 "이번 업무" 문장만 고른 사례로 채운다.
//  - 기관 · 지역 · 나라 · 업체 이름은 모두 가상이다.
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const LV = ['긴급', '보통', '예정'];

export const CASES = {
  purchase: [
    { from: '세종시', item: '스마트행정청사 공기질 관리 시스템', place: '세종 청사', unit: '센서 120세트' },
    { from: '바다빛시', item: '시청 별관 고효율 냉난방기', place: '바다빛시청 별관', unit: '냉난방기 80대' },
    { from: '산들군', item: '군청 앞 태양광 스마트 가로등', place: '산들군청 앞길', unit: '가로등 60개' },
    { from: '새솔교육청', item: '초등학교 전자칠판', place: '새솔 초등학교 12곳', unit: '전자칠판 150대' },
    { from: '은하시 소방본부', item: '산불 감시 드론', place: '은하시 소방서', unit: '드론 20대' },
  ],
  facility: [
    { from: '새솔초등학교', place: '체육관', cost: 120 },
    { from: '햇살중학교', place: '급식실 증축 건물', cost: 85 },
    { from: '바다빛시', place: '시립 도서관', cost: 140 },
    { from: '산들군', place: '종합 복지관', cost: 95 },
  ],
  support: [
    { from: '바다빛시', place: '청소년수련관', total: 250, limit: 220 },
    { from: '은하시', place: '문화예술회관', total: 310, limit: 270 },
    { from: '산들군', place: '공공 체육센터', total: 180, limit: 155 },
  ],
  stock: [
    { metal: '니켈', country: '해람국', ton: 1000 },
    { metal: '리튬', country: '북솔국', ton: 400 },
    { metal: '알루미늄', country: '서진국', ton: 2500 },
    { metal: '구리', country: '남루국', ton: 1800 },
    { metal: '요소', country: '동해국', ton: 600 },
  ],
  property: [
    { from: '산들군', place: '해오름리 부지', area: 8000, use: '소방서', price: 40 },
    { from: '바다빛시', place: '갯벌마을 부지', area: 6500, use: '보건소', price: 33 },
    { from: '은하시', place: '별빛동 공터', area: 12000, use: '공공 도서관', price: 58 },
  ],
  market: [
    { topic: '사무용품' }, { topic: '학교 급식 식자재' }, { topic: '소방 장비' }, { topic: '공공 와이파이 공사' },
  ],
  innovation: [
    { from: '신기술 기업 3곳', thing: '신기술 부품' },
    { from: '스타트업 4곳', thing: 'AI 센서 부품' },
    { from: '청년 창업 기업 3곳', thing: '친환경 소재' },
  ],
  vrcheck: [
    { vendor: 'B업체', item: '산불 대응 드론', n: 10 },
    { vendor: '한빛 물류센터', item: '방역 로봇', n: 4 },
    { vendor: '누리 설비', item: '이동식 발전기', n: 6 },
    { vendor: '가람 전기', item: '전기차 충전기', n: 12 },
  ],
};

// 판마다 사례를 하나씩 골라 알림 · 짧은 제목 · 업무 안내 문장을 다시 쓴다
export function rollCases({ ALERTS, ALERT_SHORT, MISSIONS }) {
  const c = Object.fromEntries(Object.entries(CASES).map(([k, v]) => [k, pick(v)]));
  const intro = (id) => MISSIONS.find((m) => m.id === id)?.intro;
  const set = (id, from, text, short) => {
    ALERTS[id] = { ...ALERTS[id], from, text, lv: Math.random() < 0.3 ? pick(LV) : ALERTS[id].lv };
    ALERT_SHORT[id] = short;
  };

  const p = c.purchase;
  set('purchase', p.from, `${p.item} 입찰에 업체 5곳이 참가했다. 최저가 순으로 확인하고 담합 업체를 가려 낙찰자를 정해야 한다.`, `${p.item} · 입찰 5곳 심사`);

  const f = c.facility;
  set('facility', f.from, `${f.place} 신축 종합심사 서류가 책상에 가득 쌓였다. 1번부터 순서대로 도장을 찍어 확인해야 한다. 위조 서류가 섞여 있다.`, `${f.place} 신축 · 서류 확인 도장`);
  if (intro('facility')) {
    intro('facility').task = `${f.from} ${f.place} 신축(추정가격 ${f.cost}억 원) 종합심사 결과를 서류와 맞춰 보고, 낙찰자를 결정해요.`;
    intro('facility').say = `이번엔 ${f.place} 공사를 맡을 업체를 뽑아요. AI가 점수를 매겨 줬지만, 서류를 직접 대조해 봐야 해요.`;
  }

  const s = c.support;
  set('support', s.from, `${s.place} 사업비가 한도를 넘었다. 삭감 가위가 날아다니는 복도를 지나 법정 시설을 지켜야 한다.`, `${s.place} 사업비 · 삭감 가위 피하기`);
  if (intro('support')) intro('support').task = `${s.from} ${s.place} 신축 설계(${s.total}억 원)를 총사업비 한도 ${s.limit}억 원에 맞춰 ${s.total - s.limit}억 원 줄여요. 법으로 정해진 안전 시설은 줄이면 안 돼요.`;

  const k = c.stock;
  set('stock', '공급망 상황판', `${k.metal} 수출 중단 경보. 제한 시간 안에 비축 창고에 원자재 드럼통을 쌓아야 한다.`, `${k.metal} 경보 · 드럼통 비축 크레인`);
  if (intro('stock')) intro('stock').task = `가상의 나라 ${k.country}에서 ${k.metal} 수출을 중단한다는 경보(확신도 70%)가 떴어요. 비축 ${k.metal} ${k.ton.toLocaleString()}톤을 어디에 먼저 나눌지 정해요. (나라 · 업체 이름은 모두 가상이에요)`;

  const r = c.property;
  set('property', r.from, `${r.place} 매입 전 현장 실사 요청이다. 서류와 현장 사진의 짝을 맞춰 숨은 문제를 찾아야 한다.`, `${r.place} · 서류와 현장 짝 맞추기`);
  if (intro('property')) intro('property').task = `${r.from} ${r.place} ${r.area.toLocaleString()}㎡를 미래 ${r.use} 신축용으로 살지 정해요. AI 위성사진 분석은 "평탄한 빈 땅, 문제 없음(확신도 91%)"이고, 소유자 희망가는 ${r.price}억 원이에요. (지역 이름은 모두 가상이에요)`;

  const m = c.market;
  set('market', '나라장터', `${m.topic} 거래에서 수상한 업체들이 거래망을 휘젓고 있다. 감사관이 서류를 순찰하며 확인해야 한다.`, `${m.topic} 거래 · 순찰 감사`);

  const n = c.innovation;
  set('innovation', n.from, `시범 사용을 기다리는 ${n.thing} 더미가 쌓여 있다. 시범 사용으로 합쳐 키워 "혁신제품"으로 만들어야 한다.`, `${n.thing} · 혁신제품 합치기`);

  const v = c.vrcheck;
  set('vrcheck', `${v.vendor} 납품 현장`, `${v.item} ${v.n}대를 납기 안에 현장까지 배송해야 한다. 도로 · 철길 · 강을 건너 안전하게 도착시켜야 한다.`, `${v.item} ${v.n}대 · 길 건너 배송`);
  if (intro('vrcheck')) intro('vrcheck').task = `${v.vendor}에서 ${v.item} ${v.n}대를 출고하려 해요. AI 집계는 "수량 이상 없음(확신도 94%)"이에요. 상자가 지나가기 전에 [통과]나 [반려]를 눌러요. (업체 이름은 가상이에요)`;

  return c;
}
