import type { TownCollider } from '../../../src/world3d/townTypes';

export type Point3 = {x:number;y:number;z:number};

/** Fraction along the segment at the first box face, or 1 for a clear segment. */
export function colliderEntry(start:Point3,end:Point3,box:TownCollider,minY:number,maxY:number,padding=0):number {
 const broadPad=padding*Math.SQRT2;
 if(Math.max(start.y,end.y)<minY||Math.min(start.y,end.y)>maxY||
    Math.max(start.x,end.x)<box.minX-broadPad||Math.min(start.x,end.x)>box.maxX+broadPad||
    Math.max(start.z,end.z)<box.minZ-broadPad||Math.min(start.z,end.z)>box.maxZ+broadPad)return 1;
 const cx=box.cx??(box.minX+box.maxX)/2,cz=box.cz??(box.minZ+box.maxZ)/2;
 const hw=(box.halfW??(box.maxX-box.minX)/2)+padding,hd=(box.halfD??(box.maxZ-box.minZ)/2)+padding;
 const angle=box.rotY??0,c=Math.cos(angle),s=Math.sin(angle);
 const x=start.x-cx,z=start.z-cz,dx=end.x-start.x,dz=end.z-start.z;
 let lo=0,hi=1;
 for(const [origin,delta,min,max] of [
   [x*c-z*s,dx*c-dz*s,-hw,hw],[start.y,end.y-start.y,minY,maxY],[x*s+z*c,dx*s+dz*c,-hd,hd],
 ]){
   if(Math.abs(delta)<1e-8){if(origin<min||origin>max)return 1;continue}
   const t1=(min-origin)/delta,t2=(max-origin)/delta;
   lo=Math.max(lo,Math.min(t1,t2));hi=Math.min(hi,Math.max(t1,t2));
   if(lo>hi)return 1;
 }
 return hi>.001?lo:1;
}

/** True if a solid collider intersects the open segment from the player to the target. */
export function interactionBlocked(start:Point3,end:Point3,colliders:TownCollider[],ignore:readonly TownCollider[]=[]):boolean {
 const length=Math.hypot(end.x-start.x,end.y-start.y,end.z-start.z);
 if(length<1e-5)return false;
 const tail=Math.min(.15/length,.12);
 for(const box of colliders){
   if(box.disabled||ignore.includes(box))continue;
   // Some legacy furniture colliders use a whole-floor maxY for movement; use their visual height here.
   const maxY=box.minY!==undefined&&box.height!==undefined?Math.min(box.maxY??Infinity,box.minY+box.height):box.maxY??Infinity;
   if(colliderEntry(start,end,box,box.minY??-Infinity,maxY)<1-tail)return true;
 }
 return false;
}
