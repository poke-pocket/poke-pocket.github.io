import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { DEFAULT_MART_FEATURES, DEFAULT_MART_SHELF_SCALE, planMartFixtures, createVoxelMartATM, createVoxelMartChestFreezer, createVoxelMartRefrigerator, type MartFeatures } from './martFixtures3D';
import { createVoxelMartGondola } from '../voxelProps3D';

function bounds(p:ReturnType<typeof planMartFixtures>[number]){const rotated=Math.abs(p.rotation)>1;return {minX:p.x-(rotated?p.halfD:p.halfW),maxX:p.x+(rotated?p.halfD:p.halfW),minZ:p.z-(rotated?p.halfW:p.halfD),maxZ:p.z+(rotated?p.halfW:p.halfD)};}
describe('voxel convenience-store fittings',()=>{
 it('keeps fixtures in bounds, disjoint and clear of the entrance for every switch combination',()=>{
  const keys=Object.keys(DEFAULT_MART_FEATURES) as (keyof MartFeatures)[];
  for(const [w,d] of [[26.32,24.44],[22.56,13.16]])for(let mask=0;mask<32;mask++){
   const features=Object.fromEntries(keys.map((k,i)=>[k,!!(mask&(1<<i))])) as unknown as MartFeatures;
   const fixtures=planMartFixtures(w,d,features),bb=fixtures.map(bounds);
   for(const b of bb){expect(b.minX).toBeGreaterThanOrEqual(-w/2-.01);expect(b.maxX).toBeLessThanOrEqual(w/2+.01);expect(b.minZ).toBeGreaterThanOrEqual(-d/2+.1);expect(b.maxZ).toBeLessThanOrEqual(d/2-.1);expect(b.maxX<-.88||b.minX>.88||b.maxZ<d*.2).toBe(true)}
   for(let i=0;i<bb.length;i++)for(let j=i+1;j<bb.length;j++){const a=bb[i],b=bb[j];expect(a.maxX<=b.minX||b.maxX<=a.minX||a.maxZ<=b.minZ||b.maxZ<=a.minZ,`${fixtures[i].kind} overlaps ${fixtures[j].kind}`).toBe(true)}
  }
 });
 it('uses colored voxel meshes and preserves the original default shelf scale',()=>{
  for(const object of [createVoxelMartATM(),createVoxelMartChestFreezer(),createVoxelMartRefrigerator('drinks'),createVoxelMartRefrigerator('chilled')]){
   const m=object.children[0] as THREE.Mesh;expect(m.geometry.getAttribute('color')).toBeDefined();expect(m.geometry.getAttribute('position').count).toBeGreaterThan(24);
  }
  const shelf=createVoxelMartGondola();shelf.scale.y=DEFAULT_MART_SHELF_SCALE;shelf.updateMatrixWorld(true);expect(new THREE.Box3().setFromObject(shelf).getSize(new THREE.Vector3()).y).toBeCloseTo(1.92*1.4);
 });
});
