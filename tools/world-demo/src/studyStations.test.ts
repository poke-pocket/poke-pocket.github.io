import {Box3,Mesh,Raycaster,Triangle,Vector3} from 'three';
import {describe,expect,it,vi} from 'vitest';
import {buildGalleryApartment} from './galleryApartment';
import {studyStations} from './studyStations';
import {seatLanding} from './demoSeats';
import {interactionBlocked} from './interactionVisibility';
import {createStudyChair,studyChairSeat} from '../../../src/world3d/interiors/studyChair3D';
import {setStudyDisplayAwake} from '../../../src/world3d/interiors/studyComputer3D';
import {createVoxelStudyDeskSet} from '../../../src/world3d/voxelProps3D';

describe('公寓书桌电脑',()=>{
  it('places the compact case on or under the desk without moving the workstation',()=>{
    vi.stubGlobal('document',{createElement:()=>({getContext:()=>null})});
    const base={applianceDensity:1,storageDensity:1};
    const onDesk=buildGalleryApartment({...base,floorTowerShare:0});
    const onFloor=buildGalleryApartment({...base,floorTowerShare:1});
    try{
      const controls=studyStations(onDesk);
      for(const station of studyStations(onFloor)){
        const control=controls.find(s=>s.id===station.id)!;
        expect(station.seat).toEqual(control.seat);
        expect(station.screen.getWorldPosition(new Vector3())).toEqual(control.screen.getWorldPosition(new Vector3()));
        const tower=station.device.getObjectByName('Study_tower');
        if(station.device.userData.studyComputer==='laptop'){
          expect(tower).toBeUndefined();continue;
        }
        const bounds=new Box3().setFromObject(tower!);
        const original=new Box3().setFromObject(control.device.getObjectByName('Study_tower')!);
        const size=bounds.getSize(new Vector3()),center=bounds.getCenter(new Vector3());
        expect(size.distanceTo(original.getSize(new Vector3()))).toBeLessThan(1e-6);
        expect(original.min.y-bounds.min.y).toBeCloseTo(.96);
        expect(bounds.min.y).toBeCloseTo(station.seat.y-studyChairSeat.y);
        const footprint=station.deskCollider!;
        expect(bounds.min.x).toBeGreaterThan(footprint.cx!);
        expect(bounds.max.x).toBeLessThan(footprint.cx!+footprint.halfW!);
        expect(bounds.max.y).toBeLessThan(original.min.y-.16);
        const ray=new Raycaster(center.clone().add(new Vector3(0,0,2)),new Vector3(0,0,-1));
        expect(ray.intersectObject(station.device)[0]?.object).toBe(tower);
      }
    }finally{onFloor.userData.disposePreview();onDesk.userData.disposePreview();vi.unstubAllGlobals()}
  });

  it('leaves space around the under-desk case at the smallest and largest desk sizes',()=>{
    for(const style of ['gaming','studio','trestle',undefined] as const)for(const [width,depth] of [[2.94,1.35],[3.42,1.635]]){
      const frame=style?{style,finish:'ice' as const}:undefined;
      const desk=createVoxelStudyDeskSet('monitor',{width,depth,frame,underDeskTower:true});
      desk.updateMatrixWorld(true);
      const computer=desk.getObjectByName('Study_computer')!;
      const tower=computer.getObjectByName('Study_tower')!;
      const bounds=new Box3().setFromObject(tower);
      expect(bounds.max.z).toBeLessThan(.48-.05);
      expect(bounds.min.z).toBeGreaterThan(.48-depth+.1);
      const clearance=bounds.clone().expandByScalar(.02),triangle=new Triangle();
      // Check the actual faces, including splayed legs, the shelf and the
      // hanging headphones. A box around the entire frame includes empty air.
      for(const part of desk.children.filter(part=>part!==computer))part.traverse(mesh=>{
        if(!(mesh instanceof Mesh))return;
        const geometry=mesh.geometry,position=geometry.getAttribute('position'),indices=geometry.index;
        for(let i=0;i<(indices?.count??position.count);i+=3){
          triangle.setFromAttributeAndIndices(position,indices?.getX(i)??i,indices?.getX(i+1)??i+1,indices?.getX(i+2)??i+2);
          triangle.a.applyMatrix4(mesh.matrixWorld);triangle.b.applyMatrix4(mesh.matrixWorld);triangle.c.applyMatrix4(mesh.matrixWorld);
          if(clearance.intersectsTriangle(triangle))throw Error('Case touches '+(style??'pedestal')+' desk or chair at width '+width);
        }
      });
      const center=bounds.getCenter(new Vector3());
      const front=new Raycaster(new Vector3(center.x,center.y,2),new Vector3(0,0,-1));
      expect(front.intersectObject(desk)[0]?.object).toBe(tower);
    }
  });

  it('keeps every frame on the floor and seats the player on its actual cushion',()=>{
    for(const frame of ['mesh','bentwood','sling'] as const)for(const arms of [true,false])for(const highBack of [true,false]){
      const chair=createStudyChair({frame,arms,highBack,finish:'flax'});
      chair.updateMatrixWorld(true);
      const box=new Box3().setFromObject(chair);
      expect(box.min.y).toBeCloseTo(0);
      expect(box.max.z).toBeLessThanOrEqual(1.041);
      const {x,y,z}=studyChairSeat;
      const down=new Raycaster(new Vector3(x,2,z),new Vector3(0,-1,0));
      expect(down.intersectObject(chair)[0]?.point.y).toBeCloseTo(y);
      // Cast from knee space towards the chair back. A raised back in front of
      // the cushion would intersect before the player's position.
      const back=new Raycaster(new Vector3(x,.80,z-.8),new Vector3(0,0,1));
      expect(back.intersectObject(chair)[0]?.point.z).toBeGreaterThan(z);
    }
  });

  it('keeps the seat, clickable device and screen together across scales without adding a hotspot to writing desks',()=>{
    vi.stubGlobal('document',{createElement:()=>({getContext:()=>null})});
    const root=buildGalleryApartment({applianceDensity:1}),bare=buildGalleryApartment({applianceDensity:0});
    try{
      expect(studyStations(bare)).toHaveLength(0);
      for(const scale of [.8,1,1.5]){
        root.scale.setScalar(scale);
        const stations=studyStations(root);
        expect(new Set(stations.map(s=>s.id)).size).toBe(6);
        expect(new Set(stations.map(s=>s.device.userData.studyComputer))).toEqual(new Set(['monitor','laptop']));
        for(const s of stations){
          expect(s.device.getObjectByName(s.screen.name)).toBe(s.screen);
          const eye=seatLanding(root,s.seat,()=> (s.seat.y-.56)*scale);
          expect(eye,s.id).toBeDefined();
          const start=root.worldToLocal(eye!).add(new Vector3(0,1.2,0));
          const end=root.worldToLocal(s.screen.getWorldPosition(new Vector3()));
          expect(interactionBlocked(start,end,root.userData.demoColliders,[s.deskCollider!])).toBe(false);
          expect(Math.abs(s.seat.x-end.x)).toBeLessThan(.05);
        }
        const [first,second]=stations,off=second.screen.material;
        setStudyDisplayAwake(first.screen,true);
        expect(first.screen.material).not.toBe(off);
        expect(second.screen.material).toBe(off);
        setStudyDisplayAwake(first.screen,false);
        expect(first.screen.material).toBe(off);
      }
    }finally{root.userData.disposePreview();bare.userData.disposePreview();vi.unstubAllGlobals()}
  });
});
