import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createRaisedLetters, mountRaisedLetters } from './raisedLetters';

describe('applied architectural lettering', () => {
  it('leaves counters open all the way to the wall and casts out from the mounting face', () => {
    const mesh=createRaisedLetters('口',2,.50,0xc6e5df);
    const bounds=new THREE.Box3().setFromObject(mesh);
    expect(bounds.min.z).toBeCloseTo(0);
    expect(bounds.max.z).toBeGreaterThan(.01);
    expect(bounds.max.y-bounds.min.y).toBeCloseTo(.50);
    const view = new THREE.Raycaster(new THREE.Vector3(0,0,1),new THREE.Vector3(0,0,-1));
    expect(view.intersectObject(mesh)).toHaveLength(0);
  });

  it('fits long bilingual names on side-facing fascias without stretching the type', () => {
    const owner=new THREE.Group(), label='汐港站  TIDEPORT';
    const letters=mountRaisedLetters(owner,label,3,1,2,2.8,.8,Math.PI/2,0xefe1bf);
    const local=new THREE.Box3().setFromBufferAttribute(letters.geometry.getAttribute('position') as THREE.BufferAttribute);
    expect(local.max.x-local.min.x).toBeCloseTo(2.8);
    expect(local.max.y-local.min.y).toBeLessThan(.8);
    const world=new THREE.Box3().setFromObject(owner);
    expect(world.min.x).toBeCloseTo(3);
    expect(world.max.x).toBeGreaterThan(3);
    expect(owner.children).toEqual([letters]);
  });
});
