import * as THREE from 'three';
import { mergeStaticMeshesInGroup3D } from './mergeStaticMeshes3D';
import { addVoxelBox } from './voxelProps3D';
import type { TownCollider } from './townTypes';
import type { DemoCurtain } from './windowCurtains3D';

export type WindowMechanism = 'sliding' | 'casement' | 'awning';
export interface DemoWindow {
 id:string; label:string; x:number; y:number; z:number; radius:number;
 mechanism:WindowMechanism; curtain:DemoCurtain; getOpen:()=>boolean; toggle:()=>void; tick:(dt:number)=>void;
 markerObject?:THREE.Object3D; colliders?:TownCollider[];
}

const KEY='pixel-world-demo-window-state-v1';
function readState():Record<string,boolean>{try{return JSON.parse(localStorage.getItem(KEY)??'{}')}catch{return {}}}

/** The open pane's collider follows its state; the fixed sliding pane remains solid. */
export function createInteractiveWindow(id:string,width:number,height:number,mechanism:WindowMechanism,glass:THREE.Material,frame:THREE.Material,colliders:TownCollider[],awningDirection=1){
 const group=new THREE.Group();group.userData.noGround=true;group.userData.skipStaticMerge=true;
 const thickness=.1;
 for(const x of [-width/2,width/2])addVoxelBox(group,thickness,height,thickness,frame,x,0,0);
 for(const y of [0,height-.1])addVoxelBox(group,width,.1,thickness,frame,0,y,0);
 mergeStaticMeshesInGroup3D(group,undefined,true);
 const makePane=(w:number,h:number)=>{const pane=new THREE.Group();
  const glazing=new THREE.Mesh(new THREE.BoxGeometry(w-.12,h-.12,.045),glass);glazing.position.y=h/2;pane.add(glazing);
  for(const x of [-w/2+.05,w/2-.05])addVoxelBox(pane,.1,h,.09,frame,x,0,0);
  for(const y of [0,h-.1])addVoxelBox(pane,w,.1,.09,frame,0,y,0);
  mergeStaticMeshesInGroup3D(pane,undefined,true);
  return pane;
 };
 let update:(progress:number)=>void;
 if(mechanism==='sliding'){
  const moving=makePane(width/2,height),fixed=makePane(width/2,height);group.add(moving,fixed);
  fixed.position.set(width/4,0,-.055);moving.position.set(-width/4,0,.055);
  update=t=>{moving.position.x=-width/4+width/2*t;colliders[0].disabled=t>.98};
 }else if(mechanism==='casement'){
  const left=new THREE.Group(),right=new THREE.Group();left.position.x=-width/2;right.position.x=width/2;
  const lp=makePane(width/2,height),rp=makePane(width/2,height);lp.position.x=width/4;rp.position.x=-width/4;left.add(lp);right.add(rp);group.add(left,right);
  update=t=>{left.rotation.y=t*1.2;right.rotation.y=-t*1.2;colliders.forEach(c=>c.disabled=t>.98)};
 }else{
  const hinge=new THREE.Group(),pane=makePane(width,height);hinge.position.y=height;pane.position.y=-height;hinge.add(pane);group.add(hinge);
  update=t=>{hinge.rotation.x=t*.9*awningDirection;colliders.forEach(c=>c.disabled=t>.98)};
 }
 let open=readState()[id]===true,progress=open?1:0;update(progress);
 const toggle=()=>{open=!open;try{const saved=readState();saved[id]=open;localStorage.setItem(KEY,JSON.stringify(saved))}catch{/* storage unavailable */}};
 const tick=(dt:number)=>{const target=open?1:0;progress=THREE.MathUtils.clamp(progress+Math.sign(target-progress)*Math.min(Math.abs(target-progress),dt*2.5),0,1);update(progress)};
 return {group,toggle,tick,getOpen:()=>open};
}
