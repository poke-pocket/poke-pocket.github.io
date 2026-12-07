import * as THREE from 'three';
import { VoxelGrid3D, linearizeVoxelPalette } from './voxelMesher3D';
import { GLOBAL_FLORA_WEATHER_UNIFORMS } from './weatherFloraMaterial3D';

export type TreeLeafShape = 'broad' | 'upright' | 'weeping';
export interface VoxelTreeOptions {
  seed: number;
  trunkThickness: number;
  branchCount: number;
  leafDensity: number;
  leafColor: string;
  leafShape: TreeLeafShape;
}
export const defaultVoxelTree: Readonly<VoxelTreeOptions> = {
  seed: 0, trunkThickness: 1, branchCount: 8, leafDensity: 1, leafColor: '#709860', leafShape: 'broad',
};

export function resolveTreeOptions(options: Partial<VoxelTreeOptions> = {}): VoxelTreeOptions {
  const number = (value: number | undefined, fallback: number, low: number, high: number) =>
    typeof value === 'number' && Number.isFinite(value) ? THREE.MathUtils.clamp(value, low, high) : fallback;
  return {
    seed: Math.round(number(options.seed, 0, 0, 0xffffffff)),
    trunkThickness: number(options.trunkThickness, 1, .6, 1.8),
    branchCount: Math.round(number(options.branchCount, 8, 2, 14)),
    leafDensity: number(options.leafDensity, 1, 0, 1.6),
    leafColor: typeof options.leafColor === 'string' && /^#[0-9a-f]{6}$/i.test(options.leafColor) ? options.leafColor.toLowerCase() : defaultVoxelTree.leafColor,
    leafShape: options.leafShape === 'upright' || options.leafShape === 'weeping' ? options.leafShape : 'broad',
  };
}

type Point=[number,number,number];
const bark=[0x644c3c,0x745c47,0x866c50,0x967b60];
const leaves=[0x3c6051,0x4b7153,0x598457,0x709860,0x83a768,0x96b66e,0xa8c379];

// Use the same integer noise for bark fissures, leaf margins and patches of young growth.
function noise(x:number,y:number,z:number,seed:number){
  let h=Math.imul(x,374761393)+Math.imul(y,668265263)+Math.imul(z,1597334677)+seed;
  h=Math.imul(h^(h>>>13),1274126177);
  return ((h^(h>>>16))>>>0)/4294967296;
}

/** Root is at (0,0,0). Nominal height is one unit; scale the mesh to plant it.
 * A fixed voxel pitch keeps a bare or narrow tree from expanding to fill the original crown.
 * The caller owns the returned geometry. */
export function createVoxelTreeGeometry(options: Partial<VoxelTreeOptions> = {}): THREE.BufferGeometry {
  const {seed, trunkThickness, branchCount, leafDensity, leafColor, leafShape} = resolveTreeOptions(options);
  const g = new VoxelGrid3D(56,64,56), root = 27;
  const tint = parseInt(leafColor.slice(1),16), reference = leaves[3];
  const palette = leaves.map(rgb => [16,8,0].reduce((hex,shift) => {
    const base = (tint >>> shift) & 255;
    const delta = ((rgb >>> shift) & 255) - ((reference >>> shift) & 255);
    return (hex << 8) | THREE.MathUtils.clamp(base + delta, 0, 255);
  },0));
  function limb(start:Point,end:Point,r0:number,r1:number){
    const [x,y,z]=start,dx=end[0]-x,dy=end[1]-y,dz=end[2]-z;
    const steps=Math.ceil(Math.hypot(dx,dy,dz)*1.5);
    for(let i=0;i<=steps;i++){
      const t=i/steps,r=r0+(r1-r0)*t,cx=x+dx*t,cy=y+dy*t,cz=z+dz*t;
      for(let X=Math.ceil(cx-r);X<=cx+r;X++)for(let Y=Math.ceil(cy-r);Y<=cy+r;Y++)for(let Z=Math.ceil(cz-r);Z<=cz+r;Z++){
        if((X-cx)**2+(Y-cy)**2+(Z-cz)**2>r*r)continue;
        g.set(X,Y,Z,bark[Math.floor(noise(X,Math.floor(Y/6),Z,seed)*bark.length)]);
      }
    }
  }
  function foliage([cx,cy,cz]:Point,r:number){
    const width = leafShape==='weeping' ? .54 : leafShape==='upright' ? .71 : 1;
    const ry = r*(leafShape==='weeping' ? 1.32 : leafShape==='upright' ? 1.09 : .65);
    if(leafShape==='weeping')cy-=ry*.56;
    r*=width;
    const rz=r*.89;
    for(let y=Math.floor(cy-ry-1);y<=cy+ry+1;y++)for(let x=Math.floor(cx-r-1);x<=cx+r+1;x++)for(let z=Math.floor(cz-rz-1);z<=cz+rz+1;z++){
      const u=(x-cx)/r,v=(y-cy)/ry,w=(z-cz)/rz;
      const patch=noise(Math.floor(x/3),Math.floor(y/3),Math.floor(z/3),seed);
      const fleck=noise(x,y,z,seed+11);
      if(u*u+v*v+w*w>.85+patch*.33+fleck*.12)continue;
      const shade=Math.round(2.5+v*1.25+u*.4+patch*1.7+(fleck>.89?.8:0));
      g.set(x,y,z,palette[Math.max(0,Math.min(leaves.length-1,shade))]);
    }
  }

  const phase=noise(2,5,7,seed)*Math.PI*2;
  const fork:Point=[root+2*Math.cos(phase),17+noise(7,0,3,seed)*3,root+2*Math.sin(phase)];
  const leader:Point=[fork[0]+3*Math.sin(phase),34,fork[2]-3*Math.cos(phase)];
  const flare:Point=[root,2,root];
  limb([root,0,root],flare,2.9*trunkThickness,2.15*trunkThickness);
  limb(flare,fork,2.15*trunkThickness,1.65*trunkThickness);
  limb(fork,leader,1.65*trunkThickness,1.15*trunkThickness);
  for(let i=0;i<4;i++){
    const a=phase+i*1.57;
    limb([root+Math.cos(a)*4.4,-.6,root+Math.sin(a)*4.4],flare,.7*trunkThickness,1.7*trunkThickness);
  }
  const crowns:{tip:Point;r:number}[]=[];
  for(let i=0;i<branchCount;i++){
    const t=i/(branchCount-1),angle=phase+i*2.4+(noise(i,9,8,seed)-.5)*.58;
    const dx=Math.cos(angle),dz=Math.sin(angle),height=14+t*17+noise(i,0,8,seed)*1.8;
    const [a,b]=height<fork[1]?[flare,fork]:[fork,leader],along=(height-a[1])/(b[1]-a[1]);
    const start:Point=[a[0]+(b[0]-a[0])*along,height,a[2]+(b[2]-a[2])*along];
    const radius=12.5-t*3.5+noise(i,1,0,seed)*3;
    const elbow:Point=[start[0]+dx*radius*.64,height+4,start[2]+dz*radius*.64];
    limb(start,elbow,(1.55-t*.4)*Math.sqrt(trunkThickness),1.05);
    for(const side of [-1,1]){
      const spread=side*(2.6+noise(i,2,side,seed)*1.9);
      const tip:Point=[start[0]+dx*radius-dz*spread,height+9+noise(i,3,side,seed)*4,start[2]+dz*radius+dx*spread];
      limb(elbow,tip,1.05,.78);
      crowns.push({tip,r:5.2+noise(i,4,side,seed)*2.8});
    }
  }
  const top:Point=[leader[0]+Math.cos(phase)*3,47+noise(2,6,8,seed)*2,leader[2]+Math.sin(phase)*3];
  limb(leader,top,1.22,.8);
  crowns.push({tip:[leader[0],40,leader[2]],r:8},{tip:top,r:6.8});
  for(const [i,{tip,r}] of crowns.entries()){
    if(leafDensity>0)foliage(tip,r*.74*Math.min(1,Math.sqrt(leafDensity)));
    // Generate the woody twigs independently so winter trees retain the same branching.
    for(let j=0;j<7;j++){
      const angle=phase+i*.85+j*2.4,reach=r*(.48+.28*noise(i,j,7,seed));
      const end:Point=[tip[0]+Math.cos(angle)*reach,tip[1]+(j%4)*1.35-1.9,tip[2]+Math.sin(angle)*reach];
      limb(tip,end,.8,.69);
      if(j+noise(i,j,1,seed)<4*leafDensity)foliage(end,r*(.43+.22*noise(i,j,9,seed)));
    }
  }
  const geometry=g.toGreedyGeometry(1/43,1/54,1/43);
  geometry.translate(.5/43,0,.5/43);
  linearizeVoxelPalette(geometry);
  return geometry;
}

/** Position the root on the soil surface. Each mesh owns its geometry and material. */
export function createVoxelTree3D(options: Partial<VoxelTreeOptions> = {}) {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = GLOBAL_FLORA_WEATHER_UNIFORMS.uTime;
    shader.uniforms.uWindSway = GLOBAL_FLORA_WEATHER_UNIFORMS.uWindSway;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uWindTime;
uniform float uWindSway;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
  float treeHWeight = smoothstep(0.26, 0.96, transformed.y);
  if (treeHWeight > 0.001) {
    float ws = clamp(uWindSway, 0.35, 4.0);
    float radialW = smoothstep(0.06, 0.42, length(transformed.xz));
    float swayW = treeHWeight * (0.42 + 0.58 * radialW);
    vec3 wAnchor = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
    float gust = 0.62 + 0.38 * sin(uWindTime * 0.64 - wAnchor.x * 0.06 - wAnchor.z * 0.05);
    float treePh = wAnchor.x * 0.21 + wAnchor.z * 0.17;
    float slowAmp = (0.015 + 0.012 * ws) * swayW * gust;
    transformed.x += sin(uWindTime * (1.45 + ws * 0.4) + treePh) * slowAmp;
    transformed.z += cos(uWindTime * (1.22 + ws * 0.35) + treePh * 0.8) * slowAmp * 0.78;
    // Outer leaf-cluster micro-rustle
    float leafPh = transformed.x * 16.0 + transformed.y * 19.0 + transformed.z * 14.0 + treePh;
    float rustle = (0.007 + 0.005 * ws) * swayW * radialW * gust;
    transformed.x += sin(uWindTime * (3.6 + ws * 1.0) + leafPh) * rustle;
    transformed.y += cos(uWindTime * (4.2 + ws * 0.9) + leafPh * 1.15) * rustle * 0.6;
    transformed.z += cos(uWindTime * (3.1 + ws * 0.85) + leafPh * 0.9) * rustle * 0.8;
  }`,
      );
  };
  material.customProgramCacheKey = () => 'voxel_tree_wind_v1';
  const tree = new THREE.Mesh(createVoxelTreeGeometry(options), material);
  tree.name = '体素树';
  tree.castShadow = tree.receiveShadow = true;
  return tree;
}
