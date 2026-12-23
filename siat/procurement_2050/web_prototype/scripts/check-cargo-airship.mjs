// 실제 게임 모듈과 GLB로 경첩·추진기·두 착륙 기체의 간격을 확인한다.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createServer } from 'vite';
const bytes = await readFile(new URL('../public/assets/vehicles/cargo-airship-v1.glb', import.meta.url));
const loader = new GLTFLoader();
const asset = await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
const originalLoad = GLTFLoader.prototype.loadAsync;
GLTFLoader.prototype.loadAsync = async url => {
  assert.ok(url.endsWith('assets/vehicles/cargo-airship-v1.glb'));
  return asset;
};
const vite = await createServer({server:{middlewareMode:true,hmr:false},appType:'custom'});
try {
  const {createCargoAirship,animateCargoAirship} = await vite.ssrLoadModule('/src/cargo-airship.js');
  const inbound=createCargoAirship('#3fe6ff'), outbound=createCargoAirship('#ffb547');
  await Promise.all([inbound.loaded,outbound.loaded]);
  for(const ship of [inbound,outbound]) {
    assert.equal(ship.ready,true); assert.equal(ship.error,null);
    assert.equal(ship.rotors.length,4); assert.equal(ship.ramp.name,'CARGO_RAMP');
    assert.ok(ship.ramp.children.length>=4);
    ship.group.position.set(ship===inbound?-8:8,2.7,19.5);
    ship.group.updateMatrixWorld(true);
    const hinge=ship.ramp.getWorldPosition(new THREE.Vector3());
    assert.ok(Math.abs(hinge.y-1.53)<.001);
    assert.ok(Math.abs(hinge.z-14.5)<.001);
    let openTip,closedTip;
    for(let i=0;i<=100;i++) {
      animateCargoAirship(ship,i*.5,i/100,i<20);
      ship.group.updateMatrixWorld(true);
      assert.ok(ship.ramp.getWorldPosition(new THREE.Vector3()).distanceTo(hinge)<1e-8);
      const tip=ship.ramp.localToWorld(new THREE.Vector3(0,0,-3.1));
      assert.ok(tip.toArray().every(Number.isFinite));
      if(i===0)closedTip=tip;
      if(i===100)openTip=tip;
      for(const {node} of ship.rotors)assert.ok(Math.abs(node.quaternion.length()-1)<1e-6);
    }
    assert.ok(closedTip.y>hinge.y+3,'닫힌 하역판은 화물실 입구를 덮어야 한다.');
    assert.ok(openTip.y>.15 && openTip.y<.25,'하역판 끝은 두께를 포함해 바닥 위에 놓여야 한다.');
    const box=new THREE.Box3().setFromObject(ship.group);
    assert.ok(box.min.y>=-.002 && box.min.y<.02,'기체가 바닥을 뚫거나 떠 있으면 안 된다.');
  }
  const a=new THREE.Box3().setFromObject(inbound.group), b=new THREE.Box3().setFromObject(outbound.group);
  assert.ok(b.min.x-a.max.x>2.5,'좌우 착륙 기체 사이에 간격을 확보한다.');
  assert.notEqual(inbound.ramp,outbound.ramp);
  assert.notEqual(inbound.lights[0],outbound.lights[0]);
  const before=outbound.ramp.rotation.x;
  animateCargoAirship(inbound,10,0);
  assert.equal(outbound.ramp.rotation.x,before,'기체별 하역판 상태는 독립적이어야 한다.');
  assert.equal(inbound.lights[0].color.getHexString(),'3fe6ff');
  assert.equal(outbound.lights[0].color.getHexString(),'ffb547');
  console.log(`PASS: 실제 GLB / 추진기 4개 / 고정 경첩 / 하역판 바닥 높이 / 기체 간격 ${(b.min.x-a.max.x).toFixed(2)}m / 기체별 독립 상태`);
} finally {
  GLTFLoader.prototype.loadAsync=originalLoad;
  await vite.close();
}
