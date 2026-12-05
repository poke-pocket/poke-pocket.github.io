import {furnitureHandleTargets,buildNearbyInteractionActions} from './nearbyInteraction';
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { buildApprovedVilla } from './approvedVilla';
import { resolveTownWallCollisions } from '../../../src/world3d/townTypes';
import { getWalkableSurfaceHeight3D, setWalkableBuildingFloorZones3D } from '../../../src/data/survivorsTactics';
import { updateProximityAutoDoors3D } from '../../../src/utils/architecturalBuildings3D';
import { buildInteractActionsForTarget } from '../../../src/components/arena3d/ArenaTownSocialAndBusOverlay';
import { interactionBlocked } from './interactionVisibility';

const opts={interiorId:'test-villa',townName:'Demo',lotX:0,lotZ:0,localX:0,localZ:0,rotY:0,width:30,depth:28,floorTex:new THREE.CanvasTexture({} as HTMLCanvasElement)};
const X=(x:number)=>-30*.94*1.2/2+x*(30*.94*1.2/16),Z=(z:number)=>-28*.94/2+z*(28*.94/12);

describe('approved walkable villa',()=>{
 it('builds the requested rooms and functional doors, with a connected terrace',()=>{
  const b=buildApprovedVilla(opts);b.shellGroup.updateMatrixWorld(true);
  for(const name of ['Villa_ground_floor','Villa_garage_floor','Villa_terrace_deck','Villa_under_landing_cabinet','Villa_under_stair_Mop','Villa_water_bar','Villa_foyer_cabinet','Villa_double_fridge','Villa_reading_rug','Villa_master_oval_rug','Villa_single_bed_1','Villa_single_bed_2','Villa_master_bed','Villa_study_full_width_desk'])expect(b.shellGroup.getObjectByName(name),name).toBeDefined();
  for(const id of ['front','garage','ground_bath','ground_shower','upper_bath','upper_shower','master_bath','master_shower','bed1','bed2','study','balcony','terrace_hall'])expect(b.autoDoors.some(d=>d.id===`test-villa_${id}`),id).toBe(true);
  expect(b.autoDoors.find(d=>d.id==='test-villa_ground_shower')?.mechanism).toBe('sliding');
  expect(b.shellGroup.userData.demoCurtains.length).toBeGreaterThanOrEqual(3);
  const window=b.shellGroup.userData.demoWindows.find((w:{mechanism:string})=>w.mechanism==='sliding');expect(window).toBeDefined();const initial=window.getOpen();window.toggle();window.tick(1);expect(window.getOpen()).toBe(!initial);expect(b.colliders.some(c=>c.disabled)).toBe(true);
  const door=b.autoDoors.find(d=>d.id==='test-villa_front')!;const leaf=b.shellGroup.getObjectsByProperty('name','Villa_swing_leaf')[0].parent!;
  door.applyOpenT(1,1);expect(Math.abs(leaf.rotation.y)).toBeGreaterThan(1);door.applyOpenT(0,1);
  setWalkableBuildingFloorZones3D([b.stairZone!]);
  expect(getWalkableSurfaceHeight3D(X(18),Z(9),7.66)).toBeCloseTo(7.66);
  setWalkableBuildingFloorZones3D([]);b.disposePreview();
 });
 it('supports independent outdoor options and keeps the kitchen counters connected',()=>{
  const b=buildApprovedVilla({...opts,outdoor:{frontYard:true,sideYard:true,parking:true}});b.shellGroup.updateMatrixWorld(true);
  for(const name of ['Front_yard_lawn','Side_yard_lawn','Home_parking_surface'])expect(b.shellGroup.getObjectByName(name)).toBeDefined();
  const back=new THREE.Box3().setFromObject(b.shellGroup.getObjectByName('Villa_kitchen_counter_sink')!),side=new THREE.Box3().setFromObject(b.shellGroup.getObjectByName('Villa_kitchen_counter_right')!);
  expect(back.max.x).toBeCloseTo(side.min.x,4);expect(b.shellGroup.getObjectsByProperty('name','Villa_terrace_deck')).toHaveLength(2);b.disposePreview();
 });
 it('fits the refrigerator into a ceiling-height continuous cabinet run',()=>{
  const b=buildApprovedVilla(opts);b.shellGroup.updateMatrixWorld(true);
  const bounds=(name:string)=>new THREE.Box3().setFromObject(b.shellGroup.getObjectByName(name)!);
  const fridge=bounds('Villa_double_fridge'),overhead=bounds('Villa_fridge_overhead_cabinet'),tall=bounds('Villa_kitchen_tall_cabinet'),sink=bounds('Villa_kitchen_counter_sink');
  expect(overhead.min.y).toBeCloseTo(fridge.max.y,4);
  expect(overhead.max.y).toBeCloseTo(tall.max.y,4);
  expect(overhead.min.z).toBeCloseTo(tall.max.z,4);
  expect(overhead.max.z).toBeCloseTo(sink.min.z,4);
  expect(overhead.max.x).toBeCloseTo(tall.max.x,4);
  expect(tall.min.z).toBeCloseTo(Z(6.46),4);
  expect(b.shellGroup.getObjectsByProperty('name','Villa_fridge_overhead_cabinet_panel')).toHaveLength(4);
  expect(b.shellGroup.getObjectsByProperty('name','Villa_kitchen_counter_sink_panel')).toHaveLength(8);
  expect(b.shellGroup.getObjectsByProperty('name','Villa_stove_burner')).toHaveLength(3);
  const kitchenDoor=b.autoDoors.find(d=>d.id==='test-villa_kitchen')!;
  const moving=b.shellGroup.getObjectByName('Villa_kitchen_sliding_leaf')!,fixed=b.shellGroup.getObjectByName('Villa_kitchen_fixed_glass')!;
  expect((moving as THREE.Mesh).material).toBe((fixed as THREE.Mesh).material);
  const startX=moving.position.x;kitchenDoor.applyOpenT(1,1);
  expect(moving.position.x).toBeLessThan(startX);expect(moving.position.x).toBeCloseTo(fixed.position.x,4);
  const balcony=b.autoDoors.find(d=>d.id==='test-villa_balcony')!;
  const left=b.shellGroup.getObjectByName('Villa_balcony_left_sliding_leaf')!,right=b.shellGroup.getObjectByName('Villa_balcony_right_sliding_leaf')!;
  const originalLeft=left.position.x,originalRight=right.position.x;balcony.applyOpenT(1,1);
  expect(left.position.x).toBeLessThan(originalLeft);expect(right.position.x).toBeGreaterThan(originalRight);
  const outer=b.shellGroup.getObjectsByProperty('name','Villa_balcony_fixed_glass');expect(outer).toHaveLength(2);
  expect(left.position.x).toBeCloseTo(outer[0].position.x,4);expect(right.position.x).toBeCloseTo(outer[1].position.x,4);
  expect(b.shellGroup.userData.demoCurtains.some((c:{label:string})=>c.label==='主卧阳台门窗帘')).toBe(true);
  const transoms=b.shellGroup.getObjectsByProperty('name','Villa_glass_transom') as THREE.Mesh[];
  expect(transoms).toHaveLength(3);expect(transoms.every(t=>(t.material as THREE.Material).transparent)).toBe(true);
  expect(b.shellGroup.getObjectsByProperty('name','Villa_bath_ceiling')).toHaveLength(3);
  expect(b.shellGroup.getObjectsByProperty('name','Villa_bedroom_wardrobe_1_panel').length).toBeGreaterThan(3);
  const vanity=bounds('Villa_master_bath_storage'),basin=bounds('Villa_master_sink'),mirror=bounds('Villa_master_bath_mirror'),mirrorCabinet=bounds('Villa_master_mirror_cabinet');
  expect(basin.min.y).toBeCloseTo(vanity.max.y,4);expect(mirror.min.y).toBeGreaterThan(basin.max.y);
  expect(mirrorCabinet.min.y).toBeGreaterThan(mirror.max.y);
  b.disposePreview();
 });
 it('extends the kitchen window above the sink and behind the fridge cabinet',()=>{
  const b=buildApprovedVilla(opts);b.shellGroup.updateMatrixWorld(true);
  const bounds=(name:string)=>new THREE.Box3().setFromObject(b.shellGroup.getObjectByName(name)!);
  const window=bounds('Villa_kitchen_window'),cabinet=bounds('Villa_fridge_overhead_cabinet'),basin=bounds('Villa_kitchen_sink_basin');
  expect(window.max.x-window.min.x).toBeGreaterThan(X(15.4)-X(14.1));
  expect(window.min.x).toBeLessThan(cabinet.max.x);
  expect(window.min.y).toBeGreaterThan(basin.max.y);
  expect(window.min.x).toBeLessThan(basin.max.x);
  b.disposePreview();
 });
 it('keeps both stair flights and their turning landing traversable',()=>{
  const b=buildApprovedVilla(opts), plan=b.stairZone!.switchback!;
  for(const door of b.autoDoors)if(door.collider)door.collider.disabled=true;
  const probe=(x:number,z:number,y:number)=>{const p={x,z};resolveTownWallCollisions(p,.88,b.colliders,y);expect(Math.hypot(p.x-x,p.z-z),`stair blocked x=${x.toFixed(2)} z=${z.toFixed(2)} y=${y.toFixed(2)}`).toBeLessThan(.03)};
  for(const f of plan.flights)for(let i=0;i<=50;i++){const t=i/50;probe((f.minX+f.maxX)/2,f.startZ+(f.endZ-f.startZ)*t,.16+f.fromY+(f.toY-f.fromY)*t)}
  const l=plan.landings[0],z=(l.minZ+l.maxZ)/2;for(let i=0;i<=20;i++)probe(plan.flights[0].minX+(plan.flights[0].maxX-plan.flights[0].minX)/2+(plan.flights[1].minX-plan.flights[0].minX)*i/20,z,.16+l.y);
  b.disposePreview();
 });
 it('keeps characters from walking through tables and desks on their own floor',()=>{
  const b=buildApprovedVilla(opts);b.shellGroup.updateMatrixWorld(true);
  for(const [name,y] of [['Villa_coffee_table',.16],['Villa_bedroom_desk_1',7.66],['Villa_study_full_width_desk',7.66]] as const){
   const box=new THREE.Box3().setFromObject(b.shellGroup.getObjectByName(name)!),center=box.getCenter(new THREE.Vector3()),p={x:center.x,z:center.z};
   resolveTownWallCollisions(p,.88,b.colliders,y);
   expect(Math.hypot(p.x-center.x,p.z-center.z),name).toBeGreaterThan(.1);
  }
  b.disposePreview();
 });
 it('opens fridge and cabinet fronts through their furniture interactions',()=>{
  const b=buildApprovedVilla(opts);
  for(const id of ['test-villa_fridge','test-villa_Villa_bedroom_wardrobe_1_0','test-villa_Villa_kitchen_counter_sink_0','test-villa_Villa_study_bookcase_top_0']){
   const d=b.autoDoors.find(item=>item.id===id)!;expect(d,id).toBeDefined();expect(d.interactionKind).toBeTruthy();
   const point=b.interactPoints.find(item=>item.doorRef===d)!;
   const targets=furnitureHandleTargets(point);
   expect(targets.length).toBe(d.furnitureParts!.length);
   targets.forEach((target,i)=>{
    expect(target.markerObject?.parent).toBe(target.pickObjects![0]);
    expect(buildNearbyInteractionActions([{id:target.id,point:target}]).map(a=>a.actionId)).toEqual(['furniture_toggle_'+i]);
   });
   expect(buildInteractActionsForTarget(point,null).actions[0]?.label).toMatch(/打开/);
   d.isOpen=true;updateProximityAutoDoors3D([d],[{x:d.worldX,y:d.worldY,z:d.worldZ}],1);
   expect(d.openT).toBeCloseTo(1);expect(buildInteractActionsForTarget(point,null).actions[0]?.label).toMatch(/关闭/);
  }
  const fridgeDoors=b.shellGroup.getObjectsByProperty('name','Villa_fridge_door_pivot');
  expect(fridgeDoors).toHaveLength(2);expect(fridgeDoors[0].rotation.y).toBeGreaterThan(1);expect(fridgeDoors[1].rotation.y).toBe(0);
  const fridge=b.autoDoors.find(d=>d.id==='test-villa_fridge')!,right=fridge.furnitureParts![1].door;right.isOpen=true;
  updateProximityAutoDoors3D([right],[{x:right.worldX,y:right.worldY,z:right.worldZ}],1);expect(fridgeDoors[1].rotation.y).toBeLessThan(-1);
  const wardrobe=b.autoDoors.find(d=>d.id==='test-villa_Villa_bedroom_wardrobe_1_0')!;
  const pivot=b.shellGroup.getObjectByName('Villa_bedroom_wardrobe_1_door_pivot')!;expect(pivot.rotation.y).toBe(0);
  const cabinetDoor=wardrobe.furnitureParts![1].door;cabinetDoor.isOpen=true;updateProximityAutoDoors3D([cabinetDoor],[{x:cabinetDoor.worldX,y:cabinetDoor.worldY,z:cabinetDoor.worldZ}],1);expect(Math.abs(pivot.rotation.y)).toBeGreaterThan(1);
  b.disposePreview();
 });
 it('places the washer above the dryer with independent doors',()=>{
  const b=buildApprovedVilla(opts);b.shellGroup.updateMatrixWorld(true);
  const washer=b.autoDoors.find(d=>d.id==='test-villa_washer')!,dryer=b.autoDoors.find(d=>d.id==='test-villa_dryer')!;
  expect(washer.interactionKind).toBe('washer');expect(dryer.interactionKind).toBe('dryer');
  const w=b.shellGroup.getObjectByName('Villa_washer_door_pivot')!,d=b.shellGroup.getObjectByName('Villa_dryer_door_pivot')!;
  washer.isOpen=true;updateProximityAutoDoors3D([washer,dryer],[{x:washer.worldX,y:washer.worldY,z:washer.worldZ}],1);
  expect(w.rotation.y).toBeLessThan(-1);expect(d.rotation.y).toBe(0);
  expect(buildInteractActionsForTarget(b.interactPoints.find(p=>p.doorRef===dryer)!,null).actions[0].label).toBe('打开烘干机门');
  const washerBox=new THREE.Box3().setFromObject(b.shellGroup.getObjectByName('Villa_utility_washer')!),dryerBox=new THREE.Box3().setFromObject(b.shellGroup.getObjectByName('Villa_utility_dryer')!);
  expect(washerBox.min.y).toBeCloseTo(dryerBox.max.y,4);
  expect(washerBox.min.x).toBeCloseTo(dryerBox.min.x,4);expect(washerBox.min.z).toBeCloseTo(dryerBox.min.z,4);
  const washerPoint=b.interactPoints.find(p=>p.doorRef===washer)!,dryerPoint=b.interactPoints.find(p=>p.doorRef===dryer)!;
  expect(washerPoint.markerObject).toBeDefined();expect(dryerPoint.markerObject).toBeDefined();
  expect(washerPoint.markerObject!.getWorldPosition(new THREE.Vector3()).y).toBeGreaterThan(dryerPoint.markerObject!.getWorldPosition(new THREE.Vector3()).y);
  for(const name of ['Villa_utility_washer','Villa_utility_dryer']){
   const box=new THREE.Box3().setFromObject(b.shellGroup.getObjectByName(name)!),p={x:(box.min.x+box.max.x)/2,z:(box.min.z+box.max.z)/2},before={...p};
   resolveTownWallCollisions(p,.88,b.colliders,box.min.y);expect(Math.hypot(p.x-before.x,p.z-before.z)).toBeGreaterThan(.1);
  }
  b.disposePreview();
 });
 it('keeps the garage door below the balcony while it opens',()=>{
  const b=buildApprovedVilla(opts),door=b.autoDoors.find(d=>d.id==='test-villa_garage')!;
  const panels=b.shellGroup.getObjectsByProperty('name','Villa_garage_door_panel');expect(panels).toHaveLength(8);
  for(const t of [0,.25,.5,.75,1]){
   door.applyOpenT(t,1);b.shellGroup.updateMatrixWorld(true);
   for(const panel of panels)expect(new THREE.Box3().setFromObject(panel).max.y).toBeLessThan(b.floor1CeilingY-.2);
  }
  expect(panels.every(panel=>panel.position.z<0)).toBe(true);b.disposePreview();
 });
 it('connects the upper landing to both bedrooms, bathrooms, study and balcony',()=>{
  const b=buildApprovedVilla(opts);for(const door of b.autoDoors)if(door.collider)door.collider.disabled=true;
  const walk=(a:[number,number],c:[number,number])=>{for(let i=0;i<=35;i++){
   const t=i/35,x=X(a[0]+(c[0]-a[0])*t),z=Z(a[1]+(c[1]-a[1])*t),p={x,z};resolveTownWallCollisions(p,.88,b.colliders,7.66);
   expect(Math.hypot(p.x-x,p.z-z),`upper route blocked at ${(a[0]+(c[0]-a[0])*t).toFixed(2)},${(a[1]+(c[1]-a[1])*t).toFixed(2)}`).toBeLessThan(.03);
  }};
  walk([3,5.65],[10.4,5.65]);walk([6.98,5.65],[6.98,3.5]);walk([10.2,5.65],[10.2,3.5]);
  walk([5.5,5.65],[5.5,8.5]);walk([9.05,5.65],[9.05,9.5]);
  walk([10.4,5.65],[15,5.65]);walk([15,5.65],[18,5.65]);walk([18,5.65],[18,3.65]);walk([18,3.65],[19.5,3.65]);
  walk([10.5,5.65],[10.5,10.55]);walk([10.5,10.55],[17,10.55]);walk([17.5,5.6],[17.5,7.2]);b.disposePreview();
 });
 it('leaves a continuous entry to stair approach when doors are open',()=>{
  const b=buildApprovedVilla(opts);for(const door of b.autoDoors)if(door.collider)door.collider.disabled=true;
  const walk=(a:[number,number],c:[number,number])=>{for(let i=0;i<=30;i++){
   const t=i/30,x=X(a[0]+(c[0]-a[0])*t),z=Z(a[1]+(c[1]-a[1])*t),p={x,z};resolveTownWallCollisions(p,.88,b.colliders,.18);
   expect(Math.hypot(p.x-x,p.z-z),`blocked at plan ${(a[0]+(c[0]-a[0])*t).toFixed(2)},${(a[1]+(c[1]-a[1])*t).toFixed(2)}`).toBeLessThan(.03);
  }};
  walk([5.05,12.6],[5.05,5.55]);walk([5.05,5.55],[1,5.55]);walk([1,5.55],[1,4.9]);
  walk([5.05,5.4],[7.3,5.4]);walk([7.3,5.4],[7.3,10.3]);walk([7.3,10.3],[9.5,10.3]);
  walk([14.4,5.4],[14.4,10.2]);walk([15.1,5.75],[17.1,5.75]);walk([19.05,5.1],[19.05,7.3]);walk([18.05,5.1],[18.05,3.1]);b.disposePreview();
 });
 it('allows passage through the kitchen after opening only its own sliding door',()=>{
  const b=buildApprovedVilla(opts),door=b.autoDoors.find(d=>d.id==='test-villa_kitchen')!;
  expect(door.collider?.disabled).toBeFalsy();door.isOpen=true;
  updateProximityAutoDoors3D([door],[{x:door.worldX,y:door.worldY,z:door.worldZ}],1);
  expect(door.collider?.disabled).toBe(true);
  for(let i=0;i<=35;i++){
   const x=X(14.4),z=Z(7.25+(5.45-7.25)*i/35),p={x,z};resolveTownWallCollisions(p,.88,b.colliders,.16);
   expect(Math.hypot(p.x-x,p.z-z),`kitchen passage at ${i}`).toBeLessThan(.03);
  }
  b.disposePreview();
 });
 it('blocks interaction through the kitchen door until it opens and keeps its handle attached',()=>{
  const b=buildApprovedVilla(opts),door=b.autoDoors.find(d=>d.id==='test-villa_kitchen')!;
  const point=b.interactPoints.find(p=>p.doorRef===door)!,handle=point.markerObject!;
  expect(handle.name).toBe('Villa_door_handle');b.shellGroup.updateMatrixWorld(true);
  const closedPosition=handle.getWorldPosition(new THREE.Vector3());
  const inside={x:X(14.4),y:1.36,z:Z(7.25)},outside={x:X(14.4),y:1.36,z:Z(5.45)};
  expect(interactionBlocked(inside,outside,b.colliders)).toBe(true);
  door.isOpen=true;updateProximityAutoDoors3D([door],[{x:door.worldX,y:door.worldY,z:door.worldZ}],1);
  b.shellGroup.updateMatrixWorld(true);expect(handle.getWorldPosition(new THREE.Vector3()).distanceTo(closedPosition)).toBeGreaterThan(1);
  expect(interactionBlocked(inside,outside,b.colliders)).toBe(false);
  b.disposePreview();
 });
 it('blocks interaction through a closed window and allows it through its opened pane',()=>{
  const b=buildApprovedVilla(opts),window=b.shellGroup.userData.demoWindows.find((w:{label:string})=>w.label==='阅读区窗户');
  const inside={x:X(5.4),y:2.16,z:Z(1.1)},outside={x:X(5.4),y:2.16,z:Z(-.7)};
  expect(interactionBlocked(inside,outside,b.colliders)).toBe(true);
  if(!window.getOpen())window.toggle();window.tick(1);
  expect(interactionBlocked(inside,outside,b.colliders)).toBe(false);
  b.disposePreview();
 });
});
