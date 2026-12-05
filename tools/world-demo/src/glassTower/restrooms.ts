import * as THREE from 'three';
import type {ProximityAutoDoor3D,TownInteractPoint} from '../../../../src/world3d/townTypes';
import type {PlazaGeometry} from '../plaza/geometry';
import {addRestroomFixture} from '../plaza/publicRestroom';
import {width,westWC,suiteLength} from './plan';

export function furnishSanitarySuite(g:PlazaGeometry,parent:THREE.Group,base:number,
  north:number,label:string,floor:number,doorFinish:THREE.Material,doors:ProximityAutoDoor3D[],points:TownInteractPoint[]){
  const front=width-2.12, pitch=suiteLength/4;
  g.part('店内地面',(width+westWC)/2,base+.001,north+suiteLength/2,width-westWC,.006,suiteLength,0xc4d1c7,0,false,parent);
  function divider(x:number,z:number,w:number,d:number){
    g.part('厕间隔板',x,base+.12,z,w,1.89,d,0x88a29a,0,false,parent);
    g.part('厕间封边',x,base+2.01,z,w,.035,d,0x556d68,0,false,parent);
    g.block(x,base,z,w,2.045,d,0,true);
  }
  for(let i=0;i<4;i++){
    const centre=north+(i+.5)*pitch, opening=1.08, shoulder=(pitch-opening)/2;
    if(i)divider((front+width)/2,north+i*pitch,width-front,.06);
    for(const sign of [-1,1])divider(front,centre+sign*(pitch-shoulder)/2,.08,shoulder);
    const hinge=new THREE.Group();hinge.name='厕位平开门';hinge.position.set(front,base,centre-opening/2);parent.add(hinge);
    const leaf=g.mesh('隔间门扇',0,.13,opening/2,.065,1.87,opening-.012,doorFinish,hinge);
    const handle=g.mesh('隔间拉手',-.052,.98,opening-.15,.09,.075,.15,doorFinish,hinge);
    const id=`tower-${floor}-${label}-stall-${i+1}`,door:ProximityAutoDoor3D={id,label:label+' '+(i+1)+' 号厕位',
      mode:'manual',mechanism:'swing',worldX:g.worldX(front),worldZ:g.worldZ(centre),worldY:base*2,triggerRadius:2.5,
      collider:g.block(front,base,centre,.075,2,opening,0,true),openT:0,
      applyOpenT:t=>{hinge.rotation.y=t*Math.PI/2;}};
    doors.push(door);points.push({id,townName:'现代玻璃大楼',kind:'building_door',label:door.label!,hint:'厕位门',
      x:door.worldX,y:door.worldY,z:door.worldZ,radius:2.5,doorRef:door,markerObject:handle,pickObjects:[leaf,handle]});
    const x=width-.83,z=centre,ceramic=0xdde5df;
    // The basin is inset between two ribbed footrests. Keep the tiled walking surface flush.
    g.part('蹲便器内槽',x,base+.009,z,.65,.012,.30,0x889d99,0,false,parent);
    for(const side of [-1,1]){
      g.part('蹲便器脚踏',x,base+.009,z+side*.23,.72,.035,.18,ceramic,0,false,parent);
      for(let rib=0;rib<5;rib++)g.part('踏板防滑筋',x-.24+rib*.12,base+.044,z+side*.23,.028,.013,.13,0xabbdb5,0,false,parent);
      g.part('蹲便器瓷沿',x+side*.33,base+.012,z,.07,.045,.30,ceramic,0,false,parent);
    }
    g.part('排水口',x+.20,base+.021,z,.13,.004,.14,0x49615d,0,false,parent);
    g.part('隔间冲洗键',width-.091,base+.86,z,.045,.19,.26,0x758a85,0,false,parent);
    g.part('隔间纸巾盒',x-.28,base+.68,centre+(i===3?-.5:.5)*pitch,.21,.22,.10,0xc2ccc6,0,false,parent);
  }
  for(const z of [north+3.45,north+4.85])addRestroomFixture(g,'sink',westWC+.40,base,z,.82,.66,Math.PI/2,parent,'wall');
  if(label.startsWith('男')){
    for(const x of [26.1,27.45])addRestroomFixture(g,'urinal',x,base,north+suiteLength-.34,.58,.48,Math.PI,parent);
    divider(26.8,north+suiteLength-.39,.065,.65);
  }
}
