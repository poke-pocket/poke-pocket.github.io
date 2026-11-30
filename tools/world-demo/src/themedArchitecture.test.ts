import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { buildThemedArchitecture, type ArchitecturalTheme } from './themedArchitecture';

const landmarks: Record<ArchitecturalTheme,string> = {
  rural:'Windmill_tapered_tower', medieval:'Round_stone_tower',
  cyberpunk:'stepped_tower', modern:'round_glass_tower',
};
describe('original themed districts', () => {
  for (const theme of Object.keys(landmarks) as ArchitecturalTheme[]) {
    it(`${theme} has a landmark, furnished room and working entrance`, () => {
      const district=buildThemedArchitecture(theme);
      expect(district.getObjectByName(landmarks[theme])).toBeDefined();
      const facade=district.getObjectByName('voxel_facade') as THREE.Mesh;
      expect(facade.geometry.getAttribute('color')).toBeDefined();
      if(theme==='rural'||theme==='medieval') {
        const roof=district.getObjectByName('voxel_gabled_roof') as THREE.Mesh;
        const positions=roof.geometry.getAttribute('position');
        for(let i=0;i<positions.count;i++)expect(positions.getY(i)*2).toBeCloseTo(Math.round(positions.getY(i)*2));
        const normals=roof.geometry.getAttribute('normal');
        for(let i=0;i<normals.count;i++)expect(Math.abs(normals.getX(i))+Math.abs(normals.getY(i))+Math.abs(normals.getZ(i))).toBeCloseTo(1);
      }
      if(theme==='cyberpunk') expect(district.getObjectByName('voxel_neon_window_bays')).toBeDefined();
      const canopy=district.getObjectByName(theme==='modern'?'terrace_canopy':theme==='cyberpunk'?'neon_entry_canopy':'porch_roof')!;
      district.updateMatrixWorld(true);
      const canopyBox=new THREE.Box3().setFromObject(canopy),windowBox=new THREE.Box3().setFromObject(district.getObjectByName('window_frame')!);
      expect(canopyBox.min.y).toBeGreaterThanOrEqual(windowBox.max.y);
      for(const name of ['bed','bookshelf','dining_table','kitchen']) expect(district.getObjectByName(name)).toBeDefined();
      const door=district.userData.demoDoors[0];
      expect(door.id).toBe(`${theme}-door`);
      expect(district.userData.demoInteractables[0].doorRef).toBe(door);
      expect(district.userData.demoColliders).toContain(door.collider);
      door.applyOpenT(1,1);
      expect(district.getObjectByName('entry_door')!.parent!.rotation.y).toBeCloseTo(1.42);
      const front=district.getObjectByName('front_wall')!;
      district.userData.updateInterior(new THREE.Vector3(-17,0,0),new THREE.Vector3(-17,10,20),1);
      expect(front.visible).toBe(false);
      district.userData.updateInterior(new THREE.Vector3(-17,0,15),new THREE.Vector3(-17,10,25),1);
      expect(front.visible).toBe(true);
    });
  }
});
