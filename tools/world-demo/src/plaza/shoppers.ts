import * as THREE from 'three';
import { B1, PlazaGeometry, worldX, worldZ } from './geometry';
import { pedestrianPaths,type Bounds,type Place } from './walking';
import { propGeometry } from './voxelFixtures';
import { getSharedIndoorLitVoxelMaterial } from '../../../../src/world3d/voxelMesher3D';
import { getNpcWalkSpriteFrames } from '../../../../src/data/worldTextures3D';
import { resolveTownWallCollisions, type ProximityAutoDoor3D } from '../../../../src/world3d/townTypes';
import { escalatorHeight } from './transit';

type Visit={shop:string,door:Place,area:Bounds,look:Place,pay:Place,facing:string,collect?:Place};
const visits:Visit[]=[
  {shop:'生鲜超市',door:[30,51.625],area:[12,4,30,72],look:[24.8,49.05],pay:[23.48,23.5],facing:'up'},
  {shop:'书店',door:[78,38.95],area:[78,4,95.9,72],look:[86.85,27.45],pay:[80.45,35.45],facing:'up'},
  {shop:'面包店',door:[35.6,20],area:[30,9.8,42,20],look:[33.13,13.04],pay:[39.73,19.09],facing:'up'},
  {shop:'熟食店',door:[57.95,20],area:[52,9.8,64,20],look:[53.45,13.39],pay:[55.68,13.39],collect:[58,13.39],facing:'up'},
  {shop:'家庭餐厅',door:[71.2,20],area:[64,9.8,78,20],look:[76.1,15.575],pay:[72.93,18.49],facing:'right'},
  {shop:'户外用品店',door:[36.7,56],area:[30,56,44,66],look:[31.32,63.16],pay:[39.86,61.58],facing:'right'},
  {shop:'花店',door:[60.8,56],area:[56,56,66,64],look:[57.85,59.85],pay:[56.97,62.97],collect:[59.02,62.97],facing:'down'},
  {shop:'咖啡店',door:[72.25,56],area:[66,56,78,64],look:[75.25,59.5],pay:[68.65,62.74],collect:[72.08,62.74],facing:'down'},
];
type Stop={pos:Place,activity:string,pause:number,face?:string,level?:'street'|'belt'};
const ring:Bounds=[30,20,78,56];
type Spawn=(label:string,x:number,z:number,sprite:string)=>THREE.Mesh;

export function shoppingTraffic(g:PlazaGeometry,spawn:Spawn,checkout:boolean){
  const doors=(g.root.userData.storefrontDoors as ProximityAutoDoor3D[]).map(d=>d.collider!);
  const path=pedestrianPaths(g.colliders.filter(c=>!doors.includes(c)));
  const sprites=['beauty','youngster','bill','daisy','boy','camper','cooltrainer_f','balding_man'];
  const bags=propGeometry('shoppingBag',0);
  return visits.map(({shop,door,area,look,pay,collect,facing},i)=>{
    const stops:Stop[]=[];
    function leg(from:Place,to:Place,bounds:Bounds,activity:string,pause=0,face?:string){
      const trail=path(from,to,bounds);
      for(const pos of trail)stops.push({pos,activity,pause:0});
      Object.assign(stops[stops.length-1],{pause,face});
    }
    const market=shop==='生鲜超市',buy=!market||checkout;
    const exit:Place=market?[30,buy?24.5:46.82]:door;
    const up:Place=[53.5,44.75],down:Place=[53.5,46.5];
    leg(down,door,ring,'前往商铺');
    leg(door,look,area,'选购',shop==='家庭餐厅'?14:4+i*.53);
    if(buy)leg(look,pay,area,'结账',2.8+i*.12,facing);
    if(collect)leg(pay,collect,area,'取货',2,facing);
    leg(collect??(buy?pay:look),exit,area,'离店');
    leg(exit,up,ring,'前往出口');
    const street:Place=[67.5+i*.28,60+i*.45];
    for(const [pos,activity,level,pause] of [
      [[66.5,44.655],'上行','belt',0],[[68.4,44.655],'离场','street',0],
      [[68.4,52],'离场','street',0],[street,'离场','street',0],
      [street,'场外','street',9+i],[[68.4,52],'到访','street',0],
      [[68.4,46.585],'到访','street',0],[[66.5,46.585],'到访','street',0],
      [[53.5,46.585],'下行','belt',0],
    ] as [Place,string,Stop['level'],number][])stops.push({pos,activity,level,pause});
    // Seed different points on the visit so the opening scene already has customers
    // browsing and moving, with only one visitor at a given shop's till.
    const browse=stops.findIndex(s=>s.activity==='选购'&&s.pause>0);
    let at=i%3===0?browse:i%3===1?Math.max(1,browse-2):stops.findIndex(s=>s.activity==='前往出口');
    const initial=stops[at].pos,mesh=spawn(shop+' · 顾客',...initial,sprites[i]);
    const data=mesh.userData;data.shop=shop;data.purchases=0;data.departures=0;data.role='customer';
    const bag=new THREE.Mesh(bags,getSharedIndoorLitVoxelMaterial());
    bag.name='手提购物袋';bag.scale.set(.44,.57,.21);bag.position.set(.56,.44,.07);bag.visible=false;
    mesh.add(bag);
    let wait=0,frame=0,dir='down';
    const update=(dt:number)=>{
      const stop=stops[at];data.activity=stop.activity;mesh.visible=stop.activity!=='场外';

      if(wait>0){
        wait=Math.max(0,wait-dt);data.facing=dir;data.pose='idle0';
        if(wait===0){
          if(stop.activity==='结账')data.purchases++;
          if((stop.activity==='取货'||(stop.activity==='结账'&&!collect))&&shop!=='家庭餐厅')bag.visible=true;
          if(stop.activity==='场外'){
            bag.visible=false;
            data.walkFrames=getNpcWalkSpriteFrames('/sprites/people/'+sprites[(i+data.departures*3)%sprites.length]+'.png');
          }
          at=(at+1)%stops.length;
        }
        return;
      }
      const dx=worldX(stop.pos[0])-mesh.position.x,dz=worldZ(stop.pos[1])-mesh.position.z,dist=Math.hypot(dx,dz);
      const stride=Math.min(dist,dt*(stop.level==='belt'?1.7:2.35+.11*(i%4)));
      if(dist>.0001){
        const next={x:mesh.position.x+dx/dist*stride,z:mesh.position.z+dz/dist*stride};
        const probe={...next};resolveTownWallCollisions(probe,.35,doors,mesh.position.y);
        if(Math.hypot(probe.x-next.x,probe.z-next.z)>.001){data.pose='idle0';return}
        mesh.position.x=next.x;mesh.position.z=next.z;
        dir=Math.abs(dx)>Math.abs(dz)?(dx>0?'right':'left'):(dz>0?'down':'up');
        frame+=dt;data.facing=dir;data.pose=stop.level==='belt'?'idle0':String(Math.floor(frame*5)%2);
      }
      mesh.position.y=.015+2*(stop.level==='street'?0:stop.level==='belt'?escalatorHeight(50+mesh.position.x/2):B1);
      if(dist<=stride+.001){
        if(stop.face)dir=stop.face;
        if(stop.activity==='场外')data.departures++;
        wait=stop.pause*(stop.activity==='选购'?(1+(data.departures%3)*.12):1);
        if(!wait)at=(at+1)%stops.length;
      }
    };
    update(0);return update;
  });
}
