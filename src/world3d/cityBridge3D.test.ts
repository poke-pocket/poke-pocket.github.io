import {describe,expect,it} from 'vitest';
import * as THREE from 'three';
import {buildModernCityBridge3D} from './interTownNetwork3D';
import {roadSidewalkOuterHalfWidth} from './roadKitDimensions';
import {STREETLIGHT_ARM_REACH, STREETLIGHT_HEIGHT, STREETLIGHT_LENS_Y, STREETLIGHT_POOL_DIAMETER} from './roadModelStyle3D';
import {generateTownLayout, type TownStreetSeg} from '../utils/townStreetGen';
import {WORLD_TOWNS_3D} from '../data/survivorsTactics';

function build(){
 const seg:TownStreetSeg={x1:0,z1:0,x2:80,z2:0,width:40,kind:'arterial',laneCount:4,isBridge:true};
 const group=new THREE.Group();
 buildModernCityBridge3D({seg,centerX:0,centerZ:0,baseY:4,group,colliders:[],deckRoadTex:new THREE.Texture() as THREE.CanvasTexture,getGroundHeight:()=>4});
 return {group,seg};
}
describe('city bridge surface and lighting',()=>{
 it('keeps the girder below the road and gives the sidewalk a separate surface',()=>{
  const {group,seg}=build(),road=group.getObjectByName('RoadKit_bridge_asphalt') as THREE.Mesh,girder=group.getObjectByName('RoadKit_bridge_girder') as THREE.Mesh;
  const rp=road.geometry.getAttribute('position'),gp=girder.geometry.getAttribute('position'),gi=girder.geometry.getIndex()!;
  for(let i=0;i<rp.count;i++)expect(Math.abs(rp.getZ(i))).toBeCloseTo(seg.width*.34375,4);
  // For flat endpoints the girder consists of side/bottom faces, never a
  // coplanar top face spanning across the visible road or sidewalk.
  for(let i=0;i<gi.count;i+=3){const ids=[gi.getX(i),gi.getX(i+1),gi.getX(i+2)];expect(ids.every(id=>id%4===1||id%4===2)).toBe(false)}
  expect(gp.count).toBeGreaterThan(0);expect(group.getObjectByName('RoadKit_deck_pavement')).toBeTruthy();expect(group.getObjectByName('RoadKit_deck_tactile')).toBeTruthy();
 });
 it('places lamps beside the carriageway, aimed at it, with glow on the lamp head',()=>{
  const {group,seg}=build(),lamps=group.children.filter(o=>o.name==='RoadKit_streetlight'),halos=group.children.filter(o=>o.name==='RoadKit_bridge_lamp_halo'),pools=group.children.filter(o=>o.name==='RoadKit_bridge_lamp_pool');
  expect(lamps).toHaveLength(6);expect(halos).toHaveLength(6);expect(pools).toHaveLength(6);
  for(const lamp of lamps){
   expect(Math.abs(lamp.position.z)).toBeCloseTo(seg.width*.34375+.8);
   expect(Math.abs(lamp.position.z)).toBeLessThan(roadSidewalkOuterHalfWidth(seg.width)-1);
   expect(Math.cos(lamp.rotation.y)*lamp.position.z).toBeLessThan(0);
   const hx=lamp.position.x+Math.sin(lamp.rotation.y)*STREETLIGHT_ARM_REACH,hz=lamp.position.z+Math.cos(lamp.rotation.y)*STREETLIGHT_ARM_REACH;
   expect(STREETLIGHT_HEIGHT).toBe(12);
   expect(halos.some(h=>Math.hypot(h.position.x-hx,h.position.z-hz)<.001&&Math.abs(h.position.y-lamp.position.y-STREETLIGHT_LENS_Y)<.001)).toBe(true);
  }
 });
 it('chains 3-story urban streetlight pools continuously along city streets',()=>{
  const anchor = WORLD_TOWNS_3D.find(t=>t.id==='shanghai') ?? WORLD_TOWNS_3D[0];
  const layout = generateTownLayout(anchor);
  const heads = layout.streetLamps.map(l=>({
   x: l.x + Math.sin(l.rotY) * STREETLIGHT_ARM_REACH,
   z: l.z + Math.cos(l.rotY) * STREETLIGHT_ARM_REACH,
  }));
  expect(heads.length).toBeGreaterThan(220);
  const nearest = heads.map((a,i)=>{
   let best = Infinity;
   for(let j=0;j<heads.length;j++){if(i===j)continue;const d=Math.hypot(a.x-heads[j].x,a.z-heads[j].z);if(d<best)best=d;}
   return best;
  }).sort((a,b)=>a-b);
  const chainedRatio = nearest.filter(d=>d<=STREETLIGHT_POOL_DIAMETER).length / nearest.length;
  expect(nearest[Math.floor(nearest.length*0.5)]).toBeLessThanOrEqual(26);
  expect(chainedRatio).toBeGreaterThan(0.85);
 });
});
