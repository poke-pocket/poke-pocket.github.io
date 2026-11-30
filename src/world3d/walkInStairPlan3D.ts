/** Local-space geometry shared by rendering and walking for a switchback stair. */
export interface StairFlight3D {
  minX:number; maxX:number; startZ:number; endZ:number; fromY:number; toY:number;
}
export interface StairLanding3D {
  minX:number; maxX:number; minZ:number; maxZ:number; y:number;
}
export interface SwitchbackStairPlan3D {
  flights:StairFlight3D[]; landings:StairLanding3D[];
  minX:number; maxX:number; minZ:number; maxZ:number; startZ:number; endZ:number;
}

export const WALK_IN_WALL_THICKNESS=.85;
/** The plaster and skirting extend slightly past the structural wall. */
export const WALK_IN_INNER_WALL_FACE=WALK_IN_WALL_THICKNESS*.53+.07;
export function createSwitchbackStairPlan3D(w:number,d:number,height:number,kind:string):SwitchbackStairPlan3D {
  const minX=-w*.5+WALK_IN_INNER_WALL_FACE, laneWidth=2.65, gap=.18, maxX=minX+laneWidth*2+gap;
  // The exit is chosen to meet each building's upper-floor circulation.
  const startZ=kind==='restaurant'?-d*.25:kind==='house'?4:kind==='hotel'?5.2:2.4;
  const direction=kind==='hotel'||kind==='house'||kind==='pokemon_center'?-1:1;
  const endZ=startZ+direction*9, landingDepth=2.8;
  const lanes=[[minX,minX+laneWidth],[minX+laneWidth+gap,maxX]];
  const flights:StairFlight3D[]=Array.from({length:2},(_,i)=>({
    minX:lanes[i%2][0],maxX:lanes[i%2][1],
    startZ:i%2===0?startZ:endZ,endZ:i%2===0?endZ:startZ,
    fromY:height*i/2,toY:height*(i+1)/2,
  }));
  const landing=(z:number,dir:number,y:number):StairLanding3D=>({minX,maxX,minZ:Math.min(z,z+dir*landingDepth),maxZ:Math.max(z,z+dir*landingDepth),y});
  return {flights,landings:[landing(endZ,direction,height/2)],
    minX,maxX,minZ:Math.min(startZ,endZ,endZ+direction*landingDepth)-.12,maxZ:Math.max(startZ,endZ,endZ+direction*landingDepth)+.12,startZ,endZ};
}
