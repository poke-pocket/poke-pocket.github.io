import { Vector3, type Object3D } from 'three';
import type { WorldMapData } from '../../../src/components/WorldMapHud';
import type { LocalFloorMap } from '../../../src/components/localFloorMap';
import type { MapDestination } from './demoNavigation';
import { createDemoPlans, type DemoMapArea } from './demoFloorPlans';

export function occupiedFloor(area: DemoMapArea, y: number) {
  let floor = 0;
  while (floor+1 < area.floors.length && y >= area.floors[floor+1].y-.4) floor++;
  return floor;
}

function areaAt(plans:ReturnType<typeof createDemoPlans>,x:number,y:number,z:number){
  return plans.areas.find(a=>a.wholeScene || (x>=a.bounds.minX && x<=a.bounds.maxX &&
    z>=a.bounds.minZ && z<=a.bounds.maxZ && y<(a.ceiling??Infinity))) ?? plans.outdoor;
}

export function createDemoMapStore(onNavigate?: (target: MapDestination) => void) {
  let model: Object3D | null = null, plans: ReturnType<typeof createDemoPlans> | null = null;
  let area: DemoMapArea | undefined, occupied = -1, selected = -1, angle = 0, nextUpdate = 0;
  let credentialRevision=0;
  let groundSurfaces: Object3D[] | undefined;
  let data: WorldMapData | null = null;
  const listeners = new Set<() => void>(), position = new Vector3();

  function publish(focusPlayer = false) {
    if (!area || !plans || !model) data = null;
    else {
      const floor = area.floors[selected], bounds = floor.bounds ?? area.bounds;
      const map: LocalFloorMap = {
        key:model.uuid+'/'+area.name+'/'+floor.label+'/'+credentialRevision, bounds, currentBounds:area.floors[occupied].bounds ?? area.bounds, image:plans.image(area,selected), currentImage:plans.image(area,occupied),
        labels:floor.labels ?? (area===plans.outdoor ? plans.areas.map(a=>({
          text:a.name, x:(a.bounds.minX+a.bounds.maxX)/2,z:(a.bounds.minZ+a.bounds.maxZ)/2
        })) : []),
        floors:area.floors.map(f=>f.label),current:occupied,selected,select,focusPlayer,followPlayer:area===plans.outdoor,
      };
      const owner=model, ownerPlans=plans, destinationArea=area, {surfaces,outdoor}=plans;
      data = {onAutoWalkTo:onNavigate && ((x,z,label)=>{
        if(model===owner && plans===ownerPlans)onNavigate({model:owner,area:destinationArea,surfaces,outdoor:destinationArea===outdoor,x,z,y:floor.y,label});
      }),biome:'verdant_forest',regionName:area.name+' · '+floor.label,localMap:map,
        snapshot:{px:position.x,pz:position.z,facingAngle:angle,camYaw:0,dots:[]}};
    }
    listeners.forEach(fn=>fn());
  }
  function select(index: number, focusPlayer = false) {
    if (!area || !Number.isInteger(index) || index < 0 || index >= area.floors.length || selected === index) return;
    selected = index;
    publish(focusPlayer);
  }
  function update(root: Object3D | null, sceneName: string, player: Vector3, move: {x:number;z:number}, jumpOffset: number) {
    if (move.x || move.z) angle = Math.atan2(move.x, move.z);
    const revision=root?.userData.credentials?.revision??0;
    const permissionsChanged=revision!==credentialRevision;
    const layoutChanged=groundSurfaces !== root?.userData.groundSurfaces;
    credentialRevision=revision;
    const preview=(model===root && layoutChanged && area) ? {area:area.name,occupied,selected} : undefined;
    if (model !== root || layoutChanged) {
      model = root;
      groundSurfaces=root?.userData.groundSurfaces;
      plans = root ? createDemoPlans(root,sceneName) : null;
      area = undefined; occupied = selected = -1; nextUpdate = 0;
      if (!root) publish();
    }
    if(permissionsChanged){plans?.invalidateAccess();nextUpdate=0}
    const now = performance.now();
    if (!root || !plans || now < nextUpdate) return;
    nextUpdate = now+100;
    position.copy(player);
    position.y -= jumpOffset;
    root.worldToLocal(position);
    const active = areaAt(plans,position.x,position.y,position.z);
    const floor = occupiedFloor(active,position.y);
    if (area !== active || occupied !== floor) {
      area = active; occupied = floor;
      selected = preview?.area===area.name && preview.occupied===floor && area.floors[preview.selected] ? preview.selected : floor;
    } else if (!permissionsChanged && data && Math.abs(position.x-data.snapshot.px)<.035 && Math.abs(position.z-data.snapshot.pz)<.035 &&
               Math.abs(angle-data.snapshot.facingAngle)<.025) return;
    publish();
  }
  function destinationAt(x:number,y:number,z:number,label:string):MapDestination|undefined {
    if(!model||!plans)return;
    const area=areaAt(plans,x,y,z);
    return {model,area,surfaces:plans.surfaces,outdoor:area===plans.outdoor,x,y,z,label};
  }
  return { update, destinationAt, getSnapshot:()=>data, subscribe:(fn:()=>void)=>{
    listeners.add(fn);return ()=>{listeners.delete(fn)};
  }};
}
export type DemoMapStore = ReturnType<typeof createDemoMapStore>;
