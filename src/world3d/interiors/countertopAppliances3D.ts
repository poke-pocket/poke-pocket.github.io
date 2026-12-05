import {Group} from 'three';
import {buildCachedVoxelMesh,fillBevelLayer} from '../voxelProps3D';
import type {VoxelGrid3D} from '../voxelMesher3D';

type Appliance = 'coffee-maker'|'microwave'|'rice-cooker'|'kettle'|'toaster';
const charcoal=0x333b3d, steel=0xa1aaa6, chrome=0xd6dad1, porcelain=0xf0e7d1;
const glass=0x516a70, display=0x94bfaa, coffee=0x684532;

// An elliptical voxel course. A rim leaves the middle open for cups and lids.
function course(v:VoxelGrid3D,cx:number,cz:number,rx:number,rz:number,y:number,color:number,rim=0){
  for(let x=Math.ceil(cx-rx);x<=cx+rx;x++)for(let z=Math.ceil(cz-rz);z<=cz+rz;z++){
    const dx=x-cx,dz=z-cz;
    if((dx/rx)**2+(dz/rz)**2>1)continue;
    if(rim && (dx/(rx-rim))**2+(dz/(rz-rim))**2<1)continue;
    v.set(x,y,z,color);
  }
}

function espresso(v:VoxelGrid3D,enamel:number){
  fillBevelLayer(v,1,20,0,1,1,18,charcoal,2);
  fillBevelLayer(v,0,21,2,3,0,18,steel,2);
  fillBevelLayer(v,1,20,4,4,1,17,charcoal,2);
  for(let x=3;x<=18;x+=2)v.fillBox(x,5,9,x,5,16,steel);
  // Water reservoir behind the vertical pump housing; visible from either end.
  fillBevelLayer(v,3,18,5,21,0,5,glass,1);
  fillBevelLayer(v,2,19,22,23,0,5,charcoal,1);
  fillBevelLayer(v,1,20,5,20,3,8,enamel,2);
  v.fillBox(4,7,8,17,17,9,steel);
  fillBevelLayer(v,1,20,18,23,4,15,enamel,2);
  fillBevelLayer(v,2,19,24,24,5,14,chrome,2);
  for(let x=4;x<=16;x+=3)v.fillBox(x,24,7,x,24,11,steel);
  v.fillBox(4,20,15,8,22,15,charcoal);
  v.fillBox(5,21,15,7,21,15,display);
  for(const x of [13,16])v.set(x,21,15,porcelain);
  course(v,10,12,4,3,17,steel);course(v,10,12,3,2,16,charcoal);
  v.fillBox(12,16,12,17,16,13,steel);
  v.fillBox(17,15,12,21,16,13,charcoal);
  course(v,10,12,3.5,3,6,porcelain);
  for(let y=7;y<=11;y++)course(v,10,12,3.8,3.3,y,porcelain,1.1);
  course(v,10,12,2.6,2.1,10,coffee);
  for(const y of [8,11])v.fillBox(13,y,12,15,y,13,porcelain);
  v.fillBox(16,9,12,16,10,13,porcelain);
}

function kettle(v:VoxelGrid3D,enamel:number){
  course(v,10,8,7,6.5,0,charcoal);course(v,10,8,8,7,1,steel);
  for(let y=2;y<=15;y++){
    const radius=7.7-2.4*((y-6)/11)**2;
    course(v,10,8,radius,radius*.87,y,enamel);
  }
  course(v,10,8,6,5.2,16,charcoal);course(v,10,8,5.7,5,17,chrome);
  v.fillBox(8,18,7,11,18,9,charcoal);
  for(let step=0;step<5;step++){
    const x=4-step;
    v.fillBox(x,9+step,step===4?7:6,x+2,12+step,10,enamel);
  }
  v.fillBox(0,16,7,2,16,9,charcoal);
  for(const y of [4,14])v.fillBox(15,y,7,19,y+1,9,charcoal);
  v.fillBox(19,6,7,21,13,9,charcoal);
  v.fillBox(9,6,14,11,12,14,glass);
  for(const y of [7,9,11])v.set(10,y,14,chrome);
}

function riceCooker(v:VoxelGrid3D,enamel:number){
  for(let y=0;y<17;y++){
    const radius= y<2?8.5 : 11.5-.08*(y-9)**2;
    course(v,11.5,10,radius,radius*.85,y,y<2||y===12?charcoal:y>12?porcelain:enamel);
  }
  course(v,11.5,10,6,5,17,porcelain);
  for(const x of [7,15])v.fillBox(x,16,8,x+1,18,10,steel);
  v.fillBox(7,19,8,16,19,10,charcoal);
  for(const x of [9,11,13])v.fillBox(x,16,14,x,16,15,charcoal);
  v.fillBox(7,6,19,16,10,19,charcoal);
  v.fillBox(8,8,20,12,9,20,display);v.set(15,8,20,porcelain);
}

function toaster(v:VoxelGrid3D,enamel:number){
  fillBevelLayer(v,2,20,0,1,1,12,charcoal,2);
  for(let y=2;y<=12;y++){
    const inset=y>=11?1:y===2?1:0;
    fillBevelLayer(v,1+inset,21-inset,y,y,inset,13-inset,y===12?chrome:enamel,2);
  }
  for(const z of [4,9]){
    v.carveBox(4,9,z-1,18,12,z+1);
    v.fillBox(4,8,z-1,18,8,z+1,charcoal);
    for(let x=5;x<18;x+=3)v.set(x,9,z,steel);
  }
  v.fillBox(21,4,5,21,10,7,charcoal);v.fillBox(21,8,5,23,9,7,steel);
  v.fillBox(5,3,13,16,3,13,steel);v.fillBox(17,5,13,19,7,13,charcoal);v.set(18,7,13,chrome);
}

function microwave(v:VoxelGrid3D,enamel:number){
  for(const x of [3,25])for(const z of [3,16])v.fillBox(x,0,z,x+2,1,z+2,charcoal);
  fillBevelLayer(v,0,30,2,18,0,20,enamel,1);
  v.fillBox(1,3,20,22,17,20,charcoal);v.fillBox(3,5,20,20,15,20,glass);
  for(let x=4;x<=20;x+=2)for(let y=6;y<15;y+=2)v.set(x,y,20,0x39484c);
  for(const y of [6,14])v.fillBox(22,y,20,23,y+1,22,steel);
  v.fillBox(22,6,22,23,15,22,chrome);
  v.fillBox(25,12,20,29,15,20,charcoal);v.fillBox(26,13,20,28,14,20,display);
  for(const x of [25,28])for(const y of [8,10])v.set(x,y,20,steel);
  v.fillBox(26,4,20,28,6,21,charcoal);v.set(27,6,21,chrome);
  for(let z=3;z<=10;z+=2)v.fillBox(22,18,z,28,18,z,steel);
}

const models={
  'coffee-maker':{size:[22,25,19],step:.034,sculpt:espresso},
  'rice-cooker':{size:[24,20,21],step:.034,sculpt:riceCooker},
  kettle:{size:[22,19,17],step:.036,sculpt:kettle},
  toaster:{size:[24,13,14],step:.032,sculpt:toaster},
  microwave:{size:[31,19,23],step:.036,sculpt:microwave},
} as const;

export function createCountertopAppliance(kind:Appliance,enamel:number){
  const {size,step,sculpt}=models[kind];
  const group=new Group();
  group.add(buildCachedVoxelMesh('countertop_'+kind+'_'+enamel,size[0],size[1],size[2],step,v=>sculpt(v,enamel),true,'srgb'));
  return group;
}
