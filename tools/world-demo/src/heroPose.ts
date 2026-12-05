import * as THREE from 'three';
import {sampleHumanWalkFrame} from './characterSprites3D';

export function createHeroAnimator(hero:THREE.Mesh<THREE.BufferGeometry,THREE.MeshBasicMaterial>,frames:Record<string,THREE.CanvasTexture>){
  const heading=new THREE.Vector2(0,-1),right=new THREE.Vector3();
  const standing=hero.geometry;
  const lying=new THREE.PlaneGeometry(1,1,1,3);
  // Lift the head and shoulders onto the pillow. In bed space local Z points upward.
  const body=lying.attributes.position;
  for(let i=0;i<2;i++)body.setZ(i,.18);
  // Keep the hips over the cushion, then project the shins past its front edge.
  // Camera rotation changes the billboard, but the bend stays in the seat's direction.
  const sitting=new THREE.PlaneGeometry(1,1,1,3);
  const vertices=sitting.attributes.position,uv=sitting.attributes.uv;
  const rows=[0,43,47,56],heights=[45,3,2,-12];
  for(let i=0;i<vertices.count;i++)uv.setY(i,1-rows[Math.floor(i/2)]/56);
  let phase=0;
  return (camera:THREE.Camera,move:{x:number;z:number},dt:number,seatFacing?:number,seatDepth=.8,inBed=false)=>{
    if(inBed&&seatFacing!==undefined){
      hero.geometry=lying;
      hero.rotation.set(-Math.PI/2,seatFacing,0,'YXZ');
      hero.material.map=frames.down_idle0;
      return;
    }
    const walking=move.x!==0||move.z!==0;
    if(seatFacing!==undefined)heading.set(Math.sin(seatFacing),Math.cos(seatFacing));
    else if(walking)heading.set(move.x,move.z).normalize();
    phase+=dt*(walking?10:1);

    // Only the horizontal camera axes select the art. The sprite stands upright on its feet.
    right.set(1,0,0).applyQuaternion(camera.quaternion);
    hero.rotation.set(0,Math.atan2(-right.z,right.x),0);
    const forward=heading.x*right.z-heading.y*right.x;
    const sideways=heading.x*right.x+heading.y*right.z;
    if(seatFacing!==undefined){
      for(let i=0;i<vertices.count;i++){
        const row=Math.floor(i/2),edge=i%2-.5;
        // Across a three-quarter view, keep both knees ahead of the cushion.
        const skew=sideways*edge*hero.scale.x*forward*forward;
        const extension=row<2 ? .18*seatDepth : 1.18*seatDepth-skew;
        vertices.setXYZ(i,edge+sideways*extension/hero.scale.x,heights[row]/56,-forward*extension/hero.scale.z);
      }
      vertices.needsUpdate=true;
      sitting.computeBoundingSphere();
      hero.geometry=sitting;
      const dir=Math.abs(forward)>=Math.abs(sideways)?(forward>0?'up':'down'):(sideways>0?'right':'left');
      hero.material.map=frames[dir+'_sit'];return;
    }
    hero.geometry=standing;
    hero.material.map=sampleHumanWalkFrame(frames,forward,sideways,phase,walking);
  };
}
