import {afterAll, beforeAll, describe, expect, it, vi} from 'vitest';
import * as THREE from 'three';
import {buildUnifiedWalkInBuilding3D, getWalkInStoreyDimensions, updateProximityAutoDoors3D} from '../utils/architecturalBuildings3D';
import {resolveTownWallCollisions} from './townTypes';

// Exercise the building shell independently of NPC sprite loading and interior furniture.
vi.mock('./interiors/interiorFurnishings3D',()=>({furnishWalkInInterior3D:()=>{}}));
vi.mock('./facadeMaterials3D',async()=>{
 const three=await import('three');
 return {getFacadeBrickTexture:()=>null,getFacadePlasterTexture:()=>null,getFacadePosterTexture:()=>new three.Texture()};
});

describe('walk-in building wall finishes and rear doors',()=>{
 beforeAll(()=>vi.stubGlobal('document',{createElement:()=>({width:0,height:0,getContext:()=>null})}));
 afterAll(()=>vi.unstubAllGlobals());
 it.each(['house','pokemon_center','hotel','poke_mart','restaurant'] as const)('matches %s interior openings and keeps a double rear door interactive',kind=>{
  const texture=new THREE.CanvasTexture({} as HTMLCanvasElement);
  const building=buildUnifiedWalkInBuilding3D({kind,interiorId:`test-${kind}`,townName:'Demo',lotX:0,lotZ:0,baseWorldY:0,localX:0,localY:0,localZ:0,rotY:0,width:36,depth:30,floorTex:texture,woodFloorTex:texture});
  const group=building.shellGroup,objects=(name:string)=>group.getObjectsByProperty('name',name) as THREE.Mesh[];
  const sideWall=objects('Interior_side_wall')[0],backWall=objects('Interior_back_wall')[0];
  if(kind==='house'){
   const windows=objects('Residential_front_window');expect(windows).toHaveLength(4);
   for(const y of [.16,7.66]){const onFloor=windows.filter(win=>win.position.y>=y&&win.position.y<y+7.5);expect(onFloor).toHaveLength(2);expect(onFloor[0].position.x*onFloor[1].position.x).toBeLessThan(0)}
  }
  expect(objects('Interior_side_window_header').length).toBeGreaterThan(0);
  for(const header of objects('Interior_side_window_header'))expect(header.material).toBe(sideWall.material);
  expect(objects('Interior_back_door_header')[0].material).toBe(backWall.material);
  for(const header of objects('Interior_front_window_header'))expect(header.material).toBe(backWall.material);
  for(const header of objects('Interior_rear_window_header'))expect(header.material).toBe(backWall.material);
  const dimensions=getWalkInStoreyDimensions(kind),rear=building.autoDoors.find(d=>d.id===`test-${kind}_back_door`)!;
  if(dimensions.stories===2){
   expect(objects('Switchback_stair_tread')).toHaveLength(20);expect(objects('Switchback_stair_riser')).toHaveLength(20);
   expect(objects('Switchback_turn_landing')).toHaveLength(1);expect(objects('Stair_under_storage')).toHaveLength(1);
   expect(objects('Stair_landing_guard').length).toBeGreaterThanOrEqual(4);expect(objects('Upper_stair_guard').length).toBeGreaterThanOrEqual(4);
   for(const tread of objects('Switchback_stair_tread'))expect((tread.geometry as THREE.BoxGeometry).parameters.height).toBeCloseTo(.18);
   const plan=building.stairZone!.switchback!;
   for(const flight of plan.flights)for(let i=1;i<10;i++){
    const t=i/10,x=(flight.minX+flight.maxX)/2,z=flight.startZ+(flight.endZ-flight.startZ)*t,y=.16+flight.fromY+(flight.toY-flight.fromY)*t;
    const position={x,z};resolveTownWallCollisions(position,.88,building.colliders,y);
    expect(position.x).toBeCloseTo(x);expect(position.z).toBeCloseTo(z);
   }
   const landing=plan.landings[0],z=(landing.minZ+landing.maxZ)/2,y=.16+landing.y;
   for(let i=1;i<8;i++){
    const x=plan.minX+(plan.maxX-plan.minX)*i/8,position={x,z};resolveTownWallCollisions(position,.88,building.colliders,y);
    // Only the middle of the landing is sampled; edges are guarded.
    if(x>plan.minX+1&&x<plan.maxX-1){expect(position.x).toBeCloseTo(x);expect(position.z).toBeCloseTo(z)}
   }
   const upper=plan.flights[1],exitZ=plan.startZ-Math.sign(plan.endZ-plan.startZ)*1.25;
   const exitX=(upper.minX+upper.maxX)/2;
   for(let x=exitX;x<=plan.maxX+1.8;x+=.25){
    const position={x,z:exitZ};resolveTownWallCollisions(position,.88,building.colliders,.16+dimensions.first);
    expect(position.x).toBeCloseTo(x);expect(position.z).toBeCloseTo(exitZ);
   }
  }
  expect(dimensions.rearDoorWidth).toBeCloseTo(dimensions.entryDoorWidth);expect(dimensions.rearDoor).toBeCloseTo(dimensions.entryDoor);
  expect(rear.collider!.halfW).toBeCloseTo(dimensions.rearDoorWidth/2);expect(rear.collider!.height).toBeCloseTo(dimensions.rearDoor);
  const closed=rear.collider!;const player={x:closed.cx!,z:closed.cz!+.1};resolveTownWallCollisions(player,.88,[closed],0);
  expect(Math.abs(player.z-closed.cz!)).toBeGreaterThan(1);
  const leaves=objects('Exterior_back_door_leaf');expect(leaves).toHaveLength(2);
  for(const pane of objects('Side_window_glass')){const box=new THREE.Box3().setFromObject(pane);const storyTop=.16+(pane.position.y>7.66?dimensions.first:0)+dimensions.entryDoor;expect(box.max.y).toBeCloseTo(storyTop)}
  for(const leaf of leaves){const bounds=new THREE.Box3().setFromObject(leaf);expect(bounds.max.y-bounds.min.y).toBeCloseTo(dimensions.rearDoor-.08)}
  rear.isOpen=true;updateProximityAutoDoors3D([rear],[{x:rear.worldX,y:rear.worldY,z:rear.worldZ}],1);
  expect(rear.collider!.disabled).toBe(true);expect(leaves[0].rotation.y).toBeCloseTo(-leaves[1].rotation.y);expect(Math.abs(leaves[0].rotation.y)).toBeGreaterThan(1);
  rear.isOpen=false;updateProximityAutoDoors3D([rear],[{x:rear.worldX,y:rear.worldY,z:rear.worldZ}],1);expect(rear.collider!.disabled).toBe(false);
  if(kind==='house'){
   const front=building.autoDoors.find(d=>d.id==='test-house_front_door')!,frontLeaves=objects('House_front_door_leaf');
   expect(front.mode).toBe('manual');expect(frontLeaves).toHaveLength(2);updateProximityAutoDoors3D([front],[{x:front.worldX,y:front.worldY,z:front.worldZ}],1);expect(front.isOpen).toBe(false);expect(front.collider!.disabled).toBe(false);
   front.isOpen=true;updateProximityAutoDoors3D([front],[{x:front.worldX,y:front.worldY,z:front.worldZ}],1);expect(front.collider!.disabled).toBe(true);expect(frontLeaves[0].rotation.y).toBeCloseTo(-frontLeaves[1].rotation.y);
  }
  building.disposePreview();
 });
 it('mounts the hotel notice on solid side masonry, clear of its windows and entrance',()=>{
  const texture=new THREE.CanvasTexture({} as HTMLCanvasElement),width=44,depth=34;
  const building=buildUnifiedWalkInBuilding3D({kind:'hotel',interiorId:'test-hotel-notice',townName:'Demo',lotX:0,lotZ:0,baseWorldY:0,localX:0,localY:0,localZ:0,rotY:0,width,depth,floorTex:texture,woodFloorTex:texture});
  const group=building.shellGroup;group.updateMatrixWorld(true);
  const posters=group.getObjectsByProperty('name','Facade_poster') as THREE.Mesh[];
  expect(posters).toHaveLength(1);const poster=posters[0],posterBounds=new THREE.Box3().setFromObject(poster);
  expect(poster.position.x).toBeCloseTo(width*.94*.5+.85*.5+.015);
  expect(poster.position.z).toBeCloseTo(0);expect(poster.rotation.y).toBeCloseTo(Math.PI/2);
  expect(building.previewCutaway.frontVisuals).not.toContain(poster);expect(building.previewCutaway.rightVisuals).toContain(poster);
  const walls=group.getObjectsByProperty('name','Exterior_side_wall').map(o=>new THREE.Box3().setFromObject(o));
  expect(walls.some(wall=>Math.abs(posterBounds.min.x-wall.max.x-.015)<.001&&wall.min.z<=posterBounds.min.z&&wall.max.z>=posterBounds.max.z)).toBe(true);
  for(const pane of group.getObjectsByProperty('name','Side_window_glass'))expect(new THREE.Box3().setFromObject(pane).intersectsBox(posterBounds)).toBe(false);
  building.disposePreview();
 });
 it('keeps the shop sign in front of the canopy and above the entrance posts',()=>{
  const texture=new THREE.CanvasTexture({} as HTMLCanvasElement);
  const building=buildUnifiedWalkInBuilding3D({kind:'poke_mart',interiorId:'sign-test',townName:'Demo',lotX:0,lotZ:0,baseWorldY:0,localX:0,localY:0,localZ:0,rotY:0,width:28,depth:26,floorTex:texture,woodFloorTex:texture,signTex:texture});
  building.shellGroup.updateMatrixWorld(true);
  const sign=new THREE.Box3().setFromObject(building.shellGroup.getObjectByName('Commercial_sign_poke_mart_friendly')!);
  const canopy=new THREE.Box3().setFromObject(building.shellGroup.getObjectByName('Building_entrance_canopy')!);
  expect(sign.min.z).toBeGreaterThan(canopy.max.z);
  for(const post of building.shellGroup.getObjectsByProperty('name','Shop_entry_portal_post'))expect(new THREE.Box3().setFromObject(post).max.y).toBeLessThan(sign.min.y);
  building.disposePreview();
 });
});
