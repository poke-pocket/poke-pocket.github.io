import {mountRaisedLetters} from '../../../src/world3d/signage/raisedLetters';
import {staffCard} from './sceneCredentials';
import {addPublicRestroom,type RestroomFitting} from './plaza/publicRestroom';
import { registerMapArea } from './demoFloorPlans';
import type {VoxelTreeOptions} from '../../../src/world3d/voxelTree3D';
import * as THREE from 'three';
import type { StorefrontStyle } from '../../../src/world3d/storefrontSign3D';
import { DEFAULT_MART_FEATURES, DEFAULT_MART_SHELF_SCALE, type MartFeatures } from '../../../src/world3d/interiors/martFixtures3D';
import type { ProximityAutoDoor3D,TownInteractPoint } from '../../../src/world3d/townTypes';
import {createAccessFog} from '../../../src/world3d/accessFog3D';
import {publicSigns,shopPictograms} from './plaza/signs';
import drawing from './plaza/plan.json';
import { B1,PlazaGeometry,worldX,worldZ } from './plaza/geometry';
import { furnish,type Fixture } from './plaza/fixtures';
import { addStorefrontDoor } from './plaza/storefrontDoors';
import { addDoorHead,addPlazaWalls,type PlanWall } from './plaza/walls';
import { outsideRect,type Footprint } from './plaza/footprints';
import { plazaLighting,type PlazaLamp } from './plaza/lighting';
import { addTransit, lowerEscalatorPit,type Stair } from './plaza/transit';
import { populate,type Person,type Route } from './plaza/people';

type Door=[number,number,number,number,number,number,string];
const walls=drawing.walls as PlanWall[];
const tenants:[string,number,number,number,string,number][]=[
  ['生鲜超市',30,51.625,Math.PI/2,'#416956',4.55],['书店',78,38.95,-Math.PI/2,'#405e70',5.1],
  ['面包店',35.6,20,0,'#88542f',3.2],['熟食店',57.95,20,0,'#8e5944',3.1],['家庭餐厅',71.2,20,0,'#875044',3.6],
  ['户外用品店',36.7,56,Math.PI,'#506349',3.4],['花店',60.8,56,Math.PI,'#79566d',2.8],['咖啡店',72.25,56,Math.PI,'#745745',3.1]
];

// Keep the fixture coordinates from the south accessible room of the surveyed plan.
const accessibleFixtures=(drawing.fixtures as Fixture[]).filter(([kind,x,z])=>
  (kind==='toilet'||kind==='sink')&&x>=44&&x<48&&z>=56&&z<60);
function fitDoors(g:PlazaGeometry,points:TownInteractPoint[]){
  const doors:ProximityAutoDoor3D[]=[],leafMat=new THREE.MeshLambertMaterial({color:0x91a8a1}),handleMat=new THREE.MeshLambertMaterial({color:0xd2c3a1});
  const leaves=drawing.doors as Door[];
  let legacyDoorIndex=0;
  for(const [i,[x,z,X,Z,, ,group]] of leaves.entries()){
    const w=Math.hypot(X-x,Z-z),angle=-Math.atan2(Z-z,X-x),cx=(x+X)/2,cz=(z+Z)/2;
    const entry=/-(women|men)-entry$/.test(group);
    const restroom=/-(women|men)$/.test(group),publicDoor=entry||restroom||x===17.2||x===90.9||(x>=30&&x<35&&z>58&&z<65);
    const id=entry?'plaza-'+group:'plaza-door-'+legacyDoorIndex++;
    const h=entry?2.22:restroom?1.95:2.37;
    // A double doorway has two leaves meeting at the same tip, but one continuous lintel.
    const partner=leaves.findIndex(([sx,sz,tx,tz],j)=>j!==i&&tx===X&&tz===Z&&(x===X?sx===x:sz===z));
    if(partner<0)addDoorHead(g,walls,x,z,X,Z,h);
    else if(i<partner)addDoorHead(g,walls,x,z,leaves[partner][0],leaves[partner][1],h);
    const pivot=new THREE.Group();pivot.position.set(x,B1,z);pivot.rotation.y=angle;g.plan.add(pivot);
    g.mesh('门扇',w/2,0,0,w,h,.065,leafMat,pivot);
    const handle=g.mesh('门把手',w*.84,entry?.90:1.01,0,.06,entry?.30:.11,entry?.17:.13,handleMat,pivot);
    if(entry){
      for(const face of [-1,1]){
        g.part('卫生间门防踢板',w/2,.035,face*.035,w-.06,.22,.009,0x7e9892,0,false,pivot);
        g.sign(group.includes('women')?'女':'男',w/2,1.62,face*.039,.20,.24,face>0?0:Math.PI,'#395b58',pivot);
      }
    }
    const collider=g.block(cx,B1,cz,w,h,.07,angle,true);
    if(!publicDoor)g.part('员工门牌',w/2,1.52,0,w*.36,.18,.13,0xe1be87,0,false,pivot);
    const label=!publicDoor?'后勤通道门':entry?(group.includes('-women')?'女卫生间门':'男卫生间门'):restroom?'厕位门':'通行门';
    const door:ProximityAutoDoor3D={id,label,mode:publicDoor?'manual':'staff',inspectNote:publicDoor?undefined:'后勤通道，请使用商场员工卡。',mechanism:'swing',worldX:worldX(cx),worldZ:worldZ(cz),worldY:-8,triggerRadius:2.5,openT:0,
      normalX:-Math.sin(angle),normalZ:-Math.cos(angle),collider,applyOpenT:(t,dir)=>{pivot.rotation.y=angle+(entry?1:dir)*t*Math.PI/2}};
    doors.push(door);points.push({id,kind:'building_door',label,townName:'下沉商业广场',hint:label,x:door.worldX,y:-8,z:door.worldZ,radius:2.7,doorRef:door,pickObjects:[pivot],markerObject:handle});
  }
  // The accessible stall has a full clear opening and a pocket in the west wall.
  const cx=47.015,z=56,w=1.63;
  addDoorHead(g,walls,46.2,z,47.83,z,2.23);
  // These room and hall entrances are open portals in the plan, without a door leaf.
  for(const [x0,z0,x1,z1] of [
    [42.54,20,48.35,20],[49.84,56,55.46,56],
  ])addDoorHead(g,walls,x0,z0,x1,z1,2.65);
  const fittings:RestroomFitting[]=accessibleFixtures.map(([kind,x,z,w,d,deg])=>[kind==='sink'?'sink':'toilet',x,z,w,d,-deg]);
  fittings.push(['rail',44.33,58.9,.045,.88],['rail',45.63,59.37,.045,.88]);
  const accessible=addPublicRestroom(g,{id:'plaza-accessible-wc',label:'无障碍卫生间',base:B1,
    door:{x:cx,z,w,pocket:-1},fittings,material:leafMat});
  doors.push(accessible.door);points.push(accessible.point);
  return doors;
}

export function buildSunkenPlaza(style:StorefrontStyle='friendly',posterWear=.35,options?:Partial<MartFeatures>,shelfScale=DEFAULT_MART_SHELF_SCALE,treeOptions?:VoxelTreeOptions){
  const g=new PlazaGeometry(treeOptions),points:TownInteractPoint[]=[],features={...DEFAULT_MART_FEATURES,...options};
  const root=g.root;root.name='下沉商业广场';root.userData.demoInteractables=points;
  const subfloor=new THREE.MeshLambertMaterial({color:0xc7c5b6});
  for(const [x,z,X,Z] of outsideRect([0,0,100,76],lowerEscalatorPit))
    g.slab('地下商业层',(x+X)/2,B1,(z+Z)/2,X-x,Z-z,subfloor);
  const paveRect=(name:string,rect:Footprint,color:number)=>{
    for(const [a,b,c,e] of outsideRect(rect,lowerEscalatorPit))
      g.part(name,(a+c)/2,B1+.002,(b+e)/2,c-a,.002,e-b,color);
  };
  // Run the arcade tiles through the courtyard on the same plan-space grid.
  paveRect('公共环廊',[30,20,78,56],0xcebfa7);
  // The sales floor continues through the west exit and across the level stair landing.
  const marketFloor:Footprint=[16,4.15,30,71.85],westExit:Footprint=[12,62,17.2,72];
  for(const rect of [marketFloor,...outsideRect(westExit,marketFloor)])
    paveRect('店内地面',rect,0xd2d4c5);
  // The bookstore spans the east wing including its exit, except for the walled stockroom.
  for(const rect of outsideRect([78,4,96,72],[90,22,96,54]))
    paveRect('店内地面',rect,0xcaa87e);
  paveRect('店内地面',[42,4,52,20],0xc4d4cf);
  paveRect('店内地面',[44,56,56,72],0xc4d4cf);
  const annexes:Footprint[]=[[41.48,13.43,42,20],[56,56,56.52,62.57]];
  for(const rect of annexes)paveRect('店内地面',rect,0xc4d4cf);
  const staffCorridor=outsideRect([0,0,100,76],[4,4,96,72]);
  const restricted=[...staffCorridor,...drawing.staffRooms as Footprint[]];
  const privacy=createAccessFog(restricted.map(([x,z,X,Z])=>[x,B1+.01,z,X,-.195,Z]));
  g.plan.add(privacy);
  const staffStair:Footprint=[11.37,4,16,16];
  for(const rect of [...staffCorridor,staffStair])
    paveRect('店内地面',rect,0xc7c5b6);
  for(const [x,z,w,d,color] of [[36,14.85,11.7,9.95,0xcfbfa4],[58,14.85,11.7,9.95,0xc8c4a9],[37,61.2,13.7,10,0xcabc9f],[61,61.2,9.7,10,0xd8cab8],[71,14.8,13.7,10.2,0xcfb096],[72,61.2,11.7,10,0xcbac8f]])
    for(const rect of annexes.reduce<Footprint[]>((parts,cut)=>parts.flatMap(r=>outsideRect(r,cut)),[[x-w/2,z-d/2,x+w/2,z+d/2]]))
      paveRect('店内地面',rect,color);
  addPlazaWalls(g,walls);
  for(const [x,z,X,Z] of drawing.glass){
    const w=Math.hypot(X-x,Z-z),a=-Math.atan2(Z-z,X-x),cx=(x+X)/2,cz=(z+Z)/2;
    const pane=g.mesh('店面玻璃',cx,B1+.12,cz,w,2.75,.065,g.glass);pane.rotation.y=a;
    g.block(cx,B1,cz,w,2.87,.075,a,true);
    for(const y of [.02,2.87])g.part('橱窗横档',cx,B1+y,cz,w,.12,.13,0x3c5958,a);
    g.part('橱窗上墙',cx,B1+2.99,cz,w,.82,.16,0xb7b49f,a);
    const n=Math.ceil(w/2.15);
    for(let i=0;i<=n;i++)g.part('橱窗竖框',x+(X-x)*i/n,B1+.08,z+(Z-z)*i/n,.075,2.8,.1,0x45645f,a);
  }
  for(const [start,end] of [[68.30,70.60],[71.80,73.25]])
    g.line('传菜窗上墙',start,9.65,end,9.65,B1+1.57,2.24,.22,0xc5c2ae,true);
  root.userData.demoDoors=fitDoors(g,points);
  for(const fixture of drawing.fixtures as Fixture[])if(!accessibleFixtures.includes(fixture))furnish(g,fixture,features,shelfScale);
  const storefronts=tenants.map(([name,x,z,a,,width])=>addStorefrontDoor(g,name,x,z,a,width));
  for(const [label,z,width] of [['收银出口',24.5,4.30],['空手出口',46.825,1.55]] as const){
    storefronts.push(addStorefrontDoor(g,label,30,z,Math.PI/2,width));
    g.part('出口门头',30,B1+2.98,z,width+.1,.83,.31,0xb7b49f,Math.PI/2);
  }
  root.userData.storefrontDoors=storefronts.map(d=>d.door);
  for(const [name,x,z,a,theme,width] of tenants){
    const color=name==='生鲜超市'?({friendly:theme,seven:'#a9623e',lawson:'#38667c'})[style]:theme;
    const dx=Math.sin(a),dz=Math.cos(a);
    for(const side of [-1,1]){
      const off=side*(width/2+.025);
      g.part('入口门柱',x+Math.cos(a)*off,B1,z-Math.sin(a)*off,.10,2.98,.23,0x576e68,a);
    }
    const base=B1+2.98,height=.83,depth=.16,centreY=base+height/2;
    g.part('入口过梁',x,base,z,width+.12,height,depth,0xb7b49f,a);
    mountRaisedLetters(g.plan,name,x+dx*depth/2,centreY,z+dz*depth/2,width-.12,.47,a,new THREE.Color(color).getHex(),shopPictograms[name]);
    mountRaisedLetters(g.plan,name+' · 出口',x-dx*depth/2,centreY,z-dz*depth/2,width-.12,.30,a+Math.PI,0x354d49);
  }
  publicSigns(g,lowerEscalatorPit);
  // Flush-mounted exit signs are readable both from the shop and from the arcade.
  for(const [text,z,w] of [['收银出口',24.5,2.12],['空手出口',46.825,1.48]] as const){
    for(const side of [-1,1]){
      g.part('出口牌背板',30+side*.183,-.94,z,w+.08,.57,.075,0x395c52,Math.PI/2);
      g.sign(text,30+side*.224,-.655,z,w,.49,side*Math.PI/2,'#3c6b56');
    }
  }
  const placard=new THREE.Color(0x81a086).lerp(new THREE.Color(0xc2b298),posterWear);
  g.part('超市海报底板',29.82,B1+1.15,48.49,.10,.82,.8,placard.getHex());
  if(features.atm)furnish(g,['atm',28.95,36.4,.82,.8,90,''],features,shelfScale);
  if(features.drinks)furnish(g,['cold',29.4,38.55,.82,2,0,'E'],features,shelfScale);
  const lamps:PlazaLamp[]=[];
  function lampAt(x:number,y:number,z:number,type:PlazaLamp['type']='ceiling'){
    lamps.push({x,y,z,type});
  }
  for(const [name,x,z,a] of tenants){
    for(const side of [-1,1]){
      const X=x+Math.cos(a)*side*2.45+Math.sin(a)*.23,Z=z-Math.sin(a)*side*2.45+Math.cos(a)*.23;
      g.part(name+'壁灯底座',X,-1.73,Z,.26,.44,.13,0x656352,a);
      g.part(name+'壁灯',X+Math.sin(a)*.08,-1.68,Z+Math.cos(a)*.08,.21,.34,.14,0xffe7c4,a);
      lampAt(X+Math.sin(a)*.17,-1.51,Z+Math.cos(a)*.17,'sconce');
    }
  }
  // Keep the fixtures and their lighting anchors on the same layout.
  function salesLight(x:number,z:number){
    g.part('卖场灯槽',x,-.29,z,1.68,.10,.34,0x85877d);
    for(const offset of [-.075,.075])g.part('卖场灯管',x,-.32,z+offset,1.55,.034,.08,0xfff2d9);
    lampAt(x,-.34,z);
  }
  for(const x of [16,21.5,27,81,86.5])for(let z=8;z<72;z+=7)salesLight(x,z);
  // The eastern book aisle opens out on either side of the stockroom.
  // Start the northern row beyond the enclosed staircase.
  for(const [start,end] of [[13.85,22],[54,72]]){
    const count=Math.ceil((end-start)/6);
    for(let i=0;i<count;i++)salesLight(93,start+(i+.5)*(end-start)/count);
  }
  for(const [left,right,back,front] of [[30,42,10,20],[52,64,10,20],[64,78,10,20],
    [30,44,56,66],[56,66,56,66],[66,78,56,66]]){
    const columns=Math.ceil((right-left)/6),rows=Math.ceil((front-back)/6);
    for(let i=0;i<columns;i++)for(let j=0;j<rows;j++){
      const x=left+(i+.5)*(right-left)/columns,z=back+(j+.5)*(front-back)/rows;
      g.part('店内吸顶灯座',x,-.27,z,1.15,.09,.33,0x79847c);
      g.part('店内吸顶灯',x,-.30,z,1.03,.035,.24,0xffefd6);
      lampAt(x,-.32,z);
    }
  }
  // Keep vanity and cubicle lighting on the room side of the opaque partitions.
  for(const [x,z] of [
    [50.1,6.55],[50.1,9.55],[50.1,12.85],[50.1,18.35],
    [46.7,67.0],[46.7,70.35],[46.0,62.15],[48.3,63.0],[46.8,58.05],
    [47.4,10.3],[47.4,17.0],[50.6,59.2],[50.6,65.75],
  ]){
    g.part('卫生间灯座',x,-.27,z,.62,.08,.62,0x859891);
    g.part('卫生间面板灯',x,-.29,z,.54,.02,.54,0xfff7e7);
    lampAt(x,-.29,z);
  }
  const animateTransit=addTransit(g,drawing.stairs as Stair[]);
  // Columns carry the ring roof along the garden's edge, away from the main crossings.
  for(const [x,z] of [[35,25],[44,25],[54,25],[64,25],[73,25],[35,34],[73,34],[35,43],[73,43],[35,51],[44,51],[54,51],[64,51],[73,51]]){
    g.part('环廊柱',x,B1,z,.43,3.82,.43,0xabac96);g.block(x,B1,z,.43,3.82,.43,0,true);
    g.part('柱脚',x,B1,z,.53,.22,.53,0x72877a);
    g.part('石柱收边',x,B1+.22,z,.48,.07,.48,0xc2baa0);
    g.part('柱头托座',x,-.70,z,.51,.09,.51,0x9aa390);
    g.part('柱头托座',x,-.61,z,.61,.08,.61,0xb4b7a0);
  }
  for(const [x,z,w,d] of [[54,25,38,.46],[54,51,38,.46],[35,38,.46,25.54],[73,38,.46,25.54]]){
    g.part('环廊檐梁',x,-.55,z,w,.36,d,0x8e9f8d);
  }
  // Shutter and call station face the receiving vestibule on the service circuit.
  g.part('收货货梯层门',8.18,B1,7.67,.08,2.66,2.10,0x82948c);
  g.part('货梯门缝',8.225,B1,7.67,.02,2.66,.024,0x455954);
  g.block(8.18,B1,7.67,.08,2.66,2.1,0,true);
  addDoorHead(g,walls,8.175,6.62,8.175,8.72,2.66);
  g.sign('货梯 · 收货',8.24,-1.22,7.67,2.08,.32,Math.PI/2,'#55665b');
  function arcadeLamp(x:number,z:number,a:number){
    g.part('环廊灯',x,-.30,z,1.45,.07,.24,0xffead0,a,false,g.deck);
    g.part('环廊灯安装盒',x,-.24,z,1.54,.06,.31,0x807f6d,a,false,g.deck);
    for(const end of [-.71,.71])g.part('环廊灯端盖',x+Math.cos(a)*end,-.305,z-Math.sin(a)*end,.065,.08,.27,0x8a8b78,a,false,g.deck);
    lampAt(x,-.32,z);
  }
  for(const z of [22.5,53.5])for(let x=33;x<78;x+=5)arcadeLamp(x,z,0);
  for(const x of [32.5,75.5])for(let z=27;z<51;z+=5)arcadeLamp(x,z,Math.PI/2);
  g.sign('↓  B1 商业环廊',68.6,1.15,50.3,3.4,.5,0,'#285c56',g.deck);
  g.part('导视牌背板',68.6,.88,50.25,3.48,.54,.09,0x395651,0,false,g.deck);
  // A freestanding direction sign sits to the side of the bridge entrance.
  g.part('导视支架',70.13,0,50.3,.13,1.4,.13,0x405b56,0,false,g.deck);
  for(const x of [38,48,58,70])for(const z of [22.0,54.5]){
    g.part('地面灯柱',x,0,z,.12,2.85,.12,0x4e6861,0,false,g.deck);
    lampAt(x,2.82,z,'street');
    g.part('地面灯罩',x,2.84,z,.48,.19,.48,0xf3d59c,0,false,g.deck);g.block(x,0,z,.16,2.85,.16);
  }
  for(const z of [22,54.5])for(const x of [40.7,61]){
    g.part('街边花池',x,0,z,4.4,.42,1.12,0xb4ad96,0,false,g.deck);
    g.part('街边绿篱',x,.42,z,4.15,.66,.92,0x719478,0,false,g.deck);g.block(x,0,z,4.4,1.08,1.12);
  }
  const updatePeople=populate(g,drawing.people as Person[],drawing.routes as Route[],points,features.checkout);
  g.finishBatches();
  const lighting=plazaLighting(g.plan,lamps,drawing.walls as PlanWall[],g.fixtureShadows);
  // Keep the street deck in the sun shadow map even while viewing a distant shop.
  const mapLabel = (text:string,x:number,z:number) => ({text,x:worldX(x),z:worldZ(z)});
  const canEnter=staffCard(root,'sunken-plaza','商场员工卡',(root.userData.demoDoors as ProximityAutoDoor3D[]).filter(d=>d.mode==='staff'),privacy);
  registerMapArea(root,{name:root.name,wholeScene:true,bounds:{minX:worldX(0),maxX:worldX(100),minZ:worldZ(0),maxZ:worldZ(76)},
    floors:[{label:'B1',y:B1*2,labels:[mapLabel('中央庭院',54,38),
      ...tenants.map(([name,x,z,angle])=>mapLabel(name,x-Math.sin(angle)*4,z-Math.cos(angle)*4)),
      mapLabel('北客梯厅',45,17),mapLabel('南客梯厅',53,60)],
      restricted:restricted.map(([x,z,X,Z])=>({canEnter,minX:worldX(x),minZ:worldZ(z),maxX:worldX(X),maxZ:worldZ(Z)}))},
      {label:'1F',y:0,labels:[mapLabel('下沉庭院',54,38),mapLabel('扶梯',67,46),mapLabel('北客梯',45,15),mapLabel('南客梯',54,61)]}]});
  root.userData.sunShadowBounds=new THREE.Sphere(new THREE.Vector3(0,B1,0),Math.hypot(worldX(100),worldZ(76))+2);
  root.userData.updateFixtureLighting=lighting.update;
  root.userData.shadowLampsAt=lighting.shadowLampsAt;
  root.userData.isCoveredAt=(p:THREE.Vector3)=>{
    const scale=root.scale.x*2,x=p.x/scale+50,z=p.z/scale+38;
    return p.y<-.4*scale&&(x<35||x>73||z<25||z>51);
  };
  root.traverse(o=>{
    if(!(o instanceof THREE.Mesh)||!o.visible||o.material.transparent||o.material.isMeshBasicMaterial||o.material.isShaderMaterial)return;
    o.receiveShadow=true;o.castShadow=!o.name.endsWith('壁灯')&&!o.name.endsWith('灯管')&&!['公共环廊','店内地面','地下商业层'].includes(o.name);
  });
  const playerLocal=new THREE.Vector3();
  root.userData.updateInterior=(player:THREE.Vector3,camera:THREE.Vector3,dt:number)=>{
    // Remove only roof panels between the character and an elevated camera.
    // From inside the courtyard the roof over the surrounding arcade stays visible.
    const scale=root.scale.x,eyeY=player.y+1.5*scale,cut=eyeY<0&&camera.y>-.45*scale;
    const fraction=cut?THREE.MathUtils.clamp(-eyeY/(camera.y-eyeY),0,1):0;
    const cutX=50+THREE.MathUtils.lerp(player.x,camera.x,fraction)/(2*scale);
    const cutZ=38+THREE.MathUtils.lerp(player.z,camera.z,fraction)/(2*scale);
    for(const tile of g.streetTiles){
      tile.visible=!cut||Math.abs(tile.position.x-cutX)>tile.scale.x/2+2||Math.abs(tile.position.z-cutZ)>tile.scale.z/2+2;
    }
    const customers=(root.userData.demoNpcs as THREE.Mesh[]).filter(n=>n.visible&&n.userData.role==='customer');
    const actors=[playerLocal.copy(player).divideScalar(scale),...customers.map(n=>n.position)];
    for(const entry of storefronts)entry.tick(actors,dt);
    animateTransit(player,dt);updatePeople(dt,camera);
  };
  root.userData.disposePreview=()=>{animateTransit.dispose();lighting.dispose();root.traverse(node=>{if(node instanceof THREE.InstancedMesh)node.dispose()})};
  return root;
}
