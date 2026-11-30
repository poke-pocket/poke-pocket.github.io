import * as THREE from 'three';
import { buildUnifiedWalkInBuilding3D } from '../../../src/utils/architecturalBuildings3D';
import { getGroundTex } from '../../../src/world3d/townGroundTextures';
import { makeObbCollider, type TownCollider } from '../../../src/world3d/townTypes';
import { createVoxelPottedPlant } from '../../../src/world3d/voxelProps3D';
import { attachShowcaseCutaways } from './architectureShowcase';
import type { StorefrontStyle } from '../../../src/world3d/storefrontSign3D';
import type { MartFeatures } from '../../../src/world3d/interiors/martFixtures3D';

/** A small open-air sunken shopping courtyard with a real stair and shop. */
export function buildSunkenPlaza(storefrontStyle:StorefrontStyle='friendly',posterWear=.35,martFeatures?:Partial<MartFeatures>,martShelfScale?:number): THREE.Group {
  const root = new THREE.Group(); root.name = '下沉商场';
  const colliders:TownCollider[]=[];
  root.userData.demoColliders=colliders; root.userData.demoDoors=[]; root.userData.demoInteractables=[]; root.userData.demoNpcs=[]; root.userData.previewCameraOccluders=[];
  const pavement=new THREE.MeshLambertMaterial({color:0xc4cbc3}),lower=new THREE.MeshLambertMaterial({color:0xa5b4ad});
  const stone=new THREE.MeshLambertMaterial({color:0x8c9a98}),rail=new THREE.MeshLambertMaterial({color:0x374e53});
  const light=new THREE.MeshBasicMaterial({color:0xffe6aa});
  const box=(name:string,w:number,h:number,d:number,x:number,y:number,z:number,mat:THREE.Material)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.name=name;m.position.set(x,y+h/2,z);m.receiveShadow=true;m.castShadow=true;root.add(m);return m};
  const wall=(name:string,w:number,h:number,d:number,x:number,y:number,z:number)=>{box(name,w,h,d,x,y,z,stone);colliders.push(makeObbCollider(x,z,w/2,d/2,0,h,'sunken-plaza',y-.1,y+h))};
  box('Sunken_courtyard_floor',32,.24,32,0,-4.24,0,lower);
  box('Upper_west_walk',24,.24,64,-28,-.24,0,pavement);
  box('Upper_east_walk',24,.24,64,28,-.24,0,pavement);
  box('Upper_south_walk',32,.24,16,0,-.24,-24,pavement);
  box('Upper_north_left',12.5,.24,8,-9.75,-.24,20,pavement);
  box('Upper_north_right',12.5,.24,8,9.75,-.24,20,pavement);
  box('Upper_north_walk',32,.24,8,0,-.24,28,pavement);
  wall('Retaining_west',.35,4,32,-16,-4,0); wall('Retaining_east',.35,4,32,16,-4,0);wall('Retaining_south',32,4,.35,0,-4,-16);
  wall('Retaining_north_left',12.5,4,.35,-9.75,-4,16);wall('Retaining_north_right',12.5,4,.35,9.75,-4,16);
  for(let i=0;i<16;i++){const z=24-(i+.5)*.5, top=-(i+1)*.25;box('Sunken_stair_tread',6.6,.26,.52,0,top-.26,z,pavement)}
  for(const side of [-1,1]){
    wall('Stair_sidewall',.22,4,8,side*3.5,-4,20);
    const handrail=box('Stair_handrail',.16,.18,Math.hypot(8,4),side*3.45,-1.14,20,rail);handrail.rotation.x=-Math.atan2(4,8);
    box('Courtyard_guard',.18,1.2,31.5,side*16,0,0,rail);
    colliders.push(makeObbCollider(side*16,0,.14,15.75,0,1.2,'sunken-plaza',-.2,1.2));
  }
  // A light gabled entrance marks the route down without covering the courtyard.
  for(const side of [-1,1]){
    for(const z of [23.8,28.2]){
      box('Plaza_entrance_post',.28,4.2,.28,side*4.7,0,z,rail);
      colliders.push(makeObbCollider(side*4.7,z,.14,.14,0,4.2,'sunken-plaza',-.1,4.2));
    }
    const roof=box('Plaza_gabled_entrance',Math.hypot(4.9,1.7),.22,5.2,side*2.45,4.95,26,stone);
    roof.rotation.z=-side*Math.atan2(1.7,4.9);
  }
  const paving=new THREE.Mesh(new THREE.CircleGeometry(4.2,24),new THREE.MeshLambertMaterial({color:0xb8c8bb}));paving.name='Round_courtyard_paving';paving.rotation.x=-Math.PI/2;paving.position.set(0,-3.985,7);root.add(paving);
  for(const side of [-1,1]){
    box('Courtyard_bench',4,.25,1,side*10,-3.15,9.5,new THREE.MeshLambertMaterial({color:0x986f4b}));
    for(const dx of [-1.5,1.5])box('Bench_support',.22,.85,.7,side*10+dx,-4,9.5,rail);
    colliders.push(makeObbCollider(side*10,9.5,2,.55,0,1,'sunken-plaza',-4.1,-2.9));
    const plant=createVoxelPottedPlant();plant.position.set(side*13,-4,12);root.add(plant);
    box('Courtyard_lamp_post',.22,4.4,.22,side*14.8,-4,-.5,rail);
    box('Courtyard_lamp',1,.2,.8,side*14.8,.4,-.5,light);
    // Two compact, wall-backed kiosks flank the open circulation spine.
    const counterMat=new THREE.MeshLambertMaterial({color:side<0?0x977657:0x708c86});
    box('Plaza_kiosk_counter',.55,1.25,3.4,side*11.8,-4,5.2,counterMat);
    colliders.push(makeObbCollider(side*11.8,5.2,.275,1.7,0,1.25,'sunken-plaza',-4.1,-2.75));
    box('Plaza_kiosk_shelf',.8,2.55,3.4,side*15.25,-4,5.2,counterMat);
    colliders.push(makeObbCollider(side*15.25,5.2,.4,1.7,0,2.55,'sunken-plaza',-4.1,-1.45));
    box('Plaza_kiosk_canopy',3.7,.18,3.8,side*13.5,-.45,5.2,side<0?new THREE.MeshLambertMaterial({color:0xc58d70}):new THREE.MeshLambertMaterial({color:0x76a495}));
    for(const z of [3.5,6.9]){
      box('Plaza_kiosk_front_support',.12,2.3,.12,side*11.8,-2.75,z,rail);
      box('Plaza_kiosk_rear_support',.12,1,.12,side*15.25,-1.45,z,rail);
    }
    for(let row=0;row<2;row++)for(let i=0;i<4;i++){
      box('Plaza_kiosk_goods',.42,.35,.48,side*14.77,-3.55+row*.82,4+i*.78,new THREE.MeshLambertMaterial({color:[0xe9bc6d,0x83ab85,0xd88671,0x8aacc5][(i+row)%4]}));
    }
  }
  // Leave a real rear service passage between the shop and retaining wall.
  const tex=getGroundTex(),shop=buildUnifiedWalkInBuilding3D({kind:'poke_mart',interiorId:'sunken-mart',townName:'Demo',lotX:0,lotZ:-6,localX:0,localY:-4,localZ:-6,baseWorldY:-4,rotY:0,width:24,depth:14,floorTex:tex.woodFloor,woodFloorTex:tex.woodFloor,signTex:tex.martSign,storefrontStyle,posterWear,martFeatures,martShelfScale});
  shop.shellGroup.name='下沉广场商店';root.add(shop.shellGroup);
  colliders.push(...shop.colliders);root.userData.demoDoors.push(...shop.autoDoors);root.userData.demoInteractables.push(...shop.interactPoints);root.userData.demoNpcs.push(...shop.npcs);
  shop.shellGroup.traverse(child=>{if(child.name==='Interior_partition_wall'||child.name==='Interior_door_lintel')root.userData.previewCameraOccluders.push(child)});
  attachShowcaseCutaways(root,[shop]);
  return root;
}
