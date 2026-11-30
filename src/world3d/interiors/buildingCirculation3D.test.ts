import {afterAll,beforeAll,describe,expect,it,vi} from 'vitest';
import * as THREE from 'three';
import {buildUnifiedWalkInBuilding3D,updateProximityAutoDoors3D} from '../../utils/architecturalBuildings3D';
import {resolveTownWallCollisions,type TownCollider} from '../townTypes';
import {buildGalleryApartment} from '../../../tools/world-demo/src/galleryApartment';
import {buildSunkenPlaza} from '../../../tools/world-demo/src/sunkenPlaza';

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
 it('opens the apartment shower and leaves a route from the home into it',()=>{
  const b=buildGalleryApartment();const doors=b.userData.demoDoors;
  for(const id of ['gallery-bathroom-102','gallery-shower-102'])open(doors,id);
  expect(b.getObjectsByProperty('name','Bathroom_ceiling')).toHaveLength(6);
  expect(b.getObjectsByProperty('name','Bathroom_mirror')).toHaveLength(6);
  expect(reachable(b.userData.demoColliders,.16,[3.65,1],[-6.2,-12.1],[-7.4,7.4,-16.8,2.8])).toBe(true);
  b.updateMatrixWorld(true);
  for(const level of [1,2]){
   const group=b.getObjectByName(`Apartment_level_${level}`)!;
   const beds=group.children.filter(o=>o.name==='Apartment_bed'),windows=group.children.filter(o=>o.name==='Apartment_back_window');
   const sofas=group.children.filter(o=>o.name==='Apartment_sofa');expect(sofas).toHaveLength(3);
   for(let i=0;i<3;i++){
    const bed=new THREE.Box3().setFromObject(beds[i]),window=new THREE.Box3().setFromObject(windows[i]),sofa=new THREE.Box3().setFromObject(sofas[i]);
    expect(window.max.x).toBeLessThan(bed.min.x);
    expect(sofa.min.x).toBeCloseTo(-22.5+i*15+.15,1);
    expect(bed.min.z).toBeCloseTo(-16.85,1);
    for(const name of ['Apartment_entry_cabinet','Apartment_kitchen_range','Apartment_kitchen_sink','Apartment_fridge']){
     const object=group.children.filter(o=>o.name===name)[i],box=new THREE.Box3().setFromObject(object);
     expect(box.max.x,name).toBeCloseTo(-7.5+i*15-.15,1);
    }
    const shelf=group.children.filter(o=>o.name==='Apartment_shelf')[i];
    expect(new THREE.Box3().setFromObject(shelf).min.x).toBeCloseTo(-22.5+i*15+.15,1);
   }
  }
 });
 it('keeps a service route behind the sunken shop and an open courtyard spine',()=>{
  const b=buildSunkenPlaza(),doors=b.userData.demoDoors;
  expect(b.getObjectsByProperty('name','Plaza_kiosk_counter')).toHaveLength(2);
  open(doors,'sunken-mart_back_door');
  expect(reachable(b.userData.demoColliders,-4,[0,10],[0,-14.2],[-15.5,15.5,-15.5,15.5])).toBe(true);
 });
});
