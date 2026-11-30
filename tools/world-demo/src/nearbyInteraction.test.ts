import { describe, expect, it } from 'vitest';
import { buildNearbyInteractionActions, isCharacterInteraction } from './nearbyInteraction';
import type { ProximityAutoDoor3D, TownInteractPoint } from '../../../src/world3d/townTypes';

const makeDoor=(id:string,label:string):ProximityAutoDoor3D=>({id,label,mode:'manual',mechanism:'sliding',worldX:0,worldY:0,worldZ:0,triggerRadius:3,openT:0,isOpen:false,applyOpenT:()=>{}});
const makePoint=(id:string,label:string,door:ProximityAutoDoor3D):TownInteractPoint=>({id,townName:'Demo',kind:'building_door',label,hint:'',x:0,y:0,z:0,radius:3,doorRef:door});

describe('nearby interaction list',()=>{
 it('shows the kitchen door alongside nearby cabinet actions with distinct targets',()=>{
  const door=makeDoor('kitchen','厨房玻璃推拉门'),drawer=makeDoor('drawer','厨房高柜');
  drawer.interactionKind='cabinet';drawer.furnitureParts=[{label:'抽屉',door:drawer},{label:'上层柜门',door:makeDoor('upper','厨房高柜')}];
  const list=buildNearbyInteractionActions([{id:'cabinet',point:makePoint('cabinet','厨房高柜',drawer)},{id:'kitchen',point:makePoint('kitchen','厨房玻璃推拉门',door)}]);
  expect(list.some(a=>a.targetId==='kitchen'&&a.actionId==='door_toggle'&&a.label.includes('厨房玻璃推拉门'))).toBe(true);
  expect(list.filter(a=>a.targetId==='cabinet').map(a=>a.actionId)).toEqual(['furniture_toggle_0','furniture_toggle_1']);
  expect(new Set(list.map(a=>a.key)).size).toBe(list.length);
  drawer.isOpen=true;const changed=buildNearbyInteractionActions([{id:'kitchen',point:makePoint('kitchen','厨房玻璃推拉门',door)},{id:'cabinet',point:makePoint('cabinet','厨房高柜',drawer)}]);
  expect(changed.find(a=>a.targetId==='cabinet'&&a.actionId==='furniture_toggle_0')?.key).toBe(list[0].key);
  expect(changed.find(a=>a.targetId==='cabinet'&&a.actionId==='furniture_toggle_0')?.label).toContain('关闭抽屉');
 });
 it('keeps window and curtain actions together with nearby vehicles',()=>{
  const actions=buildNearbyInteractionActions([{id:'window',window:{label:'卧室窗户',mechanism:'sliding',isOpen:false},curtain:{label:'窗帘'}},{id:'vehicle',vehicle:{label:'汽车',doorLabel:'车门',isOpen:false}}]);
  expect(actions.map(a=>[a.targetId,a.actionId])).toEqual([['window','window_toggle'],['window','curtain_adjust'],['vehicle','vehicle_toggle'],['vehicle','vehicle_inspect']]);
 });
 it('uses lists for people, hotspots for objects, and only offers lock inspection after failure',()=>{
  const door=makeDoor('door','房门'),point=makePoint('door','房门',door);
  expect(isCharacterInteraction({id:'door',point})).toBe(false);
  expect(isCharacterInteraction({id:'npc',character:true})).toBe(true);
  expect(buildNearbyInteractionActions([{id:'door',point}]).map(a=>a.actionId)).toEqual(['door_toggle']);
  expect(buildNearbyInteractionActions([{id:'door',point,showInspect:true}]).map(a=>a.actionId)).toEqual(['door_toggle','door_inspect']);
 });
});
