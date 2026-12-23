import * as THREE from 'three';
import { BIDS, PROJECT, EXHIBITS, KIOSK_DETAIL } from './screens.js';

// 화면 중앙 레이캐스트 → clickable SCREEN_* / BTN_* (최대 2 m)
// 단, 플레이어가 같은 booth_id의 TRG_INTERACT_* 안에 있을 때만 조작 가능.
// 로봇(type "physical_ai")은 트리거 없이 몸체를 바라보고 interact 앵커의 max_distance_m 안이면 조작 가능.
// 구역 동작(app.zoneActions[zone]): 레이가 아무것도 맞히지 않아도 트리거 안에서 E/클릭으로 실행(예: VR 원격조종 포드).

// 2040 3부스: 북쪽 AI 조달 관제실(컴퓨터 업무) / 서쪽 홀로 협상실 / 동쪽 원격 로봇 작전실(VR)
export const BOOTH_TITLE = { AI_REVIEW: 'AI 조달 관제실', REQUEST: '홀로 협상실', SUPPLY: '원격 로봇 작전실', ROBOT_GUIDE: '나르미', TELEOP: '원격 로봇 작전실' };

function ownerId(obj) {
  for (let o = obj; o; o = o.parent) {
    // 로비 전시 화면·업무 진행 현황판은 부스가 아니라 'EXHIBIT'(트리거 없이 거리만으로 조작)
    if (/^exhibit_|^work_progress$|^kiosk_/.test(o.userData.ui_slot ?? '')) return 'EXHIBIT';
    // VR 스테이션(TELEOP)은 원격 로봇 작전실(SUPPLY) 부스 안에 있다
    if (o.userData.booth_id) return o.userData.booth_id === 'TELEOP' ? 'SUPPLY' : o.userData.booth_id;
    if (o.userData.type === 'physical_ai') return 'ROBOT_GUIDE';
  }
  return null;
}

const SEATED_REACH = 7; // 앉은 자리에서 누를 수 있는 그 부스 화면까지 거리(m)

export class Interaction {
  constructor({ camera, hall, robots = [], world, ui, app }) {
    this.camera = camera;
    this.world = world;
    this.ui = ui;
    this.app = app;
    this.raycaster = new THREE.Raycaster();
    this.raycaster.far = 2.0;
    this.center = new THREE.Vector2(0, 0);
    this.hover = null; // { object, owner, distance }
    this.zone = null;
    this.open = false;
    this.log = [];

    this.clickables = [];
    const collect = (root) => root.traverse((o) => {
      if (o.isMesh && o.userData.clickable && /^(SCREEN|BTN)_/.test(o.name)) this.clickables.push(o);
    });
    collect(hall);
    // 로봇은 몸체 전체가 조작 대상(충돌 메시 제외)
    for (const r of robots) r.root.traverse((o) => { if (o.isMesh && o.visible && !o.userData.collider) this.clickables.push(o); });

    // ANCHOR_INTERACT_*의 max_distance_m를 booth별로 읽는다
    this.maxDistance = {};
    hall.traverse((o) => {
      if (o.userData.type === 'interact') this.maxDistance[o.userData.booth_id || o.userData.target] = o.userData.max_distance_m ?? 2;
    });
    if (robots[0]) this.maxDistance.ROBOT_GUIDE = robots[0].interactAnchor?.userData.max_distance_m ?? 2;
    this.maxDistance.EXHIBIT = 5; // 큰 벽 화면은 조금 떨어져서도 누를 수 있게
    this.raycaster.far = Math.max(2, SEATED_REACH, ...Object.values(this.maxDistance)) + 4; // 3인칭 카메라 팔 길이만큼 여유(거리는 눈에서 잰다)

    ui.panel.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-action]');
      if (btn && !btn.disabled) this.onPanelAction(btn.dataset.action, { ...btn.dataset, el: btn });
    });
  }

  // bodyPoint: 캡슐 중간 높이의 월드 점, eye: 플레이어 눈(3인칭이면 카메라가 아니라 눈에서 거리를 잰다)
  update(bodyPoint, eye = this.camera.position) {
    const trg = this.world.triggerAt(bodyPoint);
    // 구역 동작이 걸린 앵커(VR 포드·부스 VR 공간)를 가리키는 트리거는 booth_id가 있어도 앵커가 구역 키다
    const actionKey = trg?.data.anchor && this.app.zoneActions?.[trg.data.anchor] ? trg.data.anchor : null;
    this.zone = trg ? (actionKey || trg.data.booth_id || trg.data.target || trg.data.anchor) : null;
    this.zoneAction = (this.zone && this.app.zoneActions?.[this.zone]) || null;
    if (this.zone !== this.lastZone) { this.lastZone = this.zone; this.app.onZone?.(this.zone); }

    this.hover = null;
    if (!this.open) {
      this.raycaster.setFromCamera(this.center, this.camera);
      const hits = this.raycaster.intersectObjects(this.clickables, false);
      for (const h of hits) {
        const owner = ownerId(h.object);
        // 회의실 의자에 앉아 있으면 그 부스 화면은 앉은 자리에서(조금 멀어도) 누를 수 있다
        const seatBooth = this.app.seatedBooth?.();
        const maxD = owner === seatBooth ? SEATED_REACH : this.maxDistance[owner] ?? 2;
        if (h.point.distanceTo(eye) > maxD) continue;
        // 부스는 트리거 안에서만, 로봇은(트리거 없음) 거리만으로 판정
        const allowed = owner === 'ROBOT_GUIDE' || owner === 'EXHIBIT' || owner === this.zone || owner === seatBooth;
        this.hover = { object: h.object, owner, distance: h.distance, allowed };
        break;
      }
    }

    const ui = this.ui;
    const active = this.hover?.allowed;
    ui.crosshair.classList.toggle('active', !!active);
    if (this.zoneAction && !active && !this.open) {
      // 구역 동작이 우선: VR 공간 안에서 상태 화면 등 다른 부스 화면을 보고 있어도 VR 진입 안내를 띄운다
      ui.prompt.classList.remove('hidden');
      ui.prompt.innerHTML = `${keyFor(this.zone)} ${this.zoneAction.label}`;
      ui.crosshair.classList.add('active');
    } else if (this.hover && !this.open) {
      ui.prompt.classList.remove('hidden');
      ui.prompt.innerHTML = active
        ? `${keyFor(this.hover.owner)} ${labelFor(this.hover.object, this.hover.owner)}`
        : `${BOOTH_TITLE[this.hover.owner] ?? ''} 부스 앞 조작 구역으로 들어오세요`;
    } else if (this.zoneAction && !this.open) {
      ui.prompt.classList.remove('hidden');
      ui.prompt.innerHTML = `<kbd>클릭 / E</kbd> ${this.zoneAction.label}`;
      ui.crosshair.classList.add('active');
    } else {
      ui.prompt.classList.add('hidden');
    }
    ui.zone.classList.toggle('hidden', !this.zone || this.open);
    if (this.zone) ui.zone.textContent = `조작 구역: ${this.zoneAction?.zoneName ?? BOOTH_TITLE[this.zone] ?? this.zone}`;
  }

  hide() {
    this.hover = null;
    this.ui.prompt.classList.add('hidden');
    this.ui.zone.classList.add('hidden');
    this.ui.crosshair.classList.remove('active');
  }

  tryActivate() {
    if (this.open) return false;
    if (this.zoneAction && !this.hover?.allowed) { this.zoneAction.run(); return true; }
    if (!this.hover?.allowed) return false;
    this.openPanel(this.hover.owner, this.hover.object.name);
    return true;
  }

  openPanel(owner, sourceName) {
    this.open = true;
    this.source = sourceName;
    this.panelOwner = owner; // ⓘ 조작법 카드가 어느 부스 화면인지 알기 위해
    this.ui.panelBody.innerHTML = this.renderPanel(owner, sourceName);
    this.app.onPanelOpen?.();
    // 화면(SCREEN_/BTN_)을 눌렀으면 시점이 그 화면 속으로 들어간 뒤 전체 화면으로 뜬다
    const src = this.clickables.find((o) => o.name === sourceName && /^(SCREEN|BTN)_/.test(o.name));
    const token = (this.openToken = (this.openToken ?? 0) + 1);
    const show = () => {
      if (!this.open || token !== this.openToken) return;
      this.ui.panel.classList.toggle('full', !!src);
      this.ui.panel.classList.remove('hidden');
    };
    if (src && this.app.zoomInto) this.app.zoomInto(src).then(show); else show();
  }

  closePanel() {
    if (!this.open) return;
    this.app.quests?.stopTimer();
    this.open = false;
    this.ui.panel.classList.add('hidden');
    this.ui.panel.classList.remove('full');
    this.app.zoomOut?.();
    this.app.onPanelClose?.();
  }

  onPanelAction(action, data = {}) {
    const st = this.app.aiState;
    if (action === 'close') return this.closePanel();
    if (this.app.quests?.onAction(action, data, this)) return; // 부스 퀘스트 · 미니게임
    if (action === 'approve' || action === 'return') {
      st.decision = action;
      this.pushLog(action === 'approve' ? `최종 승인 — 입찰 ${st.recommended}` : '반려 — 기준 재검토 요청');
      this.app.refreshAiScreens();
      this.ui.panelBody.querySelector('.result').textContent = action === 'approve'
        ? `입찰 ${st.recommended} 낙찰이 승인되었습니다. 감사 로그에 기록했습니다.`
        : '반려되었습니다. AI 평가가 재검토 대기열로 돌아갑니다.';
      return;
    }
    if (action === 'submit') {
      this.app.requestState.count += 1;
      this.app.refreshRequestScreens();
      this.ui.panelBody.querySelector('.result').textContent =
        `회의 결과 등록 — 회의록 2040-MTG-${String(this.app.requestState.count).padStart(4, '0')}. AI가 요약과 할 일 목록을 참석자에게 보냈습니다.`;
      return;
    }
    if (action === 'ticket') {
      this.ui.panelBody.querySelector('.result').textContent = `번호표 ${100 + Math.floor(Math.random() * 900)}번이 발급되었습니다.`;
    }
  }

  exhibitSlot(name) {
    return this.clickables.find((c) => c.name === name)?.userData.ui_slot ?? null;
  }

  pushLog(msg) {
    const t = new Date().toTimeString().slice(0, 8);
    this.app.aiState.log.unshift(`${t}  ${msg}`);
    this.app.aiState.log.length = Math.min(this.app.aiState.log.length, 9);
  }

  renderPanel(owner, sourceName) {
    const quest = this.app.quests?.renderPanel(owner, sourceName);
    if (quest) return quest;
    if (owner === 'AI_REVIEW') {
      const st = this.app.aiState;
      const sel = sourceName.match(/BID_([ABC])$/)?.[1];
      const rows = BIDS.map((b) => `
        <tr class="${b.id === sel ? 'sel' : ''} ${b.id === st.recommended ? 'rec' : ''}">
          <td>입찰 ${b.id} · ${b.company}</td><td>${b.price.toFixed(1)}억</td><td>${b.priceScore.toFixed(1)}</td>
          <td>${b.tech.toFixed(1)}</td><td>${b.delivery.toFixed(1)}</td><td>${b.esg.toFixed(1)}</td>
          <td><b>${b.total.toFixed(1)}</b></td></tr>`).join('');
      const flags = BIDS.filter((b) => b.flag).map((b) => `<span class="flag">입찰 ${b.id}: ${b.flag}</span>`).join(' · ');
      const decided = st.decision ? (st.decision === 'approve' ? '이미 승인됨' : '반려됨') : '';
      return `
        <h2>AI 입찰 비교 — A / B / C</h2>
        <p class="meta">${PROJECT} · 근거: ${sourceName}</p>
        <table>
          <thead><tr><th>입찰자</th><th>제안가</th><th>가격(40)</th><th>기술(35)</th><th>납기(15)</th><th>ESG(10)</th><th>종합</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
        <p class="note">AI는 가중치 기준으로 <b>입찰 ${st.recommended}</b>를 추천합니다. 위험 신호: ${flags || '없음'}.<br>
        최종 결정은 사람(담당 공무원)이 내리며, 결정과 근거는 감사 로그에 남습니다.</p>
        <div class="actions">
          <button class="reject" data-action="return">반려 (재검토)</button>
          <button class="approve" data-action="approve">승인 (최종 결재)</button>
        </div>
        <p class="result">${decided}</p>`;
    }
    if (owner === 'REQUEST') {
      // 화상회의·팀채팅 예시(가짜 참석자·대화)
      return `
        <h2>화상회의 — 공기질 센서 구매 조건 협의</h2>
        <p class="meta">시연용 예시 · 근거: ${sourceName}</p>
        <div class="form">
          <span>참석</span><b>나(조달청) · 세종시 행정복지센터 · 품질검사팀 · AI 비서</b>
          <span>안건</span><b>실내 공기질 센서 120세트 · 희망 납기 2040년 6월 말</b>
          <span>세종시</span><b>"측정 항목에 초미세먼지가 꼭 들어가야 해요."</b>
          <span>품질검사팀</span><b>"인증 받은 제품만 후보로 올려 주세요."</b>
          <span>AI 비서</span><b>유사 계약 14건 · 예상 단가 범위 정리 완료</b>
        </div>
        <div class="actions"><button class="primary" data-action="submit">회의 결과 정리</button></div>
        <p class="result"></p>`;
    }
    if (owner === 'EXHIBIT') {
      const slot = this.exhibitSlot(sourceName);
      if (slot === 'work_progress') {
        return `
        <h2>업무 진행 현황판</h2>
        <p class="meta">가상 예시 데이터 · 근거: ${sourceName}</p>
        <p class="note">조달 업무는 <b>요청 → 공고 → 심사 → 계약 → 납품 → 검수</b> 순서로 흘러가요.<br>
        현황판의 점은 업무 하나하나이고, 날짜가 지나며 오른쪽 단계로 움직입니다.<br>
        2040년에는 AI가 진행을 지켜보다 늦어지거나 이상한 건을 먼저 알려 줘요.</p>
        <div class="actions"><button data-action="close">닫기</button></div>`;
      }
      const kd = KIOSK_DETAIL[sourceName];
      if (kd) {
        return `
        <h2>${kd.title}</h2>
        <p class="meta">자세한 설명 · 근거: ${sourceName}</p>
        <div class="form kd-form">${kd.rows.map(([h, t]) => `<span>${h}</span><b>${t}</b>`).join('')}</div>
        <div class="actions"><button data-action="close">닫기</button></div>`;
      }
      const ex = EXHIBITS[slot];
      const rows = (ex?.slides ?? []).map(([h, ...ls]) => `<span>${h}</span><b>${ls.join(' ')}</b>`).join('');
      return `
        <h2>${ex?.title ?? '전시 화면'}</h2>
        <p class="meta">조달 상식 · 근거: ${sourceName}</p>
        <div class="form">${rows}</div>
        <div class="actions"><button data-action="close">닫기</button></div>`;
    }
    if (owner === 'SUPPLY') {
      return `
        <h2>원격 로봇 작전실 — 로봇 상태</h2>
        <p class="meta">임시 데이터 · 근거: ${sourceName}</p>
        <table>
          <thead><tr><th>포드</th><th>연결 로봇</th><th>위치</th><th>상태</th></tr></thead>
          <tbody>
            <tr><td>A</td><td>나르미-07</td><td>스마트 비축 창고</td><td>대기</td></tr>
            <tr><td>B</td><td>나르미-01</td><td>본관 체험관</td><td>대기</td></tr>
          </tbody>
        </table>
        <p class="note">포드 안에 서서 E를 누르면 헬멧을 쓰고 로봇을 직접 조종합니다.</p>
        <div class="actions"><button data-action="close">닫기</button></div>`;
    }
    return `
      <h2>안녕하세요, 조달 안내 로봇 나르미입니다</h2>
      <p class="meta">임시 안내 · 근거: ${sourceName}</p>
      <p class="note">정면 북쪽은 <b>AI 조달 관제실</b>, 서쪽은 <b>홀로 협상실</b>, 동쪽은 <b>원격 로봇 작전실</b>입니다.<br>
      작전실 VR 포드에서는 창고에 있는 다른 나르미를 직접 조종해 볼 수 있어요. 들어오자마자 왼쪽 거울도 한번 보세요!</p>
      <div class="actions"><button class="primary" data-action="ticket">번호표 받기</button></div>
      <p class="result"></p>`;
  }
}

// 안내 키 표시: 홀로 협상실은 "[E] 협상 시작"으로 짧게, 나머지는 예전처럼 "클릭 / E"
function keyFor(owner) {
  return owner === 'REQUEST' ? '<kbd>[E]</kbd>' : '<kbd>클릭 / E</kbd>';
}

function labelFor(obj, owner) {
  if (owner === 'ROBOT_GUIDE') return '나르미와 대화';
  if (owner === 'EXHIBIT') return '전시 화면 자세히 보기';
  const n = obj.name;
  if (n.startsWith('SCREEN_AI_REVIEW_ALERT_')) return '알림 창 열기 — 이 일 처리하기';
  if (n === 'BTN_AI_REVIEW_APPROVE' || n === 'BTN_AI_REVIEW_RETURN') return '업무 알림함 열기 — 오늘 생긴 일 고르기';
  if (n.startsWith('SCREEN_AI_REVIEW_BID_')) return `입찰 ${n.slice(-1)} 홀로그램 터치 — 업무 알림함 열기`;
  if (n === 'SCREEN_AI_REVIEW_DESK') return '업무 알림함 열기 — 오늘 생긴 일 8건';
  if (n.startsWith('SCREEN_REQUEST') || n === 'BTN_REQUEST_SUBMIT') return '협상 시작';
  if (n.startsWith('SCREEN_SUPPLY') || n.startsWith('SCREEN_TELEOP')) return '퀘스트 3 · 창고 출고 (VR 접속)';
  return n;
}
