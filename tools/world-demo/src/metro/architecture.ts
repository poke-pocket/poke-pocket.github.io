import {mountRaisedLetters} from '../../../../src/world3d/signage/raisedLetters';
import * as THREE from 'three';
import { createVoxelTreeGeometry } from '../../../../src/world3d/voxelTree3D';
import { group, palette as c, StationShell } from './shell';
import plan from './layout.json';
import {boardingTrain,platformScreen} from './boarding';
import {registerDemoSeat} from '../demoSeats';

function bench(g:StationShell,p:THREE.Group,id:string,label:string,x:number,y:number,z:number,front:number) {
  const {width:w,depth,seatHeight,armOffset}=plan.benches;
  for(const dx of [-1.9,1.9]) g.solid(p,x+dx,y,z,.36,.72,1.20,c.ink);
  for(const dz of [-.42,0,.42]) g.solid(p,x,y+seatHeight-.15,z+dz,w,.15,.30,0xba9160);
  for(const dy of [.99,1.40]) g.solid(p,x,y+dy,z-front*.59,w,.29,.15,0xc6a472);
  for(const dx of [-armOffset,0,armOffset]) g.solid(p,x+dx,y+.83,z,.095,.35,1.05,c.steel);
  for(const [index,dx] of [-armOffset/2,armOffset/2].entries()){
    const seatX=x+dx;
    // The preview's smallest scale gives the avatar a 2.2-unit radius in station coordinates.
    const clearance=2.3;
    const approachX=THREE.MathUtils.clamp(seatX,plan.bounds.minX+.2+clearance,plan.bounds.maxX-.2-clearance);
    registerDemoSeat(g.root,{id:`metro-${id}-${index+1}`,label:`${label} · ${index+1} 号座`,
      x:seatX,y:y+seatHeight,z,facing:front>0?0:Math.PI,approachX,approachZ:z+front*(depth/2+clearance)});
  }
}

export function streetDetails(g:StationShell) {
  const p=g.street;
  // Extend the street past the station box so a camera at the outside lift still sees pavement.
  const edge=128,{bounds}=plan;
  g.floor(p,'站前步道延伸',{...bounds,minX:-edge,maxX:edge},0,0xc2cabb,[bounds]);
  for(const dir of [-1,1]){
    const z=dir*20;
    g.surface(p,'街区绿地',{minX:-edge,maxX:edge,minZ:dir<0?-edge:bounds.maxZ,
      maxZ:dir<0?bounds.minZ:edge},0,0x9aaf86);
    g.box(p,0,.003,z,2*edge,.025,4,0x687b7c);
    for(let x=-edge+2;x<edge;x+=7)g.box(p,x,.04,z,3.3,.015,.12,0xe5dcc0);
    g.box(p,0,.02,z-dir*2,2*edge,.12,.28,c.stone);
  }
  const treeGeo=createVoxelTreeGeometry({seed:3103,leafShape:'upright',leafColor:'#719b79'});
  const leafMat=new THREE.MeshLambertMaterial({vertexColors:true});
  for(const z of [-7,7]) {
    g.solid(p,6.5,.02,z,11,.55,2.90,c.cream);
    g.box(p,6.5,.57,z,10.58,.1,2.50,0x606e54);
    for(const x of [3,10]) {
      const tree=new THREE.Mesh(treeGeo,leafMat);
      tree.name='站前行道树';tree.scale.setScalar(5.4);tree.position.set(x,.65,z);
      tree.castShadow=true;tree.receiveShadow=true;p.add(tree);
    }
    bench(g,p,z<0?'street-north':'street-south',z<0?'街面北侧长椅':'街面南侧长椅',
      plan.benches.streetX,0,Math.sign(z)*plan.benches.streetZ,-Math.sign(z));
  }
  for(const z of [-14,14]) {
    for(const x of [-2,24]) {
      g.solid(p,x,0,z,.46,.25,.46,c.ink);
      g.box(p,x,.25,z,.17,4.25,.17,c.ink);
      g.box(p,x,4.40,z,.68,.67,.68,c.white,'light');
      g.box(p,x,5.07,z,.83,.16,.83,c.teal);
    }
  }
  const canopies=plan.entrances.map(e=>{
    const {startX,endX,width}=plan.streetStair,mid=(startX+endX)/2;
    const roof=group(p,e.id+'口 · 铜绿雨棚');
    function canopyName(text:string,x:number,y:number,z:number,w:number,h:number,angle:number){
      const {material}=mountRaisedLetters(roof,text,x,y,z,w,h,angle,0xd6f1ed);
      // Backlit opal letters remain legible on the outward face after sunset.
      material.emissive.setHex(0xb8e0d8);
      material.emissiveIntensity=.40;
    }
    for(const side of [-1,1]) {
      const z=e.z+side*(width/2+.16);
      for(const x of [startX+.30,mid,endX-.3])
        g.solid(p,x,0,z,.28,4.18,.28,c.teal);
      g.box(roof,mid,3.72,z,endX-startX+1.3,.60,.41,c.ink);
      canopyName(e.id+'  汐桥站  /  XIQIAO',mid,4.02,z+side*.205,11.2,.46,side>0?0:Math.PI);
    }
    const lamp=new THREE.PointLight(0xffe1a0,0,20);
    lamp.userData.nightIntensity=46;
    lamp.position.set(startX-.72,3.54,e.z);p.add(lamp);
    g.box(roof,startX+.48,3.67,e.z,.23,.10,5.1,c.white,'light');
    // Folded metal bays step towards the translucent roof lantern.
    for(let iz=-3;iz<=3;iz++) {
      const h=4.36+(3-Math.abs(iz))*.19,z=e.z+iz*1.02;
      g.box(roof,mid,h,z,17.9,.18,1.04,Math.abs(iz)<2?c.mint:c.teal,Math.abs(iz)<2?'glass':'paint');
      for(let i=0;i<7;i++) g.box(roof,startX-.65+i*2.86,h+.17,z,.13,.12,1.06,c.steel);
    }
    for(const x of [startX-.68,endX+.68]) {
      g.box(roof,x,3.66,e.z,.31,1.04,7.44,c.teal);
      const west=x<mid,angle=west?-Math.PI/2:Math.PI/2;
      canopyName(e.id+'  汐桥站',x+(west?-.155:.155),4.18,e.z,7.16,.72,angle);
    }
    const z=e.z-Math.sign(e.z)*4.8;
    g.solid(p,startX,0,z,1.08,3.9,1.15,c.ink);
    g.box(p,startX,3.91,z,1.36,1.62,1.45,c.teal);
    for(const side of [-1,1])g.sign(p,e.id,startX+side*.69,4.73,z,1.41,1.40,side*Math.PI/2,'#226e69');
    const streetSide=Math.sign(e.z),angle=streetSide<0?Math.PI:0;
    g.sign(p,'03',startX,4.73,z+streetSide*.735,1.32,1.38,angle);
    g.sign(p,(streetSide<0?'↑':'↖')+' ♿',startX,3.16,z+streetSide*.58,1.01,.52,angle);
    return {roof,z:e.z};
  });
  return canopies;
}

// The board crosses the east-west walking route. Each arriving passenger reads the face ahead.
function crossAisleSign(g:StationShell,parent:THREE.Group,x:number,y:number,z:number,width:number,
  westFace:string,eastFace:string) {
  const board=group(parent,'通行导向 · '+westFace);
  const bottom=y+4.40,height=.79,top=bottom+height;
  g.box(board,x,bottom,z,.20,height,width,c.ink);
  g.sign(board,westFace,x-.106,bottom+height/2,z,width-.16,height-.09,-Math.PI/2);
  g.sign(board,eastFace,x+.106,bottom+height/2,z,width-.16,height-.09,Math.PI/2);
  for(const side of [-1,1])
    g.box(board,x,top,z+side*(width/2-.31),.075,y+5.76-top,.075,c.steel);
  g.cutaway(board,x,bottom,z,.20,y+5.76-bottom,width);
}

export function hallDirections(g:StationShell) {
  const p=g.hall,y=plan.hallY;
  const fork=group(p,'付费厅双向导视');
  g.box(fork,2,y+3.72,0,.25,1.12,9.7,c.ink);
  g.sign(fork,'← 01 灯塔港   02 西堤 →',1.865,y+4.28,0,9.5,1.02,-Math.PI/2);
  g.sign(fork,'↑ 出站 · A / B',2.135,y+4.28,0,9.5,1.02,Math.PI/2);
  for(const z of [-4.1,4.1]) g.box(fork,2,y+4.84,z,.12,.99,.12,c.steel);
  g.cutaway(fork,2,y+3.72,0,.25,2.12,9.7);
  for(const sign of [-1,1]){
    const flat=group(p,'无台阶路线指引');
    g.box(flat,10.5,y+3.88,sign*10.1,.18,.78,4.7,c.ink);
    g.sign(flat,'↑ 站台客梯',10.4,y+4.27,sign*10.1,4.45,.67,-Math.PI/2);
    g.box(flat,10.5,y+4.66,sign*10.1,.09,1.10,.09,c.steel);
    g.cutaway(flat,10.5,y+3.88,sign*10.1,.18,1.90,4.7);
  }
  for(const {id,z,street} of plan.entrances) {
    const arrow=z<0?'售票 · 检票 →':'← 售票 · 检票';
    crossAisleSign(g,p,plan.streetStair.endX+1.85,y,z,5.54,arrow,'↑ '+id+' 出口 · '+street);
  }
  const [north,south]=[...plan.entrances].sort((a,b)=>a.z-b.z);
  crossAisleSign(g,p,plan.streetStair.endX-1.1,y,0,9.3,'↑ 检票进站',
    '← '+south.id+' '+south.street+'　↖ 街面客梯　'+north.id+' '+north.street+' →');
  crossAisleSign(g,p,-24.2,y,5.3,4.7,'↑ 售票 · 检票','↑ 街面客梯 ♿');
  for(const {id,z,end} of plan.directions) {
    const x=plan.platformStair.startX-.8;
    g.box(p,x,y+3.65,z,.31,1.1,6.50,c.ink);
    g.sign(p,'↑ '+id+' '+end+' · 下楼',x-.16,y+4.20,z,6.35,.95,-Math.PI/2);
    for(const dz of [-2.9,2.9]) g.box(p,x,y+4.75,z+dz,.09,1.0,.09,c.steel);
    // Floor inlays guide passengers from the gate to the two descending stairs.
    const branch=Math.sign(z)*3.6;
    g.box(p,.3,y+.006,(z+branch)/2,.32,.025,Math.abs(z-branch),c.brass);
    g.box(p,2.7,y+.006,z,4.8,.025,.32,c.brass);
    g.box(p,-1.42,y+.007,branch,3.76,.025,.32,c.brass);
  }
}

export function stationWalls(g:StationShell,p:THREE.Group,y:number) {
  const walls: {side:'front'|'back'|'left'|'right';object:THREE.Group}[]=[];
  for(const side of ['front','back','left','right'] as const) {
    const alongX=side==='front'||side==='back',dir=side==='front'||side==='right'?1:-1;
    const x=alongX?0:dir*32,z=alongX?dir*22:0;
    const w=alongX?64:.36,d=alongX?.36:44;
    const wall=group(p,'瓷砖围护 · '+side);
    g.solid(wall,x,y,z,w,5.78,d,c.cream,true,'tiles');
    g.box(wall,x,y+.04,z,w+.065,.65,d+.065,c.steel);
    g.box(wall,x,y+3.38,z,w+.07,.31,d+.07,c.teal);
    g.box(wall,x,y+3.82,z,w+.08,.09,d+.08,c.brass);
    if(alongX) {
      for(let X=-28;X<32;X+=12) {
        g.box(wall,X,y+4.48,z-dir*.29,5.7,.27,.36,c.ink);
        g.box(wall,X,y+4.51,z-dir*.481,5.35,.17,.06,c.white,'light');
      }
      if(y===plan.platformY) {
        const angle=dir<0?0:Math.PI,boardX=plan.wayfinding.platformMapX,boardZ=z-dir*.27;
        const destination=plan.directions.find(d=>Math.sign(d.z)===dir)!;
        g.box(wall,boardX,y+1.68,boardZ,14.0,2.18,.20,c.ink);
        g.sign(wall,'往'+destination.end+'  ·  下一站 '+destination.next+' →',boardX,y+3.45,boardZ-dir*.115,12.8,.65,angle);
        g.box(wall,boardX,y+2.68,boardZ-dir*.12,10.56,.10,.06,c.mint);
        const stops=['西堤','盐仓','汐桥','海关','灯塔港'];
        stops.forEach((stop,i)=>{
          const X=boardX+(i-2)*2.62;
          g.box(wall,X,y+2.58,boardZ-dir*.17,.29,.29,.08,i===2?c.brass:c.cream,'light');
          g.sign(wall,stop,X,y+2.20,boardZ-dir*.12,2.40,.57,angle);
        });
        for(const X of [-27.1,4.5,25]) {
          const angle=dir<0?0:Math.PI,signZ=z-dir*.18;
          mountRaisedLetters(wall,'汐桥站  /  XIQIAO',X,y+2.49,signZ,8.2,.94,angle,0x28534e);
          const sideX=dir>0?-1:1;
          for(let k=0;k<7;k++) {
            const h=[0,1,2,1,0,1,2][k];
            g.box(wall,X+sideX*(5.1+k*.42),y+1.67+h*.32,z-dir*.22,.43,.32,.12,k%3?c.teal:c.mint);
          }
        }
      } else {
        const angle=dir<0?0:Math.PI;
        mountRaisedLetters(wall,'潮汐线 03 · 汐桥',12,y+2.39,z-dir*.18,11,1.0,angle,0x28534e);
      }
    }
    walls.push({side,object:wall});
  }
  return walls;
}

export function platforms(g:StationShell) {
  const p=g.platform,y=plan.platformY;
  g.box(p,0,y-2.24,0,64,.56,2*plan.screenZ,0x647273);
  for(const d of plan.directions) {
    const dir=Math.sign(d.z),rz=plan.trackZ*dir,sz=plan.screenZ*dir;
    for(let i=-31;i<32;i+=1.4) g.box(p,i,y-1.70,rz,.34,.19,3.08,c.dark);
    for(const dz of [-1.0,1.0]) g.box(p,0,y-1.51,rz+dz,64,.18,.15,c.steel);
    platformScreen(g,dir);
    g.box(p,0,y+.009,sz+dir*1.04,63.65,.02,.45,c.brass);
    for(let x=-31;x<=31;x+=.52) {
      for(const offset of [-.11,.11]) g.box(p,x,y+.030,sz+dir*1.04+offset,.09,.024,.09,0xab8139);
    }
    plan.benches.platformX.forEach((x,i)=>bench(g,p,`platform-${d.id}-${i+1}`,`${d.id} 站台 ${i+1} 号长椅`,
      x,y,dir*plan.benches.platformZ,-dir));
    // Suspend direction boards over fixed bays; keep every boarding mouth visible.
    for(const x of plan.train.centresX) {
      const z=dir*9.13;
      const board=group(p,'站台方向吊牌');
      g.cutaway(board,x,y+4.45,z,6.8,1.33,.22);
      g.box(board,x,y+4.45,z,6.8,.82,.22,c.ink);
      for(const side of [-1,1]) g.sign(board,d.id+' '+d.end+(dir>0?' · 上客':' · 候车'),x,y+4.86,z+side*.12,6.56,.68,side>0?0:Math.PI);
      for(const dx of [-2.65,2.65])g.box(board,x+dx,y+5.27,z,.085,.51,.085,c.steel);
    }
    const end=plan.platformStair.endX,aisle=dir*plan.wayfinding.aisleZ;
    crossAisleSign(g,p,plan.wayfinding.platformGuideX,y,aisle,5.45,'↑ 出口 · 客梯','↑ '+d.id+' '+d.end);
    const stairTurn=dir<0?'← 楼梯':'楼梯 →';
    const returnTurn=dir<0?'楼梯 →':'← 楼梯';
    crossAisleSign(g,p,end+2.85,y,aisle,5.85,stairTurn+'　客梯 ↑','↑ 候车区　'+returnTurn);
    crossAisleSign(g,p,end+1.15,y,d.z,5.64,dir<0?d.id+' 候车区 →':'← '+d.id+' 上客区','↑ 站厅 · A / B 出口');
  }
  boardingTrain(g);
}

