import { beforeEach, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { buildRailStation, railStationScene } from './railStation';
import {sceneCredentials} from './sceneCredentials';
import { createDemoPlans } from './demoFloorPlans';
import { createDemoNavigator, planDemoRoute } from './demoNavigation';
import { updateProximityAutoDoors3D } from '../../../src/utils/architecturalBuildings3D';
import { canUseBuildingDoor, makeObbCollider, resolveTownWallCollisions, type ProximityAutoDoor3D, type TownInteractPoint } from '../../../src/world3d/townTypes';

let root: THREE.Group;
let plans: ReturnType<typeof createDemoPlans>;
const ray = new THREE.Raycaster(), down = new THREE.Vector3(0,-1,0);
type XZ = [number,number];

function height(x: number, z: number, previous: number) {
  ray.set(new THREE.Vector3(x,previous+1.05,z),down);ray.far=60;
  return ray.intersectObjects(root.userData.groundSurfaces,true)
    .find(hit=>hit.face && hit.face.normal.y>=.15 && hit.point.y<=previous+1)?.point.y;
}
function assertClear(x:number,y:number,z:number) {
  const pos={x,z};
  resolveTownWallCollisions(pos,.88,root.userData.demoColliders,y);
  if(Math.hypot(pos.x-x,pos.z-z)>.0001) throw Error('Blocked at '+[x,y,z]+' → '+[pos.x,pos.z]);
}
function walk(route:XZ[],startY:number) {
  let y=startY;
  for(let i=1;i<route.length;i++){
    const [a,b]=route[i-1],[c,d]=route[i];
    const n=Math.ceil(Math.hypot(c-a,d-b)/.18);
    for(let j=1;j<=n;j++){
      const x=a+(c-a)*j/n,z=b+(d-b)*j/n;
      const at=new THREE.Vector3(a+(c-a)*(j-1)/n,y,b+(d-b)*(j-1)/n);
      root.userData.updateInterior(at,at,.04);
      assertClear(x,y,z);
      const top=height(x,z,y);
      if(top===undefined || Math.abs(top-y)>.21) throw Error('Discontinuous ground at '+[x,y,z]+' → '+top);
      y=top;
    }
  }
  return y;
}
function command(model:THREE.Group,id:string){
  const points=model.userData.demoInteractables as TownInteractPoint[];
  return points.find(point=>point.id===id)!.objectActions![0].run();
}
function openCoachAt(x:number,z:number){
  command(root,'rail-boarding-'+(x<0?1:2)+'-'+(z>-23.25?'platform':'inside'));
  const at=new THREE.Vector3(x,1.8,z);
  for(let frame=0;frame<16;frame++)root.userData.updateInterior(at,at,.04);
}
beforeEach(()=>{
  root=buildRailStation();
  plans=createDemoPlans(root,railStationScene.name);
});
describe('Tideport railway station',()=>{
  it('puts the spawn and every advertised location on real, clear support',()=>{
    for(const [x,y,z] of [railStationScene.origin,...railStationScene.points.map(([,x,y,z])=>[x,y,z])]){
      expect(height(x,z,y)).toBeCloseTo(y,5);assertClear(x,y,z);
    }
  });
  it.each([-8.5,8.5])('walks from ticketing to the platform and coach entrance at %s',door=>{
    command(root,'rail-issue-ticket');
    const from:XZ[]=[[-4,29],[-4,16],[-18.5,16],[-18.5,11.5],[-7.5,11.5],[-7.5,4],[-4,4],[-4,-17.8]];
    expect(walk([...from,[door,-18.9]],0)).toBeCloseTo(1.8);
    openCoachAt(door,-18.9);
    expect(walk([[door,-18.9],[door,-26.2]],1.8)).toBeCloseTo(1.8);
  });
  it('walks the full ramp in both directions and returns through the east exit',()=>{
    const route:XZ[]=[[8.5,-26.2],[8.5,-18.5],[.15,-18.5],[.15,-10.5],[28.4,-10.5],[28.4,-5],[20,-5],[20,29]];
    openCoachAt(8.5,-26.2);
    expect(walk(route,1.8)).toBeCloseTo(0);
    expect(()=>walk([...route].reverse(),0)).toThrow('Blocked');
    // Jumping in a small-scale preview must not clear the barrier separating the east exit from screening.
    for(const [x,z] of [[13,3],[5,7.5],[20,-2.3],[36,-3],[37,-22.92]]) {
      expect(()=>assertClear(x,7,z)).toThrow('Blocked');
    }
    // Outbound passengers reach the same ramp from the screened hall without using stairs.
    const boarding:XZ[]=[[-4,29],[-4,14],[-7.5,14],[-7.5,3],[-4,3],[-4,-5.1],
      [28.4,-5.1],[28.4,-10.5],[0,-10.5],[0,-18.5],[8.5,-18.5]];
    command(root,'rail-issue-ticket');
    expect(walk(boarding,0)).toBeCloseTo(1.8);
    openCoachAt(8.5,-18.5);
    expect(walk([[8.5,-18.5],[8.5,-26.2]],1.8)).toBeCloseTo(1.8);
    openCoachAt(8.5,-26.2);
    expect(walk(route,1.8)).toBeCloseTo(0);
  });
  it('issues a ticket on request, validates one actual entrance and clears it only on exiting',()=>{
    const gate:XZ[]=[[-4,1.15],[-4,-5.1]],platform=[-8.5,1.8,-19.5] as const;
    expect(command(root,'rail-check-ticket')).toContain('未找到车票');
    expect(()=>walk(gate,0)).toThrow('Blocked');
    const denied=planDemoRoute(new THREE.Vector3(...railStationScene.origin),{x:platform[0],y:platform[1],z:platform[2],
      label:'站台',model:root,area:plans.areas[0],surfaces:plans.surfaces,outdoor:false});
    let answer=denied.next();while(!answer.done)answer=denied.next();expect(answer.value).toBeNull();
    expect(root.userData.checkPreviewJump(...platform)).toContain('领票');
    expect(command(root,'rail-issue-ticket')).toContain('已领取');
    expect(command(root,'rail-issue-ticket')).toContain('已持有');
    expect(command(root,'rail-check-ticket')).toContain('有效');
    expect(root.userData.checkPreviewJump(...platform)).toContain('检票');
    expect(walk(gate,0)).toBeCloseTo(0);
    expect(root.userData.checkPreviewJump(...platform)).toBeUndefined();
    expect(root.userData.checkPreviewJump(0,0,29)).toContain('东厅');
    expect(root.userData.checkPreviewJump(-24,0,11.5)).toContain('职工');
    expect(command(root,'rail-check-ticket')).toContain('已检票');
    expect(root.userData.previewFallbackPoint()).toEqual(platform);
    expect(walk([[-4,-5.1],[20,-5.1],[20,10]],0)).toBeCloseTo(0);
    expect(root.userData.checkPreviewJump(...platform)).toContain('领票');
    expect(command(root,'rail-issue-ticket')).toContain('已领取');
  });
  it('uses the simulated C01 ticket at the real gate and reflects purchases, crossing and revocation',()=>{
    const credentials=sceneCredentials(root);
    const ticket=credentials.controls.find(control=>control.label==='C01 单程票')!;
    const card=credentials.controls.find(control=>control.label==='铁路职工证')!;
    const gate=()=>root.userData.storefrontDoors.some((d:ProximityAutoDoor3D)=>d.id==='rail-ticket-gate');
    ticket.write('issued');expect(gate()).toBe(true);
    expect(card.read()).toBe('');
    const near=new THREE.Vector3(-4,0,-1);
    root.userData.updateInterior(near,near,.24);
    ticket.write('outside');expect(gate()).toBe(false);
    near.z=-2.6;root.userData.updateInterior(near,near,.24);
    expect(ticket.read()).toBe('outside');
    command(root,'rail-issue-ticket');expect(ticket.read()).toBe('issued');
    const route:XZ[]=[[-4,29],[-4,16.3],[-7.5,12],[-7.5,5],[-4,1],[-4,-5.1]];
    walk(route,0);
    expect(ticket.read()).toBe('admitted');expect(gate()).toBe(false);
    walk([[-4,-5.1],[20,-5.1],[20,10]],0);
    expect(ticket.read()).toBe('outside');
    expect(card.read()).toBe('');
  });
  it('locks the public approaches at the forecourt and platform, including the stair flanks',()=>{
    const doors=root.userData.demoDoors as ProximityAutoDoor3D[];
    const points=root.userData.demoInteractables as TownInteractPoint[];
    const staffDoors=doors.filter(door=>door.mode==='staff');
    expect(staffDoors).toHaveLength(2);
    for(const door of staffDoors){
      expect(canUseBuildingDoor(door)).toBe(false);
      updateProximityAutoDoors3D([door],[{x:door.worldX,y:door.worldY,z:door.worldZ+.3}],1);
      expect(door.collider?.disabled).toBe(false);
      expect(points.some(p=>p.doorRef===door&&p.markerObject&&p.pickObjects?.length)).toBe(true);
      expect(()=>assertClear(door.worldX,door.worldY,door.worldZ)).toThrow('Blocked');
    }
    for(const [x,y,z] of [[-25,0,-5],[-31,0,-5],[-25,1.8,-14.45],[-31,1.8,-14.45]]){
      expect(()=>assertClear(x,y,z)).toThrow('Blocked');
    }
    // Even at the smallest preview scale, jumping over a handrail cannot bypass the lock.
    for(const [x,z] of [[-28,19.8],[-25.2,-5],[-25.2,-12],[-28,-14.7],[-21.1,11.5]]){
      expect(()=>assertClear(x,7,z)).toThrow('Blocked');
    }
    const card=sceneCredentials(root).controls.find(c=>c.label==='铁路职工证')!;
    card.write('held');
    expect(staffDoors.every(canUseBuildingDoor)).toBe(true);
    expect(staffDoors.every(door=>!door.isOpen&&!door.collider!.disabled)).toBe(true);
    const fog=root.getObjectByName('门禁迷雾')!;
    expect(fog.visible).toBe(false);
    const search=planDemoRoute(new THREE.Vector3(-28,0,29),{model:root,area:plans.areas[0],surfaces:plans.surfaces,
      x:-28,y:0,z:11.5,label:'职工区',outdoor:false});
    let result=search.next();while(!result.done)result=search.next();
    expect(result.value?.at(-1)).toMatchObject({x:-28,z:11.5});
    expect(root.userData.checkPreviewJump(-28,.9,-10)).toBeUndefined();
    // Opening the two staff-controlled doors preserves a continuous staff-only service route.
    const actors=doors.map(d=>({x:d.worldX,y:d.worldY,z:d.worldZ}));
    try {
      for(const d of doors)d.isOpen=true;
      updateProximityAutoDoors3D(doors,actors,1);
      const route:XZ[]=[[-28,29],[-28,11.5],[-24,11.5],[-28,11.5],[-28,-19]];
      expect(walk(route,0)).toBeCloseTo(1.8);
      expect(walk([...route].reverse(),1.8)).toBeCloseTo(0);
    } finally {
      card.write('');
      updateProximityAutoDoors3D(doors,actors,1);
      expect(staffDoors.every(d=>!canUseBuildingDoor(d)&&!d.collider?.disabled)).toBe(true);
      expect(root.userData.checkPreviewJump(-28,0,11.5)).toMatch(/专用/);
      expect(fog.visible).toBe(true);
    }
  });
  it('keeps public jumps and point-to-point navigation outside the office and private stair',()=>{
    expect(railStationScene.points.map(p=>p[0])).not.toContain('票务后台');
    for(const [x,y,z] of [[-24,0,11.5],[-28,0,-5],[-28,1.8,-14.6]]){
      const target={x,y,z,label:'职工区',model:root,area:plans.areas[0],surfaces:plans.surfaces,outdoor:false};
      for(const start of [new THREE.Vector3(...railStationScene.origin),new THREE.Vector3(-28,1.8,-19)]){
        expect(planDemoRoute(start,target).next()).toEqual({value:null,done:true});
      }
    }
  });
  it('stops the player at the counter, screening partition, seat, platform edge and carriage window',()=>{
    for(const [x,y,z] of [[-21,0,12],[5,0,7.5],[7.25,0,0],[0,1.8,-22.92],[16,1.8,-23.25]]){
      const pos={x,z};resolveTownWallCollisions(pos,.88,root.userData.demoColliders,y);
      expect(Math.hypot(pos.x-x,pos.z-z)).toBeGreaterThan(.3);
    }
  });
  it('opens a cutaway when the camera boom is clipped just inside the carriage wall',()=>{
    // At a solid window the boom may never get outside until the wall stops clipping it.
    const wall=root.userData.demoColliders.find((b:{cx:number;cz:number})=>b.cz===-23.25&&b.cx<-10);
    expect(wall).toBeDefined();
    root.userData.updateInterior(new THREE.Vector3(-18,1.8,-26.1),new THREE.Vector3(-18,4.3,-23.65),1);
    expect(root.userData.getCameraColliders()).not.toContain(wall);
    expect(root.userData.demoColliders).toContain(wall);
    root.userData.updateInterior(new THREE.Vector3(-4,0,29),new THREE.Vector3(-4,11,40),1);
    expect(root.userData.getCameraColliders()).toContain(wall);
  });
  it('routes an east-hall passenger back through public screening and an arrival out through the east gate',()=>{
    function plan(start:THREE.Vector3,goal:THREE.Vector3){
      root.userData.updateInterior(start,start,.15);
      const search=planDemoRoute(start,{x:goal.x,y:goal.y,z:goal.z,label:'客流测试',model:root,
        area:plans.areas[0],surfaces:plans.surfaces,outdoor:false});
      let result=search.next();
      while(!result.done)result=search.next();
      expect(result.value).not.toBeNull();
      return [start,...result.value!];
    }
    command(root,'rail-issue-ticket');
    const outward=plan(new THREE.Vector3(20,0,10),new THREE.Vector3(-8.5,1.8,-19.5));
    const crosses=(path:{x:number;z:number}[],at:number,lo:number,hi:number)=>path.some((b,i)=>{
      if(!i)return false;
      const a=path[i-1];
      if((a.z-at)*(b.z-at)>0||b.z===a.z)return false;
      const x=a.x+(b.x-a.x)*(at-a.z)/(b.z-a.z);
      return x>lo&&x<hi;
    });
    expect(crosses(outward,7.5,-10,2)).toBe(true);
    expect(crosses(outward,-3,17,23)).toBe(false);
    const returning=plan(new THREE.Vector3(28.4,0,-5),new THREE.Vector3(20,0,25));
    expect(crosses(returning,-3,17,23)).toBe(true);
    expect(crosses(returning,20,17,23)).toBe(true);
  });
  it.each([.4,2])('fits the player through the public train route at scale %s',scale=>{
    const model=buildRailStation();
    model.scale.setScalar(scale);model.updateMatrixWorld(true);
    const mapped=createDemoPlans(model,railStationScene.name);
    command(model,'rail-issue-ticket');
    // Close the public stair for this check: the train and platform must still be accessible
    // by the screened lower apron and ramp, including when the demo makes the building smaller.
    model.userData.demoColliders.push(makeObbCollider(-4.4,-10.5,2.6,.12,0,6,'test',0,6));
    for(const [label,x,y,z] of railStationScene.points){
      const start=new THREE.Vector3(...railStationScene.origin);
      const at=start.clone().multiplyScalar(scale);
      model.userData.updateInterior(at,at,.1);
      const route=planDemoRoute(start,{label,x,y,z,model,area:mapped.areas[0],surfaces:mapped.surfaces,outdoor:false});
      let result=route.next();while(!result.done)result=route.next();
      expect.soft(result.value,label).not.toBeNull();
    }
  });
  it('arrives at every map point using the game navigator and physical ground',()=>{
    const hero=new THREE.Vector3(...railStationScene.origin);
    const notices:string[]=[];
    const nav=createDemoNavigator(msg=>notices.push(msg),{
      call:()=>{throw Error('Unexpected lift');},depart:()=>{throw Error('Unexpected lift');},
    });
    for(const [label,x,y,z] of railStationScene.points){
      root.userData.updateInterior(hero,hero,.04);
      nav.start({label,x,y,z,model:root,area:plans.areas[0],surfaces:plans.surfaces,outdoor:false},hero);
      for(let frame=0;frame<1600;frame++){
        root.userData.updateInterior(hero,hero,.04);
        const motion=nav.step(root,hero,.04,false);
        if(!motion){
          if(notices[notices.length-1] !== '正在寻路至'+label)break;
          continue;
        }
        const next=hero.clone().add(motion),pos={x:next.x,z:next.z};
        resolveTownWallCollisions(pos,.88,root.userData.demoColliders,hero.y);
        const top=height(pos.x,pos.z,hero.y);
        if(top===undefined||Math.abs(top-hero.y)>.21)throw Error('Lost ground approaching '+label);
        hero.set(pos.x,top,pos.z);
      }
      expect(notices[notices.length-1]).toBe('已抵达'+label);
      expect(hero.distanceTo(new THREE.Vector3(x,y,z))).toBeLessThan(.06);
      if(label==='售票问询') command(root,'rail-issue-ticket');
    }
  });
});
