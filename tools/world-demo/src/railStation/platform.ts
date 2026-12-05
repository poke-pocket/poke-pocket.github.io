import {mountRaisedLetters} from '../../../../src/world3d/signage/raisedLetters';
import * as THREE from 'three';
import p from './plan.json';
import { bench, color as c, group, solidSpans, type Section, type StationKit } from './kit';

export function railing(k: StationKit,g: Section,x: number,z: number,X: number,Z: number,y: number,h=1.65) {
  const w=Math.abs(X-x), d=Math.abs(Z-z), spans=Math.max(1,Math.ceil((w+d)/3));
  for (let i=0;i<=spans;i++) k.box(g,x+(X-x)*i/spans,y,z+(Z-z)*i/spans,.14,h,.14,c.iron);
  for (const ht of [.52,h-.14]) k.box(g,(x+X)/2,y+ht,(z+Z)/2,w+.14,.12,d+.14,c.teal);
  return k.block(g,(x+X)/2,y,(z+Z)/2,w+.14,h,d+.14);
}

function access(k: StationKit,g: Section) {
  const h=p.platformY;
  for (const area of [p.staffApron,p.lowerApron,p.bottomLanding])
    k.slab(g,'站后下平台',area,0,c.tile);
  k.slab(g,'坡道上平台',p.topLanding,h,c.sandstone,h);
  for (const [a,n,b,s] of p.stairs) {
    const depth=(s-n)/p.risers, rise=h/p.risers;
    for (let i=0;i<p.risers;i++) {
      const south=s-i*depth,top=(i+1)*rise;
      k.slab(g,'楼梯踏面 · 花岗石',[a,south-depth,b,south],top,c.tile,top);
      k.box(g,(a+b)/2,top+.002,south-.075,b-a,.015,.13,c.brass);
    }
    // Handrail steps follow the risers. Posts stay at the edges of the clear lane.
    for (const x of [a,b]) {
      for (let i=0;i<p.risers;i++){
        const top=(i+1)*rise,z=s-(i+.5)*depth;
        k.box(g,x,top+1.32,z,.16,.15,depth+.02,c.teal);
        if(i%2===0) k.box(g,x,top,z,.13,1.32,.13,c.iron);
      }
      k.block(g,x,0,(s+n)/2,.16,h+1.48,s-n);
    }
  }
  const [a,n,b,s]=p.ramp, w=b-a;
  const ramp=group(g,'东侧无障碍坡道');
  // The shared map reader consumes paired X stations for a continuous slope.
  // With no travelDirection this walk surface is bidirectional.
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute([a,h,n,a,h,s,b,0,n,b,0,s],3));
  geo.setIndex([0,1,2,1,3,2]);geo.computeVertexNormals();
  const surface=new THREE.Mesh(geo,new THREE.MeshLambertMaterial({color:c.tile}));
  surface.name='扶梯行走面';surface.receiveShadow=true;ramp.add(surface);k.ground.push(surface);
  const angle=-Math.atan2(h,w),length=Math.hypot(w,h);
  for(const z of [n,s]){
    k.box(ramp,(a+b)/2,h/2-.19,z,length,.21,.2,c.sandstone,'solid',angle);
    k.box(ramp,(a+b)/2,h/2+1.32,z,length,.14,.16,c.teal,'solid',angle);
    k.box(ramp,(a+b)/2,h/2+.67,z,length,.09,.10,c.iron,'solid',angle);
    for(let i=0;i<=8;i++)k.box(ramp,a+w*i/8,h*(1-i/8),z,.13,1.42,.13,c.iron);
    k.block(ramp,(a+b)/2,0,z,w,h+1.47,.16);
  }
  railing(k,g,p.topLanding[0],s,p.topLanding[0],p.topLanding[3],h);
  railing(k,g,p.topLanding[0],p.topLanding[3],a,p.topLanding[3],h);
  railing(k,g,p.bottomLanding[2],n,p.bottomLanding[2],p.hall[1],0);
}

// A sign on the existing landing rail can serve opposite directions without standing in a turning space.
function rampDirections(k:StationKit,g:Section) {
  const signs=group(g,'旅客坡道分向指引');
  const [left,,right,edgeZ]=p.topLanding, center=(left+right)/2;
  const width=right-left-.45, base=p.platformY+.28;
  k.box(signs,center,base,edgeZ,width,1.24,.24,c.iron);
  k.sign(signs,'主梯  ↑',center,base+.94,edgeZ+.126,width-.14,.45);
  k.sign(signs,'无台阶坡道  →',center,base+.38,edgeZ+.126,width-.14,.56);
  k.sign(signs,'沿坡道',center,base+.94,edgeZ-.126,width-.14,.45,Math.PI);
  k.sign(signs,'出站厅  ←',center,base+.38,edgeZ-.126,width-.14,.56,Math.PI);

  function sidePlate(x:number,z:number,y:number,label:string,facing:1|-1) {
    const w=3.7;
    for(const dz of [-1.03,1.03])k.box(signs,x,y-1.05,z+dz,.10,1.37,.10,c.iron);
    k.box(signs,x,y,z,.19,.85,w,c.iron);
    k.sign(signs,label,x+facing*.101,y+.425,z,w-.12,.66,facing*Math.PI/2);
  }
  // At the common east rail, each row faces the passenger arriving along that row.
  const bottom=p.bottomLanding;
  sidePlate(bottom[2],(bottom[3]+p.hall[1])/2-.5,1.24,'坡道入口  ←',-1);
  sidePlate(bottom[2],(p.ramp[1]+p.ramp[3])/2,1.24,'东厅出口  →',-1);
  sidePlate(left,(p.ramp[1]+p.ramp[3])/2,p.platformY+.60,'1 站台  →',1);
}

function railsAndSignal(k: StationKit,g: Section) {
  k.box(g,0,-.36,-26.27,88,.34,8.0,c.track);
  for(let x=-43;x<=43;x+=1.14){
    k.box(g,x,.005,-26.25,.47,.16,3.95,c.darkBrick);
    for (const z of [-24.85,-27.65]) k.box(g,x,.165,z,.52,.11,.47,c.rubber);
  }
  for(const z of [-24.85,-27.65]){
    k.box(g,0,.17,z,88,.21,.16,c.slate);
    k.box(g,0,.38,z,88,.075,.25,0xa9b0a8);
  }
  // Square cantilevers carry the contact wire along the centre of the track.
  for(const x of [-40.6,0,40.6]){
    k.box(g,x,0,-31.4,.63,.40,.68,c.slate);
    k.box(g,x,.40,-31.4,.24,7.85,.28,c.iron);
    k.box(g,x,8.13,-28.68,.22,.19,5.68,c.iron);
    k.box(g,x,7.66,-26.24,.12,.48,.13,c.slate);
    for(let i=0;i<3;i++)k.box(g,x,7.73+i*.13,-26.24,.26,.07,.25,c.cream);
  }
  k.box(g,0,7.64,-26.24,88,.055,.055,c.darkBrick);
  for(const x of [-39.7,39.7]){
    k.box(g,x,0,-30.5,.85,.38,.88,c.slate);
    k.box(g,x,.38,-30.5,.24,4.7,.24,c.iron);
    k.box(g,x,3.75,-30.5,1.03,1.75,.69,c.rubber);
    for(const [i,tint] of [0xd98250,0x71bc87].entries()){
      k.box(g,x,4.12+i*.67,-30.13,.43,.37,.085,tint,'lit');
      k.box(g,x,4.5+i*.67,-30,.68,.10,.54,c.iron);
    }
  }
  railing(k,g,-44,-33.6,44,-33.6,0,2.4).maxY=undefined;
  for(const x of [-43.8,43.8]){
    railing(k,g,x,-33.6,x,-3,0,2.4).maxY=undefined;
    railing(k,g,Math.min(x,Math.sign(x)*32),-3,Math.max(x,Math.sign(x)*32),-3,0,2.4).maxY=undefined;
  }
}

export function buildPlatform(k: StationKit) {
  const g=group(k.root,'1 号站台与线路'), h=p.platformY;
  railsAndSignal(k,g);
  access(k,g);
  rampDirections(k,g);
  k.slab(g,'1号站台地板',p.platform,h,0xcdbda3,h+.06);
  for(const x of [-38,38])railing(k,g,x,-23,x,-14,h).maxY=undefined;
  for(const [l,r] of solidSpans(-38,38,[[p.stairs[0][0],p.stairs[0][2]],[p.stairs[1][0],p.topLanding[2]]]))
    railing(k,g,l,-14,r,-14,h);
  const gaps=p.carDoors.map(x=>[x-p.carDoorWidth/2,x+p.carDoorWidth/2]);
  for(const [l,r] of solidSpans(-38,38,gaps))
    railing(k,g,l,-22.92,r,-22.92,h,1.34).maxY=undefined;
  for(let x=-37.5;x<38;x+=1) {
    k.box(g,x,h+.008,-22.4,.95,.022,.48,c.safety);
    for(let j=0;j<3;j++)k.box(g,x-.27+j*.27,h+.03,-22.4,.13,.025,.17,c.brass);
  }
  for (const [i,[x,z]] of p.platformBenches.entries())
    bench(k,g,'platform-'+(i+1),'1 号站台'+(i===0?'西':'东')+'侧长椅',x,h,z,'north');
  const roof=group(k.root,'站台钢棚');
  for(const x of [-33,-16,5.4,19,33]){
    k.box(g,x,h,-15.15,.65,.30,.64,c.sandstone);
    k.box(g,x,h+.3,-15.15,.28,3.95,.34,c.iron);
    k.block(g,x,h,-15.15,.65,4.3,.64,true);
    for (let i=0;i<4;i++)
      k.box(roof,x,h+3.25+i*.24,-16.0-i*.56,.28,.31,2+i*.85,c.teal);
    k.box(roof,x,h+4.2,-17.7,.39,.38,7.3,c.iron);
    k.box(roof,x,h+4.12,-18.95,2.55,.13,.28,c.lamp,'lit');
  }
  for(let i=0;i<3;i++)k.box(roof,0,h+4.55+i*.11,-15.25-i*2.2,71,.22,2.26,c.teal);
  const signs=group(g,'站台吊牌');
  for(const x of [-24,24]){
    k.box(signs,x,h+3.3,-19.8,5.5,.93,.18,c.iron);
    for(const dx of [-1.65,1.65]) k.box(signs,x+dx,h+4.2,-19.8,.08,.72,.08,c.iron);
    mountRaisedLetters(signs,'1  汐港  TIDEPORT',x,h+3.76,-19.71,5.1,.62,0,0xefe1bf);
    mountRaisedLetters(signs,'1  汐港  TIDEPORT',x,h+3.76,-19.89,5.1,.62,Math.PI,0xefe1bf);
  }
  for(const x of p.carDoors){
    k.box(roof,x,h+4.54,-20.2,3.08,.15,.43,c.iron);
    k.box(roof,x,h+4.46,-20.2,2.87,.08,.34,c.lamp,'lit');
    k.light(g,x,h+4.27,-20.2,34,23,true);
  }
  // The platform face marks the first turn into the upper landing.
  k.box(signs,.2,h+3.32,-14.7,6.0,.90,.19,c.iron);
  for(const x of [-1.8,2.2])k.box(signs,x,h+4.22,-14.7,.08,.36,.08,c.iron);
  k.sign(signs,'出站坡道 ↑',.2,h+3.77,-14.81,5.86,.79,Math.PI);
  k.sign(signs,'1 站台  ↑',.2,h+3.77,-14.59,5.86,.79);
  return roof;
}
