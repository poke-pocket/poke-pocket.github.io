import * as THREE from 'three';
import {bakePlazaLamps, type PlazaLamp} from './plaza/lighting';
import type {PlanWall} from './plaza/walls';

export interface LitStorey {
  base:number; ceiling:number; lamps:PlazaLamp[]; walls:PlanWall[];
}
type Bounds={minX:number; maxX:number; minZ:number; maxZ:number};
const num=(n:number)=>n.toFixed(5);

// Stack isolated storeys in one texture. Each four-slice block carries diffuse
// light and direction; sampling at the ceiling cannot interpolate into another floor.
export function bakeIndoorLighting(root:THREE.Group, materials:Iterable<THREE.Material>, floors:LitStorey[], bounds:Bounds, unit=1) {
  const size={width:Math.ceil((bounds.maxX-bounds.minX)/unit),depth:Math.ceil((bounds.maxZ-bounds.minZ)/unit)};
  const stride=size.width*size.depth*16, data=new Uint16Array(floors.length*stride);
  const X=(x:number)=>(x-bounds.minX)/unit,Z=(z:number)=>(z-bounds.minZ)/unit;
  for(const [i,f] of floors.entries()){
    const lamps=f.lamps.map(l=>({...l,x:X(l.x),z:Z(l.z),y:(l.y-f.base)*4/(f.ceiling-f.base)-4}));
    const walls=f.walls.map(([x,z,xx,zz,t,rail,label]):PlanWall=>[X(x),Z(z),X(xx),Z(zz),t/unit,rail,label]);
    const samples=bakePlazaLamps(lamps,walls,[],size);
    data.set((samples.image.data as Uint16Array).subarray(0,stride),i*stride);
    samples.dispose();
  }
  const map=new THREE.Data3DTexture(data,size.width,size.depth,4*floors.length);
  map.type=THREE.HalfFloatType;map.format=THREE.RGBAFormat;map.minFilter=map.magFilter=THREE.LinearFilter;map.needsUpdate=true;
  const inverse=new THREE.Matrix4(),xyMin=new THREE.Vector2(bounds.minX,bounds.minZ),xyMax=new THREE.Vector2(bounds.maxX,bounds.maxZ);
  const extents=new THREE.Vector2(size.width*unit,size.depth*unit);
  const selectors=floors.map((f,i)=>
    `if(p.y>=${num(f.base-(i===0?.19:0))} && p.y<${num(f.ceiling)}) {
      layer=${num(4*i)}+clamp((p.y-(${num(f.base)}))/${num(f.ceiling-f.base)}*3.2,0.,3.);
    }`
  ).join(' else ');
  const keySuffix='/local-lamps/'+floors.map(f=>f.base+':'+f.ceiling).join('/');
  for(const mat of new Set(materials)){
    if(!(mat instanceof THREE.MeshLambertMaterial||mat instanceof THREE.MeshStandardMaterial)||mat.userData.hasCabinLighting)continue;
    const previous=mat.onBeforeCompile.bind(mat),key=mat.customProgramCacheKey();
    mat.customProgramCacheKey=()=>key+keySuffix;
    mat.onBeforeCompile=(shader,renderer)=>{
      previous(shader,renderer);
      Object.assign(shader.uniforms,{indoorLight:{value:map},toBuilding:{value:inverse},lampMin:{value:xyMin},lampMax:{value:xyMax},lampExtent:{value:extents}});
      shader.vertexShader='uniform mat4 toBuilding; varying vec3 vRoomPoint;\n'+shader.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
        vec4 pointOnFloor=vec4(transformed,1.);
        #ifdef USE_INSTANCING
        pointOnFloor=instanceMatrix*pointOnFloor;
        #endif
        vRoomPoint=(toBuilding*modelMatrix*pointOnFloor).xyz;`);
      shader.fragmentShader='uniform highp sampler3D indoorLight; uniform mat4 toBuilding; uniform vec2 lampMin,lampMax,lampExtent; varying vec3 vRoomPoint;\n'+shader.fragmentShader.replace('#include <lights_fragment_maps>',`#include <lights_fragment_maps>
        {
          vec3 face=normalize(mat3(toBuilding)*inverseTransformDirection(normal,viewMatrix));
          vec3 p=vRoomPoint+face*.09;
          float layer=-1.;
          ${selectors}
          if(layer>=0. && all(greaterThanEqual(p.xz,lampMin)) && all(lessThan(p.xz,lampMax))){
            vec3 uvw=vec3((p.xz-lampMin)/lampExtent,(layer+.5)/${num(4*floors.length)});
            vec4 field=texture(indoorLight,uvw);
            irradiance+=vec3(.82,.77,.70)*max(0.,field.a+dot(field.rgb,face));
          }
        }`);
    };
    mat.needsUpdate=true;
  }
  const update=()=>{root.updateWorldMatrix(true,false);inverse.copy(root.matrixWorld).invert()};
  update();
  return {update,dispose:()=>map.dispose()};
}
