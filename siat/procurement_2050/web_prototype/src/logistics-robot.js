import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { smartPalette } from './smartstyle.js';
import { mergeStatic } from './staticmerge.js';
import { workshopAsset } from './workshop-assets.js';

// 운반용 피지컬 AI. 안내 캐릭터와 구분되는 바퀴·센서·집게를 갖춘다.
export function logisticsRobot() {
  const carrier=workshopAsset('CARRIER');
  if(carrier){
    carrier.wheels=[];
    carrier.fork=workshopAsset('CARRIER_FORK');carrier.add(carrier.fork);
    for(const x of [-.43,.43])for(const z of [-.31,.31]){
      const wheel=workshopAsset('CARRIER_WHEEL');wheel.position.set(x,.14,z);carrier.add(wheel);carrier.wheels.push(wheel);
    }
    return carrier;
  }
  const g = new THREE.Group(); g.name = 'LOGISTICS_AI_ROBOT';
  const P = smartPalette();
  const mesh = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
  mesh(new RoundedBoxGeometry(0.74, 0.22, 0.72, 3, 0.08), P.graphite, 0, 0.16, 0);
  mesh(new RoundedBoxGeometry(0.72, 0.07, 0.7, 3, 0.05), P.metal, 0, 0.28, 0);
  mesh(new THREE.SphereGeometry(1, 24, 16), P.rack, 0, 0.65, 0).scale.set(0.35, 0.46, 0.29);
  mesh(new THREE.SphereGeometry(1, 24, 12), P.graphite, 0, 0.86, 0.23).scale.set(0.28, 0.17, 0.085);
  for (const s of [-1, 1]) {
    mesh(new RoundedBoxGeometry(0.055, 0.09, 0.02, 2, 0.012), P.cyan, s * 0.095, 0.88, 0.313);
    for (const z of [-0.23, 0.23]) {
      const wheel = mesh(new THREE.CylinderGeometry(0.125, 0.125, 0.075, 24), P.graphite, s * 0.36, 0.14, z); wheel.rotation.z = Math.PI / 2;
      const hub = mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.082, 20), P.metal, s * 0.37, 0.14, z); hub.rotation.z = Math.PI / 2;
      const cap = mesh(new THREE.CylinderGeometry(0.033, 0.033, 0.086, 16), P.bronze, s * 0.38, 0.14, z); cap.rotation.z = Math.PI / 2;
    }
    const joint = mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.09, 20), P.graphite, s * 0.35, 0.7, 0.06); joint.rotation.z = Math.PI / 2;
    mesh(new RoundedBoxGeometry(0.09, 0.27, 0.12, 3, 0.03), P.rack, s * 0.36, 0.58, 0.15).rotation.x = -0.65;
    mesh(new THREE.SphereGeometry(0.062, 16, 12), P.graphite, s * 0.35, 0.52, 0.23);
    mesh(new RoundedBoxGeometry(0.08, 0.07, 0.32, 3, 0.022), P.metal, s * 0.3, 0.52, 0.34);
    for (const dx of [-0.035, 0.035]) mesh(new RoundedBoxGeometry(0.018, 0.09, 0.06, 2, 0.008), P.graphite, s * 0.29 + dx, 0.56, 0.48);
  }
  mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.045, 24), P.graphite, 0, 1.105, 0);
  mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.012, 24), P.cyan, 0, 1.13, 0);
  mesh(new RoundedBoxGeometry(0.14, 0.08, 0.015, 2, 0.01), P.metal, 0, 0.62, 0.29);
  for (let i = 0; i < 5; i++) mesh(new THREE.BoxGeometry(0.23, 0.014, 0.018), P.graphite, 0, 0.44 + i * 0.035, -0.272);
  mesh(new THREE.BoxGeometry(0.5, 0.025, 0.02), P.cyan, 0, 0.18, 0.366);
  mergeStatic(g);
  return g;
}

// 상자 위치에서 팔이 굽혀질 각도를 구해 관절과 집게를 함께 움직인다.
export class PackingArm {
  constructor(parent, x, z, height=.85) {
    const P = smartPalette(); this.root = new THREE.Group(); this.root.name = 'AI_PACKING_ARM';
    this.root.position.set(x, height, z); parent.add(this.root);
    const base=workshopAsset('ARM_BASE');
    if(base){
      this.root.add(base);this.shoulder=new THREE.Vector3(0,.35,0);
      this.links=[0,1].map(()=>{const p=workshopAsset('ARM_LINK');this.root.add(p);return p;});
      this.joints=[0,1,2].map(()=>{const p=workshopAsset('ARM_JOINT');this.root.add(p);return p;});
      this.cuffs=[];this.gripper=workshopAsset('ARM_WRIST');this.root.add(this.gripper);
      this.fingers=[-1,1].map(s=>{const p=workshopAsset('ARM_FINGER');p.position.x=s*.33;if(s<0)p.scale.x=-1;this.gripper.add(p);return p;});
      this.target=new THREE.Vector3();this.elbow=new THREE.Vector3();
      this.home=new THREE.Vector3(x-.25,height+.95,z+.2);this.targetWorld=this.home.clone();this.pose(this.home);return;
    }
    const add = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = true; this.root.add(m); return m; };
    const foot = add(new THREE.CylinderGeometry(0.22, 0.28, 0.2, 24), P.metal); foot.position.y = 0.1;
    const neck = add(new THREE.CylinderGeometry(0.105,0.125,0.22,20),P.graphite);neck.position.y=0.25;
    this.shoulder = new THREE.Vector3(0, 0.35, 0);
    this.links = [0, 1].map(() => {
      const link = new THREE.Group(); this.root.add(link);
      const shell = new THREE.Mesh(new RoundedBoxGeometry(0.16, 1, 0.19, 3, 0.055), P.rack); shell.castShadow = true; link.add(shell);
      const insert = new THREE.Mesh(new RoundedBoxGeometry(0.06, 0.68, 0.2, 2, 0.015), P.metal); link.add(insert);
      // 링크를 따라 배선 보호관을 배치한다.
      const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.8, 8), P.graphite); cable.position.x=0.12; link.add(cable);
      mergeStatic(link);
      return link;
    });
    this.joints = [0, 1, 2].map(() => {
      const joint = new THREE.Group(); this.root.add(joint);
      for (const s of [-1, 1]) {
        const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.125,0.125,0.09,24),P.graphite);hub.rotation.z=Math.PI/2;hub.position.x=s*0.07;joint.add(hub);
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.08,0.08,0.02,20),P.metal);cap.rotation.z=Math.PI/2;cap.position.x=s*0.125;joint.add(cap);
        for(let k=0;k<6;k++){const a=k*Math.PI/3;const bolt=new THREE.Mesh(new THREE.SphereGeometry(0.012,6,4),P.bronze);bolt.position.set(s*0.14,Math.cos(a)*0.059,Math.sin(a)*0.059);joint.add(bolt);}
      }
      mergeStatic(joint); return joint;
    });
    this.cuffs = [0, 1].map(() => add(new THREE.CylinderGeometry(0.112, 0.112, 0.08, 16), P.bronze));
    this.gripper = new THREE.Group(); this.root.add(this.gripper);
    const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.08,0.08,0.1,20),P.metal); wrist.position.y=0.03;this.gripper.add(wrist);
    const rail = new THREE.Mesh(new RoundedBoxGeometry(0.72,0.06,0.13,2,0.018),P.metal);this.gripper.add(rail);
    this.fingers = [];
    for (const s of [-1, 1]) {
      const finger = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.18, 0.13), P.graphite);
      finger.position.set(s * 0.33, -0.09, 0); this.gripper.add(finger); this.fingers.push(finger);
    }
    this.target = new THREE.Vector3(); this.elbow = new THREE.Vector3();
    this.home = new THREE.Vector3(x - 0.25, 1.8, z + 0.2); this.targetWorld=this.home.clone();
    this.pose(this.home);
  }
  setGrip(closed) { this.fingers.forEach((f,i)=>{f.position.x=(i===0?-1:1)*THREE.MathUtils.lerp(0.33,0.247,THREE.MathUtils.clamp(closed,0,1));}); }
  pose(worldTarget) {
    this.targetWorld.copy(worldTarget);
    const target = this.target.copy(worldTarget).sub(this.root.position);
    const v = target.clone().sub(this.shoulder), d = THREE.MathUtils.clamp(v.length(), 0.12, 1.54);
    v.normalize();
    const up = new THREE.Vector3(0, 1, 0).addScaledVector(v, -v.y).normalize();
    const along = (0.8 ** 2 - 0.75 ** 2 + d * d) / (2 * d);
    this.elbow.copy(this.shoulder).addScaledVector(v, along).addScaledVector(up, Math.sqrt(Math.max(0, 0.8 ** 2 - along ** 2)));
    const end = this.shoulder.clone().addScaledVector(v, d);
    const pts = [this.shoulder, this.elbow, end];
    for (let i = 0; i < 3; i++) this.joints[i].position.copy(pts[i]);
    for (let i = 0; i < 2; i++) {
      const dir = pts[i + 1].clone().sub(pts[i]);
      this.links[i].position.copy(pts[i]).lerp(pts[i + 1], 0.5);
      this.links[i].scale.y = dir.length();
      this.links[i].quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
      if(this.cuffs[i]){this.cuffs[i].position.copy(pts[i]); this.cuffs[i].quaternion.copy(this.links[i].quaternion);}
    }
    this.gripper.position.copy(end);
  }
}
