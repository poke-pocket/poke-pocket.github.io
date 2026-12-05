import {describe,expect,it} from 'vitest';
import {ExteriorOrbit} from './exteriorOrbit';
import {colliderEntry} from './interactionVisibility';
import {makeObbCollider} from '../../../src/world3d/townTypes';

describe('exterior camera occlusion',()=>{
  it.each([30,60,120])('retracts before an occluding corner, then recovers at %i fps',fps=>{
    const arm=new ExteriorOrbit(),dt=1/fps;
    const clearance=(angle:number)=>angle>=.55&&angle<=1.25?3:15;
    let anticipated=false;
    for(let i=0;i<3*fps;i++){
      const yaw=Math.min(i*dt*1.2,1.8),previous=arm.distance;
      arm.update(yaw,.58,dt,clearance);
      expect(arm.distance).toBeLessThanOrEqual(clearance(arm.yaw));
      if(i>0)expect(Math.abs(arm.distance-previous)).toBeLessThanOrEqual(2.4*previous*dt+.061);
      if(yaw<.55&&arm.distance<14)anticipated=true;
    }
    expect(anticipated).toBe(true);
    expect(arm.yaw).toBeCloseTo(1.8);
    expect(arm.distance).toBeGreaterThan(14.6);
  });

  it('retracts safely for a fast downward drag and ignores a brief clear gap',()=>{
    const arm=new ExteriorOrbit();
    const overWall=(_yaw:number,pitch:number)=>pitch<.5?3:15;
    arm.update(0,.52,1/60,overWall);
    for(let i=0;i<100;i++){
      arm.update(0,.25,1/60,overWall);
      expect(arm.distance).toBeLessThanOrEqual(overWall(arm.yaw,arm.pitch));
    }
    expect(arm.pitch).toBeCloseTo(.25);
    for(let i=0;i<4;i++)arm.update(0,.25,1/60,()=>15);
    expect(arm.distance).toBeCloseTo(3);
    arm.update(0,.25,1/60,overWall);
    expect(arm.distance).toBeCloseTo(3);
    arm.reset(1);
    arm.update(1,.58,1/60,()=>10);
    expect(arm.distance).toBe(10);
  });

  it.each([30,60,120])('keeps framing for an intermittent blocker at %i fps',fps=>{
    const arm=new ExteriorOrbit(),dt=1/fps;
    arm.update(0,.58,dt,()=>15);
    for(let i=0;i<fps;i++){
      // A door passes across the player twice, including while the mouse is turned.
      const blocked=i%(fps/2)<fps*.07;
      arm.update(i*dt*.4,.58,dt,()=>blocked?0:15);
      expect(arm.distance).toBe(15);
      const near=arm.foregroundNear(.1,15,13.8);
      if(blocked){expect(near).toBeGreaterThan(13);expect(near).toBeLessThan(13.8)}
      else expect(near).toBe(.1);
    }
  });

  it.each([30,60,120])('bounds every frame when an existing ray becomes blocked at %i fps',fps=>{
    const arm=new ExteriorOrbit(),dt=1/fps;
    arm.update(0,.58,dt,()=>15);
    for(const limit of [2,15]){
      for(let frame=0;frame<fps*4;frame++){
        const previous=arm.distance;
        const elapsed=frame===fps/2?.35:dt;
        arm.update(0,.58,elapsed,()=>limit);
        const budget=Math.min(elapsed,1/30)*(limit<previous?2.4:1.4)*Math.max(2,previous);
        expect(Math.abs(arm.distance-previous)).toBeLessThanOrEqual(budget+1e-9);
      }
      expect(arm.distance).toBeCloseTo(limit);
      expect(arm.foregroundNear(.1,arm.distance,arm.distance-.8)).toBe(.1);
    }
  });

  it('finds the exact near face of a thin rotated wall and respects its storey',()=>{
    const wall=makeObbCollider(0,4,.025,2,Math.PI/4,4,'shop',0,4);
    const origin={x:0,y:2,z:0},end={x:0,y:2,z:20};
    expect(colliderEntry(origin,end,wall,0,4,.1)*20).toBeCloseTo(4-.125*Math.SQRT2);
    expect(colliderEntry({...origin,y:5},{...end,y:5},wall,0,4,.1)).toBe(1);
  });
});
