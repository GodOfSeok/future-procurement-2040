// 게임이 사용하는 배치와 부품을 그대로 조립해 Blender 확인용 장면으로 내보낸다.
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import {createServer} from 'vite';
globalThis.location={search:''};const noop=()=>{};
const context=new Proxy({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),createRadialGradient:()=>({addColorStop:noop}),createLinearGradient:()=>({addColorStop:noop}),measureText:t=>({width:t.length*20})},{get:(o,k)=>o[k]??noop});
globalThis.document={createElement:()=>({getContext:()=>context})};
globalThis.FileReader=class{readAsArrayBuffer(blob){blob.arrayBuffer().then(result=>{this.result=result;this.onloadend?.();});}readAsDataURL(blob){blob.arrayBuffer().then(result=>{this.result='data:'+blob.type+';base64,'+Buffer.from(result).toString('base64');this.onloadend?.();});}};
THREE.TextureLoader.prototype.load=()=>new THREE.Texture();
const vite=await createServer({server:{middlewareMode:true,hmr:false},appType:'custom'});
const parse=async path=>{const b=await readFile(path);const l=new GLTFLoader();l.register(()=>({name:'HEADLESS_TEXTURES',loadTexture:()=>Promise.resolve(new THREE.Texture())}));return(await l.parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'')).scene;};
try{
  const {expandWarehouseShell}=await vite.ssrLoadModule('/src/workshop-plan.js');
  const {setWorkshopLibrary}=await vite.ssrLoadModule('/src/workshop-assets.js');
  const {setupWarehouseQuestLayout}=await vite.ssrLoadModule('/src/warehousequestlayout.js');
  const {layoutRepairBay}=await vite.ssrLoadModule('/src/repairbay.js');
  const {layoutSmartWarehouse}=await vite.ssrLoadModule('/src/smartlayout.js');
  const {PackingArm}=await vite.ssrLoadModule('/src/logistics-robot.js');
  const root=await parse('../exports/warehouse_visual.glb'),col=await parse('../exports/warehouse_colliders.glb');
  setWorkshopLibrary(await parse('public/assets/workshop/workshop-kit-v3.glb'));
  expandWarehouseShell(root,col);setupWarehouseQuestLayout(root,col);layoutRepairBay(root,col);
  const flow=layoutSmartWarehouse(root,col);new PackingArm(root,9.5,7.6,.45);
  for(let i=0;i<16*60;i++)flow.update(1/60);
  root.getObjectByName('WH_ROOF').visible=false;
  // 외부 수송선도 현재 게임과 같은 GLB로 배치한다.
  const ship=await parse('public/assets/vehicles/cargo-airship-v1.glb');
  for(const x of [-8,8]){const s=ship.clone(true);s.position.set(x,2.7,31.5);s.getObjectByName('CARGO_RAMP').rotation.x=-.45;root.add(s);}
  const apron=new THREE.Mesh(new THREE.PlaneGeometry(44,16),new THREE.MeshStandardMaterial({color:0x304b54,roughness:.6}));apron.rotation.x=-Math.PI/2;apron.position.set(0,-.02,32);root.add(apron);
  const floor=root.getObjectByName('WH_FLOOR');floor.material=new THREE.MeshStandardMaterial({name:'Overview limestone',color:0xc6cecb,roughness:.45,metalness:.05});
  root.updateMatrixWorld(true);
  // 확인 장면은 텍스처 대신 재질 색을 보관한다. 실제 게임의 캔버스 한글 화면은 변경하지 않는다.
  root.traverse(o=>{
    if(!o.isMesh)return;
    if(/^SCREEN_|^HOLO_|^LABEL_|^SMART_PROCESS_PANEL/.test(o.name)||o.material?.map&&o.geometry.type==='PlaneGeometry')o.visible=false;
    const strip=m=>{const n=m.clone();for(const key of ['map','normalMap','bumpMap','roughnessMap','metalnessMap','alphaMap','emissiveMap'])n[key]=null;return n;};
    o.material=Array.isArray(o.material)?o.material.map(strip):strip(o.material);
  });
  const lights=[];root.traverse(o=>{if(o.isLight)lights.push(o);});for(const light of lights)light.removeFromParent();
  await mkdir('art/workshop',{recursive:true});
  const glb=await new GLTFExporter().parseAsync(root,{binary:true,onlyVisible:true});
  await writeFile('art/workshop/workshop-scene-v3.glb',Buffer.from(glb));
  console.log('게임 배치 장면 저장:',glb.byteLength,'bytes');
}finally{await vite.close();}
