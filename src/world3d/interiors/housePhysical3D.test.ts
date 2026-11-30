import {afterAll,beforeAll,describe,expect,it,vi} from 'vitest';
import * as THREE from 'three';
import {buildUnifiedWalkInBuilding3D,updateProximityAutoDoors3D} from '../../utils/architecturalBuildings3D';
import {resolveTownWallCollisions} from '../townTypes';
import {getWalkableSurfaceHeight3D,setWalkableBuildingFloorZones3D} from '../../data/survivorsTactics';
vi.mock('../facadeMaterials3D',async()=>{const three=await import('three');return {getFacadeBrickTexture:()=>null,getFacadePlasterTexture:()=>null,getFacadePosterTexture:()=>new three.Texture()}});

describe('villa physical layout',()=>{
 beforeAll(()=>vi.stubGlobal('document',{createElement:()=>({width:0,height:0,getContext:()=>null})}));
 afterAll(()=>vi.unstubAllGlobals());
 it('keeps shelves off windows and passages open when the relevant doors are opened',()=>{
  const texture=new THREE.CanvasTexture({} as HTMLCanvasElement);
  const b=buildUnifiedWalkInBuilding3D({kind:'house',interiorId:'villa-physical',townName:'Demo',lotX:0,lotZ:0,baseWorldY:0,localX:0,localY:0,localZ:0,rotY:0,width:30,depth:28,floorTex:texture,woodFloorTex:texture});
  b.shellGroup.updateMatrixWorld(true);
  const stair=b.stairZone!.switchback!,wallFace=-30*.94/2+.85*.53+.07;
  expect(stair.minX).toBeCloseTo(wallFace);
  const upperRight=b.shellGroup.getObjectsByProperty('name','Residential_front_window').find(o=>o.position.y>7.66&&o.position.x>0)!;
  expect(new THREE.Box3().setFromObject(upperRight).min.x).toBeGreaterThan(30*.94*.25+.21);
  for(const part of [...b.shellGroup.getObjectsByProperty('name','Interior_partition_wall'),...b.shellGroup.getObjectsByProperty('name','Interior_door_lintel')]){
   const box=new THREE.Box3().setFromObject(part);if(box.min.y<1)expect(box.max.y).toBeLessThanOrEqual(7.66-.26+.001);
  }
  for(const name of ['Interior_wardrobe','House_secondary_wardrobe']){
   const wardrobe=b.shellGroup.getObjectByName(name)!;expect(wardrobe).toBeDefined();
   expect(wardrobe.getObjectsByProperty('name','Wardrobe_tall_door')).toHaveLength(4);expect(wardrobe.getObjectsByProperty('name','Wardrobe_upper_door').length).toBeGreaterThan(4);
   const box=new THREE.Box3().setFromObject(wardrobe);expect(box.max.y).toBeLessThan(15.16);expect(box.max.y).toBeGreaterThan(15.06);
   if(name==='Interior_wardrobe')expect(Math.abs(box.min.z-(-28*.94/2+.52))).toBeLessThan(.12);
   else expect(Math.abs(box.max.x-(30*.94/2-.52))).toBeLessThan(.12);
  }
  const shelves:THREE.Object3D[]=[];b.shellGroup.traverse(o=>{if(['Voxel_bookshelf','House_entry_storage','House_living_storage'].includes(o.name))shelves.push(o)});
  expect(shelves.length).toBeGreaterThanOrEqual(4);
  const panes=[...b.shellGroup.getObjectsByProperty('name','Residential_front_window'),...b.shellGroup.getObjectsByProperty('name','Side_window_glass'),...b.shellGroup.getObjectsByProperty('name','Bedroom_rear_window')];
  for(const shelf of shelves){const a=new THREE.Box3().setFromObject(shelf),ceiling=a.min.y>1?15.155:7.4;expect(ceiling-a.max.y).toBeGreaterThanOrEqual(0);expect(ceiling-a.max.y).toBeLessThan(.15);
   for(const pane of panes){const p=new THREE.Box3().setFromObject(pane);if(a.max.y<=p.min.y||a.min.y>=p.max.y)continue;
    const side=(p.max.x-p.min.x)<(p.max.z-p.min.z);
    const close=side?Math.abs((a.min.x+a.max.x-p.min.x-p.max.x)/2)<1.3:Math.abs((a.min.z+a.max.z-p.min.z-p.max.z)/2)<1.3;
    const overlaps=side?a.min.z<p.max.z&&a.max.z>p.min.z:a.min.x<p.max.x&&a.max.x>p.min.x;
    expect(close&&overlaps,`${shelf.name} covers ${pane.name}`).toBe(false);
   }
  }
  const shower=b.autoDoors.find(door=>door.id==='villa-physical_ground_shower')!;
  expect(shower.mechanism).toBe('sliding');
  const showerLeaf=b.shellGroup.getObjectByName('House_ground_shower_door')!,closedX=showerLeaf.position.x;
  shower.applyOpenT(1,1);expect(showerLeaf.position.x-closedX).toBeGreaterThan(2);expect(showerLeaf.rotation.y).toBe(0);shower.applyOpenT(0,1);
  const balcony=b.autoDoors.find(door=>door.id==='villa-physical_balcony_door')!;
  expect(balcony.mechanism).toBe('swing');balcony.applyOpenT(1,1);
  expect(Math.abs(b.shellGroup.getObjectByName('House_balcony_door_leaf')!.rotation.y)).toBeGreaterThan(1);
  expect(b.previewCutaway.frontVisuals).not.toContain(b.shellGroup.getObjectByName('House_balcony_door_leaf'));balcony.applyOpenT(0,1);
  const blocked={x:shower.worldX,z:shower.worldZ};resolveTownWallCollisions(blocked,.88,b.colliders,.16);
  expect(Math.hypot(blocked.x-shower.worldX,blocked.z-shower.worldZ)).toBeGreaterThan(.1);
  for(const door of b.autoDoors){door.isOpen=true;updateProximityAutoDoors3D([door],[{x:door.worldX,y:door.worldY,z:door.worldZ}],1)}
  expect(b.autoDoors.find(door=>door.id==='villa-physical_balcony_door')?.collider?.disabled).toBe(true);
  expect(b.shellGroup.getObjectsByProperty('name','House_balcony_deck')).toHaveLength(3);
  setWalkableBuildingFloorZones3D([b.stairZone!]);
  expect(getWalkableSurfaceHeight3D(0,28*.94/2+2,7.66)).toBeCloseTo(7.66);
  for(let z=11;z<=16.7;z+=.2){const position={x:0,z};resolveTownWallCollisions(position,.88,b.colliders,7.66);expect(Math.abs(position.z-z)).toBeLessThan(.03)}
  setWalkableBuildingFloorZones3D([]);
  const walk=(x0:number,z0:number,x1:number,z1:number)=>{for(let i=0;i<=40;i++){
   const x=x0+(x1-x0)*i/40,z=z0+(z1-z0)*i/40,p={x,z};resolveTownWallCollisions(p,.88,b.colliders,.16);
   expect(Math.hypot(p.x-x,p.z-z),`route at ${x.toFixed(2)},${z.toFixed(2)}`).toBeLessThan(.03);
  }};
  walk(0,14,0,7.3);walk(0,7.3,-5,7.3);walk(0,7.3,10.2,7.3);walk(10.2,7.3,10.2,-.5);walk(10.2,-.5,9,-.5);walk(9,-.5,9,-3.5);walk(9,-3.5,10.5,-3.5);walk(10.5,-3.5,10.5,-8);
  walk(10.5,-8,shower.worldX,-8);walk(shower.worldX,-8,shower.worldX,-11.3);
  b.disposePreview();
 });
});
