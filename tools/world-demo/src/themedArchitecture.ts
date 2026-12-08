import {mountRaisedLetters} from '../../../src/world3d/signage/raisedLetters';
import { registerMapArea } from './demoFloorPlans';
import * as THREE from 'three';
import { createVoxelDoubleBed, createVoxelBookshelf, createVoxelPottedPlant, createVoxelStudyDeskSet, createVoxelKitchenRangeUnit } from '../../../src/world3d/voxelProps3D';
import { createRestaurantDiningTable } from '../../../src/world3d/interiors/restaurantFurniture3D';
import { makeObbCollider, type TownCollider, type ProximityAutoDoor3D, type TownInteractPoint } from '../../../src/world3d/townTypes';
import { voxelFrontFacade, voxelGabledRoof, voxelRoundTower, voxelNeonTowerFront } from './themedVoxels';
import { createVoxelLetterSign } from '../../../src/world3d/storefrontSign3D';
import { cameraFacingWall, createCutawayFader } from './cameraCutaway';

/** Original small districts. The first building is walkable; the companion is a landmark. */
export type ArchitecturalTheme = 'rural' | 'medieval' | 'cyberpunk' | 'modern';
const themes = {
  rural: { wall:0xd8c6a3, roof:0x825744, timber:0x665046, floor:0xb08c68, ground:0xa8b89a, glass:0xa8cbca },
  medieval: { wall:0xd0c4a3, roof:0x80504a, timber:0x514038, floor:0x927454, ground:0xa5a398, glass:0xb8c9b6 },
  cyberpunk: { wall:0x354451, roof:0x273543, timber:0x1d2a3b, floor:0x69777a, ground:0x626f78, glass:0x88c9d6 },
  modern: { wall:0xdddcd2, roof:0x374d51, timber:0x5a7371, floor:0xb9a48a, ground:0xb2c0b6, glass:0xa3ced0 },
} satisfies Record<ArchitecturalTheme, Record<string,number>>;

export function buildThemedArchitecture(theme:ArchitecturalTheme):THREE.Group {
 const p=themes[theme], root=new THREE.Group();root.name=`Original_${theme}_district`;
 const colliders:TownCollider[]=[],doors:ProximityAutoDoor3D[]=[],points:TownInteractPoint[]=[];
 Object.assign(root.userData,{demoColliders:colliders,demoDoors:doors,demoInteractables:points,demoNpcs:[],previewCameraOccluders:[]});
 const mats={wall:new THREE.MeshLambertMaterial({color:p.wall}),roof:new THREE.MeshLambertMaterial({color:p.roof}),wood:new THREE.MeshLambertMaterial({color:p.timber}),floor:new THREE.MeshLambertMaterial({color:p.floor}),ground:new THREE.MeshLambertMaterial({color:p.ground}),glass:new THREE.MeshLambertMaterial({color:p.glass,transparent:true,opacity:.38,depthWrite:false}), neon:new THREE.MeshBasicMaterial({color:theme==='cyberpunk'?0x47eff4:0xffe9a3}),pink:new THREE.MeshBasicMaterial({color:0xff589f}),stone:new THREE.MeshLambertMaterial({color:0x8c9190}),grass:new THREE.MeshLambertMaterial({color:0x7da379})};
 const add=(name:string,w:number,h:number,d:number,x:number,y:number,z:number,mat:THREE.Material,parent:THREE.Object3D=root)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);o.name=name;o.position.set(x,y+h/2,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o};
 const solid=(name:string,w:number,h:number,d:number,x:number,y:number,z:number,mat:THREE.Material)=>{const m=add(name,w,h,d,x,y,z,mat);colliders.push(makeObbCollider(x,z,w/2,d/2,0,h,theme,y-.1,y+h));return m};
 add('district_ground',110,.25,100,0,-.25,0,mats.ground);
 add('walkable_lane',110,.08,10,0,0,23,mats.stone);
 // The first building is fully furnished and can be entered through its own door.
 const cx=-16,w=24,d=16,h=8,z=-2,front=z+d/2, roofParts:THREE.Object3D[]=[],frontParts:THREE.Object3D[]=[];
 add('interior_floor',w,.2,d,cx,-.2,z,mats.floor);
 for(let x=cx-w/2+1;x<cx+w/2;x+=2)add('floor_plank',.045,.012,d-.2,x,.005,z,mats.wood);
 const backWall=solid('rear_wall',w,h,.35,cx,0,z-d/2,mats.wall),leftWall=solid('left_wall',.35,h,d,cx-w/2,0,z,mats.wall),rightWall=solid('right_wall',.35,h,d,cx+w/2,0,z,mats.wall);
 const frontWall=(width:number,x:number)=>{const m=solid('front_wall',width,h,.35,x,0,front,mats.wall);frontParts.push(m)};
 frontWall(9,cx-7.5);frontWall(11,cx+6.5);
 frontParts.push(add('door_lintel',4,h-4,.35,cx-1,4,front,mats.wall));
 const facade=voxelFrontFacade(p.wall,theme);facade.position.set(cx,0,front+.01);root.add(facade);frontParts.push(facade);
 // Projecting blocks give the facade real depth rather than just a pixel texture.
 for(const side of [-1,1])for(let course=0;course<8;course++){
   const block=add('voxel_corner_block',course%2?1:.65,.55,.4,cx+side*(w/2-.3),course,front+.25,theme==='modern'?mats.wall:theme==='cyberpunk'?mats.roof:mats.stone);
   frontParts.push(block);
 }
 for(const x of [cx-8,cx+7]){frontParts.push(add('window_frame',4.2,3,.16,x,2.1,front+.21,mats.wood));frontParts.push(add('window_glass',3.8,2.6,.05,x,2.3,front+.3,mats.glass));frontParts.push(add('window_mullion',.12,2.8,.08,x,2.2,front+.34,mats.wood))}
 for(const x of [cx-8,cx+7]){
   frontParts.push(add('voxel_window_sill',4.8,.3,.65,x,1.8,front+.34,mats.wood));
   for(const side of [-1,1])for(let y=0;y<3;y++)frontParts.push(add('voxel_window_corner',.35,.35,.35,x+side*2.05,2.15+y*1.2,front+.37,mats.wood));
 }
 const hinge=new THREE.Group();hinge.position.set(cx-3,0,front);root.add(hinge);frontParts.push(hinge);
 add('entry_door',3.75,3.85,.2,1.875,0,0,mats.wood,hinge);add('door_handle',.17,.17,.15,3.3,1.8,.16,mats.neon,hinge);
 const dc=makeObbCollider(cx-1,front,2,.22,0,4,theme,-.1,4);colliders.push(dc);
 const id=`${theme}-door`;const door:ProximityAutoDoor3D={id,mode:'manual',label:'🚪 打开建筑',worldX:cx-1,worldY:0,worldZ:front,triggerRadius:3,openT:0,isOpen:false,swingDir:1,normalX:0,normalZ:1,collider:dc,applyOpenT:(t,dir)=>{hinge.rotation.y=1.42*dir*t}};
 doors.push(door);points.push({id:`${id}-point`,townName:'Demo',kind:'building_door',label:'🚪 建筑入口',hint:'开关门',doorRef:door,pickObjects:[hinge],markerObject:hinge.getObjectByName('door_handle'),x:cx-1,y:0,z:front,radius:2.8});
 const furnishing=(name:string,object:THREE.Object3D,x:number,z:number,hw:number,hd:number,height:number)=>{object.name=name;object.position.set(x,0,z);root.add(object);
  const bodyHeight=object.userData.furnitureBodyHeight??height;
  const solid=makeObbCollider(x,z,hw,hd,0,bodyHeight,theme,-.1,bodyHeight);colliders.push(solid);
  if(object.getObjectByName('Study_computer'))object.userData.deskCollider=solid;};
 furnishing('bed',createVoxelDoubleBed(theme==='cyberpunk'?'azure':'mint'),cx+7,z-4,1.9,2.2,1.3);
 furnishing('bookshelf',createVoxelBookshelf(3),cx-8,z-d/2+.72,1.5,.6,3.04);
 furnishing('dining_table',createRestaurantDiningTable(4),cx+4,z+2,2.5,2.2,1.6);
 furnishing('work_desk',createVoxelStudyDeskSet(),cx-8,z+.5,1.45,.8,1.4);
 furnishing('kitchen',createVoxelKitchenRangeUnit(),cx-3,z-6.5,2,.6,1.6);
 const plant=createVoxelPottedPlant();plant.position.set(cx+10,0,front+2);root.add(plant);
 // Each theme has a recognisable silhouette, not just a recoloured shell.
 if(theme==='rural'||theme==='medieval'){
  const roof=voxelGabledRoof(p.wall,p.roof);roof.position.set(cx,h,z);root.add(roof);roofParts.push(roof);
  for(const x of [cx-10,cx-5,cx,cx+5,cx+10]){const post=add('exposed_timber',.28,h,.22,x,0,front+.22,mats.wood);frontParts.push(post)}
  for(const y of [3.7,7.6])frontParts.push(add('timber_crossbeam',w,.23,.24,cx,y,front+.22,mats.wood));
  // Farmhouse porch or projecting inn canopy.
  for(const x of [cx-4,cx+3])solid('porch_post',.25,6,.25,x,0,front+3.1,mats.wood);
  const awning=add('porch_roof',9,.25,4.2,cx-.5,6,front+2.35,mats.roof);roofParts.push(awning);
  if(theme==='rural'){
    roofParts.push(add('stone_chimney',2,5,2,cx+7,h+1,z-4,mats.stone));
    roofParts.push(add('chimney_cap',2.5,.3,2.5,cx+7,h+6,z-4,mats.roof));
  }
  if(theme==='medieval')for(const side of [-1,1]){
    const brace=add('diagonal_timber_brace',.22,4.2,.25,cx+side*4,3.7,front+.25,mats.wood);
    brace.rotation.z=side*.72;frontParts.push(brace);
  }
  if(theme==='medieval'){
    roofParts.push(add('inn_overhanging_upper_storey',7,2.3,2,cx+7,6,front+.7,mats.wall));
    frontParts.push(add('inn_upper_beam',7.3,.22,.25,cx+7,5.95,front+1.8,mats.wood));
    for(const x of [cx+4,cx+7,cx+10])frontParts.push(add('inn_upper_post',.22,2.2,.25,x,6,front+1.8,mats.wood));
  }
 } else if(theme==='modern'){
  roofParts.push(add('cantilever_roof',w+4,.35,d+3,cx,h,z,mats.roof));
  roofParts.push(add('raised_studio',11,3.5,8,cx+5,h+.35,z-3,mats.wall));
  roofParts.push(add('studio_roof',13,.25,9,cx+5,h+3.85,z-3,mats.roof));
  for(let i=0;i<4;i++)roofParts.push(add('studio_voxel_window',1.5,1.8,.14,cx+1.8+i*2.1,h+1,z+1.05,mats.glass));
  for(let x=cx-12;x<=cx+12;x+=2)roofParts.push(add('roof_edge_voxel',1.75,.35,.55,x,h+.35,front+.8,mats.roof));
  for(const x of [cx-10,cx+10])solid('terrace_column',.3,6,.3,x,0,front+3,mats.wood);
  roofParts.push(add('terrace_canopy',w+1,.25,4,cx,6,front+2.25,mats.roof));
 } else {
  roofParts.push(add('tiered_roof',w+1,.35,d+1,cx,h,z,mats.roof));
  roofParts.push(add('roof_studio',12,4,9,cx+4,h+.35,z-3,mats.wall));
  roofParts.push(add('roof_studio_cap',13,.25,10,cx+4,h+4.35,z-3,mats.roof));
  for(let x=cx-12;x<=cx+12;x+=2)roofParts.push(add('roof_edge_voxel',1.6,.4,.55,x,h+.35,front+.25,mats.roof));
  for(let i=0;i<3;i++)roofParts.push(add('roof_vent_voxel',1,.7,1,cx-8+i*1.3,h+.35,z-5,mats.stone));
  const roofSign=createVoxelLetterSign('霓虹',7,2.5,0xff66c4,.6);roofSign.name='Rooftop_neon_letters';roofSign.position.set(cx+4,h+6,z+1);root.add(roofSign);roofParts.push(roofSign);
  for(const side of [-1,1])roofParts.push(add('Neon_rooftop_support',.18,3,.18,cx+4+side*3,h+4.5,z+1,mats.wood));
  roofParts.push(add('Neon_rooftop_rail',7,.18,.2,cx+4,h+5,z+1,mats.wood));
  frontParts.push(add('neon_fascia',19,.18,.3,cx,7.25,front+.36,mats.neon));
  frontParts.push(add('neon_vertical',.25,5,.25,cx+10,1.4,front+.38,mats.pink));
  for(const x of [cx-7,cx+5])frontParts.push(add('neon_window_sill',4,.14,.15,x,1.9,front+.4,mats.pink));
  // A projecting sign, asymmetric awning and rounded side pod break up the silhouette.
  frontParts.push(add('neon_sign_back',9,1.55,.35,cx-1,5.55,front+.45,mats.roof));
  const sign=mountRaisedLetters(root,'夜航  NEON  24',cx-1,6.325,front+.625,8.4,.95,0,0x8af8ff);
  sign.name='neon_shop_sign';sign.material.emissive.setHex(0x287476);frontParts.push(sign);
  const canopy=add('neon_entry_canopy',8,.26,3.3,cx-1,5.2,front+1.9,mats.roof);roofParts.push(canopy);
  frontParts.push(add('canopy_light',8,.13,.16,cx-1,5.07,front+3.4,mats.pink));
  const pod=voxelRoundTower('cyberpunk',p.wall,p.roof,p.glass);pod.position.set(cx+13,0,z-1);root.add(pod);
  colliders.push(makeObbCollider(cx+13,z-1,3.5,3.5,0,6,theme,0,6));
 }
 // Companion landmark: distinct tapered, cylindrical, stepped or angular geometry.
 const lx=19,lz=-3;
 if(theme==='rural'||theme==='medieval'){
  const tower=voxelRoundTower(theme,p.wall,p.roof,p.glass);tower.position.set(lx,0,lz);root.add(tower);
  if(theme==='rural'){
   const hub=new THREE.Group();hub.name='Windmill_hub';hub.position.set(lx,10,lz+5.8);root.add(hub);
   for(let i=0;i<4;i++){const blade=add('windmill_sail',1.4,9,.2,0,0,0,mats.wood,hub);blade.position.y=5;const g=new THREE.Group();hub.add(g);hub.remove(blade);g.add(blade);g.rotation.z=i*Math.PI/2;add('sail_cloth',2.2,5,.1,.7,2.5,.12,mats.wall,g)}
  }else{for(let i=0;i<10;i++){const a=i*Math.PI/5;add('tower_battlement',1.8,1.1,1.8,lx+Math.cos(a)*5.5,13,lz+Math.sin(a)*5.5,mats.stone)}}
  colliders.push(makeObbCollider(lx,lz,6.4,6.4,0,14,theme,0,14));
 } else if(theme==='cyberpunk') {
  for(let i=0;i<3;i++){const ww=20-i*4,dd=16-i*3;solid('stepped_tower',ww,7,dd,lx,7*i,lz,mats.wall);add('tower_band',ww+.3,.35,dd+.3,lx,7*i+6.2,lz,mats.neon);
   const panels=voxelNeonTowerFront(ww);panels.position.set(lx,7*i,lz+dd/2);root.add(panels);
  }
  add('projecting_sign',3,8,.4,lx+10,5,lz+8.3,mats.pink);add('roof_antenna',.35,6,.35,lx,21,lz,mats.wood);
 } else {
  const tower=voxelRoundTower('modern',p.wall,p.roof,p.glass);tower.position.set(lx,0,lz);root.add(tower);
  colliders.push(makeObbCollider(lx,lz,8,8,0,22,theme,0,22));
 }
 for(const x of [-41,39]){const plant=createVoxelPottedPlant();plant.position.set(x,0,13);root.add(plant)}
 // Small landscape elements make each district read as a place, while keeping
 // the central 5-unit-wide entrance route free of furniture and colliders.
 if(theme==='rural'){
  add('garden_soil',12,.12,9,-36,.02,0,mats.wood);
  for(let row=0;row<3;row++)for(let column=0;column<4;column++){
    const x=-40+column*2.5,z=-3+row*2.5;add('vegetable_garden',1,.4,1,x,.1,z,mats.grass);add('vegetable_garden_top',.55,.35,.55,x,.5,z,mats.grass);
  }
  for(let x=-42;x<=-30;x+=3)add('garden_fence_post',.2,1.5,.2,x,0,5,mats.wood);
  for(const y of [.45,1.1])add('garden_fence_rail',12,.15,.18,-36,y,5,mats.wood);
 }else if(theme==='medieval'){
  for(let i=0;i<8;i++)add('courtyard_stone',3.8,.04,1.3,-38+i*3.3,.09,16,mats.wall);
  for(const x of [cx-5,cx+3]){add('lantern_bracket',.8,.15,.15,x,4,front+3.1,mats.wood);add('lantern',.45,.65,.45,x,3.3,front+3.2,mats.neon)}
 }else if(theme==='cyberpunk'){
  for(let i=0;i<6;i++)add('luminous_pavement_mark',3,.04,.15,-35+i*8,.09,18,i%2?mats.pink:mats.neon);
  for(const x of [cx-10,cx+10]){add('facade_pipe',.2,6,.2,x,0,front+.45,mats.stone);add('facade_pipe_bracket',.5,.15,.4,x,4,front+.35,mats.wood)}
  add('street_terminal',1.8,3,.8,-35,0,11,mats.wood);add('terminal_screen',1.4,1.5,.05,-35,1.1,11.43,mats.neon);
 }else{
  add('courtyard_lawn',13,.06,8,-36,.02,0,mats.grass);
  add('reflecting_pool_rim',10,.3,5,-36,0,1,mats.wall);
  add('reflecting_pool_water',9.5,.04,4.5,-36,.3,1,mats.glass);
  for(const x of [-41,-31])add('garden_column',.3,3,.3,x,0,-4,mats.wood);
  add('garden_pergola',10.4,.25,.35,-36,3,-4,mats.wood);
 }
 registerMapArea(root,{name:theme==='medieval'?'旅舍':'住宅',bounds:{minX:cx-w/2,maxX:cx+w/2,minZ:z-d/2,maxZ:front},ceiling:h,
   floors:[{label:'1F',y:0}]});
 const fade=createCutawayFader(),shadeProbe=new THREE.Vector3();
 root.userData.isCoveredAt=(world:THREE.Vector3)=>{
  const q=root.worldToLocal(shadeProbe.copy(world));
  return q.x>cx-w/2&&q.x<cx+w/2&&q.z>z-d/2&&q.z<front&&q.y<h;
 };
 root.userData.updateInterior=(world:THREE.Vector3,cameraWorld:THREE.Vector3,dt:number)=>{const q=root.worldToLocal(world.clone()),c=root.worldToLocal(cameraWorld.clone());const inside=q.x>cx-w/2&&q.x<cx+w/2&&q.z>z-d/2&&q.z<front&&q.y<h;
  const side=inside?cameraFacingWall(q,c,{minX:cx-w/2,maxX:cx+w/2,minZ:z-d/2,maxZ:front}):null,targets=new Map<THREE.Object3D,number>();
  for(const o of roofParts)targets.set(o,inside&&c.y>h?0:1);for(const o of frontParts)targets.set(o,side==='front'?0:1);
  targets.set(backWall,side==='back'?0:1);targets.set(leftWall,side==='left'?0:1);targets.set(rightWall,side==='right'?0:1);fade(targets,dt);
 };
 root.userData.disposePreview=fade.clear;
 return root;
}
