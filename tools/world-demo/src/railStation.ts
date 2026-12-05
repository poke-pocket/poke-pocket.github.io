import {mountRaisedLetters} from '../../../src/world3d/signage/raisedLetters';
import * as THREE from 'three';
import {plantTree} from './treeSettings';
import {defaultVoxelTree,type VoxelTreeOptions} from '../../../src/world3d/voxelTree3D';
import { cameraFacingWall, createCutawayFader } from './cameraCutaway';
import { registerMapArea } from './demoFloorPlans';
import { buildRailRestrooms } from './railStation/restrooms';
import { buildHall } from './railStation/hall';
import { buildPlatform } from './railStation/platform';
import { buildTrain } from './railStation/train';
import { fitBoardingDoors } from './railStation/boardingDoors';
import { passengerPaving } from './railStation/passengerPaving';
import { fitStaffAccess } from './railStation/staffAccess';
import { fitExitGate } from './railStation/exitGate';
import { fitTicketing } from './railStation/tickets';
import { StationKit, bench, bounds, color as c, group } from './railStation/kit';
import p from './railStation/plan.json';

type XYZ = [number, number, number];
type Point = [string, ...XYZ];

export const railStationScene = {
  name:'汐港火车站',
  subtitle:'在西侧售票窗领取 C01 东湾单程票，经安检、验票登上海岸线列车。出站坡道通往东厅，西门通往职工后台。',
  label:'地面侧式站台 · 海岸线双节列车',
  origin:[-4,0,29] as XYZ,
  points:[
    ['站前入口',-4,0,24.8], ['售票问询',-17.6,0,11.5], ['安检门',-7.5,0,7.5],
    ['候车厅',-4,0,2.4], ['卫生间前室',-13.65,0,-5.85], ['检票口',-4,0,1.15], ['1号站台',-8.5,1.8,-19.5],
    ['01 车厢 · 西',p.carDoors[0],p.platformY,-26.2], ['02 车厢 · 东',p.carDoors[1],p.platformY,-26.2], ['出站坡脚',28.4,0,-11.15],
    ['东出站厅',20,0,10],
  ] as Point[],
};

function forecourt(k:StationKit,trees:VoxelTreeOptions) {
  const g=group(k.root,'南站前广场');
  k.slab(g,'站前步行广场地坪',p.forecourt,0,0xcbbfa6);
  for(let x=-37;x<38;x+=2)k.box(g,x,.001,32.3,1.92,.012,.32,c.sandstone);
  for(const x of [-22.1,10.2,32.7]){
    const z=27;
    k.box(g,x,0,z,3.45,.64,3.21,c.darkBrick,'brick');
    k.box(g,x,.64,z,3.62,.22,3.37,c.sandstone);
    k.box(g,x,.86,z,3.19,.07,2.94,c.slate);
    const tree=plantTree(Math.round((x+45)*100+z),trees);
    tree.position.set(x,.93,z);tree.scale.set(4.65,5.3,4.65);
    g.add(tree);
    k.block(g,x,0,z,3.62,.93,3.37);
    k.block(g,x,.93,z,.49,3.6,.49);
  }
  bench(k,g,'forecourt-west','站前广场西侧长椅',-15.7,0,26.6,'south',5);
  bench(k,g,'forecourt-east','站前广场东侧长椅',26.5,0,26.6,'south',5);
  for(const x of [-33,34]){
    k.box(g,x,0,22.8,.58,.45,.57,c.iron);
    k.box(g,x,.45,22.8,.19,4.14,.19,c.teal);
    k.box(g,x,4.59,22.8,1.08,.17,.90,c.iron);
    k.box(g,x,4.76,22.8,.76,.64,.61,c.lamp,'lit');
    k.box(g,x,5.40,22.8,1.12,.19,.94,c.teal);
    k.block(g,x,0,22.8,.58,5.59,.57);
    k.light(g,x,4.62,22.8,18,19,true);
  }
  const x=-12.2,z=29.4;
  k.box(g,x,0,z,2.71,.28,.97,c.sandstone);
  k.box(g,x,.28,z,2.40,4.32,.52,c.teal);
  k.box(g,x,4.60,z,2.48,.18,.58,c.brass);
  k.sign(g,'海岸线',x,3.83,z+.27,2.3,.72);
  k.sign(g,'C 01',x,2.84,z+.27,2.27,.93,0,'#a75f42');
  mountRaisedLetters(g,'汐港站',x,1.69,z+.26,2.18,.53,0,0xefe1bf);
  k.block(g,x,0,z,2.71,4.78,.97);
}

export function buildRailStation(trees:VoxelTreeOptions=defaultVoxelTree): THREE.Group {
  const k=new StationKit(), root=k.root;
  root.name=railStationScene.name;
  forecourt(k,trees);
  passengerPaving(k);
  const hall=buildHall(k), shed=buildPlatform(k), cars=buildTrain(k);
  const {zones:staffZones,hasStaffCard}=fitStaffAccess(k,hall.sides.front);
  const updateBoarding=fitBoardingDoors(k,cars);
  const restrooms=buildRailRestrooms(k);
  const tickets=fitTicketing(k,hall.sides.back,hasStaffCard);
  const updateExitGate=fitExitGate(k,hall.sides.back,tickets.leave);
  k.finish();
  registerMapArea(root,{name:railStationScene.name,bounds:bounds(p.site),wholeScene:true,
    floors:[{label:'站厅',y:0,restricted:staffZones,labels:[
      {x:-4,z:27,text:'南广场'},{x:-17.6,z:11.5,text:'售票问询'},{x:-7.5,z:7.5,text:'安检'},
      {x:-4,z:2.4,text:'候车'},{x:-16,z:-9.6,text:'卫生间'},{x:20,z:10,text:'出站'},{x:-27,z:2,text:'职工通道'},
    ]},{label:'站台',y:p.platformY,restricted:[staffZones[1]],labels:[
      {x:0,z:-18.2,text:'1号站台'},{x:p.carDoors[0],z:-26.2,text:'01 车厢'},{x:p.carDoors[1],z:-26.2,text:'02 车厢'},
      {x:0,z:-11,text:'出站坡道'},
    ]}]});

  const fade=createCutawayFader(),player=new THREE.Vector3(),camera=new THREE.Vector3(),probe=new THREE.Vector3();
  const rect=bounds(p.hall);
  const trainBounds=bounds([p.cars[0][0],p.cars[0][1],p.cars[1][2],p.cars[1][3]]);
  const inside=(v:THREE.Vector3,[a,b,c,d]:number[])=>v.x>=a&&v.x<=c&&v.z>=b&&v.z<=d;
  const covered=(v:THREE.Vector3)=>inside(v,p.hall)&&v.y<6.65 ||
    inside(v,p.restroomWing.bounds)&&v.y<5.36 ||
    inside(v,[-35.5,-20.8,35.5,-14.2])&&v.y<6.4 ||
    cars.some(car=>inside(v,car.bounds)&&v.y<p.platformY+3.3);
  root.userData.isCoveredAt=(world:THREE.Vector3)=>covered(root.worldToLocal(probe.copy(world)));
  root.userData.disposePreview=fade.clear;
  const hidden=new Map<THREE.Object3D,number>();
  root.userData.getCameraColliders=()=>k.cameraSolids.filter(({owner})=>!hidden.has(owner)).map(({box})=>box);
  const ray=new THREE.Ray(), hit=new THREE.Vector3(), hallRoofBox=new THREE.Box3(
    new THREE.Vector3(-32.6,6.6,-3.6),new THREE.Vector3(32.6,7,20.6));
  const shedBox=new THREE.Box3(new THREE.Vector3(-35.5,5.9,-21.5),new THREE.Vector3(35.5,6.9,-13.9));
  root.userData.updateInterior=(world:THREE.Vector3,eye:THREE.Vector3,dt:number)=>{
    root.worldToLocal(player.copy(world));root.worldToLocal(camera.copy(eye));
    tickets.update(player,dt);updateExitGate(player,dt);updateBoarding(player,dt);
    hidden.clear();
    ray.origin.copy(player);ray.origin.y+=1.65/root.scale.y;
    ray.direction.copy(camera).sub(ray.origin).normalize();
    const distance=ray.origin.distanceToSquared(camera);
    const between=(box:THREE.Box3)=>ray.intersectBox(box,hit)!==null&&hit.distanceToSquared(ray.origin)<distance;
    if(inside(player,p.restroomWing.bounds)){
      if(camera.y>4.9)hidden.set(restrooms.roof,0);
      for(const wall of restrooms.walls)if(between(wall.box))hidden.set(wall.owner,0);
      if(camera.z>p.hall[1] && camera.z>player.z)hidden.set(hall.sides.back,0);
    }
    if(between(hallRoofBox))hidden.set(hall.roof,0);
    if(between(shedBox))hidden.set(shed,0);
    if(inside(player,p.hall)){
      if(camera.y>6.6)hidden.set(hall.roof,0);
      const side=cameraFacingWall(player,camera,rect);
      if(side)hidden.set(hall.sides[side],0);
    }else if(player.z<rect.minZ&&between(hallRoofBox)){
      hidden.set(hall.sides.back,0);
      if(camera.z>rect.maxZ)hidden.set(hall.sides.front,0);
    }
    if(cars.some(section=>inside(player,section.bounds))){
      const side=cameraFacingWall(player,camera,trainBounds);
      // Keep windows visible when the camera sits inside the saloon. A clipped boom
      // can stop a little short of the wall, so reveal it within the camera clearance.
      const margin=.5/root.scale.z;
      const nearFront=side==='front' && camera.z>=trainBounds.maxZ-margin;
      const nearBack=side==='back' && camera.z<=trainBounds.minZ+margin;
      for (const section of cars) {
        if(camera.y>p.platformY+3.0)hidden.set(section.roof,0);
        if(nearFront)hidden.set(section.front,0);
        if(nearBack)hidden.set(section.back,0);
      }
    }
    fade(hidden,dt);
  };
  root.updateMatrixWorld(true);
  return root;
}
