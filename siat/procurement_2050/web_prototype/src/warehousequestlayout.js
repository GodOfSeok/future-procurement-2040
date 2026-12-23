import * as THREE from 'three';
import { futureWorld } from './future-world.js';
import { futureSignCanvas } from './future-warehouse.js';
import { EXPANDED_WORKSHOP } from './workshop-plan.js';

// 선반 앞 빈 공간에 입고/출고 작업대를 둔다. 충돌 모델도 같은 위치에서 만든다.
export function setupWarehouseQuestLayout(root, colliders) {
  // 선반과 안의 물품을 함께 뒤로 옮기고 깊이를 줄여 앞 작업 공간을 약 3.3m 넓힌다.
  // 시각 모델과 충돌 모델에 똑같은 월드 변환을 적용한다.
  const shift = new THREE.Matrix4().makeTranslation(0, 0, -2.2)
    .multiply(new THREE.Matrix4().makeScale(1, 1, 0.82));
  for (const tree of [root, colliders]) {
    tree.updateMatrixWorld(true);
    const moved = [];
    tree.traverse(o => {
      if (/^WH_RACKS$|^WH_CARGO$|^COL_WH_RACK_|^SCREEN_WH_ZONE_/.test(o.name)) moved.push(o);
    });
    for (const o of moved) {
      const local = o.parent.matrixWorld.clone().invert().multiply(shift).multiply(o.matrixWorld);
      local.decompose(o.position, o.quaternion, o.scale);
    }
    tree.updateMatrixWorld(true);
  }
  const remove = [];
  root.traverse(o => { if (/^WH_QUEST_BASKET$|^WH_QUEST_BOX_|^HOLO_.*QUEST/.test(o.name)) remove.push(o); });
  colliders.traverse(o => { if (/^COL_WH_BASKET_|^TRG_WH_BASKET$/.test(o.name)) remove.push(o); });
  remove.forEach(o => o.removeFromParent());
  const group = new THREE.Group();
  group.name = 'QUEST_WORK_AREA';
  root.add(group);
  const colors = { white: 0xe5e7e4, dark: 0x24343e, amber: 0xffc169, green: 0x60edaa };
  const outX=EXPANDED_WORKSHOP?9.5:3.5,outZ=EXPANDED_WORKSHOP?15.5:8;
  function box(name, size, pos, color, solid = false) {
    const geometry = new THREE.BoxGeometry(...size);
    const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color, roughness: 0.8 }));
    mesh.name = name;
    mesh.position.set(...pos);
    group.add(mesh);
    if (solid) {
      const collider = new THREE.Mesh(geometry);
      collider.name = `COL_${name}`;
      collider.position.copy(mesh.position);
      collider.userData = { kind: 'static', collider: 'box' };
      colliders.add(collider);
    }
    return mesh;
  }
  function sign(text, x, y, z, color) {
    const canvas = futureWorld ? futureSignCanvas(text, color) : document.createElement('canvas');
    if (!futureWorld) {
      canvas.width = 1024; canvas.height = 256;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#10232e'; ctx.fillRect(0, 0, 1024, 256);
      ctx.fillStyle = color; ctx.fillRect(0, 0, 1024, 14);
      ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = '900 100px "Malgun Gothic", sans-serif';
      ctx.fillText(text, 512, 140);
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    // 앞면과 뒷면에 각각 글씨가 바로 읽히도록 판 두 장을 등을 맞대어 둔다(한 장을 양면으로 그리면 뒤에서 볼 때 글씨가 거꾸로 보인다)
    const geometry = new THREE.PlaneGeometry(3.2, 0.8);
    const material = new THREE.MeshBasicMaterial({ map: texture, toneMapped: false });
    for (const back of [false, true]) {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(x, y, z + (back ? -0.004 : 0));
      mesh.rotation.y = back ? Math.PI : 0;
      mesh.raycast = () => {};
      group.add(mesh);
    }
  }
  // 낮고 넓은 출고 받침대: 상자가 놓이는 3칸이 정면에서 보인다.
  box('QUEST_OUT_BASE', [3.1, 0.18, 1.4], [outX, 0.09, outZ], colors.dark, true);
  for (let i = 0; i < 3; i++) box(`QUEST_SLOT_${i}`, [0.86, 0.025, 1.18], [outX-1 + i, 0.2, outZ], colors.amber);
  sign('① 수납장에서 찾기', -3.5, 3.1, 2.95, '#ffc169');
  sign('② 출고 구역', outX, 2.6, outZ-.9, '#60edaa');
  // 로봇 시작점 앞은 비워 두고, 통로에는 낮은 색 표시만 추가한다.
  for (let x = -2; x <= 2; x += 0.65) box('QUEST_ROUTE', [0.3, 0.012, 0.08], [x, 0.015, EXPANDED_WORKSHOP?12:9.2], colors.green);
  const trigger = new THREE.Mesh(new THREE.BoxGeometry(3, 1.7, 1.3));
  trigger.name = 'TRG_QUEST_OPEN_DISPATCH';
  trigger.position.set(outX, 1.05, outZ);
  trigger.userData = { kind: 'trigger', type: 'drop_zone', target_count: 3, quest_title_ko: '상자 3개를 출고 구역으로 옮기기' };
  colliders.add(trigger);
  const board = root.getObjectByName('SCREEN_WH_QUEST');
  if (board) {
    board.position.set(outX, 1.8, outZ-.9);
    board.rotation.set(0, 0, 0);
    board.scale.set(2.2, 2.2, 1);
  }
  root.userData.openQuestArea = true;
}
