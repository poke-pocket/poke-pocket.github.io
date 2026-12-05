import * as THREE from 'three';
import {createAccessFog} from '../../../../src/world3d/accessFog3D';
import type {TownInteractPoint} from '../../../../src/world3d/townTypes';
import type {PlazaGeometry} from '../plaza/geometry';
import {addSlidingRoomDoor} from '../plaza/publicRestroom';
import {staffCard} from '../sceneCredentials';
import {group,palette as c,type StationShell} from './shell';
import plan from './layout.json';

export const staffLamp={x:(plan.staff.minX+plan.staff.maxX)/2,z:(plan.staff.minZ+plan.staff.maxZ)/2,y:plan.streetY-.47};

export function fitStaffOffice(g:StationShell,geometry:PlazaGeometry){
  const y=plan.hallY,{minX,maxX,minZ,maxZ}=plan.staff;
  const office=group(g.hall,'站务室');
  const width=2.32,doorZ=minZ+1.70,wallH=5.75,doorH=4.46,t=.25;
  // The ticket-hall approach is on the east. A door facing south would open onto the street stairwell.
  g.solid(office,(minX+maxX)/2,y,maxZ,maxX-minX,wallH,t,c.cream,true,'tiles');
  for(const [a,b] of [[minZ,doorZ-width/2],[doorZ+width/2,maxZ]])
    g.solid(office,maxX,y,(a+b)/2,t,wallH,b-a,c.cream,true,'tiles');
  g.solid(office,maxX,y+doorH,doorZ,t,wallH-doorH,width,c.cream,true,'tiles');
  const moving=group(office,'站务门');moving.scale.setScalar(2);
  const {door,point}=addSlidingRoomDoor(geometry,'metro-staff-office','站务室',maxX/2,y/2,doorZ/2,width/2,1,
    new THREE.MeshLambertMaterial({color:c.steel}),moving,-Math.PI/2);
  door.mode='staff';door.inspectNote='站务室仅限持地铁站务工作证的人员进入。';
  point.hint='开启站务室门';
  (g.root.userData.demoDoors??=[]).push(door);
  ((g.root.userData.demoInteractables??=[]) as TownInteractPoint[]).push(point);
  g.sign(office,'站务室',maxX+t/2+.008,y+4.84,doorZ,1.82,.48,Math.PI/2);
  g.box(office,maxX+.17,y+1.55,doorZ+width/2+.31,.13,.44,.3,c.ink);
  g.box(office,maxX+.24,y+1.88,doorZ+width/2+.31,.018,.06,.18,c.mint,'light');
  const deskX=minX+1.17,deskZ=staffLamp.z;
  g.solid(office,deskX,y+.94,deskZ,1.32,.15,3.25,c.cream);
  for(const dz of [-1.38,1.38])g.solid(office,deskX,y,deskZ+dz,1.20,.94,.17,c.steel);
  g.box(office,deskX-.29,y+1.09,deskZ,.48,.09,.68,c.dark);
  g.box(office,deskX-.39,y+1.17,deskZ,.11,.24,.16,c.dark);
  g.solid(office,deskX-.39,y+1.40,deskZ,.12,.78,1.2,c.ink);
  g.box(office,deskX-.323,y+1.46,deskZ,.016,.65,1.08,c.teal,'light');
  g.box(office,deskX+.23,y+1.09,deskZ,.40,.035,.86,c.dark);
  g.box(office,staffLamp.x,staffLamp.y+.07,staffLamp.z,2.48,.16,.53,c.steel);
  g.box(office,staffLamp.x,staffLamp.y,staffLamp.z,2.34,.075,.4,c.white,'light');
  const fog=createAccessFog([[minX+.20,y+.04,minZ+.20,maxX-.14,y+wallH,maxZ-.14]]);
  office.add(fog);
  return staffCard(g.root,'metro-station','地铁站务工作证',[door],fog);
}
