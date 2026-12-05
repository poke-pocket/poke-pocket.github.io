import * as THREE from 'three';
import type {Footprint} from './footprints';
import {addSlidingRoomDoor} from './publicRestroom';
import {addLift,liftSize} from './lift';
import { PlazaGeometry, B1 } from './geometry';

export type Stair = [number,number,number,number,string];
type Rect = [number,number,number,number];
const dark=0x355954,bronze=0x987348;

function guard(g:PlazaGeometry,x:number,z:number,X:number,Z:number,base:number,parent=g.plan) {
  const dx=X-x,dz=Z-z,len=Math.hypot(dx,dz),a=-Math.atan2(dz,dx);
  for(const y of [.43,1.04])g.part('栏杆横杆',(x+X)/2,base+y,(z+Z)/2,len,.07,.07,dark,a,false,parent);
  const n=Math.ceil(len/1.45);
  for(let i=0;i<=n;i++)g.part('栏杆立柱',x+dx*i/n,base,z+dz*i/n,.08,1.09,.08,dark,0,false,parent);
  g.block((x+X)/2,base,(z+Z)/2,len,1.1,.09,a);
}

function stair(g:PlazaGeometry,[x,z,angle,w]:Stair,staff:boolean,streetMat:THREE.Material) {
  const dir=angle===0?1:-1,px=(a:number)=>x+dir*a,pz=(a:number)=>z+dir*a;
  const span=(w-.20)/2;
  const flight=(l:number,y:number,r:number,u:number,v:number,mat:THREE.Material)=>{
    g.slab('楼梯踏面',px(l),y,pz(r),u,v,mat);
  };
  const stairMat=new THREE.MeshLambertMaterial({color:0xc9b89a});
  flight(w/2,-2,1.05,w,2.1,stairMat);
  // B1 already runs under the entire stair. The upper landing bridges the street opening.
  flight(w-span/2,0,6.45,span,2.1,streetMat);
  for(let i=0;i<11;i++){
    flight(span/2,B1+(i+1)/6,5.4-(i+.5)*.3,span,.301,stairMat);
    flight(w-span/2,-2+(i+1)/6,2.1+(i+.5)*.3,span,.301,stairMat);
    g.part('踏步防滑条',px(span/2),B1+(i+1)/6+.001,pz(5.4-i*.3-.035),span,.012,.04,bronze);
    g.part('踏步防滑条',px(w-span/2),-2+(i+1)/6+.001,pz(2.1+i*.3+.035),span,.012,.04,bronze);
  }
  for(const a of [0,w])g.line('楼梯侧墙',px(a),pz(0),px(a),pz(7.5),B1,4.01,.13,0x9aa99e,true);
  g.line('楼梯端墙',px(0),pz(0),px(w),pz(0),B1,4.01,.13,0x9aa99e,true);
  g.line('上段落地墙',px(w/2),pz(7.5),px(w),pz(7.5),B1,3.8,.13,0xaebbad,true);
  for(const a of [0,w])guard(g,px(a),pz(0),px(a),pz(7.5),0,g.deck);
  guard(g,px(0),pz(0),px(w),pz(0),0,g.deck);
  guard(g,px(0),pz(7.5),px(span+.09),pz(7.5),0,g.deck);
  guard(g,px(w/2),pz(5.4),px(w/2),pz(7.5),0);
  for(let i=0;i<11;i++)guard(g,px(w/2),pz(2.1+i*.3),px(w/2),pz(2.1+(i+1)*.3),-2+(i+1)/6);
  if(staff){
    const opening=w-span-.12;
    const {door,point}=addSlidingRoomDoor(g,'plaza-staff-stair','后勤楼梯门',px(w-opening/2),0,pz(7.5),opening,dir===1?-1:1,
      new THREE.MeshLambertMaterial({color:dark}),g.deck);
    door.mode='staff';door.inspectNote='后勤楼梯，请使用商场员工卡。';
    (g.root.userData.demoDoors??=[]).push(door);
    (g.root.userData.demoInteractables??=[]).push(point);
  }
  return [Math.min(x,px(w)),Math.min(z,pz(7.5)),Math.max(x,px(w)),Math.max(z,pz(7.5))] as Rect;
}

const lowerComb=53.48,firstTread=53.9,lastTread=66.5,upperComb=67.25;
const slopeStart=56.736,slopeEnd=63.664;
export const lowerEscalatorPit:Footprint=[lowerComb,43.62,slopeStart+.35,47.64];
export const escalatorHeight=(x:number)=>B1+4*THREE.MathUtils.clamp((x-slopeStart)/(slopeEnd-slopeStart),0,1);
// Raised metal strokes leave the stone visible inside the letters.
export function liftLetter(g:PlazaGeometry,letter:string,x:number,y:number,z:number,dir:number,parent=g.plan){
  const rows=letter==='A'?['01110','11011','11011','11111','11011','11011','11011']
    :letter==='B'?['11110','11011','11011','11110','11011','11011','11110']
    :letter==='C'?['01111','11000','11000','11000','11000','11000','01111']
    :['11110','11011','11011','11011','11011','11011','11110'];
  rows.forEach((row,j)=>{
    for(const run of row.matchAll(/1+/g)){
      const width=run[0].length;
      g.part('金属梯号 '+letter,x+dir*(run.index!+width/2-2.5)*.035,y+(6-j)*.035,z,width*.035,.035,.023,0x394941,0,false,parent);
    }
  });
}

export function addTransit(g:PlazaGeometry,stairs:Stair[]) {
  const topMat=new THREE.MeshLambertMaterial({color:0xb7c2b6});
  const holes:Rect[]=[[35,25,73,51],...stairs.map((s,i)=>stair(g,s,i===2,topMat))];
  // The moving cabin floor is the only walkable plane inside each shaft.
  const pitch=2*liftSize.halfWidth+.11,bankWidth=2*pitch+.03;
  const banks=[{left:47.09-bankWidth,z:15.45,dir:1},{left:50.91,z:60.55,dir:-1}];
  for(const {left,z} of banks)holes.push([left,z-liftSize.front,left+bankWidth,z+liftSize.front]);
  // Split the street slab at every void. No surface bridges a stairwell.
  const xs=[...new Set([0,100,...holes.flatMap(([x,,X])=>[x,X])])].sort((a,b)=>a-b);
  for(let i=1;i<xs.length;i++){
    const x=(xs[i-1]+xs[i])/2,intervals=holes.filter(([a,,b])=>x>a&&x<b).sort((a,b)=>a[1]-b[1]);
    let start=0;
    for(const [,z,,Z] of [...intervals,[0,76,0,76]]){
      if(z>start)g.streetTiles.push(g.slab('街道盖板',x,0,(z+start)/2,xs[i]-xs[i-1],z-start,topMat,g.deck,.19));
      start=Math.max(start,Z);
    }
  }
  for(const [x,z,X,Z] of [[35,25,73,25],[35,25,35,51],[73,25,73,51],[35,51,66.5,51],[70.5,51,73,51],[66.5,43.62,70.5,43.62],[70.5,43.62,70.5,51],[66.5,47.64,66.5,51]])
    guard(g,x,z,X,Z,0);
  g.slab('扶梯上平台与连桥',(upperComb+70.5)/2,0,47.31,70.5-upperComb,7.38,topMat);
  g.slab('连桥侧翼',(lastTread+upperComb)/2,0,(47.64+51)/2,upperComb-lastTread,51-47.64,topMat);
  const [pitX,pitZ,pitEnd,pitSide]=lowerEscalatorPit;
  g.part('梯级底槽',(pitX+pitEnd)/2,B1-.23,(pitZ+pitSide)/2,pitEnd-pitX,.12,pitSide-pitZ,0x415451);
  const combMat=new THREE.MeshLambertMaterial({color:0x879894});
  for(const [start,end,y] of [[lowerComb,firstTread,B1],[lastTread,upperComb,0]]){
    g.slab('扶梯梳齿平台',(start+end)/2,y,45.63,end-start,4.02,combMat);
    for(const z of [44.655,46.585])for(let i=-8;i<=8;i++)
      g.part('梳板防滑槽',(start+end)/2,y+.001,z+i*.10,(end-start)*.78,.003,.018,0x677771);
  }
  const tread=new THREE.MeshLambertMaterial({color:0x718c87}),step=.30;
  const nosing=new THREE.MeshLambertMaterial({color:0xd5b56b});
  const flights=[{z:44.655,dir:1},{z:46.585,dir:-1}];
  const belts=flights.map(({z,dir})=>{
    const steps=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),tread,43);steps.name=dir>0?'上行自动扶梯':'下行自动扶梯';
    const edges=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),nosing,43);
    edges.name='梯级防滑前缘';steps.frustumCulled=false;edges.frustumCulled=false;g.plan.add(steps,edges);
    const profile=[lowerComb,firstTread,slopeStart,slopeEnd,lastTread,upperComb];
    const vertices:number[]=[],indices:number[]=[];
    for(const x of profile)vertices.push(x,escalatorHeight(x),z-.96,x,escalatorHeight(x),z+.96);
    for(let i=0;i<profile.length-1;i++){const n=i*2;indices.push(n,n+1,n+2,n+1,n+3,n+2)}
    const surface=new THREE.BufferGeometry();
    surface.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));surface.setIndex(indices);surface.computeVertexNormals();
    const ramp=new THREE.Mesh(surface,tread);ramp.name='扶梯行走面';ramp.userData.travelDirection=dir;ramp.visible=false;g.plan.add(ramp);g.ground.push(ramp);
    return {steps,edges,z,dir};
  });
  for(const z of [43.68,45.62,47.58]){
    for(let i=0;i<42;i++){
      const x=53.9+(i+.5)*step,y=escalatorHeight(x);
      g.part('扶梯侧板',x,y-.30,z,step+.002,1.06,.12,0x89a6a2);
      g.part('扶梯扶手',x,y+.76,z,step+.002,.10,.14,dark);
      g.block(x,y-.28,z,step,1.16,.13);
    }
  }
  const lifts:ReturnType<typeof addLift>[]=[];
  for(const {left,z,dir} of banks){
    const north=dir===1,front=z+dir*liftSize.front,bankX=left+bankWidth/2;
    for(const base of [B1,0]){
      g.part('双梯通长门楣',bankX,base+2.39,front+dir*.025,bankWidth-.07,.30,.19,0xc7c3ad);
    }
    for(let i=0;i<2;i++){
      const letter=i?'B':'A',x=bankX+dir*(i-.5)*pitch,label=letter+' 梯';
      lifts.push(addLift(g,(north?'north':'south')+'-lift-'+i,label,x,z,dir,i===0?0:1));
      const halfShaft=pitch/2,back=z-dir*liftSize.front;
      g.line('地面电梯厅',x-halfShaft,back,x+halfShaft,back,0,2.8,.12,dark,true);
      for(const X of [x-halfShaft,x+halfShaft])g.line('电梯井侧墙',X,back,X,front,0,2.8,.12,0x90aa9e,true);
      for(const base of [B1,0]){
        const jamb=halfShaft-liftSize.halfDoor;
        for(const side of [-1,1])g.part('不锈钢门套',x+side*(halfShaft-jamb/2),base,front,jamb,2.49,.14,0x64837e);
        liftLetter(g,letter,x,base+2.42,front+dir*.13,dir);
        const top=base===B1?3.81:2.8;
        g.part('隔墙',x,base+2.66,front,base===B1?2*liftSize.halfDoor:pitch,top-2.66,.19,0xb7c9c0);
      }
      g.part('电梯雨棚',x,2.80,z,pitch,.16,2*(liftSize.front+.11),0x608780,0,false,g.deck);
    }
  }
  g.root.userData.demoLifts=lifts.map(l=>l.spec);
  let phase=0;
  const matrix=new THREE.Matrix4(),q=new THREE.Quaternion(),p=new THREE.Vector3(),size=new THREE.Vector3(step-.006,.21,1.78),edgeSize=new THREE.Vector3(.025,.012,1.73);
  function animate(dt:number){
    phase=(phase+dt*.85)%step;
    for(const {steps,edges,z,dir} of belts){
      const offset=(step+dir*phase)%step;
      for(let i=0;i<43;i++){
        const raw=firstTread+(i-1)*step+offset;
        const left=Math.max(firstTread,raw),right=Math.min(lastTread,raw+step);
        const span=Math.max(0,right-left-.003),top=escalatorHeight(raw+step/2)+.005;
        size.x=span;p.set((left+right)/2,top-size.y/2,z);steps.setMatrixAt(i,matrix.compose(p,q,size));
        const edgeLeft=Math.max(left,raw+.008),edgeRight=Math.min(right,raw+.033);
        edgeSize.x=Math.max(0,edgeRight-edgeLeft);p.set((edgeLeft+edgeRight)/2,top+.004,z);
        edges.setMatrixAt(i,matrix.compose(p,q,edgeSize));
      }
      steps.instanceMatrix.needsUpdate=true;edges.instanceMatrix.needsUpdate=true;
    }
  }
  animate(0);
  g.root.userData.carryPassenger=(p:THREE.Vector3,dt:number)=>{
    const s=g.root.scale.x*2,x=p.x/s+50,z=p.z/s+38;
    const lane=flights.find(f=>Math.abs(z-f.z)<.89);
    if(!lane||Math.abs(p.y/s-escalatorHeight(x))>.22)return;
    const release=lane.dir>0?upperComb:lowerComb;
    if(lane.dir>0?(x<firstTread-.05||x>=release):(x<=release||x>lastTread+.05))return;
    const next=lane.dir>0?Math.min(release,x+dt*.85):Math.max(release,x-dt*.85);
    p.x=(next-50)*s;p.y=escalatorHeight(next)*s+.02;
  };
  const update=(player:THREE.Vector3,dt:number)=>{animate(dt);for(const lift of lifts)lift.tick(player,dt)};
  return Object.assign(update,{dispose:()=>lifts.forEach(lift=>lift.dispose())});
}
