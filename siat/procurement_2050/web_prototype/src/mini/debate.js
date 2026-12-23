import './design-meeting.css';
import { DESIGN_MEETING } from './design-meeting-model.js';

// 임무 3: 시간 압박 없이 설계를 변경하고, 근거를 확인한 뒤 예산과 필수 시설을 지킨다.
// 금액과 수요는 가상 사례다. 기존 회의 게임과 같은 start/stop 인터페이스를 유지한다.
export function createDebateGame({ body, onComplete, cases = {} }) {
  const { place = '청소년수련관', total = 250, limit = 220 } = cases.support ?? {};
  const target = total - limit;
  const facade = Math.round(target * 14 / 30), hall = Math.round(target / 3);
  const costs = { facade, hall, garden: target - facade - hall, access: Math.round(target * .4) };
  const sports = place.includes('체육');
  const room = sports ? '활동실' : '공연장', unit = sports ? '㎡' : '석';
  const speakers = { architect: '설계사', city: '시청 담당자', citizen: '시민 대표' };
  const quotes = {
    architect: '외벽 장식을 줄여도 구조와 내구성은 같습니다. 옥상에는 벤치와 작은 화단을 남겨 휴식 공간을 유지할 수 있어요.',
    city: sports ? '활동실은 동시에 최대 240㎡를 사용합니다. 300㎡면 프로그램을 운영할 수 있어요.' : '가장 큰 행사도 참석자가 약 240명입니다. 300석이면 청소년 공연과 지역 행사를 충분히 열 수 있어요.',
    citizen: '휠체어 이용자도 모든 층을 이용해야 해요. 엘리베이터와 경사로는 이번 설계의 필수 조건입니다. 장식 비용과 바꿔 생각하면 안 돼요.',
  };
  let root, state, active = false;
  const saving = () => Object.keys(costs).reduce((sum, id) => sum + (state.choices[id] ? costs[id] : 0), 0);
  function start() {
    stop();
    active = true;
    state = { choices: {}, asked: new Set(), person: null, done: false };
    body.innerHTML = DESIGN_MEETING;
    root = body.querySelector('.design-meeting');
    root.querySelector('.eyebrow').textContent = '업무 3 · 조달지원사업';
    root.querySelector('.mission-line>span:last-child').textContent = `${place}, 필요한 시설을 지키면서 ${target}억 원을 줄여 주세요.`;
    root.querySelector('.stage-heading>span').textContent = `공유 화면 · ${place} 설계안`;
    root.querySelector('.budget-goal').innerHTML = `예산 한도 <b>${limit}억</b><br><span class="budget-gap"></span>`;
    root.querySelector('.limit-mark').style.left = `${limit / total * 100}%`;
    root.querySelector('.model-name').textContent = place;
    root.querySelector('[data-choice=hall] b').textContent = `${room} 600${unit} → 300${unit}`;
    root.querySelector('[data-choice=hall] .proposal-note').textContent = `${room} 규모를 줄여도 실제 이용 수요를 충족할까요?`;
    root.querySelector('.model-caption').textContent = '변경안 선택 → 참석자 질문 → 예산·필수 시설 확인';
    root.querySelector('.speaker').textContent = '나르미 · 회의 안내';
    root.querySelector('.quote').textContent = '변경안을 골라 보세요. 참석자를 누르면 비용과 이용 계획, 꼭 필요한 시설에 대해 질문할 수 있어요.';
    root.querySelector('.outcome').insertAdjacentHTML('beforebegin', '<div class="design-feedback" role="status" hidden></div>');
    // 게임 안의 아이콘은 정적 템플릿에도 보이게 문자로 표시한다.
    root.querySelectorAll('[data-lucide]').forEach(el => { el.textContent = el.dataset.lucide === 'shield-check' ? '✓' : '…'; });
    body.addEventListener('click', click);
    update();
  }
  function stop() { active = false; body.removeEventListener('click', click); }
  function update() {
    const budget = total - saving();
    root.querySelector('.current-budget').innerHTML = `${budget}<span>억 원</span>`;
    const gap = root.querySelector('.budget-gap');
    gap.textContent = budget > limit ? `${budget - limit}억 초과` : `한도 이내 · ${saving()}억 절감`;
    gap.style.color = budget > limit ? '#a04b23' : 'var(--green)';
    const fill = root.querySelector('.budget-fill');
    fill.style.width = `${budget / total * 100}%`;
    fill.style.background = budget > limit ? 'var(--orange)' : 'var(--green)';
    root.querySelector('.facade').style.opacity = state.choices.facade ? '0' : '1';
    root.querySelector('.garden').style.opacity = state.choices.garden ? '.15' : '1';
    root.querySelector('.ramp').style.opacity = state.choices.access ? '0' : '1';
    root.querySelector('.hall-wing').style.transform = state.choices.hall ? 'scale(.75,1)' : 'scale(1,1)';
    root.querySelector('.model-label').textContent = `${room} ${state.choices.hall ? 300 : 600}${unit}`;
    root.querySelectorAll('[data-choice]').forEach(button => {
      const id = button.dataset.choice;
      button.disabled = state.done;
      button.setAttribute('aria-pressed', String(!!state.choices[id]));
      button.querySelector('.proposal-head>span').textContent = `−${costs[id]}억`;
      button.querySelector('.choice-state').textContent = state.choices[id] ? '✓ 변경안 반영 중 · 다시 누르면 취소' : '설계에 반영하기';
    });
    root.querySelectorAll('[data-person]').forEach(button => {
      const id = button.dataset.person;
      button.setAttribute('aria-pressed', String(state.person === id));
      button.querySelector('small').textContent = state.asked.has(id) ? '✓ 의견 확인' : { architect: '변경 비용 질문', city: '이용 계획 질문', citizen: '필요한 시설 질문' }[id];
    });
    if (state.person) {
      root.querySelector('.speaker').textContent = speakers[state.person];
      root.querySelector('.quote').textContent = quotes[state.person];
    }
    const safety = root.querySelector('.safety');
    safety.style.color = state.choices.access ? '#a04b23' : 'var(--green)';
    safety.querySelector('span').textContent = state.choices.access ? '접근성 시설 제외 · 시민 의견을 확인하세요' : '안전·접근성 시설 유지 중';
    root.querySelector('.confirm').disabled = state.done;
  }
  function confirm() {
    const budget = total - saving(), problems = [];
    if (budget > limit) problems.push(`사업비가 ${budget - limit}억 원 초과했어요. 다른 변경안도 살펴보세요.`);
    if (state.choices.access) problems.push('엘리베이터·경사로는 필수 시설입니다. 해당 변경을 취소하고 다른 항목에서 줄여 주세요.');
    const feedback = root.querySelector('.design-feedback');
    feedback.hidden = !problems.length;
    feedback.textContent = problems.join(' ');
    if (problems.length) { feedback.scrollIntoView({ block: 'nearest' }); return; }
    state.done = true;
    update();
    const score = 85 + state.asked.size * 5;
    const outcome = root.querySelector('.outcome');
    outcome.hidden = false;
    outcome.innerHTML = `<strong>회의 합의 완료 · ${score}점 / 100</strong><p class="design-after"></p><div class="design-score">사업비 ${total} → ${budget}억 · ${saving()}억 절감 · 의견 확인 ${state.asked.size}/3명</div><p>예산·필수 시설을 맞추면 85점, 참석자 의견을 확인하면 한 명당 5점을 더 받아요.</p><button type="button" data-design-again>설계 다시 해 보기</button>`;
    outcome.querySelector('.design-after').textContent = `6개월 뒤 · ${place} 공사가 예산 ${limit}억 원 안에서 진행됩니다. ${room}은 실제 수요를 충족하고, 엘리베이터와 경사로도 유지됐어요.`;
    outcome.scrollIntoView({ block: 'nearest' });
    onComplete?.(score, `${place} 설계 합의 · ${saving()}억 절감 · 접근성 유지 · 참석자 ${state.asked.size}/3명 의견 확인`);
  }
  function click(event) {
    if (!active) return;
    const button = event.target.closest('button');
    if (!button || !root.contains(button) || button.disabled) return;
    if (button.hasAttribute('data-design-again')) return start();
    if (button.dataset.choice && !state.done) {
      const id = button.dataset.choice;
      state.choices[id] = !state.choices[id];
      root.querySelector('.design-feedback').hidden = true;
      update();
    } else if (button.dataset.person) {
      state.person = button.dataset.person;
      if (!state.done) state.asked.add(state.person);
      update();
    } else if (button.classList.contains('confirm') && !state.done) confirm();
  }
  return { start, stop };
}
