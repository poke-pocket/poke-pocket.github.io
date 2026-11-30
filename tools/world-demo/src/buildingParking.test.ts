import {afterEach,describe,expect,it,vi} from 'vitest';
import * as THREE from 'three';
import {applyBuildingParking,architectureBuildingZ,ARCHITECTURE_FRONT_Z,DEFAULT_PARKING,EMPTY_PARKING,parkingTargets,planBuildingParking} from './buildingParking';
import {readDemoBuildingOptions} from './buildingSettings';

describe('building parking',()=>{
 afterEach(()=>vi.unstubAllGlobals());
 it('places hotel bays off the entrance and keeps them clear of other buildings and the street',()=>{
  const root=new THREE.Group(),street=new THREE.Group();street.name='Architecture_showcase_street';street.position.z=33;root.add(street);
  // The hotel has a real exterior AC unit just behind its rear wall.
  root.userData.demoColliders=[{cx:-21.4,cz:-16.825,halfW:.8,halfD:.4,rotY:0,minY:-.2,maxY:2}];
  const report=applyBuildingParking(root,'architecture',DEFAULT_PARKING),bays=root.getObjectsByProperty('name','Building_parking_bay');
  expect(report['architecture:hotel'].front).toEqual({requested:4,placed:4});expect(report['architecture:hotel'].back).toEqual({requested:4,placed:4});expect(bays).toHaveLength(8);expect(street.position.z).toBe(50);
  const targets=parkingTargets('architecture'),hotel=targets[0];root.updateMatrixWorld(true);
  for(const bay of bays){const rect=new THREE.Box3().setFromObject(bay);expect(rect.min.z>hotel.bounds.maxZ||rect.max.z<hotel.bounds.minZ).toBe(true);expect(rect.max.z).toBeLessThan(50-16.575);expect(rect.min.x>-9+3.4||rect.max.x< -9-3.4).toBe(true);
   for(const other of targets.slice(1))expect(rect.max.x<=other.bounds.minX||rect.min.x>=other.bounds.maxX||rect.max.z<=other.bounds.minZ||rect.min.z>=other.bounds.maxZ).toBe(true);
  }
  expect(new Set(bays.map(b=>Math.round(b.position.z))).size).toBe(2);expect(root.getObjectByName('Hotel_parking_court')).toBeDefined();expect(root.getObjectByName('Hotel_parking_driveway')).toBeDefined();
  applyBuildingParking(root,'architecture',{});expect(root.getObjectsByProperty('name','Building_parking_bay')).toHaveLength(0);expect(street.position.z).toBe(33);
 });
 it('keeps the street beyond a configured villa front yard even without parking bays',()=>{
  const root=new THREE.Group(),street=new THREE.Group(),yard=new THREE.Mesh(new THREE.BoxGeometry(5,.1,5),new THREE.MeshBasicMaterial());street.name='Architecture_showcase_street';yard.name='Front_yard_lawn';yard.position.set(23,0,19);root.add(street,yard);root.userData.demoColliders=[];
  applyBuildingParking(root,'architecture',{});expect(street.position.z).toBe(50);
 });
 it('aligns each walk-in facade on the street line and keeps parking footprints in sync',()=>{
  const targets=parkingTargets('architecture');for(const [id,depth] of [['restaurant',30],['poke_mart',26],['hotel',34],['house',28]] as const){
   expect(architectureBuildingZ(depth)+depth*.94/2).toBeCloseTo(ARCHITECTURE_FRONT_Z);
   expect(targets.find(t=>t.id===`architecture:${id}`)!.bounds.maxZ).toBeCloseTo(ARCHITECTURE_FRONT_Z);
  }
 });
 it('upgrades only the old default hotel lot and respects later explicit choices',()=>{
  const parking={'architecture:hotel':{front:true,back:false,left:false,right:false,count:2}};
  vi.stubGlobal('localStorage',{getItem:()=>JSON.stringify({parking})});expect(readDemoBuildingOptions().parking['architecture:hotel']).toMatchObject({front:true,back:true,count:4});
  vi.stubGlobal('localStorage',{getItem:()=>JSON.stringify({parking,parkingDefaultsVersion:2})});expect(readDemoBuildingOptions().parking['architecture:hotel'].count).toBe(2);
 });
 it('places bays on each chosen side and reports when the terrain has no space',()=>{
  const target={id:'one',label:'房屋',bounds:{minX:-25,maxX:25,minZ:-20,maxZ:20},frontDoors:[0],backDoors:[0]};
  const all={...EMPTY_PARKING,front:true,back:true,left:true,right:true,count:1};
  const plan=planBuildingParking([target],{one:all});expect(new Set(plan.planned.map(b=>b.side))).toEqual(new Set(['front','back','left','right']));
  const constrained=planBuildingParking([target],{one:all},[],{minX:-25,maxX:25,minZ:-20,maxZ:20});
  expect(constrained.planned).toHaveLength(0);expect(constrained.report.one.front).toEqual({requested:1,placed:0});
 });
 it('offers independent building targets throughout architectural scenes',()=>{
  for(const scene of ['architecture','gallery-apartment','sunken-plaza','tower','bridged','rural','medieval','cyberpunk','modern'])expect(parkingTargets(scene).length).toBeGreaterThan(0);
  expect(parkingTargets('architecture').map(t=>t.label)).toContain('酒店');expect(parkingTargets('bridged')).toHaveLength(2);
 });
});
