import * as THREE from 'three';
import { CAFE_MENU } from './robotcafe.js';
import './cafeordering.css';
import { coffeeMood, cuteCoffeeLine } from './coffeemood.js';
import { clockMinutes } from './screens.js';

const STATUS = {
  preparing: ['로봇이 커피를 만들고 있어요', 1],
  delivering: ['드론이 좌석으로 이동 중이에요', 2],
  returning: ['테이블에 도착했어요. 편하게 쉬세요!', 3],
  complete: ['커피 배달이 완료됐어요', 3],
};

const CAFE_NEWS = [
  ['물건 하나가 공공 현장에 도착하기까지', '학교와 소방서에 필요한 물건은 어떻게 도착할까요? 필요한 조건을 정하고, 업체를 고르고, 품질을 확인한 뒤 현장으로 전달합니다. 체험관의 각 부스에서 이 과정을 만나 보세요.'],
  ['비축 창고는 왜 필요할까요?', '원자재를 구하기 어려운 상황에 대비해 미리 보관하는 것이 비축이에요. 창고 로봇 체험에서는 품목을 확인하고 필요한 물자를 정확히 옮기는 일을 해 볼 수 있어요.'],
  ['AI가 도와도, 마지막 판단은 사람이', 'AI는 자료 정리와 비교를 도와줄 수 있어요. 하지만 조건이 공정한지, 품질이 적절한지 확인하고 책임 있게 결정하는 역할은 여전히 중요합니다.'],
];

export class CafeOrdering {
  constructor({ cafe, sitting, onOpen, onClose, onStand, onBook }) {
    Object.assign(this, { cafe, sitting, onOpen, onClose, onStand, onBook });
    this.open = false;
    this.modal = document.createElement('div');
    this.modal.className = 'cafe-order-overlay';
    this.modal.hidden = true;
    this.modal.innerHTML = `<section class="cafe-order-card" role="dialog" aria-modal="true" aria-labelledby="cafe-order-title" tabindex="-1"></section>`;
    this.card = this.modal.firstElementChild;
    this.hint = document.createElement('div'); this.hint.className = 'cafe-order-hint';
    this.toast = document.createElement('div'); this.toast.className = 'cafe-order-status';
    // 처음엔 숨겨 둔다: update()가 돌기 전(시작 화면 동안은 프레임을 쉰다)에 빈 말풍선이 떠 있지 않게
    this.hint.hidden = this.toast.hidden = true;
    this.mood = document.createElement('div'); this.mood.className = 'cafe-coffee-mood';
    this.mood.hidden = true; this.mood.setAttribute('role', 'status'); this.mood.setAttribute('aria-live', 'polite');
    document.body.appendChild(this.mood);
    document.body.append(this.modal, this.hint, this.toast);
    this.modal.addEventListener('click', e => {
      const button = e.target.closest('button');
      if (!button || button.disabled) return;
      if (button.dataset.menu) {
        const seatName = this.sitting.seated?.name;
        const result = this.cafe.requestOrder(button.dataset.menu, seatName);
        this.message = result.ok ? '' : result.message;
        this.render();
      } else if (button.dataset.action === 'news') {
        this.mode = 'news'; this.newsIndex = 0; this.render();
      } else if (button.dataset.action === 'menu') {
        this.mode = 'menu'; this.render();
      } else if (button.dataset.action === 'next-news') {
        this.newsIndex = (this.newsIndex + 1) % CAFE_NEWS.length; this.render();
      } else if (button.dataset.action === 'book') {
        this.close(false); this.onBook();
      } else if (button.dataset.action === 'receive') {
        if (this.cafe.beginDrink(this.seatName)) this.close();
      } else if (button.dataset.action === 'stand') {
        this.close(); this.onStand();
      } else if (button.dataset.action === 'close') this.close();
    });
  }

  get seatName() {
    const name = this.sitting.seated?.name;
    return this.cafe.seatTargets.has(name) ? name : null;
  }

  show() {
    if (!this.seatName) return;
    this.open = true; this.mode = 'menu'; this.message = ''; this.modal.hidden = false;
    this.onOpen(); this.render(); this.card.focus();
  }

  close(restorePointer = true) {
    if (!this.open) return;
    this.open = false; this.modal.hidden = true; if (restorePointer) this.onClose();
  }

  key(e) {
    if (this.open) {
      if (e.code === 'Escape' || e.code === 'KeyE') { if (!e.repeat) this.close(); }
      if (e.code === 'Tab') {
        const buttons = [...this.card.querySelectorAll('button:not(:disabled)')];
        const i = buttons.indexOf(document.activeElement);
        buttons[(i + (e.shiftKey ? -1 : 1) + buttons.length) % buttons.length]?.focus();
      }
      // 버튼의 기본 Enter/Space 클릭은 브라우저에 맡긴다.
      if (!['Enter', 'Space'].includes(e.code)) e.preventDefault();
      return true;
    }
    if (e.code === 'KeyE' && this.seatName) {
      if (!e.repeat && !this.cafe.drinking) this.show();
      e.preventDefault(); return true;
    }
    return false;
  }

  render() {
    const order = this.cafe.order;
    const pending = order && order.elapsed < 30;
    const step = order ? STATUS[order.status] : null;
    const seat = Number(this.seatName?.split('_').at(-1) ?? 0) + 1;
    if (this.mode === 'news') {
      const [title, text] = CAFE_NEWS[this.newsIndex];
      this.card.innerHTML = `<header><span class="cafe-eyebrow">GUREUM READING · ${this.newsIndex + 1} / ${CAFE_NEWS.length}</span><button data-action="close" aria-label="뉴스 닫기">✕</button></header>
        <p class="cafe-order-intro">게임 속 체험 뉴스 · 실제 속보가 아닙니다</p><h2 id="cafe-order-title">${title}</h2><p class="cafe-reading-body">${text}</p>
        ${order ? `<div class="cafe-delivery-progress" role="status">☕ ${order.menu.name} · ${STATUS[order.status][0]}</div>` : ''}
        <footer><button data-action="menu">메뉴로 돌아가기</button><button data-action="next-news">다음 소식 →</button></footer>
        ${this.waitChoices()}`;
      this.lastRender = `${order?.status}:${order?.menu.id}:${this.seatName}`;
      return;
    }
    this.card.innerHTML = `<header><span class="cafe-eyebrow">GUREUM · SEAT ${String(seat).padStart(2, '0')}</span><button data-action="close" aria-label="메뉴 닫기">✕</button></header>
      <h2 id="cafe-order-title">앉은 자리에서,<br><em>커피 한 잔.</em></h2>
      <p class="cafe-order-intro">로봇이 만들고 드론이 테이블까지 가져다드려요.</p>
      <div class="cafe-menu-grid">${CAFE_MENU.map(item => `<button class="cafe-menu-item" data-menu="${item.id}" ${pending ? 'disabled' : ''}><span class="cafe-menu-icon">${item.icon}</span><strong>${item.name}</strong><small>${item.note}</small><span class="cafe-menu-select">이 메뉴 주문하기 ↗</span></button>`).join('')}</div>
      ${order ? `<div class="cafe-delivery-progress" role="status"><b>${order.menu.name} · ${STATUS[order.status][0]}</b><div>${['로봇 제조', '드론 배송', '테이블 도착'].map((label, i) => `<span class="${i < step[1] ? 'active' : ''}">${i + 1} ${label}</span>`).join('')}</div></div>` : ''}
      ${this.cafe.seatTargets.get(this.seatName)?.cup.userData.delivered && !this.cafe.seatTargets.get(this.seatName)?.cup.userData.received ? '<button data-action="receive">☕ 커피 마시기</button>' : ''}
      ${this.message ? `<p role="alert">${this.message}</p>` : ''}
      ${this.waitChoices()}
      <footer><span>체험 주문 · 실제 결제 없음<br>E / Esc 닫기</span></footer>`;
    this.lastRender = `${order?.status}:${order?.menu.id}:${this.seatName}`;
  }

  // 내 자리에 배달된 커피가 아직 그대로 있으면 true
  cupReady() {
    const cup = this.seatName && this.cafe.seatTargets.get(this.seatName)?.cup;
    return !!cup && cup.visible && cup.userData.delivered && !cup.userData.received && !this.cafe.drinking;
  }

  // 컵을 바라보고 클릭(또는 F)하면 마신다. 앉아 있을 때만, 시선이 컵 쪽(약 25° 안)일 때만(키보드 F는 시선 상관없이)
  tryDrink(camera, needAim = true) {
    if (this.open || !this.cupReady()) return false;
    const cup = this.cafe.seatTargets.get(this.seatName).cup;
    if (needAim && camera) {
      const to = cup.getWorldPosition(new THREE.Vector3()).sub(camera.getWorldPosition(new THREE.Vector3())).normalize();
      const fwd = camera.getWorldDirection(new THREE.Vector3());
      if (fwd.dot(to) < Math.cos(THREE.MathUtils.degToRad(25))) return false;
    }
    return this.cafe.beginDrink(this.seatName);
  }

  waitChoices() {
    return `<div class="cafe-wait-choices"><p>기다리는 시간도, 내 취향대로</p><div><button data-action="close">🌆 풍경 보기</button><button data-action="book">📖 조달청 이해 책자</button><button data-action="news">📰 체험 뉴스 읽기</button></div></div>`;
  }

  update(blocked = false) {
    if (this.cafe.drinking && this.cafe.drinking.seatName !== this.seatName) this.cafe.cancelDrink();
    const drinkEvent = this.cafe.drinkEvent ?? 0;
    if (drinkEvent !== (this.lastDrinkEvent ?? 0)) {
      this.lastDrinkEvent = drinkEvent;
      // 대부분은 귀여운 한마디, 가끔은 게임 속 시간에 맞춘 감상
      this.mood.textContent = Math.random() < 0.75 ? cuteCoffeeLine() : `☕ ${coffeeMood(clockMinutes())}`;
      this.moodUntil = performance.now() + 8000;
    }
    this.mood.hidden = !(performance.now() < (this.moodUntil ?? 0));
    if (this.open && (!this.seatName || blocked)) this.close();
    const near = this.sitting.near?.name;
    this.hint.textContent = blocked ? '' : this.cafe.drinking ? '☕ 커피를 한 모금 마시는 중…' : this.cupReady() ? '☕ 커피를 바라보고 클릭(또는 F) — 마시기!' : this.seatName ? 'E  홀로그램 메뉴 열기' : this.cafe.seatTargets.has(near) ? 'C  앉아서 커피 주문하기' : '';
    this.hint.hidden = !this.hint.textContent || this.open;
    const order = this.cafe.order;
    this.toast.hidden = !order || this.open || blocked;
    if (order) this.toast.textContent = `☕ ${order.menu.name} · ${STATUS[order.status][0]}`;
    const state = `${order?.status}:${order?.menu.id}:${this.seatName}`;
    if (this.open && state !== this.lastRender) this.render();
  }
}
