import { sceneCredentials } from './sceneCredentials';
import { registerMapArea, type DemoMapArea } from './demoFloorPlans';
import { buildApprovedVilla } from './approvedVilla';
import * as THREE from 'three';
import { buildUnifiedWalkInBuilding3D, type WalkInBuildingKind, type BuiltUnifiedBuildingResult } from '../../../src/utils/architecturalBuildings3D';
import { getGroundTex } from '../../../src/world3d/townGroundTextures';
import { buildModernCbdOfficeTower3D } from '../../../src/world3d/cbdCurtainWall3D';
import { canUseBuildingDoor,getHeldHotelKeycard,setHeldHotelKeycard,makeObbCollider } from '../../../src/world3d/townTypes';
import { buildParametricRoad } from './parametricRoad';
import type { DemoBuildingOptions } from './buildingSettings';
import { cameraFacingWall, createCutawayFader, floorRevealOpacity } from './cameraCutaway';
import { architectureBuildingZ } from './buildingParking';

/** Keep each walk-in building visible from an indoor preview camera. */
export function attachShowcaseCutaways(group:THREE.Group, interiors:BuiltUnifiedBuildingResult[]):void {
  const fade=createCutawayFader();
  group.userData.disposePreview=()=>{fade.clear();interiors.forEach(building=>building.disposePreview())};
  const partitionRay=new THREE.Raycaster();
  const shadeProbe=new THREE.Vector3();
  group.userData.isCoveredAt=(position:THREE.Vector3)=>interiors.some(({previewCutaway:data,shellGroup})=>{
    const p=shellGroup.worldToLocal(shadeProbe.copy(position));
    const bounds=shellGroup.userData.previewBounds??{minX:-data.halfW,maxX:data.halfW,minZ:-data.halfD,maxZ:data.halfD};
    return p.x>bounds.minX&&p.x<bounds.maxX&&p.z>bounds.minZ&&p.z<bounds.maxZ&&p.y>=-.5&&p.y<data.roofY;
  });
  let cameraInteriorIds=new Set<string>();
  group.userData.getCameraColliders=()=>((group.userData.demoColliders??[]) as {interiorId?:string}[]).filter(c=>!c.interiorId||!cameraInteriorIds.has(c.interiorId));
  group.userData.updateInterior=(worldPosition:THREE.Vector3,cameraPosition:THREE.Vector3,dt:number,heroHeight=2.85)=>{
    const targets=new Map<THREE.Object3D,number>();
    cameraInteriorIds=new Set<string>();
    const add=(objects:THREE.Object3D[],alpha:number)=>objects.forEach(o=>targets.set(o,Math.min(targets.get(o)??1,alpha)));
    for(const building of interiors){
      const data=building.previewCutaway, p=building.shellGroup.worldToLocal(worldPosition.clone());
      const camera=building.shellGroup.worldToLocal(cameraPosition.clone());
      const bounds=(building.shellGroup.userData.previewBounds??{minX:-data.halfW,maxX:data.halfW,minZ:-data.halfD,maxZ:data.halfD}) as {minX:number;maxX:number;minZ:number;maxZ:number};
      const inside=p.x>bounds.minX&&p.x<bounds.maxX&&p.z>bounds.minZ&&p.z<bounds.maxZ&&p.y>=-.5&&p.y<data.roofY;
      if(inside){const id=building.colliders.find(c=>c.interiorId)?.interiorId;if(id)cameraInteriorIds.add(id)}
      const wall=inside?cameraFacingWall(p,camera,bounds):null;
      add(data.frontVisuals,wall==='front'?0:1);add(data.backVisuals,wall==='back'?0:1);
      add(data.leftVisuals,wall==='left'?0:1);add(data.rightVisuals,wall==='right'?0:1);
      add(data.roofVisuals,inside&&camera.y>data.roofY?0:1);
      if(inside&&data.stories===2){
       const scaleY=building.shellGroup.getWorldScale(shadeProbe).y;
       add(data.upperVisuals,floorRevealOpacity(p.y,data.upperFloorY,heroHeight/scaleY,camera.y));
      }
      if(inside){
       // Test the visible character body at several heights: a single centre ray
       // can miss a partition or tall fitted cabinet that hides the sprite.
       const occluders:THREE.Object3D[]=[];
       building.shellGroup.traverse(o=>{if(o.name==='Interior_partition_wall'||o.name==='Interior_door_lintel'||o.name==='Interior_room_door'||o.name==='Villa_foyer_cabinet'||o.name==='Villa_under_landing_cabinet'||o.name==='Villa_kitchen_tall_cabinet'||o.name==='Villa_study_bookcase'||o.name==='Villa_interactive_door'||o.name==='Villa_upper_floor'||o.name==='Villa_terrace_deck'||o.name==='Villa_bath_ceiling'||o.name==='Villa_roof'||o.name==='WalkIn_upper_floor_slab'||o.name.startsWith('Villa_bedroom_wardrobe_'))occluders.push(o)});
       for(const height of [.45,1.25,2.2]){const start=worldPosition.clone().add(new THREE.Vector3(0,height,0)),dir=cameraPosition.clone().sub(start),distance=dir.length();
        if(distance>.01){partitionRay.set(start,dir.normalize());partitionRay.far=distance+1;for(const hit of partitionRay.intersectObjects(occluders,true))targets.set(hit.object,0)}
       }
      }
    }
    fade(targets,dt);
  };
}

/** The game generators, arranged as a small walkable street with distinct lots. */
export function buildArchitectureShowcase(options?: DemoBuildingOptions): THREE.Group {
  const group = new THREE.Group(), tex = getGroundTex();
  group.userData.demoDoors = []; group.userData.demoInteractables = [];
  group.userData.demoNpcs = []; group.userData.demoColliders = []; group.userData.demoCurtains = []; group.userData.demoWindows = [];
  group.userData.previewCameraOccluders = [];
  const interiors: BuiltUnifiedBuildingResult[] = [];
  const ground = new THREE.Mesh(new THREE.BoxGeometry(260, .24, 200), new THREE.MeshLambertMaterial({ color: 0xb8c1b9 }));
  ground.position.set(0, -.12, 0); group.add(ground);
  const street = buildParametricRoad({ shape:'straight',lanesEachDirection:1,laneWidth:8.775,sidewalkWidth:7.8,medianWidth:0,bikeWidth:0,parkingWidth:0,parkingLength:16,tactile:true,tactileWidth:.6,curbWidth:.4,edgeSetback:1,drainSpacing:35,manholeSpacing:45,manholeStyle:'plain',length:260,curveShift:0,rise:0 });
  street.name = 'Architecture_showcase_street'; street.position.set(0, .025, 33); group.add(street);
  const buildings: {kind:WalkInBuildingKind;x:number;width:number;depth:number;name:string}[] = [
    {kind:'restaurant',x:-95,width:36,depth:30,name:'饭店'},
    {kind:'poke_mart',x:-53,width:28,depth:26,name:'商店'},
    {kind:'hotel',x:-9,width:44,depth:34,name:'酒店'},
    {kind:'house',x:37,width:30,depth:28,name:'别墅'},
  ];
  for (const s of buildings) {
    const z=architectureBuildingZ(s.depth);
    const built = s.kind==='house' ? buildApprovedVilla({interiorId:'demo-house',townName:'Demo',lotX:s.x,lotZ:z,localX:s.x,localZ:z,rotY:0,width:s.width,depth:s.depth,floorTex:tex.woodFloor,outdoor:options?.outdoor}) : buildUnifiedWalkInBuilding3D({
      walkOnFurniture:true, kind:s.kind, interiorId:`demo-${s.kind}`, townName:'Demo',lotX:s.x,lotZ:z,localX:s.x,localY:0,localZ:z,
      baseWorldY:0,rotY:0,width:s.width,depth:s.depth,floorTex:tex.woodFloor,woodFloorTex:tex.woodFloor,
      signTex:s.kind==='restaurant'?tex.cafeSign:s.kind==='hotel'?tex.hotelSign:s.kind==='poke_mart'?tex.martSign:undefined,
      storefrontStyle:s.kind==='poke_mart'?options?.storefrontStyle:undefined,
      posterWear:options?.posterWear,
      martFeatures:s.kind==='poke_mart'?options?.mart:undefined,
      martShelfScale:s.kind==='poke_mart'?options?.martShelfScale:undefined,
    });
    const cut = built.previewCutaway;
    const bounds = built.shellGroup.userData.previewBounds ?? { minX:-cut.halfW,maxX:cut.halfW,minZ:-cut.halfD,maxZ:cut.halfD };
    const area:DemoMapArea={ name:s.name, bounds:{minX:s.x+bounds.minX,maxX:s.x+bounds.maxX,minZ:z+bounds.minZ,maxZ:z+bounds.maxZ},
      ceiling:cut.roofY+.4, floors:[{label:'1F',y:0}, ...(cut.stories===2 ? [{label:'2F',y:cut.upperFloorY}] : [])] };
    registerMapArea(group,area);
    if(s.kind==='hotel'){
      const rooms=built.autoDoors.filter(d=>d.mode==='hotel_keycard'&&d.hotelId&&d.roomNumber);
      if(rooms.length){
        const hotel=rooms[0].hotelId!,settings=sceneCredentials(group),floor=area.floors[1];
        floor.restricted=rooms.flatMap(d=>{
          if(!d.accessFog)return [];
          const b=new THREE.Box3().setFromObject(d.accessFog);
          return [{minX:b.min.x,maxX:b.max.x,minZ:b.min.z,maxZ:b.max.z,canEnter:()=>canUseBuildingDoor(d)}];
        });
        floor.labels=[{text:'客房走廊',x:rooms[0].worldX,z:rooms[0].worldZ+1.8}];
        settings.controls.push({label:'酒店房卡',choices:[{value:'',label:'无房卡'},...rooms.map(d=>({value:d.roomNumber!,label:d.roomNumber+' 房卡'}))],
          read:()=>getHeldHotelKeycard(hotel)??'',write:value=>{
            if(value&&!rooms.some(d=>d.roomNumber===value))return;
            setHeldHotelKeycard(hotel,value||null);
            for(const d of rooms)if(!canUseBuildingDoor(d))d.isOpen=false;
            settings.changed();
          }});
      }
    }
    built.shellGroup.name=s.name; group.add(built.shellGroup); interiors.push(built);
    group.userData.demoDoors.push(...built.autoDoors); group.userData.demoInteractables.push(...built.interactPoints);
    group.userData.demoNpcs.push(...built.npcs); group.userData.demoColliders.push(...built.colliders);
    group.userData.demoCurtains.push(...(built.shellGroup.userData.demoCurtains??[]));
    group.userData.demoWindows.push(...(built.shellGroup.userData.demoWindows??[]));
    // Interior partitions already fade along the camera ray. They should not
    // also force the camera forward while that cutaway is active.
  }
  const tower=buildModernCbdOfficeTower3D({width:35,depth:32,shape:'cylinder',isSupertall:true,variant:2});
  tower.group.position.x=86; tower.group.name='摩天大楼'; group.add(tower.group);
  group.userData.demoColliders.push(makeObbCollider(86,0,35*.44,32*.43,0,tower.totalHeight));
  attachShowcaseCutaways(group,interiors);
  return group;
}
