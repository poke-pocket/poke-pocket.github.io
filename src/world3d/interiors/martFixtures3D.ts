import * as THREE from 'three';
import { VoxelGrid3D, getSharedIndoorLitVoxelMaterial } from '../voxelMesher3D';

export interface MartFeatures { checkout:boolean; atm:boolean; drinks:boolean; chilled:boolean; freezer:boolean }
export const DEFAULT_MART_FEATURES:MartFeatures={checkout:true,atm:true,drinks:true,chilled:true,freezer:true};
export const DEFAULT_MART_SHELF_SCALE=1.4;
let floorTexture:THREE.CanvasTexture|null=null;
export function getVoxelMartFloorTexture():THREE.CanvasTexture|null {
 if(floorTexture)return floorTexture;if(typeof document==='undefined')return null;
 const canvas=document.createElement('canvas');canvas.width=32;canvas.height=32;const ctx=canvas.getContext('2d');if(!ctx)return null;
 ctx.fillStyle='#a8b4ad';ctx.fillRect(0,0,32,32);ctx.fillStyle='#e2e8da';ctx.fillRect(1,1,30,30);
 ctx.fillStyle='#d4dfd2';for(const [x,y] of [[4,5],[19,7],[11,20],[26,25]])ctx.fillRect(x,y,2,2);
 ctx.fillStyle='#eff3e9';ctx.fillRect(2,2,26,1);floorTexture=new THREE.CanvasTexture(canvas);floorTexture.colorSpace=THREE.SRGBColorSpace;floorTexture.magFilter=THREE.NearestFilter;floorTexture.minFilter=THREE.NearestMipmapLinearFilter;return floorTexture;
}
export type MartFixtureKind='checkout'|'atm'|'drinks'|'chilled'|'freezer'|'shelf'|'seating';
export interface MartFixturePlacement {kind:MartFixtureKind;x:number;z:number;halfW:number;halfD:number;rotation:number;variant?:number}

/** Every fixture has a physical footprint; the middle aisle leads from the door to the back. */
export function planMartFixtures(w:number,d:number,features:MartFeatures):MartFixturePlacement[] {
 const p:MartFixturePlacement[]=[];
 const add=(kind:MartFixtureKind,x:number,z:number,halfW:number,halfD:number,rotation=0,variant?:number)=>p.push({kind,x,z,halfW,halfD,rotation,variant});
 // Full-size stores have a rear staff zone; leave its entrance and the
 // front-to-back shopping route clear, even when optional fixtures are off.
 if(w>=25&&d>=24){
  if(features.checkout)add('checkout',w*.32,d*.31,1.84,.76);
  if(features.atm)add('atm',w*.5-.72,d*.06,.8,.56,-Math.PI/2);
  if(features.drinks)add('drinks',w*.33,-d*.22+.90,1.76,.64);
  if(features.chilled)add('chilled',-w*.5+.72,-d*.05,1.76,.64,Math.PI/2);
  if(features.freezer)add('freezer',w*.33,d*.04,1.44,.64);
  for(const [i,x] of [-w*.20,0,w*.20].entries())add('shelf',x,d*.04,2.4,.72,Math.PI/2,i);
  add('seating',-w*.32,d*.34,2.2,.55);
  return p;
 }
 const compact=d<18,roomWidth=w>=18;
 if(features.checkout&&roomWidth)add('checkout',-w*.30,d*.22,1.84,.76);
 if(features.atm&&roomWidth)add('atm',-w/2+.72,-d*.16,.8,.56,Math.PI/2);
 if(w>=16&&d>=12){
  const rows=d>=21?[-2.2,5.0]:[compact?-.7:-.3];
  for(const [row,z] of rows.entries())for(const side of [-1,1])add('shelf',side*(compact?2.4:3.4),z,2.4,.72,Math.PI/2,(row+(side<0?0:1))%3);
 }
 const fridgeX=w/2-.72,fridgeSpacing=compact?2.1:2.8;
 if(features.drinks&&roomWidth)add('drinks',fridgeX,-fridgeSpacing,1.76,.64,-Math.PI/2);
 if(features.chilled&&roomWidth)add('chilled',fridgeX,fridgeSpacing,1.76,.64,-Math.PI/2);
 if(features.freezer&&w>=21&&d>=12)add('freezer',w/2-4.4,d*.25,1.44,.64);
 return p;
}

function voxels(name:string,nx:number,ny:number,nz:number,paint:(g:VoxelGrid3D)=>void):THREE.Group {
 const grid=new VoxelGrid3D(nx,ny,nz);paint(grid);
 const m=new THREE.Mesh(grid.toGreedyGeometry(.08),getSharedIndoorLitVoxelMaterial());m.castShadow=true;m.receiveShadow=true;
 const g=new THREE.Group();g.name=name;g.add(m);return g;
}

/** Wall refrigerators with individual packages, door frames and corner glints, all voxel geometry. */
export function createVoxelMartRefrigerator(kind:'drinks'|'chilled'):THREE.Group {
 return voxels(kind==='drinks'?'Mart_drink_cooler':'Mart_chilled_cabinet',44,30,16,g=>{
  g.fillBox(0,0,0,43,29,15,0xcbd7dc);g.carveBox(2,3,3,41,25,15);
  g.fillBox(2,3,3,41,25,3,0x5e929c);g.fillBox(0,27,0,43,29,15,kind==='drinks'?0x397c9a:0x559d7e);
  const colors=kind==='drinks'?[0xe94b47,0xeac755,0x48a871,0x5c95da,0xea8c47]:[0xf0d6a4,0xdd7a62,0x84ad77,0xd8d6c4,0xb49bc2];
  for(const y of [4,11,18]){g.fillBox(2,y,4,41,y,14,0xe2e8dc);for(let x=4;x<40;x+=4){
   const c=colors[(x+y)%colors.length];
   if(kind==='drinks'){g.fillBox(x,y+1,7,x+2,y+5,10,c);g.fillBox(x+1,y+5,8,x+1,y+6,9,0xece8ce);g.fillBox(x,y+2,10,x+2,y+3,10,0xf4f0db)}
   else{g.fillBox(x,y+1,6,x+2,y+3,11,c);g.fillBox(x,y+3,7,x+2,y+3,10,0xf0ece0)}
  }}
  for(const x of [1,21,42])g.fillBox(x,2,14,x,26,15,0x667e85);
  for(const x of [2,22]){g.fillBox(x+1,21,15,x+2,24,15,0xecfafa);g.set(x+3,20,15,0xecfafa)}
  for(const x of [19,24])g.fillBox(x,11,15,x,16,15,0xd6e5dd);
 });
}

export function createVoxelMartChestFreezer():THREE.Group {
 return voxels('Mart_chest_freezer',36,17,16,g=>{
  g.fillBox(0,0,0,35,13,15,0xc8d7db);g.fillBox(1,2,1,34,11,14,0xe6efed);
  g.fillBox(2,13,2,33,13,13,0x5b838e);g.fillBox(3,14,3,32,15,12,0x9dc6ca);
  g.fillBox(17,14,2,18,15,13,0x687e83);g.fillBox(3,16,3,9,16,3,0xf0f9f3);g.fillBox(25,16,11,30,16,11,0xf0f9f3);
  for(let x=4;x<33;x+=6)g.fillBox(x,10,5,x+3,12,9,[0xdf7a62,0x7eb9ad,0xe3c773][Math.floor(x/6)%3]);
 });
}

export function createVoxelMartATM():THREE.Group {
 return voxels('Mart_ATM',20,30,14,g=>{
  g.fillBox(1,0,1,18,28,12,0xbac8c8);g.fillBox(0,25,0,19,29,13,0x5c9f88);
  g.fillBox(3,14,13,16,23,13,0x354e5b);g.fillBox(5,16,13,14,21,13,0x8de2c5);
  g.fillBox(4,10,13,15,12,13,0x6b7a79);g.fillBox(5,11,13,14,11,13,0xf3d777);
  for(let x=5;x<=13;x+=2)for(let y=5;y<=8;y+=2)g.set(x,y,13,0xecefe2);
  g.fillBox(14,4,13,17,5,13,0x344e55);g.fillBox(3,1,13,16,2,13,0x687c78);
 });
}
