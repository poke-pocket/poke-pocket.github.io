import {Group,InstancedMesh,Matrix4,Mesh,Raycaster,Vector3} from 'three';
import {describe,expect,it} from 'vitest';
import {addOfficeStations,benchDesk} from './officeWorkstations';
import {PlazaGeometry} from '../plaza/geometry';
import {buildGlassTower} from '../glassTower';
import {studyStations} from '../studyStations';
import {seatLanding} from '../demoSeats';
import {interactionBlocked} from '../interactionVisibility';
import {createStudyComputer,setStudyDisplayAwake} from '../../../../src/world3d/interiors/studyComputer3D';

describe('office bench workstations',()=>{
  it('shares one divider per opposing pair, with working screens and usable seats facing each other across it',()=>{
    const g=new PlazaGeometry(undefined,0,0),office=new Group(),base=11;
    g.plan.add(office);
    addOfficeStations(g,office,base,Array.from({length:8},(_,i)=>{
      const front=i%2===0;
      return {id:'6F-'+i,x:8+Math.floor(i/2)*benchDesk.width,z:20+(front?1:-1)*benchDesk.depth/2,angle:front?0:180};
    }));
    g.finishBatches();
    const screens=office.getObjectByName('卡座吸音屏') as InstancedMesh,mat=new Matrix4();
    expect(screens.count).toBe(4);
    for(let i=0;i<4;i++){
      screens.getMatrixAt(i,mat);expect(new Vector3().setFromMatrixPosition(mat).z).toBeCloseTo(20);
    }
    for(const scale of [.6,1,1.8]){
      g.root.scale.setScalar(scale);
      const pcs=studyStations(g.root);
      expect(pcs.map(p=>p.id)).toEqual(Array.from({length:8},(_,i)=>'office-pc-6F-'+i));
      expect(new Set(pcs.map(p=>p.device.userData.studyComputer))).toEqual(new Set(['monitor','laptop']));
      const keyboards=pcs.flatMap(p=>{const k=p.device.getObjectByName('Study_keyboard');return k?[k as Mesh]:[]});
      expect(new Set(keyboards.map(k=>k.rotation.y)).size).toBeGreaterThan(1);
      expect(new Set(keyboards.map(k=>k.geometry)).size).toBeGreaterThan(1);
      for(const station of pcs){
        const {seat}=station,front=seat.z>40?1:-1;
        expect(g.root.userData.demoSeats).toContain(seat);
        const screen=g.root.worldToLocal(station.screen.getWorldPosition(new Vector3()));
        expect(Math.abs(screen.x-seat.x)).toBeLessThan(.45);
        expect((seat.z-screen.z)*front).toBeGreaterThan(0);
        expect(Math.cos(seat.facing)*front).toBeCloseTo(-1);
        const landing=seatLanding(g.root,seat,()=>2*base*scale)!;
        expect(landing).toBeDefined();
        const eye=g.root.worldToLocal(landing.clone());eye.y+=1.2;
        expect(interactionBlocked(eye,screen,g.colliders,[station.deskCollider!])).toBe(false);
        const pickOrigin=station.screen.getWorldPosition(new Vector3()).addScaledVector(station.screen.getWorldDirection(new Vector3()),.3*scale);
        const hit=new Raycaster(pickOrigin,station.screen.getWorldDirection(new Vector3()).negate()).intersectObject(station.device);
        expect(hit[0]?.object).toBe(station.screen);
        const desktopPoint=new Vector3(seat.x+.55,2*(base+2),40+front*.60);
        const floor=new Raycaster(g.root.localToWorld(desktopPoint),new Vector3(0,-1,0)).intersectObjects(g.ground)[0];
        expect(floor.object.name).toBe('办公桌面');
        expect(floor.point.y).toBeCloseTo((base+benchDesk.height)*2*scale);
        const org=station.screen.material;
        setStudyDisplayAwake(station.screen,true);expect(station.screen.material).not.toBe(org);
        setStudyDisplayAwake(station.screen,false);expect(station.screen.material).toBe(org);
      }
    }
    // Baking a tower's lights into its materials must not mutate the apartment asset.
    const standard=createStudyComputer('monitor').getObjectByName('Study_display_glass') as Mesh;
    expect(studyStations(g.root)[0].screen.material).not.toBe(standard.material);
  });
  it('has a clear approach and a reachable seat for every computer on the fitted office floors',()=>{
    const tower=buildGlassTower();
    try{
      for(const scale of [.6,1,1.8]){
        tower.scale.setScalar(scale);
        const pcs=studyStations(tower);
        expect(pcs).toHaveLength(72);
        expect(new Set(pcs.map(station=>station.id)).size).toEqual(pcs.length);
        const probe=new Raycaster(),down=new Vector3(0,-1,0);
        const surface=(x:number,z:number,hint:number)=>{
          probe.set(new Vector3(x,hint+.05*scale,z),down);
          return probe.intersectObjects(tower.userData.groundSurfaces,false)[0]?.point.y??NaN;
        };
        for(const {seat,id,deskCollider,screen} of pcs){
          expect(seat.pickObject?.name).toBe('Study_desk_chair');
          const landing=seatLanding(tower,seat,surface);
          expect(landing,id).toBeDefined();
          const eye=tower.worldToLocal(landing!.clone());eye.y+=1.2;
          const target=tower.worldToLocal(screen.getWorldPosition(new Vector3()));
          expect(interactionBlocked(eye,target,tower.userData.demoColliders,[deskCollider!]),id).toBe(false);
        }
      }
    }finally{tower.userData.disposePreview()}
  });

});
