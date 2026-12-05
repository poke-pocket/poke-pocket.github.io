import {buildCachedVoxelMesh,fillBevelLayer} from '../voxelPropMesh3D';
import type {VoxelGrid3D} from '../voxelMesher3D';

export interface StudyDeskFrame {
  style:'gaming'|'studio'|'trestle';
  finish:'ink'|'mist'|'ice';
}

const graphite=0x303940,steel=0x56636b,rubber=0x323c40;
const gamingFinishes={
  ink: {shell:0x40434e,surface:0x535563,accent:0xb68cf0},
  mist:{shell:0xb4bfbd,surface:0xd1d6cf,accent:0x64aca1},
  ice: {shell:0x384751,surface:0x4b5862,accent:0x54cdce},
};

export function gamingDeskAccent(frame?:StudyDeskFrame){
  return frame?.style==='gaming'?gamingFinishes[frame.finish].accent:undefined;
}

// Only the legs meet the floor. Both rails and the cable basket run behind the knee space.
function cableBasket(v:VoxelGrid3D,metal:number){
  v.fillBox(32,36,4,35,44,7,metal);
  v.fillBox(117,36,4,120,44,7,metal);
  for(const z of [4,9,14])v.fillBox(28,35,z,123,36,z+1,metal);
  for(let x=28;x<124;x+=12)v.fillBox(x,35,4,x+1,36,15,metal);
  v.fillBox(28,37,14,123,39,15,metal);
}

function headset(v:VoxelGrid3D,accent:number){
  // An under-edge hook supports the stepped padded headband between the two ear cups.
  v.fillBox(130,37,55,133,44,59,graphite);
  v.fillBox(130,36,55,133,37,67,steel);
  for(let x=121;x<=142;x++){
    const arc=Math.round(8*((x-131.5)/10.5)**2);
    v.fillBox(x,38-arc,62,x,39-arc,65,graphite);
    v.set(x,39-arc,64,steel);
  }
  for(const x of [121,140]){
    v.fillBox(x,23,62,x+1,32,65,steel);
    fillBevelLayer(v,x-2,x+3,17,25,60,67,graphite,2);
    v.fillBox(x-1,19,67,x+2,23,67,0x5d6a70);
    v.fillBox(x,19,67,x+1,20,67,accent);
  }
}

function gaming(v:VoxelGrid3D,finish:StudyDeskFrame['finish']){
  const {shell,surface,accent}=gamingFinishes[finish];
  for(const side of [-1,1]){
    const mid=side<0?11:140;
    for(const z of [9,51])fillBevelLayer(v,mid-4,mid+4,0,1,z,z+9,rubber,1);
    fillBevelLayer(v,mid-5,mid+5,2,4,6,63,shell,3);
    for(let y=4;y<45;y++){
      const t=(y-4)/40,x=mid-side*Math.round(5*t),z=48-Math.round(29*t);
      v.fillBox(x-3,y,z-4,x+3,y,z+4,shell);
      if(y>9&&y<37)v.set(x+side*3,y,z+1,accent);
      if(y>=20){
        const front=36+Math.round((y-20)*.92);
        v.fillBox(x-2,y,front-3,x+2,y,front+3,steel);
      }
    }
    v.fillBox(mid-8,42,10,mid+8,44,59,shell);
  }
  v.fillBox(14,38,14,137,42,17,graphite);
  cableBasket(v,steel);
  fillBevelLayer(v,0,151,44,46,0,71,shell,8);
  fillBevelLayer(v,0,151,47,47,0,71,surface,8);
  // Shallow scallop at the front edge; the two illuminated returns follow the bevel.
  for(let x=0;x<152;x++){
    const corner=Math.max(0,8-Math.min(x,151-x));
    const cut=Math.max(0,Math.min(3,x-32,119-x));
    if(cut)v.carveBox(x,44,72-cut,x,47,71);
    if((x>=3&&x<=39)||(x>=112&&x<=148)){
      const front=71-Math.max(corner,cut);
      v.set(x,45,front,accent,accent);
    }
  }
  // A flush, stitched mat supports both peripherals on the same plane as the top.
  fillBevelLayer(v,10,108,47,47,18,64,0x303a43,4);
  fillBevelLayer(v,11,107,47,47,19,63,0x39444d,4);
  for(let x=17;x<103;x+=4)v.set(x,47,63,0x586268);
  for(let i=0;i<3;i++)for(let j=0;j<5;j++)v.set(98+i*3-j,47,25+j,i===0?accent:steel);
  // Short diagonal runs on the side grip catch the light at voxel scale.
  for(let row=0;row<4;row++)for(let col=0;col<5;col++){
    const x=118+col*5+row%2*2,z=46+row*4;
    v.fillBox(x,47,z,x+2,47,z,shell);
    v.fillBox(x+2,47,z-1,x+3,47,z-1,shell);
  }
  for(const x of [21,130]){
    fillBevelLayer(v,x-4,x+4,47,47,6,10,graphite,1);
    v.fillBox(x-2,47,7,x+2,47,8,0x20292e);
  }
  headset(v,accent);
}

function studio(v:VoxelGrid3D,finish:StudyDeskFrame['finish']){
  const top=finish==='mist'?0xc5d0c7:finish==='ink'?0xb1bfc4:0xdadbd1;
  const enamel=finish==='ink'?0x617079:0x9eadaa;
  for(const x of [13,138]){
    for(const z of [8,56])v.fillBox(x-3,0,z,x+3,1,z+8,rubber);
    fillBevelLayer(v,x-5,x+5,2,4,6,66,enamel,3);
    fillBevelLayer(v,x-4,x+4,5,24,24,37,enamel,1);
    fillBevelLayer(v,x-3,x+3,25,42,25,36,0x808f92,1);
    v.fillBox(x-4,23,24,x+4,24,37,steel);
    fillBevelLayer(v,x-6,x+6,42,44,8,61,enamel,2);
  }
  v.fillBox(12,39,22,139,43,26,enamel);
  cableBasket(v,enamel);
  fillBevelLayer(v,1,150,45,45,1,70,0x8b9999,3);
  fillBevelLayer(v,0,151,46,47,0,71,top,4);
  // Flush two-piece cable cover at the back of the worktop.
  fillBevelLayer(v,49,102,47,47,3,8,enamel,1);
  v.fillBox(52,47,5,99,47,5,steel);
}

function trestle(v:VoxelGrid3D,finish:StudyDeskFrame['finish']){
  const timber=finish==='ink'?0x987152:finish==='mist'?0xb69772:0xab835e;
  const veneer=finish==='ink'?0xb59773:finish==='mist'?0xd1b99a:0xc1a581;
  for(const side of [-1,1]){
    const mid=side<0?15:136;
    for(const direction of [-1,1]){
      for(let y=0;y<=42;y++){
        const t=y/42,x=mid-side*Math.round(t*5);
        const z=34+direction*(25-Math.round(17*t));
        const radius=y>15?3:2;
        v.fillBox(x-radius,y,z-radius,x+radius,y,z+radius,y<2?rubber:timber);
      }
    }
    v.fillBox(mid-2,14,13,mid+2,16,55,timber);
    fillBevelLayer(v,mid-6,mid+6,41,44,6,62,timber,2);
  }
  v.fillBox(17,38,12,134,44,15,timber);
  // An open stationery shelf is carried between a rear cleat and two slim side cheeks.
  v.fillBox(104,31,19,105,44,56,timber);
  v.fillBox(133,31,19,134,44,56,timber);
  fillBevelLayer(v,103,135,30,31,18,57,veneer,1);
  fillBevelLayer(v,0,151,45,47,0,71,veneer,4);
  for(const [x,z,length] of [[5,8,29],[54,18,51],[9,49,23],[118,54,26],[64,64,32]]){
    v.fillBox(x,47,z,x+length,47,z,finish==='mist'?0xc7af90:0xaf9373);
  }
  v.fillBox(6,46,71,145,46,71,timber);
}

// Native desk dimensions are 3.04 by 1.44. As with the chair, the origin includes
// the space in front of the worktop. All three tops finish at exactly y=.96.
export function createStudyDeskFrame(frame:StudyDeskFrame){
  return buildCachedVoxelMesh('study_frame_'+frame.style+'_'+frame.finish,152,48,96,.02,v=>{
    if(frame.style==='gaming')gaming(v,frame.finish);
    else if(frame.style==='studio')studio(v,frame.finish);
    else trestle(v,frame.finish);
  },true,'srgb');
}
