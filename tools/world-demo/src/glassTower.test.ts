import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import * as THREE from 'three';
import {canUseBuildingDoor,resolveTownWallCollisions} from '../../../src/world3d/townTypes';
import {updateProximityAutoDoors3D} from '../../../src/utils/architecturalBuildings3D';
import {buildGlassTower} from './glassTower';
import {floorY,width,depth,stair,liftBank,officeFront,westWC,suiteLength,floorPlan} from './glassTower/plan';
import {interactionBlocked} from './interactionVisibility';
import type {ProximityAutoDoor3D,TownInteractPoint} from '../../../src/world3d/townTypes';
import {createDemoPlans} from './demoFloorPlans';
import {createDemoNavigator,planDemoRoute} from './demoNavigation';
import type {PlazaLift} from './plaza/lift';

beforeEach(()=>vi.stubGlobal('document',{createElement:()=>({getContext:()=>null})}));
afterEach(()=>vi.unstubAllGlobals());
const pos=(x:number,y:number,z:number)=>new THREE.Vector3(2*x-width,y*2,2*z-depth);
function ground(root:THREE.Group,p:THREE.Vector3){
  const ray=new THREE.Raycaster(new THREE.Vector3(p.x,p.y+1,p.z),new THREE.Vector3(0,-1,0),0,120);
  return ray.intersectObjects(root.userData.groundSurfaces,false).find(hit=>hit.face&&hit.face.normal.y>.15)?.point.y;
}
it.each([[1,'studio'],[6,'meeting']] as const)('opens all %s office storeys and supports both stair flights at their drawn elevations', (officeFloors,officeLayout)=>{
  const root=buildGlassTower({officeFloors,officeLayout}),plans=createDemoPlans(root,root.name), area=plans.areas[0];
  const cars:PlazaLift[]=root.userData.demoLifts,car=cars[0];
  expect(cars).toHaveLength(4);
  for(const [index,lift] of cars.entries()){
    expect(lift.stops.map(s=>s.y)).toEqual(area.floors.map(f=>f.y));
    expect(ground(root,pos(liftBank[index].x,floorY(officeFloors+1),liftBank[index].z))).toBeCloseTo(lift.getHeight());
  }
  expect(area.floors.map(f=>f.y)).toEqual(car.stops.map(s=>s.y));
  expect(car.stops.length).toBe(officeFloors+2);
  expect(area.bounds.minX).toBeCloseTo(-100);expect(area.bounds.maxX).toBeCloseTo(100);
  for(let f=0;f<car.stops.length;f++){
    const level=floorY(f);expect(ground(root,pos(12.6,level,6.9))).toBeCloseTo(level*2);
    if(f+1===car.stops.length)break;
    const h=floorY(f+1)-level,steps=Math.ceil(h/.36),mid=(stair.left+stair.right)/2;
    for(let flight=0;flight<2;flight++)for(let j=0;j<steps;j++){
      const x=flight?(mid+stair.right)/2:(mid+stair.left)/2;
      const z=stair.start+stair.run*(flight?steps-j-.5:j+.5)/steps;
      const p=pos(x,level+h*(flight*steps+j+1)/(2*steps),z);
      expect(ground(root,p)).toBeCloseTo(p.y);
      const walk={x:p.x,z:p.z};resolveTownWallCollisions(walk,.88,root.userData.demoColliders,p.y);
      expect(Math.hypot(walk.x-p.x,walk.z-p.z)).toBeLessThan(.001);
    }
  }
  root.userData.disposePreview();
});

it('walks from the street through both south doors, calls and rides to an office WC, and returns to the bookshop',()=>{
  const root=buildGlassTower(),{surfaces,areas:[area]}=createDemoPlans(root,root.name);
  const hero=new THREE.Vector3(0,0,82),messages:string[]=[],rides:number[][]=[];
  const eye=new THREE.Vector3(),dt=.04;
  let riding:{spec:PlazaLift;to:number}|undefined;
  const nav=createDemoNavigator(m=>messages.push(m),{
    call:(s,_up,from)=>s.call(from),depart:(s,_up,from,to)=>{
      expect(s.available(from)&&s.inside(hero.x,hero.z)).toBe(true);
      s.depart(from,to);riding={spec:s,to};rides.push([from,to]);
    }
  });
  const target=(x:number,f:number,z:number)=>{
    const goal=pos(x,floorY(f),z);messages.length=0;
    nav.start({model:root,area,surfaces,...{x:goal.x,y:goal.y,z:goal.z},outdoor:false,label:'目的地'},hero);
    for(let j=0;j<4000&&!messages.some(m=>/已抵达|停止|无法|未能/.test(m));j++){
      if(!riding){
        const move=nav.step(root,hero,dt,false);
        if(move){
          hero.add(move);
          const walk={x:hero.x,z:hero.z};
          resolveTownWallCollisions(walk,.88,root.userData.demoColliders,hero.y);
          expect(Math.hypot(walk.x-hero.x,walk.z-hero.z)).toBeLessThan(.002);
          hero.y=(ground(root,hero)??-.1)+.02;
        }
      }
      root.userData.updateInterior(hero,eye.copy(hero).add(new THREE.Vector3(0,5,5)),dt);
      updateProximityAutoDoors3D(root.userData.demoDoors,[hero],dt);
      root.updateMatrixWorld(true);
      if(riding){
        hero.y=riding.spec.getHeight()+.02;
        if(riding.spec.available(riding.to))riding=undefined;
      }
    }
    expect(messages.at(-1)).toBe('已抵达目的地');
    expect(hero.distanceTo(goal)).toBeLessThan(.09);
  };
  // Begin outside the map area. Walk through the street door before pinning the destination.
  const entrance=root.userData.demoDoors.find((door:{id:string})=>door.id==='podium-auto-南街主入口');
  for(let frame=0;frame<90&&hero.z>72;frame++){
    updateProximityAutoDoors3D(root.userData.demoDoors,[hero],dt);
    const body={x:hero.x,z:hero.z-.22};
    resolveTownWallCollisions(body,.88,root.userData.demoColliders,hero.y);
    hero.set(body.x,0,body.z);
  }
  expect(hero.z).toBeLessThan(72.1);
  expect(entrance.collider.disabled).toBe(true);
  target(13.0,4,2.4);target(6.0,1,9.5);
  expect(rides).toEqual([[0,4],[4,1]]);
  const restricted=pos(17.6,0,2);
  const blocked=planDemoRoute(hero,{model:root,area,surfaces,x:restricted.x,y:restricted.y,z:restricted.z,outdoor:false,label:'收货'}).next();
  expect(blocked.value).toBe(null);root.userData.disposePreview();
});


it('can route up and down the east stair when the passenger lift is unavailable',()=>{
  const root=buildGlassTower({officeFloors:1}),{areas:[area],surfaces}=createDemoPlans(root,root.name);
  root.userData.demoLifts=[];
  const lower=pos(stair.left+1.1,0,stair.start-.5),upper=pos(stair.right-1.1,floorY(1),stair.start-.5);
  for(const [start,goal] of [[lower,upper],[upper,lower]]){
    const search=planDemoRoute(start,{model:root,area,surfaces,x:goal.x,y:goal.y,z:goal.z,outdoor:false,label:'东楼梯'});
    let result=search.next();while(!result.done)result=search.next();
    expect(result.value).not.toBeNull();
    const half=floorY(1);
    expect(result.value!.some(step=>Math.abs(step.y-half)<.05&&step.z>=2*(stair.start+stair.run)-depth)).toBe(true);
  }
  root.userData.disposePreview();
});

it('keeps all staffed core counters reachable for conversation from the customer side',()=>{
  const root=buildGlassTower({officeFloors:1});
  try{
    const points:TownInteractPoint[]=root.userData.demoInteractables;
    for(const scale of [.4,1]){
      for(const [id,f,x,z] of [['reception',0,5.7,11.25],['barista',0,17.8,11.1],['bookseller',1,17.8,11.1]] as const){
        const clerk=points.find(p=>p.id==='tower-'+id)!;
        const eye=pos(x,floorY(f)+1.1,z);
        resolveTownWallCollisions(eye,.88/scale,root.userData.demoColliders,2*floorY(f));
        expect(clerk.y).toBeCloseTo(2*floorY(f));
        expect(Math.hypot(eye.x-clerk.x,eye.z-clerk.z)).toBeLessThan(clerk.radius);
        expect(interactionBlocked(eye,{x:clerk.x,y:clerk.markerY!,z:clerk.z},root.userData.demoColliders),id).toBe(false);
      }
    }
  }finally{root.userData.disposePreview()}
});

it('connects each lift lobby to the staff side of the counter and the stockroom through controlled doors',()=>{
  const root=buildGlassTower({officeFloors:6});
  try{
    const {demoColliders,demoInteractables}=root.userData;
    for(let f=0;f<8;f++){
      const base=floorY(f),prefix='tower-'+f+'-';
      const staff=(demoInteractables as TownInteractPoint[]).find(p=>p.id===prefix+'员工通道')!.doorRef!;
      const stockPoint=(demoInteractables as TownInteractPoint[]).find(p=>p.id===prefix+(f?'物料间':'收货间'))!;
      const stock=stockPoint.doorRef!;
      expect(canUseBuildingDoor(staff)).toBe(false);
      expect(canUseBuildingDoor(stock)).toBe(false);
      const stop=pos(18.93,base,5.95);
      resolveTownWallCollisions(stop,.88,demoColliders,stop.y);
      expect(stop.x).toBeLessThan(staff.worldX-.8);
      const actor=pos(9.1,base,5.95);
      function walk(x:number,z:number){
        const end=pos(x,base,z),start=actor.clone(),steps=Math.ceil(end.distanceTo(start)/.16);
        for(let i=1;i<=steps;i++){
          actor.lerpVectors(start,end,i/steps);
          const expected=actor.clone();
          resolveTownWallCollisions(actor,.88,demoColliders,actor.y);
          expect(actor.distanceTo(expected)).toBeLessThan(.001);
        }
      }
      for(const d of [staff,stock]){
        d.isOpen=true;
        for(let j=0;j<60;j++)updateProximityAutoDoors3D([d],[{x:d.worldX,y:d.worldY,z:d.worldZ}],1/60);
        expect(d.collider!.disabled).toBe(true);
      }
      walk(20.35,5.95);walk(20.35,f<2?11.1:6.9);walk(20.35,5.95);walk(20.35,2.5);
      walk(17.8,2.5);walk(20.35,2.5);walk(20.35,5.95);walk(9.1,5.95);
      const leaf=stockPoint.pickObjects![0],layer=leaf.parent!;
      expect(leaf.position.x).toBeCloseTo(20.35-1.6);
      const cabinets=layer.getObjectsByProperty('name','体素陈设 · storage') as THREE.InstancedMesh[];
      let stockCabinets=0;
      for(const mesh of cabinets){
        for(let i=0;i<mesh.count;i++){
          const m=new THREE.Matrix4();mesh.getMatrixAt(i,m);
          const front=new THREE.Vector3(0,0,1).transformDirection(m);
          if(m.elements[14]>4.05)continue;
          stockCabinets++;expect(front.x*(17.8-m.elements[12])).toBeGreaterThan(1);
        }
      }
      expect(stockCabinets).toBe(2);
    }
  }finally{root.userData.disposePreview()}
});

it('stocks both faces of the book gallery islands and leaves all four aisles walkable',()=>{
  const root=buildGlassTower({officeFloors:1}),bookshop=root.getObjectByName('2F · 书廊与选物')!;
  try{
    const faces:{x:number;normalX:number;width:number}[]=[];
    for(const mesh of bookshop.getObjectsByProperty('name','体素陈设 · bookcaseBay') as THREE.InstancedMesh[]){
      for(let i=0;i<mesh.count;i++){
        const m=new THREE.Matrix4();mesh.getMatrixAt(i,m);
        faces.push({x:m.elements[12],normalX:new THREE.Vector3(0,0,1).transformDirection(m).x,width:new THREE.Vector3().setFromMatrixColumn(m,0).length()});
      }
    }
    for(const middle of [2,4.85,7.7])for(const sign of [-1,1]){
      const side=faces.filter(b=>Math.abs(b.x-middle-sign*.2)<.01);
      expect(side).toHaveLength(8);
      expect(side.every(b=>b.normalX*sign>.99&&b.width<=1.201)).toBe(true);
    }
    for(const x of [.89,3.425,6.275,9.1])for(let z=9.2;z<22;z+=.15){
      const person=pos(x,floorY(1),z),original=person.clone();
      resolveTownWallCollisions(person,.88,root.userData.demoColliders,person.y);
      expect(person.distanceTo(original)).toBeLessThan(.001);
    }
    const pay=bookshop.getObjectByName('收银')!;
    expect(pay.rotation.y).toBeCloseTo(-Math.PI/2);
    expect(pay.position.y-floorY(1)).toBeCloseTo(1.085);
  }finally{root.userData.disposePreview()}
});

it('leaves the pocket door pull within reach on either side of the clear opening',()=>{
  const root=buildGlassTower({officeFloors:1});
  try{
    const point=(root.userData.demoInteractables as TownInteractPoint[]).find(p=>p.id==='tower-0-无障碍卫生间')!;
    const door=point.doorRef!,pull=new THREE.Vector3();
    for(const t of [0,1]){
      door.applyOpenT(t,1);
      root.updateMatrixWorld(true);point.markerObject!.getWorldPosition(pull);
      expect(Math.abs(pull.x-door.worldX)).toBeLessThan(1.4);
      for(const face of [-1,1]){
        expect(interactionBlocked({x:door.worldX,y:2.2,z:door.worldZ+face*1.8},pull,
          root.userData.demoColliders,[door.collider!])).toBe(false);
      }
    }
  }finally{root.userData.disposePreview()}
});

it('mounts the lobby washbasins and mirrors on the partition with knee space below the bowls',()=>{
  const root=buildGlassTower({officeFloors:1});
  try{
    const lobby=root.getObjectByName('1F · 入口大堂')!;
    const mirrors=lobby.getObjectByName('洗手镜面') as THREE.InstancedMesh;
    expect(mirrors.count).toBe(5);
    for(let index=0;index<5;index++){
      const m=new THREE.Matrix4();mirrors.getMatrixAt(index,m);
      const mirror=new THREE.Vector3().setFromMatrixPosition(m);
      const accessible=mirror.x<20;
      const basin=pos(accessible?14.40:westWC+.40,0,mirror.z);
      const bounds=root.userData.demoColliders.find((c:{cx:number;cz:number})=>
        Math.abs(c.cx-basin.x)<.001&&Math.abs(c.cz-basin.z)<.001);
      expect(bounds.minY).toBeCloseTo(2*.71-.015);
      expect(bounds.maxY).toBeCloseTo(2*.84);
      expect((accessible?[2.55]:[3.45,4.85,10.25,11.65]).some(z=>Math.abs(z-mirror.z)<.01)).toBe(true);
      expect(mirror.x).toBeCloseTo(accessible?14.8-.104:westWC+.104);
    }
  }finally{root.userData.disposePreview()}
});

it.each(['studio','meeting'] as const)('walks from the 3F lift lobby to the terrace with every %s room shut',officeLayout=>{
  const root=buildGlassTower({officeFloors:2,officeLayout});
  try{
    createDemoPlans(root,root.name);
    const level=floorY(2),eye=new THREE.Vector3();
    const rooms=(root.userData.demoInteractables as TownInteractPoint[]).filter(
      p=>p.id?.startsWith('tower-2-') && /^(大会议室|项目会议室|研讨室|洽谈室)$/.test(p.label));
    expect(rooms).toHaveLength(officeLayout==='meeting'?4:3);
    const terrace=(root.userData.storefrontDoors as ProximityAutoDoor3D[]).find(d=>d.label==='露台入口')!;
    const hero=pos(9.1,level,5.15);
    for(const [x,z] of [[9.35,6.3],[9.35,31.7],[16,31.7],[16,officeFront+.32],[16,35.22],[1.2,35.22],[30,35.22],[16,35.22],[16,officeFront+.32],[16,31.7],[9.35,31.7],[9.35,6.3]]){
      const goal=pos(x,level,z),step=new THREE.Vector3();
      for(let tick=0;tick<800 && hero.distanceTo(goal)>.001;tick++){
        root.userData.updateInterior(hero,eye.copy(hero).addScalar(4),1/30);
        step.subVectors(goal,hero).clampLength(0,.14);
        hero.add(step);
        resolveTownWallCollisions(hero,.88,root.userData.demoColliders,hero.y);
      }
      expect(hero.distanceTo(goal),`walk to ${x},${z}`).toBeLessThan(.001);
      expect(ground(root,hero)).toBeCloseTo(level*2);
      if(z===officeFront+.32)expect(terrace.collider?.disabled).toBe(true);
      expect(rooms.every(p=>!p.doorRef?.openT)).toBe(true);
    }
    for(const room of rooms){
      const door=room.doorRef!,visitor=new THREE.Vector3(door.worldX+.95,door.worldY,door.worldZ);
      expect(room.markerObject?.name).toBe('门把手');
      const closed={x:door.worldX+.1,z:visitor.z};
      resolveTownWallCollisions(closed,.88,root.userData.demoColliders,visitor.y);
      expect(closed.x).toBeGreaterThan(door.worldX+.8);
      door.isOpen=true;
      for(let frame=0;frame<30;frame++)updateProximityAutoDoors3D([door],[visitor],1/30);
      for(let j=0;j<14;j++){
        const next=visitor.x-.18;
        visitor.x=next;
        resolveTownWallCollisions(visitor,.88,root.userData.demoColliders,visitor.y);
        expect(visitor.x).toBeCloseTo(next);
      }
    }
  }finally{root.userData.disposePreview()}
});

it('gives arrivals from both sides of each lift lobby directions to facilities on that floor',()=>{
  const root=buildGlassTower({officeFloors:3});
  try{
    for(const [i,name] of ['入口大堂','书廊与选物','办公','办公','办公'].entries()){
      const storey=root.getObjectByName(`${i+1}F · ${name}`)!;
      const front=storey.getObjectByName('候梯厅导视 · 正面')!,back=storey.getObjectByName('候梯厅导视 · 背面')!;
      expect(front.userData.routes).toEqual([{label:'客梯',turn:-1},{label:'卫生间',turn:2}]);
      const onward=back.userData.routes.map((r:{label:string})=>r.label);
      expect(onward).toEqual(i===0?['南街出口','咖啡吧']:i===1?['书廊','收银台']:[i===2?'公共露台':'文印','会议室']);
      for(const [face,arrival] of [[front,pos(13.4,floorY(i)+1.55,10)],[back,pos(8,floorY(i)+1.55,5.2)]] as const){
        const normal=face.getWorldDirection(new THREE.Vector3());
        const center=face.getWorldPosition(new THREE.Vector3());
        expect(normal.dot(arrival.clone().sub(center))).toBeGreaterThan(1);
        expect(interactionBlocked(arrival,center,root.userData.demoColliders)).toBe(false);
      }
    }
  }finally{root.userData.disposePreview()}
});


it.each(['studio','meeting'] as const)('connects the print room, both sides of meetings and all eight cubicles to the %s office lobby',officeLayout=>{
  const root=buildGlassTower({officeFloors:1,officeLayout});
  try{
    const {surfaces,areas:[area]}=createDemoPlans(root,root.name),base=floorY(2);
    const start=pos(16,base,6),p=floorPlan(2,officeLayout);
    function reaches(x:number,z:number,label:string){
      const goal=pos(x,base,z);
      const search=planDemoRoute(start,{model:root,area,surfaces,x:goal.x,y:goal.y,z:goal.z,outdoor:false,label});
      let result=search.next();while(!result.done)result=search.next();
      expect(result.value,label+' '+x+','+z).not.toBeNull();
    }
    for(const {name,north} of p.suites){
      const stallDoors=(root.userData.demoDoors as ProximityAutoDoor3D[]).filter(d=>d.id?.startsWith('tower-2-'+name+'-stall-'));
      expect(stallDoors).toHaveLength(4);
      expect(stallDoors.every(d=>d.mode==='manual'&&!d.isOpen)).toBe(true);
      for(let i=0;i<4;i++)reaches(width-1.23,north+(i+.5)*suiteLength/4,name+'厕位');
    }
    expect(p.doors.filter(d=>d.kind==='pantry').map(d=>d.label)).toEqual(['茶水间']);
    reaches(23.8,30.15,'茶水间取水');
    reaches(12.3,32.05,'窗边休息座');
    const printDoor=p.doors.find(d=>d.kind==='print')!;
    const printer=p.items.find(([kind])=>kind==='copier')!;
    expect(printDoor.label).toBe('文印室');expect(printer[1]).toBeLessThan(printDoor.x-1);
    reaches(printer[1],printer[2]+1.25,'文印室');
    for(const [,x,z,,d,angle] of p.items.filter(([kind])=>kind==='meeting')){
      for(const side of [-1,1]){
        const dist=d/2+1.43;
        reaches(x+(angle===90?side*dist:0),z+(angle===90?0:side*dist),'会议桌两侧');
      }
    }
    expect(area.floors[2].labels?.map(l=>l.text)).toEqual(expect.arrayContaining(['文印室','男卫生间','女卫生间','无障碍卫生间','团队工位']));
  }finally{root.userData.disposePreview()}
});
