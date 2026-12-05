import { afterEach, describe, expect, it, vi } from 'vitest';
import { Group, Vector3 } from 'three';
import { createDemoPlans, registerMapArea } from './demoFloorPlans';
import { createDemoMapStore } from './demoMapStore';
import { sceneCredentials } from './sceneCredentials';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('Demo floor maps', () => {
  it('refreshes a restricted room on the selected floor when the player changes a card downstairs',()=>{
    const colors:string[]=[];
    const ctx={fillStyle:'',setTransform(){},fillRect(){colors.push(this.fillStyle)}};
    vi.stubGlobal('document',{createElement:()=>({getContext:()=>ctx})});
    let now=0;
    vi.spyOn(performance,'now').mockImplementation(()=>(now+=200));
    const model=new Group(),bounds={minX:-5,maxX:5,minZ:-5,maxZ:5};
    let admitted=false;
    registerMapArea(model,{name:'大楼',bounds,floors:[{label:'1F',y:0},
      {label:'2F',y:8,restricted:[{...bounds,canEnter:()=>admitted}]}]});
    const store=createDemoMapStore();
    const move=()=>store.update(model,'大楼',new Vector3(),{x:0,z:1},0);
    const view=()=>store.getSnapshot()!.localMap!;
    move();view().select(1);
    const locked=view().image;
    expect(colors).toContain('#5c6866');colors.length=0;
    admitted=true;sceneCredentials(model).changed();move();
    expect(view()).toMatchObject({current:0,selected:1});
    expect(view().image).not.toBe(locked);
    expect(colors).not.toContain('#5c6866');
  });

  it('shows shop entrances as doorways and leaves cabinet doors as furniture', () => {
    const colors: string[] = [];
    const ctx = {
      fillStyle:'', setTransform(){}, save(){}, restore(){}, rotate(){}, translate(){},
      fillRect(){ colors.push(this.fillStyle); },
    };
    vi.stubGlobal('document', {createElement: () => ({getContext: () => ctx})});
    const model=new Group(), bounds={minX:-5,maxX:5,minZ:-5,maxZ:5};
    registerMapArea(model,{name:'测试厅',bounds,floors:[{label:'1F',y:0}]});
    const entry={minX:-1,maxX:1,minZ:-.07,maxZ:.07,minY:0,maxY:4};
    const cabinet={minX:1,maxX:3,minZ:1,maxZ:3,minY:0,maxY:1.4};
    model.userData.storefrontDoors=[{collider:entry}];
    model.userData.demoDoors=[{collider:cabinet,interactionKind:'cabinet'}];
    model.userData.demoColliders=[entry,cabinet];
    const plans=createDemoPlans(model,model.name);
    plans.image(plans.areas[0],0);
    expect(colors.slice(-2)).toEqual(['#cfaa66','#b4c8bf']);
  });

  it('keeps a manual preview while walking and jumping, then follows the next landing', () => {
    const ctx = {setTransform: vi.fn(), fillRect: vi.fn(), strokeRect: vi.fn()};
    vi.stubGlobal('document', {createElement: () => ({getContext: () => ctx})});
    let now = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => (now += 120));
    const model = new Group();
    model.scale.setScalar(2);
    const towerBounds={minX:-6,maxX:6,minZ:-8,maxZ:8};
    registerMapArea(model, {
      name: '广场', wholeScene: true, bounds: {minX: -30, maxX: 30, minZ: -25, maxZ: 25},
      floors: [{label: 'B1', y: -8}, {label: '1F', y: 0, bounds:towerBounds}],
    });
    const navigate = vi.fn();
    const store = createDemoMapStore(navigate);
    const move = (y: number, jump = 0) => store.update(model,'广场',new Vector3(10,y,-8),{x:0,z:-1},jump);
    const map = () => store.getSnapshot()!.localMap!;
    move(-16);
    expect(store.getSnapshot()!.snapshot).toMatchObject({px:5,pz:-4});
    const basement = map().image;
    map().select(1);
    const street = map().image;
    expect(map().bounds).toEqual(towerBounds);
    expect(map().currentBounds).toMatchObject({minX:-30,maxX:30});
    const goToStreet = store.getSnapshot()!.onAutoWalkTo!;
    expect(street).not.toBe(basement);
    expect(map().currentImage).toBe(basement);
    move(0,16);
    expect(map()).toMatchObject({current:0, selected:1});
    move(0);
    expect(map()).toMatchObject({current:1, selected:1});
    expect(map().currentImage).toBe(street);
    expect(map().currentBounds).toEqual(towerBounds);
    move(-16);
    expect(map()).toMatchObject({current:0, selected:0, image:basement});
    goToStreet(4, 6, '街道');
    expect(navigate).toHaveBeenCalledWith(expect.objectContaining({model, x:4, z:6, y:0, label:'街道'}));
    map().select(1);
    model.userData.groundSurfaces=[];
    move(-16);
    expect(map()).toMatchObject({current:0,selected:1});
    expect(map().image).not.toBe(street);
    goToStreet(4, 6, '街道');
    expect(navigate).toHaveBeenCalledTimes(1);
    const refreshedRoute=store.getSnapshot()!.onAutoWalkTo!;
    refreshedRoute(4, 6, '街道');
    expect(navigate).toHaveBeenCalledTimes(2);
    store.update(null, '', new Vector3(), {x:0,z:0}, 0);
    refreshedRoute(4, 6, '街道');
    expect(navigate).toHaveBeenCalledTimes(2);
  });
});
