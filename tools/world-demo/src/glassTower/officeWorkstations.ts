import {prepareOfficeFixture} from './fixtureMaterials';
import {Group,Mesh,Matrix4,Vector3} from 'three';
import {createStudyChair,studyChairSeat} from '../../../../src/world3d/interiors/studyChair3D';
import {furnishingSample} from '../seededFurnishing';
import {createStudyComputer,workstationFinishes} from '../../../../src/world3d/interiors/studyComputer3D';
import {registerDemoSeat,type DemoSeat} from '../demoSeats';
import {FittedProps} from '../plaza/voxelFixtures';
import type {PlazaGeometry} from '../plaza/geometry';

export interface OfficeWorkstation {x:number; z:number; angle:0|180; id:string}
export const benchDesk={width:1.6,depth:.78,height:.74};

/** Back-to-back bench desks in plan metres. The aisle is on the +Z side at 0°. */
export function addOfficeStations(g:PlazaGeometry,parent:Group,base:number,seats:readonly OfficeWorkstation[]) {
  const {width,depth,height}=benchDesk, chairZ=.75, chairScale=.80, pcScale=.40;
  const screens=new Set<string>(),props=new FittedProps();
  for(const [index,{x,z,angle,id}] of seats.entries()){
    const sign=angle===0?1:-1, rotation=angle*Math.PI/180;
    const desk=new Group();
    desk.name='办公工位';desk.position.set(x,base,z);desk.rotation.y=rotation;
    function part(name:string,dx:number,y:number,dz:number,w:number,h:number,d:number,color:number){
      g.part(name,x+sign*dx,base+y,z+sign*dz,w,h,d,color,rotation,false,parent);
    }
    const worktop=g.slab('办公桌面',x,base+height,z,width-.012,depth-.012,g.stone,parent,.030);
    // The raycast uses the same surface as the wood edging. Accessory geometry stays off the floor map.
    worktop.visible=false;worktop.userData.furnitureGround=true;
    part('办公桌饰面',0,height-.032,0,width-.012,.029,depth-.012,0xb79c76);
    part('办公桌饰面',0,height-.003,0,width-.014,.003,depth-.014,0xe0d5ba);
    const frame=0x687474,graphite=0x434f50;
    for(const side of [-1,1]){
      part('办公桌架',side*(width/2-.11),.015,0,.055,.665,.075,frame);
      part('办公桌架',side*(width/2-.11),0,0,.075,.035,.62,graphite);
    }
    part('办公桌架',0,.663,0,width-.15,.045,.065,frame);
    part('桌下线槽',0,.555,-depth*.35,width-.19,.075,.12,graphite);
    part('桌面线孔',.45,height,-depth*.37,.105,.006,.045,graphite);
    const screenZ=z-sign*depth/2,screenKey=x.toFixed(3)+'/'+screenZ.toFixed(3);
    if(!screens.has(screenKey)){
      screens.add(screenKey);
      part('卡座吸音屏',0,height+.04,-depth/2,width-.030,.39,.035,0x849a91);
      part('卡座屏封边',0,height+.43,-depth/2,width-.030,.012,.038,0x627c71);
      for(const dx of [-.51,.51])part('屏风夹座',dx,height-.045,-depth/2,.039,.14,.059,graphite);
      g.block(x,base+height,screenZ,width-.03,.442,.038);
    }

    const chair=createStudyChair({frame:'mesh',finish:index%4===1?'moss':'slate',arms:true,highBack:false});
    chair.position.set(0,0,chairZ);chair.scale.setScalar(chairScale);
    const sample=(key:string)=>furnishingSample(id,key);
    const offset=(key:string,span:number)=>(sample(key)-.5)*2*span;
    const finish=(key:string)=>Math.floor(sample(key)*workstationFinishes.length);
    const laptop=sample('portable')<.24;
    const layout={keyboard:finish('keycaps'),mouse:finish('mouse finish'),notebook:finish('enamel'),
      screenX:offset('stand',.23),screenZ:offset('screen depth',.06),screenYaw:offset('screen angle',.14),
      keyX:offset('typing centre',.15),keyZ:offset('typing depth',.11),keyYaw:offset('typing angle',.15),
      mouseX:0,mouseZ:offset('mouse depth',.17),mouseYaw:offset('mouse angle',.25)};
    const mouseSide=sample('left handed')<.15?-1:1;
    // Measure from the keyboard edge so independent angles leave room for the mouse.
    layout.mouseX=layout.keyX-.13+mouseSide*(.78+.17*sample('mouse reach'))-.637;
    const pc=createStudyComputer(laptop?'laptop':'monitor',undefined,layout);
    pc.position.set(laptop?layout.screenX*.49:0,height,laptop?layout.keyZ*.55:0);
    pc.rotation.y=laptop?offset('notebook angle',.23):0;pc.scale.setScalar(pcScale);
    const tower=pc.getObjectByName('Study_tower');
    if(tower){
      tower.position.set(.49/pcScale,.065/pcScale-height/pcScale,-.12/pcScale);
      tower.scale.setScalar(1.4);
      part('主机托架',.49,.04,-.12,.24,.025,.38,frame);
    }
    pc.updateMatrixWorld(true);
    const casing=pc.getObjectByName('Study_display_lid')!.children[0] as Mesh;
    const yaw=laptop?pc.rotation.y:layout.screenYaw;
    casing.geometry.computeBoundingBox();
    const localBounds=casing.geometry.boundingBox!.clone().applyMatrix4(new Matrix4().makeRotationY(-yaw).multiply(casing.matrixWorld));
    const centre=localBounds.getCenter(new Vector3()).applyAxisAngle(new Vector3(0,1,0),yaw);
    const size=localBounds.getSize(new Vector3());
    g.block(x+sign*centre.x,base+localBounds.min.y,z+sign*centre.z,size.x,size.y,size.z,rotation+yaw);
    desk.add(pc,chair);parent.add(desk);
    if(index%5===2){
      part('工位花盆',-.57,height,-.11,.17,.15,.17,0xb58767);
      part('花盆土面',-.57,height+.15,-.11,.15,.008,.15,0x635847);
      props.place('sedge',x-sign*.57,base+height+.153,z-sign*.11,.23,.19,.22,rotation);
    }else if(index%3===1){
      part('笔记簿封皮',-.54*mouseSide,height,.13,.23,.017,.28,0x507a75);
      part('笔记簿页芯',-.54*mouseSide,height+.017,.13,.22,.013,.27,0xe3dcc6);
      part('签字笔',-.47*mouseSide,height+.031,.13,.013,.012,.15,graphite);
    }
    prepareOfficeFixture(g.root,desk);
    desk.userData.deskCollider=g.block(x,base,z,width-.012,height,depth-.012);
    const seatHeight=studyChairSeat.y*chairScale,seatDepth=.46,seatCenter=z+sign*chairZ;
    g.block(x,base,seatCenter,.58,seatHeight,seatDepth);
    const cushion=g.slab('工位椅坐面',x,base+seatHeight,seatCenter,.51,.40,g.stone,parent,.02);
    cushion.visible=false;cushion.userData.furnitureGround=true;
    const seat:DemoSeat={id:'office-chair-'+id,label:'工位椅',pickObject:chair,x:g.worldX(x),z:g.worldZ(seatCenter),y:2*(base+seatHeight),
      facing:rotation+Math.PI,approachX:g.worldX(x),
      get approachZ(){return g.worldZ(seatCenter)+sign*(.65+1.05/g.root.scale.x)}};
    registerDemoSeat(g.root,seat);
    desk.userData.computerSeat=seat;desk.userData.computerId='office-pc-'+id;
  }
  props.finish(parent);
}
