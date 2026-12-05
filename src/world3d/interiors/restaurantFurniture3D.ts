import * as THREE from 'three';
import {setFurnitureSupport} from '../furnitureSupport3D';
import { addVoxelBox } from '../voxelProps3D';

const wood = new THREE.MeshLambertMaterial({ color: 0x805a42 });
const top = new THREE.MeshLambertMaterial({ color: 0xe8cba5 });
const upholstery = new THREE.MeshLambertMaterial({ color: 0xa64b38 });
const dish = new THREE.MeshLambertMaterial({ color: 0xe4e9e2 });
const meal = new THREE.MeshLambertMaterial({ color: 0xdb963f });

/** Dining height and chair height are proportional to the game's 2.85-unit hero. */
export function createRestaurantDiningTable(seats: 4 | 6): THREE.Group {
  const group = new THREE.Group(); group.name = `Restaurant_table_${seats}_seats`;
  const long = seats === 6, width = long ? 3.1 : 2.35, depth = 2.05;
  const tabletop=addVoxelBox(group, width, .16, depth, top, 0, 1.22, 0);
  for (const x of [-width / 2 + .24, width / 2 - .24]) for (const z of [-.75, .75]) addVoxelBox(group, .16, 1.22, .16, wood, x, 0, z);
  const chair = (x: number, z: number, towardX: boolean) => {
    const c = new THREE.Group(); c.position.set(x, 0, z); if (towardX) c.rotation.y = Math.PI / 2;
    addVoxelBox(c, .72, .12, .68, upholstery, 0, .72, 0);
    for (const cx of [-.25, .25]) for (const cz of [-.23, .23]) addVoxelBox(c, .12, .72, .12, wood, cx, 0, cz);
    addVoxelBox(c, .72, .78, .12, wood, 0, .84, z > 0 ? .29 : -.29);
    group.add(c);
  };
  const seatXs = long ? [-1.0, 0, 1.0] : [-.65, .65];
  for (const x of seatXs) for (const z of [-1.46, 1.46]) chair(x, z, false);
  for (const x of seatXs) for (const z of [-.48, .48]) {
    addVoxelBox(group, .45, .08, .45, dish, x, 1.39, z);
    addVoxelBox(group, .25, .06, .25, meal, x, 1.47, z);
  }
  return setFurnitureSupport(group,tabletop,1.38);
}
