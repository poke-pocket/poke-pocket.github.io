import * as THREE from 'three';
import {mergeStaticMeshesInGroup3D} from '../../../../src/world3d/mergeStaticMeshes3D';
import {setFurnitureSupport} from '../../../../src/world3d/furnitureSupport3D';
import {oakVeneer,upholsteryWeave} from './surfaceTextures';
import {buildCachedVoxelMesh,fillBevelLayer} from '../../../../src/world3d/voxelProps3D';
import type {Household} from './household';

// Reuse the coloured unit solids. Each finished prop batches into one mesh.
const material=new THREE.MeshLambertMaterial({vertexColors:true,flatShading:true});
const woodSurface=new THREE.MeshLambertMaterial({map:oakVeneer,vertexColors:true});
const wovenSurface=new THREE.MeshLambertMaterial({map:upholsteryWeave,vertexColors:true});
const shapes=new Map<string,THREE.BufferGeometry>();
const ivory=0xe9dfcb,ink=0x364348,leaf=0x72927c;
function solid(g:THREE.Group,x:number,y:number,z:number,w:number,h:number,d:number,color:number,round=false){
  const key=(round?'round':'box')+color;
  let geo=shapes.get(key);
  if(!geo){
    geo=round?new THREE.CylinderGeometry(.5,.5,1,12):new THREE.BoxGeometry(1,1,1);
    const tint=new THREE.Color(color),rgb=new Float32Array(geo.attributes.position.count*3);
    for(let i=0;i<rgb.length;i+=3)tint.toArray(rgb,i);
    geo.setAttribute('color',new THREE.BufferAttribute(rgb,3));shapes.set(key,geo);
  }
  const mesh=new THREE.Mesh(geo,material);
  mesh.position.set(x,y+h/2,z);mesh.scale.set(w,h,d);mesh.castShadow=true;mesh.receiveShadow=true;g.add(mesh);
  return mesh;
}
function plant(g:THREE.Group,x:number,y:number,z:number,clay:number,s:number){
  solid(g,x,y,z,.27*s,.24*s,.27*s,clay,true);
  solid(g,x,y+.22*s,z,.32*s,.07*s,.32*s,clay,true);
  solid(g,x,y+.29*s,z,.04*s,.25*s,.04*s,0x57705c);
  for(let i=0;i<5;i++){
    const a=i*2.4,r=.10*s;
    const blade=solid(g,x+r*Math.cos(a),y+(.32+i*.023)*s,z+r*Math.sin(a),.11*s,.045*s,.26*s,i%2?leaf:0x4c7964);
    blade.rotation.set(.36,a,0,'YXZ');
  }
}
function deskCollectible(kind:NonNullable<Household['deskFigure']>,accent:number){
  const mesh=buildCachedVoxelMesh('desk_collectible_'+kind+'_'+accent,19,28,17,.014,v=>{
    fillBevelLayer(v,1,17,0,1,1,15,0x4e5556,3);
    fillBevelLayer(v,2,16,2,2,2,14,0x97948a,2);
    if(kind==='robot'){
      const enamel=accent,trim=0x475661;
      for(const x of [5,10]){
        v.fillBox(x,3,6,x+3,4,11,trim);
        v.fillBox(x+1,5,7,x+2,8,9,0x8c9b9b);
      }
      fillBevelLayer(v,5,13,9,15,5,11,enamel,1);
      for(const x of [2,14]){
        v.fillBox(x,12,6,x+2,14,10,enamel);
        v.fillBox(x,9,7,x+1,11,9,trim);
      }
      v.fillBox(7,16,7,11,16,10,trim);
      fillBevelLayer(v,3,15,17,23,4,12,enamel,2);
      v.fillBox(5,19,12,13,21,12,0x283b43);
      for(const x of [6,10])v.fillBox(x,20,12,x+1,20,12,0x94d4ca);
      v.fillBox(12,24,7,12,26,7,trim);v.set(12,27,7,0xe2ad69);
    }else{
      const coat=0xc87b50,cream=0xecdabd;
      // Seated fox with a curled white-tipped tail and stepped, upright ears.
      fillBevelLayer(v,5,13,3,11,4,12,coat,2);
      v.fillBox(7,6,12,11,10,12,cream);
      for(const x of [5,11])v.fillBox(x,3,11,x+2,4,13,0x684a3c);
      fillBevelLayer(v,3,15,12,18,4,13,coat,2);
      for(const x of [4,12]){
        v.fillBox(x,19,5,x+2,21,8,coat);
        v.set(x+1,22,6,0x674e41);
        v.fillBox(x,13,12,x+2,14,13,cream);
      }
      v.set(6,16,13,ink);v.set(12,16,13,ink);
      v.fillBox(7,13,13,11,15,14,cream);v.set(9,15,14,ink);
      v.fillBox(13,4,4,15,7,9,coat);v.fillBox(14,5,8,16,8,12,coat);
      v.fillBox(14,8,11,16,10,13,cream);
      v.fillBox(6,11,12,12,11,12,accent);
    }
  },true,'srgb');
  return mesh;
}

function deskStationery(kind:NonNullable<Household['deskPens']>,home:Household){
  const group=new THREE.Group(),colors=[ink,home.pottery,0xbc8257];
  if(kind==='cup'){
    const mug=buildCachedVoxelMesh('desk_pencil_cup_'+home.pottery,14,28,14,.012,v=>{
      fillBevelLayer(v,1,12,0,12,1,12,home.pottery,2);
      v.carveBox(3,8,3,10,12,10);
      for(const [i,x,z,top] of [[0,4,4,22],[1,8,7,25],[2,5,9,20]]){
        for(let y=8;y<top;y++){
          const lean=Math.floor((y-8)/8)*(i===1?1:-1);
          v.fillBox(x+lean,y,z,x+lean+1,y,z+1,colors[i]);
        }
        const tip=x+Math.floor((top-9)/8)*(i===1?1:-1);
        v.set(tip,top,z,0xc7aa7f);v.set(tip,top+1,z,ink);
      }
    },true,'srgb');
    group.add(mug);
  }else{
    for(let i=0;i<1+home.bookCount%2;i++){
      const pen=new THREE.Group();
      solid(pen,0,0,0,.023,.021,.28,colors[i]);
      solid(pen,0,.002,.15,.017,.017,.035,0xc4c2ac);
      solid(pen,0,.005,.174,.009,.011,.016,ink);
      solid(pen,.009,.018,-.085,.014,.012,.075,0x9da6a9);
      pen.position.x=i*.06;pen.rotation.y=.66+i*.13;group.add(pen);
    }
  }
  return group;
}

export function dressStudyDesk(desk:THREE.Group,home:Household){
  const half=home.deskWidth/2,monitor=home.desk==='monitor';
  function place(item:THREE.Object3D,name:string,x:number,z:number,angle:number){
    item.name=name;item.position.set(x,.96,z);item.rotation.y=angle;desk.add(item);
  }
  if(home.deskPlant){
    const pot=new THREE.Group();
    plant(pot,0,0,0,home.pottery,.78+home.motif*.19);
    place(pot,'Desk_plant',-half+.21,monitor?-.28:.68-home.deskDepth,home.deskAngle);
  }
  if(home.deskFigure){
    const finish=Number.parseInt(home.fabric.slice(1),16);
    place(deskCollectible(home.deskFigure,finish),'Desk_figurine',monitor?-half+.21:half-.39,monitor?.13:-.49,-.16+home.deskAngle);
  }
  if(home.deskPens){
    const loose=home.deskPens==='loose';
    place(deskStationery(home.deskPens,home),'Desk_stationery',half-.28,.33,home.deskAngle+(loose?.75:0));
  }
}

export function residentTable(home:Household){
  const g=new THREE.Group(),w=home.tableWidth,d=home.tableLength,h=home.tableHeight;
  solid(g,0,h-.12,0,w*.96,.055,d*.97,home.wood,home.ovalTable).material=woodSurface;
  const top=solid(g,0,h-.065,0,w,.065,d,home.wood,home.ovalTable);
  top.material=woodSurface;
  if(home.trestle){
    for(const side of [-1,1])solid(g,0,0,side*d*.28,w*.62,h-.12,.12,home.wood);
    solid(g,0,.18,0,.14,.13,d*.57,home.wood);
  }else{
    for(const x of [-1,1])for(const z of [-1,1])solid(g,x*w*.28,0,z*d*.30,.105,h-.12,.105,home.wood);
  }
  if(home.tableSetting==='books') {
    for(let i=0;i<Math.min(home.bookCount,4);i++){
      const book=new THREE.Group();book.position.set(.02*i,h+i*.082,-d*.18);book.rotation.y=.07*i;g.add(book);
      const jacket=i%2?home.pottery:ink;
      for(const y of [0,.066])solid(book,0,y,0,.46,.014,.63,jacket);
      solid(book,0,.014,0,.43,.052,.60,ivory);
      solid(book,-.22,.014,0,.02,.052,.63,jacket);
      solid(book,.04,.08,-.13,.19,.006,.04,ivory);
    }
  }else if(home.tableSetting==='tea'){
    solid(g,0,h,-d*.13,w*.72,.045,.52,0x775f4c);
    for(const side of [-1,1]){
      const x=side*w*.16;
      solid(g,x,h+.045,-d*.13,.19,.16,.19,home.pottery,true);
      solid(g,x,h+.203,-d*.13,.135,.012,.135,0x654e3d,true);
    }
  }else if(home.tableSetting==='plant')plant(g,0,h,-d*.18,home.pottery,1.15);
  return setFurnitureSupport(g,top,h);
}
// Front is +Z. The same framed print can hang on either interior wall.
export function wallDecoration(kind:NonNullable<Household['wall']>,home:Household){
  const g=new THREE.Group(),accent=Number.parseInt(home.fabric.slice(1),16);
  if(kind==='shelf'){
    solid(g,0,0,0,2.08,.10,.43,home.wood);
    for(const x of [-.71,.71])solid(g,x,-.20,-.13,.08,.20,.12,ink);
    for(let i=0;i<home.bookCount;i++){
      const h=.40+((home.stripes+i*3)%5)*.065;
      solid(g,-.85+i*.16,.10,-.02,.135,h,.29,[home.pottery,accent,ivory][i%3]);
      solid(g,-.85+i*.16,.18,.13,.127,.033,.016,ink);
    }
    plant(g,.67,.10,-.01,home.pottery,1.1);
  }else if(kind==='textile'){
    solid(g,0,1.49,0,1.58,.08,.08,home.wood);
    solid(g,0,0,.036,1.30,1.51,.055,ivory);
    for(let i=0;i<home.stripes;i++)solid(g,0,.20+i*.16,.07,1.30,.09,.02,accent);
    for(let i=0;i<8;i++)solid(g,-.56+i*.16,-.12,.035,.04,.12,.035,ivory);
  }else{
    const width=1.72+.55*home.motif;
    solid(g,0,0,0,width,1.44,.10,home.wood);
    solid(g,0,.08,.055,width-.16,1.28,.028,ivory);
    solid(g,(home.motif-.5)*.92,.84,.075,.25,.25,.02,home.pottery);
    for(let i=0;i<8;i++){
      const h=.16+.37*(1+Math.cos(i*.65+home.motif*4))/2;
      solid(g,(i-3.5)*(width-.32)/8,.17,.078,(width-.32)/8+.002,h,.018,i<4?accent:leaf);
    }
  }
  mergeStaticMeshesInGroup3D(g);return g;
}
export function residentRug(home:Household){
  const g=new THREE.Group(),w=4.58+.1*home.stripes,d=3.15+home.tableLength*.42;
  const fabric=Number.parseInt(home.fabric.slice(1),16);
  solid(g,0,0,0,w,.018,d,fabric).material=wovenSurface;
  for(const side of [-1,1]){
    for(let i=0;i<26;i++)solid(g,(i-12.5)*w/27,.001,side*(d/2+.036),.045,.009,.105,ivory);
  }
  for(const side of [-1,1])for(let i=0;i<home.stripes;i++)
    solid(g,0,.018,side*(d/2-.12-i*.10),w-.08,.006,i===0?.06:.033,ivory);
  mergeStaticMeshesInGroup3D(g);g.userData.noGround=true;return g;
}

// Front faces +Z. Tall and low versions use the same shelf pitch as real books.
export function residentBookcase(home:Household){
  const g=new THREE.Group(),w=1.84,d=.65,pitch=.60,base=.13,h=base+home.bookTiers*pitch+.12;
  const board=(x:number,y:number,z:number,width:number,height:number,depth:number)=>
    solid(g,x,y,z,width,height,depth,home.wood).material=woodSurface;
  board(0,0,-.015,w-.13,.12,d-.10);
  board(0,.10,-d/2+.035,w-.12,h-.14,.065);
  for(const side of [-1,1])board(side*(w/2-.045),.10,0,.09,h-.10,d);
  board(0,h-.095,0,w,.095,d);
  const covers=[home.pottery,0x485e66,0xc09b64,0x809483,0xa7614e,0xd8cdb6];
  for(let tier=0;tier<home.bookTiers;tier++){
    const y=base+tier*pitch;
    board(0,y,0,w-.14,.075,d-.02);
    const count=home.bookCount+1+(tier%2);
    const rowEnd=tier===0?.30:tier===home.bookTiers-1?.44:w/2-.13;
    let x=-w/2+.13;
    for(let i=0;i<count;i++){
      const thickness=.105+((tier+home.stripes+i)%3)*.032;
      if(x+thickness>rowEnd)break;
      const bh=.30+((i*2+home.stripes+tier*3)%6)*.038;
      const color=covers[(i+tier+home.stripes)%covers.length];
      const z=.056-(i%3)*.025;
      solid(g,x+thickness/2,y+.075,z,thickness-.024,bh-.01,.41,ivory);
      for(const sign of [-1,1])solid(g,x+thickness/2+sign*(thickness-.014)/2,y+.075,z,.014,bh,.43,color);
      solid(g,x+thickness/2,y+.075,z+.201,thickness,bh,.032,color);
      solid(g,x+thickness/2,y+.075+bh,z-.008,thickness-.027,.008,.39,ivory);
      for(const line of [.09,bh*.65])solid(g,x+thickness/2,y+.075+line,z+.217,thickness*.6,.018,.012,ivory);
      x+=thickness+.012;
    }
    if(tier===0){
      // A pair of horizontally stacked magazines at the open end of the shelf.
      for(let i=0;i<2;i++){
        solid(g,.55,y+.075+i*.075,0,.43,.058,.42,ivory);
        solid(g,.55,y+.133+i*.075,0,.44,.017,.43,covers[i+2]);
      }
    }else if(tier===home.bookTiers-1)plant(g,.61,y+.075,-.012,home.pottery,.67);
  }
  return g;
}

export function residentCoatRack(home:Household){
  const pegs=home.coatRack==='pegs';
  const garment=Number.parseInt(home.fabric.slice(1),16);
  const seam=new THREE.Color(garment).multiplyScalar(.68).getHex();
  const scarf=home.stripes%2===1;
  const g=new THREE.Group(),height=pegs?28:49;
  g.add(buildCachedVoxelMesh('gallery_rack_'+home.coatRack+'_'+garment+'_'+home.wood+'_'+scarf,30,height,18,.052,v=>{
    const rail=pegs?24:43;
    if(pegs){
      fillBevelLayer(v,0,29,rail-2,rail+2,1,3,home.wood,1);
      for(const x of [4,15,25]){
        v.fillBox(x,rail,3,x+1,rail+1,8,0x997850);v.set(x,rail+2,8,0xbca37b);
      }
    }else{
      // A narrow freestanding rail with twin A-frames and a lower shoe shelf.
      for(const x of [2,27])for(const side of [-1,1]){
        for(let y=0;y<=rail+2;y++){
          const z=8+side*Math.max(0,Math.round(7*(1-y/(rail+2))));
          v.fillBox(x-1,y,z-1,x,y,z+1,home.wood);
        }
      }
      v.fillBox(1,rail,7,28,rail+1,9,0x666f6a);
      for(const z of [3,6,9,12])v.fillBox(2,5,z,27,6,z+1,home.wood);
    }
    // A stepped hanger with negative space under its shoulders carries one jacket.
    v.fillBox(14,rail-2,8,15,rail+1,9,0x8e9995);
    const top=rail-3;
    for(let i=0;i<8;i++)for(const sign of [-1,1]){
      const x=14+sign*i,h=top-Math.floor(i/2);
      v.fillBox(x,h,8,x+1,h,9,home.wood);
    }
    for(let row=0;row<17;row++){
      const spread=row<3?row+2:row<13?6:5;
      const y=top-2-row;
      v.fillBox(14-spread,y,8,15+spread,y,10,garment);
      v.set(14,y,10,seam);
      if(row<11)for(const sign of [-1,1]){
        const x=14+sign*(spread+1+Math.floor(row/4));
        v.fillBox(x-1,y,8,x+1,y,10,garment);
      }
      if(row===2||row===6||row===10)v.set(15,y,10,0xc3ae88);
    }
    const collar=new THREE.Color(garment).lerp(new THREE.Color(0xe0ceac),.22).getHex();
    for(let i=0;i<3;i++)for(const sign of [-1,1]){
      v.fillBox(14+sign*(3-i),top-3-i,10,15+sign*(3-i),top-3-i,11,collar);
    }
    for(const x of [10,17])v.fillBox(x,top-13,10,x+2,top-13,10,seam);
    if(scarf){
      v.fillBox(24,rail-2,7,27,rail+1,9,0xbba281);
      for(let i=0;i<14;i++)v.fillBox(24,rail-3-i,10,27,rail-3-i,10,i%5===0?0xdacbad:0xa27859);
      v.set(24,rail-17,10,0xdacbad);v.set(26,rail-17,10,0xdacbad);
    }
  },true,'srgb'));
  return g;
}

export function residentHamper(home:Household){
  const g=new THREE.Group(),w=.78,d=.65,h=.79;
  solid(g,0,0,0,w-.09,.065,d-.07,home.wood);
  for(const side of [-1,1]){
    const x=side*(w-.06)/2,z=side*(d-.06)/2;
    solid(g,x,.05,0,.06,h-.08,d-.06,home.wood);
    solid(g,0,.05,z,w-.12,h-.08,.06,home.wood);
    for(let i=0;i<7;i++){
      const height=.10+i*.095;
      solid(g,x,height,0,.072,.042,d,0xb19a78);
      solid(g,0,height,z,w,.042,.072,0xb19a78);
    }
    for(const fraction of [-.32,0,.32]){
      solid(g,w*fraction,.06,z,.025,h-.09,.08,0xd4bd96);
      solid(g,x,.06,d*fraction,.08,h-.09,.025,0xd4bd96);
    }
    solid(g,x,h-.045,0,.085,.06,d+.035,home.wood);
    solid(g,0,h-.045,z,w,.06,.085,home.wood);
  }
  solid(g,0,h-.165,0,w-.13,.11,d-.12,ivory).material=wovenSurface;
  solid(g,-.10,h-.06,.02,.33,.08,d-.12,home.pottery).material=wovenSurface;
  return g;
}
