import * as THREE from 'three';
import type {ActiveShadowLamp3D} from '../../../../src/world3d/dynamicSpriteShadow3D';
import {bakeIndoorLighting, type LitStorey} from '../indoorLighting';
import type {PlanWall} from '../plaza/walls';
import plan from './layout.json';
import {staffLamp} from './staffOffice';
import {restroomCeiling,roomLamp} from './restrooms';
import {group, opening, palette, type Rect, type StationShell} from './shell';

// A lamp needs solid slab above both of its mounting points. Keep fixtures
// out of the stair wells, lift shafts and the restricted staff office.
export function stationLighting(g:StationShell, streetShaft:Rect, platformShafts:Rect[], sanitaryFittings:THREE.Group) {
  const floors:LitStorey[]=[];
  const sanitaryRooms=plan.restrooms.map(r=>({minX:r.minX,maxX:r.maxX,minZ:Math.min(r.frontZ,r.backZ),maxZ:Math.max(r.frontZ,r.backZ)}));
  const streetWells=plan.entrances.map(e=>opening(plan.streetStair,e.z));
  const platformWells=plan.directions.map(e=>opening(plan.platformStair,e.z));
  for(const [parent,base,ceiling,openings,rows] of [
    [g.platform,plan.platformY,plan.hallY,[...platformWells,...platformShafts,streetShaft],[ -17,-9,9,17]],
    [g.hall,plan.hallY,plan.streetY,[...streetWells,streetShaft,plan.staff,...sanitaryRooms],[-17,-6,5,16]],
  ] as const){
    const lamps:LitStorey['lamps']=[];
    const fixtures=group(parent,'公区常亮灯带');
    const lensY=ceiling-.47;
    for(const z of rows)for(const x of [-26,-16,-6,4,14,24]){
      if(openings.some(r=>x+1.8>r.minX&&x-1.8<r.maxX&&z+.32>r.minZ&&z-.32<r.maxZ))continue;
      g.box(fixtures,x,lensY+.07,z,3.62,.16,.56,palette.steel);
      g.box(fixtures,x,lensY,z,3.44,.075,.42,palette.white,'light');
      lamps.push({x,y:lensY,z,type:'ceiling'});
    }
    if(parent===g.hall){
      lamps.push({...staffLamp,type:'ceiling'});
      for(const r of plan.restrooms){
        const {x,z}=roomLamp(r),h=base+restroomCeiling-.10;
        lamps.push({x,y:h,z,type:'ceiling'});
      }
    }
    for(let x=-28;x<32;x+=12)for(const side of [-1,1]){
      lamps.push({x,y:base+4.59,z:side*(22-.52),type:'sconce'});
    }
    const wells=parent===g.hall?streetWells:platformWells;
    for(const r of wells)for(const t of [.28,.70]){
      const x=THREE.MathUtils.lerp(r.minX,r.maxX,t);
      // Recessed guide lights below the inner handrail, aimed across the treads.
      const z=r.minZ+.13,y=ceiling-(ceiling-base)*t+.44;
      g.box(fixtures,x,y,z,1.15,.13,.06,palette.white,'light');
      lamps.push({x,y:y+.07,z:z+.07,type:'sconce'});
    }
    floors.push({base,ceiling,lamps,walls:[]});
  }
  for(const floor of floors){
    // Use the actual full-height station partitions, including the staff
    // office and both faces of the lift shafts, as light blockers.
    for(const c of g.colliders){
      if(c.disabled||c.minY===undefined||c.maxY===undefined||c.minY>floor.base+1.6||c.maxY<floor.base+3.6)continue;
      const w=c.maxX-c.minX,d=c.maxZ-c.minZ;
      if(Math.min(w,d)>.7||Math.max(w,d)<1.4)continue;
      const x=(c.minX+c.maxX)/2,z=(c.minZ+c.maxZ)/2;
      const wall:PlanWall=w>d?[c.minX,z,c.maxX,z,d,false,'']:[x,c.minZ,x,c.maxZ,w,false,''];
      floor.walls.push(wall);
    }
  }
  const materials:THREE.Material[]=[...g.litMaterials()];
  sanitaryFittings.traverse(o=>{
    if(o instanceof THREE.Mesh)materials.push(...(Array.isArray(o.material)?o.material:[o.material]));
  });
  const lighting=bakeIndoorLighting(g.root,materials,floors,plan.bounds,1.5);
  const p=new THREE.Vector3(),anchors=floors.map(f=>f.lamps.map(():ActiveShadowLamp3D=>({x:0,y:0,z:0,strength:.68,range:0})));
  const cell=5, cols=Math.ceil((plan.bounds.maxX-plan.bounds.minX)/cell),rows=Math.ceil((plan.bounds.maxZ-plan.bounds.minZ)/cell);
  const candidates=floors.map((floor,i)=>Array.from({length:cols*rows},(_,k)=>{
    const x=plan.bounds.minX+(k%cols+.5)*cell,z=plan.bounds.minZ+(Math.floor(k/cols)+.5)*cell;
    return floor.lamps.map((l,j)=>({lamp:anchors[i][j],d:(l.x-x)**2+(l.z-z)**2}))
      .sort((a,b)=>a.d-b.d).slice(0,8).map(candidate=>candidate.lamp);
  }));
  const streetLights:THREE.PointLight[]=[];
  g.street.traverse(obj=>{if(obj instanceof THREE.PointLight)streetLights.push(obj)});
  const last=new THREE.Matrix4().multiplyScalar(0);
  const update=()=>{
    lighting.update();
    if(last.equals(g.root.matrixWorld))return;
    last.copy(g.root.matrixWorld);const scale=g.root.getWorldScale(p).x;
    floors.forEach((floor,i)=>floor.lamps.forEach((lamp,j)=>{
      p.set(lamp.x,lamp.y,lamp.z).applyMatrix4(last);
      Object.assign(anchors[i][j],{x:p.x,y:p.y,z:p.z,range:(lamp.type==='sconce'?7:15)*scale});
    }));
  };
  update();
  return {...lighting,update,shadowLampsAt:(world:THREE.Vector3)=>{
    g.root.worldToLocal(p.copy(world));
    const floor=floors.findIndex(f=>p.y>=f.base-.18&&p.y<f.ceiling);
    if(floor<0)return streetLights.filter(l=>l.intensity>0).map(l=>{
      l.getWorldPosition(p);return {x:p.x,y:p.y,z:p.z,strength:Math.min(1,l.intensity/12),range:l.distance};
    });
    const col=Math.floor((p.x-plan.bounds.minX)/cell),row=Math.floor((p.z-plan.bounds.minZ)/cell);
    return col>=0&&col<cols&&row>=0&&row<rows?candidates[floor][row*cols+col]:[];
  }};
}
