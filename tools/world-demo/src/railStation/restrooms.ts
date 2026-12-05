import * as THREE from 'three';
import { PlazaGeometry } from '../plaza/geometry';
import { addPublicRestroom, addRestroomFixture, type RestroomFitting } from '../plaza/publicRestroom';
import { color as c, group, solidSpans, type StationKit } from './kit';
import p from './plan.json';

export function buildRailRestrooms(k:StationKit) {
  const {bounds,entry,rooms,stallFront}=p.restroomWing;
  const [west,north,east,south]=bounds;
  const body=group(k.root,'候车厅旅客卫生间'),roof=group(body,'卫生间吊顶');
  const g=new PlazaGeometry(undefined,0,0,'rail-station');
  body.add(g.root);
  const height=5.15;
  k.slab(body,'卫生间防滑地砖',bounds,0,0xc9d8cf);
  const walls:{owner:THREE.Group;box:THREE.Box3}[]=[];
  function wall(label:string,x:number,z:number,w:number,d:number,h=height) {
    const owner=group(body,label);
    k.box(owner,x,0,z,w,h,d,c.sandstone,'brick');
    k.box(owner,x,.08,z,w+.025,.21,d+.025,c.slate);
    k.block(owner,x,0,z,w,h,d,true).maxY=undefined;
    walls.push({owner,box:new THREE.Box3(
      new THREE.Vector3(x-w/2,0,z-d/2),new THREE.Vector3(x+w/2,h,z+d/2))});
  }
  for(const x of [west,east])wall('卫生间侧墙',x,(north+south)/2,.25,south-north);
  wall('卫生间北墙',(west+east)/2,north,east-west,.25);
  for(const room of rooms.slice(1))wall('独立厕间隔墙',room.left,(north+stallFront)/2,.2,stallFront-north);
  const openings=rooms.map(room=>[room.doorX-room.doorWidth/2,room.doorX+room.doorWidth/2]);
  for(const [a,b] of solidSpans(west,east,openings))wall('隔间门袋',(a+b)/2,stallFront,b-a,.30);
  // All three leaves retract into solid pockets. The small metal edge pulls remain exposed when open.
  const lintel=group(body,'隔间门楣');
  for(const [a,b] of openings)k.box(lintel,(a+b)/2,4.46,stallFront,b-a,height-4.46,.30,c.sandstone,'brick');
  walls.push({owner:lintel,box:new THREE.Box3(new THREE.Vector3(west,4.46,stallFront-.15),new THREE.Vector3(east,height,stallFront+.15))});
  const doorMaterial=new THREE.MeshLambertMaterial({color:0x74988a});
  const fitting=(kind:RestroomFitting[0],x:number,z:number,w:number,d:number,deg=0):RestroomFitting=>[kind,x/2,z/2,w/2,d/2,deg];
  for(const room of rooms){
    const accessible=room.id==='accessible';
    const wcX=accessible?-8.86:room.right-1.08;
    const fixtures=[fitting('toilet',wcX,-12.99,1.48,1.65)];
    if(accessible)fixtures.push(
      fitting('sink',-7.86,-9.83,1.85,1.42,-90),
      fitting('rail',-7.38,-12.43,.12,2.36),
      fitting('rail',-8.76,-13.77,2.5,.12)
    );
    const {door,point}=addPublicRestroom(g,{id:'rail-wc-'+room.id,label:room.label,base:0,
      door:{x:room.doorX/2,z:stallFront/2,w:room.doorWidth/2,pocket:1},
      fittings:fixtures,material:doorMaterial});
    door.collider!.maxY=undefined;
    k.cameraSolids.push({box:door.collider!,owner:body});
    k.root.userData.demoDoors.push(door);
    k.root.userData.demoInteractables.push(point);
    k.sign(body,room.label,room.doorX,4.79,stallFront+.165,room.doorWidth-.12,.50);
    const lx=(room.left+room.right)/2;
    k.box(roof,lx,height-.15,-11.3,1.55,.12,.56,c.lamp,'lit');
    k.light(body,lx,height-.28,-11.3,14,10);
  }
  // The two lobby basins face the cubicles, clear of the passage and the door pockets.
  for(const basinX of [-22.35,-19.95]) {
    addRestroomFixture(g,'sink',basinX/2,0,-2,.91,.71,Math.PI,g.plan,'wall');
  }
  k.box(roof,(west+east)/2,height,(north+south)/2,east-west+.2,.22,south-north+.12,c.teal);
  k.box(roof,(west+east)/2,height-.08,(north+south)/2,east-west-.22,.08,south-north-.22,0xe4e8da);
  k.box(roof,-16.1,height-.15,-5.75,3.1,.12,.56,c.lamp,'lit');
  k.light(body,-16.1,height-.28,-5.75,24,15);
  const entryX=(entry[0]+entry[1])/2;
  k.box(body,entryX,4.74,south+.39,6.25,.93,.13,c.teal);
  k.sign(body,'卫生间  WC',entryX,5.21,south+.46,6.04,.76);
  k.sign(body,'候车厅  ↑',entryX,5.16,south-.4,4.0,.66,Math.PI);
  g.finishBatches();
  k.colliders.push(...g.colliders);
  for(const ground of g.ground)if(ground instanceof THREE.Mesh)k.ground.push(ground);
  return {roof,walls};
}
