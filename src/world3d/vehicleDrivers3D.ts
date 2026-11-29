import * as THREE from 'three';
import { getNpcWalkSpriteFrames, sampleHumanWalkFrame } from '../data/worldTextures3D';
import { TOWN_NIGHT_UNIFORM } from './townAssetLoader';
import { VEHICLE_INTERIOR_LIGHT_UNIFORM } from './vehicleInteriorLights3D';

export type VehicleDriverRole =
  | 'city_bus'
  | 'taxi'
  | 'sedan'
  | 'coupe'
  | 'suv'
  | 'food_truck'
  | 'hsr_train';

export interface VehicleDriverConfig {
  role: VehicleDriverRole;
  displayName: string;
  roleTitle: string;
  greeting: string;
  /** Authentic 4-direction GBA pixel-art character sprite sheet matching our playable hero & town NPCs */
  spriteUrl: string;
}

/**
 * Centralized configuration table for GBA pixel-art drivers across every vehicle type in the 3D city & rail network.
 * Uses the exact same 4-direction HD-2D pixel-art character sprite style as the playable trainer & town citizens!
 */
export const VEHICLE_DRIVER_CONFIGS: Record<VehicleDriverRole, VehicleDriverConfig> = {
  city_bus: {
    role: 'city_bus',
    displayName: '陈师傅',
    roleTitle: '市内环线公交司机',
    greeting: '请往车厢里走，扶好站稳，马上发车前往下一站！',
    spriteUrl: '/sprites/people/policeman.png',
  },
  taxi: {
    role: 'taxi',
    displayName: '老王师傅',
    roleTitle: '城市出租车司机',
    greeting: '去宝可梦中心还是高铁站？上车走起！',
    spriteUrl: '/sprites/people/clerk.png',
  },
  sedan: {
    role: 'sedan',
    displayName: '通勤车主',
    roleTitle: '私家轿车司机',
    greeting: '城区主干道路况不错，礼让行人慢慢开～',
    spriteUrl: '/sprites/people/man.png',
  },
  coupe: {
    role: 'coupe',
    displayName: '都市车手',
    roleTitle: '时尚轿跑司机',
    greeting: '晚上开着车厢氛围灯兜风最惬意啦！',
    spriteUrl: '/sprites/people/beauty.png',
  },
  suv: {
    role: 'suv',
    displayName: '越野探险家',
    roleTitle: '城市 SUV 司机',
    greeting: '刚从郊外探险回城，准备去友好百货补给精灵球！',
    spriteUrl: '/sprites/people/camper.png',
  },
  food_truck: {
    role: 'food_truck',
    displayName: '阿明主厨',
    roleTitle: '街头美食餐车司机',
    greeting: '现烤树果松饼和热拉面出炉啦，路过记得来尝尝！',
    spriteUrl: '/sprites/people/chef.png',
  },
  hsr_train: {
    role: 'hsr_train',
    displayName: '林司机长',
    roleTitle: '城际高铁司机长',
    greeting: '欢迎乘坐城际复兴号动车组，前方全速准点发车！',
    spriteUrl: '/sprites/people/sailor.png',
  },
};

export function resolveDriverRoleForVoxUrl(url: string): VehicleDriverRole {
  const lower = url.toLowerCase();
  if (lower.includes('veh_cab')) return 'taxi';
  if (lower.includes('veh_car2')) return 'coupe';
  if (lower.includes('veh_car1')) return 'sedan';
  if (lower.includes('veh_suv')) return 'suv';
  if (lower.includes('veh_lunch')) return 'food_truck';
  if (lower.includes('veh_train')) return 'hsr_train';
  if (lower.includes('veh_bus')) return 'city_bus';
  return 'sedan';
}

/**
 * Shared bottom-anchored seated upper-body pixel-art billboard quad:
 * - Crops UV vertically to v ∈ [0.26, 1.0] (hips/waist → torso → shoulders → head & hat)
 *   so seated pixel drivers never poke legs through vehicle floors or dashboards!
 * - Aspect width/height = 1.12 matching 48×41 cropped GBA pixel-art sprites.
 */
export const SEATED_DRIVER_BILLBOARD_GEO: THREE.PlaneGeometry = (() => {
  const g = new THREE.PlaneGeometry(1.12, 1.0);
  g.translate(0, 0.5, 0);
  const uv = g.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) {
    const v = uv.getY(i);
    uv.setY(i, 0.26 + v * 0.74);
  }
  uv.needsUpdate = true;
  return g;
})();

interface RegisteredVehicleDriver {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  frames: Record<string, THREE.CanvasTexture> | null;
  role: VehicleDriverRole;
  phase: number;
}

const LIVE_VEHICLE_DRIVERS: RegisteredVehicleDriver[] = [];
const TMP_DRIVER_TINT_DAY = new THREE.Color(0xffffff);
const TMP_DRIVER_TINT_NIGHT_OFF = new THREE.Color(0x4b5870);
const TMP_DRIVER_TINT_NIGHT_LIT = new THREE.Color(0xfff1cf);
const TMP_DRIVER_TINT_OUT = new THREE.Color(0xffffff);

function hasActiveSceneRoot(obj: THREE.Object3D): boolean {
  let cur: THREE.Object3D | null = obj;
  while (cur) {
    if (cur instanceof THREE.Scene) return true;
    cur = cur.parent;
  }
  return false;
}

/**
 * Creates a 2D GBA pixel-art 4-direction seated driver sprite mesh matching our playable trainer & town NPCs.
 */
export function createSeatedPixelDriverMesh(
  role: VehicleDriverRole,
  opts?: { height?: number },
): THREE.Mesh {
  const cfg = VEHICLE_DRIVER_CONFIGS[role];
  const frames = typeof document !== 'undefined' ? getNpcWalkSpriteFrames(cfg.spriteUrl) : null;
  const mat = new THREE.MeshBasicMaterial({
    map: frames ? (frames.down_idle0 ?? frames.down_0 ?? null) : null,
    transparent: true,
    alphaTest: 0.16,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(SEATED_DRIVER_BILLBOARD_GEO, mat);
  mesh.rotation.order = 'YXZ';
  const h = opts?.height ?? 1.0;
  mesh.scale.set(h, h, 1);
  mesh.name = `Vehicle_driver_${role}`;
  mesh.userData.driverRole = role;
  mesh.userData.driverName = cfg.displayName;
  mesh.userData.driverSprite = cfg.spriteUrl;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.renderOrder = 2;

  LIVE_VEHICLE_DRIVERS.push({
    mesh,
    mat,
    frames,
    role,
    phase: (LIVE_VEHICLE_DRIVERS.length * 1.37) % 6.28,
  });
  return mesh;
}

/**
 * Keeps all mounted 2D pixel-art vehicle drivers facing the camera from any 360° orbit angle,
 * selects the exact 4-direction GBA pose (front/side/back) matching their vehicle's travel heading,
 * and shades them naturally for daytime vs lit/unlit night vehicle cabins!
 */
export function syncVehicleDrivers3D(
  camYaw: number,
  bbTiltX: number,
  camFwdX: number,
  camFwdZ: number,
  camRightX: number,
  camRightZ: number,
  timeSec: number,
): void {
  if (LIVE_VEHICLE_DRIVERS.length === 0) return;

  // Compute cabin-aware pixel sprite tint (daylight OR cabin lights ON -> crisp warm visibility; dark unlit night -> dimmed)
  const nightG = Math.max(0, Math.min(1, TOWN_NIGHT_UNIFORM.value));
  const cabinG = Math.max(0, Math.min(1, VEHICLE_INTERIOR_LIGHT_UNIFORM.value));
  TMP_DRIVER_TINT_OUT.copy(TMP_DRIVER_TINT_DAY).lerp(TMP_DRIVER_TINT_NIGHT_OFF, nightG);
  if (cabinG > 0.01) {
    TMP_DRIVER_TINT_OUT.lerp(TMP_DRIVER_TINT_NIGHT_LIT, cabinG * (0.35 + 0.65 * nightG));
  }

  for (let i = LIVE_VEHICLE_DRIVERS.length - 1; i >= 0; i--) {
    const entry = LIVE_VEHICLE_DRIVERS[i];
    const parent = entry.mesh.parent;
    if (!parent || !hasActiveSceneRoot(parent)) {
      // Prune detached drivers from unloaded cities / HMR remounts
      if (!parent) {
        entry.mat.dispose();
        LIVE_VEHICLE_DRIVERS.splice(i, 1);
      }
      continue;
    }

    // Extract the parent vehicle's world forward (+Z) direction from its world matrix
    parent.updateWorldMatrix(true, false);
    const e = parent.matrixWorld.elements;
    const fwdX = e[8];
    const fwdZ = e[10];
    const fLen = Math.hypot(fwdX, fwdZ) || 1;
    const nFwdX = fwdX / fLen;
    const nFwdZ = fwdZ / fLen;
    const vehicleYaw = Math.atan2(nFwdX, nFwdZ);

    // Face the camera cleanly as an upright HD-2D billboard while canceling parent vehicle's rotation.y
    entry.mesh.rotation.set(bbTiltX * 0.22, camYaw - vehicleYaw, 0, 'YXZ');
    entry.mat.color.copy(TMP_DRIVER_TINT_OUT);

    if (entry.frames) {
      const relFwd = nFwdX * camFwdX + nFwdZ * camFwdZ;
      const relRight = nFwdX * camRightX + nFwdZ * camRightZ;
      const nextTex = sampleHumanWalkFrame(
        entry.frames,
        relFwd,
        relRight,
        timeSec * 0.55 + entry.phase,
        false,
      );
      if (entry.mat.map !== nextTex) {
        entry.mat.map = nextTex;
      }
    }
  }
}

/**
 * Mounts the configured 2D GBA pixel-art bus driver squarely inside `city-bus-voxel.glb`'s front-left LHD cockpit
 * (`x = +0.62, y = 1.44, z = 4.74 - 0.1125` in unscaled bus space — head & peaked cap framed right in the windshield!).
 */
export function mountCityBusDriver3D(scaledBusGroup: THREE.Object3D): THREE.Mesh {
  const driver = createSeatedPixelDriverMesh('city_bus', { height: 0.98 });
  driver.position.set(0.62, 1.44, 4.74 - 0.1125);
  scaledBusGroup.add(driver);
  return driver;
}

export interface VoxCabinBounds {
  nx: number;
  ny: number;
  nz: number;
  winMinX: number;
  winMaxX: number;
  winMinY: number;
  winMaxY: number;
  winMinZ: number;
  winMaxZ: number;
  voxelSize: number;
}

/**
 * Mounts the configured 2D GBA pixel-art driver inside any hollowed `.vox` vehicle (taxi, sedan, coupe, SUV,
 * food truck, or high-speed bullet train), aligned to left-hand drive (+X) for road vehicles and center cab for trains!
 */
export function mountVoxVehicleDriver3D(
  vehicleRoot: THREE.Object3D,
  role: VehicleDriverRole,
  bounds: VoxCabinBounds,
): THREE.Mesh {
  const { nx, nz, winMinX, winMaxX, winMinY, winMaxY, winMinZ, winMaxZ, voxelSize: vs } = bounds;
  const winSpanX = Math.max(1, winMaxX - winMinX);
  const winSpanY = Math.max(1, winMaxY - winMinY);
  const winSpanZ = Math.max(1, winMaxZ - winMinZ);

  const isTrain = role === 'hsr_train';
  // Left-hand drive (+X when facing +Z) for road vehicles; centered cockpit for bullet train
  const seatGridX = isTrain ? nx * 0.5 : winMinX + winSpanX * 0.67;
  const seatGridZ = isTrain ? Math.max(winMinZ + 2, winMaxZ - 3.4) : winMinZ + winSpanZ * 0.55;
  const seatGridY = Math.max(1, winMinY - 0.45);

  const seatedHeight = Math.max(0.48, (winSpanY + (isTrain ? 1.1 : 1.35)) * vs);
  const driver = createSeatedPixelDriverMesh(role, { height: seatedHeight });

  driver.position.set(
    (seatGridX - nx * 0.5) * vs,
    seatGridY * vs,
    (seatGridZ - nz * 0.5) * vs,
  );
  vehicleRoot.add(driver);
  return driver;
}
