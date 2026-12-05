import * as THREE from 'three';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {buildGalleryApartment} from '../galleryApartment';
import {readDemoBuildingOptions} from '../buildingSettings';
import {seatLanding, type DemoSeat} from '../demoSeats';
import {defaultHouseholdOptions, furnishHousehold, resolveHouseholdOptions} from './household';
import plan from './unit-plan.json';
import {createVoxelStudyDeskSet} from '../../../../src/world3d/voxelProps3D';
import {dressStudyDesk} from './householdProps';

beforeEach(()=>vi.stubGlobal('document',{createElement:()=>({getContext:()=>null})}));
afterEach(()=>vi.unstubAllGlobals());

describe('逐户陈设',()=>{
  it('restores legacy gallery settings and sanitizes individual parameters',()=>{
    vi.stubGlobal('localStorage',{getItem:()=>JSON.stringify({gallery:{floors:4,laundrySeed:12}})});
    expect(readDemoBuildingOptions().gallery).toMatchObject({...defaultHouseholdOptions,floors:4,laundrySeed:12});
    expect(resolveHouseholdOptions({interiorSeed:-1,decorDensity:NaN,applianceDensity:2,woodWarmth:-.1}))
      .toEqual({...defaultHouseholdOptions,applianceDensity:1,woodWarmth:0});
  });

  it('reproduces rooms by number, with independent furniture, equipment and decoration controls',()=>{
    const room='103',opts=defaultHouseholdOptions,baseline=furnishHousehold(room,opts);
    furnishHousehold('901',opts);
    expect(furnishHousehold(room,opts)).toEqual(baseline);
    const bare=furnishHousehold(room,{...opts,decorDensity:0});
    expect(bare).toEqual({...baseline,sofaPillow:false,deskPens:null,deskPlant:false,deskFigure:null,tableSetting:null,wall:null,bedsidePrint:false,rug:false});
    expect(furnishHousehold(room,{...opts,applianceDensity:0})).toEqual({...baseline,desk:'writing',countertop:null,microwave:false});
    const warm=furnishHousehold(room,{...opts,woodWarmth:1});
    expect(warm.wood).not.toBe(baseline.wood);
    expect({...warm,wood:baseline.wood}).toEqual(baseline);
    const large=furnishHousehold(room,{...opts,furnitureSize:1});
    expect(large.tableLength).toBeGreaterThan(baseline.tableLength);
    expect(large.sofaLength).toBeGreaterThan(baseline.sofaLength);
    expect({...large,deskWidth:baseline.deskWidth,deskDepth:baseline.deskDepth,tableLength:baseline.tableLength,tableWidth:baseline.tableWidth,sofaLength:baseline.sofaLength}).toEqual(baseline);
    const homes=Array.from({length:100},(_,interiorSeed)=>furnishHousehold(room,{...opts,interiorSeed,applianceDensity:1,decorDensity:1}));
    expect(new Set(homes.map(h=>h.countertop)).size).toBe(4);
    expect(new Set(homes.map(h=>[h.singleBed,h.quilt,h.ovalTable,h.wall,h.desk,h.countertop].join('/'))).size).toBeGreaterThan(80);
    expect(homes.every(h=>h.wall&&h.rug&&h.tableSetting&&h.countertop&&h.microwave)).toBe(true);
  });

  it('sets the gaming share without changing other furnishings, with solid worktops and open knee space',()=>{
    const opts=defaultHouseholdOptions;
    const cast=new THREE.Raycaster();
    for(const room of ['101','102','103','201','202','203']){
      const mixed=furnishHousehold(room,opts);
      for(const share of [0,1]){
        const home=furnishHousehold(room,{...opts,gamingDeskShare:share});
        expect(home.deskFrame.style==='gaming').toBe(share===1);
        expect({...home,deskFrame:mixed.deskFrame}).toEqual(mixed);
        const desk=createVoxelStudyDeskSet(home.desk,{width:home.deskWidth,depth:home.deskDepth,frame:home.deskFrame},home.deskChair);
        desk.updateMatrixWorld(true);
        const frame=desk.children[0];
        for(const [x,z] of [[-.36,-.12],[-.36,.19],[.30,.09],[.88,-.3],[home.deskWidth/2-.28,.33]]){
          cast.set(new THREE.Vector3(x,1.2,z),new THREE.Vector3(0,-1,0));
          cast.far=1;
          expect(cast.intersectObject(frame)[0]?.point.y).toBeCloseTo(.96,5);
        }
        for(const x of [-.75,-.36,.04])for(const y of [.12,.43,.74]){
          cast.set(new THREE.Vector3(x,y,1.06),new THREE.Vector3(0,0,-1));cast.far=1.32;
          expect(cast.intersectObject(frame)).toHaveLength(0);
        }
      }
    }
  });

  it('varies the tabletop without scaling the computer or obstructing its controls',()=>{
    const widths=new Set<number>(),depths=new Set<number>();
    for(let seed=0;seed<16;seed++){
      const home=furnishHousehold('102',{...defaultHouseholdOptions,interiorSeed:seed});
      widths.add(home.deskWidth);depths.add(home.deskDepth);
      for(const equipment of ['monitor','laptop','writing'] as const){
        const desk=createVoxelStudyDeskSet(equipment,{width:home.deskWidth,depth:home.deskDepth,frame:home.deskFrame},home.deskChair);
        dressStudyDesk(desk,{...home,desk:equipment,deskPlant:true,deskFigure:seed%2?'fox':'robot',deskPens:seed%2?'loose':'cup'});
        desk.updateMatrixWorld(true);
        const top=new THREE.Box3().setFromObject(desk.children[0]);
        const size=top.getSize(new THREE.Vector3());
        expect(size.x).toBeCloseTo(home.deskWidth);
        expect(size.z).toBeCloseTo(home.deskDepth);
        const device=desk.getObjectByName('Study_computer');
        const hardware:THREE.Box3[]=[];
        device?.traverse(o=>{if(o instanceof THREE.Mesh)hardware.push(new THREE.Box3().setFromObject(o))});
        if(equipment==='monitor'){
          const tower=new THREE.Box3().setFromObject(device!.getObjectByName('Study_tower')!);
          const lid=new THREE.Box3().setFromObject(device!.getObjectByName('Study_display_lid')!);
          expect(tower.min.y).toBeCloseTo(top.max.y);
          expect(tower.max.y).toBeLessThan(lid.max.y);
          expect(tower.min.x).toBeGreaterThan(lid.max.x);
        }
        const decorations=['Desk_plant','Desk_figurine','Desk_stationery'].map(name=>new THREE.Box3().setFromObject(desk.getObjectByName(name)!));
        for(const [index,box] of decorations.entries()){
          expect(box.min.y).toBeCloseTo(top.max.y,5);
          expect(box.min.x).toBeGreaterThan(top.min.x);
          expect(box.max.x).toBeLessThan(top.max.x);
          expect(box.min.z).toBeGreaterThan(top.min.z);
          expect(box.max.z).toBeLessThan(top.max.z);
          for(const other of [...hardware,...decorations.slice(index+1)]){
            expect(other.intersectsBox(box),JSON.stringify({seed,equipment,index,box,other})).toBe(false);
          }
        }
      }
    }
    expect(widths.size).toBe(16);
    expect(depths.size).toBe(16);
  });

  it('fits optional storage beside the desk, entry and washer with clearance for their moving parts',()=>{
    const all={...defaultHouseholdOptions,storageDensity:1},none={...all,storageDensity:0};
    const empty=buildGalleryApartment({...none,floors:2}),full=buildGalleryApartment({...all,floors:2});
    try {
      for(const name of ['Apartment_coat_rack','Apartment_bookcase','Apartment_laundry_basket']){
        expect(empty.getObjectsByProperty('name',name)).toHaveLength(0);
        expect(full.getObjectsByProperty('name',name)).toHaveLength(6);
      }
      const types=new Set<string>();
      for(let floor=1;floor<=2;floor++)for(let unit=0;unit<3;unit++){
        const room=floor+'0'+(unit+1),cx=(unit-1)*plan.width;
        const home=furnishHousehold(room,all);
        expect(furnishHousehold(room,none)).toEqual({...home,coatRack:null,bookTiers:0,hamper:false});
        types.add(home.coatRack!);
        const level=full.getObjectByName('Apartment_level_'+floor)!;
        const box=(name:string)=>new THREE.Box3().setFromObject(level.getObjectsByProperty('name',name)[unit]);
        const rack=box('Apartment_coat_rack'),caseBox=box('Apartment_bookcase'),desk=box('Apartment_desk');
        const win=box('Apartment_back_window'),basket=box('Apartment_laundry_basket');
        expect(caseBox.max.x).toBeLessThan(Math.min(win.min.x,desk.min.x));
        expect(caseBox.max.y-caseBox.min.y).toBeCloseTo(.25+home.bookTiers*.60);
        if(home.coatRack==='stand'){
          expect(rack.min.x).toBeGreaterThan(Math.max(desk.max.x,win.max.x));
          expect(rack.max.x).toBeLessThan(cx+plan.balconyWest-.12);
        }else{
          expect(rack.max.x).toBeLessThan(cx+plan.entry.x-plan.entry.width/2);
          expect(rack.min.x).toBeGreaterThan(box('Apartment_entry_cabinet').max.x);
        }
        const washer=full.userData.demoDoors.find((d:{id:string})=>d.id==='gallery-washer-'+room+'-0');
        for(const t of [0,.25,.5,.75,1]){
          washer.applyOpenT(t);expect(box('Apartment_balcony_washer').intersectsBox(basket)).toBe(false);
        }
        expect(cx+plan.balcony.x-basket.max.x).toBeGreaterThan(.88/.8);
      }
      expect(types).toEqual(new Set(['stand','pegs']));
    }finally{empty.userData.disposePreview();full.userData.disposePreview()}
  });

  it.each([0,1])('fits props on real worktops and keeps both sofa exits clear at furniture size %s',furnitureSize=>{
    const options={...defaultHouseholdOptions,interiorSeed:furnitureSize?4294967295:0,eastBedShare:furnitureSize,furnitureSize,applianceDensity:1,decorDensity:1};
    const root=buildGalleryApartment({...options,floors:2});
    try {
      for(let floor=1;floor<=2;floor++)for(let unit=0;unit<3;unit++){
        const level=root.getObjectByName('Apartment_level_'+floor)!;
        const room=floor+'0'+(unit+1),home=furnishHousehold(room,options),cx=(unit-1)*plan.width;
        const bounds=(name:string)=>{
          const object=level.children.find(o=>o.name===name&&Math.abs(o.position.x-cx)<plan.width/2);
          expect(object,room+' '+name).toBeDefined();
          return new THREE.Box3().setFromObject(object!);
        };
        const bed=bounds('Apartment_bed'),sofa=bounds('Apartment_sofa'),table=bounds('Apartment_coffee_table');
        expect((bed.min.x+bed.max.x)/2>cx).toBe(furnitureSize===1);
        expect(bed.max.z-bed.min.z).toBeCloseTo(home.singleBed?2.3:plan.fittings.bed[3],3);
        expect(sofa.max.z-sofa.min.z).toBeCloseTo(home.sofaLength,3);
        expect(table.max.z-table.min.z).toBeCloseTo(home.tableLength,3);
        for(const [appliance,support] of [[home.countertop!,'kitchen_prep'],['microwave','fridge']]){
          const top=bounds('Apartment_'+support),device=bounds('Apartment_'+appliance);
          expect(device.min.y).toBeCloseTo(top.max.y,3);
          expect(device.min.x).toBeGreaterThan(top.min.x);
          expect(device.max.x).toBeLessThan(top.max.x);
          expect(device.min.z).toBeGreaterThan(top.min.z);
          expect(device.max.z).toBeLessThan(top.max.z);
          if(support==='kitchen_prep')expect(top.max.z-device.max.z).toBeGreaterThan(.65);
        }
      }
      for(const scale of [.8,1,1.5]){
        root.scale.setScalar(scale);root.updateMatrixWorld(true);
        const down=new THREE.Raycaster(undefined,new THREE.Vector3(0,-1,0));
        for(const seat of root.userData.demoSeats as DemoSeat[]){
          const standing=seatLanding(root,seat,(x,z,y)=>{
            down.ray.origin.set(x,y+.1,z);
            return down.intersectObjects(root.userData.groundSurfaces,false)[0]?.point.y??NaN;
          });
          expect(standing,seat.id+' at '+scale).toBeDefined();
        }
      }
    }finally{root.userData.disposePreview()}
  });
});
