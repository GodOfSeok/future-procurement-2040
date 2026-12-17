// 실제 GLB로 통로 폭·물품 보존·자동화 동작을 검증한다. 캔버스는 그림 대신 데이터만 제공한다.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createServer } from 'vite';

globalThis.location = { search: process.argv.includes('--old')?'?workshop=old':'' };
const noop = () => {};
const context = new Proxy({
  createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
  createRadialGradient: () => ({ addColorStop: noop }),
  createLinearGradient: () => ({ addColorStop: noop }),
  measureText: t => ({ width: t.length * 20 }),
}, { get: (o, k) => o[k] ?? noop });
globalThis.document = { createElement: () => ({ getContext: () => context }) };
THREE.TextureLoader.prototype.load = () => new THREE.Texture();
const vite = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom' });
try {
  const { layoutSmartWarehouse, RACK_NEW_X } = await vite.ssrLoadModule('/src/smartlayout.js');
  const { setupWarehouseQuestLayout } = await vite.ssrLoadModule('/src/warehousequestlayout.js');
  const { layoutRepairBay } = await vite.ssrLoadModule('/src/repairbay.js');
  const { WarehouseQuest } = await vite.ssrLoadModule('/src/quest.js');
  const { expandWarehouseShell,EXPANDED_WORKSHOP }=await vite.ssrLoadModule('/src/workshop-plan.js');
  const { setWorkshopLibrary }=await vite.ssrLoadModule('/src/workshop-assets.js');
  const load = async name => {
    const b = await readFile(new URL(`../../exports/${name}`, import.meta.url));
    const loader = new GLTFLoader();
    loader.register(() => ({ name: 'HEADLESS_TEXTURES', loadTexture: () => Promise.resolve(new THREE.Texture()) }));
    return (await loader.parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), '')).scene;
  };
  const root = await load('warehouse_visual.glb'), col = await load('warehouse_colliders.glb');
  const kit=await readFile(new URL('../public/assets/workshop/workshop-kit-v3.glb',import.meta.url));
  setWorkshopLibrary((await new GLTFLoader().parseAsync(kit.buffer.slice(kit.byteOffset,kit.byteOffset+kit.byteLength),'')).scene);
  expandWarehouseShell(root,col);
  const cargo = root.getObjectByName('WH_CARGO');
  const materialNames = []; cargo.traverse(o => { if (o.isMesh) materialNames.push(o.material.name); });
  setupWarehouseQuestLayout(root, col); layoutRepairBay(root, col);
  const flow = layoutSmartWarehouse(root, col); root.updateMatrixWorld(true); col.updateMatrixWorld(true);
  const racks = 'ABCD'.split('').map(s => new THREE.Box3().setFromObject(col.getObjectByName(`COL_WH_RACK_${s}`))).sort((a,b) => a.min.x-b.min.x);
  for (let i = 0; i < racks.length - 1; i++) {
    const width = racks[i + 1].min.x - racks[i].max.x;
    assert.ok(width >= (EXPANDED_WORKSHOP ? 3.3 : 2.1), `수납 통로 ${i} 폭 부족: ${width}`);
  }
  const staticBoxes = []; col.traverse(o => {
    if (o.isMesh && o.userData.kind === 'static') staticBoxes.push({ name: o.name, box: new THREE.Box3().setFromObject(o) });
  });
  // 중앙 대로와 선반 사이 통로: 로봇 몸 반경 0.4m, 바닥과 천장은 제외한다.
  const aisles = [-1.9, ...RACK_NEW_X.slice(0, -1).map((x, i) => (x + RACK_NEW_X[i + 1]) / 2)];
  for (const x of aisles) for (let z = -10; z <= 5.8; z += 0.4) {
    const capsule = new THREE.Box3(new THREE.Vector3(x - 0.4, 0.15, z - 0.4), new THREE.Vector3(x + 0.4, 1.5, z + 0.4));
    for (const o of staticBoxes) assert.ok(!capsule.intersectsBox(o.box), `통로 막힘: ${o.name} (${x},${z})`);
  }
  const after = []; cargo.traverse(o => { if (o.isMesh) after.push(o.material.name); });
  assert.deepEqual(after, materialNames, '퀘스트 물품 분류 재질 보존');
  let released = 0;
  const ids = flow.pool.map(p => p.mesh.uuid);
  assert.equal(new Set(ids).size, flow.pool.length, '화물마다 메시 하나만 존재');
  const scene = new THREE.Scene(); scene.add(root);
  const q = Object.create(WarehouseQuest.prototype);
  Object.assign(q, { scene, items: [], world: { dynamic: [] }, socketLocal: new THREE.Vector3(0,1,-0.5),
    robot: { container: new THREE.Group(), radius: 0.5, setHolding() {} }, say() {}, onChange: null });
  scene.add(q.robot.container); flow.connectQuest(q);
  let stolen = null;
  const checkFootprints=()=>{
    for(const bot of flow.bots){
      if(!['toSource','toStation','return','dispatchToPick','dispatchToStage','dispatchReturn'].includes(bot.state))continue;
      const box=new THREE.Box3().setFromObject(bot.mesh,true);
      for(const obstacle of staticBoxes)assert.ok(!box.intersectsBox(obstacle.box),`실제 로봇 모델과 장애물 겹침: ${bot.mesh.name} / ${obstacle.name} / ${box.min.toArray()} ~ ${box.max.toArray()}`);
    }
  };
  for (let i=0;i<180*60 && !stolen;i++) {
    flow.update(1/60);
    if(EXPANDED_WORKSHOP&&i%30===0)checkFootprints();
    const p=flow.pool.find(p => p.owner==='arm');
    if(p) { q._pick(p.item); stolen=p; }
  }
  assert.ok(stolen, '이동 중인 상자 집기 검증');
  const heldPosition=stolen.mesh.position.clone();
  for(let i=0;i<180*60;i++) {
    flow.update(1/60); released=Math.max(released,flow.parcels.length);
    if(EXPANDED_WORKSHOP&&i%30===0)checkFootprints();
    for(const bot of flow.bots) {
      if(bot.st)for(const link of bot.st.arm.links)assert.ok(Number.isFinite(link.position.y));
      assert.ok(!bot.routeFailed,`로봇 경로 없음: ${bot.mesh.name} ${bot.state}`);
      if(flow.navigation)assert.ok(flow.navigation.isFree(bot.mesh.position),`로봇 본체 장애물 관통: ${bot.mesh.name}`);
    }
  }
  assert.ok(released > 0, '로봇팔의 벨트 인계 확인');
  for(const station of flow.stations) assert.ok(flow.delivered.filter(p=>p.station===station).length<=2,'출고 받침 수용량에 맞춰 정지');
  assert.equal(stolen.owner,'player');
  assert.equal(stolen.mesh.parent,q.robot.container);
  assert.ok(stolen.mesh.position.distanceTo(heldPosition)<1e-8, '기계가 빼앗긴 상자를 다시 움직이지 않음');
  assert.deepEqual(flow.pool.map(p=>p.mesh.uuid),ids,'생성·교체·복제 없이 같은 화물 유지');
  assert.ok(!flow.parcels.includes(stolen) && !flow.delivered.includes(stolen),'벨트에도 복제 상자 없음');
  if(EXPANDED_WORKSHOP){
  const robotRadius = 0.93; // 나르미 몸체 + 물품을 들었을 때의 여유
  for (let x = 0; x <= 18; x += 0.2) {
    const footprint = new THREE.Box3(new THREE.Vector3(x-robotRadius,.15,12-robotRadius),new THREE.Vector3(x+robotRadius,1.5,12+robotRadius));
    for (const obstacle of staticBoxes) assert.ok(!footprint.intersectsBox(obstacle.box), `작업대 사이 출입 통로 막힘: ${obstacle.name} / ${x}`);
  }
  assert.ok(flow.staged.length>0,'출고 로봇이 완료 상자를 실제 팔레트까지 운반');
  const floor=new THREE.Box3().setFromObject(col.getObjectByName('COL_FLOOR_WAREHOUSE'));
  assert.ok(floor.max.z>24,'앞쪽 바닥과 충돌 공간 확장');
  assert.ok(floor.max.x-racks.at(-1).max.x>=2.8,'수납장과 오른쪽 벽 사이 이동 공간');
  const dispatch=col.getObjectByName('TRG_QUEST_OPEN_DISPATCH');assert.ok(Math.abs(dispatch.position.z-15.5)<.01,'실제 출고 퀘스트 위치 갱신');
  }
  // 실제 선반 모델을 생성한 뒤 10종 모두 낮은 칸에서 추첨 가능한지 확인한다.
  const {INSPECTION_FAULTS,drawInspectionOrder}=await vite.ssrLoadModule('/src/inspection-order.js');
  const actual=new WarehouseQuest({scene,root,world:{dynamic:[],triggers:[],colliders:[]},robot:{root:new THREE.Group(),container:new THREE.Group(),radius:.5}});
  assert.equal(actual.order?.length,3,'원자재 출고 지시서 생성');
  assert.equal(actual.items.filter(it=>it.stockMarker).length,3,'모든 출고 원자재에 위치 이름표 생성');
  for (const it of actual.items.filter(it=>it.quest&&it.stock)) {
    assert.ok(it.stockMarker && !it.stockMarker.material.depthTest,'수납장에 가려지지 않는 출고 대상 표시');
    assert.ok(it.mesh.position.y<1.7,'출고 원자재는 손이 닿는 낮은 선반에 배치');
  }
  const reachable=new Set(actual.items.filter(it=>it.state==='free'&&it.mesh.position.y<1.7&&INSPECTION_FAULTS[it.goods?.name]).map(it=>it.goods.name));
  assert.equal(reachable.size,10,`실제 낮은 선반의 검수 후보: ${[...reachable].join(', ')}`);
  assert.equal(drawInspectionOrder(actual.items).length,3);
  console.log(`PASS: ${EXPANDED_WORKSHOP?'확장 작업장 / 실제 로봇·장애물 충돌 / 출고 팔레트 연속 운반':'이전 배치 복원'} / 랙 통로 ≥2.1m / 실제 낮은 선반 10종 검수 / 물품 분류 / 실제 집기 후 180초 복제·회수 없음`);
} finally { await vite.close(); }
