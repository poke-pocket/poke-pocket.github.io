import * as THREE from 'three';
import {describe,expect,it,vi} from 'vitest';
import {updateProximityAutoDoors3D} from '../../../src/utils/architecturalBuildings3D';
import type {ProximityAutoDoor3D,TownInteractPoint} from '../../../src/world3d/townTypes';
import {sceneCredentials} from './sceneCredentials';
import {canUseBuildingDoor,resolveTownWallCollisions} from '../../../src/world3d/townTypes';
import {buildMetroStation,metroStationScene} from './metroStation';
import {createDemoPlans} from './demoFloorPlans';
import {planDemoRoute} from './demoNavigation';
import plan from './metro/layout.json';
import type {PlazaLift} from './plaza/lift';
import {boardingDoors} from './metro/boarding';
import {firstPickSurface,ownsSurface} from './objectPicking';
import {interactionBlocked} from './interactionVisibility';
import {seatLanding,type DemoSeat} from './demoSeats';

const downward=new THREE.Vector3(0,-1,0);
function station(scale=1) {
  const model=buildMetroStation(),ray=new THREE.Raycaster(),eye=new THREE.Vector3(12,10,17);
  model.scale.setScalar(scale);model.updateMatrixWorld(true);
  const feet=new THREE.Vector3(...metroStationScene.origin);
  const tick=(dt=1/30)=>model.userData.updateInterior(feet.clone().multiplyScalar(scale),eye,dt);
  function support(x:number,z:number,hint:number) {
    ray.set(new THREE.Vector3(x*scale,hint*scale+1.05,z*scale),downward);
    const hit=ray.intersectObjects(model.userData.groundSurfaces,false)
      .find(h=>h.face!.normal.y>.15&&h.point.y<=hint*scale+1);
    return hit?hit.point.y/scale:-Infinity;
  }
  function advance(x:number,z:number) {
    const p={x,z};
    let radius=.88/scale;
    if(scale<1)for(const lift of model.userData.demoLifts as PlazaLift[])radius=lift.passageRadius(x,z,radius);
    resolveTownWallCollisions(p,radius,model.userData.demoColliders,feet.y+.02/scale);
    const y=support(p.x,p.z,feet.y);
    expect(Number.isFinite(y)).toBe(true);
    expect(Math.abs(y-feet.y)).toBeLessThan(.501);
    feet.set(p.x,y,p.z);tick();
  }
  function walk(x:number,z:number) {
    for(let i=0;i<520;i++) {
      const dx=x-feet.x,dz=z-feet.z,length=Math.hypot(dx,dz);
      if(length<.005)return;
      const f=Math.min(1,.22/length);advance(feet.x+dx*f,feet.z+dz*f);
    }
    throw Error('Blocked en route to '+[x,z]+' from '+feet.toArray());
  }
  function warp(x:number,y:number,z:number) {feet.set(x,y,z);tick();}
  const plans=createDemoPlans(model,'汐桥站'),area=plans.areas[0];
  function route(x:number,y:number,z:number) {
    const iterator=planDemoRoute(feet,{x,y,z,model,area,surfaces:plans.surfaces,label:'终点',outdoor:false});
    let next=iterator.next();while(!next.done)next=iterator.next();
    return next.value;
  }
  function use(id:string,action:string) {
    const points=model.userData.demoInteractables as TownInteractPoint[];
    const device=points.find(p=>p.id==='metro-'+id);
    expect(device?.markerObject).toBeTruthy();
    expect(device?.pickObjects?.length).toBeGreaterThan(0);
    const result=device?.objectActions?.find(a=>a.id===action)?.run();
    expect(result).toBeTypeOf('string');
    tick();
    return result;
  }
  tick();
  return {model,feet,use,walk,warp,tick,advance,support,area,route};
}

describe('汐桥站',()=>{
  it('grounds the spawn and all jump points outside obstacles and fare-restricted spaces',()=>{
    const s=station();
    expect(s.area.floors.map(f=>f.label)).toEqual(['B2','B1','1F']);
    expect(s.area.floors.map(f=>f.y)).toEqual([-12,-6,0]);
    const underground=s.model.userData.demoLifts[1] as PlazaLift;
    expect(s.route(underground.x,plan.streetY,underground.z)?.at(-1)).toMatchObject({x:underground.x,y:0,z:underground.z});
    for(const [,x,y,z] of [['出生点',...metroStationScene.origin] as const,...metroStationScene.points]) {
      expect(s.support(x,z,y)).toBeCloseTo(y,5);
      const p={x,z};
      resolveTownWallCollisions(p,.88,s.model.userData.demoColliders,y);
      expect(p).toEqual({x,z});
    }
  });

  it.each([[-12,-12,1],[12,12,1],[-12,12,.4],[12,-12,2]])(
    'walks from street Z%s to platform Z%s and back at scale %s', (entry,dest,scale)=>{
      const s=station(scale);
      s.warp(-29.5,0,entry);s.walk(-7.45,entry);expect(s.feet.y).toBeCloseTo(-6);
      s.walk(-7.45,3.4);s.walk(-21,3.4);s.use('ticket','buy');
      s.walk(-9,3.4);s.walk(-8,0);s.walk(.1,0);
      const landingZ=plan.directions.find(d=>Math.sign(d.z)===Math.sign(dest))!.z;
      s.walk(.1,landingZ);s.walk(23.5,landingZ);
      expect(s.feet.y).toBeCloseTo(-12);
      s.walk(23.5,dest);s.walk(24.5,dest);s.walk(23.5,dest);
      s.walk(23.5,landingZ);s.walk(.1,landingZ);expect(s.feet.y).toBeCloseTo(-6);
      s.walk(.1,0);s.walk(-7.45,0);s.walk(-7.45,-entry);s.walk(-29.5,-entry);
      expect(s.feet.y).toBeCloseTo(0);
    });

  it.each([1,.4])('reaches both platforms step-free and returns through the exit gate at scale %s',scale=>{
    const s=station(scale),[street,north,south]=s.model.userData.demoLifts as PlazaLift[];
    function approach(x:number,z:number) {
      const result=s.route(x,s.feet.y,z);
      expect(result).not.toBeNull();
      for(const p of result!) {
        expect(p.trip).toBeUndefined();
        expect(p.y).toBeCloseTo(s.feet.y,2);
        s.walk(p.x,p.z);
      }
    }
    function ride(lift:PlazaLift,from:number,to:number) {
      approach(lift.x,lift.hallZ);
      lift.call(from);
      for(let tick=0;tick<200&&!lift.available(from);tick++)s.tick(.04);
      expect(lift.available(from)).toBe(true);
      s.walk(lift.x,lift.z);
      const route=s.route(lift.x,lift.stops[to].y,lift.hallZ);
      expect(route?.some(p=>p.trip?.spec===lift&&p.trip.to===to)).toBe(true);
      expect(s.support(lift.x,lift.z,s.feet.y)).toBeCloseTo(lift.stops[from].y);
      lift.depart(from,to);
      for(let tick=0;tick<200&&!lift.available(to);tick++) {
        s.tick(.04);
        s.feet.y=lift.getHeight();
      }
      expect(lift.available(to)).toBe(true);
      expect(s.support(lift.x,lift.z,s.feet.y)).toBeCloseTo(lift.stops[to].y);
      s.walk(lift.x,lift.hallZ);
    }
    ride(street,1,0);
    expect(s.route(north.x,north.bottomY,north.hallZ)).toBeNull();
    approach(-21,plan.machineApproach);s.use('ticket','buy');
    ride(north,1,0);
    ride(north,0,1);
    ride(south,1,0);
    ride(south,0,1);
    ride(street,0,1);
    expect(s.feet.y).toBeCloseTo(0);
    expect(s.route(south.x,south.bottomY,south.hallZ)).toBeNull();
  },20000);

  it('waits for deliberate simulated payment and a reader tap before debiting stored value',()=>{
    const s=station();
    const x=plan.gateX;
    function push(dir:number,frames=65) {for(let i=0;i<frames;i++)s.advance(s.feet.x+dir*.18,s.feet.z);}
    s.warp(x-4,-6,0);push(1);expect(s.feet.x).toBeLessThan(x);
    s.warp(-14,-6,2.5);for(let i=0;i<5;i++)s.tick(1);
    expect(s.use('card','balance')).toContain('余额 0 元');
    s.use('card','top-up');
    expect(s.route(.15,-6,0)).toBeNull();
    for(const [i,z] of [-5.6,0,5.6].entries()) {
      s.walk(-8,2.5);s.walk(-8,z);
      s.use('reader-'+i+'-in','tap');
      s.walk(.15,z);s.walk(-8,z);
    }
    push(1);expect(s.feet.x).toBeLessThan(x);
    expect(s.use('card','balance')).toContain('余额 0 元');
    expect(s.model.userData.checkPreviewJump(1.5,-6,0)).toMatch(/进站/);
    s.warp(.5,-6,5.6);expect(s.route(-7,-6,5.6)).toBeNull();
  });

  it('accepts clicks on the user controls of the ticket machines and ignores the cabinet',()=>{
    const s=station(),y=plan.hallY;
    s.warp(-21,y,3.5);
    const devices=s.model.userData.demoInteractables as TownInteractPoint[];
    for(const {kind,x,z} of plan.machines){
      const device=devices.find(p=>p.id==='metro-'+kind)!;
      const screen=device.markerObject!.getWorldPosition(new THREE.Vector3());
      const hitsControl=(from:THREE.Vector3,to:THREE.Vector3)=>{
        const hit=firstPickSurface(new THREE.Raycaster(from,to.clone().sub(from).normalize()),[s.model]);
        expect(hit).toBeDefined();
        return ownsSurface(device.pickObjects!,hit!.object);
      };
      expect(hitsControl(new THREE.Vector3(x,y+1.2,z+5),screen)).toBe(true);
      expect(hitsControl(new THREE.Vector3(x,y+1.2,z-4),screen)).toBe(false);
      expect(hitsControl(new THREE.Vector3(x+3,y+2,z),new THREE.Vector3(x,y+2,z))).toBe(false);
      expect(hitsControl(new THREE.Vector3(x,y+2,z+5),new THREE.Vector3(x,y+2.9,z+.91))).toBe(false);
    }
  });

  it('mounts a readable card target on the approach side of each gate and gives exit-specific feedback',()=>{
    const s=station(),y=plan.hallY,devices=s.model.userData.demoInteractables as TownInteractPoint[];
    s.warp(-8,y,0);
    const readers=devices.filter(p=>p.id.startsWith('metro-reader-'));
    expect(readers).toHaveLength(6);
    for(const [i,lo] of plan.gatePostsZ.slice(0,-1).entries())for(const side of [-1,1]){
      const laneZ=(lo+plan.gatePostsZ[i+1])/2,postZ=side<0?plan.gatePostsZ[i+1]:lo;
      const r=readers.find(p=>p.id===`metro-reader-${i}-${side<0?'in':'out'}`)!;
      const eye=new THREE.Vector3(plan.gateX+side*3.4,y+1.2,laneZ);
      const target=r.markerObject!.getWorldPosition(new THREE.Vector3());
      const normal=r.markerObject!.getWorldDirection(new THREE.Vector3());
      expect(target.z).toBeCloseTo(postZ);
      expect(normal.y).toBeGreaterThan(.4);
      expect(normal.x*side).toBeGreaterThan(.45);
      expect(interactionBlocked(eye,target,s.model.userData.demoColliders)).toBe(false);
      const hit=firstPickSurface(new THREE.Raycaster(eye,target.clone().sub(eye).normalize()),[s.model]);
      expect(hit&&ownsSurface(r.pickObjects!,hit.object),r.id).toBe(true);
    }
    expect(s.use('reader-1-out','exit')).toMatch(/没有.*进站记录/);
    s.use('ticket','buy');s.walk(1,0);
    expect(s.use('reader-1-out','exit')).toMatch(/行程有效/);
  });

  it('restores tickets and the actual gate entry record independently of the preview position',()=>{
    const records=new Map<string,string>();
    vi.stubGlobal('localStorage',{getItem:(k:string)=>records.get(k)??null,setItem:(k:string,v:string)=>records.set(k,v)});
    try{
      let s=station();
      s.warp(-21,-6,plan.machineApproach);s.tick(20);
      expect(s.use('ticket','balance')).toContain('0 张');
      s.use('ticket','buy');
      expect(s.use('ticket','buy')).toMatch(/已有/);
      s=station();expect(s.use('ticket','balance')).toContain('1 张');
      expect(s.model.userData.checkPreviewJump(-16,-12,-10)).toMatch(/进站/);
      s.warp(-8,-6,0);s.walk(1.5,0);
      s=station();
      expect(s.model.userData.checkPreviewJump(-16,-12,-10)).toBeUndefined();
      expect(s.model.userData.checkPreviewJump(-14,0,6)).toMatch(/出站/);
      expect(s.use('ticket','balance')).toContain('0 张');
      s.warp(1.5,-6,0);s.walk(-8,0);
      expect(s.model.userData.checkPreviewJump(-16,-12,-10)).toMatch(/进站/);
    }finally{vi.unstubAllGlobals();}
  });

  it.each([1,.4])('boards at each matched pair and crosses the coach gangway at scale %s',scale=>{
    const s=station(scale),aisle=3.72,accessZ=9.5;
    s.warp(-21,-6,plan.machineApproach);s.use('ticket','buy');
    s.warp(-8,-6,0);s.walk(1.5,0);
    expect(s.model.userData.checkPreviewJump(0,-12,aisle)).toBeUndefined();
    for(const x of boardingDoors) {
      s.warp(x,-12,accessZ);
      expect(s.route(x,-12,aisle)?.at(-1)).toMatchObject({x,z:aisle});
      s.walk(x,aisle);s.walk(x,accessZ);
    }
    s.walk(boardingDoors.at(-1)!,aisle);
    s.walk(boardingDoors[0],aisle);s.walk(boardingDoors[0],accessZ);
    s.warp(0,-12,accessZ);
    for(let i=0;i<32;i++)s.advance(0,s.feet.z-.16);
    expect(s.feet.z).toBeGreaterThan(plan.screenZ);
    for(const x of boardingDoors){
      s.warp(x,-12,-accessZ);
      for(let i=0;i<36;i++)s.advance(x,s.feet.z+.16);
      expect(s.feet.z).toBeLessThan(-plan.screenZ);
    }
    for(const [x,z] of [[0,-plan.trackZ],[0,0],[31,plan.trackZ],[25.8,aisle]]){
      expect(s.route(x,-12,z)).toBeNull();
      expect(s.model.userData.checkPreviewJump(x,-12,z)).toMatch(/禁止/);
    }
  });

  it.each([.4,1,2])('boards, reaches every coach seat from the aisle and alights at scale %s',scale=>{
    const s=station(scale),train=plan.train,y=plan.platformY,aisleZ=train.z+train.seating.aisleOffsetZ;
    const seats=(s.model.userData.demoSeats as DemoSeat[]).filter(seat=>seat.id.startsWith('metro-coach-'));
    expect(seats).toHaveLength(8);
    for(const seat of seats)expect(s.model.userData.checkPreviewJump(seat.x,y,seat.approachZ)).toMatch(/进站/);
    const first=seats[0];
    s.warp(-8,plan.hallY,0);
    expect(s.route(first.approachX,y,first.approachZ)).toBeNull();
    s.use('ticket','buy');s.walk(1.5,0);
    const surface=(x:number,z:number,hint:number)=>s.support(x/scale,z/scale,hint/scale)*scale;
    const lo=train.centresX[0]+train.doors[0],hi=train.centresX[1]+train.doors[1];
    s.warp(lo,y,9.5);s.walk(lo,aisleZ);
    seats.sort((a,b)=>a.x-b.x);
    for(const [i,seat] of seats.entries()){
      expect(s.model.userData.checkPreviewJump(seat.x,y,seat.approachZ)).toBeUndefined();
      const route=s.route(seat.approachX,y,seat.approachZ);
      expect(route,seat.id).not.toBeNull();
      for(const p of route!)s.walk(p.x,p.z);
      expect(s.feet.x).toBeCloseTo(seat.approachX);
      expect(s.feet.z).toBeCloseTo(aisleZ);
      const landing=seatLanding(s.model,seat,surface);
      expect(landing?.y,seat.id).toBeCloseTo(y*scale);
      expect(landing!.z).toBeCloseTo(aisleZ*scale);
      const coachIndex=Math.floor(i/4);
      const coach=s.model.getObjectByName(`0${coachIndex+1} 号车厢`)!;
      const height=(x:number,z:number)=>{
        const ray=new THREE.Raycaster(new THREE.Vector3(x,y+4.2,z).multiplyScalar(scale),downward,0,4.4*scale);
        return ray.intersectObject(coach,true)[0]!.point.y/scale;
      };
      expect(height(seat.x,seat.z),seat.id).toBeCloseTo(seat.y);
      expect(height(seat.x,seat.z-.36),seat.id).toBeCloseTo(seat.y+1);
      const rowX=train.centresX[coachIndex]+train.seating.offsets[Math.floor(i/2)%2];
      expect(Math.abs(seat.x-rowX)).toBeCloseTo(train.seating.width/4);
      for(const dx of [-1.98,1.98])expect(height(rowX+dx,seat.z-.06)).toBeCloseTo(seat.y+2.63);
      expect(seat.facing).toBe(0);
      expect(interactionBlocked({x:s.feet.x,y:y+1.2,z:s.feet.z},
        {x:seat.x,y:seat.y+.19,z:seat.z+.24},s.model.userData.demoColliders),seat.id).toBe(false);
    }
    s.walk(hi,aisleZ);s.walk(hi,9.5);
    expect(s.feet.z).toBeCloseTo(9.5);
  });

  it.each([1,1.4])('walks from the turnstiles into each private restroom and back at scale %s',scale=>{
    const s=station(scale),y=plan.hallY;
    const doors=s.model.userData.demoDoors as ProximityAutoDoor3D[];
    const points=s.model.userData.demoInteractables as TownInteractPoint[];
    s.warp(-8,y,0);
    for(const r of plan.restrooms)expect(s.route(r.doorX,y,(r.frontZ+r.backZ)/2)).toBeNull();
    s.use('ticket','buy');s.walk(1.5,0);
    for(const r of plan.restrooms){
      const door=doors.find(d=>d.id==='metro-wc-'+r.id)!,insideZ=(r.frontZ+r.backZ)/2;
      expect(points.find(p=>p.doorRef===door)?.markerObject).toBeTruthy();
      expect(door.mode).toBe('manual');
      const at=(open:boolean)=>{
        door.isOpen=open;
        updateProximityAutoDoors3D([door],[s.feet],1);
        expect(!!door.collider?.disabled).toBe(open);
      };
      expect(s.route(r.doorX,y,insideZ)?.at(-1)).toMatchObject({x:r.doorX,z:insideZ});
      s.walk(r.doorX,0);
      for(let i=0;i<26;i++)s.advance(r.doorX,s.feet.z+Math.sign(r.frontZ)*.14);
      expect(Math.abs(s.feet.z)).toBeLessThan(Math.abs(r.frontZ)-.3);
      at(true);s.walk(r.doorX,insideZ);at(false);
      const basinX=r.minX+1.82;
      s.walk(basinX,insideZ);
      s.walk(r.maxX-3.25,insideZ);
      if(r.id==='accessible'){
        // A 1.5 m wheelchair turning circle on the clear floor beside the WC (2 world units per metre).
        const centre={x:r.maxX-4.1,z:insideZ},result={...centre};
        resolveTownWallCollisions(result,1.5,s.model.userData.demoColliders,y);
        expect(result).toEqual(centre);
      }
      expect(s.support(s.feet.x,s.feet.z,y)).toBeCloseTo(y);
      s.walk(r.doorX,insideZ);at(true);s.walk(r.doorX,0);at(false);
    }
    s.walk(1.5,0);s.walk(-8,0);
    expect(s.model.userData.checkPreviewJump(22,y,0)).toMatch(/进站/);
    expect(s.route(-26,y,-19)).toBeNull();
  });

  it('preserves a third-person view inside the closed restroom and restores privacy from the hall',()=>{
    const s=station(),room=plan.restrooms[0],y=plan.hallY;
    const actor=new THREE.Vector3(room.doorX,y,(room.frontZ+room.backZ)/2);
    const view=new THREE.Vector3(room.doorX,y+8,room.frontZ+12);
    const wc=s.model.getObjectByName(room.label)!;
    const door=(s.model.userData.demoDoors as ProximityAutoDoor3D[]).find(d=>d.id==='metro-wc-accessible')!;
    s.model.userData.updateInterior(actor,view,.04);
    expect(wc.getObjectByName('卫生间吊顶')?.visible).toBe(false);
    expect(wc.getObjectByName('入口门墙')?.visible).toBe(false);
    expect(s.model.userData.getCameraColliders()).not.toContain(door.collider);
    expect(s.model.userData.demoColliders).toContain(door.collider);
    s.model.userData.updateInterior(new THREE.Vector3(room.doorX,y,0),view,.04);
    expect(wc.getObjectByName('入口门墙')?.visible).toBe(true);
    expect(s.model.userData.getCameraColliders()).toContain(door.collider);
  });

  it.each([[-12,15.5],[12,-15.5]])('follows the signs from the Z%s street stair to the opposite platform and exits to the other street', (entry,platformZ)=>{
    const s=station(),p=plan.platformStair.endX,side=Math.sign(platformZ),aisle=side*plan.wayfinding.aisleZ;
    s.warp(plan.streetStair.startX-2.5,0,entry);s.walk(plan.streetStair.endX+1.85,entry);
    s.walk(-8.15,4);s.walk(-21,4);s.use('ticket','buy');
    s.walk(-8.15,4);s.walk(-8.15,0);s.walk(1,0);s.walk(1,platformZ);
    s.walk(p+2.85,platformZ);expect(s.feet.y).toBeCloseTo(-12);
    s.walk(p+2.85,aisle);s.walk(plan.wayfinding.platformMapX,aisle);
    s.walk(plan.wayfinding.platformMapX,side*16.3);
    s.walk(plan.wayfinding.platformMapX,aisle);s.walk(p+2.85,aisle);
    s.walk(p+2.85,platformZ);s.walk(1,platformZ);expect(s.feet.y).toBeCloseTo(-6);
    s.walk(1,0);s.walk(-8.15,0);s.walk(-8.15,-entry);s.walk(-29.5,-entry);
    expect(s.feet.y).toBeCloseTo(0);
  });

  it('leaves a walk-up space on the seating side of both street benches',()=>{
    const s=station(),y=plan.streetY,down=new THREE.Vector3(0,-1,0);
    const x=plan.benches.streetX;
    for(const z of [-plan.benches.streetZ,plan.benches.streetZ]){
      // Read the high back from the actual woodwork to test the approach on the open side.
      const height=(side:number)=>firstPickSurface(
        new THREE.Raycaster(new THREE.Vector3(x+.7,y+2,z+side*.54),down,0,3),[s.model])!.point.y;
      const north=height(-1),south=height(1);
      expect(Math.abs(north-south)).toBeGreaterThan(.7);
      const front=north>south?1:-1,standingZ=z+front*(.70+.88+.15);
      const clear={x,z:standingZ};
      resolveTownWallCollisions(clear,.88,s.model.userData.demoColliders,y+.02);
      expect(clear).toEqual({x,z:standingZ});
      s.warp(x-5,y,standingZ);
      s.walk(x,standingZ);s.walk(x+5,standingZ);
    }
  });

  it('places all sixteen seat anchors between armrests with a clear standing point on the open side',()=>{
    const s=station(),all=s.model.userData.demoSeats as DemoSeat[];
    expect(new Set(all.map(seat=>seat.id)).size).toBe(24);
    const seats=all.filter(seat=>!seat.id.startsWith('metro-coach-'));
    expect(seats).toHaveLength(16);
    expect(seats.filter(seat=>seat.y>0)).toHaveLength(4);
    expect(seats.filter(seat=>seat.y<0)).toHaveLength(12);
    for(const seat of seats){
      const floor=seat.y>0?plan.streetY:plan.platformY;
      const furniture=s.model.getObjectByName((seat.y>0?'1F · 站前街区':'B2 · 侧式站台')+' · paint')!;
      const height=(x:number,z:number)=>{
        const ray=new THREE.Raycaster(new THREE.Vector3(x,floor+2,z),downward,0,2);
        return ray.intersectObject(furniture)[0]?.point.y;
      };
      expect(height(seat.x,seat.z),seat.id).toBeCloseTo(seat.y);
      const forward=Math.cos(seat.facing);
      expect(Math.abs(forward)).toBeCloseTo(1);
      expect(height(seat.x,seat.z-forward*.54)).toBeCloseTo(floor+1.69);
      expect(height(seat.x,seat.z+forward*.54)).toBeCloseTo(seat.y);
      for(const dx of [-plan.benches.armOffset/2,plan.benches.armOffset/2])
        expect(height(seat.x+dx,seat.z)).toBeCloseTo(floor+1.18);
      expect((seat.approachZ-seat.z)*forward,seat.id).toBeGreaterThan(0);
      const eye={x:seat.approachX,y:floor+1.2,z:seat.approachZ};
      const marker={x:seat.x,y:seat.y+.19,z:seat.z+forward*.24};
      expect(interactionBlocked(eye,marker,s.model.userData.demoColliders),seat.id).toBe(false);
      const standInsideSeat={x:seat.x,z:seat.z};
      resolveTownWallCollisions(standInsideSeat,.88,s.model.userData.demoColliders,floor+.02);
      expect(standInsideSeat,seat.id).not.toEqual({x:seat.x,z:seat.z});
      const rearEye={x:seat.x,y:floor+1.2,z:seat.z-forward*2};
      expect(interactionBlocked(rearEye,marker,s.model.userData.demoColliders),seat.id).toBe(true);
    }
    for(const scale of [.4,1,2]){
      const scaled=scale===1?s:station(scale);
      const surface=(x:number,z:number,hint:number)=>scaled.support(x/scale,z/scale,hint/scale)*scale;
      for(const seat of scaled.model.userData.demoSeats as DemoSeat[]){
        const floor=seat.y>0?plan.streetY:plan.platformY;
        const standing=seatLanding(scaled.model,seat,surface);
        expect(standing,seat.id).toBeDefined();
        expect(standing!.y,seat.id).toBeCloseTo(floor*scale);
        expect(standing!.x,seat.id).toBeCloseTo(seat.approachX*scale);
        expect(standing!.z,seat.id).toBeCloseTo(seat.approachZ*scale);
      }
    }
  });

  it('keeps the standing space along both platform maps accessible from the waiting aisle',()=>{
    const s=station(),y=plan.platformY,x=plan.wayfinding.platformMapX;
    for(const side of [-1,1]){
      const readingZ=side*19.5,aisleZ=side*plan.wayfinding.aisleZ;
      s.warp(x,y,aisleZ);
      for(const offset of [-5.28,-2.64,0,2.64,5.28]){
        const target={x:x+offset,z:readingZ},clear={...target};
        // Space for a wheelchair turning circle in front of the five stops shown on the map.
        resolveTownWallCollisions(clear,1.5,s.model.userData.demoColliders,y+.02);
        expect(clear).toEqual(target);
        s.walk(target.x,s.feet.z);s.walk(target.x,readingZ);
        expect(s.feet.y).toBeCloseTo(y);
      }
      const beyondBench=plan.benches.platformX.at(-1)!+plan.benches.width/2+1.55;
      const around=s.route(beyondBench,y,readingZ);
      expect(around?.some(p=>side*(readingZ-p.z)>1.25)).toBe(true);
      for(const p of around!)s.walk(p.x,p.z);
      expect(s.feet.x).toBeCloseTo(beyondBench,2);
      s.walk(s.feet.x,aisleZ);
    }
  });

  it('keeps map pins on level landings and wayfinding faces readable from the passenger approach',()=>{
    const s=station(),v=new THREE.Vector3(),forward=new THREE.Vector3(),ray=new THREE.Ray(),hit=new THREE.Vector3();
    const checkSight=(text:string,viewer:THREE.Vector3)=>{
      const face=s.model.getObjectsByProperty('name',text).sort((a,b)=>a.position.distanceToSquared(viewer)-b.position.distanceToSquared(viewer))[0];
      expect(face,text).toBeTruthy();
      face.getWorldPosition(v);face.getWorldDirection(forward);
      expect(forward.dot(viewer.clone().sub(v).normalize()),text).toBeGreaterThan(.65);
      ray.origin.copy(viewer);ray.direction.copy(v).sub(viewer).normalize();
      const distance=v.distanceTo(viewer);
      for(const c of s.model.userData.demoColliders){
        if(c.disabled)continue;
        const bounds=new THREE.Box3(new THREE.Vector3(c.minX,c.minY,c.minZ),new THREE.Vector3(c.maxX,c.maxY,c.maxZ));
        expect(!ray.intersectBox(bounds,hit)||hit.distanceTo(viewer)>distance-.025,text).toBe(true);
      }
    };
    for(const {id,z,street} of plan.entrances){
      checkSight(z<0?'售票 · 检票 →':'← 售票 · 检票',new THREE.Vector3(-12,-2.6,z));
      checkSight('↑ '+id+' 出口 · '+street,new THREE.Vector3(-5.2,-2.65,z));
    }
    for(const d of plan.directions){
      const side=Math.sign(d.z),aisle=side*plan.wayfinding.aisleZ;
      checkSight('↑ 出口 · 客梯',new THREE.Vector3(-10,-9,aisle));
      checkSight((side<0?'← 楼梯':'楼梯 →')+'　客梯 ↑',new THREE.Vector3(17,-9,aisle));
      for(const stop of [d.next,'汐桥'])checkSight(stop,new THREE.Vector3(plan.wayfinding.platformMapX,-9.9,side*15.8));
      checkSight('往'+d.end+'  ·  下一站 '+d.next+' →',new THREE.Vector3(plan.wayfinding.platformMapX,-9.4,side*15.8));
    }
    for(const f of s.area.floors)for(const l of f.labels??[]){
      if(!/^(上站厅|下 0|上 [AB] 口|[AB] 口 ·)/.test(l.text)&&!l.text.endsWith('客梯'))continue;
      expect(s.support(l.x,l.z,f.y),l.text).toBeCloseTo(f.y,5);
      const lift=(s.model.userData.demoLifts as PlazaLift[]).find(a=>a.label===l.text);
      if(lift)expect(l.z).toBe(lift.hallZ);
    }
    const soffits=s.model.getObjectsByProperty('name','楼板底面');
    expect(soffits).toHaveLength(2);
    for(const [i,ceiling] of soffits.entries()){
      const top=i===0?plan.streetY:plan.hallY,up=new THREE.Vector3(0,1,0);
      const ray=new THREE.Raycaster(new THREE.Vector3(1.2,top-4,1.2),up);
      expect(ray.intersectObject(ceiling)[0]?.point.y).toBeCloseTo(top-.242);
      ray.set(new THREE.Vector3(1.2,top+1,1.2),downward);
      expect(ray.intersectObject(ceiling)).toHaveLength(0);
      const stair=i===0?plan.streetStair:plan.platformStair;
      for(const {z} of i===0?plan.entrances:plan.directions){
        ray.set(new THREE.Vector3((stair.startX+stair.endX)/2,top-4,z),up);
        expect(ray.intersectObject(ceiling)).toHaveLength(0);
      }
      for(const lift of plan.lifts.filter(l=>i===0?l.id==='street':l.id!=='street')){
        ray.set(new THREE.Vector3(lift.x,top-4,lift.z),up);
        expect(ray.intersectObject(ceiling)).toHaveLength(0);
      }
    }
    for(const node of s.model.getObjectsByProperty('type','Group').filter(n=>n.name.startsWith('通行导向'))){
      const face=node.children.find(c=>c instanceof THREE.Mesh&&!(c instanceof THREE.InstancedMesh)) as THREE.Mesh<THREE.PlaneGeometry>;
      const ceiling=face.position.y<-6?plan.hallY:plan.streetY;
      const off=face.geometry.parameters.width/2-.23;
      for(const z of [face.position.z-off,face.position.z+off])
        expect(s.support(face.position.x,z,ceiling),node.name).toBeCloseTo(ceiling,5);
    }
  });

  it('uses the simulated single ticket at real entry and leaves the staff room and track locked',()=>{
    const s=station(),settings=sceneCredentials(s.model);
    const ticket=settings.controls.find(c=>c.label==='地铁单程票')!,work=settings.controls.find(c=>c.label==='地铁站务工作证')!;
    s.warp(-8,plan.hallY,0);ticket.write('held');
    expect(s.route(.1,plan.hallY,0)).not.toBeNull();
    expect(s.use('ticket','balance')).toContain('1 张');
    s.walk(1.5,0);expect(ticket.read()).toBe('');
    expect(s.use('reader-1-out','exit')).toMatch(/行程有效/);
    s.walk(-8,0);expect(s.use('reader-1-out','exit')).toMatch(/没有/);
    s.use('ticket','buy');expect(ticket.read()).toBe('held');
    ticket.write('');expect(s.route(.1,plan.hallY,0)).toBeNull();
    expect(work.read()).toBe('');
  });
  it('opens a real staff-office doorway with the station badge, independently of ticketing',()=>{
    const s=station(),y=plan.hallY,settings=sceneCredentials(s.model);
    const card=settings.controls.find(c=>c.label==='地铁站务工作证')!;
    const door=(s.model.userData.demoDoors as ProximityAutoDoor3D[]).find(d=>d.id==='metro-staff-office')!;
    const fog=s.model.getObjectByName('门禁迷雾')!;
    s.warp(-16,y,door.worldZ);
    expect(s.route(-25,y,door.worldZ)).toBeNull();expect(canUseBuildingDoor(door)).toBe(false);
    card.write('held');expect(canUseBuildingDoor(door)).toBe(true);expect(fog.visible).toBe(false);
    expect(door.isOpen).toBe(false);
    expect(s.model.userData.checkPreviewJump(-25,y,door.worldZ)).toBeUndefined();
    expect(s.route(-25,y,door.worldZ)).not.toBeNull();
    expect(s.model.userData.checkPreviewJump(0,plan.platformY,0)).toMatch(/轨行/);
    expect(s.model.userData.checkPreviewJump(2,y,0)).toMatch(/刷票/);
    door.isOpen=true;updateProximityAutoDoors3D([door],[s.feet],1);
    s.walk(-25,door.worldZ);s.walk(-16,door.worldZ);
    card.write('');expect(door.collider!.disabled).toBe(false);expect(fog.visible).toBe(true);
    expect(s.model.userData.checkPreviewJump(-25,y,door.worldZ)).toMatch(/限工作人员/);
  });

  it('publishes a route from the ticket machine to either platform and excludes track and staff destinations',()=>{
    const s=station();
    expect(s.route(-21,-6,2.5)?.at(-1)).toMatchObject({x:-21,y:-6,z:2.5});
    expect(s.route(1.5,-6,0)).toBeNull();
    s.warp(-21,-6,2.5);s.use('ticket','buy');
    for(const z of [-12,12]) {
      const result=s.route(24.5,-12,z);
      expect(result?.at(-1)).toMatchObject({x:24.5,y:-12,z});
      const stairs=plan.directions.find(d=>Math.sign(d.z)===Math.sign(z))!;
      expect(result?.some(p=>p.y<-7&&p.y>-11&&Math.abs(p.z-stairs.z)<3)).toBe(true);
    }
    expect(s.route(0,-12,0)).toBeNull();
    expect(s.route(-26,-6,-19)).toBeNull();
    s.warp(0,-12,-10.5);
    for(let i=0;i<45;i++)s.advance(s.feet.x,s.feet.z+.20);
    expect(s.feet.z).toBeLessThan(-plan.screenZ);
    s.warp(-16,-6,-19);
    for(let i=0;i<45;i++)s.advance(s.feet.x-.20,s.feet.z);
    expect(s.feet.x).toBeGreaterThan(plan.staff.maxX);
  });
});

