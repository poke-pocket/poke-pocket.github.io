import * as THREE from 'three';
import {expect,it} from 'vitest';
import {buildMetroStation} from '../metroStation';
import plan from './layout.json';

it('keeps hall and platform lamps on at the street entrance with independent floor fields',()=>{
  const root=buildMetroStation(),surface=root.getObjectByName('汐桥站 · 非付费站厅') as THREE.Mesh<THREE.BufferGeometry,THREE.MeshLambertMaterial>;
  const shader={...THREE.ShaderLib.lambert,uniforms:{...THREE.ShaderLib.lambert.uniforms}};
  surface.material.onBeforeCompile(shader as Parameters<THREE.Material['onBeforeCompile']>[0],{} as THREE.WebGLRenderer);
  const map=shader.uniforms.indoorLight.value as THREE.Data3DTexture;
  expect(map.image.depth).toBe(8); // independent four-slice fields for B2 and B1
  expect(root.getObjectsByProperty('isHemisphereLight',true)).toHaveLength(0);
  const values=map.image.data as Uint16Array;
  const before=values.slice(),entrance=new THREE.Vector3(-29.5,0,-12);
  for(const glow of [0,1])for(const y of [0,-.5,plan.hallY,plan.platformY,0]){
    root.userData.updateFixtureLighting(glow);
    root.userData.updateInterior(new THREE.Vector3(entrance.x,y,entrance.z),entrance,1/30);
    expect(values).toEqual(before);
  }
  const flux=(x:number,z:number,storey:number)=>{
    const column=Math.floor((x-plan.bounds.minX)/1.5),row=Math.floor((z-plan.bounds.minZ)/1.5);
    return THREE.DataUtils.fromHalfFloat(values[((storey*4*map.image.height+row)*map.image.width+column)*4+3]);
  };
  // The stair landing is lit even while the player remains above it.
  expect(flux(-12,-12,1)).toBeGreaterThan(.2);
  for(const z of [-12,12])expect(flux(0,z,0)).toBeGreaterThan(.2);
  for(const r of plan.restrooms)expect(flux((r.minX+r.maxX)/2,(r.frontZ+r.backZ)/2,1)).toBeGreaterThan(.2);
  const hall=new THREE.Vector3(0,plan.hallY,0),platform=new THREE.Vector3(0,plan.platformY,12);
  expect(root.userData.shadowLampsAt(entrance)).toHaveLength(0);
  expect(root.userData.shadowLampsAt(hall).every((p:THREE.Vector3)=>p.y>plan.hallY && p.y<0)).toBe(true);
  expect(root.userData.shadowLampsAt(platform).every((p:THREE.Vector3)=>p.y<plan.hallY)).toBe(true);
  root.userData.disposePreview();
});
