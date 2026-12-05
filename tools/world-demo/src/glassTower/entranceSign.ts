import * as THREE from 'three';
import {bronzeFinish,castPixelLetters} from '../../../../src/world3d/signage/raisedLetters';
import type {PlazaGeometry} from '../plaza/geometry';
import bronzeGlyphs from './bronzeGlyphs.txt?raw';
import {entranceSignStyles,type EntranceSignStyle} from './plan';
const name='现代玻璃大楼';
type PrintedSign=Exclude<EntranceSignStyle,'brass'>;

function artwork(style:PrintedSign,side=false){
  if(typeof document==='undefined')return;
  const canvas=document.createElement('canvas'),vertical=style==='pier';
  canvas.width=vertical?112:720;canvas.height=vertical?512:100;
  const ctx=canvas.getContext('2d');if(!ctx)return;
  const texture=new THREE.CanvasTexture(canvas);
  texture.colorSpace=THREE.SRGBColorSpace;texture.magFilter=THREE.NearestFilter;
  texture.anisotropy=4;texture.userData.previewOwned=true;
  let alive=true;texture.addEventListener('dispose',()=>{alive=false});
  function render(c:CanvasRenderingContext2D){
    c.clearRect(0,0,canvas.width,canvas.height);
    const gold='#edd5a0',ink='#1c3538',ivory='#f3eddd';
    function emblem(x:number,y:number,scale:number,color:string){
      c.save();c.translate(x,y);c.scale(scale,scale);c.fillStyle=color;
      for(const [a,b,w,h] of [[0,9,4,16],[6,3,4,22],[12,0,4,25],[18,6,4,19]])c.fillRect(a,b,w,h);
      c.restore();
    }
    function line(text:string,left:number,y:number,size:number,tracking:number,color:string){
      c.fillStyle=color;c.font=size+'px "Fusion Pixel", sans-serif';c.textAlign='center';c.textBaseline='middle';
      [...text].forEach((ch,i)=>c.fillText(ch,left+i*tracking,y));
    }
    if(style==='opal'){
      c.fillStyle=ivory;c.fillRect(0,0,720,100);
      c.fillStyle='#d49c51';c.fillRect(0,0,88,100);emblem(23,24,1.95,ink);
      line(name,140,51,46,53,ink);c.fillStyle='#a6a69a';c.fillRect(457,20,2,60);
      line('大堂入口',499,37,24,38,ink);
      c.font='bold 17px monospace';c.fillStyle='#52625b';c.textAlign='left';c.fillText('LOBBY  /  1F',486,68);
    }else{
      c.fillStyle=ink;c.fillRect(0,0,112,512);
      if(side){
        c.fillStyle=gold;c.fillRect(17,22,3,465);c.fillRect(29,140,55,7);
        for(let i=0;i<4;i++){
          c.fillRect(28+i*6,139-i*6,7,7);c.fillRect(28+i*6,146+i*6,7,7);
        }
        line('入',56,220,38,0,ivory);line('口',56,271,38,0,ivory);
        texture.needsUpdate=true;return;
      }
      emblem(34,22,2,gold);line('1F',42,447,25,25,gold);
      c.fillStyle='#b99a66';c.fillRect(21,88,70,2);c.fillRect(21,413,70,2);
      [...name].forEach((ch,i)=>line(ch,56,123+i*49,40,0,ivory));
    }
    texture.needsUpdate=true;
  }
  render(ctx);if(document.fonts)void document.fonts.load('48px "Fusion Pixel"',name+'大堂入口').then(()=>{if(alive)render(ctx)},()=>{});
  return texture;
}

// Front silhouettes traced from the approved pixel artwork, rectified into six
// glyph cells. Empty pixels stay open right through the lettering.
function bronzeLetters(){
  const rows=bronzeGlyphs.trim().split(/\r?\n/).map(row=>row.split(' ').join('.'.repeat(10)));
  const mesh=castPixelLetters(rows,.0156,.017,bronzeFinish);
  mesh.name=name+' · 浮雕铜字';return mesh;
}

function addBronzeCanopy(g:PlazaGeometry,group:THREE.Group,transom:THREE.Mesh,front:number){
  const {x,y,z}=transom.position;
  const width=6.8,depth=1.64,base=3.03;
  g.mesh('大堂夹胶雨棚',x,base,front-depth/2,width,.05,depth,g.glass,group);
  for(const dx of [-3.08,3.08])
    g.part('雨棚承托',x+dx,base-.085,front-depth/2,.12,.085,depth,0x516565,0,false,group);
  const stone=[0xc2bdb4,0xbdbab6,0xc4c1bd,0xc7c3bc],courseHeight=base/stone.length;
  for(const [i,color] of stone.entries()){
    for(const dx of [-3.08,3.08]){
      g.part('花岗岩柱面',x+dx,i*courseHeight,front-.25,.64,courseHeight-.006,.48,color,0,false,group);
    }
  }
  const letters=bronzeLetters();
  letters.geometry.computeBoundingBox();
  const bounds=letters.geometry.boundingBox!;
  letters.scale.setScalar(Math.min(1,(transom.scale.x-.30)/(bounds.max.x-bounds.min.x)));
  letters.position.set(x,y,z+transom.scale.z/2);
  group.add(letters);
}

export function addEntranceSign(g:PlazaGeometry,parent:THREE.Group,transom:THREE.Mesh,initial:EntranceSignStyle,lamps:THREE.Vector3[]){
  const {x,z}=transom.position;
  const front=z+1.43,centre=x+3.08,all=new Map<EntranceSignStyle,THREE.Group>();
  for(const dx of [-3.08,3.08]){
    g.block(x+dx,0,front-.25,.64,3.05,.48,0,true);
  }
  const diffuser=new THREE.MeshBasicMaterial({color:0xffdda0,toneMapped:false});
  for(const dx of [-1.55,1.55]){
    const p=new THREE.Vector3(x+dx,3.03,front-.60);
    g.part('嵌灯边框',p.x,p.y-.032,p.z,.35,.032,.22,0x34383c,0,false,parent);
    g.mesh('雨棚嵌灯',p.x,p.y-.037,p.z,.29,.005,.16,diffuser,parent);
    lamps.push(new THREE.Vector3(p.x,p.y-.038,p.z));
  }
  function panel(group:THREE.Group,style:PrintedSign,px:number,y:number,pz:number,w:number,h:number,angle=0){
    const map=artwork(style,angle!==0);
    const material=new THREE.MeshBasicMaterial({map:map??null,color:map?0xffffff:0xc5b591,toneMapped:false});
    const face=new THREE.Mesh(new THREE.PlaneGeometry(w,h),material);
    face.name=name+' · '+entranceSignStyles[style];face.rotation.y=angle;face.position.set(px,y,pz);group.add(face);
  }
  for(const style of Object.keys(entranceSignStyles) as EntranceSignStyle[]){
    const group=new THREE.Group();group.name=entranceSignStyles[style];parent.add(group);all.set(style,group);
    if(style==='brass'){
      addBronzeCanopy(g,group,transom,front);
      continue;
    }
    for(const dx of [-3.08,3.08])g.part('雨棚支柱',x+dx,0,front-.25,.64,3.05,.48,0x534e42,0,false,group);
    g.part('入口铜色挑檐',x,3.03,front-.81,6.8,.22,1.62,0xb18c58,0,false,group);
    if(style==='pier'){
      g.part('青铜柱套',centre,.18,front-.235,.66,2.75,.50,0x5b503f,0,false,group);
      g.part('墨绿珐琅面',centre,.22,front+.02,.60,2.65,.036,0x223c3b,0,false,group);
      panel(group,style,centre,1.55,front+.041,.56,2.51);
      g.part('侧面珐琅面',centre-.342,.22,front-.235,.025,2.65,.47,0x223c3b,0,false,group);
      panel(group,style,centre-.357,1.55,front-.235,.45,2.51,-Math.PI/2);
    }else{
      const w=4.38,h=.58;
      g.part('标识盒体',x,3.03,front-.03,w,h,.18,0x46483e,0,false,group);
      panel(group,style,x,3.03+h/2,front+.067,w-.085,h-.06);
    }
  }
  const select=(style:EntranceSignStyle)=>{for(const [key,group] of all)group.visible=key===style};
  select(initial);return select;
}

