import {group,type StationKit} from './kit';
import p from './plan.json';

type XZ=readonly [number,number];
const tile=1.1;
const junctionColor=0xad8050, fieldColor=0xc99854, barColor=0xe8bf79;

/** The main path uses the bidirectional ramp. The return branch ends at the east public exit. */
export function passengerPaving(k:StationKit){
  const g=group(k.root,'旅客导向铺装');
  const tiles=new Set<string>();
  function run(a:XZ,b:XZ,ya=0,yb=ya){
    const alongX=a[0]!==b[0];
    const delta=(alongX?b[0]-a[0]:b[1]-a[1]), length=Math.abs(delta);
    const roll=alongX?Math.atan((yb-ya)/delta):0;
    const count=Math.max(1,Math.round(length/tile));
    for(let i=0;i<count;i++){
      const t=(i+.5)/count,x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t;
      const y=ya+(yb-ya)*t;
      const span=length/count-.024;
      k.box(g,x,y+.017,z,alongX?span/Math.cos(roll):tile,.016,alongX?tile:span,fieldColor,'solid',roll);
      for(const offset of [-.36,-.12,.12,.36]){
        k.box(g,x+(alongX?0:offset),y+.034,z+(alongX?offset:0),
          alongX?(span-.1)/Math.cos(roll):.066,.016,alongX?.066:span-.1,barColor,'solid',roll);
      }
    }
  }
  function junction([x,z]:XZ,y:number){
    const key=[x,y,z].join(',');
    if(tiles.has(key))return;
    tiles.add(key);
    k.box(g,x,y+.017,z,tile,.016,tile,junctionColor);
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)
      k.box(g,x+i*.32,y+.034,z+j*.32,.11,.016,.11,barColor);
  }
  function path(nodes:XZ[],y:number){
    for(const point of nodes)junction(point,y);
    for(let i=1;i<nodes.length;i++){
      const [a,b]=[nodes[i-1],nodes[i]],dx=Math.sign(b[0]-a[0])*tile/2,dz=Math.sign(b[1]-a[1])*tile/2;
      if(Math.abs(b[0]-a[0])+Math.abs(b[1]-a[1])>tile)
        run([a[0]+dx,a[1]+dz],[b[0]-dx,b[1]-dz],y);
    }
  }

  const entrance=(p.southDoors[1][0]+p.southDoors[1][1])/2;
  const gate=(p.northDoors[1][0]+p.northDoors[1][1])/2;
  const exit=(p.northDoors[2][0]+p.northDoors[2][1])/2;
  const screening=(p.securityLanes[0][0]+p.securityLanes[0][1])/2;
  const windowZ=(p.ticketWindow[0]+p.ticketWindow[1])/2, waitingZ=p.waitingBenches[1][1]-2.15;
  const apronZ=(p.topLanding[3]+p.hall[1])/2-.25;
  const landingX=(p.bottomLanding[0]+p.bottomLanding[2])/2-.1;
  const rampZ=(p.ramp[1]+p.ramp[3])/2;
  path([[entrance,p.forecourt[3]-tile/2],[entrance,windowZ],[screening,windowZ],[p.staffWallX+2.35,windowZ]],0);
  path([[screening,windowZ],[screening,waitingZ],[gate,waitingZ],[gate,apronZ],[exit,apronZ],[landingX,apronZ],[landingX,rampZ]],0);
  path([[screening,waitingZ],[p.waitingBenches[1][0],waitingZ]],0);
  path([[exit,apronZ],[exit,p.hall[3]+.45]],0);
  // Continue the longitudinal ribs across both grade breaks without decision tiles on the slope.
  run([landingX-tile/2,rampZ],[p.ramp[2],rampZ]);
  run([p.ramp[2],rampZ],[p.ramp[0],rampZ],0,p.platformY);
  run([p.ramp[0],rampZ],[tile/2,rampZ],p.platformY);
  const concourseZ=-19.3,standZ=-20.75;
  path([[0,rampZ],[0,concourseZ]],p.platformY);
  for(const x of p.carDoors)path([[0,concourseZ],[x,concourseZ],[x,standZ]],p.platformY);
}
