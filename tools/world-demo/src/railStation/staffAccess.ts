import * as THREE from 'three';
import {staffCard} from '../sceneCredentials';
import { createAccessFog } from '../../../../src/world3d/accessFog3D';
import type { ProximityAutoDoor3D, TownInteractPoint } from '../../../../src/world3d/townTypes';
import { bounds, color, group, type Section, type StationKit } from './kit';
import { railing } from './platform';
import p from './plan.json';

/** The public forecourt and platform each meet a controlled end of the staff route. */
export function fitStaffAccess(k: StationKit, southFacade: Section) {
  const [left, apronNorth, right, apronSouth] = p.staffApron;
  const x=(left+right)/2, width=p.staffGateWidth;
  const upperZ=p.staffGateLandingZ;
  const office=bounds([p.hall[0],p.hall[1],p.staffWallX,p.hall[3]]);
  const serviceStair=bounds([left,upperZ,right,apronSouth]);
  // A high jump at small preview scales can clear even a closed gate. These single-level
  // employee areas remain closed over their full footprint until the player has a staff card.
  const accessGuards=[office,serviceStair].map(r=>{
    const b=k.block(k.root,(r.minX+r.maxX)/2,0,(r.minZ+r.maxZ)/2,r.maxX-r.minX,1,r.maxZ-r.minZ);
    b.maxY=undefined;
    return b;
  });
  const entries: ProximityAutoDoor3D[]=[], points: TownInteractPoint[]=[];
  const gateFrame=group(k.root,'职工梯上平台门禁');
  const sideWidth=(right-left-width)/2;
  const leafMaterial=new THREE.MeshLambertMaterial({color:color.teal});
  const trimMaterial=new THREE.MeshLambertMaterial({color:color.brass});

  function gate(parent: Section,id: string,label: string,z: number,y: number,height: number,interior: boolean) {
    const signSide=interior?1:-1;
    for(const sx of [left+sideWidth/2,right-sideWidth/2]){
      k.box(parent,sx,y,z,sideWidth,height,.22,color.teal);
      k.block(parent,sx,y,z,sideWidth,height,.22,true);
    }
    if(interior) {
      k.box(parent,x,y+height,z,right-left,4.66-height,.32,color.sandstone,'brick');
      k.block(parent,x,y+height,z,right-left,4.66-height,.32,true);
    }
    const hinge=group(parent,label);
    hinge.position.set(left+sideWidth,y,z);
    const panel=new THREE.Mesh(new THREE.BoxGeometry(width-.06,height-.04,.16),leafMaterial);
    panel.position.set(width/2,height/2,0);panel.castShadow=panel.receiveShadow=true;hinge.add(panel);
    const handles=[1,-1].map(side=>{
      const handle=new THREE.Mesh(new THREE.BoxGeometry(.28,.09,.19),trimMaterial);
      handle.position.set(width-.39,1.43,side*.15);
      hinge.add(handle);return handle;
    });
    k.box(parent,right-sideWidth*.5,y+1.32,z+signSide*.15,.25,.42,.12,color.iron);
    k.box(parent,right-sideWidth*.5,y+1.57,z+signSide*.22,.15,.07,.03,color.brass,'lit');
    k.sign(parent,'员工专用',right-sideWidth*.5,y+height-.57,z+signSide*.116,sideWidth-.12,.45,interior?0:Math.PI);
    const door: ProximityAutoDoor3D={
      id:'rail-staff-'+id,label,mode:'staff',mechanism:'swing',worldX:x,worldY:y,worldZ:z,
      normalX:0,normalZ:1,triggerRadius:3.1,openT:0,isOpen:false,
      inspectNote:'铁路职工通道，仅限持工作证人员通行。',
      collider:k.block(parent,x,y,z,width,height,.17,true),
      applyOpenT:(t,dir)=>{hinge.rotation.y=dir*t*Math.PI/2;},
    };
    entries.push(door);
    points.push({id:door.id!,townName:k.root.name,kind:'building_door',label,hint:'职工通行',
      x,y,z,radius:door.triggerRadius,doorRef:door,markerObject:handles[interior?0:1],
      pickObjects:[panel,...handles]});
  }
  gate(southFacade,'forecourt','职工西门',p.hall[3],0,3.48,true);
  gate(gateFrame,'platform','职工站台门',upperZ,p.platformY,2.72,false);
  // Continue the flight's side rails along both landings to close the flanks of the run.
  for(const sx of [left,right]){
    railing(k,gateFrame,sx,upperZ,sx,p.platform[3],p.platformY);
    railing(k,gateFrame,sx,apronNorth,sx,apronSouth,0);
  }
  k.root.userData.demoDoors=entries;
  k.root.userData.demoInteractables=points;
  // Leave the customer-facing ticket window and its worktop visible.
  const fog=createAccessFog([[office.minX+.3,.04,office.minZ+.25,office.maxX-2.6,6.57,office.maxZ-.28]]);
  k.root.add(fog);
  const hasStaffCard=staffCard(k.root,'rail-station','铁路职工证',entries,fog,accessGuards);
  return {hasStaffCard,zones:[office,serviceStair].map(r=>({...r,canEnter:hasStaffCard}))};
}
