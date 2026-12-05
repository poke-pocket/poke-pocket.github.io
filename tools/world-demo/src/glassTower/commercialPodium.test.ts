import {afterAll,beforeAll,describe,expect,it,vi} from 'vitest';
import * as THREE from 'three';
import {buildGlassTower} from '../glassTower';
import {createDemoPlans, restrictedCredentialFloor} from '../demoFloorPlans';
import {sceneCredentials} from '../sceneCredentials';
import {worldX,worldZ} from '../plaza/geometry';
import {planDemoRoute} from '../demoNavigation';
import {canUseBuildingDoor,resolveTownWallCollisions,type ProximityAutoDoor3D} from '../../../../src/world3d/townTypes';
import {updateProximityAutoDoors3D} from '../../../../src/utils/architecturalBuildings3D';
import {tenants} from './podiumFurnishings';
import {podiumBounds} from './commercialPodium';
import {depth,streetEntries} from './plan';
import {applyBuildingParking,parkingTargets,planBuildingParking} from '../buildingParking';

describe('glass tower street-level retail podium',()=>{
  let root:THREE.Group,plans:ReturnType<typeof createDemoPlans>,doors:ProximityAutoDoor3D[];
  beforeAll(()=>{
    vi.stubGlobal('document',{createElement:()=>({getContext:()=>null})});
    root=buildGlassTower({officeFloors:1});plans=createDemoPlans(root,root.name);doors=root.userData.demoDoors;
  });
  afterAll(()=>{root?.userData.disposePreview();vi.unstubAllGlobals()});

  it('takes the full plaza footprint and connects the entrance through both wings to the core',()=>{
    const area=plans.areas[0];
    expect(podiumBounds).toEqual({minX:-100,maxX:100,minZ:-76,maxZ:76});
    expect(area.bounds).toEqual({...podiumBounds,maxZ:84});
    expect(area.floors[1].bounds!.maxZ).toBeLessThan(depth+1);
    expect(area.floors[0].labels?.map(l=>l.text)).toEqual(expect.arrayContaining(tenants.map(t=>t.name)));
    // Start on the exterior apron at the same spawn point the Demo uses.
    for(const [x,z] of [[50,48.3],[49,40],[27.7,60],[72.3,60],[50,66]]){
      const route=planDemoRoute({x:0,y:0,z:82},{x:worldX(x),y:0,z:worldZ(z),label:'目的地',
        outdoor:false,model:root,area,surfaces:plans.surfaces});
      let result=route.next();while(!result.done)result=route.next();
      expect(result.value,'route to '+x+','+z).not.toBeNull();
    }
  });

  it('opens the public shop doors on approach and keeps back-of-house doors locked',()=>{
    const publicDoors=doors.filter(d=>d.id?.startsWith('podium-auto-'));
    expect(publicDoors.length).toBe(tenants.length+streetEntries.length);
    const destination=publicDoors.find(d=>d.label===tenants[0].name)!;
    const actor=new THREE.Vector3(destination.worldX+1,0,destination.worldZ);
    for(let i=0;i<60;i++)updateProximityAutoDoors3D(publicDoors,[actor],1/60);
    expect(destination.collider?.disabled).toBe(true);
    expect(publicDoors.filter(d=>d.collider?.disabled).length).toBe(1);
    expect(doors.filter(d=>d.id?.startsWith('podium-staff-')).every(d=>!canUseBuildingDoor(d))).toBe(true);
  });

  it('mounts the arcade letters on a continuous stone face above the clear entrance canopy',()=>{
    root.updateMatrixWorld(true);
    const letters=root.getObjectByName('汐岸商廊')!;
    const stone=root.getObjectByName('临街石材墙带')!;
    const canopy=root.getObjectByName('南街主入口雨棚')!;
    const door=root.getObjectByName('南街主入口自动门')!;
    const lettering=new THREE.Box3().setFromObject(letters);
    const shelter=new THREE.Box3().setFromObject(canopy);
    const opening=new THREE.Box3().setFromObject(door);
    const centre=lettering.getCenter(new THREE.Vector3());
    expect(shelter.max.y).toBeLessThan(lettering.min.y);
    const leaf=door.children.find(child=>child.getObjectByName('自动门玻璃'))!;
    expect(shelter.min.y).toBeGreaterThan(new THREE.Box3().setFromObject(leaf).max.y);
    expect(shelter.max.z).toBeGreaterThan(opening.max.z+2);
    const ray=new THREE.Raycaster(undefined,new THREE.Vector3(0,0,-1));
    for(const x of [opening.min.x-1,opening.min.x+.05,centre.x,opening.max.x-.05,opening.max.x+1]){
      for(const y of [lettering.min.y-.03,lettering.max.y+.03]){
        ray.ray.origin.set(x,y,lettering.max.z+1);
        expect(ray.intersectObject(stone)[0]?.point.z).toBeCloseTo(lettering.min.z,4);
      }
    }
    const bottom=new THREE.Vector3(centre.x,lettering.min.y,lettering.min.z);
    for(const side of [-5,0,5]){
      const eye=new THREE.Vector3(centre.x+side,3.2,opening.max.z+10);
      ray.set(eye,bottom.clone().sub(eye).normalize());
      ray.far=eye.distanceTo(bottom);
      expect(ray.intersectObject(canopy,true)).toHaveLength(0);
    }
  });

  it('refits a renamed entrance in place and releases the previous casting',()=>{
    const sign=root.getObjectByName('汐岸商廊') as THREE.Mesh;
    const previous=sign.geometry,dispose=vi.fn(),material=sign.material;
    previous.addEventListener('dispose',dispose);
    const text='汐岸商业街 RIVERSIDE MARKET';
    try{
      root.userData.setArcadeEntranceText(text);
      expect(root.getObjectByName(text)).toBe(sign);
      expect(root.userData.glassTowerOptions.arcadeEntranceText).toBe(text);
      expect(sign.material).toBe(material);
      expect(dispose).toHaveBeenCalledOnce();
      const bounds=new THREE.Box3().setFromObject(sign);
      expect(bounds.max.x-bounds.min.x).toBeLessThanOrEqual(2*streetEntries[1].width);
      const fitted=sign.geometry;
      root.userData.setArcadeEntranceText(text);
      expect(sign.geometry).toBe(fitted);
    }finally{
      root.userData.setArcadeEntranceText(' ');
      expect(sign.name).toBe('汐岸商廊');
    }
  });

  it('scopes employee cards to the correct venue and restores closed doors, fog and map access on withdrawal',()=>{
    const [office,retail]=sceneCredentials(root).controls;
    const core=doors.find(d=>d.mode==='staff'&&d.id?.startsWith('tower-'))!;
    const shop=doors.find(d=>d.mode==='staff'&&d.id?.startsWith('podium-'))!;
    const upper=plans.areas[0].floors[2], zone=upper.restricted![0];
    const isRestricted=()=>Boolean(restrictedCredentialFloor(root,(zone.minX+zone.maxX)/2,upper.y,(zone.minZ+zone.maxZ)/2));
    const fog=root.userData.officeAccessFog as THREE.Object3D[];
    expect(fog.length).toBeGreaterThan(0);
    try {
      retail.write('held');
      expect([canUseBuildingDoor(core),canUseBuildingDoor(shop),isRestricted()]).toEqual([false,true,true]);
      retail.write('');
      office.write('held');
      expect([canUseBuildingDoor(core),canUseBuildingDoor(shop),isRestricted()]).toEqual([true,false,false]);
      expect(fog.every(volume=>!volume.visible)).toBe(true);
      core.isOpen=true;core.openT=1;core.applyOpenT(1,1);core.collider!.disabled=true;
      office.write('');
      expect([core.isOpen,core.openT,core.collider!.disabled]).toEqual([false,0,false]);
      expect(fog.every(volume=>volume.visible)).toBe(true);
      expect(isRestricted()).toBe(true);
    } finally {
      office.write('');retail.write('');
    }
  });

  it('walks both ways at all three street entries and keeps their entire aprons clear of parked vehicles',()=>{
    const [site]=parkingTargets('tower');
    const {planned}=planBuildingParking([site],{[site.id]:{front:true,back:true,left:false,right:false,count:32}});
    expect(planned.some(p=>p.side==='front')).toBe(true);
    const floor=plans.areas[0].floors[0];
    for(const {name,x,width} of streetEntries){
      const door=doors.find(d=>d.label===name)!;
      expect(floor.labels?.some(l=>l.text===name)).toBe(true);
      const actor=new THREE.Vector3(worldX(x),.02,worldZ(79));
      for(const end of [73,79]){
        for(let tick=0;tick<180&&Math.abs(actor.z-worldZ(end))>.001;tick++){
          updateProximityAutoDoors3D(doors,[actor],1/30);
          actor.z+=THREE.MathUtils.clamp(worldZ(end)-actor.z,-.16,.16);
          resolveTownWallCollisions(actor,.88,root.userData.demoColliders,actor.y);
        }
        expect(actor.z,name).toBeCloseTo(worldZ(end));
      }
      expect(door.mode).toBe('auto');
      for(const {rect} of planned.filter(p=>p.side==='front'))
        expect(rect.maxX<=worldX(x)-width-1.2 || rect.minX>=worldX(x)+width+1.2).toBe(true);
    }
    expect(planned.filter(p=>p.side==='back').every(p=>p.rect.maxX< -3.2||p.rect.minX>3.2)).toBe(true);
  });

  it('places the till keyboard and coffee controls on the side where each operator stands',()=>{
    const equipment:{kind:string;at:THREE.Vector3;front:THREE.Vector3}[]=[];
    root.updateMatrixWorld(true);
    root.traverse(node=>{
      if(!(node instanceof THREE.InstancedMesh)||!['体素陈设 · terminal','体素陈设 · coffee'].includes(node.name))return;
      const matrix=new THREE.Matrix4();
      for(let i=0;i<node.count;i++){
        node.getMatrixAt(i,matrix);matrix.premultiply(node.matrixWorld);
        equipment.push({kind:node.name,at:new THREE.Vector3().setFromMatrixPosition(matrix),
          front:new THREE.Vector3(0,0,1).transformDirection(matrix)});
      }
    });
    const staff=root.userData.demoInteractables.filter((p:{kind:string})=>p.kind==='npc_chat');
    expect(staff.length).toBe(9);
    for(const person of staff){
      const eye=new THREE.Vector3(person.x,person.y+1.7,person.z);
      const nearby=equipment.filter(e=>e.at.distanceTo(eye)<4.3);
      expect(nearby.some(e=>e.kind.endsWith('terminal')),person.label).toBe(true);
      for(const e of nearby)
        expect(e.front.dot(eye.clone().sub(e.at)),person.label+' '+e.kind).toBeGreaterThan(.45);
    }
  });

  it('grades the full width of each approach from the threshold to sidewalk height with or without parking',()=>{
    const ray=new THREE.Raycaster(undefined,new THREE.Vector3(0,-1,0)),key='tower:building';
    const expectedHeight=.24;
    try{
      for(const front of [false,true]){
        applyBuildingParking(root,'tower',{[key]:{front,back:false,left:false,right:false,count:10}});
        root.updateMatrixWorld(true);
        const end=front?100:84,slabs=root.getObjectsByProperty('name','沿街入口铺地');
        expect(plans.areas[0].floors[0].bounds!.maxZ).toBe(end);
        for(const entry of streetEntries)for(const edge of [-1,0,1]){
          for(const t of [0,.25,.50,.75,1]){
            ray.ray.origin.set(worldX(entry.x)+edge*entry.width,2,76+(end-76)*t);
            expect(ray.intersectObjects(slabs,false)[0]?.point.y).toBeCloseTo(expectedHeight*t,5);
          }
        }
      }
    }finally{applyBuildingParking(root,'tower',{})}
  });

  it('connects food deliveries to the cold store, sink, prep counter and oven on the staff side',()=>{
    expect(root.getObjectByName('体素陈设 · deckOven')).toBeDefined();
    expect(root.getObjectByName('体素陈设 · washStation')).toBeDefined();
    for(const tenant of tenants.filter(t=>t.stock==='dining'||t.stock==='loaves')){
      expect(root.getObjectByName(tenant.name+'原料冷藏柜')).toBeDefined();
      // Walk down the work aisle opposite all four appliances without opening the shop-side door.
      const x=worldX(tenant.west?7:93);
      for(let z=tenant.north+3.6;z<tenant.south-2.8;z+=.15){
        const p={x,z:worldZ(z)};resolveTownWallCollisions(p,.88,root.userData.demoColliders,.02);
        expect(p.x).toBeCloseTo(x);expect(p.z).toBeCloseTo(worldZ(z));
      }
    }
  });

  it('connects the loading entrance to all six stockrooms without returning to the shop floor',()=>{
    // Trace the route for an authorized delivery through the loading and receiving doors.
    // Keep the six shop-side staff doors solid throughout this check.
    const receiving=doors.filter(d=>/^podium-staff-(北侧卸货门|[西东]廊收货)/.test(d.id??''));
    expect(receiving).toHaveLength(7);
    const colliders=root.userData.demoColliders.filter((c:unknown)=>!receiving.some(d=>d.collider===c));
    for(const tenant of tenants){
      const aisle=tenant.west?2:98,stock=tenant.west?7:93,doorZ=tenant.north+3.6;
      const path=[[50,-1],[50,3],[aisle,3],[aisle,doorZ],[stock,doorZ]];
      for(let i=1;i<path.length;i++){
        const [x,z]=path[i-1],[X,Z]=path[i],steps=Math.ceil(Math.hypot(X-x,Z-z)*3);
        for(let j=0;j<=steps;j++){
          const px=worldX(x+(X-x)*j/steps),pz=worldZ(z+(Z-z)*j/steps),p={x:px,z:pz};
          resolveTownWallCollisions(p,.88,colliders,.02);
          expect(Math.hypot(p.x-px,p.z-pz),tenant.name+' delivery at '+px+','+pz).toBeLessThan(.002);
        }
      }
    }
  });

  it('cuts only the overhead wing and keeps the corridor lights active without proximity',()=>{
    const roof=root.getObjectByName('裙房屋面')!;
    const wings=roof.children.filter(n=>n.name==='商翼屋顶');
    root.userData.updateInterior(new THREE.Vector3(worldX(21),0,worldZ(15)),
      new THREE.Vector3(worldX(20),15,worldZ(16)),1/60,2.85);
    expect(wings.filter(w=>!w.visible)).toHaveLength(1);
    expect(root.userData.shadowLampsAt(new THREE.Vector3(worldX(85),.04,worldZ(62))).length).toBeGreaterThan(0);
    expect(root.userData.isCoveredAt(new THREE.Vector3(worldX(85),1,worldZ(62)))).toBe(true);
    expect(root.userData.isCoveredAt(new THREE.Vector3(0,0,82))).toBe(false);
    expect(root.userData.demoLifts).toHaveLength(4);
  });
});
