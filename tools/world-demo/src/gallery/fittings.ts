import * as THREE from 'three';
import {oakVeneer, worktopStone} from './surfaceTextures';
import {buildCachedVoxelMesh} from '../../../../src/world3d/voxelProps3D';
import { mergeStaticMeshesInGroup3D } from '../../../../src/world3d/mergeStaticMeshes3D';
// Cabinet joints and sliding tracks share measured edges. Instance the same
// cube at their exact dimensions, including narrower moving leaves.
const cube=new THREE.BoxGeometry(1,1,1);
function boxPart(group:THREE.Object3D,w:number,h:number,d:number,mat:THREE.Material,x:number,base:number,z:number){
  const mesh=new THREE.Mesh(cube,mat);
  mesh.scale.set(w,h,d);mesh.position.set(x,base+h/2,z);
  mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);return mesh;
}

const material = (color: number) => new THREE.MeshLambertMaterial({ color });
const timber = material(0xa18465), pale = material(0xd9c5a5), edge = material(0x6b6152);
const stone = material(0xe0ddd1), steel = material(0x9ba9a3), enamel = material(0xe7eadf);
const black = material(0x394442), linen = material(0xc7cfb9), terracotta = material(0xb9856d);

timber.map=pale.map=oakVeneer;
stone.map=worktopStone;

const washerLidGlass=new THREE.MeshPhongMaterial({color:0x688c90,transparent:true,opacity:.50,depthWrite:false,shininess:48});
const woods=new Map<number,THREE.MeshLambertMaterial>();
const enamels=new Map<number,THREE.MeshLambertMaterial>();
export function cabinetFinish(color:number,veneer=true){
  const finishes=veneer?woods:enamels;
  let mat=finishes.get(color);
  if(!mat){mat=material(color);if(veneer)mat.map=oakVeneer;finishes.set(color,mat)}
  return mat;
}

// Rails and stiles cover a recessed centre, all inside the original door thickness.
function panel(parent:THREE.Group,x:number,base:number,z:number,w:number,h:number,d:number,mat:THREE.Material){
  const rail=Math.min(.085,w*.11,h*.14);
  boxPart(parent,w,h,d-.022,mat,x,base,z-.011);
  for(const sign of [-1,1]){
    boxPart(parent,rail,h,.022,mat,x+sign*(w-rail)/2,base,z+d/2-.011);
    boxPart(parent,w-2*rail,rail,.022,mat,x,base+(sign<0?0:h-rail),z+d/2-.011);
  }
}

function cooktop(){
  return buildCachedVoxelMesh('gallery_two_burner_hob',60,5,36,.032,v=>{
    v.fillBox(0,0,1,59,0,34,0x384440);v.fillBox(1,0,0,58,0,35,0x384440);
    for(const [cx,cz,radius] of [[16,17,10],[43,15,8]]){
      for(let x=cx-radius;x<=cx+radius;x++)for(let z=cz-radius;z<=cz+radius;z++){
        const r=Math.hypot(x-cx,z-cz);
        if(r<=radius)v.set(x,1,z,0x586465);
        if(r<radius-2 && r>radius-4)v.set(x,2,z,0xa5ada6);
        if(r<=radius-5)v.set(x,2,z,0x333b3b);
      }
      for(const side of [-1,1]){
        const start=side*(radius-3),end=side*(radius+1);
        v.fillBox(cx+start,2,cz-1,cx+end,3,cz,0x303536);
        v.fillBox(cx,2,cz+start,cx+1,3,cz+end,0x303536);
      }
    }
    for(const x of [37,48]){
      v.fillBox(x,1,29,x+3,3,32,0x88958f);v.set(x+1,3,29,0xe6e2cf);
    }
  });
}

export interface MovingPart { label: string; object: THREE.Object3D; handle: THREE.Object3D; move: (t:number)=>void }

/** Local front is +Z. The shelves remain visible behind the moving panel. */
export function cabinet(width: number, height: number, depth: number, shoes: boolean, doorFinish=pale) {
  const group = new THREE.Group(), parts: MovingPart[] = [];
  const box = (w:number,h:number,d:number,x:number,y:number,z:number,mat=timber) =>
    boxPart(group,w,h,d,mat,x,y,z);
  box(width,height,.09,0,0,-depth/2+.045);
  for(const x of [-1,1]) box(.09,height,depth,x*(width/2-.045),0,0);
  const divide = shoes ? height*.42 : height*.66;
  for(const y of [0,.58,divide,height-.1]) box(width,.1,depth,0,y,0);
  if(shoes){
    // Two inclined racks fit adult shoes toe-down behind the shallow sliding fronts.
    for(const base of [.12,.70]){
      for(const x of [-width*.36,-width*.29,-width*.10,-width*.03,width*.18,width*.25]){
        const shoe=new THREE.Group();shoe.position.set(x,base+.18,-.07);shoe.rotation.x=Math.PI/4;
        boxPart(shoe,.19,.09,.49,terracotta,0,0,0);
        boxPart(shoe,.17,.07,.23,edge,0,.09,-.11);
        group.add(shoe);
      }
    }
  }else{
    for(const x of [-width*.24,width*.24])for(const y of [.1,.24,.38])
      box(width*.39,.13,depth*.59,x,y,-.04,linen);
  }
  for(const y of [divide+.1,divide+.26]) box(width*.36,.16,depth*.55,-width*.24,y,-.03,linen);
  // Keep the two original left-door IDs first. Each rail can pass its
  // neighbour with a recessed pull, including with both leaves stacked.
  for(const side of [-1,1]) {
    for(const [base,top,label] of [[.08,divide,'下柜'],[divide+.1,height-.1,'上柜']] as const){
      const w=(width-.18)/2, h=top-base-.03, closed=side*w/2;
      const leaf=new THREE.Group();leaf.position.set(closed,base,depth/2-(side<0?.04:.15));group.add(leaf);
      panel(leaf,0,0,0,w,h,.08,doorFinish);
      const handle=boxPart(leaf,.115,Math.min(.36,h*.45),.012,edge,side*w*.33,h*.42,.024);
      boxPart(leaf,.025,Math.min(.33,h*.42),.01,steel,side*w*.33-.04,h*.42+.012,.033);
      mergeStaticMeshesInGroup3D(leaf,new Set([handle]),true);
      parts.push({label:label+(side<0?'左门':'右门'),object:leaf,handle,move:t=>{leaf.position.x=closed-side*w*t}});
    }
  }
  mergeStaticMeshesInGroup3D(group,new Set(parts.map(p=>p.object)),true);
  return {group,parts};
}

export type Appliance = 'range'|'prep'|'sink'|'fridge'|'pantry';
export function kitchenModule(kind: Appliance, width:number, depth:number, doorFinish=pale, fridgeFinish=enamel) {
  const group=new THREE.Group(),parts:MovingPart[]=[];
  const box=(w:number,h:number,d:number,x:number,y:number,z:number,m:THREE.Material) =>
    boxPart(group,w,h,d,m,x,y,z);
  const h=1.38,front=depth/2;
  if(kind==='fridge'){
    // A hollow liner and two independent hinged doors with shelves inside.
    const tall=3;
    box(width,tall,.1,0,0,-front+.05,fridgeFinish);
    for(const x of [-1,1]) box(.09,tall,depth,x*(width/2-.045),0,0,fridgeFinish);
    for(const y of [0,.69,1.35,2.04,tall-.1]) box(width,.1,depth,0,y,0,fridgeFinish);
    for(const [base,top,label] of [[.08,1.32,'冷冻室门'],[1.39,2.99,'冷藏室门']] as const){
      const hinge=new THREE.Group();hinge.position.set(-width/2+.05,base,front-.075);group.add(hinge);
      boxPart(hinge,width-.06,top-base,.13,fridgeFinish,width/2-.02,0,0);
      const pullY=(top-base)*.46,pullX=width-.24;
      for(const offset of [0,.32])boxPart(hinge,.08,.055,.075,steel,pullX,pullY+offset,.085);
      const handle=boxPart(hinge,.08,.375,.04,steel,pullX,pullY,.135);
      // Shallow inside bins turn with the door, clear of the fixed shelves.
      const binY=base>1?.85:.15;
      boxPart(hinge,width-.28,.05,.18,enamel,width/2-.02,binY,-.15);
      boxPart(hinge,width-.28,.10,.035,enamel,width/2-.02,binY+.04,-.225);
      mergeStaticMeshesInGroup3D(hinge,new Set([handle]),true);
      parts.push({label,object:hinge,handle,move:t=>{hinge.rotation.y=-1.45*t}});
    }
  } else {
    group.userData.furnitureBodyHeight=h;
    box(width,.15,depth-.12,0,0,-.04,edge);
    box(width,h-.27,.08,0,.15,-front+.04,timber);
    for(const side of [-1,1])box(.07,h-.27,depth,side*(width/2-.035),.15,0,timber);
    box(width-.14,.07,depth-.12,0,.15,0,timber);
    if(kind!=='prep'){
      const count=kind==='pantry'?1:2, leafW=(width-.16)/count;
      const stop=kind==='sink'?h-.25:h-.12;
      for(let i=0;i<count;i++){
        const side=count===1||i===1?1:-1;
        const pivot=new THREE.Group();pivot.position.set(side*(width/2-.08),.20,front-.036);group.add(pivot);
        panel(pivot,-side*leafW/2,0,0,leafW-.02,stop-.20,.07,doorFinish);
        const handle=boxPart(pivot,.055,.23,.075,edge,-side*(leafW-.14),stop-.58,.045);
        mergeStaticMeshesInGroup3D(pivot,new Set([handle]),true);
        parts.push({label:count===1?'窄柜门':side<0?'左柜门':'右柜门',object:pivot,handle,move:t=>{pivot.rotation.y=side*1.4*t}});
      }
      if(kind==='sink'){
        box(width*.68,.2,depth*.59,0,h-.39,0,steel);
        box(.12,.48,.12,0,h-.84,0,steel);
        box(.12,.12,front-.05,0,h-.84,-front/2+.035,steel);
      }else{
        box(width-.14,.065,depth-.22,0,.68,-.04,timber);
      }
    }
    if(kind==='sink'){
      const iw=width*.68,id=depth*.59,rim=(depth-id)/2;
      for(const side of [-1,1]){
        box(width,.12,rim,0,h-.12,side*(depth-rim)/2,stone);
        box((width-iw)/2,.12,id,side*(width+iw)/4,h-.12,0,stone);
      }
      box(iw,.045,id,0,h-.22,0,steel);
      for(const side of [-1,1]){
        box(iw,.12,.04,0,h-.18,side*(id/2-.02),steel);
        box(.04,.12,id,side*(iw/2-.02),h-.18,0,steel);
      }
      box(.25,.018,.23,0,h-.173,0,steel);
      for(const z of [-.063,0,.063])box(.15,.012,.021,0,h-.155,z,black);
      box(.10,.66,.10,0,h,-front+.15,steel);
      box(.12,.09,.43,0,h+.57,-front+.33,steel);
      box(.12,.12,.12,0,h+.49,-front+.49,steel);
      box(.14,.04,.14,0,h+.475,-front+.49,black);
      box(.24,.06,.09,.105,h+.24,-front+.15,steel);
    }else{
      box(width,.12,depth,0,h-.12,0,stone);
      if(kind==='range'){
        const hob=cooktop();hob.scale.set((width-.16)/(60*.032),1,(depth-.19)/(36*.032));
        hob.position.y=h;group.add(hob);
        const hood=new THREE.Group();
        hood.name='Range_hood';hood.userData.noGround=true;hood.userData.skipStaticMerge=true;
        group.add(hood);
        boxPart(hood,width-.12,.17,depth-.16,steel,0,3.28,-.055);
        boxPart(hood,width*.77,.28,depth*.53,enamel,0,3.45,-depth*.21);
        boxPart(hood,width*.42,.75,depth*.38,enamel,0,3.73,-depth*.29);
        mergeStaticMeshesInGroup3D(hood,undefined,true);
      }
      if(kind==='prep') {
        for(const [i,label] of ['锅具抽屉','餐具抽屉'].entries()){
          const drawer=new THREE.Group();drawer.position.set(0,.17+i*.57,0);group.add(drawer);
          boxPart(drawer,width-.07,.54,.08,doorFinish,0,0,front-.07);
          boxPart(drawer,width-.18,.08,.65,timber,0,.035,front-.44);
          for(const side of [-1,1])boxPart(drawer,.045,.065,.065,steel,side*width*.16,.37,front-.008);
          const handle=boxPart(drawer,width*.36,.065,.042,edge,0,.37,front+.044);
          mergeStaticMeshesInGroup3D(drawer,new Set([handle]),true);
          parts.push({label,object:drawer,handle,move:t=>{drawer.position.z=.6*t}});
        }
      }
    }
  }
  mergeStaticMeshesInGroup3D(group,new Set(parts.map(part=>part.object)),true);
  return {group,parts};
}

/** Compact balcony washer with a top lid, so loading leaves the floor aisle free. */
export function compactWasher(width:number,depth:number) {
  const group=new THREE.Group(),h=1.55;
  const box=(w:number,height:number,d:number,x:number,y:number,z:number,mat=enamel)=>
    boxPart(group,w,height,d,mat,x,y,z);
  box(width,.09,depth,0,0,0,steel);
  box(width,.58,depth-.04,0,.09,0);
  for(const side of [-1,1]){
    box(.10,h-.64,depth-.04,side*(width/2-.05),.64,0);
    box(width-.2,h-.64,.09,0,.64,side*(depth/2-.065));
  }
  const rear=-depth/2+.24,front=depth/2-.015,span=front-rear;
  box(width,.09,.22,0,h-.06,-depth/2+.13,steel);
  box(.42,.025,.11,width*.20,h+.03,-depth/2+.13,black);
  box(.15,.008,.068,width*.20-.084,h+.055,-depth/2+.13,cabinetFinish(0x82a89c,false));
  for(const x of [-.08,.05])box(.09,.026,.075,width*.20+x+.11,h+.046,-depth/2+.13,enamel);
  const fasciaZ=depth/2-.02;
  box(width*.88,.024,.018,0,.34,fasciaZ,steel);
  for(let i=0;i<5;i++)box(.055,.075,.015,width*.21+i*.067,.19,fasciaZ,edge);
  const drum=new THREE.Mesh(new THREE.CylinderGeometry(width*.35,width*.32,.58,12,1,true),
    new THREE.MeshLambertMaterial({color:0x7a8988,side:THREE.DoubleSide,flatShading:true}));
  drum.position.set(0,.97,.02);group.add(drum);
  const pivot=new THREE.Group();pivot.userData.walkableMovingPart=true;pivot.position.set(0,h,rear);group.add(pivot);
  // The smoked inset is a real opening in the lid, so the drum is visible below it.
  const lidW=width-.14,rail=.105;
  for(const sign of [-1,1]){
    boxPart(pivot,rail,.075,span,enamel,sign*(lidW-rail)/2,0,span/2);
    boxPart(pivot,lidW-2*rail,.075,rail,enamel,0,0,sign<0?rail/2:span-rail/2);
  }
  boxPart(pivot,lidW-2*rail,.035,span-2*rail,washerLidGlass,0,.012,span/2);
  const handle=boxPart(pivot,.4,.035,.08,edge,0,.075,span-.015);
  mergeStaticMeshesInGroup3D(pivot,new Set([handle]),true);
  return {group,parts:[{label:'洗衣机上盖',object:pivot,handle,move:(t:number)=>{pivot.rotation.x=-1.48*t}}]};
}

/** Glazing needs its own transparent material, while the lattice stays opaque. */
export function slidingPanel(width:number,height:number,kind:'shoji'|'wood'|'glass', frame:THREE.Material,glass:THREE.Material) {
  const group=new THREE.Group(), face=kind==='glass'?glass:kind==='shoji'?enamel:pale;
  const infill=new THREE.Mesh(new THREE.BoxGeometry(width-.10,height-.12,.055),face);
  infill.name='Gallery_door_panel';infill.position.y=height/2;group.add(infill);
  const bar=(w:number,h:number,x:number,y:number)=>boxPart(group,w,h,.105,frame,x,y,0);
  for(const s of [-1,1]) bar(.095,height,s*(width/2-.0475),0);
  for(const y of [0,height-.095])bar(width,.095,0,y);
  if(kind==='shoji'){
    bar(.072,height,0,0);
    for(let i=1;i<=4;i++)bar(width,.065,0,i*height/5);
  }
  const handle=boxPart(group,.10,.4,.18,edge,-width/2+.14,1.36,0);
  handle.name='Gallery_panel_pull';
  mergeStaticMeshesInGroup3D(group,new Set([handle,infill]),true);
  return {group,handle};
}

