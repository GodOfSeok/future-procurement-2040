import * as THREE from 'three';

// 실제 충돌 상자를 반경만큼 넓힌 뒤 A*로 빈 통로를 찾는다. 경로가 없으면 이동하지 않는다.
export class DepotNavigation {
  constructor(group,colliders,radius=.73){
    this.radius=radius;this.step=.2;this.x0=3.8;this.z0=-13.6;this.nx=60;this.nz=183;
    group.updateWorldMatrix(true,false);colliders.updateMatrixWorld(true);
    const inv=group.matrixWorld.clone().invert();this.boxes=[];
    colliders.traverse(o=>{
      if(!o.isMesh||o.userData.kind!=='static')return;
      const b=new THREE.Box3().setFromObject(o).applyMatrix4(inv);
      if(b.max.y<=.08||b.min.y>=1.3)return;
      this.boxes.push({name:o.name,x0:b.min.x-radius,x1:b.max.x+radius,z0:b.min.z-radius,z1:b.max.z+radius});
    });
    this.free=new Uint8Array(this.nx*this.nz);
    for(let i=0;i<this.free.length;i++)this.free[i]=this.isFree(this.point(i))?1:0;
  }
  point(i){return new THREE.Vector3(this.x0+(i%this.nx)*this.step,0,this.z0+Math.floor(i/this.nx)*this.step);}
  isFree(p){return p.x>=3.8&&p.x<=15.6&&p.z>=-13.6&&p.z<=22.8&&!this.boxes.some(b=>p.x>b.x0&&p.x<b.x1&&p.z>b.z0&&p.z<b.z1);}
  clear(a,b){
    // 짧은 이동도 장애물을 건너뛰지 않도록 선분과 넓힌 사각형의 교차를 검사한다.
    for(const box of this.boxes){
      let lo=0,hi=1;
      for(const [v,d,min,max] of [[a.x,b.x-a.x,box.x0,box.x1],[a.z,b.z-a.z,box.z0,box.z1]]){
        if(Math.abs(d)<1e-9){if(v<=min||v>=max){lo=2;break;}}
        else{let t0=(min-v)/d,t1=(max-v)/d;if(t0>t1)[t0,t1]=[t1,t0];lo=Math.max(lo,t0);hi=Math.min(hi,t1);if(lo>hi)break;}
      }
      if(lo<=hi&&lo<=1&&hi>=0)return false;
    }
    return true;
  }
  nearest(p){
    let best=-1,dist=Infinity;
    const cx=Math.round((p.x-this.x0)/this.step),cz=Math.round((p.z-this.z0)/this.step);
    for(let dz=-6;dz<=6;dz++)for(let dx=-6;dx<=6;dx++){
      const x=cx+dx,z=cz+dz;if(x<0||z<0||x>=this.nx||z>=this.nz)continue;
      const i=z*this.nx+x;if(!this.free[i])continue;const q=this.point(i),d=q.distanceToSquared(p);
      if(d<dist&&this.clear(p,q)){best=i;dist=d;}
    }
    return best;
  }
  route(start,target){
    if(!this.isFree(start)||!this.isFree(target))return null;
    if(this.clear(start,target))return[target.clone()];
    const from=this.nearest(start),to=this.nearest(target);if(from<0||to<0)return null;
    const score=new Float64Array(this.free.length);score.fill(Infinity);score[from]=0;
    const previous=new Int32Array(this.free.length);previous.fill(-1);const closed=new Uint8Array(this.free.length),heap=[];
    const push=(id,cost)=>{let i=heap.length;heap.push({id,cost});while(i){const p=(i-1)>>1;if(heap[p].cost<=cost)break;[heap[p],heap[i]]=[heap[i],heap[p]];i=p;}};
    const pop=()=>{const first=heap[0],last=heap.pop();if(heap.length){heap[0]=last;let i=0;while(true){let c=i*2+1;if(c>=heap.length)break;if(c+1<heap.length&&heap[c+1].cost<heap[c].cost)c++;if(heap[i].cost<=heap[c].cost)break;[heap[i],heap[c]]=[heap[c],heap[i]];i=c;}}return first.id;};
    push(from,0);
    while(heap.length){
      const i=pop();if(closed[i])continue;if(i===to){
        const raw=[target.clone()];for(let k=to;k!==from;k=previous[k])raw.push(this.point(k));raw.push(this.point(from));raw.reverse();
        const path=[];let cursor=start,index=0;
        while(index<raw.length){let end=index;while(end+1<raw.length&&this.clear(cursor,raw[end+1]))end++;path.push(raw[end]);cursor=raw[end];index=end+1;}
        return path;
      }
      closed[i]=1;const x=i%this.nx,z=Math.floor(i/this.nx),a=this.point(i);
      for(const [dx,dz] of [[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[-1,1],[1,-1],[1,1]]){
        const nx=x+dx,nz=z+dz;if(nx<0||nz<0||nx>=this.nx||nz>=this.nz)continue;
        const n=nz*this.nx+nx;if(closed[n]||!this.free[n])continue;const b=this.point(n);if(!this.clear(a,b))continue;
        const value=score[i]+Math.hypot(dx,dz);if(value>=score[n])continue;
        score[n]=value;previous[n]=i;push(n,value+Math.hypot(nx-to%this.nx,nz-Math.floor(to/this.nx)));
      }
    }
    return null;
  }
}
