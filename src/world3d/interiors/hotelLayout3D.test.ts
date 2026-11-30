import {afterAll,beforeAll,describe,expect,it,vi} from 'vitest';
import * as THREE from 'three';
import {buildUnifiedWalkInBuilding3D,updateProximityAutoDoors3D} from '../../utils/architecturalBuildings3D';
import {resolveTownWallCollisions} from '../townTypes';
vi.mock('../facadeMaterials3D',async()=>{const three=await import('three');return {getFacadeBrickTexture:()=>null,getFacadePlasterTexture:()=>null,getFacadePosterTexture:()=>new three.Texture()}});
vi.mock('../../data/worldTextures3D',async(importOriginal)=>{const actual=await importOriginal<typeof import('../../data/worldTextures3D')>();return {...actual,getNpcWalkSpriteFrames:()=>({down_idle0:new THREE.Texture()})}});

describe('hotel lobby layout',()=>{
 beforeAll(()=>vi.stubGlobal('document',{createElement:()=>({width:0,height:0,getContext:()=>null})}));
 afterAll(()=>vi.unstubAllGlobals());
 it('creates accessible staff and luggage rooms behind the reception and lounge',()=>{
  const texture=new THREE.CanvasTexture({} as HTMLCanvasElement);
  const b=buildUnifiedWalkInBuilding3D({kind:'hotel',interiorId:'hotel-test',townName:'Demo',lotX:0,lotZ:0,baseWorldY:0,localX:0,localY:0,localZ:0,rotY:0,width:44,depth:34,floorTex:texture,woodFloorTex:texture});
  for(const name of ['Hotel_luggage_shelf','Hotel_stored_luggage','Hotel_staff_sofa','Hotel_staff_desk','Hotel_staff_rear_window'])expect(b.shellGroup.getObjectByName(name)).toBeDefined();
  for(const id of ['hotel-test_luggage_room','hotel-test_staff_room']){
   const door=b.autoDoors.find(d=>d.id===id)!;expect(door).toBeDefined();expect(door.mode).toBe('manual');expect(door.isOpen).toBe(false);
   door.isOpen=true;updateProximityAutoDoors3D([door],[{x:door.worldX,y:door.worldY,z:door.worldZ}],1);
   for(let z=door.worldZ+2;z>=door.worldZ-2;z-=.2){const pos={x:door.worldX,z};resolveTownWallCollisions(pos,.88,b.colliders,.16);expect(Math.hypot(pos.x-door.worldX,pos.z-z),`${id} at ${z}`).toBeLessThan(.03)}
  }
  b.disposePreview();
 });
});
