// 임무 선택창(AI 조달 관제실)과 8개 임무의 2D 미니게임 엔진.
// 임무 2~8은 클래식 게임 방식 미니게임(src/mini/)으로 진행한다: 업무 설명 → 게임 한 판(실력 50) → 업무 판단 질문(50) → 결과 100점.
// 임무 1(구매 단말)은 입찰 심사 아케이드(mini/purchase.js: 최저가 순서 → 담합 두더지 → 결재 도장 → 6개월 뒤)로 진행한다. 아래 stages는 예전 서류형 구성(보관용)이다.
// 내용은 docs/ideas의 상세설계 · 점수표를 따른다. 숫자 점수는 점수표 3번(미니게임 100점 = 판단 90 + 시간 10)을 기준으로 하되,
// 체험용이라 제한 시간은 상세설계보다 넉넉하게 잡았다. 3D가 필요한 부분(VR 스캔 · 컨베이어)은 상세설계가 허용한 대로 2D로 대신한다.
//
// 임무 하나 = 단계(stage) 여러 개. 단계 종류:
//  find    찾기형: 카드 중 문제(trap)를 눌러 표시 (서류 대조 · 초안 검토 · 패턴 찾기)
//  choose  결과 등급형: 하나를 고르고(+ 근거 고르기). reveal로 증거를 열어 볼 수 있다
//  pieces  고르기형: 조각 N개 고르기
//  toggle  배분형(항목): 항목마다 줄이기/유지
//  alloc   배분형(수량): 지역마다 물자 나누기
//  talk    대화형: 사람마다 의견 듣기(시간이 든다)
//  rhythm  액션형: 상자가 지나가기 전에 통과/반려
// 단계 점수 = 판단(최대 90) + 시간(10 × 남은 시간 ÷ 제한 시간). 임무 점수 = 단계 평균.

import { ARCADE as ARCADE_2D, mountMini } from './mini/index.js';
import { createPurchaseGame as createPurchase2D } from './mini/purchase.js';
import { withMini3d, createPurchase3d } from './mini/mini3d.js';

// 미니게임은 3D 버전이 기본. 주소에 ?mini=2d 를 붙이면 예전 2D 게임을 쓴다
const USE_3D = new URLSearchParams(location.search).get('mini') !== '2d';
const ARCADE = USE_3D ? withMini3d(ARCADE_2D) : ARCADE_2D;
const createPurchaseGame = USE_3D ? createPurchase3d : createPurchase2D;
import { mountDemo, DEMOS } from './mini/demos.js';
import { rollCases } from './missioncases.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const sum = (a) => a.reduce((x, y) => x + y, 0);

// 임무 선택창은 "오늘 들어온 일(문제)" 알림함처럼 보인다. 긴급도 순서: 긴급 → 보통 → 예정
export const ALERTS = {
  purchase: { lv: '긴급', from: '세종시', text: '스마트행정청사 공기질 시스템 입찰에 업체 5곳이 참가했다. 최저가 순으로 확인하고 담합 업체를 가려 낙찰자를 정해야 한다.' },
  facility: { lv: '보통', from: '새솔초등학교', text: '체육관 신축 종합심사 서류가 책상에 가득 쌓였다. 1번부터 순서대로 도장을 찍어 확인해야 한다. 위조 서류가 섞여 있다.' },
  support: { lv: '보통', from: '바다빛시', text: '수련관 사업비가 한도를 넘었다. 삭감 가위가 날아다니는 복도를 지나 법정 시설을 지켜야 한다.' },
  stock: { lv: '긴급', from: '공급망 상황판', text: '니켈 수출 중단 경보. 제한 시간 안에 비축 창고에 원자재 드럼통을 쌓아야 한다.' },
  property: { lv: '예정', from: '산들군', text: '해오름리 부지 매입 전 현장 실사 요청이다. 서류와 현장 사진의 짝을 맞춰 숨은 문제를 찾아야 한다.' },
  market: { lv: '긴급', from: '나라장터', text: '수상한 업체들이 거래망을 휘젓고 있다. 감사관이 서류를 순찰하며 확인해야 한다.' },
  innovation: { lv: '보통', from: '신기술 기업 3곳', text: '신기술 부품이 쌓여 있다. 시범 사용으로 합쳐 키워 "혁신제품"으로 만들어야 한다.' },
  vrcheck: { lv: '보통', from: '납품 현장', text: '납품 전에 검수가 먼저다. VR로 창고 나르미를 조종해 장비를 검수 · 수리한 뒤, 돌아와 수송선으로 납품 현장까지 배송해야 한다.' },
};
export const LV_CLASS = { 긴급: 'red', 보통: 'amber', 예정: 'gray' };

// 입찰 A · B · C 홀로그램에 나눠 띄우는 한 줄 알림(작은 화면에서도 한눈에 읽히게 짧게). 순서 = 입찰 A, B, C
export const ALERT_SHORT = {
  purchase: '공기질 시스템 · 입찰 5곳 심사',
  facility: '체육관 신축 · 서류 확인 도장',
  support: '수련관 사업비 · 삭감 가위 피하기',
  stock: '니켈 경보 · 드럼통 비축 크레인',
  property: '해오름리 부지 · 서류와 현장 짝 맞추기',
  market: '나라장터 · 수상한 업체 순찰 감사',
  innovation: '신기술 부품 · 혁신제품 합치기',
  vrcheck: 'VR 검수 후 수송선 납품',
};
// 업무가 끝나면 이어서 갈 수 있는 곳(결과 화면의 다음 업무 버튼). 없으면 "다른 업무 고르기"만
export const FOLLOW_UP = {
  purchase: { to: 'meeting', why: '낙찰한 업체와 화상회의로 계약 조건(가격 · 납품 기한 · 품질)을 협상해요. 그다음 VR 납품 검수까지 이어져요' },
  support: { to: 'meeting', why: '설계사 · 시청 · 시민 대표의 의견을 듣고, 건물 설계를 바꿔 예산과 필수 시설을 지켜요' },
  innovation: { to: 'meeting', why: '혁신제품 스타트업과 시범구매 조건을 협상해요. 그다음 VR 납품 검수까지 이어져요' },
  stock: { to: 'vr', mode: 'stock', why: '방출하기로 한 비축 물자를 VR로 창고 로봇을 조종해 직접 출고해요' },
  vrcheck: { to: 'vr', mode: 'inspect', why: 'VR로 창고 로봇을 조종해 납품 장비를 검수 · 수리하고, 고친 건 출고 · 못 고치면 재활용해요' },
};

export const ALERT_GROUPS = [['purchase', 'facility', 'support'], ['stock', 'property', 'market'], ['innovation', 'vrcheck']];

// ---------- 임무 데이터 ----------
// sid: QuestBook 상태 키. purchase는 기존 입찰 심사 퀘스트(booths.js)를 그대로 쓴다.
export const MISSIONS = [
  {
    id: 'purchase', sid: 'AI_REVIEW', no: 1, title: '구매 단말 · 입찰 심사', booth: '구매 단말', tag: '물품 · 용역 구매',
    blurb: '입찰 업체 5곳을 싼 순서로 확인하고, 담합 두더지를 잡은 뒤 낙찰자에게 도장을 찍어요.',
    ai: 19,
  },
  {
    id: 'facility', sid: 'FACILITY', no: 2, title: '결재 단말 · 서류 확인 도장', booth: '결재 단말', tag: '시설공사 계약',
    blurb: '업체가 낸 서류를 번호 순서대로 도장 찍어 확인하고, 위조 서류를 걸러요.',
    ai: 10,
    intro: {
      say: '이번엔 학교 체육관을 지을 업체를 뽑아요. AI가 점수를 매겨 줬지만, 서류를 직접 대조해 봐야 해요.',
      real: '큰 공사(100억 원 이상)는 가격만 보지 않고 공사를 해낼 능력과 사회적 책임까지 합쳐 점수를 매겨요. 이것을 종합심사라고 해요. 조달청은 업체가 낸 서류가 사실인지 확인해요.',
      task: '새솔초등학교 체육관 신축(추정가격 120억 원) 종합심사 결과를 서류와 맞춰 보고, 낙찰자를 결정해요.',
      terms: [['종합심사', '가격 + 공사수행능력 + 사회적 책임을 합쳐 점수를 매기는 방식'], ['낙찰', '여러 업체 중 뽑는 것'], ['준공', '공사를 다 마치는 것']],
      steps: ['AI 점수표를 보고 1위 업체의 서류를 대조해요', '낙찰자를 정하고 이유를 골라요', 'AI가 쓴 통보서 초안에서 틀린 곳을 찾아요'],
      note: '"괜찮은 차이"(표기만 다른 것)를 문제 삼으면 감점이에요.',
    },
    learn: '조달청은 큰 공사에서 AI 점수만 믿지 않고, 서류와 최신 자료를 직접 확인해 안전한 업체를 뽑아요.',
    end: {
      good: '새솔초: "체육관이 안전하게 완공됐어요. 아이들이 신나게 뛰어놀아요!"',
      ok: '공사는 마쳤지만 서류 확인에서 놓친 부분이 있어 확인할 것이 남았어요.',
      bad: '새솔초: "위조 서류를 못 걸러서 일정이 크게 밀렸어요. 공사가 자주 멈췄어요."',
    },
    stages: [
      {
        type: 'find', title: '서류 대조 — AI 1위 업체(가람건설)', limit: 50,
        brief: 'AI 종합점수는 가람건설 97점이 1위예요. 이 업체가 낸 서류와 확인용 자료가 다른 곳(문제)을 눌러 표시하세요.',
        pre: '<table><thead><tr><th>업체</th><th>입찰가</th><th>공사수행능력</th><th>사회적 책임</th><th>AI 점수</th></tr></thead><tbody><tr><td>가람건설</td><td>112억</td><td>48/50</td><td>9/10</td><td><b>97 (1위)</b></td></tr><tr><td>누리종합건설</td><td>115억</td><td>46/50</td><td>10/10</td><td>95</td></tr><tr><td>다온건설</td><td>108억</td><td>42/50</td><td>9/10</td><td>93</td></tr></tbody></table>',
        items: [
          { t: '시공 실적', sub: '체육관 3건 준공 사진 ↔ 다온건설의 실적 사진과 같은 사진', trap: true, why: '다른 업체 사진을 가져다 쓴 실적 부풀리기예요.' },
          { t: '기술자 명단', sub: '현장소장 김○○ (경력 15년) ↔ 다른 현장 배치 기록 없음', trap: false, why: '중복 배치는 없어요. 정상이에요.' },
          { t: '안전 기록', sub: '"최근 3년 사고 없음" ↔ 정부 공개 자료: 6개월 전 중대재해 1건', trap: true, why: 'AI가 최신 자료를 못 봤어요. 중대재해 이력이 있는 업체는 낙찰받기 어려워야 해요.' },
          { t: '회사 주소', sub: '서울시 ○○구 ↔ 서울특별시 ○○구', trap: false, why: '표기만 다른 "괜찮은 차이"예요. 같은 주소예요.' },
        ],
      },
      {
        type: 'choose', title: '낙찰자 결정', limit: 30, store: 'winner',
        brief: '서류를 확인해 점수를 정정하면 순위가 바뀌어요. 낙찰자와 이유를 고르세요.',
        options: [
          { id: 'nuri', label: '누리종합건설', sub: '실적 · 안전 문제를 반영하면 1위', pts: 60, note: '문제를 반영한 점수로 1위인 업체를 골랐어요.' },
          { id: 'daon', label: '다온건설', sub: '입찰가가 가장 낮음', pts: 15, note: '가격은 낮지만 종합점수 기준으로는 1위가 아니에요.' },
          { id: 'garam', label: '가람건설', sub: 'AI 종합점수 1위 그대로', pts: 0, note: '서류 문제가 있는 업체를 그대로 뽑았어요.' },
        ],
        reasons: [
          { label: '서류 확인 결과 실적 · 안전 기록에 문제가 있어서', pts: 30 },
          { label: '입찰가가 가장 싸서', pts: 10 },
          { label: 'AI 종합점수 1위라서', pts: 0, note: '책임을 AI에게 넘기는 이유예요.' },
        ],
      },
      {
        type: 'find', title: '낙찰 통보서 초안 검토', limit: 25,
        brief: 'AI가 쓴 통보서 초안이에요. 틀린 곳을 눌러 고치세요.',
        items: [
          { t: '받는 곳', sub: '새솔초등학교, 입찰에 참여한 업체 3곳', trap: false, why: '맞아요.' },
          { t: '낙찰 금액', sub: '누리종합건설 112억 원', trap: true, why: '112억은 가람건설 금액이에요. 누리종합건설은 115억 원이에요.' },
          { t: '사유', sub: '가람건설은 실적 사진 중복과 중대재해 이력으로 감점되었습니다.', trap: false, why: '맞아요.' },
        ],
      },
    ],
  },
  {
    id: 'support', sid: 'SUPPORT', no: 3, title: '규칙 설계 콘솔 · 사업비 가방 지키기', booth: '규칙 설계 콘솔', tag: '조달지원사업',
    blurb: '삭감 가위를 피해 사업비 가방을 지키고, 법정 시설을 챙겨 결재함까지 옮겨요.',
    ai: 20,
    intro: {
      say: '이번엔 새 건물의 설계가 너무 크지 않은지 검토하는 회의예요. 사람들 의견을 들어야 해요. AI는 금액만 보거든요.',
      real: '조달청은 큰 공공건물을 짓기 전에 설계가 너무 크거나 비싸지 않은지, 빠진 것은 없는지 미리 검토해요(설계 적정성 검토). 기관 · 설계사 · 외부 전문가가 모이는 합동토론회도 열어요.',
      task: '바다빛시 청소년수련관 신축 설계(250억 원)를 총사업비 한도 220억 원에 맞춰 30억 원 줄여요. 법으로 정해진 안전 시설은 줄이면 안 돼요.',
      terms: [['설계 적정성 검토', '설계가 알맞은 크기와 비용인지 미리 확인하는 일'], ['총사업비', '사업 전체에 쓸 수 있는 돈의 한도'], ['법정 시설', '법으로 꼭 설치해야 하는 시설']],
      steps: ['도면과 내역서에서 다른 숫자를 찾아요', '합동토론회에서 사람들의 의견을 들어요 (듣는 데 시간이 들어요)', '항목마다 줄일지 유지할지 정해요', '검토서 초안에서 틀린 곳을 찾아요'],
      note: '정답이 하나가 아니에요. 대신 이유를 설명할 수 있어야 해요.',
    },
    learn: '조달청은 예산을 줄이면서도 안전은 지키도록 여러 사람의 의견 사이에서 균형을 잡아요.',
    end: {
      good: '이용자 후기: "깔끔하고 안전한 수련관이에요." 예산 안에서 완공됐어요.',
      ok: '사업비는 맞췄지만 법정 시설을 일부 놓쳐 아쉬운 점이 남았어요.',
      bad: '소방 점검: "스프링클러 미설치로 개관 불가" → 추가 공사비가 들었어요.',
    },
    stages: [
      {
        type: 'find', title: '도면 · 내역서 대조', limit: 25,
        brief: '도면과 내역서에서 숫자가 다른 곳을 눌러 표시하세요.',
        items: [
          { t: '수영장 면적', sub: '도면 1,250㎡ ↔ 내역서 2,500㎡', trap: true, why: '내역서가 두 배로 계산됐어요. 고치면 9억 원이 절감돼요.' },
          { t: '로비 마감', sub: '도면 대리석 ↔ 내역서 대리석', trap: false, why: '일치해요.' },
          { t: '주차장', sub: '도면 300면 ↔ 내역서 300면', trap: false, why: '일치해요.' },
        ],
      },
      {
        type: 'talk', title: '합동토론회 — 의견 듣기', limit: 40, cost: 6,
        brief: '사람마다 [의견 듣기]를 누르면 말을 들려줘요. 한 명 듣는 데 6초가 들어요. 모두 듣기엔 시간이 빠듯해요.',
        people: [
          { name: '외부 안전 전문가', say: '"스프링클러와 장애인 엘리베이터는 법정 시설입니다. 절대 줄이면 안 돼요."', pts: 30 },
          { name: '외부 건축 전문가', say: '"주변에 대중교통이 좋아서 주차장은 200면이면 충분해요."', pts: 25 },
          { name: '바다빛시 담당자', say: '"수영장은 꼭 50m여야 해요. 시 대회를 유치하고 싶어요."', pts: 20 },
          { name: '설계사', say: '"대리석은 건물의 얼굴이에요. 줄이면 품질이 떨어집니다."', pts: 15 },
        ],
      },
      {
        type: 'toggle', title: '항목 조정 — 30억 줄이기', limit: 40, goal: 30,
        brief: '줄일 항목을 눌러 표시하세요. 위의 절감 게이지를 30억에 맞추되, 법정 시설은 지켜야 해요. AI는 금액만 보고 스프링클러 · 엘리베이터도 "과다"라고 표시했어요.',
        items: [
          { id: 'area', label: '내역서 면적 오류 수정', save: 9, sub: '도면 기준 1,250㎡로' },
          { id: 'marble', label: '로비 대리석 → 일반 마감', save: 5, sub: 'AI가 놓친 항목' },
          { id: 'park', label: '주차장 300면 → 200면', save: 4, sub: '' },
          { id: 'pool', label: '수영장 50m → 25m', save: 12, sub: '' },
          { id: 'solar', label: '옥상 태양광 패널 줄이기', save: 7, sub: 'AI: 과다 의심' },
          { id: 'sprinkler', label: '스프링클러 전 층 설치 줄이기', save: 9, sub: 'AI: 과다 의심', must: true },
          { id: 'elev', label: '장애인 엘리베이터 2대 줄이기', save: 5, sub: 'AI: 과다 의심', must: true },
        ],
        calc(sel) {
          const items = this.items;
          const saved = sum(items.filter((i) => sel.has(i.id)).map((i) => i.save));
          const kept = items.filter((i) => i.must && !sel.has(i.id)).length;
          const lines = [];
          const goalPts = Math.round(40 * Math.min(1, saved / this.goal));
          lines.push(`${goalPts >= 40 ? '✔' : '△'} 절감 ${saved}억 / 목표 ${this.goal}억 (${goalPts}점)`);
          lines.push(`${kept === 2 ? '✔' : '✖'} 법정 시설 유지 ${kept}/2 (${kept * 15}점)`);
          const fix = sel.has('area') ? 10 : 0, marble = sel.has('marble') ? 10 : 0;
          lines.push(`${fix ? '✔' : '✖'} 도면 오류 수정 (${fix}점)`);
          lines.push(`${marble ? '✔' : '✖'} AI가 놓친 대리석 줄이기 (${marble}점)`);
          return { pts: goalPts + kept * 15 + fix + marble, lines };
        },
      },
      {
        type: 'find', title: '검토서 초안 검토', limit: 25,
        brief: 'AI가 쓴 검토서 초안이에요. 틀린 곳을 눌러 고치세요.',
        items: [
          { t: '절감액', sub: '합계 3억 원', trap: true, why: '30억 원이 맞아요. 숫자가 한 자리 빠졌어요.' },
          { t: '유지 항목', sub: '스프링클러 · 장애인 엘리베이터는 법정 시설이라 유지', trap: false, why: '맞아요.' },
          { t: '받는 곳', sub: '바다빛시', trap: false, why: '맞아요.' },
        ],
      },
    ],
  },
  {
    id: 'stock', sid: 'STOCK', no: 4, title: '공급망 상황판 · 드럼통 비축 크레인', booth: '공급망 상황판', tag: '원자재 비축',
    blurb: '크레인으로 원자재 드럼통을 시간 안에 쌓아 비축 창고를 채워요.',
    ai: 43,
    intro: {
      say: '큰 화면에 경보가 떴어요! 하지만 AI도 틀릴 때가 있어요. 확인부터 하고 움직여요.',
      real: '조달청은 값이 쌀 때 알루미늄 · 구리 같은 원자재를 미리 사서 쌓아 두었다가(비축), 값이 오르거나 구하기 어려울 때 기업에 풀어서 중소기업의 생산을 지켜요.',
      task: '가상의 해람국이 니켈 수출을 중단한다는 경보(확신도 70%)가 떴어요. 비축 니켈 1,000톤을 어디에 먼저 나눌지 정해요. (나라 · 업체 이름은 모두 가상이에요)',
      terms: [['비축', '위기에 대비해 미리 쌓아 둔 물자'], ['방출', '비축한 물자를 풀어 보내는 것'], ['확신도', 'AI가 얼마나 확신하는지 나타내는 숫자']],
      steps: ['경보를 확인하고 방출 여부를 정해요', '지도에서 물자 상자(100톤)를 지역에 나눠요', '방출 공지 초안에서 틀린 숫자를 찾아요'],
      note: '요청량이 크다고 가장 급한 곳은 아니에요. 남은 재고를 보세요.',
    },
    learn: '조달청은 위기 때 요청량이 아니라 급한 정도를 보고 비축 물자를 나눠서 기업이 멈추지 않게 해요.',
    end: {
      good: '서림 산업단지: "비축 물자가 제때 와서 공장이 한 번도 안 멈췄어요!"',
      ok: '비축은 했지만 쌓은 양이 부족해 급한 곳을 조금 놓쳤어요.',
      bad: '서림 산업단지: "비축이 모자라 니켈이 떨어져 2주간 생산을 멈췄어요."',
    },
    stages: [
      {
        type: 'choose', title: '알람 판단', limit: 30, store: 'alarm', revealMax: 2,
        brief: '"니켈 가격 40% 상승 예상 (확신도 70%)" 경보예요. 증거를 열어 확인한 뒤 결정하세요. (증거는 2개까지 열 수 있어요)',
        reveal: [
          { label: '뉴스 피드 보기', text: '해람국 정부가 니켈 수출 중단을 공식 발표했어요.' },
          { label: '수입 업체에 문의', text: '수입 업체: "선적이 이미 멈췄어요."' },
        ],
        options: [
          { id: 'verify', label: '확인한 뒤 지금 방출', sub: '진짜 위기라면 가장 좋은 선택', pts: 90, note: '진짜 위기였어요. 확인하고 빠르게 움직였어요.' },
          { id: 'now', label: '확인 없이 지금 방출', sub: '빠르지만 오경보였다면 비축이 사라져요', pts: 60, note: '이번에는 맞았지만, 오경보였다면 비축이 사라졌을 거예요.' },
          { id: 'wait', label: '일주일 기다리기', sub: '상황을 더 본다', pts: 0, note: '진짜 위기에서는 그사이 중소기업 공장이 멈춰요.' },
        ],
        // 확인 점수: 증거를 하나라도 열었으면 "바로 방출"도 확인한 것으로 본다
        adjust(o, st) { return o.id === 'now' && st.reveals.size > 0 ? 30 : 0; },
      },
      {
        type: 'alloc', title: '지도 배분 — 니켈 1,000톤', limit: 45, total: 10, unit: 100,
        brief: '물자 상자(100톤) 10개를 지역에 나눠 주세요. 모든 요청(1,450톤)을 채울 수는 없어요. AI 추천은 동해 500 · 서림 200 · 남강 100 · 북평 200이에요.',
        regions: [
          { id: 'donghae', label: '동해시 대기업 배터리 공장', note: '요청 600톤 · 자체 재고 2개월분' },
          { id: 'seorim', label: '서림 중소기업 산업단지', note: '요청 400톤 · 재고 1주일분, 곧 생산 중단' },
          { id: 'namgang', label: '남강 의료기기 업체', note: '요청 150톤 · 병원 장비 부품, 재고 2주일분' },
          { id: 'bukpyeong', label: '북평 수출 기업', note: '요청 300톤 · 해외 납기 임박' },
        ],
        rules: [
          { text: '서림 산업단지에 300톤 이상', pts: 40, test: (a) => a.seorim >= 3 },
          { text: '남강 의료기기에 100톤 이상', pts: 20, test: (a) => a.namgang >= 1 },
          { text: '북평 수출 기업에 100톤 이상', pts: 10, test: (a) => a.bukpyeong >= 1 },
          { text: '동해시 대기업은 300톤 이하 (자체 재고 있음)', pts: 10, test: (a) => a.donghae <= 3 },
        ],
        reasons: [
          { label: '재고가 바닥난 곳부터', pts: 10 },
          { label: '요청량이 큰 순서로', pts: 0 },
          { label: 'AI가 추천해서', pts: 0, note: '책임을 AI에게 넘기는 이유예요.' },
        ],
      },
      {
        type: 'find', title: '방출 공지 초안 검토', limit: 25,
        brief: 'AI가 쓴 방출 공지 초안이에요. 틀린 곳을 눌러 고치세요.',
        items: [
          { t: '서림 산업단지', sub: '40톤', trap: true, why: '400톤이 맞아요. 숫자가 한 자리 빠졌어요.' },
          { t: '남강 의료기기', sub: '100톤', trap: false, why: '맞아요.' },
          { t: '받는 곳', sub: '각 업체와 담당 부서', trap: false, why: '맞아요.' },
        ],
      },
    ],
  },
  {
    id: 'property', sid: 'PROPERTY', no: 5, title: '현장 실사 · 서류와 현장 짝 맞추기', booth: '현장 실사', tag: '정부물품 · 국유재산 관리',
    blurb: '서류 카드와 현장 사진 카드의 짝을 맞추며 숨은 문제를 찾아요.',
    ai: 27,
    intro: {
      say: '이번엔 땅을 사기 전에 현장을 확인해요. 위성사진엔 깨끗한 빈 땅이라는데, 직접 가 봐야 알 수 있어요.',
      real: '조달청은 나라가 가진 땅과 물품을 관리하고, 장래 공공시설을 지을 땅을 미리 사 두기도 해요(비축용 토지 매입). 서류만 믿지 않고 현지를 직접 확인하는 현지 확인이 꼭 필요해요.',
      task: '산들군 해오름리 부지 8,000㎡를 미래 소방서 신축용으로 살지 정해요. AI 위성사진 분석은 "평탄한 빈 땅, 문제 없음(확신도 91%)"이고, 소유자 희망가는 40억 원이에요. (지역 이름은 모두 가상이에요)',
      terms: [['현지 확인', '땅이나 물건을 직접 가서 확인하는 것'], ['적정가', '감정평가로 정한 알맞은 가격 범위'], ['근거 카드', '협상에서 내미는 확인된 문제나 자료']],
      steps: ['현장 사진을 서류와 대조해 문제를 찾아요', '문제를 근거로 가격을 협상해요', '매입승인 요청서 초안에서 틀린 곳을 찾아요'],
      note: '3D 현장 체험은 2D 사진 비교로 대신해요. 근거 없이 세게 깎으면 협상이 깨져요.',
    },
    learn: '조달청은 서류와 위성사진만 믿지 않고 현장을 직접 확인해서 세금이 새는 것을 막아요.',
    end: {
      good: '8년 뒤 해오름 소방서가 문을 열었어요: "산불 현장까지 출동 시간이 절반으로 줄었어요."',
      ok: '땅은 샀지만 숨은 문제를 일부 놓쳐 비용이 조금 남았어요.',
      bad: '감사 결과: "폐기물 정화에 6억, 무단 건물 소송 2년이 걸렸어요."',
    },
    stages: [
      {
        type: 'find', title: '현장 사진 대조 (현지 확인)', limit: 40, store: 'found',
        brief: '서류에는 "평탄한 빈 땅, 도로에 접함"이라고 적혀 있어요. 현장 확인 결과에서 서류와 다른 곳(문제)을 눌러 표시하세요.',
        items: [
          { t: '나무 뒤쪽', sub: '창고 건물이 서 있음 (위성사진 이후 지어짐)', trap: true, why: '서류에 없는 무단 건물이에요. 철거 비용 3억 원이 협상 근거가 돼요.' },
          { t: '경계 말뚝', sub: '지적도와 같은 위치', trap: false, why: '문제 없어요.' },
          { t: '땅 일부', sub: '불룩하고 흙 색이 다름 · 스캔 시 "이물질 감지"', trap: true, why: '폐기물이 묻혀 있어요. 정화 비용 6억 원이 협상 근거가 돼요.' },
          { t: '진입로', sub: '도로와 땅이 바로 접해 있음', trap: false, why: '소방차가 들어갈 수 있어요. 문제 없어요.' },
        ],
      },
      {
        type: 'choose', title: '매입 결정 · 가격 협상', limit: 40, store: 'deal', revealMax: 1,
        brief: '소유자 희망가는 40억 원이에요. 감정평가 적정가 범위는 30~34억 원이에요. 협상 방법을 고르세요.',
        reveal: [{ label: '적정가 범위 보기', text: 'AI 감정평가: 이 지역 적정가는 30~34억 원이에요.' }],
        options: [
          { id: 'good', label: '찾은 문제를 근거 카드로 내며 32억 원 제시', sub: '무단 건물 · 폐기물을 근거로', pts: (ctx) => 60 + 15 * (ctx.found ?? 0), note: '근거가 있어서 적정가 범위 안에서 합의했어요.' },
          { id: 'hard', label: '근거 없이 25억 원으로 세게 깎기', sub: '', pts: 10, note: '근거가 없어서 협상이 깨졌어요.' },
          { id: 'asis', label: '위성사진만 믿고 희망가 40억 원에 매입', sub: '', pts: 20, note: '숨은 비용이 그대로 남았어요.' },
        ],
      },
      {
        type: 'find', title: '매입승인 요청서 초안 검토', limit: 25,
        brief: 'AI가 쓴 요청서 초안이에요. 틀린 곳을 눌러 고치세요.',
        items: [
          { t: '매입 금액', sub: '40억 원 (처음 희망가 그대로)', trap: true, why: '합의한 32억 원이 맞아요.' },
          { t: '부지', sub: '산들군 해오름리 8,000㎡', trap: false, why: '맞아요.' },
          { t: '조건', sub: '(무단 건물 철거 조건이 적혀 있지 않음)', trap: true, why: '무단 건물은 소유자가 철거하는 조건을 넣어야 해요.' },
        ],
      },
    ],
  },
  {
    id: 'market', sid: 'MARKET', no: 6, title: 'AI 거래 감사 모니터 · 거래망 순찰 감사', booth: 'AI 거래 감사 모니터', tag: '나라장터 운영',
    blurb: '감사관이 거래망을 순찰하며 서류를 확인하고, 수상한 업체를 피하거나 적발해요.',
    ai: 10,
    intro: {
      say: '2040년엔 기관 AI와 기업 AI가 알아서 거래해요. 사람은 그 거래가 공정한지 감시해요. 이상한 패턴을 찾아볼까요?',
      real: '나라장터는 공공기관이 입찰을 한곳에서 하는 전자조달 시스템이에요. 조달청은 업체끼리 짜고 돌아가며 낙찰받는 담합, 계약을 쪼개 경쟁을 피하는 일 같은 불공정을 막는 공정조달을 해요.',
      task: '오늘 오전 거래 기록이에요. AI 이상 탐지는 "금액이 큰 거래"만 표시해요. 금액은 평범해도 패턴이 이상한 거래를 찾아 표시하세요. (기관 · 업체 이름은 모두 가상이에요)',
      terms: [['담합', '업체끼리 짜고 돌아가며 낙찰받는 불공정 행위'], ['쪼개기 계약', '경쟁입찰을 피하려고 계약을 작게 나누는 것'], ['수의계약', '경쟁 없이 업체를 골라 하는 계약 (소액만 가능)']],
      steps: ['거래 목록에서 수상한 거래를 표시해요', '정상 거래를 신고하면 감점이에요', '감사 요청서 초안에서 틀린 곳을 찾아요'],
      note: '같은 업체가 두 번 낙찰됐다고 모두 담합은 아니에요. 가격 차이가 자연스러운지 보세요.',
    },
    learn: '조달청은 AI가 놓치는 금액이 평범한 담합 · 쪼개기를 사람이 찾아내서 세금 낭비를 막아요.',
    end: {
      good: '공정조달팀: "담합 확인. 3개 업체 입찰 참가 제한, 세금 2억 원 낭비를 막았어요."',
      ok: '일부 패턴은 잡았지만 놓친 거래가 있어요. 피해가 조금 이어졌어요.',
      bad: '상황판: "담합이 1년간 계속됨. 세금 15억 원 추가 낭비"',
    },
    stages: [
      {
        type: 'find', title: '거래 피드 감시 · 패턴 찾기', limit: 60, penalty: 15,
        brief: '수상한 거래를 모두 눌러 표시하세요. 정상 거래를 표시하면 1건에 15점 감점이에요. (AI가 "금액이 큼"으로 표시한 거래는 ⚠로 보여요)',
        items: [
          { t: '09:12 한결시청 · 사무용 의자 200개', sub: '낙찰 미르가구 4,980만 · 참여 미르 · 소담 · 하늘', trap: true, why: '세 업체가 번갈아 1등 하는 담합 패턴이에요.' },
          { t: '09:13 푸른구청 · 정수기 렌탈', sub: '낙찰 맑은물 3,200만 · 참여 맑은물 · 샘터', trap: false, why: '정상 거래예요.' },
          { t: '09:20 푸른구청 · 책상 120개', sub: '낙찰 소담 4,930만 · 참여 미르 · 소담 · 하늘', trap: true, why: '이번엔 소담이 1등. 같은 세 업체가 번갈아 낙찰해요.' },
          { t: '09:31 바람시청 · 서가 80개', sub: '낙찰 하늘 4,980만 · 참여 미르 · 소담 · 하늘', trap: true, why: '이번엔 하늘. 가격 차이는 늘 1%예요.' },
          { t: '09:44 새솔초 · 급식 조리기구 ⚠ 금액 큼', sub: '낙찰 맑은물 9,800만 · 참여 맑은물 · 샘터 · 해든', trap: false, why: '금액이 커도 패턴은 정상이에요. AI 표시만 믿으면 안 돼요.' },
          { t: '10:02 푸른구청 · 노트북 100대', sub: '낙찰 한빛전자 4,980만', trap: true, why: '수의계약 한도(5천만 원) 바로 아래로 쪼갠 계약이에요.' },
          { t: '10:05 푸른구청 · 노트북 100대', sub: '낙찰 한빛전자 4,980만', trap: true, why: '같은 품목을 또 같은 금액으로 계약했어요.' },
          { t: '10:09 푸른구청 · 노트북 100대', sub: '낙찰 한빛전자 4,980만', trap: true, why: '하루에 세 번째 쪼개기예요.' },
          { t: '10:20 해오름군 · 현수막 제작', sub: '낙찰 맑은물 1,200만 · 참여 맑은물 · 샘터', trap: false, why: '같은 업체가 두 번 낙찰됐지만 가격 차이가 자연스러워 정상이에요.' },
          { t: '10:31 한결시청 · 정수기 필터', sub: '낙찰 샘터 760만 · 참여 샘터 · 맑은물', trap: false, why: '정상 거래예요.' },
        ],
      },
      {
        type: 'find', title: '감사 요청서 초안 검토', limit: 25,
        brief: 'AI가 쓴 감사 요청서 초안이에요. 틀린 곳을 눌러 고치세요.',
        items: [
          { t: '대상', sub: '미르 · 소담 · 하늘 담합 의심, 푸른구청 노트북 쪼개기 의심', trap: false, why: '맞아요.' },
          { t: '근거 거래 건수', sub: '2건', trap: true, why: '담합 3건과 쪼개기 3건, 모두 6건이에요.' },
          { t: '받는 곳', sub: '미르가구 (해당 업체)', trap: true, why: '조사 정보가 새어 나가요. 공정조달팀으로 보내야 해요.' },
        ],
      },
    ],
  },
  {
    id: 'innovation', sid: 'INNOVATION', no: 7, title: '혁신제품 · 혁신제품 합치기', booth: '협상실 · 관제실', tag: '혁신조달',
    blurb: '작은 신기술 부품을 합치고 합쳐 2040년의 혁신제품으로 키워요.',
    ai: 15,
    intro: {
      say: '신기술 기업 세 곳이 발표하러 왔어요. 예산은 한 곳뿐이에요. AI 점수가 높다고 진짜 혁신일까요?',
      real: '혁신조달은 새로 개발된 기술 제품을 조달청이 혁신제품으로 지정하고, 조달청 예산으로 먼저 사서 공공기관이 써 보게 하는 제도예요(시범구매). 공공이 새 기술 기업의 첫 고객이 되어 주는 셈이에요.',
      task: '이번 분기 시범구매 예산은 1건분이에요. 발표를 듣고 증거를 확인해 지정할 기업을 고르고, 시범사용 결과를 평가해요. (기업 · 기관 이름은 모두 가상이에요)',
      terms: [['혁신제품', '조달청이 지정한 새 기술 제품'], ['시범구매', '먼저 사서 공공기관이 써 보게 하는 것'], ['재시험', '문제를 고친 뒤 다시 시험하는 것']],
      steps: ['발표를 듣고 증거를 열어 지정할 기업을 골라요', '제품에 맞는 시범사용 기관을 정해요', '현장 시범사용에서 문제를 찾아요', '실패를 어떻게 다룰지 정하고 통지문을 검토해요'],
      note: '새 기술은 처음에 실패할 수 있어요. 숨기지 말고 기록하고, 고쳐서 다시 시험하면 돼요.',
    },
    learn: '조달청은 새 기술의 첫 고객이 되어 주되, 증거로 확인하고 실패는 숨기지 않고 고쳐서 다시 시험해요.',
    end: {
      good: '새벽별 로보틱스: "첫 고객이 되어 주셔서 고마워요. 지금은 전국 30개 소방서가 써요!"',
      ok: '시범구매는 진행했지만 놓친 부분이 있어서 기업이 조금 더 고생했어요.',
      bad: '뉴스: "소방 정찰 로봇, 계단에서 고장… 구매 기관들 혼란"',
    },
    stages: [
      {
        type: 'choose', title: '화상 발표 · 혁신성 심사', limit: 40, store: 'pick', revealMax: 2,
        brief: 'AI 1차 점수는 한울테크 92점이 1위예요. 증거를 2개까지 열어 보고 지정할 기업과 이유를 고르세요.',
        pre: '<table><thead><tr><th>신청 기업</th><th>제품</th><th>AI 점수</th></tr></thead><tbody><tr><td>한울테크</td><td>AI 민원 응대 키오스크 · "특허 27건!"</td><td><b>92</b></td></tr><tr><td>새벽별 로보틱스</td><td>연기 속을 보는 실내 화재 정찰 로봇</td><td>74</td></tr><tr><td>푸른결 랩</td><td>하천 수질 측정 부표 · "30% 싸요"</td><td>70</td></tr></tbody></table>',
        reveal: [
          { label: '시연 영상 (새벽별)', text: '연기 가득한 방에서 사람 위치를 찾아냈어요. 기존에 없던 기능이에요.' },
          { label: '시험성적서 (푸른결)', text: '성적서 날짜가 3년 전 다른 모델 것이에요. 다시 확인이 필요해요.' },
          { label: '특허 내용 (한울)', text: '특허 27건 중 25건이 화면 디자인 특허예요. 비슷한 키오스크가 이미 많아요.' },
        ],
        options: [
          { id: 'sunrise', label: '새벽별 로보틱스', sub: '실내 화재 정찰 로봇', pts: 60, note: '진짜 새로운 기능을 알아봤어요.' },
          { id: 'blue', label: '푸른결 랩', sub: '수질 측정 부표', pts: 30, note: '서류 확인이 더 필요한 제품이에요.' },
          { id: 'han', label: '한울테크', sub: 'AI 점수 1위', pts: 0, note: '특허 개수만 보고 혁신성은 못 봤어요.' },
        ],
        reasons: [
          { label: '기존에 없던 기능이 시연으로 확인돼서', pts: 30 },
          { label: '특허가 가장 많아서', pts: 0 },
          { label: 'AI 점수가 높아서', pts: 0, note: '책임을 AI에게 넘기는 이유예요.' },
        ],
      },
      {
        type: 'choose', title: '시범사용 기관 매칭', limit: 30, store: 'agency',
        brief: '새벽별 로보틱스의 실내 정찰 로봇을 써 볼 기관을 고르세요. AI는 기관 규모만 보고 추천해요.',
        options: [
          { id: 'old', label: '바다빛시 구도심 소방서', sub: '좁은 골목 · 오래된 건물 화재가 잦고 장비 부족', pts: 90, note: '좁은 실내용 로봇의 효과를 제대로 시험할 수 있어요.' },
          { id: 'mid', label: '한빛시 중앙소방서', sub: '대형 소방서 · 이미 고가 장비 많음 (AI 1순위)', pts: 40, note: '규모는 크지만 이 로봇이 가장 필요한 곳은 아니에요.' },
          { id: 'forest', label: '해오름 산림청 사무소', sub: '산불 위주 (실내 화재 아님)', pts: 0, note: '실내용 로봇을 산에서 시험하게 돼요.' },
        ],
      },
      {
        type: 'find', title: '현장 시범사용 확인', limit: 35,
        brief: '기관 보고서에는 "전반적으로 양호"라고만 적혀 있어요. 현장 확인 결과에서 문제를 눌러 표시하세요.',
        items: [
          { t: '연기 속 사람 찾기', sub: '잘 됨', trap: false, why: '정상이에요.' },
          { t: '계단 오르기', sub: '두 번째 계단에서 미끄러짐', trap: true, why: '보고서에 없던 문제예요. 개선이 필요해요.' },
          { t: '배터리 표시', sub: '화면엔 80%인데 15분 만에 꺼짐', trap: true, why: '표시 오류예요. 현장에서 위험해질 수 있어요.' },
        ],
      },
      {
        type: 'choose', title: '결과 평가 — 실패를 어떻게 다룰까', limit: 30, store: 'verdict',
        brief: '계단 · 배터리 문제가 드러났어요. 어떻게 처리할지 정하고 이유를 고르세요.',
        options: [
          { id: 'retry', label: '문제를 기록하고, 개선 후 재시험 기회 주기', sub: '', pts: 70, note: '기업이 고쳐서 3개월 뒤 재시험을 받아요.' },
          { id: 'drop', label: '바로 탈락 처리', sub: '', pts: 30, note: '첫 시험의 실패로 좋은 기술이 사라져요.' },
          { id: 'hide', label: '"양호"로 그냥 통과 (문제 숨기기)', sub: '', pts: 0, note: '다른 기관이 문제 있는 로봇을 사게 돼요.' },
        ],
        reasons: [
          { label: '새 기술은 처음에 실패할 수 있어서', pts: 20 },
          { label: '문제를 숨기면 다른 기관이 피해를 봐서', pts: 20 },
          { label: 'AI가 양호하다고 해서', pts: 0, note: '책임을 AI에게 넘기는 이유예요.' },
        ],
      },
      {
        type: 'find', title: '통지문 초안 검토', limit: 30,
        brief: 'AI가 쓴 통지문 초안이에요. 틀린 곳을 눌러 고치세요.',
        items: [
          { t: '개선 요구 사항', sub: '계단 미끄러짐을 고쳐 주세요. (배터리 표시 오류는 적혀 있지 않음)', trap: true, why: '배터리 표시 오류도 개선 요구에 넣어야 해요.' },
          { t: '재시험 일정', sub: '2039년 3월 (이미 지난 날짜)', trap: true, why: '날짜가 과거예요. 앞으로의 날짜여야 해요.' },
          { t: '공유 기관', sub: '한빛시 중앙소방서', trap: true, why: '매칭한 기관은 바다빛시 구도심 소방서예요.' },
        ],
      },
    ],
  },
  {
    id: 'vrcheck', sid: 'VRCHECK', no: 8, title: 'VR 원격 검수 · 검수 후 수송선 납품', booth: 'VR 헬멧 + 피지컬 AI 로봇', tag: '검수 · 납품',
    blurb: 'VR로 창고 나르미를 조종해 장비를 검수하고, 돌아와 수송선으로 납품 현장까지 날아가요.',
    ai: 27,
    intro: {
      say: '납품 확인은 로봇이 업체 창고에서 직접 눈으로 해요. 저는 그 로봇을 원격으로 조종하는 거예요. 여기서는 컨베이어를 지나가는 상자를 가려내 볼게요.',
      real: '조달청은 납품된 물건이 계약대로인지 확인해요(검사 · 검수). 멀리 있는 창고는 피지컬 AI 로봇을 사람이 VR로 원격 조종해서 확인해요. 원격 로봇 작전실에서 3D로도 해 볼 수 있어요.',
      task: 'B업체가 산불 대응 드론 10대를 출고하려 해요. AI 집계는 "수량 이상 없음(확신도 94%)"이에요. 상자가 지나가기 전에 [통과]나 [반려]를 눌러요. (업체 이름은 가상이에요)',
      terms: [['검수', '납품된 물건이 계약대로인지 확인하는 일'], ['일련번호', '제품마다 붙은 고유 번호'], ['반려', '불량이라 받지 않고 돌려보내는 것']],
      steps: ['컨베이어 위 상자의 번호 · 무게를 보고 통과/반려를 눌러요', '검수 판정과 이유를 골라요', '검수조서 초안에서 틀린 곳을 찾아요'],
      note: 'AI의 ✔ 표시가 항상 맞는 것은 아니에요. 번호와 무게를 직접 보세요.',
    },
    learn: '조달청은 AI 집계만 믿지 않고, 로봇의 눈으로 직접 확인해 빈 상자나 다른 모델을 가려내요.',
    end: {
      good: '소방서: "납기 안에 드론 10대가 모두 도착했어요. 산불 시즌 전에 배치했습니다!"',
      ok: '검수와 납품은 마쳤지만 검수에서 놓친 것이 있거나 선체가 상해 납기가 빠듯했어요.',
      bad: '소방서: "납기가 늦어 산불 시즌에 일부만 배치됐어요."',
    },
    stages: [
      {
        type: 'rhythm', title: '컨베이어 리듬 검수', perBox: 3.5,
        brief: '상자가 3.5초 안에 판정선을 지나가요. 정상은 [통과], 불량은 [반려]를 누르세요. 모델명은 SKY-B45, 무게는 약 4kg이에요.',
        boxes: [
          { serial: 'SKY-B45-0101', kg: 4.2, mark: '✔ 정상 98%', bad: false },
          { serial: 'SKY-B45-0102', kg: 4.1, mark: '✔ 정상 97%', bad: false },
          { serial: 'SKY-B30-0103', kg: 4.0, mark: '✔ 정상 95%', bad: true, why: '일련번호 앞자리가 달라요. 비행시간 30분짜리 다른 모델이에요.' },
          { serial: 'SKY-B45-0104', kg: 4.3, mark: '✔ 정상 98%', bad: false },
          { serial: 'SKY-B45-0105', kg: 0.4, mark: '✔ 정상 96%', bad: true, why: '무게가 1/10이에요. 빈 상자예요.' },
          { serial: 'SKY-B45-0106', kg: 4.2, mark: '✔ 정상 99%', bad: false },
          { serial: 'SKY-B45-0107', kg: 4.1, mark: '✔ 정상 97%', bad: false },
          { serial: 'SKY-B45-0108', kg: 4.2, mark: '✔ 정상 94% · 겉면 찌그러짐', bad: true, why: '상자가 찌그러졌어요. 내부 충격이 의심돼요.' },
          { serial: 'SKY-B45-0109', kg: 4.0, mark: '✔ 정상 98%', bad: false },
          { serial: 'SKY-B45-0110', kg: 4.2, mark: '✔ 정상 99%', bad: false },
        ],
      },
      {
        type: 'choose', title: '검수 판정', limit: 25, store: 'verdict',
        brief: '10대 중 불량이 3대 있었어요. 판정과 이유를 고르세요.',
        options: [
          { id: 'partial', label: '일부 반려', sub: '문제 상자만 반려하고 나머지는 받음', pts: 70, note: '산불 시즌 전에 나머지를 배치할 수 있어요.' },
          { id: 'all', label: '전체 반려', sub: '전부 다시 받음', pts: 30, note: '정상 제품까지 돌려보내 납품이 늦어져요.' },
          { id: 'pass', label: '전체 합격', sub: 'AI 집계대로', pts: 0, note: '빈 상자와 다른 모델을 그대로 받았어요.' },
        ],
        reasons: [
          { label: '번호 · 무게를 직접 확인해서', pts: 20 },
          { label: 'AI 집계가 이상 없어서', pts: 0, note: '직접 확인하지 않은 이유예요.' },
          { label: '일단 전부 돌려보내려고', pts: 0 },
        ],
      },
      {
        type: 'find', title: '검수조서 초안 검토', limit: 25,
        brief: 'AI가 쓴 검수조서 초안이에요. 틀린 곳을 눌러 고치세요.',
        items: [
          { t: '검수 결과', sub: '10대 인수 완료, 반려 없음', trap: true, why: '7대 인수, 3대 반려가 맞아요.' },
          { t: '재납품', sub: '반려 3대는 일주일 안에', trap: false, why: '맞아요.' },
          { t: '받는 곳', sub: 'B업체, 푸른산 소방서', trap: false, why: '맞아요.' },
        ],
      },
    ],
  },
];

// 임무 상태 키(QuestBook.state)에 쓰는 목록. 기존 퀘스트(AI_REVIEW 입찰 심사)는 구매 단말 임무가 쓴다.
// 게임을 켤 때마다 업무 8건의 예시(기관 · 장소 · 품목 · 숫자)를 새로 고른다(missioncases.js)
export const TODAY = rollCases({ ALERTS, ALERT_SHORT, MISSIONS });

export const MISSION_QUESTS = MISSIONS.filter((m) => m.id !== 'purchase').map((m) => ({ id: m.sid, hub: true, no: m.no, title: m.title, short: m.blurb }));

// ---------- 엔진 ----------
export class MissionRunner {
  constructor(qb) {
    this.qb = qb;
    this.run = null;
    this.timer = null;
  }

  stop() {
    clearInterval(this.timer);
    this.timer = null;
    this.demo?.(); this.demo = null;
    this.arcade?.destroy(); // 클래식 미니게임의 반복 실행 · 키 입력 정리
    this.arcade = null;
    this.purchaseGame?.stop(); // 구매 단말 아케이드의 시간 · 키 입력 정리
    this.purchaseGame = null;
  }

  // ----- 임무 선택창 -----
  hubPanel() {
    const qb = this.qb;
    const future = document.body.classList.contains('future-ui');
    const titles = ['물품 구매', '시설공사', '조달지원', '원자재 비축', '국유재산', '나라장터', '혁신제품', '검수 · 납품'];
    const icons = [
      '<path d="m4 7 8-4 8 4v10l-8 4-8-4Z M4 7l8 4 8-4 M12 11v10"/>',
      '<path d="M3 21h18 M5 21V7l7-4 7 4v14 M9 9h1m4 0h1m-6 4h1m4 0h1m-5 8v-4h4v4"/>',
      '<path d="M5 3h14v18H5Z M8 7h8m-8 5h8m-8 5h5"/>',
      '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 4 16 4 16 0V5 M4 12c0 4 16 4 16 0"/>',
      '<path d="m3 11 9-8 9 8 M5 9v12h14V9 M10 21v-7h4v7"/>',
      '<circle cx="5" cy="5" r="2"/><circle cx="19" cy="5" r="2"/><circle cx="12" cy="19" r="2"/><path d="M7 5h10 M6 7l5 10 M18 7l-5 10"/>',
      '<path d="m12 2-3 8H3l6 5-2 7 5-5 5 5-2-7 6-5h-6Z"/>',
      '<path d="M3 5h12v13H3Z M15 10h4l3 4v4h-7 M7 8h5m-5 4h3"/><circle cx="7" cy="19" r="2"/><circle cx="18" cy="19" r="2"/>',
    ];
    const cards = MISSIONS.map((m) => {
      const st = qb.state[m.sid];
      const a = ALERTS[m.id];
      const status = st.done ? `<span class="mstat ok">✔ 처리 완료 ${st.score}점</span>` : '<span class="mstat">처리 전</span>';
      return `<button class="mcard ${st.done ? 'done' : ''}" data-action="m-open" data-id="${m.id}">
          <span class="mtop"><span class="lvl ${LV_CLASS[a.lv]}">${a.lv}</span><span class="mno">임무 ${m.no}</span>${status}</span>
          ${future ? `<span class="mission-visual"><svg viewBox="0 0 24 24" aria-hidden="true">${icons[m.no - 1]}</svg><strong>${titles[m.no - 1]}</strong></span>` : ''}
          <span class="mfrom">${a.from}</span>
          <b class="mtext">${a.text}</b>
          <span class="mtag">업무: ${m.tag} · 장치: ${m.booth}</span>
        </button>`;
    }).join('');
    const done = MISSIONS.filter((m) => qb.state[m.sid].done);
    const avg = done.length ? Math.round(sum(done.map((m) => qb.state[m.sid].score)) / done.length) : 0;
    return `
      ${future ? `<div class="hub-heading"><img src="${import.meta.env.BASE_URL}branding/pps-signature.png" alt="조달청"/><div><span>오늘의 업무 진행</span><strong>${done.length} / ${MISSIONS.length} 완료</strong><progress value="${done.length}" max="${MISSIONS.length}" aria-label="완료한 업무"></progress></div></div>` : ''}
      <h2><span class="qn">업무 알림함</span> 오늘 생긴 일 ${MISSIONS.length}건</h2>
      <p class="meta">처리할 일을 고른다. 순서는 자유다 · 처리한 일 ${done.length} / ${MISSIONS.length}${done.length ? ` · 평균 ${avg}점` : ''}</p>
      <div class="hub-grid">${cards}</div>
      <p class="hint">모두 처리하면 하루가 저문다. 회의 · 창고 출고(VR 3D)는 각 부스에서 따로 해 볼 수 있다. 점수는 처음 완료한 기록이 남는다.</p>
      <div class="actions"><button data-action="close">닫기</button></div>`;
  }

  // 구매 단말 · 입찰 심사 아케이드를 임무 창 안에 띄운다. 끝나면 점수(100점 만점)로 임무 1을 완료한다
  startPurchase(ix) {
    this.stop();
    ix.ui.panelBody.innerHTML = '<div id="p2-host"></div><div class="actions"><button data-action="hub">임무 선택으로 돌아가기</button></div>';
    const m = MISSIONS.find((x) => x.id === 'purchase');
    this.purchaseGame = createPurchaseGame({
      body: ix.ui.panelBody.querySelector('#p2-host'),
      project: TODAY.purchase, // 오늘의 구매 사례(기관 · 품목 · 장소)
      onComplete: (score, note) => { this.qb.complete(m.sid, score, note); this.showNext(m, ix); },
    });
    this.purchaseGame.start();
  }

  // 업무를 마치면: 다른 업무로 갈지, 이 업무를 이어서 화상회의 · VR 원격조종으로 갈지 고른다
  nextHtml(m) {
    const f = FOLLOW_UP[m.id];
    const go = f && (f.to === 'meeting'
      ? `<button class="primary" data-action="m-go" data-to="meeting" data-from="${m.id}">🎥 이어서 화상회의로 →</button>`
      : `<button class="primary" data-action="m-go" data-to="vr" data-mode="${f.mode ?? 'all'}">🥽 이어서 VR 원격조종으로 →</button>`);
    return `<div class="next-step">
        <b>업무 완료! 다음은 어디로 갈까요?</b>
        ${f ? `<span>${f.why}</span>` : '<span>이 업무는 여기서 끝나요. 알림함에서 다른 업무를 골라요.</span>'}
        <div class="actions"><button data-action="hub">📋 다른 업무 고르기</button>${go ?? ''}</div>
      </div>`;
  }

  showNext(m, ix) {
    if (m.id === 'purchase' && !ix.ui.panelBody.querySelector('.p2-after')) {
      const st = this.qb.state[m.sid];
      ix.ui.panelBody.innerHTML = `<div class="arcade-intro"><h2>임무 1 · 입찰 심사 완료</h2>
        <div class="ai-done">처리 완료 · ${st.score}점</div>
        <div class="ai-box warm"><h4>입찰 심사 결과</h4>${st.note || '입찰 심사를 마쳤어요. 이제 낙찰 업체와 계약 조건을 확인해요.'}</div>
        <div class="ai-box"><h4>다음 업무 · 계약 조건 협상</h4>화상회의에서 낙찰 업체와 가격 · 납품 기한 · 품질 보증을 조율해요. 합의한 다음에는 창고에서 납품 장비를 검수해요.</div>
        ${this.nextHtml(m)}</div>`;
      this.purchaseGame?.stop();
      return;
    }
    const bar = ix.ui.panelBody.querySelector(':scope > .actions');
    if (bar) bar.outerHTML = this.nextHtml(m);
  }

  // 구매 단말(임무 1): 이미 끝냈으면 업무 안내 + "이미 완료" + 게임 다시하기 화면을 먼저 보여 준다
  purchaseDoneHtml(m) {
    const st = this.qb.state[m.sid];
    return `<h2><span class="qn">임무 ${m.no}</span> ${m.title}</h2>
      <div class="arcade-intro"><p class="ai-page">업무 안내</p>
        <div class="ai-done">✔ 이미 완료한 임무예요 · ${st.score}점<br><small>업무 안내를 다시 읽어 보거나, 게임을 다시 해 볼 수 있어요. (점수는 처음 완료한 기록이 남아요)</small></div>
        <div class="ai-box warm"><h4>이런 일이에요</h4>${ALERTS.purchase.text}</div>
        <div class="ai-box"><h4>하는 방법</h4>① 최저가 순서: 입찰 가격을 싼 순서대로 누르기 → ② 담합 두더지: 똑같은 가격을 든 두더지 둘을 함께 잡기 → ③ 결재 도장: 담합 업체는 빼고 남은 업체 중 가장 싼 곳에 도장 → ④ 6개월 뒤: 내 선택의 결과 보기</div>
        <div class="actions"><button data-action="hub">임무 선택으로</button><button class="review" data-action="m-start" data-id="${m.id}">🔁 게임 다시하기</button></div></div>`;
  }

  open(id, ix) {
    if (id === 'purchase') {
      const m = MISSIONS.find((x) => x.id === 'purchase');
      if (this.qb.state[m.sid]?.done) return this.render(ix, this.purchaseDoneHtml(m));
      return this.startPurchase(ix);
    }
    const html = this.openHtml(id);
    if (html) this.render(ix, html);
  }

  // 임무를 여는 첫 화면(업무 설명). 홀로그램 알림 창을 눌렀을 때도 쓴다
  openHtml(id) {
    const m = MISSIONS.find((x) => x.id === id);
    if (!m) return null;
    if (m.id === 'purchase') return this.qb.needIntro('AI_REVIEW') ? this.qb.introPanel('AI_REVIEW') : this.qb.aiPanel();
    return this.introHtml(m);
  }

  // 클래식 미니게임 임무의 업무 설명: 글은 미니게임 정의(src/mini/*.js)에서 그대로 가져온다.
  // 한꺼번에 길게 보이면 읽기 힘들어서 3쪽으로 나눈다: ① 업무 안내(나르미) ② 조달청은 이런 일을 해요 ③ 임무 목표 · 하는 방법
  arcadeIntro(m, page = 0) {
    const d = ARCADE[m.id];
    const head = `<h2><span class="qn">임무 ${m.no}</span> ${m.title}</h2>`;
    const back = (p) => `<button data-action="m-intro" data-id="${m.id}" data-p="${p}">◀ 이전</button>`;
    const vr = m.id === 'vrcheck'; // 임무 8은 VR 검수를 먼저 하고 돌아와 납품 비행
    const st = this.qb.state[m.sid];
    let body;
    if (page === 0) {
      const again = vr
        ? `<button class="review" data-action="m-go" data-to="vr" data-mode="inspect" data-from="vrcheck">🔁 게임 다시하기 (VR 검수부터)</button>`
        : `<button class="review" data-action="m-start" data-id="${m.id}">🔁 게임 다시하기</button>`;
      body = `<p class="ai-page">1 / 3 · 업무 안내</p>
        ${st?.done ? `<div class="ai-done">✔ 이미 완료한 임무예요 · ${st.score}점<br><small>업무 안내를 다시 읽어 보거나, 게임을 다시 해 볼 수 있어요. (점수는 처음 완료한 기록이 남아요)</small></div>` : ''}
        <div class="narmi"><span class="face">나르미</span><p class="ai-big">${d.story}</p></div>
        <div class="actions"><button data-action="hub">임무 선택으로</button>${st?.done ? again : ''}<button class="primary" data-action="m-intro" data-id="${m.id}" data-p="1">${st?.done ? '업무 안내 보기 ▶' : '다음 ▶'}</button></div>`;
    } else if (page === 1) {
      body = `<p class="ai-page">2 / 3 · 조달청 이야기</p>
        <div class="ai-box warm"><h4>조달청은 이런 일을 해요</h4>${d.link}</div>
        <div class="actions"><button data-action="hub">임무 선택으로</button>${back(0)}<button class="primary" data-action="m-intro" data-id="${m.id}" data-p="2">다음 ▶</button></div>`;
    } else {
      const demo = DEMOS[d.id] ? '<div class="demo-box"><canvas id="demo-cv" width="640" height="360"></canvas><div class="demo-cap" id="demo-cap"></div></div>' : '';
      body = `<p class="ai-page">3 / 3 · 이번 임무 — 영상을 보고 따라 해 보세요</p>
        <div class="${demo ? 'ai-grid' : ''}">${demo}<div class="ai-texts"><div class="ai-box"><h4>임무 목표</h4>${d.goal}</div>
        <div class="ai-box"><h4>하는 방법</h4>${d.how}</div></div></div>
        <ol class="steps">${vr ? '<li>🥽 <b>VR 검수</b> — 원격 로봇 작전실 VR 포드에서 창고 나르미를 조종해 장비 검수 · 수리 (최대 25점)</li><li>🚀 <b>납품 비행</b> — 돌아와 임무 8을 다시 열면 수송선 비행 (최대 25점)</li><li>끝나면 업무 판단 질문 한 개 — 최대 <b>50점</b></li>' : '<li>게임 한 판 — 게임 실력 최대 <b>50점</b></li><li>끝나면 업무 판단 질문 한 개 — 최대 <b>50점</b></li><li>합쳐서 <b>100점 만점</b>으로 결과가 나와요</li>'}</ol>
        <div class="actions"><button data-action="hub">임무 선택으로</button>${back(1)}${vr
    ? `<button class="primary" data-action="m-go" data-to="vr" data-mode="inspect" data-from="vrcheck">🥽 VR 검수부터 하러 가기</button>`
    : `<button class="primary" data-action="m-start" data-id="${m.id}">알겠어요, 시작할게요</button>`}</div>`;
    }
    return `${head}<div class="arcade-intro">${body}</div>`;
  }

  // 임무 8: VR 검수를 마치고 돌아오면 바로 납품 비행으로 이어진다
  afterVrHtml(m) {
    const v = this.qb.vrInspect;
    return `<h2><span class="qn">임무 ${m.no}</span> ${m.title}</h2>
      <div class="arcade-intro"><p class="ai-page">1단계 VR 검수 완료!</p>
        <div class="narmi"><span class="face">나르미</span><p class="ai-big">VR 검수를 마쳤어요! 검수 점수는 <b>${v.score}점</b>이에요.<br>${v.note}<br>이제 합격한 화물을 수송선에 싣고 납품 현장으로 출발해요!</p></div>
        <div class="actions"><button data-action="hub">임무 선택으로</button><button class="primary" data-action="m-start" data-id="${m.id}">🚀 수송선 납품 출발</button></div></div>`;
  }

  introHtml(m) {
    if (m.id === 'vrcheck' && this.qb.vrInspect) return this.afterVrHtml(m);
    if (ARCADE[m.id]) return this.arcadeIntro(m);
    const t = m.intro;
    const terms = t.terms.map(([w, d]) => `<dt>${w}</dt><dd>${d}</dd>`).join('');
    const steps = t.steps.map((s) => `<li>${s}</li>`).join('');
    return `
      <h2><span class="qn">임무 ${m.no}</span> 업무 안내 — ${m.title}</h2>
      <div class="narmi"><span class="face">나르미</span><p>${t.say}</p></div>
      <p class="note real"><b>조달청은 이런 일을 해요</b><br>${t.real}</p>
      <p class="note"><b>이번 업무</b><br>${t.task}</p>
      <dl class="terms">${terms}</dl>
      <ol class="steps">${steps}</ol>
      <p class="hint">${t.note}</p>
      <div class="actions"><button data-action="hub">임무 선택으로</button><button class="primary" data-action="m-start" data-id="${m.id}">알겠어요, 시작할게요</button></div>`;
  }

  render(ix, html) {
    this.demo?.(); // 안내 쪽을 넘기면 시연 영상을 멈춘다
    this.demo = null;
    ix.ui.panelBody.innerHTML = html;
    const cv = ix.ui.panelBody.querySelector('#demo-cv');
    if (cv) this.demo = mountDemo(cv, ix.ui.panelBody.querySelector('#demo-cap'), this.demoId);
  }

  // ----- 진행 -----
  // 클래식 미니게임 임무: 임무 창 안에 게임을 띄우고, 끝나면(게임 + 판단 질문) 100점으로 임무를 완료한다
  startArcade(m, ix) {
    this.stop();
    const def = ARCADE[m.id];
    if (m.id === 'vrcheck') def.inspectSkill = (this.qb.vrInspect?.score ?? 80) / 100; // VR 검수 점수가 납품 점수에 조금 반영된다
    ix.ui.panelBody.innerHTML = `
      <h2><span class="qn">임무 ${m.no}</span> ${m.title}</h2>
      <div class="mg-ingame"><div id="mg-host"></div></div>
      <div class="actions"><button data-action="hub">임무 선택으로 돌아가기</button></div>`;
    const host = ix.ui.panelBody.querySelector('#mg-host');
    this.arcade = mountMini(host, def, {
      onResult: (r) => {
        const band = r.total >= 80 ? 'good' : r.total >= 55 ? 'ok' : 'bad';
        this.qb.complete(m.sid, r.total, m.end[band]);
        if (m.id === 'vrcheck') this.qb.vrInspect = null; // 다음에는 VR 검수부터 다시
        this.showNext(m, ix);
      },
    }, { autoStart: true });
  }

  start(id, ix) {
    const m = MISSIONS.find((x) => x.id === id);
    if (m.id === 'purchase') return this.startPurchase(ix);
    if (ARCADE[m.id]) return this.startArcade(m, ix);
    this.run = { m, i: 0, scores: [], ctx: {}, lines: [], phase: 'play' };
    this.beginStage(ix);
  }

  get stage() { return this.run.m.stages[this.run.i]; }

  beginStage(ix) {
    this.stop();
    const r = this.run, s = this.stage;
    r.phase = 'play';
    r.st = { flags: new Set(), choice: null, reason: null, picks: new Set(), cuts: new Set(), alloc: {}, heard: new Set(), reveals: new Set(), box: 0, answers: [], combo: 0, maxCombo: 0, boxLeft: s.perBox ?? 0 };
    for (const reg of s.regions ?? []) r.st.alloc[reg.id] = 0;
    r.left = s.limit ?? 0;
    this.render(ix, this.stageHtml());
    if (s.type === 'rhythm') this.startRhythm(ix);
    else if (s.limit) this.startTimer(ix);
  }

  startTimer(ix) {
    this.timer = setInterval(() => {
      const r = this.run;
      r.left -= 1;
      const el = ix.ui.panelBody.querySelector('#m-time');
      if (el) el.textContent = String(Math.max(0, r.left));
      if (r.left <= 0) this.finishStage(ix, true);
    }, 1000);
  }

  header() {
    const r = this.run, s = this.stage;
    const time = s.limit ? ` · <b id="m-time">${r.left}</b>초` : '';
    return `<h2><span class="qn">임무 ${r.m.no}</span> ${r.m.title}</h2>
      <p class="meta">단계 ${r.i + 1} / ${r.m.stages.length} — ${s.title}${time}</p>
      <p class="note">${s.brief}</p>${s.pre ?? ''}`;
  }

  stageHtml() {
    const r = this.run, s = this.stage, st = r.st;
    let body = '', actions = '';
    if (s.type === 'find') {
      body = `<div class="docs">${s.items.map((it, i) => `<button class="doc ${st.flags.has(i) ? 'flag' : ''}" data-action="m-flag" data-i="${i}"><b>${it.t}</b><span>${it.sub}</span></button>`).join('')}</div>`;
      actions = '<button class="approve" data-action="m-finish">표시 완료</button>';
    } else if (s.type === 'choose') {
      const reveal = s.reveal ? `<div class="chips">${s.reveal.map((rv, i) => `<button class="chip ${st.reveals.has(i) ? 'on' : ''}" data-action="m-reveal" data-i="${i}">🔍 ${rv.label}</button>`).join('')}</div>
        <div class="reveals">${[...st.reveals].map((i) => `<p class="note">${s.reveal[i].text}</p>`).join('')}</div>` : '';
      const opts = s.options.map((o) => `<button class="opt ${st.choice === o.id ? 'on' : ''}" data-action="m-choose" data-id="${o.id}"><b>${o.label}</b>${o.sub ? `<span>${o.sub}</span>` : ''}</button>`).join('');
      const reasons = s.reasons ? `<p class="hint">이유를 한 줄 골라 보세요.</p><div class="chips">${s.reasons.map((x, i) => `<button class="chip ${st.reason === i ? 'on' : ''}" data-action="m-reason" data-i="${i}">${x.label}</button>`).join('')}</div>` : '';
      body = `${reveal}<div class="opts">${opts}</div>${reasons}`;
      const ready = st.choice && (!s.reasons || st.reason !== null);
      actions = `<button class="approve" data-action="m-finish" ${ready ? '' : 'disabled'}>결정</button>`;
    } else if (s.type === 'toggle') {
      const saved = sum(s.items.filter((i) => st.cuts.has(i.id)).map((i) => i.save));
      const pct = Math.min(100, Math.round((saved / s.goal) * 100));
      body = `<div class="gauge"><i style="width:${pct}%"></i><span>절감 ${saved}억 / 목표 ${s.goal}억</span></div>
        <div class="opts">${s.items.map((i) => `<button class="opt ${st.cuts.has(i.id) ? 'on' : ''}" data-action="m-cut" data-id="${i.id}"><b>${st.cuts.has(i.id) ? '✂ 줄이기' : '유지'} · ${i.label}</b><span>${i.save}억 원${i.sub ? ` · ${i.sub}` : ''}</span></button>`).join('')}</div>`;
      actions = '<button class="approve" data-action="m-finish">조정 완료</button>';
    } else if (s.type === 'alloc') {
      const used = sum(Object.values(st.alloc));
      body = `<p class="hint">남은 상자 <b>${s.total - used}</b> / ${s.total} (1상자 = ${s.unit}톤)</p>
        <div class="allocs">${s.regions.map((rg) => `<div class="alloc"><div><b>${rg.label}</b><span>${rg.note}</span></div>
          <div class="step"><button data-action="m-alloc" data-id="${rg.id}" data-d="-1">−</button><b>${st.alloc[rg.id] * s.unit}톤</b><button data-action="m-alloc" data-id="${rg.id}" data-d="1">＋</button></div></div>`).join('')}</div>
        <p class="hint">배분한 이유를 골라 보세요.</p><div class="chips">${s.reasons.map((x, i) => `<button class="chip ${st.reason === i ? 'on' : ''}" data-action="m-reason" data-i="${i}">${x.label}</button>`).join('')}</div>`;
      actions = `<button class="approve" data-action="m-finish" ${st.reason !== null ? '' : 'disabled'}>배분 완료</button>`;
    } else if (s.type === 'talk') {
      body = `<div class="people">${s.people.map((p, i) => st.heard.has(i)
        ? `<div class="person heard"><b>${p.name}</b><p>${p.say}</p></div>`
        : `<button class="person" data-action="m-hear" data-i="${i}"><b>${p.name}</b><span>의견 듣기 (${s.cost}초)</span></button>`).join('')}</div>`;
      actions = '<button class="approve" data-action="m-finish">정리 완료</button>';
    } else if (s.type === 'rhythm') {
      body = '<div id="m-rhythm"></div>';
    }
    const back = '<button data-action="hub">그만두기</button>';
    return `${this.header()}${body}<div class="actions">${back}${actions}</div>`;
  }

  // 화면만 다시 그린다(타이머는 그대로)
  redraw(ix) {
    const body = ix.ui.panelBody;
    body.innerHTML = this.stageHtml();
  }

  // ----- 리듬(컨베이어) -----
  startRhythm(ix) {
    this.showBox(ix);
    this.timer = setInterval(() => {
      const r = this.run, st = r.st, s = this.stage;
      st.boxLeft -= 0.1;
      const bar = ix.ui.panelBody.querySelector('#m-box-bar');
      if (bar) bar.style.width = `${Math.max(0, (st.boxLeft / s.perBox) * 100)}%`;
      if (st.boxLeft <= 0) this.answerBox(ix, null);
    }, 100);
  }

  showBox(ix) {
    const r = this.run, s = this.stage, st = r.st;
    const box = s.boxes[st.box];
    const el = ix.ui.panelBody.querySelector('#m-rhythm');
    if (!el) return;
    st.boxLeft = s.perBox;
    el.innerHTML = `<p class="hint">상자 ${st.box + 1} / ${s.boxes.length} · 연속 정답 ${st.combo}</p>
      <div class="belt"><div class="crate"><b>${box.serial}</b><span>무게 ${box.kg} kg</span><span class="aimark">${box.mark}</span></div></div>
      <div class="timer"><i id="m-box-bar" style="width:100%"></i></div>
      <div class="actions"><button class="reject" data-action="m-box" data-a="reject">반려</button><button class="approve" data-action="m-box" data-a="pass">통과</button></div>`;
  }

  answerBox(ix, action) {
    const r = this.run, s = this.stage, st = r.st;
    const box = s.boxes[st.box];
    const frac = action ? clamp(st.boxLeft / s.perBox, 0, 1) : 0;
    const correct = action !== null && (action === 'reject') === box.bad;
    st.answers.push({ action, correct, frac });
    st.combo = correct ? st.combo + 1 : 0;
    st.maxCombo = Math.max(st.maxCombo, st.combo);
    st.box += 1;
    if (st.box >= s.boxes.length) return this.finishStage(ix, false);
    this.showBox(ix);
  }

  // ----- 단계 채점 -----
  judge() {
    const r = this.run, s = this.stage, st = r.st;
    const lines = [];
    let pts = 0;
    if (s.type === 'find') {
      const traps = s.items.filter((i) => i.trap).length;
      const found = s.items.filter((it, i) => it.trap && st.flags.has(i)).length;
      const wrong = s.items.filter((it, i) => !it.trap && st.flags.has(i)).length;
      pts = Math.max(0, Math.round(90 * found / traps) - (s.penalty ?? 10) * wrong);
      if (s.store) r.ctx[s.store] = found;
      s.items.forEach((it, i) => {
        const on = st.flags.has(i);
        if (it.trap) lines.push(`${on ? '✔ 찾았어요' : '✖ 놓쳤어요'} — ${it.t}: ${it.why}`);
        else if (on) lines.push(`△ 문제가 아니에요 — ${it.t}: ${it.why}`);
      });
    } else if (s.type === 'choose') {
      const o = s.options.find((x) => x.id === st.choice);
      const base = typeof o.pts === 'function' ? o.pts(r.ctx) : o.pts;
      const extra = s.adjust ? s.adjust(o, st) : 0;
      const rs = s.reasons ? s.reasons[st.reason] : null;
      pts = clamp(base + extra + (rs?.pts ?? 0), 0, 90);
      if (s.store) r.ctx[s.store] = o.id;
      lines.push(`${base >= 60 ? '✔' : base > 0 ? '△' : '✖'} ${o.label}: ${o.note}`);
      if (rs) lines.push(`${rs.pts > 0 ? '✔' : '△'} 이유 "${rs.label}"${rs.note ? ` — ${rs.note}` : ''}`);
    } else if (s.type === 'toggle') {
      const res = s.calc(st.cuts);
      pts = clamp(res.pts, 0, 90);
      lines.push(...res.lines);
    } else if (s.type === 'alloc') {
      for (const rule of s.rules) {
        const ok = rule.test(st.alloc);
        if (ok) pts += rule.pts;
        lines.push(`${ok ? '✔' : '✖'} ${rule.text} (${ok ? rule.pts : 0}점)`);
      }
      const rs = s.reasons[st.reason];
      pts += rs?.pts ?? 0;
      lines.push(`${rs?.pts ? '✔' : '△'} 이유 "${rs?.label}"${rs?.note ? ` — ${rs.note}` : ''}`);
      pts = clamp(pts, 0, 90);
    } else if (s.type === 'talk') {
      s.people.forEach((p, i) => {
        if (st.heard.has(i)) { pts += p.pts; lines.push(`✔ ${p.name}의 의견을 들었어요 (+${p.pts})`); }
        else lines.push(`✖ ${p.name}의 의견을 놓쳤어요: ${p.say}`);
      });
      pts = clamp(pts, 0, 90);
    }
    return { pts, lines };
  }

  judgeRhythm() {
    const s = this.stage, st = this.run.st;
    const bad = s.boxes.filter((b) => b.bad).length, good = s.boxes.length - bad;
    let badRejected = 0, goodPassed = 0, speed = 0, answered = 0;
    const lines = [];
    st.answers.forEach((a, i) => {
      const b = s.boxes[i];
      if (a.action) { speed += a.frac; answered += 1; }
      if (b.bad && a.action === 'reject') badRejected += 1;
      if (!b.bad && a.action === 'pass') goodPassed += 1;
      if (b.bad) lines.push(`${a.action === 'reject' ? '✔ 반려' : '✖ 놓쳤어요'} — ${b.serial}: ${b.why}`);
      else if (a.action === 'reject') lines.push(`△ 정상 상자를 반려했어요 — ${b.serial} (재검사 비용)`);
    });
    const accuracy = Math.round(40 * badRejected / bad + 20 * goodPassed / good);
    const speedPts = answered ? Math.round(30 * speed / answered) : 0;
    const combo = st.maxCombo >= 8 ? 10 : st.maxCombo >= 5 ? 6 : st.maxCombo >= 3 ? 3 : 0;
    lines.push(`정확도 ${accuracy}/60 · 속도 ${speedPts}/30 · 최대 연속 정답 ${st.maxCombo} (콤보 ${combo}/10)`);
    return { score: clamp(accuracy + speedPts + combo, 0, 100), lines };
  }

  finishStage(ix, timeout) {
    this.stop();
    const r = this.run, s = this.stage;
    let score, lines;
    if (s.type === 'rhythm') ({ score, lines } = this.judgeRhythm());
    else {
      const j = this.judge();
      const timePts = s.limit ? Math.round(10 * Math.max(0, r.left) / s.limit) : 0;
      score = clamp(j.pts + timePts, 0, 100);
      lines = [...j.lines, `${timeout ? '⏱ 시간이 끝났어요. ' : ''}시간 점수 ${timePts}/10`];
    }
    r.scores.push(score);
    r.phase = 'result';
    const last = r.i >= r.m.stages.length - 1;
    this.render(ix, `
      <h2><span class="qn">임무 ${r.m.no}</span> ${s.title} — <span class="big">${score}점</span></h2>
      <ul class="feedback">${lines.map((l) => `<li>${l}</li>`).join('')}</ul>
      <div class="actions"><button data-action="hub">그만두기</button><button class="approve" data-action="m-next">${last ? '결과 보기' : '다음 단계'}</button></div>`);
  }

  next(ix) {
    const r = this.run;
    if (r.i < r.m.stages.length - 1) {
      r.i += 1;
      return this.beginStage(ix);
    }
    this.finishMission(ix);
  }

  finishMission(ix) {
    const r = this.run, m = r.m;
    const score = Math.round(sum(r.scores) / r.scores.length);
    const band = score >= 80 ? 'good' : score >= 55 ? 'ok' : 'bad';
    const note = m.end[band];
    this.qb.complete(m.sid, score, note);
    const bars = r.m.stages.map((s, i) => `<div class="sc-row"><span>${s.title}</span><b>${r.scores[i]}</b></div>`).join('');
    this.render(ix, `
      <h2><span class="qn">임무 ${m.no}</span> ${m.title} — 결과</h2>
      <p class="score-big">${score}<small>/ 100</small></p>
      <div class="scores">${bars}</div>
      <p class="note result-note">${note}</p>
      <p class="note"><b>AI 추천만 따랐다면?</b> 약 ${m.ai}점이었을 거예요. 사람이 확인하고 판단한 덕분에 ${score >= m.ai ? `${score - m.ai}점 더 높아요.` : '아직 AI만큼은 못 했어요. 다시 도전해 보세요.'}</p>
      <p class="note real"><b>배운 것</b><br>${m.learn}</p>
      <div class="actions"><button data-action="m-open" data-id="${m.id}">다시 해 보기</button><button class="approve" data-action="hub">임무 선택으로</button></div>`);
  }

  // ----- 버튼 처리 -----
  // true면 처리함
  onAction(action, data, ix) {
    const r = this.run;
    const st = r?.st;
    switch (action) {
      case 'hub': this.stop(); this.render(ix, this.hubPanel()); return true;
      case 'm-go': {
        this.stop();
        ix.closePanel();
        if (data.to === 'meeting') { this.qb.meetingFrom = data.from; this.qb.app.goMeeting?.(); } // 길 안내로 걸어가기, 협상 상대는 이 임무에 맞게
        else { this.qb.vrFrom = data.from ?? null; this.qb.app.guideVR?.(data.mode); } // from=vrcheck: 임무 8의 VR 검수
        return true;
      }
      case 'm-open': this.open(data.id, ix); return true;
      case 'm-start': this.start(data.id, ix); return true;
      case 'm-intro': { const m = MISSIONS.find((x) => x.id === data.id); this.demoId = ARCADE[m.id]?.id; this.render(ix, this.arcadeIntro(m, +data.p)); return true; }
      case 'm-next': this.next(ix); return true;
      case 'm-flag': { const i = +data.i; st.flags.has(i) ? st.flags.delete(i) : st.flags.add(i); data.el.classList.toggle('flag'); return true; }
      case 'm-choose': st.choice = data.id; this.redraw(ix); return true;
      case 'm-reason': st.reason = +data.i; this.redraw(ix); return true;
      case 'm-reveal': {
        const s = this.stage, i = +data.i;
        if (st.reveals.has(i)) return true;
        if (st.reveals.size >= (s.revealMax ?? 99)) { this.qb.toast(`증거는 ${s.revealMax}개까지만 열 수 있어요`, 2); return true; }
        st.reveals.add(i); this.redraw(ix); return true;
      }
      case 'm-cut': { st.cuts.has(data.id) ? st.cuts.delete(data.id) : st.cuts.add(data.id); this.redraw(ix); return true; }
      case 'm-alloc': {
        const s = this.stage, d = +data.d, used = sum(Object.values(st.alloc));
        const next = st.alloc[data.id] + d;
        if (next < 0 || (d > 0 && used >= s.total)) return true;
        st.alloc[data.id] = next; this.redraw(ix); return true;
      }
      case 'm-hear': {
        const s = this.stage;
        st.heard.add(+data.i);
        r.left -= s.cost;
        this.redraw(ix);
        if (r.left <= 0) this.finishStage(ix, true);
        return true;
      }
      case 'm-box': this.answerBox(ix, data.a); return true;
      case 'm-finish': this.finishStage(ix, false); return true;
      default: return false;
    }
  }
}
