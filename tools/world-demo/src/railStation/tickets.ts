import * as THREE from 'three';
import { createNpcBillboard } from '../../../../src/world3d/townAssetLoader';
import type { ProximityAutoDoor3D,TownInteractPoint } from '../../../../src/world3d/townTypes';
import {sceneCredentials} from '../sceneCredentials';
import { pixelSign } from '../plaza/signs';
import { color,group,type Section,type StationKit } from './kit';
import p from './plan.json';

const storageKey='tideport-c01-pass-v1';
type Stage='outside'|'issued'|'admitted';

function savedStage():Stage {
  try {
    const value=sessionStorage.getItem(storageKey);
    if(value==='issued'||value==='admitted')return value;
  }catch { /* A private or headless preview may have no browser storage. */ }
  return 'outside';
}

export function allowRailGate(root:THREE.Group,door:ProximityAutoDoor3D,enabled:boolean) {
  const allowed:ProximityAutoDoor3D[]=root.userData.storefrontDoors??=[];
  const index=allowed.indexOf(door);
  if(enabled&&index<0)allowed.push(door);
  if(!enabled&&index>=0)allowed.splice(index,1);
}

export function fitTicketing(k:StationKit,northFacade:Section,hasStaffCard:()=>boolean) {
  const {root}=k, points:TownInteractPoint[]=root.userData.demoInteractables;
  const settings=sceneCredentials(root);
  const [left,right]=p.northDoors[1],x=(left+right)/2,z=p.hall[1]+1.55;
  const width=right-left-.78;
  const wings=[-1,1].map(side=>{
    const hinge=group(northFacade,'检票闸翼');
    hinge.position.set(x+side*width/2,0,z);
    k.box(hinge,-side*width/4,.42,0,width/2-.04,1.04,.13,color.mint,'glass');
    k.box(hinge,-side*width/4,1.46,0,width/2-.04,.09,.16,color.teal);
    return hinge;
  });
  const collider=k.block(northFacade,x,0,z,width,1.55,.14);
  collider.maxY=undefined;
  const gate:ProximityAutoDoor3D={id:'rail-ticket-gate',label:'C01 进站检票口',mode:'auto',
    mechanism:'swing',worldX:x,worldY:0,worldZ:z,triggerRadius:3.4,openT:0,collider,
    applyOpenT:t=>{wings[0].rotation.y=t*Math.PI/2;wings[1].rotation.y=-t*Math.PI/2;}};
  const terminal=group(root,'售票窗出票机');
  const plate=new THREE.Mesh(new THREE.BoxGeometry(.8,.18,.92),new THREE.MeshLambertMaterial({color:color.brass}));
  plate.position.set(p.staffWallX+.7,1.78,11.51);plate.name='车票出单托盘';terminal.add(plate);
  k.box(terminal,p.staffWallX+.34,1.68,11.51,.30,.53,.89,color.teal);
  k.box(terminal,p.staffWallX+.505,1.92,11.51,.035,.10,.56,color.rubber);
  const receipt=new THREE.Mesh(new THREE.BoxGeometry(.48,.035,.44),new THREE.MeshLambertMaterial({color:color.cream}));
  receipt.name='C01 单程车票';receipt.position.set(p.staffWallX+.69,1.89,11.51);terminal.add(receipt);
  k.box(terminal,p.staffWallX+.75,1.91,11.51,.045,.012,.34,color.teal);
  k.box(terminal,p.staffWallX+.63,1.91,11.51,.025,.012,.29,color.brass);
  k.sign(root,'C01  东湾',p.staffWallX+.852,1.06,11.5,2.16,.64,Math.PI/2);
  const reader=new THREE.Mesh(new THREE.BoxGeometry(.48,.12,.51),new THREE.MeshLambertMaterial({color:color.mint}));
  reader.position.set(right,1.79,z+.72);reader.name='C01 验票读头';northFacade.add(reader);
  const board=k.sign(northFacade,'请先领票',x,3.22,z+.13,4.64,.84);
  k.box(northFacade,x,2.74,z,4.9,.96,.20,color.iron);
  for(const sx of [x-1.75,x+1.75])k.box(northFacade,sx,3.70,z,.08,.35,.08,color.iron);
  const sprite='/sprites/people/clerk.png';
  const clerkX=p.staffWallX-1.43,clerkZ=12.72;
  if(typeof document!=='undefined'&&typeof Image!=='undefined'){
    const clerk=createNpcBillboard(sprite,clerkX,.02,clerkZ,3.05);
    clerk.name='海岸线售票员';root.add(clerk);(root.userData.demoNpcs??=[]).push(clerk);
  }
  k.box(root,clerkX-.5,0,clerkZ-.85,.80,.85,.67,color.timber);
  k.box(root,clerkX-.5,.82,clerkZ-.85,1.13,.16,1.03,color.teal);
  points.push({id:'rail-ticket-clerk',townName:root.name,kind:'npc_chat',label:'售票员',hint:'车次问询',
    x:p.staffWallX+.94,y:0,z:clerkZ,radius:4.8,markerY:2,
    npcProfile:{id:'rail-ticket-clerk',name:'汐港站售票员',role:'售票员',sprite,greeting:'C01 海岸线开往东湾，取票请点窗前票盘。',
      chatLines:['安检后在北侧检票。出闸后可走主梯，也可沿右侧通道转入坡道上车。'],battleSpecies:'',canBattle:false}});
  let stage=savedStage(),crossing=false,clearing=false,display='';
  function status(text:string) {
    if(text===display)return;
    display=board.name=text;
    if(typeof document==='undefined')return;
    const mat=board.material;
    const map=pixelSign(text,4.64,.84,'#254b47');
    mat.map?.dispose();mat.map=map??null;mat.color.setHex(0xffffff);mat.needsUpdate=true;
  }
  function setStage(next:Stage) {
    if(stage===next)return;
    stage=next;
    try {if(next==='outside') sessionStorage.removeItem(storageKey);else sessionStorage.setItem(storageKey,next);}catch {}
    allowRailGate(root,gate,stage==='issued');
    settings.changed();
  }
  settings.controls.push({label:'C01 单程票',choices:[
    {value:'outside',label:'无票'},{value:'issued',label:'持票待检'},{value:'admitted',label:'已检票'},
  ],read:()=>stage,write:value=>{
    if((value!=='outside'&&value!=='issued'&&value!=='admitted')||value===stage)return;
    crossing=false;clearing=false;
    gate.openT=0;gate.applyOpenT(0,1);collider.disabled=false;
    setStage(value);status(value==='admitted'?'C01  已检票':value==='issued'?'C01  请验票':'C01  请先领票');
  }});
  function issue(){
    if(stage==='admitted')return '这张 C01 车票已检票。请先出站，再领取下一程车票。';
    if(stage==='issued')return '你已持有 C01 汐港至东湾单程票，请经安检前往 1 号检票口。';
    setStage('issued');status('C01  请验票');
    return '已领取 C01 汐港至东湾单程票。请经安检后从 1 号检票口进站。';
  }
  function inspect(){
    if(stage==='outside'){status('无票  请至售票窗');return '未找到车票。请到西侧售票窗领取 C01 东湾单程票。';}
    if(stage==='admitted')return 'C01 已检票，请从东厅出站。';
    status('C01  请通行');return 'C01 票证有效。请从候车厅一侧通过，过闸时核销一次。';
  }
  points.push({id:'rail-issue-ticket',townName:root.name,kind:'transit_station',label:'汐港站售票窗',hint:'领取车票',
    x:p.staffWallX+1.12,y:0,z:plate.position.z,radius:4.8,markerObject:receipt,pickObjects:[terminal],
    objectActions:[{id:'issue',label:'领取 C01 东湾单程票',run:issue}]});
  points.push({id:'rail-check-ticket',townName:root.name,kind:'transit_station',label:'1 号检票机',hint:'验票',
    x:right,y:0,z:z+.72,radius:4,markerObject:reader,pickObjects:[reader],
    objectActions:[{id:'scan',label:'查验 C01 车票',run:inspect}]});
  const inRestroom=(x:number,z:number)=>{
    const [l,n,r,s]=p.restroomWing.bounds;return x>=l&&x<=r&&z>=n&&z<=s;
  };
  const onPaidSide=(px:number,pz:number)=>(pz<p.hall[1]&&!inRestroom(px,pz))||
    (px>=left&&px<=right&&pz<z);
  root.userData.checkPreviewJump=(px:number,_y:number,pz:number)=>{
    const backstage=px>=p.hall[0]&&px<=p.staffWallX&&pz>=p.hall[1]&&pz<=p.hall[3];
    const privateStair=px>=p.staffApron[0]&&px<=p.staffApron[2]&&pz>=p.staffGateLandingZ&&pz<=p.staffApron[3];
    if(backstage||privateStair)return hasStaffCard()?undefined:'铁路职工专用区域。';
    if(pz<p.platform[1]){
      const onBridge=pz >= p.cars[0][3] && p.carDoors.some(x=>Math.abs(x-px)<=p.carDoorWidth/2);
      const inSaloon=p.cars.some(([l,n,r,s],i)=>px >= l+(i===0?2.2:0) && px <= r-(i===1?2.2:0) && pz>=n && pz<=s);
      const centerZ=(p.cars[0][1]+p.cars[0][3])/2;
      const inGangway=px>=p.cars[0][2] && px<=p.cars[1][0] && Math.abs(pz-centerZ)<=p.gangwayWidth/2;
      if(!onBridge && !inSaloon && !inGangway)return '请在旅客车厢与站台范围内定位。';
    }
    if(hasStaffCard())return undefined;
    if(onPaidSide(px,pz)&&stage!=='admitted')return '请在售票窗领票并通过检票口，再前往站台。';
    if(!onPaidSide(px,pz)&&stage==='admitted')return '本次行程已检票，请经东厅出站闸结束行程。';
    return undefined;
  };
  root.userData.previewFallbackPoint=()=>stage==='admitted'?[-8.5,p.platformY,-19.5]:[-4,0,29];
  allowRailGate(root,gate,stage==='issued');
  function leave(){
    if(stage==='admitted'){setStage('outside');status('出站完成');}
    crossing=false;clearing=false;
  }
  function update(player:THREE.Vector3,dt:number){
    const body=.88/root.scale.x,delta=player.z-z;
    const lane=Math.abs(player.x-x)<width/2;
    const near=lane&&Math.abs(delta)<gate.triggerRadius+body&&Math.abs(player.y)<2.8/root.scale.x;
    if(stage==='issued'&&near&&delta>=0)crossing=true;
    if(!near){crossing=false;clearing=false;}
    if(clearing&&delta<-(body+1.4))clearing=false;
    if(crossing&&delta<-(body+.12)){
      setStage('admitted');crossing=false;clearing=true;status('C01  已检票');
    }
    gate.openT=THREE.MathUtils.clamp(gate.openT+(crossing||clearing?1:-1)*dt*7,0,1);
    gate.applyOpenT(gate.openT,1);
    collider.disabled=(crossing||clearing)&&gate.openT>.85;
    if(stage==='outside')status(near?'无票  请至售票窗':'C01  请先领票');
    if(stage==='issued')status(crossing?'C01  请通行':'C01  请验票');
  }
  return {update,leave};
}
