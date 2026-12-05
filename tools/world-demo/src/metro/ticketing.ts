import * as THREE from 'three';
import type {TownInteractPoint} from '../../../../src/world3d/townTypes';
import {sceneCredentials} from '../sceneCredentials';
import plan from './layout.json';
import {group,palette as c,StationShell} from './shell';

export const fare=2,topUp=6;
const storageKey='world-demo.metro.fare.v1';
type FareState={ticket:boolean;balance:number;inJourney:boolean};
export function loadFare(root:THREE.Object3D) {
  let state:FareState={ticket:false,balance:0,inJourney:false};
  try {
    const saved=JSON.parse(localStorage.getItem(storageKey)??'null');
    if(typeof saved?.ticket==='boolean'&&Number.isSafeInteger(saved.balance)&&saved.balance>=0&&
      typeof saved.inJourney==='boolean')state=saved;
  } catch { /* The station also runs in previews with storage disabled. */ }
  const settings=sceneCredentials(root);
  function save(){
    try{localStorage.setItem(storageKey,JSON.stringify(state));}catch{/* The ticket still works during the session. */}
    settings.changed();
  }
  settings.controls.push({label:'地铁单程票',read:()=>state.ticket?'held':'',write:value=>{
    const next=value==='held';
    if(next!==state.ticket){state.ticket=next;save();}
  }});
  return {state,save};
}

type DeviceActions=NonNullable<TownInteractPoint['objectActions']>;
export function stationDevice(g:StationShell,id:string,label:string,x:number,z:number,
  marker:THREE.Object3D,picks:THREE.Object3D[],actions:DeviceActions) {
  const points:TownInteractPoint[]=(g.root.userData.demoInteractables??=[]);
  points.push({id:'metro-'+id,townName:'汐桥站',kind:'transit_station',label,hint:label,
    x,y:plan.hallY,z,radius:3.4,markerObject:marker,pickObjects:picks,objectActions:actions});
}

export function ticketMachines(g:StationShell,account:ReturnType<typeof loadFare>) {
  const y=plan.hallY,{state}=account;
  for(const {kind,label,x,z} of plan.machines){
    const m=group(g.hall,label+'机'),ticket=kind==='ticket';
    const front=z+.86;
    // Free-standing metal cabinet, tall illuminated header, recessed display and payment fascia.
    g.box(m,x,y,z,2.60,.16,1.64,c.ink);
    g.box(m,x,y+.16,z,2.76,2.95,1.67,0xa8b6ae);
    g.box(m,x,y+3.11,z,2.76,.17,1.67,c.ink);
    g.box(m,x,y+2.69,front,2.64,.40,.08,c.teal);
    g.sign(m,label,x,y+2.90,front+.047,2.40,.34);
    const controls=group(m,'自助机操作面');
    g.box(controls,x-.32,y+1.46,front,1.80,1.10,.12,c.ink);
    g.box(controls,x-.32,y+1.55,front+.068,1.64,.91,.02,0x176965,'light');
    const screen=g.sign(controls,ticket?'单程票':'交通卡',x-.32,y+2.11,front+.086,1.53,.36,0,'#176965');
    g.sign(controls,ticket?`票价 ¥${fare}`:`充值 ¥${topUp}`,x-.32,y+1.76,front+.086,1.53,.24,0,'#176965');
    // Contactless target and PIN keypad share the right-hand service strip.
    g.box(controls,x+.92,y+1.70,front,.42,.56,.09,c.dark);
    g.box(controls,x+.92,y+2.16,front+.051,.27,.035,.015,c.mint,'light');
    for(const dx of [-.11,0,.11])for(const dy of [0,.13,.26])
      g.box(controls,x+.92+dx,y+1.30+dy,front+.04,.079,.08,.032,c.stone);
    if(ticket){
      g.box(controls,x-.25,y+.52,front,1.24,.47,.10,c.dark);
      g.box(controls,x-.25,y+.82,front+.053,1.0,.045,.015,c.mint,'light');
      g.box(controls,x-.25,y+.50,front+.08,1.28,.09,.18,c.steel);
      g.sign(controls,'取票',x-.25,y+1.17,front+.055,.65,.27);
    }else{
      g.box(controls,x-.25,y+.94,front+.076,.94,.12,.32,c.ink);
      g.sign(controls,'交通卡感应区',x-.25,y+1.19,front+.055,1.39,.26);
    }
    g.block(x,y,z,2.76,3.28,1.67);
    const inquiry=()=>`单程票${state.ticket?' 1 张':' 0 张'}，交通卡余额 ${state.balance} 元。`;
    const actions:DeviceActions=ticket?[
      {id:'buy',label:`模拟支付 ${fare} 元购买单程票`,run:()=>{
        if(state.ticket)return '已有一张有效单程票，可直接持票进站。';
        state.ticket=true;account.save();return '模拟支付成功，已取单程票 1 张。';
      }},
      {id:'balance',label:'查看我的票卡',run:inquiry},
    ]:[
      {id:'top-up',label:`模拟支付 ${topUp} 元充值`,run:()=>{
        state.balance+=topUp;account.save();return `充值成功，交通卡余额 ${state.balance} 元。`;
      }},
      {id:'balance',label:'查询卡余额',run:inquiry},
    ];
    stationDevice(g,kind,label+'机',x,front+.12,screen,[controls],actions);
  }
}
