import * as THREE from 'three';
import type {ProximityAutoDoor3D, TownInteractPoint} from '../../../../src/world3d/townTypes';
import type {PlazaGeometry} from './geometry';

type SanitaryFixture = 'sink' | 'toilet' | 'urinal';
export function addRestroomFixture(g:PlazaGeometry, kind:SanitaryFixture, x:number, base:number, z:number,
  w:number, d:number, angle:number, parent=g.plan, mount:'floor'|'wall'='floor') {
  const c=Math.cos(angle),s=Math.sin(angle), steel=0x67817d;
  function part(dx:number,y:number,dz:number,width:number,h:number,depth:number,color:number,round=false,name:string=kind) {
    g.part(name,x+dx*c+dz*s,base+y,z-dx*s+dz*c,width,h,depth,color,angle,round,parent);
  }
  let underside=0;
  let topHeight=kind==='urinal'?1.23:.85;
  if(kind==='urinal') {
    part(0,.40,0,w,.48,d,0xdde7dd,true);part(0,.81,0,w*.75,.03,d*.76,0xa4baba,true);
    part(w*.39,.72,0,.10,.55,d,0xdde7dd);
  } else if(kind==='sink'&&mount==='wall') {
    const ceramic=0xe4eae2, rim=.065, rear=-d/2;
    underside=.71;topHeight=.84;
    // Side and end rims enclose the recessed bowl. All support is on the wall side.
    part(0,underside,0,w,.045,d,ceramic);
    for(const side of [-1,1])part(side*(w-rim)/2,.755,0,rim,.085,d,ceramic);
    part(0,.755,(d-rim)/2,w-2*rim,.085,rim,ceramic);
    part(0,.755,rear+.065,w-2*rim,.085,.13,ceramic);
    part(0,.755,0,.06,.008,.06,steel);
    part(0,.84,rear+.066,.045,.15,.045,steel);
    part(0,.96,rear+.115,.05,.033,.13,steel);
    part(0,.975,rear+.061,.083,.025,.045,steel);
    part(0,.65,rear+.005,w*.74,.06,.11,steel);
    part(0,1.01,rear,w*.88,.81,.06,steel,false,'洗手镜边框');
    part(0,1.035,rear+.034,w*.88-.045,.76,.014,0xc1d4d2,false,'洗手镜面');
  } else if(kind==='sink') {
    part(0,0,0,w,.77,d,0x9dbab5);part(0,.77,0,w,.10,d,0xe3eae2);
    part(0,.86,0,w*.63,.025,d*.63,0x83a5a6,true);part(0,.87,-d*.39,.06,.17,.08,steel);
  } else {
    part(0,.07,0,w*.82,.38,d*.87,0xe2e8de,true);part(0,.45,-d*.35,w,.39,d*.27,0xe2e8de);
    part(0,.45,.06,w*.68,.025,d*.49,0x9bb2b4,true);
  }
  g.block(x,base+underside,z,w,topHeight-underside,d,angle);
  g.fixtureShadows.push({x,z,w,d,angle,top:base+topHeight});
  const top=g.mesh('家具承载面',x,base+topHeight-.025,z,w,.025,d,g.stone,parent);
  top.rotation.y=angle;top.visible=false;g.ground.push(top);
}

export function addSlidingRoomDoor(g:PlazaGeometry, id:string, label:string, x:number, base:number, z:number,
  w:number, pocket:1|-1, material:THREE.Material, parent=g.plan, angle=0) {
  const leaf=new THREE.Group();
  leaf.name=label+'移门';leaf.position.set(x,base,z);leaf.rotation.y=angle;parent.add(leaf);
  g.mesh('门扇',0,0,0,w,2.23,.07,material,leaf);
  const handleX=-pocket*(w/2-.08);
  const pull=new THREE.Group();
  pull.name='门把手';pull.position.set(handleX,1.04,0);leaf.add(pull);
  for(const face of [-1,1]){
    g.part('拉手',0,-.05,face*.042,.22,.10,.02,0x374b49,0,false,pull);
  }
  const collider=g.block(x,base,z,w,2.23,.07,angle,true);
  const door:ProximityAutoDoor3D={id,label,mode:'manual',mechanism:'sliding',
    worldX:g.worldX(x),worldY:base*2,worldZ:g.worldZ(z),openT:0,triggerRadius:3,collider,
    applyOpenT:t=>{
      leaf.position.x=x+Math.cos(angle)*pocket*t*w;
      leaf.position.z=z-Math.sin(angle)*pocket*t*w;
      // Extend the edge pull past the jamb as the panel disappears into the pocket.
      pull.position.x=handleX-pocket*.16*t;
    }};
  const point:TownInteractPoint={id,kind:'building_door',label,townName:g.root.name,hint:'滑动开门',
    x:door.worldX,y:door.worldY,z:door.worldZ,radius:3,doorRef:door,markerObject:pull,pickObjects:[leaf]};
  return {door,point};
}


export type RestroomFitting = [kind:SanitaryFixture|'rail',x:number,z:number,w:number,d:number,degrees?:number];
export const isRestroomFitting=(item:readonly [string,...unknown[]]):item is RestroomFitting=>
  item[0]==='sink'||item[0]==='toilet'||item[0]==='urinal'||item[0]==='rail';

export function addPublicRestroom(g:PlazaGeometry, room:{
  id:string;label:string;base:number;door:{x:number;z:number;w:number;pocket:1|-1};
  fittings:RestroomFitting[];material:THREE.Material;parent?:THREE.Group;
}){
  const {base,door,fittings,parent=g.plan}=room;
  for(const [kind,x,z,w,d,degrees=0] of fittings){
    const angle=degrees*Math.PI/180;
    if(kind==='rail')g.part('无障碍扶手',x,base+.82,z,w,.06,d,0x758a84,angle,false,parent);
    else addRestroomFixture(g,kind,x,base,z,w,d,angle,parent,kind==='sink'?'wall':'floor');
  }
  return addSlidingRoomDoor(g,room.id,room.label,door.x,base,door.z,door.w,door.pocket,room.material,parent);
}
