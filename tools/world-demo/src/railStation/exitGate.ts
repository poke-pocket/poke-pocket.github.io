import * as THREE from 'three';
import type { ProximityAutoDoor3D } from '../../../../src/world3d/townTypes';
import { color, group, type Section, type StationKit } from './kit';
import p from './plan.json';
import { allowRailGate } from './tickets';

/** Arrivals leave the shared lower apron through this gate. Departures enter that apron after screening. */
export function fitExitGate(k:StationKit,northFacade:Section,onExit:()=>void) {
  const [left,right]=p.northDoors[2], x=(left+right)/2, z=p.hall[1]+.7;
  const span=right-left-.56, gate=group(northFacade,'东厅单向出站闸');
  const leaves:Section[]=[];
  for(const side of [-1,1]){
    const post=x+side*(span/2+.14);
    k.box(gate,post,0,z,.28,2.17,1.5,color.teal);
    k.box(gate,post,2.17,z,.31,.17,1.5,color.sandstone);
    k.box(gate,post,1.69,z-.76,.21,.31,.05,color.mint,'lit');
    k.box(gate,post,1.69,z+.76,.21,.31,.05,0xd76d52,'lit');
    k.block(gate,post,0,z,.28,2.34,1.5).maxY=undefined;
    const leaf=group(gate,'东厅出站摆闸翼');
    leaf.position.set(x+side*span/2,0,z);
    k.box(leaf,-side*span/4,.34,0,span/2-.035,1.38,.1,color.mint,'glass');
    k.box(leaf,-side*span/4,1.72,0,span/2-.035,.11,.13,color.teal);
    leaves.push(leaf);
  }
  k.box(gate,x,3.91,z,4.9,.72,.18,color.iron);
  for(const dx of [-1.79,1.79]) k.box(gate,x+dx,4.63,z,.09,.25,.09,color.iron);
  k.sign(gate,'单向出站  ↑',x,4.27,z-.10,4.68,.59,Math.PI);
  k.sign(gate,'出口止步',x,4.27,z+.10,4.68,.59,0,'#864c41');
  const collider=k.block(gate,x,0,z,span,1.83,.14);
  collider.maxY=undefined;
  const door:ProximityAutoDoor3D={id:'rail-east-exit',label:'东厅出站闸',mode:'auto',mechanism:'swing',
    worldX:x,worldY:0,worldZ:z,triggerRadius:3.4,openT:0,collider,
    applyOpenT:t=>{leaves[0].rotation.y=-t*Math.PI/2;leaves[1].rotation.y=t*Math.PI/2;}};

  let exiting=false,straddled=false;
  return (player:THREE.Vector3,dt:number)=>{
    const radius=.88/k.root.scale.x;
    const aperture=Math.abs(player.x-x)<(span/2+.08);
    const inThroat=aperture&&Math.abs(player.z-z)<radius+.22;
    // Latch the approach side while the actor actually straddles the gate.
    if(inThroat&&exiting&&door.openT>.85)straddled=true;
    if(!inThroat){
      if(straddled&&aperture&&player.z>z&&player.z-z<radius+2)onExit();
      straddled=false;
      exiting=player.z<z;
    }
    allowRailGate(k.root,door,exiting);
    const approach=aperture&&Math.abs(player.z-z)<radius+door.triggerRadius;
    door.openT=THREE.MathUtils.clamp(door.openT+(exiting&&approach?1:-1)*dt*7,0,1);
    door.applyOpenT(door.openT,1);
    collider.disabled=exiting&&door.openT>.85;
  };
}
