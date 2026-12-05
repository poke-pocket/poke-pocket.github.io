import * as THREE from 'three';
import {buildCachedVoxelMesh,fillBevelLayer} from '../voxelPropMesh3D';

export type StudyComputerKind='monitor'|'laptop';
const monitorPitch=.026;
const notebookPitch=.0105;
const graphite=0x333f43,edge=0x687478,aluminium=0xbec5be,ivory=0xd9d7c9;
const sleeping=new THREE.MeshStandardMaterial({color:0x26383c,roughness:.24,metalness:.24});
const awake=new THREE.MeshBasicMaterial({color:0x8cc3c4});

// Geometry keys contain only the finish. Unit-specific poses never duplicate the voxel meshes.
export const workstationFinishes=[
  {shell:0x434c53,keys:0xbfc5bd,accent:0x88999c},
  {shell:0xe0d8bf,keys:0xbdac8e,accent:0x997559},
  {shell:0x465858,keys:0x94b2a4,accent:0x6a8b81},
  {shell:0x54687c,keys:0xa7b9c8,accent:0x70849c},
  {shell:0x97786f,keys:0xd9bdb1,accent:0xa48780},
  {shell:0x57505c,keys:0xb8a9bc,accent:0x8f8093},
] as const;
export interface WorkstationAppearance {
  keyboard:number;mouse:number;notebook:number;
  screenX:number;screenZ:number;screenYaw:number;keyX:number;keyZ:number;keyYaw:number;
  mouseX:number;mouseZ:number;mouseYaw:number;
}
function desktopPeripherals(accent?:number,layout?:WorkstationAppearance){
  const stand=buildCachedVoxelMesh('study_monitor_stand',23,14,12,monitorPitch,v=>{
    fillBevelLayer(v,0,22,0,1,0,11,edge,3);v.fillBox(9,2,3,13,12,6,graphite);
  },true,'srgb');
  stand.position.set(-.5*monitorPitch,0,-12*monitorPitch);
  const mount=new THREE.Group();mount.name='Study_monitor_mount';mount.add(stand);
  const keys=layout&&workstationFinishes[layout.keyboard],mouseFinish=layout&&workstationFinishes[layout.mouse];
  const keyboard=buildCachedVoxelMesh('study_keyboard_'+(keys?.shell??accent??'classic'),42,3,18,monitorPitch,v=>{
    fillBevelLayer(v,0,41,0,1,0,17,keys?.shell??graphite,2);
    for(let row=0;row<4;row++)for(let col=0;col<12;col++){
      const x=3+row%2+col*3,z=2+row*3,movement=(row===1&&col===1)||(row===2&&col<3);
      const key=keys?(movement?keys.accent:keys.keys):accent===undefined?((row+col)%6===0?0x9baca6:0xbcc3b8):(movement?accent:0x5b666f);
      v.fillBox(x,2,z,x+1,2,z+1,key);
    }
    v.fillBox(13,2,14,28,2,15,keys?.keys??(accent===undefined?ivory:edge));
  },true,'srgb');
  keyboard.name='Study_keyboard';keyboard.position.set(-5*monitorPitch+(layout?.keyX??0),0,9*monitorPitch+(layout?.keyZ??0));
  keyboard.rotation.y=layout?.keyYaw??0;
  const mouse=buildCachedVoxelMesh('study_mouse_'+(mouseFinish?.shell??accent??'classic'),9,4,13,monitorPitch,v=>{
    fillBevelLayer(v,0,8,0,2,0,12,mouseFinish?.shell??edge,2);
    fillBevelLayer(v,1,7,3,3,1,9,mouseFinish?.accent??(accent===undefined?aluminium:graphite),2);
    v.fillBox(4,3,2,4,3,5,accent??graphite);
  },true,'srgb');
  mouse.name='Study_mouse';mouse.position.set(24.5*monitorPitch+(layout?.mouseX??0),0,10.5*monitorPitch+(layout?.mouseZ??0));
  mouse.rotation.y=layout?.mouseYaw??0;
  return {mount,keyboard,mouse};
}

function tower(){
  const mesh=buildCachedVoxelMesh('study_tower_compact',27,60,49,.011,v=>{
    for(const x of [2,21])for(const z of [3,41])v.fillBox(x,0,z,x+3,2,z+4,0x2d3336);
    fillBevelLayer(v,0,26,2,59,0,48,0x50595c,2);
    v.fillBox(1,3,2,1,57,44,0x414a4c);
    v.fillBox(0,5,3,0,56,43,0x566166);
    v.fillBox(26,5,3,26,56,43,0x566166);
    // Recess the intake behind the front slats. The grille casts its own shadows.
    v.carveBox(3,5,46,23,45,48);
    v.fillBox(3,5,45,23,45,45,0x222b2d);
    for(let y=7;y<=44;y+=3)v.fillBox(3,y,47,23,y,48,0x536164);
    for(let z=10;z<35;z+=3)v.fillBox(5,59,z,20,59,z,0x344143);
    // Front I/O sits above the intake; the side panel has two captive screws.
    v.fillBox(4,51,48,9,52,48,0x20292b);
    v.fillBox(12,51,48,17,52,48,0x20292b);
    v.fillBox(20,54,48,22,56,48,0x9fb6ad);
    for(const y of [7,54])v.set(0,y,4,0xa1a9a5);
  },true,'srgb');
  mesh.name='Study_tower';
  mesh.position.set(1.24,0,-.11);
  return mesh;
}

// Key widths are measured in individual voxels including a one-voxel gutter.
// Rows follow a compact ANSI layout with Esc, stepped modifiers and an inverted T.
const notebookRows=[
  [6,5,5,5,5,5,5,5,5,5,5,5,5,5,8],
  [6,6,6,6,6,6,6,6,6,6,6,6,6,12],
  [9,6,6,6,6,6,6,6,6,6,6,6,6,9],
  [11,6,6,6,6,6,6,6,6,6,6,6,13],
  [14,6,6,6,6,6,6,6,6,6,6,16],
  [7,6,7,8,32,8,7],
];
function notebookDeck(finish?:typeof workstationFinishes[number]){
  return buildCachedVoxelMesh('study_notebook_unibody_'+(finish?.shell??'silver'),112,10,76,notebookPitch,v=>{
    for(const z of [5,69])v.fillBox(9,0,z,102,0,z+1,graphite);
    fillBevelLayer(v,2,109,1,2,2,73,0x747f84,3);
    fillBevelLayer(v,0,111,3,4,0,75,finish?.accent??0xa1abad,3);
    fillBevelLayer(v,0,111,5,5,0,74,finish?.shell??0xc2c9c9,3);
    v.fillBox(45,4,74,66,4,75,0x808b8e);
    v.fillBox(9,5,11,102,5,47,0x7c878b);
    for(const [row,widths] of notebookRows.entries()){
      let x=11;
      const z=row===0?12:13+row*5;
      for(const width of widths){
        const front=z+(row===0?2:3);
        v.fillBox(x,6,z,x+width-2,6,front,0x3b444b);
        if(width<16)v.set(x+1,6,z+1,0x8b9699);
        x+=width;
      }
    }
    v.fillBox(96,6,12,100,6,15,0x4b5458);
    v.fillBox(97,6,13,99,6,14,0x727f81);
    for(const [x,z] of [[87,43],[92,40],[92,43],[97,43]])v.fillBox(x,6,z,x+3,6,z+1,0x40494e);
    for(const x of [4,6,105,107])for(let z=13;z<43;z+=3)v.set(x,5,z,0x717e82);
    // Inset glass touchpad with a hairline perimeter and flush palm rests.
    fillBevelLayer(v,34,75,5,5,50,70,0x7e8b8f,1);
    fillBevelLayer(v,35,74,5,5,51,69,finish?.accent??0xb3bec0,1);
    for(const x of [10,92]){
      v.fillBox(x,6,4,x+9,8,7,0x667378);
      v.fillBox(x+1,8,4,x+8,8,6,0xb0babc);
    }
    for(const z of [16,25])v.fillBox(0,3,z,0,4,z+4,0x354247);
    v.fillBox(111,3,28,111,4,36,0x3c464c);
    v.set(111,4,54,0xc1dfc9);
  },true,'srgb');
}

export function createStudyComputer(kind:StudyComputerKind,accent?:number,layout?:WorkstationAppearance){
  const computer=new THREE.Group(),laptop=kind==='laptop';
  computer.name='Study_computer';computer.userData.studyComputer=kind;computer.userData.skipStaticMerge=true;
  const pitch=laptop?notebookPitch:monitorPitch;
  const width=laptop?112:67,height=laptop?73:38,depth=laptop?3:4;
  const lidBase=laptop?7.5:10;
  const finish=laptop&&layout?workstationFinishes[layout.notebook]:undefined;
  let displayParent=computer;
  if(laptop)computer.add(notebookDeck(finish));
  else{
    const {mount,keyboard,mouse}=desktopPeripherals(accent,layout);
    computer.add(mount,keyboard,mouse,tower());displayParent=mount;
    mount.position.set(layout?.screenX??0,0,layout?.screenZ??0);mount.rotation.y=layout?.screenYaw??0;
  }
  const lid=new THREE.Group();
  lid.name='Study_display_lid';
  lid.position.set(0,lidBase*pitch,(laptop?-32:-14)*pitch);
  lid.rotation.x=laptop?-.21:0;
  const casing=buildCachedVoxelMesh('study_display_'+kind+'_'+(finish?.shell??'classic'),width,height,depth,pitch,v=>{
    fillBevelLayer(v,0,width-1,0,height-1,0,depth-1,laptop?0x3a4349:0x384649,1);
    if(laptop){
      v.fillBox(1,1,0,width-2,height-2,0,finish?.shell??0xa7b2b6);
      v.fillBox(7,1,2,width-8,2,2,0x596267);
      v.set(width/2,height-2,2,0x101e27);
      v.set(width/2+1,height-2,2,0x586e77);
    }else{
      v.fillBox(2,1,3,width-3,2,3,0x525e5e);
      v.set(width>>1,height-1,3,0x142022);v.set(width-5,1,3,0x84ac91);
      for(let x=5;x<width-4;x+=3)v.set(x,4,0,0x1c2829);
    }
  },true,'srgb');
  lid.add(casing);
  const glassHeight=height-(laptop?7:5);
  const glass=new THREE.Mesh(new THREE.PlaneGeometry((width-4)*pitch,glassHeight*pitch),sleeping);
  glass.position.set(0,((laptop?4:3)+glassHeight/2)*pitch,depth*pitch/2+.001);
  glass.name='Study_display_glass';lid.add(glass);displayParent.add(lid);
  return computer;
}
const idleMaterials=new WeakMap<THREE.Mesh,THREE.Material|THREE.Material[]>();
export function setStudyDisplayAwake(screen:THREE.Mesh,lit:boolean){
  if(lit&&!awake.map&&typeof Image!=='undefined'){
    const wallpaper=new THREE.TextureLoader().load('/sprites/desk-wallpaper.png');
    wallpaper.colorSpace=THREE.SRGBColorSpace;
    wallpaper.magFilter=THREE.NearestFilter;
    awake.color.setHex(0xffffff);awake.map=wallpaper;awake.toneMapped=false;awake.needsUpdate=true;
  }
  if(lit){
    if(screen.material!==awake)idleMaterials.set(screen,screen.material);
    screen.material=awake;
  }else if(screen.material===awake){
    screen.material=idleMaterials.get(screen)??sleeping;
    idleMaterials.delete(screen);
  }
}
