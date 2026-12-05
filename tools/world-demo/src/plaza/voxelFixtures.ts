import * as THREE from 'three';
import {makeStockRow,stockRow,produceDisplay} from './groceries';
import {courtyardSedge} from './courtyardTrees';
import { VoxelGrid3D, getSharedVoxelArchMaterial, linearizeVoxelPalette } from '../../../../src/world3d/voxelMesher3D';
import { createVoxelBookshelf,createVoxelGlassFreezer,createVoxelMartCheckoutCounter,createVoxelKitchenRangeUnit } from '../../../../src/world3d/voxelProps3D';

export type VoxelProp='books'|'bookcaseBay'|'featuredBooks'|'cold'|'goods'|'register'|'range'|'deckOven'|'washStation'|'loaves'|'produce'|'packs'|'flowers'|'placeSetting'|'coffee'|'pastryTray'|'shoppingBag'|'storage'|'baseCabinet'|'crate'|'terminal'|'gate'|'sedge';
const prototypes=new Map<string,THREE.BufferGeometry>();

function groceryShelf(){
  const g=new VoxelGrid3D(48,40,22),box=g.fillBox.bind(g);
  const frame=0x7d8883,shelf=0xc4c8b9;
  box(1,0,2,46,1,19,0x686d63);box(0,1,1,47,2,20,frame);
  box(1,3,10,46,38,11,0x94a096);
  for(const x of [0,47])for(const z of [2,19])box(x,1,z,x,39,z,frame);
  for(let x=2;x<47;x+=4)for(let y=4;y<38;y+=3){
    g.set(x,y,10,0x65756d);g.set(x,y,11,0x65756d);
  }
  for(let tier=0;tier<4;tier++){
    const y=3+tier*9;box(0,y,0,47,y,21,shelf);
    for(const lip of [0,21])box(0,y-1,lip,47,y,lip,0x8c9991);
  }
  box(0,38,9,47,39,12,frame);
  return g.toGreedyGeometry(1);
}

// A retail bay has open tiers down to ankle height, with room to pull each volume out.
function bookcaseBay(variant:number){
  const grid=new VoxelGrid3D(42,46,12),box=grid.fillBox.bind(grid);
  const oak=0xb48861,edge=0xd5b48a,back=0x79674e,paper=0xe0d5bc;
  const jackets=[0x506e68,0xa55b4d,0x485e76,0xc69c59,0x68774e,0xc3b394,0x886b77,0x585966,0x588286];
  box(0,0,0,41,45,1,back);
  for(const x of [0,41])box(x,1,1,x,45,11,oak);
  box(0,0,1,41,2,10,back);
  box(0,44,1,41,45,11,edge);
  for(let row=0;row<4;row++){
    const y=3+row*10;
    box(0,y,1,41,y,11,edge);
    let x=2;
    for(let j=0;x<38;j++){
      const v=variant*13+row*7+j*5,wide=1+(v%3),right=Math.min(39,x+wide-1);
      const high=5+(v%4),lip=8+(v%3),color=jackets[(v+row*j)%jackets.length];
      box(x,y+1,3,right,y+high,lip,color);
      box(x,y+high,4,right,y+high,lip-1,paper);
      if(wide>1)box(x,y+2+v%2,lip,right,y+2+v%2,lip,paper);
      x=right+1+(j%7===4?2:0);
    }
  }
  return grid.toGreedyGeometry(1);
}

// Shallow face-out shelves with a retaining lip on each tier.
function featuredBooks(variant:number){
  const grid=new VoxelGrid3D(36,36,12),box=grid.fillBox.bind(grid);
  const oak=0xbe9468,edge=0x926d4d,paper=0xf0e3c9;
  const covers=[0x38696b,0xab634d,0x516381,0xe4bb65,0x678261,0xb48285,0x745b72];
  box(0,0,0,35,35,1,oak);
  box(0,0,1,35,5,10,edge);
  for(const x of [0,35])box(x,5,1,x,35,11,oak);
  for(const [tier,y] of [6,16,26].entries()){
    box(0,y,1,35,y,11,oak);
    box(0,y+1,11,35,y+1,11,edge);
    for(let i=0;i<4;i++){
      const id=variant*3+tier*4+i,x=2+i*8,top=y+7+id%3;
      const ink=covers[id%covers.length];
      box(x,y+1,5,x+5,top,7,ink);
      box(x+1,top,6,x+4,top,6,paper);
      box(x+1,y+3+id%2,7,x+4,y+3+id%2,7,paper);
      box(x+1,top-2,7,x+2+id%3,top-2,7,covers[(id+3)%covers.length]);
    }
  }
  return grid.toGreedyGeometry(1);
}

// Build each sculpt once. All placements of it share geometry and a draw call.
function sculpt(kind:VoxelProp,variant:number){
  if(kind==='washStation'){
    const grid=new VoxelGrid3D(46,34,20),box=grid.fillBox.bind(grid);
    const inox=0xb8c6c5,edge=0xd5dfdd,steel=0x788b8c;
    for(const x of [1,43])for(const z of [1,17])box(x,0,z,x+1,18,z+1,steel);
    box(1,6,1,44,6,18,inox);box(0,18,0,45,24,19,inox);
    for(const left of [2,24]){
      grid.carveBox(left,20,3,left+18,24,17);
      box(left+9,20,10,left+10,20,11,steel);
    }
    box(0,25,0,45,28,0,edge);
    box(22,25,1,23,33,2,steel);box(22,32,2,23,33,10,edge);
    box(22,30,9,23,31,10,steel);
    return grid.toGreedyGeometry(1);
  }
  if(kind==='deckOven'){
    const grid=new VoxelGrid3D(42,44,23),box=grid.fillBox.bind(grid);
    const steel=0x849294,face=0xc7ceca,glass=0x384749;
    for(const x of [1,38])for(const z of [1,19])box(x,0,z,x+2,10,z+2,steel);
    box(1,4,1,40,5,21,face);box(0,10,0,41,43,20,steel);
    for(const y of [11,27]){
      box(1,y,20,40,y+14,21,face);box(3,y+2,22,31,y+10,22,glass);
      box(5,y+3,22,29,y+3,22,0xad895c);box(6,y+12,22,28,y+12,22,steel);
      box(34,y+6,22,38,y+11,22,0x526668);box(35,y+9,22,37,y+10,22,0xb0c09d);
      box(35,y+2,22,37,y+4,22,glass);
    }
    return grid.toGreedyGeometry(1);
  }
  if(kind==='sedge')return courtyardSedge();
  if(kind==='bookcaseBay')return bookcaseBay(variant);
  if(kind==='featuredBooks')return featuredBooks(variant);
  if(kind==='goods')return groceryShelf();
  if(kind==='produce')return produceDisplay(variant);
  const grid=new VoxelGrid3D(24,24,16),wood=0xb18358,oak=0xddbc87,metal=0x556961;
  const box=grid.fillBox.bind(grid);
  if(kind==='loaves'||kind==='packs'){
    const levels=[2,12];
    for(const y of levels){
      box(0,y,0,23,y+1,15,oak);
      box(0,y+2,0,23,y+3,0,wood);
      for(const x of [0,23])box(x,0,1,x,levels[levels.length-1]+4,14,wood);
      box(0,y+1,15,23,y+2,15,wood);
      box(3,y+1,15,6,y+2,15,0xf0dfb3);
      if(kind==='packs'){
        for(const [x,col] of [[2,0x546c64],[9,0xb37448],[16,0x466677]]){
          box(x+2,y+8,6,x+4,y+8,7,metal);box(x+1,y+5,5,x+5,y+7,10,col);
          box(x,y+2,4,x+6,y+5,11,col);box(x+1,y+2,12,x+5,y+4,12,col);
          box(x+1,y+4,12,x+5,y+4,12,0xcabfa1);grid.set(x+4,y+5,11,oak);
        }
      }else for(let row=0;row<2;row++)for(let i=0;i<4;i++){
        const x=2+i*5,z=3+row*6,b=y+2;
        box(x,b,z,x+3,b+1,z+4,0xbb7947);box(x,b+2,z+1,x+3,b+2,z+3,0xdca66c);
        box(x+1,b+3,z+1,x+2,b+3,z+3,0xead09c);grid.set(x+2,b+3,z+2,0xbe885a);
      }
    }
  }else if(kind==='storage'||kind==='baseCabinet'){
    box(1,0,1,22,1,14,metal);box(0,2,0,23,22,14,kind==='storage'?0x826b50:0x697d74);
    box(0,23,0,23,23,15,kind==='storage'?oak:0xc7c4ad);
    for(const x of [1,12]){
      for(const [bottom,top] of [[3,16],[18,21]]){
        box(x,bottom,15,x+9,top,15,kind==='storage'?0xba9971:0x93a49a);
        box(x+1,bottom+1,15,x+8,top-1,15,kind==='storage'?0xb3906c:0x899c92);
        box(x+3,top-1,15,x+6,top-1,15,metal);
      }
    }
  }else if(kind==='gate'){
    box(0,0,0,23,1,15,metal);
    for(const z of [1,12])box(7,2,z,16,22,z+2,0x889992);
    box(7,21,2,16,23,14,0xabbbb1);
    for(const y of [6,13])box(10,y,4,13,y+1,11,0x617975);
    box(8,20,13,15,20,15,0x79b9a4);
  }else if(kind==='terminal'){
    box(1,0,2,22,1,14,metal);box(3,2,3,20,11,13,0x889890);
    box(5,3,13,18,9,14,0x687f78);box(1,12,1,22,13,15,0xb0b7aa);
    box(3,14,2,20,23,5,metal);box(5,16,6,18,21,6,0x74aeae);
    box(6,19,6,14,20,6,0xc9ded1);box(13,14,9,20,14,14,0x405f59);
    for(const x of [14,17])for(const z of [10,12])grid.set(x,15,z,0xe0cbae);
    box(3,14,9,9,15,12,0x788780);box(5,16,10,8,16,11,0xe3dfc7);
  }else if(kind==='crate'){
    box(1,0,1,22,1,14,0x735c49);box(1,2,1,22,17,14,0xaa865a);
    for(const y of [3,8,13,18]){
      for(const z of [0,15])box(0,y,z,23,y+2,z,wood);
      for(const x of [0,23])box(x,y,1,x,y+2,14,oak);
    }
    for(const x of [1,21])for(const z of [0,15])box(x,1,z,x+1,20,z,oak);
    box(3,8,15,8,11,15,0xe4d1a4);
  }else if(kind==='shoppingBag'){
    box(3,0,3,16,14,10,0xc69563);box(4,1,10,15,13,10,0xdfb682);
    box(4,14,4,15,14,9,0x806348);box(8,4,10,11,7,10,0x957355);
    for(const z of [4,9]){
      for(const x of [6,13])box(x,15,z,x,18,z,0x896644);
      box(7,18,z,12,18,z,0xad8357);
    }
  }else if(kind==='pastryTray'){
    box(0,0,0,23,0,15,0x816045);box(1,1,1,22,1,14,0xe2c593);
    for(const x of [3,10,17])for(const z of [3,9]){
      if(variant===0){
        box(x,2,z,x+4,3,z+3,0xb66738);box(x+1,4,z,x+3,4,z+3,0xcf8e50);
        grid.set(x+2,4,z+1,0xf0c383);
      }else if(variant===1){
        box(x,2,z,x+4,3,z+3,0xb37650);box(x,4,z,x+4,4,z+3,0x6d493c);
        grid.set(x+1,5,z+1,0xd4af91);grid.set(x+3,5,z+2,0xaa7455);
      }else{
        box(x,2,z,x+4,2,z+3,oak);box(x+1,3,z,x+3,3,z+3,0xf2d2a2);
        box(x+1,4,z+1,x+2,4,z+2,0xb8554c);grid.set(x+3,4,z+1,0x788456);
      }
    }
  }else if(kind==='flowers'){
    for(const [x,z,dy,c] of [[5,7,0,0xcb817c],[13,5,3,0xdbb56c],[18,11,1,0xbb889f]]){
      box(x-2,0,z-2,x+2,4,z+2,0xaf795a);box(x-3,4,z-3,x+3,5,z+3,0xd39a74);
      for(let k=0;k<3;k++){
        const X=x-2+k*2,Z=z+(k%2)*2,h=11+dy+(k%2)*3;
        box(X,6,Z,X,h,Z,0x52795b);grid.set(X+1,h-2,Z,0x729668);
        box(X-1,h,Z-1,X+1,h+1,Z+1,c);grid.set(X,h+2,Z,0xf2c87a);
      }
    }
  }else if(kind==='placeSetting'){
    for(const [x,z] of [[6,4],[17,11]]){
      box(x-3,0,z-2,x+3,0,z+2,0xe1d4af);box(x-2,0,z-3,x+2,0,z+3,0xe1d4af);
      box(x-2,1,z-1,x+2,1,z+1,0xb77851);grid.set(x+1,2,z,0x799061);
      box(x+5,0,z-2,x+5,0,z+2,0x5b5e57);box(x-4,0,z+2,x-4,2,z+3,0x839e97);
    }
  }else if(kind==='coffee'){
    box(1,0,1,22,1,14,metal);box(2,2,1,21,9,6,0x4b6460);box(0,9,1,23,15,10,0x965f48);
    box(1,15,1,22,16,9,0xbb9875);box(2,10,11,21,13,11,metal);
    for(const x of [6,16]){
      box(x,7,7,x+2,9,9,metal);box(x+2,8,9,x+5,8,10,0x53443e);
      box(x-1,2,8,x+2,4,11,0xefe3c6);grid.set(x+3,3,10,0xefe3c6);
      box(x,11,12,x+2,12,12,0xe0c28b);
    }
  }
  return grid.toGreedyGeometry(1);
}

export function propGeometry(kind:VoxelProp,variant:number){
  const key=kind+variant,cached=prototypes.get(key);if(cached)return cached;
  const factories={books:()=>createVoxelBookshelf(2.4,3.04),cold:()=>createVoxelGlassFreezer(2.4,false),
    register:createVoxelMartCheckoutCounter,range:createVoxelKitchenRangeUnit};
  const prefab=factories[kind as keyof typeof factories];
  const geo=prefab?(prefab().children[0] as THREE.Mesh<THREE.BufferGeometry>).geometry.clone():sculpt(kind,variant);
  linearizeVoxelPalette(geo);
  geo.computeBoundingBox();const b=geo.boundingBox!,size=b.getSize(new THREE.Vector3()),center=b.getCenter(new THREE.Vector3());
  geo.translate(-center.x,-b.min.y,-center.z);geo.scale(1/size.x,1/size.y,1/size.z);
  prototypes.set(key,geo);return geo;
}

const stockPrototypes=new Map<number,THREE.BufferGeometry>();
function stockedRowGeometry(id:number){
  let geo=stockPrototypes.get(id);
  if(!geo){
    geo=makeStockRow(id);linearizeVoxelPalette(geo);stockPrototypes.set(id,geo);
  }
  return geo;
}

export class FittedProps {
  private batches=new Map<string,{name:string,geo:THREE.BufferGeometry,matrices:THREE.Matrix4[]}>();
  private transform=new THREE.Object3D();
  bookIsland(x:number,y:number,z:number,w:number,h:number,d:number,angle:number,featuredVariant?:number){
    const bays=Math.ceil(w/1.2),bayWidth=w/bays,cos=Math.cos(angle),sin=Math.sin(angle);
    for(let bay=0;bay<bays;bay++)for(const face of [-1,1]){
      const dx=bayWidth*(bay+.5)-w/2,dz=face*d/4;
      const feature=featuredVariant!==undefined && face===1;
      const variation=THREE.MathUtils.euclideanModulo(feature?featuredVariant+bay:Math.floor(x+z)+bay+(face<0?1:0),4);
      this.place(feature?'featuredBooks':'bookcaseBay',x+dx*cos+dz*sin,y,z-dx*sin+dz*cos,
        bayWidth,h,d/2,angle+(face<0?Math.PI:0),variation);
    }
  }
  place(kind:VoxelProp,x:number,y:number,z:number,w:number,h:number,d:number,a:number,variant=0){
    const rack=kind==='goods',cold=kind==='cold';
    this.instance('体素陈设 · '+kind,propGeometry(kind,rack||cold?0:variant),x,y,z,w,h,d,a);
    if(!rack&&!cold)return;
    const rowHeight=h*(cold?6/27:8/40),depth=d*(cold?.52:.42);
    for(let tier=0;tier<(cold?3:4);tier++){
      const shelfTop=y+h*(cold?(4+tier*7)/27:(4+tier*9)/40);
      for(const face of cold?[1]:[1,-1]){
        const offset=face*d*(cold?.10:.30);
        const row=stockRow(variant,tier,face<0);
        this.instance('体素商品 · 陈列层',stockedRowGeometry(row),x+Math.sin(a)*offset,shelfTop-rowHeight/14,
          z+Math.cos(a)*offset,w*(cold?.80:.93),rowHeight,depth,a+(face<0?Math.PI:0));
      }
    }
  }
  private instance(name:string,geo:THREE.BufferGeometry,x:number,y:number,z:number,w:number,h:number,d:number,a:number){
    const sector=geo.uuid+':'+Math.floor(x/12)+':'+Math.floor(z/12);
    let batch=this.batches.get(sector);
    if(!batch){batch={name,geo,matrices:[]};this.batches.set(sector,batch)}
    this.transform.position.set(x,y,z);this.transform.scale.set(w,h,d);this.transform.rotation.y=a;this.transform.updateMatrix();
    batch.matrices.push(this.transform.matrix.clone());
  }
  finish(parent:THREE.Group){
    // The plaza installs a local light field. Keep the shared game material untouched.
    const original=getSharedVoxelArchMaterial(),material=original.clone();
    material.onBeforeCompile=original.onBeforeCompile;
    material.customProgramCacheKey=original.customProgramCacheKey;
    for(const {geo,name,matrices} of this.batches.values()){
      const mesh=new THREE.InstancedMesh(geo,material,matrices.length);
      matrices.forEach((m,i)=>mesh.setMatrixAt(i,m));mesh.computeBoundingSphere();
      mesh.name=name;parent.add(mesh);
    }
    this.batches.clear();
  }
}

export function steppedDisc(){
  const grid=new VoxelGrid3D(12,1,12);
  for(let x=0;x<12;x++)for(let z=0;z<12;z++)if((x-5.5)**2+(z-5.5)**2<=36)grid.set(x,0,z,0xffffff);
  return grid.toGreedyGeometry(1/12,1,1/12).translate(0,-.5,0);
}
