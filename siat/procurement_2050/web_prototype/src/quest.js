import * as THREE from 'three';
import { MeshBVH, acceleratedRaycast } from 'three-mesh-bvh';
import { findAll } from './robot.js';
import { STOCK_ITEMS, stockBoxMaterials, stockNameplate } from './stockboxes.js';
import { GOODS, goodsLabel, tallyLines } from './goods.js';
import { cartonAtlas, remapBoxUV, drumAtlas, remapDrumUV, drumColorOf, DRUM_VARIANT_COUNT } from './cartons.js';
import { propGeometry, propMaterial, shelfTag } from './props3d.js';

// 창고 원격조종 퀘스트: 출고 지시서에 적힌 비축 물자 상자를 선반에서 찾아 집어(클릭/F/E) 출고 바구니에 넣는다.
// 선반의 크라프트 상자는 공공비축 품목(알루미늄·구리·니켈·아연·주석·납·요소) 라벨 상자로 바뀌고,
// 그중 지시서의 3개만 출고 대상이다. 다른 상자를 바구니에 넣으려 하면 "지시서에 없는 물자"라고 알려 준다.
// round 7: 창고의 모든 물품(랙 위 상자 · 드럼 · 포장 화물)도 화면 가운데로 바라보고 클릭하면 집어서 어디든 옮길 수 있다.
//   - 마우스 휠: 들어 올리는 높이(랙 2단까지 올려놓기)
//   - 내려놓기: 손 아래 가장 가까운 표면(바닥 · 탁자 · 랙 선반 · 다른 물품 위)에 놓는다
// 에셋 규약(warehouse_*.glb):
//  - 상자: type "pickup" 메시(item_id, label_ko, quest_id). 없으면 ANCHOR_WH_PICK_IN 앞 탁자 위에 임시 상자 3개.
//  - 바구니: 충돌 GLB의 트리거 type "drop_zone"(quest_id, target_count, quest_title_ko). 없으면 ANCHOR_WH_PICK_OUT 앞 탁자에 임시 바구니.
//  - 로봇 손 위치: narmi_robot.glb의 type "carry_socket". 없으면 몸(충돌 원통) 바로 앞.
//  - 창고 물품: WH_CARGO(재질별 메시로 병합됨). 연결된 덩어리 하나가 물품 하나다. 팔레트는 옮기지 않는다.

const _pad = new THREE.Box3(), _padPt = new THREE.Vector3();
const BOX = 0.42; // 임시 상자 한 변(m)
const PICK_REACH = 0.95; // 로봇 몸 앞면에서 집을 수 있는 거리(바라보지 않을 때)
const AIM_REACH = 2.2; // 바라보고 집을 때 로봇 중심에서 손이 닿는 수평 거리(몸 반경 더함)
const PICK_ANGLE = 60 * Math.PI / 180;
const ORDER_SIZE = 3; // 출고 지시서 품목 수
const LIFT_MAX = 1.5; // 손을 이만큼(m)까지 들어 올린다(휠)
const CARRY_MAX = 0.75; // 들고 있을 때 물품의 가장 긴 변이 이 길이를 넘으면 이만큼으로 줄여 보인다
const CARRY_DROP = 0.32; // 손을 이만큼 내려 든다: 정면 시야에는 안 보이고, 시점을 아래로 내리면 상자가 아래에 보인다
// 들고 있을 때 캡슐을 넓히는 최대치(m). 너무 넓히면 수납장 칸 안에서 물건을 집었을 때 기둥에 끼어 못 움직이므로 작게 둔다
const CARRY_EXTRA = 0.3;
const DROP_SLACK = new THREE.Vector3(0.45, 0.8, 0.45); // 바구니 판정 여유(로컬 축)
const FALLBACK_ITEMS = [
  { id: 'mask', label: '방역 마스크', color: 0xd9a066 },
  { id: 'sensor', label: '공기질 센서', color: 0x5fa8d3 },
  { id: 'ration', label: '비상 식량', color: 0x8bc34a },
];
// WH_CARGO 재질 → 물품 종류. attach는 다른 물품에 붙은 띠(같이 옮긴다)
const CARGO_KIND = {
  M_WH_Kraft: { label: '비축 물자 상자', kg: 12, goods: 'kraft' },
  M_WH_Drum: { label: '원자재 드럼', kg: 180, goods: 'drum' },
  M_Panel_WhiteGloss: { label: '포장 화물', kg: 240, goods: 'freight' },
  M_Accent_Green: { attach: true },
};
// 창고 업무 종류(어디서 VR로 들어왔는지): 임무 4 → 비축 출고만 / 임무 8 → 장비 검수 · 수리만 / 작전실 직접 → 둘 다
export const WH_MODES = {
  stock: { title: '비축 물자 방출 · 출고', short: '원자재 출고' },
  inspect: { title: '납품 장비 검수 · 수리', short: '장비 검수' },
  all: { title: '창고 자유 업무 · 출고 + 검수', short: '자유 업무' },
};

const NO_SUPPORT = /^(SCREEN_|HOLO_|LABEL_|WH_ROOF|WH_LIGHTS|WH_CCTV|WH_WALLS|WH_FLOOR_MARKS|WH_DOCK_DOORS)/;

export class WarehouseQuest {
  constructor({ scene, root, world, robot }) {
    this.scene = scene;
    this.root = root;
    this.world = world;
    this.robot = robot;
    this.items = []; // 손으로 옮길 수 있게 떼어 낸 물품(퀘스트 상자 + 옮긴 창고 물품)
    this.target = null; // 지금 집을 수 있는 것: item 또는 { cargo, comp }
    this.message = '';
    this.messageT = 0;
    this.elapsed = 0;
    this.started = false;
    this.cleared = false;
    this.clearTime = 0;
    this.onClear = null;
    this.lift = 0;
    this.moved = 0; // 옮긴 창고 물품 수
    this.raycaster = new THREE.Raycaster();
    this.raycaster.firstHitOnly = true;

    // --- 바구니(drop zone) ---
    const zone = world.triggers.find((t) => t.data.type === 'drop_zone');
    if (zone) {
      this.zone = zone;
      this.questId = zone.data.quest_id;
      this.title = zone.data.quest_title_ko;
      this.placeholderBasket = false;
    } else {
      this.zone = this._makeBasket(root);
      this.placeholderBasket = true;
    }
    this.title ??= '출고 바구니에 비축 물자 담기';


    // --- 손 위치 ---
    const socket = findAll(robot.root, (u) => u.type === 'carry_socket')[0];
    robot.root.updateMatrixWorld(true);
    this.socketLocal = socket
      ? robot.root.worldToLocal(socket.getWorldPosition(new THREE.Vector3()))
      : new THREE.Vector3(0, 1.15, -(robot.radius + 0.05));

    this.zoneCenter = this.zone.box.getCenter(new THREE.Vector3());
    this.zoneCenterWorld = this.zoneCenter.clone().applyMatrix4(this.zone.matrix);

    // --- 창고 물품 + 내려놓을 표면 ---
    this.cargo = new CargoField(root);

    // --- 상자(pickup) ---
    // 1) GLB에 type "pickup"이 있으면 그것 2) 없으면 선반의 크라프트 상자를 비축 물자 라벨 상자로 바꾼다
    // 3) 선반 상자가 모자라면 입고 탁자 위 임시 상자. 재질이 여러 개인 상자는 Group이라 Mesh로 한정하지 않는다
    const meshes = findAll(root, (u) => u.type === 'pickup' && (!this.questId || !u.quest_id || u.quest_id === this.questId));
    this.order = null;
    if (this._stockShelves()) {
      // 선반에서 찾는 방식이 되면 입고 탁자 위 상자(GLB pickup)는 쓰지 않는다
      for (const m of meshes) m.removeFromParent();
      this.placeholderBoxes = false;
      this.title = '출고 지시서대로 비축 물자 찾아 담기';
    } else if (meshes.length) {
      for (const m of meshes) this._addItem(m, m.userData.item_id ?? m.name, m.userData.label_ko ?? m.name);
      this.placeholderBoxes = false;
    } else {
      this._makeBoxes(root);
      this.placeholderBoxes = true;
    }
    this._stockModels();
    this._shelfPlates();
    this._instancePlates();
    this.total = this.order ? this.order.length : this.zone.data.target_count ?? this.items.length;
    this.supports = [];
    root.traverse((o) => {
      if (!o.isMesh || !o.visible || this._isItemMesh(o)) return;
      for (let p = o; p && p !== root; p = p.parent) if (NO_SUPPORT.test(p.name)) return;
      ensureBVH(o);
      this.supports.push(o);
    });
    this.targetBox = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)),
      new THREE.LineBasicMaterial({ color: 0x5ff0ff, transparent: true, opacity: 0.9, depthTest: false, toneMapped: false }));
    this.targetBox.name = 'CARRY_TARGET_BOX';
    this.targetBox.renderOrder = 30;
    this.targetBox.visible = false;
    this.targetBox.raycast = () => {};
    scene.add(this.targetBox);
  }

  get carried() { return this.items.find((i) => i.state === 'carried') ?? null; }
  // 자동화 화물도 기존 집기/내려놓기와 같은 물체로 등록한다(퀘스트 정답 수에는 포함하지 않는다).
  addAutomationItem(mesh, id, label) {
    return this._addItem(mesh, id, label, { quest: false, kg: 5, solid: false });
  }
  get mode() { return this._mode ?? 'all'; }
  get needStock() { return this.mode !== 'inspect'; }
  get needEquip() { return this.mode !== 'stock' && !!this.bay; }

  // 업무 종류를 바꾼다. 바뀌었거나 이미 끝난 판이면 처음부터 다시
  setMode(mode) {
    if (!WH_MODES[mode]) mode = 'all';
    const changed = mode !== this.mode;
    this._mode = mode;
    this.title = WH_MODES[mode].title;
    if (changed || this.cleared) this.reset();
    this.onChange?.();
  }

  // 화면 아래 진행 줄: 업무 이름 + 할 일 개수
  progressLine() {
    const parts = [];
    if (this.needStock) parts.push(`원자재 ${this.delivered}/${this.total}`);
    if (this.needEquip) parts.push(`장비 ${this.bay.doneCount}/${this.bay.equip.length}`);
    return `${WH_MODES[this.mode].title} · ${parts.join(' · ')} · ${fmt(this.elapsed)}`;
  }
  get delivered() { return this.items.filter((i) => i.quest && i.state === 'delivered').length; }

  _isItemMesh(o) {
    for (let p = o; p; p = p.parent) if (this.items.some((i) => i.mesh === p) || p.name === 'WH_CARGO') return true;
    return false;
  }

  // ---------- 준비 ----------
  // solid: 바닥에 놓였을 때 로봇이 지나가지 못하게 막는지. 선반 위 원래 자리의 모형은 막지 않는다(수납장 안으로 들어가도 갇히지 않게)
  _addItem(mesh, id, label, { quest = true, kg = 8, stock = null, solid = true } = {}) {
    mesh.updateMatrixWorld(true);
    const home = { pos: mesh.getWorldPosition(new THREE.Vector3()), quat: mesh.getWorldQuaternion(new THREE.Quaternion()) };
    // 강조용으로 재질을 상자마다 복제
    const glow = [];
    mesh.traverse((o) => {
      if (!o.isMesh) return;
      // 면마다 재질이 다른 상자(라벨 상자)는 재질 배열. 같은 재질이 여러 면에 쓰이면 한 번만 복제
      if (Array.isArray(o.material)) {
        const map = new Map();
        o.material = o.material.map((m) => { if (!map.has(m)) map.set(m, m.clone()); return map.get(m); });
        for (const m of map.values()) if (m.emissive) glow.push({ m, base: m.emissive.clone() });
      } else {
        o.material = o.material.clone();
        if (o.material.emissive) glow.push({ m: o.material, base: o.material.emissive.clone() });
      }
      ensureBVH(o);
    });
    this.scene.attach(mesh);
    const box = new THREE.Box3().setFromObject(mesh);
    const size = box.getSize(new THREE.Vector3());
    const half = (mesh.userData.size_m ?? Math.max(size.y, 0.1)) / 2;
    // 메시 원점이 바닥 가운데인지 가운데인지(퀘스트 상자는 가운데, 떼어 낸 창고 물품은 바닥)
    const baseOffset = mesh.position.y - box.min.y;
    const item = { mesh, id, label, home, state: 'free', half, baseOffset, size, glow, quest, kg, stock, solid };
    // 바닥에 놓인 물품은 로봇이 통과하지 못하게(탁자·랙·바구니 위는 그 충돌체가 막는다)
    const r = Math.min(0.5, Math.max(size.x, size.z) * 0.6);
    this.world.dynamic.push({ owner: item, getPosition: () => mesh.position, radius: r, get enabled() { return item.solid && item.state === 'free' && mesh.position.y < 0.6; } });
    this.items.push(item);
    return item;
  }

  // 선반에 수납된 크라프트 상자를 비축 물자 라벨 상자로 바꾸고, 그중 지시서 품목을 정한다
  _stockShelves() {
    const kraft = this.cargo.comps
      .map((c, id) => ({ c, id }))
      .filter(({ c }) => !c.attach && !c.taken && c.kindLabel === '비축 물자 상자' && c.box.min.y > 0.15 && c.box.max.y < 1.55);
    // 위에 다른 상자가 얹혀 있으면 빼낼 때 윗상자가 떠 버리므로, 맨 위 상자만 쓴다
    const all = this.cargo.comps.filter((c) => !c.attach && c.kindLabel === '비축 물자 상자');
    const onTop = (c) => !all.some((o) => o !== c && Math.abs(o.box.min.y - c.box.max.y) < 0.06 &&
      o.box.min.x < c.box.max.x - 0.05 && o.box.max.x > c.box.min.x + 0.05 && o.box.min.z < c.box.max.z - 0.05 && o.box.max.z > c.box.min.z + 0.05);
    for (let i = kraft.length - 1; i >= 0; i--) if (!onTop(kraft[i].c)) kraft.splice(i, 1);
    if (kraft.length < ORDER_SIZE + 3) return false;
    // 창고 전체에 고르게 퍼지도록 위치 순서로 정렬해 일정 간격으로 고른다
    // 앞쪽 낮은 선반을 우선해 높은 곳이나 창고 깊숙한 곳까지 찾지 않아도 된다.
    kraft.sort((a, b) => b.c.box.max.z - a.c.box.max.z || a.c.box.min.x - b.c.box.min.x);
    const picked = kraft.slice(0, 12);
    // 지시서 품목: 서로 다른 품목 3개, 서로 4 m 이상 떨어진 상자에 둔다
    const kinds = shuffle([...STOCK_ITEMS]); // 판마다 다른 품목(제대로 섞기)
    const orderKinds = kinds.slice(0, ORDER_SIZE);
    const decoyKinds = kinds.slice(ORDER_SIZE);
    const targets = [];
    // 손이 닿는 낮은 칸(높이 0.15 ~ 1.55 m) 전체에서 무작위로 골라, 매번 다른 선반 · 다른 자리에서 찾게 한다
    for (const p of shuffle([...kraft])) {
      if (targets.length >= ORDER_SIZE) break;
      const ctr = p.c.box.getCenter(new THREE.Vector3());
      if (targets.every((t) => t.ctr.distanceTo(ctr) > 4)) targets.push({ p, ctr });
    }
    if (targets.length < ORDER_SIZE) return false;
    picked.splice(0, picked.length, ...targets.map(t => t.p), ...kraft.filter(p => !targets.some(t => t.p === p)).slice(0, 9));
    this.order = orderKinds.map((k) => ({ ...k, done: false }));
    picked.forEach((p, i) => {
      const ti = targets.findIndex((t) => t.p === p);
      // 나머지 상자는 지시서에 없는 품목만(같은 이름이 둘이면 헷갈리므로)
      const kind = ti >= 0 ? orderKinds[ti] : decoyKinds[i % decoyKinds.length];
      const box = this.cargo.remove(p.id);
      const size = box.getSize(new THREE.Vector3()); // 수납 칸 안에 들어가도록 원래 크기 유지
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(size.x, size.y, size.z), stockBoxMaterials(kind));
      mesh.name = `STOCK_BOX_${kind.id}_${i}`;
      box.getCenter(mesh.position);
      mesh.userData = { type: 'pickup', item_id: kind.id, label_ko: `${kind.name} 상자`, stock: kind.id };
      this.root.add(mesh);
      const item = this._addItem(mesh, kind.id, `${kind.name} 상자`, { quest: ti >= 0, kg: 25, stock: kind.id });
      // Keep quest stock labels on the shelf fascia, like the surrounding goods.
      const plate = shelfTag({ name: kind.name, note: '25 kg', unit: '상자' });
      const [dx, dz] = this._openDir(box);
      const front = this._frontLine(box) + (dx > 0 || dz > 0 ? 0.025 : -0.025);
      plate.position.set(dx ? front : mesh.position.x, box.min.y - 0.075, dx ? mesh.position.z : front);
      plate.scale.set(this._plateScale(dx ? size.z : size.x), 0.62, 1);
      plate.rotation.y = Math.atan2(dx, dz);
      this.root.add(plate);
      item.plate = plate;
      if (item.quest) {
        const marker = stockNameplate({ ...kind, group: '출고 대상 · 클릭' });
        marker.material.depthTest = false;
        marker.scale.set(2.2, 0.69, 1);
        marker.renderOrder = 60;
        this.scene.add(marker);
        item.stockMarker = marker;
      }
    });
    return true;
  }

  // 랙 구역(A~D) 보관 물품 목록: 지금 그 구역에 놓인 상자 · 드럼 · 포장 화물을 이름별로 합산한다(옮기면 따라 바뀐다)
  zoneLines(zone) {
    if (!this._zoneX) {
      this._zoneX = ['A', 'B', 'C', 'D'].map((z) => this.root.getObjectByName(`SCREEN_WH_ZONE_${z}`)?.getWorldPosition(new THREE.Vector3()).x ?? 0);
    }
    const idx = 'ABCD'.indexOf(zone);
    const zoneOf = (x) => this._zoneX.reduce((best, zx, i) => (Math.abs(zx - x) < Math.abs(this._zoneX[best] - x) ? i : best), 0);
    const entries = [];
    for (const c of this.cargo.comps) {
      if (c.attach || c.taken || !c.goods) continue;
      if (zoneOf((c.box.min.x + c.box.max.x) / 2) === idx) entries.push(c.goods);
    }
    for (const it of this.items) {
      if (it.state !== 'free') continue;
      const g = it.stock ? { name: `${STOCK_ITEMS.find((k) => k.id === it.stock)?.name ?? it.label} 25kg`, unit: '상자' } : it.goods;
      if (g && zoneOf(it.mesh.position.x) === idx) entries.push(g);
    }
    return entries.length ? tallyLines(entries, 5) : ['비어 있어요'];
  }

  // 포장 화물 자리에는 실제 물품 모형(드론 · 로봇 · 발전기 …)을 올려 둔다. 칸보다 크면 줄이고, 집어서 옮길 수 있다
  _stockModels() {
    this._rnd = seeded(7071);
    const MODEL_MAX = 1.1; // 모형의 가장 긴 변 상한(m)
    for (let id = 0; id < this.cargo.comps.length; id++) {
      const c = this.cargo.comps[id];
      if (c.attach || c.taken || c.goodsKey !== 'freight' || !c.goods) continue;
      const geo = propGeometry(c.goods.name);
      if (!geo) continue;
      const box = this.cargo.remove(id);
      const bs = box.getSize(new THREE.Vector3()), gs = geo.boundingBox.getSize(new THREE.Vector3());
      // 통로 쪽(앞)으로 모형과 이름표를 돌려 세운다. 앞 방향 [dx, dz]
      const [dx, dz] = this._openDir(box);
      const sideways = dx !== 0; // 앞이 ±x면 칸의 가로 · 세로가 바뀐다
      const fitW = sideways ? bs.z : bs.x, fitD = sideways ? bs.x : bs.z;
      const s = Math.min(1, MODEL_MAX / Math.max(gs.x, gs.y, gs.z), (fitW * 0.96) / gs.x, (fitD * 0.96) / gs.z, (bs.y * 1.02) / gs.y);
      const mesh = new THREE.Mesh(geo, propMaterial());
      mesh.scale.setScalar(s);
      mesh.name = `PROP_${id}`;
      mesh.position.set((box.min.x + box.max.x) / 2, box.min.y, (box.min.z + box.max.z) / 2);
      // 방향과 위치를 조금씩 다르게: 대부분 통로를 보되, 비스듬히 · 옆으로 · 뒤로 돌아 있는 것도 있다
      const r = this._rnd();
      const turn = r < 0.5 ? (this._rnd() - 0.5) * 0.5 : r < 0.75 ? (this._rnd() < 0.5 ? 1 : -1) * (Math.PI / 2 + (this._rnd() - 0.5) * 0.4) : r < 0.88 ? Math.PI + (this._rnd() - 0.5) * 0.5 : (this._rnd() - 0.5) * 1.3;
      mesh.rotation.y = Math.atan2(dx, dz) + turn;
      const slackW = Math.max(0, fitW - gs.x * s) / 2, slackD = Math.max(0, fitD - gs.z * s) / 2;
      const jw = (this._rnd() - 0.5) * 2 * Math.min(0.12, slackW), jd = (this._rnd() - 0.5) * 2 * Math.min(0.12, slackD);
      mesh.position.x += sideways ? jd * dx : jw;
      mesh.position.z += sideways ? jw : jd * dz;
      mesh.userData = { type: 'pickup', item_id: `prop_${id}`, label_ko: c.label };
      this.root.add(mesh);
      const item = this._addItem(mesh, `prop_${id}`, c.label, { quest: false, kg: c.kg, solid: false });
      item.goods = c.goods;
      // 모형 앞 선반 가장자리에 이름표 판을 세운다("방역 로봇 · 4대 보관"). 물건을 집어 가도 자리 표지로 남는다
      const fl = this._frontLine(box) + (dx > 0 || dz > 0 ? 0.025 : -0.025); // 랙 앞면 선 바로 앞
      const px = dx !== 0 ? fl : (box.min.x + box.max.x) / 2, pz = dx !== 0 ? (box.min.z + box.max.z) / 2 : fl;
      if (!this._plateOk(px, box.min.y, pz)) continue; // 눈높이보다 높은 선반은 제외
      const tag = shelfTag(c.goods);
      tag.name = `SHELF_TAG_${id}`;
      const pw = this._plateScale(dx !== 0 ? bs.z : bs.x); // 칸 가로 폭에 딱 맞춘다
      tag.position.set(px, box.min.y - 0.075, pz); // 선반 판 앞면(모형 바로 아래)
      tag.scale.set(pw, 0.62, 1);
      tag.rotation.set(0, Math.atan2(dx, dz), 0); // 선반 앞면에 평평하게 고정한다
      this.root.add(tag);
    }
  }

  // 눈높이에서 보이는 낮은 선반에만 명찰을 단다.
  _plateOk(x, y, z) {
    return y < 3.0; // 3 · 4층(눈에 안 보이는 높이)은 제외
  }

  // 칸 폭(m)에 맞는 이름표 배율: 판 기본 가로 0.62 m. 너무 작거나 크지 않게 제한
  _plateScale(width) {
    return Math.min(1.65, Math.max(0.25, (width * 0.88) / 0.62));
  }

  // 품목 이름표: 상자 · 드럼은 같은 품목이 이어진 덩어리마다 하나만, 선반 판 앞면(물품 바로 아래)에 붙인다.
  // 포장 화물(드론 · 서버 등)의 이름표는 _stockModels에서 모형마다 같은 방식으로 붙인다.
  _shelfPlates() {
    const groups = new Map();
    for (let id = 0; id < this.cargo.comps.length; id++) {
      const c = this.cargo.comps[id];
      if (c.attach || c.taken || !c.goods || c.goodsKey === 'freight') continue;
      const ctr = c.box.getCenter(new THREE.Vector3());
      const [dx, dz] = this._openDir(c.box);
      const key = `${c.goods.name}|${dx}|${dz}|${this._frontLine(c.box).toFixed(2)}|${Math.round(c.box.min.y / 0.5)}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push({ c, ctr });
    }
    let n = 0;
    for (const list of groups.values()) {
      const [dx0, dz0] = this._openDir(list[0].c.box);
      const ax = dx0 !== 0 ? 'z' : 'x'; // 통로를 따라 이어지는 방향
      list.sort((a, b) => a.ctr[ax] - b.ctr[ax]);
      let chain = [list[0]];
      const flush = () => {
        const goods = chain[0].c.goods;
        const lo = Math.min(...chain.map((e) => e.c.box.min[ax])), hi = Math.max(...chain.map((e) => e.c.box.max[ax]));
        const minY = Math.min(...chain.map((e) => e.c.box.min.y));
        const [dx, dz] = this._openDir(chain[0].c.box);
        const fl = this._frontLine(chain[0].c.box) + (dx > 0 || dz > 0 ? 0.025 : -0.025); // 랙 앞면 선 바로 앞
        // 이어진 같은 품목은 가운데 명찰 한 장만 붙인다.
        const parts = 1; // One flush-mounted label per contiguous product group.
        const pw = (hi - lo) / parts;
        for (let k = 0; k < parts; k++) {
          const mid = lo + pw * (k + 0.5);
          const cx = dx !== 0 ? fl : mid, cz = dx !== 0 ? mid : fl;
          if (!this._plateOk(cx, minY, cz)) return;
          const tag = shelfTag(goods);
          const sc = this._plateScale(pw);
          tag.name = `SHELF_TAG_C${n++}`;
          tag.position.set(cx, minY - 0.075, cz);
          tag.rotation.set(0, Math.atan2(dx, dz), 0); // 선반 앞면에 평평하게 고정한다
          tag.scale.set(sc, 0.62, 1);
          this.root.add(tag);
        }
      };
      for (let i = 1; i < list.length; i++) {
        if (list[i].c.box.min[ax] - Math.max(...chain.map((e) => e.c.box.max[ax])) > 0.35) { flush(); chain = [list[i]]; } else chain.push(list[i]);
      }
      flush();
    }
  }

  // 이름표 수백 장을 품목(재질)별 InstancedMesh로 묶는다: 이름표마다 따로 그리던 draw call이 품목 수(약 20개)로 줄어든다
  _instancePlates() {
    const groups = new Map();
    const tags = [];
    this.root.traverse((o) => { if (o.isMesh && /^SHELF_TAG_/.test(o.name)) tags.push(o); });
    for (const t of tags) {
      if (!groups.has(t.material)) groups.set(t.material, []);
      groups.get(t.material).push(t);
    }
    for (const [mat, list] of groups) {
      const im = new THREE.InstancedMesh(list[0].geometry, mat, list.length);
      im.name = 'SHELF_TAGS_INSTANCED';
      im.raycast = () => {};
      im.frustumCulled = false;
      list.forEach((t, i) => { t.updateMatrix(); im.setMatrixAt(i, t.matrix); t.parent.remove(t); });
      im.instanceMatrix.needsUpdate = true;
      this.root.add(im);
    }
  }

  _openDir(box) {
    return openDir(box, this.cargo.zoneX);
  }

  // 랙 앞면 선(통로 쪽으로 가장 나온 면). 이름표를 이 선에 맞춰 붙이면 선반 안쪽에 놓인 물품도 이름표가 판 앞에 또렷이 보인다
  _frontLine(box) {
    const [dx, dz] = this._openDir(box);
    const zx = this.cargo.zoneX?.length ? this.cargo.zoneX : [0];
    const rowOf = (x) => zx.reduce((b, v, i) => (Math.abs(v - x) < Math.abs(zx[b] - x) ? i : b), 0);
    const ctr = box.getCenter(new THREE.Vector3());
    const row = rowOf(ctr.x);
    const key = `${row}|${dx}|${dz}`;
    this._front ??= new Map();
    if (!this._front.has(key)) {
      let v = dx > 0 || dz > 0 ? -Infinity : Infinity;
      for (const c of this.cargo.comps) {
        if (c.attach) continue;
        const cc = c.box.getCenter(new THREE.Vector3());
        const [cdx, cdz] = this._openDir(c.box);
        if (cdx !== dx || cdz !== dz || rowOf(cc.x) !== row) continue;
        if (dx > 0) v = Math.max(v, c.box.max.x); else if (dx < 0) v = Math.min(v, c.box.min.x); else v = Math.max(v, c.box.max.z);
      }
      this._front.set(key, v);
    }
    return this._front.get(key);
  }

  orderLine() {
    return this.order ? this.order.map((o) => `${o.done ? '✔' : '□'} ${o.name}`).join('  ') : '';
  }

  _tableNear(anchorName) {
    const a = this.scene.getObjectByName(anchorName);
    if (!a) return null;
    const p = a.getWorldPosition(new THREE.Vector3());
    let best = null, bd = 2.5;
    for (const c of this.world.colliders) {
      const b = new THREE.Box3().setFromObject(c.object);
      if (b.max.y < 0.6 || b.max.y > 1.5) continue;
      const d = Math.hypot(Math.max(b.min.x - p.x, 0, p.x - b.max.x), Math.max(b.min.z - p.z, 0, p.z - b.max.z));
      if (d < bd) { bd = d; best = b; }
    }
    return best && { box: best, anchor: p };
  }

  _makeBoxes(root) {
    const t = this._tableNear('ANCHOR_WH_PICK_IN');
    const c = t ? t.box.getCenter(new THREE.Vector3()) : new THREE.Vector3(-8, 0, 8.8);
    const top = t ? t.box.max.y : 1.1;
    const geo = new THREE.BoxGeometry(BOX, BOX, BOX);
    FALLBACK_ITEMS.forEach((it, i) => {
      const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: it.color, roughness: 0.7, emissive: 0x000000 }));
      mesh.name = `QUEST_BOX_${i + 1}`;
      mesh.position.set(c.x + (i - 1) * 0.75, top + BOX / 2 + 0.001, c.z);
      mesh.userData = { type: 'pickup', item_id: it.id, label_ko: it.label, placeholder: true };
      root.add(mesh);
      this._addItem(mesh, it.id, it.label);
    });
  }

  _makeBasket(root) {
    const t = this._tableNear('ANCHOR_WH_PICK_OUT');
    const c = t ? t.box.getCenter(new THREE.Vector3()) : new THREE.Vector3(8, 0, 8.8);
    const top = t ? t.box.max.y : 1.1;
    const w = 0.9, d = 0.9, h = 0.45, th = 0.04;
    const g = new THREE.Group();
    g.name = 'QUEST_BASKET_PLACEHOLDER';
    const mat = new THREE.MeshStandardMaterial({ color: 0x2f7d5b, roughness: 0.6 });
    const rim = new THREE.MeshStandardMaterial({ color: 0x4dffa6, emissive: 0x4dffa6, emissiveIntensity: 1.6 });
    const part = (sx, sy, sz, x, y, z, m = mat) => { const p = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), m); p.position.set(x, y, z); g.add(p); };
    part(w, th, d, 0, th / 2, 0);
    part(w, h, th, 0, h / 2, d / 2 - th / 2); part(w, h, th, 0, h / 2, -d / 2 + th / 2);
    part(th, h, d, w / 2 - th / 2, h / 2, 0); part(th, h, d, -w / 2 + th / 2, h / 2, 0);
    // 위 테두리는 발광 띠로 표시
    part(w + 0.02, 0.03, 0.03, 0, h, d / 2, rim); part(w + 0.02, 0.03, 0.03, 0, h, -d / 2, rim);
    part(0.03, 0.03, d, w / 2, h, 0, rim); part(0.03, 0.03, d, -w / 2, h, 0, rim);
    g.position.set(c.x, top, c.z);
    root.add(g);
    // 트리거 형식(StaticWorld.triggers와 같은 모양)으로 판정 상자를 만든다
    const box = new THREE.Box3(new THREE.Vector3(c.x - w / 2, top, c.z - d / 2), new THREE.Vector3(c.x + w / 2, top + h + 0.4, c.z + d / 2));
    return { name: 'TRG_QUEST_BASKET_PLACEHOLDER', data: { type: 'drop_zone', target_count: FALLBACK_ITEMS.length }, box, invMatrix: new THREE.Matrix4(), matrix: new THREE.Matrix4(), basket: g };
  }

  // ---------- 진행 ----------
  reset() {
    for (const it of this.items) {
      if (!it.quest && !it.stock) continue;
      if (it.state === 'carried') this.robot.setHolding(null);
      this._fullSize(it);
      this.scene.attach(it.mesh);
      it.mesh.position.copy(it.home.pos);
      it.mesh.quaternion.copy(it.home.quat);
      it.state = 'free';
    }
    this.started = false;
    this.cleared = false;
    this.elapsed = 0;
    for (const o of this.order ?? []) o.done = false;
    if (this.root.userData.openQuestArea) for (let i = 0; i < 3; i++) {
      this.root.getObjectByName(`QUEST_SLOT_${i}`)?.material.color.setHex(0xffc169);
    }
    this.onChange?.();
    this.onReset?.();
    this.say('퀘스트를 처음부터 다시 시작합니다');
  }

  // 원격조종이 끝날 때: 들고 있던 퀘스트 상자는 제자리로, 창고 물품은 로봇 발 앞에 내려놓는다
  onTeleopEnd() {
    const c = this.carried;
    if (!c) return;
    if (!c.quest && !c.stock && this._place(c, true)) return;
    this.robot.setHolding(null);
    this._fullSize(c);
    this.scene.attach(c.mesh);
    c.mesh.position.copy(c.home.pos);
    c.mesh.quaternion.copy(c.home.quat);
    c.state = 'free';
  }

  say(text, t = 2.5) {
    this.message = text;
    this.messageT = t;
  }

  // 휠: 손 높이 조절(들고 있을 때만)
  adjustLift(dy) {
    if (!this.carried) return;
    this.lift = THREE.MathUtils.clamp(this.lift - dy * 0.0015, 0, LIFT_MAX);
    this._updateCarryPos(this.carried);
  }

  action() {
    if (this.cleared && !this.carried && !this.target) return this.say('퀘스트 클리어! 창고 물품은 계속 옮길 수 있어요 · R 다시 하기');
    const c = this.carried;
    if (!c) {
      if (!this.target) return this.say('손이 닿는 곳의 물품을 화면 가운데로 바라보세요');
      return this._pick(this.target.comp != null ? this.cargo.extract(this.target.comp, this) : this.target);
    }
    if (this.bay?.tryPlace(c)) return undefined; // 검수 대상 장비: 가까운 검수 · 수리 작업대에 올린다
    if (c.quest && this._canDeliver(c)) return this._deliver(c);
    if (c.stock && this.order && this._canDeliver(c)) {
      return this.say(`${c.label}는 지시서에 없는 물자예요 · 지시서: ${this.order.filter((o) => !o.done).map((o) => o.name).join(', ')}`, 3.5);
    }
    return this._place(c);
  }

  _pick(it) {
    it.state = 'carried';
    it.onPickup?.(it); // 자동화 쪽 소유권을 즉시 해제해 원래 자리에서 복제되지 않게 한다.
    // 큰 물품은 들고 있는 동안만 줄여 보여 준다(1인칭 시야를 가리지 않게). 내려놓으면 원래 크기로
    it.carryScale = Math.min(1, CARRY_MAX / Math.max(it.size.x, it.size.y, it.size.z, 0.01));
    this.lift = 0; // 집은 높이와 상관없이 손을 내려 든다(휠로 올릴 수 있다)
    this.robot.container.add(it.mesh); // 로봇 컨테이너 = 루트 로컬 좌표
    it.mesh.quaternion.identity();
    it.mesh.scale.setScalar(it.carryScale);
    this._updateCarryPos(it);
    const reach = Math.min(Math.abs(this.socketLocal.z) + Math.max(it.size.z, it.size.x) * it.carryScale / 2, this.robot.radius + CARRY_EXTRA);
    this.robot.setHolding(it, reach);
    this.onChange?.();
    if (it.quest) {
      this.started = true;
      this.say(`${it.label}${obj(it.label)} 들었어요 → 출고 바구니로 · 휠로 높이 조절`);
    } else if (it.repair && !it.repair.done) {
      this.started = true;
      this.say(`${it.goods.name}${obj(it.goods.name)} 들었어요 → ③ 검수 · 수리 작업대로 가져가 클릭`, 3);
    } else if (it.stock && this.order) {
      this.say(`${it.label}${obj(it.label)} 들었어요 — 지시서에 없는 품목이에요. 제자리에 내려놓으세요`, 3);
    } else {
      this.say(`${it.label}(${it.kg} kg)${obj(it.label)} 들었어요 · 휠로 높이 조절 · 클릭으로 내려놓기`);
    }
  }

  _updateCarryPos(it) {
    const k = it.carryScale ?? 1;
    it.mesh.position.copy(this.socketLocal);
    it.mesh.position.y += this.lift - CARRY_DROP + (it.baseOffset - it.half) * k;
    it.mesh.position.z -= Math.max(0, Math.max(it.size.z, it.size.x) * k / 2 - 0.25);
  }

  _deliver(it) {
    const n = this.delivered;
    const b = this.zone.box;
    // 바구니 안 자리(최대 4칸 격자)
    const slot = this.root.userData.openQuestArea ? [[-1, 0], [0, 0], [1, 0]][n % 3] : [[-0.22, -0.22], [0.22, 0.22], [0.22, -0.22], [-0.22, 0.22]][n % 4];
    const local = new THREE.Vector3(this.zoneCenter.x + slot[0], b.min.y + it.half + 0.05 + Math.floor(n / 4) * it.half * 2, this.zoneCenter.z + slot[1]);
    this._fullSize(it);
    this.scene.attach(it.mesh);
    it.mesh.position.copy(local.applyMatrix4(this.zone.matrix));
    it.mesh.position.y += it.baseOffset - it.half;
    it.mesh.quaternion.identity();
    it.state = 'delivered';
    if (this.root.userData.openQuestArea) {
      const pad = this.root.getObjectByName(`QUEST_SLOT_${n}`);
      pad?.material.color.setHex(0x60edaa);
    }
    const ord = this.order?.find((o) => o.id === it.stock && !o.done);
    if (ord) ord.done = true;
    this.robot.setHolding(null);
    this.lift = 0;
    this.onChange?.();
    this.say(`${it.label} 넣기 성공 (${this.delivered}/${this.total})${this.needEquip && this.extraDone && !this.extraDone() ? ' · 검수 장비도 처리해 주세요' : ''}`);
    this.checkClear();
  }

  // 출고 상자를 다 넣고, 검수 · 수리(repairbay.js)도 다 끝났으면 클리어
  checkClear() {
    if (this.cleared) return;
    if (this.needStock && this.delivered < this.total) return;
    if (this.needEquip && !(this.extraDone?.() ?? true)) return;
    this.cleared = true;
    this.clearTime = this.elapsed;
    this.say('퀘스트 클리어!', 6);
    this.onClear?.(this);
  }

  // 손 아래 가장 가까운 표면(바닥 · 탁자 · 선반 · 다른 물품 위)에 내려놓는다. quiet: 원격조종 종료 시
  _place(it, quiet = false) {
    const carryScale = it.carryScale ?? 1;
    this._fullSize(it);
    const fwd = _f.set(-Math.sin(this.robot.yaw), 0, -Math.cos(this.robot.yaw));
    it.mesh.updateWorldMatrix(true, true);
    const box = new THREE.Box3().setFromObject(it.mesh);
    const c = box.getCenter(_v);
    if (quiet) { c.copy(this.robot.position).addScaledVector(fwd, this.robot.radius + 0.45); c.y = box.max.y; }
    // 아래로 쏘는 레이(가운데 + 네 귀퉁이 중 가장 높은 표면)
    let top = 0, onFloor = true;
    const hx = box.max.x - box.min.x, hz = box.max.z - box.min.z;
    for (const [ox, oz] of [[0, 0], [0.3, 0.3], [-0.3, 0.3], [0.3, -0.3], [-0.3, -0.3]]) {
      this.raycaster.ray.origin.set(c.x + ox * hx, box.min.y + 0.05, c.z + oz * hz);
      this.raycaster.ray.direction.set(0, -1, 0);
      this.raycaster.far = 6;
      const others = this.items.filter((o) => o !== it && o.state !== 'carried').map((o) => o.mesh);
      const hits = this.raycaster.intersectObjects([...this.supports, ...this.cargo.meshes, ...others], true);
      const h = hits[0];
      if (h && h.point.y > top + 0.01) { top = h.point.y; onFloor = top < 0.05; }
    }
    const p = _p.set(c.x, top + 0.002, c.z);
    if (onFloor) {
      // 바닥이면 벽 · 기둥 안이 아닌지 확인
      const probe = _l.set(p.x, it.half + 0.001, p.z);
      const hit = this.world.bvh.closestPointToPoint(probe, {}, 0, it.half + 0.05);
      if (hit && hit.distance < Math.min(it.half, 0.3) - 0.02) {
        if (!quiet) this.say('여기에는 내려놓을 수 없어요');
        it.carryScale = carryScale;
        it.mesh.scale.setScalar(carryScale);
        return false;
      }
    }
    this.scene.attach(it.mesh);
    it.mesh.quaternion.setFromAxisAngle(_up, this.robot.yaw);
    it.mesh.position.set(p.x, p.y + it.baseOffset, p.z);
    it.state = 'free';
    it.solid = true; // 내려놓은 물품은 바닥에서 길을 막는다
    this.robot.setHolding(null);
    this.lift = 0;
    if (!it.quest) this.moved = this.items.filter((o) => !o.quest).length;
    this.onChange?.();
    if (!quiet) this.say(`${it.label}${obj(it.label)} ${onFloor ? '바닥' : p.y > 1.6 ? '높은 선반' : '선반 · 탁자'} 위에 내려놓았어요`);
    return true;
  }

  // 줄여서 들고 있던 물품을 원래 크기로(내려놓기 · 넣기 · 처음부터 다시)
  _fullSize(it) {
    it.carryScale = 1;
    it.mesh.scale.setScalar(1);
    it.mesh.updateWorldMatrix(true, true);
  }

  // 든 상자가 바구니 판정 상자 안이거나, 로봇이 바구니 바로 앞에서 바구니를 보고 있으면 넣을 수 있다
  _canDeliver(it) {
    if (this._inZone(it.mesh.getWorldPosition(_v))) return true;
    const r = this.robot;
    const dx = this.zoneCenterWorld.x - r.position.x, dz = this.zoneCenterWorld.z - r.position.z;
    const d = Math.hypot(dx, dz);
    const fwd = _f.set(-Math.sin(r.yaw), 0, -Math.cos(r.yaw));
    return d < r.radius + 1.0 && (dx * fwd.x + dz * fwd.z) / Math.max(d, 1e-4) > Math.cos(50 * Math.PI / 180);
  }

  _inZone(worldPos) {
    const p = _l.copy(worldPos).applyMatrix4(this.zone.invMatrix);
    const b = this.zone.box;
    return p.x > b.min.x - DROP_SLACK.x && p.x < b.max.x + DROP_SLACK.x &&
      p.y > b.min.y - 0.2 && p.y < b.max.y + DROP_SLACK.y &&
      p.z > b.min.z - DROP_SLACK.z && p.z < b.max.z + DROP_SLACK.z;
  }

  // 화면 가운데(카메라) 레이에 처음 맞은 물품이 손 닿는 거리면 그것
  _aimTarget(camera) {
    if (!camera) return null;
    this.raycaster.setFromCamera(_center, camera);
    this.raycaster.far = 12;
    const free = this.items.filter((i) => i.state === 'free');
    const hits = this.raycaster.intersectObjects([...this.cargo.meshes, ...free.map((i) => i.mesh), ...this.supports], true);
    let h = hits[0];
    // 겨냥이 살짝 빗나가도 집을 수 있게: 광선이 상자 주변 여유 공간을 지나면 그 상자를 대상으로 본다
    const isItemHit = h && free.some((i) => { for (let o = h.object; o; o = o.parent) if (o === i.mesh) return true; return false; });
    if (!isItemHit) {
      let nearest = null, nd = Infinity;
      for (const it of free) {
        if (!it.stock) continue;
        _pad.setFromObject(it.mesh).expandByScalar(0.22);
        const hit = this.raycaster.ray.intersectBox(_pad, _padPt);
        if (!hit) continue;
        const dist = hit.distanceTo(this.raycaster.ray.origin);
        if (dist < nd && (!h || dist <= h.distance + 0.7)) { nd = dist; nearest = it; }
      }
      if (nearest) h = { object: nearest.mesh, point: nearest.mesh.position.clone(), faceIndex: 0, distance: nd };
    }
    if (!h) return null;
    const r = this.robot;
    const d = Math.hypot(h.point.x - r.position.x, h.point.z - r.position.z);
    if (d > r.radius + AIM_REACH || h.point.y > r.position.y + this.socketLocal.y + LIFT_MAX + 0.6) return null;
    const comp = this.cargo.compAt(h.object, h.faceIndex);
    if (comp != null) return { comp, label: this.cargo.comps[comp].label, kg: this.cargo.comps[comp].kg, note: this.cargo.comps[comp].goods?.note, box: this.cargo.comps[comp].box, dist: d };
    const it = free.find((i) => { for (let o = h.object; o; o = o.parent) if (o === i.mesh) return true; return false; });
    return it ? Object.assign(it, { dist: d }) : null;
  }

  update(dt, active, camera) {
    if (this.messageT > 0) this.messageT -= dt;
    for (const it of this.items) if (it.stockMarker) {
      it.stockMarker.visible = active && this.needStock && it.state === 'free';
      it.stockMarker.position.copy(it.mesh.position);
      it.stockMarker.position.y += it.size.y / 2 + 0.85;
    }
    // 가까이서 보고 있는 이름표 두 개만 표시해 화면을 덮지 않게 한다.
    const labels = [];
    for (const it of this.items) if (it.plate) {
      it.plate.visible = false;
      if (!active || !camera || it.state !== 'free') continue;
      const distance = camera.position.distanceTo(it.plate.position);
      const screen = it.plate.position.clone().project(camera);
      if (distance < 6 && Math.abs(screen.x) < 0.85 && Math.abs(screen.y) < 0.85 && screen.z > -1 && screen.z < 1) labels.push({ it, distance, screen });
    }
    labels.sort((a, b) => a.distance - b.distance);
    const shown = [];
    for (const entry of labels) {
      if (shown.length >= 2) break;
      if (shown.some(other => Math.abs(other.screen.x - entry.screen.x) < 0.4 && Math.abs(other.screen.y - entry.screen.y) < 0.2)) continue;
      entry.it.plate.visible = true;
      shown.push(entry);
    }
    if (this.started && !this.cleared) this.elapsed += dt;
    // 집을 수 있는 것 찾기(원격조종 중이고 빈손일 때): 바라보는 것 우선, 없으면 앞쪽 가까운 퀘스트 상자
    let best = null;
    if (active && !this.carried) {
      best = this._aimTarget(camera);
      if (!best && !this.cleared) {
        const r = this.robot;
        const fwd = _f.set(-Math.sin(r.yaw), 0, -Math.cos(r.yaw));
        let bd = Infinity;
        for (const it of this.items) {
          if (!it.quest || it.state !== 'free') continue;
          const p = it.mesh.position;
          const dx = p.x - r.position.x, dz = p.z - r.position.z;
          const d = Math.hypot(dx, dz);
          if (d > r.radius + PICK_REACH || p.y > 1.9) continue;
          const ang = Math.acos(THREE.MathUtils.clamp((dx * fwd.x + dz * fwd.z) / Math.max(d, 1e-4), -1, 1));
          if (ang > PICK_ANGLE) continue;
          if (d < bd) { bd = d; best = Object.assign(it, { dist: d }); }
        }
      }
    }
    // 강조: 퀘스트 상자는 은은하게 빛나고, 무엇이든 대상에는 청록 테두리 상자
    const prevItem = this.target?.comp == null ? this.target : null;
    const nextItem = best?.comp == null ? best : null;
    if (prevItem !== nextItem) for (const g of prevItem?.glow ?? []) g.m.emissive.copy(g.base);
    this.target = best;
    const pulse = 0.6 + 0.4 * Math.sin(performance.now() / 180);
    for (const g of nextItem?.glow ?? []) g.m.emissive.setRGB(0.15, 0.55, 0.7).multiplyScalar(pulse).add(g.base);
    if (best) {
      const b = best.box ?? (best.box = new THREE.Box3());
      if (best.comp == null) b.setFromObject(best.mesh);
      b.getCenter(this.targetBox.position);
      b.getSize(this.targetBox.scale).addScalar(0.04);
      this.targetBox.material.opacity = 0.55 + 0.4 * pulse;
    }
    this.targetBox.visible = !!best;
    this.bay?.update(dt, active, camera);
  }

  hint() {
    const c = this.carried;
    if (c?.repair && !c.repair.done) return '③ 검수 · 수리 작업대 앞에서 <kbd>클릭</kbd> 올려놓기';
    if (c) return c.quest && this._canDeliver(c) ? '<kbd>클릭</kbd> 바구니에 넣기' : '<kbd>클릭</kbd> 내려놓기 · <kbd>휠</kbd> 높이' + (c.quest ? ' · 출고 바구니로 이동' : '');
    if (this.bay?.pending) return '검수 결과 창: <kbd>←</kbd> <kbd>→</kbd> 고르고 <kbd>Enter</kbd>';
    if (this.target) return `<kbd>클릭</kbd> ${this.target.label} 집기`;
    if (this.cleared) return '창고 물품을 바라보고 클릭해 옮겨 보세요 · R 다시 하기';
    if (this.order) {
      const where = this.mode === 'inspect' ? '🔧 장비를 찾아 ③ 검수 · 수리 작업대로' : this.mode === 'stock' ? '떠 있는 원자재 이름표를 따라가 상자를 클릭 → ② 출고 구역으로' : '원자재 이름표 → 출고 구역 · 🔧 장비 → 검수 · 수리 작업대로';
      return `지시서: ${this.orderLine()} · ${where}`;
    }
    return '입고 탁자의 상자를 바라보고 클릭';
  }

  statusLines() {
    const t = this.cleared ? this.clearTime : this.elapsed;
    return [
      this.cleared ? '✔ 퀘스트 클리어' : `진행 ${this.delivered} / ${this.total}`,
      ...(this.order ? [`지시서 ${this.orderLine()}`] : []),
      `시간 ${fmt(t)} · 옮긴 물품 ${this.moved}`,
      this.carried ? `운반 중: ${this.carried.label}` : this.cleared ? 'R: 다시 하기' : '대기',
    ];
  }
}

// ---------- 창고 물품(WH_CARGO) ----------
// 재질별로 병합된 메시를 연결 덩어리(물품) 단위로 나눠 둔다. 집으면 그 삼각형만 원본에서 지우고(퇴화 삼각형)
// 따로 떼어 낸 메시를 만든다 → 그리기 호출은 옮긴 물품 수만큼만 는다.
class CargoField {
  constructor(root) {
    this.meshes = [];
    this.comps = []; // { mesh, tris: number[], box: Box3, label, kg, attached: comp ids, taken }
    this.triComp = new Map(); // mesh → Int32Array(삼각형 → comp)
    const group = root.getObjectByName('WH_CARGO');
    if (!group) return;
    group.updateMatrixWorld(true);
    const attachComps = [];
    group.traverse((m) => {
      if (!m.isMesh || !m.geometry.index) return;
      const kind = CARGO_KIND[m.material.name];
      if (!kind) return; // 팔레트 등
      ensureBVH(m);
      this.meshes.push(m);
      const tc = new Int32Array(m.geometry.index.count / 3).fill(-1);
      this.triComp.set(m, tc);
      for (const tris of components(m.geometry)) {
        const id = this.comps.length;
        const box = triBox(m, tris);
        this.comps.push({ mesh: m, tris, box, label: kind.label, kindLabel: kind.label, goodsKey: kind.goods, kg: kind.kg, attached: [], taken: false, attach: !!kind.attach });
        for (const t of tris) tc[t] = id;
        if (kind.attach) attachComps.push(id);
      }
    });
    // 물품마다 조달청이 실제로 다루는 품목 이름을 붙인다(goods.js). 랙 구역(A~D)마다 성격이 있어, 그 구역에 맞는 품목 중에서 배정한다.
    // 같은 품목은 한쪽으로 몰아서(이어진 칸) 놓는다 → 이름표를 덩어리마다 하나만 달아도 깔끔하다
    const zoneX = ['A', 'B', 'C', 'D'].map((z) => root.getObjectByName(`SCREEN_WH_ZONE_${z}`)?.getWorldPosition(new THREE.Vector3()).x ?? 0);
    this.zoneX = zoneX; // 랙 줄(A~D) 가운데 x
    const zoneAt = (x) => 'ABCD'[zoneX.reduce((best, zx, i) => (Math.abs(zx - x) < Math.abs(zoneX[best] - x) ? i : best), 0)];
    const turn = new Map();
    for (const key of Object.keys(GOODS)) {
      const byZone = new Map();
      for (const c of this.comps) {
        if (c.goodsKey !== key || c.attach) continue;
        const z = zoneAt((c.box.min.x + c.box.max.x) / 2);
        if (!byZone.has(z)) byZone.set(z, []);
        byZone.get(z).push(c);
      }
      for (const [z, list] of byZone) {
        const cx = (c) => (c.box.min.x + c.box.max.x) / 2;
        // 랙 면(x) → 선반 높이(y) → 안쪽 위치(z) 순으로 늘어놓는다
        list.sort((a, b) => Math.round(cx(a) / 1.2) - Math.round(cx(b) / 1.2) || Math.round(a.box.min.y / 0.5) - Math.round(b.box.min.y / 0.5) || a.box.min.z - b.box.min.z);
        let pool = GOODS[key].filter((g) => g.zones.includes(z));
        if (!pool.length) pool = GOODS[key];
        const run = Math.max(1, Math.ceil(list.length / pool.length));
        list.forEach((c, i) => {
          c.goods = pool[Math.floor(i / run) % pool.length];
          c.label = goodsLabel(c.goods);
        });
        // 낮은 선반에도 구역별 모든 장비를 고르게 배치해 검수 추첨에서 빠지지 않게 한다.
        if (key === 'freight') {
          const reachable = list.filter(c => c.box.min.y < 1.7);
          const lowRun = Math.max(1, Math.floor(reachable.length / pool.length));
          reachable.forEach((c, i) => {
            c.goods = pool[Math.floor(i / lowRun) % pool.length];
            c.label = goodsLabel(c.goods);
          });
        }
      }
    }
    // ---- 실제 창고처럼 덜 정돈되게: 상자 인쇄면 · 살짝 돌림 · 색 차이 · 드럼 색과 라벨 방향 · 빈 자리 ----
    const rnd = seeded(2040); // 새로 고쳐도 같은 모습이 되게 씨앗을 고정한다
    const meshesChanged = new Set();
    const near = (c, o, gap) => c !== o && o.box.min.y < c.box.max.y - 0.02 && o.box.max.y > c.box.min.y + 0.02 &&
      o.box.min.x < c.box.max.x + gap && o.box.max.x > c.box.min.x - gap && o.box.min.z < c.box.max.z + gap && o.box.max.z > c.box.min.z - gap;
    const loose = (c) => !this.comps.some((o) => !o.attach && !o.taken && near(c, o, 0.05)); // 이웃과 바짝 붙지 않은 상자
    const hasAbove = (c) => this.comps.some((o) => o !== c && !o.attach && Math.abs(o.box.min.y - c.box.max.y) < 0.08 &&
      o.box.min.x < c.box.max.x - 0.05 && o.box.max.x > c.box.min.x + 0.05 && o.box.min.z < c.box.max.z - 0.05 && o.box.max.z > c.box.min.z + 0.05);
    const tint = (c, lo, hi) => {
      const geo = c.mesh.geometry;
      if (!geo.attributes.color) geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 3).fill(1), 3));
      const t = lo + rnd() * (hi - lo), col = geo.attributes.color, idx = geo.index.array;
      for (const tri of c.tris) for (let k = 0; k < 3; k++) col.setXYZ(idx[tri * 3 + k], t, t * (0.97 + rnd() * 0.05), t * (0.94 + rnd() * 0.08));
      col.needsUpdate = true;
    };
    const kraftMesh = this.comps.find((c) => c.goodsKey === 'kraft')?.mesh;
    if (kraftMesh) {
      // 골판지 상자: 조달청 마크 · 품목 이름 · 취급 표시 · 바코드. 인쇄면이 통로 쪽인 상자도, 끝면이 보이는 상자도 있다
      const atlas = cartonAtlas(GOODS.kraft.map((g) => ({ name: g.name, sub: g.note, color: toneOf(g.note), note: '공공조달 물품' })));
      for (const c of this.comps) {
        if (c.goodsKey !== 'kraft' || c.attach) continue;
        remapBoxUV(c.mesh.geometry, c.tris, GOODS.kraft.indexOf(c.goods) + 1, atlas, rnd() < 0.42);
        tint(c, 0.93, 1.05);
        // 살짝 돌리고 밀어 둔다(바짝 붙은 상자는 조금만)
        const yaw = ((loose(c) ? 0.1 + rnd() * 0.22 : rnd() * 0.05)) * (rnd() < 0.5 ? -1 : 1);
        varyComp(c.mesh.geometry, c.tris, yaw, (rnd() - 0.5) * 0.05, (rnd() - 0.5) * 0.05);
        meshesChanged.add(c.mesh);
      }
      kraftMesh.material = kraftMesh.material.clone();
      kraftMesh.material.map = atlas.texture;
      kraftMesh.material.color.set(0xffffff);
      kraftMesh.material.vertexColors = true;
      kraftMesh.material.needsUpdate = true;
    }
    // 원자재 드럼: 색이 여러 가지, 라벨 방향은 통로를 향하되 조금씩 돌아 있다(이음매가 앞에 보이지 않도록 ±80° 안)
    const drumMesh = this.comps.find((c) => c.goodsKey === 'drum')?.mesh;
    if (drumMesh) {
      const atlas = drumAtlas(GOODS.drum.map((g) => ({ name: g.name, sub: g.note, color: toneOf(g.note) })));
      for (const c of this.comps) {
        if (c.goodsKey !== 'drum' || c.attach) continue;
        const gi = GOODS.drum.indexOf(c.goods), v = Math.floor(rnd() * DRUM_VARIANT_COUNT);
        const [odx, odz] = openDir(c.box, zoneX);
        const offset = (80 * Math.PI / 180) * Math.pow(rnd(), 1.4) * (rnd() < 0.5 ? -1 : 1);
        remapDrumUV(c.mesh.geometry, c.tris, 8 + gi * DRUM_VARIANT_COUNT + v, drumColorOf(gi, v), atlas, Math.atan2(odx, odz), offset);
        tint(c, 0.9, 1.06);
        varyComp(c.mesh.geometry, c.tris, 0, (rnd() - 0.5) * 0.05, (rnd() - 0.5) * 0.05);
        meshesChanged.add(c.mesh);
      }
      drumMesh.material = drumMesh.material.clone();
      drumMesh.material.map = atlas.texture;
      drumMesh.material.color.set(0xffffff);
      drumMesh.material.vertexColors = true;
      drumMesh.material.needsUpdate = true;
    }
    for (const m of meshesChanged) { for (const c of this.comps) if (c.mesh === m) c.box = triBox(m, c.tris); }
    // 빈 자리: 위에 얹힌 것이 없는 상자 · 드럼 몇 개를 비운다
    for (let id = 0; id < this.comps.length; id++) {
      const c = this.comps[id];
      if ((c.goodsKey !== 'kraft' && c.goodsKey !== 'drum') || c.attach || c.taken) continue;
      if (rnd() < 0.06 && !hasAbove(c)) this.remove(id);
    }
    // 모양이 바뀌었으니 충돌 · 선택용 BVH를 다시 만든다
    for (const m of meshesChanged) { m.geometry.boundsTree = new MeshBVH(m.geometry); m.raycast = acceleratedRaycast; }
    // 띠는 그것을 감싸는 물품에 붙인다(같이 옮긴다)
    for (const id of attachComps) {
      const c = this.comps[id].box.getCenter(new THREE.Vector3());
      const host = this.comps.findIndex((o) => !o.attach && o.box.clone().expandByScalar(0.06).containsPoint(c));
      if (host >= 0) { this.comps[host].attached.push(id); this.comps[id].host = host; }
    }
  }

  compAt(mesh, faceIndex) {
    const tc = this.triComp.get(mesh);
    if (!tc || faceIndex == null) return null;
    const id = tc[faceIndex];
    if (id < 0) return null;
    const c = this.comps[id];
    return c.host != null ? c.host : c.taken ? null : id;
  }

  // 물품 하나(와 붙은 띠)를 원본에서 지우고 그 범위를 돌려준다(라벨 상자로 바꿀 때)
  remove(id) {
    const c = this.comps[id];
    const box = c.box.clone();
    for (const k of [id, ...c.attached]) {
      const part = this.comps[k];
      part.taken = true;
      box.union(part.box);
      const idx = part.mesh.geometry.index;
      for (const t of part.tris) { idx.array[t * 3 + 1] = idx.array[t * 3]; idx.array[t * 3 + 2] = idx.array[t * 3]; }
      idx.needsUpdate = true;
    }
    return box;
  }

  // 물품 하나를 떼어 내 손으로 옮길 수 있는 item으로 만든다
  extract(id, quest) {
    const c = this.comps[id];
    c.taken = true;
    const box = c.box.clone();
    for (const a of c.attached) box.union(this.comps[a].box);
    const base = new THREE.Vector3((box.min.x + box.max.x) / 2, box.min.y, (box.min.z + box.max.z) / 2);
    const g = new THREE.Group();
    g.name = `WH_ITEM_${id}`;
    for (const k of [id, ...c.attached]) {
      const part = this.comps[k];
      part.taken = true;
      const geo = subGeometry(part.mesh, part.tris, base);
      const mesh = new THREE.Mesh(geo, part.mesh.material.clone());
      g.add(mesh);
      // 원본에서 지운다(세 꼭짓점을 한 점으로)
      const idx = part.mesh.geometry.index;
      for (const t of part.tris) { idx.array[t * 3 + 1] = idx.array[t * 3]; idx.array[t * 3 + 2] = idx.array[t * 3]; }
      idx.needsUpdate = true;
    }
    g.position.copy(base);
    quest.scene.add(g);
    const item = quest._addItem(g, `cargo_${id}`, c.label, { quest: false, kg: c.kg });
    item.goods = c.goods;
    item.home.pos.copy(base);
    return item;
  }
}

// 씨앗이 같으면 같은 수열을 내는 난수(새로 고쳐도 창고 모습이 같다)
// 피셔-예이츠 섞기(sort(() => Math.random() - 0.5)는 고르게 섞이지 않는다)
function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 칸이 열린 방향(통로 쪽) [dx, dz]. 랙은 z 방향으로 길게 네 줄(A~D)이고 통로는 줄 사이에 있다.
// 줄 가운데보다 바깥쪽 칸은 가까운 통로로, 벽 쪽이면 반대쪽 통로로, 맨 앞(작업 구역 쪽) 칸은 +z로 향한다
function openDir(box, zoneX) {
  const c = box.getCenter(new THREE.Vector3());
  if (c.z > 1.0) return [0, 1];
  const zx = zoneX?.length ? zoneX : [0];
  const row = zx.reduce((best, v) => (Math.abs(v - c.x) < Math.abs(best - c.x) ? v : best), zx[0]);
  let dx = c.x >= row ? 1 : -1;
  if (Math.abs(c.x + dx * 2) > 11.9) dx = -dx; // 벽 쪽이면 반대편 통로로
  return [dx, 0];
}

// 한 물품(삼각형 묶음)을 가운데 기준으로 yaw만큼 돌리고 (dx, dz)만큼 민다(지오메트리 로컬 좌표). 법선도 같이 돌린다
function varyComp(geometry, tris, yaw, dx, dz) {
  const pos = geometry.attributes.position, nor = geometry.attributes.normal, idx = geometry.index.array;
  const verts = new Set();
  for (const t of tris) for (let k = 0; k < 3; k++) verts.add(idx[t * 3 + k]);
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const v of verts) { x0 = Math.min(x0, pos.getX(v)); x1 = Math.max(x1, pos.getX(v)); z0 = Math.min(z0, pos.getZ(v)); z1 = Math.max(z1, pos.getZ(v)); }
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, co = Math.cos(yaw), si = Math.sin(yaw);
  for (const v of verts) {
    const x = pos.getX(v) - cx, z = pos.getZ(v) - cz;
    pos.setX(v, cx + x * co + z * si + dx);
    pos.setZ(v, cz - x * si + z * co + dz);
    const nx = nor.getX(v), nz = nor.getZ(v);
    nor.setX(v, nx * co + nz * si);
    nor.setZ(v, -nx * si + nz * co);
  }
  pos.needsUpdate = true;
  nor.needsUpdate = true;
}

// 분류 문구에 맞는 라벨 색
function toneOf(note) {
  return note.includes('재난') || note.includes('보건') ? '#b5413a' : note.includes('비철') ? '#4e7a8c' : note.includes('우수') ? '#3f8f5c' : '#2f6aa8';
}

function ensureBVH(mesh) {
  if (!mesh.geometry.boundsTree && mesh.geometry.attributes.position.count > 24) {
    mesh.geometry.boundsTree = new MeshBVH(mesh.geometry);
    mesh.raycast = acceleratedRaycast;
  }
}

// 위치가 같은 정점을 같은 점으로 보고 삼각형을 연결 덩어리로 묶는다 → [삼각형 번호 배열, ...]
function components(geo) {
  const pos = geo.attributes.position, idx = geo.index.array;
  const parent = new Int32Array(pos.count);
  for (let i = 0; i < pos.count; i++) parent[i] = i;
  const find = (a) => { while (parent[a] !== a) { parent[a] = parent[parent[a]]; a = parent[a]; } return a; };
  const union = (a, b) => { a = find(a); b = find(b); if (a !== b) parent[a] = b; };
  const seen = new Map();
  for (let i = 0; i < pos.count; i++) {
    const k = `${Math.round(pos.getX(i) * 1000)},${Math.round(pos.getY(i) * 1000)},${Math.round(pos.getZ(i) * 1000)}`;
    const j = seen.get(k);
    if (j === undefined) seen.set(k, i); else union(i, j);
  }
  for (let t = 0; t < idx.length; t += 3) { union(idx[t], idx[t + 1]); union(idx[t], idx[t + 2]); }
  const groups = new Map();
  for (let t = 0; t < idx.length / 3; t++) {
    const r = find(idx[t * 3]);
    if (!groups.has(r)) groups.set(r, []);
    groups.get(r).push(t);
  }
  return [...groups.values()];
}

function triBox(mesh, tris) {
  const pos = mesh.geometry.attributes.position, idx = mesh.geometry.index.array;
  const b = new THREE.Box3();
  for (const t of tris) for (let k = 0; k < 3; k++) b.expandByPoint(_v.fromBufferAttribute(pos, idx[t * 3 + k]).applyMatrix4(mesh.matrixWorld));
  return b;
}

// 삼각형 묶음만 담은 새 지오메트리(월드 좌표 → base 기준)
function subGeometry(mesh, tris, base) {
  const src = mesh.geometry, idx = src.index.array;
  const remap = new Map();
  const out = [];
  for (const t of tris) for (let k = 0; k < 3; k++) {
    const v = idx[t * 3 + k];
    if (!remap.has(v)) remap.set(v, remap.size);
    out.push(remap.get(v));
  }
  const g = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'uv']) {
    const a = src.attributes[name];
    if (!a) continue;
    const arr = new Float32Array(remap.size * a.itemSize);
    for (const [v, n] of remap) for (let c = 0; c < a.itemSize; c++) arr[n * a.itemSize + c] = a.array[v * a.itemSize + c];
    g.setAttribute(name, new THREE.BufferAttribute(arr, a.itemSize));
  }
  g.setIndex(out);
  g.applyMatrix4(mesh.matrixWorld);
  g.translate(-base.x, -base.y, -base.z);
  return g;
}

// 목적격 조사: 받침이 있으면 '을', 없으면 '를'
function obj(word) {
  const c = word.charCodeAt(word.length - 1);
  return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 ? '을' : '를';
}

export function fmt(t) {
  const s = Math.floor(t);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

const _v = new THREE.Vector3();
const _l = new THREE.Vector3();
const _f = new THREE.Vector3();
const _p = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _center = new THREE.Vector2(0, 0);
