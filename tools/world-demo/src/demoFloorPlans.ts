import * as THREE from 'three';
import type { MapBounds, LocalFloorMap } from '../../../src/components/localFloorMap';
import type { TownCollider, ProximityAutoDoor3D } from '../../../src/world3d/townTypes';

import type {CredentialArea} from './sceneCredentials';

type Label = LocalFloorMap['labels'][number];
interface Floor {
  bounds?: MapBounds;
  label: string;
  y: number;
  labels?: Label[];
  restricted?: CredentialArea[];
}

export function restrictedAreas(floor:Floor){
  return (floor.restricted??[]).filter(zone=>!zone.canEnter?.());
}

export interface DemoMapArea {
  name: string;
  bounds: MapBounds;
  floors: Floor[];
  ceiling?: number;
  wholeScene?: boolean;
}

export function restrictedCredentialFloor(root:THREE.Object3D,x:number,y:number,z:number){
  const areas:DemoMapArea[]=root.userData.mapAreas??[];
  for(const area of areas){
    if(y>=(area.ceiling??Infinity)||x<area.bounds.minX||x>area.bounds.maxX||z<area.bounds.minZ||z>area.bounds.maxZ)continue;
    const floorsBelowPlayer=area.floors.filter(f=>f.y<=y+.4);
    const floor=floorsBelowPlayer[floorsBelowPlayer.length-1];
    if(floor?.restricted?.some(r=>r.canEnter&&!r.canEnter()&&x>=r.minX&&x<=r.maxX&&z>=r.minZ&&z<=r.maxZ))return floor;
  }
}

export function registerMapArea(root: THREE.Object3D, area: DemoMapArea) {
  (root.userData.mapAreas ??= []).push(area);
}

const paper = '#e8e4d7', floorColor = '#fff5de', outside = '#c4cfbe';
const stairs = '#b89869', wall = '#34494a', fitting = '#b4c8bf';
export interface DemoSurface { bounds: MapBounds; top: number; slopeX?: number; travelX?: number; stair: boolean }
interface Road { mesh: THREE.Mesh; transform: THREE.Matrix4; color: string }

function roadColor(name: string) {
  if (/^(road_surface|ramp_surface|path_base|roadside_parking|bridge_0)/i.test(name)) return '#818e90';
  if (/^(sidewalk|non_motor_lane|(?:tower_._)?floor_01_slab|.*footprint)/i.test(name)) return '#b5b3a4';
  if (/^(lane_markings|crosswalks|merge_markings)/i.test(name)) return '#f9f2d3';
  return undefined;
}

function drawRoads(ctx: CanvasRenderingContext2D, roads: Road[]) {
  const vertices = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (const {mesh, transform, color} of roads) {
    const {index, attributes} = mesh.geometry, points = attributes.position;
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0, length = index?.count ?? points.count; i + 2 < length; i += 3) {
      for (let k = 0; k < 3; k++) vertices[k].fromBufferAttribute(points, index ? index.getX(i+k) : i+k).applyMatrix4(transform);
      const [a,b,c] = vertices;
      if ((b.z-a.z)*(c.x-a.x) - (b.x-a.x)*(c.z-a.z) <= 0) continue;
      ctx.moveTo(a.x,a.z); ctx.lineTo(b.x,b.z); ctx.lineTo(c.x,c.z); ctx.closePath();
    }
    ctx.fill();
  }
}

function rect(ctx: CanvasRenderingContext2D, b: MapBounds, color: string) {
  ctx.fillStyle = color;
  ctx.fillRect(b.minX, b.minZ, b.maxX-b.minX, b.maxZ-b.minZ);
}
const boundsOf = (box: THREE.Box3): MapBounds => ({minX:box.min.x,maxX:box.max.x,minZ:box.min.z,maxZ:box.max.z});

export function passageDoors(model: THREE.Object3D): ProximityAutoDoor3D[] {
  const doors = new Set<ProximityAutoDoor3D>([
    ...(model.userData.demoDoors ?? []),
    ...(model.userData.storefrontDoors ?? []),
  ]);
  return [...doors].filter(d => d.collider && !d.interactionKind && !d.furnitureParts);
}

export function createDemoPlans(root: THREE.Object3D, name: string) {
  const areas: DemoMapArea[] = root.userData.mapAreas ?? [];
  const colliders: TownCollider[] = root.userData.demoColliders ?? [];
  const passages = passageDoors(root);
  const doors = new Set(passages.map(d => d.collider));
  const movingLeaves = new Set(passages.flatMap(d => d.swingLeafCollider ? [d.swingLeafCollider] : []));
  const surfaces: DemoSurface[] = [], roads: Road[] = [];
  // New venues register their walkable slabs with the physics system. The car
  // floor moves independently and navigation handles it as an elevator ride.
  const ground = new Set<THREE.Object3D>(root.userData.groundSurfaces ?? []);
  const site = new THREE.Box3();
  root.updateWorldMatrix(true, true);
  const inverse = root.matrixWorld.clone().invert();
  root.traverse(node => {
    if (!(node instanceof THREE.Mesh) || node instanceof THREE.InstancedMesh) return;
    if (node.name === '扶梯行走面') {
      const vertices=node.geometry.attributes.position, matrix=inverse.clone().multiply(node.matrixWorld);
      for(let i=0;i+3<vertices.count;i+=2){
        const a=new THREE.Vector3().fromBufferAttribute(vertices,i).applyMatrix4(matrix);
        const b=new THREE.Vector3().fromBufferAttribute(vertices,i+3).applyMatrix4(matrix);
        surfaces.push({bounds:boundsOf(new THREE.Box3().setFromPoints([a,b])),top:a.y,slopeX:(b.y-a.y)/(b.x-a.x),travelX:node.userData.travelDirection,stair:true});
      }
      return;
    }
    const color = roadColor(node.name);
    const surface = (ground.has(node) && !node.userData.furnitureSupport && !node.userData.furnitureGround && node.name !== '轿厢地板' && node.name !== '家具承载面') || /^(Villa_(ground_floor|upper_floor|garage_floor|terrace_deck|covered_yard|.*patio|.*landing|stair_tread)|Switchback_stair_tread|Switchback_turn_landing|WalkIn_upper_floor_slab|Outdoor_gallery_\d+|Apartment_(floor_\d+|roof)$|Steel_(roof_)?stair_tread|Stair_.*landing|地下商业层|街道盖板|扶梯上平台与连桥|连桥侧翼|扶梯梳齿平台|楼梯踏面)/i.test(node.name);
    if (!color && !surface && !/^(Apartment_site|district_ground|Ground|Terrain)$/i.test(node.name)) return;
    const geo = node.geometry;
    if (!geo.boundingBox) geo.computeBoundingBox();
    if (!geo.boundingBox || geo.boundingBox.isEmpty()) return;
    const transform = inverse.clone().multiply(node.matrixWorld);
    const box = geo.boundingBox.clone().applyMatrix4(transform);
    site.union(box);
    if (color) roads.push({mesh:node,transform,color});
    if (surface) surfaces.push({bounds:boundsOf(box),top:box.max.y,stair:/stair|landing|楼梯|踏步|梳齿/i.test(node.name)});
  });
  for (const {bounds:b} of areas) {
    site.expandByPoint(new THREE.Vector3(b.minX,0,b.minZ));
    site.expandByPoint(new THREE.Vector3(b.maxX,0,b.maxZ));
  }
  if (site.isEmpty()) site.setFromObject(root);
  if (site.isEmpty()) site.set(new THREE.Vector3(-32,0,-32),new THREE.Vector3(32,0,32));
  site.expandByScalar(3);
  const outdoor: DemoMapArea = {name,bounds:boundsOf(site),floors:[{label:'室外',y:0}]};
  const images = new Map<Floor, HTMLCanvasElement>();
  function image(area: DemoMapArea, index: number) {
    const f = area.floors[index], cached = images.get(f);
    if (cached) return cached;
    const b = f.bounds ?? area.bounds, w = b.maxX-b.minX, d = b.maxZ-b.minZ;
    const canvas = document.createElement('canvas'), scale = 1100 / Math.max(w,d,1);
    canvas.width = Math.max(1,Math.round(w*scale)); canvas.height = Math.max(1,Math.round(d*scale));
    const ctx = canvas.getContext('2d')!;
    ctx.setTransform(canvas.width/w,0,0,canvas.height/d,-b.minX*canvas.width/w,-b.minZ*canvas.height/d);
    rect(ctx,b,area === outdoor ? outside : paper);
    if (area === outdoor) {
      drawRoads(ctx,roads);
      for (const a of areas) {
        rect(ctx,a.bounds,'#8fa49b');
        ctx.strokeStyle = wall; ctx.lineWidth = 0.55;
        ctx.strokeRect(a.bounds.minX,a.bounds.minZ,a.bounds.maxX-a.bounds.minX,a.bounds.maxZ-a.bounds.minZ);
      }
    } else {
      const visibleSurfaces = surfaces.filter(s => s.bounds.minX < b.maxX && s.bounds.maxX > b.minX &&
        s.bounds.minZ < b.maxZ && s.bounds.maxZ > b.minZ &&
        (s.stair ? s.top > f.y-.3 && s.top < (area.floors[index+1]?.y ?? f.y+1)+.1 : Math.abs(s.top-f.y)<.6));
      if (!visibleSurfaces.some(s=>!s.stair)) rect(ctx,b,floorColor);
      for (const s of visibleSurfaces) {
        rect(ctx,s.bounds,s.stair ? stairs : floorColor);
        if (s.stair) {
          ctx.strokeStyle = '#735d43'; ctx.lineWidth = .09;
          ctx.strokeRect(s.bounds.minX,s.bounds.minZ,s.bounds.maxX-s.bounds.minX,s.bounds.maxZ-s.bounds.minZ);
        }
      }
    }
    for (const c of colliders) {
      if (movingLeaves.has(c)||c.accessGuard) continue; // The plan already marks the fixed door opening.
      const x = c.cx ?? (c.minX+c.maxX)/2, z = c.cz ?? (c.minZ+c.maxZ)/2;
      if (area === outdoor && ((c.height ?? 0)<1 || areas.some(a=>x >= a.bounds.minX && x <= a.bounds.maxX && z >= a.bounds.minZ && z <= a.bounds.maxZ))) continue;
      const low = c.minY ?? 0, high = c.maxY ?? low+(c.height ?? 9);
      if (low > f.y+1.65 || high < f.y+.3 || x < b.minX-.3 || x > b.maxX+.3 || z < b.minZ-.3 || z > b.maxZ+.3) continue;
      const hw = Math.max(c.halfW ?? (c.maxX-c.minX)/2, .09), hd = Math.max(c.halfD ?? (c.maxZ-c.minZ)/2,.09);
      ctx.save(); ctx.translate(x,z); ctx.rotate(-(c.rotY ?? 0));
      ctx.fillStyle = doors.has(c) ? '#cfaa66' : Math.min(hw,hd)<.65 && high-f.y>1.5 ? wall : fitting;
      ctx.fillRect(-hw,-hd,hw*2,hd*2); ctx.restore();
    }
    for (const r of restrictedAreas(f)) rect(ctx,r,'#5c6866');
    images.set(f,canvas);
    return canvas;
  }
  function invalidateAccess(){
    images.clear();doors.clear();
    for(const d of passageDoors(root))doors.add(d.collider);
  }
  return { areas, outdoor, image, surfaces, invalidateAccess };
}
