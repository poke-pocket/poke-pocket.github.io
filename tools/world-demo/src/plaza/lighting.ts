import * as THREE from 'three';
import type {ActiveShadowLamp3D} from '../../../../src/world3d/dynamicSpriteShadow3D';
import {B1,type PlazaGeometry} from './geometry';
import type {PlanWall} from './walls';

export type PlazaLamp = {x:number; y:number; z:number; type:'ceiling'|'sconce'|'street'};
const width=100, depth=76, layers=4;
const sampleY=[B1,-2.75,-1.5,-.25,0,1.25,2.5,3.75];

// A stationary light field for the whole floor. Each sample stores a diffuse
// component and the first directional moment, so vertical cabinet fronts,
// upward-facing counters and the underside of the deck are lit differently.
export function bakePlazaLamps(lamps:readonly PlazaLamp[],walls:readonly PlanWall[],fixtures:PlazaGeometry['fixtureShadows']=[], size={width,depth}) {
  const columns=size.width,rows=size.depth;
  const raw=new Float32Array(columns*rows*sampleY.length*4);
  const partitions=walls.filter(([, , , ,thickness,rail])=>!rail&&thickness>.14);
  const boxes=fixtures.map(f=>({...f,c:Math.cos(f.angle),s:Math.sin(f.angle),radius:Math.hypot(f.w,f.d)/2}));
  for(const {x,y,z,type} of lamps){
    const street=type==='street', sconce=type==='sconce', range=sconce?5.5:10.5;
    const blockers=street?[]:boxes.filter(f=>Math.hypot(f.x-x,f.z-z)<range+f.radius);
    const wallsInRange=street?[]:partitions.filter(([x0,z0,x1,z1])=>
      Math.max(x0,x1)>=x-range&&Math.min(x0,x1)<=x+range&&Math.max(z0,z1)>=z-range&&Math.min(z0,z1)<=z+range);
    for(let iz=Math.max(0,Math.floor(z-range));iz<Math.min(rows,z+range);iz++){
      for(let ix=Math.max(0,Math.floor(x-range));ix<Math.min(columns,x+range);ix++){
        const dx=x-(ix+.5),dz=z-(iz+.5),horizontal=dx*dx+dz*dz;
        if(horizontal>=range*range)continue;
        // Opaque partitions stop the light. Glazing and open portals transmit it.
        if(wallsInRange.some(([x0,z0,x1,z1])=>{
          const vertical=x0===x1;
          const t=vertical?(x-x0)/dx:(z-z0)/dz;
          if(!(t>0&&t<1))return false;
          const cross=vertical?z-dz*t:x-dx*t;
          return vertical?cross>Math.min(z0,z1)&&cross<Math.max(z0,z1):cross>Math.min(x0,x1)&&cross<Math.max(x0,x1);
        }))continue;
        // A cabinet between the lamp and sample shades the floor and lower shelves.
        // Intersect once in plan, then reuse the shadow height for all four layers.
        let shadeTop=-Infinity;
        for(const f of blockers){
          const sx=ix+.5-f.x,sz=iz+.5-f.z;
          const u=sx*f.c-sz*f.s,v=sx*f.s+sz*f.c;
          const du=dx*f.c-dz*f.s,dv=dx*f.s+dz*f.c;
          if((Math.abs(du)<1e-6&&Math.abs(u)>f.w/2)||(Math.abs(dv)<1e-6&&Math.abs(v)>f.d/2))continue;
          const ta=Math.abs(du)<1e-6?-Infinity:(-f.w/2-u)/du,tb=Math.abs(du)<1e-6?Infinity:(f.w/2-u)/du;
          const tc=Math.abs(dv)<1e-6?-Infinity:(-f.d/2-v)/dv,td=Math.abs(dv)<1e-6?Infinity:(f.d/2-v)/dv;
          const near=Math.max(0,Math.min(ta,tb),Math.min(tc,td)),far=Math.min(1,Math.max(ta,tb),Math.max(tc,td));
          if(near<far)shadeTop=Math.max(shadeTop,(f.top-near*y)/(1-near));
        }
        const spread=1-horizontal/(range*range);
        for(let layer=street?layers:0;layer<(street?2*layers:layers);layer++){
          const dy=y-sampleY[layer],d2=horizontal+dy*dy,d=Math.sqrt(d2);
          const fall=Math.max(0,1-d2/(range*range));
          const down=sconce?1:THREE.MathUtils.smoothstep(dy,-.04,1.2);
          const clear=THREE.MathUtils.smoothstep(sampleY[layer],shadeTop-.35,shadeTop+.35);
          const flux=(.2+.8*clear)*(sconce?11:38)*fall*fall*down/(5+d2);
          const moment=flux*.58/Math.max(.25,d);
          const i=((layer*rows+iz)*columns+ix)*4;
          raw[i]+=moment*dx;raw[i+1]+=moment*dy;raw[i+2]+=moment*dz;
          raw[i+3]+=.48*flux+(sconce?.18:street?.16:.43)*spread*spread*(.8+.2*clear);
        }
      }
    }
  }
  const data=Uint16Array.from(raw,THREE.DataUtils.toHalfFloat);
  const texture=new THREE.Data3DTexture(data,columns,rows,sampleY.length);
  texture.name='商业广场固定灯光';texture.type=THREE.HalfFloatType;texture.format=THREE.RGBAFormat;
  texture.minFilter=texture.magFilter=THREE.LinearFilter;texture.needsUpdate=true;
  return texture;
}

export function plazaLighting(plan:THREE.Group,lamps:PlazaLamp[],walls:PlanWall[],fixtures:PlazaGeometry['fixtureShadows']){
  const map=bakePlazaLamps(lamps,walls,fixtures),toPlan=new THREE.Matrix4(),night={value:-1};
  const installed=new Set<THREE.Material>();
  plan.traverse(node=>{
    if(!(node instanceof THREE.Mesh))return;
    for(const mat of Array.isArray(node.material)?node.material:[node.material]){
      if(!(mat instanceof THREE.MeshLambertMaterial||mat instanceof THREE.MeshStandardMaterial)||installed.has(mat)||mat.userData.hasCabinLighting)continue;
      installed.add(mat);
      const prepare=mat.onBeforeCompile.bind(mat),key=mat.customProgramCacheKey();
      mat.customProgramCacheKey=()=>key+'/fixed-plaza-lamps';
      mat.onBeforeCompile=(shader,renderer)=>{
        prepare(shader,renderer);
        shader.uniforms.plazaLightMap={value:map};shader.uniforms.plazaToPlan={value:toPlan};shader.uniforms.plazaNight=night;
        shader.vertexShader='uniform mat4 plazaToPlan; varying vec3 vMallPosition;\n'+shader.vertexShader.replace(
          '#include <project_vertex>',`#include <project_vertex>
          vec4 mallLocal=vec4(transformed,1.);
          #ifdef USE_INSTANCING
            mallLocal=instanceMatrix*mallLocal;
          #endif
          vMallPosition=(plazaToPlan*modelMatrix*mallLocal).xyz;`);
        shader.fragmentShader='uniform highp sampler3D plazaLightMap; uniform float plazaNight; varying vec3 vMallPosition;\n'+shader.fragmentShader.replace(
          '#include <lights_fragment_maps>',`#include <lights_fragment_maps>
          {
          bool street=vMallPosition.y>=-.025;
          float h=clamp((vMallPosition.y-(street?0.:-4.))/1.25,0.,3.);
          vec3 face=inverseTransformDirection(normal,viewMatrix);
          vec2 surface=vMallPosition.xz+face.xz*.35;
          vec3 sampleUVW=vec3(surface/vec2(100.,76.),(h+(street?4.5:.5))/8.);
          vec4 lamp=texture(plazaLightMap,sampleUVW);
          float illuminance=max(0.,lamp.a+dot(lamp.rgb,face));
          irradiance+=vec3(.76,.71,.62)*illuminance*(street?plazaNight:1.);
          }`);
      };
    }
  });

  const anchors=lamps.map(()=>({x:0,y:0,z:0,range:0,strength:1} as ActiveShadowLamp3D));
  const cell=8, columns=Math.ceil(width/cell),rows=Math.ceil(depth/cell);
  const nearby:ActiveShadowLamp3D[][]=[];
  for(const street of [false,true])for(let j=0;j<rows;j++)for(let i=0;i<columns;i++){
    const x=(i+.5)*cell,z=(j+.5)*cell;
    nearby.push(lamps.map((lamp,k)=>({lamp,k,d:(lamp.x-x)**2+(lamp.z-z)**2}))
      .filter(e=>(e.lamp.type==='street')===street&&e.d<18**2).sort((a,b)=>a.d-b.d).slice(0,16).map(e=>anchors[e.k]));
  }
  const p=new THREE.Vector3(),previous=new THREE.Matrix4().multiplyScalar(0);
  function update(glow:number){
    plan.updateWorldMatrix(true,false);
    if(!previous.equals(plan.matrixWorld)){
      previous.copy(plan.matrixWorld);toPlan.copy(previous).invert();
      const scale=plan.getWorldScale(p).x;
      lamps.forEach((l,i)=>{
        p.set(l.x,l.y,l.z).applyMatrix4(previous);
        Object.assign(anchors[i],{x:p.x,y:p.y,z:p.z,range:(l.type==='sconce'?5.5:10.5)*scale});
      });
    }
    if(night.value!==glow){
      night.value=glow;
      lamps.forEach((l,i)=>{if(l.type==='street')anchors[i].strength=glow});
    }
  }
  update(0);
  return {update,dispose:()=>map.dispose(),shadowLampsAt(position:THREE.Vector3){
    p.copy(position).applyMatrix4(toPlan);
    const i=Math.floor(p.x/cell),j=Math.floor(p.z/cell);
    if(i<0||j<0||i>=columns||j>=rows)return [];
    return nearby[(p.y>=-.025?rows*columns:0)+j*columns+i];
  }};
}
