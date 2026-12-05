import {Group,InstancedMesh,Matrix4,Vector3} from 'three';
import {expect,it,vi} from 'vitest';
import type {DemoCurtain} from '../../../../src/world3d/windowCurtains3D';
import {PlazaGeometry} from '../plaza/geometry';
import {addRollerBlinds} from './rollerBlinds';

it('lowers only the selected bay from its fixed head and restores its precise opening on rebuild',()=>{
  const saved=new Map<string,string>();vi.stubGlobal('localStorage',{getItem:(k:string)=>saved.get(k)??null,setItem:(k:string,v:string)=>saved.set(k,v)});
  try{
    function run(){
      const g=new PlazaGeometry(),layer=new Group();g.plan.add(layer);
      addRollerBlinds(g,g.root,layer,'south',1,9,7,9,0,-1,7.6,3.2,3);
      return {controls:g.root.userData.demoCurtains as DemoCurtain[],fabric:layer.getObjectByName('卷帘织物') as InstancedMesh};
    }
    const {controls,fabric}=run(),m=new Matrix4(),centre=new Vector3(),size=new Vector3();
    function extent(i:number){
      fabric.getMatrixAt(i,m);centre.setFromMatrixPosition(m);size.setFromMatrixScale(m);
      return {top:centre.y+size.y/2,bottom:centre.y-size.y/2};
    }
    const up=extent(1),b=controls[1];
    expect(b.picksInstance!(fabric,1)).toBe(true);expect(b.picksInstance!(fabric,0)).toBe(false);
    b.setOpen(35);expect(extent(1).top).toBeCloseTo(up.top);expect(extent(1).bottom).toBeLessThan(up.bottom-1.5);
    expect(extent(0)).toEqual(up);expect(controls.map(c=>c.getOpen())).toEqual([100,35,100]);
    expect(run().controls.map(c=>c.getOpen())).toEqual([100,35,100]);
    b.setOpen(0);expect(extent(1).bottom).toBeCloseTo(7.6+.17);
    b.setOpen(100);expect(extent(1)).toEqual(up);
  }finally{vi.unstubAllGlobals()}
});

