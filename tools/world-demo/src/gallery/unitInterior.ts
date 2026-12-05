import {estimateFurnitureHeight,furnitureSurfaces} from '../../../../src/world3d/furnitureSupport3D';
import * as THREE from 'three';
import plan from './unit-plan.json';
import {registerDemoSeat} from '../demoSeats';
import { floorFinish, type Finish } from './finishes';
import { makeObbCollider, type ProximityAutoDoor3D, type TownCollider, type TownInteractPoint } from '../../../../src/world3d/townTypes';
import { createInteriorSink, createInteriorToilet } from '../../../../src/world3d/interiors/interiorFixtures3D';
import { createVoxelDoubleBed, createVoxelLoungeSofa, createVoxelNightstandWithLamp, createVoxelStudyDeskSet } from '../../../../src/world3d/voxelProps3D';
import { mergeStaticMeshesInGroup3D } from '../../../../src/world3d/mergeStaticMeshes3D';
import { createOutdoorAirConditioner } from '../../../../src/world3d/buildingServices3D';
import type {Household} from './household';
import {dressStudyDesk,residentBookcase,residentCoatRack,residentHamper,residentRug,residentTable,wallDecoration} from './householdProps';
import {createCountertopAppliance} from '../../../../src/world3d/interiors/countertopAppliances3D';
import { cabinet, cabinetFinish, compactWasher, kitchenModule, slidingPanel, type Appliance, type MovingPart } from './fittings';

const mirrorGlass=new THREE.MeshPhongMaterial({color:0xb7ced1,specular:0xe2eeef,shininess:80});

type BoxBuilder = (name:string,w:number,h:number,d:number,x:number,y:number,z:number,mat:THREE.Material)=>THREE.Mesh;
interface UnitContext {
  root: THREE.Group; parent: THREE.Object3D; cx:number; y:number; room:string; ceiling:number;
  add:BoxBuilder; solid:BoxBuilder; guard:(name:string,w:number,h:number,d:number,x:number,y:number,z:number)=>void;
  wall:THREE.Material; trim:THREE.Material; metal:THREE.Material; tile:THREE.Material; deck:THREE.Material;
  glass:THREE.Material; home:Household;
  colliders:TownCollider[]; doors:ProximityAutoDoor3D[]; points:TownInteractPoint[];
  colliderByObject:Map<THREE.Object3D,TownCollider>; ground:THREE.Object3D[];
}

export function furnishGalleryUnit(c:UnitContext) {
  const {cx,y,room,home,ceiling,add,solid,wall,trim,glass,metal,parent}=c;
  const p=plan,f=p.fittings,left=-p.width/2,right=-left;
  const part=(name:string,w:number,h:number,d:number,x:number,base:number,z:number,mat:THREE.Material,blocking=true)=>{
    const node=(blocking?solid:add)(name,w,h,d,cx+x,y+base,z,mat);
    node.userData.galleryPartition=true;
    return node;
  };
  function partition(name:string,alongX:boolean,at:number,lo:number,hi:number,base=0,top=ceiling,thick=p.partitionThickness,mat=wall){
    return part(name,alongX?hi-lo:thick,top-base,alongX?thick:hi-lo,alongX?(lo+hi)/2:at,base,alongX?at:(lo+hi)/2,mat);
  }
  function finish(name:string,style:Finish,lo:number,hi:number,back:number,front:number,top:number,mat:THREE.Material){
    const slab=add(name,hi-lo,top-.018,front-back,cx+(lo+hi)/2,y+.018,(back+front)/2,mat);
    c.ground.push(slab);
    const skin=floorFinish(style,hi-lo,front-back);skin.name=name+'_finish';
    skin.position.set(slab.position.x,y+top+.003,slab.position.z);parent.add(skin);
  }
  function slider(id:string,name:string,label:string,x:number,z:number,width:number,height:number,alongX:boolean,kind:'wood'|'shoji'|'glass',trackOffset=0){
    const {group,handle}=slidingPanel(width-.035,height-.045,kind,kind==='glass'?metal:trim,glass);
    const startX=cx+x+(alongX?0:trackOffset),startZ=z+(alongX?trackOffset:0);
    group.name=name;group.position.set(startX,y,startZ);
    group.rotation.y=alongX?0:-Math.PI/2;group.userData.galleryPartition=true;parent.add(group);
    const collider=makeObbCollider(cx+x,z,alongX?width/2:.095,alongX?.095:width/2,0,height,'gallery-apartment',y-.1,y+height);
    c.colliders.push(collider);c.colliderByObject.set(group,collider);
    // Leave the grip exposed where a solid partition would hide it.
    const travel=width-(kind==='glass'?.24:.38);
    const door:ProximityAutoDoor3D={id:`gallery-${id}-${room}`,mode:'manual',mechanism:'sliding',label:`${room} 室${label}`,
      worldX:cx+x,worldY:y,worldZ:z,triggerRadius:2.85,openT:0,isOpen:false,collider,
      applyOpenT:t=>{group.position.x=startX+(alongX?travel*t:0);group.position.z=startZ+(alongX?0:travel*t)}};
    c.doors.push(door);
    c.points.push({id:door.id+'-pt',townName:'Demo',kind:'building_door',label:door.label!,hint:'推拉房门',doorRef:door,pickObjects:[group],markerObject:handle,x:cx+x,y,z,radius:2.85});
  }
  // Normalize the closed horizontal footprint about its actual mesh bounds. Several
  // shared voxel props have asymmetric origins or a chair tucked under the desktop.
  function place(name:string,node:THREE.Object3D,foot:number[],rotation=0,base=0,collisionHeight?:number){
    const [x,z,w,d]=foot;
    node.rotation.y=rotation;
    if(node instanceof THREE.Group)mergeStaticMeshesInGroup3D(node,new Set(node.children.filter(o=>o.userData.movable)),true);
    const bounds=new THREE.Box3().setFromObject(node),size=bounds.getSize(new THREE.Vector3());
    const quarterTurn=Math.abs(Math.sin(rotation))>.5;
    node.scale.set(quarterTurn?d/size.z:w/size.x,1,quarterTurn?w/size.x:d/size.z);
    bounds.setFromObject(node);
    const center=bounds.getCenter(new THREE.Vector3());
    const surfaces=furnitureSurfaces(node);
    const h=collisionHeight??node.userData.furnitureBodyHeight??estimateFurnitureHeight(bounds,surfaces);
    node.name=name;node.position.set(cx+x-center.x,y+base-bounds.min.y,z-center.z);parent.add(node);
    for(const surface of surfaces){
      surface.userData.furnitureGround=true;
      c.ground.push(surface);
    }
    if(h>=2.85)node.userData.galleryTallFitting=true;
    const under=collisionHeight===undefined?.08:0;
    const collider=makeObbCollider(cx+x,z,w/2,d/2,0,h,'gallery-apartment',y+base-under,y+base+h);
    c.colliders.push(collider);c.colliderByObject.set(node,collider);
    return node;
  }
  function movingFixture(name:string,id:string,label:string,foot:number[],rotation:number,asset:{group:THREE.Group;parts:MovingPart[]},kind:'cabinet'|'fridge'|'washer'='cabinet',base=0){
    for(const part of asset.parts)part.object.userData.movable=true;
    place(name,asset.group,foot,rotation,base);
    if(!asset.parts.length)return;
    const [x,z,w,d]=foot, nx=Math.sin(rotation),nz=Math.cos(rotation);
    const ax=cx+x+nx*(w/2+.13),az=z+nz*(d/2+.13);
    const refs=asset.parts.map((part,i)=>{
      const door:ProximityAutoDoor3D={id:`gallery-${id}-${room}-${i}`,label,mode:'manual',interactionKind:kind,
        worldX:ax,worldY:y,worldZ:az,triggerRadius:2.9,openT:0,applyOpenT:part.move};
      c.doors.push(door);return {label:part.label,door,handle:part.handle};
    });
    refs[0].door.furnitureParts=refs;
    c.points.push({id:`gallery-${id}-${room}-pt`,townName:'Demo',kind:'building_door',label:`${room} 室${label}`,hint:kind==='washer'?'开合洗衣机上盖':'选择柜门或抽屉',doorRef:refs[0].door,
      furnitureBody:{object:asset.group,collider:c.colliderByObject.get(asset.group)!},
      x:ax,y,z:az,markerObject:asset.parts.length===1?asset.parts[0].handle:undefined,markerY:y+1.4,radius:2.9,pickObjects:asset.parts.map(part=>part.object)});
  }

  finish('Apartment_entry_floor','entry',p.bathEast+.12,right-.15,-.95,p.front-.14,.055,c.tile);
  finish('Bathroom_tile','bath',left+.15,p.bathEast-.12,p.livingWall+.12,p.front-.14,.065,c.tile);
  finish('Bathroom_shower_tray','shower',left+.15,p.showerEast,p.livingWall+.12,p.showerFront,.12,c.deck);
  finish('Apartment_balcony_deck','balcony',p.balconyWest,right,p.back,p.balconyFront,.045,c.deck);
  const halfPartition=p.partitionThickness/2;
  const guardStart=p.balconyWest+halfPartition,sideFace=right-p.shellThickness/2;
  c.guard('Apartment_balcony_guard',sideFace-guardStart,1.38,.17,cx+(guardStart+sideFace)/2,y+.045,p.back+.085);
  const balcony=p.balcony,bz=p.balconyFront,bh=3.62;
  // The transverse walls own both corners. The return butts against their
  // inside faces. All three form the facade and run the full storey height.
  partition('Apartment_balcony_return',false,p.balconyWest,p.back+p.shellThickness/2,bz-halfPartition,0,p.storey);
  partition('Apartment_balcony_wall',true,bz,p.balconyWest-halfPartition,balcony.x-balcony.width/2,0,p.storey);
  partition('Apartment_balcony_wall',true,bz,balcony.x+1.5*balcony.width,sideFace,0,p.storey);
  partition('Apartment_balcony_lintel',true,bz,balcony.x-balcony.width/2,balcony.x+1.5*balcony.width,bh,p.storey);
  const fixedPanel=slidingPanel(balcony.width,bh,'glass',metal,glass);
  const fixed=fixedPanel.group;fixed.remove(fixedPanel.handle);
  fixed.name='Apartment_balcony_fixed_glass';fixed.position.set(cx+balcony.x+balcony.width,y,bz+.018);parent.add(fixed);
  fixed.userData.galleryPartition=true;
  const fixedCollider=makeObbCollider(fixed.position.x,bz,balcony.width/2,.07,0,bh,'gallery-apartment',y-.08,y+bh);
  c.colliders.push(fixedCollider);c.colliderByObject.set(fixed,fixedCollider);
  slider('balcony','Apartment_balcony_door','阳台门',balcony.x,bz,balcony.width,bh,true,'glass',-.14);
  place('Building_outdoor_ac',createOutdoorAirConditioner(),f.condenser,-Math.PI/2,.05);
  const [washX,washZ,washW,washD]=f.washer;
  movingFixture('Apartment_balcony_washer','washer','洗衣机',f.washer,Math.PI/2,compactWasher(washD,washW),'washer',.045);
  // A supply valve on the return wall feeds the washer; the basin drains at the rear corner.
  const wallFace=p.balconyWest+.12;
  add('Apartment_washer_tap',.24,.11,.12,cx+wallFace+.12,y+2.04,washZ,metal);
  add('Apartment_washer_feed',.065,.56,.065,cx+wallFace+.20,y+1.50,washZ,metal);
  add('Apartment_washer_drain',.25,.02,.22,cx+washX,y+.05,washZ+washD/2+.13,metal);

  const L=p.living,lz=p.livingWall;
  partition('Bathroom_front_wall',true,lz,left,p.bathEast);
  const livingSwitchWall=partition('Apartment_living_wall',true,lz,p.bathEast,L.x-L.width/2);
  partition('Apartment_living_wall',true,lz,L.x+L.width/2,right);
  partition('Apartment_living_lintel',true,lz,L.x-L.width/2,L.x+L.width/2,3.5);
  slider('living','Apartment_living_door','起居障子门',L.x,lz,L.width,3.5,true,'shoji',-.19);
  const B=p.bath,S=p.shower;
  const bathSwitchWall=partition('Bathroom_side_wall',false,p.bathEast,lz,B.z-B.width/2);
  partition('Bathroom_side_wall',false,p.bathEast,B.z+B.width/2,p.front);
  partition('Bathroom_door_lintel_wall',false,p.bathEast,B.z-B.width/2,B.z+B.width/2,3.3);
  slider('bathroom','Bathroom_door','卫浴门',p.bathEast,B.z,B.width,3.3,false,'wood',-.19);
  partition('Bathroom_shower_partition_wall',true,p.showerFront,left+.15,p.showerEast,.12,3.52,.09,glass);
  partition('Bathroom_shower_side_screen',false,p.showerEast,S.z+S.width/2,p.showerFront,.12,3.52,.09,glass);
  for(const x of [left+.18,p.showerEast])part('Bathroom_shower_frame',.10,3.5,.1,x,.1,p.showerFront,metal,false);
  for(const [x,z,w,d] of [[(left+.15+p.showerEast)/2,p.showerFront,p.showerEast-left-.15,.095],[p.showerEast,(lz+p.showerFront)/2,.095,p.showerFront-lz]]){
    part('Bathroom_shower_track',w,.10,d,x,3.46,z,metal,false);
  }
  slider('shower','Bathroom_shower_door','淋浴门',p.showerEast,S.z,S.width,3.48,false,'glass',.13);
  add('Bathroom_drain',.32,.02,.32,cx-6.4,y+.122,-4.25,metal);
  add('Bathroom_shower_pipe',.09,2.22,.10,cx-7.2,y+.78,-3.85,metal);
  add('Bathroom_shower_arm',.6,.09,.10,cx-6.95,y+2.96,-3.85,metal);
  add('Bathroom_shower_head',.40,.12,.45,cx-6.67,y+2.86,-3.85,metal);
  const bathCeiling=add('Bathroom_ceiling',p.bathEast-left,.08,p.front-lz,cx+(left+p.bathEast)/2,y+ceiling-.08,(p.front+lz)/2,wall);
  bathCeiling.userData.noGround=true;
  place('Bathroom_toilet',createInteriorToilet(),f.toilet,Math.PI/2,.065);
  place('Bathroom_sink',createInteriorSink(),f.vanity,Math.PI,.065);
  add('Bathroom_mirror_frame',f.vanity[2],1.36,.06,cx+f.vanity[0],y+1.56,p.front-.17,metal);
  add('Bathroom_mirror',f.vanity[2]-.12,1.24,.035,cx+f.vanity[0],y+1.62,p.front-.215,mirrorGlass);

  const doorFinish=cabinetFinish(home.wood),fridgeFinish=cabinetFinish(home.fridge,false);
  movingFixture('Apartment_entry_cabinet','shoes','玄关鞋柜',f.shoes,Math.PI/2,cabinet(f.shoes[3],ceiling-.025,f.shoes[2],true,doorFinish));
  movingFixture('Apartment_wardrobe','linen','衣物柜',f.wardrobe,Math.PI,cabinet(f.wardrobe[2],ceiling-.025,f.wardrobe[3],false,doorFinish));
  const k=p.kitchen,units:[Appliance,number,number,string,string][]=[
    ['range',k.back,k.rangeEnd,'Apartment_kitchen_range','双头灶'],
    ['prep',k.rangeEnd,k.prepEnd,'Apartment_kitchen_prep','备餐柜'],
    ['sink',k.prepEnd,k.sinkEnd,'Apartment_kitchen_sink','厨房水槽'],
    ['fridge',k.sinkEnd,k.fridgeEnd,'Apartment_fridge','冰箱'],
    ['pantry',k.fridgeEnd,k.front,'Apartment_kitchen_end_cabinet','窄边柜'],
  ];
  for(const [kind,lo,hi,name,label] of units){
    movingFixture(name,kind,label,[k.x,(lo+hi)/2,k.width,hi-lo],-Math.PI/2,kitchenModule(kind,hi-lo,k.width,doorFinish,fridgeFinish),kind==='fridge'?'fridge':'cabinet');
  }
  function accent(name:string,node:THREE.Group,x:number,base:number,z:number,rotation=0){
    node.name=name;node.position.set(cx+x,y+base,z);node.rotation.y=rotation;parent.add(node);
  }
  if(home.countertop)accent('Apartment_'+home.countertop,createCountertopAppliance(home.countertop,home.pottery),k.x+.20,1.38,k.rangeEnd+.52,-Math.PI/2);
  if(home.microwave)accent('Apartment_microwave',createCountertopAppliance('microwave',home.pottery),k.x+.04,3,(k.sinkEnd+k.fridgeEnd)/2,-Math.PI/2);
  if(home.coatRack){
    const pegs=home.coatRack==='pegs';
    // Hooks fit against the entry wall. The free-standing rail needs floor space
    // on both sides, so it occupies the solid rear-wall bay beside the desk.
    const footprint=pegs?[1.06,2.73,1.48,.24]:[-.91,-16.40,1.30,.67];
    const rack=place('Apartment_coat_rack',residentCoatRack(home),footprint,pegs?Math.PI:0,pegs?1.27:0);
    if(pegs)rack.userData.galleryFrontFitting=true;
  }
  if(home.bookTiers)place('Apartment_bookcase',residentBookcase(home),[-6.27,-16.5,1.84,.65]);
  if(home.hamper)place('Apartment_laundry_basket',residentHamper(home),[.74,-14.48,.78,.65],0,.045);
  const [bedX,bedZ,bedLength,doubleWidth]=f.bed;
  const sideX=home.eastBed?-1:1; // Reflect the sleeping and sitting furniture about the central aisle.
  const bedWidth=home.singleBed?2.3:doubleWidth;
  place('Apartment_bed',createVoxelDoubleBed(home.quilt,{platform:home.platformBed,single:home.singleBed,weave:home.weave}),[sideX*bedX,bedZ,bedLength,bedWidth],sideX*Math.PI/2);
  const [standX,,standWidth]=f.nightstand,standDepth=home.bedsideNorth?1.12:.85;
  const standZ=bedZ+(home.bedsideNorth?-1:1)*(bedWidth/2+standDepth/2+.08);
  place('Apartment_nightstand',createVoxelNightstandWithLamp(),[sideX*standX,standZ,standWidth,standDepth],sideX*Math.PI/2);
  const deskModel=createVoxelStudyDeskSet(home.desk,{width:home.deskWidth,depth:home.deskDepth,frame:home.deskFrame,underDeskTower:home.floorTower},home.deskChair);
  dressStudyDesk(deskModel,home);
  // Keep the rear edge aligned under the window. The chair projects .56 beyond the tabletop.
  const totalDepth=home.deskDepth+.56;
  const desk=place('Apartment_desk',deskModel,[f.desk[0],f.desk[1]+(totalDepth-f.desk[3])/2,home.deskWidth,totalDepth]);
  desk.userData.computerRoom=room;
  desk.userData.deskCollider=c.colliderByObject.get(desk);
  const [sofaX,sofaCenter,sofaDepth]=f.sofa,sofaLength=home.sofaLength,sofaZ=sofaCenter+home.sofaOffset;
  const cushionHeight=8*.08,frontEdge=sofaX-sofaDepth/2;
  place('Apartment_sofa',createVoxelLoungeSofa(Math.round(sofaLength/.08)*.08,home.fabric,home.timberArms,home.sofaPillow),[sideX*sofaX,sofaZ,sofaDepth,sofaLength],-sideX*Math.PI/2,0,cushionHeight);
  // Above the cushion only the five-voxel arms
  // and tapered back obstruct the sightline from the tea-table aisle.
  const armWidth=5*.08,backDepth=sofaDepth*5/20;
  function sofaRail(x:number,z:number,width:number,depth:number,top:number){
    c.colliders.push(makeObbCollider(cx+sideX*x,z,width/2,depth/2,0,top-cushionHeight,'gallery-apartment',y+cushionHeight,y+top));
  }
  sofaRail(sofaX+(sofaDepth-backDepth)/2,sofaZ,backDepth,sofaLength-4*.08,16*.08);
  for(const side of [-1,1])sofaRail(sofaX,sofaZ+side*(sofaLength-armWidth)/2,sofaDepth*18/20,armWidth,11*.08);
  const tableX=f.table[0],tableZ=f.table[1]+home.sofaOffset;
  for(const side of [-1,1]){
    const sofaEnd=sofaZ+side*(sofaLength/2+.25);
    const clearOfTable=tableZ+side*(home.tableLength/2+1.12);
    // Seat cushions occupy voxel layers 6 and 7. Approach each from its own
    // end of the coffee table, where there is room to turn on standing up.
    registerDemoSeat(c.root,{id:`gallery-sofa-${room}-${side<0?'north':'south'}`,label:`${room} 室沙发 · ${side<0?'北座':'南座'}`,
      x:cx+sideX*(sofaX-sofaDepth*.075),y:y+cushionHeight,z:sofaZ+side*sofaLength*.21,facing:-sideX*Math.PI/2,
      approachX:cx+sideX*(frontEdge-1.24),approachZ:side<0?Math.min(sofaEnd,clearOfTable):Math.max(sofaEnd,clearOfTable)});
  }
  if(home.rug)accent('Apartment_rug',residentRug(home),sideX*4.65,.024,sofaZ);
  place('Apartment_coffee_table',residentTable(home),[sideX*tableX,tableZ,home.tableWidth,home.tableLength],0,home.rug ? .048 : .006);
  // Both wall bays are above furniture and clear of the end units' side windows.
  if(home.wall)accent('Apartment_side_art',wallDecoration(home.wall,home),sideX*(right-.15-(home.wall==='shelf'?.22:.06)),2.36,sofaZ+.45,-sideX*Math.PI/2);
  if(home.bedsidePrint)accent('Apartment_side_art',wallDecoration('print',home),sideX*(left+.21),2.15,f.bed[1],sideX*Math.PI/2);
  return {livingSwitchWall,bathSwitchWall};
}
