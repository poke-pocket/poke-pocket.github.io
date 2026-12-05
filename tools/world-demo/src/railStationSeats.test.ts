import * as THREE from 'three';
import {describe, expect, it} from 'vitest';
import {buildRailStation,railStationScene} from './railStation';
import {createDemoPlans} from './demoFloorPlans';
import {planDemoRoute} from './demoNavigation';
import {interactionBlocked} from './interactionVisibility';
import {resolveTownWallCollisions} from '../../../src/world3d/townTypes';
import {seatLanding,type DemoSeat} from './demoSeats';
import plan from './railStation/plan.json';

function bySeat(model:THREE.Group){
  return model.userData.demoSeats as DemoSeat[];
}
describe('Tideport passenger seats',()=>{
  it('anchors each passenger place on a real slat or unfolded cushion and faces the aisle',()=>{
    const root=buildRailStation(), seats=bySeat(root);
    expect(seats).toHaveLength(42);
    expect(new Set(seats.map(s=>s.id)).size).toBe(seats.length);
    const actualMeshes:THREE.InstancedMesh[]=[];
    root.traverse(o=>{if(o instanceof THREE.InstancedMesh)actualMeshes.push(o)});
    const ray=new THREE.Raycaster(undefined,new THREE.Vector3(0,-1,0),0,.06);
    for(const seat of seats){
      ray.ray.origin.set(seat.x,seat.y+.025,seat.z);
      const top=ray.intersectObjects(actualMeshes,false)[0];
      expect(top?.point.y,seat.id).toBeCloseTo(seat.y,4);
      const dir=Math.cos(seat.facing);
      expect(Math.sin(seat.facing)).toBeCloseTo(0);
      expect((seat.approachZ-seat.z)*dir).toBeGreaterThan(1.4);
      expect(seat.approachX).toBe(seat.x);
      if(seat.id.includes('-waiting-')||seat.id.includes('-platform-'))expect(dir).toBeCloseTo(-1);
      if(seat.id.includes('-forecourt-')||seat.id.includes('-exit-'))expect(dir).toBeCloseTo(1);
    }
    for(const [i,door] of plan.carDoors.entries()){
      const coach=seats.filter(s=>s.id.startsWith('rail-coach-'+(i+1)+'-seat-'));
      expect(coach).toHaveLength(12);
      for(const seat of coach){
        expect((seat.x-door)*(i===0?-1:1)).toBeGreaterThan(plan.carDoorWidth/2);
        expect(Math.abs(seat.x)).toBeLessThan(33-2.34-1.12);
        expect(seat.y).toBeCloseTo(plan.platformY+.85);
        const axisZ=(plan.cars[i][1]+plan.cars[i][3])/2;
        expect(Math.abs(seat.approachZ-axisZ)).toBeLessThan(Math.abs(seat.z-axisZ));
      }
    }
  });
  it('exposes each seat action from the aisle and respects its backrest and nearby walls',()=>{
    const root=buildRailStation(), colliders=root.userData.demoColliders;
    for(const seat of bySeat(root)){
      const facing=Math.cos(seat.facing);
      const mark={x:seat.x,z:seat.z+facing*.24,y:seat.y+.19};
      const deck=seat.id.includes('-coach-')||seat.id.includes('-platform-')?plan.platformY:0;
      const eye={x:seat.approachX,y:deck+1.2,z:seat.approachZ};
      expect.soft(interactionBlocked(eye,mark,colliders),seat.id+' from aisle').toBe(false);
      expect.soft(interactionBlocked({...eye,z:seat.z-facing*1.5},mark,colliders),seat.id+' from back').toBe(true);
    }
    const west=bySeat(root).find(s=>s.id==='rail-waiting-2-1')!;
    expect(interactionBlocked({x:-24,y:1.2,z:west.z},{x:west.x,y:west.y+.19,z:west.z-.24},colliders)).toBe(true);
  });
  it('declines a seated transfer when the miniature coach aisle cannot fit the player',()=>{
    const root=buildRailStation(),scale=.4;
    root.scale.setScalar(scale);root.updateMatrixWorld(true);
    const seats=bySeat(root).filter(s=>s.id.startsWith('rail-coach-'));
    expect(seats).toHaveLength(24);
    for(const seat of seats)expect(seatLanding(root,seat,()=>plan.platformY*scale)).toBeUndefined();
  });
  it.each([1,2])('finds supported and collision-free routes to and from each seat at %s×',scale=>{
    const root=buildRailStation();root.scale.setScalar(scale);root.updateMatrixWorld(true);
    const maps=createDemoPlans(root,railStationScene.name), down=new THREE.Raycaster(undefined,new THREE.Vector3(0,-1,0));
    for(const s of bySeat(root)){
      const deck=s.id.includes('-platform-')||s.id.includes('-coach-')?plan.platformY:0;
      const body={x:s.approachX,z:s.approachZ};
      resolveTownWallCollisions(body,.88/scale,root.userData.demoColliders,deck);
      expect(Math.hypot(body.x-s.approachX,body.z-s.approachZ),s.id).toBeLessThan(.001);
      const landing=seatLanding(root,s,(x,z,hint)=>{
        down.ray.origin.set(x,hint+.15,z);
        return down.intersectObjects(root.userData.groundSurfaces,false)[0]?.point.y??NaN;
      });
      expect(landing?.y,s.id).toBeCloseTo(deck*scale,4);
      expect(landing?.x).toBeCloseTo(s.approachX*scale,4);
      expect(landing?.z).toBeCloseTo(s.approachZ*scale,4);
      const approach=new THREE.Vector3(s.approachX,deck,s.approachZ);
      const aisle=s.id.includes('-coach-')?new THREE.Vector3(s.x<0?-8.5:8.5,deck,-26.225):
        s.id.includes('-platform-')?new THREE.Vector3(0,deck,-19.3):
        s.id.includes('-exit-')?new THREE.Vector3(20,0,10):
        s.id.includes('-forecourt-')?new THREE.Vector3(-4,0,29):new THREE.Vector3(-4,0,2.15);
      for(const [from,to] of [[aisle,approach],[approach,aisle]]){
        const route=planDemoRoute(from,{x:to.x,y:to.y,z:to.z,label:s.label,area:maps.areas[0],model:root,surfaces:maps.surfaces,outdoor:false});
        let step=route.next();while(!step.done)step=route.next();
        expect.soft(step.value,s.id+' '+[from.x,from.z]+' → '+[to.x,to.z]).not.toBeNull();
      }
    }
  });
});
