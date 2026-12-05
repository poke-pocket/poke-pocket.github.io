import {mountRaisedLetters} from '../../../../src/world3d/signage/raisedLetters';
import p from './plan.json';
import { bench, color as c, group, solidSpans, type Section, type StationKit } from './kit';

type Axis='x'|'z';
// Repeated brick bays use real recessed window openings, divided lights and sill courses.
function facade(k: StationKit,owner: Section,axis: Axis,at: number,from: number,to: number,doors: number[][],opaque?:number[]) {
  const alongX=axis==='x';
  function part(center:number,base:number,w:number,h:number,d:number,tint:number,finish:'solid'|'brick'|'glass'='solid'){
    k.box(owner,alongX?center:at,base,alongX?at:center,alongX?w:d,h,alongX?d:w,tint,finish);
  }
  for(const [a,b] of solidSpans(from,to,doors)){
    const w=b-a,mid=(a+b)/2;
    k.block(owner,alongX?mid:at,0,alongX?at:mid,alongX?w:.55,6.6,alongX?.55:w,true).maxY=undefined;
    if(w<2.4 || (opaque && a>=opaque[0] && b<=opaque[1])) {part(mid,0,w,6.6,.67,c.brick,'brick');continue;}
    part(mid,0,w,1.43,.56,c.brick,'brick');
    part(mid,.18,w,.18,.70,c.darkBrick);
    part(mid,1.39,w,.19,.72,c.sandstone);
    part(mid,4.9,w,1.70,.59,c.brick,'brick');
    const count=Math.max(1,Math.round(w/5.35)),bay=w/count;
    for(let i=0;i<count;i++){
      const x=a+(i+.5)*bay;
      part(x,1.59,bay-.66,3.32,.09,c.glass,'glass');
      part(a+i*bay+.21,1.56,.44,3.38,.68,c.brick,'brick');
      part(x,1.58,.105,3.32,.20,c.iron);
      part(x,3.96,bay-.55,.12,.21,c.iron);
      part(x,4.88,bay-.48,.17,.71,c.sandstone);
    }
    part(b-.19,1.56,.38,3.38,.68,c.brick,'brick');
  }
  for(const [a,b] of doors){
    part((a+b)/2,4.72,b-a,1.88,.62,c.brick,'brick');
    part((a+b)/2,4.66,b-a,.21,.83,c.sandstone);
  }
  part((from+to)/2,6.43,to-from+.25,.2,.85,c.sandstone);
}

function canopyClock(k: StationKit,front: Section,roof: Section) {
  const cx=-4,z=21.31,cy=8.46;
  for(let i=0;i<8;i++){
    const w=17-2*i,y=6.82+i*.46;
    k.box(roof,cx,y,8.4,w,.50,25.3,c.teal);
    k.box(roof,cx,y+.43,8.4,w+.11,.11,25.42,c.seam);
    // Thick fascia stays visible at street level beneath the stepped metal seam.
    k.box(front,cx,y,21.11,w,.46,.31,c.teal);
  }
  for(const [x,tint,size] of [[0,c.iron,2.87],[.04,c.brass,2.59],[.08,c.cream,2.32]]){
    k.box(front,cx,cy-size/2,z+x,size,size,.18,tint);
    k.box(front,cx,cy-size/2-.16,z+x,size-.47,size+.32,.18,tint);
    k.box(front,cx,cy-size/2+.23,z+x,size+.29,size-.46,.18,tint);
  }
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6;
    k.box(front,cx+Math.sin(a)*1.00,cy+Math.cos(a)*1.00-.075,21.57,.11,.16,.085,c.iron,'solid',-a);
  }
  const hour=group(front,'钟楼时针'),minute=group(front,'钟楼分针');
  hour.position.set(cx,cy,21.65);minute.position.set(cx,cy,21.69);
  k.box(hour,0,-.09,0,.13,.78,.08,c.iron);
  k.box(minute,0,-.11,0,.10,1.05,.08,c.iron);
  k.root.userData.setClockTime=(clock:string)=>{
    const [h,m]=clock.split(':').map(Number);
    hour.rotation.z=-Math.PI*(h%12+m/60)/6;
    minute.rotation.z=-Math.PI*m/30;
  };
  k.box(front,cx,cy-.1,21.74,.23,.23,.10,c.brass);
  k.box(front,cx,5.29,20.46,9.45,1.40,.40,c.sandstone);
  k.box(front,cx,5.39,20.67,9.2,1.20,.18,c.iron);
  mountRaisedLetters(front,'汐港站  TIDEPORT',cx,5.99,20.76,8.8,.83,0,0xefe1bf);
  k.box(front,cx,4.39,22.08,16.10,.32,4.75,c.teal);
  k.box(front,cx,4.68,22.08,16.19,.09,4.82,c.teal);
  k.box(front,cx,4.59,24.48,16.16,.09,.065,c.brass);
  for(const x of [-11,3]){
    k.box(front,x,0,23.6,.54,.46,.54,c.sandstone);
    k.box(front,x,.46,23.6,.23,3.94,.23,c.iron);
    k.block(front,x,0,23.6,.54,4.4,.54,true);
  }
  k.box(front,cx,4.30,23.44,4.25,.09,.23,c.lamp,'lit');
  k.light(front,cx,4.03,23.44,34,21,true);
}

function overhead(k: StationKit,g: Section,label: string,x: number,z: number,w: number,top=4.05, reverse=false){
  const angle=reverse?Math.PI:0,face=reverse?-1:1;
  k.box(g,x,top,z,w,.80,.17,c.iron);
  k.box(g,x,top,z+face*.09,w,.055,.055,c.brass);
  for(const dx of [-w*.34,w*.34])k.box(g,x+dx,top+.8,z,.07,6.6-top-.8,.07,c.iron);
  k.sign(g,label,x,top+.41,z+face*.094,w-.08,.68,angle);
}

function screening(k: StationKit,g: Section) {
  const z=p.securityZ;
  for(const [a,b] of solidSpans(p.staffWallX,p.exitWallX,p.securityLanes)){
    const mid=(a+b)/2,w=b-a;
    if(w<3){ // conveyor in the island between the two walking lanes
      k.box(g,mid,0,z,w-.12,.72,3.76,c.iron);
      k.box(g,mid,.72,z,w,.24,4.15,c.rubber);
      k.box(g,mid,.96,z,w,1.66,1.78,c.sandstone);
      k.box(g,mid,1.06,z+.902,w-.36,1.16,.05,c.rubber);
      for(let i=0;i<5;i++)k.box(g,a+.29+i*.33,1.11,z+.94,.10,1.06,.05,c.slate);
      k.block(g,mid,0,z,w,2.62,4.15).maxY=undefined;
    }else{
      k.box(g,mid,0,z,w,.52,.34,c.teal);
      k.box(g,mid,.52,z,w,2.5,.16,c.glass,'glass');
      k.box(g,mid,3.02,z,w,.13,.25,c.iron);
      for(let x=a+.18;x<b;x+=3.5)k.box(g,x,.5,z,.14,2.56,.28,c.iron);
      k.block(g,mid,0,z,w,3.16,.34).maxY=undefined;
    }
  }
  for(const [a,b] of p.securityLanes){
    for(const x of [a+.15,b-.15]){
      k.box(g,x,0,z,.3,3.58,1.14,c.teal);
      k.box(g,x,2.95,z+.59,.16,.41,.06,0xacdeb4,'lit');
      k.block(g,x,0,z,.3,3.58,1.14);
    }
    k.box(g,(a+b)/2,3.58,z,b-a,.35,1.14,c.teal);
  }
  overhead(k,g,'安检  ↑',-7.5,z,4.7,4.1);
  // Ticket readers stand inside the jambs; the centre of the north opening stays clear.
  for(const x of [-7,-1]){
    k.box(g,x,0,-1.45,.68,1.54,2.45,c.teal);
    k.box(g,x,1.53,-1.45,.78,.18,2.49,c.sandstone);
    k.box(g,x,1.72,-.86,.46,.08,.56,0x97ce9c,'lit');
    k.block(g,x,0,-1.45,.78,1.81,2.49);
  }
  overhead(k,g,'检票  ↑  1 站台',-4,-2.59,5.75);
}

function furnishings(k: StationKit,g: Section,roof:Section) {
  // Counter opening faces the public from the staff spine, with clerks' worktops behind it.
  const x=p.staffWallX,[a,b]=p.ticketWindow;
  for (const [n,s] of [[-3,a],[b,20]]){
    k.box(g,x,0,(n+s)/2,.38,4.35,s-n,c.sandstone,'brick');
    k.block(g,x,0,(n+s)/2,.38,4.35,s-n,true);
  }
  k.box(g,x,0,(a+b)/2,1.37,1.48,b-a,c.teal);
  k.box(g,x,1.48,(a+b)/2,1.68,.18,b-a+.1,c.sandstone);
  k.block(g,x,0,(a+b)/2,1.68,1.66,b-a+.1);
  // The glass screen starts above the ticket slot and meets the upper bulkhead.
  k.box(g,x,2.09,(a+b)/2,.06,1.95,b-a,0xf5fff9,'clearGlass');
  k.box(g,x-.26,4.01,(a+b)/2,.3,.09,b-a-.28,c.iron);
  k.box(g,x-.29,3.96,(a+b)/2,.15,.06,b-a-.48,c.lamp,'lit');
  k.light(g,x-.68,3.76,(a+b)/2,7,6);
  k.block(g,x,2.09,(a+b)/2,.12,1.95,b-a);
  for(const z of [9.15,14.32]){
    k.box(g,x-.30,1.66,z,.13,.23,.22,c.iron);
    k.box(g,x-.30,1.86,z,.13,.65,.87,c.iron);
    k.box(g,x-.375,1.95,z,.03,.48,.68,c.mint);
    k.box(g,x,2.09,z,.18,1.95,.09,c.iron);
  }
  k.box(g,x,4.04,(a+b)/2,.47,.84,b-a,c.iron);
  k.box(g,x,4.88,8.5,.38,1.74,23,c.sandstone,'brick');
  for(const [n,s] of [[-3,a],[b,20]]) k.box(g,x,4.35,(n+s)/2,.38,.53,s-n,c.sandstone,'brick');
  k.sign(g,'售票  /  问询',x+.249,4.46,(a+b)/2,6.4,.74,Math.PI/2);
  for(const z of [-.6,2.1,4.8]){
    k.box(g,-30.83,0,z,1.53,2.62,2.51,c.teal);
    for(let i=0;i<3;i++){
      k.box(g,-30.04,.53+i*.67,z,.08,.07,1.99,c.seam);
      k.box(g,-30,.65+i*.67,z,.11,.11,.49,c.brass);
    }
    k.block(g,-30.83,0,z,1.62,2.63,2.51);
  }
  k.box(g,p.exitWallX,0,8.5,.37,1.22,23,c.brick,'brick');
  k.box(g,p.exitWallX,1.22,8.5,.15,2.18,23,c.glass,'glass');
  for(let z=-2.8;z<=20;z+=3.7)k.box(g,p.exitWallX,1.2,z,.32,2.27,.19,c.iron);
  k.box(g,p.exitWallX,3.4,8.5,.31,.15,23,c.iron);
  k.block(g,p.exitWallX,0,8.5,.37,3.55,23,true).maxY=undefined;
  for(const [i,[bx,bz]] of p.waitingBenches.entries())
    bench(k,g,'waiting-'+(i+1),'候车厅第 '+(i+1)+' 排',bx,0,bz,'north');
  bench(k,g,'exit','东厅长椅',26.9,0,13.6,'south');
  k.box(g,6.8,3.92,-2.59,9.05,2.0,.26,c.iron);
  k.sign(g,'海岸线    停靠列车',6.8,5.43,-2.45,8.85,.63,0,'#315555');
  k.sign(g,'C01  东湾    1 站台',6.8,4.69,-2.45,8.85,.76,0,'#463f30');
  for(const dx of [-3.4,3.4])k.box(g,6.8+dx,5.92,-2.59,.11,.69,.11,c.iron);
  overhead(k,g,'出站  ↑  南广场',20,12,6.7,4.02,true);
  for(const [x,z] of [[-14,15],[4,1.9],[20,6]]){
    k.box(roof,x,5.87,z,4.1,.14,.52,c.iron);
    k.box(roof,x,5.79,z,3.92,.08,.41,c.lamp,'lit');
    k.light(g,x,5.56,z,17,20);
  }
}

export function buildHall(k: StationKit) {
  const hall=group(k.root,'铁路站房'), roof=group(hall,'山墙屋盖');
  const sides={front:group(hall,'南入口立面'),back:group(hall,'北检票立面'),
    left:group(hall,'西立面'),right:group(hall,'东立面')};
  k.slab(hall,'站房地坪',p.hall,0,c.tile);
  facade(k,sides.front,'x',20,-32,32,p.southDoors);
  const northOpenings=[...p.northDoors,p.restroomWing.entry].sort(([a],[b])=>a-b);
  facade(k,sides.back,'x',-3,-32,32,northOpenings,[p.restroomWing.bounds[0],p.restroomWing.bounds[2]]);
  facade(k,sides.left,'z',-32,-3,20,[]);facade(k,sides.right,'z',32,-3,20,[]);
  k.box(roof,0,6.62,8.5,65.1,.22,24.15,c.iron);
  for(const [a,b] of [[-32.6,-12.5],[4.5,32.6]]){
    k.box(roof,(a+b)/2,6.84,8.5,b-a,.15,24.2,c.teal);
    for(let x=a+.7;x<b;x+=1.36)k.box(roof,x,6.99,8.5,.075,.075,24.2,c.seam);
  }
  canopyClock(k,sides.front,roof);
  for(const [x,w,label] of [[-28,5.5,'职工通道'],[20,5.7,'出站口  EXIT']] as const){
    k.box(sides.front,x,4.95,20.36,w,.92,.17,c.iron);
    k.sign(sides.front,label,x,5.41,20.46,w-.09,.83);
  }
  k.sign(sides.back,'出站  ↑',20,5.14,-3.36,5.6,.82,Math.PI);
  const interior=group(hall,'站内设备');
  furnishings(k,interior,roof);screening(k,interior);
  return {roof,sides};
}
