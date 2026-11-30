import { describe,it,expect } from 'vitest';
import * as THREE from 'three';
import { cameraFacingWall,createCutawayFader } from './cameraCutaway';

describe('camera-directed wall fade',()=>{
 it('selects the first wall toward the camera in either axis',()=>{
  const p=new THREE.Vector3(0,0,0),b={minX:-5,maxX:5,minZ:-5,maxZ:5};
  expect(cameraFacingWall(p,new THREE.Vector3(0,4,20),b)).toBe('front');
  expect(cameraFacingWall(p,new THREE.Vector3(0,4,-20),b)).toBe('back');
  expect(cameraFacingWall(p,new THREE.Vector3(-20,4,2),b)).toBe('left');
  expect(cameraFacingWall(p,new THREE.Vector3(20,4,-2),b)).toBe('right');
 });
 it('fades gradually and restores without changing another mesh sharing the material',()=>{
  const shared=new THREE.MeshBasicMaterial({opacity:.7,transparent:true,depthWrite:false});
  const a=new THREE.Mesh(new THREE.BoxGeometry(),shared),b=new THREE.Mesh(new THREE.BoxGeometry(),shared),fade=createCutawayFader();
  fade(new Map([[a,0]]),.03);expect((a.material as THREE.Material).opacity).toBeLessThan(.7);expect((a.material as THREE.Material).opacity).toBeGreaterThan(0);expect((b.material as THREE.Material).opacity).toBe(.7);
  fade(new Map([[a,0]]),1);expect(a.visible).toBe(false);
  fade(new Map([[a,1]]),1);expect(a.visible).toBe(true);expect((a.material as THREE.Material).opacity).toBeCloseTo(.7);expect((a.material as THREE.Material).depthWrite).toBe(false);
 });
});
