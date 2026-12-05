import * as THREE from 'three';
import {describe,expect,it} from 'vitest';
import {buildRailStation,railStationScene} from './railStation';
import {createDemoPlans} from './demoFloorPlans';
import p from './railStation/plan.json';

const routeViews=[
  ['无台阶坡道  →',-4,2.55,-4.1],
  ['出站厅  ←',.35,4.35,-12.8],
  ['坡道入口  ←',23.5,2.55,-5.55],
  ['东厅出口  →',23.5,2.82,-11.2],
  ['1 站台  →',5.6,4.35,-10.9],
] as const;

describe('Tideport route signs',()=>{
  it('faces each arriving passenger before the ramp turns and remains visible at eye level',()=>{
    const model=buildRailStation();
    const ray=new THREE.Raycaster();
    for(const [label,x,y,z] of routeViews){
      const face=model.getObjectByName(label);
      expect(face,label).toBeDefined();
      const target=face!.getWorldPosition(new THREE.Vector3());
      const normal=new THREE.Vector3(0,0,1).applyQuaternion(face!.getWorldQuaternion(new THREE.Quaternion()));
      for(const eyeHeight of [y,y-.50]){
        const origin=new THREE.Vector3(x,eyeHeight,z),direction=target.clone().sub(origin).normalize();
        expect(-normal.dot(direction),label).toBeGreaterThan(.42);
        ray.set(origin,direction);ray.far=origin.distanceTo(target)+.01;
        const first=ray.intersectObject(model,true).find(hit=>hit.object.visible && hit.object instanceof THREE.Mesh);
        expect(first?.object.name,label+' was screened by '+first?.object.name).toBe(label);
      }
    }
  });
  it('identifies each coach at the platform door, on the floor map and in the destination list',()=>{
    const model=buildRailStation(),map=createDemoPlans(model,railStationScene.name);
    for(const [i,x] of p.carDoors.entries()){
      const label=(i===0?'01':'02')+' 车厢';
      const signs:THREE.Object3D[]=[];
      model.traverse(o=>{if(o.name===label)signs.push(o);});
      const besideDoor=signs.find(o=>o.position.z>p.cars[i][3] && Math.abs(o.position.x-x)<p.carDoorWidth/2+1.35);
      expect(besideDoor,label).toBeDefined();
      const eye=new THREE.Vector3(x,p.platformY+1.9,-18.5),target=besideDoor!.getWorldPosition(new THREE.Vector3());
      const ray=new THREE.Raycaster(eye,target.clone().sub(eye).normalize(),0,eye.distanceTo(target)+.01);
      expect(ray.intersectObject(model,true).find(hit=>hit.object.visible)?.object).toBe(besideDoor);
      expect(railStationScene.points.some(entry=>entry[0].includes(label)&&entry[1]===x)).toBe(true);
      expect(map.areas[0].floors.find(f=>f.label==='站台')?.labels?.some(l=>l.text.includes(label)&&l.x===x)).toBe(true);
    }
  });
});
