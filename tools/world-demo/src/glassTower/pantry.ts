import {prepareOfficeFixture} from './fixtureMaterials';
import type {Group} from 'three';
import type {ProximityAutoDoor3D,TownInteractPoint} from '../../../../src/world3d/townTypes';
import {createCountertopAppliance} from '../../../../src/world3d/interiors/countertopAppliances3D';
import {kitchenModule} from '../gallery/fittings';
import type {PlazaGeometry} from '../plaza/geometry';

export function addPantryCounter(g:PlazaGeometry,parent:Group,base:number,x:number,z:number,w:number,d:number,
  doors:ProximityAutoDoor3D[],points:TownInteractPoint[]){
  const scale=.62, top=1.38*scale;
  let left=x-w/2;
  for(const [i,kind] of (['sink','prep','prep','fridge'] as const).entries()){
    const width=kind==='fridge'?.8:(w-.8)/3,centre=left+width/2;
    left+=width;
    const {group,parts}=kitchenModule(kind,width/scale,d/scale);group.scale.setScalar(scale);
    group.position.set(centre,base,z);group.name='茶水间 · '+kind;prepareOfficeFixture(g.root,group);parent.add(group);
    const height=kind==='fridge'?3*scale:top;
    const collider=g.block(centre,base,z,width,height,d),lid=g.slab('家具承载面',centre,base+height,z,width,d,g.stone,parent,.02);
    lid.visible=false;lid.userData.furnitureGround=true;
    const px=g.worldX(centre),py=base*2,pz=g.worldZ(z+d/2+.10),label=kind==='fridge'?'茶水间冰箱':'茶水间地柜';
    const refs=parts.map((part,j)=>{
      const door:ProximityAutoDoor3D={id:'pantry-'+base+'-'+i+'-'+j,label,mode:'manual',interactionKind:kind==='fridge'?'fridge':'cabinet',
        worldX:px,worldY:py,worldZ:pz,triggerRadius:2.9,openT:0,applyOpenT:part.move};
      doors.push(door);return {door,handle:part.handle,label:part.label};
    });
    if(refs.length){
      refs[0].door.furnitureParts=refs;
      points.push({id:'pantry-'+base+'-'+i,townName:'现代玻璃大楼',kind:'building_door',label,hint:'打开',doorRef:refs[0].door,
        x:px,y:py,z:pz,radius:2.9,pickObjects:parts.map(p=>p.object),furnitureBody:{object:group,collider}});
    }
    if(kind==='prep'){
      const appliance=createCountertopAppliance(i===1?'coffee-maker':'microwave',i===1?0x64817b:0xc9d0cb);
      const size=i===1?.57:.54;appliance.scale.setScalar(size);appliance.position.set(centre,base+top,z);prepareOfficeFixture(g.root,appliance);parent.add(appliance);
      g.block(centre,base+top,z,i===1?.42:.62,i===1?.48:.32,i===1?.37:.42);
    }
  }
}

