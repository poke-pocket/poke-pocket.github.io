import * as THREE from 'three';
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {buildGalleryApartment} from './galleryApartment';
import {buildGlassTower} from './glassTower';
import {floorY,officeFront,depth} from './glassTower/plan';
import plan from './gallery/unit-plan.json';
import {seatLanding,type DemoSeat} from './demoSeats';
import {createDemoPlans} from './demoFloorPlans';
import {planDemoRoute} from './demoNavigation';
import {interactionBlocked} from './interactionVisibility';
import type {TownCollider} from '../../../src/world3d/townTypes';

beforeEach(()=>vi.stubGlobal('document',{createElement:()=>({getContext:()=>null})}));
afterEach(()=>vi.unstubAllGlobals());

function verifySeat(root:THREE.Group,seat:DemoSeat,mesh:THREE.Object3D,floor:number){
  expect(seatLanding(root,seat,(_x,_z,_hint,fallback)=>fallback??0)).toBeUndefined();
  const ray=new THREE.Raycaster(undefined,new THREE.Vector3(0,-1,0));
  const marker={x:seat.x+Math.sin(seat.facing)*.24,y:seat.y+.19,z:seat.z+Math.cos(seat.facing)*.24};
  const eye={x:seat.approachX,y:floor+1.2,z:seat.approachZ};
  expect(interactionBlocked(eye,marker,root.userData.demoColliders),seat.id).toBe(false);
  root.updateMatrixWorld(true);
  const bounds=new THREE.Box3().setFromObject(mesh);
  const furniture=(root.userData.demoColliders as TownCollider[]).filter(c=>c.cx!==undefined&&c.cz!==undefined&&
    bounds.containsPoint(new THREE.Vector3(c.cx,((c.minY??0)+(c.maxY??0))/2,c.cz)));
  const behind={x:seat.x-Math.sin(seat.facing)*1.2,y:seat.y+.30,z:seat.z-Math.cos(seat.facing)*1.2};
  expect(interactionBlocked(behind,marker,furniture),seat.id+' backrest').toBe(true);
  for(const scale of [.8,1,1.5]){
    root.scale.setScalar(scale);
    root.updateMatrixWorld(true);
    ray.ray.origin.set(seat.x*scale,(seat.y+.08)*scale,seat.z*scale);
    expect(ray.intersectObject(mesh,true)[0]?.point.y,seat.id).toBeCloseTo(seat.y*scale,4);
    const standing=seatLanding(root,seat,(x,z,hint)=>{
      ray.ray.origin.set(x,hint+.1,z);
      return ray.intersectObjects(root.userData.groundSurfaces,false)[0]?.point.y??-Infinity;
    });
    expect(standing?.y,seat.id).toBeCloseTo(floor*scale,3);
  }
  root.scale.setScalar(1);
  root.updateMatrixWorld(true);
}

function reachesSeat(root:THREE.Group,seat:DemoSeat,start:THREE.Vector3){
  const {areas,surfaces}=createDemoPlans(root,root.name);
  const route=planDemoRoute(start,{x:seat.approachX,y:start.y,z:seat.approachZ,label:seat.label,model:root,area:areas[0],surfaces,outdoor:false});
  let step=route.next();
  while(!step.done)step=route.next();
  expect(step.value,seat.id).not.toBeNull();
}

describe('起居沙发与办公露台座位',()=>{
  it('seats each resident on their own sofa facing the tea table and leaves both cushion ends accessible',()=>{
    const root=buildGalleryApartment({floors:3}),seats=root.userData.demoSeats as DemoSeat[];
    expect(seats).toHaveLength(18);
    for(let floor=0;floor<3;floor++)for(let unit=0;unit<3;unit++){
      const cx=(unit-1)*plan.width,y=plan.base+floor*plan.storey,room=`${floor+1}0${unit+1}`;
      const sofa=root.getObjectByName(`Apartment_level_${floor+1}`)!.getObjectsByProperty('name','Apartment_sofa')[unit];
      const table=root.getObjectByName(`Apartment_level_${floor+1}`)!.getObjectsByProperty('name','Apartment_coffee_table')[unit];
      for(const side of ['north','south']){
        const seat=seats.find(s=>s.id===`gallery-sofa-${room}-${side}`)!;
        expect(Math.sin(seat.facing)).toBeCloseTo(Math.sign(table.position.x-seat.x));expect(Math.cos(seat.facing)).toBeCloseTo(0);
        expect((seat.approachX-seat.x)*Math.sin(seat.facing)).toBeGreaterThan(0);
        verifySeat(root,seat,sofa,y);
        if(unit===1&&floor===1)reachesSeat(root,seat,new THREE.Vector3(cx+plan.living.x,y,-6.8));
      }
    }
  });
  it.each(['studio','meeting'] as const)('places the courtyard-facing bench on 3F in the %s layout',officeLayout=>{
    const root=buildGlassTower({officeFloors:3,officeLayout});
    try{
      const seat=(root.userData.demoSeats as DemoSeat[]).filter(s=>s.id==='tower-terrace-bench');
      expect(seat).toHaveLength(1);
      const bench=root.getObjectByName('3F · 办公')!.getObjectByName('室内 · outdoorBench')!;
      const y=floorY(2)*2,spot=seat[0];
      expect(Math.cos(spot.facing)).toBeCloseTo(1);expect(Math.sin(spot.facing)).toBeCloseTo(0);
      expect(spot.approachZ).toBeGreaterThan(spot.z);
      verifySeat(root,spot,bench,y);
      reachesSeat(root,spot,new THREE.Vector3(0,y,2*(officeFront+.8)-depth)); // centreline of the terrace
    }finally{root.userData.disposePreview()}
  });
});
