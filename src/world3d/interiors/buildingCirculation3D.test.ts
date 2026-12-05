import {afterAll,beforeAll,describe,expect,it,vi} from 'vitest';
import * as THREE from 'three';
import {buildUnifiedWalkInBuilding3D,updateProximityAutoDoors3D} from '../../utils/architecturalBuildings3D';
import {concealedByAccessFog} from '../accessFog3D';
import {setHeldHotelKeycard,resolveTownWallCollisions,type ProximityAutoDoor3D,type TownCollider} from '../townTypes';
import {buildGalleryApartment} from '../../../tools/world-demo/src/galleryApartment';
import unit from '../../../tools/world-demo/src/gallery/unit-plan.json';
import {buildSunkenPlaza} from '../../../tools/world-demo/src/sunkenPlaza';
import drawing from '../../../tools/world-demo/src/plaza/plan.json';
import {interactionBlocked} from '../../../tools/world-demo/src/interactionVisibility';
import type {Fixture} from '../../../tools/world-demo/src/plaza/fixtures';
import {escalatorHeight,type Stair} from '../../../tools/world-demo/src/plaza/transit';

// Sightlines must land on ink: a ray through the counter of an applied letter hits the wall.
function pointOnSign(face:THREE.Mesh, fraction:number) {
 const g=face.geometry;
 if(g instanceof THREE.PlaneGeometry)return face.localToWorld(new THREE.Vector3(g.parameters.width*fraction,0,0));
 g.computeBoundingBox();
 const box=g.boundingBox!,targetX=(box.max.x-box.min.x)*fraction;
 const positions=g.getAttribute('position'),normals=g.getAttribute('normal'),indices=g.getIndex()!;
 const center=new THREE.Vector3(),corner=new THREE.Vector3(),best=new THREE.Vector3();
 let distance=Infinity;
 for(let i=0;i<indices.count;i+=3){
  const first=indices.getX(i);
  if(normals.getZ(first)<.99 || Math.abs(positions.getZ(first)-box.max.z)>.00001)continue;
  center.set(0,0,0);
  for(let j=0;j<3;j++)center.add(corner.fromBufferAttribute(positions,indices.getX(i+j)));
  center.divideScalar(3);
  const d=Math.hypot(center.x-targetX,center.y);
  if(d<distance){distance=d;best.copy(center);}
 }
 expect(distance,face.name+' has a front stroke').toBeLessThan(Infinity);
 return face.localToWorld(best);
}
vi.mock('../facadeMaterials3D',async()=>{const t=await import('three');return {getFacadeBrickTexture:()=>null,getFacadePlasterTexture:()=>null,getFacadePosterTexture:()=>new t.Texture()}});
vi.mock('../../data/worldTextures3D',async(importOriginal)=>{const actual=await importOriginal<typeof import('../../data/worldTextures3D')>();return {...actual,getNpcWalkSpriteFrames:()=>({down_idle0:new THREE.Texture()})}});
vi.mock('../townGroundTextures',async()=>{const t=await import('three');return {getGroundTex:()=>({woodFloor:new t.CanvasTexture({} as HTMLCanvasElement),martSign:new t.CanvasTexture({} as HTMLCanvasElement)})}});

function reachable(colliders:TownCollider[],y:number,start:[number,number],target:[number,number],bounds:[number,number,number,number]):boolean{
 const [minX,maxX,minZ,maxZ]=bounds,step=.2,nx=Math.floor((maxX-minX)/step)+1,nz=Math.floor((maxZ-minZ)/step)+1;
 const key=(i:number,j:number)=>j*nx+i,idx=(x:number,z:number)=>[Math.round((x-minX)/step),Math.round((z-minZ)/step)] as const;
 const [si,sj]=idx(...start),[ti,tj]=idx(...target),queue=[key(si,sj)],seen=new Set(queue);
 for(let n=0;n<queue.length;n++){
  const cur=queue[n],i=cur%nx,j=Math.floor(cur/nx);if(Math.hypot(i-ti,j-tj)<=1)return true;
  for(const [di,dj] of [[1,0],[-1,0],[0,1],[0,-1]]){
   const ni=i+di,nj=j+dj,k=key(ni,nj);if(ni<0||ni>=nx||nj<0||nj>=nz||seen.has(k))continue;
   const x=minX+ni*step,z=minZ+nj*step,p={x,z};resolveTownWallCollisions(p,.88,colliders,y);
   if(Math.hypot(p.x-x,p.z-z)>.025)continue;seen.add(k);queue.push(k);
  }
 }
 return false;
}
function open(doors:ReturnType<typeof buildUnifiedWalkInBuilding3D>['autoDoors'],id:string){
 const door=doors.find(d=>d.id===id);expect(door,id).toBeDefined();door!.isOpen=true;
 updateProximityAutoDoors3D([door!],[{x:door!.worldX,y:door!.worldY,z:door!.worldZ}],1);
 expect(door!.collider?.disabled,id).toBe(true);
}
describe('building circulation and functional areas',()=>{
 beforeAll(()=>vi.stubGlobal('document',{createElement:()=>({width:0,height:0,getContext:()=>null})}));
 afterAll(()=>vi.unstubAllGlobals());
 it('connects the restaurant dining room to the kitchen and public toilet',()=>{
  const t=new THREE.CanvasTexture({} as HTMLCanvasElement),b=buildUnifiedWalkInBuilding3D({kind:'restaurant',interiorId:'restaurant-test',townName:'Demo',lotX:0,lotZ:0,baseWorldY:0,localX:0,localY:0,localZ:0,rotY:0,width:36,depth:30,floorTex:t,woodFloorTex:t});
  for(const name of ['Restaurant_public_toilet','Restaurant_public_basin','Restaurant_kitchen_storage','Restaurant_toilet_ceiling'])expect(b.shellGroup.getObjectByName(name)).toBeDefined();
  for(const id of ['restaurant-test_kitchen_door','restaurant-test_public_toilet'])open(b.autoDoors,id);
  expect(reachable(b.colliders,.16,[0,10],[8.8,-6.5],[-16,16,-13,13]),'kitchen').toBe(true);
  expect(reachable(b.colliders,.16,[0,10],[14,-1],[-16,16,-13,13]),'toilet').toBe(true);
  b.shellGroup.updateMatrixWorld(true);
  const wallFace=-30*.94*.5+.5;
  for(const object of b.shellGroup.getObjectsByProperty('name','Restaurant_kitchen_range'))
   expect(new THREE.Box3().setFromObject(object).min.z).toBeCloseTo(wallFace,1);
  expect(b.shellGroup.getObjectsByProperty('name','Restaurant_private_room_rear_window')).toHaveLength(2);
  const plan=b.stairZone!.switchback!,flight=plan.flights[1];
  const exit:[number,number]=[(flight.minX+flight.maxX)/2,plan.startZ-1.25];
  const probe={x:exit[0],z:exit[1]};resolveTownWallCollisions(probe,.88,b.colliders,7.66);
  expect(Math.hypot(probe.x-exit[0],probe.z-exit[1]),'upper stair exit').toBeLessThan(.03);
  for(let i=1;i<=4;i++){
   const id=`restaurant-test_private_room_${i}`;open(b.autoDoors,id);
   const door=b.autoDoors.find(d=>d.id===id)!;
   const inside:[number,number]=[door.worldX,door.worldZ+(i<=2?1.25:-1.25)];
   expect(reachable(b.colliders,7.66,exit,inside,[-16,16,-13,13]),id).toBe(true);
  }
  b.disposePreview();
 });
 it('reveals only accessible hotel suites, including check-in before opening the door',()=>{
  const id='fog-hotel',t=new THREE.CanvasTexture({} as HTMLCanvasElement);
  const b=buildUnifiedWalkInBuilding3D({kind:'hotel',interiorId:id,townName:'Demo',lotX:12,lotZ:-6,baseWorldY:0,localX:12,localY:0,localZ:-6,rotY:.7,width:44,depth:34,floorTex:t,woodFloorTex:t});
  try{
   const suites=b.autoDoors.filter(d=>d.mode==='hotel_keycard');
   expect(suites).toHaveLength(3);
   const state=()=>suites.map(d=>d.accessFog!.visible);
   const tick=()=>updateProximityAutoDoors3D(b.autoDoors,[],1);
   const fog=suites.map(d=>d.accessFog!.children[0]);
   const bed=b.shellGroup.getObjectByName('Hotel_bed_202')!;
   const probe=bed.getWorldPosition(new THREE.Vector3());probe.y+=.8;
   expect(state()).toEqual([true,true,true]);
   expect(concealedByAccessFog(fog,probe)).toBe(true);
   setHeldHotelKeycard(id,'201');tick();
   expect(state()).toEqual([false,true,true]);
   setHeldHotelKeycard(id,'202');tick();
   expect(state()).toEqual([true,false,true]);
   expect(concealedByAccessFog(fog,probe)).toBe(false);
   expect(suites.every(d=>d.openT===0)).toBe(true);
   setHeldHotelKeycard(id,null);tick();
   expect(state()).toEqual([true,true,true]);
   expect(b.autoDoors.filter(d=>d.mode!=='hotel_keycard').every(d=>!d.accessFog)).toBe(true);
  }finally{setHeldHotelKeycard(id,null);b.disposePreview()}
 });
 it('provides reachable, enclosed shower areas in all hotel suites',()=>{
  const t=new THREE.CanvasTexture({} as HTMLCanvasElement),b=buildUnifiedWalkInBuilding3D({kind:'hotel',interiorId:'hotel-test',townName:'Demo',lotX:0,lotZ:0,baseWorldY:0,localX:0,localY:0,localZ:0,rotY:0,width:44,depth:34,floorTex:t,woodFloorTex:t});
  const w=44*.94,d=34*.94,start=-w*.44+7.7,span=(w*.48-start)/3,back=-d*.49+.15;
  for(let i=0;i<3;i++){
   const no=`20${i+1}`,bathX=start+(i+1)*span-5;
   for(const id of [`hotel-test_suite_door_${no}`,`hotel-test_suite_bath_${no}`,`hotel-test_suite_shower_${no}`])open(b.autoDoors,id);
   if(i===2)open(b.autoDoors,'hotel-test_suite_living_203');
   expect(b.shellGroup.getObjectByName(`Hotel_bath_vanity_${no}`)).toBeDefined();
   expect(reachable(b.colliders,7.66,[start+(i+.5)*span,2.0],[bathX+1.4,back+1.8],[-20,20,-15,8]),no).toBe(true);
  }
  expect(b.shellGroup.getObjectsByProperty('name','Hotel_bath_ceiling')).toHaveLength(3);
  expect(b.shellGroup.getObjectsByProperty('name','Hotel_upper_lounge_seat')).toHaveLength(2);
  b.shellGroup.updateMatrixWorld(true);
  const desk=new THREE.Box3().setFromObject(b.shellGroup.getObjectByName('Hotel_guest_desk_203')!);
  for(const wall of b.shellGroup.getObjectsByProperty('name','Interior_partition_wall'))
   expect(desk.intersectsBox(new THREE.Box3().setFromObject(wall)),'203 desk crosses a partition').toBe(false);
  b.disposePreview();
 });
 it('connects each apartment entry to the shower and fits the furnishings against the intended walls',()=>{
  const building=buildGalleryApartment();
  building.updateMatrixWorld(true);
  const colliders=building.userData.demoColliders as TownCollider[];
  for(const level of [1,2]){
   const floor=building.getObjectByName(`Apartment_level_${level}`)!;
   expect(floor.getObjectsByProperty('name','Bathroom_ceiling')).toHaveLength(3);
   for(let i=0;i<3;i++){
    const bounds=(name:string)=>new THREE.Box3().setFromObject(floor.getObjectsByProperty('name',name)[i]);
    const room=`${level}0${i+1}`, cx=(i-1)*unit.width, y=unit.base+(level-1)*unit.storey;
    const innerLeft=cx-unit.width/2+.15,innerRight=cx+unit.width/2-.15;
    const tray=bounds('Bathroom_shower_tray').getCenter(new THREE.Vector3());
    const start:[number,number]=[cx+unit.entry.x,unit.front-1.3],target:[number,number]=[tray.x,tray.z];
    const limits:[number,number,number,number]=[innerLeft,innerRight,unit.back+.15,unit.front-.15];
    open(building.userData.demoDoors,'gallery-bathroom-'+room);
    expect(reachable(colliders,y,start,target,limits),room+' closed shower').toBe(false);
    open(building.userData.demoDoors,'gallery-shower-'+room);
    expect(reachable(colliders,y,start,target,limits),room+' open shower').toBe(true);

    const basin=bounds('Bathroom_sink'),mirror=bounds('Bathroom_mirror'),bathWindow=bounds('Apartment_window');
    expect(mirror.getCenter(new THREE.Vector3()).x).toBeCloseTo(basin.getCenter(new THREE.Vector3()).x);
    expect(mirror.min.y).toBeGreaterThan(basin.max.y);
    expect(mirror.max.y).toBeLessThan(bathWindow.min.y);
    const frosted:THREE.Material[]=[];
    floor.getObjectsByProperty('name','Apartment_window')[i].traverse(part=>{
     if(part instanceof THREE.Mesh){
      const panes=Array.isArray(part.material)?part.material:[part.material];
      frosted.push(...panes.filter(mat=>mat.name==='Gallery_obscure_bathroom_glass'));
     }
    });
    expect(frosted.length).toBeGreaterThan(0);
    expect(frosted.every(mat=>!mat.transparent && mat.opacity===1)).toBe(true);
    const bed=bounds('Apartment_bed'),desk=bounds('Apartment_desk'),sofa=bounds('Apartment_sofa'),table=bounds('Apartment_coffee_table');
    const bedOnWest=bed.min.x<cx;
    expect(bedOnWest?bed.min.x:bed.max.x).toBeCloseTo(bedOnWest?innerLeft:innerRight,1);
    expect(desk.getCenter(new THREE.Vector3()).x).toBeCloseTo(bounds('Apartment_back_window').getCenter(new THREE.Vector3()).x);
    if(i!==1){
     const sideWindow=new THREE.Box3().setFromObject(floor.getObjectsByProperty('name','Apartment_side_window')[i/2]);
     expect(sideWindow.max.z).toBeLessThan(bed.min.z);
     expect(sideWindow.min.z).toBeGreaterThan(unit.balconyFront);
    }
    expect(bedOnWest?sofa.max.x:sofa.min.x).toBeCloseTo(bedOnWest?innerRight:innerLeft,2);
    expect(bedOnWest?sofa.min.x-table.max.x:table.min.x-sofa.max.x).toBeGreaterThan(2*.88);
    expect(sofa.getCenter(new THREE.Vector3()).z).toBeCloseTo(table.getCenter(new THREE.Vector3()).z);
    for(const name of ['Apartment_kitchen_range','Apartment_kitchen_prep','Apartment_kitchen_sink','Apartment_fridge','Apartment_kitchen_end_cabinet'])
     expect(bounds(name).max.x,name).toBeCloseTo(innerRight,2);
    expect(bounds('Apartment_entry_cabinet').min.x).toBeCloseTo(cx+unit.bathEast+.12,1);
    expect(bounds('Apartment_wardrobe').max.z).toBeCloseTo(unit.livingWall-.12,1);
   }
  }
 });
 it('connects all eight shopfronts and public cores without admitting shoppers to the service ring',()=>{
  const mall=buildSunkenPlaza();
  const colliders=mall.userData.demoColliders as TownCollider[];
  // The wider store circuit can still be reachable when a single till's gate is blocked.
  // Sweep the actual player footprint down each lane, including slightly off-centre approaches.
  for(const center of [23.58,26.95,30.96])for(const offset of [-.22,0,.22]){
   for(let x=18.8;x<=26;x+=.06){
    const target={x:(x-50)*2,z:(center+offset-38)*2},p={...target};
    resolveTownWallCollisions(p,.88,colliders,-7.98);
    expect(Math.hypot(p.x-target.x,p.z-target.z),`checkout at ${x.toFixed(2)}, ${center+offset}`).toBeLessThan(.005);
   }
  }
  expect(mall.userData.demoLifts).toHaveLength(4);
  open(mall.userData.demoDoors,'plaza-accessible-wc');
  for(const zone of ['north','south'])for(const room of ['men','women']){
   const id='plaza-'+zone+'-'+room+'-entry';
   const entry=mall.userData.demoDoors.find((d:ProximityAutoDoor3D)=>d.id===id);
   expect(entry.collider.disabled,id).toBeFalsy();
   open(mall.userData.demoDoors,id);
   expect(entry.collider.disabled,id).toBe(true);
  }
  const publicDoors=mall.userData.storefrontDoors as ProximityAutoDoor3D[];
  expect(publicDoors).toHaveLength(10);
  for(const door of publicDoors){
   expect(door.openT).toBe(0);
   updateProximityAutoDoors3D([door],[{x:door.worldX,y:-8,z:door.worldZ}],1);
   expect(door.collider?.disabled,door.label).toBe(true);
  }
  const n=401,rows=305,blocked=new Uint8Array(n*rows),seen=new Uint8Array(n*rows);
  // Quarter-metre plan grid. Use the game's actual character radius and wall solver.
  for(const c of colliders){
   if(c.disabled||(c.minY??0)>-6.45||(c.maxY??0)<-7.75)continue;
   const xmin=Math.max(0,Math.floor((c.minX+100-1)*2)),xmax=Math.min(n-1,Math.ceil((c.maxX+101)*2));
   const zmin=Math.max(0,Math.floor((c.minZ+76-1)*2)),zmax=Math.min(rows-1,Math.ceil((c.maxZ+77)*2));
   for(let j=zmin;j<=zmax;j++)for(let i=xmin;i<=xmax;i++){
    const x=i/2-100,z=j/2-76,p={x,z};resolveTownWallCollisions(p,.88,[c],-8);
    if(Math.hypot(x-p.x,z-p.z)>.015)blocked[j*n+i]=1;
   }
  }
  const index=(x:number,z:number)=>Math.round(z*4)*n+Math.round(x*4);
  const queue=[index(54,38)];seen[queue[0]]=1;
  for(let i=0;i<queue.length;i++)for(const offset of [1,-1,n,-n]){
   const k=queue[i]+offset;if(k>=0&&k<seen.length&&!seen[k]&&!blocked[k]){seen[k]=1;queue.push(k)}
  }
  const publicPoints:Record<string,[number,number]>={
   bakery:[36,17.7],deli:[58,17.8],restaurant:[71,18.85],outdoor:[36.6,57.8],florist:[60.8,57.5],cafe:[72,57.6],market:[28.3,51.6],checkout:[18,23.5],bookstore:[80,38.9],
   bookEventAisle:[89.7,14.9],featuredBooks:[94.4,17.9],eastReadingAisle:[94.4,62],
   northLift:[43.1,17.9],southLift:[54.9,58],northWomen:[49.9,10.1],northMen:[49.9,16.4],northWashArea:[50.6,19.1],sharedNorthHall:[46.41,19.6],sharedSouthHall:[51.59,56.5],southWomen:[46.5,67.8],southMen:[46.7,61.35],accessible:[47.75,58.1],
   northStair:[43.1,10.55],southStair:[54.9,65.3],escalator:[53.9,44.65],
  };
  const fog=mall.getObjectByName('门禁迷雾')!;
  const hidden=(x:number,z:number,y=-5)=>concealedByAccessFog([fog],new THREE.Vector3((x-50)*2,y,(z-38)*2));
  for(const [name,point] of Object.entries(publicPoints)){
   expect(seen[index(...point)],name).toBe(1);
   expect(hidden(...point),name).toBe(false);
  }
  for(const [name,[x,z]] of Object.entries({service:[2,38],receiving:[8,35],bookStock:[93,45.5],kitchen:[69,7.75],coffeeStock:[72,69],cleaning:[47.1,5.5]})){
   expect(seen[index(x,z)],name).toBe(0);
   expect(hidden(x,z),name).toBe(true);
   expect(hidden(x,z,.8),name+' street overhead').toBe(false);
  }
 });
 it('lights the book faces from the public aisle at both deep ends of the bookstore',()=>{
  const mall=buildSunkenPlaza();
  try{
   for(const [start,end] of [[14.1,21.8],[55.8,71.8]]){
    for(let z=start;z<=end;z+=.5){
     const face=new THREE.Vector3((95.26-50)*2,-5,(z-38)*2);
     const lamps=mall.userData.shadowLampsAt(face) as {x:number;y:number;z:number;strength:number}[];
     const lit=lamps.some(lamp=>{
      const x=lamp.x/2+50,along=lamp.z/2+38;
      return lamp.strength>0&&lamp.y<0&&x>90.9&&x<95.26&&along>start&&along<end&&Math.hypot(x-95.26,along-z)<4;
     });
     expect(lit,`east wall shelf at z=${z}`).toBe(true);
    }
   }
  }finally{mall.userData.disposePreview()}
 });
 it('allows a conversation from the customer side of every staffed checkout',()=>{
  const mall=buildSunkenPlaza(),points=mall.userData.demoInteractables;
  for(const [shop,role,x,z] of [
   ['生鲜超市','人工一线',23.48,23.5],['书店','收银',80.45,35.45],['咖啡店','点单收银',68.65,62.74],
   ['花店','收银',56.97,62.97],['家庭餐厅','迎宾收银',72.93,18.49],['户外用品店','收银',39.86,61.58],
   ['面包店','收银装袋',39.73,19.09],['熟食店','收银',55.68,13.39],
  ] as const){
   const label=shop+' · '+role;
   const employee=points.find((p:{label:string})=>p.label===label);
   const guest={x:(x-50)*2,y:-8+2.12,z:(z-38)*2};
   expect(Math.hypot(employee.x-guest.x,employee.z-guest.z),label).toBeLessThan(employee.radius);
   expect(interactionBlocked(guest,{x:employee.x,y:employee.markerY,z:employee.z},mall.userData.demoColliders),label).toBe(false);
  }
 });
 it('extends the north washroom to the arcade and caps exposed jambs with a single finish',()=>{
  const mall=buildSunkenPlaza();mall.updateMatrixWorld(true);
  const wall=mall.getObjectByName('隔墙')!,plinth=mall.getObjectByName('墙脚')!;
  const toward=new THREE.Vector3(0,0,-1);
  for(const h of [.08,.48,1.4]){
   const origin=new THREE.Vector3(0,(-4+h)*2,(21-38)*2);
   const ray=new THREE.Raycaster(origin,toward,0,4);
   const hits=ray.intersectObjects([wall,plinth]);
   expect(hits[0]?.point.z).toBeCloseTo((20+.155+(h<.16?.0125:0)-38)*2,3);
   expect(hits[0]?.object).toBe(h<.16?plinth:wall);
  }
  // Look along the partition toward the exposed jamb below the men's door handle.
  const ray=new THREE.Raycaster(new THREE.Vector3((48.35-50)*2,(-4+.08)*2,(16.5-38)*2),toward,0,1);
  expect(ray.intersectObject(plinth).length).toBeGreaterThan(0);
  expect(ray.intersectObject(wall)).toHaveLength(0);
 });
 it('keeps mall directories and shop signs visible across their width on the public approach',()=>{
  const mall=buildSunkenPlaza();mall.updateMatrixWorld(true);
  const labels=['南厅 · 客梯 / 卫生间 ♿','北厅 · 客梯 / 卫生间','南厅 · 中心庭院','北厅 · 中心庭院','无障碍卫生间','生鲜超市','书店','面包店','熟食店','家庭餐厅','户外用品店','花店','咖啡店'];
  for(const label of labels){
   const panel=mall.getObjectByName(label) as THREE.Mesh<THREE.PlaneGeometry>;
   const normal=panel.getWorldDirection(new THREE.Vector3());
   for(const offset of [-.42,0,.42]){
    const point=pointOnSign(panel,offset);
    const ray=new THREE.Raycaster(point.addScaledVector(normal,2.4),normal.clone().negate(),0,2.401);
    const first=ray.intersectObject(mall,true).find(hit=>hit.object.visible);
    expect(first?.object.name,label).toBe(panel.name);
   }
  }
 });
 it('shows the next sign face-on from each public approach at pedestrian eye height',()=>{
  const mall=buildSunkenPlaza();mall.updateMatrixWorld(true);
  function checkApproach(name:string,x:number,z:number,dx:number,dz:number){
   const face=mall.getObjectByName(name) as THREE.Mesh<THREE.PlaneGeometry>;
   const eye=new THREE.Vector3((x-50)*2,(-4+1.62)*2,(z-38)*2);
   const toward=face.getWorldPosition(new THREE.Vector3()).sub(eye).normalize();
   expect(toward.dot(new THREE.Vector3(dx,0,dz)),name+' ahead').toBeGreaterThan(.75);
   expect(-toward.dot(face.getWorldDirection(new THREE.Vector3())),name+' faces walker').toBeGreaterThan(.75);
   for(const u of [-.43,0,.43]){
    const point=pointOnSign(face,u);
    const ray=new THREE.Raycaster(eye,point.clone().sub(eye).normalize(),0,point.distanceTo(eye)+.005);
    const hit=ray.intersectObject(mall,true).find(h=>h.object.visible);
    expect(hit?.object.name,name+' clear width').toBe(name);
   }
  }
  for(const [name,x,z,dx,dz] of [
   ['北厅客梯路口 · 正面',38.4,22.38,1,0],['北厅客梯路口 · 背面',47,22.38,-1,0],
   ['北厅卫生间路口 · 背面',55,22.38,-1,0],['北厅卫生间路口 · 正面',45.4,22.38,1,0],
   ['南厅无障碍入口路口 · 正面',40.6,53.65,1,0],['南厅无障碍入口路口 · 背面',51.35,53.65,-1,0],
   ['南厅客梯路口 · 背面',60,53.65,-1,0],['南厅客梯路口 · 正面',49,53.65,1,0],
   ['南厅 · 客梯 / 卫生间 ♿',52.1,46.95,0,1],['南厅 · 中心庭院',53.0,56.2,0,-1],
   ['北厅 · 客梯 / 卫生间',46.5,30.2,0,-1],['北厅 · 中心庭院',45.2,19.85,0,1],
   ['南厅客梯厅 · 返回环廊',54.885,58.55,0,-1],['北厅客梯厅 · 返回环廊',43.115,17.45,0,1],
   ['南厅卫生间 · 返回环廊',50.60,61.2,0,-1],['北厅卫生间 · 返回环廊',47.6,16.55,0,1],
   ['扶梯落客区 · 正面',53.55,46.585,0,1],['扶梯落客区 · 背面',53.85,50.85,0,-1],
   ['无障碍卫生间',43.8,52.8,0,1],['无障碍卫生间',47.15,52.8,0,1],
  ] as const)checkApproach(name,x,z,dx,dz);
  for(const [wing,x] of [['西廊',32.5],['东廊',75.5]] as const){
   checkApproach(wing+'转北厅 · 正面',x,30.25,0,-1);
   checkApproach(wing+'转北厅 · 背面',x,20.75,0,1);
   checkApproach(wing+'转南厅 · 正面',x,45.75,0,1);
   checkApproach(wing+'转南厅 · 背面',x,55.25,0,-1);
  }
  // Printed arrows use eighth-turns clockwise relative to the direction of travel.
  const turns=(name:string)=>mall.getObjectByName(name)!.userData.routes;
  expect(turns('南厅客梯路口 · 正面')[0]).toEqual({label:'客梯厅',turn:2});
  expect(turns('南厅客梯路口 · 背面')[0]).toEqual({label:'客梯厅',turn:-2});
  expect(turns('南厅无障碍入口路口 · 正面')[0]).toEqual({label:'无障碍卫生间',turn:2});
  expect(turns('西廊转北厅 · 正面')[0].turn).toBe(2);
  expect(turns('东廊转北厅 · 正面')[0].turn).toBe(-2);
 });
 it('keeps the directory next to the lower handrail with both faces fully readable',()=>{
  const mall=buildSunkenPlaza();mall.updateMatrixWorld(true);
  const front=mall.getObjectByName('扶梯落客区 · 正面')!;
  const faceBox=new THREE.Box3().setFromObject(front);
  const rails=new THREE.Box3().setFromObject(mall.getObjectByName('扶梯扶手')!);
  const scale=front.getWorldScale(new THREE.Vector3()).x;
  // The panel continues the outer handrail beyond its nose, in the same narrow strip.
  const endGap=(rails.min.x-faceBox.max.x)/scale;
  expect(endGap).toBeGreaterThan(0);
  expect(endGap).toBeLessThan(.45);
  expect(Math.abs(faceBox.min.z-(rails.max.z-.14*scale))/scale).toBeLessThan(.04);
  const check=(side:string,x:number,z:number,eyeHeight:number)=>{
   const face=mall.getObjectByName('扶梯落客区 · '+side) as THREE.Mesh<THREE.PlaneGeometry>;
   const {width,height}=face.geometry.parameters;
   const eye=new THREE.Vector3((x-50)*2,(escalatorHeight(x)+eyeHeight)*2,(z-38)*2);
   // Sample both bottom corners and the footnote as well as the header and all four rows.
   for(const u of [-.47,0,.47])for(const v of [-.48,-.29,-.19,-.09,.01,.26,.48]){
    const target=face.localToWorld(new THREE.Vector3(u*width,v*height,0));
    const ray=new THREE.Raycaster(eye,target.clone().sub(eye).normalize(),0,eye.distanceTo(target)+.005);
    const first=ray.intersectObject(mall,true).find(hit=>hit.object.visible);
    expect(first?.object.name,`from ${x},${z} at ${eyeHeight}m to ${u},${v}`).toBe(face.name);
   }
   // A reader must see the base too. Testing only ink misses a rail hiding half the totem.
   for(const u of [-.49,0,.49]){
    const target=face.localToWorld(new THREE.Vector3(u*width,0,-.002));
    target.y=(-4+.08)*scale;
    const ray=new THREE.Raycaster(eye,target.clone().sub(eye).normalize(),0,eye.distanceTo(target)+.02);
    const hit=ray.intersectObject(mall,true).find(h=>h.object.visible);
    expect(['导视铝框','导览牌金属收边'],`base from ${x},${z} at ${eyeHeight}m to ${u}: ${hit?.object.name}`).toContain(hit?.object.name);
   }
  };
  for(const x of [61,59,57.5,56.75,55.5,54,53.48,52.2]){
   for(const z of [46.15,46.585,47.18])check('正面',x,z,1.55);
  }
  check('正面',54.4,44.35,2.9);
  check('正面',55.1,44.7,2.65);
  check('正面',53.93,43.6,3.20);
  check('正面',54.65,44.55,3.15);
  check('背面',51.5,50.6,1.55);
 });
 it('fills the wall over public doorways while keeping the opening below clear',()=>{
  const mall=buildSunkenPlaza();mall.updateMatrixWorld(true);
  const walls=mall.getObjectByName('隔墙')!;
  for(const [x,z,vertical,clearHeight] of [
   [47.015,56,0,2.23],[48.35,10.15,1,2.22],[49.65,61.24,1,2.22],
   [44.14,20,0,2.65],[17.2,63.07,1,2.37],
  ]){
   const normal=new THREE.Vector3(vertical,0,1-vertical);
   for(const h of [clearHeight-.1,clearHeight+.02,3.79]){
    const origin=new THREE.Vector3((x-50)*2,(h-4)*2,(z-38)*2).addScaledVector(normal,1);
    const ray=new THREE.Raycaster(origin,normal.clone().negate(),0,1.5);
    expect(ray.intersectObject(walls).length>0,`door at ${x},${z}, height ${h}`).toBe(h>clearHeight);
   }
  }
 });
 it.each([true,false])('moves each shopper from the public sales floor to a street exit (checkout %s)',checkout=>{
  const mall=buildSunkenPlaza('friendly',.35,{checkout});
  const shoppers=(mall.userData.demoNpcs as THREE.Mesh[]).filter(actor=>actor.userData.role==='customer');
  expect(shoppers).toHaveLength(8);
  const eye=new THREE.Vector3(0,-8,0);
  const cafe=shoppers.find(actor=>actor.userData.shop==='咖啡店')!;
  const history:string[]=[];
  for(let i=0;i<2800;i++){
   mall.userData.updateInterior(eye,eye,.1);
   if(cafe.userData.activity!==history[history.length-1])history.push(cafe.userData.activity);
   for(const actor of shoppers){
    if(actor.userData.activity==='场外'&&actor.visible)throw Error('Departed visitor still visible');
    if(actor.userData.activity==='场外'&&actor.position.y<0)throw Error('Visitor disappeared in B1');
   }
  }
  for(const actor of shoppers){
   expect(actor.userData.departures,actor.name).toBeGreaterThan(0);
   if(actor.userData.shop==='生鲜超市'&&!checkout)expect(actor.userData.purchases).toBe(0);
   else expect(actor.userData.purchases,actor.name).toBeGreaterThan(0);
  }
  expect(history.join(' ')).toContain('选购 结账 取货 离店 前往出口 上行 离场 场外');
 });
 it('faces the chairs toward their table or stage and the fixed seats into the room',()=>{
  const mall=buildSunkenPlaza();
  function partCenters(name:string,y:number){
   const mesh=mall.getObjectByName(name) as THREE.InstancedMesh,points:THREE.Vector2[]=[];
   const matrix=new THREE.Matrix4(),p=new THREE.Vector3();
   for(let i=0;i<mesh.count;i++){
    mesh.getMatrixAt(i,matrix);p.setFromMatrixPosition(matrix);
    if(Math.abs(p.y-y)<.001)points.push(new THREE.Vector2(p.x,p.z));
   }
   return points;
  }
  const fixtures=drawing.fixtures as Fixture[];
  const tables=fixtures.filter(([kind])=>kind==='table'),stage=fixtures.find(([kind])=>kind==='stage')!;
  const seats=partCenters('chair',-4+.46+.075/2),rails=partCenters('chair',-4+.78+.072/2);
  expect(seats).toHaveLength(fixtures.filter(([kind])=>kind==='chair').length);
  const nearest=(points:THREE.Vector2[],seat:THREE.Vector2)=>points.reduce((a,b)=>a.distanceToSquared(seat)<b.distanceToSquared(seat)?a:b);
  for(const seat of seats){
   const targets=seat.x>78&&seat.y<14?[stage]:tables;
   const edges=targets.map(([,x,z,w,d])=>new THREE.Vector2(
    THREE.MathUtils.clamp(seat.x,x-w/2,x+w/2),THREE.MathUtils.clamp(seat.y,z-d/2,z+d/2)));
   const forward=seat.clone().sub(nearest(rails,seat)).normalize();
   expect(nearest(edges,seat).sub(seat).normalize().dot(forward),seat.toArray().join(',')).toBeGreaterThan(.99);
  }
  const backs=[...partCenters('bench',-4+.51+.36/2),...partCenters('booth',-4+.51+.36/2)];
  const gardenSeats=partCenters('bench',-4+.46+.075/2).filter(p=>p.x>35&&p.x<73&&p.y>25&&p.y<51);
  const planters=fixtures.filter(([kind])=>kind==='planter');
  expect(gardenSeats).toHaveLength(planters.length);
  for(const [,x,z,w,d] of planters){
   const seat=nearest(gardenSeats,new THREE.Vector2(x,z)),back=nearest(backs,seat);
   const edge=new THREE.Vector2(THREE.MathUtils.clamp(seat.x,x-w/2,x+w/2),THREE.MathUtils.clamp(seat.y,z-d/2,z+d/2));
   const outward=seat.clone().sub(edge).normalize();
   expect(back.distanceTo(edge)).toBeLessThan(.55);
   expect(back.clone().sub(edge).dot(outward)).toBeGreaterThan(0);
   expect(seat.clone().sub(back).normalize().dot(outward)).toBeGreaterThan(.99);
  }
  const expected=[
   [64.505,15.625,1,0],[77.495,16.705,-1,0], // restaurant
   [79.64,46.7,1,0],[79.64,51.05,1,0],[91.885,54.84,0,1], // bookstore
   [30.415,63.05,1,0], // fitting bench
  ];
  expect(backs).toHaveLength(expected.length+gardenSeats.length);
  for(const [x,z,dx,dz] of expected){
   const seat=new THREE.Vector2(x,z),forward=seat.clone().sub(nearest(backs,seat)).normalize();
   expect(forward.dot(new THREE.Vector2(dx,dz)),seat.toArray().join(',')).toBeGreaterThan(.99);
  }
 });
 it('opens the approached storefront on B1 and closes it after the doorway is clear',()=>{
  const mall=buildSunkenPlaza();
  const entries=mall.userData.storefrontDoors as ProximityAutoDoor3D[];
  const door=entries.find(d=>d.label==='书店')!;
  const player=new THREE.Vector3(door.worldX,0,door.worldZ);
  const slide=vi.spyOn(door,'applyOpenT');
  const tick=(dt=.5)=>mall.userData.updateInterior(player,player,dt);
  // Exclude scheduled shopper visits to isolate floor and proximity behaviour.
  for(const n of mall.userData.demoNpcs)n.visible=false;
  tick();expect(door.openT).toBe(0);
  player.y=-8;tick(.25);
  const quarter=slide.mock.lastCall![0];
  expect(quarter).toBeGreaterThan(0);expect(quarter).toBeLessThan(.25);
  tick(.75);expect(door.collider!.disabled).toBe(true);
  player.set(0,-8,0);tick(.25);
  expect(slide.mock.lastCall![0]).toBeCloseTo(1-quarter);
  tick();expect(slide.mock.lastCall![0]).toBeCloseTo(quarter);
  player.set(door.worldX,-8,door.worldZ);tick(.25);
  expect(slide.mock.lastCall![0]).toBeCloseTo(.5);
  player.set(0,-8,0);tick();
  expect(door.openT).toBe(0);expect(door.collider!.disabled).toBe(false);
 });
 it('carries riders clear of each comb plate and onto continuous walkable ground',()=>{
  const mall=buildSunkenPlaza();mall.updateMatrixWorld(true);
  const down=new THREE.Vector3(0,-1,0),ray=new THREE.Raycaster();
  const sample=(p:THREE.Vector3)=>{
    ray.set(p.clone().addScaledVector(down,-.9),down);
    return ray.intersectObjects(mall.userData.groundSurfaces,false).find(hit=>hit.face!.normal.y>.15)?.point.y;
  };
  for(const [dir,z] of [[1,44.655],[-1,46.585]]){
    const p=new THREE.Vector3(dir>0?7.8:33,dir>0?-7.98:.02,(z-38)*2);
    for(let i=0;i<350;i++){
      mall.userData.carryPassenger(p,.05);
      const ground=sample(p);expect(ground).toBeDefined();expect(Math.abs(ground!-p.y)).toBeLessThan(.04);
    }
    if(dir>0){
      expect(p.x).toBeCloseTo(34.5);
      for(;p.z<29;p.z+=.12){
        mall.userData.carryPassenger(p,.05);expect(sample(p)).toBeCloseTo(0);
        const before=p.clone();resolveTownWallCollisions(p,.88,mall.userData.demoColliders,p.y);
        expect(p.distanceTo(before)).toBeLessThan(.01);
      }
    }else{
      expect(p.x).toBeCloseTo(6.96);expect(p.y).toBeCloseTo(-7.98);
      for(const offset of [-.35,0,.35])for(let x=p.x;x>=-2;x-=.2){
        const start=new THREE.Vector3(x,p.y,p.z+2*offset),resolved=start.clone();
        resolveTownWallCollisions(resolved,.88,mall.userData.demoColliders,p.y);
        expect(resolved.distanceTo(start),'lower landing exit lane').toBeLessThan(.01);
      }
    }
  }
  const rayAt=new THREE.Raycaster(new THREE.Vector3(10,-7.5,13.31),down,0,1);
  const finishNames=['公共环廊','地下商业层'];
  expect(rayAt.intersectObjects(finishNames.map(n=>mall.getObjectByName(n)!))).toHaveLength(0);
 });
 it('continues the arcade tile at the same height across all four courtyard edges',()=>{
  const mall=buildSunkenPlaza();mall.updateMatrixWorld(true);
  const tile=mall.getObjectByName('公共环廊') as THREE.InstancedMesh;
  const down=new THREE.Vector3(0,-1,0),color=new THREE.Color();
  for(const [x,z] of [
   [34.8,36.4],[35.2,36.4],[72.8,37.3],[73.2,37.3],
   [52.3,24.8],[52.3,25.2],[52.3,50.8],[52.3,51.2],[53.4,44.65],
  ]){
   const ray=new THREE.Raycaster(new THREE.Vector3((x-50)*2,-7.9,(z-38)*2),down,0,.2);
   const top=ray.intersectObject(mall,true).find(h=>h.object.visible)!;
   expect(top.object).toBe(tile);
   tile.getColorAt(top.instanceId!,color);
   expect(color.getHex()).toBe(0xcebfa7);
   expect(top.point.y).toBeCloseTo(-8+.008,5);
  }
 });
 it('continues the supermarket tile across the west exit up to the first riser',()=>{
  const mall=buildSunkenPlaza();mall.updateMatrixWorld(true);
  const tiles=mall.getObjectByName('店内地面') as THREE.InstancedMesh;
  const ground:THREE.Object3D[]=mall.userData.groundSurfaces;
  const down=new THREE.Vector3(0,-1,0);
  const floorRay=(x:number,z:number)=>new THREE.Raycaster(new THREE.Vector3((x-50)*2,-7.4,(z-38)*2),down,0,1);
  const reference=floorRay(18,63.07).intersectObject(tiles)[0];
  const marketColor=new THREE.Color();tiles.getColorAt(reference.instanceId!,marketColor);
  for(const [x,z] of [[17.2,63.07],[16.01,64.19],[15.99,64.15],[15.02,63.93],[15.55,65.5],[12.25,62.25]]){
   const ray=floorRay(x,z),hit=ray.intersectObjects([tiles,...ground],false)[0];
   expect(hit.object).toBe(tiles);
   const color=new THREE.Color();tiles.getColorAt(hit.instanceId!,color);
   expect(color).toEqual(marketColor);
   expect(hit.point.y).toBeCloseTo(reference.point.y,5);
   expect(ray.intersectObjects(ground,false)[0].point.y).toBeCloseTo(-8);
  }
  const firstStep=floorRay(15.55,66.42).intersectObjects([tiles,...ground],false)[0];
  expect(firstStep.object.name).toBe('楼梯踏面');
  expect(firstStep.point.y).toBeCloseTo(-8+2/6);
 });
 it('joins every stair landing to the finish and walking height on the adjoining floor',()=>{
  const mall=buildSunkenPlaza();mall.updateMatrixWorld(true);
  const tiles=mall.getObjectByName('店内地面') as THREE.InstancedMesh;
  const ground:THREE.Object3D[]=mall.userData.groundSurfaces;
  const ray=(x:number,z:number,level:number)=>new THREE.Raycaster(
   new THREE.Vector3((x-50)*2,level+.5,(z-38)*2),new THREE.Vector3(0,-1,0),0,1);
  const finish=(x:number,z:number)=>{
   const hits=ray(x,z,-8).intersectObjects([tiles,...ground],false);
   expect(hits[0].object,`surface at ${x},${z}`).toBe(tiles);
   expect(new Set(hits.filter(h=>h.object===tiles).map(h=>h.instanceId)).size).toBe(1);
   const color=new THREE.Color();tiles.getColorAt(hits[0].instanceId!,color);
   return color.getHex();
  };
  // Walk from each neighboring hall or sales area through the mouth to the first riser.
  const approaches=[
   [43.1,12.7,0xc4d4cf],[54.9,63.3,0xc4d4cf],[13.3,3.5,0xc7c5b6],
   [18,63.07,0xd2d4c5],[88.8,12.85,0xcaa87e],
  ];
  const stairs=drawing.stairs as Stair[];
  expect(stairs).toHaveLength(approaches.length);
  for(const [i,[x,z,angle,w]] of stairs.entries()){
   const [hallX,hallZ,color]=approaches[i],dir=angle===0?1:-1,span=(w-.2)/2;
   const lowerX=x+dir*span/2,upperX=x+dir*(w-span/2),mouthZ=z+dir*7.8;
   for(const [a,b,c,d] of [[hallX,hallZ,lowerX,mouthZ],[lowerX,mouthZ,lowerX,z+dir*5.42]]){
    for(let j=0;j<=24;j++){
     const X=THREE.MathUtils.lerp(a,c,j/24),Z=THREE.MathUtils.lerp(b,d,j/24);
     expect(finish(X,Z)).toBe(color);
     expect(ray(X,Z,-8).intersectObjects(ground,false)[0].point.y).toBeCloseTo(-8);
    }
   }
   const groundAt=(X:number,Z:number)=>ray(X,Z,0).intersectObjects(ground,false)[0];
   const landing=groundAt(upperX,z+dir*6.45),street=groundAt(upperX,mouthZ);
   expect(street.object.name).toBe('街道盖板');
   expect((landing.object as THREE.Mesh).material).toBe((street.object as THREE.Mesh).material);
   expect(landing.point.y).toBeCloseTo(street.point.y);
  }
 });
 it('keeps the north and south walking stairs continuous between street and basement',()=>{
  const mall=buildSunkenPlaza();mall.updateMatrixWorld(true);
  const ray=new THREE.Raycaster(),down=new THREE.Vector3(0,-1,0);
  for(const [x,z,dir] of [[42.14,4.2,1],[55.86,71.8,-1]]){
   const path=[[.96,7.92],[.96,1.18],[3.08,1.18],[3.08,7.92]];
   const route=[...path,...path.slice(0,-1).reverse()];let top=-8;
   for(let i=1;i<route.length;i++){
    const [a,b]=route[i-1],[c,d]=route[i],steps=Math.ceil(Math.hypot(c-a,d-b)/.12);
    for(let k=1;k<=steps;k++){
     const X=2*(x+dir*(a+(c-a)*k/steps)-50),Z=2*(z+dir*(b+(d-b)*k/steps)-38);
     const pos={x:X,z:Z};resolveTownWallCollisions(pos,.88,mall.userData.demoColliders,top+.02);
     expect(Math.hypot(pos.x-X,pos.z-Z)).toBeLessThan(.015);
     ray.set(new THREE.Vector3(X,top+1.05,Z),down);
     const surface=ray.intersectObjects(mall.userData.groundSurfaces,false).find(hit=>hit.face!.normal.y>.15);
     expect(surface).toBeDefined();expect(Math.abs(surface!.point.y-top)).toBeLessThan(.36);
     top=surface!.point.y;
    }
    if(i===3)expect(top).toBeCloseTo(0);
   }
   expect(top).toBeCloseTo(-8);
  }
 });
});
