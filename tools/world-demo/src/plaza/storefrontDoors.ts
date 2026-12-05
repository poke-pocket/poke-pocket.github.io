import * as THREE from 'three';
import { updateProximityAutoDoors3D } from '../../../../src/utils/architecturalBuildings3D';
import { makeObbCollider,type ProximityAutoDoor3D } from '../../../../src/world3d/townTypes';
import { B1, PlazaGeometry } from './geometry';

export function addStorefrontDoor(g:PlazaGeometry,label:string,x:number,z:number,angle:number,width:number,base=B1,parent=g.plan,trackPanelsForCamera=false) {
  const frame=new THREE.Group();
  frame.name=label+'自动门';frame.position.set(x,base,z);frame.rotation.y=angle;parent.add(frame);
  const panelWidth=width/2,height=2.78,metal=0x526e69;
  g.part('自动门导轨',0,height,0,width+.08,.20,.22,metal,0,false,frame);
  const leaves=[-1,1].map(side=>{
    const leaf=new THREE.Group();leaf.position.set(side*width/4,0,.12);frame.add(leaf);
    g.mesh('自动门玻璃',0,.06,0,panelWidth-.06,height-.12,.04,g.glass,leaf);
    for(const edge of [-1,1])g.part('门扇立框',edge*(panelWidth/2-.024),0,0,.048,height,.072,metal,0,false,leaf);
    for(const level of [0,height-.07])g.part('门扇横档',0,level,0,panelWidth,.07,.075,metal,0,false,leaf);
    for(const level of [1.00,1.08])g.part('玻璃识别条',0,level,0,panelWidth-.06,.028,.044,0xe3d4ac,0,false,leaf);
    return leaf;
  });
  const c=Math.cos(angle),s=Math.sin(angle);
  const panels=trackPanelsForCamera?leaves.map(()=>{
    const box=makeObbCollider(0,0,panelWidth,.075,angle,2*height,undefined,2*base,2*(base+height));
    g.walls.push(box);return box;
  }):[];
  function slide(t:number){
    leaves.forEach((leaf,i)=>{
      leaf.position.x=(i?1:-1)*(width/4+t*panelWidth);
      const box=panels[i];if(!box)return;
      const cx=g.worldX(x+c*leaf.position.x+s*leaf.position.z),cz=g.worldZ(z-s*leaf.position.x+c*leaf.position.z);
      const rx=Math.abs(c)*panelWidth+Math.abs(s)*.075,rz=Math.abs(s)*panelWidth+Math.abs(c)*.075;
      Object.assign(box,{cx,cz,minX:cx-rx,maxX:cx+rx,minZ:cz-rz,maxZ:cz+rz});
    });
  }
  slide(0);
  const door:ProximityAutoDoor3D={label,mode:'auto',mechanism:'sliding',openT:0,worldX:g.worldX(x),worldZ:g.worldZ(z),worldY:2*base,
    triggerRadius:Math.hypot(width,2.8),collider:g.block(x,base,z,width,height,.12,angle,!trackPanelsForCamera),applyOpenT:slide};
  return {door,tick(actors:THREE.Vector3[],dt:number){
    const near=actors.filter(p=>{
      const dx=p.x-door.worldX,dz=p.z-door.worldZ;
      return Math.abs(dx*c-dz*s)<width+.35 && Math.abs(dx*s+dz*c)<2.8+(door.openT>.2?.6:0);
    });
    updateProximityAutoDoors3D([door],near,dt);
  }};
}
