import {Mesh,type Group,type Material} from 'three';

// Baking writes to the material shader. Shared apartment assets need a tower-local copy.
const byBuilding=new WeakMap<Group,Map<Material,Material>>();
export function prepareOfficeFixture(owner:Group,object:Group){
  const copies=byBuilding.get(owner)??new Map<Material,Material>();
  byBuilding.set(owner,copies);
  const local=(original:Material)=>{
    const existing=copies.get(original);if(existing)return existing;
    const copy=original.clone();copy.onBeforeCompile=original.onBeforeCompile;
    copy.customProgramCacheKey=original.customProgramCacheKey;copies.set(original,copy);return copy;
  };
  object.traverse(node=>{
    if(node instanceof Mesh)node.material=Array.isArray(node.material)?node.material.map(local):local(node.material);
  });
}

