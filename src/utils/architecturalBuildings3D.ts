import {mountRaisedLetters} from '../world3d/signage/raisedLetters';
import { createStripedStorefrontAwning } from '../world3d/storefrontAwning3D';
import { getFacadeBrickTexture, getFacadePlasterTexture, getFacadePosterTexture } from '../world3d/facadeMaterials3D';
import { createCommercialSign3D, createVoxelLetterSign, type StorefrontStyle } from '../world3d/storefrontSign3D';
import { getVoxelMartFloorTexture, type MartFeatures } from '../world3d/interiors/martFixtures3D';
import { buildResidentialOutdoor3D, NO_RESIDENTIAL_OUTDOOR, outdoorObstacleColliders, type ResidentialOutdoorOptions } from '../world3d/residentialOutdoor3D';
import * as THREE from 'three';
import type { WalkableStairAndFloorZone3D } from '../data/survivorsTactics';
import { createSwitchbackStairPlan3D, WALK_IN_INNER_WALL_FACE, WALK_IN_WALL_THICKNESS } from '../world3d/walkInStairPlan3D';
import { getNpcWalkSpriteFrames } from '../data/worldTextures3D';
import {
  furnishWalkInInterior3D,
  type WalkInBuildingKind,
} from '../world3d/interiors/interiorFurnishings3D';
import { registerNightReactiveHook } from '../world3d/townAssetLoader';
import { mergeStaticMeshesInGroup3D } from '../world3d/mergeStaticMeshes3D';
import { getHeldHotelKeycard, type ProximityAutoDoor3D, type TownCollider, type TownInteractPoint } from '../world3d/townTypes';
import { VoxelGrid3D, getSharedIndoorLitVoxelMaterial, getSharedVoxelArchMaterial } from '../world3d/voxelMesher3D';
import { addVoxelBox, createVoxelPokeball3D } from '../world3d/voxelProps3D';
import { createBreakerPanel, createIndoorAirConditioner, createOutdoorAirConditioner } from '../world3d/buildingServices3D';
import { createCurtain, type DemoCurtain } from '../world3d/windowCurtains3D';

export type { WalkInBuildingKind, ProximityAutoDoor3D };
export type ArchBuildingCollider = TownCollider;

const AUTO_DOOR_TRAVEL_SECONDS = 1;

export function updateProximityAutoDoors3D(
  doors: ProximityAutoDoor3D[],
  actors: { x: number; y: number; z: number }[],
  dt: number,
): void {
  for (let i = 0; i < doors.length; i++) {
    const d = doors[i];
    const mode = d.mode ?? 'auto';
    let shouldOpen = false;

    if (mode === 'auto') {
      const closeRadius = d.triggerRadius + 0.75;
      const thresh = d.openT > 0.2 ? closeRadius : d.triggerRadius;
      for (let a = 0; a < actors.length; a++) {
        const act = actors[a];
        if (Math.abs(act.y - d.worldY) > 2.65) continue;
        if (Math.hypot(act.x - d.worldX, act.z - d.worldZ) <= thresh) {
          shouldOpen = true;
          break;
        }
      }
    } else {
      // Manual & Hotel Keycard doors NEVER auto-open on approach!
      // Once explicitly opened by the player, gently close back after all actors walk far away (> 10.5m).
      if (d.isOpen) {
        let anyoneNearby = false;
        for (let a = 0; a < actors.length; a++) {
          const act = actors[a];
          if (Math.abs(act.y - d.worldY) <= 3.2 && Math.hypot(act.x - d.worldX, act.z - d.worldZ) <= 10.5) {
            anyoneNearby = true;
            break;
          }
        }
        if (!anyoneNearby) {
          d.isOpen = false;
        }
      }
      shouldOpen = Boolean(d.isOpen);
    }

    const target = shouldOpen ? 1.0 : 0.0;
    if (mode === 'auto') {
      // Advance a one-way stroke in seconds. Both directions use the same
      // eased track, including when someone approaches a closing door again.
      const step = Math.max(0, dt) / AUTO_DOOR_TRAVEL_SECONDS;
      const phase = THREE.MathUtils.clamp(d.openT + (shouldOpen ? step : -step), 0, 1);
      if (phase !== d.openT) {
        d.openT = phase;
        d.applyOpenT(THREE.MathUtils.smoothstep(phase, 0, 1), d.swingDir ?? 1);
      }
    } else if (Math.abs(d.openT - target) > 0.004) {
      const speed = shouldOpen ? 7.8 : 4.6;
      d.openT += (target - d.openT) * Math.min(1, dt * speed);
      if (Math.abs(d.openT - target) <= 0.006) d.openT = target;
      const eased = 1 - Math.pow(1 - d.openT, 2.2);
      d.applyOpenT(eased, d.swingDir ?? 1);
    }
    const passable = d.openT > (d.mechanism === 'sliding' ? 0.85 : 0.42);
    if (d.collider) d.collider.disabled = passable;
    if (d.accessFog) d.accessFog.visible = !passable && !d.isOpen && getHeldHotelKeycard(d.hotelId) !== d.roomNumber;
  }
}

/** Sets `door.swingDir` based on which side of the door plane `(actorX, actorZ)` stands on so the leaf ALWAYS swings AWAY! */
export function orientDoorSwingAwayFromActor(
  door: ProximityAutoDoor3D,
  actorX: number,
  actorZ: number,
): void {
  if (door.openT > 0.08) return;
  if (door.normalX === undefined || door.normalZ === undefined) {
    door.swingDir = 1;
    return;
  }
  const dot = (actorX - door.worldX) * door.normalX + (actorZ - door.worldZ) * door.normalZ;
  door.swingDir = dot >= 0 ? 1 : -1;
}

export interface BuiltUnifiedBuildingResult {
  shellGroup: THREE.Group;
  npcs: THREE.Mesh[];
  colliders: ArchBuildingCollider[];
  autoDoors: ProximityAutoDoor3D[];
  interactPoints: TownInteractPoint[];
  stairZone?: WalkableStairAndFloorZone3D;
  stories: 1 | 2;
  floor1CeilingY: number;
  floor2CeilingY: number;
  dualDoors: boolean;
  previewCutaway: { halfW: number; halfD: number; upperFloorY: number; roofY:number; stories: 1 | 2; frontVisuals: THREE.Object3D[]; backVisuals:THREE.Object3D[]; leftVisuals:THREE.Object3D[]; rightVisuals:THREE.Object3D[]; roofVisuals: THREE.Object3D[]; upperVisuals: THREE.Object3D[] };
  disposePreview: () => void;
}

const ARCH_VOX_CACHE = new Map<string, THREE.BufferGeometry>();
function getCachedCeilingChandelierGeo(): THREE.BufferGeometry {
  const key = 'vox_ceiling_chandelier_v1';
  let geo = ARCH_VOX_CACHE.get(key);
  if (!geo) {
    const g = new VoxelGrid3D(14, 6, 14);
    g.fillBox(5, 4, 5, 8, 5, 8, 0xcbd5e1);
    g.fillBox(2, 2, 2, 11, 3, 11, 0xffe066, 0xffe066);
    g.fillBox(4, 0, 4, 9, 1, 9, 0xfff9db, 0xfff3bf);
    geo = g.toGreedyGeometry(0.14);
    ARCH_VOX_CACHE.set(key, geo);
  }
  return geo;
}
function getCachedCommercialLedGeo():THREE.BufferGeometry {
 const key='commercial_led_strip_v2';let geo=ARCH_VOX_CACHE.get(key);
 if(!geo){const grid=new VoxelGrid3D(40,4,5);grid.fillBox(0,2,0,39,3,4,0x8e9da0);grid.fillBox(1,1,1,38,1,3,0xf5fff1,0xe6fff0);geo=grid.toGreedyGeometry(.08);ARCH_VOX_CACHE.set(key,geo)}return geo;
}

function getCachedDoorLanternGeo(): THREE.BufferGeometry {
  const key = 'vox_door_sconce_lantern_v1';
  let geo = ARCH_VOX_CACHE.get(key);
  if (!geo) {
    const g = new VoxelGrid3D(6, 10, 6);
    g.fillBox(1, 8, 0, 4, 9, 4, 0x2b3040);
    g.fillBox(0, 7, 0, 5, 7, 5, 0x3b4254);
    g.fillBox(1, 2, 1, 4, 6, 4, 0xffe066, 0xffe066);
    g.fillBox(1, 0, 1, 4, 1, 4, 0x2b3040);
    geo = g.toGreedyGeometry(0.11);
    ARCH_VOX_CACHE.set(key, geo);
  }
  return geo;
}

let SHARED_SPILL_MAT: THREE.MeshBasicMaterial | null = null;
function getSharedStorefrontSpillMat(): THREE.MeshBasicMaterial {
  if (SHARED_SPILL_MAT) return SHARED_SPILL_MAT;
  const spillCanvas = document.createElement('canvas');
  spillCanvas.width = 64;
  spillCanvas.height = 64;
  const sCtx = spillCanvas.getContext('2d');
  if (sCtx && typeof sCtx.createImageData === 'function') {
    // Soft directional storefront window-spill falloff: warm glow right outside the glass/doorway
    // fading smoothly sideways and outward onto the sidewalk — zero harsh polygonal cutoffs!
    const img = sCtx.createImageData(64, 64);
    if (img?.data) {
      for (let y = 0; y < 64; y++) {
        const v = (y + 0.5) / 64; // 0 = building storefront facade, 1 = outer sidewalk edge
        const depthFade = Math.pow(Math.max(0, 1 - v), 1.85) * Math.min(1, v * 9.0);
        for (let x = 0; x < 64; x++) {
          const u = ((x + 0.5) / 64) * 2 - 1; // -1..1 across storefront width
          const sideFade = Math.pow(Math.max(0, 1 - u * u), 1.45);
          // Slightly stronger warm pool right in front of the center entrance door
          const doorBoost = 0.72 + 0.28 * Math.exp(-u * u * 5.0);
          const a = Math.max(0, Math.min(1, depthFade * sideFade * doorBoost));
          const idx = (y * 64 + x) * 4;
          img.data[idx] = 255;
          img.data[idx + 1] = 216;
          img.data[idx + 2] = 136;
          img.data[idx + 3] = Math.round(a * 255);
        }
      }
      sCtx.putImageData(img, 0, 0);
    }
  }
  const spillTex = new THREE.CanvasTexture(spillCanvas);
  spillTex.colorSpace = THREE.SRGBColorSpace;
  SHARED_SPILL_MAT = new THREE.MeshBasicMaterial({
    map: spillTex,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -10,
    polygonOffsetUnits: -10,
  });
  registerNightReactiveHook((glow) => {
    if (SHARED_SPILL_MAT) {
      SHARED_SPILL_MAT.opacity = glow * 0.34;
    }
  });
  return SHARED_SPILL_MAT;
}

function makeLocalObb(
  lotX: number,
  lotZ: number,
  lotRotY: number,
  lx: number,
  lz: number,
  hw: number,
  hd: number,
  localRotY: number,
  height: number,
  interiorId: string,
  minY?: number,
  maxY?: number,
): ArchBuildingCollider {
  const cos = Math.cos(lotRotY);
  const sin = Math.sin(lotRotY);
  const wx = lotX + lx * cos + lz * sin;
  const wz = lotZ - lx * sin + lz * cos;
  const r = Math.hypot(hw, hd);
  return {
    minX: wx - r,
    maxX: wx + r,
    minZ: wz - r,
    maxZ: wz + r,
    cx: wx,
    cz: wz,
    halfW: hw,
    halfD: hd,
    rotY: lotRotY + localRotY,
    height,
    minY,
    maxY,
    interiorId,
  };
}

function spawnGbaNpc(key: string, x: number, y: number, z: number, height = 2.48): THREE.Mesh {
  const frames = getNpcWalkSpriteFrames(key);
  const geo = new THREE.PlaneGeometry(height * 0.86, height);
  geo.translate(0, height * 0.5, 0);
  const mat = new THREE.MeshBasicMaterial({
    map: frames.down_idle0,
    transparent: true,
    alphaTest: 0.15,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geo, mat);
  // CRITICAL: YXZ rotation order keeps indoor NPCs 100% vertical to the floor from every camera angle!
  mesh.rotation.order = 'YXZ';
  mesh.position.set(x, y, z);
  mesh.userData.walkFrames = frames;
  return mesh;
}

/**
 * Builds a Unified MagicaVoxel + Modern Street-Storefront Walk-In Building:
 * - Street-facing front (`+Z`) ONLY has panoramic floor-to-ceiling storefront glass & auto-opening doors!
 * - Non-street sides (`±X`) are solid stepped voxel masonry walls with warm RSE amber/cream interior wainscoting!
 * - Rear (`-Z`) is a solid masonry wall with a default-closed proximity auto-opening rear service/back door (`后门`)!
 * - Topped with stepped MagicaVoxel roofs, voxel HVAC greebles & 3D Voxel Pokéball beacon!
 */
export function getWalkInStoreyDimensions(kind:WalkInBuildingKind){
  const stories:1|2=kind==='hotel'||kind==='house'||kind==='pokemon_center'||kind==='restaurant'?2:1;
  // Use one shared storey size for the playable shops and houses. The
  // number of storeys stays specific to the building's original design.
  const heightScale=1.5;
  const first=7.5;
  const entryDoor=kind==='house'?4.8:3.85*heightScale,entryDoorWidth=kind==='house'?4.2:6.2;
  return {stories,heightScale,first,second:stories===2?7.5:0,entryDoor,entryDoorWidth,rearDoor:entryDoor,rearDoorWidth:entryDoorWidth};
}

export function buildUnifiedWalkInBuilding3D(opts: {
  kind: WalkInBuildingKind;
  interiorId: string;
  townName: string;
  lotX: number;
  lotZ: number;
  baseWorldY: number;
  localX: number;
  localY: number;
  localZ: number;
  rotY: number;
  width: number;
  depth: number;
  floorTex: THREE.CanvasTexture;
  woodFloorTex: THREE.CanvasTexture;
  signTex?: THREE.CanvasTexture;
  storefrontStyle?: StorefrontStyle;
  posterWear?: number;
  martFeatures?: Partial<MartFeatures>;
  martShelfScale?: number;
  /** The movement controller lands on furnished mesh surfaces as well as floor slabs. */
  walkOnFurniture?: boolean;
  residentialOutdoor?: Partial<ResidentialOutdoorOptions>;
  onRegisterSpinner?: (obj: THREE.Object3D) => void;
}): BuiltUnifiedBuildingResult {
  const {
    kind,
    interiorId,
    townName,
    lotX,
    lotZ,
    baseWorldY,
    localX,
    localY,
    localZ,
    rotY,
    width,
    depth,
    floorTex,
    woodFloorTex,
    signTex,
    storefrontStyle = 'friendly',
    posterWear = .35,
    martFeatures,
    martShelfScale,
    residentialOutdoor,
    onRegisterSpinner,
  } = opts;

  const w = width * 0.94;
  const d = depth * 0.94;
  const {stories,heightScale,first:H1,second:H2,entryDoor,entryDoorWidth,rearDoor,rearDoorWidth}=getWalkInStoreyDimensions(kind);
  const dualDoors = false;
  // Storey heights drive both the shell and the walkable upper floor.
  const totalWallH = H1 + H2;
  const floor1Y = 0.16;
  const floor2Y = floor1Y + H1;

  const shellGroup = new THREE.Group();
  shellGroup.position.set(localX, localY, localZ);
  shellGroup.rotation.y = rotY;

  const npcs: THREE.Mesh[] = [];
  const colliders: ArchBuildingCollider[] = [];
  const autoDoors: ProximityAutoDoor3D[] = [];
  const interactPoints: TownInteractPoint[] = [];
  const cosLot = Math.cos(rotY);
  const sinLot = Math.sin(rotY);
  const localToWorldXZ = (lxP: number, lzP: number) => ({
    wx: lotX + lxP * cosLot + lzP * sinLot,
    wz: lotZ - lxP * sinLot + lzP * cosLot,
  });

  const palette =
    kind === 'pokemon_center'
      ? { ext: 0xf8f9fa, trim: 0xe03131, inner: 0xd99b52, wainscot: 0xf4eed7, roof: 0xd93829 }
      : kind === 'poke_mart'
        ? { ext: 0xf1f5f9, trim: 0x1c7ed6, inner: 0xe2e8f0, wainscot: 0xf8fafc, roof: 0x1971c2 }
        : kind === 'hotel'
          ? { ext: 0xfef3c7, trim: 0xd97706, inner: 0xeed9b7, wainscot: 0xfdf8ee, roof: 0xb45309 }
          : kind === 'restaurant'
            ? { ext: 0xffe8d6, trim: 0xd9480f, inner: 0xe8b88a, wainscot: 0xfff4e6, roof: 0xc92a2a }
            : { ext: 0xf3e8d8, trim: 0x6f4e37, inner: 0xe9dac4, wainscot: 0xfaf3e8, roof: 0x5c3d2e };

  if (kind === 'poke_mart' && storefrontStyle === 'seven') Object.assign(palette, { ext: 0xf6f0df, trim: 0x277248, roof: 0x26704b });
  if (kind === 'poke_mart' && storefrontStyle === 'lawson') Object.assign(palette, { ext: 0xf2f5f5, trim: 0x145b9c, roof: 0x145b9c });
  const extWallMat = new THREE.MeshLambertMaterial({ color: palette.ext, map: getFacadePlasterTexture() });
  const innerWallMat = new THREE.MeshLambertMaterial({
    color: palette.inner,
    emissive: palette.inner,
    emissiveIntensity: 0.28,
  });
  const wainscotMat = new THREE.MeshLambertMaterial({
    color: palette.wainscot,
    emissive: palette.wainscot,
    emissiveIntensity: 0.30,
  });
  const trimMat = new THREE.MeshLambertMaterial({ color: palette.trim });
  const roofMat = new THREE.MeshLambertMaterial({ color: palette.roof });
  const ceilingMat = new THREE.MeshLambertMaterial({
    color: 0xfff6e5,
    emissive: 0xffe8bd,
    emissiveIntensity: 0.36,
  });
  const plinthMat = new THREE.MeshLambertMaterial({ color: 0x7c8594 });

  const addBox = (
    bw: number,
    bh: number,
    bd: number,
    mat: THREE.Material,
    bx: number,
    by: number,
    bz: number,
    edge = true,
  ) => {
    const geo = new THREE.BoxGeometry(bw, bh, bd);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(bx, by, bz);
    mesh.castShadow = edge;
    mesh.receiveShadow = true;
    shellGroup.add(mesh);
    return mesh;
  };

  // ==================== 1. FOUNDATION PLINTH & WARMLY LIT 1F TILED FLOOR ====================
  addBox(w + 1.2, 2.4, d + 1.2, plinthMat, 0, -1.08, 0, false);

  const f1Tex = (kind==='poke_mart'?getVoxelMartFloorTexture()??floorTex:floorTex).clone();
  f1Tex.userData.previewOwned = true;
  f1Tex.repeat.set(Math.max(4, Math.round(w / (kind==='poke_mart'?1.8:5.5))), Math.max(4, Math.round(d / (kind==='poke_mart'?1.8:5.5))));
  f1Tex.wrapS = THREE.RepeatWrapping;
  f1Tex.wrapT = THREE.RepeatWrapping;
  f1Tex.needsUpdate = true;
  const f1FloorMat = new THREE.MeshLambertMaterial({
    map: f1Tex,
    emissive: 0xfff4dc,
    emissiveMap: f1Tex,
    emissiveIntensity: 0.38,
  });
  const disposeNightHook = registerNightReactiveHook((glow) => {
    innerWallMat.emissiveIntensity = 0.24 + glow * 0.44;
    wainscotMat.emissiveIntensity = 0.26 + glow * 0.46;
    ceilingMat.emissiveIntensity = 0.32 + glow * 0.48;
    f1FloorMat.emissiveIntensity = 0.34 + glow * 0.48;
  });
  const f1Mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), f1FloorMat);
  f1Mesh.rotation.x = -Math.PI / 2;
  f1Mesh.position.y = floor1Y;
  f1Mesh.receiveShadow = true;
  shellGroup.add(f1Mesh);

  // Seat doorway/window light spill cleanly ABOVE RoadKit sidewalk (+0.145m) so sidewalk edges never slice through it!
  const spillMesh = new THREE.Mesh(new THREE.PlaneGeometry(w + 2.4, 6.8), getSharedStorefrontSpillMat());
  spillMesh.rotation.x = -Math.PI / 2;
  spillMesh.position.set(0, 0.20, d * 0.5 + 3.25);
  spillMesh.renderOrder = 5;
  spillMesh.userData.skipStaticMerge = true;
  shellGroup.add(spillMesh);

  // ==================== 2. STREET-FACING (+Z) STOREFRONT GLASS ONLY + SOLID SIDE/REAR VOXEL WALLS ====================
  const wallT = WALK_IN_WALL_THICKNESS;
  const curtains:DemoCurtain[]=[];shellGroup.userData.demoCurtains=curtains;
  const addRoomCurtain=(id:string,label:string,x:number,y:number,z:number,width:number,height:number,side:'front'|'back'|'left'|'right')=>{
    const curtain=createCurtain(id,width,height);curtain.group.position.set(x,y,z);if(side==='left'||side==='right')curtain.group.rotation.y=Math.PI/2;shellGroup.add(curtain.group);
    const interact=localToWorldXZ(x+(side==='left'?1:side==='right'?-1:0),z+(side==='front'?-1:side==='back'?1:0));
    curtains.push({id,label,x:interact.wx,y:baseWorldY+y-1.65,z:interact.wz,radius:2.8,canInteract:(px,pz)=>{const dx=px-lotX,dz=pz-lotZ,lx=dx*cosLot-dz*sinLot,lz=dx*sinLot+dz*cosLot;return Math.abs(lx)<w*.5&&Math.abs(lz)<d*.5},group:curtain.group,getOpen:curtain.getOpen,setOpen:curtain.setOpen});
  };
  const doorW = entryDoorWidth;
  const doorH = entryDoor;
  const lintelH = totalWallH - doorH;
  const segW = Math.max(2.0, (w - doorW) * 0.5);
  const segOffX = doorW * 0.5 + segW * 0.5;

  const storefrontBaseMat = new THREE.MeshLambertMaterial({ color: kind === 'restaurant' ? 0xbc917d : kind === 'hotel' ? 0xb5a994 : 0x788586, map: kind === 'restaurant' ? getFacadeBrickTexture() : null });
  const mullionMat = new THREE.MeshLambertMaterial({ color: kind === 'restaurant' ? 0x4b3028 : kind === 'hotel' ? 0x594a3b : kind === 'poke_mart' ? 0x253f50 : 0x1e2533 });
  const brushedRailMat = new THREE.MeshLambertMaterial({ color: 0xcbd5e1 });
  const clearGlassMat = new THREE.MeshLambertMaterial({
    color: 0xdcf4ff,
    emissive: 0x56ccf2,
    emissiveIntensity: 0.10,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const glassGlintMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  // Match the interior surface around openings to the adjoining finished wall.
  const lineFrontWall=(x:number,width:number,base:number,height:number,z:number)=>{
    const lower=Math.min(1.1,height);
    if(lower>0)addBox(width,lower,.14,wainscotMat,x,base+lower*.5,z-wallT*.53,false);
    if(height>lower)addBox(width,height-lower,.12,innerWallMat,x,base+lower+(height-lower)*.5,z-wallT*.52,false);
  };

  // Street-facing +Z glazed span helper
  const buildFrontGlazedWing = (cxSpan: number, fz: number, spanLen: number) => {
    const cornerColW = Math.min(1.15, Math.max(0.8, spanLen * 0.09));
    const glassSpan = spanLen - cornerColW * 2;
    for (let s = 1; s <= stories; s++) {
      const yBase = s === 1 ? floor1Y : floor2Y;
      const storyH = s === 1 ? H1 : H2;
      const curbH = s === 1 && kind === 'restaurant' ? 0.64 : s === 1 && kind === 'hotel' ? 0.45 : 0.22;
      const headY = (s === 1 ? 3.85 : 3.65) * heightScale;
      const winH = headY - curbH;
      const spandrelH = storyH - headY;
      const winMidY = yBase + curbH + winH * 0.5;

      addBox(spanLen, spandrelH, wallT, extWallMat, cxSpan, yBase + headY + spandrelH * 0.5, fz);
      addBox(spanLen, spandrelH, .12, innerWallMat, cxSpan, yBase + headY + spandrelH * .5, fz - wallT * .52, false).name='Interior_front_window_header';
      if (glassSpan < 1.8) {
        addBox(spanLen, headY, wallT, extWallMat, cxSpan, yBase + headY * 0.5, fz);
        lineFrontWall(cxSpan,spanLen,yBase,headY,fz);
        continue;
      }
      addBox(cornerColW, headY, wallT, extWallMat, cxSpan - spanLen * 0.5 + cornerColW * 0.5, yBase + headY * 0.5, fz);
      addBox(cornerColW, headY, wallT, extWallMat, cxSpan + spanLen * 0.5 - cornerColW * 0.5, yBase + headY * 0.5, fz);
      for(const side of [-1,1])lineFrontWall(cxSpan+side*(spanLen-cornerColW)*.5,cornerColW,yBase,headY,fz);
      addBox(glassSpan, curbH, wallT * 0.75, s === 1 ? storefrontBaseMat : mullionMat, cxSpan, yBase + curbH * 0.5, fz, false);
      addBox(glassSpan,curbH,.12,wainscotMat,cxSpan,yBase+curbH*.5,fz-wallT*.375-.06,false).name='Interior_front_window_sill';
      addBox(glassSpan, 0.14, wallT * 0.75, mullionMat, cxSpan, yBase + headY - 0.07, fz, false);
      const pane = addBox(glassSpan - 0.08, winH - 0.12, 0.08, clearGlassMat, cxSpan, winMidY, fz, false);
      pane.name='Storefront_front_glass';
      pane.renderOrder = 4;

      const numBays = Math.max(2, Math.round(glassSpan / 4.2));
      const bayW = glassSpan / numBays;
      for (let bi = 0; bi <= numBays; bi++) {
        const mx = cxSpan - glassSpan * 0.5 + bi * bayW;
        if(bi===0||bi===numBays){const frame=addBox(0.12,winH,0.22,mullionMat,mx,winMidY,fz,false);frame.name='Storefront_glass_edge_frame';}
        if (bi < numBays) {
          // Stable variation per pane: small blocky reflections near alternating corners.
          const seed=Math.abs(Math.round(cxSpan*11)+bi*29+s*47),right=seed%2===0,top=seed%3!==0;
          const anchorX=mx+(right?bayW-.28:.28),anchorY=yBase+curbH+(top?winH-.35:.35),sx=right?-1:1,sy=top?-1:1;
          const count=2+seed%3;
          for(let step=0;step<count;step++){
            const glint=addBox(.12+(seed%3)*.035,.12,.04,glassGlintMat,anchorX+sx*(step%2)*.12,anchorY+sy*step*.15,fz+.075,false);
            glint.name='Pixel_glass_highlight';glint.renderOrder=5;
          }
          if(seed%3===0){const fleck=addBox(.12,.12,.04,glassGlintMat,anchorX+sx*.35,anchorY+sy*.12,fz+.075,false);fleck.name='Pixel_glass_highlight';fleck.renderOrder=5}
        }
      }
    }
    addBox(spanLen + 0.2, 0.36, wallT + 0.24, trimMat, cxSpan, floor1Y + H1, fz);
  };

  // Housing uses individual framed windows and solid wall, rather than shopfront glass.
  const buildResidentialWing = (cx: number, fz: number, span: number) => {
    // One window on each side of the entry, per storey.
    const bays = 1;
    const bayWidth = span / bays;
    for (let story = 0; story < stories; story++) {
      const base = story === 0 ? floor1Y : floor2Y;
      const height = story === 0 ? H1 : H2;
      for (let i = 0; i < bays; i++) {
        const windowW = Math.min(3.1, bayWidth * 0.54);
        // On the upper right, align the window to the secondary bedroom
        // instead of letting the room divider cut through the glass/curtain.
        const bayStart=cx-span*.5+i*bayWidth,bayEnd=bayStart+bayWidth;
        const x=story===1&&cx>0&&w>=25&&d>=24?(w*.25+w*.49)*.5:(bayStart+bayEnd)*.5;
        const sill = 1.2, head = Math.min(height - 1.0, 4.8);
        const leftEdge=x-windowW*.5,rightEdge=x+windowW*.5;
        for(const [start,end] of [[bayStart,leftEdge],[rightEdge,bayEnd]]){const edge=end-start;if(edge>.01){const wallX=(start+end)*.5;addBox(edge,height,wallT,extWallMat,wallX,base+height*.5,fz);lineFrontWall(wallX,edge,base,height,fz)}}
        addBox(windowW, sill, wallT, extWallMat, x, base + sill * 0.5, fz);
        addBox(windowW, height - head, wallT, extWallMat, x, base + (height + head) * 0.5, fz);
        addBox(windowW, height - head, .12, innerWallMat, x, base + (height + head) * .5, fz - wallT * .52, false).name='Interior_front_window_header';
        addBox(windowW, Math.min(1.1,sill), .12, wainscotMat, x, base + Math.min(1.1,sill) * .5, fz - wallT * .52, false).name='Interior_front_window_sill';
        if(sill>1.1)addBox(windowW,sill-1.1,.12,innerWallMat,x,base+(1.1+sill)*.5,fz-wallT*.52,false);
        const pane = addBox(windowW - 0.12, head - sill, 0.08, clearGlassMat, x, base + (head + sill) * 0.5, fz, false);
        pane.name = 'Residential_front_window'; pane.renderOrder = 4;
        for (const side of [-1, 0, 1]) addBox(0.12, head - sill, 0.18, mullionMat, x + side * windowW * 0.5, base + (head + sill) * 0.5, fz + 0.09, false);
        for (const y of [sill, (sill + head) * 0.5, head]) addBox(windowW, 0.12, 0.18, mullionMat, x, base + y, fz + 0.09, false);
        addBox(windowW + 0.32, 0.18, 0.58, brushedRailMat, x, base + sill - 0.09, fz + 0.25, false);
        addRoomCurtain(`${interiorId}-front-${story}-${cx<0?'left':'right'}-${i}`,`${story+1} 层住宅窗帘`,x,base+sill+.05,fz-wallT*.5-.15,windowW,head-sill-.1,'front');
      }
    }
    addBox(span + 0.2, 0.28, wallT + 0.24, trimMat, cx, floor1Y + H1, fz);
  };

  const frontStart = shellGroup.children.length;
  // 1) STREET-FACING FRONT (+Z): Storefront Glass + Stepped Voxel Entrance Awning + Auto-Opening Glass Doors!
  {
    const fz = d * 0.5;
    const buildWing = kind === 'house' ? buildResidentialWing : buildFrontGlazedWing;
    buildWing(-segOffX, fz, segW);
    buildWing(segOffX, fz, segW);
    if (stories === 2) {
      const f1LintelH = H1 - doorH;
      addBox(doorW + 0.2, f1LintelH, wallT, extWallMat, 0, floor1Y + doorH + f1LintelH * 0.5, fz);
      if(kind==='house')addBox(doorW+.2,H2-doorH,wallT,extWallMat,0,floor2Y+doorH+(H2-doorH)*.5,fz);
      else addBox(doorW + 0.2, H2, wallT, extWallMat, 0, floor2Y + H2 * 0.5, fz);
    } else {
      addBox(doorW + 0.2, lintelH, wallT, extWallMat, 0, floor1Y + doorH + lintelH * 0.5, fz);
    }
    addBox(doorW, H1-doorH, .12, innerWallMat, 0, floor1Y+(H1+doorH)*.5, fz-wallT*.52, false).name='Interior_front_door_header';
    if(stories===2){const upperH=kind==='house'?H2-doorH:H2,upperBase=kind==='house'?floor2Y+doorH:floor2Y;addBox(doorW,upperH,.12,innerWallMat,0,upperBase+upperH*.5,fz-wallT*.52,false).name='Interior_front_door_upper_wall'}
    addBox(0.28, doorH, wallT + 0.16, mullionMat, -doorW * 0.5, floor1Y + doorH * 0.5, fz, false);
    addBox(0.28, doorH, wallT + 0.16, mullionMat, doorW * 0.5, floor1Y + doorH * 0.5, fz, false);
    addBox(doorW + 0.4, 0.28, wallT + 0.22, trimMat, 0, floor1Y + doorH, fz, false);

    // A single continuous canopy follows the full restaurant frontage;
    // other businesses keep their own restrained entrance canopies.
    const awningTotalW = kind === 'restaurant' ? Math.min(w - 1.2, Math.max(doorW + 3, w * 0.80)) : doorW + 3;
    // Keep the canopy at the floor slab, above the full-height shop glazing.
    const canopyBottom = floor1Y + H1 - .4;
    if (kind === 'restaurant') {
      const awning = createStripedStorefrontAwning(awningTotalW);
      awning.position.set(0, floor1Y + H1 - .28, fz + wallT * .5 + .02);
      shellGroup.add(awning);
    } else if(kind!=='house') {
      const canopyDepth = kind === 'hotel' ? 3.2 : 2.35;
      const canopyFront=fz+wallT*.5+.02+canopyDepth;
      addVoxelBox(shellGroup, awningTotalW, 0.4, canopyDepth, kind === 'hotel' ? mullionMat : roofMat, 0, canopyBottom, fz+wallT*.5+.02+canopyDepth*.5).name='Building_entrance_canopy';
      addVoxelBox(shellGroup, awningTotalW, 0.12, 0.12, brushedRailMat, 0, canopyBottom+.06, canopyFront, false).name='Building_canopy_edge';
    }
    if (kind === 'poke_mart') {
      // The shop entrance gets a framed, projecting portal distinct from the restaurant awning.
      const portalHeight = doorH - .2;
      for (const side of [-1, 1]) {
        addBox(0.34, portalHeight, 0.38, trimMat, side * (doorW * 0.5 + 0.52), floor1Y + portalHeight * 0.5, fz + 0.55, false).name='Shop_entry_portal_post';
      }
    }
    const lanternGeo = getCachedDoorLanternGeo();
    for (const side of [-1, 1]) {
      const lantern = new THREE.Mesh(lanternGeo, getSharedVoxelArchMaterial());
      lantern.position.set(side * (doorW * 0.5 + 0.85), floor1Y + 2.35, fz + 0.48);
      shellGroup.add(lantern);
    }

    const leafW = doorW * 0.495;
    const leafH = doorH - 0.06;
    const handleMat = new THREE.MeshLambertMaterial({ color: 0xfcc419 });
    const buildDoorLeaf = (): THREE.Group => {
      const gLeaf = new THREE.Group();
      addVoxelBox(gLeaf, leafW, 0.14, 0.14, mullionMat, 0, 0, 0, false);
      addVoxelBox(gLeaf, leafW, 0.14, 0.14, mullionMat, 0, leafH - 0.14, 0, false);
      addVoxelBox(gLeaf, 0.10, leafH, 0.14, mullionMat, -leafW * 0.5 + 0.05, 0, 0, false);
      addVoxelBox(gLeaf, 0.10, leafH, 0.14, mullionMat, leafW * 0.5 - 0.05, 0, 0, false);
      const dg = new THREE.Mesh(new THREE.BoxGeometry(leafW - 0.18, leafH - 0.28, 0.06), clearGlassMat);
      dg.position.set(0, leafH * 0.5, 0);
      dg.renderOrder = 4;
      gLeaf.add(dg);
      addVoxelBox(gLeaf, 0.10, 0.68, 0.24, handleMat, 0, 1.05, 0, false).name='Entrance_door_handle';
      return gLeaf;
    };

    const dWorld = localToWorldXZ(0, fz);
    if(kind==='house'){
      const pivots=[-1,1].map(side=>{const pivot=new THREE.Group();pivot.name='House_front_door_leaf';pivot.userData.skipStaticMerge=true;pivot.position.set(side*doorW*.5,floor1Y,fz+.06);const leaf=buildDoorLeaf();leaf.position.x=-side*leafW*.5;pivot.add(leaf);shellGroup.add(pivot);return pivot});
      const collider=makeLocalObb(lotX,lotZ,rotY,0,fz,doorW*.5,.45,0,doorH,interiorId,baseWorldY-.5,baseWorldY+floor1Y+doorH);colliders.push(collider);
      const frontDoor:ProximityAutoDoor3D={id:`${interiorId}_front_door`,mode:'manual',label:'🚪 住宅大门',worldX:dWorld.wx,worldY:baseWorldY+floor1Y,worldZ:dWorld.wz,triggerRadius:3.2,openT:0,isOpen:false,swingDir:1,normalX:sinLot,normalZ:cosLot,collider,applyOpenT:(t,dir)=>{pivots[0].rotation.y=1.42*dir*t;pivots[1].rotation.y=-1.42*dir*t}};
      autoDoors.push(frontDoor);interactPoints.push({id:`${interiorId}_front_door_pt`,townName,kind:'building_door',label:'🚪 住宅大门',hint:'手动开关住宅大门',doorRef:frontDoor,pickObjects:pivots,markerObject:pivots[0].getObjectByName('Entrance_door_handle'),x:dWorld.wx,y:baseWorldY+floor1Y,z:dWorld.wz,radius:2.9});
      const balconyPivots=[-1,1].map(side=>{const pivot=new THREE.Group();pivot.name='House_balcony_door_leaf';pivot.userData.skipStaticMerge=true;pivot.position.set(side*doorW*.5,floor2Y,fz+.06);const leaf=buildDoorLeaf();leaf.position.x=-side*leafW*.5;pivot.add(leaf);shellGroup.add(pivot);return pivot});
      for(const side of [-1,1])addBox(.22,doorH,wallT+.12,mullionMat,side*doorW*.5,floor2Y+doorH*.5,fz,false).name='House_balcony_door_frame';
      addBox(doorW+.24,.18,wallT+.12,mullionMat,0,floor2Y+doorH,fz,false).name='House_balcony_door_frame';
      const balconyCollider=makeLocalObb(lotX,lotZ,rotY,0,fz,doorW*.5,.45,0,doorH,interiorId,baseWorldY+floor2Y-.2,baseWorldY+floor2Y+doorH);colliders.push(balconyCollider);
      const balconyDoor:ProximityAutoDoor3D={id:`${interiorId}_balcony_door`,mode:'manual',mechanism:'swing',label:'🚪 阳台门',worldX:dWorld.wx,worldY:baseWorldY+floor2Y,worldZ:dWorld.wz,triggerRadius:3,openT:0,isOpen:false,swingDir:1,normalX:sinLot,normalZ:cosLot,collider:balconyCollider,applyOpenT:(t,dir)=>{balconyPivots[0].rotation.y=1.42*dir*t;balconyPivots[1].rotation.y=-1.42*dir*t}};
      autoDoors.push(balconyDoor);interactPoints.push({id:`${interiorId}_balcony_door_pt`,townName,kind:'building_door',label:'🚪 阳台门',hint:'手动开关阳台门',doorRef:balconyDoor,pickObjects:balconyPivots,markerObject:balconyPivots[0].getObjectByName('Entrance_door_handle'),x:dWorld.wx,y:baseWorldY+floor2Y,z:dWorld.wz,radius:2.8});
    }else{
      const leftSlide=buildDoorLeaf(),rightSlide=buildDoorLeaf();
      leftSlide.userData.skipStaticMerge=true;rightSlide.userData.skipStaticMerge=true;
      leftSlide.position.set(-doorW*.25,floor1Y,fz+.06);rightSlide.position.set(doorW*.25,floor1Y,fz+.06);shellGroup.add(leftSlide,rightSlide);
      const slideSpan=leafW*.92;
      autoDoors.push({worldX:dWorld.wx,worldY:baseWorldY+floor1Y,worldZ:dWorld.wz,triggerRadius:5.4,openT:0,applyOpenT:(t)=>{leftSlide.position.x=-doorW*.25-slideSpan*t;rightSlide.position.x=doorW*.25+slideSpan*t}});
    }
  }
  const frontVisuals = shellGroup.children.slice(frontStart).filter(child => child.name !== 'House_balcony_door_leaf');
  if(kind==='house'){
    // The projecting deck doubles as the entrance canopy. Its three pieces
    // meet at edges, avoiding coplanar overlap with the upper floor or wall.
    const front=d*.5,half=4.8,end=front+4.8,balcony=new THREE.Group();
    balcony.name='House_balcony';balcony.position.y=floor2Y;shellGroup.add(balcony);
    const deckMat=new THREE.MeshLambertMaterial({color:0xa49480}),railMat=new THREE.MeshLambertMaterial({color:0x61584f});
    const part=(name:string,bw:number,bh:number,bd:number,x:number,y:number,z:number,material:THREE.Material,walkable=false)=>{
      const mesh=new THREE.Mesh(new THREE.BoxGeometry(bw,bh,bd),material);mesh.name=name;mesh.position.set(x,y,z);mesh.receiveShadow=true;mesh.castShadow=true;if(!walkable)mesh.userData.noGround=true;balcony.add(mesh);return mesh;
    };
    part('House_balcony_deck',doorW,.26,end-front,0,-.13,(front+end)/2,deckMat,true);
    for(const side of [-1,1]){
      const x=side*(doorW*.5+(half-doorW*.5)*.5),z0=front+wallT*.5;
      part('House_balcony_deck',half-doorW*.5,.26,end-z0,x,-.13,(z0+end)/2,deckMat,true);
      for(const y of [.2,1.2])part('House_balcony_rail',.14,.14,end-z0,side*half,y,(z0+end)/2,railMat);
      for(let z=z0;z<=end+.01;z+=1.15)part('House_balcony_post',.13,1.25,.13,side*half,.625,z,railMat);
      colliders.push(makeLocalObb(lotX,lotZ,rotY,side*half,(z0+end)/2,.1,(end-z0)/2,0,1.35,interiorId,baseWorldY+floor2Y-.1,baseWorldY+floor2Y+1.35));
    }
    for(const y of [.2,1.2])part('House_balcony_rail',half*2,.14,.14,0,y,end,railMat);
    for(let x=-half;x<=half+.01;x+=1.2)part('House_balcony_post',.13,1.25,.13,x,.625,end,railMat);
    colliders.push(makeLocalObb(lotX,lotZ,rotY,0,end,half,.1,0,1.35,interiorId,baseWorldY+floor2Y-.1,baseWorldY+floor2Y+1.35));
  }

  // 2) NON-STREET BACK WALL (-Z): Solid Voxel-Pilaster Masonry Wall + Default-Closed Rear Service Door (`后门`)!
  const backDoorW = rearDoorWidth;
  const backDoorH = rearDoor;
  const backDoorCenterX = kind === 'restaurant' ? w * 0.26 : 0;
  const backStart=shellGroup.children.length;
  {
    const bz = -d * 0.5;
    const leftSpanW = Math.max(0.5, backDoorCenterX - backDoorW * 0.5 - -w * 0.5);
    const rightSpanW = Math.max(0.5, w * 0.5 - (backDoorCenterX + backDoorW * 0.5));
    const restaurantRearRooms=kind==='restaurant'&&w>=25&&d>=24;
    const windowedRear=stories===2&&(kind==='house'||kind==='hotel'||restaurantRearRooms);
    const lowerHeight=windowedRear?H1:totalWallH;
    addBox(leftSpanW, lowerHeight, wallT, extWallMat, -w * 0.5 + leftSpanW * 0.5, floor1Y + lowerHeight * 0.5, bz);
    const staffWindow=kind==='hotel'&&w>=35&&d>=28?{center:w*.36,width:3.4,sill:1.65,head:4.8}:null;
    if(staffWindow){
      const left=backDoorCenterX+backDoorW*.5,right=w*.5,a=staffWindow.center-staffWindow.width/2,b=staffWindow.center+staffWindow.width/2;
      for(const [x0,x1] of [[left,a],[b,right]])if(x1>x0)addBox(x1-x0,H1,wallT,extWallMat,(x0+x1)/2,floor1Y+H1/2,bz);
      addBox(staffWindow.width,staffWindow.sill,wallT,extWallMat,staffWindow.center,floor1Y+staffWindow.sill/2,bz);
      addBox(staffWindow.width,H1-staffWindow.head,wallT,extWallMat,staffWindow.center,floor1Y+(H1+staffWindow.head)/2,bz);
      const glass=addBox(staffWindow.width-.08,staffWindow.head-staffWindow.sill-.1,.08,clearGlassMat,staffWindow.center,floor1Y+(staffWindow.head+staffWindow.sill)/2,bz,false);
      glass.name='Hotel_staff_rear_window';glass.renderOrder=4;
      addRoomCurtain(`${interiorId}-staff-rear`,'员工休息室窗帘',staffWindow.center,floor1Y+staffWindow.sill+.05,bz+wallT*.5+.15,staffWindow.width,staffWindow.head-staffWindow.sill-.1,'back');
    }else addBox(rightSpanW, lowerHeight, wallT, extWallMat, w * 0.5 - rightSpanW * 0.5, floor1Y + lowerHeight * 0.5, bz);
    addBox(backDoorW, lowerHeight - backDoorH, wallT, extWallMat, backDoorCenterX, floor1Y + backDoorH + (lowerHeight - backDoorH) * 0.5, bz);
    if(windowedRear){
      const eastSpanStart=-w*.44+7.7,suiteSpan=(w*.48-eastSpanStart)/3;
      const restaurantEnd=w*.5-.5,restaurantMid=(eastSpanStart+restaurantEnd)*.5;
      const centers=kind==='house'?[(eastSpanStart+w*.48)*.5]:restaurantRearRooms?[(eastSpanStart+restaurantMid)*.5,(restaurantMid+restaurantEnd)*.5]:[0,1,2].map(i=>eastSpanStart+i*suiteSpan+2.6);
      const width=3.4,sill=1.65,head=4.7;let cursor=-w*.5;
      centers.forEach((center,i)=>{
        const left=center-width/2,right=center+width/2;
        if(left>cursor){addBox(left-cursor,H2,wallT,extWallMat,(left+cursor)/2,floor2Y+H2/2,bz);addBox(left-cursor,H2-1.1,.12,innerWallMat,(left+cursor)/2,floor2Y+1.1+(H2-1.1)/2,bz+wallT*.52,false);addBox(left-cursor,1.1,.14,wainscotMat,(left+cursor)/2,floor2Y+.55,bz+wallT*.53,false)}
        addBox(width,sill,wallT,extWallMat,center,floor2Y+sill/2,bz);
        addBox(width,H2-head,wallT,extWallMat,center,floor2Y+(head+H2)/2,bz);
        addBox(width,H2-head,.12,innerWallMat,center,floor2Y+(head+H2)/2,bz+wallT*.52,false).name='Interior_rear_window_header';
        addBox(width,sill-1.1,.12,innerWallMat,center,floor2Y+(1.1+sill)/2,bz+wallT*.52,false).name='Interior_rear_window_sill';
        addBox(width,1.1,.14,wainscotMat,center,floor2Y+.55,bz+wallT*.53,false).name='Interior_rear_window_wainscot';
        const pane=addBox(width-.08,head-sill-.1,.08,clearGlassMat,center,floor2Y+(head+sill)/2,bz,false);pane.name=restaurantRearRooms?'Restaurant_private_room_rear_window':'Bedroom_rear_window';pane.renderOrder=4;
        addRoomCurtain(`${interiorId}-rear-2-${i}`,kind==='hotel'?`${201+i} 室窗帘`:restaurantRearRooms?`${3+i} 号包厢窗帘`:'二楼卧室窗帘',center,floor2Y+sill+.05,bz+wallT*.5+.15,width,head-sill-.1,'back');
        cursor=right;
      });
      if(cursor<w*.5){addBox(w*.5-cursor,H2,wallT,extWallMat,(cursor+w*.5)/2,floor2Y+H2/2,bz);addBox(w*.5-cursor,H2-1.1,.12,innerWallMat,(cursor+w*.5)/2,floor2Y+1.1+(H2-1.1)/2,bz+wallT*.52,false);addBox(w*.5-cursor,1.1,.14,wainscotMat,(cursor+w*.5)/2,floor2Y+.55,bz+wallT*.53,false)}
    }
    // Warm RSE interior wall lining & cream wainscot on the inside face of back wall!
    const lowerLining:[number,number][]=[[-w*.5+leftSpanW*.5,leftSpanW]];
    if(staffWindow){const left=backDoorCenterX+backDoorW*.5,right=w*.5,a=staffWindow.center-staffWindow.width/2,b=staffWindow.center+staffWindow.width/2;lowerLining.push([(left+a)/2,a-left],[(b+right)/2,right-b]);
      addBox(staffWindow.width,H1-staffWindow.head,.12,innerWallMat,staffWindow.center,floor1Y+(H1+staffWindow.head)/2,bz+wallT*.52,false);
      addBox(staffWindow.width,staffWindow.sill,.12,wainscotMat,staffWindow.center,floor1Y+staffWindow.sill/2,bz+wallT*.52,false);
    }else lowerLining.push([w*.5-rightSpanW*.5,rightSpanW]);
    for(const [center,span] of lowerLining){
      addBox(span,H1-1.1,.12,innerWallMat,center,floor1Y+1.1+(H1-1.1)*.5,bz+wallT*.52,false).name='Interior_back_wall';
      addBox(span,1.1,.14,wainscotMat,center,floor1Y+.55,bz+wallT*.53,false);
    }
    addBox(backDoorW,H1-backDoorH,.12,innerWallMat,backDoorCenterX,floor1Y+(H1+backDoorH)*.5,bz+wallT*.52,false).name='Interior_back_door_header';
    if(stories===2&&!windowedRear){addBox(w,H2-1.1,.12,innerWallMat,0,floor2Y+1.1+(H2-1.1)*.5,bz+wallT*.52,false);addBox(w,1.1,.14,wainscotMat,0,floor2Y+.55,bz+wallT*.53,false)}

    addBox(w + wallT + 0.2, 0.36, wallT + 0.24, trimMat, 0, floor1Y + H1, bz);
    addBox(0.24, backDoorH, wallT + 0.14, mullionMat, backDoorCenterX - backDoorW * 0.5, floor1Y + backDoorH * 0.5, bz, false);
    addBox(0.24, backDoorH, wallT + 0.14, mullionMat, backDoorCenterX + backDoorW * 0.5, floor1Y + backDoorH * 0.5, bz, false);
    addBox(backDoorW + 0.36, 0.26, wallT + 0.20, trimMat, backDoorCenterX, floor1Y + backDoorH, bz);

    const rw = (backDoorW - 0.18) * .5;
    const rh = backDoorH - 0.08;
    const rearPivots=[-1,1].map(side=>{
      const pivot=new THREE.Group();pivot.name='Exterior_back_door_leaf';pivot.userData.skipStaticMerge=true;pivot.position.set(backDoorCenterX+side*rw,floor1Y,bz);
      addVoxelBox(pivot,rw,rh,.16,new THREE.MeshLambertMaterial({color:0x5c677d}),-side*rw*.5,0,0);
      addVoxelBox(pivot,.14,.44,.28,new THREE.MeshLambertMaterial({color:0xfcc419}),-side*(rw-.32),1.15,0,false);
      shellGroup.add(pivot);return pivot;
    });

    const bWorld = localToWorldXZ(backDoorCenterX, bz);
    const wallMaxYB = baseWorldY + floor1Y + totalWallH + 1.0;
    const backDoorCol = makeLocalObb(
      lotX,
      lotZ,
      rotY,
      backDoorCenterX,
      bz,
      backDoorW * 0.5,
      0.45,
      0,
      backDoorH,
      interiorId,
      baseWorldY - 0.5,
      baseWorldY + floor1Y + backDoorH,
    );
    const backDoorNote =
      kind === 'pokemon_center'
        ? '【应急安全后门】通往宝可梦中心后巷，平时保持闭合，需手动推拉开启。'
        : kind === 'poke_mart'
          ? '【百货卸货后门】贴着「随手关门 · 货物通道」标识，可手动推门出入。'
          : kind === 'restaurant'
            ? '【后厨通道后门】贴着「净厨通道 · 进出请随手关门」，里面飘来浓郁高汤香气！'
            : kind === 'hotel'
              ? '【酒店后勤通道门】厚重的防风金属门，需手动推门开启。'
              : '【公寓后院小门】配有黄铜门锁的后门，需手动转动把手开启。';
    const backDoorEntry: ProximityAutoDoor3D = {
      id: `${interiorId}_back_door`,
      mode: 'manual',
      label: '🚪 建筑后门',
      worldX: bWorld.wx,
      worldY: baseWorldY + floor1Y,
      worldZ: bWorld.wz,
      triggerRadius: 3.2,
      openT: 0,
      isOpen: false,
      swingDir: 1,
      normalX: sinLot,
      normalZ: cosLot,
      inspectNote: backDoorNote,
      collider: backDoorCol,
      applyOpenT: (t, dir) => {
        rearPivots[0].rotation.y = 1.42 * dir * t;
        rearPivots[1].rotation.y = -1.42 * dir * t;
      },
    };
    autoDoors.push(backDoorEntry);
    interactPoints.push({
      id: `${interiorId}_back_door_pt`,
      townName,
      kind: 'building_door',
      label: '🚪 建筑后门',
      hint: '手动推开/关上后门，或检查门牌标识',
      doorRef: backDoorEntry,
      pickObjects:rearPivots,
      markerObject:rearPivots[0].children[1],
      x: bWorld.wx,
      y: baseWorldY + floor1Y,
      z: bWorld.wz,
      radius: 2.9,
    });

    colliders.push(
      backDoorCol,
      makeLocalObb(lotX, lotZ, rotY, -w * 0.5 + leftSpanW * 0.5, bz, leftSpanW * 0.5 + 0.1, 0.6, 0, totalWallH, interiorId, baseWorldY - 1, wallMaxYB),
      makeLocalObb(lotX, lotZ, rotY, w * 0.5 - rightSpanW * 0.5, bz, rightSpanW * 0.5 + 0.1, 0.6, 0, totalWallH, interiorId, baseWorldY - 1, wallMaxYB),
    );
  }

  const backVisuals=shellGroup.children.slice(backStart);
  const sideVisuals:{left:THREE.Object3D[];right:THREE.Object3D[]}={left:[],right:[]};
  // Side windows are real openings in the shell, while the original full-height
  // wall colliders continue to prevent walking through them.
  for (const sx of [-1, 1]) {
    const sideStart=shellGroup.children.length;
    const wx = sx * (w * 0.5);
    const sideX = wx + sx * (wallT * 0.52);
    // The large shop's rear partition meets this side wall. Its window is
    // confined to the customer area instead of being cut by that partition.
    const openings = d >= 16 ? (kind==='poke_mart'&&w>=25&&d>=24?[d*.23]:(kind==='restaurant'||kind==='hotel')&&sx===-1&&w>=25&&d>=24?[]:kind==='restaurant'&&sx===1&&w>=25&&d>=24?[d*.23]:[-d * 0.19, d * 0.19]) : [];
    const windowWidth = Math.min(4.4, d * 0.15);
    const sill = 1.05;
    const windowTop = entryDoor;
    const solidSide = (z0: number, z1: number) => {
      const len = z1 - z0;
      if (len <= 0.01) return;
      const z = (z0 + z1) * 0.5;
      addBox(wallT, totalWallH, len, extWallMat, wx, floor1Y + totalWallH * 0.5, z).name='Exterior_side_wall';
      for(let story=0;story<stories;story++){
        const bottom=floor1Y+story*H1,storyHeight=story===0?H1:H2;
        addBox(.12,storyHeight-1.1,len,innerWallMat,wx-sx*(wallT*.52),bottom+1.1+(storyHeight-1.1)*.5,z,false).name='Interior_side_wall';
        addBox(.14,1.1,len,wainscotMat,wx-sx*(wallT*.53),bottom+.55,z,false);
      }
    };
    // Side walls stop at the inner face of the front/back walls; their old
    // overlapping end faces were coplanar with the facade and flickered.
    let cursor = -d * 0.5 + wallT * 0.5;
    for (const z of openings) {
      const z0 = z - windowWidth * 0.5, z1 = z + windowWidth * 0.5;
      solidSide(cursor, z0);
      for (let story = 0; story < stories; story++) {
        const bottom = floor1Y + story * H1;
        const storyHeight = story === 0 ? H1 : H2;
        addBox(wallT, sill, windowWidth, extWallMat, wx, bottom + sill * 0.5, z);
        addBox(wallT, storyHeight - windowTop, windowWidth, extWallMat, wx, bottom + (storyHeight + windowTop) * 0.5, z);
        addBox(.14,sill,windowWidth,wainscotMat,wx-sx*(wallT*.53),bottom+sill*.5,z,false).name='Interior_side_window_sill';
        addBox(.12,storyHeight-windowTop,windowWidth,innerWallMat,wx-sx*(wallT*.52),bottom+(storyHeight+windowTop)*.5,z,false).name='Interior_side_window_header';
        const glass = addBox(0.08, windowTop - sill, windowWidth - 0.12, clearGlassMat, wx, bottom + (windowTop + sill) * 0.5, z, false);
        glass.name = 'Side_window_glass'; glass.renderOrder = 4;
        for (const edgeZ of [z0, z1]) addBox(0.18, windowTop - sill, 0.12, mullionMat, sideX, bottom + (windowTop + sill) * 0.5, edgeZ, false);
        for (const edgeY of [sill, windowTop]) addBox(0.18, 0.12, windowWidth, mullionMat, sideX, bottom + edgeY, z, false);
        addBox(0.22, 0.18, windowWidth + 0.25, brushedRailMat, sideX, bottom + sill - 0.09, z, false);
        if(sx===1&&(kind==='house'||(kind==='hotel'&&story===1&&z<0)))addRoomCurtain(`${interiorId}-side-${story}-${z<0?'rear':'front'}`,kind==='hotel'?'203 室侧窗窗帘':`${story+1} 层侧窗窗帘`,wx-wallT*.5-.15,bottom+sill+.05,z,windowWidth,windowTop-sill-.1,'right');
      }
      cursor = z1;
    }
    solidSide(cursor, d * 0.5 - wallT * 0.5);
    for(const end of [-1,1]){const join=addBox(wallT*.5,totalWallH,wallT,extWallMat,wx+sx*wallT*.25,floor1Y+totalWallH*.5,end*d*.5);join.name='Exterior_corner_join';}
    addBox(wallT + 0.24, 0.36, d - wallT - .04, trimMat, wx, floor1Y + H1, 0);
    sideVisuals[sx<0?'left':'right']=shellGroup.children.slice(sideStart);
  }

  // Wall-mounted notices and restrained masonry details give each business a lived-in facade.
  // These are render-only decorations: the existing shell and door colliders stay authoritative.
  const posterTexture = kind === 'house' ? null : getFacadePosterTexture(kind,posterWear);
  if (posterTexture) {
    const posterMat = new THREE.MeshLambertMaterial({ map: posterTexture, transparent:true, alphaTest:.05, emissive: 0x292017, emissiveIntensity: 0.08 });
    const posterW = Math.min(1.65, Math.max(0.95, segW * 0.15));
    const posterH = posterW * 1.25;
    const placePoster = (x: number, z: number, rotation: number, visuals:THREE.Object3D[]) => {
      const poster = new THREE.Mesh(new THREE.PlaneGeometry(posterW, posterH), posterMat);
      poster.name = 'Facade_poster';
      poster.position.set(x, floor1Y + 2.5, z);
      poster.rotation.y = rotation;
      poster.renderOrder = 6;
      shellGroup.add(poster);
      visuals.push(poster);
    };
    if(kind==='hotel'){
      // The middle of the side facade is solid masonry between its windows.
      // Place the poster just outside that wall and fade it with the wall.
      placePoster(w*.5+wallT*.5+.015,0,Math.PI/2,sideVisuals.right);
    }else{
      for (const side of [-1, 1]) placePoster(side*segOffX+(side<0&&(kind==='restaurant'||kind==='poke_mart')?-.85:0),d*.5+.055,0,frontVisuals);
    }
  }
  if (kind === 'restaurant' || kind === 'poke_mart') {
    const hiring = getFacadePosterTexture('recruitment',posterWear);
    if (hiring) {
      const notice = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 1.55), new THREE.MeshLambertMaterial({ map: hiring, transparent:true, alphaTest:.05, emissive: 0x292017, emissiveIntensity: .12 }));
      notice.name = 'Storefront_recruitment_notice';
      notice.position.set(-segOffX+1.2, floor1Y + 2.8, d * .5 + .055);
      notice.renderOrder = 6; shellGroup.add(notice);
      frontVisuals.push(notice);
    }
  }
  const wallDetailMat = new THREE.MeshLambertMaterial({ color: kind === 'restaurant' ? 0x9e7160 : kind === 'poke_mart' ? 0x93aab2 : 0xb5aa98 });
  for (const side of [-1, 1]) {
    // Low base course, a rainwater pipe, and small wall vents break up long blank sides.
    const x = side * (w * 0.5 + wallT * 0.5 + 0.04);
    addBox(0.10, 0.38, d - 1.4, wallDetailMat, x, floor1Y + 0.30, 0, false);
    addBox(0.16, H1 - 0.55, 0.16, wallDetailMat, x, floor1Y + H1 * 0.5, -d * 0.39, false);
    for (const z of [-d * 0.46, d * 0.46]) {
      addBox(0.12, 0.55, 1.35, wallDetailMat, x, floor1Y + H1 * 0.70, z, false);
    }
  }

  const wallMaxY = baseWorldY + floor1Y + totalWallH + 1.0;
  colliders.push(makeLocalObb(lotX, lotZ, rotY, -w * 0.5, 0, 0.6, d * 0.5 + 0.5, 0, totalWallH, interiorId, baseWorldY - 1, wallMaxY));
  colliders.push(makeLocalObb(lotX, lotZ, rotY, w * 0.5, 0, 0.6, d * 0.5 + 0.5, 0, totalWallH, interiorId, baseWorldY - 1, wallMaxY));
  colliders.push(makeLocalObb(lotX, lotZ, rotY, -segOffX, d * 0.5, segW * 0.5 + 0.15, 0.6, 0, totalWallH, interiorId, baseWorldY - 1, wallMaxY));
  colliders.push(makeLocalObb(lotX, lotZ, rotY, segOffX, d * 0.5, segW * 0.5 + 0.15, 0.6, 0, totalWallH, interiorId, baseWorldY - 1, wallMaxY));

  // ==================== 3. STEPPED MAGICAVOXEL ROOF TIERS, VOXEL HVAC & SIGNAGE ====================
  const roofY = floor1Y + totalWallH;
  const roofStart = shellGroup.children.length;
  addBox(w + wallT * 1.4, 0.45, d + wallT * 1.4, ceilingMat, 0, roofY + 0.22, 0);
  // Different building functions have distinct rooflines, keeping the interior shell intact.
  addVoxelBox(shellGroup, w + wallT * 1.8, 0.68, d + wallT * 1.8, roofMat, 0, roofY + 0.45, 0);
  if(kind==='restaurant' || kind==='house'){
    // A shallow gabled roof gives the restaurant an actual silhouette above its eaves.
    const rise = kind === 'house' ? 3.2 : 2.25;
    const run = d * 0.5;
    const slope = Math.hypot(run, rise);
    const pitch = Math.atan2(rise, run);
    for (const side of [-1, 1]) {
      const plane = addBox(w + 1.3, 0.38, slope + 0.7, roofMat, 0, roofY + 0.82 + rise * 0.5, side * run * 0.5);
      plane.rotation.x = side * pitch;
      plane.name = kind === 'house' ? 'House_roof_slope' : 'Restaurant_roof_slope';
      const triangle = new THREE.BufferGeometry();
      triangle.setAttribute('position', new THREE.Float32BufferAttribute([
        side * (w * 0.5 - 0.15), roofY + 0.70, -run,
        side * (w * 0.5 - 0.15), roofY + 0.70, run,
        side * (w * 0.5 - 0.15), roofY + 0.70 + rise, 0,
      ], 3));
      triangle.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0.5, 1], 2));
      triangle.computeVertexNormals();
      const gableMat = new THREE.MeshLambertMaterial({ color: palette.ext, map: getFacadePlasterTexture(), side: THREE.DoubleSide });
      const gable = new THREE.Mesh(triangle, gableMat); gable.name = kind === 'house' ? 'House_roof_gable' : 'Restaurant_roof_gable'; shellGroup.add(gable);
    }
    addBox(w + 1.5, 0.22, 0.3, trimMat, 0, roofY + 0.82 + rise, 0, false);
    if (kind === 'restaurant') {
      addBox(w * .78, .22, .18, trimMat, 0, roofY - .45, d * .5 + wallT * .55, false);
      for(let x=-w*.43;x<w*.44;x+=2.4)addVoxelBox(shellGroup,.18,.22,1.0,trimMat,x,roofY+.20,d*.5+.55,false);
    }
  }else if(kind==='poke_mart'){
    // A single parapet; the brand fascia below supplies the remaining frontage detail.
    addVoxelBox(shellGroup,w*.96,.75,.35,trimMat,0,roofY+1.13,d*.48);
  }else if(kind==='hotel'){
    addVoxelBox(shellGroup,w*.82,.5,d*.76,extWallMat,0,roofY+1.13,0);
    addVoxelBox(shellGroup,w*.36,1.35,d*.3,roofMat,0,roofY+1.63,-d*.15);
  }else{
    addVoxelBox(shellGroup, w * 0.90, 0.62, d * 0.90, roofMat, 0, roofY + 1.13, 0);
    addVoxelBox(shellGroup, w * 0.78, 0.48, d * 0.78, extWallMat, 0, roofY + 1.75, 0);
  }

  if (kind === 'house') {
    addBox(1.2, 2.4, 1.2, extWallMat, w * 0.25, roofY + 2.0, -d * 0.20);
    addBox(1.4, 0.18, 1.4, mullionMat, w * 0.25, roofY + 3.25, -d * 0.20, false);
  } else {
    addVoxelBox(shellGroup, 2.4, 1.15, 1.65, new THREE.MeshLambertMaterial({ color: 0xcbd5e1 }), w * 0.26, roofY + 2.23, -d * 0.20);
    addVoxelBox(shellGroup, 0.95, 0.18, 0.95, mullionMat, w * 0.26, roofY + 3.38, -d * 0.20, false);
  }

  if (signTex && (kind === 'restaurant' || kind === 'poke_mart' || kind === 'hotel')) {
    const signW = Math.min(kind === 'hotel' ? 9.2 : 10.0, w * .40);
    const signH = kind === 'hotel' ? 1.9 : 1.55;
    const sign = kind==='hotel' ? createVoxelLetterSign('驿站酒店',signW,signH,0xe8a938) : createCommercialSign3D(kind, storefrontStyle, signW, signH, signTex);
    sign.name=`Commercial_sign_${kind}_${storefrontStyle}`;
    const signZ=kind==='poke_mart'?d*.5+wallT*.5+.02+2.35+.16:d*.5+.60;
    sign.position.set(0, kind==='hotel' ? floor2Y + 4.1 : kind==='restaurant' ? roofY+1.45 : floor1Y + H1 - (signH+.25)*.5 - .05, signZ);
    shellGroup.add(sign);
    if(kind==='restaurant')for(const side of [-1,1]){
      const support=addBox(.24,1.5,.28,mullionMat,side*(signW*.37),roofY+.7,d*.5+.55,false);support.name='Roof_sign_support';
    }
    if(kind==='hotel')for(const x of [-signW*.35,signW*.35]){
      const mount=addBox(.18,.18,.5,mullionMat,x,floor2Y+4.1,d*.5+.43,false);mount.name='Floating_letter_mount';
    }
    if (kind === 'poke_mart') {
      const bands = storefrontStyle === 'seven' ? [0xe9872e, 0xc73630, 0x28784d] : storefrontStyle === 'lawson' ? [0x2785bf, 0xf7fafb, 0x145b9c] : [0x2f87a3, 0xf2f8f3, 0x236a83];
      bands.forEach((color, i) => { const bandMat=new THREE.MeshLambertMaterial({color});const y=floor1Y+H1-1.95-i*.17;const stripe=addBox(w*.99,.14,.18,bandMat,0,y,d*.5+.53,false);stripe.name=`Storefront_brand_stripe_${i}`;for(const side of [-1,1]){const wrap=addBox(.18,.14,d*.55,bandMat,side*(w*.5+.47),y,d*.225,false);wrap.name=`Storefront_brand_wrap_${i}`;} });
    }
  } else if (signTex && kind === 'pokemon_center') {
    const panel=addBox(10.8,2.9,.20,new THREE.MeshLambertMaterial({color:0xa73639}),0,roofY+2.55,d*.5+.52,false);
    mountRaisedLetters(shellGroup,'宝可梦中心',panel.position.x,panel.position.y,panel.position.z+.10,10.0,1.75,0,0xffeddf);
  } else if (signTex) {
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(10.8, 2.9), new THREE.MeshBasicMaterial({ map: signTex }));
    sign.name = 'Storefront_sign'; sign.position.set(0, roofY + 2.55, d * .5 + .52); shellGroup.add(sign);
  }
  if (kind === 'pokemon_center') {
    const beacon = createVoxelPokeball3D(3.4);
    beacon.userData.skipStaticMerge = true;
    beacon.position.set(0, roofY + 2.25, 0);
    shellGroup.add(beacon);
    onRegisterSpinner?.(beacon);
  }
  const roofVisuals = shellGroup.children.slice(roofStart);

  // Commercial spaces use flush LED strips; houses retain a residential pendant.
  const chandelierGeo = kind==='house'?getCachedCeilingChandelierGeo():getCachedCommercialLedGeo();
  for (const lxP of [-w * 0.24, 0, w * 0.24]) {
    for (const lzP of [-d * 0.20, d * 0.22]) {
      const ch1 = new THREE.Mesh(chandelierGeo, getSharedIndoorLitVoxelMaterial());
      ch1.name=kind==='house'?'Residential_ceiling_lamp':'Commercial_LED_strip';
      ch1.position.set(lxP, floor1Y + H1 - (kind==='house' ? .85 : .32), lzP);
      shellGroup.add(ch1);
      if (stories === 2) {
        const ch2 = new THREE.Mesh(chandelierGeo, getSharedIndoorLitVoxelMaterial());
        ch2.name=kind==='house'?'Residential_ceiling_lamp':'Commercial_LED_strip';
        ch2.position.set(lxP, roofY - (kind==='house' ? .85 : .32), lzP);
        shellGroup.add(ch2);
      }
    }
  }

  // ==================== 4. WALKABLE 3D RSE ESCALATOR / VOXEL STAIRCASE + 2F FLOOR SLAB ====================
  let stairZone: WalkableStairAndFloorZone3D | undefined;
  if (stories === 2) {
    const plan=createSwitchbackStairPlan3D(w,d,H1,kind);
    const stMinX = plan.minX;
    const stMaxX = plan.maxX;
    const stBotZ = plan.startZ;
    const stTopZ = plan.endZ;
    const openMinX = stMinX - 0.12;
    const openMaxX = stMaxX + 0.2;
    const openMinZ = plan.minZ;
    const openMaxZ = plan.maxZ;

    stairZone = {
      cx: lotX,
      cz: lotZ,
      rotY,
      baseY: baseWorldY,
      halfW: w * 0.5,
      halfD: d * 0.5,
      upperFloorOffsetY: floor2Y,
      stairMinX: stMinX,
      stairMaxX: stMaxX,
      stairBottomZ: stBotZ,
      stairTopZ: stTopZ,
      openingMinX: openMinX,
      openingMaxX: openMaxX,
      openingMinZ: openMinZ,
      openingMaxZ: openMaxZ,
      switchback:plan,
      balcony:kind==='house'?{minX:-4.8,maxX:4.8,minZ:d*.5,maxZ:d*.5+4.8}:undefined,
    };

    const f2Tex = woodFloorTex.clone();
    f2Tex.userData.previewOwned = true;
    f2Tex.repeat.set(Math.max(4, Math.round(w / 5)), Math.max(4, Math.round(d / 5)));
    f2Tex.wrapS = THREE.RepeatWrapping;
    f2Tex.wrapT = THREE.RepeatWrapping;
    f2Tex.needsUpdate = true;
    const slabTopMat = new THREE.MeshLambertMaterial({
      map: f2Tex,
      emissive: 0xffffff,
      emissiveMap: f2Tex,
      emissiveIntensity: 0.24,
    });
    const slabMat = [ceilingMat, ceilingMat, slabTopMat, ceilingMat, ceilingMat, ceilingMat];
    const addSlabRect = (x0: number, x1: number, z0: number, z1: number) => {
      const rw = x1 - x0;
      const rd = z1 - z0;
      if (rw <= 0.1 || rd <= 0.1) return;
      const g = new THREE.BoxGeometry(rw, 0.26, rd);
      const m = new THREE.Mesh(g, slabMat);
      m.name='WalkIn_upper_floor_slab';m.userData.blocksInteraction=true;
      m.position.set((x0 + x1) * 0.5, floor2Y - 0.13, (z0 + z1) * 0.5);
      m.receiveShadow = true;
      m.castShadow = true;
      shellGroup.add(m);
    };
    // Terminate the slab at the finished wall face. Extending it through
    // wall/lining caps put coplanar surfaces at the upper-floor height.
    const innerMinX=-w*.5+WALK_IN_INNER_WALL_FACE,innerMaxX=w*.5-WALK_IN_INNER_WALL_FACE;
    const innerMinZ=-d*.5+WALK_IN_INNER_WALL_FACE,innerMaxZ=d*.5-WALK_IN_INNER_WALL_FACE;
    addSlabRect(innerMinX, openMinX, innerMinZ, innerMaxZ);
    addSlabRect(openMaxX, innerMaxX, innerMinZ, innerMaxZ);
    addSlabRect(Math.max(innerMinX,openMinX), openMaxX, innerMinZ, openMinZ);
    addSlabRect(Math.max(innerMinX,openMinX), openMaxX, openMaxZ, innerMaxZ);
    if(kind==='house')addSlabRect(-doorW*.5,doorW*.5,innerMaxZ,d*.5);
    // Two flights share a landing, keeping the footprint compact.
    // Their positions are also used by the walkable-surface calculation.
    const stairPalette=kind==='hotel'?{tread:0xb6a18a,riser:0x967f6c,rail:0x705747,cabinet:0xb29a80}:
      kind==='restaurant'?{tread:0xa36e50,riser:0x87543c,rail:0x603b2e,cabinet:0xa57958}:
      kind==='pokemon_center'?{tread:0xb4c4cb,riser:0x879ea8,rail:0xb5584b,cabinet:0xd2dedc}:
      {tread:0xb58960,riser:0x906c50,rail:0x674b3c,cabinet:0xb39779};
    const stepMat = new THREE.MeshLambertMaterial({color:stairPalette.tread});
    const riserMat = new THREE.MeshLambertMaterial({color:stairPalette.riser});
    const railMat = new THREE.MeshLambertMaterial({color:stairPalette.rail});
    const stepsPerFlight=10;
    for(const [flightIndex,flight] of plan.flights.entries()){
      const span=flight.endZ-flight.startZ, width=flight.maxX-flight.minX, x=(flight.minX+flight.maxX)/2;
      for(let i=0;i<stepsPerFlight;i++){
        const t=(i+.5)/stepsPerFlight, top=floor1Y+flight.fromY+(flight.toY-flight.fromY)*(i+1)/stepsPerFlight;
        const tread=addBox(width,.18,Math.abs(span)/stepsPerFlight+.025,stepMat,x,top-.09,flight.startZ+span*t,true);
        tread.name='Switchback_stair_tread';
        tread.userData.flight=flightIndex;
        const rise=(flight.toY-flight.fromY)/stepsPerFlight;
        const riser=addBox(width,rise,.09,riserMat,x,top-rise/2,flight.startZ+span*i/stepsPerFlight,false);
        riser.name='Switchback_stair_riser';riser.userData.noGround=true;
      }
      // The enclosed tread faces read as one staircase, without filling the
      // usable volume underneath with a solid triangular block.
      const side=flightIndex%2===0?flight.minX-.05:flight.maxX+.05;
      for(const [offset,thickness,name] of [[-.08,.17,'Stair_stringer'],[1.22,.13,'Stair_handrail']] as const){
        if(flightIndex===0)continue; // The wall itself encloses this edge.
        const from=new THREE.Vector3(side,floor1Y+flight.fromY+offset,flight.startZ);
        const to=new THREE.Vector3(side,floor1Y+flight.toY+offset,flight.endZ);
        const direction=to.clone().sub(from),mesh=new THREE.Mesh(new THREE.BoxGeometry(thickness,thickness,direction.length()),railMat);
        mesh.position.copy(from.add(to).multiplyScalar(.5));mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),direction.normalize());mesh.name=name;shellGroup.add(mesh);
      }
      for(let i=0;i<=3&&flightIndex!==0;i++){
        const t=i/3,post=addBox(.12,1.25,.12,railMat,side,floor1Y+flight.fromY+(flight.toY-flight.fromY)*t+.62,flight.startZ+span*t,false);
        post.name='Stair_handrail_post';post.userData.noGround=true;
      }
      for(let i=0;i<5&&flightIndex!==0;i++){
        const t=(i+.5)/5, y=floor1Y+flight.fromY+(flight.toY-flight.fromY)*t;
        colliders.push(makeLocalObb(lotX,lotZ,rotY,side,flight.startZ+span*t,.11,Math.abs(span)/10,0,1.5,interiorId,baseWorldY+y-.2,baseWorldY+y+1.35));
      }
    }
    const addGuard=(x0:number,z0:number,x1:number,z1:number,y:number,name:string)=>{
      const dx=x1-x0,dz=z1-z0,length=Math.hypot(dx,dz);if(length<.1)return;
      const vertical=Math.abs(dz)>Math.abs(dx),cx=(x0+x1)/2,cz=(z0+z1)/2;
      for(const level of [.62,1.2]){
        const bar=addBox(vertical?.12:length,.12,vertical?length:.12,railMat,cx,y+level,cz,false);bar.name=name;bar.userData.noGround=true;
      }
      const segments=Math.max(1,Math.ceil(length/1.45));
      for(let i=0;i<=segments;i++){
        const t=i/segments,post=addBox(.12,1.25,.12,railMat,x0+dx*t,y+.625,z0+dz*t,false);
        post.name=name+'_post';post.userData.noGround=true;
      }
      colliders.push(makeLocalObb(lotX,lotZ,rotY,cx,cz,vertical?.09:length/2,vertical?length/2:.09,0,1.4,interiorId,baseWorldY+y-.12,baseWorldY+y+1.35));
    };
    for(const landing of plan.landings){
      const mesh=addBox(landing.maxX-landing.minX,.18,landing.maxZ-landing.minZ,stepMat,(landing.minX+landing.maxX)/2,floor1Y+landing.y-.09,(landing.minZ+landing.maxZ)/2,true);
      mesh.name='Switchback_turn_landing';
      const y=floor1Y+landing.y,far=Math.abs(landing.minZ-plan.endZ)>Math.abs(landing.maxZ-plan.endZ)?landing.minZ:landing.maxZ;
      addGuard(landing.maxX,plan.endZ,landing.maxX,far,y,'Stair_landing_guard');
      addGuard(landing.minX,far,landing.maxX,far,y,'Stair_landing_guard');
    }
    // A small fitted cabinet occupies the high end beneath the upper flight;
    // the lower-flight entrance and the upper landing remain unobstructed.
    const upper=plan.flights[1], cabinetX=(upper.minX+upper.maxX)/2, cabinetZ=upper.startZ+(upper.endZ-upper.startZ)*.6;
    const cabinetWidth=upper.maxX-upper.minX-.28, cabinetHeight=2.15, cabinetDepth=1.25;
    const cabinetMat=new THREE.MeshLambertMaterial({color:stairPalette.cabinet});
    const cabinet=addBox(cabinetWidth,cabinetHeight,cabinetDepth,cabinetMat,cabinetX,floor1Y+cabinetHeight/2,cabinetZ,true);
    cabinet.name='Stair_under_storage';cabinet.userData.noGround=true;
    const faceZ=cabinetZ+cabinetDepth/2+.012;
    const seam=addBox(.045,cabinetHeight-.15,.035,railMat,cabinetX,floor1Y+cabinetHeight/2,faceZ,false);seam.userData.noGround=true;
    for(const x of [cabinetX-.19,cabinetX+.19]){
      const handle=addBox(.08,.24,.07,railMat,x,floor1Y+1.05,faceZ+.04,false);handle.userData.noGround=true;
    }
    colliders.push(makeLocalObb(lotX,lotZ,rotY,cabinetX,cabinetZ,cabinetWidth/2,cabinetDepth/2,0,cabinetHeight,interiorId,baseWorldY+floor1Y,baseWorldY+floor1Y+cabinetHeight));
    // Guard the long edge of the floor opening while leaving an exit toward
    // the adjacent upper corridor at the end of the last flight.
    const exitAtMin=plan.startZ<plan.endZ;
    const guardMin=exitAtMin?Math.min(openMaxZ,plan.startZ+2.15):openMinZ;
    const guardMax=exitAtMin?openMaxZ:Math.max(openMinZ,plan.startZ-2.15);
    const guardLength=guardMax-guardMin;
    if(guardLength>.1){
      addGuard(openMaxX+.09,guardMin,openMaxX+.09,guardMax,floor2Y,'Upper_stair_guard');
    }
    const farZ=exitAtMin?openMaxZ:openMinZ;
    addGuard(stMinX+.04,farZ,openMaxX,farZ,floor2Y,'Upper_stair_guard');

  }

  // Interior partition wall helpers (used by Enclosed Restaurant Kitchen & 2F Suites!)
  let interiorDoorCounter = 0;
  const addInteriorWallWithDoor = (
    floorIdx: 1 | 2,
    axis: 'x' | 'z',
    fixedCoord: number,
    spanStart: number,
    spanEnd: number,
    doorCenter: number,
    doorWidth = 3.2,
    doorOpts?: {
      id?: string;
      mode?: 'manual' | 'hotel_keycard';
      label?: string;
      hotelId?: string;
      roomNumber?: string;
      inspectNote?: string;
    },
  ) => {
    const baseY = floorIdx === 2 ? floor2Y : floor1Y;
    const h = floorIdx === 2 ? H2-.005 : H1-.26;
    const minY = baseWorldY + baseY - 0.2;
    const maxY = baseWorldY + baseY + h;
    const leftLen = Math.max(0, doorCenter - doorWidth * 0.5 - spanStart);
    const rightLen = Math.max(0, spanEnd - (doorCenter + doorWidth * 0.5));
    const dH = 3.55;
    const doorMode = doorOpts?.mode ?? 'manual';
    const doorId = doorOpts?.id ?? `${interiorId}_room_door_${interiorDoorCounter++}`;
    const doorLabel = doorOpts?.label ?? '🚪 房间木门';
    const doorNote =
      doorOpts?.inspectNote ?? '精巧的室内体素木门，转动黄铜把手即可打开或关上。';

    if (axis === 'x') {
      if (leftLen > 0.2) {
        const cxW = spanStart + leftLen * 0.5;
        addBox(leftLen, h, 0.42, wainscotMat, cxW, baseY + h * 0.5, fixedCoord).name = 'Interior_partition_wall';
        colliders.push(makeLocalObb(lotX, lotZ, rotY, cxW, fixedCoord, leftLen * 0.5, 0.3, 0, h, interiorId, minY, maxY));
      }
      if (rightLen > 0.2) {
        const cxW = spanEnd - rightLen * 0.5;
        addBox(rightLen, h, 0.42, wainscotMat, cxW, baseY + h * 0.5, fixedCoord).name = 'Interior_partition_wall';
        colliders.push(makeLocalObb(lotX, lotZ, rotY, cxW, fixedCoord, rightLen * 0.5, 0.3, 0, h, interiorId, minY, maxY));
      }
      addBox(doorWidth, h - dH, 0.42, wainscotMat, doorCenter, baseY + dH + (h - dH) * 0.5, fixedCoord).name = 'Interior_door_lintel';
      addBox(doorWidth + 0.3, 0.22, 0.52, trimMat, doorCenter, baseY + dH, fixedCoord, false);

      // Hotel electronic keycard reader & brass room plaque beside hotel suite doors!
      if (doorMode === 'hotel_keycard') {
        addVoxelBox(
          shellGroup,
          0.32,
          0.46,
          0.14,
          new THREE.MeshLambertMaterial({ color: 0x1e293b }),
          doorCenter + doorWidth * 0.5 + 0.38,
          baseY + 1.35,
          fixedCoord + 0.24,
          false,
        );
        addVoxelBox(
          shellGroup,
          0.16,
          0.12,
          0.16,
          new THREE.MeshBasicMaterial({ color: 0x38bdf8 }),
          doorCenter + doorWidth * 0.5 + 0.38,
          baseY + 1.62,
          fixedCoord + 0.25,
          false,
        );
      }

      const rw = doorWidth - 0.22;
      const rh = dH - 0.10;
      const rPivot = new THREE.Group();
      rPivot.userData.skipStaticMerge = true;
      rPivot.name='Interior_room_door';
      rPivot.position.set(doorCenter - rw * 0.5, baseY, fixedCoord);
      addVoxelBox(rPivot, rw, rh, 0.15, new THREE.MeshLambertMaterial({ color: 0x8d5b4c }), rw * 0.5, 0, 0);
      const handle=addVoxelBox(rPivot, 0.16, 0.16, 0.30, new THREE.MeshLambertMaterial({ color: 0xfcc419 }), rw - 0.32, 1.25, 0, false);
      shellGroup.add(rPivot);
      const rWorld = localToWorldXZ(doorCenter, fixedCoord);
      const doorCol = makeLocalObb(lotX, lotZ, rotY, doorCenter, fixedCoord, doorWidth * 0.5, 0.35, 0, 2.55, interiorId, minY, baseWorldY + baseY + dH);
      colliders.push(doorCol);
      const dEntry: ProximityAutoDoor3D = {
        id: doorId,
        mode: doorMode,
        label: doorLabel,
        worldX: rWorld.wx,
        worldY: baseWorldY + baseY,
        worldZ: rWorld.wz,
        triggerRadius: 2.9,
        openT: 0,
        isOpen: false,
        swingDir: 1,
        normalX: sinLot,
        normalZ: cosLot,
        hotelId: doorOpts?.hotelId,
        roomNumber: doorOpts?.roomNumber,
        inspectNote: doorNote,
        collider: doorCol,
        applyOpenT: (t, dir) => {
          rPivot.rotation.y = 1.42 * dir * t;
        },
      };
      autoDoors.push(dEntry);
      interactPoints.push({
        id: `${doorId}_pt`,
        townName,
        kind: 'building_door',
        label: doorLabel,
        hint: doorMode === 'hotel_keycard' ? '需刷对应房卡开门 / 检查门牌' : '手动开关房门 / 检查房门',
        doorRef: dEntry,
        pickObjects:[rPivot],
        markerObject: handle,
        hotelId: doorOpts?.hotelId,
        roomNumber: doorOpts?.roomNumber,
        x: rWorld.wx,
        y: baseWorldY + baseY,
        z: rWorld.wz,
        radius: 2.75,
      });
      return dEntry;
    } else {
      if (leftLen > 0.2) {
        const czW = spanStart + leftLen * 0.5;
        addBox(0.42, h, leftLen, wainscotMat, fixedCoord, baseY + h * 0.5, czW).name = 'Interior_partition_wall';
        colliders.push(makeLocalObb(lotX, lotZ, rotY, fixedCoord, czW, 0.3, leftLen * 0.5, 0, h, interiorId, minY, maxY));
      }
      if (rightLen > 0.2) {
        const czW = spanEnd - rightLen * 0.5;
        addBox(0.42, h, rightLen, wainscotMat, fixedCoord, baseY + h * 0.5, czW).name = 'Interior_partition_wall';
        colliders.push(makeLocalObb(lotX, lotZ, rotY, fixedCoord, czW, 0.3, rightLen * 0.5, 0, h, interiorId, minY, maxY));
      }
      addBox(0.42, h - dH, doorWidth, wainscotMat, fixedCoord, baseY + dH + (h - dH) * 0.5, doorCenter).name = 'Interior_door_lintel';

      const rw = doorWidth - 0.22;
      const rh = dH - 0.10;
      const rPivot = new THREE.Group();
      rPivot.userData.skipStaticMerge = true;
      rPivot.name='Interior_room_door';
      rPivot.position.set(fixedCoord, baseY, doorCenter - rw * 0.5);
      addVoxelBox(rPivot, 0.15, rh, rw, new THREE.MeshLambertMaterial({ color: 0x8d5b4c }), 0, 0, rw * 0.5);
      const handle=addVoxelBox(rPivot, 0.30, 0.16, 0.16, new THREE.MeshLambertMaterial({ color: 0xfcc419 }), 0, 1.25, rw - 0.32, false);
      shellGroup.add(rPivot);
      const rWorld = localToWorldXZ(fixedCoord, doorCenter);
      const doorCol = makeLocalObb(lotX, lotZ, rotY, fixedCoord, doorCenter, 0.35, doorWidth * 0.5, 0, 2.55, interiorId, minY, baseWorldY + baseY + dH);
      colliders.push(doorCol);
      const dEntry: ProximityAutoDoor3D = {
        id: doorId,
        mode: doorMode,
        label: doorLabel,
        worldX: rWorld.wx,
        worldY: baseWorldY + baseY,
        worldZ: rWorld.wz,
        triggerRadius: 2.9,
        openT: 0,
        isOpen: false,
        swingDir: 1,
        normalX: cosLot,
        normalZ: -sinLot,
        hotelId: doorOpts?.hotelId,
        roomNumber: doorOpts?.roomNumber,
        inspectNote: doorNote,
        collider: doorCol,
        applyOpenT: (t, dir) => {
          rPivot.rotation.y = -1.42 * dir * t;
        },
      };
      autoDoors.push(dEntry);
      interactPoints.push({
        id: `${doorId}_pt`,
        townName,
        kind: 'building_door',
        label: doorLabel,
        hint: doorMode === 'hotel_keycard' ? '需刷对应房卡开门 / 检查门牌' : '手动开关房门 / 检查房门',
        doorRef: dEntry,
        pickObjects:[rPivot],
        markerObject: handle,
        hotelId: doorOpts?.hotelId,
        roomNumber: doorOpts?.roomNumber,
        x: rWorld.wx,
        y: baseWorldY + baseY,
        z: rWorld.wz,
        radius: 2.75,
      });
      return dEntry;
    }
  };

  const addSolidPartition = (floorIdx: 1 | 2, axis: 'x' | 'z', fixedCoord: number, s0: number, s1: number) => {
    const baseY = floorIdx === 2 ? floor2Y : floor1Y;
    const h = floorIdx === 2 ? H2-.005 : H1-.26;
    const minY = baseWorldY + baseY - 0.2;
    const maxY = baseWorldY + baseY + h;
    const len = Math.abs(s1 - s0);
    const mid = (s0 + s1) * 0.5;
    if (axis === 'x') {
      addBox(len, h, 0.42, wainscotMat, mid, baseY + h * 0.5, fixedCoord).name = 'Interior_partition_wall';
      colliders.push(makeLocalObb(lotX, lotZ, rotY, mid, fixedCoord, len * 0.5, 0.3, 0, h, interiorId, minY, maxY));
    } else {
      addBox(0.42, h, len, wainscotMat, fixedCoord, baseY + h * 0.5, mid).name = 'Interior_partition_wall';
      colliders.push(makeLocalObb(lotX, lotZ, rotY, fixedCoord, mid, 0.3, len * 0.5, 0, h, interiorId, minY, maxY));
    }
  };

  // ==================== 5. FURNISH INTERIOR WITH CHIBI-ERGONOMIC VOXEL-PIXEL MODELS ====================
  furnishWalkInInterior3D({
    kind,
    walkOnFurniture: opts.walkOnFurniture,
    martFeatures,
    martShelfScale,
    interiorId,
    townName,
    shellGroup,
    npcs,
    colliders,
    autoDoors,
    interactPoints,
    lotX,
    lotZ,
    rotY,
    baseWorldY,
    w,
    d,
    doorW,
    floor1Y,
    floor2Y,
    H1,
    H2,
    localToWorldXZ,
    spawnGbaNpc,
    makeLocalObb: (lx, lz, hw, hd, lRot, height, minY, maxY) =>
      makeLocalObb(lotX, lotZ, rotY, lx, lz, hw, hd, lRot, height, interiorId, minY, maxY),
    addInteriorWallWithDoor,
    addSolidPartition,
  });
  if (kind === 'house' && residentialOutdoor) {
    const outside = buildResidentialOutdoor3D(w, d, { ...NO_RESIDENTIAL_OUTDOOR, ...residentialOutdoor });
    shellGroup.add(outside.group);
    colliders.push(...outdoorObstacleColliders(outside.obstacles, (x,z,hw,hd,height) =>
      makeLocalObb(lotX, lotZ, rotY, x, z, hw, hd, 0, height, interiorId, baseWorldY - .2, baseWorldY + height)));
  }
  // Ordinary walk-in buildings share service equipment. Mount it on the rear
  // facade so it does not obscure glazing, doors or the front pedestrian path.
  const servicesX = -w * .30;
  const exteriorZ = -d * .5 - wallT * .5;
  const defaultBreakerX=-w*.12;
  const breakerX=Math.abs(defaultBreakerX-backDoorCenterX)<backDoorW*.5+1.0?backDoorCenterX-backDoorW*.5-1.2:defaultBreakerX;
  const breaker = createBreakerPanel();
  breaker.position.set(breakerX, floor1Y + 1.8, exteriorZ - .17);
  breaker.rotation.y = Math.PI;
  shellGroup.add(breaker); backVisuals.push(breaker);
  const conduit = addBox(.12, 1.88, .12, mullionMat, breakerX, floor1Y + .94, exteriorZ - .07, false);
  conduit.name = 'Building_electrical_conduit'; backVisuals.push(conduit);
  for (let level = 0; level < stories; level++) {
    const floorY = level === 0 ? floor1Y : floor2Y;
    const roomHeight = level === 0 ? H1 : H2;
    const outsideAC = createOutdoorAirConditioner();
    outsideAC.position.set(servicesX, floorY + .7, exteriorZ - .42);
    outsideAC.rotation.y = Math.PI;
    shellGroup.add(outsideAC); backVisuals.push(outsideAC);
    const drain = addBox(.1, roomHeight - 1.8, .1, mullionMat, servicesX + .7, floorY + roomHeight * .5, exteriorZ - .06, false);
    drain.name = 'Building_ac_drain'; backVisuals.push(drain);
    const insideAC = createIndoorAirConditioner();
    insideAC.position.set(w * .30, floorY + roomHeight - 1.0, -d * .5 + wallT * .5 + .25);
    shellGroup.add(insideAC);
  }
  colliders.push(makeLocalObb(lotX, lotZ, rotY, servicesX, exteriorZ - .42, .8, .4, 0, 2, interiorId, baseWorldY + floor1Y, baseWorldY + floor1Y + 2));
  const facadeObjects=new Set([...frontVisuals,...backVisuals,...sideVisuals.left,...sideVisuals.right,...roofVisuals]);
  const previewCutaway = {
    halfW: w * .5, halfD: d * .5, upperFloorY: floor2Y, roofY, stories,
    frontVisuals, backVisuals, leftVisuals:sideVisuals.left, rightVisuals:sideVisuals.right, roofVisuals,
    upperVisuals: stories === 2 ? shellGroup.children.filter(child => child.position.y >= floor2Y - .4 && !facadeObjects.has(child)) : [],
  };

  // Facade cutaways and named/interactive parts retain their identities and transforms.
  // Batch only the remaining anonymous static geometry.
  // Upper-storey objects must still be reachable when the stair transition fades them.
  const mergeSkip = new Set<THREE.Object3D>([...facadeObjects,...previewCutaway.upperVisuals]);
  shellGroup.traverse(object => { if (object.name) mergeSkip.add(object); });
  mergeStaticMeshesInGroup3D(shellGroup, mergeSkip);

  return {
    shellGroup,
    npcs,
    colliders,
    autoDoors,
    interactPoints,
    stairZone,
    stories,
    floor1CeilingY: baseWorldY + floor1Y + H1,
    floor2CeilingY: baseWorldY + roofY,
    dualDoors,
    previewCutaway,
    disposePreview: disposeNightHook,
  };
}
