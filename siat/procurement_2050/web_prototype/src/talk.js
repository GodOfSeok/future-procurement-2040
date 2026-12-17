import * as THREE from 'three';

// 첫 출근 인수인계 대화: 엘리베이터 문이 열리면 나르미가 바로 앞에 서서 먼저 말을 걸며 업무를 알려 준다.
//  - 나르미는 플레이어 앞 WAIT_OFFSET m에 서서 플레이어 쪽을 바라보고(robot.hold), 대화가 끝나면 다시 순찰한다(robot.release)
//  - 첫 출근 안내라 건너뛸 수 없다. 대화 중에는 걷지 않고(main.js가 이동 입력을 막는다) 나르미를 보며 듣는다.
//    저절로 넘어가지 않는다. → · E · Enter · 클릭으로 다음 줄, ←로 앞 줄로 돌아간다(main.js)
//  - 나르미는 안내 로봇이라 합니다체로 말한다
// 한 줄은 두 줄 이하로 짧게. 용어는 시작 화면(intro.js)이 먼저 설명하고, 퀘스트 안내는 길안내 카드가 이어 받는다.
// 오늘의 목표는 여기서 알려 준다: goal이 있는 줄부터 왼쪽 위에 '오늘의 목표' 카드가 뜨고(대화가 끝날 때까지),
// goal 값(big · s1 · s2 · s3 · ai · time)에 해당하는 칸이 주황으로 켜진다. goal이 없는 뒷줄에서는 카드 전체가 밝게 보인다.
const LINES = [
  { say: '안녕하십니까, 달이님! 저는 안내 로봇 나르미입니다. 첫 출근을 환영합니다!' },
  { say: '이곳은 조달청 32층 체험관입니다. 오늘부터 달이님은 이곳의 신입 조달 담당자입니다.' },
  { say: '조달청은 학교 · 시청 같은 공공기관에 필요한 물건과 공사를 대신 구매하고, 위기에 대비해 원자재를 비축하는 기관입니다.' },
  { say: '오늘의 목표를 알려 드리겠습니다. 오늘 생긴 일 8건을 처리하고 무사히 퇴근하는 것입니다.', goal: 'big' },
  { say: '먼저 북쪽 AI 조달 관제실의 업무 알림함에서 처리할 일을 하나 고릅니다.', goal: 's1' },
  { say: '다음으로 서류 · 현장 · 관계자 의견을 직접 확인합니다. 미니게임으로 검토하는 단계입니다.', goal: 's2' },
  { say: '마지막으로 낙찰 · 방출 · 승인 같은 최종 판단을 내리면 점수가 매겨집니다.', goal: 's3' },
  { say: '2040년에는 AI가 먼저 검토합니다. 그러나 AI도 틀릴 수 있으므로, 근거를 확인하고 결정하는 일은 반드시 사람이 해야 합니다.', goal: 'ai' },
  { say: '업무를 하나 끝낼 때마다 시간이 흐릅니다. 8건을 모두 끝내면 퇴근 시간입니다.', goal: 'time' },
  { say: '화면 위쪽 길안내가 AI 조달 관제실 → 홀로 협상실 → 원격 로봇 작전실 순서로 갈 곳을 안내합니다.' },
  { say: '조작법은 I, 조달청 소개는 G 키로 언제든 볼 수 있습니다. 궁금한 점이 있으면 저에게 말을 걸어 주십시오.' },
  { say: '왼쪽 벽의 거울도 확인해 보십시오. 거울에 비친 모습이 오늘부터 이곳의 담당자입니다.' },
  { say: '이제 출발하겠습니다. 길안내를 따라 AI 조달 관제실로 이동하십시오.' },
];
const GOAL_HTML = `<h2><i class="pxi pxi-narmi"></i>오늘의 목표</h2>
  <p class="goal-big" data-goal="big">‘오늘 생긴 일’ <b>8건</b> 처리 후 퇴근</p>
  <ol class="goal-steps">
    <li data-goal="s1"><b>고르기</b><span>AI 조달 관제실 업무 알림함에서 일을 고른다</span></li>
    <li data-goal="s2"><b>검토하기</b><span>서류 · 현장 · 의견을 직접 확인한다 (미니게임)</span></li>
    <li data-goal="s3"><b>결정하기</b><span>낙찰 · 방출 · 승인 같은 최종 판단 → 점수</span></li>
  </ol>
  <p class="goal-note" data-goal="ai"><b>AI도 틀릴 수 있다.</b> 결정은 사람의 몫이다.</p>
  <p class="goal-note sub" data-goal="time">업무를 끝낼수록 시간이 흐른다. 8건을 다 끝내면 퇴근이다.</p>`;
// 나르미는 플레이어 앞 WAIT_OFFSET m에 서서 기다린다(엘리베이터 문이 열리면 바로 보이는 자리)
const WAIT_OFFSET = 3.3;

export class HandoverTalk {
  constructor({ robot, player, onDone }) {
    this.robot = robot;
    this.player = player;
    this.onDone = onDone;
    this.active = false;
    this.begun = false;
    this.i = 0;

    this.el = document.createElement('div');
    this.el.id = 'talk';
    this.el.className = 'hidden';
    this.el.innerHTML = '<i class="pxi pxi-narmi"></i><span class="who">나르미</span><p></p><small><span class="talk-no"></span><kbd>←</kbd> 이전 · <kbd>→</kbd> <kbd>E</kbd> 다음</small>';
    document.body.appendChild(this.el);
    this.text = this.el.querySelector('p');
    this.no = this.el.querySelector('.talk-no');

    this.goal = document.createElement('div');
    this.goal.id = 'talk-goal';
    this.goal.className = 'intro-card hidden'; // 카드 모양은 시작 화면과 같다(intro.css)
    this.goal.innerHTML = GOAL_HTML;
    document.body.appendChild(this.goal);
    this.goalParts = [...this.goal.querySelectorAll('[data-goal]')];
  }

  // 나르미를 플레이어 바로 앞에 세워 둔다(엘리베이터 문이 열리기 전). 말은 begin()부터
  start() {
    const f = new THREE.Vector3(-Math.sin(this.player.yaw), 0, -Math.cos(this.player.yaw));
    const wait = this.player.feet.clone().addScaledVector(f, WAIT_OFFSET);
    // 플레이어를 마주 보는 방향 = 플레이어 바라보는 방향의 반대
    this.robot.hold(wait, Math.atan2(f.x, f.z));
    this.active = true;
    this.begun = false;
    this.i = 0;
  }

  begin() {
    if (!this.active || this.begun) return;
    this.begun = true;
    this.show();
    document.body.classList.add('talking');
  }

  show() {
    const line = LINES[this.i];
    this.text.textContent = line.say;
    this.no.textContent = `${this.i + 1} / ${LINES.length}`;
    this.el.classList.remove('hidden'); // 대화창은 움직임 없이 그 자리에 바로 뜬다
    // 오늘의 목표 카드: 처음 goal 줄부터 끝까지 남고(←로 그 앞까지 돌아가면 다시 숨는다), 지금 말하는 칸만 켠다
    const seen = LINES.slice(0, this.i + 1).some((l) => l.goal);
    if (seen && this.goal.classList.contains('hidden')) this.goal.classList.replace('hidden', 'show');
    else if (!seen) this.goal.classList.add('hidden');
    this.goal.classList.toggle('focus', !!line.goal);
    for (const el of this.goalParts) el.classList.toggle('on', el.dataset.goal === line.goal);
  }

  next() {
    if (!this.active || !this.begun) return;
    if (++this.i >= LINES.length) return this.finish();
    this.show();
  }

  prev() {
    if (!this.active || !this.begun || this.i === 0) return;
    this.i -= 1;
    this.show();
  }

  finish() {
    this.active = false;
    this.el.classList.add('hidden');
    this.goal.classList.add('hidden');
    document.body.classList.remove('talking');
    this.robot.release();
    this.onDone?.();
  }
}
