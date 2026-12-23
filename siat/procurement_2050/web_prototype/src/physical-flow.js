import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { logisticsRobot } from './logistics-robot.js';
import { smartPalette } from './smartstyle.js';
import { mergeStatic } from './staticmerge.js';
import { EXPANDED_WORKSHOP, WORKSHOP_HOME_Z, WORKSHOP_STATION_Z, WORKSHOP_BELT_Z } from './workshop-plan.js';
import { DepotNavigation } from './depot-navigation.js';
import { workshopAsset } from './workshop-assets.js';

const ease = t => { t = THREE.MathUtils.clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const Y = new THREE.Vector3(0, 1, 0);

// 화물은 처음부터 끝까지 같은 메시 하나다. 보관·집기·운반·벨트·완료를 소유권으로 관리한다.
export class PhysicalFlow {
  constructor(group, grid, stations, colliders=null) {
    this.group = group; this.grid = grid; this.stations = stations; this.quest = null;
    this.parcels = []; this.delivered = [];
    this.pool = grid.sources.map((source, i) => {
      const mesh = parcelModel(i); mesh.position.copy(source.position); mesh.name = `AUTO_PARCEL_${i}`;
      group.add(mesh);
      return { mesh, source, owner: 'storage', item: null, local: source.position.clone(), id: i };
    });
    this.bots = stations.map((st, i) => {
      const mesh = logisticsRobot(); mesh.name = `PHYSICAL_CARRIER_${i}`;
      const home = new THREE.Vector3(st.x - 0.35, 0, WORKSHOP_HOME_Z);
      mesh.position.copy(home); mesh.rotation.y = 0; group.add(mesh);
      return { mesh, home, st, lane: i === 0 ? 4.8 : 9.6, state: 'idle', t: -i * 3, box: null, path: [], armTarget: st.arm.home.clone(),forkExtension:0 };
    });
    this.staged=[];
    if(EXPANDED_WORKSHOP&&colliders){
      const pallet=workshopAsset('PALLET');if(pallet){pallet.position.set(8,0,19.25);group.add(pallet);}
      const solid=new THREE.Mesh(new THREE.BoxGeometry(1.3,.22,1.05));solid.name='COL_AUTO_DISPATCH_STAGE';solid.position.set(-8,.11,19.25);solid.userData={kind:'static',collider:'box'};colliders.add(solid);
      const mesh=logisticsRobot();mesh.name='DISPATCH_CARRIER';const home=new THREE.Vector3(6.3,0,11.4);mesh.position.copy(home);group.add(mesh);
      this.bots.push({mesh,home,dispatch:true,state:'dispatchIdle',t:0,box:null,path:[],forkExtension:0,handY:.76});
    }
    this.navigation=EXPANDED_WORKSHOP&&colliders?new DepotNavigation(group,colliders):null;
  }
  connectQuest(quest) {
    this.quest = quest;
    this.group.updateWorldMatrix(true, true);
    for (const p of this.pool) {
      p.item = quest.addAutomationItem(p.mesh, `automation_${p.id}`, '자동화 운송 상자');
      p.item.onPickup = () => this.takeByPlayer(p);
    }
  }
  takeByPlayer(p) {
    // 플레이어 손으로 간 물체를 기계가 다시 움직이거나 복사하지 않는다.
    p.owner = 'player';
    this.parcels = this.parcels.filter(x => x !== p);
    this.delivered = this.delivered.filter(x => x !== p);
    this.staged=this.staged.filter(x=>x!==p);
    for (const upper of this.delivered) if (upper.station===p.station && upper.outputSlot===1 && p.outputSlot===0) {
      upper.outputSlot=0; upper.outputStart=upper.local.clone(); upper.outputT=0;
    }
    for (const bot of this.bots) if (bot.box === p) {
      bot.forkExtension=0;bot.handY=.76;
      bot.box = null; bot.path = this.route(bot, bot.home); bot.state = bot.dispatch?'dispatchReturn':'return'; bot.t = 0;
    }
  }
  put(p, local) {
    p.local.copy(local);
    // 등록 후에는 퀘스트가 월드에 붙인다. 그 전에는 자동화 그룹의 로컬 좌표다.
    if (p.mesh.parent === this.group) p.mesh.position.copy(local);
    else {
      this.group.updateWorldMatrix(true, false);
      const world = this.group.localToWorld(local.clone());
      p.mesh.position.copy(p.mesh.parent.worldToLocal(world));
    }
    p.mesh.rotation.y = p.mesh.parent === this.group ? (p.yaw ?? 0) : -(p.yaw ?? 0);
    p.mesh.updateMatrixWorld(true);
  }
  hand(bot) {
    // 운반 로봇의 양손 사이. 상자 중심이 손바닥 받침 위에 오게 한다.
    return new THREE.Vector3(0, bot.handY??0.76, 0.48+(bot.forkExtension??0)).applyAxisAngle(Y, bot.mesh.rotation.y).add(bot.mesh.position);
  }
  route(bot, target) {
    const p = bot.mesh.position;
    if(this.navigation){const path=this.navigation.route(p,target);bot.routeFailed=!path;return path??[];}
    return [new THREE.Vector3(bot.lane, 0, p.z), new THREE.Vector3(bot.lane, 0, -5), new THREE.Vector3(target.x, 0, -5), target.clone()];
  }
  move(bot, dt) {
    if(bot.routeFailed)return false;
    const before=bot.mesh.position.clone();
    let left = 1.15 * dt;
    while (bot.path.length && left > 0) {
      const target = bot.path[0], delta = target.clone().sub(bot.mesh.position), d = delta.length();
      if (d > 0.001) {
        const yaw = Math.atan2(delta.x, delta.z), diff = Math.atan2(Math.sin(yaw - bot.mesh.rotation.y), Math.cos(yaw - bot.mesh.rotation.y));
        bot.mesh.rotation.y += diff * Math.min(1, dt * 7);
      }
      if (d <= left) { bot.mesh.position.copy(target); bot.path.shift(); left -= d; }
      else { bot.mesh.position.addScaledVector(delta, left / d); left = 0; }
    }
    const distance=before.distanceTo(bot.mesh.position);
    for(const wheel of bot.mesh.wheels??[])wheel.rotation.x-=distance/.13;
    return !bot.path.length;
  }
  next(bot, state) { bot.state = state; bot.t = 0; }
  update(dt, threats = []) {
    dt = Math.min(dt, 0.05);
    for (const bot of this.bots) {
      // 손에 뺏긴 상자는 다른 상태에서도 다시 쓰지 않는다.
      if (bot.box?.item && bot.box.item.state !== 'free') this.takeByPlayer(bot.box);
      const wp = this.group.localToWorld(bot.mesh.position.clone());
      if (threats.some(p => Math.hypot(p.x - wp.x, p.z - wp.z) < 1.3) && ['toSource','toStation','return','dispatchToPick','dispatchToStage','dispatchReturn'].includes(bot.state)) continue;
      bot.t += dt;if(bot.dispatch)this.dispatchStep(bot,dt);else this.step(bot, dt);
      if(bot.mesh.fork){bot.mesh.fork.position.z=bot.forkExtension??0;bot.mesh.fork.position.y=(bot.handY??.76)-.76;}
    }
    for (const p of [...this.parcels]) {
      if (p.item && p.item.state !== 'free') { this.takeByPlayer(p); continue; }
      const end = p.station.x + 0.9;
      const next = p.local.clone(); next.x = Math.min(end, next.x + dt * 0.35);
      this.put(p, next);
      if (next.x >= end) {
        p.owner = 'output'; this.parcels.splice(this.parcels.indexOf(p), 1);
        p.outputStart = next.clone(); p.outputT = 0;
        p.outputSlot = this.delivered.some(x=>['output','dispatchReserved'].includes(x.owner) && x.station===p.station && x.outputSlot===0) ? 1 : 0;
        this.delivered.push(p);
      }
    }
    // 끝에 도착한 상자는 사라지는 대신 옆 받침으로 내려와 쌓인다.
    for (const p of this.delivered) {
      if (p.owner !== 'output') continue;
      if (p.item && p.item.state !== 'free') { this.takeByPlayer(p); continue; }
      p.outputT += dt;
      const slot = p.outputSlot;
      const target = new THREE.Vector3(p.station.x + 1.3, 0.41 + slot * 0.32, p.station.beltZ??WORKSHOP_BELT_Z);
      this.put(p, p.outputStart.clone().lerp(target, ease(p.outputT / 1.4)));
    }
  }
  step(bot, dt) {
    const p = bot.box, st = bot.st;
    if (bot.state === 'idle') {
      if (bot.t < 1.5) return;
      if(this.navigation&&this.bots.some(other=>other!==bot&&['toSource','lift','toStation'].includes(other.state)))return;
      // 받침이 가득 차면 생산을 멈춘다. 출고 상자를 가져가야 다음 상자를 처리한다.
      if (this.pool.filter(p => p.station===st && ['arm','belt','output','dispatchReserved'].includes(p.owner)).length >= 2) return;
      const candidates = this.pool.filter(p => p.owner === 'storage' && p.source.station === st.index);
      const next = candidates.find(p => !p.item || p.item.state === 'free');
      if (!next) return;
      bot.box = next; next.owner = 'reserved'; next.station = st;
      const approach=this.navigation?(next.source.side>0?-6.4+.80:-3.6-.80):next.source.position.z+next.source.side*.78;
      bot.path = this.route(bot, new THREE.Vector3(next.source.position.x, 0, approach));
      if(bot.routeFailed){next.owner='storage';bot.box=null;bot.t=0;return;}
      this.next(bot, 'toSource'); return;
    }
    if (bot.state === 'toSource') {
      if (this.move(bot, dt)) {
        bot.mesh.rotation.y = Math.atan2(p.source.position.x-bot.mesh.position.x,p.source.position.z-bot.mesh.position.z);
        bot.pickReach=Math.max(0,Math.hypot(p.local.x-bot.mesh.position.x,p.local.z-bot.mesh.position.z)-.48);
        bot.start = p.local.clone(); this.next(bot, 'lift');
      }
    } else if (bot.state === 'lift') {
      p.yaw = bot.mesh.rotation.y;
      if(bot.t<1){bot.forkExtension=bot.pickReach*ease(bot.t);}
      else{bot.forkExtension=bot.pickReach*(1-ease((bot.t-1)/2));this.put(p,this.hand(bot));}
      if (bot.t >= 3) { bot.forkExtension=0;p.owner = 'carrier'; bot.path = this.route(bot, bot.home); this.next(bot, 'toStation'); }
    } else if (bot.state === 'toStation') {
      const done = this.move(bot, dt); p.yaw = bot.mesh.rotation.y; this.put(p, this.hand(bot));
      if (done) { bot.start = p.local.clone(); this.next(bot, 'dock'); }
    } else if (bot.state === 'dock') {
      const diff=Math.atan2(Math.sin(-bot.mesh.rotation.y),Math.cos(-bot.mesh.rotation.y));bot.mesh.rotation.y+=diff*Math.min(1,dt*5);
      p.yaw=bot.mesh.rotation.y;
      // 화물은 포크 위에 그대로 둔 채 로봇팔이 화물의 윗면으로 다가온다.
      const pos = this.hand(bot);
      this.put(p,pos);
      st.arm.pose(st.arm.home.clone().lerp(pos.clone().add(new THREE.Vector3(0, 0.28, 0)), ease(bot.t / 1.6)));
      if (bot.t >= 1.6) { p.owner = 'arm'; bot.start = pos; this.next(bot, 'grip'); }
    } else if (bot.state === 'grip') {
      st.arm.setGrip(ease(bot.t / 0.7));
      if (bot.t >= 0.8) this.next(bot, 'transfer');
    } else if (bot.state === 'transfer') {
      const u = ease(bot.t / 3), end = new THREE.Vector3(st.x - 0.45, 0.78, st.beltZ??WORKSHOP_BELT_Z);
      const pos = bot.start.clone().lerp(end, u); pos.y += Math.sin(u * Math.PI) * 0.38;
      this.put(p, pos); st.arm.pose(pos.clone().add(new THREE.Vector3(0, 0.28, 0)));
      if (bot.t >= 3) this.next(bot, 'release');
    } else if (bot.state === 'release') {
      st.arm.setGrip(1 - ease(bot.t / 0.7));
      if (bot.t >= 0.8) {
        p.owner = 'belt'; p.station = st; this.parcels.push(p);
        bot.box = null; bot.start = st.arm.targetWorld.clone(); this.next(bot, 'retract');
      }
    } else if (bot.state === 'retract') {
      st.arm.pose(bot.start.clone().lerp(st.arm.home, ease(bot.t / 1.4)));
      if (bot.t >= 1.4) this.next(bot, 'idle');
    } else if (bot.state === 'return') {
      st.arm.setGrip(0); st.arm.pose(st.arm.home);
      if (this.move(bot, dt)) this.next(bot, 'idle');
    }
  }

  dispatchStep(bot,dt){
    const p=bot.box;
    if(bot.state==='dispatchIdle'){
      if(bot.t<1||this.staged.length>=18)return;
      const candidates=this.delivered.filter(x=>x.owner==='output'&&x.outputT>=1.6&&(!x.item||x.item.state==='free')&&!this.pool.some(other=>other.station===x.station&&['arm','belt'].includes(other.owner)));
      const pick=candidates.find(x=>!this.delivered.some(y=>y!==x&&y.station===x.station&&y.outputSlot>x.outputSlot));
      if(!pick)return;
      const path=this.route(bot,new THREE.Vector3(pick.local.x,0,9.7));if(bot.routeFailed){bot.t=0;return;}
      pick.owner='dispatchReserved';bot.box=pick;bot.path=path;this.next(bot,'dispatchToPick');
    }else if(bot.state==='dispatchToPick'){
      if(this.move(bot,dt)){
        bot.mesh.rotation.y=Math.atan2(p.local.x-bot.mesh.position.x,p.local.z-bot.mesh.position.z);
        bot.handY=p.local.y;bot.pickReach=Math.max(0,Math.hypot(p.local.x-bot.mesh.position.x,p.local.z-bot.mesh.position.z)-.48);
        this.next(bot,'dispatchPick');
      }
    }else if(bot.state==='dispatchPick'){
      if(bot.t<1)bot.forkExtension=bot.pickReach*ease(bot.t);
      else{
        const u=ease((bot.t-1)/2);bot.forkExtension=bot.pickReach*(1-u);bot.handY=THREE.MathUtils.lerp(p.outputStartY??(p.outputStartY=p.local.y),.76,u);
        this.put(p,this.hand(bot));p.yaw=bot.mesh.rotation.y;
      }
      if(bot.t>=3){
        p.owner='dispatchCarrier';this.delivered=this.delivered.filter(x=>x!==p);
        const used=new Set(this.staged.map(x=>x.stageSlot));const slot=Array.from({length:18},(_,i)=>i).find(i=>!used.has(i));
        p.stageSlot=slot;const level=Math.floor(slot/6),row=Math.floor(slot/3)%2,col=slot%3;
        bot.stageTarget=new THREE.Vector3(7.6+col*.4,.37+level*.32,19+row*.45);
        bot.path=this.route(bot,new THREE.Vector3(bot.stageTarget.x,0,17.9));
        this.next(bot,'dispatchToStage');
      }
    }else if(bot.state==='dispatchToStage'){
      const done=this.move(bot,dt);p.yaw=bot.mesh.rotation.y;this.put(p,this.hand(bot));
      if(done){bot.mesh.rotation.y=0;bot.placeReach=bot.stageTarget.z-bot.mesh.position.z-.48;this.next(bot,'dispatchPlace');}
    }else if(bot.state==='dispatchPlace'){
      const u=ease(bot.t/2);bot.forkExtension=bot.placeReach*u;bot.handY=THREE.MathUtils.lerp(.76,bot.stageTarget.y,u);
      p.yaw=bot.mesh.rotation.y;this.put(p,this.hand(bot));
      if(bot.t>=2.2){this.put(p,bot.stageTarget);p.owner='staged';this.staged.push(p);bot.box=null;this.next(bot,'dispatchRetract');}
    }else if(bot.state==='dispatchRetract'){
      bot.forkExtension=bot.placeReach*(1-ease(bot.t/1.5));
      if(bot.t>=1.5){bot.handY=.76;bot.path=this.route(bot,bot.home);this.next(bot,'dispatchReturn');}
    }else if(bot.state==='dispatchReturn'){
      if(this.move(bot,dt))this.next(bot,'dispatchIdle');
    }
  }
}

function parcelModel(i) {
  const P = smartPalette(), g = new THREE.Group();
  const body = new THREE.Mesh(new RoundedBoxGeometry(0.46, 0.32, 0.4, 2, 0.018), P.kraft); g.add(body);
  const tape = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.323, 0.404), P.bronze); g.add(tape);
  const label = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.1, 0.003), P.rack); label.position.set(0.08, 0.025, 0.203); g.add(label);
  for (let k = 0; k < 7; k++) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(k % 2 ? 0.007 : 0.012, 0.055, 0.004), P.graphite);
    bar.position.set(0.015 + k * 0.019, 0.025, 0.205); g.add(bar);
  }
  g.userData.automationParcel = i; g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  mergeStatic(g);
  return g;
}
