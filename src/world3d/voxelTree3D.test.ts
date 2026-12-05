import {describe,expect,it} from 'vitest';
import type {BufferGeometry} from 'three';
import {createVoxelTreeGeometry,resolveTreeOptions} from './voxelTree3D';

function sameAttribute(a:BufferGeometry,b:BufferGeometry,name:string) {
  const x=a.getAttribute(name).array,y=b.getAttribute(name).array;
  return x.length===y.length && x.every((v,i)=>v===y[i]);
}

describe('seeded landscape trees',()=>{
  it('reproduces a planting and varies its branches independently of the foliage',()=>{
    const bare={seed:224,leafDensity:0};
    const a=createVoxelTreeGeometry(bare),b=createVoxelTreeGeometry(bare);
    expect(sameAttribute(a,b,'position')).toBe(true);
    expect(sameAttribute(a,b,'color')).toBe(true);
    for(const change of [{seed:225},{branchCount:3},{trunkThickness:1.8}]){
      expect(sameAttribute(a,createVoxelTreeGeometry({...bare,...change}),'position')).toBe(false);
    }
    a.computeBoundingBox();
    expect(a.boundingBox!.min.y).toBe(0);
  });
  it('tints foliage without recolouring bare wood and changes its volume and silhouette',()=>{
    const base={seed:95},red={...base,leafColor:'#c85d38'};
    const leafy=createVoxelTreeGeometry(base),autumn=createVoxelTreeGeometry(red);
    expect(sameAttribute(leafy,autumn,'position')).toBe(true);
    expect(sameAttribute(leafy,autumn,'color')).toBe(false);
    const bare=createVoxelTreeGeometry({...base,leafDensity:0});
    expect(sameAttribute(bare,createVoxelTreeGeometry({...red,leafDensity:0}),'color')).toBe(true);
    expect(leafy.getAttribute('position').count).toBeGreaterThan(bare.getAttribute('position').count);
    for(const leafShape of ['upright','weeping'] as const)
      expect(sameAttribute(leafy,createVoxelTreeGeometry({...base,leafShape}),'position')).toBe(false);
  });
  it('bounds generation costs and restores defaults for invalid saved parameters',()=>{
    expect(resolveTreeOptions({seed:-1,branchCount:500,leafDensity:NaN,leafColor:'red',trunkThickness:Infinity})).toEqual({
      seed:0,branchCount:14,leafDensity:1,trunkThickness:1,leafColor:'#709860',leafShape:'broad',
    });
  });
});
