import type {Object3D} from 'three';
import type {ProximityAutoDoor3D,TownCollider} from '../../../src/world3d/townTypes';
import type {MapBounds} from '../../../src/components/localFloorMap';

export interface CredentialControl {
  label:string;
  choices?:readonly {value:string;label:string}[];
  read:()=>string;
  write:(value:string)=>void;
}
export interface CredentialArea extends MapBounds { canEnter?:()=>boolean }
export class SceneCredentials extends EventTarget {
  readonly controls:CredentialControl[]=[];
  revision=0;
  changed(){
    this.revision++;
    this.dispatchEvent(new Event('change'));
  }
}
export function sceneCredentials(root:Object3D):SceneCredentials {
  return root.userData.credentials??=new SceneCredentials();
}

/** Bind a venue-issued card to the doors, privacy and navigation for its own area. */
export function staffCard(root:Object3D,id:string,label:string,doors:ProximityAutoDoor3D[],fog?:Object3D|Object3D[],guards:TownCollider[]=[]){
  const settings=sceneCredentials(root),key='world-demo.card.'+id;
  let held=false;
  try { held=sessionStorage.getItem(key)==='held'; }catch { /* Storage is optional in previews. */ }
  const hasAccess=()=>held;
  function apply(){
    for(const door of doors){
      door.hasAccess=hasAccess;
      if(!held){
        door.isOpen=false;door.openT=0;door.applyOpenT(0,door.swingDir??1);
        if(door.collider)door.collider.disabled=false;
      }
    }
    if(fog)for(const volume of Array.isArray(fog)?fog:[fog])volume.visible=!held;
    for(const guard of guards){guard.accessGuard=true;guard.disabled=held;}
  }
  apply();
  settings.controls.push({label,read:()=>held?'held':'',write:value=>{
    const next=value==='held';
    if(next===held)return;
    held=next;
    try {if(held)sessionStorage.setItem(key,'held');else sessionStorage.removeItem(key);}catch {}
    apply();settings.changed();
  }});
  return hasAccess;
}
