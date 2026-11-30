import * as THREE from 'three';
import { getFacadePlasterTexture } from './facadeMaterials3D';

const VILLA_MATS = {
  wallA: new THREE.MeshLambertMaterial({ color: 0xe3dbca }),
  wallB: new THREE.MeshLambertMaterial({ color: 0xdce4e0 }),
  roofA: new THREE.MeshLambertMaterial({ color: 0x704c41 }),
  roofB: new THREE.MeshLambertMaterial({ color: 0x455761 }),
  frame: new THREE.MeshLambertMaterial({ color: 0x333c42 }),
  glass: new THREE.MeshLambertMaterial({ color: 0x8db7be, transparent: true, opacity: 0.65, depthWrite: false }),
  wood: new THREE.MeshLambertMaterial({ color: 0x80624d }),
};
const UNIT_BOX = new THREE.BoxGeometry(1, 1, 1);

/** A detached suburban house. Dimensions are local to the lot; the game supplies collision. */
export function buildVilla3D(width:number, depth:number, variant:number): {group:THREE.Group;totalHeight:number} {
  const group=new THREE.Group();
  const w=width*.84,d=depth*.82,h=10.8;
  const wall=variant%2?VILLA_MATS.wallA:VILLA_MATS.wallB;
  const texture=getFacadePlasterTexture();
  if(wall.map!==texture){wall.map=texture;wall.needsUpdate=true;}
  const roof=variant%2?VILLA_MATS.roofA:VILLA_MATS.roofB;
  const {frame,glass,wood}=VILLA_MATS;
  const box=(x:number,y:number,z:number,bw:number,bh:number,bd:number,mat:THREE.Material)=>{const m=new THREE.Mesh(UNIT_BOX,mat);m.scale.set(bw,bh,bd);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;group.add(m);return m};
  const lowerH=5.65, upperW=w*.92, upperD=d*.92, upperZ=-(d-upperD)*.5;
  const upperFront=upperZ+upperD*.5;
  // A setback upper storey creates a readable porch and balcony volume.
  box(0,lowerH*.5,0,w,lowerH,d,wall).name='Villa_lower_volume';
  box(0,(h+lowerH)*.5,upperZ,upperW,h-lowerH,upperD,wall).name='Villa_upper_volume';
  // A recessed-looking entrance bay and pale stone base break up the street face.
  const stone=new THREE.MeshLambertMaterial({color:variant%2?0xb4a99a:0xaab7b3});
  box(0,.33,d*.5+.04,w,.66,.12,stone);
  box(0,lowerH,0,w+.12,.24,d+.12,stone);
  box(-w*.22,3.1,d*.5+.05,w*.36,6.2,.10,wood);
  // Two pitched roof planes and a projecting porch distinguish the silhouette.
  const rise=3.1, slope=Math.hypot(upperD*.5,rise),angle=Math.atan2(rise,upperD*.5);
  for(const side of [-1,1]){const slab=box(0,h+rise*.5,upperZ+side*upperD*.25,upperW+1.2,.5,slope+.6,roof);slab.rotation.x=side*angle}
  // Close the roof ends and articulate the eaves instead of leaving a thin floating slab.
  for(const side of [-1,1]){
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute([side*(upperW*.5-.04),h,upperZ-upperD*.5,side*(upperW*.5-.04),h,upperZ+upperD*.5,side*(upperW*.5-.04),h+rise,upperZ],3));
    g.computeVertexNormals();
    const gable=new THREE.Mesh(g,new THREE.MeshLambertMaterial({color:variant%2?0xe3dbca:0xdce4e0,side:THREE.DoubleSide}));gable.name='Villa_roof_gable';group.add(gable);
    box(0,h+.08,upperZ+side*(upperD*.5+.12),upperW+1.0,.25,.22,frame);
  }
  box(w*.25,h+rise*.66,-d*.18,1.4,2.0,1.3,stone);
  box(-w*.22,5.5,d*.5+1,w*.38,.38,2.8,roof);
  for(const x of [-w*.37,-w*.07])box(x,2.7,d*.5+2,.25,5.4,.25,wood);
  box(-w*.22,2.55,d*.5+.13,2.4,5.1,.18,frame);
  box(-w*.22,2.55,d*.5+.24,2.12,4.82,.08,wood);
  box(-w*.22,3.45,d*.5+.30,1.35,1.35,.08,glass);
  box(-w*.22+.75,2.25,d*.5+.34,.10,.24,.10,stone);
  const panes=(y:number,z:number)=>{for(const x of [-w*.30,0,w*.30]){if(y<5&&x<0)continue;box(x,y,z,w*.19,2.4,.16,frame);box(x,y,z+.10,w*.19-.24,2.16,.08,glass);box(x,y,z+.16,.1,2.2,.09,frame);box(x,y-.04,z+.16,w*.19,.1,.09,frame)}};
  panes(3,d*.5+.08);panes(8,upperFront+.08);
  for(const y of [3,8]) for(const x of [-w*.30,0,w*.30]){
    if(y<5&&x<0)continue;
    box(x,y-1.27,(y<5?d*.5:upperFront)+.21,w*.19+.25,.16,.35,stone);
  }
  // Side windows and corner downpipes keep the house readable from oblique views.
  for(const side of [-1,1]){
    for(const y of [3.2,8]) for(const z of [-d*.23,d*.23]){
      const sideX=side*((y<5?w:upperW)*.5);
      const sideZ=y<5?z:upperZ+z*(upperD/d);
      box(sideX+side*.07,y,sideZ,.14,2.35,d*.16,frame);
      box(sideX+side*.16,y,sideZ,.06,2.10,d*.16-.25,glass);
      box(sideX+side*.20,y,sideZ,.08,.10,d*.16,frame);
    }
    box(side*(w*.5+.06),lowerH*.5,-d*.40,.14,lowerH,.14,frame);
  }
  box(w*.23,5.85,d*.5+1.1,w*.32,.3,2.1,roof);
  for(const x of [w*.08,w*.38])box(x,6.45,d*.5+2.05,.12,1.2,.12,frame);
  box(w*.23,7.05,d*.5+2.05,w*.31,.12,.12,frame);
  for(let i=1;i<5;i++) box(w*.08+(w*.30*i/5),6.45,d*.5+2.05,.08,1.2,.08,frame);
  return {group,totalHeight:h+rise+.5};
}
