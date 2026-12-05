import {buildCachedVoxelMesh,fillBevelLayer} from '../voxelPropMesh3D';
import type {VoxelGrid3D} from '../voxelMesher3D';

export interface StudyChairOptions {
  frame: 'mesh'|'bentwood'|'sling';
  finish: 'slate'|'flax'|'moss'|'saddle';
  arms: boolean;
  highBack: boolean;
}

// The desk faces -Z. All frames share the same cushion centre and keep the
// original .36 rear clearance, including the rake of the back and its feet.
export const studyChairSeat={x:-.36,y:.56,z:.68};
const defaultChair:StudyChairOptions={frame:'mesh',finish:'slate',arms:true,highBack:false};
const finishes={
  slate:  {cloth:0x566e7b, seam:0x778c92, leather:0x435967, wood:0x87644e},
  flax:   {cloth:0xb8a991, seam:0xcbbfa7, leather:0xac8a67, wood:0xad8762},
  moss:   {cloth:0x738477, seam:0x90a08d, leather:0x64746a, wood:0x956d4f},
  saddle: {cloth:0xa67c6b, seam:0xbd9984, leather:0xa06548, wood:0x805c49},
};
type Finish=typeof finishes.slate;
type Point=[number,number,number];
const dark=0x343f43,gunmetal=0x596569,steel=0x909b9c,polished=0xb7c0ba,tyre=0x293234;

// A swept square section keeps the inclined legs and bent tubing on the voxel grid.
function strut(v:VoxelGrid3D,from:Point,to:Point,radius:number,color:number){
  const dx=to[0]-from[0],dy=to[1]-from[1],dz=to[2]-from[2];
  const steps=Math.max(Math.abs(dx),Math.abs(dy),Math.abs(dz),1);
  for(let i=0;i<=steps;i++){
    const x=Math.round(from[0]+dx*i/steps),y=Math.round(from[1]+dy*i/steps),z=Math.round(from[2]+dz*i/steps);
    v.fillBox(x-radius,y-radius,z-radius,x+radius,y+radius,z+radius,color);
  }
}

function swivelBase(v:VoxelGrid3D){
  for(let i=0;i<5;i++){
    const angle=i*2*Math.PI/5;
    const x=Math.round(25+18*Math.sin(angle)),z=Math.round(19-15*Math.cos(angle));
    strut(v,[25,8,19],[x,4,z],1,gunmetal);
    v.fillBox(x-1,2,z-1,x+1,4,z+1,steel);
    for(const side of [-2,2]){
      const wx=x+side;
      v.fillBox(wx-1,1,z-1,wx+1,2,z+1,tyre);
      v.fillBox(wx,0,z-1,wx,3,z+1,tyre);
      v.set(wx+Math.sign(side),2,z,gunmetal);
    }
  }
  fillBevelLayer(v,22,28,5,14,16,22,dark,2);
  v.fillBox(23,15,17,27,20,21,steel);
  fillBevelLayer(v,16,34,19,22,12,28,dark,2);
  v.fillBox(34,20,16,41,20,17,gunmetal);
  v.fillBox(39,20,15,42,21,18,dark);
}

function taskBack(v:VoxelGrid3D,options:StudyChairOptions,p:Finish){
  swivelBase(v);
  const top=options.highBack?60:56;
  for(let y=31;y<=top;y++){
    const t=(y-31)/(top-31);
    const halfWidth=16+Math.round(4*Math.sin(t*Math.PI*.7))-Math.max(0,3-Math.min(y-31,top-y));
    for(let x=25-halfWidth;x<=24+halfWidth;x++){
      const bow=Math.round(4*((x-24.5)/halfWidth)**2);
      const z=34+Math.round(t*4)-bow;
      const rim=Math.abs(x-24.5)>halfWidth-2||y<=32||y>=top-1;
      if(rim)v.fillBox(x,y,z-1,x,y,z+1,dark);
      // Small staggered openings keep the knit translucent without the silhouette of a grille.
      else if(y%2===0||(x+Math.floor(y/2))%3!==0)v.set(x,y,z,y%2===0?p.cloth:gunmetal);
      if(y>=36&&y<=39&&Math.abs(x-24.5)<12)v.fillBox(x,y,z-3,x,y,z-1,p.cloth);
    }
  }
  strut(v,[25,21,26],[25,35,37],2,dark);
  for(const x of [12,37])strut(v,[25,36,37],[x,44,35],1,gunmetal);
  if(options.highBack){
    v.fillBox(23,58,36,26,65,38,gunmetal);
    for(let y=64;y<=71;y++){
      const cut=Math.max(0,3-Math.min(y-64,71-y));
      for(let x=12+cut;x<=37-cut;x++){
        const z=38-Math.round(3*((x-24.5)/12.5)**2);
        v.fillBox(x,y,z-3,x,y,z+1,dark);
        if(y>64&&y<71)v.set(x,y,z-4,p.cloth);
      }
    }
  }
  if(options.arms)for(const x of [3,46]){
    strut(v,[x<25?9:40,21,23],[x,24,23],1,gunmetal);
    v.fillBox(x-1,24,22,x+1,36,25,gunmetal);
    fillBevelLayer(v,x-2,x+2,36,38,14,30,dark,1);
  }
}

function bentwoodBack(v:VoxelGrid3D,options:StudyChairOptions,p:Finish){
  for(const side of [-1,1])for(const back of [-1,1]){
    const foot:Point=[25+side*18,1,21+back*16];
    strut(v,foot,[25+side*13,21,21+back*10],1,p.wood);
    v.fillBox(foot[0]-1,0,foot[2]-1,foot[0]+1,0,foot[2]+1,dark);
  }
  for(const x of [10,39])strut(v,[x,20,27],[x,39,33],1,p.wood);
  const height=options.highBack?53:49;
  for(let x=4;x<=45;x++){
    const wing=(x-24.5)/20.5,curve=Math.round(11*wing**2);
    const bottom=34+Math.round(3*wing**2),top=height-Math.round(4*wing**2);
    for(let y=bottom;y<=top;y++){
      const z=37-curve+Math.round(2*(y-bottom)/(top-bottom));
      v.fillBox(x,y,z-2,x,y,z,p.wood);
      if(y===top-1||y===bottom+1)v.set(x,y,z,0xb89a78);
      if(x>7&&x<42&&y>bottom+2&&y<top-2)v.set(x,y,z-3,p.cloth);
    }
  }
  if(options.arms)for(const x of [4,45]){
    strut(v,[x<25?9:40,22,15],[x,35,17],1,p.wood);
    fillBevelLayer(v,x-2,x+2,35,37,13,28,p.wood,1);
    v.set(x,35,17,0xc3af82);
  }
}

function slingBack(v:VoxelGrid3D,options:StudyChairOptions,p:Finish){
  const height=options.highBack?56:50;
  for(const x of [5,44]){
    // A continuous cantilever frame turns up at the front; dark glides meet the floor.
    for(const z of [6,34])v.fillBox(x-1,0,z-2,x+1,1,z+2,tyre);
    const path:Point[]=[[x,2,36],[x,2,7],[x,5,4],[x,22,7],[x,23,27],[x,30,32],[x,height,38]];
    for(let i=1;i<path.length;i++)strut(v,path[i-1],path[i],1,steel);
    v.set(x,height,39,polished);
    if(options.arms){
      strut(v,[x,23,10],[x,36,13],1,steel);
      strut(v,[x,36,13],[x,37,32],1,steel);
      fillBevelLayer(v,x-2,x+2,37,39,13,30,p.leather,2);
    }
  }
  strut(v,[5,2,36],[44,2,36],1,steel);
  for(let y=28;y<=height;y++){
    const rake=Math.round(6*(y-28)/(height-28)),channel=(y-28)%5;
    for(let x=7;x<=42;x++){
      const side=Math.abs(x-24.5),z=31+rake+Math.round(2*(1-(side/18)**2));
      v.fillBox(x,y,z-2,x,y,z,p.leather);
      if(channel>0&&side<16)v.set(x,y,z-3,p.leather);
      if((x===8||x===41)&&y%3===0)v.set(x,y,z-2,p.seam);
    }
  }
}

export function createStudyChair(options:StudyChairOptions=defaultChair){
  const {frame,finish,arms,highBack}=options,p=finishes[finish];
  const mesh=buildCachedVoxelMesh(['study_chair',frame,finish,+arms,+highBack].join('_'),50,72,44,.02,v=>{
    if(frame==='mesh')taskBack(v,options,p);
    else if(frame==='bentwood')bentwoodBack(v,options,p);
    else slingBack(v,options,p);
    const cushion=frame==='sling'?p.leather:p.cloth;
    fillBevelLayer(v,6,43,21,23,5,34,frame==='bentwood'?p.wood:dark,4);
    fillBevelLayer(v,5,44,24,25,4,34,cushion,4);
    fillBevelLayer(v,5,44,26,26,4,34,p.seam,4);
    fillBevelLayer(v,6,43,27,27,5,33,cushion,4);
    if(frame==='sling'){
      for(const x of [8,41])for(let z=9;z<31;z+=3)v.set(x,27,z,p.seam);
    }
  },true,'srgb');
  mesh.name='Study_desk_chair';
  mesh.position.set(studyChairSeat.x,0,studyChairSeat.z);
  return mesh;
}
