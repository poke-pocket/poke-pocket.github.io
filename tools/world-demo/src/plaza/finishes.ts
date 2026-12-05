import * as THREE from 'three';

// Snap the finish pattern to physical texels in plan-space. Long walls keep
// the same tile and grain size as a short pier, including on rotated faces.
export function masonryFinish(surface:boolean|'limestone'){
  const floor=surface===true, limestone=surface==='limestone';
  const mat=new THREE.MeshLambertMaterial();
  mat.customProgramCacheKey=()=>limestone?'arcade-limestone-v1':floor?'plaza-terrazzo-v1':'plaza-ceramic-v1';
  mat.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <common>',
      '#include <common>\nvarying vec3 vPlan; varying vec3 vFace;')
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        vPlan=(instanceMatrix*vec4(position,1.)).xyz;
        vFace=normalize(mat3(instanceMatrix)*normal);`);
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>',
      '#include <common>\nvarying vec3 vPlan; varying vec3 vFace;')
      .replace('#include <color_fragment>',`#include <color_fragment>
        vec3 n=abs(vFace);
        vec2 uv=n.y>.7?vPlan.xz:(n.x>n.z?vPlan.zy:vPlan.xy);
        float coverage=1.-smoothstep(.028,.11,max(fwidth(uv.x),fwidth(uv.y)));
        vec2 pixel=floor((uv+0.001)*32.);
        float grain=fract(sin(dot(mod(pixel,127.),vec2(37.3,27.1)))*1734.54);
        vec2 tileSize=${limestone?'vec2(1.86,1.24)':floor?'vec2(.85,.85)':'vec2(.72,.36)'};
        vec2 tilePos=(pixel+.5)/32.;
        ${!floor&&!limestone?'tilePos.x+=mod(floor(tilePos.y/tileSize.y),2.)*tileSize.x*.5;':''}
        vec2 seam=mod(tilePos,tileSize);
        float joint=1.-step(.026,min(seam.x,seam.y));
        float fleck=step(.91,grain)*.08-step(grain,.06)*.07;
        diffuseColor.rgb*=1.+coverage*(fleck-joint*${floor?'.14':'.10'});`);
  };
  return mat;
}
