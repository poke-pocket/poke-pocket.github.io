import * as THREE from 'three';
import { addVoxelBox, createVoxelDoubleBed, createVoxelNightstandWithLamp, createVoxelStudyDeskSet, createVoxelBookshelf, createVoxelPottedPlant, createVoxelKitchenRangeUnit, createVoxelLoungeSofa, createVoxelTealGlassTable } from '../../../src/world3d/voxelProps3D';
import { createInteriorSink, createInteriorRefrigerator, createInteriorToilet, createInteriorWardrobe } from '../../../src/world3d/interiors/interiorFixtures3D';
import { makeObbCollider, type ProximityAutoDoor3D, type TownCollider, type TownInteractPoint } from '../../../src/world3d/townTypes';
import { cameraFacingWall, createCutawayFader } from './cameraCutaway';
import { createBreakerPanel, createIndoorAirConditioner, createOutdoorAirConditioner, createFlushRoomLight } from '../../../src/world3d/buildingServices3D';
import { createCurtain, type DemoCurtain } from '../../../src/world3d/windowCurtains3D';
import { createInteractiveWindow, type DemoWindow, type WindowMechanism } from '../../../src/world3d/interactiveWindow3D';
import { DEFAULT_GALLERY_OPTIONS, type GalleryOptions } from './buildingSettings';

/** Two-storey walk-up with rear access stairs, external gallery and a roof stairwell. */
export function buildGalleryApartment(options:Partial<GalleryOptions>={}): THREE.Group {
 const gallery={...DEFAULT_GALLERY_OPTIONS,...options};
 const root=new THREE.Group();root.name='外廊公寓';
 const colliders:TownCollider[]=[],doors:ProximityAutoDoor3D[]=[],points:TownInteractPoint[]=[],curtains:DemoCurtain[]=[],windows:DemoWindow[]=[];
 Object.assign(root.userData,{demoColliders:colliders,demoDoors:doors,demoInteractables:points,demoCurtains:curtains,demoWindows:windows,demoNpcs:[],disposePreview:()=>{}});
 const wall=new THREE.MeshLambertMaterial({color:0xe5d8c3}),trim=new THREE.MeshLambertMaterial({color:0x8a7564});
 const deck=new THREE.MeshLambertMaterial({color:0xb4aea2}),floor=new THREE.MeshLambertMaterial({color:0xc59769});
 const rail=new THREE.MeshLambertMaterial({color:gallery.railingColor}),doorMat=new THREE.MeshLambertMaterial({color:0x625042});
 const metal=new THREE.MeshLambertMaterial({color:0x65777b}),edge=new THREE.MeshLambertMaterial({color:gallery.railingColor});
 const tile=new THREE.MeshLambertMaterial({color:0xcddad6}),rug=new THREE.MeshLambertMaterial({color:0xb4a394});
 const glass=new THREE.MeshLambertMaterial({color:0xaccbd2,transparent:true,opacity:.28,depthWrite:false,side:THREE.DoubleSide});
 const glow=new THREE.MeshBasicMaterial({color:0xffe5aa});
 const levels:THREE.Group[]=[];let parent:THREE.Object3D=root;
 const colliderByObject=new Map<THREE.Object3D,TownCollider>();let cameraIgnored=new Set<TownCollider>();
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
 add('Apartment_site',110,.2,85,0,-.2,-3,new THREE.MeshLambertMaterial({color:0x9caa9c}));
 const height=5.4,bottom=.16,floors=Number.isSafeInteger(gallery.floors)&&gallery.floors>=2?gallery.floors:2,upper=bottom+height,roofY=bottom+floors*height,front=3,back=-17,buildingW=45;
 const corridorWidth=Number.isFinite(gallery.corridorWidth)?Math.max(3.2,gallery.corridorWidth):6.4,galleryEdge=front+corridorWidth,galleryCenter=front+corridorWidth/2;
 for(let level=0;level<floors;level++){
  const group=new THREE.Group();group.name=`Apartment_level_${level+1}`;root.add(group);levels.push(group);parent=group;
  const y=bottom+height*level;
  add(`Apartment_floor_${level+1}`,buildingW,.18,20,0,y-.18,-7,floor);
  for(let z=-16;z<3;z+=1.5)add('Apartment_floorboard_joint',buildingW-.2,.015,.035,0,y+.003,z,trim);
  add(`Outdoor_gallery_${level+1}`,buildingW,.18,corridorWidth,0,y-.18,galleryCenter,deck);
  for(const unitX of [-15,0,15]){
   const windowW=3.4,wx=unitX+.5,left=unitX-7.5,right=unitX+7.5;
   solid('Apartment_back_wall',wx-windowW/2-left,height,.3,(left+wx-windowW/2)/2,y,back,wall);
   solid('Apartment_back_wall',right-wx-windowW/2,height,.3,(right+wx+windowW/2)/2,y,back,wall);
   solid('Apartment_back_wall',windowW,1.65,.3,wx,y,back,wall);
   solid('Apartment_back_wall',windowW,height-4.2,.3,wx,y+4.2,back,wall);
  }
  for(const x of [-7.5,7.5])solid('Apartment_unit_side',.3,height,20,x,y,-7,wall);
  for(const x of [-22.5,22.5]){
   solid('Apartment_unit_side',.3,height,3.4,x,y,-15.3,wall);solid('Apartment_unit_side',.3,height,13.4,x,y,-3.7,wall);
   solid('Apartment_unit_side',.3,1.65,3.2,x,y,-12,wall);solid('Apartment_unit_side',.3,height-4.2,3.2,x,y+4.2,-12,wall);
  }
  for(let unit=0;unit<3;unit++){
   const cx=-15+unit*15,left=cx-7.5,right=cx+7.5,doorX=cx+3.65,doorW=3.2,windowX=cx-2.5,windowW=3.4;
   const span=(a:number,b:number)=>{if(b>a)solid('Apartment_front_wall',b-a,height,.28,(a+b)/2,y,front,wall)};
   span(left,windowX-windowW/2);span(windowX+windowW/2,doorX-doorW/2);span(doorX+doorW/2,right);
   solid('Window_sill_wall',windowW,1.65,.28,windowX,y,front,wall);solid('Window_lintel',windowW,height-4.2,.28,windowX,y+4.2,front,wall);
   add('Door_lintel',doorW,height-3.55,.28,doorX,y+3.55,front,wall);
   for(const side of [-1,1])add('Door_frame',.13,3.55,.3,doorX+side*doorW/2,y,front,trim);
   add('Door_frame_top',doorW,.13,.3,doorX,y+3.42,front,trim);
   const pivot=new THREE.Group();pivot.name='Apartment_front_door';pivot.position.set(doorX-doorW/2+.08,y,front);parent.add(pivot);
   addVoxelBox(pivot,doorW-.16,3.42,.14,doorMat,(doorW-.16)/2,0,0);const entryHandle=addVoxelBox(pivot,.17,.17,.22,glow,doorW-.48,1.45,.1,false);
   const collider=makeObbCollider(doorX,front,doorW/2,.24,0,3.55,'gallery-apartment',y-.2,y+3.55);colliders.push(collider);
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
   }
   const addWindow=(side:string,wx:number,wz:number,width:number,mechanism:WindowMechanism,curtain:DemoCurtain,rotation=0,awningDirection=1)=>{
    const boxes:TownCollider[]=[];
    if(mechanism==='sliding')for(const dx of [-width/4,width/4])boxes.push(makeObbCollider(wx+dx,wz,width/4,.2,0,2.55,'gallery-apartment',y+1.65,y+4.2));
    else boxes.push(makeObbCollider(wx,wz,rotation?.2:width/2,rotation?width/2:.2,0,2.55,'gallery-apartment',y+1.65,y+4.2));
    colliders.push(...boxes);
    const win=createInteractiveWindow(`gallery-${room}-${side}`,width,2.55,mechanism,glass,trim,boxes,awningDirection);
    win.group.name=side==='front'?'Apartment_window':side==='back'?'Apartment_back_window':'Apartment_side_window';
    win.group.position.set(wx,y+1.65,wz);win.group.rotation.y=rotation;parent.add(win.group);
    windows.push({id:`window-${room}-${side}`,label:`${room} 室窗户`,x:curtain.x,y,z:curtain.z,radius:curtain.radius,mechanism,curtain,markerObject:win.group,colliders:boxes,...win});
   };
   for(const [side,wx,wz,width] of [['front',windowX,front,windowW],['back',cx+.5,back,3.4]] as const){
    const curtain=createCurtain(`gallery-${room}-${side}`,width,2.5);curtain.group.name=side==='front'?'Apartment_front_curtain':'Apartment_back_curtain';
    curtain.group.position.set(wx,y+1.68,wz+(side==='front'?-.22:.22));parent.add(curtain.group);
    const item:DemoCurtain={id:`curtain-${room}-${side}`,label:`${room} 室${side==='front'?'外廊侧':'后侧'}窗帘`,x:wx,y,z:wz+(side==='front'?-.8:.8),radius:2.8,canInteract:(px,pz)=>px>left&&px<right&&pz>back&&pz<front,getOpen:curtain.getOpen,setOpen:curtain.setOpen};curtains.push(item);
    addWindow(side,wx,wz,width,side==='front'?'sliding':'casement',item);
   }
   if(unit===0||unit===2){
    const sx=unit===0?-22.5:22.5,inside=unit===0?1:-1,curtain=createCurtain(`gallery-${room}-side`,3.2,2.5);
    curtain.group.name='Apartment_side_curtain';curtain.group.position.set(sx+inside*.22,y+1.68,-12);curtain.group.rotation.y=Math.PI/2;parent.add(curtain.group);
    const item:DemoCurtain={id:`curtain-${room}-side`,label:`${room} 室侧窗窗帘`,x:sx+inside*.8,y,z:-12,radius:2.8,canInteract:(px,pz)=>px>left&&px<right&&pz>back&&pz<front,getOpen:curtain.getOpen,setOpen:curtain.setOpen};curtains.push(item);
    addWindow('side',sx,-12,3.2,'awning',item,Math.PI/2,unit===0?1:-1);
   }
   const entry:ProximityAutoDoor3D={id,mode:'manual',label:`🚪 ${room}室`,worldX:doorX,worldY:y,worldZ:front,triggerRadius:2.9,openT:0,isOpen:false,swingDir:1,normalX:0,normalZ:1,collider,applyOpenT:(t,dir)=>{pivot.rotation.y=1.42*dir*t}};
   doors.push(entry);points.push({id:`${id}_pt`,townName:'Demo',kind:'building_door',label:`🚪 ${room}室`,hint:'开关住户门',doorRef:entry,markerObject:entryHandle,x:doorX,y,z:front,radius:2.75});
   const object=(name:string,mesh:THREE.Object3D,x:number,z:number,hw:number,hd:number,h:number)=>{mesh.name=name;mesh.position.set(x,y,z);parent.add(mesh);colliders.push(makeObbCollider(x,z,hw,hd,0,h,'gallery-apartment',y-.2,y+h))};
   // Entrance, kitchen, living/sleeping area and enclosed bathroom have separate footprints.
   add('Apartment_entry_floor',4.2,.025,3.3,doorX,y+.01,1.15,tile);
   const fittedHeight=height-(level<floors-1?.20:.04);
   const wardrobe=createInteriorWardrobe(fittedHeight);wardrobe.rotation.y=-Math.PI/2;
   object('Apartment_entry_cabinet',wardrobe,cx+6.97,.4,.45,1.6,fittedHeight);
   const range=createVoxelKitchenRangeUnit();range.rotation.y=-Math.PI/2;
   object('Apartment_kitchen_range',range,cx+6.59,-5.4,.6,1.5,1.4);
   const kitchenSink=createInteriorSink();kitchenSink.rotation.y=-Math.PI/2;
   object('Apartment_kitchen_sink',kitchenSink,cx+6.88,-8.4,.48,.85,1.4);
   const fridge=createInteriorRefrigerator(3.0);fridge.rotation.y=-Math.PI/2;
   object('Apartment_fridge',fridge,cx+6.83,-10.7,.53,.63,3.0);
   const bed=createVoxelDoubleBed(unit===1?'mint':'azure');
   object('Apartment_bed',bed,cx+4.8,-14.69,1.9,2.2,1.1);
   object('Apartment_nightstand',createVoxelNightstandWithLamp(),cx+2.2,-16.29,.6,.55,1.5);
   const desk=createVoxelStudyDeskSet();desk.rotation.y=Math.PI;
   object('Apartment_desk',desk,cx-3.4,1.9,1.55,1.05,1.4);
   const shelf=createVoxelBookshelf(2.2,fittedHeight);shelf.rotation.y=Math.PI/2;
   object('Apartment_shelf',shelf,cx-6.83,-7.5,.6,1.1,Math.floor(fittedHeight/.08)*.08);
   const sofa=createVoxelLoungeSofa(3.0,'#a58a76');sofa.rotation.y=Math.PI/2;
   object('Apartment_sofa',sofa,cx-6.55,-4.88,.88,1.5,1.28);
   object('Apartment_coffee_table',createVoxelTealGlassTable(1.6,1.1),cx-2.4,-4.9,.8,.55,.82);
   add('Apartment_rug',5.3,.018,4.2,cx-4.4,y+.025,-4.8,rug);
   // The bathroom shares the rear and side walls, with its opening facing the room.
   // The first floor ends at the underside of the upper slab; the second at the roof.
   const bathroomWallHeight=height-(level<floors-1?.18:0),bathroomDoorHeight=3.1;
   add('Bathroom_tile',6,.035,6,cx-4.4,y+.02,-14,tile);
   solid('Bathroom_side_wall',.2,bathroomWallHeight,6,cx-1.3,y,-14,wall);
   solid('Bathroom_front_wall',2.5,bathroomWallHeight,.2,cx-6.25,y,-11,wall);
   solid('Bathroom_door_lintel_wall',3.6,bathroomWallHeight-bathroomDoorHeight,.2,cx-3.2,y+bathroomDoorHeight,-11,wall);
   const bathPivot=new THREE.Group();bathPivot.name='Bathroom_door';bathPivot.position.set(cx-4.92,y,-11);parent.add(bathPivot);
   addVoxelBox(bathPivot,3.44,3.02,.14,doorMat,1.72,0,0);const bathHandle=addVoxelBox(bathPivot,.14,.14,.22,glow,3.15,1.35,.1,false);
   const bathCollider=makeObbCollider(cx-3.2,-11,1.72,.2,0,bathroomDoorHeight,'gallery-apartment',y-.15,y+bathroomDoorHeight);colliders.push(bathCollider);
   colliderByObject.set(bathPivot,bathCollider);
   const bathDoor:ProximityAutoDoor3D={id:`gallery-bathroom-${room}`,mode:'manual',label:`🚪 ${room} 室浴室门`,worldX:cx-3.2,worldY:y,worldZ:-11,triggerRadius:2.6,openT:0,isOpen:false,swingDir:1,normalX:0,normalZ:1,collider:bathCollider,applyOpenT:(t,dir)=>{bathPivot.rotation.y=1.42*dir*t}};
   doors.push(bathDoor);points.push({id:`gallery-bathroom-${room}-pt`,townName:'Demo',kind:'building_door',label:`🚪 ${room} 室浴室门`,hint:'开关浴室门',doorRef:bathDoor,markerObject:bathHandle,x:cx-3.2,y,z:-11,radius:2.4});
   object('Bathroom_toilet',createInteriorToilet(),cx-5.9,-16.25,.5,.65,1.25);
   object('Bathroom_sink',createInteriorSink(),cx-3.3,-16.25,.85,.48,1.4);
   const mirror=add('Bathroom_mirror',1.45,1.35,.08,cx-3.3,y+2.05,back+.22,new THREE.MeshLambertMaterial({color:0xb7cfd0}));mirror.userData.noGround=true;
   const bathCeiling=add('Bathroom_ceiling',5.9,.1,5.9,cx-4.4,y+height-.30,-14,new THREE.MeshLambertMaterial({color:0xe5e8df}));bathCeiling.userData.noGround=true;
   add('Bathroom_shower_tray',1.8,.14,1.8,cx-6.2,y+.05,-12.7,tile);
   add('Bathroom_shower_head',.4,.18,.35,cx-7.05,y+3.1,-12.7,metal);
   add('Bathroom_shower_pipe',.12,2.3,.1,cx-7.28,y+.9,-12.7,metal);
   const showerGlass=new THREE.MeshLambertMaterial({color:0xbad3d1,transparent:true,opacity:.42,depthWrite:false,side:THREE.DoubleSide});
   solid('Bathroom_shower_partition_wall',2.15,3.4,.08,cx-6.275,y+.12,-14.15,showerGlass);
   for(const x of [cx-7.35,cx-5.2])add('Bathroom_shower_frame',.1,3.55,.12,x,y,-14.15,metal);
   // A wide sliding panel closes the shower from the dry area. It travels
   // along the fixed side screen; its collider follows the door's state.
   solid('Bathroom_shower_side_screen',.08,3.4,.95,cx-5.2,y+.12,-13.675,showerGlass);
   const showerPivot=new THREE.Group();showerPivot.name='Bathroom_shower_door';showerPivot.position.set(cx-5.2,y,-12.15);parent.add(showerPivot);
   addVoxelBox(showerPivot,.08,3.4,2,showerGlass,0,.12,0);
   const showerHandle=addVoxelBox(showerPivot,.16,.5,.10,metal,.08,1.3,.72,false);
   const showerCollider=makeObbCollider(cx-5.2,-12.15,.12,1,0,3.5,'gallery-apartment',y-.1,y+3.5);colliders.push(showerCollider);colliderByObject.set(showerPivot,showerCollider);
   const showerDoor:ProximityAutoDoor3D={id:`gallery-shower-${room}`,mode:'manual',mechanism:'sliding',label:`🚿 ${room} 室淋浴门`,worldX:cx-5.2,worldY:y,worldZ:-12.15,triggerRadius:2.5,openT:0,isOpen:false,swingDir:1,normalX:1,normalZ:0,collider:showerCollider,applyOpenT:t=>{showerPivot.position.z=-12.15-2*t}};
   doors.push(showerDoor);points.push({id:`gallery-shower-${room}-pt`,townName:'Demo',kind:'building_door',label:`🚿 ${room} 室淋浴门`,hint:'推拉淋浴玻璃门',doorRef:showerDoor,markerObject:showerHandle,x:cx-5.2,y,z:-12.15,radius:2.5});
   const lamp=add(`Gallery_lamp_${room}`,1,.16,.65,doorX,y+height-.3,4.25,glow);lamp.castShadow=false;
   const galleryLight=new THREE.PointLight(0xffe6bc,16,12,2);galleryLight.name='Gallery_corridor_light';galleryLight.position.set(doorX,y+height-.4,4.25);parent.add(galleryLight);
   add('Apartment_door_plate',.62,.45,.08,doorX-2.15,y+2.6,front+.2,trim);
   // Meter box outside each home and the associated pipework stay flush with
   // the facade, away from the doorway and the walking area of the gallery.
   const panel=createBreakerPanel();panel.position.set(cx+5.85,y+2.0,front+.31);parent.add(panel);
   add('Apartment_electrical_conduit',.12,2.08,.12,cx+5.85,y,front+.21,metal);
   const indoorAC=createIndoorAirConditioner();indoorAC.position.set(cx+4.8,y+height-1.0,back+.4);parent.add(indoorAC);
   const outdoorAC=createOutdoorAirConditioner();outdoorAC.position.set(cx+4.8,y+.65,back-.57);outdoorAC.rotation.y=Math.PI;parent.add(outdoorAC);
   add('Apartment_ac_drain',.10,4.1,.10,cx+5.5,y,back-.21,metal);
   for(const [x,z] of [[cx+2,-13],[cx-4.4,-14],[cx+4,-3]]){
    const ceilingLight=createFlushRoomLight();ceilingLight.position.set(x,y+height-.32,z);parent.add(ceilingLight);
    const roomLight=new THREE.PointLight(0xffe5bd,10,12,2);roomLight.name='Apartment_room_light';roomLight.position.set(x,y+height-.43,z);parent.add(roomLight);
   }
  }
  if(level>0){guard('Gallery_guard',buildingW,1.35,.18,0,y,galleryEdge-.1);guard('Gallery_end_guard',.18,1.35,corridorWidth,22.5,y,galleryCenter);for(let x=-22.5;x<=22.5;x+=7.5)add('Gallery_post',.18,height,.18,x,y,galleryEdge-.1,trim)}
  for(const x of [-22.5,22.5])add('Gallery_edge_pillar',.35,height,.35,x,y,galleryEdge-.1,trim);
 }
 parent=root;
 // Compact switchback alongside the building: its whole run stays inside the
 // rear roof edge while the landing still meets the external gallery.
 const stairStart=-10,stairEnd=3,run=stairEnd-stairStart,steps=16,firstX=-25.4,secondX=-31,stairWidth=5.2,roofSurface=roofY+.35;
 const flights:{x:number;from:number;to:number;reverse:boolean;name:string}[]=[{x:firstX,from:bottom,to:upper,reverse:false,name:'Steel_stair_tread'}];
 for(let floor=1;floor<floors-1;floor++){
  const y=bottom+floor*height,half=y+height/2;
  flights.push({x:secondX,from:y,to:half,reverse:true,name:'Steel_stair_tread'},{x:firstX,from:half,to:y+height,reverse:false,name:'Steel_stair_tread'});
  add('Stair_turn_landing',11.2,.2,4,-28.1,half-.2,-12,metal);
 }
 flights.push({x:secondX,from:bottom+(floors-1)*height,to:roofSurface,reverse:true,name:'Steel_roof_stair_tread'});
 for(const flight of flights)for(let i=0;i<steps;i++){
  const t=(i+.5)/steps,rise=(i+1)*(flight.to-flight.from)/steps;
  add(flight.name,stairWidth,.16,run/steps+.035,flight.x,flight.from+rise-.16,flight.reverse?stairEnd-t*run:stairStart+t*run,metal);
 }
 for(let floor=1;floor<floors;floor++){
  const y=bottom+floor*height;
  add('Stair_mid_landing',11.2,.2,corridorWidth,-28.1,y-.2,galleryCenter,metal);
  guard('Stair_mid_outer_guard',11.2,1.35,.18,-28.1,y,galleryEdge-.1);
  guard('Stair_mid_end_guard',.18,1.35,corridorWidth,-33.7,y,galleryCenter);
 }
 // The top landing meets the roof directly at the stairhead doorway.
 add('Stair_roof_rear_landing',12.2,.2,4,-28.8,roofSurface-.2,-12,metal);
 for(const flight of flights)for(const side of [-1,1]){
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
  }
 }
 // Roof opening and a small enclosed stairhead: the doorway opens onto the roof.
 const stairRoofY=roofSurface+3.79,stairheadHeight=stairRoofY-roofSurface;
 solid('Stairhead_west_wall',.25,stairheadHeight,4,-34.775,roofSurface,-12,wall);
 solid('Stairhead_rear_wall',12.2,stairheadHeight,.25,-28.8,roofSurface,-13.875,wall);
 // The upper flight enters from the front; the opening at the right connects to the roof.
 solid('Stairhead_front_wall',5.45,stairheadHeight,.25,-25.425,roofSurface,-10,wall);
 for(const z of [-13.65,-10.35])solid('Stairhead_right_wall',.25,stairheadHeight,.7,-22.825,roofSurface,z,wall);
 add('Stairhead_door_lintel',.25,stairheadHeight-3.2,2.6,-22.825,roofSurface+3.2,-12,wall);
 const stairDoorPivot=new THREE.Group();stairDoorPivot.name='Stairhead_door';stairDoorPivot.position.set(-22.825,roofSurface,-13.22);root.add(stairDoorPivot);
 addVoxelBox(stairDoorPivot,.14,3.12,2.44,doorMat,0,0,1.22);
 const stairDoorHandle=addVoxelBox(stairDoorPivot,.22,.18,.18,glow,.1,1.35,2.13,false);
 const stairDoorCollider=makeObbCollider(-22.825,-12,.24,1.22,0,3.2,'gallery-apartment',roofSurface-.1,roofSurface+3.2);colliders.push(stairDoorCollider);
 const stairDoor:ProximityAutoDoor3D={id:'gallery-stairhead-door',mode:'manual',label:'🚪 屋顶楼梯间门',worldX:-22.825,worldY:roofSurface,worldZ:-12,triggerRadius:2.8,openT:0,isOpen:false,swingDir:1,normalX:1,normalZ:0,collider:stairDoorCollider,applyOpenT:(t,dir)=>{stairDoorPivot.rotation.y=1.42*dir*t}};
 doors.push(stairDoor);points.push({id:'gallery-stairhead-door-pt',townName:'Demo',kind:'building_door',label:'🚪 屋顶楼梯间门',hint:'开关屋顶楼梯间门',doorRef:stairDoor,markerObject:stairDoorHandle,x:-22.825,y:roofSurface,z:-12,radius:2.8});
 // One continuous canopy covers the stairhead and both flights at a consistent height.
 for(const x of [-34.5,-23.05])for(const z of [-13.8,galleryEdge-.2])add('Stair_canopy_post',.2,stairRoofY,.2,x,0,z,edge);
 const canopyGroup=new THREE.Group();canopyGroup.name='Stairhead_roof';root.add(canopyGroup);parent=canopyGroup;
 add('Stair_canopy_roof',12.2,.24,galleryEdge+14,-28.8,stairRoofY,(galleryEdge-14)/2,metal);parent=root;
 for(const z of [-9,-2,5]){
  add('Stair_LED_strip',2.4,.14,.36,-28.5,stairRoofY-.18,z,glow);
  const light=new THREE.PointLight(0xffe6bc,35,21,2);light.name='Stair_light';light.position.set(-28.5,stairRoofY-.35,z);root.add(light);
 }
 const canopy=add('Gallery_canopy',47,.35,corridorWidth+.25,0,roofY,3.375+corridorWidth/2,trim);
 const roof=add('Apartment_roof',45.4,.35,20.5,0,roofY,-7,trim);
 guard('Roof_side_guard',.18,1.15,20,22.5,roofY+.35,-7);
 guard('Roof_side_guard',.18,1.15,13.7,-22.5,roofY+.35,-3.85);
 guard('Roof_side_guard',.18,1.15,3.95,-22.5,roofY+.35,-15.275);
 guard('Roof_rear_guard',40,1.15,.18,2.5,roofY+.35,-17.15);
 guard('Roof_front_guard',45,1.15,.18,0,roofY+.35,3.1);
 // Vertical access ladder fixed to the rear wall, not a second staircase.
 const ladderX=-20,ladderZ=back-.42,ladderBottom=.02,ladderTop=roofSurface;
 for(const side of [-1,1])add('Roof_ladder_rail',.14,ladderTop-ladderBottom+.85,.14,ladderX+side*.92,ladderBottom,ladderZ,metal);
 for(let y=ladderBottom+.35;y<ladderTop+.1;y+=.55)add('Roof_ladder_rung',1.98,.12,.16,ladderX,y,ladderZ,metal);
 root.userData.demoLadders=[{id:'gallery-roof-ladder',label:'屋顶爬梯',x:ladderX,z:ladderZ,bottomY:ladderBottom,topY:ladderTop,bottomZ:back-1.25,topZ:back+.9}];
 for(const x of [-18,0,18]){const plant=createVoxelPottedPlant();plant.position.set(x,bottom,galleryEdge+1.1);root.add(plant)}
 const facadeNames=new Set(['Apartment_front_wall','Window_sill_wall','Window_lintel','Apartment_window','Apartment_front_curtain','Door_lintel','Door_frame','Door_frame_top','Apartment_front_door','Apartment_door_plate','Building_breaker_panel','Apartment_electrical_conduit']);
 const backNames=new Set(['Apartment_back_wall','Apartment_back_window','Apartment_back_curtain','Building_outdoor_ac','Apartment_ac_drain']);
 const fade=createCutawayFader(),ray=new THREE.Raycaster();
 root.userData.getCameraColliders=()=>colliders.filter(c=>!cameraIgnored.has(c));
 root.userData.updateInterior=(worldPosition:THREE.Vector3,cameraPosition:THREE.Vector3,dt:number)=>{
  const p=root.worldToLocal(worldPosition.clone()),inside=Math.abs(p.x)<22.7&&p.z>-17.2&&p.z<galleryEdge+.1&&p.y<roofY;
  const inRoom=inside&&p.z<3.05,floorIndex=Math.max(0,Math.min(floors-1,Math.floor((p.y-bottom+1)/height)));
  const camera=root.worldToLocal(cameraPosition.clone()),targets=new Map<THREE.Object3D,number>();
  targets.set(roof,inside&&camera.y>roofY?0:1);targets.set(canopy,inside&&camera.y>roofY?0:1);
  for(let level=1;level<floors;level++)targets.set(levels[level],inside&&level>floorIndex&&camera.y>bottom+level*height?0:1);
  if(inRoom){
   const unit=Math.max(0,Math.min(2,Math.floor((p.x+22.5)/15))),minX=-22.5+unit*15,maxX=minX+15;
   if(camera.y>p.y+3)for(const child of levels[floorIndex].children)if(child.name==='Bathroom_ceiling'&&child.position.x>minX&&child.position.x<maxX)targets.set(child,0);
   const wall=cameraFacingWall(p,camera,{minX,maxX,minZ:back,maxZ:front});
   for(const child of levels[floorIndex].children){
    if(wall==='front'&&facadeNames.has(child.name)&&child.position.x>=minX-.1&&child.position.x<=maxX+.1)targets.set(child,0);
    if(wall==='back'&&backNames.has(child.name)&&child.position.x>minX&&child.position.x<maxX)targets.set(child,0);
    if((wall==='left'||wall==='right')&&['Apartment_unit_side','Apartment_side_window','Apartment_side_curtain'].includes(child.name)&&Math.abs(child.position.x-(wall==='left'?minX:maxX))<.3)targets.set(child,0);
   }
   const start=worldPosition.clone().add(new THREE.Vector3(0,1.25,0)),direction=cameraPosition.clone().sub(start),distance=direction.length();
   if(distance>.01){ray.set(start,direction.normalize());ray.far=distance+1;
    const parts=levels[floorIndex].children.filter(o=>o.name.startsWith('Bathroom_')&&(o.name.endsWith('_wall')||o.name==='Bathroom_door'));
    for(const hit of ray.intersectObjects(parts,true))targets.set(hit.object,0);
   }
  }
  cameraIgnored=new Set<TownCollider>();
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
