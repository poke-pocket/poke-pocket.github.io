import * as THREE from 'three';
import { VoxelGrid3D } from '../../../src/world3d/voxelMesher3D';

const CELL=.5;
function shade(rgb:number, factor:number):number {
 const c=new THREE.Color(rgb); c.multiplyScalar(factor); return c.getHex();
}
function mesh(grid:VoxelGrid3D,name:string):THREE.Mesh {
 const result=new THREE.Mesh(grid.toGreedyGeometry(CELL),new THREE.MeshLambertMaterial({vertexColors:true}));
 result.name=name;result.castShadow=true;result.receiveShadow=true;return result;
}
function variation(x:number,y:number,z:number):number {
 return ((x*19+y*37+z*11+(x*y)%13)%9)/8;
}

/** Block-by-block masonry skin, leaving door and glazing uncovered. */
export function voxelFrontFacade(wall:number, theme:'rural'|'medieval'|'cyberpunk'|'modern'):THREE.Mesh {
 const g=new VoxelGrid3D(48,16,1);
 for(let x=0;x<48;x++)for(let y=0;y<16;y++){
  const px=(x+.5)*CELL-12,py=(y+.5)*CELL;
  const door=px>-3.15&&px<1.15&&py<4;
  const window=([-8,7].some(center=>Math.abs(px-center)<2.2))&&py>2&&py<5.2;
  if(door||window)continue;
  const brick=theme==='rural'||theme==='medieval';
  const mortar=brick&&((y%3===0)||((x+(Math.floor(y/3)%2)*2)%5===0));
  const color=shade(wall,(mortar ? .82 : .93)+variation(x,y,0)*(brick ? .16 : .1));
  g.set(x,y,0,color);
 }
 return mesh(g,'voxel_facade');
}

/** Stepped gable and individually shaded roof courses; underside remains hollow. */
export function voxelGabledRoof(wall:number, roof:number):THREE.Mesh {
 const g=new VoxelGrid3D(52,10,35);
 for(let x=0;x<52;x++){
  const ridge=8-Math.floor(Math.abs((x+.5)-26)*8/26);
  for(let z=0;z<35;z++){
   g.set(x,ridge,z,shade(roof,.78+variation(x,Math.floor(z/3),z)*.28));
   if(ridge>0)g.set(x,ridge-1,z,shade(roof,.84));
  }
  // The two gable walls occupy only the front and rear edges.
  if(x>=2&&x<50)for(let y=0;y<ridge-1;y++)for(const z of [1,33])g.set(x,y,z,shade(wall,.9+variation(x,y,z)*.12));
 }
 return mesh(g,'voxel_gabled_roof');
}

/** Projected window cells on the stepped neon tower, with blocky frames and lit bays. */
export function voxelNeonTowerFront(width:number):THREE.Mesh {
 const nx=Math.round(width/CELL),g=new VoxelGrid3D(nx,14,1);
 for(let x=0;x<nx;x++)for(let y=0;y<14;y++){
  const edge=x%7===0||y===1||y===11;
  const lit=y>2&&y<11&&!edge;
  const color=edge?0x25363f:lit?((x+y)%9<3?0x41cbd4:0x345e71):0x485e68;
  g.set(x,y,0,color);
 }
 return mesh(g,'voxel_neon_window_bays');
}

/** Cylinders and conical roofs are built from square voxels, preserving stepped outlines. */
export function voxelRoundTower(kind:'rural'|'medieval'|'cyberpunk'|'modern',wall:number,roof:number,glass:number):THREE.Mesh {
 const size=kind==='modern'?36:kind==='cyberpunk'?18:28;
 const height=kind==='modern'?45:kind==='cyberpunk'?13:38;
 const g=new VoxelGrid3D(size,height,size),center=(size-1)/2;
 const levels=kind==='modern'?44:kind==='cyberpunk'?12:26;
 for(let y=0;y<levels;y++){
  const radius=kind==='rural'?12-Math.floor(y/8):kind==='modern'?16-Math.floor(y/22):kind==='cyberpunk'?7:12;
  for(let z=0;z<size;z++)for(let x=0;x<size;x++){
   const dist=Math.hypot(x-center,z-center);
   if(dist>radius||dist<radius-1.8)continue;
   const window=kind==='modern'&&y%9>1&&y%9<8&&((x+z)%7>1);
   const bands=kind==='cyberpunk'&&y%4===0;
   const col=window?shade(glass,.72+variation(x,y,z)*.3):bands?0x69e5e9:shade(wall,.87+variation(x,y,z)*.2);
   g.set(x,y,z,col,bands?0x44dce8:0);
  }
 }
 if(kind==='rural'||kind==='medieval'){
  for(let y=26;y<36;y++){
   const radius=Math.max(1,13-Math.floor((y-26)*1.35));
   for(let z=0;z<size;z++)for(let x=0;x<size;x++)if(Math.hypot(x-center,z-center)<=radius)g.set(x,y,z,shade(roof,.78+variation(x,y,z)*.25));
  }
 }
 return mesh(g,kind==='rural'?'Windmill_tapered_tower':kind==='medieval'?'Round_stone_tower':kind==='modern'?'round_glass_tower':'rounded_service_pod');
}
