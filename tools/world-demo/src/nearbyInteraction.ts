import { buildInteractActionsForTarget } from '../../../src/components/arena3d/ArenaTownSocialAndBusOverlay';
import type { TownInteractPoint } from '../../../src/world3d/townTypes';
import type * as THREE from 'three';

export interface NearbyInteractionTarget {
 id:string;
 position?:THREE.Vector3;
 character?:boolean;
 showInspect?:boolean;
 point?:TownInteractPoint;
 vehicle?:{label:string;doorLabel?:string;isOpen:boolean};
 curtain?:{label:string};
 ladder?:{label:string;up:boolean};
 window?:{label:string;mechanism:'sliding'|'casement'|'awning';isOpen:boolean};
}
export interface NearbyInteractionAction { key:string; targetId:string; actionId:string; label:string; icon:string }

/** Staff and NPCs keep conversational action lists; physical objects get hotspots. */
export function isCharacterInteraction(target:NearbyInteractionTarget):boolean {
 return Boolean(target.character||target.point?.npcProfile||['npc_chat','hotel_desk','pokemon_center','poke_mart','restaurant'].includes(target.point?.kind??''));
}

/** Flatten every reachable target into one list; IDs remain unique across targets. */
export function buildNearbyInteractionActions(targets:NearbyInteractionTarget[]):NearbyInteractionAction[] {
 const many=targets.length>1;
 return targets.flatMap(target=>{
  const {point,vehicle,curtain,ladder,window:win}=target;
  const info=vehicle||curtain||ladder?null:buildInteractActionsForTarget(point??({kind:'npc_chat',label:'附近的人',npcProfile:{name:'阿弘',role:'街头见习训练家',canBattle:false}} as TownInteractPoint),null);
  const actions=ladder?[{id:'ladder_climb',label:ladder.up?'爬上屋顶':'爬下去',icon:'/sprites/items/town-map.png'}]:win?[{id:'window_toggle',label:`${win.isOpen?'关闭':'打开'}窗户（${{sliding:'推拉',casement:'平开',awning:'上悬'}[win.mechanism]}）`,icon:'/sprites/items/town-map.png'},{id:'curtain_adjust',label:'调整窗帘',icon:'/sprites/items/town-map.png'}]:curtain?[{id:'curtain_adjust',label:'调整窗帘',icon:'/sprites/items/town-map.png'}]:vehicle?[...(vehicle.doorLabel?[{id:'vehicle_toggle',label:`${vehicle.isOpen?'关闭':'打开'}${vehicle.doorLabel}`,icon:'/sprites/items/poke-ball.png'}]:[]),{id:'vehicle_inspect',label:'查看车辆',icon:'/sprites/items/town-map.png'}]:info!.actions.filter(a=>a.id.startsWith('furniture_toggle_')||['chat','ask','door_toggle','hotel_checkin','hotel_checkout','rest'].includes(a.id)||(a.id==='door_inspect'&&target.showInspect));
  const name=ladder?.label??win?.label??curtain?.label??vehicle?.label??info!.speakerName;
  return actions.map(action=>({key:JSON.stringify([target.id,action.id]),targetId:target.id,actionId:action.id,label:many?`${name} · ${action.label}`:action.label,icon:action.icon}));
 });
}
