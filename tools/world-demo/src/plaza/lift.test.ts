import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import * as THREE from 'three';
import {addLift,addPassengerLift,liftSize} from './lift';
import {PlazaGeometry,worldX,worldZ} from './geometry';

describe('plaza lift controls',()=>{
  beforeEach(()=>vi.stubGlobal('document',{createElement:()=>({getContext:()=>null})}));
  afterEach(()=>vi.unstubAllGlobals());

  it('provides orbit space to both sides and frames gradually through an open doorway',()=>{
    const g=new PlazaGeometry(),{spec,tick}=addLift(g,'test','客梯',45,15,1);
    const rider=new THREE.Vector3(spec.x,spec.bottomY+.02,spec.z),focus=new THREE.Vector3();
    expect(spec.passengerFocus(rider,focus)).toBe(1);
    for(let i=0;i<32;i++){
      const eye=focus.clone().add(new THREE.Vector3(4*Math.sin(i*Math.PI/16),1,4*Math.cos(i*Math.PI/16)));
      const fraction=spec.cameraClip(focus,eye,.20);
      expect(focus.distanceTo(eye)*fraction).toBeGreaterThan(2);
    }
    spec.call(true);
    for(let i=0;i<30;i++)tick(rider,1/60);
    rider.z+=2*liftSize.halfDepth;
    let weight=1;
    for(let i=0;i<24;i++){
      const next=spec.passengerFocus(rider,focus);
      expect(next).toBeLessThanOrEqual(weight);
      expect(weight-next).toBeLessThan(.12);
      weight=next;rider.z+=.16;
    }
    expect(weight).toBe(0);
  });

  it.each([-1,1])('retracts a sideways camera before it reaches the jamb on approach %s',dir=>{
    const g=new PlazaGeometry(),{spec,tick}=addLift(g,'test','客梯',45,15,dir);
    const rider=new THREE.Vector3(spec.x,spec.bottomY+.02,spec.z);
    spec.openDoors(true);
    for(let i=0;i<30;i++)tick(rider,1/60);
    const focus=new THREE.Vector3(),eye=new THREE.Vector3();
    let previous:number|undefined;
    for(let dz=1.4;dz>=-1.4;dz-=.04){
      rider.z=spec.z+dir*(liftSize.front*2+dz);
      const weight=spec.passengerFocus(rider,focus);
      eye.copy(focus);eye.x+=3.15;
      const distance=3.15*spec.cameraClip(focus,eye,.24,weight);
      expect(distance).toBeGreaterThan(1);
      if(previous!==undefined)expect(Math.abs(distance-previous)).toBeLessThan(.12);
      previous=distance;
    }
  });

  it.each([.4,1,2])('frames the passenger in third person under the moving ceiling light at scale %s',scale=>{
    const g=new PlazaGeometry();
    g.root.scale.setScalar(scale);
    for(const doorSide of [-1,1]){
      const {spec,tick}=addLift(g,'test','客梯',45,15,doorSide);
      const car=spec.cabinButtons[0].parent!;
      const lamp=car.getObjectByName('轿厢顶灯光源') as THREE.SpotLight;
      const diffuser=car.getObjectByName('轿厢顶灯')!;
      const rider=new THREE.Vector3(spec.x*scale,spec.bottomY*scale,spec.z*scale);
      const eye=new THREE.Vector3(),focus=new THREE.Vector3(),emitter=new THREE.Vector3(),shade=new THREE.Vector3(),target=new THREE.Vector3();
      spec.call(true);
      for(let i=0;i<40;i++)tick(rider,1/60);
      expect(spec.available(true)).toBe(true);
      spec.depart(true);
      const margin=.20;
      for(let frame=0;frame<240;frame++){
        tick(rider,1/60);
        const floor=spec.getHeight()*scale;
        rider.y=floor+.02;
        rider.x=spec.x*scale+(frame%2?2:-2)*scale;
        rider.z=spec.z*scale+(frame%4<2?2.80:-2.80)*scale;
        const yaw=frame*Math.PI/24;
        expect(spec.passengerFocus(rider,focus)).toBe(1);
        const boom=new THREE.Vector3(4*Math.sin(yaw),1.2,4*Math.cos(yaw));
        eye.copy(focus).add(boom);
        const clip=spec.cameraClip(focus.clone().divideScalar(scale),eye.clone().divideScalar(scale),margin/scale);
        eye.copy(focus).addScaledVector(boom,clip);
        expect(focus.y).toBeGreaterThan(rider.y);
        expect(eye.distanceTo(focus)).toBeGreaterThan(.2*scale);
        if(floor>spec.bottomY*scale&&floor<spec.topY*scale){
          expect(Math.abs(eye.x-spec.x*scale)+margin).toBeLessThanOrEqual(2*liftSize.halfWidth*scale);
          expect(Math.abs(eye.z-spec.z*scale)+margin).toBeLessThanOrEqual(2*liftSize.halfDepth*scale);
        }
        lamp.getWorldPosition(emitter);diffuser.getWorldPosition(shade);lamp.target.getWorldPosition(target);
        expect(emitter.x).toBeCloseTo(shade.x);expect(emitter.z).toBeCloseTo(shade.z);
        expect(shade.y-emitter.y).toBeCloseTo(.045*scale);
        expect(eye.y).toBeLessThan(emitter.y);
        expect(target.y).toBeCloseTo(floor);
        expect(emitter.distanceTo(target)).toBeLessThan(lamp.distance);
        expect(lamp.intensity).toBeGreaterThan(0);
      }
      expect(spec.available(false)).toBe(true);
      rider.z=spec.z*scale+8*scale*doorSide;
      expect(spec.passengerFocus(rider,focus)).toBe(0);
      rider.set(spec.x*scale,spec.bottomY*scale,spec.z*scale);
      expect(spec.passengerFocus(rider,focus)).toBe(0);
    }
  });

  it.each([-1,1])('mounts both controls on the fixed inside jambs, facing the passenger (%s)',dir=>{
    const g=new PlazaGeometry(),x=45,z=15,{spec,tick}=addLift(g,'test','客梯',x,z,dir);
    const [left,right]=spec.cabinButtons;
    expect((left.position.x-right.position.x)*dir).toBeGreaterThan(2*liftSize.halfDoor);
    const p=new THREE.Vector3(spec.x,spec.bottomY,spec.z);
    const verify=(destination:string)=>{
      g.root.updateMatrixWorld(true);
      const labels=left.parent!.children.filter(n=>n.visible&&n.name===destination);
      expect(labels).toHaveLength(2);
      for(const key of [left,right]){
        expect(Math.abs(key.position.x-x)-key.scale.x/2).toBeGreaterThan(liftSize.halfDoor);
        expect(Math.abs(key.position.x-x)+key.scale.x/2).toBeLessThan(liftSize.halfWidth-.10);
        expect((key.position.z-z)*dir).toBeGreaterThan(1.5);
        const label=labels.find(l=>l.position.x===key.position.x)!;
        expect(label.getWorldDirection(new THREE.Vector3()).z*dir).toBeCloseTo(-1);
        const target=key.getWorldPosition(new THREE.Vector3()),eye=p.clone();eye.y=target.y;
        const hit=new THREE.Raycaster(eye,target.clone().sub(eye).normalize()).intersectObject(left.parent!,true).find(h=>h.object.visible);
        expect(hit?.object).toBe(key);
      }
    };
    spec.openDoors(true);
    for(let i=0;i<30;i++)tick(p,1/60);
    verify('B1');
    spec.depart(true);
    for(let i=0;i<210;i++){p.y=spec.getHeight();tick(p,1/60)}
    verify('1F');
  });

  it('shows the floor the car has passed on both cabin panels and all landings throughout a return trip',()=>{
    const g=new PlazaGeometry(),stops=['B1','1F','2F','3F'].map((label,i)=>({label,level:i*4}));
    const {spec,tick,dispose}=addPassengerLift(g,{id:'office',label:'客梯',x:45,z:15,dir:1,stops});
    const rider=new THREE.Vector3(spec.x,0,spec.z);
    const car=spec.cabinButtons[0].parent!;
    const screens=car.children.filter(n=>n.name==='B1');
    expect(screens).toHaveLength(2);
    const hall=g.plan.children.filter(n=>n.name==='B1');
    expect(hall).toHaveLength(4);
    for(const [from,to,arrow] of [[0,3,'↑'],[3,0,'↓']] as const){
      spec.openDoors(from);
      for(let j=0;j<30;j++)tick(rider,1/60);
      spec.depart(from,to);
      const readings=new Set<string>();
      for(let j=0;j<700&&!spec.parkedAt(to);j++){
        rider.y=spec.getHeight();tick(rider,1/60);
        const index=(to>from?Math.floor:Math.ceil)(spec.getHeight()/8);
        if(index===from||index===to)continue;
        const expected=stops[index].label+' '+arrow;
        for(const s of [...screens,...hall])expect(s.name).toBe(expected);
        readings.add(expected);
      }
      expect(readings.size).toBe(2);
      expect(screens.every(s=>s.name===stops[to].label)).toBe(true);
    }
    dispose();
  });

  it('restores a passenger to a stopped car and opens only that landing',()=>{
    const g=new PlazaGeometry(),{tick,spec}=addLift(g,'test','客梯',45,15,1,1);
    const p=new THREE.Vector3(spec.x,-6,spec.z);
    expect(spec.restorePassenger(p.x,p.y,p.z+4.3)).toBeNull();
    expect(spec.restorePassenger(p.x,p.y,p.z)).toBe(spec.bottomY);
    p.y=spec.bottomY+.02;
    for(let i=0;i<300;i++)tick(p,1/60);
    expect(spec.available(true)).toBe(true);
    expect(spec.available(false)).toBe(false);
    p.z+=7;
    for(let i=0;i<300;i++)tick(p,1/60);
    expect(spec.available(true)).toBe(false);
    spec.openDoors(false);
    expect(spec.parkedAt(true)).toBe(true);
    spec.openDoors(true);
    for(let i=0;i<30;i++)tick(p,1/60);
    expect(spec.available(true)).toBe(true);
    expect(spec.restorePassenger(spec.x,-1,spec.z)).toBe(spec.topY);
  });

  it.each([-1,1])('bridges the car and landing on the %s doorway without spanning the empty shaft',dir=>{
    const g=new PlazaGeometry(),z=15,{spec}=addLift(g,'test','客梯',45,z,dir,1);
    g.root.updateMatrixWorld(true);
    const ray=new THREE.Raycaster(),p=new THREE.Vector3(),down=new THREE.Vector3(0,-1,0);
    for(const level of [spec.topY,spec.bottomY]){
      spec.restorePassenger(spec.x,level,spec.z);
      for(let offset=liftSize.halfDepth*2-.05;offset<=(liftSize.front+.06)*2;offset+=.01){
        ray.set(p.set(spec.x,level+.5,spec.z+dir*offset),down);
        expect(ray.intersectObjects(g.ground)[0]?.point.y).toBeCloseTo(level,1);
      }
    }
    ray.set(p.set(spec.x,.5,spec.z),down);
    expect(ray.intersectObjects(g.ground)[0]?.point.y).toBeCloseTo(spec.bottomY);
  });

  it.each([-1,1])('keeps the outside third-person camera clear of the canopy on the %s landing',dir=>{
    const g=new PlazaGeometry(),{spec}=addLift(g,'test','客梯',45,15,dir);
    const player=new THREE.Vector3(spec.x,.02,spec.z+dir*4.2);
    const focus=player.clone();focus.y+=1.35;
    const camera=new THREE.Vector3(spec.x,4,spec.z-dir*2);
    const limit=spec.hallClipFraction(player,focus,camera);
    expect(limit).toBeLessThan(1);
    expect((THREE.MathUtils.lerp(focus.z,camera.z,limit)-spec.z)*dir).toBeGreaterThan(3);
    camera.x=spec.x+15;camera.z=player.z;
    expect(spec.hallClipFraction(player,focus,camera)).toBe(1);
  });

  it('waits for a hall call, shuts before moving, and stays at the destination after the rider leaves',()=>{
    const g=new PlazaGeometry(),{tick,spec}=addLift(g,'test','客梯',45,15,1,1);
    const rider=new THREE.Vector3(worldX(45),-7.98,worldZ(18.2));
    const advance=(frames:number)=>{for(let i=0;i<frames;i++)tick(rider,1/60)};
    const screens=(text:string)=>g.plan.children.filter(child=>child.name===text&&child.visible);
    advance(300);
    expect(spec.getHeight()).toBe(0);
    expect(screens('1F')).toHaveLength(2);
    expect(g.colliders.every(c=>!c.disabled)).toBe(true);

    spec.call(true);advance(50);
    expect(screens('1F ↓')).toHaveLength(2);
    expect(g.colliders.every(c=>!c.disabled)).toBe(true);
    spec.call(true);advance(180);
    expect(spec.available(true)).toBe(true);
    expect(screens('B1')).toHaveLength(2);
    expect(g.colliders[0].disabled).toBe(true);
    expect(g.colliders[1].disabled).toBe(false);

    rider.z=worldZ(15);
    spec.depart(true);advance(6);
    expect(spec.getHeight()).toBe(-8);
    expect(g.colliders[0].disabled).toBe(false);
    advance(50);
    expect(screens('B1 ↑')).toHaveLength(2);
    advance(180);
    expect(spec.available(false)).toBe(true);
    expect(screens('1F')).toHaveLength(2);
    rider.set(worldX(45),-7.98,worldZ(18.2));advance(380);
    expect(spec.getHeight()).toBe(0);
    expect(g.colliders.every(c=>!c.disabled)).toBe(true);

    // Calling a parked car opens just the requested landing.
    spec.call(false);advance(40);
    expect(g.colliders[0].disabled).toBe(false);
    expect(g.colliders[1].disabled).toBe(true);
  });
});
