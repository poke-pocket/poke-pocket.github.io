import type {Object3D} from 'three';
import { defaultVoxelTree, resolveTreeOptions, createVoxelTree3D, createVoxelTreeGeometry, type VoxelTreeOptions } from '../../../src/world3d/voxelTree3D';

const storageKey='world-demo:landscape-trees:v1';
export function readTreeSettings(): VoxelTreeOptions {
  try { return resolveTreeOptions(JSON.parse(localStorage.getItem(storageKey) ?? '{}') ?? {}); }
  catch { return {...defaultVoxelTree}; }
}

// Site IDs are stable across reloads. Moving the camera or switching scenes does not reroll a planting.
const sites=new WeakMap<Object3D,number>();
export function plantTree(siteSeed:number,settings:VoxelTreeOptions) {
  const tree=createVoxelTree3D({...settings,seed:(settings.seed+siteSeed)>>>0});
  sites.set(tree,siteSeed);
  return tree;
}

export function updatePlantedTrees(root:Object3D,settings:VoxelTreeOptions) {
  root.traverse(node=>{
    const siteSeed=sites.get(node);
    if(siteSeed===undefined)return;
    const mesh=node as ReturnType<typeof createVoxelTree3D>;
    const previous=mesh.geometry;
    mesh.geometry=createVoxelTreeGeometry({...settings,seed:(settings.seed+siteSeed)>>>0});
    previous.dispose();
  });
}

export function disposePlantedTrees(root:Object3D) {
  root.traverse(node=>{
    if(!sites.has(node))return;
    const mesh=node as ReturnType<typeof createVoxelTree3D>;
    mesh.geometry.dispose();mesh.material.dispose();sites.delete(node);
  });
}

export function createTreeControl() {
  let settings=readTreeSettings();
  const card=document.createElement('section');
  card.className='settings-card';card.dataset.sceneSettings='sunken-plaza network city complex tower';
  const title=document.createElement('strong');title.textContent='景观树';card.append(title);
  const refresh: (()=>void)[]=[];
  function update(options:Partial<VoxelTreeOptions>) {
    const next=resolveTreeOptions({...settings,...options});
    const changed=JSON.stringify(next)!==JSON.stringify(settings);
    settings=next;refresh.forEach(sync=>sync());
    if(!changed)return;
    try { localStorage.setItem(storageKey,JSON.stringify(settings)); } catch { /* in-memory controls still work */ }
    window.dispatchEvent(new CustomEvent('demo-tree-settings',{detail:settings}));
  }
  function row(label:string,control:HTMLInputElement|HTMLSelectElement){
    const line=document.createElement('label');line.className='demo-scene-config-row';
    control.setAttribute('aria-label',label);line.append(label,control);card.append(line);
  }
  for(const [key,label,min,max,step] of [
    ['seed','树形种子',0,0xffffffff,1],['trunkThickness','树干粗细（倍）',.6,1.8,.1],
    ['branchCount','主枝数量',2,14,1],['leafDensity','枝叶疏密（倍）',0,1.6,.1],
  ] as const){
    const field=document.createElement('input');field.type='number';
    field.min=String(min);field.max=String(max);field.step=String(step);
    field.addEventListener('change',()=>update({[key]:Number.isFinite(field.valueAsNumber)?field.valueAsNumber:settings[key]}));
    refresh.push(()=>{field.value=String(settings[key])});row(label,field);
  }
  const color=document.createElement('input');color.type='color';
  color.addEventListener('change',()=>update({leafColor:color.value}));
  refresh.push(()=>{color.value=settings.leafColor});row('叶色',color);
  const shape=document.createElement('select');
  for(const [value,label] of [['broad','横展叶簇'],['upright','直立叶簇'],['weeping','垂挂叶簇']])shape.add(new Option(label,value));
  shape.addEventListener('change',()=>update({leafShape:shape.value as VoxelTreeOptions['leafShape']}));
  refresh.push(()=>{shape.value=settings.leafShape});row('叶簇形状',shape);
  const buttons=document.createElement('div');buttons.className='inline-icon-row';
  const shuffle=document.createElement('button');shuffle.type='button';shuffle.textContent='换个种子';
  shuffle.onclick=()=>update({seed:crypto.getRandomValues(new Uint32Array(1))[0]});
  const reset=document.createElement('button');reset.type='button';reset.textContent='恢复默认树形';
  reset.onclick=()=>update(defaultVoxelTree);buttons.append(shuffle,reset);card.append(buttons);
  refresh.forEach(sync=>sync());return card;
}
