// 실제 RepairBay 메서드로 물품의 크기·연속 이동·밀폐 처리·재설정을 검증한다.
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createServer} from 'vite';
globalThis.location={search:''};
const noop=()=>{};
const context=new Proxy({measureText:t=>({width:t.length*20}),createLinearGradient:()=>({addColorStop:noop}),createRadialGradient:()=>({addColorStop:noop}),createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)})},{get:(o,k)=>o[k]??noop});
globalThis.document={createElement:()=>({getContext:()=>context})};
const vite=await createServer({server:{middlewareMode:true,hmr:false},appType:'custom'});
try{
  const {RepairBay,layoutRepairBay}=await vite.ssrLoadModule('/src/repairbay.js');
  const scene=new THREE.Scene(),col=new THREE.Group();layoutRepairBay(scene,col);
  const bay=Object.create(RepairBay.prototype);
  const messages=[];let clears=0;
  Object.assign(bay,{scene,movers:[],completed:[],outputSlots:Array(3).fill(null),ingots:[],recovered:{},
    shutter:scene.getObjectByName('REPAIR_PROCESS_SHUTTER'),quest:{say:t=>messages.push(t),onChange:noop,checkClear:()=>clears++},beep:noop,crunch:noop});
  const item=(x,name)=>{
    const group=new THREE.Group();const mesh=new THREE.Mesh(new THREE.BoxGeometry(.7,.6,.7),new THREE.MeshStandardMaterial());
    mesh.position.set(.08,.3,-.03);group.add(mesh);group.position.set(x,.78,7.6);group.scale.set(.8,.9,1);scene.add(group);
    return {mesh:group,goods:{name},state:'repair',repair:{done:false},home:{pos:group.position.clone(),quat:group.quaternion.clone()}};
  };
  const a=item(8.65,'서버');const b=item(10.35,'이동식 발전기');const recycled=item(10.35,'전기차 충전기');
  const scales=new Map([a,b,recycled].map(it=>[it,it.mesh.scale.clone()]));
  const outA={item:a,route:'out',phase:'wait'},outB={item:b,route:'out',phase:'wait'},rec={item:recycled,route:'rec',phase:'wait'};
  assert.equal(bay.startLift(outA),true);assert.equal(bay.startLift(outB),false,'같은 벨트는 앞 물품이 끝날 때까지 기다린다.');
  assert.equal(outB.item,b,'대기 물품을 작업대에서 없애지 않는다.');assert.equal(bay.startLift(rec),true,'서로 다른 벨트는 병행할 수 있다.');
  const previous=new Map([a,b,recycled].map(it=>[it,it.mesh.position.clone()]));
  let sawProcess=false,sawIngotTravel=false,secondStarted=false;
  for(let frame=0;frame<60*60;frame++){
    if(!secondStarted&&!bay.movers.some(m=>m.route==='out')){assert.equal(bay.startLift(outB),true);secondStarted=true;}
    const recMover=bay.movers.find(m=>m.it===recycled),stage=recMover?.stage,time=recMover?.t;
    bay.updateMovers(1/60);bay.updateRecovery(1/60);
    for(const it of [a,b,recycled]){
      assert.deepEqual(it.mesh.scale.toArray(),scales.get(it).toArray(),'이동 과정에서 물품 크기를 변경하지 않는다.');
      assert.ok(it.mesh.position.distanceTo(previous.get(it))<.05,'물품이 순간이동하지 않는다.');previous.get(it).copy(it.mesh.position);
    }
    assert.equal(a.mesh.visible,true);assert.equal(b.mesh.visible,true);
    if(stage==='process'){
      sawProcess=true;assert.equal(bay.shutter.userData.closed,1,'처리는 셔터가 닫힌 뒤에만 시작한다.');
      const box=new THREE.Box3().setFromObject(recycled.mesh,true);
      assert.ok(box.min.x>13.4&&box.max.x<15.0,'물품 전체가 밀폐 장치 안에 있다.');
      if(time<3.7)assert.equal(recycled.mesh.visible,true,'처리 시간이 끝나기 전에 물품을 숨기지 않는다.');
    }
    for(const ingot of bay.ingots){
      const s=ingot.userData.delivery;if(s.t>.1&&s.t<1.5){sawIngotTravel=true;assert.ok(ingot.position.distanceTo(s.to)>.00001);}
    }
  }
  assert.equal(bay.completed.length,3);assert.equal(clears,3);
  assert.equal(a.repair.result,'staged');assert.equal(b.repair.result,'staged');assert.notEqual(bay.outputSlots.indexOf(a),bay.outputSlots.indexOf(b));
  assert.ok(Math.abs(a.mesh.position.z-b.mesh.position.z)>.8,'완료 물품은 다른 칸에 보관한다.');
  assert.equal(recycled.mesh.visible,false);assert.equal(recycled.repair.done,true);assert.equal(recycled.repair.result,'scrap');
  assert.equal(bay.recovered['구리'],11);assert.equal(bay.recovered['알루미늄'],7);
  assert.ok(sawProcess&&sawIngotTravel);assert.equal(bay.shutter.userData.closed,0,'처리가 끝나면 셔터를 다시 연다.');
  assert.ok(messages.some(m=>m.includes('출고 대기대')));
  assert.ok(scene.getObjectByName('REPAIR_RECEIVER_BODY'));assert.ok(scene.getObjectByName('REPAIR_PROCESS_BACK'));
  assert.ok(col.getObjectByName('COL_REPAIR_RECEIVER_BODY'));assert.ok(col.getObjectByName('COL_REPAIR_SHREDDER'));
  bay.slots=[outA,outB,rec];bay.equip=[a,b,recycled];bay.closeUI=noop;bay.pickEquipment=noop;
  bay.quest.scene=scene;bay.quest.robot={setHolding:noop};bay.quest._fullSize=it=>it.mesh.scale.copy(scales.get(it));
  const oldIngots=[...bay.ingots];bay.reset();
  assert.equal(bay.completed.length,0);assert.ok(bay.outputSlots.every(x=>x===null));assert.equal(bay.ingots.length,0);
  for(const it of [a,b,recycled]){assert.equal(it.state,'free');assert.equal(it.mesh.visible,true);assert.ok(it.mesh.position.distanceTo(it.home.pos)<1e-8);assert.equal(it.repair,undefined);}
  assert.ok(oldIngots.every(mesh=>mesh.parent===null),'재시작하면 회수 금속도 정리한다.');
  console.log('PASS: 실제 검수 물류 / 원래 크기·동일 물체 유지 / 순간이동 없음 / 3칸 대기·벨트 순서 / 밀폐 후 처리 / 배출구→금속 팔레트');
}finally{await vite.close();}
