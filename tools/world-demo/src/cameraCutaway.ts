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
/** Heights are in the same space. Start revealing just before the head reaches the slab. */
export function floorRevealOpacity(feetY:number, floorY:number, characterHeight:number, cameraY:number):number {
 const revealed=THREE.MathUtils.smoothstep(feetY,floorY-characterHeight*1.2,floorY);
 const overhead=THREE.MathUtils.smoothstep(cameraY,floorY-characterHeight*.12,floorY+characterHeight*.12);
 return THREE.MathUtils.lerp(1,revealed,overhead);
}
interface Entry {
 mesh:THREE.Mesh;
 original:THREE.Material|THREE.Material[];
 materials:THREE.Material[];
 alpha:number;
 originalVisible:boolean;
}

/** Copy materials only while an object is fading. Cutaways can overlap at walls and floor edges. */
export function createCutawayFader(){
 const entries=new Map<THREE.Mesh,Entry>();
 function restore(entry:Entry){
  entry.mesh.material=entry.original;
  entry.mesh.visible=entry.originalVisible;
  entry.materials.forEach(material=>material.dispose());
  entries.delete(entry.mesh);
 }
 function update(groups:Map<THREE.Object3D,number>,dt:number){
  const targets=new Map<THREE.Mesh,number>();
  for(const [object,target] of groups){
   if(target>=1)continue;
   object.traverse(node=>{
    if(!(node instanceof THREE.Mesh))return;
    targets.set(node,Math.min(targets.get(node)??1,target));
    if(entries.has(node))return;
    const original=node.material;
    const materials=(Array.isArray(original)?original:[original]).map(mat=>{
     const copy=mat.clone();
     copy.onBeforeCompile=mat.onBeforeCompile;
     copy.customProgramCacheKey=mat.customProgramCacheKey;
     return copy;
    });
    entries.set(node,{mesh:node,original,materials,alpha:1,originalVisible:node.visible});
    node.material=Array.isArray(original)?materials:materials[0];
   });
  }
  const blend=1-Math.exp(-Math.max(0,dt)*9);
  for(const entry of entries.values()){
   const target=targets.get(entry.mesh)??1;
   entry.alpha+=(target-entry.alpha)*blend;
   if(Math.abs(entry.alpha-target)<.002)entry.alpha=target;
   if(entry.alpha===1){restore(entry);continue}
   entry.mesh.visible=entry.originalVisible&&entry.alpha>.01;
   entry.materials.forEach((mat,i)=>{
    const base=Array.isArray(entry.original)?entry.original[i]:entry.original;
    const transparent=base.transparent||entry.alpha<.995;
    if(mat.transparent!==transparent){mat.transparent=transparent;mat.needsUpdate=true}
    mat.opacity=base.opacity*entry.alpha;
    mat.depthWrite=entry.alpha<.995?false:base.depthWrite;
   });
  }
 }
 return Object.assign(update,{clear:()=>entries.forEach(restore)});
}
