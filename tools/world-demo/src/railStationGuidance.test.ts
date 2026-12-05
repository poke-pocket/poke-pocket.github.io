import * as THREE from 'three';
import {describe,expect,it} from 'vitest';
import {buildRailStation} from './railStation';
import {resolveTownWallCollisions,type TownInteractPoint} from '../../../src/world3d/townTypes';
import p from './railStation/plan.json';

const guidance='旅客导向铺装';
type XZ=[number,number];
function guideSamples(root:THREE.Group){
  const owner=root.getObjectByName(guidance);
  expect(owner).toBeDefined();
  const positions:THREE.Vector3[]=[];
  const matrix=new THREE.Matrix4();
  owner!.traverse(o=>{
    if(!(o instanceof THREE.InstancedMesh))return;
    for(let i=0;i<o.count;i++) {
      o.getMatrixAt(i,matrix);
      positions.push(new THREE.Vector3().setFromMatrixPosition(matrix));
    }
  });
  return positions;
}
describe('Tideport public passenger guidance path',()=>{
  it('leads through the public entrance, across screening and the step-free route to both boarding zones',()=>{
    const root=buildRailStation(), dots=guideSamples(root);
    const at=(x:number,z:number)=>dots.some(v=>Math.hypot(v.x-x,v.z-z)<.9);
    for(const z of [22,24,28,30,32]){
      expect(at(-4,z)).toBe(true);
      expect(at(-28,z)).toBe(false);
      expect(at(20,z)).toBe(false);
    }
    for(const [x,z] of [[-18.65,11.51],[-7.5,7.5],[-17.95,2.15],[-4,0],[28.4,-11.15],[15,-11.15],[0,-18],[20,12],...p.carDoors.map(x=>[x,-20.75])])expect(at(x,z),[x,z].join(',')).toBe(true);
    const ramp=dots.filter(v=>v.x>p.ramp[0]+1 && v.x<p.ramp[2]-1 && Math.abs(v.z+11.15)<.7);
    expect(ramp.length).toBeGreaterThan(20);
    for(const pt of ramp)expect(Math.abs(pt.y-(p.ramp[2]-pt.x)/(p.ramp[2]-p.ramp[0])*p.platformY)).toBeLessThan(.06);
  });
  it('keeps the front of each hall and platform bench accessible from the transverse aisle',()=>{
    const root=buildRailStation();
    for(const [seats,y] of [[p.waitingBenches,0],[p.platformBenches,p.platformY]] as const){
      for(const [x,z] of seats){
        for(const offset of [-1.4,1.4]){
          const pos={x:x+offset,z:z-1.55}, before={...pos};
          resolveTownWallCollisions(pos,.88,root.userData.demoColliders,y);
          expect(pos).toEqual(before);
        }
      }
    }
  });
  it('follows the physical paving to the ticket counter, seat, boarding zones and public exit',()=>{
    const root=buildRailStation(), surfaces=root.userData.groundSurfaces, colliders=root.userData.demoColliders;
    const down=new THREE.Raycaster(undefined,new THREE.Vector3(0,-1,0)), at=new THREE.Vector3(-4,0,32);
    const walk=(points:XZ[])=>{for(const [tx,tz] of points){
      const sx=at.x,sz=at.z,n=Math.ceil(Math.hypot(tx-sx,tz-sz)/.18);
      for(let i=1;i<=n;i++){
        root.userData.updateInterior(at,at,.04);
        const x=sx+(tx-sx)*i/n,z=sz+(tz-sz)*i/n,body={x,z};
        resolveTownWallCollisions(body,.88,colliders,at.y);
        expect(Math.hypot(body.x-x,body.z-z),'passage '+[x,z]).toBeLessThan(.001);
        down.ray.origin.set(x,at.y+.8,z);
        const support=down.intersectObjects(surfaces).find(h=>h.face && h.face.normal.y>.15);
        expect(support).toBeDefined();expect(Math.abs(support!.point.y-at.y)).toBeLessThan(.1);
        at.set(x,support!.point.y,z);
      }
    }};
    walk([[-4,11.51],[-18.65,11.51]]);
    const terminal=(root.userData.demoInteractables as TownInteractPoint[]).find(i=>i.id==='rail-issue-ticket')!;
    expect(Math.hypot(at.x-terminal.x,at.z-terminal.z)).toBeLessThan(terminal.radius);
    terminal.objectActions![0].run();
    walk([[-7.5,11.51],[-7.5,2.15],[-17.95,2.15],[-4,2.15],[-4,-5.25],[28.4,-5.25],[28.4,-11.15],[0,-11.15],[0,-19.3],[-8.5,-19.3],[-8.5,-20.75],[-8.5,-19.3],[8.5,-19.3],[8.5,-20.75]]);
    expect(root.userData.checkPreviewJump(8.5,p.platformY,-26.2)).toBeUndefined();
    walk([[8.5,-19.3],[0,-19.3],[0,-11.15],[28.4,-11.15],[28.4,-5.25],[20,-5.25],[20,20.5]]);
    expect(root.userData.checkPreviewJump(8.5,p.platformY,-26.2)).toContain('领票');
  });
});
