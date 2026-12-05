import * as THREE from 'three';

/** Return the first drawn surface, including transparent glazing that physically separates rooms. */
export function firstPickSurface(ray:THREE.Raycaster,roots:THREE.Object3D[],fromPlayer=false){
 return ray.intersectObjects(roots,true).find(hit=>{
  const mesh=hit.object as THREE.Mesh;
  if(!mesh.isMesh)return false;
  if(fromPlayer&&mesh.userData.blocksInteraction)return true;
  for(let node:THREE.Object3D|null=mesh;node;node=node.parent)if(!node.visible)return false;
  const material=Array.isArray(mesh.material)?mesh.material[hit.face?.materialIndex??0]:mesh.material;
  return material.visible&&material.opacity>.01;
 });
}

export function ownsSurface(roots:readonly THREE.Object3D[],hit:THREE.Object3D):boolean{
 for(let node:THREE.Object3D|null=hit;node;node=node.parent)if(roots.includes(node))return true;
 return false;
}

/** Test the physical panels even during a visual wall or cabinet cutaway. */
export function furniturePartBlocked(ray:THREE.Raycaster,eye:THREE.Vector3,target:THREE.Vector3,body:THREE.Object3D,panels:readonly THREE.Object3D[],tolerance:number){
 ray.ray.origin.copy(eye);
 ray.ray.direction.subVectors(target,eye);
 ray.far=ray.ray.direction.length()-tolerance;
 if(ray.far<=0)return false;
 ray.ray.direction.normalize();
 const hit=ray.intersectObject(body,true)[0];
 return !!hit&&!ownsSurface(panels,hit.object);
}
