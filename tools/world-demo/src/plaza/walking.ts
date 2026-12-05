import type { TownCollider } from '../../../../src/world3d/townTypes';
import { B1 } from './geometry';

export type Place = [number,number];
export type Bounds = [number,number,number,number];
const cells=4, width=100*cells+1, height=76*cells+1;
const point=(id:number):Place=>[(id%width)/cells,Math.floor(id/width)/cells];

// A quarter-metre floor grid shared by all visitors. Rasterise the oriented furniture
// and wall footprints once, including clearance for a walking sprite.
export function pedestrianPaths(colliders:TownCollider[]){
  const blocked=new Uint8Array(width*height);
  function obstacle(x:number,z:number,hw:number,hd:number,a:number){
    const c=Math.cos(a),s=Math.sin(a),rx=Math.abs(c)*hw+Math.abs(s)*hd,rz=Math.abs(s)*hw+Math.abs(c)*hd;
    for(let j=Math.max(0,Math.ceil((z-rz)*cells));j<=Math.min(height-1,Math.floor((z+rz)*cells));j++)
      for(let i=Math.max(0,Math.ceil((x-rx)*cells));i<=Math.min(width-1,Math.floor((x+rx)*cells));i++){
        const dx=i/cells-x,dz=j/cells-z;
        if(Math.abs(dx*c-dz*s)<=hw&&Math.abs(dx*s+dz*c)<=hd)blocked[j*width+i]=1;
      }
  }
  for(const col of colliders){
    if(col.disabled||(col.minY??0)>2*B1+2.6||(col.maxY??0)<2*B1+.16||col.cx===undefined||col.cz===undefined)continue;
    obstacle(50+col.cx/2,38+col.cz/2,(col.halfW??0)/2+.24,(col.halfD??0)/2+.24,col.rotY??0);
  }
  obstacle(62.2,45.63,8.35,2.06,0);
  const parent=new Int32Array(blocked.length),queue=new Int32Array(blocked.length);
  return function path(start:Place,end:Place,[x0,z0,x1,z1]:Bounds):Place[]{
    const allowed=(x:number,z:number)=>x>=x0*cells&&x<=x1*cells&&z>=z0*cells&&z<=z1*cells&&!blocked[z*width+x];
    function nearest([x,z]:Place){
      const i=Math.round(x*cells),j=Math.round(z*cells);let best=-1,min=Infinity;
      for(let dj=-4;dj<=4;dj++)for(let di=-4;di<=4;di++){
        const dist=(i+di-x*cells)**2+(j+dj-z*cells)**2;
        if(dist<min&&allowed(i+di,j+dj)){best=(j+dj)*width+i+di;min=dist}
      }
      return best;
    }
    const first=nearest(start),last=nearest(end);
    if(first<0||last<0)throw Error('Unreachable plaza waypoint '+[start,end]);
    let read=0,write=1;queue[0]=first;parent.fill(-1);parent[first]=first;
    while(read<write&&parent[last]<0){
      const id=queue[read++],x=id%width,z=Math.floor(id/width);
      for(const [dx,dz] of directions){
        const X=x+dx,Z=z+dz,k=Z*width+X;
        if(!allowed(X,Z)||parent[k]>=0||(dx&&dz&&(!allowed(X,z)||!allowed(x,Z))))continue;
        queue[write++]=k;parent[k]=id;
      }
    }
    if(parent[last]<0)throw Error('Disconnected plaza route '+[start,end]);
    const corners:Place[]=[point(last)];
    let prev=0;
    for(let k=last;k!==first;k=parent[k]){
      const delta=k-parent[k];if(prev&&delta!==prev)corners.push(point(k));prev=delta;
    }
    if(last!==first)corners.push(point(first));return corners.reverse();
  };
}
const directions=[[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[1,-1],[-1,1],[1,1]];
