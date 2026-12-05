import {Object3D, Vector3} from 'three';
import {interactionBlocked} from './interactionVisibility';
import {resolveTownWallCollisions,type TownInteractPoint} from '../../../src/world3d/townTypes';

/** Cushion centre and clear standing position in the building root's local coordinates. */
export interface DemoSeat {
  id:string; label:string;
  x:number; y:number; z:number; facing:number;
  approachX:number; approachZ:number;
  pickObject?:Object3D;
  bed?:{object:Object3D; exits:Vector3[]; key?:TownInteractPoint};
}

export function registerDemoSeat(root:Object3D, seat:DemoSeat) {
  (root.userData.demoSeats ??= []).push(seat);
}

/** Bed axes and upholstery height come from the asset, including rotated or resized beds. */
export function bedPlaces(root:Object3D):DemoSeat[]{
  const beds:DemoSeat[]=[];
  const hotelBeds=new Map<Object3D,TownInteractPoint>();
  for(const point of (root.userData.demoInteractables??[]) as TownInteractPoint[])
    if(point.kind==='hotel_bed')for(const object of point.pickObjects??[])hotelBeds.set(object,point);
  root.updateWorldMatrix(true,true);
  root.traverse(object=>{
    const spec=object.userData.bed;
    if(!spec)return;
    const local=(x:number,y:number,z:number)=>root.worldToLocal(object.localToWorld(new Vector3(x,y,z)));
    const base=local(0,0,0),side=local(1,0,0).sub(base).normalize(),foot=local(0,0,1).sub(base).normalize();
    const clearance=1.06/root.scale.x;
    const exits:Vector3[]=[];
    for(const offset of [0,spec.halfLength*.55,-spec.halfLength*.55])for(const sign of [-1,1])
      exits.push(local(sign*spec.halfWidth,0,offset).addScaledVector(side,sign*clearance));
    exits.push(local(0,0,spec.halfLength).addScaledVector(foot,clearance));
    const center=local(spec.pillowX,object.userData.furnitureBodyHeight+.055,-.02),key=hotelBeds.get(object);
    beds.push({id:key?.id??'bed-'+base.toArray().map(n=>n.toFixed(2)).join(','),label:key?.label??'床',
      x:center.x,y:center.y,z:center.z,facing:Math.atan2(foot.x,foot.z),
      approachX:exits[0].x,approachZ:exits[0].z,bed:{object,exits,key}});
  });
  return beds;
}

export function onMattress(seat:DemoSeat,feet:Vector3){
  if(!seat.bed)return false;
  const bed=seat.bed.object,p=bed.worldToLocal(feet.clone()),spec=bed.userData.bed;
  return Math.abs(p.x)<spec.halfWidth&&Math.abs(p.z)<spec.halfLength&&
    Math.abs(p.y-bed.userData.furnitureBodyHeight)<.30;
}

export function seatLanding(root:Object3D, seat:DemoSeat, surface:(x:number,z:number,hint:number,fallback?:number)=>number, preferred?:Vector3) {
  const candidates=seat.bed?.exits??[{x:seat.approachX,z:seat.approachZ}];
  const worlds=candidates.map(p=>root.localToWorld(new Vector3(p.x,seat.y,p.z)));
  if(preferred)worlds.sort((a,b)=>a.distanceToSquared(preferred)-b.distanceToSquared(preferred));
  const scale=root.scale.x,colliders=root.userData.demoColliders??[];
  for(const world of worlds){
    const cushionY=world.y;
    world.y=surface(world.x,world.z,cushionY,NaN);
    if(!Number.isFinite(world.y)||world.y>cushionY+.04||cushionY-world.y>1.8*scale)continue;
    const local=root.worldToLocal(world.clone()),body={x:local.x,z:local.z};
    resolveTownWallCollisions(body,.88/scale,colliders,local.y);
    if(Math.hypot(body.x-local.x,body.z-local.z)>.015)continue;
    if(seat.bed){
      const y=seat.y+.2;
      if(interactionBlocked({x:seat.x,y,z:seat.z},{x:local.x,y,z:local.z},colliders))continue;
    }
    return world;
  }
}
