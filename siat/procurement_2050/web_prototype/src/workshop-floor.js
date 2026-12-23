import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { workshopAsset } from './workshop-assets.js';
import { EXPANDED_WORKSHOP } from './workshop-plan.js';

// 충돌체는 ㄷ자 전체를 막지 않고 실제 카운터에만 붙인다.
export function layoutWorkshopFloor(root, colliders) {
  if(!EXPANDED_WORKSHOP)return;
  const group=new THREE.Group();group.name='EXPANDED_WORKSHOP_FLOOR';root.add(group);
  const oldMarks=root.getObjectByName('WH_FLOOR_MARKS');if(oldMarks)oldMarks.visible=false;
  const mat={pearl:new THREE.MeshStandardMaterial({color:0xe7eeeb,metalness:.2,roughness:.32}),
    dark:new THREE.MeshStandardMaterial({color:0x20323e,metalness:.45,roughness:.35}),
    bronze:new THREE.MeshStandardMaterial({color:0xc2a77c,metalness:.7,roughness:.32}),
    amber:new THREE.MeshBasicMaterial({color:0xffc477,toneMapped:false}),
    glass:new THREE.MeshPhysicalMaterial({color:0xb8d8df,transparent:true,opacity:.17,roughness:.12,depthWrite:false})};
  const solid=(name,w,h,d,x,z)=>{
    const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d));mesh.name='COL_WORKSHOP_'+name;mesh.position.set(x,h/2,z);
    mesh.userData={kind:'static',collider:'box'};colliders.add(mesh);return mesh;
  };
  const part=(name,x,z,scale=[1,1,1],yaw=0)=>{const o=workshopAsset(name);if(!o)return null;o.position.set(x,0,z);o.scale.set(...scale);o.rotation.y=yaw;group.add(o);return o;};
  const rounded=(size,at,material,r=.12)=>{const o=new THREE.Mesh(new RoundedBoxGeometry(...size,3,r),material);o.position.set(...at);o.castShadow=o.receiveShadow=true;group.add(o);return o;};
  const label=(text,x,z,width=4)=>{
    const c=document.createElement('canvas');c.width=1024;c.height=160;const ctx=c.getContext('2d');
    ctx.fillStyle='#112b37';ctx.fillRect(0,0,1024,160);ctx.fillStyle='#dfc18f';ctx.fillRect(0,150,1024,10);
    ctx.font='bold 66px "Malgun Gothic",sans-serif';ctx.fillStyle='#eff8f6';ctx.textAlign='center';ctx.fillText(text,512,105);
    const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;
    const o=new THREE.Mesh(new THREE.PlaneGeometry(width,width*160/1024),new THREE.MeshBasicMaterial({map:t,toneMapped:false,side:THREE.DoubleSide}));
    o.position.set(x,3.4,z);o.rotation.y=Math.PI;group.add(o);
  };
  // 오른쪽 위: 기존 검수 작업대와 수리 벨트를 감싸는 넓은 작업 셀.
  part('WORK_CELL_REPAIR',9.5,8.8,[1.65,1,1.05],Math.PI);
  for(const s of [-1,1])solid('REPAIR_SIDE',.72*1.65,.9,3.15*1.05,9.5+s*1.75*1.65,8.8);
  solid('REPAIR_REAR',3.55*1.65,.9,.72*1.05,9.5,8.8+1.55*1.05);
  // 오른쪽 아래: 포장·출고 준비 셀. 가운데는 로봇과 플레이어가 들어갈 수 있다.
  part('WORK_CELL',9.5,15.5,[1.65,1,1.05],Math.PI);
  for(const s of [-1,1])solid('PACK_SIDE',.72*1.65,.9,3.15*1.05,9.5+s*1.75*1.65,15.5);
  solid('PACK_REAR',3.55*1.65,.9,.72*1.05,9.5,15.5+1.55*1.05);
  part('TOOL_CABINET',20.0,6.1);solid('TOOL_CABINET',1.05,1.8,.58,20.0,6.1);
  part('TOOL_CABINET',20.0,14.1);solid('TOOL_CABINET',1.05,1.8,.58,20.0,14.1);
  // 입고 검사 라인: 연결된 롤러와 실제 센서 게이트.
  part('INSPECTION_LINE',-11,14.5);solid('IN_LINE',1.35,.72,5.6,-11,14.5);
  part('SCANNER_GATE',-11,14.6);for(const s of [-1,1])solid('SCANNER_FOOT',.42,2.6,.7,-11+s*1.32,14.6);
  // 검사 라인 옆의 둥근 L형 작업 카운터.
  rounded([.8,.90,11.2],[-14.7,.45,11.7],mat.pearl,.20);solid('IN_SIDE',.8,.9,11.2,-14.7,11.7);
  rounded([5.2,.90,.8],[-11.9,.45,17.1],mat.pearl,.20);solid('IN_REAR',5.2,.9,.8,-11.9,17.1);
  rounded([.74,.045,11.0],[-14.7,.925,11.7],mat.dark,.12);
  rounded([5,.045,.74],[-11.9,.925,17.1],mat.dark,.12);
  part('TOOL_CABINET',-15.1,6.4);solid('IN_CABINET',1.05,1.8,.58,-15.1,6.4);
  rounded([9.9,.18,.65],[-9.8,3.18,7.5],mat.pearl,.09);
  rounded([9.4,.025,.20],[-9.8,3.075,7.5],mat.amber,.012);
  for(const x of [-14.8,-4.8])rounded([.14,3.0,.18],[x,1.5,7.5],mat.pearl,.06);
  for(const [x,z] of [[-7,13.6],[-7,16],[-5,19.4],[11.8,19.8],[14.2,19.8]]){
    part('PALLET',x,z);solid('PALLET',1.3,.22,1.05,x,z);
    // 재사용 화물함: 모서리·뚜껑·잠금장치가 있는 실제 Blender 물품.
    const cargo=part('CARGO_CASE',x,z);if(cargo)cargo.position.y=.22;
    solid('STAGED_CASE',.84,.95,.72,x,z);
  }
  // 물류 동선과 중앙 이동 대로 사이 낮은 안전 유리. 출입구는 남겨 둔다.
  for(const s of [-1,1])for(const [a,b] of [[5,9.5],[13,17.8]]){
    const x=s*2.6,z=(a+b)/2;
    rounded([.04,1.05,b-a],[x,.74,z],mat.glass,.015);
    rounded([.055,.045,b-a],[x,1.28,z],mat.bronze,.015);
    solid('SAFETY_GLASS',.055,1.3,b-a,x,z);
  }
  for(const x of [-2,2])rounded([.035,.012,19.2],[x,.017,13.4],mat.amber,.006);
  const outline=(x0,z0,x1,z1)=>{
    const r=.65,y=.025;
    const pts=[[x0+r,z0],[x1-r,z0],[x1,z0+r],[x1,z1-r],[x1-r,z1],[x0+r,z1],[x0,z1-r],[x0,z0+r]].map(([x,z])=>new THREE.Vector3(x,y,z));
    const curve=new THREE.CatmullRomCurve3(pts,true,'centripetal',.2);
    const mesh=new THREE.Mesh(new THREE.TubeGeometry(curve,100,.018,4,true),mat.amber);group.add(mesh);
  };
  outline(-15.5,5,-4.25,18.1);outline(3.65,5.1,15.5,11.8);outline(5.8,12.7,13.2,18.3);
  for(const x of [-13,-8,7,12]){
    rounded([.09,.10,14.5],[x,7.4,12.5],mat.pearl,.025);
    rounded([.055,.025,13.8],[x,7.33,12.5],mat.amber,.008);
  }
  for(const x of [-21.8,21.8]){
    rounded([.06,.065,12.2],[x,6.6,17.7],mat.amber,.012);
    for(const z of [6,11,16,21]){
      rounded([.30,5.8,.32],[x,2.9,z],mat.pearl,.07);
      rounded([.035,3.8,.035],[x-Math.sign(x)*.17,3.0,z],mat.amber,.008);
    }
  }
  label('01 · 입고 / 자동 검사',-11,11.1,5.2);
  label('02 · 정비 / 수리 작업 셀',9.5,5.0,5.8);
  label('03 · 포장 / 출고 준비',9.5,12.8,5.8);
  label('중앙 이동 통로',0,19.0,3.5);
}
