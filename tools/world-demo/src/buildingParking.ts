import * as THREE from 'three';
import {streetApronDepth,streetEntries} from './glassTower/plan';

export type ParkingSide='front'|'back'|'left'|'right';
export interface ParkingOptions {front:boolean;back:boolean;left:boolean;right:boolean;count:number}
export type ParkingSettings=Record<string,ParkingOptions>;
export interface ParkingRect {minX:number;maxX:number;minZ:number;maxZ:number}
type ParkingEntrance=number|{center:number;width:number};
export interface ParkingTarget {id:string;label:string;bounds:ParkingRect;frontDoors?:ParkingEntrance[];backDoors?:ParkingEntrance[]}
export interface ParkingPlan {target:string;side:ParkingSide;rect:ParkingRect}
export const EMPTY_PARKING:ParkingOptions={front:false,back:false,left:false,right:false,count:2};
export const DEFAULT_PARKING:ParkingSettings={'architecture:hotel':{...EMPTY_PARKING,front:true,back:true,count:4}};
const BAY_WIDTH=7,BAY_LENGTH=14,GAP=.6,BACK_GAP=2,DOOR_CLEAR=6.8;
const HOTEL_ROW_AISLE=8;
/** All walk-in facades share this street-facing building line. */
export const ARCHITECTURE_FRONT_Z=15.98;
export const commercialSiteBounds:ParkingRect={minX:-100,maxX:100,minZ:-76,maxZ:76};
export const architectureBuildingZ=(depth:number)=>ARCHITECTURE_FRONT_Z-depth*.94/2;
const intersects=(a:ParkingRect,b:ParkingRect)=>a.minX<b.maxX&&a.maxX>b.minX&&a.minZ<b.maxZ&&a.maxZ>b.minZ;

/** Named targets use world-local footprints; plots stay outside structures and clear of entries. */
export function parkingTargets(scene:string,corridorWidth=6.4):ParkingTarget[]{
 if(scene==='architecture')return [
  {id:'architecture:hotel',label:'酒店',bounds:{minX:-29.68,maxX:11.68,minZ:-15.98,maxZ:15.98},frontDoors:[-9],backDoors:[-9]},
  {id:'architecture:restaurant',label:'饭店',bounds:{minX:-111.92,maxX:-78.08,minZ:ARCHITECTURE_FRONT_Z-30*.94,maxZ:ARCHITECTURE_FRONT_Z},frontDoors:[-95],backDoors:[-95+33.84*.26]},
  {id:'architecture:poke_mart',label:'商店',bounds:{minX:-66.16,maxX:-39.84,minZ:ARCHITECTURE_FRONT_Z-26*.94,maxZ:ARCHITECTURE_FRONT_Z},frontDoors:[-53],backDoors:[-53]},
  // Approved villa includes the wider main house and its right-hand garage wing.
  {id:'architecture:house',label:'住宅',bounds:{minX:37-30*.94*1.2/2,maxX:37+30*.94*1.2*(.5+6/16),minZ:ARCHITECTURE_FRONT_Z-28*.94,maxZ:ARCHITECTURE_FRONT_Z},frontDoors:[37-30*.94*1.2/2+30*.94*1.2*5.05/16,37-30*.94*1.2/2+30*.94*1.2*19/16]},
  {id:'architecture:tower',label:'摩天大楼',bounds:{minX:68.5,maxX:103.5,minZ:-16,maxZ:16},frontDoors:[86]},
 ];
 if(scene==='gallery-apartment')return [{id:'gallery-apartment:building',label:'外廊公寓',bounds:{minX:-35,maxX:22.5,minZ:-17,maxZ:3+corridorWidth},frontDoors:[-11.35,3.65,18.65],backDoors:[-20]}];
 if(scene==='sunken-plaza')return [{id:'sunken-plaza:plaza',label:'广场地面',bounds:commercialSiteBounds,frontDoors:[0]}];
 if(scene==='tower')return [{id:'tower:building',label:'现代玻璃大楼',bounds:commercialSiteBounds,
   frontDoors:streetEntries.map(({x,width})=>({center:2*x+commercialSiteBounds.minX,width:2*(width+1.2)})),backDoors:[0]}];
 if(scene==='bridged')return [
  {id:'bridged:left',label:'左侧塔楼',bounds:{minX:-33.5,maxX:-9.5,minZ:-9.5,maxZ:9.5},frontDoors:[-21.5]},
  {id:'bridged:right',label:'右侧塔楼',bounds:{minX:9.5,maxX:33.5,minZ:-9.5,maxZ:9.5},frontDoors:[21.5]},
 ];
 if(['rural','medieval','cyberpunk','modern'].includes(scene))return [
  {id:`${scene}:main`,label:scene==='medieval'?'旅舍':'主建筑',bounds:{minX:-28,maxX:-4,minZ:-10,maxZ:6},frontDoors:[-17]},
  {id:`${scene}:landmark`,label:scene==='rural'?'风车':'塔楼',bounds:{minX:themeLandmarkMin(scene),maxX:themeLandmarkMax(scene),minZ:-11,maxZ:5},frontDoors:[19]},
 ];
 return [];
}
function themeLandmarkMin(scene:string){return scene==='cyberpunk'?9:11}
function themeLandmarkMax(scene:string){return scene==='cyberpunk'?29:27}

/** Deterministic first-fit: a bay is omitted when it overlaps another plot or an entrance. */
export function planBuildingParking(targets:ParkingTarget[],settings:ParkingSettings,extraObstacles:ParkingRect[]=[],terrain?:ParkingRect){
 const planned:ParkingPlan[]=[],report:Record<string,Record<ParkingSide,{requested:number;placed:number}>>={};
 for(const target of targets){
  const config=settings[target.id]??EMPTY_PARKING,b=target.bounds;
  const count=Number.isFinite(config.count)?Math.max(1,Math.floor(config.count)):2;
  const sides:ParkingSide[]=['front','back','left','right'];
  report[target.id]=Object.fromEntries(sides.map(side=>[side,{requested:config[side]?count:0,placed:0}])) as Record<ParkingSide,{requested:number;placed:number}>;
  for(const side of sides){
   if(!config[side])continue;
   const alongX=side==='front'||side==='back',start=alongX?b.minX:b.minZ,end=alongX?b.maxX:b.maxZ,span=alongX?BAY_WIDTH:BAY_LENGTH;
   const doors=side==='front'?target.frontDoors:side==='back'?target.backDoors:undefined;
   let segments:[number,number][]=[[start,end]];
   for(const door of doors??[]){
    const {center,width}=typeof door==='number'?{center:door,width:DOOR_CLEAR}:door;
    const lo=center-width/2-.35,hi=center+width/2+.35;
    segments=segments.flatMap(([a,b])=>hi<=a||lo>=b?[[a,b]]:[[a,Math.max(a,lo)],[Math.min(b,hi),b]].filter(([l,r])=>r>l) as [number,number][]);
   }
   const candidates:number[]=[];for(const [a,b] of segments)for(let center=a+span/2;center<=b-span/2+1e-9;center+=span)candidates.push(center);
   candidates.sort((a,b2)=>Math.abs(a-(start+end)/2)-Math.abs(b2-(start+end)/2));
   const rows=target.id==='architecture:hotel'&&side==='front'?[0,1]:[0];
   for(const row of rows)for(const center of candidates){
    if(report[target.id][side].placed>=count)break;
    const x=side==='left'?b.minX-GAP-BAY_WIDTH/2:side==='right'?b.maxX+GAP+BAY_WIDTH/2:center;
    const z=side==='front'?b.maxZ+GAP+BAY_LENGTH/2+row*(BAY_LENGTH+HOTEL_ROW_AISLE):side==='back'?b.minZ-BACK_GAP-BAY_LENGTH/2:center;
    const rect={minX:x-BAY_WIDTH/2,maxX:x+BAY_WIDTH/2,minZ:z-BAY_LENGTH/2,maxZ:z+BAY_LENGTH/2};
    if(terrain&&(rect.minX<terrain.minX||rect.maxX>terrain.maxX||rect.minZ<terrain.minZ||rect.maxZ>terrain.maxZ))continue;
    if(targets.some(other=>other!==target&&intersects(rect,other.bounds))||extraObstacles.some(o=>intersects(rect,o))||planned.some(bay=>intersects(rect,bay.rect)))continue;
    planned.push({target:target.id,side,rect});report[target.id][side].placed++;
    if(report[target.id][side].placed>=count)break;
   }
  }
 }
 return {planned,report};
}

/** Replace only the preview parking overlay; all markings are walkable. */
export function applyBuildingParking(root:THREE.Group,scene:string,settings:ParkingSettings,corridorWidth=6.4){
 const old=root.getObjectByName('Configurable_building_parking');if(old){if(root.userData.groundSurfaces)root.userData.groundSurfaces=root.userData.groundSurfaces.filter((o:THREE.Object3D)=>o!==old);root.remove(old);old.traverse(o=>{const mesh=o as THREE.Mesh;if(mesh.isMesh){mesh.geometry.dispose();(Array.isArray(mesh.material)?mesh.material:[mesh.material]).forEach(m=>m.dispose())}})}
 const targets=parkingTargets(scene,corridorWidth),hasFront=targets.some(t=>settings[t.id]?.front)||(scene==='architecture'&&Boolean(root.getObjectByName('Front_yard_lawn')||root.getObjectByName('Home_parking_surface')));
 const hotelConfig=settings['architecture:hotel'],largeHotelLot=scene==='architecture'&&!!hotelConfig?.front&&hotelConfig.count>4;
 const architectureRoadZ=largeHotelLot?75:hasFront?50:33;
 const street=root.getObjectByName('Architecture_showcase_street');if(street)street.position.z=architectureRoadZ;
 const lane=root.getObjectByName('walkable_lane');if(lane)lane.position.z=hasFront?40:23;
 const towerRoad=root.getObjectByName('Tower_access_road');if(towerRoad){const initial=(towerRoad.userData.parkingOriginalZ??=towerRoad.position.z) as number;towerRoad.position.z=initial+(hasFront?16:0)}
 if(scene==='tower')root.userData.setStreetApproachDepth?.(streetApronDepth+(hasFront?8:0));
 const blocked:ParkingRect[]=[];
 if(scene==='architecture'){
  const road=architectureRoadZ;blocked.push({minX:-130,maxX:130,minZ:road-16.575,maxZ:road+16.575});
  if(hotelConfig?.front&&hotelConfig.back){const hotel=targets.find(t=>t.id==='architecture:hotel')!;
   blocked.push({minX:hotel.bounds.maxX,maxX:hotel.bounds.maxX+8,minZ:hotel.bounds.minZ-BACK_GAP-BAY_LENGTH,maxZ:road-16.575});
  }
  // The existing residential garden and parking are independently configurable.
  for(const name of ['Front_yard_lawn','Side_yard_lawn','Home_parking_surface'])for(const mesh of root.getObjectsByProperty('name',name)){
   root.updateMatrixWorld(true);const box=new THREE.Box3().setFromObject(mesh);blocked.push({minX:box.min.x,maxX:box.max.x,minZ:box.min.z,maxZ:box.max.z});
  }
 }
 if(['rural','medieval','cyberpunk','modern'].includes(scene)){const road=hasFront?40:23;blocked.push({minX:-55,maxX:55,minZ:road-5,maxZ:road+5});if(scene==='rural')blocked.push({minX:-42,maxX:-30,minZ:-5,maxZ:6});if(scene==='modern')blocked.push({minX:-43,maxX:-29,minZ:-5,maxZ:6})}
 if(scene==='gallery-apartment')for(const x of [-18,0,18])blocked.push({minX:x-.8,maxX:x+.8,minZ:3+corridorWidth+.3,maxZ:3+corridorWidth+1.9});
 // Include real ground-level obstacles that protrude beyond a building's
 // footprint (stairs, utilities and planters), not just the building boxes.
 for(const collider of (root.userData.demoColliders??[]) as {cx?:number;cz?:number;halfW?:number;halfD?:number;rotY?:number;minY?:number;maxY?:number}[]){
  if(collider.cx===undefined||collider.cz===undefined||collider.halfW===undefined||collider.halfD===undefined||(collider.minY??0)>1||(collider.maxY??1)<0)continue;
  const angle=collider.rotY??0,cos=Math.abs(Math.cos(angle)),sin=Math.abs(Math.sin(angle)),halfX=collider.halfW*cos+collider.halfD*sin,halfZ=collider.halfW*sin+collider.halfD*cos;
  const rect={minX:collider.cx-halfX,maxX:collider.cx+halfX,minZ:collider.cz-halfZ,maxZ:collider.cz+halfZ};
  if(targets.some(t=>rect.minX>=t.bounds.minX-.65&&rect.maxX<=t.bounds.maxX+.65&&rect.minZ>=t.bounds.minZ-.65&&rect.maxZ<=t.bounds.maxZ+.65))continue;
  blocked.push(rect);
 }
 const terrain=scene==='architecture'?{minX:-130,maxX:130,minZ:-100,maxZ:100}:['rural','medieval','cyberpunk','modern'].includes(scene)?{minX:-55,maxX:55,minZ:-50,maxZ:50}:scene==='gallery-apartment'?{minX:-55,maxX:55,minZ:-45.5,maxZ:39.5}:undefined;
 const {planned,report}=planBuildingParking(targets,settings,blocked,terrain);
 const group=new THREE.Group();group.name='Configurable_building_parking';group.userData.noGround=scene!=='sunken-plaza'&&scene!=='bridged';
 const paving=new THREE.MeshLambertMaterial({color:0x747e7c}),line=new THREE.MeshBasicMaterial({color:0xf5efdc}),stop=new THREE.MeshLambertMaterial({color:0xb0aba0});
 const box=(name:string,w:number,h:number,d:number,x:number,y:number,z:number,mat:THREE.Material)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.name=name;m.position.set(x,y+h*.5,z);m.receiveShadow=true;group.add(m)};
 const baseY=scene==='bridged'?.5:0;
 if(scene==='architecture'&&planned.some(b=>b.target==='architecture:hotel')){
  const hotel=targets.find(t=>t.id==='architecture:hotel')!,r=hotel.bounds;
  const front=planned.some(b=>b.target===hotel.id&&b.side==='front'),back=planned.some(b=>b.target===hotel.id&&b.side==='back');
  if(front){const z0=r.maxZ+GAP,z1=z0+BAY_LENGTH+(largeHotelLot?BAY_LENGTH+HOTEL_ROW_AISLE:0);
   box('Hotel_parking_court',r.maxX-r.minX,.025,z1-z0,(r.minX+r.maxX)/2,baseY+.005,(z0+z1)/2,paving);
  }
  if(back){const z0=r.minZ-BACK_GAP-BAY_LENGTH,z1=r.minZ-BACK_GAP;
   box('Hotel_parking_court',r.maxX-r.minX,.025,z1-z0,(r.minX+r.maxX)/2,baseY+.005,(z0+z1)/2,paving);
  }
  if(front&&back){const z0=r.minZ-BACK_GAP-BAY_LENGTH,z1=architectureRoadZ-16.575;
   box('Hotel_parking_driveway',8,.025,z1-z0,r.maxX+4,baseY+.005,(z0+z1)/2,paving);
  }
 }
 if(scene==='sunken-plaza'&&planned.length){
  // Extend the upper ground around the plaza without covering its sunken courtyard.
  const bounds=targets[0].bounds, margin=24, w=bounds.maxX-bounds.minX,d=bounds.maxZ-bounds.minZ;
  for(const sign of [-1,1]){
   box('Building_parking_apron',w+2*margin,.22,margin,0,-.22,sign*(d+margin)/2,paving);
   box('Building_parking_apron',margin,.22,d,sign*(w+margin)/2,-.22,0,paving);
  }
 }
 for(const bay of planned){const {rect}=bay,x=(rect.minX+rect.maxX)/2,z=(rect.minZ+rect.maxZ)/2;
  box('Building_parking_bay',BAY_WIDTH,.04,BAY_LENGTH,x,baseY+.02,z,paving);
  for(const px of [rect.minX+.12,rect.maxX-.12])box('Building_parking_line',.14,.018,BAY_LENGTH-.2,px,baseY+.062,z,line);
  const stopZ=bay.side==='back'?rect.maxZ-.7:rect.minZ+.7;
  box('Building_parking_end',BAY_WIDTH-.24,.018,.14,x,baseY+.062,stopZ,line);
  box('Building_parking_wheel_stop',2.4,.13,.3,x,baseY+.06,stopZ+(bay.side==='back'?-.45:.45),stop);
 }
 root.add(group);if(root.userData.groundSurfaces)root.userData.groundSurfaces.push(group);root.userData.parkingReport=report;
 return report;
}
