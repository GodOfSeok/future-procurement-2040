// 설계 변경 회의 화면. 사례와 선택 상태는 debate.js에서 갱신한다.
export const DESIGN_MEETING = `<div class="design-meeting">
  <header class="meeting-top"><div><span class="eyebrow">업무 3 · 조달지원사업</span><h2>설계 변경 회의</h2></div><span class="sample">시간 제한 없음</span></header>
  <div class="mission-line"><span class="step">오늘의 안건</span><span>청소년수련관, 필요한 시설을 지키면서 <b>30억 원을 줄여 주세요.</b></span></div>
  <div class="meeting-layout">
    <main class="design-stage">
      <div class="stage-heading"><span>공유 화면 · 청소년수련관 설계안</span><span class="live">● 변경 내용 실시간 반영</span></div>
      <div class="model-wrap">
        <svg class="building" viewBox="0 0 600 340" role="img" aria-label="선택한 설계 변경에 따라 외벽 장식, 공연장 규모, 옥상 정원과 경사로가 바뀌는 건물 모형">
          <defs><pattern id="plan-grid" width="32" height="16" patternUnits="userSpaceOnUse"><path d="M32 0H0V16" fill="none" stroke="#c6d6d5" stroke-width=".6"/></pattern></defs>
          <ellipse cx="308" cy="284" rx="244" ry="39" fill="#c8d7cf" opacity=".5"/>
          <path d="M30 230L300 100L575 230L310 333Z" fill="url(#plan-grid)"/>
          <g class="hall-wing">
            <polygon points="335,157 452,97 555,153 440,215" fill="#c6d9d8" stroke="#3e5b64" stroke-width="2"/>
            <polygon points="335,157 440,215 440,282 335,224" fill="#a7bdbd" stroke="#3e5b64" stroke-width="2"/>
            <polygon points="440,215 555,153 555,222 440,282" fill="#eef0dc" stroke="#3e5b64" stroke-width="2"/>
            <path d="M456 230L535 187M456 245L535 202" stroke="#537a86" stroke-width="9"/>
            <text x="474" y="159" transform="rotate(-28 474 159)" class="model-label">공연장 600석</text>
          </g>
          <g>
            <polygon points="115,143 290,56 430,130 254,221" fill="#eff2e7" stroke="#3e5b64" stroke-width="2"/>
            <polygon points="115,143 254,221 254,291 115,215" fill="#b8cbcc" stroke="#3e5b64" stroke-width="2"/>
            <polygon points="254,221 430,130 430,201 254,291" fill="#f6f0d9" stroke="#3e5b64" stroke-width="2"/>
            <polygon points="142,160 231,210 231,238 142,189" fill="#4c7785"/>
            <polygon points="275,224 408,155 408,180 275,248" fill="#4c7785"/>
            <path d="M159 169V198M185 183V212M210 197V225M300 212V236M330 196V221M361 180V205M391 165V190" stroke="#d6e5dd" stroke-width="4"/>
            <g class="facade"><path d="M125 199L125 218M137 206L137 225M149 213L149 232M161 220L161 239M173 227L173 246M185 234L185 253M197 241L197 260M209 248L209 267M221 255L221 274M233 262L233 281" stroke="#b38c4a" stroke-width="6"/></g>
            <g class="garden"><polygon points="160,139 282,79 380,131 257,193" fill="#88ad7e"/><path d="M194 135L281 93L346 128L257 172Z" fill="#b8cd97"/><circle cx="207" cy="135" r="13" fill="#547e63"/><circle cx="292" cy="116" r="14" fill="#547e63"/><circle cx="298" cy="153" r="11" fill="#547e63"/><circle cx="245" cy="153" r="12" fill="#6f9567"/></g>
            <g class="ramp"><polygon points="303,268 328,255 380,285 353,300" fill="#77b7ac" stroke="#3e5b64" stroke-width="2"/><path d="M307 259L358 288M325 249L377 278" stroke="#3e5b64" stroke-width="2"/></g>
            <text x="256" y="312" class="model-name">청소년수련관</text>
          </g>
        </svg>
        <span class="model-caption">설계 변경안을 누르면 모형이 달라집니다</span>
      </div>
      <div class="budget-row" aria-live="polite"><div><span>현재 사업비</span><strong class="current-budget">250<span>억 원</span></strong></div><div class="budget-goal">예산 한도 <b>220억</b><br><span class="budget-gap">30억 초과</span></div></div>
      <div class="budget-track"><div class="budget-fill"></div><span class="limit-mark"></span></div>
      <div class="participants" aria-label="참석자에게 질문하기">
        <button type="button" data-person="architect" class="person cursor-interaction"><span class="avatar">👷</span><span>설계사<small>변경 비용 질문</small></span><i data-lucide="message-circle" aria-hidden="true"></i></button>
        <button type="button" data-person="city" class="person cursor-interaction"><span class="avatar">🧑‍💼</span><span>시청 담당자<small>이용 계획 질문</small></span><i data-lucide="message-circle" aria-hidden="true"></i></button>
        <button type="button" data-person="citizen" class="person cursor-interaction"><span class="avatar">🧑‍🦽</span><span>시민 대표<small>필요한 시설 질문</small></span><i data-lucide="message-circle" aria-hidden="true"></i></button>
      </div>
      <div class="speech" aria-live="polite"><b class="speaker">시청 담당자</b><p class="quote">“예산은 220억 원입니다. 청소년들이 실제로 쓸 공간은 꼭 남겨 주세요.”</p></div>
    </main>
    <aside class="proposal-panel"><div class="proposal-title"><span class="eyebrow">내가 회의 진행자</span><h3>어디를 바꿀까요?</h3><p>변경안을 선택하고, 참석자에게 물어보세요.</p></div>
      <button type="button" class="proposal cursor-interaction" data-choice="facade" aria-pressed="false"><span class="proposal-head"><b>외벽 장식 → 기본 마감</b><span>−14억</span></span><span class="proposal-note">금색 장식을 줄이고 같은 내구성의 마감재 사용</span><span class="choice-state">변경안 살펴보기</span></button>
      <button type="button" class="proposal cursor-interaction" data-choice="hall" aria-pressed="false"><span class="proposal-head"><b>공연장 600석 → 300석</b><span>−10억</span></span><span class="proposal-note">공연장을 줄여도 실제 이용 인원을 수용할까요?</span><span class="choice-state">변경안 살펴보기</span></button>
      <button type="button" class="proposal cursor-interaction" data-choice="garden" aria-pressed="false"><span class="proposal-head"><b>옥상 정원 → 기본 휴게 공간</b><span>−6억</span></span><span class="proposal-note">대형 조경 대신 벤치와 작은 화단 유지</span><span class="choice-state">변경안 살펴보기</span></button>
      <button type="button" class="proposal cursor-interaction" data-choice="access" aria-pressed="false"><span class="proposal-head"><b>엘리베이터·경사로 제외</b><span>−12억</span></span><span class="proposal-note">설비 비용은 줄지만, 이용에 문제가 없을까요?</span><span class="choice-state">변경안 살펴보기</span></button>
      <div class="decision"><div class="safety" aria-live="polite"><i data-lucide="shield-check" aria-hidden="true"></i><span>안전·접근성 시설 유지 중</span></div><button type="button" class="confirm cursor-interaction">이 설계안으로 회의 마무리 <span>→</span></button></div>
    </aside>
  </div>
  <div class="outcome" aria-live="polite" hidden></div>
  <footer class="meeting-bottom"><span>시간 제한 없음 · 질문하고 결정하는 회의</span><span>설명용 가상 사례 · 금액은 예시</span></footer>
</div>
`;
