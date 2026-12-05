import { PlazaGeometry, B1 } from './geometry';
import { outsideRect,type Footprint } from './footprints';
export type PlanWall=[number,number,number,number,number,boolean,string];

const wallColor=(thickness:number,group:string)=>group?0xb7c9c0:thickness>.30?0x95a69a:0xccc6b4;

// A door keeps the finish, depth and height of the wall immediately beside its jamb.
export function addDoorHead(g:PlazaGeometry,walls:PlanWall[],x:number,z:number,X:number,Z:number,clearHeight:number){
  const vertical=x===X;
  const neighbour=walls.find(([ax,az,bx,bz])=>vertical
    ? ax===x&&bx===x&&[az,bz].some(end=>Math.min(Math.abs(end-z),Math.abs(end-Z))<.005)
    : az===z&&bz===z&&[ax,bx].some(end=>Math.min(Math.abs(end-x),Math.abs(end-X))<.005));
  const thickness=neighbour?.[4]??.18, group=neighbour?.[6]??'';
  const wallHeight=/-(women|men)$/.test(group)&&thickness<=.14?2.08:3.81;
  const span=Math.hypot(X-x,Z-z),cx=(x+X)/2,cz=(z+Z)/2;
  const width=vertical?thickness:span,depth=vertical?span:thickness;
  g.part('隔墙',cx,B1+clearHeight,cz,width,wallHeight-clearHeight,depth,wallColor(thickness,group));
  g.block(cx,B1+clearHeight,cz,width,wallHeight-clearHeight,depth,0,true);
}

export function addPlazaWalls(g:PlazaGeometry,walls:PlanWall[]){
  const sections=walls.map(([x,z,X,Z,thick,rail,group])=>{
    const low=rail||(x===24.65&&X===24.65&&z>20&&z<33),stall=/-(women|men)/.test(group)&&thick<=.14;
    return {x,z,X,Z,thick,low,h:low?.98:stall?2.08:3.81,
      name:low?'分流栏杆':stall?'厕间隔板':'隔墙',color:low?0x668880:wallColor(thick,group)};
  }).sort((a,b)=>b.h-a.h || b.thick-a.thick);
  for(const trim of [false,true]){
    const covered:Footprint[]=[];
    for(const {x,z,X,Z,h,thick,low,name,color} of sections){
      if(trim&&low)continue;
      const vertical=x===X,r=(thick+(trim?.025:0))/2;
      const joined=(px:number,pz:number)=>sections.some(w=>(w.x===w.X)!==vertical &&
        ((w.x===px&&w.z===pz)||(w.X===px&&w.Z===pz)));
      // Square off the outer corner where two wall centre lines meet.
      const start=joined(x,z)?r:0,end=joined(X,Z)?r:0;
      const rect:Footprint=vertical?[x-r,Math.min(z,Z)-(z<Z?start:end),x+r,Math.max(z,Z)+(z<Z?end:start)]:
        [Math.min(x,X)-(x<X?start:end),z-r,Math.max(x,X)+(x<X?end:start),z+r];
      let visible=[rect];
      for(const used of covered)visible=visible.flatMap(p=>outsideRect(p,used));
      // The plinth replaces the bottom course. Stacking the two solids avoids
      // coincident end faces at exposed jambs and corners.
      const bottom=trim||low?0:.16,top=trim?.16:h;
      for(const [a,b,c,d] of visible)
        g.part(trim?'墙脚':name,(a+c)/2,B1+bottom,(b+d)/2,c-a,top-bottom,d-b,trim?0x809286:color);
      covered.push(rect);
      if(!trim)g.block((x+X)/2,B1,(z+Z)/2,Math.hypot(X-x,Z-z),h,thick,vertical?Math.PI/2:0,!low);
    }
  }
}
