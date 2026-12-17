import * as THREE from 'three';
import { INSPECTION_FAULTS as FAULTS, drawInspectionOrder } from './inspection-order.js';
import { futureWorld } from './future-world.js';
import { futureSignCanvas } from './future-warehouse.js';
import { EXPANDED_WORKSHOP } from './workshop-plan.js';
import { PackingArm } from './logistics-robot.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// 창고 ③ 검수 · 수리 섹션 (docs/ideas/VR원격검수-상세설계.md 10번)
//  - 지시서에 10종 중 장비 3대가 무작위로 추가된다. 선반에서 찾아 검수대에 올려놓는다.
//  - 올려놓으면 검수 결과 창: ✅ 이상 없음 / 🔧 고칠 수 있는 고장 → 수리 · 재활용 / ♻️ 심한 고장 → 재활용 · 수리 시도 (← → · Enter)
//  - 수리는 로봇팔(블렌더 repair_arm_2050.glb)이 토치로 "치지직" 15초. 그동안 플레이어는 다른 물건을 계속 찾는다(동시 진행).
//  - 결정이 끝나면 로봇팔이 장비를 들어 작업대 뒤 컨베이어 벨트에 올린다.
//      출고 벨트(서쪽, 앞에서 보면 오른쪽): 이상 없음 · 수리 완료 → 출고 대기대에 원래 크기로 적재한다
//      재활용 벨트(동쪽, 앞에서 보면 왼쪽): 재활용 → 분해기에서 부서져 금속 잉곳이 "회수 원자재 → 비축" 팔레트에 쌓인다
//  - 잘못 고르면 판단 실수로 기록(점수 감점).
// 고장 내용 · 장비 이름 · 회수량은 가상 예시다.

const METAL_COLOR = { 알루미늄: 0xc9d2d9, 구리: 0xc9763a, 철: 0x7d858c, 니켈: 0x9fb39b };
const EQUIP_COUNT = 3;
const REPAIR_SEC = 15;
const FAIL_SEC = 7; // 수리 불가를 수리 시도하면 이만큼 쓰고 실패
const LIFT_SEC = 1.4; // 로봇팔이 작업대 → 벨트로 옮기는 시간
const BELT_SPEED = 0.9; // m/s

// 섹션 배치(창고 좌표, 출고 구역 오른쪽 빈 바닥)
const ARM_POS = new THREE.Vector3(9.5, 0, 7.6);
const PEDESTAL_H = 0.45; // 로봇팔 받침 높이(팔이 작업대 위에 닿게)
const TABLES = [new THREE.Vector3(8.65, 0, 7.6), new THREE.Vector3(10.35, 0, 7.6)];
const TABLE = { w: 1.0, d: 0.9, h: 0.78 };
const BELT = { z: 8.42, top: 0.62, w: 0.5, outEnd: 5.35, recEnd: 13.4, mid: 9.5 }; // 작업대 뒤 한 줄, 가운데(팔 뒤)에서 좌우로 갈라진다
const SHRED_POS = new THREE.Vector3(14.0, 0, 8.42);
const PILE_POS = new THREE.Vector3(14.0, 0, 6.75); // 회수 원자재 팔레트
const RECEIVER = { x: 3.9, z: BELT.z, top: BELT.top, slots: [-.85,0,.85] };
const PROCESS_X=14.25;
const L1 = 0.62, L2 = 0.52, SHOULDER_Y = 0.14 + 0.26; // repair_arm_2050.py와 같은 값(받침 위 기준)

// ---------- 배치(시각 + 충돌): 월드를 만들기 전에 부른다 ----------
export function layoutRepairBay(root, colliders) {
  const g = new THREE.Group();
  g.name = 'REPAIR_BAY';
  root.add(g);
  const mat = (c, e = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, metalness: 0.2, emissive: e ? c : 0x000000, emissiveIntensity: e });
  const box = (name, size, pos, m, solid) => {
    const geo = new RoundedBoxGeometry(...size,2,Math.min(.065,...size.map(v=>v*.22)));
    const mesh = new THREE.Mesh(geo, m);
    mesh.name = name; mesh.position.set(...pos); g.add(mesh);
    if (solid) {
      const c = new THREE.Mesh(geo); c.name = `COL_${name}`; c.position.copy(mesh.position);
      c.userData = { kind: 'static', collider: 'box' }; colliders.add(c);
    }
    return mesh;
  };
  const dark = mat(0x24343e), steel = mat(0x8e9aa4), amber = mat(0xffc169, 0.35), cyan = mat(0x5fe3d6, 0.9), mint = mat(0x60edaa, 0.6), red = mat(0xff8a5c, 0.5);
  // 바닥 구역 표시(주황 테두리)
  const pad = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 2.3), new THREE.MeshStandardMaterial({ color: 0x31414c, roughness: 0.9 }));
  pad.rotation.x = -Math.PI / 2; pad.position.set(ARM_POS.x, 0.006, ARM_POS.z); g.add(pad);
  for (const [w, d, x, z] of [[4.4, 0.06, 0, -1.15], [4.4, 0.06, 0, 1.15], [0.06, 2.3, -2.2, 0], [0.06, 2.3, 2.2, 0]]) {
    const s = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ color: 0xffb547, toneMapped: false }));
    s.rotation.x = -Math.PI / 2; s.position.set(ARM_POS.x + x, 0.008, ARM_POS.z + z); g.add(s);
  }
  // 작업대 2개(위판 + 다리 + 앞 표시등)
  TABLES.forEach((t, i) => {
    box(`REPAIR_TABLE_${i}`, [TABLE.w, 0.06, TABLE.d], [t.x, TABLE.h - 0.03, t.z], steel, true);
    box(`REPAIR_TABLE_BODY_${i}`, [TABLE.w - 0.1, TABLE.h - 0.06, TABLE.d - 0.1], [t.x, (TABLE.h - 0.06) / 2, t.z], dark, true);
    box(`REPAIR_TABLE_LIGHT_${i}`, [TABLE.w - 0.2, 0.03, 0.02], [t.x, TABLE.h - 0.12, t.z - TABLE.d / 2 + 0.04], cyan, false);
  });
  // 로봇팔 받침
  box('REPAIR_ARM_PEDESTAL', [0.6, PEDESTAL_H, 0.6], [ARM_POS.x, PEDESTAL_H / 2, ARM_POS.z], dark, true);
  box('REPAIR_ARM_PEDESTAL_TRIM', [0.62, 0.04, 0.62], [ARM_POS.x, PEDESTAL_H - 0.02, ARM_POS.z], amber, false);

  // 컨베이어 벨트(작업대 뒤 한 줄): 몸통 + 움직이는 벨트 면 + 양옆 가드레일. ◀ 출고 · ▶ 재활용
  const beltTex = stripeTexture();
  const beltSeg = (name, x0, x1, dir, trim) => {
    const len = x1 - x0, cx = (x0 + x1) / 2;
    box(`${name}_BODY`, [len, BELT.top - 0.04, BELT.w + 0.08], [cx, (BELT.top - 0.04) / 2, BELT.z], dark, true);
    const tex = beltTex.clone(); tex.needsUpdate = true; tex.repeat.set(len / 0.5, 1);
    const top = new THREE.Mesh(new THREE.PlaneGeometry(len, BELT.w), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 }));
    top.rotation.x = -Math.PI / 2; top.position.set(cx, BELT.top, BELT.z); top.name = name; top.userData.beltDir = dir; g.add(top);
    for (const s of [-1, 1]) box(`${name}_RAIL`, [len, 0.08, 0.04], [cx, BELT.top + 0.06, BELT.z + s * (BELT.w / 2 + 0.03)], steel, false);
    box(`${name}_TRIM`, [len, 0.03, 0.02], [cx, BELT.top - 0.12, BELT.z - BELT.w / 2 - 0.05], trim, false);
  };
  beltSeg('REPAIR_BELT_OUT', BELT.outEnd, BELT.mid - 0.02, -1, mint);
  beltSeg('REPAIR_BELT_REC', BELT.mid + 0.02, BELT.recEnd, 1, red);
  // 출고 게이트(벨트 끝 문틀 + 띠 커튼 + 초록 등)
  const gx = BELT.outEnd - 0.05;
  for (const s of [-1, 1]) box('REPAIR_GATE_POST', [0.08, 1.5, 0.08], [gx, 0.75, BELT.z + s * 0.42], steel, true);
  box('REPAIR_GATE_TOP', [0.12, 0.12, 0.92], [gx, 1.5, BELT.z], dark, false);
  box('REPAIR_GATE_LIGHT', [0.14, 0.05, 0.6], [gx, 1.42, BELT.z], mint, false);
  for (let i = 0; i < 6; i++) box('REPAIR_GATE_CURTAIN', [0.01, 0.75, 0.11], [gx, BELT.top + 0.42, BELT.z - 0.3 + i * 0.12], new THREE.MeshStandardMaterial({ color: 0x9fd8e8, transparent: true, opacity: 0.45 }), false);
  // 정상 장비는 사라지지 않고, 방향 전환 볼 롤러가 있는 3칸 대기대에 남는다.
  box('REPAIR_RECEIVER_BODY',[1.8,.56,2.8],[RECEIVER.x,.28,RECEIVER.z],dark,true);
  box('REPAIR_RECEIVER_DECK',[1.78,.045,2.78],[RECEIVER.x,.59,RECEIVER.z],steel,false);
  box('REPAIR_RECEIVER_BRIDGE',[.55,.55,.58],[5.075,.275,BELT.z],dark,true);
  const balls=new THREE.InstancedMesh(new THREE.SphereGeometry(.026,8,6),steel,180);
  balls.name='REPAIR_BALL_TRANSFER_DECK';const temp=new THREE.Object3D();
  for(let i=0;i<180;i++){temp.position.set(3.1+(i%10)*.175,.594,7.14+Math.floor(i/10)*.15);temp.updateMatrix();balls.setMatrixAt(i,temp.matrix);}g.add(balls);
  for(let x=4.84;x<5.34;x+=.09){const roller=new THREE.Mesh(new THREE.CylinderGeometry(.035,.035,.49,12),steel);roller.rotation.x=Math.PI/2;roller.position.set(x,.585,BELT.z);g.add(roller);}
  for(const offset of [-1.35,-.425,.425,1.35])box('REPAIR_RECEIVER_DIVIDER',[1.7,.035,.025],[RECEIVER.x,.64,RECEIVER.z+offset],mint,false);
  sign(g,'검수 완료 · 출고 대기',RECEIVER.x,1.28,10.05,'#60edaa',2.3);

  // 밀폐 처리실: 실제 빈 입구와 벽·지붕을 두고, 물품이 완전히 들어간 뒤 셔터를 닫는다.
  const chamber=new THREE.Group();chamber.name='REPAIR_SHREDDER';chamber.position.x=SHRED_POS.x;g.add(chamber);
  const chamberPart=(name,size,pos,m)=>{const o=box(name,size,pos,m,false);g.updateMatrixWorld(true);chamber.attach(o);return o;};
  chamberPart('REPAIR_PROCESS_FLOOR',[1.8,.14,1.26],[PROCESS_X,.55,BELT.z],dark);
  chamberPart('REPAIR_PROCESS_ROOF',[1.8,.16,1.26],[PROCESS_X,1.84,BELT.z],dark);
  for(const s of [-1,1])chamberPart('REPAIR_PROCESS_SIDE',[1.8,1.4,.12],[PROCESS_X,1.19,BELT.z+s*.63],mat(0xdce7e4));
  chamberPart('REPAIR_PROCESS_BACK',[.13,1.4,1.26],[15.08,1.19,BELT.z],dark);
  const shutter=chamberPart('REPAIR_PROCESS_SHUTTER',[.055,1.08,1.12],[13.36,1.20,BELT.z],steel);
  shutter.scale.y=.001;shutter.position.y=1.74;
  chamberPart('REPAIR_SHUTTER_CASSETTE',[.23,.23,1.36],[13.36,1.85,BELT.z],dark);
  chamberPart('REPAIR_PROCESS_STATUS',[.04,.06,.70],[13.325,1.74,BELT.z],amber);
  const processCollider=new THREE.Mesh(new THREE.BoxGeometry(1.9,1.94,1.4));processCollider.name='COL_REPAIR_SHREDDER';processCollider.position.set(PROCESS_X,.97,BELT.z);processCollider.userData={kind:'static',collider:'box'};colliders.add(processCollider);
  box('REPAIR_SHREDDER_CHUTE', [0.5, 0.05, 0.7], [SHRED_POS.x, 0.32, SHRED_POS.z - 0.75], steel, false);
  box('REPAIR_RECOVERY_HOOD',[.6,.22,.35],[SHRED_POS.x,.49,SHRED_POS.z-.75],dark,false);
  // 회수 원자재 팔레트
  box('REPAIR_PILE_PALLET', [1.2, 0.12, 1.0], [PILE_POS.x, 0.06, PILE_POS.z], mat(0x9c7a4f), false);
  // 표지판(앞뒤 두 장)
  sign(g, '③ 검수 · 수리', ARM_POS.x, 2.6, ARM_POS.z - 0.6, '#5fe3d6', 3.2);
  sign(g, '출고 벨트 ▶', 7.2, 1.25, BELT.z + 0.32, '#60edaa', 1.4);
  sign(g, '◀ 재활용 벨트', 11.8, 1.25, BELT.z + 0.32, '#ff8a5c', 1.4);
  sign(g, '출고 게이트', gx, 1.9, BELT.z, '#60edaa', 1.2);
  sign(g, '♻ 분해기', SHRED_POS.x, 1.75, SHRED_POS.z - 0.52, '#ff8a5c', 1.2);
  sign(g, '회수 원자재 → 비축', PILE_POS.x, 1.0, PILE_POS.z - 0.55, '#ffc169', 1.6);
}

function stripeTexture() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 64;
  const x = c.getContext('2d');
  x.fillStyle = '#1b2228'; x.fillRect(0, 0, 64, 64);
  x.fillStyle = '#2e3a44'; for (let i = 0; i < 64; i += 16) x.fillRect(i, 0, 6, 64);
  x.fillStyle = '#3f4d58'; x.fillRect(0, 0, 64, 3); x.fillRect(0, 61, 64, 3);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function sign(group, text, x, y, z, color, w) {
  const c = futureWorld ? futureSignCanvas(text, color) : document.createElement('canvas');
  if (!futureWorld) {
    c.width = 1024; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#10232e'; ctx.fillRect(0, 0, 1024, 256);
    ctx.fillStyle = color; ctx.fillRect(0, 0, 1024, 14);
    ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '900 100px "Malgun Gothic", sans-serif';
    ctx.fillText(text, 512, 140);
  }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const geo = new THREE.PlaneGeometry(w, w / 4);
  const m = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
  for (const back of [false, true]) {
    const p = new THREE.Mesh(geo, m);
    p.position.set(x, y, z + (back ? -0.004 : 0)); p.rotation.y = back ? Math.PI : 0;
    p.raycast = () => {}; group.add(p);
  }
}

// ---------- 진행 ----------
export class RepairBay {
  constructor({ quest, scene, armScene }) {
    this.quest = quest;
    this.scene = scene;
    this.slots = TABLES.map((t) => ({ pos: t, item: null }));
    this.mistakes = 0;
    this.decisions = 0;
    this.pending = null; // 결정을 기다리는 슬롯
    this.movers = []; // 팔 → 벨트 → 게이트/분해기로 가는 장비
    this.completed=[];this.outputSlots=Array(3).fill(null);
    this.ingots = []; // 분해기에서 나온 금속 잉곳(회수 원자재 팔레트)
    this.recovered = {}; // 회수한 금속 kg
    this.sparks = this.makeSparks();
    this.light = new THREE.PointLight(0xffa64d, 0, 3.2, 2);
    scene.add(this.light);
    this.arm = this.setupArm(armScene);
    this.belts = ['REPAIR_BELT_OUT', 'REPAIR_BELT_REC'].map((n) => scene.getObjectByName(n)).filter(Boolean);
    this.shredder = scene.getObjectByName('REPAIR_SHREDDER');
    this.shutter=scene.getObjectByName('REPAIR_PROCESS_SHUTTER');
    this.ui = document.createElement('div');
    this.ui.id = 'repair-ui';
    this.ui.className = 'hidden';
    document.body.appendChild(this.ui);
    this.ui.addEventListener('click', (e) => { const b = e.target.closest('[data-r]'); if (b) this.choose(b.dataset.r); });
    this.tags = TABLES.map(() => this.makeTag());
    this.pickEquipment();
    // 출고 퀘스트와 잇기: 지시서 줄 · 클리어 조건 · 처음부터 다시
    const q = quest;
    const orderLine = q.orderLine.bind(q);
    q.orderLine = () => [q.needStock ? orderLine() : '', q.needEquip ? this.orderLine() : ''].filter(Boolean).join('  ');
    q.extraDone = () => this.allDone();
    q.bay = this;
    const reset = q.reset.bind(q);
    q.reset = () => { this.reset(); reset(); };
  }

  // 손이 닿는 서로 다른 품목을 고르고, 각 장비의 상태도 독립적으로 정한다.
  pickEquipment() {
    this.equip = drawInspectionOrder(this.quest.items, EQUIP_COUNT).map(({ item: it, repair }) => {
      it.repair = repair;
      it.marker = this.makeMarker(it);
      return it;
    });
  }

  orderLine() {
    return this.equip.map((it) => `${it.repair.done ? '✔' : '🔧'} ${it.goods.name}`).join('  ');
  }

  get doneCount() { return this.equip.filter((it) => it.repair.done).length; }
  allDone() { return this.equip.every((it) => it.repair.done); }

  // 들고 있는 장비를 가까운 빈 작업대에 올린다(검수 대상만). 처리했으면 true
  tryPlace(it) {
    if (!this.quest.needEquip || !it.repair || it.repair.done) return false;
    const r = this.quest.robot;
    let best = null, bd = 2.0;
    for (const s of this.slots) {
      if (s.item) continue;
      const d = Math.hypot(s.pos.x - r.position.x, s.pos.z - r.position.z);
      if (d < bd) { bd = d; best = s; }
    }
    if (!best) {
      const near = Math.hypot(ARM_POS.x - r.position.x, ARM_POS.z - r.position.z) < 3;
      if (near) { this.quest.say('작업대 두 칸이 모두 차 있어요. 수리가 끝나길 기다리거나 결정을 먼저 해 주세요', 3); return true; }
      return false;
    }
    const q = this.quest;
    q._fullSize(it);
    q.scene.attach(it.mesh);
    // 작업대 위에 맞게 줄여 올린다
    const box = new THREE.Box3().setFromObject(it.mesh);
    const size = box.getSize(new THREE.Vector3());
    const k = Math.min(1, 0.8 / Math.max(size.x, size.z), 0.7 / size.y);
    it.mesh.scale.setScalar(k);
    it.mesh.quaternion.identity();
    it.mesh.position.set(best.pos.x, 0, best.pos.z);
    it.mesh.updateMatrixWorld(true);
    const b2 = new THREE.Box3().setFromObject(it.mesh);
    it.mesh.position.y += TABLE.h - b2.min.y + 0.002;
    it.state = 'repair';
    if (it.marker) it.marker.visible = false;
    q.robot.setHolding(null);
    q.lift = 0;
    best.item = it;
    best.phase = 'decide';
    best.t = 0;
    q.started = true;
    q.onChange?.();
    this.pending = best;
    this.openUI(best);
    this.beep(660, 0.08);
    return true;
  }

  openUI(slot) {
    const it = slot.item, rp = it.repair, name = it.goods.name;
    let html;
    if (rp.kind === 'ok') {
      html = `<div class="r-head ok">✅ 검수 결과 — 이상 없음</div><p><b>${name}</b>에 고장이 없어요. 출고 벨트로 보낼게요.</p>
        <div class="r-btns"><button data-r="ok"><kbd>1</kbd> 확인 · 출고 벨트로</button></div>`;
    } else if (rp.kind === 'fix') {
      html = `<div class="r-head fix">🔧 검수 결과 — 고칠 수 있는 고장</div><p><b>${name}</b>에 <b>${rp.fault}</b>${josa(rp.fault, '이', '가')} 있습니다.<br>수리하시겠습니까?</p>
        <div class="r-btns"><button data-r="fix"><kbd>1</kbd> 수리하기</button><button data-r="scrap" class="sub"><kbd>2</kbd> 재활용</button></div>`;
    } else {
      html = `<div class="r-head scrap">♻️ 검수 결과 — 심한 고장</div><p><b>${name}</b>: <b>${rp.fault}</b>.<br>이 부품은 수리할 수 없습니다. 재활용하시겠습니까?</p>
        <div class="r-btns"><button data-r="scrap"><kbd>1</kbd> 재활용하기</button><button data-r="fix" class="sub"><kbd>2</kbd> 수리 시도</button></div>`;
    }
    this.ui.innerHTML = html + '<div class="r-foot"><kbd>←</kbd> <kbd>→</kbd> 고르고 <kbd>Enter</kbd>(또는 <kbd>Space</kbd> · <kbd>E</kbd>)로 결정 · 숫자 <kbd>1</kbd> <kbd>2</kbd>도 돼요</div>';
    this.ui.classList.remove('hidden');
    this.sel = 0; // 원격조종 중에는 마우스가 시점에 잡혀 있어 클릭이 안 되므로 화살표로 고른다
    this.markSel();
  }

  markSel() {
    this.ui.querySelectorAll('[data-r]').forEach((b, i) => b.classList.toggle('sel', i === this.sel));
  }

  closeUI() { this.ui.classList.add('hidden'); this.pending = null; }

  // 키보드: 결정 창이 떠 있으면 ← → · Enter · 1 / 2
  key(code) {
    if (!this.pending) return false;
    const btns = [...this.ui.querySelectorAll('[data-r]')];
    if (code === 'ArrowLeft' || code === 'ArrowUp' || code === 'ArrowRight' || code === 'ArrowDown') {
      const d = code === 'ArrowLeft' || code === 'ArrowUp' ? -1 : 1;
      this.sel = (this.sel + d + btns.length) % btns.length;
      this.markSel();
      this.beep(520, 0.03);
      return true;
    }
    if (code === 'Enter' || code === 'NumpadEnter' || code === 'Space' || code === 'KeyE') { this.choose(btns[this.sel]?.dataset.r); return true; }
    const k = this.pending.item.repair.kind;
    if (code === 'Digit1' || code === 'Numpad1') { this.choose(k === 'ok' ? 'ok' : k === 'fix' ? 'fix' : 'scrap'); return true; }
    if ((code === 'Digit2' || code === 'Numpad2') && k !== 'ok') { this.choose(k === 'fix' ? 'scrap' : 'fix'); return true; }
    return false;
  }

  choose(action) {
    const slot = this.pending;
    if (!slot) return;
    const rp = slot.item.repair;
    this.decisions += 1;
    const right = (rp.kind === 'ok' && action === 'ok') || (rp.kind === 'fix' && action === 'fix') || (rp.kind === 'scrap' && action === 'scrap');
    if (!right) this.mistakes += 1;
    this.closeUI();
    if (action === 'ok') { this.quest.say(`✅ ${slot.item.goods.name} 이상 없음 → 로봇팔이 출고 벨트에 올려요`, 3); return this.toBelt(slot, 'out'); }
    if (action === 'fix') {
      slot.phase = rp.kind === 'fix' ? 'repair' : 'fail';
      slot.t = 0;
      slot.dur = rp.kind === 'fix' ? REPAIR_SEC : FAIL_SEC;
      this.quest.say(`🔧 로봇팔이 ${slot.item.goods.name} 수리를 시작해요 — 그동안 다른 물건을 찾으세요`, 3.5);
      return undefined;
    }
    // 재활용
    this.quest.say(rp.kind === 'fix' ? '고칠 수 있는 장비를 재활용했어요 — 세금 낭비예요(판단 실수)' : `♻ ${slot.item.goods.name} → 로봇팔이 재활용 벨트에 올려요`, 3.5);
    return this.toBelt(slot, 'rec');
  }

  // 작업대 → (로봇팔) → 벨트. 팔이 다른 장비를 옮기는 중이면 순서를 기다린다
  toBelt(slot, route) {
    slot.phase = 'wait';
    slot.route = route;
  }

  // 벨트 끝에 닿았을 때: 출고 게이트로 나가거나, 분해기에서 금속으로 회수
  arrive(m) {
    const it = m.it;
    it.repair.done = true;
    it.repair.result = m.route === 'out' ? 'staged' : 'scrap';
    // 정상 물품은 대기대 위에 계속 남긴다. 재활용품만 밀폐 처리 완료 후 숨긴다.
    it.mesh.visible = m.route === 'out';
    it.state = 'delivered';
    this.completed.push(m);
    if (m.route === 'out') {
      this.quest.say(`📦 ${it.goods.name} 검수 완료 — 출고 대기대 ${m.outputSlot+1}번 칸에 적재했어요`, 3);
      this.beep(988, 0.14);
    } else {
      const got = FAULTS[it.goods.name].metal;
      got.forEach(([metal,kg],i)=>{this.recovered[metal]=(this.recovered[metal]??0)+kg;this.addIngot(metal,i*.3);});
      this.quest.say(`♻ 분해 완료 — ${got.map(([mt, kg]) => `${mt} ${kg}kg`).join(' · ')} 회수 → 비축 원자재로`, 3.5);
      this.crunch();
      this.shakeT = 0.6;
    }
    this.quest.onChange?.();
    this.quest.checkClear?.();
  }

  addIngot(metal,delay=0) {
    const n = this.ingots.length;
    const mesh = new THREE.Mesh(_ingotGeo, new THREE.MeshStandardMaterial({ color: METAL_COLOR[metal] ?? 0xaaaaaa, metalness: 0.85, roughness: 0.3 }));
    const col = n % 3, row = Math.floor(n / 3) % 2, layer = Math.floor(n / 6);
    mesh.position.set(PILE_POS.x - 0.35 + col * 0.35, 0.12 + 0.05 + layer * 0.1, PILE_POS.z - 0.2 + row * 0.4);
    mesh.rotation.y = (n % 2) * 0.08;
    mesh.userData.delivery={from:new THREE.Vector3(SHRED_POS.x,.36,SHRED_POS.z-.75),to:mesh.position.clone(),t:-delay};
    mesh.position.copy(mesh.userData.delivery.from);mesh.visible=false;
    mesh.raycast = () => {};
    this.scene.add(mesh);
    this.ingots.push(mesh);
  }

  reset() {
    for (const s of this.slots) { s.item = null; s.phase = null; }
    this.closeUI();
    this.movers = [];
    this.completed=[];this.outputSlots=Array(3).fill(null);this.setShutter(0);
    for (const m of this.ingots) m.removeFromParent();
    this.ingots = [];
    this.recovered = {};
    for (const it of this.equip ?? []) {
      it.marker?.removeFromParent();
      if (it.state === 'carried') this.quest.robot.setHolding(null);
      this.quest._fullSize(it);
      this.scene.attach(it.mesh);
      it.mesh.visible = true;
      it.mesh.position.copy(it.home.pos);
      it.mesh.quaternion.copy(it.home.quat);
      it.state = 'free';
      delete it.repair;
    }
    this.mistakes = 0;
    this.decisions = 0;
    this.pickEquipment();
  }

  // ---------- 매 프레임 ----------
  update(dt, active, camera) {
    const t = performance.now() / 1000;
    const showEquip = this.quest.needEquip;
    for (const it of this.equip) if (it.marker) {
      it.marker.visible = active && showEquip && it.state === 'free' && !it.repair.done;
      it.marker.position.copy(it.mesh.position).add(_markerUp);
      it.marker.position.y += 0.08 * Math.sin(t * 3);
    }
    if (!active) this.closeUI();
    // 팔이 할 일: 벨트로 옮길 장비가 있으면 그것 먼저(옮기는 동안 수리 시간은 멈춘다)
    const lifting = this.movers.find((m) => m.stage === 'lift');
    if (!lifting) {
      const s = this.slots.find((x) => x.item && x.phase === 'wait'&&!this.movers.some(m=>m.route===x.route));
      if (s) this.startLift(s);
    }
    this.slots.forEach((s, i) => {
      const tag = this.tags[i];
      tag.visible = !!s.item;
      if (!s.item) return;
      tag.position.set(s.pos.x, TABLE.h + 1.25, s.pos.z);
      if (s.phase === 'repair' || s.phase === 'fail') {
        if (!this.movers.some((m) => m.stage === 'lift')) s.t += dt;
        const k = Math.min(1, s.t / s.dur);
        this.drawTag(tag, s.item.goods.name, s.phase === 'repair' ? `수리 중 ${Math.round(k * 100)}%` : `수리 시도 ${Math.round(k * 100)}%`, k, '#ffb547');
        if (k >= 1) {
          if (s.phase === 'repair') { this.quest.say(`🔧 ${s.item.goods.name} 수리 완료 → 출고 벨트로`, 3); this.beep(880, 0.1); this.toBelt(s, 'out'); }
          else { this.quest.say('수리 실패 — 수리할 수 없는 고장이었어요. 재활용 벨트로 보냅니다(판단 실수)', 3.5); this.toBelt(s, 'rec'); }
        }
      } else if (s.phase === 'wait') {
        this.drawTag(tag, s.item.goods.name, s.route === 'out' ? '▶ 출고 벨트로' : '▶ 재활용 벨트로', 1, s.route === 'out' ? '#60edaa' : '#ff8a5c');
      } else if (s.phase === 'decide') {
        this.drawTag(tag, s.item.goods.name, '검수 결과 확인 · ← → Enter', 0, '#5fe3d6');
      }
    });
    this.updateMovers(dt);
    this.updateRecovery(dt);
    // 팔: 옮기는 중이면 장비를 들고, 아니면 수리 중인 칸을 토치로
    const lift = this.movers.find((m) => m.stage === 'lift') ?? null;
    const working = lift ? null : this.slots.find((s) => s.item && (s.phase === 'repair' || s.phase === 'fail')) ?? null;
    this.animateArm(dt, working, lift, t);
    this.updateSparks(dt, working);
    // 벨트 무늬 흐르기 · 분해기 흔들림 · 잉곳 떨어지기
    for (const b of this.belts) b.material.map.offset.x -= b.userData.beltDir * dt * BELT_SPEED / 0.5;
    if (this.shredder) {
      this.shakeT = Math.max(0, (this.shakeT ?? 0) - dt);
      this.shredder.position.x = SHRED_POS.x + (this.shakeT > 0 ? (Math.random() - 0.5) * 0.04 : 0);
    }
  }

  startLift(s) {
    if(this.movers.some(m=>m.route===s.route))return false;
    const outputSlot=s.route==='out'?this.outputSlots.findIndex(x=>!x):-1;
    if(s.route==='out'&&outputSlot<0)return false;
    const it = s.item;
    it.mesh.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(it.mesh);
    const c = box.getCenter(new THREE.Vector3());
    const h = box.max.y - box.min.y;
    const drop = new THREE.Vector3(BELT.mid + (s.route === 'out' ? -0.35 : 0.35), BELT.top + h / 2 + 0.005, BELT.z);
    if(outputSlot>=0)this.outputSlots[outputSlot]=it;
    this.movers.push({ it, route: s.route, stage: 'lift', t: 0, from: c, to: drop, h, off: it.mesh.position.clone().sub(c),outputSlot });
    s.item = null;
    s.phase = null;
    this.beep(440, 0.05);
    return true;
  }

  setShutter(closed){
    if(!this.shutter)return;
    const u=THREE.MathUtils.clamp(closed,0,1);this.shutter.userData.closed=u;
    this.shutter.scale.y=Math.max(.001,u);this.shutter.position.y=1.74-.54*u;
  }

  updateRecovery(dt){
    for(const mesh of this.ingots){
      const s=mesh.userData.delivery;if(!s||s.t>=1.8)continue;
      s.t+=dt;if(s.t<0)continue;mesh.visible=true;
      const u=THREE.MathUtils.clamp(s.t/1.8,0,1),k=u*u*(3-2*u);
      mesh.position.lerpVectors(s.from,s.to,k);mesh.position.y+=Math.sin(Math.PI*u)*.06;
    }
  }

  updateMovers(dt) {
    dt=Math.min(dt,.05);
    for (const m of this.movers) {
      const mesh = m.it.mesh;
      if (m.stage === 'lift') {
        m.t = Math.min(1, m.t + dt / LIFT_SEC);
        const k = m.t * m.t * (3 - 2 * m.t);
        m.pos = (m.pos ?? new THREE.Vector3()).lerpVectors(m.from, m.to, k);
        m.pos.y += Math.sin(k * Math.PI) * 0.35;
        mesh.position.copy(m.pos).add(m.off);
        if (m.t >= 1) m.stage = 'belt';
      } else if (m.stage === 'belt') {
        const dir = m.route === 'out' ? -1 : 1;
        const end = m.route === 'out' ? BELT.outEnd + 0.1 : BELT.recEnd + 0.05;
        const center=mesh.position.x-m.off.x;
        const next=dir<0?Math.max(end,center-BELT_SPEED*dt):Math.min(end,center+BELT_SPEED*dt);
        mesh.position.x=next+m.off.x;
        if(next===end){m.stage=m.route==='out'?'receive':'intake';m.t=0;}
      } else if(m.stage==='receive'||m.stage==='sort'||m.stage==='intake'){
        // 같은 물품을 원래 크기로 롤러 위에서 보낸다. 물체를 새로 만들지 않는다.
        const target=m.stage==='intake'?new THREE.Vector3(PROCESS_X,m.to.y,BELT.z):
          m.stage==='receive'?new THREE.Vector3(4.35,m.to.y,BELT.z):new THREE.Vector3(3.65,m.to.y,RECEIVER.z+RECEIVER.slots[m.outputSlot]);
        const center=mesh.position.clone().sub(m.off),delta=target.clone().sub(center),distance=delta.length();
        const speed=m.stage==='intake'?.48:.65;
        if(distance<=speed*dt){
          mesh.position.copy(target).add(m.off);
          if(m.stage==='receive')m.stage='sort';
          else if(m.stage==='sort'){m.stage='done';this.arrive(m);}
          else{m.stage='seal';m.t=0;}
        }else mesh.position.addScaledVector(delta,speed*dt/distance);
      } else if(m.stage==='seal'){
        m.t+=dt;this.setShutter(m.t/1.2);
        if(m.t>=1.2){this.setShutter(1);m.stage='process';m.t=0;}
      } else if(m.stage==='process'){
        m.t+=dt;this.shakeT=.12;
        if(m.t>=3.8){this.arrive(m);m.stage='reopen';m.t=0;}
      } else if(m.stage==='reopen'){
        m.t+=dt;this.setShutter(1-m.t/1.2);
        if(m.t>=1.2){this.setShutter(0);m.stage='done';}
      }
    }
    this.movers = this.movers.filter((m) => m.stage !== 'done');
  }

  // ---------- 로봇팔 ----------
  setupArm(armScene) {
    if(EXPANDED_WORKSHOP){
      const rig=new PackingArm(this.scene,ARM_POS.x,ARM_POS.z,PEDESTAL_H);
      return {root:rig.root,rig,tip:rig.gripper};
    }
    if (!armScene) return null;
    const root = armScene;
    root.position.set(ARM_POS.x, PEDESTAL_H, ARM_POS.z);
    root.traverse((o) => { o.raycast = () => {}; });
    this.scene.add(root);
    const get = (n) => root.getObjectByName(n);
    const arm = { root, yaw: get('ARM_YAW'), shoulder: get('ARM_SHOULDER'), elbow: get('ARM_ELBOW'), wrist: get('ARM_WRIST'), tip: get('ARM_TORCH_TIP'),
      cur: { yaw: 0, s: 0, e: -Math.PI / 2 + 0.6, w: 0 } };
    return arm;
  }

  animateArm(dt, slot, lift, t) {
    const a = this.arm;
    if(a?.rig){
      let target;
      if(lift?.pos)target=new THREE.Vector3(lift.pos.x,lift.pos.y+lift.h/2+.23,lift.pos.z);
      else if(slot){const top=new THREE.Box3().setFromObject(slot.item.mesh).max.y;target=new THREE.Vector3(slot.pos.x+.10*Math.sin(t*2),top+.23,slot.pos.z+.08*Math.cos(t));}
      else target=a.rig.home;
      a.rig.pose(target);a.rig.setGrip(lift?.pos?1:0);return;
    }
    if (!a?.yaw) return;
    let goal;
    if (lift?.pos) {
      // 장비 윗면을 집은 채 벨트로 옮긴다
      goal = this.solve(lift.pos.x, lift.pos.y + lift.h / 2 + 0.02, lift.pos.z);
    } else if (slot) {
      // 작업대 위 장비 윗면 근처를 토치로 훑는다(작은 원을 그리며)
      const m = slot.item.mesh;
      const top = new THREE.Box3().setFromObject(m).max.y;
      const tx = slot.pos.x + 0.12 * Math.sin(t * 2.1), tz = slot.pos.z + 0.1 * Math.cos(t * 1.7);
      goal = this.solve(tx, top + 0.06, tz);
    } else {
      goal = { yaw: Math.sin(t * 0.3) * 0.3, s: -0.15, e: -0.9, w: 0.6 }; // 쉬는 자세(살짝 숙인 채 천천히 둘러봄)
    }
    const k = 1 - Math.exp(-(lift ? 10 : 5) * dt);
    const c = a.cur;
    c.yaw += wrap(goal.yaw - c.yaw) * k; c.s += (goal.s - c.s) * k; c.e += (goal.e - c.e) * k; c.w += (goal.w - c.w) * k;
    a.yaw.rotation.y = c.yaw;
    a.shoulder.rotation.x = c.s;
    a.elbow.rotation.x = c.e;
    a.wrist.rotation.x = c.w;
  }

  // 2관절 역기구학: 토치 끝이 (x, y, z)에 오도록 각도를 구한다(토치는 아래를 향하게)
  solve(x, y, z) {
    const base = this.arm.root.position;
    const dx = x - base.x, dz = z - base.z;
    const yaw = Math.atan2(-dx, -dz); // 팔의 앞(-Z)이 목표를 보게
    const F = Math.hypot(dx, dz);
    const TORCH = 0.24;
    const Y = (y + TORCH) - (base.y + SHOULDER_Y); // 손목 높이(어깨 기준)
    const d = Math.min(Math.hypot(F, Y), L1 + L2 - 0.01);
    const theta = Math.atan2(F, Y); // 수직에서 앞으로 기운 각
    const alpha = Math.acos(THREE.MathUtils.clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1));
    const lean = theta - alpha; // 위팔이 수직에서 앞으로 기운 각(팔꿈치를 위로)
    const ex = L1 * Math.sin(lean), ey = L1 * Math.cos(lean);
    const c = Math.atan2(F * (d / Math.hypot(F, Y)) - ex, Y * (d / Math.hypot(F, Y)) - ey); // 아래팔이 수직에서 기운 각
    const s = -lean;
    const total = Math.PI / 2 - c;
    return { yaw, s, e: total - s, w: -total };
  }

  // ---------- 불꽃 · 빛 · 소리 ----------
  makeSparks() {
    const n = 140;
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(n * 3);
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffc56b, size: 0.035, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    pts.frustumCulled = false;
    pts.raycast = () => {};
    this.scene.add(pts);
    return { pts, pos, vel: Array.from({ length: n }, () => new THREE.Vector3()), life: new Float32Array(n), n, next: 0 };
  }

  updateSparks(dt, slot) {
    const S = this.sparks;
    const tip = this.arm?.tip?.getWorldPosition(_tip);
    const on = !!slot && !!tip;
    if (on) {
      // 치지직: 불규칙하게 몰아서 튄다
      const burst = Math.random() < 0.35 ? 10 : 2;
      for (let b = 0; b < burst; b++) {
        const i = S.next; S.next = (S.next + 1) % S.n;
        S.life[i] = 0.25 + Math.random() * 0.35;
        S.pos[i * 3] = tip.x; S.pos[i * 3 + 1] = tip.y; S.pos[i * 3 + 2] = tip.z;
        S.vel[i].set((Math.random() - 0.5) * 2.4, Math.random() * 1.6 + 0.4, (Math.random() - 0.5) * 2.4);
      }
      this.light.position.copy(tip);
      this.light.intensity = 1.2 + Math.random() * 2.2; // 깜빡임(약하게)
      this.crackle(dt);
    } else {
      this.light.intensity = 0;
    }
    for (let i = 0; i < S.n; i++) {
      if (S.life[i] <= 0) { S.pos[i * 3 + 1] = -100; continue; }
      S.life[i] -= dt;
      S.vel[i].y -= 6 * dt;
      S.pos[i * 3] += S.vel[i].x * dt; S.pos[i * 3 + 1] += S.vel[i].y * dt; S.pos[i * 3 + 2] += S.vel[i].z * dt;
      if (S.pos[i * 3 + 1] < TABLE.h) { S.pos[i * 3 + 1] = TABLE.h; S.vel[i].y *= -0.3; }
    }
    S.pts.geometry.attributes.position.needsUpdate = true;
  }

  audio() {
    try { this.ac ??= new AudioContext(); return this.ac; } catch { return null; }
  }

  // "치지직": 짧은 잡음 조각을 불규칙하게
  crackle(dt) {
    this.crackT = (this.crackT ?? 0) - dt;
    if (this.crackT > 0) return;
    this.crackT = 0.05 + Math.random() * 0.12;
    this.noise(0.03 + Math.random() * 0.05, 1800, 0.05);
  }

  // 분해기 "드르륵": 낮은 잡음을 길게
  crunch() { this.noise(0.6, 180, 0.12); }

  noise(sec, hp, gain) {
    const ac = this.audio(); if (!ac) return;
    const len = Math.floor(ac.sampleRate * sec);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource(); src.buffer = buf;
    const f = ac.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp;
    const v = ac.createGain(); v.gain.value = gain;
    src.connect(f).connect(v).connect(ac.destination);
    src.start();
  }

  beep(freq, dur) {
    const ac = this.audio(); if (!ac) return;
    const o = ac.createOscillator(), v = ac.createGain();
    o.type = 'triangle'; o.frequency.value = freq;
    v.gain.setValueAtTime(0.08, ac.currentTime);
    v.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
    o.connect(v).connect(ac.destination); o.start(); o.stop(ac.currentTime + dur);
  }

  // ---------- 표지 ----------
  makeMarker(it) {
    const s = labelSprite('🔧 검수 대상', it.goods.name, '#5fe3d6');
    s.scale.set(1.1, 0.41, 1);
    this.scene.add(s);
    return s;
  }

  makeTag() {
    const c = document.createElement('canvas'); c.width = 512; c.height = 192;
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, toneMapped: false }));
    s.scale.set(1.3, 0.49, 1); s.renderOrder = 45; s.visible = false; s.userData.c = c; s.userData.tex = tex;
    this.scene.add(s);
    return s;
  }

  drawTag(s, name, status, k, color) {
    const key = `${name}|${status}`;
    if (s.userData.key === key) return;
    s.userData.key = key;
    const c = s.userData.c, x = c.getContext('2d');
    x.clearRect(0, 0, 512, 192);
    x.fillStyle = 'rgba(16,35,46,0.92)'; x.fillRect(4, 4, 504, 184);
    x.strokeStyle = color; x.lineWidth = 6; x.strokeRect(4, 4, 504, 184);
    x.fillStyle = '#fff'; x.font = '800 44px "Malgun Gothic", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(name, 256, 52);
    x.fillStyle = color; x.font = '700 36px "Malgun Gothic", sans-serif';
    x.fillText(status, 256, 104);
    x.fillStyle = 'rgba(255,255,255,0.15)'; x.fillRect(40, 140, 432, 22);
    x.fillStyle = color; x.fillRect(40, 140, 432 * k, 22);
    s.userData.tex.needsUpdate = true;
  }
}

function labelSprite(title, sub, color) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 192;
  const x = c.getContext('2d');
  x.fillStyle = 'rgba(16,35,46,0.9)'; x.fillRect(4, 4, 504, 150);
  x.strokeStyle = color; x.lineWidth = 6; x.strokeRect(4, 4, 504, 150);
  x.fillStyle = color; x.beginPath(); x.moveTo(226, 154); x.lineTo(286, 154); x.lineTo(256, 188); x.fill();
  x.fillStyle = color; x.font = '800 42px "Malgun Gothic", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(title, 256, 52);
  x.fillStyle = '#fff'; x.font = '800 44px "Malgun Gothic", sans-serif';
  x.fillText(sub, 256, 108);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, toneMapped: false }));
  s.renderOrder = 44;
  s.raycast = () => {};
  return s;
}

// 받침 글자에 따라 조사 고르기(마지막 글자에 받침이 있으면 a, 없으면 b)
const josa = (word, a, b) => { const c = word.charCodeAt(word.length - 1) - 0xac00; return c >= 0 && c <= 11171 && c % 28 ? a : b; };
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const _markerUp = new THREE.Vector3(0, 0.9, 0);
const _tip = new THREE.Vector3();
const _ingotGeo = new THREE.BoxGeometry(0.3, 0.09, 0.14);
