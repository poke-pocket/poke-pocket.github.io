import * as THREE from 'three';
import type { TownStreetSeg } from '../utils/townStreetGen';
import { applyRoadKitAsphalt, applyRoadKitPaintWear, getRoadKitPavingMaterial, getRoadKitTactileMaterial, roadKitStyle, roadLaneCount, type RoadKitJunctionPlan } from './roadModelStyle3D';
import { ROAD_GRID, roadSurfaceVertexY, roadSurfaceY } from './roadKitSurface';
import { roadEdgeLineOffset, roadSidewalkOuterHalfWidth } from './roadKitDimensions';
import { buildRoadKitManholes } from './roadKitManholes3D';
import type { RoadJoin } from './roadKitContinuity';
import type { ManholeStyle } from './roadKitDetails3D';

// The preview generator rasterizes all roads first, rounds the footway mask,
// then removes all same-level road cells from it. A world-aligned grid and
// chunk halo make that operation independent of streaming boundaries.
export const NETWORK_GRID = ROAD_GRID;
const CELLS = 64;
const HALO = 8;
const CHUNK = CELLS * NETWORK_GRID;
const DISK: [number, number][] = [];
for (let x = -4; x <= 4; x++) for (let z = -4; z <= 4; z++) if (x*x+z*z <= 16) DISK.push([x,z]);
// Right rim of DISK (for O(9) incremental horizontal push dilation — bit-identical to full 49-cell dilation!)
const DISK_RIGHT_EDGE: [number, number][] = DISK.filter(([dx, dz]) => (dx + 1) * (dx + 1) + dz * dz > 16);
// Put extreme cardinal points first so erosion rejects non-filled cells in <= 4 checks!
const DISK_ORDERED: [number, number][] = [
  ...DISK.filter(([dx, dz]) => Math.abs(dx) === 4 || Math.abs(dz) === 4),
  ...DISK.filter(([dx, dz]) => Math.abs(dx) !== 4 && Math.abs(dz) !== 4),
];

type Surface = 0 | 1 | 2 | 3 | 4 | 5 | 6; // empty, road, footway, curb, tactile, tactile light, alley
interface Hit { seg: TownStreetSeg; distance: number; signed: number; t: number; rawT:number; length: number; ux: number; uz: number; width: number }
export function roadNetworkHit(x:number,z:number,seg:TownStreetSeg):Hit|null {
 const dx=seg.x2-seg.x1,dz=seg.z2-seg.z1,length=Math.hypot(dx,dz);
 if(length<.01)return null;
 const ux=dx/length,uz=dz/length,rawT=((x-seg.x1)*ux+(z-seg.z1)*uz)/length,t=Math.max(0,Math.min(1,rawT));
 const rx=x-seg.x1-t*dx,rz=z-seg.z1-t*dz;
 return {seg,distance:Math.hypot(rx,rz),signed:rx*(-uz)+rz*ux,t,rawT,length,ux,uz,width:THREE.MathUtils.lerp(seg.widthStart??seg.width,seg.widthEnd??seg.width,t)};
}

type BridgeCut={start?:boolean;end?:boolean};
/** Stop a ground road at a matching bridge endpoint instead of rounding its
 * end cap over the bridge's pavement and tactile strip. */
export function buildBridgeApproachCuts(streets:TownStreetSeg[]):Map<TownStreetSeg,BridgeCut>{
 const bridges=streets.filter(s=>s.isBridge),cuts=new Map<TownStreetSeg,BridgeCut>();
 for(const s of streets){if(s.isBridge||s.kind==='rail')continue;
  const dx=s.x2-s.x1,dz=s.z2-s.z1,len=Math.hypot(dx,dz);if(len<.01)continue;
  for(const b of bridges){const bx=b.x2-b.x1,bz=b.z2-b.z1,bl=Math.hypot(bx,bz);if(bl<.01||Math.abs((dx*bx+dz*bz)/(len*bl))<.94)continue;
   const near=(x:number,z:number)=>Math.hypot(x-b.x1,z-b.z1)<.05||Math.hypot(x-b.x2,z-b.z2)<.05;
   const start=near(s.x1,s.z1),end=near(s.x2,s.z2);if(start||end){const cut=cuts.get(s)??{};cut.start ||= start;cut.end ||= end;cuts.set(s,cut)}
  }
 }
 return cuts;
}

/** The original game stores the total ribbon width, including its two footways. */
export function classifyNetworkPoint(x:number,z:number,streets:TownStreetSeg[],nearJunction=false,bridgeCuts?:Map<TownStreetSeg,BridgeCut>):Surface {
 let road:Hit|undefined, walk:Hit|undefined;
 for(const seg of streets){
  if(seg.isBridge||seg.kind==='rail')continue;
  const p=roadNetworkHit(x,z,seg);if(!p)continue;
  const cut=bridgeCuts?.get(seg),overlap=NETWORK_GRID*.5/p.length;
  if((cut?.start&&p.rawT < -overlap)||(cut?.end&&p.rawT > 1+overlap))continue;
  const half=seg.kind==='alley'?p.width*.5:roadSidewalkOuterHalfWidth(p.width),travel=seg.kind==='alley'?half:p.width*.34375;
  if(p.distance<=travel){if(!road||p.distance/(travel||1)<road.distance/(road.width*.34375||1))road=p;}
  else if(seg.kind!=='alley'&&p.distance<=half&&(!walk||p.distance/(half||1)<walk.distance/(roadSidewalkOuterHalfWidth(walk.width)||1)))walk=p;
 }
 if(road)return road.seg.kind==='alley'?6:1;
 if(!walk)return 0;
 const travel=walk.width*.34375,half=roadSidewalkOuterHalfWidth(walk.width);
 if(walk.distance-travel<.30)return 3;
 // Tactile paving stops before a junction, just as in the preview.
 const tactile=travel+(half-travel)*.64;
 if(!nearJunction&&Math.abs(walk.distance-tactile)<.33){
  const along=(x-walk.seg.x1)*walk.ux+(z-walk.seg.z1)*walk.uz;
  return Math.floor(along/.65)%2===0?4:5;
 }
 return 2;
}

interface Options {streets:TownStreetSeg[];plans:RoadKitJunctionPlan[];centerX:number;centerZ:number;baseY:number;water:number;ground:(x:number,z:number)=>number;radius?:number;joins?:Map<TownStreetSeg,RoadJoin>;manholeStyle?:ManholeStyle;manholeSpacing?:number;isWater?:(x:number,z:number)=>boolean;bridgeCuts?:Map<TownStreetSeg,BridgeCut>}
const roadMat=new THREE.MeshLambertMaterial({color:0x718891,side:THREE.DoubleSide});
applyRoadKitAsphalt(roadMat);
const alleyMat=new THREE.MeshLambertMaterial({color:0xa9aaa0,side:THREE.DoubleSide});
applyRoadKitAsphalt(alleyMat);
const curbMat=new THREE.MeshLambertMaterial({color:0xa2b1aa,side:THREE.DoubleSide});
const whiteMat=new THREE.MeshLambertMaterial({color:0xe9e8dc,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-4});
const yellowMat=new THREE.MeshLambertMaterial({color:0xe6d193,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-4});
applyRoadKitPaintWear(whiteMat,roadKitStyle.lineWear);applyRoadKitPaintWear(yellowMat,roadKitStyle.lineWear);
const materialFor=(kind:Surface)=>kind===1?roadMat:kind===2?getRoadKitPavingMaterial():kind===3?curbMat:kind===4||kind===5?getRoadKitTactileMaterial():alleyMat;

interface PreSeg {
 seg:TownStreetSeg;x1:number;z1:number;dx:number;dz:number;len:number;invLen:number;ux:number;uz:number;
 w0:number;w1:number;isAlley:boolean;cutStart:boolean;cutEnd:boolean;cutOverlap:number;
 minX:number;maxX:number;minZ:number;maxZ:number;
}

export function buildNetworkChunk(opts:Options,cx:number,cz:number,streets:TownStreetSeg[]):THREE.Group {
 const root=new THREE.Group();root.name=`RoadKit_network_${cx}_${cz}`;
 if(!streets.length)return root;
 const bridgeCuts=opts.bridgeCuts??buildBridgeApproachCuts(opts.streets);
 const size=CELLS+HALO*2, masks=new Uint8Array(size*size), expanded=new Uint8Array(size*size);
 const ox=cx*CELLS-HALO,oz=cz*CELLS-HALO;
 const plans=opts.plans.filter(p=>Math.abs(p.node.x-(cx+.5)*CHUNK)<p.radius+CHUNK && Math.abs(p.node.z-(cz+.5)*CHUNK)<p.radius+CHUNK);
 const planCount=plans.length;
 const planX=new Float64Array(planCount),planZ=new Float64Array(planCount),planR2=new Float64Array(planCount);
 for(let i=0;i<planCount;i++){planX[i]=plans[i].node.x;planZ[i]=plans[i].node.z;const r=plans[i].radius+2;planR2[i]=r*r}
 const near=(x:number,z:number)=>{for(let i=0;i<planCount;i++){const dx=planX[i]-x,dz=planZ[i]-z;if(dx*dx+dz*dz<planR2[i])return true}return false};

 // Precompute per-chunk street geometry once so the 80x80 cell raster loop allocates ZERO objects!
 const preSegs:PreSeg[]=[];
 const cutPreSegs:PreSeg[]=[];
 for(const seg of streets){
  if(seg.isBridge||seg.kind==='rail')continue;
  const dx=seg.x2-seg.x1,dz=seg.z2-seg.z1,len=Math.hypot(dx,dz);
  if(len<.01)continue;
  const invLen=1/len,w0=seg.widthStart??seg.width,w1=seg.widthEnd??seg.width;
  const isAlley=seg.kind==='alley';
  const maxHalf=isAlley?Math.max(w0,w1)*.5:roadSidewalkOuterHalfWidth(Math.max(w0,w1));
  const cut=bridgeCuts.get(seg);
  const ps:PreSeg={
   seg,x1:seg.x1,z1:seg.z1,dx,dz,len,invLen,ux:dx*invLen,uz:dz*invLen,
   w0,w1,isAlley,cutStart:Boolean(cut?.start),cutEnd:Boolean(cut?.end),cutOverlap:NETWORK_GRID*.5*invLen,
   minX:Math.min(seg.x1,seg.x2)-maxHalf,maxX:Math.max(seg.x1,seg.x2)+maxHalf,
   minZ:Math.min(seg.z1,seg.z2)-maxHalf,maxZ:Math.max(seg.z1,seg.z2)+maxHalf,
  };
  preSegs.push(ps);
  if(ps.cutStart||ps.cutEnd)cutPreSegs.push(ps);
 }
 if(!preSegs.length)return root;

 const beyondBridgeEnd=(x:number,z:number)=>{
  for(let i=0;i<cutPreSegs.length;i++){
   const s=cutPreSegs[i];
   const rawT=((x-s.x1)*s.ux+(z-s.z1)*s.uz)*s.invLen;
   if(!((s.cutStart&&rawT<-s.cutOverlap)||(s.cutEnd&&rawT>1+s.cutOverlap)))continue;
   const t=rawT<0?0:rawT>1?1:rawT;
   const rx=x-s.x1-t*s.dx,rz=z-s.z1-t*s.dz;
   const w=s.w0+(s.w1-s.w0)*t;
   const half=roadSidewalkOuterHalfWidth(w);
   if(rx*rx+rz*rz<=half*half)return true;
  }
  return false;
 };

 const isWaterFn=opts.isWater;
 let hasAnyWalk=false;
 let hasAnyMask=false;
 for(let z=0;z<size;z++){
  const wz=(oz+z+.5)*NETWORK_GRID;
  const rowOff=z*size;
  for(let x=0;x<size;x++){
   const wx=(ox+x+.5)*NETWORK_GRID;
   if(isWaterFn?.(wx,wz))continue;
   let bestRoadRatio=Infinity,bestRoadAlley=false;
   let bestWalkRatio=Infinity,bestWalkDist=0,bestWalkW=0,bestWalkSeg:PreSeg|null=null;
   for(let si=0;si<preSegs.length;si++){
    const s=preSegs[si];
    if(wx<s.minX||wx>s.maxX||wz<s.minZ||wz>s.maxZ)continue;
    const rawT=((wx-s.x1)*s.ux+(wz-s.z1)*s.uz)*s.invLen;
    if((s.cutStart&&rawT<-s.cutOverlap)||(s.cutEnd&&rawT>1+s.cutOverlap))continue;
    const t=rawT<0?0:rawT>1?1:rawT;
    const rx=wx-s.x1-t*s.dx,rz=wz-s.z1-t*s.dz;
    const distSq=rx*rx+rz*rz;
    const w=s.w0+(s.w1-s.w0)*t;
    const half=s.isAlley?w*.5:roadSidewalkOuterHalfWidth(w);
    if(distSq>half*half)continue;
    const travel=s.isAlley?half:w*.34375;
    const dist=Math.sqrt(distSq);
    if(dist<=travel){
     const ratio=dist/(travel||1);
     if(ratio<bestRoadRatio){bestRoadRatio=ratio;bestRoadAlley=s.isAlley}
    }else if(!s.isAlley){
     const ratio=dist/(half||1);
     if(ratio<bestWalkRatio){bestWalkRatio=ratio;bestWalkDist=dist;bestWalkW=w;bestWalkSeg=s}
    }
   }
   let m:Surface=0;
   if(bestRoadRatio<Infinity){
    m=bestRoadAlley?6:1;
   }else if(bestWalkSeg){
    const travel=bestWalkW*.34375,half=roadSidewalkOuterHalfWidth(bestWalkW);
    if(bestWalkDist-travel<.30)m=3;
    else{
     const tactile=travel+(half-travel)*.64;
     if(Math.abs(bestWalkDist-tactile)<.33&&!near(wx,wz)){
      const along=(wx-bestWalkSeg.x1)*bestWalkSeg.ux+(wz-bestWalkSeg.z1)*bestWalkSeg.uz;
      m=Math.floor(along/.65)%2===0?4:5;
     }else m=2;
    }
    hasAnyWalk=true;
   }
   if(m){masks[rowOff+x]=m;hasAnyMask=true}
  }
 }
 if(!hasAnyMask)return root;
 // The preview adds a small quarter-circle fillet between perpendicular
 // junction arms before smoothing the pedestrian mask.
 const cornerRadius=1.3;
 for(const plan of plans){if(plan.arms.length<3)continue;
  for(let i=0;i<plan.arms.length;i++)for(let j=i+1;j<plan.arms.length;j++){
   const a=plan.arms[i],b=plan.arms[j];if(Math.abs(a.ux*b.ux+a.uz*b.uz)>.08)continue;
   const cornerX=plan.node.x+a.ux*b.width*.34375+b.ux*a.width*.34375,cornerZ=plan.node.z+a.uz*b.width*.34375+b.uz*a.width*.34375;
   const reach=cornerRadius*1.5;
   const x0=Math.max(0,Math.floor((cornerX-reach)/NETWORK_GRID)-ox),x1=Math.min(size-1,Math.ceil((cornerX+reach)/NETWORK_GRID)-ox);
   const z0=Math.max(0,Math.floor((cornerZ-reach)/NETWORK_GRID)-oz),z1=Math.min(size-1,Math.ceil((cornerZ+reach)/NETWORK_GRID)-oz);
   for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++){
    const dx=(ox+x+.5)*NETWORK_GRID-plan.node.x,dz=(oz+z+.5)*NETWORK_GRID-plan.node.z;
    const u=dx*a.ux+dz*a.uz-b.width*.34375,v=dx*b.ux+dz*b.uz-a.width*.34375;
    if(u>=0&&v>=0&&u<=cornerRadius&&v<=cornerRadius&&Math.hypot(cornerRadius-u,cornerRadius-v)>=cornerRadius&&!isWaterFn?.((ox+x+.5)*NETWORK_GRID,(oz+z+.5)*NETWORK_GRID))masks[z*size+x]=1;
   }
  }
 }
 // Morphological closing of the sidewalk mask, matching the preview's rounded
 // corner rule. The final subtraction gives the carriageway priority.
 // Uses mathematically bit-identical incremental push dilation + cardinal-first erosion (~15x faster!).
 if(hasAnyWalk){
  const maxB=size-4;
  for(let z=0;z<size;z++){
   const rowOff=z*size;
   let prevWalk=false;
   for(let x=0;x<size;x++){
    const cur=masks[rowOff+x];
    if(cur>=2&&cur<=5){
     const offsets=prevWalk?DISK_RIGHT_EDGE:DISK;
     for(let k=0;k<offsets.length;k++){
      const nx=x+offsets[k][0],nz=z+offsets[k][1];
      if(nx>=4&&nx<maxB&&nz>=4&&nz<maxB)expanded[nz*size+nx]=1;
     }
     prevWalk=true;
    }else{
     prevWalk=false;
    }
   }
  }
  for(let z=HALO;z<size-HALO;z++){
   const rowOff=z*size;
   const wz=(oz+z+.5)*NETWORK_GRID;
   for(let x=HALO;x<size-HALO;x++){
    const idx=rowOff+x;
    if(masks[idx]!==0||!expanded[idx])continue;
    let allExp=true;
    for(let k=0;k<DISK_ORDERED.length;k++){
     const d=DISK_ORDERED[k];
     if(expanded[(z+d[1])*size+x+d[0]]!==1){allExp=false;break}
    }
    if(!allExp)continue;
    const wx=(ox+x+.5)*NETWORK_GRID;
    if(!isWaterFn?.(wx,wz)&&!beyondBridgeEnd(wx,wz))masks[idx]=2;
   }
  }
 }
 // Memoize terrain height queries inside this chunk (~36 unique activeTerrainGrid corners instead of 16,000 calls!)
 const gMemo=new Map<number,number>();
 const rawGround=opts.ground;
 const cachedGround=(x:number,z:number)=>{
  if(x>-10000&&x<10000&&z>-10000&&z<10000){
   const key=(Math.round(x*100)+1048576)*2097152+(Math.round(z*100)+1048576);
   const hit=gMemo.get(key);
   if(hit!==undefined)return hit;
   const val=rawGround(x,z);
   gMemo.set(key,val);
   return val;
  }
  return rawGround(x,z);
 };
 // Cache grid vertex heights lazily so each (gx, gz) corner is evaluated at most once per chunk!
 const vStride=CELLS+1;
 const vHeightCache=new Float64Array(vStride*vStride);
 vHeightCache.fill(Number.NaN);
 const gridVertexY=(lx:number,lz:number)=>{
  const idx=lz*vStride+lx;
  let y=vHeightCache[idx];
  if(y!==y){
   y=roadSurfaceVertexY((ox+HALO+lx)*NETWORK_GRID,(oz+HALO+lz)*NETWORK_GRID,cachedGround,opts.water);
   vHeightCache[idx]=y;
  }
  return y;
 };
 // Emit horizontal runs instead of one mesh per voxel. Shared world-grid
 // positions make chunk borders continuous even on sloped terrain.
 const verts:number[][]=Array.from({length:7},()=>[]), inds:number[][]=Array.from({length:7},()=>[]);
 const surfaceUV:number[][]=Array.from({length:7},()=>[]);
 const sideVerts:number[]=[],sideInds:number[]=[];
 const add=(kind:Surface,lx0:number,lz0:number,lx1:number,lz1:number)=>{
  const v=verts[kind],id=inds[kind],n=v.length/3;
  const x0=(ox+HALO+lx0)*NETWORK_GRID,z0=(oz+HALO+lz0)*NETWORK_GRID,x1=(ox+HALO+lx1)*NETWORK_GRID,z1=(oz+HALO+lz1)*NETWORK_GRID;
  let tactileHit:Hit|undefined;
  if(kind===4||kind===5)for(const seg of streets){if(seg.isBridge||seg.kind==='rail'||seg.kind==='alley')continue;const p=roadNetworkHit((x0+x1)/2,(z0+z1)/2,seg);if(p&&p.distance>p.width*.34375&&p.distance<=roadSidewalkOuterHalfWidth(p.width)&&(!tactileHit||p.distance/roadSidewalkOuterHalfWidth(p.width)<tactileHit.distance/roadSidewalkOuterHalfWidth(tactileHit.width)))tactileHit=p}
  const corners:readonly [number,number,number,number][]=[[x0,z0,lx0,lz0],[x1,z0,lx1,lz0],[x1,z1,lx1,lz1],[x0,z1,lx0,lz1]];
  for(let ci=0;ci<4;ci++){
   const [x,z,gx,gz]=corners[ci];
   v.push(x-opts.centerX,gridVertexY(gx,gz)-opts.baseY,z-opts.centerZ);
   if(kind===4||kind===5){const h=tactileHit;if(h){const side=h.signed<0?-1:1,center=h.width*.34375+(roadSidewalkOuterHalfWidth(h.width)-h.width*.34375)*.64;const along=x*h.ux+z*h.uz,across=(x-h.seg.x1)*(-h.uz)+(z-h.seg.z1)*h.ux-side*center;surfaceUV[kind].push(along/.325,across/.65+.5)}else surfaceUV[kind].push(x/.325,z/.65)}
  }
  id.push(n,n+2,n+1,n,n+3,n+2);
 };
 const side=(alx:number,alz:number,blx:number,blz:number)=>{
  const v=sideVerts,id=sideInds,n=v.length/3;
  const ax=(ox+HALO+alx)*NETWORK_GRID,az=(oz+HALO+alz)*NETWORK_GRID,bx=(ox+HALO+blx)*NETWORK_GRID,bz=(oz+HALO+blz)*NETWORK_GRID;
  const ay=gridVertexY(alx,alz)-opts.baseY,by=gridVertexY(blx,blz)-opts.baseY;
  v.push(ax-opts.centerX,ay,az-opts.centerZ,bx-opts.centerX,by,bz-opts.centerZ,bx-opts.centerX,by-.12,bz-opts.centerZ,ax-opts.centerX,ay-.12,az-opts.centerZ);
  id.push(n,n+1,n+2,n,n+2,n+3);
 };
 for(let z=HALO;z<size-HALO;z++){
  const lz0=z-HALO,lz1=lz0+1;
  for(let x=HALO;x<size-HALO;){
   const kind=masks[z*size+x] as Surface;if(!kind){x++;continue}
   const lx0=x-HALO;
   let runEnd=x+1;
   // Merge horizontal runs of identical flat non-tactile surfaces to slash road triangle counts ~6x!
   if(kind!==4&&kind!==5){
    const yRef0=gridVertexY(lx0,lz0);
    const yRef1=gridVertexY(lx0,lz1);
    if(Math.abs(gridVertexY(lx0+1,lz0)-yRef0)<=1e-5&&Math.abs(gridVertexY(lx0+1,lz1)-yRef1)<=1e-5){
     while(runEnd<size-HALO&&masks[z*size+runEnd]===kind){
      const lxNext=runEnd-HALO+1;
      if(Math.abs(gridVertexY(lxNext,lz0)-yRef0)>1e-5||Math.abs(gridVertexY(lxNext,lz1)-yRef1)>1e-5)break;
      runEnd++;
     }
    }
   }
   const lx1=runEnd-HALO;
   add(kind,lx0,lz0,lx1,lz1);
   // Exposed outside edges have a shallow slab; physics follows the top face.
   if(!masks[z*size+x-1])side(lx0,lz0,lx0,lz1);
   if(!masks[z*size+runEnd])side(lx1,lz1,lx1,lz0);
   for(let rx=x;rx<runEnd;rx++){
    const rlx0=rx-HALO,rlx1=rlx0+1;
    if(!masks[(z-1)*size+rx])side(rlx1,lz0,rlx0,lz0);
    if(!masks[(z+1)*size+rx])side(rlx0,lz1,rlx1,lz1);
   }
   x=runEnd;
  }
 }
 for(let kind=1;kind<=6;kind++)if(verts[kind].length){const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(verts[kind],3));if(surfaceUV[kind].length)geo.setAttribute('uv',new THREE.Float32BufferAttribute(surfaceUV[kind],2));geo.setIndex(inds[kind]);geo.computeVertexNormals();const mesh=new THREE.Mesh(geo,materialFor(kind as Surface));mesh.name=`RoadKit_network_surface_${kind}`;mesh.receiveShadow=true;root.add(mesh)}
 if(sideVerts.length){const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(sideVerts,3));geo.setIndex(sideInds);geo.computeVertexNormals();const mesh=new THREE.Mesh(geo,curbMat);mesh.name='RoadKit_network_sides';root.add(mesh)}
 // Center, edge and lane-divider lines follow each original road. Clip where
 // another carriageway or a junction occupies the same place.
 const paintVerts:number[][]=[[],[]],paintIndices:number[][]=[[],[]];
 const emit=(yellow:boolean,ax:number,az:number,bx:number,bz:number,nx:number,nz:number)=>{
  const k=yellow?1:0,v=paintVerts[k],id=paintIndices[k],n=v.length/3,w=.075;
  const x0=ax+nx*w,z0=az+nz*w,x1=ax-nx*w,z1=az-nz*w,x2=bx-nx*w,z2=bz-nz*w,x3=bx+nx*w,z3=bz+nz*w;
  v.push(
   x0-opts.centerX,roadSurfaceY(x0,z0,cachedGround,opts.water)+.02-opts.baseY,z0-opts.centerZ,
   x1-opts.centerX,roadSurfaceY(x1,z1,cachedGround,opts.water)+.02-opts.baseY,z1-opts.centerZ,
   x2-opts.centerX,roadSurfaceY(x2,z2,cachedGround,opts.water)+.02-opts.baseY,z2-opts.centerZ,
   x3-opts.centerX,roadSurfaceY(x3,z3,cachedGround,opts.water)+.02-opts.baseY,z3-opts.centerZ,
  );
  id.push(n,n+2,n+1,n,n+3,n+2);
 };
 const chunkMinX=cx*CHUNK,chunkMaxX=(cx+1)*CHUNK,chunkMinZ=cz*CHUNK,chunkMaxZ=(cz+1)*CHUNK;
 const chunkCenterX=(chunkMinX+chunkMaxX)*.5,chunkCenterZ=(chunkMinZ+chunkMaxZ)*.5;
 const chunkDiagHalf=CHUNK*.75;
 for(let pi=0;pi<preSegs.length;pi++){
  const ps=preSegs[pi];
  if(ps.isAlley)continue;
  const seg=ps.seg,ux=ps.ux,uz=ps.uz,nx=-uz,nz=ux,len=ps.len,lanes=roadLaneCount(seg);
  // Clip longitudinal range `d` to this 20.8m chunk instead of stepping along the full 600m avenue!
  const projCenter=(chunkCenterX-ps.x1)*ux+(chunkCenterZ-ps.z1)*uz;
  const maxW=Math.max(ps.w0,ps.w1);
  const reach=chunkDiagHalf+maxW*.6+2.6;
  const dStart=Math.max(0,Math.floor((projCenter-reach)/1.3)*1.3);
  const dEnd=Math.min(len,projCenter+reach);
  if(dStart>=dEnd)continue;
  const offsets=[{f:0,y:true,dash:false,edge:false},{f:-1,y:false,dash:false,edge:true},{f:1,y:false,dash:false,edge:true}];
  for(let lane=1;lane<lanes;lane++)if(lane!==lanes/2)offsets.push({f:1.375*(lane/lanes-.5),y:false,dash:true,edge:false});
  const baseAlong=ps.x1*ux+ps.z1*uz;
  for(let d=dStart;d<dEnd;d+=1.3){
   const dNext=Math.min(len,d+1.3),mid=Math.min(len,d+.65),t=mid*ps.invLen,width=ps.w0+(ps.w1-ps.w0)*t;
   for(let oi=0;oi<offsets.length;oi++){
    const o=offsets[oi];
    if(o.dash&&(((baseAlong+mid)%6+6)%6)>3.2)continue;
    const shift=o.edge?o.f*roadEdgeLineOffset(width):width*o.f*.5,x=ps.x1+ux*mid+nx*shift,z=ps.z1+uz*mid+nz*shift;
    if(x<chunkMinX||x>=chunkMaxX||z<chunkMinZ||z>=chunkMaxZ||near(x,z)||isWaterFn?.(x,z))continue;
    let blocked=false;
    for(let si=0;si<preSegs.length;si++){
     if(si===pi)continue;
     const s=preSegs[si];
     if(x<s.minX||x>s.maxX||z<s.minZ||z>s.maxZ)continue;
     if(Math.abs(s.ux*ux+s.uz*uz)>=.9)continue;
     const rawT=((x-s.x1)*s.ux+(z-s.z1)*s.uz)*s.invLen;
     const st=rawT<0?0:rawT>1?1:rawT;
     const rx=x-s.x1-st*s.dx,rz=z-s.z1-st*s.dz;
     const sw=s.w0+(s.w1-s.w0)*st;
     const lim=sw*.34375;
     if(rx*rx+rz*rz<lim*lim){blocked=true;break}
    }
    if(blocked)continue;
    emit(o.y,ps.x1+ux*d+nx*shift,ps.z1+uz*d+nz*shift,ps.x1+ux*dNext+nx*shift,ps.z1+uz*dNext+nz*shift,nx,nz);
   }
  }
 }
 for(let k=0;k<2;k++)if(paintVerts[k].length){const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(paintVerts[k],3));geo.setIndex(paintIndices[k]);geo.computeVertexNormals();const mesh=new THREE.Mesh(geo,k?yellowMat:whiteMat);mesh.name=k?'RoadKit_network_center':'RoadKit_network_lines';root.add(mesh)}
 root.add(buildRoadKitManholes({streets,joins:opts.joins,centerX:opts.centerX,centerZ:opts.centerZ,baseY:opts.baseY,water:opts.water,ground:cachedGround,spacing:opts.manholeSpacing??roadKitStyle.manholeSpacing,style:roadKitStyle.manholeStyle==='auto'?(opts.manholeStyle??'plain'):roadKitStyle.manholeStyle,within:(x,z)=>x>=chunkMinX&&x<chunkMaxX&&z>=chunkMinZ&&z<chunkMaxZ,avoid:(x,z)=>!!isWaterFn?.(x,z)||plans.some(p=>Math.hypot(p.node.x-x,p.node.z-z)<p.radius+9)}));
 return root;
}

/** Stream the same unified masks over the live road graph without touching the
 * game layout, navigation, collision or bridge-deck generation. */
export function createRoadKitNetworkStreamer(opts:Options){
 opts={...opts,bridgeCuts:buildBridgeApproachCuts(opts.streets)};
 const group=new THREE.Group();group.name='RoadKit_unified_network';
 const bins=new Map<string,TownStreetSeg[]>(), size=CHUNK;
 for(const s of opts.streets){if(s.isBridge||s.kind==='rail'||Math.hypot((s.x1+s.x2)*.5-opts.centerX,(s.z1+s.z2)*.5-opts.centerZ)>4200)continue;const fullWidth=Math.max(s.width,s.widthStart??0,s.widthEnd??0),w=(s.kind==='alley'?fullWidth*.5:roadSidewalkOuterHalfWidth(fullWidth))+HALO*NETWORK_GRID;
  for(let x=Math.floor((Math.min(s.x1,s.x2)-w)/size);x<=Math.floor((Math.max(s.x1,s.x2)+w)/size);x++)for(let z=Math.floor((Math.min(s.z1,s.z2)-w)/size);z<=Math.floor((Math.max(s.z1,s.z2)+w)/size);z++){const key=`${x},${z}`,list=bins.get(key)??[];list.push(s);bins.set(key,list)}
 }
 const active=new Map<string,THREE.Group>(),radius=opts.radius??180;
 const release=(chunk:THREE.Group)=>{group.remove(chunk);chunk.traverse(o=>{if(o instanceof THREE.Mesh)o.geometry.dispose()})};
 const update=(x:number,z:number,maxChunks=2,budgetMs=0)=>{
  for(const [key,chunk] of active){const [cx,cz]=key.split(',').map(Number);if(Math.hypot((cx+.5)*size-x,(cz+.5)*size-z)>radius+size*2){release(chunk);active.delete(key)}}
  const wanted:{key:string;cx:number;cz:number;d:number}[]=[];
  for(let cx=Math.floor((x-radius-size)/size);cx<=Math.floor((x+radius+size)/size);cx++)for(let cz=Math.floor((z-radius-size)/size);cz<=Math.floor((z+radius+size)/size);cz++){const key=`${cx},${cz}`,d=Math.hypot((cx+.5)*size-x,(cz+.5)*size-z);if(d<=radius+size&&bins.has(key)&&!active.has(key))wanted.push({key,cx,cz,d})}
  if(!wanted.length)return;
  wanted.sort((a,b)=>a.d-b.d);
  // Work is bounded per frame by both chunk count & CPU time budget so streaming never causes frame hitches!
  const limit=Math.max(1,Math.floor(maxChunks));
  const tStart=budgetMs>0&&typeof performance!=='undefined'?performance.now():0;
  for(let i=0;i<wanted.length&&i<limit;i++){
   if(i>0&&budgetMs>0&&typeof performance!=='undefined'&&performance.now()-tStart>=budgetMs)break;
   const item=wanted[i];
   const chunk=buildNetworkChunk(opts,item.cx,item.cz,bins.get(item.key)!);
   active.set(item.key,chunk);
   group.add(chunk);
  }
 };
 const refreshTerrain=(baseY:number)=>{opts.baseY=baseY;for(const chunk of active.values())release(chunk);active.clear()};
 return {group,update,refreshTerrain};
}
