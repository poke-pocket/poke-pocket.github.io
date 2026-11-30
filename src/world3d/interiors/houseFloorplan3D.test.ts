import {describe,expect,it,vi} from 'vitest';
import * as THREE from 'three';
import {furnishWalkInInterior3D,type InteriorFurnishContext} from './interiorFurnishings3D';
import {updateProximityAutoDoors3D} from '../../utils/architecturalBuildings3D';

describe('villa floor plan',()=>{
 it('keeps the villa unoccupied and provides connected bathrooms and a second bedroom',()=>{
  const shellGroup=new THREE.Group(),doors=vi.fn(),walls=vi.fn(),spawn=vi.fn();
  const ctx={kind:'house',interiorId:'villa',townName:'Demo',shellGroup,npcs:[],colliders:[],autoDoors:[],interactPoints:[],
   lotX:0,lotZ:0,rotY:0,baseWorldY:0,w:28.2,d:26.32,doorW:4.2,floor1Y:.16,floor2Y:7.66,H1:7.5,H2:7.5,
   localToWorldXZ:(x:number,z:number)=>({wx:x,wz:z}),spawnGbaNpc:spawn,
   makeLocalObb:()=>({}),addInteriorWallWithDoor:doors,addSolidPartition:walls} as unknown as InteriorFurnishContext;
  furnishWalkInInterior3D(ctx);
  expect(spawn).not.toHaveBeenCalled();expect(ctx.npcs).toHaveLength(0);
  const ids=doors.mock.calls.map(call=>call[7]?.id);
  expect(ids).toContain('villa_ground_bathroom');expect(ids).toContain('villa_house_bathroom');expect(ids).toContain('villa_secondary_bedroom');
  expect(ids).toContain('villa_kitchen_dining');
  const hall=doors.mock.calls.find(call=>call[7]?.id==='villa_apt_hall_door');expect(hall?.[5]).toBe(4);
  for(const name of ['House_ground_bath_sink','House_ground_bath_toilet','House_ground_bath_shower','House_ground_bath_screen','House_upper_bath_screen','House_bed','House_secondary_bed','House_secondary_wardrobe'])expect(shellGroup.getObjectByName(name)).toBeDefined();
  shellGroup.updateMatrixWorld(true);
  const secondary=new THREE.Box3().setFromObject(shellGroup.getObjectByName('House_secondary_bed')!);
  expect(secondary.min.x).toBeGreaterThan(ctx.w*.25);expect(secondary.max.x).toBeLessThan(ctx.w*.49);
  expect(secondary.min.z).toBeGreaterThan(1.2);expect(secondary.max.z).toBeLessThan(ctx.d*.32-1.4);
  for(const [id,screenName,doorName] of [['villa_ground_shower','House_ground_bath_screen','House_ground_shower_door'],['villa_upper_shower','House_upper_bath_screen','House_upper_shower_door']]){
   const door=ctx.autoDoors.find(item=>item.id===id)!;expect(door.mode).toBe('manual');expect(door.isOpen).toBe(false);
   const screen=new THREE.Box3().setFromObject(shellGroup.getObjectByName(screenName)!);
   expect(screen.max.y-screen.min.y).toBeCloseTo(ctx.H1-(id==='villa_ground_shower'?.26:.08));
   const leaf=shellGroup.getObjectByName(doorName)!,closedX=leaf.position.x;expect(leaf.rotation.y).toBe(0);expect(door.mechanism).toBe('sliding');
   door.isOpen=true;updateProximityAutoDoors3D([door],[{x:door.worldX,y:door.worldY,z:door.worldZ}],1);
   expect(door.collider!.disabled).toBe(true);expect(leaf.rotation.y).toBe(0);expect(leaf.position.x-closedX).toBeGreaterThan(2);
  }
  expect(walls).toHaveBeenCalled();
 });
});
