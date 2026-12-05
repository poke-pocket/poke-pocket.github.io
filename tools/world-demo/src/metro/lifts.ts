import * as THREE from 'three';
import {PlazaGeometry} from '../plaza/geometry';
import {addPassengerLift,liftSize} from '../plaza/lift';
import {group,palette,StationShell} from './shell';
import plan from './layout.json';

const halfW=liftSize.halfWidth*2,halfD=plan.liftCarDepth+2*(liftSize.front-liftSize.halfDepth),halfDoor=liftSize.halfDoor*2;
type Location=typeof plan.lifts[number];

export function shaftOpening({x,z}:Location) {
  return {minX:x-halfW,maxX:x+halfW,minZ:z-halfD,maxZ:z+halfD};
}

export function stationLifts(g:StationShell,geometry:PlazaGeometry) {
  // Stations use game units, while the shared car and landing panels are authored in metres.
  const landing=(parent:THREE.Group)=>{
    const node=group(parent,'客梯层门与按钮');
    node.scale.setScalar(2);
    return node;
  };
  const parents=[g.platform,g.hall,g.street],floors=['B2','B1','1F'];
  const ys=[plan.platformY,plan.hallY,plan.streetY],landings=parents.map(landing);
  const lifts=plan.lifts.map(({id,label,x,z,dir})=>{
    const first=id==='street'?1:0,front=z+dir*halfD;
    const stops=[first,first+1].map(i=>{
      const y=ys[i],parent=parents[i],thickness=.22,height=i===2?5.72:ys[i+1]-y;
      const wall=(X:number,Y:number,Z:number,w:number,h:number,d:number,finish:'tiles'|'glass'='tiles')=>{
        const face=group(parent,'客梯井壁');
        g.solid(face,X,Y,Z,w,h,d,finish==='tiles'?palette.cream:palette.mint,true,finish);
        g.cutaway(face,X,Y,Z,w,h,d);
      };
      for(const side of [-1,1]){
        wall(x+side*(halfW+thickness/2),y,z,thickness,height,2*halfD+2*thickness,i===2?'glass':'tiles');
        wall(x+side*(halfDoor+halfW+thickness)/2,y,front,halfW-halfDoor+thickness,4.78,thickness);
      }
      wall(x,y,z-dir*(halfD+thickness/2),2*halfW,height,thickness,i===2?'glass':'tiles');
      // Recess the call panel into the front jamb, with the ID on the flush lintel.
      wall(x,y+4.78,front,2*(halfW+thickness),height-4.78,thickness);
      const destination=i===first?'↑ '+(id==='street'?'地面出口':'B1 站厅'):'↓ '+(id==='street'?'B1 站厅':id+' 站台');
      g.sign(parent,destination+' ♿',x,y+5.24,front+dir*.124,4.75,.67,dir===1?0:Math.PI);
      if(i===2)wall(x,y+height,z,2*(halfW+thickness),.16,2*(halfD+thickness));
      return {level:y/2,label:floors[i],parent:landings[i]};
    });
    const car=addPassengerLift(geometry,{id:'metro-lift-'+id,label,x:x/2,z:z/2,dir:dir>0?1:-1,depth:plan.liftCarDepth,stops});
    return {...car,cabin:car.spec.cabinButtons[0].parent!};
  });
  geometry.finishBatches();
  g.surfaces.push(...geometry.ground);
  g.colliders.push(...geometry.colliders);
  const specs=lifts.map(l=>l.spec);
  g.root.userData.demoLifts=specs;
  return {specs,
    update:(player:THREE.Vector3,dt:number)=>{
      const actorY=player.y/g.root.scale.y;
      for(const lift of lifts){
        lift.tick(player,dt);
        lift.cabin.visible=lift.spec.getHeight()<=actorY+.36;
      }
    },
    dispose:()=>{for(const lift of lifts)lift.dispose();},
  };
}
