import * as THREE from 'three';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import type {ProximityAutoDoor3D,TownCollider} from '../../../../src/world3d/townTypes';
import {resolveTownWallCollisions} from '../../../../src/world3d/townTypes';
import {buildGlassTower} from '../glassTower';
import {colliderEntry} from '../interactionVisibility';
import {floorY,depth,officeFront,westWC,suiteLength,width} from './plan';

beforeEach(()=>vi.stubGlobal('document',{createElement:()=>({getContext:()=>null})}));
afterEach(()=>vi.unstubAllGlobals());

it('allows the lens through the actual gap in sliding doors while the pedestrian threshold is still closed',()=>{
  const tower=buildGlassTower(),u=tower.userData;
  const door=(u.storefrontDoors as ProximityAutoDoor3D[]).find(d=>d.label==='露台入口')!;
  const {worldX:x,worldY:y,worldZ:z}=door,start=new THREE.Vector3(x,y+2,z-1.7),end=new THREE.Vector3(x,y+2,z+1.7);
  const cameraHit=(a:THREE.Vector3,b:THREE.Vector3)=>(u.getCameraColliders() as TownCollider[]).some(c=>
    !c.disabled&&c.height!>=2.85&&colliderEntry(a,b,c,c.minY!-.24,c.maxY!+.24,.24)<1);
  expect(cameraHit(start,end)).toBe(true);
  door.applyOpenT(.28,1);
  expect(cameraHit(start,end)).toBe(false);
  const standing={x,z};
  resolveTownWallCollisions(standing,.88,u.demoColliders,y+.02);
  expect(Math.abs(standing.z-z)).toBeGreaterThan(.88);
  // At this same moment the glass on either side still blocks the lens.
  for(const off of [-2,2])
    expect(cameraHit(start.clone().add(new THREE.Vector3(off,0,0)),end.clone().add(new THREE.Vector3(off,0,0)))).toBe(true);
  door.applyOpenT(0,1);
  expect(cameraHit(start,end)).toBe(true);
  tower.userData.disposePreview();
});

it('excludes the cut-away upper facade from the camera and restores it with that storey',()=>{
  const tower=buildGlassTower({officeFloors:3}),u=tower.userData;
  const walls=u.getCameraColliders() as TownCollider[];
  const facade=walls.find(c=>Math.abs((c.minY??0)-(floorY(3)*2-.015))<.001&&c.halfW!>20&&Math.abs((c.cz??0)-(2*officeFront-depth))<.05)!;
  expect(facade).toBeDefined();
  const probe=new THREE.Vector3(0,16.02,2*officeFront-depth-1);
  u.updateInterior(probe,new THREE.Vector3(0,27,2*officeFront-depth+4),1/30);
  expect(tower.getObjectByName('4F · 办公')?.visible).toBe(false);
  expect(u.getCameraColliders()).not.toContain(facade);
  expect(u.demoColliders).toContain(facade);
  u.updateInterior(probe,new THREE.Vector3(0,18,2*officeFront-depth+4),1/30);
  expect(tower.getObjectByName('4F · 办公')?.visible).toBe(true);
  expect(u.getCameraColliders()).toContain(facade);
  tower.userData.disposePreview();
});

it('keeps the tower visible from the open terrace until the view crosses the floor above',()=>{
  const tower=buildGlassTower({officeFloors:3}),u=tower.userData;
  try{
    const player=new THREE.Vector3(0,2*floorY(2)+.02,2*officeFront-depth+1.9),upper=tower.getObjectByName('4F · 办公')!;
    u.updateInterior(player,new THREE.Vector3(2,31,depth+6),1/30);
    expect(upper.visible).toBe(true);
    expect(tower.getObjectByName('屋顶设备层')!.visible).toBe(true);
    expect(u.shadowLampsAt(player)).toHaveLength(0);
    expect(u.isCoveredAt(player)).toBe(false);
    u.updateInterior(player,new THREE.Vector3(0,31,2*officeFront-depth-12),1/30);
    expect(upper.visible).toBe(false);
    player.z=10;
    u.updateInterior(player,new THREE.Vector3(0,31,2*officeFront-depth-12),1/30);
    expect(u.shadowLampsAt(player)).toHaveLength(4);
    expect(u.isCoveredAt(player)).toBe(true);
  }finally{u.disposePreview()}
});

it('cuts the suspended ceiling and its luminaires only where they cross the view of the player',()=>{
  const tower=buildGlassTower({officeFloors:1}),u=tower.userData;
  try{
    const floor=tower.getObjectByName('3F · 办公')!;
    const woman=floor.getObjectByName('女卫生间 · 吊顶')!,man=floor.getObjectByName('男卫生间 · 吊顶')!;
    const actor=new THREE.Vector3(2*(westWC+2.5)-width,2*floorY(2)+.02,suiteLength-depth);
    u.updateInterior(actor,actor.clone().add(new THREE.Vector3(0,11,0)),1/30);
    expect(woman.visible).toBe(false);expect(man.visible).toBe(true);
    expect(woman.getObjectByName('店内吸顶灯')).toBeDefined();
    u.updateInterior(actor,actor.clone().add(new THREE.Vector3(0,3,1)),1/30);
    expect(woman.visible).toBe(true);expect(man.visible).toBe(true);
  }finally{u.disposePreview()}
});
