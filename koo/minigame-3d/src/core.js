import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export { THREE };
const $ = (s) => document.querySelector(s);
// 인게임(iframe)에 끼워 넣을 때: ?embed=1 → 메뉴 버튼을 숨기고, 끝나면 결과를 부모 창에 알린다
const EMBED = new URLSearchParams(location.search).get('embed') === '1';
if (EMBED) document.documentElement.classList.add('embed');
const SKILL_REF = { bidding: 100, documents: 300, budget: 100, crane: 1500, matching: 50, audit: 50, merge: 3000, delivery: 100 };
function skillOf(id, win, score) {
  const k = Math.max(0, Math.min(1, score / (SKILL_REF[id] || 100)));
  return id === 'bidding' ? k : win ? 0.7 + 0.3 * k : 0.9 * k;
}
export const rnd = (a, b) => a + Math.random() * (b - a);
export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/* ---------- renderer ---------- */
const canvas = $('#c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
let pr = Math.min(devicePixelRatio, 1.5);
renderer.setPixelRatio(pr);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

let scene = new THREE.Scene();
let camera = new THREE.PerspectiveCamera(50, 1, 0.1, 1200);
let composer, renderPass, bloom;
function buildComposer() {
  composer = new EffectComposer(renderer);
  renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);
  bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.7, 0.6, 0.82);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
}
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  composer && composer.setSize(w, h);
  camera.clearViewOffset(); camera.zoom = 1;
  camera.aspect = w / h;
  if (document.body.dataset.visualRefresh) {
    const narrow = w < 900, left = narrow ? 12 : 24, top = narrow ? 210 : 115;
    const vw = Math.max(200, w - left - (narrow ? 12 : 285));
    const vh = Math.max(220, h - top - 150);
    camera.setViewOffset(vw, vh, -left, -top, w, h);
    camera.userData.playAspect = vw / vh;
    camera.zoom = document.body.dataset.visualRefresh === 'audit' ? 1 : Math.min(1, vw / vh / 1.55);
  }
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
buildComposer();
resize();

/* ---------- 3D 소품 ---------- */
const PROPS = {};
let propsReady = null;
export function loadProps() {
  if (propsReady) return propsReady;
  propsReady = new Promise((res, rej) => {
    new GLTFLoader().load('./models/props.glb', (g) => {
      g.scene.traverse((o) => {
        if (o.name && o.name.startsWith('P_')) PROPS[o.name.slice(2)] = o;
        if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; if (o.material && o.material.transparent) o.castShadow = false; }
      });
      res(PROPS);
    }, undefined, rej);
  });
  return propsReady;
}
export function prop(name, scale = 1) {
  const src = PROPS[name];
  if (!src) throw new Error('소품 없음: ' + name);
  const o = src.clone(true);
  o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.setScalar(scale);
  // 블렌더 -Y(앞) → glTF +Z. 게임에서는 카메라를 +Z 쪽에 두므로 그대로 사용.
  const g = new THREE.Group(); g.add(o); g.userData.model = o;
  return g;
}

/* ---------- 재질 · 텍스처 도우미 ---------- */
export function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d'); draw(x, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  t.userData = { canvas: c, ctx: x };
  return t;
}
export const glow = (color, k = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), toneMapped: false });
export const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.4, ...o });
export function roundRect(x, px, py, w, h, r) {
  x.beginPath(); x.moveTo(px + r, py); x.arcTo(px + w, py, px + w, py + h, r); x.arcTo(px + w, py + h, px, py + h, r); x.arcTo(px, py + h, px, py, r); x.arcTo(px, py, px + w, py, r); x.closePath();
}
const winCache = {};
export function windowTex(seed = 0, warm = 0.5) {
  const k = seed + ':' + warm;
  if (winCache[k]) return winCache[k];
  const t = canvasTex(128, 256, (x, w, h) => {
    x.fillStyle = '#060d22'; x.fillRect(0, 0, w, h);
    let s = seed * 9301 + 49297;
    const r = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
    for (let j = 0; j < 32; j++) for (let i = 0; i < 12; i++) {
      if (r() < 0.62) { const c = r() < warm ? `hsl(${35 + r() * 20},95%,${55 + r() * 20}%)` : `hsl(${190 + r() * 30},95%,${58 + r() * 15}%)`; x.fillStyle = c; x.fillRect(i * 10 + 3, j * 8 + 2, 6, 4); }
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return (winCache[k] = t);
}
export function starfield(n = 600, radius = 500) {
  const g = new THREE.BufferGeometry(); const p = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, b = Math.acos(rnd(-0.2, 1)); p[i * 3] = Math.sin(b) * Math.cos(a) * radius; p[i * 3 + 1] = Math.cos(b) * radius; p[i * 3 + 2] = Math.sin(b) * Math.sin(a) * radius; }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  return new THREE.Points(g, new THREE.PointsMaterial({ color: 0xaad4ff, size: 1.6, sizeAttenuation: false, toneMapped: false }));
}
export function gridFloor(size = 60, color = 0x1a6dff, y = 0) {
  const g = new THREE.GridHelper(size, size / 2, color, color);
  g.material.transparent = true; g.material.opacity = 0.25; g.position.y = y; return g;
}
/** 마스코트 PNG를 3D 공간 안에 세우는 스프라이트(공식 이미지) */
export function mascotSprite(which, h = 2) {
  const tex = new THREE.TextureLoader().load(`./img/${which === 'n' ? 'narmi' : 'dari'}.png`);
  tex.colorSpace = THREE.SRGBColorSpace;
  const w = which === 'n' ? 474 / 599 : 453 / 553;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: 0x9a9a9a, transparent: true, toneMapped: false }));
  s.scale.set(h * w, h, 1); s.center.set(0.5, 0);
  return s;
}

let envTex = null;
export function useEnv(intensity = 0.5) {
  if (!envTex) envTex = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex; scene.environmentIntensity = intensity;
}

/* ---------- 입력 ---------- */
export const keys = new Set();
const ndc = new THREE.Vector2();
const ray = new THREE.Raycaster();
let current = null;
addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  keys.add(e.code);
  current && current.g && current.g.key && current.g.key(e.code, true);
});
addEventListener('keyup', (e) => { keys.delete(e.code); current && current.g && current.g.key && current.g.key(e.code, false); });
addEventListener('blur', () => keys.clear());
function setNdc(e) { ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); }
canvas.addEventListener('pointermove', (e) => { setNdc(e); current && current.g && current.g.move && current.g.move(ndc, e); });
canvas.addEventListener('pointerdown', (e) => { setNdc(e); current && current.g && current.g.click && current.g.click(ndc, e); });
export const pointer = ndc;
export function raycast(objs, p = ndc) {
  ray.setFromCamera(p, camera);
  return ray.intersectObjects(objs, true);
}
export function rayPlane(p, planeNormal, planeConst) {
  ray.setFromCamera(p, camera);
  const pl = new THREE.Plane(planeNormal, planeConst); const out = new THREE.Vector3();
  return ray.ray.intersectPlane(pl, out) ? out : null;
}

/* ---------- HUD ---------- */
const hudEl = $('#hud'), overlay = $('#overlay');
const MASC = { n: { img: './img/narmi.png', name: '나르미', role: '조달청 AI 안내 새' }, d: { img: './img/dari.png', name: '달이', role: '조달청 비축 다람쥐' } };
export function toast(text, cls = '') {
  const t = document.createElement('div'); t.className = 'toast ' + cls; t.textContent = text; hudEl.appendChild(t); setTimeout(() => t.remove(), 950);
}
export function fmtTime(s) { s = Math.max(0, Math.ceil(s)); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); }

/* ---------- 게임 실행기 ---------- */
export const S = { THREE, scene, camera, renderer, toast, keys, pointer, raycast, rayPlane, prop, loadProps };
let slow = 0.016, raf = 0, last = 0, gameDef = null, running = false, elapsed = 0, score = 0, timeLeft = 0, hasTimer = true;
let bloomDefault = { s: 0.7, r: 0.6, t: 0.82 };

function disposeScene() {
  scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach((m) => { m.map && m.map.dispose && m.map.dispose(); m.dispose && m.dispose(); }); });
  while (scene.children.length) scene.remove(scene.children[0]);
  scene.fog = null; scene.background = null; scene.environment = null;
}

export function setScore(v) { score = v; const el = $('#h-score'); if (el) el.textContent = Math.round(v).toLocaleString(); }
export function addScore(d) { setScore(score + d); }
export function getScore() { return score; }
export function setStat(id, v) { const el = $('#' + id); if (el) el.innerHTML = v; }
export function setTimeLeft(v) { timeLeft = v; }
export function getTimeLeft() { return timeLeft; }
export function say(who, text) { const el = $(`#b-${who} p`); if (el) el.textContent = text; }
export function mission(i, ok = true) { const li = document.querySelectorAll('#h-mission li')[i]; if (li) li.classList.toggle('ok', ok); }
export function tune(o) { Object.assign(bloom, { strength: o.s ?? bloom.strength, radius: o.r ?? bloom.radius, threshold: o.t ?? bloom.threshold }); }

function buildHud(def, g) {
  const b = (who, pos) => {
    const m = MASC[who]; const text = (def.say && def.say[who]) || '';
    return `<div class="pan bubble ${who}" id="b-${who}" style="${pos}"><img src="${m.img}" alt="${m.name}"><div><div class="who">${m.name}<span>${m.role}</span></div><p>${text}</p></div></div>`;
  };
  const L = def.layout || {};
  hudEl.innerHTML = `
    <div class="title"><div class="brand"><span class="seal"></span>조달청 · 2040 조달청 체험관</div><h2>${def.titleHtml || def.title}</h2><p>${def.sub}</p></div>
    <div class="stats">
      ${hasTimer ? `<div class="pan stat"><span class="ic">⏱</span><div style="text-align:right"><small>남은 시간</small><b id="h-time">00:00</b></div></div>` : ''}
      <div class="pan stat sc gold"><span class="ic">★</span><div style="text-align:right"><small>획득 점수</small><b id="h-score">0</b></div></div>
      ${def.mission ? `<div class="pan mission"><h4>🚩 ${def.missionTitle || '미션'}</h4><ul id="h-mission">${def.mission.map((m) => `<li>${m}</li>`).join('')}</ul></div>` : ''}
      ${def.rightHtml || ''}
    </div>
    ${def.say && def.say.n ? b('n', L.n || 'right:20px;bottom:180px') : ''}
    ${def.say && def.say.d ? b('d', L.d || 'left:20px;bottom:100px') : ''}
    ${def.bottomHtml || ''}
    <div class="corner-l" id="h-left">${def.leftHtml || ''}<button id="h-back">← 메뉴</button></div>
    ${def.keysHtml ? `<div class="pan keys" style="${L.keys || ''}">${def.keysHtml}</div>` : ''}`;
  $('#h-back').onclick = () => exitGame();
}

function showOverlay(html) { overlay.innerHTML = html; overlay.classList.add('on'); }
function hideOverlay() { overlay.classList.remove('on'); overlay.innerHTML = ''; }

export async function launch(def) {
  await loadProps();
  exitGame(true);
  document.body.dataset.visualRefresh = ['matching', 'documents', 'crane', 'audit', 'merge'].includes(def.id) ? def.id : '';
  gameDef = def; hasTimer = def.time > 0; elapsed = 0; score = 0; timeLeft = def.time || 0;
  $('#hub').classList.add('off');
  scene = new THREE.Scene(); S.scene = scene; renderPass.scene = scene; resize();
  camera.position.set(0, 0, 10); camera.rotation.set(0, 0, 0); camera.fov = 50; camera.updateProjectionMatrix();
  tune(bloomDefault ? { s: 0.7, r: 0.6, t: 0.82 } : {});
  const g = def.create(S);
  current = { g };
  buildHud(def, g);
  g.hud && g.hud();
  setScore(0);
  if (hasTimer) setStat('h-time', fmtTime(timeLeft));
  showOverlay(`<div class="pan card gold"><div class="mascots"><img src="./img/narmi.png" alt="나르미"><img src="./img/dari.png" alt="달이"></div><h3>${def.title}</h3><p>${def.intro}</p><div class="row"><button class="btn go" id="o-start">시작하기</button><button class="btn" id="o-menu">메뉴</button></div></div>`);
  $('#o-start').onclick = () => { hideOverlay(); running = true; g.start && g.start(); };
  $('#o-menu').onclick = () => exitGame();
  last = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
}

export function endGame(win, msg = '') {
  if (!running) return;
  running = false;
  const best = Number(localStorage.getItem('best-' + gameDef.id) || 0);
  if (score > best) localStorage.setItem('best-' + gameDef.id, String(Math.round(score)));
  const def = gameDef;
  if (EMBED && parent !== window) { parent.postMessage({ type: 'mini3d-end', id: def.id, win, score: Math.round(score), skill: skillOf(def.id, win, score), note: String(msg).replace(/<[^>]+>/g, '') }, '*'); return; }
  showOverlay(`<div class="pan card gold"><div class="mascots"><img src="./img/${win ? 'narmi' : 'dari'}.png" alt=""></div><h3>${win ? '미션 성공!' : '게임 종료'}</h3><p>${msg}</p><div class="big">${Math.round(score).toLocaleString()} 점</div><p style="margin:4px 0 0">최고 점수 ${Math.max(best, Math.round(score)).toLocaleString()}</p><div class="row"><button class="btn go" id="o-again">다시하기</button><button class="btn" id="o-menu">메뉴</button></div></div>`);
  $('#o-again').onclick = () => launch(def).then(() => $('#o-start') && $('#o-start').click());
  $('#o-menu').onclick = () => exitGame();
}

export function exitGame(silent) {
  running = false; cancelAnimationFrame(raf);
  if (current && current.g && current.g.dispose) current.g.dispose();
  current = null; gameDef = null;
  disposeScene(); hudEl.innerHTML = ''; hideOverlay();
  if (!silent) $('#hub').classList.remove('off');
}

function loop(now) {
  raf = requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  // 프레임이 오래 걸리면 해상도를 낮춰 부드럽게 유지(1.5 → 1)
  slow = slow * 0.95 + dt * 0.05;
  if (pr > 1 && slow > 0.026 && running) { pr = 1; renderer.setPixelRatio(1); resize(); }
  if (!current) return;
  const g = current.g;
  if (running) {
    elapsed += dt;
    if (hasTimer) { timeLeft -= dt; setStat('h-time', fmtTime(timeLeft)); if (timeLeft <= 0) { timeLeft = 0; setStat('h-time', '00:00'); g.timeout ? g.timeout() : endGame(false, '시간이 모두 지났어요.'); } }
    g.update && g.update(dt, elapsed);
  } else g.idle && g.idle(dt, now / 1000);
  composer.render();
}
export function getCamera() { return camera; }
export function isRunning() { return running; }
window.__dbg = { S, get g() { return current && current.g; }, endGame, addScore };
