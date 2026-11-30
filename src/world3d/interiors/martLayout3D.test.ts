import {afterAll,beforeAll,describe,expect,it,vi} from 'vitest';
import * as THREE from 'three';
import {buildUnifiedWalkInBuilding3D,updateProximityAutoDoors3D} from '../../utils/architecturalBuildings3D';
import {resolveTownWallCollisions} from '../townTypes';

vi.mock('../facadeMaterials3D',async()=>{const three=await import('three');return {getFacadeBrickTexture:()=>null,getFacadePlasterTexture:()=>null,getFacadePosterTexture:()=>new three.Texture()}});
vi.mock('../../data/worldTextures3D',async(importOriginal)=>{const actual=await importOriginal<typeof import('../../data/worldTextures3D')>();return {...actual,getNpcWalkSpriteFrames:()=>({down_idle0:new THREE.Texture()})}});

describe('large convenience store',()=>{
 beforeAll(()=>vi.stubGlobal('document',{createElement:()=>({width:0,height:0,getContext:()=>null})}));
 afterAll(()=>vi.unstubAllGlobals());
 it('connects the rear delivery door, receiving, stock, staff rooms and sales floor',()=>{
  const texture=new THREE.CanvasTexture({} as HTMLCanvasElement);
  const b=buildUnifiedWalkInBuilding3D({kind:'poke_mart',interiorId:'mart-test',townName:'Demo',lotX:0,lotZ:0,baseWorldY:0,localX:0,localY:0,localZ:0,rotY:0,width:28,depth:26,floorTex:texture,woodFloorTex:texture});
  for(const name of ['Mart_staff_break_table','Mart_staff_toilet','Mart_staff_sink','Mart_receiving_cartons','Mart_stockroom_rack','Mart_window_seating','Mart_checkout_counter','Mart_drink_cooler','Mart_chest_freezer'])expect(b.shellGroup.getObjectByName(name),name).toBeDefined();
  expect(b.shellGroup.getObjectsByProperty('name','Mart_stocked_shelf')).toHaveLength(3);
  for(const id of ['mart-test_staff_room_door','mart-test_staff_toilet_door','mart-test_receiving_door','mart-test_stockroom_door','mart-test_back_door']){
   const door=b.autoDoors.find(d=>d.id===id);expect(door,id).toBeDefined();door!.isOpen=true;
   updateProximityAutoDoors3D([door!],[{x:door!.worldX,y:door!.worldY,z:door!.worldZ}],1);
   expect(door!.collider?.disabled,id).toBe(true);
  }
  // Find an actual radius-.88 character path, accounting for wall and furniture colliders.
  const step=.3, minX=-13,maxX=13,minZ=-13,maxZ=11,nx=Math.floor((maxX-minX)/step)+1,nz=Math.floor((maxZ-minZ)/step)+1;
  const xAt=(i:number)=>minX+i*step,zAt=(j:number)=>minZ+j*step;
  const key=(i:number,j:number)=>j*nx+i, index=(x:number,z:number)=>[Math.round((x-minX)/step),Math.round((z-minZ)/step)] as const;
  const [si,sj]=index(0,-9),queue=[key(si,sj)],seen=new Set(queue);
  for(let n=0;n<queue.length;n++){
   const cur=queue[n],i=cur%nx,j=Math.floor(cur/nx);
   for(const [di,dj] of [[1,0],[-1,0],[0,1],[0,-1]]){
    const ni=i+di,nj=j+dj,k=key(ni,nj);if(ni<0||ni>=nx||nj<0||nj>=nz||seen.has(k))continue;
    const x=xAt(ni),z=zAt(nj),pos={x,z};resolveTownWallCollisions(pos,.88,b.colliders,.16);
    if(Math.hypot(pos.x-x,pos.z-z)>.025)continue;seen.add(k);queue.push(k);
   }
  }
  for(const [label,x,z] of [['rear door',0,-12],['stock room',7,-8],['shop floor',0,8],['break room',-10,-8],['toilet',-5.5,-8]] as const){
   const [i,j]=index(x,z);expect(seen.has(key(i,j)),label).toBe(true);
  }
  b.disposePreview();
 });
});
