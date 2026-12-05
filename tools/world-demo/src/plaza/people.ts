import * as THREE from 'three';
import { createNpcBillboard } from '../../../../src/world3d/townAssetLoader';
import type { TownInteractPoint } from '../../../../src/world3d/townTypes';
import { shoppingTraffic } from './shoppers';
import { PlazaGeometry,worldX,worldZ } from './geometry';
const directions=['down','right','up','left'] as const;
export type Person = [number,number,number,string,string];
export type Route = [string,string,[number,number][]];

export function populate(g:PlazaGeometry,people:Person[],routes:Route[],points:TownInteractPoint[],checkout:boolean){
  const actors:THREE.Mesh[]=[],updates:((dt:number)=>void)[]=[];
  const spawn=(name:string,x:number,z:number,sprite:string,height=2.7)=>{
    const mesh=createNpcBillboard('/sprites/people/'+sprite+'.png',worldX(x),-7.985,worldZ(z),height);
    mesh.name=name;mesh.userData.facing='down';mesh.userData.pose='idle0';actors.push(mesh);g.root.add(mesh);return mesh;
  };

  for(const [i,[x,z,angle,role,label]] of people.entries()){
    if(role!=='staff')continue;
    if(!checkout&&label.startsWith('生鲜超市')&&/人工|自助|付款|扫码/.test(label))continue;
    if(/传菜$|试穿协助$/.test(label))continue; // These employees take the marked service paths.
    const sprite=(/热厨|烘焙|加工|出餐|备料/.test(label)?'chef':/收书|验货|验收/.test(label)?'em_deliveryman':i%2?'clerk':'cable_club_receptionist');
    const mesh=spawn(label,x,z,sprite,3.15),dir=['right','down','left','up'][(Math.round(angle/90)+4)%4];
    mesh.userData.facing=dir;
    const [name,job]=label.split(' · '),id='plaza-staff-'+i;
    points.push({id,townName:'下沉商业广场',kind:'npc_chat',label,x:worldX(x),y:-8,z:worldZ(z),markerY:-8+2.12,radius:4.95,hint:label,
        npcProfile:{id,name:job,role:job,sprite:'/sprites/people/'+sprite+'.png',greeting:'欢迎来到'+name+'。这里是'+job+'的位置。',chatLines:[name+'的入口朝向庭院环廊。'],battleSpecies:'',canBattle:false}});
  }
  for(const name of new Set(routes.map(r=>r[0]))){
    const branches=routes.filter(r=>r[0]===name&&r[1]!=='#137b70');
    if(!branches.length)continue;
    const trail:[number,number][]=[];
    const returnPath=branches.find(([,color])=>color==='#66539a');
    for(const [,color,path] of branches){
      if(color==='#66539a')continue;
      const leg=returnPath?[...path,...returnPath[2].slice(1)]:path;
      trail.push(...leg,...leg.slice(0,-1).reverse());
    }
    const route=trail.filter((v,i)=>!i||v[0]!==trail[i-1][0]||v[1]!==trail[i-1][1]);
    const mesh=spawn(name+' · 巡店服务员',...route[0],'clerk');
    let at=1,wait=1,elapsed=0;
    updates.push(dt=>{
      if(wait>0){wait-=dt;mesh.userData.pose='idle0';return}
      const [x,z]=route[at],dx=worldX(x)-mesh.position.x,dz=worldZ(z)-mesh.position.z,dist=Math.hypot(dx,dz),step=Math.min(dist,dt*1.7);
      if(dist>.0001){mesh.position.x+=dx/dist*step;mesh.position.z+=dz/dist*step}
      elapsed+=dt;
      const dir=Math.abs(dx)>Math.abs(dz)?(dx>0?'right':'left'):(dz>0?'down':'up');
      mesh.userData.facing=dir;mesh.userData.pose=String(Math.floor(elapsed*5)%2);
      if(dist<=step+.001){at=(at+1)%route.length;wait=.65}
    });
  }
  updates.push(...shoppingTraffic(g,spawn,checkout));
  g.root.userData.demoNpcs=actors;
  const eye=new THREE.Vector3();
  return (dt:number,camera:THREE.Vector3)=>{
    for(const update of updates)update(dt);
    g.root.worldToLocal(eye.copy(camera));
    for(const mesh of actors){
      if(!mesh.visible)continue;
      const yaw=Math.atan2(eye.x-mesh.position.x,eye.z-mesh.position.z);
      mesh.rotation.y=yaw;
      const data=mesh.userData;
      const index=(directions.indexOf(data.facing)-Math.round(yaw/(Math.PI/2))+4)%4;
      const material=mesh.material as THREE.MeshBasicMaterial;
      material.map=data.walkFrames[directions[index]+'_'+data.pose]??material.map;
    }
  };
}
