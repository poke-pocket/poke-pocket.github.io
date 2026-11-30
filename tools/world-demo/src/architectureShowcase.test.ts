import {describe,expect,it} from 'vitest';
import * as THREE from 'three';
import {attachShowcaseCutaways} from './architectureShowcase';
import type {BuiltUnifiedBuildingResult} from '../../../src/utils/architecturalBuildings3D';

describe('building cutaway camera',()=>{
 it('fades a blocking cabinet and restores it as the view turns',()=>{
  const root=new THREE.Group(),shellGroup=new THREE.Group();root.add(shellGroup);
  const cabinet=new THREE.Mesh(new THREE.BoxGeometry(2,4,.4),new THREE.MeshLambertMaterial({color:0xffffff}));cabinet.name='Villa_foyer_cabinet';cabinet.position.set(0,2,2);shellGroup.add(cabinet);
  const collider={interiorId:'villa',disabled:false};root.userData.demoColliders=[collider];
  const building={shellGroup,colliders:[collider],disposePreview:()=>{},previewCutaway:{halfW:10,halfD:10,roofY:15,stories:2,upperFloorY:7.5,frontVisuals:[],backVisuals:[],leftVisuals:[],rightVisuals:[],roofVisuals:[],upperVisuals:[]}} as unknown as BuiltUnifiedBuildingResult;
  root.updateMatrixWorld(true);attachShowcaseCutaways(root,[building]);
  root.userData.updateInterior(new THREE.Vector3(0,.16,0),new THREE.Vector3(0,3,8),1);
  expect(cabinet.visible).toBe(false);expect(collider.disabled).toBe(false);
  root.userData.updateInterior(new THREE.Vector3(0,.16,0),new THREE.Vector3(-8,3,0),1);
  expect(cabinet.visible).toBe(true);
 });
 it('ignores the occupied interior for the camera while retaining its physical collision',()=>{
  const root=new THREE.Group(),shellGroup=new THREE.Group();root.add(shellGroup);
  const inside={interiorId:'villa',disabled:false},outside={interiorId:'hotel',disabled:false};
  root.userData.demoColliders=[inside,outside];
  const building={shellGroup,colliders:[inside],disposePreview:()=>{},previewCutaway:{halfW:10,halfD:10,roofY:15,stories:2,upperFloorY:7.5,frontVisuals:[],backVisuals:[],leftVisuals:[],rightVisuals:[],roofVisuals:[],upperVisuals:[]}} as unknown as BuiltUnifiedBuildingResult;
  root.updateMatrixWorld(true);attachShowcaseCutaways(root,[building]);
  root.userData.updateInterior(new THREE.Vector3(0,.16,0),new THREE.Vector3(3,8,18),1);
  expect(root.userData.getCameraColliders()).toEqual([outside]);expect(inside.disabled).toBe(false);
  root.userData.updateInterior(new THREE.Vector3(50,.16,50),new THREE.Vector3(50,8,60),1);
  expect(root.userData.getCameraColliders()).toEqual([inside,outside]);
 });
});
