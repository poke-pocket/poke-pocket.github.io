import * as THREE from 'three';
import { mergeStaticMeshesInGroup3D } from './mergeStaticMeshes3D';
import { addVoxelBox } from './voxelProps3D';

export interface DemoCurtain {
 id:string; label:string; x:number; y:number; z:number; radius:number;
 group?:THREE.Object3D;
 roller?:boolean;
 picksInstance?:(object:THREE.Object3D,index?:number)=>boolean;
 canInteract?:(x:number,z:number)=>boolean;
 getOpen:()=>number; setOpen:(value:number)=>void;
}
const KEY='pixel-world-demo:curtains:v1';
function readSaved():Record<string,number>{try{const v=JSON.parse(localStorage.getItem(KEY)??'{}');return v&&typeof v==='object'?v:{}}catch{return {}}}

/** 0 = closed; 100 = fully open. Each window owns its own saved state. */
export function createCurtain(id:string,width:number,height:number):{group:THREE.Group;getOpen:()=>number;setOpen:(value:number)=>void}{
 const group=new THREE.Group();group.name='Window_curtain';group.userData.noGround=true;
 const fabric=new THREE.MeshLambertMaterial({color:0xd9c7a9}),fold=new THREE.MeshLambertMaterial({color:0xb9a586}),rod=new THREE.MeshLambertMaterial({color:0x796d5e});
 addVoxelBox(group,width+.3,.12,.12,rod,0,height+.06,0);
 const half=width/2,left=new THREE.Group(),right=new THREE.Group();group.add(left,right);
 for(const panel of [left,right]){
  addVoxelBox(panel,half,height,.12,fabric,0,0,0);
  for(let i=0;i<5;i++)addVoxelBox(panel,.055,height-.08,.055,fold,-half/2+half*(i+.5)/5,.04,.08);
  mergeStaticMeshesInGroup3D(panel,undefined,true);
 }
 let open=50;
 const setOpen=(value:number)=>{
  open=Math.max(0,Math.min(100,Number.isFinite(value)?value:50));const scale=.08+.92*(1-open/100);
  left.scale.x=right.scale.x=scale;left.position.x=-width/2+half*scale/2;right.position.x=width/2-half*scale/2;
  try{const saved=readSaved();saved[id]=open;localStorage.setItem(KEY,JSON.stringify(saved))}catch{/* storage can be unavailable */}
 };
 const saved=readSaved()[id];setOpen(typeof saved==='number'?saved:50);
 return {group,getOpen:()=>open,setOpen};
}
