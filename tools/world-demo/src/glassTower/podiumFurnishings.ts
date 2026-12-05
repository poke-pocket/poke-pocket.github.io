import type {PlazaGeometry} from '../plaza/geometry';
import type {VoxelProp} from '../plaza/voxelFixtures';
import type {TownInteractPoint} from '../../../../src/world3d/townTypes';
import {createNpcBillboard} from '../../../../src/world3d/townAssetLoader';
import {createInteriorRefrigerator} from '../../../../src/world3d/interiors/interiorFixtures3D';
import type {Group, Mesh} from 'three';

export const tenants = [
  {name:'纸上书局',west:true, north:6, south:26, stock:'books', letters:0xb9dce8},
  {name:'暖炉面包',west:true, north:26,south:48, stock:'loaves', letters:0xffdbaf},
  {name:'四季花房',west:true, north:48,south:72, stock:'flowers', letters:0xf4c7d6},
  {name:'山行装备',west:false,north:6, south:26, stock:'packs', letters:0xd3e3b8},
  {name:'汐岸食堂',west:false,north:26,south:48, stock:'dining', letters:0xffc5a7},
  {name:'生鲜集市',west:false,north:48,south:72, stock:'goods', letters:0xc2edc7},
] as const;
export type Tenant = typeof tenants[number];

function support(g:PlazaGeometry,x:number,z:number,w:number,h:number,d:number,angle=0) {
  g.block(x,0,z,w,h,d,angle);
  const top=g.slab('家具承载面',x,h,z,w,d,g.stone,g.plan,.025);
  top.rotation.y=angle;top.visible=false;
}

function place(g:PlazaGeometry,kind:VoxelProp,x:number,z:number,w:number,h:number,d:number,
  angle=0,variant=0,y=0){
  g.props.place(kind,x,y,z,w,h,d,angle,variant);
  if(y===0)support(g,x,z,w,h,d,angle);
}

function chair(g:PlazaGeometry,x:number,z:number,back:1|-1) {
  for(const dx of [-.21,.21])for(const dz of [-.21,.21])
    g.part('餐椅木作',x+dx,0,z+dz,.055,.44,.055,0x876446);
  g.part('餐椅木作',x,.42,z,.52,.10,.52,0xb18c62);
  for(const dx of [-.21,.21])g.part('餐椅木作',x+dx,.50,z+back*.22,.05,.36,.05,0x865f42);
  g.part('餐椅木作',x,.70,z+back*.22,.48,.14,.05,0xb99773);
  support(g,x,z,.53,.52,.53);
}

function table(g:PlazaGeometry,x:number,z:number,dining:boolean) {
  g.part('桌面',x,.74,z,1.6,.09,.86,0xc49c74);
  for(const dx of [-.65,.65])for(const dz of [-.32,.32])g.part('桌脚',x+dx,0,z+dz,.065,.74,.065,0x596b64);
  support(g,x,z,1.6,.83,.86);
  chair(g,x,z-.85,-1);chair(g,x,z+.85,1);
  if(dining)g.props.place('placeSetting',x,.835,z,1.40,.10,.65,0);
}

function island(g:PlazaGeometry,t:Tenant,x:number,z:number,angle:number,index:number){
  if(t.stock==='flowers'){
    g.part('花架',x,0,z,2.45,.34,1.08,0xb28863);
    g.part('花架',x,.34,z,2.51,.07,1.15,0xe4d2ab);
    g.block(x,0,z,2.51,.85,1.15);
    for(const dx of [-.73,0,.73])g.props.place('flowers',x+dx,.415,z,.68,.70,.70,angle);
  }else if(t.stock==='dining'){
    table(g,x,z,true);
  }else if(t.stock==='loaves'){
    place(g,t.stock,x,z,2.20,1.03,1.03,angle);
  }else if(t.stock==='books'){
    g.props.bookIsland(x,0,z,2.35,1.60,1,angle,index%4===3?index%4:undefined);
    support(g,x,z,2.35,1.6,1,angle);
  }else{
    const kind=t.stock==='goods'&&index%3===1?'produce':t.stock;
    place(g,kind,x,z,2.35,kind==='produce'?.88:1.60,1.00,angle,index%4);
  }
}

function furnishKitchen(g:PlazaGeometry,t:Tenant){
  const angle=t.west?-Math.PI/2:Math.PI/2,depth=.80;
  const workX=t.west?9-.08-depth/2:91+.08+depth/2;
  const start=t.south-9.2;
  const fridge=createInteriorRefrigerator(1.93);
  fridge.name=t.name+'原料冷藏柜';
  fridge.position.set(workX,0,start-.62);
  fridge.rotation.y=angle;fridge.scale.set(.94/1.25,1,depth/1.05);
  g.plan.add(fridge);support(g,workX,start-.62,.94,1.93,depth,angle);

  const sinkW=1.70,prepW=2.15,heatW=t.stock==='loaves'?1.45:1.8;
  const sinkZ=start+sinkW/2,prepZ=start+sinkW+prepW/2,heatZ=start+sinkW+prepW+heatW/2;
  // In the wash station the bowl rim is at voxel row 25 of 34 including the tap.
  g.props.place('washStation',workX,0,sinkZ,sinkW,.90*34/25,depth,angle);
  support(g,workX,sinkZ,sinkW,.90,depth,angle);
  place(g,'baseCabinet',workX,prepZ,prepW,.90,depth,angle);
  if(t.stock==='loaves'){
    g.props.place('pastryTray',workX,.90,prepZ-.60,.58,.10,.38,angle);
    place(g,'deckOven',workX,heatZ,heatW,1.78,depth,angle);
  }else{
    // The hotplate and its overhead hood have separate heights.
    const height=.90*38/13;
    g.props.place('range',workX,0,heatZ,heatW,height,depth,angle);
    support(g,workX,heatZ,heatW,.90,depth,angle);
    g.block(workX,29/38*height,heatZ,heatW,9/38*height,depth,angle);
  }
}

export function furnishTenant(g:PlazaGeometry,t:Tenant,root:Group,people:Mesh[],points:TownInteractPoint[]){
  const {west,north,south,stock,name} = t;
  const x=(westX:number)=>west?westX:100-westX;
  const centreZ=(north+south)/2;
  const counterX=x(22),counterZ=north+3.15;
  // The counter is perpendicular to its queue. Behind it the clerk can step to
  // either end and reach the rear workroom without crossing the customer line.
  for(const dx of [-1.04,0,1.04])place(g,'baseCabinet',counterX+dx,counterZ,1.03,.76,.81,Math.PI);
  g.props.place('terminal',counterX-.70,.76,counterZ-.12,.48,.35,.36,Math.PI);
  if(stock==='loaves'||stock==='dining')g.props.place('coffee',counterX+.58,.76,counterZ-.08,.65,.48,.49,Math.PI);
  else g.props.place('shoppingBag',counterX+.58,.76,counterZ,.48,.43,.29,0);
  const staffX=g.worldX(counterX),staffZ=g.worldZ(counterZ-.95),id='podium-clerk-'+stock;
  const sprite='/sprites/people/'+(stock==='dining'||stock==='loaves'?'chef':'clerk')+'.png';
  if(typeof document!=='undefined' && typeof Image!=='undefined'){
    const actor=createNpcBillboard(sprite,staffX,.025,staffZ,3.05);
    actor.name=name+'店员';root.add(actor);people.push(actor);
  }
  points.push({id,townName:'汐岸玻璃大楼',kind:'npc_chat',label:name+'店员',hint:'与店员交谈',
    x:staffX,y:0,z:staffZ,radius:5.1,markerY:2,
    npcProfile:{id,name:name+'店员',role:'店员',sprite,greeting:'欢迎光临'+name+'。',chatLines:[name+'的收银在这里。'],battleSpecies:'',canBattle:false}});

  // The central aisle runs from the glazed entry all the way to the workroom.
  const shelfX=stock==='dining'?[14,18.8,23.6,27.1]:[13.8,18.2,22.6,26.6];
  for(const [column,xx] of shelfX.entries())for(const [row,zz] of [centreZ-3.0,centreZ+3.5].entries()){
    island(g,t,x(xx),zz,0,column*2+row);
  }
  for(const xx of (stock==='flowers'?[11.1,13.8,16.5,19.2,21.9]:[11.1,13.4,15.7,18.0,20.3,22.6])){
    const wallZ=south-.63;
    if(stock==='dining')place(g,'baseCabinet',x(xx),wallZ,2.26,.92,.86,Math.PI);
    else if(stock==='flowers')island(g,t,x(xx),south-.86,0,1);
    else place(g,stock==='goods'?'cold':stock,x(xx),wallZ,2.26,1.90,.85,Math.PI,0);
  }
  // Short modules on the rear wall leave a clear doorway at its north end.
  for(let i=0;i<4;i++)place(g,'storage',x(4+.08+.36),north+5.2+i*2.50,2.1,1.78,.72,west?Math.PI/2:-Math.PI/2);
  if(stock==='dining'||stock==='loaves'){
    furnishKitchen(g,t);
  }else{
    for(let i=0;i<2;i++)place(g,'crate',x(7.8),south-2.0-i*1.3,.92,.77,.83);
  }
  if(stock==='books'||stock==='loaves')for(const xx of [15,19,25])table(g,x(xx),south-3.5,false);
}

export function atriumSeating(g:PlazaGeometry,x:number,z:number) {
  const length=3.7,wood=0xb28c68;
  g.part('花池座墙',x,0,z,length,.44,1.7,0xb6b29b);
  g.part('花池覆土',x,.44,z,length-.17,.06,1.54,0x786749);
  for(const [i,dx] of [-1.14,-.53,.18,.92,1.32].entries())
    g.props.place('sedge',x+dx,.49,z+(i%2-.5)*.58,.66,.47+(i%3)*.14,.67,i*1.13);
  g.block(x,0,z,length,.75,1.7);
  for(const side of [-1,1]){
    const bz=z+side*1.26;
    for(const dx of [-1.25,1.25])g.part('庭院座凳',x+dx,0,bz,.13,.41,.38,0x5a6d60);
    for(const dz of [-.18,0,.18])g.part('庭院座凳',x,.42,bz+dz,length-.16,.07,.16,wood);
    support(g,x,bz,length-.16,.51,.55);
  }
}
