import { registerMapArea } from './demoFloorPlans';
import * as THREE from 'three';
import { mergeStaticMeshesInGroup3D } from '../../../src/world3d/mergeStaticMeshes3D';
import { addVoxelBox, createVoxelPottedPlant } from '../../../src/world3d/voxelProps3D';
import unitPlan from './gallery/unit-plan.json';
import { floorFinish } from './gallery/finishes';
import {furnishHousehold,resolveHouseholdOptions} from './gallery/household';
import { furnishGalleryUnit } from './gallery/unitInterior';
import { mountRaisedLetters } from '../../../src/world3d/signage/raisedLetters';
import { makeObbCollider, type ProximityAutoDoor3D, type TownCollider, type TownInteractPoint } from '../../../src/world3d/townTypes';
import { createCutawayFader, floorRevealOpacity } from './cameraCutaway';
import {colliderEntry} from './interactionVisibility';
import { createBreakerPanel, createIndoorAirConditioner, createFlushRoomLight, createWallLightSwitch } from '../../../src/world3d/buildingServices3D';
import { createCurtain, type DemoCurtain } from '../../../src/world3d/windowCurtains3D';
import { createInteractiveWindow, type DemoWindow, type WindowMechanism } from '../../../src/world3d/interactiveWindow3D';
import { DEFAULT_GALLERY_OPTIONS, type GalleryOptions } from './buildingSettings';

/** Three homes per storey, served by a common gallery and a walkable roof stair. */
export function buildGalleryApartment(options:Partial<GalleryOptions>={}): THREE.Group {
 const gallery={...DEFAULT_GALLERY_OPTIONS,...options};
 const households=resolveHouseholdOptions(options);
 const root=new THREE.Group();root.name='外廊公寓';
 const colliders:TownCollider[]=[],doors:ProximityAutoDoor3D[]=[],points:TownInteractPoint[]=[],curtains:DemoCurtain[]=[],windows:DemoWindow[]=[];
 const unlitRoomLight=createFlushRoomLight(false).geometry;
 let lightBudgetDirty=true;
 const ground:THREE.Object3D[]=[],lamps:THREE.PointLight[]=[];
 Object.assign(root.userData,{groundSurfaces:ground,demoColliders:colliders,demoDoors:doors,demoInteractables:points,demoCurtains:curtains,demoWindows:windows,demoNpcs:[]});
 const wall=new THREE.MeshLambertMaterial({color:0xe5d8c3}),trim=new THREE.MeshLambertMaterial({color:0x8a7564});
 const deck=new THREE.MeshLambertMaterial({color:0xa2aa9f}),floor=new THREE.MeshLambertMaterial({color:0xac9274});
 const rail=new THREE.MeshLambertMaterial({color:gallery.railingColor}),doorMat=new THREE.MeshLambertMaterial({color:0x625042});
 const metal=new THREE.MeshLambertMaterial({color:0x65777b}),edge=new THREE.MeshLambertMaterial({color:gallery.railingColor});
 const tile=new THREE.MeshLambertMaterial({color:0xacb9b0});
 const glass=new THREE.MeshLambertMaterial({color:0xaccbd2,transparent:true,opacity:.28,depthWrite:false,side:THREE.DoubleSide});
 const bathGlass=new THREE.MeshLambertMaterial({color:0xc0d5ce,emissive:0x19221e});
 bathGlass.name='Gallery_obscure_bathroom_glass';
 const glow=new THREE.MeshBasicMaterial({color:0xffe5aa});
 const levels:THREE.Group[]=[];let parent:THREE.Object3D=root;
 const colliderByObject=new Map<THREE.Object3D,TownCollider>(),cameraIgnored=new Set<TownCollider>();
 const add=(name:string,w:number,h:number,d:number,x:number,y:number,z:number,mat:THREE.Material)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.name=name;m.position.set(x,y+h/2,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m};
 const solid=(name:string,w:number,h:number,d:number,x:number,y:number,z:number,mat:THREE.Material)=>{const m=add(name,w,h,d,x,y,z,mat),collider=makeObbCollider(x,z,w/2,d/2,0,h,'gallery-apartment',y-.15,y+h);colliders.push(collider);colliderByObject.set(m,collider);return m};
 const guard=(name:string,w:number,h:number,d:number,x:number,y:number,z:number)=>{
  if(gallery.railingStyle==='solid'){solid(name,w,h,d,x,y,z,rail);return}
  add(name,w,.14,d,x,y+h-.14,z,rail);add(`${name}_base`,w,.12,d,x,y+.08,z,rail);
  const alongX=w>=d,length=alongX?w:d,n=Math.max(1,Math.ceil(length/.65));
  const slats=new THREE.InstancedMesh(new THREE.BoxGeometry(alongX?.12:w,h,alongX?d:.12),rail,n+1),matrix=new THREE.Matrix4();slats.name=`${name}_slat`;slats.castShadow=true;slats.receiveShadow=true;
  for(let i=0;i<=n;i++){const t=-length/2+length*i/n;matrix.makeTranslation(x+(alongX?t:0),y+h/2,z+(alongX?0:t));slats.setMatrixAt(i,matrix)}
  slats.instanceMatrix.needsUpdate=true;parent.add(slats);
  colliders.push(makeObbCollider(x,z,w/2,d/2,0,h,'gallery-apartment',y-.15,y+h));
 };
 const laundryColors=[0xe6e4d8,0x86a8be,0xd1a59b,0x758d83,0xb9a7c6];
 ground.push(add('Apartment_site',110,.2,85,0,-.2,-3,new THREE.MeshLambertMaterial({color:0x9caa9c})));
 const p=unitPlan,height=p.storey,bottom=p.base,floors=Number.isSafeInteger(gallery.floors)&&gallery.floors>=2?gallery.floors:2,upper=bottom+height,roofY=bottom+floors*height,front=p.front,back=p.back,buildingW=3*p.width;
 const corridorWidth=Number.isFinite(gallery.corridorWidth)?Math.max(3.2,gallery.corridorWidth):6.4,galleryEdge=front+corridorWidth,galleryCenter=front+corridorWidth/2;
 for(let level=0;level<floors;level++){
  const group=new THREE.Group();group.name=`Apartment_level_${level+1}`;root.add(group);levels.push(group);parent=group;
  const y=bottom+height*level;
  const slab=add(`Apartment_floor_${level+1}`,buildingW,p.slab,front-back,0,y-p.slab,(back+front)/2,floor);
  slab.userData.blocksInteraction=true;ground.push(slab);
  const boards=floorFinish('oak',buildingW,front-back);
  boards.name='Apartment_floorboards';boards.position.set(0,y+.006,(front+back)/2);group.add(boards);
  const gallerySlab=add(`Outdoor_gallery_${level+1}`,buildingW,p.slab,corridorWidth,0,y-p.slab,galleryCenter,deck);
  gallerySlab.userData.blocksInteraction=true;ground.push(gallerySlab);
  const rearFace=back-p.shellThickness/2;
  for(const unitX of [-p.width,0,p.width]){
   const windowW=p.windows.width,wx=unitX+p.windows.backX,left=unitX-p.width/2+p.shellThickness/2,right=unitX+p.balconyWest+p.partitionThickness/2;
   solid('Apartment_back_wall',wx-windowW/2-left,height,p.shellThickness,(left+wx-windowW/2)/2,y,back,wall);
   solid('Apartment_back_wall',right-wx-windowW/2,height,p.shellThickness,(right+wx+windowW/2)/2,y,back,wall);
   solid('Apartment_back_wall',windowW,2.04,p.shellThickness,wx,y,back,wall);
   solid('Apartment_back_wall',windowW,height-4.2,p.shellThickness,wx,y+4.2,back,wall);
  }
  for(const x of [-7.5,7.5])solid('Apartment_unit_side',p.shellThickness,height,front-rearFace,x,y,(front+rearFace)/2,wall);
  for(const x of [-22.5,22.5]){
   const win=p.windows,z0=win.sideZ-win.sideWidth/2,z1=win.sideZ+win.sideWidth/2;
   solid('Apartment_unit_side',p.shellThickness,height,z0-rearFace,x,y,(rearFace+z0)/2,wall);
   solid('Apartment_unit_side',p.shellThickness,height,front-z1,x,y,(front+z1)/2,wall);
   solid('Apartment_unit_side',p.shellThickness,1.65,win.sideWidth,x,y,win.sideZ,wall);
   solid('Apartment_unit_side',p.shellThickness,height-4.2,win.sideWidth,x,y+4.2,win.sideZ,wall);
  }
  for(let unit=0;unit<3;unit++){
   const cx=(unit-1)*p.width,left=cx-p.width/2,right=cx+p.width/2,doorX=cx+p.entry.x,doorW=p.entry.width,windowX=cx+p.windows.frontX,windowW=p.windows.width;
   const span=(a:number,b:number)=>solid('Apartment_front_wall',b-a,height,.28,(a+b)/2,y,front,wall);
   span(left,windowX-windowW/2);span(windowX+windowW/2,doorX-doorW/2);const entrySwitchWall=span(doorX+doorW/2,right);
   solid('Window_sill_wall',windowW,p.windows.bathSill,.28,windowX,y,front,wall);solid('Window_lintel',windowW,height-4.2,.28,windowX,y+4.2,front,wall);
   add('Door_lintel',doorW,height-3.55,.28,doorX,y+3.55,front,wall);
   for(const side of [-1,1])add('Door_frame',.13,3.55,.3,doorX+side*doorW/2,y,front,trim);
   add('Door_frame_top',doorW,.13,.3,doorX,y+3.42,front,trim);
   const pivot=new THREE.Group();pivot.name='Apartment_front_door';pivot.position.set(doorX-doorW/2+.08,y,front);parent.add(pivot);
   const leafHalf=(doorW-.16)/2,leafDepth=.07;
   const leaf=addVoxelBox(pivot,leafHalf*2,3.42,leafDepth*2,doorMat,leafHalf,0,0);
   leaf.name='Gallery_door_panel';
   const entryHandle=addVoxelBox(pivot,.17,.17,.25,metal,doorW-.48,1.45,0);
   const collider=makeObbCollider(doorX,front,doorW/2,.24,0,3.55,'gallery-apartment',y-.2,y+3.55);colliders.push(collider);colliderByObject.set(pivot,collider);
   const movingLeaf=makeObbCollider(doorX,front,leafHalf,leafDepth,0,3.42,'gallery-apartment',y-.08,y+3.42);
   movingLeaf.disabled=true;colliders.push(movingLeaf);colliderByObject.set(leaf,movingLeaf);
   const room=`${level+1}0${unit+1}`,id=`gallery-room-${room}`;
   const rand=(n:number)=>{const v=Math.sin((gallery.laundrySeed+1)*73.19+level*93.7+unit*31.1+n*19.27)*43758.5453;return v-Math.floor(v)};
   if(gallery.drying&&(unit===0||rand(0)>.3)){
    // A short ceiling suspension keeps clothes over the middle of the gallery.
    const drying=new THREE.Group();drying.name='Gallery_laundry';drying.position.set(cx-3.2,y,galleryCenter-.2);drying.userData.noGround=true;parent.add(drying);
    // The rods are suspended from the gallery slab / canopy, not floating.
    const ceiling=height-(level<floors-1?.18:0),rodY=4.55;
    for(const x of [-1.65,1.65]){
     const hanger=addVoxelBox(drying,.12,ceiling-rodY,.12,metal,x,rodY,-.33);hanger.name='Laundry_ceiling_hanger';
     addVoxelBox(drying,.12,.12,.75,metal,x,rodY,-.015);
    }
    addVoxelBox(drying,3.5,.12,.12,metal,0,rodY,.3);
    const count=3+Math.floor(rand(1)*3);
    for(let i=0;i<count;i++){
     const x=-1.35+i*2.7/Math.max(1,count-1),kind=Math.floor(rand(i+3)*3),color=laundryColors[Math.floor(rand(i+12)*laundryColors.length)];
     const cloth=new THREE.MeshLambertMaterial({color}),hanger=new THREE.MeshLambertMaterial({color:[0x87969c,0x9a7655,0xe5c7bc][Math.floor(rand(i+22)*3)]}),h=.65+kind*.16,hangerWidth=rand(i+32)>.5?.58:.46;
     addVoxelBox(drying,hangerWidth,.06,.07,hanger,x,rodY-.18,.3);addVoxelBox(drying,.08,.16,.07,hanger,x,rodY-.15,.3);
     addVoxelBox(drying,.53,h,.09,cloth,x,rodY-.22-h,.3);if(kind!==1){addVoxelBox(drying,.18,.27,.09,cloth,x-.34,rodY-.22-h+.3,.3);addVoxelBox(drying,.18,.27,.09,cloth,x+.34,rodY-.22-h+.3,.3)}
    }
    mergeStaticMeshesInGroup3D(drying,new Set(drying.getObjectsByProperty('name','Laundry_ceiling_hanger')),true);
   }
   const addWindow=(side:string,wx:number,wz:number,width:number,mechanism:WindowMechanism,curtain:DemoCurtain,rotation=0,awningDirection=1)=>{
    const sill=side==='front'?p.windows.bathSill:side==='back'?2.04:1.65,opening=4.2-sill,boxes:TownCollider[]=[];
    if(mechanism==='sliding')for(const dx of [-width/4,width/4])boxes.push(makeObbCollider(wx+dx,wz,width/4,.2,0,opening,'gallery-apartment',y+sill,y+4.2));
    else boxes.push(makeObbCollider(wx,wz,rotation?.2:width/2,rotation?width/2:.2,0,opening,'gallery-apartment',y+sill,y+4.2));
    colliders.push(...boxes);
    const win=createInteractiveWindow(`gallery-${room}-${side}`,width,opening,mechanism,side==='front'?bathGlass:glass,trim,boxes,awningDirection);
    win.group.name=side==='front'?'Apartment_window':side==='back'?'Apartment_back_window':'Apartment_side_window';
    win.group.position.set(wx,y+sill,wz);win.group.rotation.y=rotation;parent.add(win.group);
    windows.push({id:`window-${room}-${side}`,label:`${room} 室窗户`,x:curtain.x,y,z:curtain.z,radius:curtain.radius,mechanism,curtain,markerObject:win.group,colliders:boxes,...win});
   };
   for(const [side,wx,wz,width] of [['front',windowX,front,windowW],['back',cx+p.windows.backX,back,windowW]] as const){
    const sill=side==='back'?2.04:p.windows.bathSill;
    const curtain=createCurtain(`gallery-${room}-${side}`,width,4.2-sill);curtain.group.name=side==='front'?'Apartment_front_curtain':'Apartment_back_curtain';
    curtain.group.position.set(wx,y+sill+.03,wz+(side==='front'?-.22:.22));parent.add(curtain.group);
    const item:DemoCurtain={id:`curtain-${room}-${side}`,label:`${room} 室${side==='front'?'外廊侧':'后侧'}窗帘`,x:wx,y,z:wz+(side==='front'?-2.0:2.4),radius:2.8,canInteract:(px,pz)=>px>left&&px<right&&pz>back&&pz<front,group:curtain.group,getOpen:curtain.getOpen,setOpen:curtain.setOpen};curtains.push(item);
    addWindow(side,wx,wz,width,side==='front'?'sliding':'casement',item);
   }
   if(unit===0||unit===2){
    const sx=unit===0?-22.5:22.5,inside=unit===0?1:-1,curtain=createCurtain(`gallery-${room}-side`,p.windows.sideWidth,2.5);
    curtain.group.name='Apartment_side_curtain';curtain.group.position.set(sx+inside*.22,y+1.68,p.windows.sideZ);curtain.group.rotation.y=Math.PI/2;parent.add(curtain.group);
    const item:DemoCurtain={id:`curtain-${room}-side`,label:`${room} 室侧窗窗帘`,x:sx+inside*.8,y,z:p.windows.sideZ,radius:2.8,canInteract:(px,pz)=>px>left&&px<right&&pz>back&&pz<front,group:curtain.group,getOpen:curtain.getOpen,setOpen:curtain.setOpen};curtains.push(item);
    addWindow('side',sx,p.windows.sideZ,p.windows.sideWidth,'awning',item,Math.PI/2,unit===0?1:-1);
   }
   const entry:ProximityAutoDoor3D={id,mode:'manual',label:`🚪 ${room}室`,worldX:doorX,worldY:y,worldZ:front,triggerRadius:2.9,openT:0,isOpen:false,swingDir:1,normalX:0,normalZ:1,collider,swingLeafCollider:movingLeaf,
    applyOpenT:t=>{
     const angle=t*Math.PI/2,c=Math.cos(angle),s=Math.sin(angle);
     pivot.rotation.y=angle;
     const x=pivot.position.x+leafHalf*c,z=front-leafHalf*s;
     const rx=c*leafHalf+s*leafDepth,rz=s*leafHalf+c*leafDepth;
     Object.assign(movingLeaf,{cx:x,cz:z,rotY:angle,minX:x-rx,maxX:x+rx,minZ:z-rz,maxZ:z+rz,disabled:t===0});
    }};
   doors.push(entry);points.push({id:`${id}_pt`,townName:'Demo',kind:'building_door',label:`🚪 ${room}室`,hint:'开关住户门',doorRef:entry,pickObjects:[pivot],markerObject:entryHandle,x:doorX,y,z:front,radius:2.75});
   const {livingSwitchWall,bathSwitchWall}=furnishGalleryUnit({root,parent,cx,y,room,ceiling:height-(level<floors-1?p.slab:0),add,solid,guard,wall,trim,metal,tile,deck,glass,home:furnishHousehold(room,households),colliders,doors,points,colliderByObject,ground});
   const lamp=add(`Gallery_lamp_${room}`,1,.16,.65,doorX,y+height-.3,4.25,glow);lamp.castShadow=false;
   const galleryLight=new THREE.PointLight(0xffe6bc,16,12,2);galleryLight.name='Gallery_corridor_light';galleryLight.position.set(doorX,y+height-.4,4.25);parent.add(galleryLight);lamps.push(galleryLight);
   const plateW=room.length*.22+.22;
   const plaque=add('Apartment_door_plate',plateW,.45,.08,doorX-2.36,y+2.5,front+.18,trim);
   const face=mountRaisedLetters(plaque,room,0,0,.041,plateW-.1,.30,0,0xf5e9db);
   face.name=`Room_${room}_number`;
   // Meter box outside each home and the associated pipework stay flush with
   // the facade, away from the doorway and the walking area of the gallery.
   const panel=createBreakerPanel();panel.position.set(cx+5.85,y+2.0,front+.31);parent.add(panel);
   add('Apartment_electrical_conduit',.12,2.08,.12,cx+5.85,y,front+.21,metal);
   const indoorAC=createIndoorAirConditioner();indoorAC.position.set(cx+5.65,y+height-.88,p.balconyFront+.30);parent.add(indoorAC);
   add('Apartment_ac_drain',.10,3.8,.10,cx+7.12,y+.35,p.balconyFront-.21,metal);
   const circuits=[
    {id:'entry',label:'玄关厨房灯',x:cx+3.7,z:-1.6,wall:entrySwitchWall,switchX:doorX+doorW/2+.31,switchZ:front-.18,yaw:Math.PI},
    {id:'bath',label:'卫浴灯',x:cx-3,z:-1.45,wall:bathSwitchWall,switchX:cx+p.bathEast+p.partitionThickness/2+.04,switchZ:p.bath.z-p.bath.width/2-.42,yaw:Math.PI/2},
    {id:'living',label:'起居室灯',x:cx-.4,z:-9.6,wall:livingSwitchWall,switchX:cx+p.living.x-p.living.width/2-.34,switchZ:p.livingWall-p.partitionThickness/2-.04,yaw:Math.PI},
   ];
   for(const circuit of circuits){
    const soffit=y+height-(level<floors-1?p.slab:0)-(circuit.id==='bath'?.08:0);
    const fixture=createFlushRoomLight();fixture.position.set(circuit.x,soffit-.32,circuit.z);parent.add(fixture);
    const lit=fixture.geometry;
    const lamp=new THREE.PointLight(0xffe5bd,10,12,2);lamp.name='Apartment_room_light';lamp.position.set(circuit.x,soffit-.43,circuit.z);parent.add(lamp);lamps.push(lamp);
    const {plate,rocker}=createWallLightSwitch();
    plate.position.set(circuit.switchX,y+1.65,circuit.switchZ).sub(circuit.wall.position);
    plate.rotation.y=circuit.yaw;circuit.wall.add(plate);
    const id=`gallery-${circuit.id}-light-${room}`;
    rocker.rotation.x=.10;
    points.push({id,townName:'Demo',kind:'light_switch',label:`${room} 室${circuit.label}开关`,hint:'按下开关',
     x:circuit.switchX,y,z:circuit.switchZ,radius:2.85,markerObject:rocker,pickObjects:[plate],
     objectActions:[{id:'light_toggle',get label(){return (lamp.intensity?'关闭':'打开')+circuit.label},run:()=>{
      const on=lamp.intensity===0;
      lamp.intensity=on?10:0;fixture.geometry=on?lit:unlitRoomLight;rocker.rotation.x=on?.10:-.10;
      lightBudgetDirty=true;
      return circuit.label+(on?'已打开。':'已关闭。');
     }}]});
   }
  }
  if(level>0){guard('Gallery_guard',buildingW,1.35,.18,0,y,galleryEdge-.1);guard('Gallery_end_guard',.18,1.35,corridorWidth,22.5,y,galleryCenter);for(let x=-22.5;x<=22.5;x+=7.5)add('Gallery_post',.18,height,.18,x,y,galleryEdge-.1,trim)}
  for(const x of [-22.5,22.5])add('Gallery_edge_pillar',.35,height,.35,x,y,galleryEdge-.1,trim);
 }
 parent=root;
 // Compact switchback alongside the building: its whole run stays inside the
 // rear roof edge while the landing still meets the external gallery.
 const {start:stairStart,end:stairEnd,steps,innerX:firstX,outerX:secondX,width:stairWidth,roofThickness,landingWest,landingDepth}=p.stairs;
 const run=stairEnd-stairStart,roofSurface=roofY+roofThickness;
 const landingWidth=-buildingW/2-landingWest,landingX=landingWest+landingWidth/2,landingBack=stairStart-landingDepth;
 // Keep each flight and landing independently drawable. Successive flights
 // overlap in plan, so the relevant elevation is the tread beside the player.
 const stairSections:{group:THREE.Group;heightAt:(z:number)=>number;guards:TownCollider[]}[]=[];
 function stairSection(name:string,heightAt:(z:number)=>number){
  const group=new THREE.Group();group.name=name;root.add(group);
  const section={group,heightAt,guards:[] as TownCollider[]};stairSections.push(section);return section;
 }
 ground.push(add('Stair_ground_landing',stairWidth,.16,landingDepth,firstX,bottom-.16,stairStart-landingDepth/2,metal));
 const flights:{x:number;from:number;to:number;reverse:boolean;name:string}[]=[{x:firstX,from:bottom,to:upper,reverse:false,name:'Steel_stair_tread'}];
 for(let floor=1;floor<floors-1;floor++){
  const y=bottom+floor*height,half=y+height/2;
  flights.push({x:secondX,from:y,to:half,reverse:true,name:'Steel_stair_tread'},{x:firstX,from:half,to:y+height,reverse:false,name:'Steel_stair_tread'});
  const turn=stairSection('Stair_turn',()=>half),start=colliders.length;parent=turn.group;
  ground.push(add('Stair_turn_landing',landingWidth,.2,landingDepth,landingX,half-.2,stairStart-landingDepth/2,metal));
  guard('Stair_turn_rear_guard',landingWidth,1.35,.18,landingX,half,landingBack+.09);
  guard('Stair_turn_outer_guard',.18,1.35,landingDepth-.18,landingWest+.09,half,stairStart-(landingDepth-.18)/2);
  turn.guards.push(...colliders.slice(start));
 }
 flights.push({x:secondX,from:bottom+(floors-1)*height,to:roofSurface,reverse:true,name:'Steel_roof_stair_tread'});
 const flightSections=flights.map(flight=>stairSection('Stair_flight',z=>{
  const along=THREE.MathUtils.clamp((z-stairStart)/run,0,1);
  return THREE.MathUtils.lerp(flight.from,flight.to,flight.reverse?1-along:along);
 }));
 for(const [index,flight] of flights.entries()){
  parent=flightSections[index].group;
  for(let i=0;i<steps;i++){
   const t=(i+.5)/steps,rise=(i+1)*(flight.to-flight.from)/steps;
   ground.push(add(flight.name,stairWidth,.16,run/steps+.035,flight.x,flight.from+rise-.16,flight.reverse?stairEnd-t*run:stairStart+t*run,metal));
  }
 }
 for(let floor=1;floor<floors;floor++){
  const y=bottom+floor*height,landing=stairSection('Stair_storey_landing',()=>y),start=colliders.length;
  parent=landing.group;
  ground.push(add('Stair_mid_landing',landingWidth,.2,corridorWidth,landingX,y-.2,galleryCenter,metal));
  guard('Stair_mid_outer_guard',landingWidth,1.35,.18,landingX,y,galleryEdge-.1);
  guard('Stair_mid_end_guard',.18,1.35,corridorWidth,landingWest,y,galleryCenter);
  landing.guards.push(...colliders.slice(start));
 }
 // The top landing meets the roof directly at the stairhead doorway.
 const head=stairSection('Stair_roof_landing',()=>roofSurface);parent=head.group;
 ground.push(add('Stair_roof_rear_landing',12.2,.2,4,-28.8,roofSurface-.2,-12,metal));
 for(const [index,flight] of flights.entries()){
  const section=flightSections[index],start=colliders.length;parent=section.group;
  for(const side of [-1,1]){
   const x=flight.x+side*(stairWidth/2+.08),z0=stairStart,z1=stairEnd;
   const low=flight.reverse?flight.to:flight.from,high=flight.reverse?flight.from:flight.to;
   const railBetween=(name:string,offset:number,thick:number)=>{
    const start=new THREE.Vector3(x,low+offset,z0),end=new THREE.Vector3(x,high+offset,z1),delta=end.clone().sub(start);
    const m=add(name,thick,thick,delta.length(),x,0,0,edge);m.position.copy(start.add(end).multiplyScalar(.5));m.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),delta.normalize());return m;
   };
   railBetween('Steel_stair_stringer',-.18,.22);
   if(!(flight.x===firstX&&side===1)){
    railBetween('Steel_stair_handrail',1.25,.14);
    for(let i=0;i<=6;i++){const t=i/6;add('Steel_stair_baluster',.12,1.25,.12,x,low+(high-low)*t,z0+run*t,edge)}
    // Follow the slope between adjacent posts, leaving the ground approach
    // below an elevated flight and both ends of each stairway open.
    for(let i=0;i<6;i++){
     const y0=low+(high-low)*i/6,y1=low+(high-low)*(i+1)/6;
     const minY=Math.min(y0,y1)-.08,maxY=Math.max(y0,y1)+1.32;
     colliders.push({minX:x-.07,maxX:x+.07,minZ:z0+run*i/6,maxZ:z0+run*(i+1)/6,minY,maxY,height:maxY-minY,interiorId:'gallery-apartment'});
    }
   }
  }
  section.guards.push(...colliders.slice(start));
 }
 parent=head.group;
 const headStart=colliders.length;
 // Roof opening and a small enclosed stairhead: the doorway opens onto the roof.
 const stairRoofY=roofSurface+3.79,stairheadHeight=stairRoofY-roofSurface;
 solid('Stairhead_west_wall',.25,stairheadHeight,4,-34.775,roofSurface,-12,wall);
 solid('Stairhead_rear_wall',12.2,stairheadHeight,.25,-28.8,roofSurface,-13.875,wall);
 // The upper flight enters from the front; the opening at the right connects to the roof.
 solid('Stairhead_front_wall',5.45,stairheadHeight,.25,-25.425,roofSurface,-10,wall);
 for(const z of [-13.65,-10.35])solid('Stairhead_right_wall',.25,stairheadHeight,.7,-22.825,roofSurface,z,wall);
 add('Stairhead_door_lintel',.25,stairheadHeight-3.2,2.6,-22.825,roofSurface+3.2,-12,wall);
 const stairDoorPivot=new THREE.Group();stairDoorPivot.name='Stairhead_door';stairDoorPivot.position.set(-22.825,roofSurface,-13.22);parent.add(stairDoorPivot);
 addVoxelBox(stairDoorPivot,.14,3.12,2.44,doorMat,0,0,1.22);
 const stairDoorHandle=addVoxelBox(stairDoorPivot,.22,.18,.18,glow,.1,1.35,2.13,false);
 const stairDoorCollider=makeObbCollider(-22.825,-12,.24,1.22,0,3.2,'gallery-apartment',roofSurface-.1,roofSurface+3.2);colliders.push(stairDoorCollider);
 const stairDoor:ProximityAutoDoor3D={id:'gallery-stairhead-door',mode:'manual',label:'🚪 屋顶楼梯间门',worldX:-22.825,worldY:roofSurface,worldZ:-12,triggerRadius:2.8,openT:0,isOpen:false,swingDir:1,normalX:1,normalZ:0,collider:stairDoorCollider,applyOpenT:(t,dir)=>{stairDoorPivot.rotation.y=1.42*dir*t}};
 doors.push(stairDoor);points.push({id:'gallery-stairhead-door-pt',townName:'Demo',kind:'building_door',label:'🚪 屋顶楼梯间门',hint:'开关屋顶楼梯间门',doorRef:stairDoor,pickObjects:[stairDoorPivot],markerObject:stairDoorHandle,x:-22.825,y:roofSurface,z:-12,radius:2.8});
 head.guards.push(...colliders.slice(headStart));parent=root;
 // One continuous canopy covers the stairhead and both flights at a consistent height.
 for(const x of [-34.5,-23.05])for(const z of [-13.8,galleryEdge-.2])add('Stair_canopy_post',.2,stairRoofY,.2,x,0,z,edge);
 const canopyGroup=new THREE.Group();canopyGroup.name='Stairhead_roof';root.add(canopyGroup);parent=canopyGroup;
 add('Stair_canopy_roof',12.2,.24,galleryEdge+14,-28.8,stairRoofY,(galleryEdge-14)/2,metal);parent=root;
 for(const z of [-9,-2,5]){
  add('Stair_LED_strip',2.4,.14,.36,-28.5,stairRoofY-.18,z,glow);
  const light=new THREE.PointLight(0xffe6bc,35,21,2);light.name='Stair_light';light.position.set(-28.5,stairRoofY-.35,z);root.add(light);lamps.push(light);
 }
 const canopy=add('Gallery_canopy',47,.35,corridorWidth+.25,0,roofY,3.375+corridorWidth/2,trim);
 const roof=add('Apartment_roof',45.4,.35,20.5,0,roofY,-7,trim);
 ground.push(roof);
 guard('Roof_side_guard',.18,1.15,20,22.5,roofY+.35,-7);
 guard('Roof_side_guard',.18,1.15,13.7,-22.5,roofY+.35,-3.85);
 guard('Roof_side_guard',.18,1.15,3.95,-22.5,roofY+.35,-15.275);
 const rearGuardStart=p.stairs.ladderOpeningEnd,rearGuardEnd=buildingW/2;
 guard('Roof_rear_guard',rearGuardEnd-rearGuardStart,1.15,.18,(rearGuardStart+rearGuardEnd)/2,roofSurface,back-.15);
 guard('Roof_front_guard',45,1.15,.18,0,roofY+.35,3.1);
 // Vertical access ladder fixed to the rear wall, not a second staircase.
 const ladderX=p.stairs.ladderX,ladderZ=back-.42,ladderBottom=.02,ladderTop=roofSurface;
 for(const dir of [-1,1]){
  const x=ladderX+dir*.96;
  add('Roof_ladder_rail',.14,ladderTop-ladderBottom+.85,.14,x,ladderBottom,ladderZ,metal);
  for(let level=0;level<floors;level++)for(const offset of [.72,3.42]){
   add('Roof_ladder_wall_bracket',.11,.13,.30,x,bottom+level*height+offset,back-.28,metal);
  }
 }
 for(let y=ladderBottom+.35;y<ladderTop+.1;y+=.55)add('Roof_ladder_rung',2.06,.12,.16,ladderX,y,ladderZ,metal);
 root.userData.demoLadders=[{id:'gallery-roof-ladder',label:'屋顶爬梯',x:ladderX,z:ladderZ,bottomY:ladderBottom,topY:ladderTop,bottomZ:back-1.25,topZ:back+.9}];
 for(const x of [-18,0,18]){const plant=createVoxelPottedPlant();plant.position.set(x,bottom,galleryEdge+1.1);root.add(plant)}
 registerMapArea(root, {name:'日式外廊公寓', bounds:{minX:-34.9,maxX:buildingW/2,minZ:back-1.35,maxZ:galleryEdge+.1},
   ceiling:roofSurface+4, floors:[...Array.from({length:floors},(_,i)=>({label:(i+1)+'F',y:bottom+i*height,
    labels:[...[-15,0,15].map((x,u)=>({x,z:-9.9,text:`${i+1}0${u+1} 室`})),{x:0,z:galleryCenter,text:'公共外廊'},{x:firstX,z:-3.5,text:'钢梯'}]})),
    {label:'屋顶',y:roofSurface,labels:[{x:0,z:-7,text:'屋顶平台'},{x:-28.8,z:-12,text:'楼梯间'}]}]});
 const shellParts=new Set([
  'Apartment_front_wall','Window_sill_wall','Window_lintel','Door_lintel','Door_frame','Door_frame_top',
  'Apartment_window','Apartment_front_curtain','Apartment_door_plate','Building_breaker_panel','Apartment_electrical_conduit',
  'Apartment_back_wall','Apartment_back_window','Apartment_back_curtain','Building_outdoor_ac','Building_indoor_ac','Apartment_ac_drain',
  'Apartment_balcony_guard','Apartment_balcony_guard_slat','Apartment_balcony_guard_base','Apartment_unit_side',
  'Apartment_side_window','Apartment_side_curtain','Apartment_side_art','Bathroom_mirror','Bathroom_mirror_frame','Bathroom_ceiling',
 ]);
 const fade=createCutawayFader(),ray=new THREE.Raycaster();
 const doorPanels=new Map<THREE.Object3D,THREE.Object3D>();
 // Sample the silhouette in the camera plane, from the avatar only as far as the lens.
 const bodySamples=[[0,.12],[-.22,.53],[.22,.53],[0,.53],[0,.90]] as const;
 const roomCutaways=levels.map(level=>[-p.width,0,p.width].map(cx=>{
  const parts:{part:THREE.Object3D;collider:TownCollider}[]=[],rayTargets:THREE.Object3D[]=[];
  for(const part of level.children){
   if(!shellParts.has(part.name)&&!part.userData.galleryFrontFitting&&!part.userData.galleryPartition&&
      !part.userData.galleryTallFitting&&part.name!=='Apartment_front_door')continue;
   // Shared party walls belong to both units. Instanced rail slats store their
   // offset in the instance transforms rather than the mesh position.
   const partX=part instanceof THREE.InstancedMesh?new THREE.Box3().setFromObject(part).getCenter(new THREE.Vector3()).x:part.position.x;
   if(Math.abs(partX-cx)>p.width/2+.001)continue;
   const panel=part.getObjectByName('Gallery_door_panel');
   if(panel)doorPanels.set(part,panel);
   const before=parts.length;
   part.traverse(child=>{
    const collider=colliderByObject.get(child);
    if(collider)parts.push({part,collider});
   });
   if(panel||parts.length===before)rayTargets.push(part);
  }
  return {parts,rayTargets};
 }));
 root.userData.disposePreview=fade.clear;
 // The fixture meshes stay lit throughout the block. Bound the number of real
 // point lights sent to the GPU when a ten-storey street elevation is visible.
 const lastLightProbe=new THREE.Vector3(Infinity,Infinity,Infinity);
 const updateLamps=(probe:THREE.Vector3)=>{
  if(!lightBudgetDirty&&probe.distanceToSquared(lastLightProbe)<2.25)return;
  lightBudgetDirty=false;
  lastLightProbe.copy(probe);
  lamps.sort((a,b)=>a.position.distanceToSquared(probe)-b.position.distanceToSquared(probe));
  let remaining=6;
  for(const lamp of lamps){
   lamp.visible=lamp.intensity>0&&remaining>0;
   if(lamp.visible)remaining--;
  }
 };
 updateLamps(new THREE.Vector3(0,bottom,galleryCenter));
 const shadeProbe=new THREE.Vector3();
 root.userData.isCoveredAt=(world:THREE.Vector3)=>{
  const p=root.worldToLocal(shadeProbe.copy(world));
  return Math.abs(p.x)<22.7&&p.z>-17.2&&p.z<galleryEdge+.1&&p.y<roofY;
 };
 root.userData.getCameraColliders=()=>colliders.filter(c=>!cameraIgnored.has(c));
 root.userData.updateInterior=(worldPosition:THREE.Vector3,cameraPosition:THREE.Vector3,dt:number,heroHeight=2.85)=>{
  const p=root.worldToLocal(worldPosition.clone()),inside=Math.abs(p.x)<22.7&&p.z>-17.2&&p.z<galleryEdge+.1&&p.y<roofY;
  updateLamps(p);
  const inRoom=inside&&p.z<3.05,floorIndex=Math.max(0,Math.min(floors-1,Math.floor((p.y-bottom+1)/height)));
  const camera=root.worldToLocal(cameraPosition.clone()),targets=new Map<THREE.Object3D,number>();
  cameraIgnored.clear();
  const onRoof=p.y>=roofY-.03&&p.y<stairRoofY&&p.x>=-35&&p.x<=22.7&&p.z>=back-1&&p.z<galleryEdge;
  targets.set(roof,inside&&camera.y>roofY?0:1);targets.set(canopy,inside&&camera.y>roofY?0:1);
  const onStairs=p.x>=landingWest-1.2&&p.x< -22.5&&p.z>=-14&&p.z<=galleryEdge;
  targets.set(canopyGroup,(onRoof||onStairs||inside)&&camera.y>stairRoofY?0:1);
  if(inside||onStairs){
   const localHeadHeight=heroHeight/root.getWorldScale(shadeProbe).y;
   for(const section of stairSections){
    const elevation=section.heightAt(p.z);
    const alpha=onStairs?THREE.MathUtils.smoothstep(p.y,elevation-localHeadHeight*1.2,elevation)
      :floorRevealOpacity(p.y,elevation,localHeadHeight,camera.y);
    targets.set(section.group,alpha);
    if(alpha<.98)for(const collider of section.guards)cameraIgnored.add(collider);
   }
   for(let level=1;level<floors;level++){
    const slab=bottom+level*height;
    targets.set(levels[level],floorRevealOpacity(p.y,slab,localHeadHeight,camera.y));
   }
  }
  if(inRoom){
   const unit=THREE.MathUtils.clamp(Math.floor((p.x+buildingW/2)/unitPlan.width),0,2);
   const {parts,rayTargets}=roomCutaways[floorIndex][unit];
   // Orbit distance must not depend on whether the last, shortened camera ray
   // selected a cutaway. These colliders still govern walking and interaction.
   for(const {collider} of parts)cameraIgnored.add(collider);
   const height=heroHeight/root.getWorldScale(shadeProbe).y;
   const right=new THREE.Vector3(camera.z-p.z,0,p.x-camera.x).normalize();
   const start=new THREE.Vector3(),direction=new THREE.Vector3();
   for(const [side,elevation] of bodySamples){
    start.copy(p).addScaledVector(right,side*height);start.y+=elevation*height;
    for(const {part,collider} of parts){
     if(targets.has(part)||doorPanels.has(part)||collider.disabled)continue;
     if(colliderEntry(start,camera,collider,collider.minY??-Infinity,collider.maxY??Infinity)<1)targets.set(part,0);
    }
    root.localToWorld(start);
    direction.subVectors(cameraPosition,start);
    const distance=direction.length();
    if(distance<.01)continue;
    ray.set(start,direction.normalize());ray.far=distance;
    for(const hit of ray.intersectObjects(rayTargets,true)){
     let part=hit.object;
     while(part.parent&&part.parent!==levels[floorIndex])part=part.parent;
     const panel=doorPanels.get(part);
     if(panel)targets.set(panel,.28);
     else targets.set(part,0);
    }
   }
  }
  for(const [object,target] of targets)if(target===0){
   for(let part:THREE.Object3D|null=object;part;part=part.parent){const collider=colliderByObject.get(part);if(collider)cameraIgnored.add(collider)}
   object.traverse(part=>{const collider=colliderByObject.get(part);if(collider)cameraIgnored.add(collider)});
  }
  // Higher floors are hidden as a cutaway. Their physical colliders remain for
  // the player, but must not push an interior camera down against the ceiling.
  if(inside)for(const collider of colliders)if((collider.minY??-Infinity)>=bottom+(floorIndex+1)*height-.2)cameraIgnored.add(collider);
  fade(targets,dt);
 };
 return root;
}
