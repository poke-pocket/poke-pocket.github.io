import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { buildGalleryApartment } from './galleryApartment';

describe('outdoor gallery apartment', () => {
  it('creates individual homes on both floors and reveals the occupied room', () => {
    const building = buildGalleryApartment();
    expect(building.userData.demoDoors.map((door: {id:string}) => door.id).filter((id:string)=>!id.startsWith('gallery-bathroom-')&&!id.startsWith('gallery-shower-'))).toEqual([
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
  it('fades the camera-facing wall and restores the door as the camera moves behind the room',()=>{
    const building=buildGalleryApartment(),level=building.getObjectByName('Apartment_level_1')!;
    const door=level.children.find(o=>o.name==='Apartment_front_door'&&Math.abs(o.position.x-2.13)<.2)!;
    const doorMesh=door.children[0] as THREE.Mesh;
    const backWalls=level.children.filter(o=>o.name==='Apartment_back_wall');
    const player=new THREE.Vector3(3.65,.2,0),front=new THREE.Vector3(3.65,5,25),back=new THREE.Vector3(3.65,5,-35);
    building.userData.updateInterior(player,front,.03);
    expect(doorMesh.visible).toBe(true);expect((doorMesh.material as THREE.Material).opacity).toBeGreaterThan(0);
    building.userData.updateInterior(player,front,1);expect(doorMesh.visible).toBe(false);
    building.userData.updateInterior(player,back,1);expect(doorMesh.visible).toBe(true);
    expect(backWalls.find(o=>o.position.x>-7.5&&o.position.x<7.5)!.visible).toBe(false);
    expect(backWalls.find(o=>o.position.x>7.5&&o.position.x<22.5)!.visible).toBe(true);
  });
  it('aligns roof doorway, railings, canopy, lighting and rear bathroom',()=>{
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
    expect(bounds(bath).min.z).toBeCloseTo(-17);expect(toilet.position.z).toBeLessThan(-16);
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
        const parts=level.children.filter(part=>part.name===name);expect(parts).toHaveLength(3);
        for(const part of parts)expect(new THREE.Box3().setFromObject(part).max.y).toBeCloseTo(ceiling[i]);
      }
    }
  });
  it('provides a bathroom door and a walkable shower screen, with furniture scaled to the resident',()=>{
    const building=buildGalleryApartment({drying:true,laundrySeed:3});building.updateMatrixWorld(true);
    const doors=building.userData.demoDoors.filter((door:{id:string})=>door.id.startsWith('gallery-bathroom-'));
    expect(doors).toHaveLength(6);expect(doors[0].collider.disabled).not.toBe(true);
    doors[0].applyOpenT(1,1);expect(Math.abs(building.getObjectByName('Bathroom_door')!.rotation.y)).toBeGreaterThan(1);
    const screen=new THREE.Box3().setFromObject(building.getObjectByName('Bathroom_shower_partition_wall')!);
    expect(screen.max.y-screen.min.y).toBeCloseTo(3.4);
    for(const name of ['Apartment_entry_cabinet','Apartment_shelf']){
      const bounds=new THREE.Box3().setFromObject(building.getObjectByName(name)!);
      expect(bounds.max.y).toBeLessThanOrEqual(5.38);
      expect(bounds.max.y).toBeGreaterThan(5.26);
    }
    const fridge=new THREE.Box3().setFromObject(building.getObjectByName('Apartment_fridge')!);expect(fridge.max.y-fridge.min.y).toBeCloseTo(3);
    const laundry=building.getObjectByName('Gallery_laundry')!;expect(laundry.position.z).toBeCloseTo(6);
    const laundryBounds=new THREE.Box3().setFromObject(laundry);
    expect(laundryBounds.min.y).toBeGreaterThan(2.85);
  });
  it.each([2,3,5,6,10])('connects all %i configured floors and the roof',floors=>{
    const building=buildGalleryApartment({floors,corridorWidth:8});building.updateMatrixWorld(true);
    const bounds=(name:string)=>new THREE.Box3().setFromObject(building.getObjectByName(name)!);
    for(let level=1;level<=floors;level++){
      const deck=bounds(`Outdoor_gallery_${level}`);expect(deck.max.z-deck.min.z).toBeCloseTo(8);
      expect(building.getObjectByName(`Apartment_level_${level}`)).toBeDefined();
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
    const slider=windows.find(w=>w.mechanism==='sliding')!,matching=building.userData.demoColliders.filter((c:{cx:number;cz:number;minY:number})=>c.cz===3&&Math.abs(c.minY-1.81)<.001&&Math.abs(c.cx-slider.x)<2);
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
