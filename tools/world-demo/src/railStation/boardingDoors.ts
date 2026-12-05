import * as THREE from 'three';
import type {ProximityAutoDoor3D, TownInteractPoint} from '../../../../src/world3d/townTypes';
import {color as c, group, type StationKit, type Section} from './kit';
import plan from './plan.json';

const deck = plan.platformY, half = plan.carDoorWidth / 2;
const dwell = 4;

// Each doorway has the same side-pocket leaves, including the unreleased track side.
function doorPair(k:StationKit, wall:Section, x:number, z:number, outward:number) {
  const pocket = z - outward * .18;
  const leaves = [-1,1].map(side => {
    const leaf = group(wall,side < 0 ? '左客门' : '右客门');
    leaf.position.set(x + side * half / 2,deck,pocket);
    k.box(leaf,0,.025,0,half-.04,1.22,.115,c.teal);
    k.box(leaf,0,1.245,0,half-.04,.20,.115,c.cream);
    k.box(leaf,0,1.445,0,half-.34,1.25,.065,c.glass,'glass');
    for(const edge of [-1,1])k.box(leaf,edge*(half/2-.09),1.445,0,.15,1.25,.115,c.cream);
    k.box(leaf,0,2.695,0,half-.04,.44,.115,c.cream);
    k.box(leaf,0,.69,outward*.064,half-.07,.14,.025,c.brass);
    k.box(leaf,-side*(half/2-.025),.025,0,.05,3.11,.13,c.rubber);
    return leaf;
  });
  for(const side of [-1,1])k.box(wall,x+side*half,deck,z,.18,3.18,.23,c.brass);
  k.box(wall,x,deck+3.13,z,plan.carDoorWidth+.20,.23,.24,c.cream);
  const collider=k.block(wall,x,deck-.15,z,plan.carDoorWidth,3.45,.22,true);
  collider.maxY=undefined;
  return { collider, slide(t:number) {
    const offset=half/2+t*(half+.08);
    leaves[0].position.x=x-offset; leaves[1].position.x=x+offset;
  }};
}

export function fitBoardingDoors(k:StationKit, cars:readonly {front:Section;back:Section}[]) {
  const doors:ProximityAutoDoor3D[]=k.root.userData.storefrontDoors??=[];
  const points:TownInteractPoint[]=k.root.userData.demoInteractables;
  const operators=plan.cars.map(([,backZ,,z],i)=>{
    const x=plan.carDoors[i], car=cars[i], number=i+1, coach='0'+number+' 车厢';
    doorPair(k,car.back,x,backZ,-1);
    const front=doorPair(k,car.front,x,z,1);
    const door:ProximityAutoDoor3D={id:'rail-coach-'+number,label:coach+'客门',mode:'manual',mechanism:'sliding',
      worldX:x,worldY:deck,worldZ:z,triggerRadius:2.7,openT:0,isOpen:false,
      normalX:0,normalZ:1,collider:front.collider,applyOpenT:front.slide};
    doors.push(door);
    let remaining=0, commanded=false;
    const bx=x+half+.26;
    k.box(car.front,bx,deck,z,.53,3.13,.26,c.cream);
    for (const [side,facing,label] of [['platform',1,'站台'],['inside',-1,'车内']] as const) {
      const plateZ=z+facing*.26, by=deck+1.63;
      k.box(car.front,bx,by-.24,plateZ,.43,.53,.18,c.iron);
      const button=new THREE.Mesh(new THREE.CylinderGeometry(.137,.137,.061,8),new THREE.MeshBasicMaterial({color:0x90e4ab}));
      button.name=coach+' · '+label+'开门按钮';
      button.position.set(bx,by,plateZ+facing*.109);button.rotation.x=Math.PI/2;
      car.front.add(button);
      points.push({id:'rail-boarding-'+number+'-'+side,townName:k.root.name,kind:'transit_station',label:button.name,
        hint:'按键开门',x:bx,y:deck,z:button.position.z,radius:4.6,markerObject:button,pickObjects:[button],
        objectActions:[{id:'open',label:'按键开门',run:()=>{
          remaining=dwell;door.isOpen=true;
          return coach+'站台侧客门已响应，请先下后上。';
        }}]});
    }
    const inThreshold=(actor:THREE.Vector3,radius:number)=>
      Math.abs(actor.y-deck)<2.65 && Math.abs(actor.z-z)<radius+.40 && Math.abs(actor.x-x)<half+radius;
    return (player:THREE.Vector3,others:THREE.Vector3[],radius:number,dt:number)=>{
      // Navigation requests this same door. After release, the threshold sensor owns closing.
      if(door.isOpen && !commanded)remaining=dwell;
      const occupied=inThreshold(player,radius)||others.some(actor=>inThreshold(actor,radius));
      if((door.openT>0 || door.isOpen) && occupied)remaining=dwell;
      else remaining=Math.max(0,remaining-dt);
      commanded=remaining>0;
      door.isOpen=commanded;
      const target=commanded?1:0;
      if(door.openT!==target){
        door.openT=THREE.MathUtils.clamp(door.openT+(commanded?1:-1)*dt*1.8,0,1);
        door.applyOpenT(THREE.MathUtils.smoothstep(door.openT,0,1),1);
      }
      front.collider.disabled=door.openT>.85;
    };
  });
  const others:THREE.Vector3[]=[];
  return (player:THREE.Vector3,dt:number)=>{
    const npcs:THREE.Object3D[]=k.root.userData.demoNpcs??[];
    for(let i=0;i<npcs.length;i++){
      const pos=others[i]??=new THREE.Vector3();
      k.root.worldToLocal(npcs[i].getWorldPosition(pos));
    }
    others.length=npcs.length;
    for(const update of operators)update(player,others,.88/k.root.scale.x,dt);
  };
}
