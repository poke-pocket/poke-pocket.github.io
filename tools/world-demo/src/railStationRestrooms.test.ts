import * as THREE from 'three';
import { describe, it, expect } from 'vitest';
import { updateProximityAutoDoors3D } from '../../../src/utils/architecturalBuildings3D';
import {resolveTownWallCollisions,type ProximityAutoDoor3D,type TownInteractPoint} from '../../../src/world3d/townTypes';
import { buildRailStation,railStationScene } from './railStation';
import { createDemoPlans } from './demoFloorPlans';
import { planDemoRoute } from './demoNavigation';
import p from './railStation/plan.json';

const wing=p.restroomWing;
type XZ = [number,number];
function fixtures(root:THREE.Group) {
  return (root.userData.demoDoors as ProximityAutoDoor3D[]).filter(d=>d.id?.startsWith('rail-wc-'));
}
function canStand(root:THREE.Group,x:number,z:number,radius:number,y=0) {
  const next={x,z};
  resolveTownWallCollisions(next,radius,root.userData.demoColliders,y);
  return Math.hypot(next.x-x,next.z-z)<1e-5;
}
function walk(root:THREE.Group,points:XZ[],radius:number){
  for(let i=1;i<points.length;i++){
    const [x,z]=points[i-1],[X,Z]=points[i];
    const n=Math.ceil(Math.hypot(X-x,Z-z)/.12);
    for(let j=0;j<=n;j++) {
      const px=x+(X-x)*j/n,pz=z+(Z-z)*j/n;
      expect(canStand(root,px,pz,radius),'step at '+[px,pz]).toBe(true);
    }
  }
}
describe('Tideport waiting hall restrooms',()=>{
  it('opens each private room separately, reaches the washbasins and returns to waiting',()=>{
    const model=buildRailStation(),doors=fixtures(model);
    const points=model.userData.demoInteractables as TownInteractPoint[];
    expect(doors).toHaveLength(3);
    expect(model.getObjectByName('卫生间  WC')).toBeDefined();
    const wingRoot=model.getObjectByName('候车厅旅客卫生间')!;
    let lamps=0;wingRoot.traverse(obj=>{if(obj instanceof THREE.PointLight)lamps++;});
    expect(lamps).toBe(4);
    for(const door of doors){
      const {worldX:x,worldZ:z}=door;
      expect(points.find(pt=>pt.doorRef===door)?.markerObject).toBeDefined();
      updateProximityAutoDoors3D(doors,[{x,y:0,z:z+.5}],1);
      expect(canStand(model,x,z,.88)).toBe(false);
      door.isOpen=true;
      updateProximityAutoDoors3D(doors,[{x,y:0,z:z+.5}],1);
      expect(doors.filter(d=>d.collider?.disabled)).toEqual([door]);
      const path:XZ[]=[[-12.6,2],[-12.6,-5.95],[x,-5.95],[x,-10.6]];
      walk(model,path,.88);
      if(door.id==='rail-wc-accessible')walk(model,[[x,-10.6],[x,-11.1],[-10.25,-11.1],[-9.85,-9.83]],.88);
      walk(model,[...path].reverse(),.88);
      door.isOpen=false;
      updateProximityAutoDoors3D(doors,[{x,y:0,z:z-.5}],1);
      expect(canStand(model,x,z,.88)).toBe(false);
    }
    walk(model,[[-13,-5.75],[-22.45,-5.75],[-22.35,-5.61]],.88);
  });
  it.each([1,2])('fits wheelchair access to the toilet and turn at building scale %s',scale=>{
    const model=buildRailStation();model.scale.setScalar(scale);model.updateMatrixWorld(true);
    const accessible=fixtures(model).find(d=>d.id==='rail-wc-accessible')!;
    const maps=createDemoPlans(model,railStationScene.name);
    const search=planDemoRoute(new THREE.Vector3(...railStationScene.origin),{x:-13.5,y:0,z:-11.1,
      label:'无障碍厕间',area:maps.areas[0],model,surfaces:maps.surfaces,outdoor:false});
    let result=search.next();while(!result.done)result=search.next();
    expect(result.value).not.toBeNull();
    accessible.isOpen=true;
    const x=accessible.worldX;
    updateProximityAutoDoors3D([accessible],[{x,y:0,z:wing.stallFront}],1);
    const route:XZ[]=[[-12.5,2],[-12.5,-5.7],[x,-5.7],[x,-11.12],[-13.0,-11.12]];
    walk(model,route,.88/scale);walk(model,[...route].reverse(),.88/scale);
    // A 1.50 m turn circle (three station units) clears the fixtures.
    expect(canStand(model,-13.0,-11.12,1.5)).toBe(true);
    const ray=new THREE.Raycaster(new THREE.Vector3(-13*scale,1,-11.12*scale),new THREE.Vector3(0,-1,0));
    expect(ray.intersectObjects(model.userData.groundSurfaces)[0]?.point.y).toBeCloseTo(0);
  });
  it('keeps the 1.25 m clear door width when the building is viewed in miniature',()=>{
    const model=buildRailStation();
    model.scale.setScalar(.4);model.updateMatrixWorld(true);
    const door=fixtures(model).find(d=>d.id==='rail-wc-accessible')!;
    door.isOpen=true;
    updateProximityAutoDoors3D([door],[{x:door.worldX,y:0,z:door.worldZ}],1);
    const actorRadius=.88/.4;
    expect(2*door.collider!.halfW!).toBeCloseTo(2.50);
    expect(canStand(model,door.worldX,door.worldZ,actorRadius)).toBe(false);
    expect(canStand(model,-13.65,-5.85,actorRadius)).toBe(true);
    const maps=createDemoPlans(model,railStationScene.name);
    const route=planDemoRoute(new THREE.Vector3(-13.65,0,-5.85),{x:-13.5,y:0,z:-11.1,
      label:'无障碍厕间',area:maps.areas[0],model,surfaces:maps.surfaces,outdoor:false});
    let result=route.next();while(!result.done)result=route.next();
    expect(result.value).toBeNull();
  });
  it('keeps the washroom on the public side of the barrier and off the staff stair',()=>{
    const model=buildRailStation();
    expect(model.userData.checkPreviewJump(-13.5,0,-11.1)).toBeUndefined();
    expect(model.userData.checkPreviewJump(-8.5,1.8,-20)).toContain('领票');
    expect(model.userData.checkPreviewJump(-28,0,-6)).toContain('职工');
    for(const [x,z] of [[-13,-14],[-7,-10],[-25,-7.8],[-22,-3]]){
      expect(canStand(model,x,z,.88)).toBe(false);
      expect(canStand(model,x,z,.88,7)).toBe(false);
    }
  });
});
