import {Mesh,Object3D,PlaneGeometry,Vector3} from 'three';
import {studyChairSeat} from '../../../src/world3d/interiors/studyChair3D';
import type {StudyComputerKind} from '../../../src/world3d/interiors/studyComputer3D';
import type {DemoSeat} from './demoSeats';
import type {TownCollider} from '../../../src/world3d/townTypes';

export interface StudyStation {
  id:string; label:string; device:Object3D; screen:Mesh<PlaneGeometry>; seat:DemoSeat;
  deskCollider?:TownCollider;
}

export function studyStations(model:Object3D):StudyStation[]{
  const result:StudyStation[]=[];
  model.updateWorldMatrix(true,true);
  model.traverse(device=>{
    const kind=device.userData.studyComputer as StudyComputerKind|undefined;
    if(!kind)return;
    const desk=device.parent,screen=device.getObjectByName('Study_display_glass');
    if(!desk||!(screen instanceof Mesh)||!(screen.geometry instanceof PlaneGeometry))return;
    const deviceLabel=kind==='laptop'?'笔记本电脑':'台式电脑';
    const officeSeat:DemoSeat|undefined=desk.userData.computerSeat;
    if(officeSeat){
      result.push({id:desk.userData.computerId,label:'办公'+deviceLabel,device,screen,
        deskCollider:desk.userData.deskCollider,seat:officeSeat});
      return;
    }
    const local=(x:number,y:number,z:number)=>model.worldToLocal(desk.localToWorld(new Vector3(x,y,z)));
    const chair=local(studyChairSeat.x,studyChairSeat.y,studyChairSeat.z),front=local(studyChairSeat.x,0,1.06);
    const outward=front.clone().sub(local(studyChairSeat.x,0,0)).setY(0).normalize();
    const approach=front.addScaledVector(outward,1.05/model.scale.x);
    const room=desk.userData.computerRoom;
    const id=room?'desk-pc-'+room:'desk-pc-'+[chair.x,chair.y,chair.z].map(n=>n.toFixed(2)).join(',');
    const label=(room?room+' 室':'')+deviceLabel;
    result.push({id,label,screen,device,deskCollider:desk.userData.deskCollider,
      seat:{id,label,x:chair.x,y:chair.y,z:chair.z,facing:Math.atan2(-outward.x,-outward.z),
        approachX:approach.x,approachZ:approach.z}});
  });
  return result;
}
