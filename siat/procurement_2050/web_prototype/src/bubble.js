import * as THREE from 'three';

// 달이의 생각 말풍선. 첫 출근 아침에서 점심 · 오후 · 퇴근 · 밤까지, 임무를 끝낼 때마다 말이 바뀌어 시간이 흘러가는 느낌을 준다.
//  - 1인칭: 화면에는 띄우지 않는다. 입구 거울 앞에 서면 거울에 비친 달이 머리 위에서만 읽을 수 있다.
//  - 3인칭(V): 달이 머리 위에 가끔(FLASH_EVERY마다, 임무를 끝낸 직후에도) 잠깐 보인다.
//  - 거리에 상관없이 화면에서 늘 같은 크기로 보인다(sizeAttenuation 끔).
export const BUBBLE_STAGES = [
  { label: '오전 9:00', text: '첫 출근이다! 화이팅해보자!' },
  { label: '낮 12:00', text: '벌써 점심시간이네... 오늘 점심 뭐 먹지?' },
  { label: '오후 3:00', text: '오후도 금방 가겠지? 커피 한 잔만 마시고 싶다...' },
  { label: '오후 6:00', text: '곧 퇴근이다! 조금만 더 힘내자!' },
  { label: '밤 9:00', text: '벌써 밤이네... 오늘 정말 수고했다!' },
];
const W = 512, H = 288;
export const BUBBLE_LAYER = 3; // 일반 말풍선(메인 카메라만 본다)
export const MIRROR_BUBBLE_LAYER = 4; // 거울용 말풍선(거울 카메라만 본다)
const HEAD_GAP = 0.85; // 눈에서 말풍선 가운데까지 높이(m): 머리 위 약간
// 화면 높이에 대한 말풍선 크기(sizeAttenuation을 끈 스프라이트는 scale이 화면 비율에 가깝다). 읽기 편한 고정 크기
const SCALE_H = 0.2;
// 거울 앞(이 범위 안)에 서면 말풍선이 뜬다. 그 밖에서는 일정 시간마다 잠깐(FLASH_SEC)만 보인다
const MIRROR_ZONE = { x0: -4.0, x1: 0.8, z0: 13.6, z1: 19.6 };
const FLASH_EVERY = 50, FLASH_SEC = 6;

export class ThoughtBubble {
  constructor({ scene }) {
    this.stage = 0;
    this.near = false; // 거울 앞에 서 있나
    this.flash = 0; // 주기적으로 잠깐 보이는 남은 시간(초)
    this.clock = FLASH_EVERY * 0.5; // 처음엔 절반쯤 지난 뒤 한 번 보여 준다
    this.fade = 0; // 거울용 말풍선(거울 앞이거나 잠깐 보이는 동안)
    this.fade3 = 0; // 3인칭 말풍선(잠깐 보이는 동안만)

    this.canvas = document.createElement('canvas');
    this.canvas.width = W;
    this.canvas.height = H;
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    // 거울 속에서 글씨가 뒤집혀 보이지 않도록, 거울 카메라용은 좌우를 뒤집은 그림을 쓴다(거울이 한 번 더 뒤집어 읽히게 된다)
    this.flipTex = this.tex.clone();
    this.flipTex.wrapS = THREE.RepeatWrapping;
    this.flipTex.repeat.x = -1;
    this.flipTex.offset.x = 1;

    // 두 말풍선은 모두 달이 머리 위에 떠 있다.
    //  - 일반 말풍선(레이어 3): 메인 카메라만 본다. 3인칭(V)에서 달이 머리 위에 보인다
    //  - 거울용 말풍선(레이어 4): 거울 카메라만 본다. 거울에 비친 달이 머리 위에 말풍선이 떠 보인다
    this.sprite = this.makeSprite(this.tex, BUBBLE_LAYER, 'DARI_THOUGHT_BUBBLE');
    this.mirrorSprite = this.makeSprite(this.flipTex, MIRROR_BUBBLE_LAYER, 'DARI_THOUGHT_BUBBLE_MIRROR');
    scene.add(this.sprite, this.mirrorSprite);
    this.draw();
  }

  makeSprite(map, layer, name) {
    // sizeAttenuation: false → 멀어져도 가까워져도 화면에서 같은 크기
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, sizeAttenuation: false }));
    s.name = name;
    s.scale.set(SCALE_H * (W / H), SCALE_H, 1);
    s.raycast = () => {};
    s.layers.set(layer);
    return s;
  }

  // 달이 머리 위로 따라다닌다. eye: 달이 눈 위치, fp: 1인칭이면 일반 말풍선은 숨긴다(고개를 들어도 머리 위에 떠 있지 않게)
  follow(eye, fp) {
    this.sprite.position.set(eye.x, eye.y + HEAD_GAP, eye.z);
    this.mirrorSprite.position.copy(this.sprite.position);
    this.fp = fp;
    this.apply();
  }

  // 매 프레임: 거울 앞에 있는지 보고, 주기가 되면 잠깐 띄운다. pos: 플레이어 발 위치
  update(dt, pos) {
    const z = MIRROR_ZONE;
    this.near = pos.x > z.x0 && pos.x < z.x1 && pos.z > z.z0 && pos.z < z.z1;
    this.clock += dt;
    if (this.clock >= FLASH_EVERY) { this.clock = 0; this.flash = FLASH_SEC; }
    if (this.flash > 0) this.flash -= dt;
    const flashing = this.flash > 0 ? 1 : 0;
    const want = this.near || flashing ? 1 : 0;
    this.fade += Math.sign(want - this.fade) * Math.min(Math.abs(want - this.fade), dt * 3);
    this.fade3 += Math.sign(flashing - this.fade3) * Math.min(Math.abs(flashing - this.fade3), dt * 3);
    this.apply();
  }

  apply() {
    this.sprite.material.opacity = this.fade3;
    this.mirrorSprite.material.opacity = this.fade;
    this.sprite.visible = this.fade3 > 0.01 && !this.fp;
    this.mirrorSprite.visible = this.fade > 0.01;
  }

  // 임무를 끝낼 때마다 부른다. n: 0(아침) ~ 4(밤). 같은 단계면 다시 띄우지 않는다
  setStage(n, { popup = true } = {}) {
    const next = Math.max(0, Math.min(n, BUBBLE_STAGES.length - 1));
    const changed = next !== this.stage;
    this.stage = next;
    this.draw();
    if (popup && changed) { this.flash = FLASH_SEC; this.clock = 0; }
  }

  draw() {
    const s = BUBBLE_STAGES[this.stage];
    const g = this.canvas.getContext('2d');
    g.clearRect(0, 0, W, H);
    // 구름 모양 말풍선: 큰 둥근 사각형 + 윗면의 몽글몽글한 원
    g.lineWidth = 7;
    g.strokeStyle = '#3fe6ff';
    g.fillStyle = '#ffffff';
    const cloud = () => {
      g.beginPath();
      g.roundRect(34, 40, W - 68, 170, 78);
      for (const [x, y, r] of [[120, 52, 40], [210, 40, 46], [310, 42, 46], [398, 54, 40]]) { g.moveTo(x + r, y); g.arc(x, y, r, 0, Math.PI * 2); }
    };
    cloud();
    g.stroke();
    cloud();
    g.fill();
    // 생각 꼬리(작은 동그라미 두 개, 아래쪽 달이를 향해)
    for (const [x, y, r] of [[170, 232, 17], [140, 266, 10]]) {
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fillStyle = '#ffffff'; g.fill(); g.stroke();
    }
    // 글: 시각(작게) + 한두 줄. 멀리서도 읽히도록 크고 굵게
    g.textAlign = 'center';
    g.fillStyle = '#0a98b0';
    g.font = '800 28px "Malgun Gothic", "Noto Sans KR", sans-serif';
    g.fillText(s.label, W / 2, 84);
    g.fillStyle = '#0b2a38';
    g.font = '900 40px "Malgun Gothic", "Noto Sans KR", sans-serif';
    const lines = wrap(g, s.text, W - 130);
    const y0 = lines.length > 1 ? 130 : 152;
    lines.forEach((l, i) => g.fillText(l, W / 2, y0 + i * 48));
    this.tex.needsUpdate = true;
    this.flipTex.needsUpdate = true;
  }
}

// 글자 수 기준이 아니라 실제 폭으로 줄바꿈(띄어쓰기에서 끊는다)
function wrap(g, text, maxW) {
  const out = [];
  let line = '';
  for (const word of text.split(' ')) {
    const t = line ? `${line} ${word}` : word;
    if (line && g.measureText(t).width > maxW) { out.push(line); line = word; } else line = t;
  }
  if (line) out.push(line);
  return out;
}
