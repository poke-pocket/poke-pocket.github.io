import type { TownCollider } from '../../../src/world3d/townTypes';

export type Point3 = {x:number;y:number;z:number};

/** True if a solid collider intersects the open segment from the player to the target. */
export function interactionBlocked(start:Point3,end:Point3,colliders:TownCollider[],ignore:readonly TownCollider[]=[]):boolean {
 const length=Math.hypot(end.x-start.x,end.y-start.y,end.z-start.z);
 if(length<1e-5)return false;
 const tail=Math.min(.15/length,.12);
 for(const box of colliders){
  if(box.disabled||ignore.includes(box))continue;
  if(Math.max(start.x,end.x)<box.minX||Math.min(start.x,end.x)>box.maxX||Math.max(start.z,end.z)<box.minZ||Math.min(start.z,end.z)>box.maxZ)continue;
  const cx=box.cx??(box.minX+box.maxX)/2,cz=box.cz??(box.minZ+box.maxZ)/2;
  const hw=box.halfW??(box.maxX-box.minX)/2,hd=box.halfD??(box.maxZ-box.minZ)/2;
  const angle=box.rotY??0,c=Math.cos(angle),s=Math.sin(angle);
  const toLocal=(p:Point3)=>({x:(p.x-cx)*c-(p.z-cz)*s,y:p.y,z:(p.x-cx)*s+(p.z-cz)*c});
  const a=toLocal(start),b=toLocal(end),minY=box.minY??-Infinity;
  // Some legacy furniture colliders use a whole-floor maxY for movement, but
  // retain their real visual height separately. Do not turn a low counter into
  // a floor-to-ceiling wall when checking whether a person can be reached.
  const maxY=box.minY!==undefined&&box.height!==undefined?Math.min(box.maxY??Infinity,box.minY+box.height):box.maxY??Infinity;
  let lo=0,hi=1;
  for(const [origin,delta,min,max] of [[a.x,b.x-a.x,-hw,hw],[a.y,b.y-a.y,minY,maxY],[a.z,b.z-a.z,-hd,hd]]){
   if(Math.abs(delta)<1e-8){if(origin<min||origin>max){lo=2;break}continue}
   const t1=(min-origin)/delta,t2=(max-origin)/delta;
   lo=Math.max(lo,Math.min(t1,t2));hi=Math.min(hi,Math.max(t1,t2));
   if(lo>hi)break;
  }
  // Ignore a surface only touched at the player's or target's endpoint.
  if(lo<=hi&&hi>.001&&lo<1-tail)return true;
 }
 return false;
}
