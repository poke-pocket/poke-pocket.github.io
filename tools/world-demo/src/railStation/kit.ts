import * as THREE from 'three';
import { makeObbCollider, type TownCollider } from '../../../../src/world3d/townTypes';
import { pixelSign } from '../plaza/signs';
import {registerDemoSeat} from '../demoSeats';
import { masonryFinish } from '../plaza/finishes';

export const color = {
  brick: 0xaf644b, darkBrick: 0x894d3d, sandstone: 0xe0bd8b, cream: 0xffe7b5,
  iron: 0x294847, teal: 0x32766f, seam: 0x609188, mint: 0x9abdb0, brass: 0xdbab60,
  timber: 0xb87847, slate: 0x56645d, rubber: 0x343e3b, glass: 0x87b5b6,
  lamp: 0xffdd96, tile: 0xe4dac3, track: 0x8e8275, safety: 0xe0b24f,
};
export type Section = THREE.Group;
export function group(parent: Section, name: string) {
  const node = new THREE.Group();
  node.name = name;
  parent.add(node);
  return node;
}
export function bounds([minX,minZ,maxX,maxZ]: number[]) {
  return { minX,minZ,maxX,maxZ };
}
export function solidSpans(from: number, to: number, openings: number[][]) {
  const spans: number[][] = [];
  let cursor = from;
  for (const [a,b] of openings) {
    if (a > cursor) spans.push([cursor,a]);
    cursor = b;
  }
  if (to > cursor) spans.push([cursor,to]);
  return spans;
}
export class StationKit {
  readonly root = new THREE.Group();
  readonly ground: THREE.Mesh[] = [];
  readonly colliders: TownCollider[] = [];
  readonly cameraSolids: { box: TownCollider; owner: Section }[] = [];
  private cube = new THREE.BoxGeometry(1,1,1);
  private solid = new THREE.MeshLambertMaterial();
  private masonry = masonryFinish(false);
  private glow = new THREE.MeshBasicMaterial({toneMapped: false});
  private glass = new THREE.MeshLambertMaterial({transparent: true, opacity: .54, depthWrite: false});
  private batches = new Map<Section, Map<THREE.Material, {matrices: THREE.Matrix4[]; colors: THREE.Color[]}>>();
  private clearGlass = new THREE.MeshLambertMaterial({color:0xe4f7f1,transparent:true,opacity:.13,depthWrite:false});
  private pose = new THREE.Object3D();
  private floors = new Map<number, THREE.MeshLambertMaterial>();

  // All heights are measured to the underside. Fully solid fixtures get one
  // footprint, independent of the number of small blocks in their appearance.
  box(owner: Section, x: number, y: number, z: number, w: number, h: number, d: number, tint: number,
      finish: 'solid'|'brick'|'glass'|'clearGlass'|'lit' = 'solid', roll = 0) {
    const mat = {solid:this.solid, brick:this.masonry, glass:this.glass, clearGlass:this.clearGlass, lit:this.glow}[finish];
    let materials = this.batches.get(owner);
    if (!materials) this.batches.set(owner, materials = new Map());
    let batch = materials.get(mat);
    if (!batch) materials.set(mat, batch = {matrices:[], colors:[]});
    this.pose.position.set(x,y+h/2,z);
    this.pose.rotation.z = roll;
    this.pose.scale.set(w,h,d);
    this.pose.updateMatrix();
    batch.matrices.push(this.pose.matrix.clone());
    batch.colors.push(new THREE.Color(tint));
  }
  block(owner: Section, x: number,y: number,z: number,w: number,h: number,d: number, camera = false) {
    const c = makeObbCollider(x,z,w/2,d/2,0,h,'rail-station',y,y+h);
    // Axis-aligned footprints keep long, thin walls cheap in the map's spatial index.
    Object.assign(c,{minX:x-w/2,maxX:x+w/2,minZ:z-d/2,maxZ:z+d/2});
    this.colliders.push(c);
    if (camera) this.cameraSolids.push({box:c,owner});
    return c;
  }
  solidBox(owner:Section,x:number,y:number,z:number,w:number,h:number,d:number,tint:number){
    this.box(owner,x,y,z,w,h,d,tint);
    return this.block(owner,x,y,z,w,h,d);
  }
  slab(owner: Section, name: string, rect: number[], top: number, tint: number, thickness = .18) {
    const [a,b,c,d] = rect;
    let material = this.floors.get(tint);
    if (!material) this.floors.set(tint,material = new THREE.MeshLambertMaterial({color:tint}));
    const mesh = new THREE.Mesh(this.cube,material);
    mesh.name = name;
    mesh.position.set((a+c)/2,top-thickness/2,(b+d)/2);
    mesh.scale.set(c-a,thickness,d-b);
    mesh.receiveShadow = true;
    owner.add(mesh);
    this.ground.push(mesh);
    return mesh;
  }
  sign(owner: Section, label: string, x: number,y: number,z: number,w: number,h: number,
       angle = 0, background = '#244c4a') {
    const texture = typeof document === 'undefined' ? undefined : pixelSign(label,w,h,background);
    const material = new THREE.MeshBasicMaterial(texture ? {map:texture,toneMapped:false} : {color:background});
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w,h),material);
    mesh.name = label;
    mesh.position.set(x,y,z);
    mesh.rotation.y = angle;
    owner.add(mesh);
    return mesh;
  }
  light(owner: Section,x: number,y: number,z: number,intensity: number,range: number,nightOnly = false) {
    const light = new THREE.PointLight(0xffdbab,intensity,range,1.65);
    light.position.set(x,y,z);
    if (nightOnly) light.userData.nightIntensity = intensity;
    owner.add(light);
  }
  finish() {
    for (const [parent,materials] of this.batches) for (const [mat,batch] of materials) {
      const mesh = new THREE.InstancedMesh(this.cube,mat,batch.matrices.length);
      batch.matrices.forEach((m,i) => {mesh.setMatrixAt(i,m); mesh.setColorAt(i,batch.colors[i]);});
      mesh.name = parent.name + (mat === this.glow ? '灯面' : '体素');
      mesh.castShadow = mesh.receiveShadow = mat !== this.glass && mat !== this.clearGlass && mat !== this.glow;
      mesh.computeBoundingSphere();
      parent.add(mesh);
    }
    this.batches.clear();
    this.root.userData.groundSurfaces = this.ground;
    this.root.userData.demoColliders = this.colliders;
  }
}

export function bench(k:StationKit,g:Section,id:string,label:string,x:number,y:number,z:number,facing:'south'|'north',w=5.4) {
  const direction = facing === 'north' ? -1 : 1;
  for (const dx of [-w*.34,w*.34]) {
    k.solidBox(g,x+dx,y,z,.24,.82,1.22,color.iron);
    k.solidBox(g,x+dx,y+.82,z-direction*.48,.18,.98,.2,color.iron);
  }
  for (let i=0;i<4;i++) k.box(g,x,y+.78,z+direction*(-.48+i*.32),w,.20,.27,color.timber);
  for (let i=0;i<3;i++) k.box(g,x,y+1.1+i*.24,z-direction*.54,w,.19,.15,color.timber);
  for (const dx of [-w/2+.12,0,w/2-.12]) {
    k.solidBox(g,x+dx,y+.85,z+direction*.26,.13,.38,.13,color.iron);
    k.solidBox(g,x+dx,y+1.2,z,.16,.12,.84,color.brass);
  }
  // Closely spaced slats share a thin collider at their actual depth and height.
  k.block(g,x,y+.78,z,w,.20,1.23);
  k.block(g,x,y+1.10,z-direction*.54,w,.67,.15);
  // Each usable bay is between the outer arm and the central arm. Anchor on an actual seat slat.
  for(const [index,offset] of [-w/4,w/4].entries()){
    registerDemoSeat(k.root,{id:'rail-'+id+'-'+(index+1),label:label+' · '+(index+1)+' 号位',
      x:x+offset,y:y+.98,z:z-direction*.16,facing:direction<0?Math.PI:0,
      approachX:x+offset,approachZ:z+direction*1.70});
  }
}
