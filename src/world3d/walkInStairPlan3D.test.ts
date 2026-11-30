import {describe,expect,it} from 'vitest';
import {createSwitchbackStairPlan3D} from './walkInStairPlan3D';
import {getWalkableSurfaceHeight3D,setWalkableBuildingFloorZones3D} from '../data/survivorsTactics';

describe('compact walk-in staircase',()=>{
 it.each(['restaurant','hotel','house','pokemon_center'])('%s has two connected flights and a reachable turn landing',kind=>{
  const p=createSwitchbackStairPlan3D(30,28,7.5,kind);
  expect(p.flights).toHaveLength(2);expect(p.landings).toHaveLength(1);
  expect(p.maxX-p.minX).toBeLessThan(5.6);
  for(let i=0;i<1;i++){
   const a=p.flights[i],b=p.flights[i+1],landing=p.landings[i];
   expect(a.endZ).toBe(b.startZ);expect(a.toY).toBe(b.fromY);expect(landing.y).toBe(a.toY);
   expect(a.endZ).toBeGreaterThanOrEqual(landing.minZ);expect(a.endZ).toBeLessThanOrEqual(landing.maxZ);
  }
  const zone={cx:0,cz:0,rotY:0,baseY:0,halfW:15,halfD:14,upperFloorOffsetY:7.66,
   stairMinX:p.minX,stairMaxX:p.maxX,stairBottomZ:p.startZ,stairTopZ:p.endZ,
   openingMinX:p.minX-.2,openingMaxX:p.maxX+.2,openingMinZ:p.minZ,openingMaxZ:p.maxZ,switchback:p};
  setWalkableBuildingFloorZones3D([zone]);
  for(const f of p.flights){
   const x=(f.minX+f.maxX)/2,z=(f.startZ+f.endZ)/2,y=.16+(f.fromY+f.toY)/2;
   expect(getWalkableSurfaceHeight3D(x,z,y)).toBeCloseTo(y);
  }
  for(const l of p.landings){
   const x=(l.minX+l.maxX)/2,z=(l.minZ+l.maxZ)/2,y=.16+l.y;
   expect(getWalkableSurfaceHeight3D(x,z,y)).toBeCloseTo(y);
  }
  setWalkableBuildingFloorZones3D([]);
 });
 it('places the upper exit beside each building’s intended corridor',()=>{
  expect(createSwitchbackStairPlan3D(34,28,7.5,'restaurant').startZ).toBeLessThan(-5);
  expect(createSwitchbackStairPlan3D(34,28,7.5,'hotel').startZ).toBeGreaterThan(3.2);
  expect(createSwitchbackStairPlan3D(30,28,7.5,'house').startZ).toBe(4);
 });
});
