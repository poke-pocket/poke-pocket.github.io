import {mountRaisedLetters} from '../../../src/world3d/signage/raisedLetters';
import {addRollerBlinds} from './glassTower/rollerBlinds';
import {addEntranceSign} from './glassTower/entranceSign';
import {lightTower} from './glassTower/lighting';
import type {PlanWall} from './plaza/walls';
import {addCommercialPodium} from './glassTower/commercialPodium';
import * as THREE from 'three';
import {createNpcBillboard} from '../../../src/world3d/townAssetLoader';
import type {TownCollider,TownInteractPoint,ProximityAutoDoor3D} from '../../../src/world3d/townTypes';
import {registerMapArea, type DemoMapArea} from './demoFloorPlans';
import {PlazaGeometry} from './plaza/geometry';
import {outsideRect,type Footprint} from './plaza/footprints';
import {addPassengerLift,liftSize} from './plaza/lift';
import {addRestroomFixture,addSlidingRoomDoor} from './plaza/publicRestroom';
import {addStorefrontDoor} from './plaza/storefrontDoors';
import {accessible,routeBoard} from './plaza/signs';
import {furnishFloor} from './glassTower/furniture';
import {addOfficeStations} from './glassTower/officeWorkstations';
import {furnishSanitarySuite} from './glassTower/restrooms';
import {createAccessFog} from '../../../src/world3d/accessFog3D';
import {liftLetter} from './plaza/transit';
import {depth,width,officeFront,terracePaving,stair,liftBank,shaftWidth,shaftFront,westWC,suiteLength,floorY,floorPlan,resolveOptions,type Wall,type GlassTowerOptions} from './glassTower/plan';
export {defaultGlassTowerOptions,officeFloorRange,type GlassTowerOptions} from './glassTower/plan';

const partition={thickness:.14,color:0xc8c9bb,topGap:.13};
const metal=0x34575a, bronze=0xb18c58, edge=0xe3d8bd;
export function buildGlassTower(options: Partial<GlassTowerOptions> = {}): THREE.Group {
  const config=resolveOptions(options),count=config.officeFloors+2;
  const g=new PlazaGeometry(undefined,width/2,depth/2,'glass-tower'),root=g.root;
  root.name='现代玻璃大楼';
  root.userData.glassTowerOptions=config;
  const layers=Array.from({length:count},(_,i)=>{
    const group=new THREE.Group();group.name=(i+1)+'F · '+(i===0?'入口大堂':i===1?'书廊与选物':'办公');
    g.plan.add(group);return group;
  });
  const concrete=new THREE.MeshLambertMaterial({color:0xd1c5ae}),timber=new THREE.MeshLambertMaterial({color:0xc7a683});
  const terrazzo=new THREE.MeshLambertMaterial({color:0xe4dccc}), carpet=new THREE.MeshLambertMaterial({color:0xb0bdb5});
  const privacy=new THREE.MeshLambertMaterial({color:0x708c84}),service=new THREE.MeshLambertMaterial({color:0x657577});
  const meetingDoorFinish=new THREE.MeshLambertMaterial({color:0xac8464});
  g.glass.color.setHex(0x87b8b7);g.glass.opacity=.23;
  const doors:ProximityAutoDoor3D[]=[],points:TownInteractPoint[]=[],automatic:ReturnType<typeof addStorefrontDoor>[]=[];
  const mapFloors:DemoMapArea['floors']=[];
  const anchors:THREE.Vector3[][]=[],partitions:PlanWall[][]=[];
  function segment(parent:THREE.Group,[x,z,X,Z]:Wall,y:number,h:number,d:number,name:string,color:number,solid=true){
    const w=Math.hypot(X-x,Z-z),a=-Math.atan2(Z-z,X-x);
    g.part(name,(x+X)/2,y,(z+Z)/2,w,h,d,color,a,false,parent);
    if(solid)g.block((x+X)/2,y,(z+Z)/2,w,h,d,a,true);
  }
  function facade(parent:THREE.Group,w:Wall,y:number,h:number){
    const [x,z,X,Z]=w,len=Math.hypot(X-x,Z-z),angle=-Math.atan2(Z-z,X-x);
    const pane=g.mesh('幕墙玻璃',(x+X)/2,y+.12,(z+Z)/2,len,h-.37,.07,g.glass,parent);
    pane.rotation.y=angle;g.block((x+X)/2,y,(z+Z)/2,len,h,.10,angle,true);
    segment(parent,w,y,.14,.22,'窗台压条',metal,false);
    segment(parent,w,y+h-.27,.27,.34,'浅石色楼板封边',edge,false);
    segment(parent,w,y+h*.66,.055,.13,'幕墙横档',metal,false);
    const bays=Math.ceil(len/2.1);
    addRollerBlinds(g,root,parent,'tower-blind-'+[y,x,z,X,Z].join('/'),x,z,X,Z,x===X?(x===0?1:-1):0,z===Z?-1:0,y,h-.31,bays);
    for(let i=0;i<=bays;i++){
      const Xp=x+(X-x)*i/bays,Zp=z+(Z-z)*i/bays,fin=i%3===0;
      g.part('幕墙竖梃',Xp,y+.12,Zp,fin?.15:.07,h-.36,fin?.34:.13,fin?bronze:metal,angle,false,parent);
    }
  }
  const {left,right,start,run,landing}=stair,end=start+run+landing,middle=(left+right)/2;
  function stairwell(parent:THREE.Group,index:number,base:number,h:number){
    for(const w of [[left,start,left,end],[left,end,right,end],[right,end,right,start]] as Wall[])
      segment(parent,w,base,h-.14,.12,'楼梯井侧墙',0xaebeb7);
    if(index===count-1||index===0){
      // At ground the return flight is overhead. At the top the outgoing flight is absent.
      const lo=index===0?middle:left,hi=index===0?right:middle;
      segment(parent,[lo,start,hi,start],base,1.05,.10,'端层防护栏',metal);
    }
    if(index===count-1)return;
    const steps=Math.ceil(h/(2*.18)),tread=run/steps,rise=h/(2*steps);
    for(let flight=0;flight<2;flight++){
      const cx=flight?(middle+right)/2:(left+middle)/2;
      for(let j=0;j<steps;j++){
        const z=start+(flight?steps-j-.5:j+.5)*tread,top=base+rise*(flight*steps+j+1);
        g.slab('楼梯踏面',cx,top,z,middle-left,tread+.001,concrete,parent,rise+.045);
        g.part('踏步防滑条',cx,top+.003,z+(flight?1:-1)*tread*.38,middle-left-.12,.012,.035,bronze,0,false,parent);
        g.part('楼梯扶手',middle,top+.91,z,.08,.07,tread+.02,metal,0,false,parent);
        if(j%3===0)g.part('栏杆立柱',middle,top,z,.06,.94,.06,metal,0,false,parent);
        g.block(middle,top-.05,z,.11,1.05,tread);
      }
    }
    g.slab('楼梯折返平台',middle,base+h/2,start+run+landing/2,right-left,landing,concrete,parent);
  }
  const shafts=liftBank.map(({x,z}):Footprint=>[x-shaftWidth/2,.09,x+shaftWidth/2,z+liftSize.front]);
  const privacyVolumes:THREE.Object3D[]=root.userData.officeAccessFog=[];
  const roomCeilings:{index:number;object:THREE.Group;bounds:Footprint;underside:number}[]=[];
  const stairHole:Footprint=[left,start,right,end];
  for(const [i,parent] of layers.entries()){
    const base=floorY(i),h=floorY(i+1)-base,p=floorPlan(i,config.officeLayout);
    const entranceLamps:THREE.Vector3[]=[];
    partitions.push(p.walls.slice(p.exteriorCount).map(w=>[...w,.18,false,'']));
    const extent=i===2?depth:p.front;
    const floor:Footprint=[0,0,width,p.front];
    const tiles=shafts.reduce<Footprint[]>((parts,cut)=>parts.flatMap(r=>outsideRect(r,cut)),[floor]).flatMap(rect=>i?outsideRect(rect,stairHole):[rect]);
    for(const [x,z,X,Z] of tiles)g.slab('塔楼楼板',(x+X)/2,base,(z+Z)/2,X-x,Z-z,i>1?carpet:i===1?timber:terrazzo,parent,.19);
    if(i===2){
      // Pavers sit on a darker bed, with a continuous slot drain just inside the parapet.
      // A flush walking surface spans the joints and the sliding-door threshold.
      const terraceDepth=depth-p.front;
      const {columns:cols,rows,drainWidth,edgeStrip}=terracePaving;
      const pavedDepth=terraceDepth-drainWidth-edgeStrip;
      const cellW=width/cols,cellD=pavedDepth/rows;
      const paving=[0xc9c1b0,0xcfc7b7,0xc9c3b5,0xc5bfaf];
      g.part('露台铺装基层',width/2,base-.19,p.front+terraceDepth/2,width,.15,terraceDepth,0x536561,0,false,parent);
      for(let j=0;j<rows;j++)for(let k=0;k<cols;k++)
        g.part('露台石板',(k+.5)*cellW,base-.04,p.front+(j+.5)*cellD,cellW-.008,.04,cellD-.008,
          paving[(j+3*k+Math.floor(k/3))%paving.length],0,false,parent);
      const drainZ=p.front+pavedDepth+drainWidth/2;
      for(const side of [-1,1])g.part('线性排水槽',width/2,base-.04,drainZ+side*.029,width,.04,.024,metal,0,false,parent);
      g.part('栏板基座压顶',width/2,base-.04,depth-edgeStrip/2,width,.04,edgeStrip,0xbdb8a9,0,false,parent);
      g.slab('露台铺装行走面',width/2,base,p.front+terraceDepth/2,width,terraceDepth,g.stone,parent).visible=false;
      for(const w of [[0,p.front,0,depth],[0,depth,width,depth],[width,depth,width,p.front]] as Wall[]){
        const [x,z,X,Z]=w,len=Math.hypot(X-x,Z-z),a=-Math.atan2(Z-z,X-x);
        const pane=g.mesh('露台玻璃栏板',(x+X)/2,base+.06,(z+Z)/2,len,1.02,.08,g.glass,parent);
        pane.rotation.y=a;g.block((x+X)/2,base,(z+Z)/2,len,1.1,.10,a,true);
        segment(parent,w,base+1.06,.06,.12,'露台扶手',metal,false);
      }
    }
    for(const [j,w] of p.walls.entries()){
      const outer=j<p.exteriorCount,back=w[1]===0&&w[3]===0;
      if(outer&&!back){
        if(w[0]===0&&w[2]===0){
          segment(parent,[0,0,0,shaftFront],base,h,.20,'梯井外墙',0xb4c3bb);
          facade(parent,[0,shaftFront,0,p.front],base,h);
        }else if(w[0]===width&&w[2]===width){
          segment(parent,[width,0,width,2*suiteLength],base,h,.20,'卫生间外墙',0xb4c3bb);
          facade(parent,[width,2*suiteLength,width,p.front],base,h);
        }else facade(parent,w,base,h);
      }else segment(parent,w,base,h-partition.topGap,outer?.20:partition.thickness,outer?'北侧石材外墙':'室内隔墙',outer?0xa8b7ae:partition.color);
    }
    for(const door of p.doors){
      const {x,z,w,kind,label}=door;
      const height=kind==='glass'?2.98:2.23;
      const alongZ=door.axis==='z', angle=alongZ?-Math.PI/2:0;
      const lintel:Wall=alongZ?[x,z-w/2,x,z+w/2]:[x-w/2,z,x+w/2,z];
      const exterior=z===0;
      const thickness=kind==='glass'?.22:exterior?.20:partition.thickness;
      const finish=kind==='glass'?bronze:exterior?0xa8b7ae:partition.color;
      if(i===0&&kind==='glass'){
        const cap=.27;
        const transom=g.mesh('大堂固定高窗',x,base+height,z,w,h-height-cap,.07,g.glass,parent);
        segment(parent,lintel,base+h-cap,cap,.34,'浅石色楼板封边',edge,false);
        g.block(x,base+height,z,w,h-height,thickness,angle,true);
        const select=addEntranceSign(g,parent,transom,config.entranceSign,entranceLamps);
        root.userData.setEntranceSign=(style:GlassTowerOptions['entranceSign'])=>{config.entranceSign=style;select(style)};
      }else segment(parent,lintel,base+height,h-height-(kind==='glass'?0:partition.topGap),thickness,'门楣',finish);
      if(kind==='glass')automatic.push(addStorefrontDoor(g,label,x,z,0,w,base,parent,true));
      else {
        const id=`tower-${i}-${label}`;
        const finish=kind==='wc'?privacy:kind==='staff'?service:meetingDoorFinish;
        const {door:leaf,point}=addSlidingRoomDoor(g,id,label,x,base,z,w,door.pocket??1,finish,parent,angle);
        if(kind==='staff'){leaf.mode='staff';leaf.inspectNote='员工通道，需要工作证。';point.hint='员工通道'}
        doors.push(leaf);points.push(point);
        const face=z===0||kind==='meeting'||kind==='print'||kind==='pantry'?-1:1;
        const faceOffset=thickness/2+.003;
        const accessibleWC=label==='无障碍卫生间';
        const legend=accessibleWC?'卫生间':kind==='staff'?label+' · 员工':label;
        mountRaisedLetters(parent,legend,x+face*Math.sin(angle)*faceOffset,base+2.51,z+face*Math.cos(angle)*faceOffset,
          kind==='staff'?1.66:1.37,.22,angle+(face>0?0:Math.PI),kind==='wc'?0x264749:0x473b33,accessibleWC?accessible:undefined);
        if(alongZ&&kind==='staff'){
          g.part('员工读卡器',x-.10,base+1.02,z-w/2-.17,.07,.19,.12,metal,0,false,parent);
          g.part('读卡指示灯',x-.14,base+1.16,z-w/2-.17,.015,.02,.08,0xc9ce8c,0,false,parent);
        }
      }
    }
    for(const {x,letter} of liftBank){
      segment(parent,[x-.8,shaftFront,x+.8,shaftFront],base+2.39,h-partition.topGap-2.39,
        partition.thickness,'客梯门楣',partition.color);
      liftLetter(g,letter,x,base+2.48,shaftFront+.086,1,parent);
    }
    const wcWest=liftBank[liftBank.length-1].x+shaftWidth/2;
    const toilets=[{label:'无障碍卫生间',bounds:[wcWest,0,14.8,shaftFront] as Footprint},
      ...p.suites.map(({name,north})=>({label:name,bounds:[westWC,north,width,north+suiteLength] as Footprint}))];
    const ceilings=toilets.map(({label,bounds})=>{
      const [x,z,X,Z]=bounds,object=new THREE.Group(),underside=base+h-.27;
      object.name=label+' · 吊顶';parent.add(object);
      g.part('卫生间吊顶',(x+X)/2,underside,(z+Z)/2,X-x,.08,Z-z,0xe2e4d9,0,false,object);
      const ceiling={index:i,object,bounds,underside};roomCeilings.push(ceiling);return ceiling;
    });
    for(const {name,north} of p.suites)furnishSanitarySuite(g,parent,base,north,name,i,privacy,doors,points);
    addRestroomFixture(g,'toilet',13.82,base,.8,.68,.75,0,parent);
    addRestroomFixture(g,'sink',14.40,base,2.55,.78,.66,-Math.PI/2,parent,'wall');
    g.part('无障碍扶手',14.35,base+.78,.92,.065,.065,1.06,0x738a81,0,false,parent);
    stairwell(parent,i,base,h);
    furnishFloor(g,parent,base,p.items,doors,points);
    addOfficeStations(g,parent,base,p.stations);
    const fog=createAccessFog(p.concealed.map(([x,z,X,Z])=>[x,base+.02,z,X,base+h-.2,Z]));
    parent.add(fog);privacyVolumes.push(fog);
    const title=i===0?'接待大堂':i===1?'书廊与选物':config.officeLayout==='studio'?'开放工作室':'会议套间';
    mountRaisedLetters(parent,(i+1)+'F  '+title,16.6,base+1.7,shaftFront+partition.thickness/2,2.5,.34,0,0x304d50);
    const onward:{label:string;at:[number,number]}[]=i===0
      ? [{label:'南街出口',at:[width/2,depth]},{label:'咖啡吧',at:[17.8,10.1]}]
      : i===1 ? [{label:'书廊',at:[6.2,9.3]},{label:'收银台',at:[17.8,10.1]}]
      : [i===2?{label:'公共露台',at:[width/2,officeFront]}:{label:'文印',at:[8.8,24.6]},
         {label:'会议室',at:[8.8,13.0]}];
    routeBoard(g,i===0?'大堂':i===1?'书廊':'办公','候梯厅导视',[13.4,7.48],0,
      [{label:'客梯',at:[8,5.2]},{label:'卫生间',at:[westWC-1,6.8]}],onward,
      {label:(i+1)+'F',y:base+2.78,ceiling:base+h-.19,parent});
    if(i===0)mountRaisedLetters(parent,'咨询与接待',4.6,base+.53,10.763,1.50,.22,0,0x493f34);
    const lights:number[][]=[[13.3,2.3],[17,2],[20.3,6.2]];
    for(const north of [0,suiteLength])for(const x of [26.3,30.8])lights.push([x,north+2],[x,north+5.4]);
    for(const x of [3.7,8.6,13.4,17.3])lights.push([x,6.5]);
    for(let x=2.4;x<width;x+=4.6)for(let z=10.6;z<p.front-1;z+=4.6){
      if(x>westWC&&z<2*suiteLength||p.restricted.some(([l,n,r,s])=>x>=l&&x<=r&&z>=n&&z<=s))continue;
      lights.push([x,z]);
    }
    if(i>=2)lights.push([22.8,30.9]);
    anchors.push(lights.map(([x,z])=>{
      const ceiling=ceilings.find(({bounds:[l,n,r,s]})=>x>=l&&x<=r&&z>=n&&z<=s);
      const fixtureParent=ceiling?.object??parent;
      g.part('灯具底座',x,base+h-.29,z,1.04,.12,.29,metal,0,false,fixtureParent);
      g.part('店内吸顶灯',x,base+h-.32,z,.97,.033,.21,0xffe7bd,0,false,fixtureParent);
      return new THREE.Vector3(x,base+h-.4,z);
    }));
    anchors[i].push(...entranceLamps);
    const bounds=(x:number,z:number,X:number,Z:number)=>({minX:g.worldX(x),minZ:g.worldZ(z),maxX:g.worldX(X),maxZ:g.worldZ(Z)});
    mapFloors.push({label:(i+1)+'F',y:base*2,bounds:i?bounds(-.3,-.3,width+.3,extent+.3):undefined,labels:p.notes.map(([text,x,z])=>({text,x:g.worldX(x),z:g.worldZ(z)})),
      restricted:p.restricted.map(rect=>bounds(...rect))});
  }

  const stops=layers.map((parent,i)=>({level:floorY(i),label:(i+1)+'F',parent}));
  const cars=liftBank.map(({x,z,letter},index)=>addPassengerLift(g,{id:index?'tower-passenger-'+letter:'tower-passenger',
    label:'客梯 '+letter,x,z,dir:1,stops,initial:Math.min(index,stops.length-1)}));
  root.userData.demoLifts=cars.map(car=>car.spec);root.userData.demoDoors=doors;
  root.userData.demoInteractables=points;root.userData.storefrontDoors=automatic.map(d=>d.door);
  const roof=new THREE.Group();roof.name='屋顶设备层';g.plan.add(roof);
  const top=floorY(count);
  g.mesh('屋面',width/2,top-.15,officeFront/2,width,.24,officeFront,concrete,roof);
  for(const w of [[0,0,width,0],[0,0,0,officeFront],[width,0,width,officeFront],[0,officeFront,width,officeFront]] as Wall[])
    segment(roof,w,top,.40,.23,'屋面女儿墙',edge,false);
  g.part('设备间',12,top+.09,4.1,11.4,1.36,4.0,0x6c837c,0,false,roof);
  for(let j=0;j<7;j++)g.part('设备间百叶',12,top+.17+j*.17,6.13,11.25,.07,.08,metal,0,false,roof);
  g.finishBatches();
  root.traverse(node=>{if(node instanceof THREE.Mesh){node.receiveShadow=true;node.castShadow=!(node.material.transparent||node.material.isMeshBasicMaterial);}});
  registerMapArea(root,{name:root.name,bounds:{minX:g.worldX(0),maxX:g.worldX(width),minZ:g.worldZ(0),maxZ:g.worldZ(depth)},floors:mapFloors,ceiling:2*top});
  const p=new THREE.Vector3(),actor=new THREE.Vector3(),cameraLocal=new THREE.Vector3();
  const fixedLights=lightTower(g.plan,anchors,partitions);
  root.userData.updateFixtureLighting=fixedLights.update;
  // Reuse four real luminaires around the occupied room, independent of the number of floors.
  const lamps=Array.from({length:4},()=>{const l=new THREE.PointLight(0xffeacb,0,14);g.plan.add(l);return l});
  const nearest:THREE.Vector3[]=[];
  root.userData.shadowLampsAt=()=>{
    const position=new THREE.Vector3();
    return lamps.filter(l=>l.intensity>0).map(l=>{
      l.getWorldPosition(position);return {x:position.x,y:position.y,z:position.z,strength:.86,range:l.distance};
    });
  };
  const people:THREE.Mesh[]=[];
  for(const [id,label,sprite,level,x,z,hello] of [
    ['reception','大堂接待','cable_club_receptionist',0,5.7,9.25,'客梯在大堂北侧，书廊在二楼，办公室从三楼开始。'],
    ['barista','咖啡师','clerk',0,20.0,11.1,'在吧台北端点单，南端取杯。'],
    ['bookseller','书廊收银员','clerk',1,20.0,11.1,'选好的书可以在这里结账。'],
  ] as const){
    const y=2*floorY(level);
    const spritePath='/sprites/people/'+sprite+'.png',px=g.worldX(x),pz=g.worldZ(z);
    if(typeof Image!=='undefined'){
      const person=createNpcBillboard(spritePath,x,floorY(level)+.01,z,1.525);
      person.name=label;layers[level].add(person);people.push(person);
    }
    points.push({id:'tower-'+id,kind:'npc_chat',label,townName:root.name,x:px,y,z:pz,radius:5.4,markerY:y+2.2,hint:label,
      npcProfile:{id:'tower-'+id,name:label,role:label,sprite:spritePath,greeting:hello,chatLines:[hello],battleSpecies:'',canBattle:false}});
  }
  root.userData.demoNpcs=people;
  root.userData.isCoveredAt=(world:THREE.Vector3)=>{
    g.plan.worldToLocal(p.copy(world));
    return p.y>=-.15&&p.x>=0&&p.x<=width&&p.z>=0&&p.z<=(p.y<floorY(2)?depth:officeFront)&&p.y<top;
  };
  let visibleThrough=count;
  root.userData.updateInterior=(player:THREE.Vector3,eye:THREE.Vector3,dt:number)=>{
    g.plan.worldToLocal(p.copy(player));g.plan.worldToLocal(cameraLocal.copy(eye));
    let index=0;while(index+1<count&&p.y>=floorY(index+1)-.09)index++;
    const inPlan=p.x>=0&&p.x<=width&&p.z>=0&&p.y<top;
    const inRoom=inPlan && p.z<=(index<2?depth:officeFront);
    const onTerrace=inPlan && index===2 && p.z>officeFront && p.z<=depth;
    const soffit=floorY(index+1)-.19;
    let cut=inRoom && cameraLocal.y>soffit-.03;
    if(onTerrace && cameraLocal.y>soffit){
      const headY=Math.min(p.y+1.38,soffit-.01);
      const t=(soffit-headY)/(cameraLocal.y-headY);
      const x=THREE.MathUtils.lerp(p.x,cameraLocal.x,t),z=THREE.MathUtils.lerp(p.z,cameraLocal.z,t);
      cut=x>=0 && x<=width && z>=0 && z<=officeFront;
    }
    visibleThrough=cut?index:count;
    layers.forEach((layer,j)=>{layer.visible=j<=visibleThrough});
    roof.visible=!cut;
    for(const {index:storey,object,bounds:[l,n,r,s],underside} of roomCeilings){
      object.visible=true;
      if(storey!==index||cameraLocal.y<=underside)continue;
      const head=Math.min(p.y+1.38,underside-.01),t=(underside-head)/(cameraLocal.y-head);
      const x=THREE.MathUtils.lerp(p.x,cameraLocal.x,t),z=THREE.MathUtils.lerp(p.z,cameraLocal.z,t);
      object.visible=x<l||x>r||z<n||z>s;
    }
    const actors=[root.worldToLocal(actor.copy(player))];
    for(const entry of automatic)entry.tick(actors,dt);
    for(const car of cars)car.tick(player,dt);
    nearest.length=0;nearest.push(...anchors[index]);nearest.sort((a,b)=>a.distanceToSquared(p)-b.distanceToSquared(p));
    const scale=root.scale.x*2;
    lamps.forEach((lamp,j)=>{
      const pos=nearest[j];lamp.position.copy(pos);
      lamp.distance=6.1*scale;lamp.intensity=inRoom?3*scale*scale:0;
    });
  };
  root.userData.disposePreview=()=>{fixedLights.dispose();for(const car of cars)car.dispose();root.traverse(node=>{
    if(node instanceof THREE.InstancedMesh)node.dispose();
    if(node instanceof THREE.Light && 'shadow' in node)(node as THREE.PointLight).shadow?.dispose();
  })};
  addCommercialPodium(root,config);
  // Cutaway storeys disappear together with their camera obstacles. Walking
  // collisions and the lift's cabin/shaft camera limits have separate owners.
  const allWalls=root.userData.getCameraColliders() as TownCollider[];
  const visibleWalls=layers.map((_,i)=>allWalls.filter(w=>(w.minY??-Infinity)<floorY(i+1)*2-.04));
  root.userData.getCameraColliders=()=>visibleWalls[visibleThrough]??allWalls;
  return root;
}
