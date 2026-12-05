import * as THREE from 'three';
import {colliderEntry} from '../interactionVisibility';
import { B1, PlazaGeometry } from './geometry';

export interface LiftStop { level: number; label: string; parent?: THREE.Group }
export interface PassengerLiftOptions {
  id: string; label: string; x: number; z: number; dir: 1 | -1;
  stops: readonly LiftStop[]; initial?: number; depth?: number;
}
// Boolean controls retain the original lower/upper call convention for two-stop plazas.
type StopRef = boolean | number;
const rideSeconds = 2.6;
export const liftSize={halfWidth:1.34,halfDepth:1.925,front:1.95,halfDoor:.80,ceiling:2.65} as const;

export function addPassengerLift(g:PlazaGeometry, options:PassengerLiftOptions){
  const {id,label,x,z,dir,stops,initial=0}=options;
  if(stops.length<2||stops.some((s,i)=>!Number.isFinite(s.level)||(i>0&&s.level<=stops[i-1].level))||
    !Number.isInteger(initial)||initial<0||initial>=stops.length)throw new RangeError('Invalid lift stops');
  const last=stops.length-1;
  const floor=(ref:StopRef)=>typeof ref==='number'?ref:ref?0:last;
  const nearest=(y:number)=>stops.reduce((best,s,i)=>Math.abs(s.level-y)<Math.abs(stops[best].level-y)?i:best,0);
  const {halfWidth,halfDoor,ceiling}=liftSize;
  const halfDepth=options.depth===undefined?liftSize.halfDepth:options.depth/2;
  if(!Number.isFinite(halfDepth)||halfDepth<1)throw new RangeError('Invalid lift car depth');
  const frontOffset=halfDepth+(liftSize.front-liftSize.halfDepth);
  const sideThickness=.10,front=z+dir*frontOffset,car=new THREE.Group();
  const rearPanel=z-dir*(halfDepth-.055),doorZ=z+dir*(halfDepth-.085);
  car.name=label+'轿厢';g.plan.add(car);
  const steel=new THREE.MeshLambertMaterial({color:0x889f9b}),trim=new THREE.MeshLambertMaterial({color:0x526e6c});
  const buttonMaterial=new THREE.MeshBasicMaterial({color:0xe8c776});
  // The cabin has its own moving light. The plaza light map describes fixed rooms on each floor.
  const lining=new THREE.MeshLambertMaterial({color:0xa7b8b3});
  const floorFinish=new THREE.MeshLambertMaterial({color:0x778783});
  for(const material of [lining,floorFinish,trim]){
    material.userData.hasCabinLighting=true;
    // Indirect light from the enclosed cabin's diffuser also reaches the ceiling and upper walls.
    material.emissive.copy(material.color).multiplyScalar(.46);
  }
  g.slab('轿厢地板',x,0,z,2*halfWidth,2*halfDepth,floorFinish,car);
  g.mesh('轿厢背板',x,0,rearPanel,2*halfWidth-sideThickness,ceiling,.05,lining,car);
  for(const side of [-1,1]){
    g.mesh('轿厢侧板',x+side*(halfWidth-sideThickness/2),0,z,sideThickness,ceiling,2*halfDepth,lining,car);
  }
  g.mesh('轿厢顶板',x,ceiling,z,2*halfWidth,.06,2*halfDepth,lining,car);
  g.mesh('轿厢灯框',x,ceiling-.045,z,1.12,.045,.64,trim,car);
  const panel=g.mesh('轿厢顶灯',x,ceiling-.06,z,1.04,.015,.56,
    new THREE.MeshBasicMaterial({color:0xfff3db,toneMapped:false}),car);
  const lamp=new THREE.SpotLight(0xfff1dc,32,6.8,Math.PI*.465,.86,2);
  lamp.name='轿厢顶灯光源';lamp.position.copy(panel.position);lamp.position.y-=panel.scale.y/2+.015;
  lamp.target.position.set(x,0,z);
  car.add(lamp,lamp.target);
  const cabinDoors=[-1,1].map(side=>g.mesh('轿厢内门',x+side*halfDoor/2,0,doorZ,halfDoor,2.39,.055,lining,car));
  for(const side of [-1,1])g.mesh('轿厢门侧板',x+side*(halfWidth+halfDoor)/2,0,doorZ-dir*.06,halfWidth-halfDoor,ceiling,.045,lining,car);
  g.mesh('轿厢门楣',x,2.39,doorZ-dir*.03,2*halfDoor,ceiling-2.39,.07,trim,car);
  g.mesh('轿厢扶手',x,.91,rearPanel+dir*.08,2*halfWidth-.36,.055,.05,trim,car);
  for(const side of [-1,1])g.mesh('扶手固定座',x+side*(halfWidth-.35),.91,rearPanel+dir*.05,.045,.055,.065,trim,car);
  // Each control stays on the fixed jamb and faces passengers inside the car.
  const panelZ=doorZ-dir*.10,displayAngle=dir>0?Math.PI:0;
  const cabinButtons=[dir,-dir].map(side=>{
    const panelX=x+side*(halfDoor+halfWidth-sideThickness)/2;
    g.mesh('轿厢按钮面板',panelX,.98,panelZ,.28,.52,.025,trim,car);
    return g.mesh('轿厢选层键',panelX,1.07,panelZ-dir*.03,.15,.14,.045,buttonMaterial,car);
  });
  const displayMaterials=new Map<string,THREE.Material>();
  function displayText(mesh:THREE.Mesh,text:string){
    if(mesh.name===text)return;
    let material=displayMaterials.get(text);
    if(!material){
      const sample=g.sign(text,0,0,0,.34,.15,0,'#203e40');
      material=sample.material;sample.removeFromParent();sample.geometry.dispose();
      displayMaterials.set(text,material);
    }
    mesh.name=text;mesh.material=material;
  }
  const landings=stops.map(({level,label:floorLabel,parent=g.plan})=>{
    // Bridge the expansion joint between the moving floor and the edge of the shaft opening.
    g.slab('客梯门槛',x,level+.007,front,halfDoor*2,.16,steel,parent,.045);
    const leaves=[-1,1].map(side=>g.mesh('客梯层门',x+side*halfDoor/2,level,front,halfDoor,2.39,.08,steel,parent));
    const collider=g.block(x,level,front,halfDoor*2,2.39,.08);
    const indicator=buttonMaterial.clone();
    g.part('呼梯面板',x+dir*(halfDoor+.22),level+.98,front+dir*.125,.33,.72,.035,0x485c59,0,false,parent);
    const button=g.mesh('厅外呼梯键',x+dir*(halfDoor+.22),level+1.04,front+dir*.15,.15,.20,.065,indicator,parent);
    const display=g.sign(floorLabel,x+dir*(halfDoor+.22),level+1.59,front+dir*.146,.34,.15,dir>0?0:Math.PI,'#203e40',parent);
    displayMaterials.set(floorLabel,display.material);
    return {level,leaves,collider,opening:0,button,indicator,display};
  });

  const cabinDisplays=cabinButtons.map(key=>{
    const screen=new THREE.Mesh(new THREE.PlaneGeometry(.34,.15),landings[initial].display.material);
    screen.name=stops[initial].label;screen.position.set(key.position.x,1.49,panelZ-dir*.017);
    screen.rotation.y=displayAngle;car.add(screen);return screen;
  });
  // Camera collision follows the moving cabin, including the retracting door leaves.
  // The walking collider stays closed until the doorway is wide enough for the player.
  const shell=car.children.filter(mesh=>['轿厢地板','轿厢侧板','轿厢顶板','轿厢背板','轿厢门侧板','轿厢门楣','轿厢内门'].includes(mesh.name));
  shell.push(...landings.flatMap(landing=>landing.leaves));
  const cameraShell=shell.map(mesh=>({mesh,minX:0,maxX:0,minZ:0,maxZ:0,minY:0,maxY:0}));
  function updateCameraShell(){
    for(const box of cameraShell){
      const {position,scale}=box.mesh;
      box.minX=g.worldX(position.x)-scale.x;box.maxX=g.worldX(position.x)+scale.x;
      box.minZ=g.worldZ(position.z)-scale.z;box.maxZ=g.worldZ(position.z)+scale.z;
      const centerY=2*(position.y+(box.mesh.parent===car?car.position.y:0));
      box.minY=centerY-scale.y;box.maxY=centerY+scale.y;
    }
  }
  let height=stops[initial].level,lastFloor=initial,destination:number|null=null;
  let openFloor:number|null=null,dwell=0;
  const calls=new Set<number>();
  function updateCar(){
    car.position.y=height;
    car.updateMatrixWorld(true);
    const arrow=destination===null?'':destination>lastFloor?' ↑':' ↓';
    const passed=destination===null?lastFloor:stops.reduce((at,s,i)=>
      (destination!>lastFloor?i>at&&s.level<=height:i<at&&s.level>=height)?i:at,lastFloor);
    const reading=stops[passed].label+arrow;
    for(const landing of landings)displayText(landing.display,reading);
    for(const screen of cabinDisplays)displayText(screen,reading);
  }
  updateCar();updateCameraShell();
  const canCall=(ref:StopRef)=>!!stops[floor(ref)]&&!calls.has(floor(ref))&&destination!==floor(ref)&&openFloor!==floor(ref);
  const available=(ref:StopRef)=>openFloor===floor(ref)&&landings[floor(ref)].opening>.96;
  const parkedAt=(ref:StopRef)=>destination===null&&height===stops[floor(ref)]?.level;
  const inside=(px:number,pz:number)=>Math.abs(px-g.worldX(x))<=halfWidth*2&&Math.abs(pz-g.worldZ(z))<=halfDepth*2;
  function arrive(at:number){
    lastFloor=at;destination=null;openFloor=at;dwell=3.5;
    calls.delete(at);landings[at].indicator.color.setHex(0xe8c776);updateCar();
  }
  const spec={id,label,x:g.worldX(x),z:g.worldZ(z),hallZ:g.worldZ(front)+dir*1.55,rideSeconds,stops:stops.map(s=>({label:s.label,y:s.level*2})),bottomY:stops[0].level*2,topY:stops[last].level*2,cabinRadius:2*Math.hypot(halfWidth,halfDepth),
    stopAt(y:number){const i=nearest(y/2);return Math.abs(y-2*stops[i].level)<.2?i:-1},
    callButtons:landings.map(l=>l.button),cabinButtons,canCall,available,parkedAt,inside,
    passageRadius(px:number,pz:number,radius:number){
      // The demo scales the building independently of the player. Match the capsule to a
      // reduced doorway, then return to its normal radius as it clears the jambs.
      const distance=(pz-spec.z)*dir;
      const outside=Math.max(0,Math.abs(px-spec.x)-halfWidth*2,-distance-halfDepth*2,distance-halfDepth*2-1.25);
      return Math.min(radius,.88+outside);
    },
    hallClipFraction(player:THREE.Vector3,origin:THREE.Vector3,eye:THREE.Vector3){
      // The open landing door is passable, but its car and canopy still obscure an
      // exterior orbit looking back through the shaft. Keep this camera on the hall side.
      const s=g.root.scale.x,cx=spec.x*s,cz=spec.z*s;
      const hall=(player.z-cz)*dir,start=(origin.z-cz)*dir,view=(eye.z-cz)*dir,front=2*(frontOffset+.10)*s;
      if(openFloor!==null&&landings[openFloor].opening>.94&&Math.abs(player.y-car.position.y*2*s)<.45*s)return 1;
      if(hall<halfDepth*2*s||view>=front||view>=start)return 1;
      const t=THREE.MathUtils.clamp((start-front)/(start-view),0,1);
      const crossX=THREE.MathUtils.lerp(origin.x,eye.x,t);
      const crossY=THREE.MathUtils.lerp(origin.y,eye.y,t);
      return Math.abs(crossX-cx)<=(halfWidth+.10)*2*s&&crossY<=(spec.topY+5.96)*s&&crossY>=spec.bottomY*s?t:1;
    },
    openDoors(up:StopRef){
      if(parkedAt(up))arrive(floor(up));
    },
    restorePassenger(px:number,py:number,pz:number){
      // Preview saves contain a position, including saves made between floors.
      const depth=(pz-spec.z)*dir;
      const onSill=Math.abs(px-spec.x)<=2*halfDoor&&depth>=halfDepth*2&&depth<=(frontOffset+.08)*2;
      if((!inside(px,pz)&&!onSill)||py<spec.bottomY-.15||py>spec.topY+.15)return null;
      const at=nearest(py/2);
      height=stops[at].level;arrive(at);updateCameraShell();
      return car.position.y*2;
    },
    call(up:StopRef){
      if(!canCall(up))return;
      const at=floor(up);calls.add(at);landings[at].indicator.color.setHex(0x79edac);
    },
    depart(up:StopRef,to=floor(up)===0?last:0){
      if(!available(up)||!stops[to]||to===floor(up))return;
      openFloor=null;destination=to;
    },
    getHeight:()=>car.position.y*2,
    passengerFocus(player:THREE.Vector3,focus:THREE.Vector3){
      const s=g.root.scale.x,scale=s*2,cx=spec.x*s,cz=spec.z*s;
      const floor=car.position.y*scale;
      if(player.y<floor-.10*scale||player.y>=floor+ceiling*scale)return 0;
      const dx=(player.x-cx)/scale,depth=(player.z-cz)*dir/scale;
      if(Math.abs(dx)>halfWidth||depth< -halfDepth)return 0;
      const approach=Math.max(0,depth-halfDepth);
      const weight=1-THREE.MathUtils.smoothstep(approach,0,1.75);
      if(!weight||(approach>0&&(openFloor===null||landings[openFloor].opening<.94||Math.abs(dx)>halfDoor)))return 0;
      const centerBias=.24*THREE.MathUtils.smoothstep(halfDepth-depth,0,.9);
      focus.set(THREE.MathUtils.lerp(player.x,cx,.36*weight),
        Math.min(player.y+1.43,floor+ceiling*scale*.56),
        THREE.MathUtils.lerp(player.z,cz,centerBias));
      return weight;
    },
    cameraClip(start:THREE.Vector3,end:THREE.Vector3,padding:number,approach=0){
      let fraction=1;
      const floor=car.position.y*2,top=floor+(ceiling-.075)*2-padding;
      // Keep an orbit starting inside below the lintel even when it looks out an open door.
      if(inside(start.x,start.z)&&start.y>=floor&&start.y<=top&&end.y>top){
        fraction=(top-start.y)/(end.y-start.y);
      }
      if(approach>0){
        // Taper a sideways boom before it sweeps into a jamb at the threshold.
        const frontZ=g.worldZ(front),dx=end.x-start.x;
        const depth=Math.max(0,Math.abs(start.z-frontZ)-.60);
        const extent=2*halfDoor-padding-.08+.50*depth*depth;
        if(Math.abs(dx)>.001){
          const reach=(extent-Math.sign(dx)*(start.x-spec.x))/Math.abs(dx);
          fraction=Math.min(fraction,THREE.MathUtils.lerp(1,THREE.MathUtils.clamp(reach,0,1),approach));
        }
        // Retract through the opening along with the leaves before the sightline closes.
        const forward=(end.z-start.z)*dir;
        if(inside(start.x,start.z)&&forward>.001){
          const edge=(g.worldZ(doorZ)-start.z)*dir-padding-.06;
          const t=THREE.MathUtils.clamp(edge/forward,0,1);
          const cross=Math.abs(THREE.MathUtils.lerp(start.x,end.x,t)-spec.x);
          const width=2*halfDoor*(openFloor===null?landings[lastFloor].opening:landings[openFloor].opening);
          fraction=Math.min(fraction,THREE.MathUtils.lerp(t,1,THREE.MathUtils.smoothstep(width-cross-padding,0,.60)));
        }
      }
      for(const box of cameraShell){
        if(box.mesh.visible)fraction=Math.min(fraction,colliderEntry(start,end,box,box.minY-padding,box.maxY+padding,padding));
      }
      return fraction;
    }
  };
  function tick(player:THREE.Vector3,dt:number){
    const scale=g.root.scale.x*2;
    lamp.distance=3.4*scale;lamp.intensity=8*scale*scale;
    if(openFloor!==null){
      const px=player.x/scale,pz=player.z/scale,py=player.y/scale;
      const besideDoor=Math.abs(px-spec.x/2)<1&&Math.abs(pz-g.worldZ(front)/2)<.64;
      const inCabin=spec.inside(player.x/g.root.scale.x,player.z/g.root.scale.x);
      if(Math.abs(py-landings[openFloor].level)<.6&&(besideDoor||inCabin))dwell=3.5;
      else dwell-=dt;
      if(dwell<=0)openFloor=null;
    }
    if(openFloor===null&&destination===null&&calls.size){
      const next=calls.values().next().value!;
      if(height===stops[next].level)arrive(next);
      else destination=next;
    }
    let shut=true;
    for(const [i,landing] of landings.entries()){
      landing.opening=THREE.MathUtils.clamp(landing.opening+(openFloor===i?1:-1)*dt*2.8,0,1);
      const width=halfDoor*(1-landing.opening);
      landing.leaves.forEach((leaf,j)=>{leaf.visible=width>.001;leaf.scale.x=width;leaf.position.x=x+(j?1:-1)*(halfDoor-width/2)});
      landing.collider.disabled=landing.opening>.94;
      shut&&=landing.opening===0;
    }
    const opening=(openFloor===null?landings[lastFloor].opening:landings[openFloor].opening);
    cabinDoors.forEach((leaf,j)=>{
      // The sill has a narrow side pocket. Hide the retracted portion behind the jamb.
      const width=halfDoor*(1-opening);
      leaf.visible=width>.001;
      leaf.scale.x=width;
      leaf.position.x=x+(j?1:-1)*(halfDoor-width/2);
    });
    if(destination!==null&&shut){
      const target=stops[destination].level;
      height+=Math.sign(target-height)*Math.min(Math.abs(target-height),dt*4/rideSeconds);
      if(height===target)arrive(destination);
      else updateCar();
    }
    updateCameraShell();
  }
  // Inactive display materials can be absent from the scene when the preview is disposed.
  function dispose(){
    for(const m of displayMaterials.values()){
      (m as THREE.MeshBasicMaterial).map?.dispose();m.dispose();
    }
  }
  return {spec,tick,dispose};
}

export function addLift(g:PlazaGeometry,id:string,label:string,x:number,z:number,dir:number,initial:0|1=0){
  return addPassengerLift(g,{id,label,x,z,dir:dir>0?1:-1,initial,stops:[{level:B1,label:'B1'},{level:0,label:'1F'}]});
}
export type PlazaLift=ReturnType<typeof addPassengerLift>['spec'];
