// ⓘ 조작법 카드: 지금 있는 곳(걷기 · 부스 · 원격조종 · 패널)에 맞는 조작법을 보여 준다.
// I 키 또는 ⓘ 버튼으로 열고 닫는다. 부스에 처음 들어가면 ⓘ 버튼이 깜빡여 알려 준다.

const HELP = {
  hall: {
    title: '체험관 걷기',
    goal: '부스를 돌며 2040년 조달청 직원의 업무를 체험해요.',
    keys: [
      ['W A S D', '앞 · 왼쪽 · 뒤 · 오른쪽으로 걷기'],
      ['Shift', '누르고 있으면 더 빠르게 달리기'],
      ['Space', '점프'],
      ['V', '1인칭 ↔ 3인칭 시점'],
      ['C', '의자 · 벤치 · 소파 가까이에서 앉기'],
      ['마우스', '좌우 · 위아래로 시점 돌리기 (안 되면 화면을 드래그)'],
      ['클릭 / E', '화면 가운데 점을 장치에 맞추고 누르면 조작'],
      ['Esc', '마우스 잠금 풀기'],
      ['N', '위쪽 업무 네비게이션 숨기기 / 보이기'],
      ['M', '왼쪽 아래 "오늘의 임무" 목록 접기 / 펴기'],
      ['[ / ]', '마우스 감도 낮추기 / 높이기'],
    ],
    tip: '반짝이는 테두리와 "클릭" 표시가 있는 것이 조작할 수 있는 장치예요. 장치 앞 조작 구역 안에 들어가야 눌려요.',
  },
  AI_REVIEW: {
    title: 'AI 조달 관제실 · 업무 알림함',
    goal: '오늘 생긴 일 8건 중 하나를 골라 해결해요.',
    keys: [
      ['클릭 / E', '떠 있는 홀로그램 화면을 눌러 업무 알림함 열기'],
      ['마우스 클릭', '알림 고르기 → 업무 설명 → 미니게임 단계 → 결과 · 점수'],
      ['Esc / ×', '창 닫기'],
    ],
    tip: 'AI 추천을 그대로 믿지 마세요. 서류와 현장을 직접 확인하고 이유를 말할 수 있어야 해요. 모두 처리하면 하루가 저물어요.',
  },
  REQUEST: {
    title: '홀로 협상실',
    goal: '협상 상대의 가격 · 납품 날짜 · 품질 조건을 확인하고 꼭 필요한 조건을 정리해요.',
    keys: [
      ['E', '조작대 앞에 서서 누르면 협상 시작(퀘스트 창 열기)'],
      ['마우스 클릭', '업무 설명 읽기 → 검토(조건 고르기 미니게임) → 회의 결과 정리'],
      ['Esc / ×', '회의 창 닫기'],
    ],
    tip: '각 참석자가 꼭 필요하다고 한 조건을 놓치지 말고 정리해요.',
  },
  SUPPLY: {
    title: '원격 로봇 작전실',
    goal: '포드에 서서 창고 · 현장의 로봇 나르미를 원격으로 조종해요.',
    keys: [
      ['E / 클릭', '포드 안에서 누르면 장갑 · VR 헤드셋 착용 → 원격조종'],
      ['클릭 / E', '옆벽 상태 화면 → 퀘스트 3 창 (VR 접속)'],
    ],
    tip: '정면 큰 화면에 로봇이 보는 현장 영상이 나와요.',
  },
  ROBOT_GUIDE: {
    title: '안내 로봇 나르미',
    goal: '나르미에게 부스 위치를 안내받아요.',
    keys: [
      ['클릭 / E', '나르미를 바라보고 가까이(약 2 m)에서 누르면 대화'],
      ['마우스 클릭', '[번호표 받기] 누르기'],
    ],
    tip: '처음이라면 나르미에게 먼저 말을 걸어 보세요.',
  },
  INFO_KIOSK: {
    title: '안내 키오스크',
    goal: '체험관 구조를 확인해요.',
    keys: [['클릭 / E', '키오스크 화면 누르기']],
    tip: '북쪽은 AI 조달 관제실, 서쪽은 홀로 협상실, 동쪽은 원격 로봇 작전실이에요. 정문 앞 거울로 내 모습(달이)도 볼 수 있어요.',
  },
  TELEOP_ZONE: {
    title: 'VR 원격조종 포드',
    goal: '헬멧을 쓰고 창고나 본관의 로봇 나르미를 원격으로 조종해요.',
    keys: [
      ['E / 클릭', '포드 안에서 누르면 원격조종 시작'],
      ['포드 A', '스마트 비축 창고의 나르미'],
      ['포드 B', '본관의 나르미'],
    ],
    tip: '원격조종 중에는 조작법이 바뀌어요. 시작한 뒤 I 키로 다시 확인하세요.',
  },
  teleop: {
    title: '원격조종 중 (로봇 나르미)',
    goal: '로봇을 움직여 창고 · 현장을 직접 확인해요.',
    keys: [
      ['W A S D', '시선 기준으로 로봇 이동'],
      ['마우스', '시선 돌리기 (헬멧 HUD)'],
      ['클릭 / F', '바라보는 물품 집기 · 내려놓기 (창고 물품 전부)'],
      ['휠', '들고 있는 물품 높이 올리기 / 내리기'],
      ['V', '로봇 눈(1인칭 HUD) ↔ 뒤에서 보기'],
      ['Q / Esc', '원격조종 끝내고 포드로 돌아가기'],
    ],
    tip: 'AI가 센 숫자를 그대로 믿지 말고, 가려진 곳까지 직접 가서 확인해요.',
  },
  panel: {
    title: '업무 화면',
    goal: '화면의 내용을 읽고 결정해요.',
    keys: [
      ['마우스 클릭', '버튼 누르기 (지금은 마우스 잠금이 풀려 있어요)'],
      ['Esc / ×', '화면 닫고 체험관으로 돌아가기'],
    ],
    tip: '결정하기 전에 근거를 확인하세요. 결정과 이유는 기록에 남아요.',
  },
};

export class HelpCard {
  constructor() {
    this.btn = document.createElement('button');
    this.btn.id = 'help-btn';
    this.btn.type = 'button';
    this.btn.setAttribute('aria-label', '조작법 보기');
    this.btn.innerHTML = '<span class="i">i</span><span class="lbl">조작법 <kbd>I</kbd></span>';
    this.card = document.createElement('aside');
    this.card.id = 'help';
    this.card.className = 'hidden';
    this.card.setAttribute('role', 'dialog');
    this.card.setAttribute('aria-label', '조작법');
    document.body.append(this.btn, this.card);

    this.btn.addEventListener('click', (e) => { e.stopPropagation(); this.toggle(); });
    this.card.addEventListener('click', (e) => { if (e.target.closest('[data-help-close]')) this.toggle(false); });

    this.context = null;
    this.seen = new Set(['hall']);
    this.setContext('hall');
  }

  get isOpen() { return !this.card.classList.contains('hidden'); }

  toggle(force) {
    const open = force ?? !this.isOpen;
    this.card.classList.toggle('hidden', !open);
    this.btn.classList.toggle('on', open);
    if (open) this.btn.classList.remove('pulse');
  }

  // key: 'hall' | 'panel' | 'teleop' | 부스 id(AI_REVIEW, REQUEST, ...) | 'TELEOP_ZONE'
  setContext(key) {
    const k = HELP[key] ? key : 'hall';
    if (k === this.context) return;
    this.context = k;
    if (!this.seen.has(k)) {
      this.seen.add(k);
      if (!this.isOpen) this.btn.classList.add('pulse'); // 처음 온 곳이면 ⓘ가 깜빡여 알려 줌
    }
    this.render();
  }

  render() {
    const h = HELP[this.context];
    const rows = h.keys.map(([key, desc]) => `<li><kbd>${key}</kbd><span>${desc}</span></li>`).join('');
    this.card.innerHTML = `
      <header><span class="i">i</span><h3>${h.title}</h3><button type="button" data-help-close aria-label="닫기">×</button></header>
      <p class="goal">${h.goal}</p>
      <ul>${rows}</ul>
      <p class="tip">💡 ${h.tip}</p>
      <p class="foot"><kbd>I</kbd> 조작법 열기 · 닫기</p>`;
  }
}

// 지금 상황을 조작법 카드 키로 바꾼다
export function helpContext({ teleop, panelOpen, panelOwner, zone, hoverOwner }) {
  if (teleop) return 'teleop';
  if (panelOpen) return panelOwner && HELP[panelOwner] ? panelOwner : 'panel';
  if (zone && /TELEOP/.test(zone)) return 'TELEOP_ZONE';
  if (zone && HELP[zone]) return zone;
  if (hoverOwner && HELP[hoverOwner]) return hoverOwner;
  return 'hall';
}
