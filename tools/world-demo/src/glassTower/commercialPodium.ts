import {createRaisedLetterGeometry,mountRaisedLetters} from '../../../../src/world3d/signage/raisedLetters';
import {addRollerBlinds} from './rollerBlinds';
import {staffCard} from '../sceneCredentials';
import * as THREE from 'three';
import {createAccessFog} from '../../../../src/world3d/accessFog3D';
import type {ProximityAutoDoor3D, TownCollider, TownInteractPoint} from '../../../../src/world3d/townTypes';
import type {DemoMapArea} from '../demoFloorPlans';
import {PlazaGeometry, worldX, worldZ} from '../plaza/geometry';
import {outsideRect, type Footprint} from '../plaza/footprints';
import {plazaLighting, type PlazaLamp} from '../plaza/lighting';
import {addStorefrontDoor} from '../plaza/storefrontDoors';
import {atriumSeating, furnishTenant, tenants} from './podiumFurnishings';
import {depth as coreDepth,resolveArcadeText,streetApronDepth,streetEntries,width as coreWidth,type GlassTowerOptions} from './plan';

export const podiumBounds = {minX:worldX(0),maxX:worldX(100),minZ:worldZ(0),maxZ:worldZ(76)};
const core:Footprint=[50-coreWidth/2,38-coreDepth/2,50+coreWidth/2,38+coreDepth/2];
const head=3.95, frame=0x3c5959, bronze=0xac8960, fascia=0xe2d7bf;
const streetFront=76, railTop=2.98, stoneTop=head+.18, stoneDepth=.30;
const patinatedBronze={face:0x526257,edge:0x80765f,highlight:0x9c9077,side:0x424940,back:0x30372f};

export function addCommercialPodium(root:THREE.Group,options:GlassTowerOptions) {
  const g=new PlazaGeometry(undefined,50,38,'glass-tower');
  g.plan.name='汐岸商业裙房';root.add(g.plan);
  const roof=g.deck;roof.name='裙房屋面';
  const lamps:PlazaLamp[]=[], points:TownInteractPoint[]=[], doors:ProximityAutoDoor3D[]=[];
  const people:THREE.Mesh[]=[];
  const restricted:Footprint[]=[[0,0,100,6],[0,6,4,76],[96,6,100,76],[51,6,55,core[1]]];
  const glass=g.glass;glass.opacity=.27;
  const sideGlass=glass.clone();sideGlass.opacity=.16;
  const glassEdge=sideGlass.clone();glassEdge.color.setHex(0x659c90);glassEdge.opacity=.76;
  // The exposed laminate reads green edge-on while the two broad faces stay clear.
  const canopyFaces=[glassEdge,glassEdge,sideGlass,sideGlass,glassEdge,glassEdge];
  // Segments run along X or Z. Start/end meet on a common centreline. Their
  // physical footprint and camera solid are shared with the floor-plan renderer.
  function wall(x:number,z:number,X:number,Z:number,glazed:boolean){
    const w=Math.hypot(X-x,Z-z),angle=-Math.atan2(Z-z,X-x),cx=(x+X)/2,cz=(z+Z)/2;
    g.block(cx,0,cz,w,head,.14,angle,true);
    if(!glazed){
      g.part('隔墙',cx,0,cz,w,head,.16,0xd6d3bf,angle);
      g.part('墙脚收边',cx,.02,cz,w,.14,.18,0x8e9a88,angle);
      return;
    }
    const onStreet=z===streetFront&&Z===streetFront;
    const glazingTop=onStreet?railTop:head-.40;
    const panel=g.mesh('裙房橱窗',cx,.14,cz,w,glazingTop-.14,.055,glass);
    panel.rotation.y=angle;
    for(const [y,h] of [[.02,.12],[2.67,.065]])g.part('橱窗框',cx,y,cz,w,h,.16,frame,angle);
    if(!onStreet)g.part('橱窗框',cx,glazingTop,cz,w,head-glazingTop,.26,fascia,angle);
    const bays=Math.ceil(w/2.9);
    addRollerBlinds(g,root,g.plan,'podium-blind-'+[x,z,X,Z].join('/'),x,z,X,Z,x===X?(x<50?-1:1):0,z===Z?-1:0,0,glazingTop-.03,bays);
    for(let i=0;i<=bays;i++){
      const t=i/bays;g.part('橱窗竖梃',x+t*(X-x),.13,z+t*(Z-z),.073,glazingTop-.13,.15,frame,angle);
    }
  }
  function automatic(label:string,x:number,z:number,width:number,angle:number,soffit:number){
    const {door}=addStorefrontDoor(g,label,x,z,angle,width,0);
    door.id='podium-auto-'+label;doors.push(door);
    const nx=Math.sin(angle),nz=Math.cos(angle);
    for(const offset of [-width*.23,width*.23]){
      const px=x+offset*nz+nx*.08,pz=z-offset*nx+nz*.08;
      g.part('店内吸顶灯',px,soffit-.012,pz,.12,.012,.055,0xffefcf,angle);
      lamps.push({x:px+nx*.12,y:soffit,z:pz+nz*.12,type:'street'});
    }
  }
  const staffMat=new THREE.MeshLambertMaterial({color:0x777e73});
  function staffDoor(id:string,x:number,z:number,angle:number,w:number){
    const leaf=new THREE.Group();leaf.name=id;leaf.position.set(x,0,z);leaf.rotation.y=angle;g.plan.add(leaf);
    const panel=g.mesh('后场门',0,0,0,w,2.36,.09,staffMat,leaf);
    g.part('员工刷卡器',w*.32,1.08,.07,.12,.15,.06,frame,0,false,leaf);
    g.part('员工门把手',w*.32,.92,.092,.16,.05,.07,bronze,0,false,leaf);
    g.part('隔墙',x,2.36,z,w,head-2.36,.16,0xd6d3bf,angle);
    const door:ProximityAutoDoor3D={id:'podium-staff-'+id,mode:'staff',mechanism:'sliding',
      inspectNote:'员工通道，需要工作证。',label:id,triggerRadius:3,openT:0,
      worldX:worldX(x),worldY:0,worldZ:worldZ(z),collider:g.block(x,0,z,w,2.36,.10,angle,true),
      applyOpenT:t=>{leaf.position.x=x+w*Math.cos(angle)*t;leaf.position.z=z-w*Math.sin(angle)*t}};
    doors.push(door);
    points.push({id:door.id!,townName:root.name,kind:'building_door',label:id,hint:'员工通行',x:door.worldX,
      y:0,z:door.worldZ,radius:3,doorRef:door,pickObjects:[panel]});
  }
  // The arcade paving continues under the entrance canopy up to the lobby threshold.
  for(const rect of outsideRect([0,0,100,76],core)){
    const [a,b,c,d]=rect,x=(a+c)/2,z=(b+d)/2;
    g.part('公共环廊',x,-.16,z,c-a,.16,d-b,0xe1dac6);
    const floor=g.slab('裙房地坪',x,0,z,c-a,d-b);
    floor.userData.mapSurface=true;floor.visible=false;
  }
  // The road's sidewalk is 0.12 m above the doors. Grade each approach up to its edge.
  const approaches=new THREE.Group();approaches.name='沿街入口缓坡';approaches.position.z=76;g.plan.add(approaches);
  for(const {x,width} of streetEntries){
    g.part('公共环廊',x,-.16,streetApronDepth/2,width+1.2,.16,streetApronDepth,0xe1dac6,0,false,approaches);
    // Give the walkable surface a 1 cm overlap at each seam so a ray exactly on the joint still finds ground.
    const ramp=g.slab('沿街入口铺地',x,0,streetApronDepth/2,width+1.2,streetApronDepth+.02,g.stone,approaches);
    ramp.visible=false;
  }
  // One spandrel across the south elevation. Stone joints follow the same grid above doors and windows.
  const streetFace=streetFront+stoneDepth/2;
  g.part('临街石材墙带',50,railTop,streetFront,100,stoneTop-railTop,stoneDepth,0xdbd1bf);
  let startX=0;
  for(const {x,width,name} of streetEntries){
    wall(startX,streetFront,x-width/2,streetFront,true);startX=x+width/2;
    const main=name==='南街主入口';
    automatic(name,x,streetFront,width,0,railTop);
    g.block(x,railTop,streetFront,width,stoneTop-railTop,stoneDepth,0,true);
    const maxWidth=width-.32,letterHeight=main?.50:.32,tracking=main?24:12;
    const letters=mountRaisedLetters(g.plan,main?options.arcadeEntranceText:name,x,(stoneTop+railTop)/2,streetFace,
      maxWidth,letterHeight,0,patinatedBronze,undefined,tracking);
    letters.material.metalness=.20;letters.material.roughness=.49;
    letters.castShadow=true;
    if(main)root.userData.setArcadeEntranceText=(value:string)=>{
      const text=resolveArcadeText(value);
      if(text===letters.name)return;
      const old=letters.geometry;
      letters.geometry=createRaisedLetterGeometry(text,maxWidth,letterHeight,patinatedBronze,undefined,tracking);
      letters.name=text;
      options.arcadeEntranceText=text;
      old.dispose();
    };
    const canopy=new THREE.Group(),projection=1.25;
    canopy.name=name+'雨棚';canopy.position.set(x,railTop-.07,streetFront+.075);
    canopy.rotation.x=.04;g.plan.add(canopy);
    g.mesh('沿街夹胶雨棚',0,0,projection/2,width+.40,.032,projection,canopyFaces,canopy);
    for(const side of [-1,1]){
      const jamb=side*width/2;
      g.part('挑臂锚板',jamb,-.10,.012,.16,.14,.035,frame,0,false,canopy);
      g.part('雨棚挑臂',jamb,-.08,projection*.45,.085,.065,projection*.90,frame,0,false,canopy);
      for(const z of [.18,projection*.82]){
        g.part('玻璃垫块',jamb,-.015,z,.095,.015,.095,0x4b524d,0,false,canopy);
        g.part('玻璃固定帽',jamb,.032,z,.056,.012,.056,0x78847d,0,true,canopy);
      }
    }
    g.part('自动门感应器',x,2.80,streetFront+.135,.19,.053,.062,0x34413e);
    mountRaisedLetters(g.plan,'出口 · 南街',x,2.88,streetFront-.11,width-.22,.14,Math.PI,0xf2e9ce);
  }
  wall(startX,streetFront,100,streetFront,true);
  for(const x of [0,100])wall(x,0,x,76,false);
  wall(0,0,48.4,0,false);wall(51.6,0,100,0,false);staffDoor('北侧卸货门',50,0,Math.PI,3.2);
  // At both corners the north loading hall turns into the four-metre service aisle.
  wall(4,6,51,6,false);wall(55,6,96,6,false);
  for(const x of [51,55])wall(x,6,x,core[1],false);
  // The central staff lane ends flush against the tower loading door.
  for(const x of [4,96]){
    wall(x,72,x,76,false);
    for(const [z,Z] of [[6,26],[26,48],[48,72]]){
      const mid=z+3.6;
      wall(x,z,x,mid-.82,false);wall(x,mid+.82,x,Z,false);
      staffDoor((x===4?'西':'东')+'廊收货 '+z,x,mid,Math.PI/2,1.64);
    }
  }

  for(const t of tenants){
    const front=t.west?30:70,back=t.west?9:91,outer=t.west?4:96;
    const z=(t.north+t.south)/2,doorsWidth=2.75,shopAngle=t.west?Math.PI/2:-Math.PI/2;
    wall(front,t.north,front,z-doorsWidth/2,true);wall(front,z+doorsWidth/2,front,t.south,true);
    const capBase=head-.15,glassDepth=.06;
    automatic(t.name,front,z,doorsWidth,shopAngle,capBase);
    const transom=g.mesh('入口玻璃高窗',front,railTop,z,doorsWidth,capBase-railTop,glassDepth,glass);
    transom.rotation.y=shopAngle;
    g.part('门框收边',front,capBase,z,doorsWidth,.15,.23,frame,shopAngle);
    mountRaisedLetters(g.plan,t.name,front+Math.sin(shopAngle)*glassDepth/2,transom.position.y,z,doorsWidth-.22,.45,shopAngle,t.letters);
    wall(outer,t.south,front,t.south,t.south===72);
    const delivery=t.north+3.6;
    wall(back,t.north,back,delivery-.82,false);wall(back,delivery+.82,back,t.south,false);
    staffDoor(t.name+'后场门',back,delivery,shopAngle,1.64);
    restricted.push([Math.min(back,outer),t.north,Math.max(back,outer),t.south]);
    furnishTenant(g,t,root,people,points);
  }

  for(const [x,z] of [[39,core[1]-3.0],[61,core[1]-3.0],[39,core[3]+3.0],[61,core[3]+3.0],[39,67],[61,67]])
    atriumSeating(g,x,z);

  const trussHeight=3.83;
  for(const x of [31.3,68.7])for(const z of [14,35,54,69]){
    g.part('环廊柱',x,0,z,.39,trussHeight,.39,0xb9b6a1);
    g.part('柱脚',x,.02,z,.48,.17,.48,frame);g.block(x,0,z,.40,trussHeight,.40,0,true);
  }
  // The six shop roofs cover only the wings. Over the public aisle a glazed
  // roof with closely spaced rafters runs around the independent tower shell.
  const roofs:{group:THREE.Group;rect:Footprint}[]=[];
  for(const [a,b,c,d] of [
    [0,0,100,6], [0,6,30,26],[0,26,30,48],[0,48,30,76],
    [70,6,100,26],[70,26,100,48],[70,48,100,76],
    ...outsideRect([30,6,70,76],core)
  ] as Footprint[]){
    const glazed=a>=30&&c<=70,group=new THREE.Group(),x=(a+c)/2,z=(b+d)/2;
    group.name=glazed?'中庭天窗':'商翼屋顶';roof.add(group);roofs.push({group,rect:[a,b,c,d]});
    if(glazed){
      g.mesh('水平夹胶玻璃',x,head+.03,z,c-a,.05,d-b,sideGlass,group);
      const count=Math.ceil((c-a)/3.5);
      for(let i=0;i<=count;i++)g.part('天窗竖档',a+(c-a)*i/count,head,z,.07,.10,d-b,frame,0,false,group);
      const rows=Math.ceil((d-b)/7.4);
      for(let i=0;i<=rows;i++)g.part('天窗梁',x,head-.13,b+(d-b)*i/rows,c-a,.20,.15,bronze,0,false,group);
    }else{
      g.part('裙房屋面',x,head,z,c-a,.16,d-b,0xb7b3a2,0,false,group);
      const n=Math.ceil((c-a)/2);
      for(let i=1;i<n;i++)g.part('金属立缝',a+(c-a)*i/n,head+.16,z,.044,.055,d-b,0x9c9c8b,0,false,group);
    }
  }
  for(let x=5;x<100;x+=7.5)for(let z=4;z<76;z+=7.5){
    if(x>core[0]-.5&&x<core[2]+.5&&z>core[1]-.5&&z<core[3]+.5)continue;
    g.part('店内吸顶灯',x,trussHeight-.045,z,1.20,.045,.21,0xffedc7,0,false,roof);
    g.part('灯具底座',x,trussHeight,z,1.28,.09,.27,frame,0,false,roof);
    lamps.push({x,y:trussHeight,z,type:'street'});
  }
  g.finishBatches();
  const light=plazaLighting(g.plan,lamps,[],g.fixtureShadows);
  light.update(1);
  g.plan.traverse(o=>{if(o instanceof THREE.Mesh)o.receiveShadow=true});
  const localPosition=new THREE.Vector3(),localCamera=new THREE.Vector3();
  const fog=createAccessFog(restricted.map(([a,b,c,d])=>[a+.13,.015,b+.13,c-.13,3.68,d-.13]));
  g.plan.add(fog);
  const previousUpdate=root.userData.updateInterior;
  root.userData.updateInterior=(player:THREE.Vector3,eye:THREE.Vector3,dt:number,headHeight:number)=>{
    previousUpdate?.(player,eye,dt,headHeight);
    g.plan.worldToLocal(localPosition.copy(player));g.plan.worldToLocal(localCamera.copy(eye));
    const eyeY=localPosition.y+1.38;
    const t=(head-eyeY)/(localCamera.y-eyeY);
    const cut=t>=0&&t<=1&&eyeY<head;
    const x=THREE.MathUtils.lerp(localPosition.x,localCamera.x,t),z=THREE.MathUtils.lerp(localPosition.z,localCamera.z,t);
    for(const {group,rect:[a,b,c,d]} of roofs)
      group.visible=!(cut&&x>a-1.3&&x<c+1.3&&z>b-1.3&&z<d+1.3);
    light.update(1);
  };
  const isInWing=(p:THREE.Vector3)=>{
    g.plan.worldToLocal(localPosition.copy(p));
    const {x,y,z}=localPosition;
    return y>=-.25&&y<head&&x>=0&&x<=100&&z>=0&&z<=76&&!(x>=core[0]&&x<=core[2]&&z>=core[1]&&z<=core[3]);
  };
  const previousCover=root.userData.isCoveredAt,previousLamps=root.userData.shadowLampsAt;
  root.userData.isCoveredAt=(p:THREE.Vector3)=>isInWing(p)||Boolean(previousCover?.(p));
  root.userData.shadowLampsAt=(p:THREE.Vector3)=>isInWing(p)?light.shadowLampsAt(p):previousLamps?.(p)??[];
  const previousDispose=root.userData.disposePreview;
  root.userData.disposePreview=()=>{light.dispose();previousDispose?.()};

  // Tight axis-aligned bounds keep long mall walls out of unrelated pathfinding cells.
  for(const collider of g.colliders){
    const {cx,cz,halfW,halfD,rotY=0}=collider;
    if(cx===undefined||cz===undefined||halfW===undefined||halfD===undefined)continue;
    const c=Math.abs(Math.cos(rotY)),s=Math.abs(Math.sin(rotY)),rx=c*halfW+s*halfD,rz=s*halfW+c*halfD;
    Object.assign(collider,{minX:cx-rx,maxX:cx+rx,minZ:cz-rz,maxZ:cz+rz});
  }
  const previousCamera=root.userData.getCameraColliders;
  const structuralWalls=[...(previousCamera?.()??[]) as TownCollider[],...g.walls];
  root.userData.getCameraColliders=()=>structuralWalls;
  (root.userData.groundSurfaces??=[]).push(...g.ground);
  (root.userData.demoColliders??=[]).push(...g.colliders);
  (root.userData.demoDoors??=[]).push(...doors);
  (root.userData.demoNpcs??=[]).push(...people);
  (root.userData.demoInteractables??=[]).push(...points);
  const map=(root.userData.mapAreas as DemoMapArea[])[0];
  for(const floor of map.floors.slice(1))floor.bounds??={minX:-coreWidth-.6,maxX:coreWidth+.6,minZ:-coreDepth-.6,maxZ:coreDepth+.6};
  map.bounds={...podiumBounds};
  const ground=map.floors[0];
  ground.bounds=map.bounds;
  root.userData.setStreetApproachDepth=(metres:number)=>{
    approaches.rotation.x=-Math.atan2(.12,metres);
    approaches.scale.z=Math.hypot(metres,.12)/streetApronDepth;
    map.bounds.maxZ=worldZ(76+metres);
  };
  root.userData.setStreetApproachDepth(streetApronDepth);
  (ground.labels??=[]).push(...streetEntries.map(e=>({text:e.name,x:worldX(e.x),z:worldZ(73.8)})),
    ...tenants.map(t=>({text:t.name,x:worldX(t.west?19:81),z:worldZ((t.north+t.south)/2)})));
  const coreDoors=(root.userData.demoDoors as ProximityAutoDoor3D[]).filter(d=>d.mode==='staff'&&!doors.includes(d));
  const officeAccess=staffCard(root,'tower-office','办公楼员工卡',coreDoors,root.userData.officeAccessFog);
  for(const floor of map.floors)for(const zone of floor.restricted??[])zone.canEnter=officeAccess;
  const retailAccess=staffCard(root,'tower-podium','商业裙房后勤卡',doors.filter(d=>d.mode==='staff'),fog);
  (ground.restricted??=[]).push(...restricted.map(([a,b,c,d])=>({canEnter:retailAccess,minX:worldX(a),minZ:worldZ(b),maxX:worldX(c),maxZ:worldZ(d)})));
}
