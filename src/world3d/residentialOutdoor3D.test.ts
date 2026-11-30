import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { buildResidentialOutdoor3D } from './residentialOutdoor3D';

describe('residential outdoor options', () => {
  it('builds independent yards and a parking space without blocking the entrance path', () => {
    const w=28.2,d=26.32;
    for (let flags=0;flags<8;flags++) {
      const outdoor=buildResidentialOutdoor3D(w,d,{frontYard:Boolean(flags&1),sideYard:Boolean(flags&2),parking:Boolean(flags&4)});
      expect(Boolean(outdoor.group.getObjectByName('Front_yard_lawn'))).toBe(Boolean(flags&1));
      expect(Boolean(outdoor.group.getObjectByName('Side_yard_lawn'))).toBe(Boolean(flags&2));
      expect(Boolean(outdoor.group.getObjectByName('Home_parking_surface'))).toBe(Boolean(flags&4));
      for (const obstacle of outdoor.obstacles) expect(Math.abs(obstacle.x)-obstacle.halfW).toBeGreaterThan(.88);
      if (flags) {
        const box=new THREE.Box3().setFromObject(outdoor.group);
        expect(box.max.x).toBeLessThanOrEqual(w/2+9);
        expect(box.max.z).toBeLessThanOrEqual(d/2+15.5+.01);
      }
    }
  });
});
