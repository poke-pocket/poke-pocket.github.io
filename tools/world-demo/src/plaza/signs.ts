import {mountRaisedLetters} from '../../../../src/world3d/signage/raisedLetters';
import * as THREE from 'three';
import type { PlazaGeometry } from './geometry';
import type { Footprint } from './footprints';

// Draw at the native 12-pixel em, then let the renderer magnify intact pixels.
const font='12px "Fusion Pixel"';
export const accessible=[
  '     ##     ','     ##     ','    #       ','    #       ','    #####   ',
  '  # #       ',' #  #####   ','#       #   ','#       ##  ','#     #  #  ',
  ' #   #   ###','  ###       ',
];
export const shopPictograms:Record<string,string[]>={
  '面包店':['  ####   ',' ##  ### ','## # # ##','#########','#########',' ####### '],
  '咖啡店':[' # #     ','  # #    ','######   ','###### ##','###### ##','######   ',' ####    ','######## '],
  '书店':['#### ####','#  # #  #','#  # #  #','#  # #  #','#########','    #    '],
  '生鲜超市':['#        ',' ####### ',' ####### ','  #####  ','  #      ','  #####  ','  #   #  '],
  '花店':['   ##    ',' ##  ##  ',' ##  ##  ','   ##    ','   #  ## ','   # ##  ','   ##    '],
  '家庭餐厅':['# # #  ##','# # #  ##','#####  ##','  #    ##','  #     #','  #     #','  #     #'],
  '熟食店':['  #  #  ','   #  # ',' #####  ','########',' ###### ','  ####  '],
  '户外用品店':['    #    ','   ###   ','  ## ##  ',' ##   ## ','##  #  ##','#########'],
};

function signTexture(width:number,height:number,glyphs:string,paint:(ctx:CanvasRenderingContext2D,w:number)=>void){
  if(typeof document==='undefined')return;
  const canvas=document.createElement('canvas');
  canvas.width=width;canvas.height=height;
  const ctx=canvas.getContext('2d');if(!ctx)return;
  const texture=new THREE.CanvasTexture(canvas);
  texture.colorSpace=THREE.SRGBColorSpace;texture.magFilter=THREE.NearestFilter;
  texture.minFilter=THREE.LinearMipmapLinearFilter;texture.userData.previewOwned=true;
  let alive=true;
  texture.addEventListener('dispose',()=>{alive=false});
  const redraw=()=>{
    if(!alive)return;
    paint(ctx,width);texture.needsUpdate=true;
  };
  redraw();
  if(document.fonts&&!document.fonts.check(font,glyphs))void document.fonts.load(font,glyphs).then(redraw,()=>{});
  return texture;
}

export function pixelSign(label:string,width:number,height:number,background:string){
  return signTexture(Math.max(20,Math.round(20*width/height)),20,label,(ctx,w)=>{
    const isAccessible=label.endsWith('♿'),text=label.replace(/\s*♿$/,'');
    const icon=isAccessible?accessible:shopPictograms[text];
    ctx.clearRect(0,0,w,20);ctx.fillStyle=background;ctx.fillRect(0,0,w,20);
    ctx.font=font;ctx.textAlign='left';ctx.textBaseline='alphabetic';
    const metrics=ctx.measureText(text),textWidth=Math.ceil(metrics.width);
    const iconWidth=icon?icon[0].length+4:0;
    const left=Math.max(2,Math.floor((w-textWidth-iconWidth)/2));
    const baseline=Math.round((20+metrics.actualBoundingBoxAscent-metrics.actualBoundingBoxDescent)/2);
    ctx.fillStyle='#fff2db';ctx.fillText(text,left+(isAccessible?0:iconWidth),baseline);
    if(icon){
      const iconX=isAccessible?left+textWidth+4:left,iconY=Math.floor((20-icon.length)/2);
      ctx.fillStyle=isAccessible?'#fff2db':'#edd39b';
      icon.forEach((row,y)=>[...row].forEach((bit,x)=>{if(bit==='#')ctx.fillRect(iconX+x,iconY+y,1,1)}));
    }
  });
}

const liftIcon=[
  '  #     #  ',' ###   ### ','# # # # # #','  #     #  ',
  '           ','###########','#         #','#  #   #  #',
  '# ### ### #','#  #   #  #','#  #   #  #','###########',
];
const wcIcon=[
  ' ##     ##  ',' ##     ##  ','            ','####   #### ','####   #### ',
  '#  #   #### ',' ##   ######',' ##   ######',' # #   #  # ',' # #   #  # ',
];
const gardenIcon=[
  '     ##    ','    ####   ','   ######  ','  ######## ',
  ' ##########','  ######## ','     ##    ','     ##    ','   ######  ',
];
function pictogram(ctx:CanvasRenderingContext2D,rows:string[],left:number,top:number){
  rows.forEach((row,y)=>[...row].forEach((c,x)=>{if(c==='#')ctx.fillRect(left+x,top+y,1,1)}));
}

function directionArrow(ctx:CanvasRenderingContext2D,x:number,y:number,turn:number){
  ctx.save();ctx.translate(x,y);ctx.rotate(turn*Math.PI/4);ctx.fillStyle='#e4bd78';
  ctx.fillRect(-1,-5,3,12);
  for(let j=0;j<6;j++){ctx.fillRect(-j,-6+j,2,2);ctx.fillRect(j,-6+j,2,2)}
  ctx.restore();
}

// Diagonal arrows point into the two doorways beyond the sign. On the way out,
// the other face sends visitors straight into the open courtyard.
function hallDirectory(zone:string,accessibleWC:boolean,returning:boolean){
  const ivory='#fff7e7',secondary='#b9d0c6',brass='#e4bd78';
  return signTexture(204,32,zone+'客梯卫生间中心庭院',(ctx,w)=>{
    ctx.fillStyle='#203c3b';ctx.fillRect(0,0,w,32);
    ctx.fillStyle=brass;ctx.fillRect(0,0,30,32);
    ctx.textAlign='center';ctx.font=font;ctx.fillStyle='#1d3332';
    ctx.fillText('B1',15,14);ctx.fillText(zone,15,28);
    ctx.textAlign='left';
    const caption=(title:string,english:string,x:number)=>{
      ctx.font=font;ctx.fillStyle=ivory;ctx.fillText(title,x,16);
      ctx.font='bold 7px monospace';ctx.fillStyle=secondary;ctx.fillText(english,x,26);
    };
    if(returning){
      ctx.fillStyle=ivory;pictogram(ctx,gardenIcon,64,10);
      caption('中心庭院','COURTYARD',84);directionArrow(ctx,190,16,0);
    }else{
      directionArrow(ctx,40,16,-1);ctx.fillStyle=ivory;pictogram(ctx,liftIcon,52,10);caption('客梯','LIFTS',68);
      ctx.fillStyle='#56706a';ctx.fillRect(105,5,1,22);
      ctx.fillStyle=ivory;pictogram(ctx,wcIcon,114,10);
      if(accessibleWC)pictogram(ctx,accessible,128,10);
      caption('卫生间','TOILETS',accessibleWC?145:132);directionArrow(ctx,194,16,1);
    }
  });
}

type PlanPoint = readonly [number,number];
type Destination = {label:string; at:PlanPoint; icon?:string[]};
type BoardFace = {name:string; texture:THREE.Texture|undefined; routes?:{label:string;turn:number}[]};

const destination=(label:string,x:number,z:number,icon?:string[]):Destination=>({label,at:[x,z],icon});

// A positive turn is clockwise on the printed face. The first waypoint can be
// a corridor corner; the arrow must never send someone through a wall.
function routeTurns(from:PlanPoint,angle:number,destinations:Destination[]){
  return destinations.map(({label,at})=>{
    const dx=at[0]-from[0],dz=at[1]-from[1];
    const right=dx*Math.cos(angle)-dz*Math.sin(angle);
    const forward=-dx*Math.sin(angle)-dz*Math.cos(angle);
    return {label,turn:Math.round(Math.atan2(right,forward)/(Math.PI/4))};
  });
}

function routeFace(zone:string,from:PlanPoint,angle:number,destinations:Destination[],name:string,floor='B1'):BoardFace{
  const routes=routeTurns(from,angle,destinations);
  const texture=signTexture(144,40,floor+zone+routes.map(r=>r.label).join(''),ctx=>{
    ctx.fillStyle='#203c3b';ctx.fillRect(0,0,144,40);
    ctx.fillStyle='#e4bd78';ctx.fillRect(0,0,30,40);
    ctx.textAlign='center';ctx.font=font;ctx.fillStyle='#1d3332';
    ctx.fillText(floor,15,17);ctx.fillText(zone,15,32);ctx.textAlign='left';
    if(routes.length===2){ctx.fillStyle='#526c65';ctx.fillRect(36,20,103,1)}
    routes.forEach(({label,turn},i)=>{
      const y=routes.length===1?20:10+20*i;
      ctx.fillStyle='#fff7e7';const icon=destinations[i].icon;
      if(icon)pictogram(ctx,icon,35,y-Math.floor(icon.length/2));
      ctx.font=font;ctx.fillText(label,icon?52:36,y+5,icon?72:88);
      directionArrow(ctx,133,y,turn);
    });
  });
  return {name,texture,routes};
}

function mountBoard(g:PlazaGeometry,[x,z]:PlanPoint,y:number,w:number,h:number,angle:number,
                    faces:[BoardFace,BoardFace],mount:'ceiling'|'floor'='ceiling',parent=g.plan,ceiling=-.19){
  const thickness=.115,top=y+h/2+.018,bottom=y-h/2-.018;
  const group=new THREE.Group();group.position.set(x,y,z);group.rotation.y=angle;
  parent.add(group);
  const bodyBottom=mount==='floor'?-4+.06:bottom;
  g.part('导视铝框',x,bodyBottom,z,w+.05,top-bodyBottom,thickness,0x394b47,angle,false,parent);
  if(mount==='ceiling'){
    for(const side of [-1,1]){
      const u=side*w*.32,X=x+Math.cos(angle)*u,Z=z-Math.sin(angle)*u;
      g.part('吊牌顶座',X,ceiling-.042,Z,.16,.042,.13,0x65716b,angle,false,parent);
      g.part('导视吊杆',X,top,Z,.032,ceiling-.042-top,.032,0x52615c,0,false,parent);
      g.part('吊牌接头',X,top-.003,Z,.075,.05,.065,0x748078,angle,false,parent);
    }
  }else{
    g.part('导览牌踢脚',x,-4,z,w-.09,bodyBottom+4,.14,0x4f5a55,angle);
    g.block(x,-4,z,w+.05,top+4,.15,angle,true);
    for(const edge of [-1,1])g.part('导览牌金属收边',x+edge*(w/2+.015),bodyBottom,z,.022,top-bodyBottom,thickness,0xad9976);
  }
  faces.forEach(({name,texture,routes},i)=>{
    const material=new THREE.MeshBasicMaterial(texture?{map:texture,toneMapped:false}:{color:0x203c3b});
    const face=new THREE.Mesh(new THREE.PlaneGeometry(w,h),material);
    face.name=name;face.position.z=(i===0?1:-1)*(thickness/2+.001);
    face.rotation.y=i*Math.PI;
    if(routes)face.userData.routes=routes;
    group.add(face);
  });
}

function hangHallDirectory(g:PlazaGeometry,south:boolean){
  const zone=south?'南厅':'北厅',angle=south?Math.PI:0,w=3.68;
  // This board meets the courtyard approach at the roof edge. The transverse
  // boards below belong to the east/west walking lane further under the roof.
  mountBoard(g,[south?52.05:46.50,south?51.95:24.05],-.96,w,w*32/204,angle,[
    {name:zone+' · 客梯 / 卫生间'+(south?' ♿':''),texture:hallDirectory(zone,south,false)},
    {name:zone+' · 中心庭院',texture:hallDirectory(zone,south,true)},
  ]);
}

export function routeBoard(g:PlazaGeometry,zone:string,site:string,point:PlanPoint,angle:number,
                    front:Destination[],back:Destination[],storey?:{label:string;y:number;ceiling:number;parent:THREE.Group}){
  const w=2.5;
  mountBoard(g,point,storey?.y??-1.03,w,w*40/144,angle,[
    routeFace(zone,point,angle,front,site+' · 正面',storey?.label),
    routeFace(zone,point,angle+Math.PI,back,site+' · 背面',storey?.label),
  ],'ceiling',storey?.parent,storey?.ceiling);
}

function arcadeDirections(g:PlazaGeometry){
  // Along each hall, give the immediate turn first and only list onward
  // destinations that are still ahead of the reader.
  const northLift=destination('客梯厅',44.14,20,liftIcon),northWC=destination('卫生间',47.70,20,wcIcon);
  const southLift=destination('客梯厅',53.85,56,liftIcon),southWC=destination('卫生间',50.61,56,wcIcon);
  const access=destination('无障碍卫生间',47.015,56,accessible);
  const eastbound=-Math.PI/2;
  routeBoard(g,'北厅','北厅客梯路口',[44.14,22.30],eastbound,[northLift,northWC],
    [northLift,destination('面包店',35.6,20,shopPictograms['面包店'])]);
  routeBoard(g,'北厅','北厅卫生间路口',[48.70,22.30],eastbound,
    [northWC,destination('熟食店',57.95,20,shopPictograms['熟食店'])],[northWC,northLift]);
  routeBoard(g,'南厅','南厅无障碍入口路口',[47.015,53.70],eastbound,
    [access,destination('卫生间·客梯',50.61,56,wcIcon)],
    [access,destination('户外用品店',36.7,56,shopPictograms['户外用品店'])]);
  routeBoard(g,'南厅','南厅客梯路口',[53.85,53.70],eastbound,
    [southLift,destination('花店',60.8,56,shopPictograms['花店'])],
    [southLift,southWC]);

  // On the side arcades the next step is the turn around the courtyard.
  // The opposite face serves visitors continuing towards the actual shop entrance.
  for(const west of [true,false]){
    const x=west?32.5:75.5,wing=west?'西廊':'东廊';
    const shop=west?destination('生鲜超市',30,51.625,shopPictograms['生鲜超市']):
      destination('书店',78,38.95,shopPictograms['书店']);
    for(const south of [false,true]){
      const z=south?52.05:23.95,zone=south?'南厅':'北厅';
      const nextX=west?40:68,nextZ=south?53.70:22.30;
      routeBoard(g,wing,wing+'转'+zone,[x,z],south?Math.PI:0,[
        destination(zone+'客梯',nextX,nextZ,liftIcon),destination(zone+'卫生间',nextX,nextZ,wcIcon),
      ],[shop]);
    }
  }
}

function landingDirectory(g:PlazaGeometry,landing:Footprint){
  // Continue the outer rail past its nose so it cannot cross the face or the plinth.
  const point:PlanPoint=[landing[0]-.36,landing[3]-.08];
  const stops=[
    destination('南厅客梯',53.85,53.7,liftIcon),destination('卫生间',50.61,53.7,wcIcon),
    destination('生鲜超市',40,51.6,shopPictograms['生鲜超市']),destination('书店',74,49.0,shopPictograms['书店']),
  ];
  const escalatorIcon=['      ###','     ##  ','    ##   ','   ##    ','  ##     ','###      '];
  function directoryFace(angle:number,stops:Destination[],name:string):BoardFace{
    const routes=routeTurns(point,angle,stops);
    const note=name==='正面'?'出梯后沿南廊':'绕梯端去上行';
    const texture=signTexture(140,178,'中心庭院'+note+stops.map(s=>s.label).join(''),(ctx,w)=>{
      ctx.fillStyle='#203c3b';ctx.fillRect(0,0,w,178);
      ctx.textAlign='left';ctx.fillStyle='#e4bd78';ctx.font='bold 23px monospace';ctx.fillText('B1',10,29);
      ctx.font=font;ctx.fillStyle='#fff7e7';ctx.fillText('中心庭院',51,20);
      ctx.fillStyle='#bacbc1';ctx.font='7px monospace';ctx.fillText('CENTRAL COURT',51,32);
      routes.forEach(({label,turn},i)=>{
        const y=56+i*25,icon=stops[i].icon!;
        ctx.fillStyle='#526c65';ctx.fillRect(10,y-13,w-20,1);
        ctx.fillStyle='#fff7e7';pictogram(ctx,icon,11,y-Math.floor(icon.length/2));
        ctx.font=font;ctx.fillText(label,34,y+5);directionArrow(ctx,w-17,y,turn);
      });
      ctx.fillStyle='#526c65';ctx.fillRect(10,147,w-20,1);
      ctx.fillStyle='#bacbc1';ctx.fillText(note,10,166);
    });
    return {name:'扶梯落客区 · '+name,texture,routes};
  }
  // The fascia continues to the floor, while all lettering sits above the .86 m handrail.
  mountBoard(g,point,-4+.93+1.32/2,1.04,1.32,Math.PI,[
    directoryFace(Math.PI,[...stops.slice(0,3),destination('书店',53.15,51.2,shopPictograms['书店'])],'正面'),
    directoryFace(0,[destination('上行扶梯',52.05,46.7,escalatorIcon),...stops.slice(0,3)],'背面'),
  ],'floor');
}

export function publicSigns(g:PlazaGeometry,lowerLanding:Footprint){
  hangHallDirectory(g,false);
  hangHallDirectory(g,true);
  arcadeDirections(g);
  landingDirectory(g,lowerLanding);
  // At a doorway, fasten the plaque directly to the corridor face of the header.
  for(const [text,x,z,angle,w,wallDepth] of [
    ['女厕',48.35,10.15,-Math.PI/2,1.25,.18],['男厕',48.35,16.95,-Math.PI/2,1.25,.18],
    ['女厕',49.65,65.85,Math.PI/2,1.25,.18],['男厕',49.65,61.24,Math.PI/2,1.25,.18],
  ] as const){
    const nx=Math.sin(angle),nz=Math.cos(angle),back=wallDepth/2,face=back+.064;
    g.part('门头牌背板',x+nx*(back+.03),-1.22,z+nz*(back+.03),w+.08,.52,.06,0x334e4b,angle);
    mountRaisedLetters(g.plan,text,x+nx*face,-.96,z+nz*face,w-.12,.34,angle,0xe2ece5);
  }
  // Keep this confirmation at eye level on the pier, below the crossing directory.
  g.part('入口确认牌底座',45.3,-2.50,55.82,1.50,.33,.055,0x334e4b,Math.PI);
  mountRaisedLetters(g.plan,'无障碍卫生间',45.3,-2.335,55.792,1.36,.22,Math.PI,0xe2ece5,accessible).name='无障碍卫生间';
  // The wall hides the overhead route from inside the lobbies. Confirm the way
  // back to the public arcade over each exit, on the room side of its lintel.
  for(const [zone,x,z,normal,hall] of [
    ['北厅',44.14,20,-1,'客梯厅'],['北厅',47.72,20,-1,'卫生间'],
    ['南厅',53.85,56,1,'客梯厅'],['南厅',50.36,56,1,'卫生间'],
  ] as const){
    const angle=normal===1?0:Math.PI,width=hall==='卫生间'?1.05:1.35;
    g.part('厅内导向牌背板',x,-1.28,z+normal*.177,width+.04,.36,.055,0x394b47,angle);
    const face=g.sign('↑ 商业环廊',x,-1.10,z+normal*.207,width,.32,angle,'#203c3b');
    face.name=zone+hall+' · 返回环廊';
  }
  // Small two-sided jamb flags identify stalls when approached along the WC passage.
  for(const [text,x,z,side] of [
    ['女厕',48.35,11.02,-1],['男厕',48.35,17.92,-1],
    ['女厕',49.65,64.96,1],['男厕',49.65,60.33,1],
  ] as const){
    const wallFace=x+side*.09,center=wallFace+side*.24;
    g.part('厕间侧牌壁座',wallFace+side*.02,-1.59,z,.04,.26,.10,0x65716b);
    g.part('厕间侧牌边框',center,-1.60,z,.48,.27,.055,0x394b47);
    for(const face of [-1,1])
      mountRaisedLetters(g.plan,text,center,-1.465,z+face*.028,.41,.17,face===1?0:Math.PI,0xe2ece5);
  }
  // An arrival plaque on the solid entrance jamb is still visible below the overhead directory.
  for(const [text,x,z,angle] of [
    ['客梯厅',42.05,20,0],['客梯厅',55.95,56,Math.PI],
    ['卫生间',48.92,20,0],['卫生间',49.40,56,Math.PI],
  ] as const){
    const nz=Math.cos(angle);
    g.part('入口确认牌底座',x,-2.46,z+nz*.176,.66,.29,.055,0x334e4b,angle);
    mountRaisedLetters(g.plan,text,x,-2.315,z+nz*.204,.58,.19,angle,0xe2ece5);
  }
}
