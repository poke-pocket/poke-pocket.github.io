import * as THREE from 'three';

type WallSide='front'|'back'|'left'|'right';
/** First boundary hit by the ray from an occupant toward the camera, in local space. */
export function cameraFacingWall(player:THREE.Vector3,camera:THREE.Vector3,bounds:{minX:number;maxX:number;minZ:number;maxZ:number}):WallSide|null {
 const dx=camera.x-player.x,dz=camera.z-player.z;
 const tx=dx>1e-5?(bounds.maxX-player.x)/dx:dx< -1e-5?(bounds.minX-player.x)/dx:Infinity;
 const tz=dz>1e-5?(bounds.maxZ-player.z)/dz:dz< -1e-5?(bounds.minZ-player.z)/dz:Infinity;
 if(tx===Infinity&&tz===Infinity)return null;
 return tx<tz?(dx>0?'right':'left'):(dz>0?'front':'back');
}
interface Entry {mesh:THREE.Mesh;materials:THREE.Material[];base:{opacity:number;transparent:boolean;depthWrite:boolean}[];alpha:number;originalVisible:boolean}
/** Independent material copies prevent fading one wall from changing other buildings or furniture. */
export function createCutawayFader(){
 const entries=new Map<THREE.Mesh,Entry>();
 return (groups:Map<THREE.Object3D,number>,dt:number)=>{
  const targets=new Map<THREE.Mesh,number>();
  for(const [object,target] of groups)object.traverse(node=>{
   const mesh=node as THREE.Mesh;if(!mesh.isMesh||!mesh.material)return;
   targets.set(mesh,Math.min(targets.get(mesh)??1,target));
   if(!entries.has(mesh)){
    const original=Array.isArray(mesh.material)?mesh.material:[mesh.material];
    const copies=original.map(mat=>{const copy=mat.clone();copy.onBeforeCompile=mat.onBeforeCompile;copy.customProgramCacheKey=mat.customProgramCacheKey;return copy});
    mesh.material=Array.isArray(mesh.material)?copies:copies[0];
    entries.set(mesh,{mesh,materials:copies,base:original.map(m=>({opacity:m.opacity,transparent:m.transparent,depthWrite:m.depthWrite})),alpha:1,originalVisible:mesh.visible});
   }
  });
  const blend=1-Math.exp(-Math.max(0,dt)*9);
  for(const entry of entries.values()){
   const target=targets.get(entry.mesh)??1;entry.alpha+= (target-entry.alpha)*blend;
   if(Math.abs(entry.alpha-target)<.002)entry.alpha=target;
   entry.mesh.visible=entry.originalVisible&&entry.alpha>.01;
   entry.materials.forEach((mat,i)=>{const base=entry.base[i],faded=entry.alpha<.995,transparent=base.transparent||faded;if(mat.transparent!==transparent){mat.transparent=transparent;mat.needsUpdate=true}mat.opacity=base.opacity*entry.alpha;mat.depthWrite=faded?false:base.depthWrite;});
  }
 };
}
