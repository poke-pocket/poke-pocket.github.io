import * as THREE from 'three';
import {expect,it} from 'vitest';
import {createHeroAnimator} from './heroPose';

it('keeps seated knees toward the aisle during an orbit and restores standing artwork on exit',()=>{
  const frames:Record<string,THREE.CanvasTexture>={};
  for(const dir of ['up','right','down','left'])frames[dir+'_sit']=new THREE.CanvasTexture(undefined);
  frames.down_idle0=new THREE.CanvasTexture(undefined);
  const standing=new THREE.PlaneGeometry(1,1).translate(0,.5,0),hero=new THREE.Mesh(standing,new THREE.MeshBasicMaterial());
  hero.scale.set(2.55,2.85,1);
  const camera=new THREE.PerspectiveCamera(),animate=createHeroAnimator(hero,frames);
  for(const [i,dir] of ['down','left','up','right'].entries()){
    camera.rotation.set(-.4,i*Math.PI/2,0,'YXZ');
    animate(camera,{x:0,z:0},.016,0);
    expect(hero.material.map).toBe(frames[dir+'_sit']);
    const pos=hero.geometry.attributes.position;
    const hip=hero.localToWorld(new THREE.Vector3().fromBufferAttribute(pos,2));
    const knee=hero.localToWorld(new THREE.Vector3().fromBufferAttribute(pos,4));
    expect(knee.y).toBeGreaterThan(hero.position.y);
    const foot=hero.localToWorld(new THREE.Vector3().fromBufferAttribute(pos,6));
    expect(foot.z-hip.z).toBeCloseTo(.8);
    expect(foot.y).toBeLessThan(hip.y);
  }
  animate(camera,{x:0,z:0},.016);
  expect(hero.geometry).toBe(standing);
});

it('keeps the last walking direction and stays upright as the camera orbits a stationary rider',()=>{
  const frames:Record<string,THREE.CanvasTexture>={};
  for(const dir of ['up','right','down','left']){
    for(const pose of ['idle0','idle1','0','1']){
      frames[`${dir}_${pose}`]=new THREE.CanvasTexture(undefined);
    }
  }
  const hero=new THREE.Mesh(new THREE.PlaneGeometry(1,1).translate(0,.5,0),new THREE.MeshBasicMaterial());
  const camera=new THREE.PerspectiveCamera(),animate=createHeroAnimator(hero,frames);
  animate(camera,{x:-1,z:0},.1);
  expect(hero.material.map).toBe(frames.left_0);
  for(const [i,dir] of ['left','up','right','down'].entries()){
    camera.rotation.set(-.9,i*Math.PI/2,0,'YXZ');
    animate(camera,{x:0,z:0},0);
    expect([frames[`${dir}_idle0`],frames[`${dir}_idle1`]]).toContain(hero.material.map);
    const vertical=new THREE.Vector3(0,1,0).applyQuaternion(hero.quaternion);
    expect(vertical.toArray()).toEqual([0,1,0]);
  }
});

it('lies face up along the bed during camera rotation and stands upright on exit',()=>{
  const standing=new THREE.PlaneGeometry(1,1).translate(0,.5,0);
  const hero=new THREE.Mesh(standing,new THREE.MeshBasicMaterial()),camera=new THREE.PerspectiveCamera();
  const front=new THREE.CanvasTexture(undefined),animate=createHeroAnimator(hero,{down_idle0:front});
  for(const angle of [0,Math.PI/2,Math.PI]){
    camera.rotation.y=angle;
    animate(camera,{x:0,z:0},.02,Math.PI/2,.8,true);
    expect(hero.material.map).toBe(front);
    const head=new THREE.Vector3(0,1,0).applyQuaternion(hero.quaternion);
    expect(head.x).toBeCloseTo(-1);
    expect(new THREE.Vector3(0,0,1).applyQuaternion(hero.quaternion).y).toBeCloseTo(1);
  }
  animate(camera,{x:1,z:0},.02);
  expect(hero.geometry).toBe(standing);expect(hero.rotation.x).toBe(0);
});
