import * as THREE from 'three';
import { registerMapArea } from './demoFloorPlans';
import { cameraFacingWall } from './cameraCutaway';
import plan from './metro/layout.json';
import {trackExclusions} from './metro/boarding';
import { StationShell, flight, opening, palette } from './metro/shell';
import { hallDirections, platforms, stationWalls, streetDetails } from './metro/architecture';
import {fitStaffOffice} from './metro/staffOffice';
import { fareHall } from './metro/fareHall';
import { PlazaGeometry } from './plaza/geometry';
import { stationLifts, shaftOpening } from './metro/lifts';
import {passengerRestrooms} from './metro/restrooms';
import { stationLighting } from './metro/lighting';

const {streetY,hallY,platformY,bounds,entrances,directions} = plan;

export const metroStationScene = {
  name:'地下地铁站 · 汐桥站',
  subtitle:'楼梯或客梯可达站厅。在自助机上购票或为交通卡充值，过闸后按方向前往站台。',
  label:'潮汐线 03 · 侧式双站台',
  origin:[-22,streetY,-4],
  points:[
    ['A 口 · 西堤路',-29.5,streetY,-12],['B 口 · 鱼市街',-29.5,streetY,12],
    ['单程售票',-21,hallY,plan.machineApproach],['交通卡充值',-14,hallY,plan.machineApproach],
    ['检票口',-8,hallY,0],['付费厅',1.5,hallY,0],
    ['01 · 灯塔港方向',-12,platformY,-12],['02 · 西堤方向',-12,platformY,12],
  ],
} as const;

const label=(text:string,x:number,z:number)=>({text,x,z});

export function buildMetroStation():THREE.Group {
  const liftGeometry=new PlazaGeometry(undefined,0,0,'metro-station');
  const g=new StationShell(liftGeometry.root),{root}=g;
  const upper=entrances.map(e=>opening(plan.streetStair,e.z));
  const lower=directions.map(d=>opening(plan.platformStair,d.z));
  const entranceShaft=shaftOpening(plan.lifts.find(l=>l.id==='street')!);
  const platformShafts=directions.map(d=>shaftOpening(plan.lifts.find(l=>l.id===d.id)!));
  g.floor(g.street,'街道盖板 · 站前广场',bounds,streetY,0xc2cabb,[...upper,entranceShaft]);
  g.floor(g.hall,'汐桥站 · 非付费站厅',{...bounds,maxX:plan.gateX},hallY,0xd6c8ac,[...upper,entranceShaft]);
  g.floor(g.hall,'汐桥站 · 付费站厅',{...bounds,minX:plan.gateX},hallY,0xc1d1c3,[...lower,...platformShafts]);
  for(const [i,d] of directions.entries()) {
    const platform=d.z<0?{...bounds,maxZ:-plan.screenZ}:{...bounds,minZ:plan.screenZ};
    g.floor(g.platform,'汐桥站 · '+d.id+'站台',platform,platformY,palette.stone,[lower[i],platformShafts[i]]);
  }
  // A downward-only soffit keeps the cutaway readable from above and supports signs seen from below.
  g.ceiling(g.hall,streetY,[...upper,entranceShaft]);
  g.ceiling(g.platform,hallY,[...lower,...platformShafts]);
  const streetFlights=entrances.map(e=>flight(g,root,plan.streetStair,e.z,streetY,hallY));
  directions.forEach(d=>flight(g,g.platform,plan.platformStair,d.z,hallY,platformY));
  const canopies=streetDetails(g), hallWalls=stationWalls(g,g.hall,hallY);
  const platformWalls=stationWalls(g,g.platform,platformY);
  const hasStaffCard=fitStaffOffice(g,liftGeometry);
  const updateFare=fareHall(g,hasStaffCard);
  hallDirections(g);
  platforms(g);
  const sanitary=passengerRestrooms(g,liftGeometry);
  const lifts=stationLifts(g,liftGeometry);
  const lighting=stationLighting(g,entranceShaft,platformShafts,sanitary.fittings);
  const hallCameraWalls=[...g.cameraWalls,...sanitary.cameraWalls];
  root.userData.getCameraColliders=()=>sanitary.inside()?g.cameraWalls:hallCameraWalls;
  g.finish();
  root.userData.updateFixtureLighting=lighting.update;
  root.userData.shadowLampsAt=lighting.shadowLampsAt;
  const disposeShell=root.userData.disposePreview;
  root.userData.disposePreview=()=>{lighting.dispose();lifts.dispose();disposeShell();};
  const liftLabels=(y:number)=>lifts.specs.filter(l=>l.stops.some(s=>s.y===y)).map(l=>label(l.label,l.x,l.hallZ));

  registerMapArea(root,{name:'汐桥站 · 潮汐线',bounds,wholeScene:true,floors:[
    {label:'B2',y:platformY,restricted:trackExclusions,
      labels:[label('02 上客',0,plan.train.z),...directions.flatMap(d=>[label(d.id+'  '+d.end+'方向',-13,d.z),label('上站厅',plan.platformStair.endX+2.3,d.z)]),...liftLabels(platformY)]},
    {label:'B1',y:hallY,restricted:[{...plan.staff,canEnter:hasStaffCard}],labels:[
      label('非付费厅',-21,6.4),label('售票 / 充值',-18,-2.2),label('检票',plan.gateX,0),
      label('付费厅',6,1),...plan.restrooms.map(r=>label(r.label,(r.minX+r.maxX)/2,(r.frontZ+r.backZ)/2)),...directions.map(d=>label('下 '+d.id+' 站台',plan.platformStair.startX-1.8,d.z)),
      ...entrances.map(e=>label('上 '+e.id+' 口',plan.streetStair.endX+1.8,e.z)),...liftLabels(hallY)]},
    {label:'1F',y:streetY,labels:[...entrances.map(e=>label(e.id+' 口 · '+e.street,plan.streetStair.startX-2.5,e.z)),...liftLabels(streetY)]},
  ]});
  const actor=new THREE.Vector3(),eye=new THREE.Vector3(),hit=new THREE.Vector3();
  const view=new THREE.Ray();
  const perimeter=[...hallWalls,...platformWalls];
  root.userData.isCoveredAt=(world:THREE.Vector3)=>root.worldToLocal(actor.copy(world)).y<-.4;
  root.userData.updateInterior=(world:THREE.Vector3,camera:THREE.Vector3,dt:number)=>{
    root.worldToLocal(actor.copy(world));
    root.worldToLocal(eye.copy(camera));
    const belowStreet=actor.y<streetY-.36,belowHall=actor.y<hallY-.36;
    g.street.visible=!belowStreet;
    g.hall.visible=!belowHall;
    // A staircase remains visible through the hole at its upper landing.
    for(const f of streetFlights) f.visible=!belowHall;
    canopies.forEach(({roof,z})=>{
      roof.visible=!(actor.x>=plan.streetStair.startX-1.2&&actor.x<=plan.streetStair.endX+1&&Math.abs(actor.z-z)<3.5);
    });
    view.origin.copy(actor);view.origin.y+=1.25/root.scale.y;
    view.direction.subVectors(eye,view.origin);
    const distance=view.direction.lengthSq();
    view.direction.normalize();
    for(const {object,box} of g.cutaways)
      object.visible=!view.intersectBox(box,hit)||view.origin.distanceToSquared(hit)>distance;
    sanitary.updateView(actor,eye);
    const outside=eye.x<bounds.minX||eye.x>bounds.maxX||eye.z<bounds.minZ||eye.z>bounds.maxZ;
    const side=belowStreet&&outside?cameraFacingWall(actor,eye,bounds):null;
    for(const w of perimeter) w.object.visible=w.side!==side;
    lifts.update(world,dt);
    updateFare(actor,dt);
  };
  root.updateMatrixWorld(true);
  return root;
}

