import * as THREE from 'three';
import type { BuiltUnifiedBuildingResult } from '../../../src/utils/architecturalBuildings3D';
import type { ProximityAutoDoor3D, TownCollider, TownInteractPoint } from '../../../src/world3d/townTypes';
import type { ResidentialOutdoorOptions } from '../../../src/world3d/residentialOutdoor3D';
import type { SwitchbackStairPlan3D } from '../../../src/world3d/walkInStairPlan3D';
import { createVoxelBookshelf, createVoxelDoubleBed, createVoxelLoungeSofa, createVoxelPottedPlant, createVoxelStudyDeskSet, createVoxelTealGlassTable, createVoxelWallMonitor } from '../../../src/world3d/voxelProps3D';
import { createInteriorSink, createInteriorToilet } from '../../../src/world3d/interiors/interiorFixtures3D';
import { VoxelGrid3D, getSharedIndoorLitVoxelMaterial } from '../../../src/world3d/voxelMesher3D';
import { createInteractiveWindow, type DemoWindow } from '../../../src/world3d/interactiveWindow3D';
import { createCurtain, type DemoCurtain } from '../../../src/world3d/windowCurtains3D';
import { createFlushRoomLight } from '../../../src/world3d/buildingServices3D';

/** Walkable implementation of docs/world-demo/villa-floorplan-proposal.svg.
 * Plan coordinates use x=0..16 for the main house, x=16..22 for the
 * garage wing, and z=0..12 from the rear toward the street. */
export function buildApprovedVilla(opts:{interiorId:string;townName:string;lotX:number;lotZ:number;localX:number;localZ:number;rotY:number;width:number;depth:number;floorTex:THREE.CanvasTexture;outdoor?:Partial<ResidentialOutdoorOptions>}):BuiltUnifiedBuildingResult {
 const {interiorId,townName,lotX,lotZ,localX,localZ,rotY,width,depth,floorTex}=opts;
 const w=width*.94*1.2,d=depth*.94,sx=w/16,sz=d/12,fy=.16,story=7.5,upper=fy+story,roof=upper+story;
 const X=(n:number)=>-w/2+n*sx, Z=(n:number)=>-d/2+n*sz;
 const group=new THREE.Group();group.position.set(localX,0,localZ);group.rotation.y=rotY;const curtains:DemoCurtain[]=[],windows:DemoWindow[]=[];group.userData.demoCurtains=curtains;group.userData.demoWindows=windows;group.userData.previewBounds={minX:X(0),maxX:X(22),minZ:Z(0),maxZ:Z(12)};
 const colliders:TownCollider[]=[],doors:ProximityAutoDoor3D[]=[],points:TownInteractPoint[]=[];
 const sides={front:[] as THREE.Object3D[],back:[] as THREE.Object3D[],left:[] as THREE.Object3D[],right:[] as THREE.Object3D[]};
 const upperObjects:THREE.Object3D[]=[],roofObjects:THREE.Object3D[]=[];
 const mat=(c:number)=>new THREE.MeshLambertMaterial({color:c});
 const woodTexture=floorTex.clone();woodTexture.wrapS=woodTexture.wrapT=THREE.RepeatWrapping;woodTexture.repeat.set(7,6);
 const floor=new THREE.MeshLambertMaterial({map:woodTexture,color:0xf3e6d7,emissive:0x765b41,emissiveIntensity:.25});
 const plaster=mat(0xe9dfce),interior=mat(0xf1e7d8),trim=mat(0x5e4639),deck=mat(0x9ea9a2),metal=mat(0x53606a),wood=mat(0xa87651),dark=mat(0x344552),white=mat(0xded8c8),cabinetFace=mat(0xcac4b7),rug=mat(0xcab5a8),glass=new THREE.MeshLambertMaterial({color:0xb7dce7,transparent:true,opacity:.38,depthWrite:false});
 const side=(item:THREE.Object3D,which?:keyof typeof sides)=>{if(which)sides[which].push(item)};
 const add=(name:string,bw:number,bh:number,bd:number,x:number,y:number,z:number,m:THREE.Material,level=1,ground=false,facade?:keyof typeof sides)=>{
  const o=new THREE.Mesh(new THREE.BoxGeometry(Math.max(.01,bw),Math.max(.01,bh),Math.max(.01,bd)),m);o.name=name;o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;o.userData.noGround=!ground;group.add(o);if(level===2)upperObjects.push(o);side(o,facade);return o;
 };
 const wp=(x:number,z:number)=>({x:lotX+x*Math.cos(rotY)+z*Math.sin(rotY),z:lotZ-x*Math.sin(rotY)+z*Math.cos(rotY)});
 const collider=(x:number,z:number,hx:number,hz:number,y0:number,y1:number)=>{const p=wp(x,z),r=Math.hypot(hx,hz);const c:TownCollider={minX:p.x-r,maxX:p.x+r,minZ:p.z-r,maxZ:p.z+r,cx:p.x,cz:p.z,halfW:hx,halfD:hz,rotY,height:y1-y0,minY:y0,maxY:y1,interiorId};colliders.push(c);return c};
 const slab=(name:string,x0:number,z0:number,x1:number,z1:number,y:number,m:THREE.Material,level=1)=>{
  const mesh=add(name,X(x1)-X(x0),.20,Z(z1)-Z(z0),(X(x0)+X(x1))/2,y-.10,(Z(z0)+Z(z1))/2,m,level,true);
  mesh.userData.blocksInteraction=true;return mesh;
 };
 slab('Villa_ground_floor',0,0,16,12,fy,floor);slab('Villa_garage_floor',16,3.8,22,12,fy,deck);
 slab('Villa_covered_yard',16,0,22,3.8,fy,deck);
 slab('Villa_ground_bath_tile',.03,6.43,3.97,8.87,fy+.025,deck);
 // Upper slab is cut around both stair flights and their turning platform.
 slab('Villa_upper_floor',4,0,22,6.5,upper,floor,2);
 slab('Villa_upper_floor',0,4.87,4,12,upper,floor,2);slab('Villa_upper_floor',4,6.5,11,12,upper,floor,2);slab('Villa_upper_floor',11,6.5,16,9,upper,floor,2);
 slab('Villa_terrace_deck',11,9,16,12,upper,deck,2);slab('Villa_terrace_deck',16,6.5,22,12,upper,deck,2);
 slab('Villa_upper_bath_tile',4.03,6.53,6.97,11.97,upper+.025,deck,2);slab('Villa_master_bath_tile',19.03,.03,21.97,6.47,upper+.025,deck,2);
 const roofRect=(x0:number,z0:number,x1:number,z1:number)=>{const o=add('Villa_roof',X(x1)-X(x0),.28,Z(z1)-Z(z0),(X(x0)+X(x1))/2,roof+.14,(Z(z0)+Z(z1))/2,trim,2,true);roofObjects.push(o)};
 roofRect(0,0,22,6.5);roofRect(0,6.5,16,12);
 // Suspended bathroom ceilings sit below the structural slab, with a small gap
 // so their surfaces do not compete for the same depth-buffer plane.
 const bathCeiling=(x0:number,z0:number,x1:number,z1:number,level:1|2)=>{
  const ceiling=add('Villa_bath_ceiling',X(x1)-X(x0),.12,Z(z1)-Z(z0),(X(x0)+X(x1))/2,(level===1?upper:roof)-.42,(Z(z0)+Z(z1))/2,white,level);
  if(level===1)upperObjects.push(ceiling);else roofObjects.push(ceiling);
 };
 bathCeiling(.06,6.46,3.94,8.84,1);bathCeiling(4.06,6.56,6.94,11.94,2);bathCeiling(19.06,.06,21.94,6.44,2);
 type Opening={a:number;b:number;kind:'window'|'door'|'sliding'|'garage';id?:string;label?:string};
 const registerDoor=(axis:'h'|'v',fixed:number,a:number,b:number,level:number,kind:Opening['kind'],id:string,label:string)=>{
  const base=level===1?fy:upper, h=kind==='garage'?4.8:4.3;
  const center=(a+b)/2, horizontal=axis==='h', actualWidth=horizontal?(b-a)*sx:(b-a)*sz;
  const x=horizontal?X(center):X(fixed),z=horizontal?Z(fixed):Z(center), pivot=new THREE.Group();pivot.name='Villa_interactive_door';pivot.userData.noGround=true;
  const balconyDoor=id===`${interiorId}_balcony`;
  const doorMat=kind==='sliding'||balconyDoor?glass:kind==='garage'?white:wood;
  const kitchenSlider=horizontal&&kind==='sliding'&&id===`${interiorId}_kitchen`;
  const balconySlider=horizontal&&kind==='sliding'&&balconyDoor;
  const pairedSlider=kitchenSlider;
  if(kind==='door')pivot.position.set(horizontal?X(a):x,base,horizontal?z:Z(a));else pivot.position.set(x,base,z);
  const leafWidth=balconySlider?actualWidth/4:pairedSlider?actualWidth/2:actualWidth;
  const leaf=new THREE.Mesh(new THREE.BoxGeometry(horizontal?leafWidth-.06:.16,h,horizontal?.12:leafWidth-.06),doorMat);
  leaf.name=kind==='sliding'?'Villa_sliding_leaf':kind==='garage'?'Villa_garage_leaf':'Villa_swing_leaf';leaf.position.set(balconySlider?-actualWidth/8:pairedSlider?actualWidth/4:kind==='door'&&horizontal?actualWidth/2:0,h/2,kind==='door'&&!horizontal?actualWidth/2:0);
  const frameGlass=(panel:THREE.Mesh,panelWidth:number)=>{
   for(const xx of [-panelWidth/2+.06,panelWidth/2-.06]){const edge=new THREE.Mesh(new THREE.BoxGeometry(.1,h,.16),trim);edge.position.x=xx;panel.add(edge)}
   for(const yy of [-h/2+.06,h/2-.06]){const edge=new THREE.Mesh(new THREE.BoxGeometry(panelWidth,.1,.16),trim);edge.position.y=yy;panel.add(edge)}
  };
  if(balconyDoor||kitchenSlider)frameGlass(leaf,leafWidth-.06);
  if(pairedSlider){
   leaf.name='Villa_kitchen_sliding_leaf';leaf.position.z=.08;
   const fixed=new THREE.Mesh(new THREE.BoxGeometry(actualWidth/2-.06,h,.12),glass);fixed.name='Villa_kitchen_fixed_glass';fixed.position.set(-actualWidth/4,h/2,-.08);frameGlass(fixed,actualWidth/2-.06);pivot.add(fixed);
   // The fixed pane remains solid after the right-hand pane slides left.
   collider(x-actualWidth/4,z,actualWidth/4,.15,base,base+h);
  }
  let balconyRight:THREE.Mesh|undefined;
  if(balconySlider){
   leaf.name='Villa_balcony_left_sliding_leaf';leaf.position.z=.08;
   balconyRight=new THREE.Mesh(new THREE.BoxGeometry(leafWidth-.06,h,.12),glass);balconyRight.name='Villa_balcony_right_sliding_leaf';balconyRight.position.set(actualWidth/8,h/2,.08);frameGlass(balconyRight,leafWidth-.06);pivot.add(balconyRight);
   for(const dir of [-1,1]){
    const fixed=new THREE.Mesh(new THREE.BoxGeometry(leafWidth-.06,h,.12),glass);fixed.name='Villa_balcony_fixed_glass';fixed.position.set(dir*actualWidth*3/8,h/2,-.08);frameGlass(fixed,leafWidth-.06);pivot.add(fixed);
    collider(x+dir*actualWidth*3/8,z,actualWidth/8,.15,base,base+h);
   }
  }
  const garagePanels:THREE.Mesh[]=[];
  if(kind==='garage'){
   leaf.visible=false;
   for(let i=0;i<8;i++){
    const panel=new THREE.Mesh(new THREE.BoxGeometry(actualWidth-.06,h/8-.025,.14),white);
    panel.name='Villa_garage_door_panel';panel.position.y=(i+.5)*h/8;garagePanels.push(panel);pivot.add(panel);
   }
  }
  // Put the interaction anchor on a physical handle and parent it to the
  // moving leaf, so the marker follows the handle as the door opens.
  const handle=new THREE.Mesh(new THREE.BoxGeometry(horizontal?.12:.25,.55,horizontal?.25:.12),metal);
  handle.name='Villa_door_handle';
  if(kind==='garage'){
   handle.position.set(0,0,.15);garagePanels[0].add(handle);
  }else{
   handle.position.set(horizontal?leafWidth/2-.25:.16,Math.min(2.05,h*.55)-h/2,horizontal?.16:leafWidth/2-.25);leaf.add(handle);
   const opposite=handle.clone();opposite.position[horizontal?'z':'x']*=-1;leaf.add(opposite);
  }
  pivot.add(leaf);group.add(pivot);if(level===2)upperObjects.push(pivot);
  const p=wp(x,z), c=collider(pairedSlider?x+actualWidth/4:x,z,horizontal?(pairedSlider||balconySlider?actualWidth/4:actualWidth/2):.15,horizontal?.15:actualWidth/2,base,base+h);
  if(balconyDoor){
   const curtainId=`${id}_curtain`,curtain=createCurtain(curtainId,actualWidth,h-.1);
   curtain.group.position.set(x,base+.05,z-.19);group.add(curtain.group);upperObjects.push(curtain.group);
   const curtainPoint=wp(x,z-.8);
   curtains.push({id:curtainId,label:'主卧阳台门窗帘',x:curtainPoint.x,y:base+.5,z:curtainPoint.z,radius:2.8,group:curtain.group,getOpen:curtain.getOpen,setOpen:curtain.setOpen});
  }
  const door:ProximityAutoDoor3D={id,mode:'manual',mechanism:kind==='door'?'swing':'sliding',label,worldX:p.x,worldY:base,worldZ:p.z,triggerRadius:2.6,openT:0,isOpen:false,swingDir:1,normalX:horizontal?Math.sin(rotY):Math.cos(rotY),normalZ:horizontal?Math.cos(rotY):-Math.sin(rotY),collider:c,applyOpenT:(t,dir)=>{
   if(kind==='door')pivot.rotation.y=(horizontal?1:-1)*1.5*dir*t;
   else if(kind==='garage')for(let i=0;i<garagePanels.length;i++){
    const panel=garagePanels[i],pitch=h/garagePanels.length,travel=(i+.5)*pitch+h*t,turnStart=h-pitch/2,over=Math.max(0,travel-turnStart);
    panel.position.y=Math.min(travel,turnStart);panel.position.z=-over;panel.rotation.x=over>0?Math.PI/2*Math.min(1,over/pitch):0;
   }
   else if(pairedSlider)leaf.position.x=actualWidth/4-actualWidth/2*t;
   else if(balconySlider){leaf.position.x=-actualWidth/8-actualWidth/4*t;if(balconyRight)balconyRight.position.x=actualWidth/8+actualWidth/4*t;}
   else if(horizontal)pivot.position.x=x+actualWidth*.55*t;else pivot.position.z=z+actualWidth*.55*t;
  }};
  doors.push(door);points.push({id:id+'_pt',townName,kind:'building_door',label,hint:kind==='sliding'?'推拉开关':'手动开关',doorRef:door,pickObjects:[pivot],markerObject:handle,x:p.x,y:base,z:p.z,radius:2.7});
 };
 const wall=(axis:'h'|'v',fixed:number,a:number,b:number,level:1|2,openings:Opening[]=[],facade?:keyof typeof sides,partitionGlass=false)=>{
  const base=level===1?fy:upper,h=level===1?story-.2:story,th=.26;
  const section=(s:number,e:number,y0:number,y1:number,m:THREE.Material,solid:boolean,name='Interior_partition_wall')=>{
   if(e-s<.01||y1-y0<.01)return;const horizontal=axis==='h',x=horizontal?(X(s)+X(e))/2:X(fixed),z=horizontal?Z(fixed):(Z(s)+Z(e))/2;
   const bw=horizontal?X(e)-X(s):th,bd=horizontal?th:Z(e)-Z(s);
   add(name,bw,y1-y0,bd,x,base+(y0+y1)/2,z,m,level,false,facade);
   if(solid)collider(x,z,horizontal?bw/2:th/2,horizontal?th/2:bd/2,base+y0,base+y1);
  };
  let cursor=a;
  for(const o of [...openings].sort((l,r)=>l.a-r.a)){
   section(cursor,o.a,0,h,facade?plaster:partitionGlass?glass:interior,true);const sill=o.kind==='window'?1.5:0,head=o.kind==='window'?5.15:o.kind==='garage'?4.8:4.3;
   if(sill)section(o.a,o.b,0,sill,facade?plaster:interior,true);
   section(o.a,o.b,head,h,facade?plaster:partitionGlass?glass:interior,false,partitionGlass?'Villa_glass_transom':'Interior_door_lintel');
   if(o.kind==='window'){
    const horizontal=axis==='h',interactive=horizontal&&fixed===0&&((level===2&&o.a>=6&&o.a<16)||(level===1&&o.a===5));
    if(interactive){
     const curtainId=`${interiorId}_curtain_${level}_${o.a}`,windowId=`${interiorId}_window_${level}_${o.a}`,ww=(o.b-o.a)*sx,wh=head-sill-.1,cx=X((o.a+o.b)/2),cz=Z(fixed);
     const curtain=createCurtain(curtainId,ww,wh);curtain.group.position.set(cx,base+sill+.04,cz+.18);group.add(curtain.group);if(level===2)upperObjects.push(curtain.group);side(curtain.group,facade);
     const p=wp(cx,cz+1),curtainInfo:DemoCurtain={id:curtainId,label:level===1?'一楼阅读区窗帘':'二楼卧室窗帘',x:p.x,y:base+.5,z:p.z,radius:2.8,group:curtain.group,getOpen:curtain.getOpen,setOpen:curtain.setOpen};curtains.push(curtainInfo);
     const moving=collider(cx-ww/4,cz,ww/4,.09,base+sill,base+head),fixedPane=collider(cx+ww/4,cz,ww/4,.09,base+sill,base+head);
     const mechanism=level===2&&o.a>=11?'casement':'sliding',window=createInteractiveWindow(windowId,ww,wh,mechanism,glass,trim,[moving,fixedPane]);
     window.group.name='Villa_openable_window';window.group.position.set(cx,base+sill,cz);group.add(window.group);if(level===2)upperObjects.push(window.group);side(window.group,facade);
     windows.push({id:windowId,label:level===1?'阅读区窗户':'卧室窗户',x:p.x,y:base+.5,z:p.z,radius:2.8,mechanism,curtain:curtainInfo,markerObject:window.group,colliders:[moving,fixedPane],getOpen:window.getOpen,toggle:window.toggle,tick:window.tick});
    }else{
     section(o.a,o.b,sill,head,glass,true,o.id==='kitchen_window'?'Villa_kitchen_window':'Villa_window_glass');
     const px=horizontal?X(o.a+.12):X(fixed),pz=horizontal?Z(fixed):Z(o.a+.12);
     add('Villa_window_pixel_glint',horizontal?.35:.03,.28,horizontal?.03:.35,px,base+head-.5,pz,white,level,false,facade);
    }
   }else registerDoor(axis,fixed,o.a,o.b,level,o.kind,`${interiorId}_${o.id}`,o.label??'房门');
   cursor=o.b;
  }
  section(cursor,b,0,h,facade?plaster:partitionGlass?glass:interior,true);
 };
 const H=(z:number,a:number,b:number,l:1|2,o:Opening[]=[],s?:keyof typeof sides)=>wall('h',z,a,b,l,o,s);
 const V=(x:number,a:number,b:number,l:1|2,o:Opening[]=[],s?:keyof typeof sides)=>wall('v',x,a,b,l,o,s);
 const win=(a:number,b:number,id?:string):Opening=>({a,b,id,kind:'window'});
 const door=(a:number,b:number,id:string,label:string,kind:Opening['kind']='door'):Opening=>({a,b,id,label,kind});
 // Ground-floor shell and garage/utility wing.
 H(0,0,16,1,[win(5,7.3),win(10.4,13.5)],'back');V(0,0,12,1,[win(6.9,7.9)],'left');
 H(12,0,16,1,[door(4.15,5.95,'front','🚪 别墅入户门'),win(12.55,15.85,'kitchen_window')],'front');
 V(16,0,12,1,[win(1,2.6),door(5.2,6.3,'utility_dining','🚪 家务区门')],'right');
 H(3.8,16,22,1,[door(17.4,18.7,'yard','🚪 庭院门'),win(19.2,20.8)],'back');V(22,3.8,12,1,[],'right');
 H(6.4,16,22,1,[door(18.5,19.6,'utility_garage','🚪 车库家务门')]);
 H(12,16,22,1,[door(16.8,21.2,'garage','🚗 车库门','garage')],'front');
 // A stepped, wall-mounted entrance canopy adds depth without crossing the windows.
 add('Villa_entry_canopy',X(6.05)-X(4.05),.22,1.25,X(5.05),fy+4.55,Z(12)+.55,trim,1,false,'front');
 add('Villa_entry_canopy_edge',X(6.05)-X(4.05)+.12,.12,.16,X(5.05),fy+4.69,Z(12)+1.15,wood,1,false,'front');
 // Ground floor: bathroom, store and kitchen. Doors are real openings with colliders.
 V(4,0,4.87,1); // Stair-side partition ends at the landing, leaving the stair entrance open.
 H(6.4,0,4,1);V(4,6.4,12,1,[door(7,8,'ground_bath','🚪 一楼公卫门'),door(10.3,11.3,'storage','🚪 储物间门')]);H(8.9,0,4,1);
 V(12.4,6.4,12,1);H(6.4,12.4,16,1,[door(12.46,15.22,'kitchen','🚪 厨房玻璃推拉门','sliding')]);
 wall('v',1.35,6.4,8.9,1,[door(7.1,8.5,'ground_shower','🚿 一楼淋浴推拉门','sliding')],undefined,true);
 // Upper exterior and the single continuous balcony; no partition across the balcony.
 H(0,0,22,2,[win(6.1,7.6),win(9.4,10.9),win(11.2,12.6),win(13.7,15.5),win(19.6,21)],'back');
 V(0,0,12,2,[],'left');V(22,0,6.5,2,[],'right');
 H(12,0,12.15,2,[win(.8,3.2),win(8,9.5)],'front');
 H(6.5,16,22,2,[door(16.06,18.94,'balcony','🚪 主卧阳台玻璃推拉门','sliding')],'front');
 // Bedroom, bathroom, study and dressing partitions.
 V(4,0,5,2);V(7.7,0,5,2);V(11,0,6.5,2,[door(5.1,6.1,'master','🚪 主卧门')]);
 H(5,4,11,2,[door(6.3,7.65,'bed1','🚪 次卧一门'),door(9.5,10.85,'bed2','🚪 次卧二门')]);
 V(19,0,6.5,2,[door(3.2,4.1,'master_bath','🚪 主卫门')]);
 wall('h',1.65,19,22,2,[door(19.25,20.8,'master_shower','🚿 主卫淋浴推拉门','sliding')],undefined,true);
 H(6.5,4,10,2,[door(4.85,6.15,'upper_bath','🚪 二楼公卫门'),door(8.35,9.7,'study','🚪 书房门')]);
 V(4,6.5,12,2);V(7,6.5,12,2);V(10,6.5,12,2);
 wall('h',9.5,4,7,2,[door(4.25,5.8,'upper_shower','🚿 二楼淋浴推拉门','sliding')],undefined,true);
 H(6.5,11,16,2,[door(13.15,14.4,'dressing','🚪 更衣区门')]);V(11,6.5,12,2,[door(10,11.15,'terrace_hall','🚪 公共阳台门')]);H(9,11,16,2);V(16,6.5,9,2);
 // The master-bedroom extension above the yard is supported at its open corners.
 for(const [x,z] of [[16.1,.12],[21.9,.12],[21.9,3.7]])add('Villa_yard_column',.24,story,.24,X(x),fy+story/2,Z(z),trim);
 // Guard only the outside balcony perimeter; the interior spans remain unobstructed.
 const rail=(x0:number,z0:number,x1:number,z1:number)=>{const dx=X(x1)-X(x0),dz=Z(z1)-Z(z0),horizontal=Math.abs(dx)>Math.abs(dz),x=(X(x0)+X(x1))/2,z=(Z(z0)+Z(z1))/2;
  add('Villa_balcony_rail',horizontal?Math.abs(dx):.13,.18,horizontal?.13:Math.abs(dz),x,upper+1.35,z,metal,2);
  const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/1.2));for(let i=0;i<=n;i++){const t=i/n;add('Villa_balcony_post',.13,1.35,.13,X(x0)+(X(x1)-X(x0))*t,upper+.675,Z(z0)+(Z(z1)-Z(z0))*t,metal,2)}
  collider(x,z,horizontal?Math.abs(dx)/2:.09,horizontal?.09:Math.abs(dz)/2,upper,upper+1.4);
 };
 rail(12.15,12,22,12);rail(22,6.5,22,12);
 // Guard the unused half of the stair opening while leaving the upper flight exit clear.
 rail(0,4.87,1.94,4.87);
 // Optional outdoor plots are kept clear of the off-centre entry and garage.
 if(opts.outdoor?.frontYard){
  const x0=X(.3),x1=X(3.7),z0=Z(12)+.5,z1=Z(12)+6;
  add('Front_yard_lawn',x1-x0,.04,z1-z0,(x0+x1)/2,.02,(z0+z1)/2,mat(0x89a77a));
  for(const x of [1,2.6]){const plant=createVoxelPottedPlant();plant.name='Villa_front_plant';plant.position.set(X(x),.04,Z(12)+3);plant.userData.noGround=true;group.add(plant)}
 }
 if(opts.outdoor?.sideYard){const x0=X(0)-5,x1=X(0)-.3;add('Side_yard_lawn',x1-x0,.04,d-.8,(x0+x1)/2,.02,0,mat(0x89a77a));}
 if(opts.outdoor?.parking){const x0=X(16.2),x1=X(21.8),z0=Z(12)+.4,z1=Z(12)+7;add('Home_parking_surface',x1-x0,.04,z1-z0,(x0+x1)/2,.02,(z0+z1)/2,deck);}
 // Two solid-tread flights and a turn landing, from the agreed back-left stair position.
 const lane0=X(.12),lane1=X(1.94),lane2=X(3.84),start=Z(4.87),end=Z(1.3),back=Z(.12);
 const plan:SwitchbackStairPlan3D={minX:lane0,maxX:lane2,minZ:back,maxZ:start,startZ:start,endZ:end,flights:[{minX:lane0,maxX:lane1,startZ:start,endZ:end,fromY:0,toY:story/2},{minX:lane1,maxX:lane2,startZ:end,endZ:start,fromY:story/2,toY:story}],landings:[{minX:lane0,maxX:lane2,minZ:back,maxZ:end,y:story/2}]};
 for(const flight of plan.flights){for(let i=0;i<10;i++){
  const t=(i+.5)/10,rise=(flight.toY-flight.fromY)/10,y=fy+flight.fromY+rise*(i+1),x=(flight.minX+flight.maxX)/2;
  add('Villa_stair_tread',flight.maxX-flight.minX,.18,Math.abs(flight.endZ-flight.startZ)/10+.03,x,y-.09,flight.startZ+(flight.endZ-flight.startZ)*t,wood,1,true);
  add('Villa_stair_riser',flight.maxX-flight.minX,rise,.09,x,y-rise/2,flight.startZ+(flight.endZ-flight.startZ)*i/10,trim);
 }}
 // The exposed edge of the upper flight has a continuous rail and visible posts.
 const upperFlight=plan.flights[1];
 for(const offset of [.55,1.25]){const from=new THREE.Vector3(lane1,fy+upperFlight.fromY+offset,upperFlight.startZ),to=new THREE.Vector3(lane1,fy+upperFlight.toY+offset,upperFlight.endZ),delta=to.clone().sub(from);
  const bar=new THREE.Mesh(new THREE.BoxGeometry(.12,.12,delta.length()),trim);bar.name='Villa_stair_handrail';bar.position.copy(from.add(to).multiplyScalar(.5));bar.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),delta.normalize());bar.userData.noGround=true;group.add(bar);
 }
 for(let i=0;i<=4;i++){const t=i/4,y=fy+upperFlight.fromY+(upperFlight.toY-upperFlight.fromY)*t,z=upperFlight.startZ+(upperFlight.endZ-upperFlight.startZ)*t;add('Villa_stair_rail_post',.12,1.25,.12,lane1,y+.625,z,trim);}
 for(let i=0;i<8;i++){const t=(i+.5)/8,y=fy+upperFlight.fromY+(upperFlight.toY-upperFlight.fromY)*t,z=upperFlight.startZ+(upperFlight.endZ-upperFlight.startZ)*t;collider(lane1,z,.06,Math.abs(upperFlight.endZ-upperFlight.startZ)/16,y-.1,y+1.25)}
 add('Villa_stair_landing',lane2-lane0,.18,end-back,(lane0+lane2)/2,fy+story/2-.09,(back+end)/2,wood,1,true);
 // Stair cabinet sits below the intermediate landing, with cleaning gear beneath the upper run.
 const storageH=story/2-.22;add('Villa_under_landing_cabinet',lane2-lane0-.3,storageH,end-back-.2,(lane0+lane2)/2,fy+storageH/2,(back+end)/2,white);
 collider((lane0+lane2)/2,(back+end)/2,(lane2-lane0-.3)/2,(end-back-.2)/2,fy,fy+storageH);
 for(const [i,name] of ['Mop','Broom'].entries()){const x=X(2.7+i*.28),z=Z(2.0+i*.35);add(`Villa_under_stair_${name}`,.12,2.1,.12,x,fy+1.05,z,wood);add(`Villa_under_stair_${name}_head`,.42,.12,.25,x,fy+.06,z,white)}
 add('Villa_under_stair_bucket',.55,.62,.55,X(3.2),fy+.31,Z(2.8),metal);
 // Room fixtures are positioned in plan coordinates; their geometry stays voxel based.
 const place=(name:string,o:THREE.Object3D,x:number,z:number,level:1|2,rot=0,scalex=1)=>{o.name=name;o.position.set(X(x),level===1?fy:upper,Z(z));o.rotation.y=rot;o.scale.x=scalex;o.userData.noGround=o.userData.furnitureBodyHeight===undefined;group.add(o);if(level===2)upperObjects.push(o);return o};
 const solidProp=(o:THREE.Object3D,level:1|2)=>{
  group.updateWorldMatrix(true,true);const box=new THREE.Box3().setFromObject(o),local=new THREE.Box3();
  for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z])local.expandByPoint(group.worldToLocal(new THREE.Vector3(x,y,z)));
  if(local.isEmpty())return;
  o.userData.noGround=false;
  const solid=collider((local.min.x+local.max.x)/2,(local.min.z+local.max.z)/2,(local.max.x-local.min.x)/2,(local.max.z-local.min.z)/2,level===1?fy:upper,o.userData.furnitureBodyHeight!==undefined?o.position.y+o.userData.furnitureBodyHeight*o.scale.y:local.max.y);
  if(o.getObjectByName('Study_computer'))o.userData.deskCollider=solid;
 };
 const placeSolid=(name:string,o:THREE.Object3D,x:number,z:number,level:1|2,rot=0)=>{const placed=place(name,o,x,z,level,rot);solidProp(placed,level);return placed};
 const furniture=(name:string,x0:number,z0:number,x1:number,z1:number,h:number,level:1|2,m=white)=>{const base=level===1?fy:upper,x=(X(x0)+X(x1))/2,z=(Z(z0)+Z(z1))/2,bw=X(x1)-X(x0),bd=Z(z1)-Z(z0);const o=add(name,bw,h,bd,x,base+h/2,z,m,level,true);collider(x,z,bw/2,bd/2,base,base+h);return o};
 const furnitureControl=(id:string,label:string,x:number,z:number,level:1|2,applyOpenT:(t:number)=>void,interactionKind:'cabinet'|'fridge'|'washer'|'dryer'='cabinet',showPoint=true)=>{
  const p=wp(x,z),base=level===1?fy:upper,ref:ProximityAutoDoor3D={id:`${interiorId}_${id}`,label,interactionKind,mode:'manual',mechanism:'swing',worldX:p.x,worldY:base,worldZ:p.z,triggerRadius:2.8,openT:0,isOpen:false,applyOpenT};
  doors.push(ref);if(showPoint)points.push({id:`${ref.id}_pt`,townName,kind:'building_door',label,hint:'打开或关闭',doorRef:ref,x:p.x,y:base,z:p.z,radius:2.8});return ref;
 };
 const furnitureParts=(id:string,label:string,x:number,z:number,level:1|2,parts:{label:string;object:THREE.Object3D;handle:THREE.Object3D;apply:(t:number)=>void}[],kind:'cabinet'|'fridge'='cabinet',markerY?:number)=>{
  const refs=parts.map((part,i)=>({label:part.label,handle:part.handle,door:furnitureControl(i===0?id:`${id}_${i}`,label,x,z,level,part.apply,kind,false)}));
  const root=refs[0].door,p=wp(x,z);root.furnitureParts=refs;
  points.push({id:`${root.id}_pt`,townName,kind:'building_door',label,hint:'选择要开关的部分',doorRef:root,pickObjects:parts.map(part=>part.object),markerY,x:p.x,y:level===1?fy:upper,z:p.z,radius:2.8});
 };
 furniture('Villa_foyer_cabinet',6.1,8.9,6.85,12,story-.25,1);
 furniture('Villa_water_bar',6.1,6.4,6.85,8.9,1.25,1,wood);
 add('Villa_coffee_machine',.55,.65,.55,X(6.475),fy+1.58,Z(7.1),dark);
 furniture('Villa_tv_cabinet',8,11.2,11,12,1.0,1,wood);const tv=place('Villa_tv',createVoxelWallMonitor(4.2,2),9.5,11.9,1,Math.PI);tv.position.y=fy+1.05;
 const sofa=place('Villa_living_sofa',createVoxelLoungeSofa(3.4*sx,'#9eada9'),9.5,6.7,1);sofa.scale.z=.75;solidProp(sofa,1);
 const leftSofa=place('Villa_side_sofa_left',createVoxelLoungeSofa(1.6*sz,'#9eada9'),8.12,7.8,1,Math.PI/2);leftSofa.scale.z=.65;solidProp(leftSofa,1);
 const rightSofa=place('Villa_side_sofa_right',createVoxelLoungeSofa(1.6*sz,'#9eada9'),10.88,7.8,1,-Math.PI/2);rightSofa.scale.z=.65;solidProp(rightSofa,1);
 placeSolid('Villa_coffee_table',createVoxelTealGlassTable(2.1,1.1),9.5,7.7,1);
 furniture('Villa_window_bench',4.04,.05,8.95,.75,1.05,1,wood);
 add('Villa_bench_cushion',X(8.85)-X(4.14),.18,Z(.68)-Z(.12),(X(4.14)+X(8.85))/2,fy+1.14,(Z(.12)+Z(.68))/2,rug);
 for(const x of [4.6,6.3,8])add('Villa_bench_pillow',.55,.48,.22,X(x),fy+1.38,Z(.18),white);
 // A compact reading lamp stands beside the window seat, clear of the hall route.
 add('Villa_reading_lamp_base',.4,.12,.4,X(9.15),fy+.06,Z(.8),trim);
 add('Villa_reading_lamp_stem',.09,2.5,.09,X(9.15),fy+1.3,Z(.8),trim);
 const readingLamp=add('Villa_reading_lamp_shade',.55,.4,.55,X(9.15),fy+2.65,Z(.8),white);
 readingLamp.add(new THREE.PointLight(0xffe4bc,.45,5,1.6));
 const readingChair=place('Villa_reading_chair',createVoxelLoungeSofa(1.7,'#c99872'),4.65,1.8,1,Math.PI/2);solidProp(readingChair,1);
 furniture('Villa_reading_side_table',5.55,1.5,6.25,2.1,.75,1,wood);place('Villa_reading_plant',createVoxelPottedPlant(),8.4,1.25,1);
 const readRug=new THREE.Mesh(new THREE.CircleGeometry(1,16),rug);readRug.name='Villa_reading_rug';readRug.rotation.x=-Math.PI/2;readRug.scale.set(1.35*sx,.8*sz,1);readRug.position.set(X(7.25),fy+.025,Z(2.65));readRug.userData.noGround=true;group.add(readRug);
 // Eight-seat table with separate legs, pixel chairs and place settings.
 const tx=(X(10.55)+X(15.05))/2,tz=(Z(2)+Z(3.45))/2,tw=X(15.05)-X(10.55),td=Z(3.45)-Z(2);
 add('Villa_dining_table',tw,.18,td,tx,fy+1.02,tz,wood,1,true);collider(tx,tz,tw/2,td/2,fy,fy+1.15);
 for(const dx of [-tw/2+.35,tw/2-.35])for(const dz of [-td/2+.28,td/2-.28])add('Villa_dining_leg',.22,.95,.22,tx+dx,fy+.475,tz+dz,wood);
 for(const dx of [-tw*.25,0,tw*.25])for(const dz of [-td*.22,td*.22])add('Villa_dining_place',.55,.045,.55,tx+dx,fy+1.135,tz+dz,white);
 const chairGrid=new VoxelGrid3D(14,20,14);chairGrid.fillBox(1,0,1,3,7,3,0x795b46);chairGrid.fillBox(10,0,1,12,7,3,0x795b46);chairGrid.fillBox(1,0,10,3,7,12,0x795b46);chairGrid.fillBox(10,0,10,12,7,12,0x795b46);chairGrid.fillBox(0,7,0,13,10,13,0xb49c85);chairGrid.fillBox(0,10,0,13,19,2,0xa38570);
 const chairGeometry=chairGrid.toGreedyGeometry(.08);
 for(const [x,z] of [[10.95,1.3],[12.5,1.3],[14.05,1.3],[10.95,3.75],[12.5,3.75],[14.05,3.75],[9.95,2.7],[15.4,2.7]]){const chair=new THREE.Group();chair.add(new THREE.Mesh(chairGeometry,getSharedIndoorLitVoxelMaterial()));place('Villa_dining_chair',chair,x,z,1,z<2?0:z>3?Math.PI:x<11?Math.PI/2:-Math.PI/2);solidProp(chair,1)}
 furniture('Villa_kitchen_counter_right',15.3,6.45,15.95,11.95,1.25,1);furniture('Villa_kitchen_counter_sink',12.4,11.3,15.3,12,1.25,1);
 add('Villa_kitchen_sink_basin',2.8,.06,1.05,X(14.15),fy+1.30,Z(11.65),metal);
 add('Villa_kitchen_faucet',.10,.55,.10,X(14.15),fy+1.58,Z(11.92),metal);
 add('Villa_stove_top',1.12,.06,2.65,X(15.62),fy+1.29,Z(9.05),dark);
 for(const zz of [8.62,9.05,9.48])add('Villa_stove_burner',.72,.04,.72,X(15.62),fy+1.34,Z(zz),metal);
 // The refrigerator and adjoining tall cabinet share one wall-aligned cabinet run.
 // Keep the appliance below the ceiling and fill the space above it with cabinet doors.
 const fridgeX0=12.46,fridgeX1=13.7,fridgeZ0=9.6,fridgeZ1=11.3,fridgeHeight=4.6;
 const fridgeWidth=Z(fridgeZ1)-Z(fridgeZ0),fridgeDepth=X(fridgeX1)-X(fridgeX0);
 const fridgeGrid=new VoxelGrid3D(32,46,18);fridgeGrid.fillBox(0,0,0,31,45,17,0xded8c8);
 // Match the cabinets' Lambert lighting: the shared indoor voxel shader forces
 // a bright night glow and made the fridge look unrelated to the surrounding units.
 const fridgeMaterial=new THREE.MeshLambertMaterial({vertexColors:true});
 const fridge=new THREE.Group();fridge.add(new THREE.Mesh(fridgeGrid.toGreedyGeometry((fridgeWidth-.1)/32,fridgeHeight/46,(fridgeDepth-.1)/18),fridgeMaterial));
 place('Villa_double_fridge',fridge,(fridgeX0+fridgeX1)/2,(fridgeZ0+fridgeZ1)/2,1,Math.PI/2);solidProp(fridge,1);
 const fridgeFace=X(fridgeX1)+.035,fridgeCenterZ=(Z(fridgeZ0)+Z(fridgeZ1))/2,fridgeDoorWidth=fridgeWidth/2-.07;
 add('Villa_fridge_interior',.02,fridgeHeight-.12,fridgeWidth-.12,fridgeFace-.03,fy+fridgeHeight/2,fridgeCenterZ,dark);
 const fridgeDoors:THREE.Group[]=[],fridgeHandles:THREE.Mesh[]=[];
 for(const dir of [-1,1]){
  const pivot=new THREE.Group();pivot.name='Villa_fridge_door_pivot';pivot.position.set(fridgeFace,fy+fridgeHeight/2,fridgeCenterZ+dir*fridgeWidth/2);group.add(pivot);
  const panel=new THREE.Mesh(new THREE.BoxGeometry(.12,fridgeHeight-.1,fridgeDoorWidth),cabinetFace);panel.name='Villa_fridge_door';panel.position.z=-dir*fridgeDoorWidth/2;pivot.add(panel);
  const handle=new THREE.Mesh(new THREE.BoxGeometry(.12,.7,.1),metal);handle.position.set(.12,0,-dir*(fridgeDoorWidth-.2));pivot.add(handle);fridgeDoors.push(pivot);fridgeHandles.push(handle);
 }
 furnitureParts('fridge','双开门冰箱',fridgeFace,fridgeCenterZ,1,[{label:'左侧冰箱门',object:fridgeDoors[0],handle:fridgeHandles[0],apply:t=>{fridgeDoors[0].rotation.y=1.25*t}},{label:'右侧冰箱门',object:fridgeDoors[1],handle:fridgeHandles[1],apply:t=>{fridgeDoors[1].rotation.y=-1.25*t}}],'fridge',fy+fridgeHeight/2);
 const tallCabinetZ0=6.46;
 furniture('Villa_kitchen_tall_cabinet',fridgeX0,tallCabinetZ0,fridgeX1,fridgeZ0,story-.2,1);
 const cabinetTop=story-.2,overFridgeHeight=cabinetTop-fridgeHeight;
 add('Villa_fridge_overhead_cabinet',fridgeDepth,overFridgeHeight,fridgeWidth,(X(fridgeX0)+X(fridgeX1))/2,fy+fridgeHeight+overFridgeHeight/2,(Z(fridgeZ0)+Z(fridgeZ1))/2,white);
 // The washer sits on top of the dryer; each machine has its own front door.
 furniture('Villa_utility_storage',21.25,4.9,21.95,6.35,story-.3,1);
 const laundryMachine=(name:'washer'|'dryer',label:string,offset:number)=>{
  const x0=21.25,x1=21.95,z0=3.85,z1=4.85,machineHeight=2.15,base=fy+offset,cx=(X(x0)+X(x1))/2,cz=(Z(z0)+Z(z1))/2,depth=X(x1)-X(x0),width=Z(z1)-Z(z0),front=X(x0),ringSize=Math.min(width*.74,1.48);
  add(`Villa_utility_${name}`,depth,machineHeight,width-.04,cx,base+machineHeight/2,cz,white);
  collider(cx,cz,depth/2,width/2,base,base+machineHeight);
  add(`Villa_${name}_control_panel`,.05,.32,width-.16,front-.035,base+1.9,cz,cabinetFace);
  add(`Villa_${name}_display`,.06,.13,.42,front-.07,base+1.9,cz+width*.18,dark);
  add(`Villa_${name}_control`,.07,.13,.13,front-.075,base+1.9,cz-width*.27,metal);
  const doorGrid=new VoxelGrid3D(24,24,2),interiorGrid=new VoxelGrid3D(24,24,2);
  for(let y=0;y<24;y++)for(let x=0;x<24;x++){
   const dx=x-11.5,dy=y-11.5,r=Math.hypot(dx,dy);
   if(r<=10.8){const color=r>8.1?0xaab4b4:r>6.9?0x546773:(x<10&&y>13?0x6e99a4:0x36515d);doorGrid.set(x,y,1,color);}
   if(r<=8.2)interiorGrid.set(x,y,1,0x35454a);
  }
  const ringGeometry=doorGrid.toGreedyGeometry(ringSize/24,ringSize/24,.045),holeGeometry=interiorGrid.toGreedyGeometry(ringSize/24,ringSize/24,.045);
  const hole=new THREE.Mesh(holeGeometry,fridgeMaterial);hole.name=`Villa_${name}_drum`;hole.rotation.y=-Math.PI/2;hole.position.set(front-.025,base+.23,cz);hole.userData.noGround=true;group.add(hole);
  const hinge=new THREE.Group();hinge.name=`Villa_${name}_door_pivot`;hinge.position.set(front-.075,base+.23,cz-ringSize/2);hinge.userData.noGround=true;
  const ring=new THREE.Mesh(ringGeometry,fridgeMaterial);ring.name=`Villa_${name}_door`;ring.rotation.y=-Math.PI/2;ring.position.z=ringSize/2;hinge.add(ring);group.add(hinge);
  const handle=new THREE.Mesh(new THREE.BoxGeometry(.1,.25,.1),metal);handle.position.set(-.08,ringSize/2,ringSize-.13);hinge.add(handle);
  const control=furnitureControl(name,label,front-.1,cz,1,t=>{hinge.rotation.y=-1.3*t},name);control.worldY=base;
  const point=points[points.length-1];point.y=base;point.markerObject=handle;point.pickObjects=[hinge];
 };
 laundryMachine('dryer','烘干机',0);laundryMachine('washer','洗衣机',2.15);
 furniture('Villa_yard_bench',16.05,1.8,16.6,2.55,.85,1,wood);
 for(const [a,b] of [[16.35,18.15],[19.95,21.75]]){
  for(const x of [a,b])add('Villa_garage_bay_line',.12,.025,Z(11.6)-Z(8.6),X(x),fy+.025,(Z(8.6)+Z(11.6))/2,white);
  add('Villa_garage_bay_end',X(b)-X(a),.025,.12,(X(a)+X(b))/2,fy+.025,Z(8.6),white);
 }
 furniture('Villa_storage_left',.03,8.9,.75,12,story-.3,1);furniture('Villa_storage_back',.75,8.9,4,9.5,story-.3,1);furniture('Villa_storage_front',.75,11.3,4,12,story-.3,1);
 for(const [name,x,z] of [['Villa_ground_toilet',1.98,8.5],['Villa_ground_sink',3.05,8.5]] as const)place(name,name.includes('toilet')?createInteriorToilet():createInteriorSink(),x,z,1,Math.PI);
 // Bedroom beds and desks are aligned to their own windows, away from room doors.
 for(const [n,x,desk] of [[1,4.8,6.85],[2,8.5,10.15]] as const){const bed=place(`Villa_single_bed_${n}`,createVoxelDoubleBed('azure'),x,1.15,2,0,.64);bed.scale.z=.96;solidProp(bed,2);placeSolid(`Villa_bedroom_desk_${n}`,createVoxelStudyDeskSet(),desk,.42,2);furniture(`Villa_bedroom_wardrobe_${n}`,n===1?4.05:7.75,4.23,n===1?6.4:9.75,4.95,story-.2,2)}
 const masterRug=new THREE.Mesh(new THREE.CircleGeometry(1,24),rug);masterRug.name='Villa_master_oval_rug';masterRug.rotation.x=-Math.PI/2;masterRug.scale.set(2.65*sx,1.75*sz,1);masterRug.position.set(X(16.3),upper+.012,Z(2.55));masterRug.userData.noGround=true;group.add(masterRug);upperObjects.push(masterRug);
 const masterBed=place('Villa_master_bed',createVoxelDoubleBed('berry'),17.4,1.35,2);solidProp(masterBed,2);placeSolid('Villa_beanbag',createVoxelLoungeSofa(2,'#bd9d8e'),15.75,3.5,2);
 furniture('Villa_master_vanity',13,.05,15.2,.75,1.05,2,wood);
 placeSolid('Villa_master_reading_chair',createVoxelLoungeSofa(1.8,'#c99872'),11.6,2.65,2,Math.PI/2);
 furniture('Villa_master_side_table',12.35,2.25,13,2.9,.72,2,wood);
 furniture('Villa_dressing_side_wardrobe',15.23,6.55,15.95,8.23,story-.2,2);
 const familySofa=place('Villa_family_sofa',createVoxelLoungeSofa(2.6*sx,'#a5b3b3'),2,11.55,2,Math.PI);solidProp(familySofa,2);
 placeSolid('Villa_family_coffee_table',createVoxelTealGlassTable(1.5,1),1.9,10.0,2);
 placeSolid('Villa_master_desk',createVoxelStudyDeskSet(),11.9,.42,2);placeSolid('Villa_study_chair',createVoxelLoungeSofa(1.1,'#aa8a6f'),8.55,10.55,2,Math.PI);
 const bookcase=createVoxelBookshelf(4.8*sz,story-.1,true);placeSolid('Villa_study_bookcase',bookcase,7+.52/sx,8.9,2,Math.PI/2);
 furniture('Villa_study_full_width_desk',7,11.3,10,12,.8,2,wood);furniture('Villa_dressing_wardrobe',13,8.23,15.95,8.95,story-.2,2);
 place('Villa_upper_toilet',createInteriorToilet(),4.57,7.5,2);place('Villa_upper_sink',createInteriorSink(),6.45,7.35,2);
 place('Villa_master_toilet',createInteriorToilet(),21.5,2.35,2);
 furniture('Villa_master_bath_storage',19,5.78,22,6.5,2,2);
 // The basin is set on the long vanity; mirror and upper storage share its wall.
 add('Villa_master_sink',3.15,.08,1.05,X(20.5),upper+2.04,Z(6.12),metal,2);
 add('Villa_master_sink_faucet',.1,.5,.1,X(20.5),upper+2.3,Z(6.4),metal,2);
 const mirror=mat(0xb4d0d4);
 add('Villa_master_bath_mirror',3.3,2.3,.06,X(20.5),upper+4.3,Z(6.5)-.17,mirror,2);
 const bathUpperX0=19.05,bathUpperX1=21.95,bathUpperH=1.45;
 add('Villa_master_mirror_cabinet',X(bathUpperX1)-X(bathUpperX0),bathUpperH,.58,X(20.5),upper+6.27,Z(6.5)-.43,white,2);
 // Exposed faces get separately defined doors and drawers. Their backs stay against
 // their respective walls; the panels are offset from the cabinet to avoid flicker.
 const cabinetPanel=cabinetFace,woodPanel=mat(0x996e51);
 const cabinetInterior=mat(0x65594f);
 const cabinetDetails=(name:string,x0:number,z0:number,x1:number,z1:number,h:number,level:1|2,front:'x+'|'x-'|'z+'|'z-',columns:number,woodFinish=false,baseOffset=0)=>{
  const alongX=front[0]==='z',base=(level===1?fy:upper)+baseOffset,start=alongX?X(x0):Z(z0),end=alongX?X(x1):Z(z1);
  const face=front==='x+'?X(x1)+.07:front==='x-'?X(x0)-.07:front==='z+'?Z(z1)+.07:Z(z0)-.07;
  const sign=front.endsWith('+')?1:-1,rows=h>3?[[.08,.8],[.86,h-.95],[h-.89,h-.08]]:[[.08,h*.49],[h*.53,h-.07]];
  const names:Record<string,string>={Villa_tv_cabinet:'电视柜',Villa_window_bench:'窗边收纳柜',Villa_water_bar:'水吧柜',Villa_foyer_cabinet:'玄关鞋柜和酒柜',Villa_kitchen_counter_sink:'水槽柜',Villa_kitchen_counter_right:'灶台柜',Villa_kitchen_tall_cabinet:'厨房高柜',Villa_fridge_overhead_cabinet:'冰箱上方柜',Villa_utility_storage:'家务柜',Villa_storage_left:'储物柜',Villa_storage_back:'储物柜',Villa_storage_front:'储物柜',Villa_under_landing_cabinet:'楼梯下储物柜',Villa_bedroom_wardrobe_1:'次卧一衣柜',Villa_bedroom_wardrobe_2:'次卧二衣柜',Villa_master_vanity:'主卧梳妆柜',Villa_master_side_table:'主卧边柜',Villa_dressing_side_wardrobe:'更衣柜',Villa_dressing_wardrobe:'更衣柜',Villa_study_bookcase_base:'书柜下柜',Villa_study_bookcase_top:'书柜上柜',Villa_master_bath_storage:'主卫洗手柜',Villa_master_mirror_cabinet:'主卫镜上柜'};
  for(let col=0;col<columns;col++){
   const span=(end-start)/columns-.09,pos=start+(col+.5)*(end-start)/columns,parts:{label:string;object:THREE.Object3D;handle:THREE.Object3D;apply:(t:number)=>void}[]=[];
   for(let row=0;row<rows.length;row++){
    const [lo,hi]=rows[row],y=base+(lo+hi)/2,drawer=row===0&&baseOffset===0;
    const cavityFace=face-sign*.06;
    add(`${name}_interior`,alongX?span:.01,hi-lo,alongX?.01:span,alongX?pos:cavityFace,y,alongX?cavityFace:pos,cabinetInterior,level);
    const hinge=new THREE.Group();hinge.name=`${name}_${drawer?'drawer':'door'}_pivot`;hinge.userData.noGround=true;
    hinge.position.set(alongX?(drawer?pos:pos-span/2):face,y,alongX?face:(drawer?pos:pos-span/2));group.add(hinge);
    const panel=new THREE.Mesh(new THREE.BoxGeometry(alongX?span:.06,hi-lo,alongX?.06:span),woodFinish?woodPanel:cabinetPanel);panel.name=`${name}_panel`;
    if(!drawer){if(alongX)panel.position.x=span/2;else panel.position.z=span/2}hinge.add(panel);
    const handle=new THREE.Mesh(new THREE.BoxGeometry(alongX?.25:.07,.07,alongX?.07:.25),metal);handle.name=`${name}_handle`;
    handle.position.set(alongX?(drawer?0:span*.85):sign*.075,0,alongX?sign*.075:(drawer?0:span*.85));hinge.add(handle);
    if(level===2)upperObjects.push(hinge);
    parts.push({object:hinge,handle,label:drawer?'抽屉':rows.length===3?(row===1?'中层柜门':'上层柜门'):(row===0?'下层柜门':'上层柜门'),apply:t=>{
     if(drawer){if(alongX)hinge.position.z=face+sign*.6*t;else hinge.position.x=face+sign*.6*t}
     else hinge.rotation.y=(alongX?-sign:sign)*1.25*t;
    }});
   }
   furnitureParts(`${name}_${col}`,`${names[name]??'收纳柜'}${columns>1?` ${col+1}号`:''}`,alongX?pos:face,alongX?face:pos,level,parts,'cabinet',base+Math.min(h/2,1.7));
  }
 };
 cabinetDetails('Villa_foyer_cabinet',6.1,8.9,6.85,12,story-.25,1,'x-',4,true);
 cabinetDetails('Villa_tv_cabinet',8,11.2,11,12,1,1,'z-',3,true);
 cabinetDetails('Villa_window_bench',4.04,.05,8.95,.75,1.05,1,'z+',4,true);
 cabinetDetails('Villa_water_bar',6.1,6.4,6.85,8.9,1.25,1,'x-',3,true);
 cabinetDetails('Villa_kitchen_counter_sink',12.4,11.3,15.3,12,1.25,1,'z-',4);
 cabinetDetails('Villa_kitchen_counter_right',15.3,6.45,15.95,11.95,1.25,1,'x-',5);
 cabinetDetails('Villa_kitchen_tall_cabinet',fridgeX0,tallCabinetZ0,fridgeX1,fridgeZ0,story-.2,1,'x+',3);
 cabinetDetails('Villa_fridge_overhead_cabinet',fridgeX0,fridgeZ0,fridgeX1,fridgeZ1,overFridgeHeight,1,'x+',2,false,fridgeHeight);
 cabinetDetails('Villa_utility_storage',21.25,4.9,21.95,6.35,story-.3,1,'x-',2);
 cabinetDetails('Villa_under_landing_cabinet',.12+.15/sx,.12+.1/sz,3.84-.15/sx,1.3-.1/sz,storageH,1,'z+',3);
 cabinetDetails('Villa_storage_left',.03,8.9,.75,12,story-.3,1,'x+',3);
 cabinetDetails('Villa_storage_back',.75,8.9,4,9.5,story-.3,1,'z+',3);
 cabinetDetails('Villa_storage_front',.75,11.3,4,12,story-.3,1,'z-',3);
 cabinetDetails('Villa_bedroom_wardrobe_1',4.05,4.23,6.4,4.95,story-.2,2,'z-',3);
 cabinetDetails('Villa_bedroom_wardrobe_2',7.75,4.23,9.75,4.95,story-.2,2,'z-',3);
 cabinetDetails('Villa_master_vanity',13,.05,15.2,.75,1.05,2,'z+',3,true);
 cabinetDetails('Villa_master_side_table',12.35,2.25,13,2.9,.72,2,'z+',1,true);
 cabinetDetails('Villa_dressing_side_wardrobe',15.23,6.55,15.95,8.23,story-.2,2,'x-',2);
 cabinetDetails('Villa_dressing_wardrobe',13,8.23,15.95,8.95,story-.2,2,'z-',4);
 cabinetDetails('Villa_study_bookcase_base',7,6.5,7+1.04/sx,11.3,.88,2,'x+',5);
 cabinetDetails('Villa_study_bookcase_top',7,6.5,7+1.04/sx,11.3,story-.1-3.44,2,'x+',5,false,3.44);
 cabinetDetails('Villa_master_bath_storage',19,5.78,22,6.5,2,2,'z-',3);
 cabinetDetails('Villa_master_mirror_cabinet',bathUpperX0,6.5-.72/sz,bathUpperX1,6.5-.14/sz,bathUpperH,2,'z-',3,false,6.27-bathUpperH/2);
 // Warm ceiling fixtures belong to each level and fade with it.
 for(const [level,positions] of [[1,[[8,4],[13,2.5],[14,9],[2,7.6],[19,5]]],[2,[[5.8,2.5],[9.4,2.5],[15,3],[5.5,8],[8.8,9],[20.5,3]]]] as const){for(const [x,z] of positions){const bath=(level===1&&x===2)||(level===2&&(x===5.5||x===20.5));const lamp=createFlushRoomLight();lamp.name='Villa_room_light';lamp.position.set(X(x),(level===1?fy:upper)+story-(bath?.58:.3),Z(z));lamp.userData.noGround=true;const glow=new THREE.PointLight(0xffe7c2,1.15,18,1.5);glow.position.set(0,-.35,0);lamp.add(glow);group.add(lamp);if(level===2)upperObjects.push(lamp)}}
 const stairZone={cx:lotX,cz:lotZ,rotY,baseY:0,halfW:w/2,halfD:d/2,upperFloorOffsetY:upper,stairMinX:lane0,stairMaxX:lane2,stairBottomZ:start,stairTopZ:end,openingMinX:lane0,openingMaxX:X(4),openingMinZ:back,openingMaxZ:start,switchback:plan,balcony:{minX:X(16),maxX:X(22),minZ:Z(0),maxZ:Z(12)}};
 return {shellGroup:group,npcs:[],colliders,autoDoors:doors,interactPoints:points,stairZone,stories:2,floor1CeilingY:fy+story,floor2CeilingY:roof,dualDoors:false,
  previewCutaway:{halfW:w/2+6*sx,halfD:d/2,upperFloorY:upper,roofY:roof,stories:2,frontVisuals:sides.front,backVisuals:sides.back,leftVisuals:sides.left,rightVisuals:sides.right,roofVisuals:roofObjects,upperVisuals:upperObjects},disposePreview:()=>{woodTexture.dispose();fridgeMaterial.dispose()}};
}
