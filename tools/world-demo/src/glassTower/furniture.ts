import {addPantryCounter} from './pantry';
import type {ProximityAutoDoor3D,TownInteractPoint} from '../../../../src/world3d/townTypes';
import type {Group} from 'three';
import type {PlazaGeometry} from '../plaza/geometry';
import {FittedProps} from '../plaza/voxelFixtures';
import type {Item} from './plan';
import {registerDemoSeat} from '../demoSeats';

export function furnishFloor(g:PlazaGeometry,parent:Group,base:number,items:Item[],doors:ProximityAutoDoor3D[],points:TownInteractPoint[]){
  const props=new FittedProps(), wood=0xb48961, metal=0x476569, fabric=0x668d87, paper=0xe9dfc6;
  for(const [kind,x,z,w,d,degrees=0] of items){
    const a=degrees*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
    function part(dx:number,y:number,dz:number,W:number,h:number,D:number,color:number){
      g.part('室内 · '+kind,x+dx*c+dz*s,base+y,z-dx*s+dz*c,W,h,D,color,a,false,parent);
    }
    function legs(top:number){
      for(const dx of [-.40,.40])for(const dz of [-.36,.36])part(w*dx,0,d*dz,.065,top,.065,metal);
    }
    function surface(height:number,W=w,D=d){
      const top=g.slab('家具承载面',x,base+height,z,W,D,g.stone,parent,.025);
      top.rotation.y=a;top.visible=false;
    }
    let h=.85;
    switch(kind){
      case 'whiteboard':
        part(0,.99,0,w,1.13,d,metal);
        part(0,1.015,d/2,w-.05,1.08,.012,0xe9eee9);
        part(0,.975,.046,w-.12,.025,.115,metal);
        part(.58,1.001,.064,.14,.02,.02,0x2f6470);
        part(.77,1.001,.064,.14,.02,.02,0x994e42);
        part(-.73,1.001,.058,.13,.038,.06,0x475458);
        continue; // The supporting partition already provides the solid barrier.
      case 'chair':{
        // Stackable meeting chair with two sled runners and an upholstered shell.
        for(const side of [-1,1]){
          const dx=side*(w/2-.055);
          part(dx,.014,0,.029,.028,d*.81,metal);
          part(dx,.042,-d*.38,.029,.38,.028,metal);
          part(dx,.042,d*.38,.029,.66,.028,metal);
        }
        part(0,.395,0,w-.07,.032,d-.065,metal);
        part(0,.427,-.012,w-.045,.048,d-.046,0x597877);
        part(0,.595,d*.42,w-.055,.19,.048,0x597877);
        part(0,.785,d*.42,w-.095,.03,.048,0x597877);
        h=.475;surface(h,w-.06,d-.06);
        g.block(x+s*d*.42,base+h,z+c*d*.42,w-.055,.34,.055,a);
        break;
      }
      case 'pantryCounter':addPantryCounter(g,parent,base,x,z,w,d,doors,points);continue;
      case 'windowSofa':case 'sofa':{
        const arm=.105, count=Math.max(2,Math.round(w/.83)),pitch=(w-arm*2)/count;
        legs(.17);part(0,.16,0,w-.055,.19,d-.035,0x475e5c);
        for(let j=0;j<count;j++){
          const dx=(j+.5-count/2)*pitch;
          part(dx,.345,-.04,pitch-.018,.115,d-.14,fabric);
          part(dx,.46,d*.40,pitch-.014,.348,.13,0x597d79);
        }
        for(const side of [-1,1])part(side*(w-arm)/2,.34,0,arm,.27,d,0x577b76);
        h=.46;surface(h,w-2*arm,d-.19);
        if(kind==='windowSofa'){
          for(const index of [-1,1])registerDemoSeat(g.root,{id:'tower-window-seat-'+base+'-'+index,label:'窗边休息座',
            x:g.worldX(x+index*w/4),z:g.worldZ(z-.04),y:(base+h)*2,facing:Math.PI,
            approachX:g.worldX(x+index*w/4),approachZ:g.worldZ(z-.92)});
        }
        g.block(x+s*d*.40,base+h,z+c*d*.40,w-2*arm,.35,.13,a);
        for(const side of [-1,1]){
          const dx=side*(w-arm)/2;
          g.block(x+dx*c,base+h,z-dx*s,arm,.15,d,a);
        }
        break;
      }
      case 'outdoorBench':{
        for(const dx of [-w*.34,w*.34]){
          part(dx,.015,0,.09,.39,d*.70,metal);
          part(dx,.015,0,.19,.035,d*.80,metal);
          part(dx,.37,d*.44,.07,.47,.055,metal);
        }
        for(let j=0;j<4;j++)part(0,.40,d*((j+.5)/4-.5),w,.055,d/4-.012,wood);
        for(const y of [.61,.75])part(0,y,d*.45,w,.10,.045,wood);
        h=.455;surface(h);
        const facing=a-Math.PI,frontX=Math.sin(facing),frontZ=Math.cos(facing);
        // Centre the anchor on a timber slat. Geometry uses plan metres;
        // interactions use the tower root's axes and its two units per metre.
        const approach=d/2+.76;
        registerDemoSeat(g.root,{id:'tower-terrace-bench',label:'三楼露台长椅',
          x:g.worldX(x+frontX*d/8),y:(base+h)*2,z:g.worldZ(z+frontZ*d/8),facing,
          approachX:g.worldX(x+frontX*approach),approachZ:g.worldZ(z+frontZ*approach)});

        g.block(x+s*d*.45,base+h,z+c*d*.45,w,.40,.07,a);
        break;
      }
      case 'table':case 'meeting':
        h=.79;legs(.71);part(0,.71,0,w,.055,d,wood);part(0,.765,0,w-.02,.025,d-.02,paper);
        surface(h);
        if(kind==='meeting'){
          // Flush cable hatch with a narrow brush slot, clear of the seats.
          part(0,h,0,.36,.008,.14,metal);part(0,h+.008,.043,.28,.004,.018,0x343f40);
          part(w*.32,h,.14,.235,.014,.17,0x526d70);
          part(w*.32,h+.014,.14,.222,.007,.16,paper);
        } break;
      case 'bookIsland':
        h=1.43;
        props.bookIsland(x,base,z,w,h,d,a);
        surface(h);
        break;
      case 'stock':
        props.place('storage',x,base,z,w,1.8,d,a);h=1.8;break;
      case 'display':
        props.place('baseCabinet',x,base,z,w,.75,d,0);
        for(const dx of [-.28,0,.28])part(w*dx,.76,0,.34,.07,.46,dx===0?fabric:0xbe855c);
        h=.84;break;
      case 'copier':{
        h=.76;
        props.place('baseCabinet',x,base,z,w,h,d,a);
        const unit=-w*.24;
        part(unit,h,0,.87,.28,.66,0xcacfc8);
        part(unit,h+.28,-.17,.87,.15,.32,metal); // open delivery tray faces the corridor
        for(const side of [-1,1])part(unit+side*.40,h+.28,.13,.07,.15,.29,0xcacfc8);
        part(unit,h+.43,0,.89,.09,.67,0x899793);
        part(unit-.05,h+.52,-.06,.73,.09,.46,paper);
        part(unit+.27,h+.51,.28,.23,.055,.14,metal);
        part(unit+.27,h+.565,.28,.17,.008,.085,0x95c9c8);
        part(unit+.15,h+.285,.14,.38,.015,.23,paper);
        part(.75,h,-.03,.5,.045,.34,paper);
        g.block(x+unit*c,base+h,z-unit*s,.89,.61,.67,a);
        surface(h);
        break;
      }
      case 'espresso':case 'reception':{
        const sideOn=d>w, len=Math.max(w,d), short=Math.min(w,d);
        part(0,.05,0,w-.08,.09,d-.08,metal);part(0,.14,0,w-.04,.73,d-.04,wood);
        const count=Math.round(len/.21);
        for(let j=0;j<count;j++){
          const at=len*((j+.5)/count-.5);
          part(sideOn?-short/2:at,.19,sideOn?at:short/2,sideOn?.035:.04,.61,sideOn?.04:.035,0x916847);
        }
        part(0,.87,0,w+.04,.065,d+.04,paper);
        h=.935;
        const staffAngle=sideOn?Math.PI/2:Math.PI;
        if(kind==='espresso'){
          props.place('coffee',x,base+h,z+.75,.95,.48,.53,staffAngle);
          g.block(x,base+h,z+.75,.95,.48,.53,staffAngle);
        }
        const tillX=x+(sideOn?.14:.48),tillZ=z+(sideOn?-1.05:-.16);
        props.place('terminal',tillX,base+h,tillZ,.37,.37,.27,staffAngle);
        g.block(tillX,base+h,tillZ,.37,.37,.27,staffAngle);
        if(sideOn){
          const labels=kind==='espresso'?['点单','取杯']:['收银'];
          for(const [index,label] of labels.entries()){
            const dz=index?1.45:-1.45;
            part(-.29,h,dz,.15,.025,.42,metal);
            part(-.29,h+.025,dz,.035,.25,.45,metal);
            g.sign(label,x-.31,base+h+.15,z+dz,.43,.22,-Math.PI/2,'#375858',parent);
          }
        }
        surface(h,w+.04,d+.04);
        break;
      }
      case 'plant':
        part(0,0,0,w,.40,d,0xbcac94);part(0,.40,0,w-.10,.035,d-.10,0x6c604b);
        for(let j=0;j<3;j++)props.place('sedge',x+(j-1)*w*.22,base+.43,z,w*.48,.55+.11*(j%2),d*.82,j*.9);
        h=.88;break;
    }
    g.block(x,base,z,w,h,d,a);
  }
  props.finish(parent);
}

