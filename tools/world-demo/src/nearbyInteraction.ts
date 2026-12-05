import { buildInteractActionsForTarget } from '../../../src/components/arena3d/ArenaTownSocialAndBusOverlay';
import type { TownInteractPoint } from '../../../src/world3d/townTypes';
import type * as THREE from 'three';

export interface NearbyInteractionTarget {
 id:string;
 position?:THREE.Vector3;
 character?:boolean;
 showInspect?:boolean;
 computer?:{label:string};
 seat?:{label:string;occupied:boolean;lying?:boolean};
 point?:TownInteractPoint;
 vehicle?:{label:string;doorLabel?:string;isOpen:boolean};
 curtain?:{label:string};
 lift?:{label:string;up:boolean;destinations?:{label:string;index:number}[];control:'hall'|'cabin';openDoors?:boolean};
 ladder?:{label:string;up:boolean};
 window?:{label:string;mechanism:'sliding'|'casement'|'awning';isOpen:boolean};
}
export interface NearbyInteractionAction { key:string; targetId:string; actionId:string; label:string; icon:string }

/** Each tracked handle gets its own hit surface. Older units without individual
 * anchors keep their existing compartment menu. */
export function furnitureHandleTargets(point:TownInteractPoint):TownInteractPoint[]{
 const parts=point.doorRef?.furnitureParts,panels=point.pickObjects;
 if(!parts?.length||panels?.length!==parts.length||parts.some(part=>!part.handle))return [point];
 return parts.map((part,index)=>({...point,id:index===0?point.id:`${point.id}-${index}`,
  label:parts.length>1?`${point.label} · ${part.label}`:point.label,
  markerObject:part.handle,pickObjects:[panels[index]],furniturePartIndex:index}));
}

/** Staff and NPCs keep conversational action lists; physical objects get hotspots. */
export function isCharacterInteraction(target:NearbyInteractionTarget):boolean {
 return Boolean(target.character||target.point?.npcProfile||['npc_chat','hotel_desk','pokemon_center','poke_mart','restaurant'].includes(target.point?.kind??''));
}

/** Flatten every reachable target into one list; IDs remain unique across targets. */
export function buildNearbyInteractionActions(targets:NearbyInteractionTarget[]):NearbyInteractionAction[] {
 const many=targets.length>1;
 return targets.flatMap(target=>{
  const {point,vehicle,curtain,ladder,lift,window:win}=target;
  if(target.computer)return [{key:JSON.stringify([target.id,'computer_use']),targetId:target.id,actionId:'computer_use',label:'使用电脑',icon:'/sprites/items/town-map.png'}];
  if(target.seat){
    const actionId=target.seat.occupied?'stand':target.seat.lying?'lie':'sit';
    return [{key:JSON.stringify([target.id,actionId]),targetId:target.id,actionId,
      label:target.seat.occupied?'起身':target.seat.lying?'躺下':'坐下',icon:'/sprites/items/town-map.png'}];
  }
  if(point?.objectActions){
    return point.objectActions.map(({id,label})=>({
      key:JSON.stringify([target.id,id]),targetId:target.id,actionId:id,
      label:many?`${point.label} · ${label}`:label,icon:'/sprites/items/town-map.png',
    }));
  }
  if(point?.furniturePartIndex!==undefined){
    const index=point.furniturePartIndex,part=point.doorRef!.furnitureParts![index],actionId='furniture_toggle_'+index;
    return [{key:JSON.stringify([target.id,actionId]),targetId:target.id,actionId,label:(part.door.isOpen?'关闭':'打开')+part.label,icon:'/sprites/items/poke-ball.png'}];
  }
  const info=vehicle||curtain||ladder||lift?null:buildInteractActionsForTarget(point??({kind:'npc_chat',label:'附近的人',npcProfile:{name:'阿弘',role:'街头见习训练家',canBattle:false}} as TownInteractPoint),null);
  const liftAction=lift?.control==='hall'?{id:'lift_call',label:'呼叫电梯'}:
    lift?.openDoors?{id:'lift_open',label:'开门'}:{id:'lift_ride',label:lift?.up?'前往 1F':'前往 B1'};
  const floorActions=lift?.control==='cabin'&&!lift.openDoors&&lift.destinations?.length
    ?lift.destinations.map(d=>({id:lift.destinations!.length===1?'lift_ride':'lift_ride_'+d.index,label:'前往 '+d.label}))
    :[liftAction];
  const actions=lift?floorActions.map(action=>({...action,icon:'/sprites/items/town-map.png'})):ladder?[{id:'ladder_climb',label:ladder.up?'爬上屋顶':'爬下去',icon:'/sprites/items/town-map.png'}]:win?[{id:'window_toggle',label:`${win.isOpen?'关闭':'打开'}窗户（${{sliding:'推拉',casement:'平开',awning:'上悬'}[win.mechanism]}）`,icon:'/sprites/items/town-map.png'},{id:'curtain_adjust',label:'调整窗帘',icon:'/sprites/items/town-map.png'}]:curtain?[{id:'curtain_adjust',label:'调整窗帘',icon:'/sprites/items/town-map.png'}]:vehicle?[...(vehicle.doorLabel?[{id:'vehicle_toggle',label:`${vehicle.isOpen?'关闭':'打开'}${vehicle.doorLabel}`,icon:'/sprites/items/poke-ball.png'}]:[]),{id:'vehicle_inspect',label:'查看车辆',icon:'/sprites/items/town-map.png'}]:info!.actions.filter(a=>a.id.startsWith('furniture_toggle_')||['chat','ask','door_toggle','hotel_checkin','hotel_checkout','rest'].includes(a.id)||(a.id==='door_inspect'&&target.showInspect));
  const name=lift?.label??ladder?.label??win?.label??curtain?.label??vehicle?.label??info!.speakerName;
  return actions.map(action=>({key:JSON.stringify([target.id,action.id]),targetId:target.id,actionId:action.id,label:many?`${name} · ${action.label}`:action.label,icon:action.icon}));
 });
}
