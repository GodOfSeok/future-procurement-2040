import assert from 'node:assert/strict';
import {INSPECTION_FAULTS, drawInspectionOrder} from '../src/inspection-order.js';
import {GOODS} from '../src/goods.js';

let seed=20261104;
const random=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
const names=Object.keys(INSPECTION_FAULTS);
assert.equal(names.length,10);
const item=(name,y=1,state='free')=>({goods:{name},mesh:{position:{y}},state});
const items=names.flatMap(name=>[item(name),item(name)]);
items.push(item(names[0],2),item(names[0],1,'carried'),item('구리 잉곳'));
const seen=new Set(), homogeneous=new Set(), faults=new Set(), kinds={ok:0,fix:0,scrap:0};
for(let round=0;round<10000;round++){
  const order=drawInspectionOrder(items,3,random);
  assert.equal(order.length,3);
  assert.equal(new Set(order.map(x=>x.item.goods.name)).size,3);
  for(const {item:it,repair} of order){
    assert.equal(it.state,'free');assert.ok(it.mesh.position.y<1.7);
    assert.ok(GOODS.freight.some(g=>g.name===it.goods.name));
    assert.equal(it.repair,undefined,'추첨만으로 선반 물품을 변경하지 않는다.');
    seen.add(it.goods.name);kinds[repair.kind]++;
    if(repair.kind==='ok')assert.equal(repair.fault,null);
    else {assert.ok(INSPECTION_FAULTS[it.goods.name][repair.kind].includes(repair.fault));faults.add(`${it.goods.name}:${repair.fault}`);}
  }
  if(order.every(x=>x.repair.kind===order[0].repair.kind))homogeneous.add(order[0].repair.kind);
}
assert.equal(seen.size,10);assert.equal(faults.size,40);
assert.deepEqual([...homogeneous].sort(),['fix','ok','scrap']);
for(const [kind,expected] of [['ok',.4],['fix',.4],['scrap',.2]])assert.ok(Math.abs(kinds[kind]/30000-expected)<.015);
assert.deepEqual(drawInspectionOrder([],3,random),[]);
assert.equal(drawInspectionOrder([item(names[0])],3,random).length,1);
console.log('PASS: 10종 품목 / 중복 없는 3대 / 독립 상태 추첨 / 동일 상태 3대 가능 / 고장 설명 40개 / 손이 닿는 자유 물품만 선택');
