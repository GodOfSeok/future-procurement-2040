import * as THREE from 'three';
import { DOCK_PERIOD } from './whdock.js';
import './mars-trip.css';

// The boarding pad is inside the warehouse wall, in front of the outbound ship.
export function inBoardingZone(position) {
  return !!position && Math.abs(position.x - 8) <= 2.4 && position.z >= 9.8 && position.z <= 12.5;
}
export const WINDOW_START = 10.5, WINDOW_END = 28.5; // 수송선 하역문이 열려 있는 시간(도크 시계, 40초 주기)
export function boardingWindow(t) { return t >= WINDOW_START && t < WINDOW_END; }
// 다음 탑승 가능 시각까지 남은 초(지금 가능하면 0)
export function secondsToWindow(t) { return boardingWindow(t) ? 0 : t < WINDOW_START ? WINDOW_START - t : DOCK_PERIOD - t + WINDOW_START; }

// 탑승 자리 바닥 표시: 수송선이 하역문을 열고 있는 동안만 호박색 테두리가 깜빡인다
export function createBoardingMarker(scene) {
  const group = new THREE.Group();
  group.name = 'MARS_BOARDING_PAD';
  const mat = new THREE.MeshBasicMaterial({ color: 0xffb547, transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false });
  const w = 4.8, d = 2.7, t = 0.09;
  for (const [sx, sz, px, pz] of [[w, t, 0, -d / 2], [w, t, 0, d / 2], [t, d, -w / 2, 0], [t, d, w / 2, 0]]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(sx, 0.02, sz), mat);
    bar.position.set(px, 0, pz);
    group.add(bar);
  }
  // 수송선 쪽(+z)을 가리키는 화살표 세 개
  for (let i = 0; i < 3; i++) {
    const tri = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.5, 3), mat);
    tri.rotation.x = Math.PI / 2;
    tri.rotation.z = Math.PI;
    tri.position.set(-0.9 + i * 0.9, 0.02, 0.2);
    tri.scale.set(1, 1, 0.08);
    group.add(tri);
  }
  group.position.set(8, 0.03, 11.15);
  group.visible = false;
  group.traverse((o) => { o.raycast = () => {}; });
  scene.add(group);
  return {
    group,
    update(time) {
      group.visible = boardingWindow(time);
      if (group.visible) mat.opacity = 0.55 + 0.4 * Math.sin(performance.now() / 260);
    },
  };
}

const READY_TEXT = 'E · 출고 수송함 탑승 — 목적지: ?';

export class MarsTrip {
  constructor({ onOpen, onClose }) {
    this.onOpen = onOpen;
    this.onClose = onClose;
    this.open = false;
    this.armed = true;
    this.ready = false;
    this.cooldown = 0;
    this.prompt = document.createElement('div');
    this.prompt.className = 'mars-prompt';
    this.prompt.hidden = true;
    this.promptText = '';
    this.prompt.textContent = READY_TEXT;
    document.body.append(this.prompt);
    this.overlay = document.createElement('section');
    this.overlay.className = 'mars-trip';
    this.overlay.hidden = true;
    this.overlay.setAttribute('role', 'dialog');
    this.overlay.setAttribute('aria-modal', 'true');
    this.overlay.setAttribute('aria-labelledby', 'mars-title');
    this.overlay.innerHTML = `<div class="mars-card"><img src="${import.meta.env.BASE_URL}assets/mars-arrival.png" alt="붉은 바위와 언덕이 펼쳐진 화성 풍경"><div class="mars-copy"><p class="mars-tag">HIDDEN DESTINATION · MARS</p><h1 id="mars-title" tabindex="-1" aria-live="polite"></h1><p class="mars-description"></p><button type="button">창고로 돌아가기 · Esc</button></div></div>`;
    this.title = this.overlay.querySelector('h1');
    this.description = this.overlay.querySelector('.mars-description');
    this.button = this.overlay.querySelector('button');
    this.button.addEventListener('click', () => this.close(true));
    this.overlay.addEventListener('keydown', e => {
      if (e.code === 'Tab') { e.preventDefault(); this.button.focus(); }
    });
    document.body.append(this.overlay);
  }
  // held: 손에 물품을 들고 있음. 탑승 자리에 서 있는데 못 타는 이유를 안내 글로 알려 준다
  update({ position, available, held = false, facing, time, dt }) {
    this.cooldown = Math.max(0, this.cooldown - dt);
    const near = inBoardingZone(position);
    if (!near && this.cooldown === 0) this.armed = true;
    const here = !this.open && this.armed && this.cooldown === 0 && near;
    const inWindow = boardingWindow(time);
    this.ready = here && available && !held && facing && inWindow;
    let text = '';
    if (this.ready) text = READY_TEXT;
    else if (here && available && held) text = '손에 든 물품을 내려놓으면 출고 수송함에 탑승할 수 있어요';
    else if (here && available && !inWindow) text = `출고 수송함이 도착하면 탑승할 수 있어요 · ${Math.ceil(secondsToWindow(time))}초`;
    else if (here && available && !facing) text = '출고 수송함 쪽(도크 문)을 바라보세요';
    if (text !== this.promptText) { this.promptText = text; this.prompt.textContent = text; }
    this.prompt.hidden = !text;
  }
  board() {
    if (!this.ready || this.open) return false;
    this.open = true;
    this.ready = false;
    this.armed = false;
    this.previousFocus = document.activeElement;
    this.prompt.hidden = true;
    this.title.textContent = '수송함 이동 중…';
    this.description.textContent = '출고 경로를 따라 숨겨진 목적지로 이동합니다.';
    this.overlay.hidden = false;
    this.overlay.classList.add('in-transit');
    this.onOpen();
    this.title.focus();
    this.timer = setTimeout(() => {
      if (!this.open) return;
      this.overlay.classList.remove('in-transit');
      this.title.textContent = '화성에 도착했습니다';
      this.description.textContent = '이번 출고지는 조금 멀었네요. 숨겨진 화성행 수송함을 발견했습니다!';
      this.button.focus();
    }, 1400);
    return true;
  }
  close(relock = false) {
    if (!this.open) return;
    clearTimeout(this.timer);
    this.open = false;
    this.ready = false;
    this.overlay.hidden = true;
    this.cooldown = 3;
    this.previousFocus?.focus?.({ preventScroll: true });
    this.onClose(relock);
  }
}
