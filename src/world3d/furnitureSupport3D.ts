import {Box3,Mesh,Raycaster,Vector3,type Group,type Object3D} from 'three';

/** The mesh supplies the actual upward faces. The lateral body ends at the usable
 * surface, even when the same furnishing includes a headboard or monitor. */
export function setFurnitureSupport(group:Group,surface:Object3D,bodyHeight:number):Group {
  group.userData.furnitureBodyHeight=bodyHeight;
  surface.userData.furnitureSupport=true;
  surface.userData.skipStaticMerge=true;
  return group;
}

/** Solid furnishings contribute their fixed geometry unless the model specifies
 * a dedicated support, as a desk with a monitor does. Moving doors are excluded
 * by default; a load-bearing lid can opt back in. */
export function furnitureSurfaces(object:Object3D):Object3D[] {
  const declared:Object3D[]=[],fixed:Object3D[]=[];
  function visit(part:Object3D){
    if(part.userData.noGround)return;
    if(part.userData.furnitureSupport){declared.push(part);return}
    if(part.userData.movable&&!part.userData.walkableMovingPart)return;
    if(part instanceof Mesh)fixed.push(part);
    for(const child of part.children)visit(child);
  }
  visit(object);
  return declared.length?declared:fixed;
}

/** Estimate the main body of an unannotated fixture from the top under its
 * footprint. A tap, desk lamp or single tall post should not raise every side.
 * Call during placement with the fixture and bounds in the same world space. */
export function estimateFurnitureHeight(bounds:Box3,surfaces:Object3D[]):number {
  const heights:number[]=[];
  const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0));
  for(const fx of [.2,.5,.8])for(const fz of [.2,.5,.8]){
    ray.ray.origin.set(bounds.min.x+(bounds.max.x-bounds.min.x)*fx,bounds.max.y+.01,
      bounds.min.z+(bounds.max.z-bounds.min.z)*fz);
    const hit=ray.intersectObjects(surfaces,false)[0];
    if(hit)heights.push(hit.point.y-bounds.min.y);
  }
  heights.sort((a,b)=>a-b);
  return heights[Math.floor(heights.length/2)]??(bounds.max.y-bounds.min.y);
}
