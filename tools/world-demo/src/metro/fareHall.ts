import * as THREE from 'three';
import type { ProximityAutoDoor3D } from '../../../../src/world3d/townTypes';
import {sceneCredentials} from '../sceneCredentials';
import { fare,loadFare,stationDevice,ticketMachines } from './ticketing';
import plan from './layout.json';
import {trackExclusions} from './boarding';
import { group, palette as c, StationShell } from './shell';

const {hallY:y,gateX,gatePostsZ:posts} = plan;


export function fareHall(g:StationShell,hasStaffCard:()=>boolean) {
  const hall=g.hall,account=loadFare(g.root),{state}=account;
  ticketMachines(g,account);
  const sx=-17.5,sz=-2;
  g.solid(hall,sx,y,sz,.46,3.26,.55,c.ink);
  g.box(hall,sx,y+3.0,sz,8.15,1.56,.30,c.ink);
  for(const side of [-1,1])g.sign(hall,'自动售票 · 充值',sx,y+3.79,sz+side*.16,
    7.68,.88,side===1?0:Math.PI);

  for (const z of posts) {
    g.solid(hall,gateX,y,z,2.2,1.95,.86,c.steel);
    g.box(hall,gateX,y+1.95,z,2.04,.15,.73,c.ink);
    // The housing footprint also separates adjacent lanes during a jump.
    g.block(gateX,y,z,2.2,4.25,.86);
  }
  for (const [lo,hi] of [[plan.bounds.minZ,posts[0]],[posts[posts.length-1],plan.bounds.maxZ]]) {
    const z=(hi+lo)/2,length=hi-lo;
    g.box(hall,gateX,y,z,.33,.29,length,c.teal);
    g.box(hall,gateX,y+.29,z,.15,2.32,length,c.mint,'glass');
    g.box(hall,gateX,y+2.61,z,.24,.12,length,c.ink);
    for (let k=lo;k<hi;k+=2.7) g.box(hall,gateX,y,k,.27,2.67,.13,c.steel);
    g.block(gateX,y,z,.3,5.65,length,true);
  }
  g.box(hall,gateX,y+4.36,0,.44,.89,12.5,c.ink);
  g.sign(hall,'检票进站  ↑',gateX-.228,y+4.79,0,8.5,.84,-Math.PI/2);
  g.sign(hall,'出站  A · B',gateX+.228,y+4.79,0,8.5,.84,Math.PI/2);

  const glass=new THREE.MeshLambertMaterial({color:0x50958a,emissive:0x183a34});
  const unit=new THREE.BoxGeometry(1,1,1);
  const gates=posts.slice(1).map((z,i)=>{
    const mid=(z+posts[i])/2, span=z-posts[i]-.86;
    const doorCollider=g.block(gateX,y,mid,.23,5.6,span);
    const leaves=[-1,1].map(side=>{
      const leaf=new THREE.Mesh(unit,glass);leaf.name='检票翼门';
      leaf.position.set(gateX,y+1.2,mid+side*span/4);
      leaf.scale.set(.19,1.48,span/2);hall.add(leaf);
      return leaf;
    });
    const spec:ProximityAutoDoor3D={id:'metro-gate-'+i,mode:'auto',mechanism:'sliding',
      collider:doorCollider,worldX:gateX,worldY:y,worldZ:mid,triggerRadius:3.7,openT:0,applyOpenT:t=>{
        leaves.forEach((leaf,k)=>{
          const length=(span/2)*(1-t)+.015;
          leaf.scale.z=length;
          leaf.position.z=mid+(k?1:-1)*(span/2-length/2);
        });
        doorCollider.disabled=t>.96;
      }};
    return spec;
  });
  // Tickets are purchased up front. Stored value needs a deliberate tap at the entry reader.
  // A cancelled approach never debits the card, and pathfinding never performs a payment.
  const allowed:ProximityAutoDoor3D[]=[];
  g.root.userData.storefrontDoors=allowed;
  let lastX:number|undefined,lastZ=0,lastY=0;
  g.root.userData.checkPreviewJump=(x:number,level:number,z:number)=>{
    const staff=plan.staff;
    if(Math.abs(level-y)<1&&x>=staff.minX&&x<=staff.maxX&&z>=staff.minZ&&z<=staff.maxZ)
      return hasStaffCard()?undefined:'站务室限工作人员进入。';
    if(level<=plan.platformY+.6&&trackExclusions.some(r=>x>=r.minX&&x<=r.maxX&&z>=r.minZ&&z<=r.maxZ))return '轨行区禁止进入。';
    const paidSide=level<y-.8||(level<y+.8&&x>=gateX);
    if(paidSide&&!state.inJourney)return '请在 B1 刷票或刷卡进站后前往站台。';
    if(!paidSide&&state.inJourney)return '当前行程尚未结束，请先通过 B1 出站闸机。';
    return undefined;
  };
  g.root.userData.previewFallbackPoint=()=>state.inJourney?[1.5,y,0]:[-22,plan.streetY,-4];
  let cardLane:ProximityAutoDoor3D|undefined,readSeconds=0;
  const mayPass=(gate:ProximityAutoDoor3D)=>state.inJourney||state.ticket||(gate===cardLane&&state.balance>=fare);
  function syncPassages(){
    allowed.length=0;
    for(const gate of gates)if(mayPass(gate))allowed.push(gate);
  }
  syncPassages();
  sceneCredentials(g.root).addEventListener('change',syncPassages);
  const displays=gates.map((gate,i)=>{
    const indicators=[-1,1].map(side=>{
      const post=side<0?posts[i+1]:posts[i],faceX=gateX+side*1.16;
      const angle=side*Math.PI/2;
      const readerName=`${i+1} 号闸 · ${side<0?'进站':'出站'}读卡器`;
      const housing=group(hall,readerName);
      housing.position.set(faceX,y+2.05,post);
      housing.rotation.y=angle;
      g.box(housing,0,-.11,-.03,.64,.19,.44,c.ink);
      const pad=group(housing,'感应面');
      pad.position.set(0,.08,.095);
      pad.rotation.x=-.78;
      g.box(pad,0,-.30,0,.66,.60,.07,c.ink);
      g.box(pad,0,-.24,.038,.55,.48,.015,c.teal);
      const reader=g.sign(pad,'刷卡',0,.045,.049,.49,.26,0,'#376761');
      g.box(pad,0,-.17,.053,.35,.045,.015,c.mint,'light');
      const messages=(side<0?['请验票','请购票','请刷卡','请通行']:['出口','请通行']).map(word=>{
        const sign=g.sign(hall,word,faceX,y+1.09,post,.77,.34,angle,
          word==='请通行'?'#237454':'#554833');
        sign.visible=false;return sign;
      });
      const inspect=()=>state.inJourney?'已在付费区，可从任一闸道出站。':
        state.ticket?'持票对准闸道即可进站。':state.balance<fare?'暂无有效车票，请先购票或充值。':
        `交通卡余额 ${state.balance} 元，请在进站端刷卡。`;
      const tap=()=>{
        if(state.inJourney||state.ticket||state.balance<fare)return inspect();
        cardLane=gate;readSeconds=12;syncPassages();
        return `已读卡，请从本闸进站。通过时扣 ${fare} 元。`;
      };
      const actions=side<0?[
        {id:'tap',label:`交通卡刷卡进站 · ${fare} 元`,run:tap},
        {id:'status',label:'查询票卡',run:inspect},
      ]:[{id:'exit',label:'查验出站',run:()=>state.inJourney
        ?'当前行程有效，请从本闸出站。':'没有有效进站记录，请从进站端验票。'}];
      stationDevice(g,`reader-${i}-${side<0?'in':'out'}`,readerName,
        faceX+side*.16,post,reader,[pad],actions);
      return messages;
    });
    return {gate,entry:indicators[0],exit:indicators[1]};
  });
  function update(p:THREE.Vector3,dt:number) {
    const atHall=Math.abs(p.y-y)<1.5;
    const near=atHall&&Math.abs(p.x-gateX)<3.5;
    const lane=gates.find(gate=>Math.abs(p.z-gate.worldZ)<2.36);
    const continuous=lastX!==undefined&&Math.hypot(p.x-lastX,p.z-lastZ,p.y-lastY)<2.8;
    readSeconds-=dt;
    if(cardLane&&(!continuous||readSeconds<=0)){cardLane=undefined;syncPassages();}
    if(atHall&&continuous&&lane){
      if(!state.inJourney&&p.x>=gateX&&lastX!<gateX&&(state.ticket||cardLane===lane&&state.balance>=fare)){
        if(state.ticket)state.ticket=false;else state.balance-=fare;
        state.inJourney=true;cardLane=undefined;account.save();
      }else if(state.inJourney&&p.x<=gateX-1.16&&lastX!>gateX-1.16){
        state.inJourney=false;account.save();
      }
    }
    for(const {gate,entry,exit} of displays){
      const valid=mayPass(gate);
      const open=valid&&near&&lane===gate;
      gate.openT=THREE.MathUtils.clamp(gate.openT+(open?1:-1)*dt*6,0,1);
      gate.applyOpenT(gate.openT,1);
      const atReader=near&&lane===gate;
      const entryState=!atReader||p.x>gateX?0:open?3:state.balance>=fare?2:1;
      entry.forEach((sign,i)=>{sign.visible=i===entryState;});
      exit.forEach((sign,i)=>{sign.visible=i===(open&&state.inJourney&&p.x>gateX?1:0);});
    }
    lastX=p.x;lastZ=p.z;lastY=p.y;
  }
  return update;
}
