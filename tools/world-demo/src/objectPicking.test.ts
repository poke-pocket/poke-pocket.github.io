import * as THREE from 'three';
import {expect,it} from 'vitest';
import {firstPickSurface,ownsSurface} from './objectPicking';

it('picks the distant leaf from either face and stops at closed glass or a wall',()=>{
 const camera=new THREE.PerspectiveCamera(60,1,.01,100);
 const root=new THREE.Group(),hinge=new THREE.Group();
 const pane=new THREE.Mesh(new THREE.BoxGeometry(2,3,.1),new THREE.MeshBasicMaterial({transparent:true,opacity:.2}));
 const leaf=new THREE.Mesh(new THREE.BoxGeometry(2,3,.2));
 pane.position.z=-3;hinge.position.z=-8;hinge.add(leaf);root.add(pane,hinge);root.updateMatrixWorld(true);
 const ray=new THREE.Raycaster();ray.setFromCamera(new THREE.Vector2(),camera);
 expect(firstPickSurface(ray,[root])?.object).toBe(pane);
 pane.position.x=4;root.updateMatrixWorld(true);
 expect(ownsSurface([hinge],firstPickSurface(ray,[root])!.object)).toBe(true);
 hinge.visible=false;expect(firstPickSurface(ray,[root])).toBeUndefined();
 pane.position.x=0;pane.visible=false;pane.userData.blocksInteraction=true;root.updateMatrixWorld(true);
 expect(firstPickSurface(ray,[root],true)?.object).toBe(pane);
 camera.position.z=-12;camera.lookAt(0,0,-8);camera.updateMatrixWorld(true);hinge.visible=true;
 ray.setFromCamera(new THREE.Vector2(),camera);expect(firstPickSurface(ray,[root])?.object).toBe(leaf);
});
