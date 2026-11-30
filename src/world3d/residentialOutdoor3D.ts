import * as THREE from 'three';
import type { TownCollider } from './townTypes';

export interface ResidentialOutdoorOptions { frontYard: boolean; sideYard: boolean; parking: boolean }
export const NO_RESIDENTIAL_OUTDOOR: ResidentialOutdoorOptions = { frontYard: false, sideYard: false, parking: false };

/** Optional plots extend up to 15.5 units in front and 9 units to the right of the building. */
export function buildResidentialOutdoor3D(width: number, depth: number, options: ResidentialOutdoorOptions): { group: THREE.Group; obstacles: {x:number;z:number;halfW:number;halfD:number;height:number}[] } {
  const group = new THREE.Group(); group.name = 'Residential_outdoor';
  const obstacles: {x:number;z:number;halfW:number;halfD:number;height:number}[] = [];
  if (!options.frontYard && !options.sideYard && !options.parking) return { group, obstacles };
  const paving = new THREE.MeshLambertMaterial({ color: 0xc5beb0 }), grass = new THREE.MeshLambertMaterial({ color: 0x87a77b });
  const concrete = new THREE.MeshLambertMaterial({ color: 0x858d8b }), line = new THREE.MeshBasicMaterial({ color: 0xf1ecdd });
  const border = new THREE.MeshLambertMaterial({ color: 0x887a68 }), leaves = new THREE.MeshLambertMaterial({ color: 0x5f8760 });
  const soil = new THREE.MeshLambertMaterial({ color: 0x735948 }), flowers = new THREE.MeshLambertMaterial({ color: 0xe6a98e });
  const box = (name:string,w:number,h:number,d:number,x:number,y:number,z:number,mat:THREE.Material) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat); m.name=name; m.position.set(x,y+h/2,z); m.receiveShadow=true; group.add(m); return m;
  };
  const front = depth / 2, frontEnd = front + 15.5, gardenLeft = -width/2 + .8, innerLeft = -3.0, innerRight = 3.0, gardenRight = width/2 - .8;
  box('Home_approach_path', 4.2, .04, 15.5, 0, .015, (front+frontEnd)/2, paving);
  for(let z=front+.9;z<frontEnd;z+=1.3) box('Home_path_joint',4.1,.015,.045,0,.059,z,border);
  if(options.frontYard){
    const w=innerLeft-gardenLeft, cx=(gardenLeft+innerLeft)/2;
    box('Front_yard_lawn',w,.035,14.8,cx,.01,front+7.6,grass);
    box('Front_yard_edging',w,.13,.18,cx,.05,frontEnd-.18,border);
    box('Front_yard_edging',.18,.13,14.8,gardenLeft,.05,front+7.6,border);
    for(const offset of [2.1,5.0,7.9]){
      const x=gardenLeft+Math.min(w-.75,offset);
      box('Garden_flower_bed',1.4,.22,1.1,x,.05,front+3.2,soil);
      box('Garden_flower',.28,.36,.28,x,.27,front+3.2,flowers);
      obstacles.push({x,z:front+3.2,halfW:.7,halfD:.55,height:.6});
    }
    box('Garden_low_hedge',w*.68,.65,.65,cx,.04,front+12.6,leaves);
    obstacles.push({x:cx,z:front+12.6,halfW:w*.34,halfD:.325,height:.65});
  }
  if(options.parking){
    const w=gardenRight-innerRight, cx=(innerRight+gardenRight)/2, mid=front+7.75;
    box('Home_parking_surface',w,.045,15.0,cx,.012,mid,concrete);
    for(const x of [innerRight+.38,gardenRight-.38]) box('Parking_bay_line',.14,.02,13.5,x,.062,mid,line);
    box('Parking_bay_end',w-.76,.02,.14,cx,.062,front+.85,line);
    box('Parking_wheel_stop',w*.45,.18,.32,cx,.06,front+1.35,border);
    obstacles.push({x:cx,z:front+1.35,halfW:w*.225,halfD:.16,height:.18});
  }
  if(options.sideYard){
    const x=width/2+4.65, z=-depth*.02;
    box('Side_yard_lawn',8.1,.035,depth-.8,x,.012,z,grass);
    box('Side_yard_path',2.1,.045,depth-.8,width/2+1.55,.045,z,paving);
    box('Side_yard_edging',.18,.13,depth-.8,width/2+8.7,.05,z,border);
    for(const zPos of [-depth*.32,0,depth*.31]){
      box('Side_yard_planter',1.6,.32,1.1,width/2+6.8,.05,zPos,soil);
      box('Side_yard_shrub',1.3,.75,.9,width/2+6.8,.37,zPos,leaves);
      obstacles.push({x:width/2+6.8,z:zPos,halfW:.8,halfD:.55,height:1.1});
    }
  }
  return {group,obstacles};
}

/** Transform only blocking objects; paved areas and low edging remain walkable. */
export function outdoorObstacleColliders(obstacles: ReturnType<typeof buildResidentialOutdoor3D>['obstacles'], make: (x:number,z:number,hw:number,hd:number,height:number)=>TownCollider): TownCollider[] {
  return obstacles.map(obstacle => make(obstacle.x,obstacle.z,obstacle.halfW,obstacle.halfD,obstacle.height));
}
