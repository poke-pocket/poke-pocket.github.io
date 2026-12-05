import * as THREE from 'three';
import {addPublicRestroom, type RestroomFitting} from '../plaza/publicRestroom';
import type {TownCollider} from '../../../../src/world3d/townTypes';
import type {PlazaGeometry} from '../plaza/geometry';
import {group, palette, type StationShell} from './shell';
import plan from './layout.json';

export const restroomCeiling=5.12;
export const roomLamp=(r:typeof plan.restrooms[number])=>({x:(r.minX+r.maxX)/2,z:(r.frontZ+r.backZ)/2});

export function passengerRestrooms(g:StationShell,geometry:PlazaGeometry) {
  const bank=group(g.hall,'付费厅旅客卫生间'), y=plan.hallY,t=.22;
  const fittings=group(bank,'卫生间门与洁具');
  fittings.scale.setScalar(2);
  const leaf=new THREE.MeshLambertMaterial({color:0x839d91});
  const cameraWalls:TownCollider[]=[];
  const rooms=plan.restrooms.map(r=>{
    const {minX,maxX,doorX,frontZ,backZ,doorWidth}=r;
    const {x:cx,z:cz}=roomLamp(r),depth=Math.abs(backZ-frontZ),side=Math.sign(backZ);
    const room=group(bank,r.label),front=group(room,'入口门墙'),doorHeight=4.46,height=restroomCeiling;
    function wall(x:number,z:number,w:number,d:number,bottom=y,top=y+height,parent=room) {
      const part=group(parent,'卫生间隔墙');
      cameraWalls.push(g.solid(part,x,bottom,z,w,top-bottom,d,palette.cream,false,'tiles'));
      g.cutaway(part,x,bottom,z,w,top-bottom,d);
    }
    // The neighbouring room contributes its shared west partition; the station itself closes the east side.
    wall(minX,cz,t,depth);
    wall(cx,backZ,maxX-minX,t);
    for(const [a,b] of [[minX,doorX-doorWidth/2],[doorX+doorWidth/2,maxX]])
      wall((a+b)/2,frontZ,b-a,t,y,y+height,front);
    wall(doorX,frontZ,doorWidth,t,y+doorHeight,y+height,front);
    const lid=group(room,'卫生间吊顶');
    g.box(lid,cx,y+height,cz,maxX-minX,.13,depth,palette.cream,'tiles');
    g.cutaway(lid,cx,y+height,cz,maxX-minX,.13,depth);
    g.box(lid,cx,y+height-.05,cz,1.62,.06,1.12,palette.steel);
    g.box(lid,cx,y+height-.10,cz,1.50,.055,1.00,palette.white,'light');

    const angle=side<0?0:180,backFace=backZ-side*t/2;
    const basinX=minX+1.82,wcX=maxX-1.58;
    const fittingsInMetres:RestroomFitting[]=[
      ['sink',basinX/2,(backFace-side*.48)/2,.77,.48,angle],
      ['toilet',wcX/2,(backFace-side*.78)/2,.62,.78,angle],
    ];
    if(r.id==='accessible'){
      for(const x of [wcX-.97,wcX+.89]){
        fittingsInMetres.push(['rail',x/2,(backFace-side*.91)/2,.055,.86]);
        g.box(room,x,y+1.48,backFace-side*.065,.25,.36,.13,palette.steel);
        g.box(room,x,y+1.60,backFace-side*.15,.14,.15,.20,palette.ink);
      }
      g.box(room,wcX+1.04,y+.28,backFace-side*.035,.047,1.8,.045,0xb34d40);
      g.box(room,wcX+1.04,y+.26,backFace-side*.046,.23,.09,.05,0xb34d40);
    }
    const result=addPublicRestroom(geometry,{id:'metro-wc-'+r.id,label:r.label,base:y/2,
      door:{x:doorX/2,z:frontZ/2,w:doorWidth/2,pocket:1},fittings:fittingsInMetres,material:leaf,parent:fittings});
    cameraWalls.push(result.door.collider!);
    const sliding=result.point.pickObjects![0] as THREE.Group;
    const panel=sliding.getObjectByName('门扇')!;
    const skin=group(sliding,'门板视线遮挡');skin.add(panel);
    g.cutaway(skin,doorX,y,frontZ,doorWidth,doorHeight,.12);
    g.sign(front,r.label,doorX,y+4.78,frontZ-side*(t/2+.012),r.id==='accessible'?3.32:2.25,.50,side<0?0:Math.PI);
    return {...result,r,lid,front,skin};
  });
  // The main entrance faces the ticket line. Passengers turn to reach the opaque private doors.
  const edge=plan.restrooms.find(r=>r.id==='women')!;
  g.sign(bank,'← 卫生间  ♿',edge.minX-t/2-.012,y+3.24,(edge.frontZ+edge.backZ)/2,3.80,.79,-Math.PI/2);
  const guide=group(g.hall,'卫生间入口指引');
  g.box(guide,12.6,y+3.94,0,.18,.72,4.62,palette.ink);
  g.sign(guide,'↑ 卫生间  ♿',12.50,y+4.30,0,4.40,.62,-Math.PI/2);
  for(const z of [-1.56,1.56])g.box(guide,12.6,y+4.66,z,.09,1.10,.09,palette.steel);
  g.cutaway(guide,12.6,y+3.94,0,.18,1.82,4.62);
  (g.root.userData.demoDoors??=[]).push(...rooms.map(v=>v.door));
  g.root.userData.demoInteractables.push(...rooms.map(v=>v.point));
  let withinRoom=false;
  function updateView(actor:THREE.Vector3,eye:THREE.Vector3){
    withinRoom=false;
    for(const {r,lid,front,skin} of rooms){
      const side=Math.sign(r.backZ);
      const inside=actor.y>=y-.15&&actor.y<y+restroomCeiling&&actor.x>r.minX&&actor.x<r.maxX&&
        (actor.z-r.frontZ)*side>0&&(actor.z-r.backZ)*side<0;
      front.visible=true;
      if(!inside)continue;
      withinRoom=true;
      lid.visible=eye.y<y+restroomCeiling-.18&&eye.x>r.minX&&eye.x<r.maxX&&
        (eye.z-r.frontZ)*side>0&&(eye.z-r.backZ)*side<0;
      // Retain the handle for interaction when its pocket door lies between the camera and the player.
      if((eye.z-r.frontZ)*side<0){front.visible=false;skin.visible=false;}
    }
  }
  return {fittings,cameraWalls,updateView,inside:()=>withinRoom};
}
