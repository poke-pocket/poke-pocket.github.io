import * as THREE from 'three';
import {bakeIndoorLighting} from '../indoorLighting';
import type {PlanWall} from '../plaza/walls';
import {depth,width,floorY} from './plan';

export function lightTower(plan:THREE.Group,anchors:THREE.Vector3[][],partitions:PlanWall[][]) {
  const materials=new Set<THREE.Material>();
  plan.traverse(node=>{
    if(node instanceof THREE.Mesh) for(const mat of Array.isArray(node.material)?node.material:[node.material]) materials.add(mat);
  });
  // Include the lobby canopy and its paved apron in the ground-floor light field.
  return bakeIndoorLighting(plan,materials,anchors.map((lights,i)=>({
    base:floorY(i),ceiling:floorY(i+1),walls:partitions[i],
    lamps:lights.map(({x,y,z})=>({x,y,z,type:'ceiling' as const})),
  })),{minX:0,minZ:0,maxX:width,maxZ:depth+2.6});
}
