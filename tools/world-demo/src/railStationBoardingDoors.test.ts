import * as THREE from 'three';
import {describe,expect,it} from 'vitest';
import {passageDoors} from './demoFloorPlans';
import {buildRailStation} from './railStation';
import plan from './railStation/plan.json';
import {resolveTownWallCollisions,type TownInteractPoint} from '../../../src/world3d/townTypes';

const deck=plan.platformY, z=plan.cars[0][3], trackZ=plan.cars[0][1];
function blocked(root:THREE.Group,x:number,y:number,z:number){
  const pos={x,z};
  resolveTownWallCollisions(pos,.88/root.scale.x,root.userData.demoColliders,y);
  return Math.hypot(pos.x-x,pos.z-z)>.005;
}
function tick(root:THREE.Group,pos:THREE.Vector3,seconds:number){
  const world=pos.clone().multiplyScalar(root.scale.x);
  for(let i=0;i<Math.ceil(seconds/.04);i++)root.userData.updateInterior(world,world,.04);
}
describe('C01 passenger boarding doors',()=>{
  it.each([1,2])('releases each platform portal from either side and keeps the track flank locked at %s×',scale=>{
    const root=buildRailStation();root.scale.setScalar(scale);root.updateMatrixWorld(true);
    const controls=(root.userData.demoInteractables as TownInteractPoint[]).filter(p=>p.id.startsWith('rail-boarding-'));
    expect(controls).toHaveLength(4);
    for(const [i,x] of plan.carDoors.entries()){
      const closed=new THREE.Vector3(x,deck,z+1.45);
      const door=passageDoors(root).find(d=>d.id==='rail-coach-'+(i+1))!;
      for(const side of ['platform','inside']){
        tick(root,closed,5);
        expect(blocked(root,x,deck,z)).toBe(true);
        const point=controls.find(p=>p.id==='rail-boarding-'+(i+1)+'-'+side)!;
        expect(point.pickObjects).toContain(point.markerObject);
        expect(Math.sign(point.z-z)).toBe(side==='platform'?1:-1);
        point.objectActions![0].run();tick(root,closed,.8);
        expect(door.openT).toBeCloseTo(1);
        expect(blocked(root,x,deck,z)).toBe(false);
        expect(blocked(root,-x,deck,z)).toBe(true);
        for(const y of [deck,deck+6])expect(blocked(root,x,y,trackZ)).toBe(true);
        tick(root,new THREE.Vector3(x,deck,z-2.5),6);
        expect(door.openT).toBe(0);
      }
    }
  });
  it('holds for the second passenger and reverses a closing door at either edge',()=>{
    const root=buildRailStation(),x=plan.carDoors[1];
    const point=(root.userData.demoInteractables as TownInteractPoint[]).find(p=>p.id==='rail-boarding-2-platform')!;
    const door=passageDoors(root).find(d=>d.id==='rail-coach-2')!;
    const other=new THREE.Group();root.add(other);(root.userData.demoNpcs??=[]).push(other);
    const away=new THREE.Vector3(x,deck,z+3);
    for(const side of [-1,1]){
      other.position.copy(away);point.objectActions![0].run();tick(root,away,1);
      other.position.set(x+side*(plan.carDoorWidth/2-.3),deck,z);
      door.isOpen=false;tick(root,away,8);
      expect(blocked(root,x,deck,z)).toBe(false);
      other.position.copy(away);
      for(let i=0;i<200 && door.openT===1;i++)tick(root,away,.04);
      expect(door.openT).toBeLessThan(1);
      tick(root,new THREE.Vector3(x,deck,z+.1),1);
      expect(door.openT).toBe(1);
      tick(root,away,7);expect(door.openT).toBe(0);
    }
  });
});
