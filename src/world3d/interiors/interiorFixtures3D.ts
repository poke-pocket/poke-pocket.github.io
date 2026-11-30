import * as THREE from 'three';
import { addVoxelBox } from '../voxelProps3D';

const cabinet = new THREE.MeshLambertMaterial({ color: 0xb9aa96 });
const countertop = new THREE.MeshLambertMaterial({ color: 0xddd8ca });
const metal = new THREE.MeshLambertMaterial({ color: 0x87969c });
const porcelain = new THREE.MeshLambertMaterial({ color: 0xe8efeb });
const dark = new THREE.MeshLambertMaterial({ color: 0x45555a });

/** Small functional pieces, with dimensions in the same units as the other furniture. */
export function createInteriorSink(): THREE.Group {
  const group = new THREE.Group(); group.name = 'Interior_sink';
  addVoxelBox(group, 1.6, 0.85, 0.85, cabinet, 0, 0, 0);
  addVoxelBox(group, 1.7, 0.13, 0.95, countertop, 0, 0.85, 0);
  addVoxelBox(group, 0.85, 0.04, 0.54, metal, 0, 0.98, 0);
  addVoxelBox(group, 0.08, 0.4, 0.08, metal, 0, 0.98, -0.33);
  addVoxelBox(group, 0.08, 0.08, 0.25, metal, 0, 1.30, -0.22);
  for (const x of [-0.4, 0.4]) addVoxelBox(group, 0.08, 0.26, 0.06, dark, x, 0.35, 0.45);
  return group;
}

export function createInteriorRefrigerator(height = 2.35): THREE.Group {
  const group = new THREE.Group(); group.name = 'Interior_refrigerator';
  addVoxelBox(group, 1.25, height, 1.05, porcelain, 0, 0, 0);
  addVoxelBox(group, 1.15, 0.06, 0.04, dark, 0, height * (1.5 / 2.35), 0.54);
  for (const y of [height * (0.75 / 2.35), height * (1.85 / 2.35)]) addVoxelBox(group, 0.07, 0.32, 0.08, metal, 0.45, y, 0.55);
  return group;
}

export function createInteriorWardrobe(height = 3.25, width = 3.2): THREE.Group {
  const group = new THREE.Group(); group.name = 'Interior_wardrobe';
  addVoxelBox(group, width, height, 0.75, cabinet, 0, 0, 0);
  const panel=new THREE.MeshLambertMaterial({color:0xd3c2ac}),panelW=width/4-.07,drawerH=.45,tallH=Math.min(2.15,height-drawerH-.78),upperStart=.08+drawerH+tallH,upperH=height-upperStart-.04,upperRows=Math.max(1,Math.ceil(upperH/.9));
  for(let i=0;i<4;i++){
    const x=-width/2+(i+.5)*width/4;
    const lower=addVoxelBox(group,panelW,drawerH,.07,panel,x,.08,.405);lower.name='Wardrobe_drawer';
    const tall=addVoxelBox(group,panelW,tallH,.07,panel,x,.08+drawerH,.405);tall.name='Wardrobe_tall_door';
    for(let row=0;row<upperRows;row++){
      const rowH=upperH/upperRows,upper=addVoxelBox(group,panelW,rowH-.04,.07,panel,x,upperStart+row*rowH,.405);upper.name='Wardrobe_upper_door';
      const topHandle=addVoxelBox(group,.07,.18,.09,metal,x+(i%2===0?panelW*.35:-panelW*.35),upperStart+row*rowH+.08,.46);topHandle.name='Wardrobe_upper_handle';
    }
    const pull=addVoxelBox(group,.18,.07,.09,metal,x,.08+drawerH*.52,.46);pull.name='Wardrobe_drawer_handle';
    const handle=addVoxelBox(group,.07,.3,.09,metal,x+(i%2===0?panelW*.35:-panelW*.35),.08+drawerH+tallH*.43,.46);handle.name='Wardrobe_door_handle';
  }
  return group;
}

export function createInteriorToilet(): THREE.Group {
  const group = new THREE.Group(); group.name = 'Interior_toilet';
  addVoxelBox(group, 0.95, 0.50, 1.10, porcelain, 0, 0, 0.1);
  addVoxelBox(group, 0.95, 0.72, 0.26, porcelain, 0, 0.45, -0.37);
  addVoxelBox(group, 0.68, 0.04, 0.63, dark, 0, 0.51, 0.18);
  addVoxelBox(group, 0.50, 0.05, 0.45, porcelain, 0, 0.54, 0.18);
  return group;
}
