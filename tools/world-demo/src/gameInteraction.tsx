import React from 'react';
import { createRoot } from 'react-dom/client';
import * as THREE from 'three';
import { ArenaTownSocialAndBusOverlay, type NearbyActionMenuState, type ProjectedBubble2D } from '../../../src/components/arena3d/ArenaTownSocialAndBusOverlay';
import type { ArenaSharedCtx } from '../../../src/components/arena3d/arenaTypesAndProps';
import { buildNearbyInteractionActions, isCharacterInteraction, type NearbyInteractionAction, type NearbyInteractionTarget } from './nearbyInteraction';

type NavigationEntry = {key:string;targetId:string;action?:NearbyInteractionAction};

export function createGameInteraction(viewport:HTMLElement,camera:THREE.Camera,onAction:(action:string,targetId:string)=>void){
 const container=document.createElement('div');container.className='demo-interaction-overlay';container.style.cssText='position:absolute;inset:0;pointer-events:none;z-index:12';viewport.appendChild(container);
 const root=createRoot(container),v=new THREE.Vector3();
 let selectedKey:string|null=null,menuTarget:string|null=null,menuIndex=0,nav:NavigationEntry[]=[],menuActions:NearbyInteractionAction[]=[],targets:NearbyInteractionTarget[]=[];
 let bubble:{text:string;until:number;position:THREE.Vector3}|null=null;
 function project(p:THREE.Vector3){v.copy(p).project(camera);return {sx:(v.x+1)*50,sy:(1-v.y)*50,inView:v.z>=-1&&v.z<=1&&Math.abs(v.x)<=1&&Math.abs(v.y)<=1}}
 const targetName=(target:NearbyInteractionTarget)=>target.seat?(target.seat.occupied?'起身':target.seat.lying?'躺下':'坐下')+' · '+target.seat.label:
  target.computer?.label??target.lift?.label??target.ladder?.label??target.window?.label??target.curtain?.label??target.vehicle?.label??target.point?.label??'物品';
 function run(action:NearbyInteractionAction){onAction(action.actionId,action.targetId)}
 function activateObject(target:NearbyInteractionTarget|undefined){
  if(!target)return;
  const targetId=target.id;
  const options=buildNearbyInteractionActions([target]);if(options.length===1){menuTarget=null;run(options[0]);return}
  if(options.length>1){if(menuTarget===targetId){menuTarget=null;return}menuTarget=targetId;menuActions=options;menuIndex=0}
 }
 function selectNavigation(index:number){if(nav.length)selectedKey=nav[(index+nav.length)%nav.length].key}
 function executeMenu(index:number){const action=menuActions[index];if(!action)return;run(action);if(menuTarget)menuTarget=null}
 const api={
  activateObject,
  get menuTargetId(){return menuTarget},
  next:()=>{if(menuTarget&&menuActions.length){menuIndex=(menuIndex+1)%menuActions.length;return}const index=nav.findIndex(item=>item.key===selectedKey);selectNavigation(index+1)},
  execute:()=>{if(menuTarget){executeMenu(menuIndex);return}const entry=nav.find(item=>item.key===selectedKey);if(entry?.action)run(entry.action);else if(entry)activateObject(targets.find(t=>t.id===entry.targetId))},
  closeMenu:()=>{if(!menuTarget)return false;menuTarget=null;return true},
  dismiss:()=>{const hadBubble=Boolean(bubble&&bubble.until>Date.now());bubble=null;targets=[];nav=[];menuActions=[];selectedKey=null;menuTarget=null;return hadBubble},
  speak:(text:string,position:THREE.Vector3)=>{bubble={text,position:position.clone(),until:Date.now()+3500}},
  update:(incoming:NearbyInteractionTarget[],remote?:NearbyInteractionTarget)=>{
   targets=incoming;
   const characters=targets.filter(isCharacterInteraction),objects=targets.filter(target=>!isCharacterInteraction(target));
   const characterActions=buildNearbyInteractionActions(characters);
   const byTarget=new Map(objects.map(target=>[target.id,buildNearbyInteractionActions([target])]));
   nav=targets.flatMap(target=>isCharacterInteraction(target)?characterActions.filter(action=>action.targetId===target.id).map(action=>({key:action.key,targetId:target.id,action})):((byTarget.get(target.id)?.length??0)>0?[{key:JSON.stringify(['object',target.id]),targetId:target.id}]:[]));
   if(!nav.some(entry=>entry.key===selectedKey))selectedKey=nav[0]?.key??null;
   const activeObject=menuTarget?(objects.find(target=>target.id===menuTarget)??(remote?.id===menuTarget?remote:undefined)):undefined;
   if(!activeObject)menuTarget=null;
   let menu:NearbyActionMenuState|null=null,selectedIndex=-1;
   if(activeObject?.position){
    menuActions=byTarget.get(activeObject.id)??buildNearbyInteractionActions([activeObject]);menuIndex=menuActions.length?Math.min(menuIndex,menuActions.length-1):0;selectedIndex=menuIndex;
    const pos=activeObject.position;menu={targetId:activeObject.id,speakerName:targetName(activeObject),wx:pos.x,wy:pos.y,wz:pos.z,...project(pos.clone().add(new THREE.Vector3(0,.25,0))),actions:menuActions.map(a=>({id:a.key,label:a.label,icon:a.icon})),scrollActions:true};
   }else if(characters.length&&characterActions.length){
    menuActions=characterActions;selectedIndex=characterActions.findIndex(action=>action.key===selectedKey);
    const pos=characters[0].position??new THREE.Vector3();menu={targetId:'nearby-characters',speakerName:characters.length>1?'附近的人':targetName(characters[0]),wx:pos.x,wy:pos.y,wz:pos.z,...project(pos.clone().add(new THREE.Vector3(0,2.4,0))),actions:characterActions.map(a=>({id:a.key,label:a.label,icon:a.icon})),scrollActions:true};
   }else menuActions=[];
   const projectedBubbles:ProjectedBubble2D[]=bubble&&bubble.until>Date.now()?[{id:'demo-chat',speakerName:'阿弘',text:bubble.text,pageIdx:0,totalPages:1,...project(bubble.position.clone().add(new THREE.Vector3(0,3.1,0)))}]:[];
   const selectMenu=(i:number)=>{if(menuTarget)menuIndex=i;else if(menuActions[i])selectedKey=menuActions[i].key};
   const ctx={nearbyInteract:menu,interactOptionIdx:selectedIndex,setInteractOptionIdx:selectMenu,executeInteractActionRef:{current:executeMenu},projectedBubbles,worldBubblesRef:{current:[]},autoNavTargetsRef:{current:[]},simRef:{current:null},hubModal:'none'} as unknown as ArenaSharedCtx;
   const selectedTarget=nav.find(entry=>entry.key===selectedKey)?.targetId;
   root.render(<><ArenaTownSocialAndBusOverlay ctx={ctx}/>{objects.map(target=>{
    if(!target.position||(byTarget.get(target.id)?.length??0)===0)return null;
    const screen=project(target.position);if(!screen.inView)return null;
    const focused=selectedTarget===target.id||menuTarget===target.id,name=targetName(target);
    return <button key={target.id} type="button" className={`demo-object-hotspot${target.point?.furniturePartIndex!==undefined?' is-handle':''}${focused?' is-selected':''}`} style={{left:`${screen.sx}%`,top:`${screen.sy}%`}} aria-label={`互动：${name}`} title={name} onPointerDown={event=>event.stopPropagation()} onClick={event=>{event.stopPropagation();selectedKey=JSON.stringify(['object',target.id]);activateObject(target)}}><span className="demo-object-hotspot-core"/>{focused&&<span className="demo-object-hotspot-key">E</span>}</button>;
   })}</>);
  },
 };
 return api;
}
