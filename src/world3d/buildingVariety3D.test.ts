import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { buildVilla3D } from './villa3D';
import { createStripedStorefrontAwning } from './storefrontAwning3D';
import { buildModernCbdOfficeTower3D } from './cbdCurtainWall3D';

describe('building variety', () => {
  it('keeps the villa and its projecting porch within a normal lot', () => {
    const villa=buildVilla3D(40,34,1);
    const bounds=new THREE.Box3().setFromObject(villa.group);
    expect(bounds.min.x).toBeGreaterThan(-20);
    expect(bounds.max.x).toBeLessThan(20);
    expect(bounds.min.z).toBeGreaterThan(-17);
    expect(bounds.max.z).toBeLessThan(17);
    expect(villa.totalHeight).toBeGreaterThan(10);
    expect(villa.group.children.length).toBeGreaterThan(20);
    const lower = new THREE.Box3().setFromObject(villa.group.getObjectByName('Villa_lower_volume')!);
    const upper = new THREE.Box3().setFromObject(villa.group.getObjectByName('Villa_upper_volume')!);
    expect(upper.max.z).toBeLessThan(lower.max.z);
    expect(upper.max.x - upper.min.x).toBeLessThan(lower.max.x - lower.min.x);
  });
  it('builds a continuous sloped awning above the storefront', () => {
    const awning = createStripedStorefrontAwning(20);
    const fabric = awning.children.filter(child => child.name === 'Awning_fabric') as THREE.Mesh[];
    const valance = awning.children.filter(child => child.name === 'Awning_valance');
    expect(fabric.length).toBeGreaterThan(8);
    expect(valance).toHaveLength(fabric.length);
    const spans = fabric.map(mesh => {
      mesh.geometry.computeBoundingBox();
      return mesh.geometry.boundingBox!;
    });
    expect(spans[0].min.x).toBeCloseTo(-10);
    expect(spans[spans.length - 1].max.x).toBeCloseTo(10);
    for (let i = 1; i < spans.length; i++) expect(spans[i - 1].max.x).toBeCloseTo(spans[i].min.x);
    expect(spans[0].min.y).toBeLessThan(spans[0].max.y);
  });
  it('scales office towers to their lot and provides a lobby canopy', () => {
    const tower=buildModernCbdOfficeTower3D({width:40,depth:34,shape:'rect',isSupertall:true,variant:0});
    const bounds=new THREE.Box3().setFromObject(tower.group);
    expect(bounds.max.x-bounds.min.x).toBeLessThanOrEqual(40);
    expect(bounds.max.z-bounds.min.z).toBeLessThanOrEqual(34);
    expect(tower.totalHeight).toBeGreaterThan(40);
    expect(tower.group.children).toHaveLength(4);
  });
});
