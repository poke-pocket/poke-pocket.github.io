import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { buildGalleryApartment } from './galleryApartment';
import {bedPlaces,onMattress,seatLanding} from './demoSeats';
import {furnitureSurfaces,estimateFurnitureHeight} from '../../../src/world3d/furnitureSupport3D';
import plan from './gallery/unit-plan.json';
import { resolveTownWallCollisions, type ProximityAutoDoor3D, type TownInteractPoint, type TownCollider } from '../../../src/world3d/townTypes';
import { updateProximityAutoDoors3D } from '../../../src/utils/architecturalBuildings3D';
import {buildNearbyInteractionActions,furnitureHandleTargets} from './nearbyInteraction';
import {furniturePartBlocked} from './objectPicking';
import { interactionBlocked } from './interactionVisibility';
import { createDemoPlans } from './demoFloorPlans';
import { createDemoNavigator } from './demoNavigation';

describe('outdoor gallery apartment', () => {
  it('creates individual homes on both floors and reveals the occupied room', () => {
    const building = buildGalleryApartment();
    expect(building.userData.demoDoors.map((door: {id:string}) => door.id).filter((id:string)=>id.startsWith('gallery-room-')||id==='gallery-stairhead-door')).toEqual([
      'gallery-room-101', 'gallery-room-102', 'gallery-room-103',
      'gallery-room-201', 'gallery-room-202', 'gallery-room-203',
      'gallery-stairhead-door',
    ]);
    expect(building.getObjectByName('Outdoor_gallery_2')).toBeDefined();
    expect(building.getObjectByName('Steel_stair_tread')).toBeDefined();
    expect(building.getObjectByName('Steel_roof_stair_tread')).toBeDefined();
    expect(building.getObjectByName('Stair_canopy_roof')).toBeDefined();
    expect(building.getObjectByName('Stair_roof_rear_landing')).toBeDefined();
    expect(building.getObjectByName('Stairhead_roof')).toBeDefined();
    expect(building.getObjectByName('Stair_LED_strip')).toBeDefined();
    expect(building.getObjectByName('Stair_light')).toBeDefined();
    expect(building.getObjectByName('Bathroom_toilet')).toBeDefined();
    expect(building.getObjectByName('Apartment_kitchen_range')).toBeDefined();
    expect(building.getObjectByName('Apartment_entry_floor')).toBeDefined();
    const count=(name:string)=>{let n=0;building.traverse(o=>{if(o.name===name)n++});return n};
    expect(count('Building_breaker_panel')).toBe(6);
    expect(count('Building_indoor_ac')).toBe(6);
    expect(count('Building_outdoor_ac')).toBe(6);
    expect(count('Apartment_ac_drain')).toBe(6);
    expect(count('Apartment_room_LED')).toBe(18);
    expect(count('Gallery_corridor_light')).toBe(6);
    expect(count('Apartment_back_window')).toBe(6);
    expect(count('Apartment_side_window')).toBe(4);
    expect(building.userData.demoCurtains).toHaveLength(16);
    const steps:THREE.Object3D[]=[];building.traverse(o=>{if(o.name==='Steel_stair_tread')steps.push(o)});
    expect(steps).toHaveLength(16);
    expect(steps[0].position.z).toBeLessThan(steps[15].position.z);
    const rails:THREE.Object3D[]=[];building.traverse(o=>{if(o.name==='Steel_stair_handrail')rails.push(o)});
    expect(rails).toHaveLength(3);
    expect(new THREE.Vector3(0,0,1).applyQuaternion(rails[0].quaternion).y).toBeGreaterThan(0);
    expect(new THREE.Vector3(0,0,1).applyQuaternion(rails[1].quaternion).y).toBeLessThan(0);
    expect(building.getObjectByName('Stair_mid_outer_guard')).toBeDefined();
    building.updateMatrixWorld(true);
    const landingBox=new THREE.Box3().setFromObject(building.getObjectByName('Stair_mid_landing')!);
    const galleryBox=new THREE.Box3().setFromObject(building.getObjectByName('Outdoor_gallery_2')!);
    expect(landingBox.max.x).toBeCloseTo(galleryBox.min.x);
    expect(landingBox.max.y).toBeCloseTo(galleryBox.max.y);
    expect(landingBox.min.z).toBeGreaterThanOrEqual(galleryBox.min.z);
    expect(landingBox.max.z).toBeLessThanOrEqual(galleryBox.max.z);
    expect(landingBox.min.z).toBeCloseTo(galleryBox.min.z);
    expect(landingBox.max.z).toBeCloseTo(galleryBox.max.z);
    const roofBox=new THREE.Box3().setFromObject(building.getObjectByName('Apartment_roof')!);
    const topLanding=new THREE.Box3().setFromObject(building.getObjectByName('Stair_roof_rear_landing')!);
    const stairCanopy=new THREE.Box3().setFromObject(building.getObjectByName('Stair_canopy_roof')!);
    expect(topLanding.min.z).toBeGreaterThan(roofBox.min.z);
    expect(topLanding.max.y).toBeCloseTo(roofBox.max.y);
    expect(topLanding.max.x).toBeCloseTo(roofBox.min.x);
    expect(building.getObjectByName('Roof_stair_bridge')).toBeUndefined();
    const roofDoor=building.getObjectByName('Stairhead_door')!;
    expect(roofDoor.position.z).toBeGreaterThan(topLanding.min.z);
    expect(roofDoor.position.z).toBeLessThan(topLanding.max.z);
    const topStep=building.getObjectsByProperty('name','Steel_roof_stair_tread').at(-1)!;
    expect(new THREE.Box3().setFromObject(topStep).max.y).toBeCloseTo(topLanding.max.y);
    const westWall=new THREE.Box3().setFromObject(building.getObjectByName('Stairhead_west_wall')!);
    expect(westWall.max.y).toBeCloseTo(stairCanopy.min.y);
    expect(westWall.min.z).toBeGreaterThanOrEqual(topLanding.min.z);
    expect(westWall.max.z).toBeLessThanOrEqual(topLanding.max.z);
    expect(building.getObjectByName('Gallery_end_guard')).toBeDefined();
    expect(building.getObjectsByProperty('name','Roof_ladder_rung').length).toBeGreaterThan(10);
    expect(building.getObjectByName('Rear_roof_stair_tread')).toBeUndefined();
    expect(stairCanopy.min.z).toBeGreaterThan(roofBox.min.z);
    expect(stairCanopy.max.z).toBeCloseTo(galleryBox.max.z);
    expect(steps[15].position.z-steps[0].position.z).toBeLessThan(14);
    for(const name of ['Bathroom_shower_tray','Bathroom_sink','Apartment_kitchen_sink','Apartment_fridge','Apartment_entry_floor'])expect(building.getObjectByName(name)).toBeDefined();
    const roof = building.getObjectByName('Apartment_roof')!;
    building.userData.updateInterior(new THREE.Vector3(-8.35, 5.58, 0),new THREE.Vector3(-8.35,15,20),1);
    expect(roof.visible).toBe(false);
    building.userData.updateInterior(new THREE.Vector3(0, 0, 20),new THREE.Vector3(0,15,30),1);
    expect(roof.visible).toBe(true);
  });
  it('reveals the next floor gradually on the stair flight and reverses when descending',()=>{
    const root=buildGalleryApartment({floors:3});
    const upper=root.getObjectByName('Apartment_floor_2') as THREE.Mesh<THREE.BufferGeometry,THREE.Material>;
    const third=root.getObjectByName('Apartment_floor_3')!;
    const camera=new THREE.Vector3(-24,19,12),slab=5.56;
    const at=(y:number)=>{
      root.userData.updateInterior(new THREE.Vector3(-25.4,y,-3),camera,1,2.85);
      expect(third.visible).toBe(false);
      return upper.visible?upper.material.opacity:0;
    };
    expect(at(.16)).toBe(0);
    const headAtSlab=at(slab-2.85),halfway=at(slab-1.45),lastStep=at(slab-.34);
    expect(headAtSlab).toBeGreaterThan(0);expect(headAtSlab).toBeLessThan(halfway);
    expect(halfway).toBeLessThan(lastStep);expect(lastStep).toBeLessThan(1);
    expect(at(slab)).toBe(1);expect(at(slab-1.45)).toBeCloseTo(halfway);expect(at(.16)).toBe(0);
  });
  it('cuts the foreground wall but keeps the door identifiable from both sides',()=>{
    const building=buildGalleryApartment(),level=building.getObjectByName('Apartment_level_1')!;
    const door=level.children.find(o=>o.name==='Apartment_front_door'&&Math.abs(o.position.x-2.13)<.2)!;
    const doorMesh=door.children[0] as THREE.Mesh;
    const backWalls=level.children.filter(o=>o.name==='Apartment_back_wall');
    const player=new THREE.Vector3(3.65,.2,0),front=new THREE.Vector3(3.65,5,25),back=new THREE.Vector3(3.65,5,-35);
    building.updateMatrixWorld(true);
    building.userData.updateInterior(player,front,.03);
    expect(doorMesh.visible).toBe(true);expect((doorMesh.material as THREE.Material).opacity).toBeGreaterThan(0);
    building.userData.updateInterior(player,front,1);expect(doorMesh.visible).toBe(true);
    expect((doorMesh.material as THREE.Material).opacity).toBeCloseTo(.28);
    const handle=door.children[1] as THREE.Mesh;
    expect((handle.material as THREE.Material).opacity).toBe(1);
    building.userData.updateInterior(player,back,1);expect((doorMesh.material as THREE.Material).opacity).toBe(1);
    const solid=backWalls.find(o=>o.position.x>-7.5&&o.position.x<7.5)!;
    expect(solid.visible).toBe(true);
    player.set(solid.position.x,.2,-14.5);back.set(player.x,3,-26);
    building.userData.updateInterior(player,back,1);expect(solid.visible).toBe(false);
    expect(backWalls.find(o=>o.position.x>7.5&&o.position.x<22.5)!.visible).toBe(true);
  });
  it('shows the moving balcony door in front of a resident when the rear facade is cut away',()=>{
    const root=buildGalleryApartment(),floor=plan.base+plan.storey;
    const point=(root.userData.demoInteractables as TownInteractPoint[]).find(p=>p.doorRef?.id==='gallery-balcony-202')!;
    const handle=point.markerObject!,panel=point.pickObjects![0].getObjectByName('Gallery_door_panel') as THREE.Mesh<THREE.BufferGeometry,THREE.Material>;
    const glass=panel.material,balcony=new THREE.Vector3(plan.balcony.x,floor+.065,-15.5);
    const camera=balcony.clone().add(new THREE.Vector3(0,4,-8));
    for(const t of [0,.5,1,.5,0]){
      point.doorRef!.applyOpenT(t,1);
      root.updateMatrixWorld(true);
      root.userData.updateInterior(balcony,camera,1);
      expect(panel.visible).toBe(true);
      expect(panel.material).toBe(glass);
      const surrounds=root.getObjectByName('Apartment_level_2')!.children.filter(n=>Math.abs(n.position.x)<plan.width/2&&['Apartment_balcony_wall','Apartment_balcony_lintel'].includes(n.name));
      expect(surrounds.length).toBeGreaterThan(0);expect(surrounds.every(n=>n.visible)).toBe(true);
      expect(handle.visible).toBe(true);
      expect(handle.getWorldPosition(new THREE.Vector3()).z).toBeCloseTo(plan.balconyFront-.14);
    }
    root.userData.updateInterior(new THREE.Vector3(plan.balcony.x,floor+.02,-12),camera,1);
    expect(panel.material.opacity).toBeGreaterThan(0);
    expect(panel.material.opacity).toBeLessThan(glass.opacity);
    expect((handle as THREE.Mesh<THREE.BufferGeometry,THREE.Material>).material.opacity).toBe(1);
    root.userData.disposePreview();
  });

  it('supports feet on the furnished surface while walking across beds and tables in every apartment',()=>{
    const root=buildGalleryApartment({floors:3});
    root.updateMatrixWorld(true);
    for(const name of ['Apartment_bed','Apartment_coffee_table','Apartment_desk']){
      for(const prop of root.getObjectsByProperty('name',name)){
        const surface=prop.children.find(part=>part.userData.furnitureSupport)!;
        expect(root.userData.groundSurfaces).toContain(surface);
        const bounds=new THREE.Box3().setFromObject(surface),c=bounds.getCenter(new THREE.Vector3());
        const top=prop.position.y+prop.userData.furnitureBodyHeight;
        for(const offset of [-.15,0,.15]){
          // The desk's rear edge is directly against a solid window sill.
          const x=c.x+offset,z=c.z+(name==='Apartment_desk'?.32:0);
          const ray=new THREE.Raycaster(new THREE.Vector3(x,top+.35,z),new THREE.Vector3(0,-1,0));
          const hit=ray.intersectObjects(root.userData.groundSurfaces,true)[0];
          expect(hit?.object).toBe(surface);
          expect(hit.point.y).toBeCloseTo(top,4);
          const feet={x,z};
          resolveTownWallCollisions(feet,.88,root.userData.demoColliders,hit.point.y+.02);
          expect(feet.x).toBeCloseTo(x);expect(feet.z).toBeCloseTo(z);
        }
      }
    }
    root.userData.disposePreview();
  });
  it('lands on ordinary solid props by default and separates counter collision from suspended appliances',()=>{
    const fixture=new THREE.Group(),top=new THREE.Mesh(new THREE.BoxGeometry(2,.12,1));
    const door=new THREE.Group();door.userData.movable=true;door.add(top.clone());fixture.add(top,door);
    top.position.y=1.14;
    const lamp=new THREE.Mesh(new THREE.BoxGeometry(.15,1,.15));lamp.position.y=1.7;fixture.add(lamp);
    expect(furnitureSurfaces(fixture)).toEqual([top,lamp]);
    const bounds=new THREE.Box3().setFromObject(fixture);
    expect(estimateFurnitureHeight(bounds,furnitureSurfaces(fixture))+bounds.min.y).toBeCloseTo(1.2);

    const root=buildGalleryApartment(),k=plan.kitchen;
    root.updateMatrixWorld(true);
    for(const level of [0,1])for(const cx of [-plan.width,0,plan.width]){
      const base=plan.base+level*plan.storey;
      for(const [lo,hi,h] of [[k.back,k.rangeEnd,1.38],[k.rangeEnd,k.prepEnd,1.38],
        [k.prepEnd,k.sinkEnd,1.38],[k.sinkEnd,k.fridgeEnd,3],[k.fridgeEnd,k.front,1.38]]){
        const x=cx+k.x-.42,z=(lo+hi)/2,top=base+h;
        const ray=new THREE.Raycaster(new THREE.Vector3(x,top+.4,z),new THREE.Vector3(0,-1,0));
        const hit=ray.intersectObjects(root.userData.groundSurfaces,true)[0];
        expect(hit.point.y).toBeGreaterThan(top-.23);
        expect(hit.point.y).toBeLessThan(top+.22);
        // The narrow end cabinet fits a foot probe but cannot fit a whole player between the fridge and wall.
        const cabinet=root.userData.demoColliders.find((c:TownCollider)=>c.cx===cx+k.x&&c.cz===z&&Math.abs((c.minY??0)-base)<.15);
        expect(cabinet).toBeDefined();
        const feet={x,z};resolveTownWallCollisions(feet,.88,[cabinet],hit.point.y+.02);
        expect(feet.x).toBeCloseTo(x);expect(feet.z).toBeCloseTo(z);
      }
    }
  });

  it('finds an accessible bedside for every furnished unit and keeps the lying position over its mattress',()=>{
    const root=buildGalleryApartment({floors:3});
    const beds=bedPlaces(root);expect(beds).toHaveLength(9);
    for(const seat of beds){
      const sample=(x:number,z:number,h:number)=>new THREE.Raycaster(new THREE.Vector3(x,h+.12,z),
        new THREE.Vector3(0,-1,0)).intersectObjects(root.userData.groundSurfaces,true)[0]?.point.y??NaN;
      const exit=seatLanding(root,seat,sample)!;
      expect(exit,seat.id).toBeDefined();
      expect(onMattress(seat,exit)).toBe(false);
      const center=new THREE.Vector3(seat.x,seat.y,seat.z);
      expect(onMattress(seat,center)).toBe(true);
      expect(seat.y-sample(seat.x,seat.z,seat.y)).toBeGreaterThan(0);
      expect(Math.abs(seat.y-exit.y)).toBeLessThan(1.2);
    }
  });

  it('fades the overlapping flight above a second-storey resident and restores it on ascent and exit',()=>{
    const root=buildGalleryApartment({floors:4}),flights=root.getObjectsByProperty('name','Stair_flight');
    const at=(flight:number)=>flights[flight].children[7] as THREE.Mesh<THREE.BoxGeometry,THREE.Material>;
    const here=at(1),above=at(3);
    const pos=here.position.clone();pos.y+=.1;
    const camera=pos.clone().add(new THREE.Vector3(2,15,6));
    root.userData.updateInterior(pos,camera,1);
    expect(here.visible).toBe(true);expect(here.material.opacity).toBe(1);
    expect(above.visible).toBe(false);
    expect(flights[3].getObjectByName('Steel_stair_handrail')!.visible).toBe(false);
    // Cutaway must not remove the physically walkable flight or its edge guards.
    expect(root.userData.groundSurfaces).toContain(above);
    const all=root.userData.demoColliders as TownCollider[];
    const guard=all.find(c=>Math.abs(c.minX-(plan.stairs.outerX-plan.stairs.width/2-.08-.07))<.001&&
      (c.minY??0)>above.position.y-1&&(c.minY??0)<above.position.y+1)!;
    expect(guard).toBeDefined();expect(guard.disabled).not.toBe(true);
    expect(root.userData.getCameraColliders()).not.toContain(guard);
    pos.y=above.position.y-1.6;root.userData.updateInterior(pos,camera,1);
    expect(above.material.opacity).toBeGreaterThan(0);expect(above.material.opacity).toBeLessThan(1);
    pos.y=above.position.y+.1;root.userData.updateInterior(pos,camera,1);
    expect(above.material.opacity).toBe(1);
    root.userData.updateInterior(new THREE.Vector3(0,0,30),camera,1);
    expect(at(5).visible).toBe(true);expect(root.userData.getCameraColliders()).toContain(guard);
    root.userData.disposePreview();
  });

  it('keeps a swinging entry leaf from pushing the camera into a stationary resident',()=>{
    const building=buildGalleryApartment();
    const door=building.userData.demoDoors.find((d:{id:string})=>d.id==='gallery-room-201');
    const resident=new THREE.Vector3(door.worldX-.7,door.worldY+.02,door.worldZ-2);
    const eye=resident.clone().add(new THREE.Vector3(-9,8,-9));
    for(const angle of [0,.25,.55,1,.6,.2,0]){
      door.applyOpenT(angle,1);
      building.userData.updateInterior(resident,eye,1/60);
      for(const collider of [door.collider,door.swingLeafCollider]){
        expect(building.userData.getCameraColliders()).not.toContain(collider);
        expect(building.userData.demoColliders).toContain(collider);
      }
    }
    building.userData.updateInterior(resident.clone().setZ(door.worldZ+1.5),eye,1/60);
    expect(building.userData.getCameraColliders()).toContain(door.collider);
    building.userData.disposePreview();
  });

  it('fits both ends of each balcony return flush to the facade, on every storey',()=>{
    const building=buildGalleryApartment({floors:3});
    for(let i=1;i<=3;i++){
      const level=building.getObjectByName('Apartment_level_'+i)!;
      for(const cx of [-plan.width,0,plan.width]){
        const boxes=(name:string)=>level.children.filter(o=>o.name===name&&Math.abs(o.position.x-cx)<plan.width/2)
          .map(o=>new THREE.Box3().setFromObject(o)).sort((a,b)=>a.min.x-b.min.x);
        const side=boxes('Apartment_balcony_return')[0],front=boxes('Apartment_balcony_wall')[0];
        const rear=boxes('Apartment_back_wall').at(-1)!,lintel=boxes('Apartment_balcony_lintel')[0];
        expect(rear.max.x).toBeCloseTo(side.max.x);
        expect(rear.max.z).toBeCloseTo(side.min.z);
        expect(side.min.x).toBeCloseTo(front.min.x);
        expect(side.max.z).toBeCloseTo(front.min.z);
        for(const box of [side,front,lintel])expect(box.max.y).toBeCloseTo(rear.max.y);
      }
    }
  });
  it('fades the wall along the approach to the 201 desk without shortening the camera boom',()=>{
    const building=buildGalleryApartment(),level=building.getObjectByName('Apartment_level_2')!;
    const wall=level.children.find(o=>o.name==='Apartment_balcony_return'&&o.position.x< -7.5) as THREE.Mesh;
    const solid=(building.userData.demoColliders as TownCollider[]).find(c=>c.cx===wall.position.x&&c.cz===wall.position.z&&c.minY!>5)!;
    expect(solid).toBeDefined();
    const player=new THREE.Vector3(-15.98,plan.base+plan.storey+.02,-11.4);
    const camera=new THREE.Vector3(),offset=new THREE.Vector3(12.5,9,2.3);
    for(const z of [-11.4,-13.3,-14.4,-15.2,-14.4,-13.3,-11.4]){
      player.z=z;
      building.userData.updateInterior(player,camera.copy(player).add(offset),1);
      expect(building.userData.getCameraColliders()).not.toContain(solid);
      expect(building.userData.demoColliders).toContain(solid);
      if(z===-11.4)expect(wall.visible).toBe(true);
      if(z<=-14.4)expect(wall.visible).toBe(false);
    }
    player.z=-14.4;
    building.userData.updateInterior(player,camera.copy(player).add(offset),1/60);
    const fading=wall.material as THREE.Material;
    expect(fading.opacity).toBeGreaterThan(0);
    expect(fading.opacity).toBeLessThan(1);
    building.userData.updateInterior(new THREE.Vector3(0,0,20),camera,1);
    expect(building.userData.getCameraColliders()).toContain(solid);
    expect(wall.visible).toBe(true);
    building.userData.disposePreview();
  });
  it('aligns roof doorway, railings, canopy, lighting and gallery-side bathroom',()=>{
    const building=buildGalleryApartment({drying:true,laundrySeed:3});building.updateMatrixWorld(true);
    const bounds=(o:THREE.Object3D)=>new THREE.Box3().setFromObject(o);
    const walls=building.getObjectsByProperty('name','Stairhead_right_wall').map(bounds).sort((a,b)=>a.min.z-b.min.z);
    expect(walls).toHaveLength(2);expect(walls[0].max.z-walls[0].min.z).toBeCloseTo(walls[1].max.z-walls[1].min.z);
    const rail=building.getObjectsByProperty('name','Roof_side_guard').filter(o=>o.position.x<0).map(bounds).sort((a,b)=>a.min.z-b.min.z);
    expect(rail[0].max.z).toBeCloseTo(walls[0].max.z);expect(rail[1].min.z).toBeCloseTo(walls[1].min.z);
    const canopy=bounds(building.getObjectByName('Stair_canopy_roof')!),landing=bounds(building.getObjectByName('Stair_roof_rear_landing')!);
    expect(canopy.min.x).toBeCloseTo(landing.min.x);expect(canopy.max.x).toBeCloseTo(landing.max.x);expect(canopy.min.z).toBeCloseTo(landing.min.z);
    const lamps=building.getObjectsByProperty('name','Stair_LED_strip'),lights=building.getObjectsByProperty('name','Stair_light');
    for(let i=0;i<lamps.length;i++){expect(lamps[i].position.x).toBeCloseTo(lights[i].position.x);expect(lamps[i].position.z).toBeCloseTo(lights[i].position.z);expect(Math.abs(lamps[i].position.y-lights[i].position.y)).toBeLessThan(.3)}
    const level=building.getObjectByName('Apartment_level_1')!,bath=level.getObjectByName('Bathroom_tile')!,toilet=level.getObjectByName('Bathroom_toilet')!;
    expect(bounds(bath).min.z).toBeCloseTo(plan.livingWall+.12);expect(bounds(bath).containsPoint(bounds(toilet).getCenter(new THREE.Vector3()).setY(bounds(bath).max.y))).toBe(true);
    for(const hanger of building.getObjectsByProperty('name','Laundry_ceiling_hanger')){
      const y=bounds(hanger).max.y;expect(Math.min(Math.abs(y-5.38),Math.abs(y-10.96))).toBeLessThan(.02);
    }
  });
  it('joins bathroom partitions and door lintels to the ceiling on both floors',()=>{
    const building=buildGalleryApartment();building.updateMatrixWorld(true);
    const ceiling=[new THREE.Box3().setFromObject(building.getObjectByName('Apartment_floor_2')!).min.y,new THREE.Box3().setFromObject(building.getObjectByName('Apartment_roof')!).min.y];
    for(let i=0;i<2;i++){
      const level=building.getObjectByName(`Apartment_level_${i+1}`)!;
      for(const name of ['Bathroom_side_wall','Bathroom_front_wall','Bathroom_door_lintel_wall']){
        const parts=level.children.filter(part=>part.name===name);expect(parts).toHaveLength(name==='Bathroom_side_wall'?6:3);
        for(const part of parts)expect(new THREE.Box3().setFromObject(part).max.y).toBeCloseTo(ceiling[i]);
      }
    }
  });
  it('provides a bathroom door and a walkable shower screen, with furniture scaled to the resident',()=>{
    const building=buildGalleryApartment({drying:true,laundrySeed:3});building.updateMatrixWorld(true);
    const doors=building.userData.demoDoors.filter((door:{id:string})=>door.id.startsWith('gallery-bathroom-'));
    expect(doors).toHaveLength(6);expect(doors[0].collider.disabled).not.toBe(true);
    const bathLeaf=building.getObjectByName('Bathroom_door')!,closed=bathLeaf.position.z;
    doors[0].applyOpenT(1,1);expect(bathLeaf.position.z-closed).toBeCloseTo(plan.bath.width-.38);
    const screen=new THREE.Box3().setFromObject(building.getObjectByName('Bathroom_shower_partition_wall')!);
    expect(screen.max.y-screen.min.y).toBeCloseTo(3.4);
    for(const name of ['Apartment_entry_cabinet','Apartment_wardrobe']){
      const bounds=new THREE.Box3().setFromObject(building.getObjectByName(name)!);
      expect(bounds.max.y).toBeLessThanOrEqual(5.38);
      expect(bounds.max.y).toBeGreaterThan(5.26);
    }
    const fridge=new THREE.Box3().setFromObject(building.getObjectByName('Apartment_fridge')!);expect(fridge.max.y-fridge.min.y).toBeCloseTo(3);
    const laundry=building.getObjectByName('Gallery_laundry')!;expect(laundry.position.z).toBeCloseTo(6);
    const laundryBounds=new THREE.Box3().setFromObject(laundry);
    expect(laundryBounds.min.y).toBeGreaterThan(2.85);
  });
  it.each([2,3,4,5,6,7,8,9,10])('connects all %i configured floors and the roof',floors=>{
    const building=buildGalleryApartment({floors,corridorWidth:8});building.updateMatrixWorld(true);
    const bounds=(name:string)=>new THREE.Box3().setFromObject(building.getObjectByName(name)!);
    for(let level=1;level<=floors;level++){
      const deck=bounds(`Outdoor_gallery_${level}`);expect(deck.max.z-deck.min.z).toBeCloseTo(8);
      const group=building.getObjectByName(`Apartment_level_${level}`)!;
      for(let unit=1;unit<=3;unit++){
        const face=group.getObjectByName(`Room_${level}0${unit}_number`)!;
        const plate=face.parent!;
        expect(new THREE.Box3().setFromObject(plate).min.z).toBeCloseTo(plan.front+.14);
        expect(face.getWorldPosition(new THREE.Vector3()).z).toBeGreaterThan(plan.front+.22);
      }
      if(level>1){const landing=building.getObjectsByProperty('name','Stair_mid_landing').find(o=>Math.abs(new THREE.Box3().setFromObject(o).max.y-deck.max.y)<.001)!;expect(landing).toBeDefined();expect(new THREE.Box3().setFromObject(landing).max.x).toBeCloseTo(deck.min.x)}
    }
    expect(building.userData.demoDoors.filter((door:{id:string})=>door.id.startsWith('gallery-room-'))).toHaveLength(3*floors);
    expect(building.getObjectsByProperty('name','Stair_turn_landing')).toHaveLength(floors-2);
    expect(building.getObjectsByProperty('name','Steel_stair_tread')).toHaveLength((2*floors-3)*16);
    expect(bounds('Stair_roof_rear_landing').max.y).toBeCloseTo(bounds('Apartment_roof').max.y);
  });
  it('ignores upper-floor and faded-wall camera collisions without removing player collisions',()=>{
    const building=buildGalleryApartment({floors:3}),all=building.userData.demoColliders;
    building.userData.updateInterior(new THREE.Vector3(3.65,.2,-3),new THREE.Vector3(3.65,18,20),1);
    const visibleToCamera=building.userData.getCameraColliders();
    const upstairs=all.find((c:{minY:number;cz:number})=>c.minY>5.3&&c.cz===3)!;
    expect(upstairs).toBeDefined();expect(visibleToCamera).not.toContain(upstairs);expect(all).toContain(upstairs);
    building.userData.updateInterior(new THREE.Vector3(0,0,25),new THREE.Vector3(0,18,35),1);
    expect(building.userData.getCameraColliders()).toContain(upstairs);
  });
  it('opens each window by its intended mechanism and retains the fixed sliding pane',()=>{
    const building=buildGalleryApartment(),windows=building.userData.demoWindows as import('../../../src/world3d/interactiveWindow3D').DemoWindow[];
    expect(windows).toHaveLength(16);expect(new Set(windows.map(w=>w.mechanism))).toEqual(new Set(['sliding','casement','awning']));
    for(const win of windows.slice(0,3)){const original=win.getOpen();win.toggle();win.tick(1);expect(win.getOpen()).toBe(!original);win.toggle();win.tick(1);expect(win.getOpen()).toBe(original)}
    const slider=windows.find(w=>w.mechanism==='sliding')!,matching=building.userData.demoColliders.filter((c:{cx:number;cz:number;minY:number})=>c.cz===3&&Math.abs(c.minY-plan.base-plan.windows.bathSill)<.001&&Math.abs(c.cx-slider.x)<2);
    slider.toggle();slider.tick(1);expect(matching.filter((c:{disabled?:boolean})=>c.disabled)).toHaveLength(1);expect(matching.some((c:{disabled?:boolean})=>!c.disabled)).toBe(true);
  });
  it('switches between solid and slatted railings and keeps laundry optional',()=>{
    const solid=buildGalleryApartment({drying:true,railingStyle:'solid',railingColor:'#8b9a77',laundrySeed:3});
    const slatted=buildGalleryApartment({drying:false,railingStyle:'slatted',railingColor:'#8b9a77',laundrySeed:3});
    expect(solid.getObjectByName('Gallery_laundry')).toBeDefined();
    expect(slatted.getObjectByName('Gallery_laundry')).toBeUndefined();
    expect(slatted.getObjectByName('Gallery_guard_slat')).toBeDefined();
    expect(solid.getObjectByName('Gallery_guard_slat')).toBeUndefined();
    expect((slatted.getObjectByName('Gallery_guard') as THREE.Mesh).material).toBeDefined();
    expect(((slatted.getObjectByName('Gallery_guard') as THREE.Mesh).material as THREE.MeshLambertMaterial).color.getHexString()).toBe('8b9a77');
    const upper=slatted.userData.demoColliders.find((c:{cx:number;cz:number})=>c.cx===22.5&&c.cz===6.2);
    expect(upper.height).toBeCloseTo(1.35);
  });
});

type XZ = [number,number];
function walkProbe(root:THREE.Group) {
  const all=root.userData.demoColliders as TownCollider[],surfaces=root.userData.groundSurfaces as THREE.Object3D[];
  const ray=new THREE.Raycaster(),down=new THREE.Vector3(0,-1,0);
  root.updateMatrixWorld(true);
  return (points:XZ[],startY:number)=>{
    let feet=startY+.02;
    for(let j=1;j<points.length;j++){
      const [ax,az]=points[j-1],[bx,bz]=points[j];
      const count=Math.max(1,Math.ceil(Math.hypot(bx-ax,bz-az)/.19));
      for(let i=0;i<=count;i++){
        const x=ax+(bx-ax)*i/count,z=az+(bz-az)*i/count,pos={x,z};
        resolveTownWallCollisions(pos,.88,all,feet);
        if(Math.hypot(pos.x-x,pos.z-z)>.001)throw Error(`Passage blocked at (${x}, ${feet}, ${z})`);
        ray.set(new THREE.Vector3(x,feet+1.05,z),down);ray.far=60;
        const hit=ray.intersectObjects(surfaces,false).find(h=>h.face!.normal.y>.15&&h.point.y<=feet+1);
        if(!hit||Math.abs(hit.point.y-feet)>.44)throw Error(`Lost footing at (${x}, ${feet}, ${z})`);
        feet=hit.point.y+.02;
      }
    }
    return feet-.02;
  };
}
function toggle(root:THREE.Group,id:string,open:boolean) {
  const d=(root.userData.demoDoors as ProximityAutoDoor3D[]).find(d=>d.id===id)!;
  d.isOpen=open;
  updateProximityAutoDoors3D([d],[{x:d.worldX,y:d.worldY,z:d.worldZ}],1);
  if(d.collider)expect(!!d.collider.disabled).toBe(open);
  return d;
}

describe('gallery unit plan in game coordinates',()=>{
  it('walks from the gallery to each fixture, bedroom and private balcony on occupied floors',()=>{
    const root=buildGalleryApartment({floors:3,corridorWidth:3.2}),walk=walkProbe(root);
    for(const [level,unit] of [[0,0],[1,1],[2,2]]){
      const cx=(unit-1)*15,y=plan.base+level*plan.storey,room=`${level+1}0${unit+1}`;
      const go=(...pts:XZ[])=>walk(pts.map(([x,z])=>[x+cx,z]),y);
      const doors=(root.userData.demoDoors as ProximityAutoDoor3D[]).filter(d=>d.id?.endsWith('-'+room)&&d.collider);
      expect(doors).toHaveLength(5);
      for(const d of doors){
        const at={x:d.worldX,z:d.worldZ};
        resolveTownWallCollisions(at,.88,[d.collider!],y+.02);
        expect(Math.hypot(at.x-d.worldX,at.z-d.worldZ)).toBeGreaterThan(.8);
      }
      toggle(root,'gallery-room-'+room,true);
      go([3.65,4.6],[3.65,.5],[4.9,.5],[4.9,-4.1]); // fridge, sink, prep and stove fronts
      go([3.65,.5],[3.65,-1.22],[1.09,-1.22],[1.09,.95]); // around the open entry leaf to the shoe cupboard
      toggle(root,'gallery-bathroom-'+room,true);
      go([3.65,.5],[2.5,-2.9],[-2.6,-2.9],[-2.85,.65]); // basin
      go([-2.85,.65],[-2.85,.75],[-4.85,.75],[-4.95,1.42]); // WC side
      toggle(root,'gallery-shower-'+room,true);
      go([-2.6,-2.9],[-2.6,-4.02],[-5.8,-4.02]); // over the shower threshold
      toggle(root,'gallery-living-'+room,true);
      go([3.65,.5],[3.65,-1.22],[2.05,-2.9],[2.05,-6.8],[1.1,-7.35],[1.1,-9.3],[1.1,-12.2]);
      const side=Math.sign(root.userData.demoSeats.find((s:{id:string})=>s.id===`gallery-sofa-${room}-south`).x-cx);
      go([1.1,-9.3],[-side*1.8,-9.3]); // bedside
      go([1.1,-12.2],[-1.25,-12.2],[-3.55,-13.66]); // desk chair
      go([1.1,-12.2],[side*4.6,-12.02],[side*4.6,-9.3]); // sofa approach from the end
      toggle(root,'gallery-balcony-'+room,true);
      go([1.1,-12.2],[2.55,-12.2],[2.55,-15.55],[4.6,-15.55]);
      const guard={x:cx+2.55,z:plan.back+.10};
      resolveTownWallCollisions(guard,.88,root.userData.demoColliders,y+.045);
      expect(guard.z).toBeGreaterThan(plan.back+.85);
      for(const d of doors)toggle(root,d.id!,false);
    }
  });
  it('keeps the moving and fixed balcony glass separate, and the kitchen and desk aligned',()=>{
    const root=buildGalleryApartment(),level=root.getObjectByName('Apartment_level_1')!;
    root.updateMatrixWorld(true);
    const box=(name:string)=>new THREE.Box3().setFromObject(level.getObjectsByProperty('name',name)[1]);
    const window=box('Apartment_back_window'),desk=box('Apartment_desk');
    expect(window.getCenter(new THREE.Vector3()).x).toBeCloseTo(desk.getCenter(new THREE.Vector3()).x);
    expect(desk.max.y).toBeLessThan(window.min.y);
    const kitchen=['Apartment_kitchen_range','Apartment_kitchen_prep','Apartment_kitchen_sink','Apartment_fridge','Apartment_kitchen_end_cabinet'].map(box);
    for(let i=1;i<kitchen.length;i++){
      expect(kitchen[i].min.z).toBeCloseTo(kitchen[i-1].max.z,4);
      expect(kitchen[i].min.x).toBeCloseTo(kitchen[0].min.x,4);
      expect(kitchen[i].max.x).toBeCloseTo(7.35,4);
    }
    const leaf=box('Apartment_balcony_door'),fixed=box('Apartment_balcony_fixed_glass');
    const point=(root.userData.demoInteractables as TownInteractPoint[]).find(p=>p.doorRef?.id==='gallery-balcony-102')!;
    const before=point.markerObject!.getWorldPosition(new THREE.Vector3());
    toggle(root,'gallery-balcony-102',true);root.updateMatrixWorld(true);
    expect(point.markerObject!.getWorldPosition(new THREE.Vector3()).x-before.x).toBeCloseTo(plan.balcony.width-.24);
    expect(box('Apartment_balcony_door').getCenter(new THREE.Vector3()).x).toBeCloseTo(fixed.getCenter(new THREE.Vector3()).x-.24);
    expect(leaf.max.x-leaf.min.x).toBeCloseTo(plan.balcony.width-.035,2);
    const pos={x:fixed.getCenter(new THREE.Vector3()).x,z:plan.balconyFront};
    resolveTownWallCollisions(pos,.88,root.userData.demoColliders,plan.base);
    expect(Math.abs(pos.z-plan.balconyFront)).toBeGreaterThan(.88);
  });
  it('exposes each room handle from a walkable position on both sides, before and after opening',()=>{
    const root=buildGalleryApartment(),points=root.userData.demoInteractables as TownInteractPoint[];
    const colliders=root.userData.demoColliders as TownCollider[];
    for(const id of ['room','living','bathroom','shower','balcony']){
      const pt=points.find(pt=>pt.doorRef?.id===`gallery-${id}-102`)!;
      const alongX=id!=='bathroom'&&id!=='shower';
      for(const open of [false,true]){
        const door=toggle(root,pt.doorRef!.id!,open);root.updateMatrixWorld(true);
        const marker=pt.markerObject!.getWorldPosition(new THREE.Vector3());
        for(const side of [-1,1]){
          let reachable=false;
          for(const depth of [1.05,1.35,1.65])for(const offset of [0,-.45,.45,-.85,.85]){
            const x=pt.x+(alongX?offset:side*depth),z=pt.z+(alongX?side*depth:offset),pos={x,z};
            resolveTownWallCollisions(pos,.88,colliders,plan.base+.02);
            if(Math.abs(pos.x-x)+Math.abs(pos.z-z)>.001||Math.hypot(x-pt.x,z-pt.z)>pt.radius)continue;
            if(!interactionBlocked({x,y:plan.base+1.22,z},marker,colliders,[door.collider!]))reachable=true;
          }
          expect(reachable,`${id} open=${open} side=${side}`).toBe(true);
        }
      }
    }
  });
  it('leaves standing space between the open entry door and the shoe cabinet',()=>{
    const root=buildGalleryApartment(),level=root.getObjectByName('Apartment_level_1')!;
    toggle(root,'gallery-room-102',true);root.updateMatrixWorld(true);
    const bounds=(name:string)=>new THREE.Box3().setFromObject(level.getObjectsByProperty('name',name)[1]);
    const leaf=bounds('Apartment_front_door'),cabinet=bounds('Apartment_entry_cabinet');
    expect(leaf.min.z).toBeLessThan(plan.fittings.shoes[1]);
    expect(leaf.min.x-cabinet.max.x).toBeGreaterThan(2*.88+.10);
    const x=(leaf.min.x+cabinet.max.x)/2;
    walkProbe(root)([[plan.entry.x,4.6],[plan.entry.x,-1.22],[x,-1.22],[x,plan.fittings.shoes[1]]],plan.base);
  });
  it('keeps each swung entry leaf solid at the hinge while leaving the passage beside it clear',()=>{
    const root=buildGalleryApartment(),all=root.userData.demoColliders as TownCollider[];
    for(let i=0;i<2;i++)for(let j=0;j<3;j++){
      const room=`${i+1}0${j+1}`,cx=(j-1)*plan.width,y=plan.base+i*plan.storey;
      const door=toggle(root,'gallery-room-'+room,true),pivot=root.getObjectByName(`Apartment_level_${i+1}`)!.getObjectsByProperty('name','Apartment_front_door')[j];
      root.updateMatrixWorld(true);
      const leaf=new THREE.Box3().setFromObject(pivot.children[0]),center=leaf.getCenter(new THREE.Vector3());
      const place={x:center.x+.3,z:center.z};resolveTownWallCollisions(place,.88,all,y);
      expect(place.x).toBeGreaterThanOrEqual(leaf.max.x+.879);
      expect(interactionBlocked({x:cx+1.1,y:y+1.22,z:center.z},{x:cx+3.3,y:y+1.4,z:center.z},all)).toBe(true);
      walkProbe(root)([[cx+plan.entry.x,4.4],[cx+plan.entry.x,-1.22],[cx+1.09,-1.22],[cx+1.09,.95]],y);
      toggle(root,door.id!,false);
      const clear={x:center.x,z:center.z};resolveTownWallCollisions(clear,.88,all,y);
      expect(clear.x).toBeCloseTo(center.x);expect(clear.z).toBeCloseTo(center.z);
    }
  });
  it('navigates through a closed apartment door to the kitchen and around its open leaf to the shoe cupboard',()=>{
    const root=buildGalleryApartment(),{areas,surfaces}=createDemoPlans(root,'公寓'),messages:string[]=[];
    const nav=createDemoNavigator(s=>messages.push(s),{call:(lift,up)=>lift.call(up),depart:(lift,up)=>lift.depart(up)});
    const p=new THREE.Vector3(plan.entry.x,plan.base,5.2),doors=root.userData.demoDoors as ProximityAutoDoor3D[];
    for(const [x,z] of [[1.09,.95],[4.65,-3.3],[1.09,.95],[plan.entry.x,5.2]]){
      nav.start({model:root,area:areas[0],surfaces,x,z,y:plan.base,label:'住户动线',outdoor:false},p);
      for(let i=0;i<1500&&Math.hypot(x-p.x,z-p.z)>.16;i++){
        const move=nav.step(root,p,.04,false);
        if(move){p.add(move);resolveTownWallCollisions(p,.88,root.userData.demoColliders,p.y);}
        updateProximityAutoDoors3D(doors,[p],.04);
        for(const door of doors){
          if(door.swingLeafCollider&&door.id!=='gallery-room-102'&&door.isOpen)throw new Error('Opened another home: '+door.id);
        }
      }
      expect(Math.hypot(x-p.x,z-p.z),messages.join(' / ')).toBeLessThan(.17);
    }
  });
  it('mounts the roof ladder on solid rear wall at every level and closes the roof edge beside it',()=>{
    const root=buildGalleryApartment({floors:10}),s=plan.stairs;
    root.updateMatrixWorld(true);
    const rail=new THREE.Box3();for(const post of root.getObjectsByProperty('name','Roof_ladder_rail'))rail.union(new THREE.Box3().setFromObject(post));
    for(const pane of root.getObjectsByProperty('name','Apartment_back_window')){
      const win=new THREE.Box3().setFromObject(pane);
      expect(win.min.x).toBeGreaterThan(rail.max.x+.02);
    }
    expect(root.getObjectsByProperty('name','Roof_ladder_wall_bracket')).toHaveLength(40);
    const guard=new THREE.Box3().setFromObject(root.getObjectByName('Roof_rear_guard')!);
    expect(guard.min.x).toBeCloseTo(s.ladderOpeningEnd);
    expect(guard.min.x-s.ladderX).toBeGreaterThan(.88);
    const ladder=root.userData.demoLadders[0],pos={x:s.ladderX+2.1,z:plan.back-.15};
    resolveTownWallCollisions(pos,.88,root.userData.demoColliders,ladder.topY);
    expect(Math.abs(pos.z-(plan.back-.15))).toBeGreaterThan(.88);
    const centre={x:ladder.x,z:plan.back-.15};
    resolveTownWallCollisions(centre,.88,root.userData.demoColliders,ladder.topY);
    expect(centre.x).toBeCloseTo(ladder.x);expect(centre.z).toBeCloseTo(plan.back-.15);
  });
  it('switches only the chosen lamp, including its diffuser and the nearest-light budget',()=>{
    const root=buildGalleryApartment(),points=root.userData.demoInteractables as TownInteractPoint[];
    const switches=points.filter(p=>p.kind==='light_switch');
    expect(switches).toHaveLength(18);
    const level=root.getObjectByName('Apartment_level_2')!;
    const lamps=level.children.filter((o):o is THREE.PointLight=>o instanceof THREE.PointLight);
    const fixtures=level.getObjectsByProperty('name','Apartment_room_LED') as THREE.Mesh[];
    for(const [id,x,z,outX,outZ] of [['entry',3.7,-1.6,0,-1],['bath',-3,-1.45,1,0],['living',-.4,-9.6,0,-1]] as const){
      const point=switches.find(p=>p.id===`gallery-${id}-light-202`)!;
      const lamp=lamps.find(l=>l.position.x===x&&l.position.z===z)!;
      const lampFace=fixtures.find(l=>l.position.x===x&&l.position.z===z)!;
      const geometry=lampFace.geometry;
      const marker=point.markerObject!.getWorldPosition(new THREE.Vector3());
      const offset=new THREE.Vector3(outX*1.2,0,outZ*1.2),eye=marker.clone().add(offset);
      expect(interactionBlocked(eye,marker,root.userData.demoColliders)).toBe(false);
      expect(interactionBlocked(marker.clone().sub(offset),marker,root.userData.demoColliders)).toBe(true);
      const levels=lamps.map(l=>l.intensity);
      const action=point.objectActions![0];
      const update=()=>root.userData.updateInterior(eye,eye,1/60);
      update();expect(lamp.visible).toBe(true);
      action.run();update();expect(lamp.intensity).toBe(0);expect(lamp.visible).toBe(false);
      expect(lampFace.geometry).not.toBe(geometry);expect(action.label).toMatch(/^打开/);
      root.userData.updateInterior(new THREE.Vector3(-20,0,6),eye,1/60);update();expect(lamp.intensity).toBe(0);
      expect(lamps.map(l=>l.intensity)).toEqual(levels.map((old,i)=>lamps[i]===lamp?0:old));
      action.run();update();expect(lampFace.geometry).toBe(geometry);expect(lamp.visible).toBe(true);
      expect(lamps.map(l=>l.intensity)).toEqual(levels);
    }
    root.userData.disposePreview();
  });

  it('presents working cabinet compartments, prep drawers and fridge doors from the aisle',()=>{
    const root=buildGalleryApartment();root.updateMatrixWorld(true);
    const points=root.userData.demoInteractables as TownInteractPoint[];
    for(const id of ['shoes','linen','prep','fridge']){
      const pt=points.find(p=>p.id===`gallery-${id}-102-pt`)!;
      const numParts=id==='shoes'||id==='linen'?4:2;
      expect(pt.pickObjects).toHaveLength(numParts);expect(pt.doorRef!.furnitureParts).toHaveLength(numParts);
      if(numParts===4)expect(new Set(pt.doorRef!.furnitureParts!.map(p=>p.label))).toEqual(new Set(['下柜左门','上柜左门','下柜右门','上柜右门']));
      const handles=furnitureHandleTargets(pt);
      expect(new Set(handles.map(h=>h.id)).size).toBe(numParts);
      handles.forEach((handle,i)=>{
        expect(handle.pickObjects).toEqual([pt.pickObjects![i]]);
        expect(handle.markerObject?.parent).toBe(pt.pickObjects![i]);
        const actions=buildNearbyInteractionActions([{id:handle.id,point:handle}]);
        expect(actions.map(a=>a.actionId)).toEqual(['furniture_toggle_'+i]);
        expect(actions[0].label).toContain(pt.doorRef!.furnitureParts![i].label);
      });
      const nx=id==='shoes'?1:id==='linen'?0:-1,nz=id==='linen'?-1:0;
      const eye={x:pt.x+nx*1.18,y:plan.base+1.2,z:pt.z+nz*1.18};
      expect(interactionBlocked(eye,{x:pt.x,y:pt.markerY!,z:pt.z},root.userData.demoColliders),id).toBe(false);
      const panels=pt.pickObjects!,origins=panels.map(o=>o.matrixWorld.clone());
      for(const [i,part] of pt.doorRef!.furnitureParts!.entries()){
        toggle(root,part.door.id!,true);root.updateMatrixWorld(true);
        for(const [j,obj] of panels.entries())expect(obj.matrixWorld.equals(origins[j])).toBe(i!==j);
        if(numParts===4){
          const panel=new THREE.Box3().setFromObject(panels[i]),opposite=new THREE.Box3().setFromObject(panels[(i+2)%4]);
          expect(panel.intersectsBox(opposite),id+' stacked tracks').toBe(false);
          const axis=id==='shoes'?'z':'x';
          expect(Math.abs(panel.getCenter(new THREE.Vector3())[axis]-opposite.getCenter(new THREE.Vector3())[axis])).toBeLessThan(.06);
        }
        toggle(root,part.door.id!,false);root.updateMatrixWorld(true);expect(panels[i].matrixWorld.equals(origins[i])).toBe(true);
      }
    }
  });
  it('offers the recessed shoe pulls while exposed and conceals the one behind a stacked leaf',()=>{
    const root=buildGalleryApartment();
    const point=(root.userData.demoInteractables as TownInteractPoint[]).find(p=>p.id==='gallery-shoes-102-pt')!;
    const targets=furnitureHandleTargets(point),ray=new THREE.Raycaster(),eye=new THREE.Vector3(1.25,plan.base+1.2,.55);
    const blocked=(target:TownInteractPoint)=>furniturePartBlocked(ray,eye,target.markerObject!.getWorldPosition(new THREE.Vector3()),
      target.furnitureBody!.object,target.pickObjects!,.025);
    root.updateMatrixWorld(true);
    expect(targets.map(blocked)).toEqual([false,false,false,false]);
    toggle(root,point.doorRef!.id!,true);root.updateMatrixWorld(true);
    expect(blocked(targets[0])).toBe(false);
    expect(blocked(targets[2])).toBe(true);
    root.userData.disposePreview();
  });
  it('opens the cabinets under the worktops onto usable storage from the kitchen aisle',()=>{
    const root=buildGalleryApartment(),level=root.getObjectByName('Apartment_level_1')!;
    const walk=walkProbe(root),points=root.userData.demoInteractables as TownInteractPoint[];
    const fixtures=[['sink','Apartment_kitchen_sink',2],['range','Apartment_kitchen_range',2],['pantry','Apartment_kitchen_end_cabinet',1]] as const;
    for(const [id,name,count] of fixtures){
      const point=points.find(p=>p.id===`gallery-${id}-102-pt`)!;
      const parts=point.doorRef!.furnitureParts!;
      expect(parts).toHaveLength(count);
      const unit=level.getObjectsByProperty('name',name)[1];
      // Probe low enough to clear the sink bowl and look between the doors' hinges.
      const ray=new THREE.Raycaster(new THREE.Vector3(3.8,plan.base+.46,point.z-.18),new THREE.Vector3(1,0,0));
      root.updateMatrixWorld(true);
      const closed=ray.intersectObject(unit,true)[0].distance;
      for(const part of parts)toggle(root,part.door.id!,true);
      root.updateMatrixWorld(true);
      expect(ray.intersectObject(unit,true)[0].distance-closed,id+' inside depth').toBeGreaterThan(.7);
      for(const panel of point.pickObjects!){
        expect(new THREE.Box3().setFromObject(panel).min.x-3.8).toBeGreaterThan(.88);
      }
      const standZ=count===1?point.z-.9:point.z;
      walk([[3.8,-2.9],[3.8,standZ]],plan.base);
      expect(interactionBlocked({x:3.8,y:plan.base+1.22,z:standZ},{x:point.x,y:point.markerY!,z:point.z},root.userData.demoColliders)).toBe(false);
      parts.forEach(part=>toggle(root,part.door.id!,false));
    }
  });
  it('reaches each balcony washer from the dwelling with clearance to load it and swing its lid',()=>{
    const root=buildGalleryApartment(),walk=walkProbe(root);
    const points=root.userData.demoInteractables as TownInteractPoint[];
    const washers=points.filter(p=>p.doorRef?.interactionKind==='washer');
    expect(washers).toHaveLength(6);
    for(const pt of washers){
      const d=pt.doorRef!,level=d.worldY!,cx=d.worldX-(plan.fittings.washer[0]+plan.fittings.washer[2]/2+.13);
      const room=d.id!.split('-')[2],stand=cx+2.62;
      toggle(root,'gallery-living-'+room,true);toggle(root,'gallery-balcony-'+room,true);
      for(const open of [false,true]){
        toggle(root,d.id!,open);root.updateMatrixWorld(true);
        walk([[cx+2.05,-3.1],[cx+2.05,-6.8],[cx+1.1,-7.35],[cx+1.1,-12.2],[cx+2.55,-12.2],[cx+2.55,-15.55],[stand,pt.z]],level);
        const handle=pt.markerObject!.getWorldPosition(new THREE.Vector3());
        expect(interactionBlocked({x:stand,y:level+1.22,z:pt.z},handle,root.userData.demoColliders),d.id).toBe(false);
        const lid=new THREE.Box3().setFromObject(pt.pickObjects![0]);
        expect(lid.max.x+.88).toBeLessThan(stand);
        expect(lid.max.y-level).toBeLessThan(plan.storey-plan.slab);
        expect(lid.min.x-cx).toBeGreaterThan(plan.balconyWest+.12);
        if(open)expect(lid.max.y-level).toBeGreaterThan(2.36);
      }
    }
  });
  it.each([2,5,10])('samples every tread and landing in both directions on the %i-storey route',count=>{
    const root=buildGalleryApartment({floors:count,corridorWidth:3.2}),walk=walkProbe(root);
    const s=plan.stairs,deck=plan.front+1.5,p1:XZ=[s.innerX,deck],p2:XZ=[s.outerX,deck];
    const up:XZ[]=[[s.innerX,-15.25],p1];
    for(let i=2;i<count;i++)up.push(p2,[s.outerX,-12],[s.innerX,-12],p1);
    up.push(p2,[s.outerX,-12],[-19,-12]);
    const top=plan.base+count*plan.storey+s.roofThickness;
    toggle(root,'gallery-stairhead-door',true);
    expect(walk(up,0)).toBeCloseTo(top);expect(walk(up.reverse(),top)).toBeCloseTo(0);
    const {areas,surfaces}=createDemoPlans(root,'公寓'),area=areas[0];
    expect(area.floors.map(f=>f.label)).toEqual([...Array.from({length:count},(_,i)=>`${i+1}F`),'屋顶']);
    for(let i=0;i<count;i++){
      expect(area.floors[i].labels!.map(t=>t.text)).toContain(`${i+1}02 室`);
      expect(surfaces.some(s=>Math.abs(s.top-area.floors[i].y)<.001&&s.bounds.minX<2.55&&s.bounds.maxX>2.55&&s.bounds.minZ< -15.4&&s.bounds.maxZ> -15.4)).toBe(true);
    }
    expect(area.floors.at(-1)!.y).toBeCloseTo(top);
    const ladder=root.userData.demoLadders[0];
    expect(walk([[ladder.x,ladder.topZ],[-20,-14.3],[-19,-12]],top)).toBeCloseTo(top);
  });
  it.each(['slatted','solid'] as const)('stops a resident at exposed stair and turn-landing edges with %s guards',railingStyle=>{
    const building=buildGalleryApartment({floors:3,railingStyle}),s=plan.stairs;
    building.updateMatrixWorld(true);
    const colliders=building.userData.demoColliders as TownCollider[],radius=.88;
    const push=(x:number,z:number,dx:number,dz:number,feet:number)=>{
      const pos={x,z};
      for(let i=0;i<55;i++){
        pos.x+=dx*.1;pos.z+=dz*.1;resolveTownWallCollisions(pos,radius,colliders,feet+.02);
      }
      return pos;
    };
    for(const tread of [...building.getObjectsByProperty('name','Steel_stair_tread'),...building.getObjectsByProperty('name','Steel_roof_stair_tread')]){
      const b=new THREE.Box3().setFromObject(tread),mid=b.getCenter(new THREE.Vector3());
      if(mid.z<s.start+1||mid.z>s.end-1)continue;
      const sides=mid.x===s.innerX?[-1]:[-1,1];
      for(const side of sides){
        const at=push(mid.x,mid.z,side,0,b.max.y);
        expect(Math.abs(at.x-mid.x),tread.name+' at '+mid.toArray()).toBeGreaterThan(s.width/2-radius-.16);
        expect(Math.abs(at.x-mid.x)).toBeLessThan(s.width/2-radius+.16);
      }
    }
    const turn=new THREE.Box3().setFromObject(building.getObjectByName('Stair_turn_landing')!);
    for(const x of [s.innerX,s.outerX])expect(push(x,turn.min.z+1.5,0,-1,turn.max.y).z).toBeGreaterThan(turn.min.z+radius-.1);
    expect(push(turn.min.x+1.5,turn.min.z+2,-1,0,turn.max.y).x).toBeGreaterThan(turn.min.x+radius-.1);
    // On the ground the same north entrance is a usable approach to the first flight.
    const ground=new THREE.Box3().setFromObject(building.getObjectByName('Stair_ground_landing')!);
    expect(push(s.innerX,ground.min.z+1.5,0,-1,ground.max.y).z).toBeLessThan(ground.min.z-radius);
  });
});
