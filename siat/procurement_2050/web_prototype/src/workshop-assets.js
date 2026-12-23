import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EXPANDED_WORKSHOP } from './workshop-plan.js';
let library, promise;
export function setWorkshopLibrary(scene) { library=scene; }
export async function loadWorkshopLibrary() {
  if (!EXPANDED_WORKSHOP) return;
  promise ??= new GLTFLoader().loadAsync(`${import.meta.env.BASE_URL}assets/workshop/workshop-kit-v3.glb`)
    .then(({scene})=>{setWorkshopLibrary(scene);return scene;});
  return promise;
}
let displayMaterial;
function consoleMaterial() {
  if(displayMaterial)return displayMaterial;
  const c=document.createElement('canvas');c.width=512;c.height=256;const x=c.getContext('2d');
  x.fillStyle='#071d2a';x.fillRect(0,0,512,256);x.fillStyle='#52d9e4';x.fillRect(14,15,484,4);
  x.font='bold 25px sans-serif';x.fillText('PHYSICAL AI / CONTROL',20,53);
  for(let i=0;i<4;i++){
    x.fillStyle='#99b8c4';x.font='17px sans-serif';x.fillText(['SYSTEM ONLINE','RFID SCANNING','SAFETY ACTIVE','READY'][i],20,93+i*36);
    x.fillStyle=i===3?'#f0ba61':'#46d6c0';x.fillRect(245,78+i*36,100+i*33,12);
  }
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;
  return displayMaterial=new THREE.MeshBasicMaterial({map:t,toneMapped:false});
}
export function workshopAsset(name) {
  if(!EXPANDED_WORKSHOP||!library)return null;
  const source=library.getObjectByName(name);
  if(!source)throw new Error(`작업장 부품 누락: ${name}`);
  const model=source.clone(true);model.name=`BLENDER_${name}`;
  model.traverse(o=>{
    if(!o.isMesh)return;
    o.castShadow=o.receiveShadow=true;
    if(o.name.startsWith('SCREEN_'))o.material=consoleMaterial();
  });
  return model;
}
