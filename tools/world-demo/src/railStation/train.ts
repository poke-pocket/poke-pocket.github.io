import { color as c, group, solidSpans, type StationKit, type Section } from './kit';
import p from './plan.json';
import {registerDemoSeat} from '../demoSeats';

// The two passenger saloons share an enclosed step-free passage above the coupler.
function gangway(k: StationKit, train: Section, deck: number) {
  const left = p.cars[0][2], right = p.cars[1][0];
  const centerX = (left + right) / 2, length = right - left;
  const centerZ = (p.cars[0][1] + p.cars[0][3]) / 2;
  const north = centerZ - p.gangwayWidth / 2, south = centerZ + p.gangwayWidth / 2;
  const body = group(train, '贯通风挡'), roof = group(body, '风挡顶棚');
  const front = group(body, '站台侧折棚'), back = group(body, '背轨侧折棚');
  const area = [left, north, right, south];
  k.slab(body, '车端贯通渡板', area, deck, c.slate, .17);
  for (const [wall, z, outward] of [[front, south, 1], [back, north, -1]] as const) {
    k.box(wall, centerX, deck, z + outward * .09, length, 3.15, .18, c.rubber);
    for (let i = 0; i < 4; i++) {
      const x = left + length * (i + .5) / 4;
      k.box(wall, x, deck, z + outward * .18, .10, 3.22, .12, c.slate);
    }
    k.block(wall, centerX, deck - .14, z + outward * .09, length, 3.29, .18, true).maxY = undefined;
  }
  for (let i = 0; i < 4; i++) {
    const x = left + length * (i + .5) / 4;
    k.box(roof, x, deck + 3.15, centerZ, .10, .16, p.gangwayWidth + .46, c.slate);
  }
  k.box(roof, centerX, deck + 3.14, centerZ, length, .15, p.gangwayWidth + .2, c.rubber);
  return {bounds: area, roof, front, back};
}

export function buildTrain(k: StationKit) {
  const train=group(k.root,'海岸线两节编组'), deck=p.platformY;
  k.box(train,0,1.12,-26.2,1.25,.38,1.0,c.iron);
  const sections = p.cars.map(([l,n,r,s],index)=>{
    const mid=(l+r)/2, z=(n+s)/2, door=p.carDoors[index], dw=p.carDoorWidth;
    const cab=index===0?l:r, end=index===0?r:l, dir=index===0?-1:1;
    const car=group(train,index===0?'西车厢':'东车厢'),roof=group(car,'车顶'),near=group(car,'站台侧车身');
    const far=group(car,'背轨侧车身'),cabBody=group(car,'驾驶室');
    k.slab(car,'客车地板',[l,n,r,s],deck,c.timber,.35);
    k.slab(car,'门槛搭板',[door-dw/2,s,door+dw/2,-22.94],deck,c.brass,.12);
    k.box(car,mid,.94,z,r-l-.5,.53,3.4,c.rubber);
    for (const x of [l+5.0,r-5.0]){
      k.box(car,x,.62,z,4.7,.56,3.65,c.rubber);
      for(const dx of [-1.32,1.32])for(const dz of [-1.5,1.5]){
        k.box(car,x+dx,.39,z+dz,1.27,.8,.43,c.iron);
        k.box(car,x+dx,.55,z+dz+Math.sign(dz)*.17,1.52,.47,.3,c.slate);
      }
    }
    for(const [side,faceZ] of [[near,s],[far,n]] as [Section,number][]){
      const face=faceZ===s?1:-1;
      const holes=[[door-dw/2,door+dw/2]];
      for(const [a,b] of solidSpans(l,r,holes)){
        const x=(a+b)/2,w=b-a;
        k.box(side,x,deck-.16,faceZ,w,1.34,.19,c.teal);
        k.box(side,x,deck+.71,faceZ+face*.10,w,.16,.06,c.brass);
        k.box(side,x,deck+1.18,faceZ,w,.19,.19,c.cream);
        k.box(side,x,deck+2.78,faceZ,w,.47,.19,c.cream);
        const bays=Math.max(1,Math.round(w/3.35)), span=w/bays;
        for(let i=0;i<bays;i++){
          const cx=a+(i+.5)*span;
          k.box(side,cx,deck+1.37,faceZ,span-.37,1.41,.075,c.glass,'glass');
          k.box(side,cx,deck+2.37,faceZ+face*.055,span-.35,.075,.1,c.iron);
          k.box(side,a+i*span+.09,deck+1.35,faceZ,.35,1.45,.2,c.cream);
        }
        k.box(side,b-.09,deck+1.35,faceZ,.18,1.45,.2,c.cream);
        k.block(side,x,deck-.15,faceZ,w,3.45,.22,true).maxY=undefined;
      }
    }
    k.box(near,door+4.1,deck+2.79,s+.14,3.8,.41,.075,c.iron);
    k.sign(near,'C01   东湾',door+4.1,deck+3.0,s+.19,3.65,.36);
    const coachNumberX=door-dw/2-1.25;
    k.box(near,coachNumberX,deck+2.55,s+.12,2.38,.55,.11,c.iron);
    k.sign(near,index===0?'01 车厢':'02 车厢',coachNumberX,deck+2.83,s+.18,2.3,.47);
    k.box(far,coachNumberX,deck+2.58,n+.13,3.22,.54,.12,c.iron);
    k.sign(far,index===0?'01  车厢':'02  车厢',coachNumberX,deck+2.85,n+.2,3.10,.45);
    // Two outward-facing stepped driving cabs; the coupled ends stay squared.
    k.box(cabBody,cab-dir*.78,deck,z,1.56,1.22,s-n+.14,c.teal);
    k.box(cabBody,cab-dir*.95,deck+1.22,z,1.89,1.6,s-n-.25,c.cream);
    k.box(cabBody,cab-dir*.14,deck+1.52,z,.23,1.2,s-n-1.1,0x486e71);
    k.box(cabBody,cab-dir*.12,deck+1.51,z,.26,1.23,.19,c.cream);
    k.box(cabBody,cab+dir*.1,deck+.52,z,.42,.24,2.0,c.brass);
    for(const dz of [-1.9,1.9])k.box(cabBody,cab+dir*.025,deck+.81,z+dz,.20,.37,.49,c.lamp,'lit');
    k.box(cabBody,cab-dir*1.92,deck+.34,z,.33,2.86,s-n-.24,c.iron);
    k.block(cabBody,cab-dir*1.03,deck,z,2.34,3.22,s-n,true).maxY=undefined;
    for (const [a,b] of solidSpans(n,s,[[z-p.gangwayWidth/2,z+p.gangwayWidth/2]])) {
      const wall = b <= z ? far : near;
      k.box(wall,end,deck,(a+b)/2,.23,3.15,b-a,c.cream);
      k.block(wall,end,deck,(a+b)/2,.23,3.15,b-a,true).maxY=undefined;
    }
    k.box(roof,end,deck+3.05,z,.23,.20,p.gangwayWidth,c.cream);
    k.box(roof,mid,deck+3.25,z,r-l+.16,.23,s-n+.18,c.iron);
    k.box(roof,mid,deck+3.48,z,r-l-.4,.28,s-n-.18,0x89978a);
    k.box(roof,mid,deck+3.76,z,r-l-1.7,.22,s-n-.9,0xa9b4a3);
    for(const x of [l+8,r-8]) {
      k.box(roof,x,deck+3.98,z,3.5,.34,2.35,c.slate);
      for(let j=0;j<7;j++) k.box(roof,x-1.26+j*.42,deck+4.32,z,.16,.09,1.93,c.iron);
    }
    // A low diamond pantograph identifies the electric motor car from across the yard.
    if(index===1){
      const px=mid+1.0,py=deck+4.04;
      for(const dz of [-.67,.67]){
        k.box(roof,px,py,z+dz,2.42,.24,.24,c.rubber);
        for(const dx of [-1,1]){
          k.box(roof,px+dx*.64,py+.25,z+dz,1.54,.11,.11,c.iron,'solid',dx*.52);
          k.box(roof,px+dx*.64,py+1.0,z+dz,1.54,.11,.11,c.iron,'solid',-dx*.52);
        }
      }
      k.box(roof,px,py+1.40,z,.28,.12,2.36,c.slate);
    }
    // Side-facing upholstered seats leave an open aisle between both windows.
    for(let bay=0;3.8+bay*3.25<r-l-2.2;bay++){
      const x=cab-dir*(3.8+bay*3.25);
      if(Math.abs(x-door)<dw/2+1.12)continue;
      for(const side of [-1,1]){
        // Folded priority seats beside the gangway keep both vestibules connected.
        if ((x-door)*dir < 0) {
          const wall = side===1?s:n, seatZ = wall-side*.30;
          k.solidBox(car,x,deck+.42,seatZ,2.22,1.05,.25,c.teal);
          k.solidBox(car,x,deck+.38,seatZ-side*.14,2.24,.16,.18,c.brass);
          continue;
        }
        const seatZ=side===1?s-1.0:n+1.0;
        k.solidBox(car,x,deck,seatZ,1.75,.60,.67,c.iron);
        k.solidBox(car,x,deck+.6,seatZ,2.23,.25,1.14,c.timber);
        k.solidBox(car,x,deck+.83,seatZ+side*.47,2.2,.66,.19,c.teal);
        const row=side>0?'站台侧':'北侧';
        registerDemoSeat(k.root,{id:'rail-coach-'+(index+1)+'-seat-'+(bay+1)+(side>0?'-south':'-north'),
          label:'0'+(index+1)+' 车厢'+row+' '+(bay+1)+' 号座',x,y:deck+.85,z:seatZ,
          facing:side>0?Math.PI:0,approachX:x,approachZ:seatZ-side*1.65});
      }
    }
    // The vestibule and the seating bay each have a light that illuminates the floor below.
    for (const x of [door,(door+cab)/2]) {
      k.box(roof,x,deck+3.12,z,3.7,.13,.44,c.cream);
      k.box(roof,x,deck+3.07,z,3.46,.06,.32,c.lamp,'lit');
      k.light(car,x,deck+2.94,z,15,19);
    }
    return {bounds:[l,n,r,s],roof,front:near,back:far};
  });
  sections.push(gangway(k,train,deck));
  return sections;
}
