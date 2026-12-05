import {group,palette as c,StationShell,type Rect} from './shell';
import plan from './layout.json';
import {registerDemoSeat} from '../demoSeats';

const t=plan.train, y=plan.platformY, halfDoor=t.doorWidth/2;
const insideFace=t.z-t.width/2, outsideFace=t.z+t.width/2;
const trainLeft=t.centresX[0]-t.length/2,trainRight=t.centresX[t.centresX.length-1]+t.length/2;
const passengerLeft=trainLeft+t.cabDepth,passengerRight=trainRight-t.cabDepth;
export const boardingDoors=t.centresX.flatMap(x=>t.doors.map(offset=>x+offset));

function fixedPanels(left:number,right:number,doors:number[]) {
  const spans:[number,number][]=[];
  for(const x of doors){
    spans.push([left,x-halfDoor]);
    left=x+halfDoor;
  }
  spans.push([left,right]);
  return spans;
}

// The south berth is showing boarding. The other track, cab ends and gaps have no walk surface.
export const trackExclusions:Rect[]=[
  {...plan.bounds,minZ:-plan.screenZ,maxZ:insideFace},
  {minX:plan.bounds.minX,maxX:passengerLeft,minZ:insideFace,maxZ:plan.screenZ},
  {minX:passengerRight,maxX:plan.bounds.maxX,minZ:insideFace,maxZ:plan.screenZ},
  ...fixedPanels(passengerLeft,passengerRight,boardingDoors).map(([minX,maxX])=>({
    minX,maxX,minZ:outsideFace,maxZ:plan.screenZ,
  })),
];

export function platformScreen(g:StationShell,dir:number) {
  const p=g.platform,z=dir*plan.screenZ,occupied=dir===1;
  const fixed=fixedPanels(plan.bounds.minX,plan.bounds.maxX,boardingDoors);
  for(const [lo,hi] of fixed){
    const x=(lo+hi)/2,w=hi-lo;
    g.box(p,x,y,z,w,.27,.34,c.steel);
    g.box(p,x,y+.27,z,w,3.7,.12,c.mint,'glass');
    g.box(p,x,y+1.54,z+dir*.08,w,.075,.042,c.teal);
    g.block(x,y-1.8,z,w,7.60,.20);
    const bays=Math.ceil(w/3.05);
    for(let n=0;n<=bays;n++)g.box(p,lo+.07+(w-.14)*n/bays,y+.25,z,.12,3.82,.23,c.ink);
  }
  g.box(p,0,y+4.02,z,64,.31,.35,c.teal);
  g.box(p,0,y+4.33,z,64,.52,.39,c.cream);
  for(const [i,x] of boardingDoors.entries()){
    const number=`${Math.floor(i/t.doors.length)+1}车${i%t.doors.length+1}门`;
    // Sliding leaves park alongside the two adjacent fixed panes when both doorways are open.
    for(const wing of [-1,1]){
      const leafX=x+wing*(occupied?halfDoor*1.5:halfDoor*.5);
      g.box(p,leafX,y+.12,z-dir*.12,halfDoor-.055,3.86,.068,c.mint,'glass');
      g.box(p,leafX+wing*halfDoor*.48,y+.12,z-dir*.12,.08,3.86,.12,c.steel);
      g.box(p,leafX,y+1.64,z-dir*.16,halfDoor,.08,.04,c.brass);
    }
    if(!occupied)g.block(x,y-1.8,z,t.doorWidth,7.60,.18);
    g.sign(p,number,x,y+4.57,z+dir*.21,2.8,.39,occupied?0:Math.PI);
    g.box(p,x,y+4.14,z+dir*.20,.82,.10,.04,occupied?c.mint:c.brass,'light');
    // Queues stand beside the doorway. The centre remains clear for alighting passengers.
    for(const wing of [-1,1]){
      const q=x+wing*(halfDoor+.37);
      g.box(p,q,y+.031,z+dir*1.85,.095,.018,1.27,c.teal);
      g.box(p,q-wing*.31,y+.034,z+dir*1.27,.72,.018,.10,c.teal);
    }
  }
}

export function boardingTrain(g:StationShell) {
  const train=group(g.platform,'02 西堤方向 · 停站上客');
  const hull=0xe0dcc4;
  for(const [index,x] of t.centresX.entries()){
    const coach=group(train,`0${index+1} 号车厢`),lo=x-t.length/2,hi=x+t.length/2;
    g.surface(coach,'列车客室地板',{minX:lo,maxX:hi,minZ:insideFace,maxZ:outsideFace},y,0xa0b3aa);
    g.box(coach,x,y-1.23,t.z,t.length-.9,.82,t.width-.78,c.dark);
    for(const dx of [-8.15,8.15])g.box(coach,x+dx,y-1.65,t.z,2.85,.58,t.width-1,c.ink);
    const roof=group(coach,'列车顶与送风机组');
    g.box(roof,x,y+4.47,t.z,t.length,.20,t.width,hull);
    for(const dx of [-5.2,5.2])g.box(roof,x+dx,y+4.67,t.z,3.7,.22,t.width-1.75,c.steel);
    g.cutaway(roof,x,y+4.45,t.z,t.length,.52,t.width);
    const sidewall=(a:number,b:number,z:number,dir:number)=>{
      const w=b-a,cx=(a+b)/2,wall=group(coach,'带窗车体');
      g.box(wall,cx,y,z,w,1.64,.16,hull);
      g.box(wall,cx,y+.53,z+dir*.08,w,.36,.065,c.teal);
      g.box(wall,cx,y+1.64,z,w,1.85,.10,c.mint,'glass');
      g.box(wall,cx,y+3.49,z,w,.98,.16,hull);
      const bays=Math.ceil(w/3.2);
      for(let n=0;n<=bays;n++)g.box(wall,a+.07+(w-.14)*n/bays,y+1.60,z,.14,1.96,.18,c.steel);
      if(dir===1&&a<x&&x<b)g.sign(wall,'02 西堤',x,y+3.93,z+.091,3.06,.45);
      g.block(cx,y-1.23,z,w,6.92,.16,true);
      g.cutaway(wall,cx,y,z,w,4.48,.18);
    };
    const doors=t.doors.map(d=>d+x);
    // The offside doors are closed against the other track.
    sidewall(lo,hi,insideFace,-1);
    for(const [a,b] of fixedPanels(lo,hi,doors))sidewall(a,b,outsideFace,1);
    for(const door of doors){
      g.surface(coach,'列车登乘门槛',{minX:door-halfDoor,maxX:door+halfDoor,minZ:outsideFace,maxZ:plan.screenZ},y,c.steel,.10);
      g.box(coach,door,y+4.10,outsideFace,t.doorWidth,.37,.19,hull);
      for(const dir of [-1,1]){
        const xx=door+dir*halfDoor*1.5;
        g.box(coach,xx,y+.06,outsideFace+.10,halfDoor-.07,1.64,.06,c.steel);
        g.box(coach,xx,y+1.70,outsideFace+.10,halfDoor-.07,1.72,.06,c.mint,'glass');
        g.box(coach,xx,y+3.42,outsideFace+.10,halfDoor-.07,.67,.06,c.steel);
        g.box(coach,door+dir*halfDoor,y+.02,outsideFace,.08,4.09,.22,c.dark);
      }
    }
    const seating=t.seating;
    for(const [row,offset] of seating.offsets.entries()){
      const rowX=x+offset,seatZ=insideFace+.53,seatY=y+seating.height;
      g.solid(coach,rowX,y,seatZ,seating.width,seating.height-.13,.83,c.teal);
      g.solid(coach,rowX,seatY,insideFace+.17,seating.width+.07,1,.18,c.mint);
      for(const dx of [-1.98,1.98])g.solid(coach,rowX+dx,seatY,seatZ-.06,.10,2.63,.10,c.steel);
      for(const [place,side] of [-1,1].entries()){
        const seatX=rowX+side*seating.width/4,number=2*row+place+1;
        g.solid(coach,seatX,seatY-.13,seatZ,seating.width/2-.065,.13,.95,c.mint);
        registerDemoSeat(g.root,{id:`metro-coach-${index+1}-seat-${number}`,label:`${index+1} 号车厢 · ${number} 号座`,
          x:seatX,y:seatY,z:seatZ,facing:0,approachX:seatX,approachZ:t.z+seating.aisleOffsetZ});
      }
    }
    for(const dx of [-9,0,9])g.box(coach,x+dx,y+4.39,t.z,3.08,.07,.24,c.white,'light');
    for(const dx of [-4.5,-1.5,1.5,4.5]){
      g.box(coach,x+dx,y+3.74,insideFace+.67,.055,.44,.055,c.steel);
      g.box(coach,x+dx,y+3.68,insideFace+.67,.32,.1,.09,c.brass);
    }
  }
  // Flexible enclosed gangway between the two passenger saloons.
  const ga=t.centresX[0]+t.length/2,gb=t.centresX[1]-t.length/2,mid=(ga+gb)/2;
  g.surface(train,'列车贯通道地板',{minX:ga,maxX:gb,minZ:insideFace,maxZ:outsideFace},y,c.steel);
  for(const face of [insideFace,outsideFace])g.solid(train,mid,y,face,gb-ga,4.48,.15,c.dark);
  g.box(train,mid,y+4.46,t.z,gb-ga,.18,t.width,c.dark);
  for(const [extreme,partition,dir] of [[trainLeft,passengerLeft,-1],[trainRight,passengerRight,1]]){
    g.solid(train,extreme,y,t.z,.18,4.51,t.width,hull,true);
    g.box(train,extreme+dir*.11,y+1.78,t.z,.06,1.75,t.width-.63,c.dark);
    for(const side of [-1,1])g.box(train,extreme+dir*.12,y+.83,t.z+side*1.85,.07,.27,.55,c.white,'light');
    g.solid(train,partition,y,t.z,.15,4.49,t.width,c.steel,true);
    g.sign(train,'驾驶室',partition-dir*.091,y+2.28,t.z,1.38,.44,-dir*Math.PI/2);
  }
}
