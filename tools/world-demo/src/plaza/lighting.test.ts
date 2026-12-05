import * as THREE from 'three';
import {describe,expect,it} from 'vitest';
import {bakePlazaLamps,plazaLighting,type PlazaLamp} from './lighting';

const ceiling:PlazaLamp={x:20.5,y:-.33,z:36.5,type:'ceiling'};
function flux(texture:THREE.Data3DTexture,x:number,z:number,layer:number) {
  const {data,width,height}=texture.image;
  return THREE.DataUtils.fromHalfFloat(data![((layer*height+z)*width+x)*4+3]);
}
describe('mall lighting',()=>{
  it('keeps basement fixtures below the street and stops light at opaque partitions',()=>{
    const map=bakePlazaLamps([ceiling],[[23,27,23,46,.3,false,'']]);
    expect(flux(map,21,36,0)).toBeGreaterThan(0);
    expect(flux(map,24,36,0)).toBe(0);
    expect(flux(map,21,36,4)).toBe(0);
    map.dispose();
  });
  it('shades low surfaces behind tall displays',()=>{
    const map=bakePlazaLamps([ceiling],[],[{x:22,z:36.5,w:1,d:3,angle:0,top:-1.65}]);
    expect(flux(map,23,36,0)).toBeLessThan(flux(map,17,36,0)*.8);
    map.dispose();
  });
  it('keeps distant shops active across floor changes, day and night, and scene scaling',()=>{
    const root=new THREE.Group(),plan=new THREE.Group();root.add(plan);
    plan.position.set(-100,0,-76);plan.scale.setScalar(2);
    const lighting=plazaLighting(plan,[ceiling,{...ceiling,x:80.5},{...ceiling,y:2.82,type:'street'}],[],[]);
    const point=(x:number,y:number)=>plan.localToWorld(new THREE.Vector3(x,y,36.5));
    for(const scale of [1,2.5]){
      root.scale.setScalar(scale);
      for(const glow of [1,0,1]){
        lighting.update(glow);
        expect(lighting.shadowLampsAt(point(20.5,0))[0].strength).toBe(glow);
        for(const x of [20.5,80.5]){
          const [lamp]=lighting.shadowLampsAt(point(x,-3.99));
          expect(lamp?.strength).toBe(1);
          expect(lamp.x).toBeCloseTo(point(x,-.33).x);
        }
      }
    }
    lighting.dispose();
  });
});
