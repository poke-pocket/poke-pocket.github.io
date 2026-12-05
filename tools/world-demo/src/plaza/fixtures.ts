import {addRestroomFixture} from './publicRestroom';
import { plantTree } from '../treeSettings';
import { B1, PlazaGeometry } from './geometry';
import {groceryBay} from './groceries';
import { DEFAULT_MART_SHELF_SCALE, type MartFeatures } from '../../../../src/world3d/interiors/martFixtures3D';

export type Fixture = [string,number,number,number,number,number,string];
const foods=[0xdba853,0xbd6645,0x759459,0xab504c,0xefc377,0x598b81];
const displayHeightScale=1.2;
const serviceCounterHeight=.70;

export function furnish(g:PlazaGeometry,[kind,x,z,w,d,degrees,side]:Fixture,features:MartFeatures,shelfScale:number) {
  const a=-degrees*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
  const part=(dx:number,y:number,dz:number,width:number,h:number,depth:number,color:number,round=false)=>
    g.part(kind,x+dx*c+dz*s,B1+y,z-dx*s+dz*c,width,h,depth,color,a,round);
  const body=(width:number,h:number,depth:number,color:number)=>part(0,0,0,width,h,depth,color);
  const solid=(h:number)=>{
    g.block(x,B1,z,w,h,d,a);
    g.fixtureShadows.push({x,z,w,d,angle:a,top:B1+h});
    const top=g.mesh('家具承载面',x,B1+h-.025,z,w,.025,d,g.stone);
    top.rotation.y=a;top.visible=false;g.ground.push(top);
  };
  const market=x<30&&x>12, book=x>78;
  if(market&&!features.checkout&&kind==='counter'&&x>20&&x<25&&z>21&&z<28)return;
  const steel=0x67817d,wood=book?0x936947:0xb2865f,cream=0xddd3bc;
  if(kind==='shelf'||kind==='cold'||kind==='display'||kind==='featuredBooks'){
    if(market&&kind==='cold'&&!(z===38.55?features.drinks:z<10?features.freezer:features.chilled))return;
    const horizontal=w>=d;
    const length=Math.max(w,d),depth=Math.min(w,d);
    const front=a+(horizontal?(side==='S'?Math.PI:0):(side==='E'?-Math.PI/2:Math.PI/2));
    const bakery=x>30&&x<42&&z>10&&z<20,outdoors=x>30&&x<44&&z>56&&z<67;
    const produce=market&&kind==='display'&&z>60;
    const shelfHeight=(side?2.35:1.62)*(market?shelfScale/DEFAULT_MART_SHELF_SCALE:1);
    const featured=kind==='featuredBooks';
    const cabinetHeight=kind==='cold'?(side?2.18:1.72):shelfHeight;
    const base=produce?.62*displayHeightScale:0;
    const displayHeight=featured?1.68:(produce?.48:cabinetHeight)*displayHeightScale;
    const prop=featured?'featuredBooks':kind==='shelf'&&x<12?'storage':kind==='cold'?'cold':book?'books':produce?'produce':bakery?'loaves':outdoors?'packs':'goods';
    const n=Math.max(1,Math.ceil(length/(produce||featured?1.6:2.3))),module=length/n;
    const double=!side&&(prop==='books'||prop==='cold');
    const stocked=prop==='goods'||prop==='cold';
    for(let i=0;i<n;i++){
      const offset=module*(i+.5)-length/2,X=x+Math.cos(front)*offset,Z=z-Math.sin(front)*offset;
      const variant=featured?i%4:produce?(Math.round(x)+Math.round(z)+i)%6:0;
      if(produce)part(horizontal?offset:0,0,horizontal?0:offset,horizontal?module:w,base,horizontal?d:module,wood);
      for(const face of double?[-1,1]:[1]){
        const shift=double?face*depth/4:0;
        g.props.place(prop,X+Math.sin(front)*shift,B1+base,Z+Math.cos(front)*shift,module-.018,displayHeight,double?depth/2:depth,front+(face<0?Math.PI:0),
          stocked?groceryBay(x,z,i+(face<0?1:0),prop==='cold'):variant);
      }
    }
    if(featured){
      const wall=depth/2-.012;
      g.sign('本周选书',x-Math.sin(front)*wall,B1+displayHeight+.42,z-Math.cos(front)*wall,1.85,.36,front,'#4b665c');
    }
    solid(base+displayHeight);return;
  }
  if(kind==='table'||kind==='round'){
    part(0,.70,0,w,.095,d,0xb48862,kind==='round');
    part(0,.795,0,w*.985,.018,d*.985,0xd3ae84,kind==='round');
    if(kind==='round'){
      part(0,.05,0,.13,.65,.13,steel);part(0,.025,0,w*.56,.05,d*.56,steel,true);
    }else for(const dx of [-.38,.38])for(const dz of [-.34,.34])part(w*dx,.02,d*dz,.065,.68,.065,wood);
    if(x>64&&z<20&&Math.round(x+z)%3!==0)g.props.place('placeSetting',x,B1+.815,z,w*.79,.08,d*.85,a);
    if(x>66&&z>56&&Math.round(x+z)%2===0){
      part(.10,.815,0,.13,.11,.13,0xf3dfbd,true);part(.10,.925,0,.09,.007,.09,0x745446,true);
    }
    solid(.815);return;
  }
  if(kind==='chair'||kind==='bench'||kind==='booth'){
    const bench=kind!=='chair',seat=bench?0x6d897b:0xaf7956;
    for(const dx of [-.38,.38])for(const dz of [-.36,.36])part(dx*w,.015,dz*d,.045,.43,.045,wood);
    part(0,.38,0,w,.08,d,wood);part(0,.46,0,w*.97,.075,d*.97,seat);
    if(bench){
      part(0,.51,d*.43,w,.36,d*.13,seat);
      const n=Math.ceil(w/.55);
      for(let i=1;i<n;i++){
        part((i/n-.5)*w,.533,0,.012,.004,d*.94,0x587267);
      }
    }else{
      for(const dx of [-.39,.39])part(dx*w,.51,.39*d,.045,.35,.05,wood);
      for(const y of [.64,.78])part(0,y,.39*d,w*.88,.072,.052,0xbb916b);
    }
    solid(.89);return;
  }
  if(kind==='stage'){g.slab('书店分享会讲台',x,B1+.18,z,w,d);return}
  if(kind==='tray'){part(0,1.34,0,w,.025,d,cream);return}
  if(kind==='wash'||kind==='oven'||kind==='range'){
    const barista=kind==='oven'&&x>66&&z>60&&z<66;
    if(kind==='range'){g.props.place('range',x,B1,z,w,2.68,d,a);solid(.96);return}
    const top=barista?serviceCounterHeight:.955;
    if(!barista){body(w,top-.055,d,steel);part(0,top-.055,0,w,.055,d,0xb4c4bb);solid(top)}
    if(barista){
      g.props.place('coffee',x+.42,B1+top,z,w*.64,.35,d*.72,a+Math.PI);
    }else if(kind==='wash'){
      for(const dx of [-.24,.24])part(dx*w,.956,0,w*.39,.02,d*.64,0x708d89);
      part(0,.96,-d*.36,.055,.27,.07,steel);part(0,1.20,-d*.22,.055,.045,d*.30,steel);
    }else{
      for(const y of [.25,.59])part(0,y,d*.5,w*.87,.23,.035,0x38494a);
    }
    return;
  }
  if(kind==='tree'){
    if(z>55&&x>56&&x<66){
      g.props.place('flowers',x,B1,z,w*.87,.94,d*.87,a);
      g.block(x,B1,z,.55,1.32,.55);return;
    }
    const height=1.1+w,seed=Math.round(x*100+z*10);
    const tree=plantTree(seed,g.treeOptions);
    tree.position.set(x,B1+.39,z);tree.scale.set(w,height,d);tree.rotation.y=a;g.plan.add(tree);
    g.block(x,B1+.39,z,w*.14,height*.54,d*.14);return;
  }
  if(kind==='planter'){
    body(w,.33,d,0xabaf93);
    part(0,.33,0,w-.16,.07,d-.16,0x776b4d);
    const count=Math.ceil(w*d*.95);
    for(let i=0;i<count;i++){
      const dx=((.5+i*.754877666)%1-.5)*(w-.65),dz=((.5+i*.569840296)%1-.5)*(d-.65);
      const size=.30+.18*(.5+.5*Math.sin(i*4.8));
      g.props.place('sedge',x+dx,B1+.39,z+dz,size,size*.47,size,i*2.4);
    }
    solid(.4);return;
  }
  if(kind==='urinal'||kind==='sink'||kind==='toilet'){
    addRestroomFixture(g,kind,x,B1,z,w,d,a);return;
  }
  if(kind==='counter'&&market&&x>20&&x<25&&z>21&&z<28){g.props.place('register',x,B1,z,w,1.0,d,a);solid(serviceCounterHeight);return}
  if(kind==='register'&&market&&x>20&&x<25&&z>21&&z<28)return;
  if(kind==='register'){if(!market||features.checkout){part(0,serviceCounterHeight,0,w,.045,d,0x394f52);part(0,serviceCounterHeight+.045,0,w*.85,.12,d*.22,0x547f82)}return}
  if(kind==='work'||kind==='crate'){
    const storage=kind==='work',alongX=w>=d,length=Math.max(w,d),depth=Math.min(w,d);
    const front=a+(alongX?0:(x>50?-Math.PI/2:Math.PI/2));
    const count=storage?Math.ceil(length/1.1):1,height=storage?.94:.71;
    for(let i=0;i<count;i++){
      const offset=(i+.5)*length/count-length/2;
      g.props.place(storage?'baseCabinet':'crate',x+Math.cos(front)*offset,B1,z-Math.sin(front)*offset,length/count-.01,height,depth,front);
    }
    solid(height);return;
  }
  if(kind==='terminal'&&market&&!features.checkout)return;
  if(kind==='terminal'||kind==='atm'||kind==='gate'){
    const height=kind==='gate'?1.12:1.46;
    g.props.place(kind==='gate'?'gate':'terminal',x,B1,z,w,height,d,a);solid(height);return;
  }
  const backOfHouse=x<12||z<9.65||z>66.25;
  const h=kind==='counter'&&!backOfHouse?serviceCounterHeight:.91;
  if(kind==='counter'){
    const horizontal=w>=d,span=Math.max(w,d),depth=Math.min(w,d),front=a+(horizontal?0:Math.PI/2);
    const modules=Math.ceil(span/1.3);
    for(let i=0;i<modules;i++){
      const offset=((i+.5)/modules-.5)*span;
      g.props.place('baseCabinet',x+Math.cos(front)*offset,B1,z-Math.sin(front)*offset,span/modules-.012,h-.06,depth-.025,front);
    }
  }else body(w,h-.08,d,wood);
  part(0,h-.08,0,w,.08,d,cream);solid(h);
  if(kind==='counter'&&x>30&&x<36&&z<13){
    for(let i=0;i<4;i++){
      const X=x+(i-1.5)*w/4;
      g.props.place('pastryTray',X,B1+h+.002,z,w/4-.08,.095,d*.72,a,i%3);
      g.part('黄铜标签座',X,B1+h+.004,z+d*.454,.25,.082,.035,0xc8aa75);
      g.sign(['盐面包','巧克力','莓果挞','奶油卷'][i],X,B1+h+.089,z+d*.458,.33,.105,0,'#595148');
    }
    const glass=g.mesh('面包展柜玻璃',x,B1+h+.002,z+d*.49,w,.22,.028,g.glass);glass.rotation.y=a;
    for(const sign of [-1,1])part(sign*(w/2-.025),h,0,.045,.24,d,0x947b5b);
    part(0,h+.22,d*.48,w,.035,.04,0xb69871);
    g.sign('今日出炉',x,-1.48,9.836,2.18,.55,0,'#5a4438');
    g.part('烘焙菜单板',x,-1.785,9.80,2.26,.61,.065,0x99764f);
    for(const X of [x-.95,x+.95]){
      g.part('展柜吊线',X,-1.44,12.13,.026,1.25,.026,0x655f4c);
      g.part('黄铜吊灯',X,-1.53,12.13,.22,.09,.22,0xbf9b65,0,true);
      g.part('黄铜吊灯',X,-1.60,12.13,.37,.075,.37,0xbc9666,0,true);
      g.part('吊灯发光面',X,-1.615,12.13,.30,.018,.30,0xf3d39b,0,true);
    }
  }
  if(kind==='counter'&&x>52&&x<60&&z>10&&z<14){
    // Shallow trays sit between the weighing, payment and pickup positions.
    for(const [i,offset] of [-.43,-.17,.20,.34].entries()){
      part(offset*w,h,0,w*.10,.035,d*.52,steel);
      part(offset*w,h+.035,0,w*.087,.035,d*.43,foods[i]);
    }
  }
}
