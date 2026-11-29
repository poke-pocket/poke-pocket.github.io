import * as THREE from 'three';
import type { VehicleInteriorLightMode } from '../types/pet';
import { CITY_BUS_LENGTH, CITY_BUS_WIDTH } from './roadKitBusDimensions';
import { mergeStaticMeshesInGroup3D } from './mergeStaticMeshes3D';

/**
 * Shared uniform driving ALL vehicle interior cabin lighting across the 3D world:
 * - City buses (`city-bus-voxel.glb`: ceiling LED light bars, hollow cabin interior walls/seats, warm window glass, curbside spill)
 * - Live moving taxis, sedans, SUVs, vans & food trucks (`veh_*.vox` cabin windows + subtle asphalt cabin spill)
 * - High-speed bullet trains (`veh_train.vox` passenger carriage windows)
 */
export const VEHICLE_INTERIOR_LIGHT_UNIFORM = { value: 0.0 };

/**
 * Bit 24 flag on `VoxelGrid3D.emit` marking a voxel as a configurable vehicle cabin interior light
 * (driven by `VEHICLE_INTERIOR_LIGHT_UNIFORM` instead of `TOWN_NIGHT_UNIFORM`, so exterior headlights/taillights
 * stay automatic while interior cabin lights can be independently toggled On / Auto / Off!).
 */
export const VOXEL_CABIN_EMIT_FLAG = 0x01000000;

let lastMode: VehicleInteriorLightMode = 'auto';
let lastNightGlow = 0;
let lastEffectiveGlow = -1;

const BUS_GLASS_MATS = new Set<THREE.MeshStandardMaterial>();
const COLOR_STRIP_OFF = new THREE.Color(0x4b5563);
const COLOR_STRIP_ON = new THREE.Color(0xfff4cf);
const COLOR_BUS_GLASS_EMIT = new THREE.Color(0xffd98a);

export const BUS_CABIN_STRIP_MAT = new THREE.MeshBasicMaterial({
  color: COLOR_STRIP_OFF.clone(),
});

/**
 * Shared translucent voxel window glass material for hollowed `.vox` vehicles (taxis, sedans, SUVs, food trucks, trains)
 * so seated 3D drivers are clearly visible inside while the glass glows warmly whenever interior lights are ON!
 */
export const VEHICLE_VOX_WINDOW_GLASS_MAT = new THREE.MeshLambertMaterial({
  color: 0xffffff,
  vertexColors: true,
  emissive: COLOR_BUS_GLASS_EMIT.clone(),
  emissiveIntensity: 0,
  transparent: true,
  opacity: 0.46,
  depthWrite: false,
});

function createWarmSpillTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 32);
    g.addColorStop(0, 'rgba(255, 232, 168, 1.0)');
    g.addColorStop(0.45, 'rgba(255, 212, 120, 0.62)');
    g.addColorStop(0.78, 'rgba(255, 190, 92, 0.18)');
    g.addColorStop(1, 'rgba(255, 170, 68, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

let SHARED_CABIN_SPILL_TEX: THREE.CanvasTexture | null = null;
function ensureCabinSpillTex(): THREE.CanvasTexture | null {
  if (!SHARED_CABIN_SPILL_TEX) SHARED_CABIN_SPILL_TEX = createWarmSpillTexture();
  return SHARED_CABIN_SPILL_TEX;
}

export const BUS_CABIN_SPILL_MAT = new THREE.MeshBasicMaterial({
  color: 0xffd98a,
  transparent: true,
  opacity: 0,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
  polygonOffset: true,
  polygonOffsetFactor: -11,
  polygonOffsetUnits: -11,
});

export const VEHICLE_CABIN_SPILL_MAT = new THREE.MeshBasicMaterial({
  color: 0xffd27a,
  transparent: true,
  opacity: 0,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
  polygonOffset: true,
  polygonOffsetFactor: -11,
  polygonOffsetUnits: -11,
});

export function computeVehicleInteriorGlow(
  mode: VehicleInteriorLightMode = 'auto',
  nightGlow = 0,
): number {
  if (mode === 'off') return 0;
  if (mode === 'on') return 1;
  return Math.max(0, Math.min(1, nightGlow));
}

function applySharedVehicleMaterials(g: number): void {
  if (!BUS_CABIN_SPILL_MAT.map && typeof document !== 'undefined') {
    const tex = ensureCabinSpillTex();
    if (tex) {
      BUS_CABIN_SPILL_MAT.map = tex;
      BUS_CABIN_SPILL_MAT.needsUpdate = true;
      VEHICLE_CABIN_SPILL_MAT.map = tex;
      VEHICLE_CABIN_SPILL_MAT.needsUpdate = true;
    }
  }
  BUS_CABIN_STRIP_MAT.color.copy(COLOR_STRIP_OFF).lerp(COLOR_STRIP_ON, g);
  BUS_CABIN_SPILL_MAT.opacity = g * 0.28;
  BUS_CABIN_SPILL_MAT.visible = g > 0.01;
  VEHICLE_CABIN_SPILL_MAT.opacity = g * 0.16;
  VEHICLE_CABIN_SPILL_MAT.visible = g > 0.01;

  VEHICLE_VOX_WINDOW_GLASS_MAT.emissive.copy(COLOR_BUS_GLASS_EMIT);
  VEHICLE_VOX_WINDOW_GLASS_MAT.emissiveIntensity = g * 0.42;
  VEHICLE_VOX_WINDOW_GLASS_MAT.opacity = 0.46 - g * 0.12;

  BUS_GLASS_MATS.forEach((glassMat) => {
    glassMat.emissive.copy(COLOR_BUS_GLASS_EMIT);
    glassMat.emissiveIntensity = g * 0.26;
    glassMat.opacity = 0.24 + g * 0.14;
  });
}

/**
 * Synchronizes ALL city buses, moving street cars/taxis/SUVs/vans, and high-speed rail cabin lights in real time!
 */
export function setGlobalVehicleInteriorLight3D(
  mode: VehicleInteriorLightMode = lastMode,
  nightGlow: number = lastNightGlow,
): number {
  lastMode = mode;
  lastNightGlow = nightGlow;
  const g = computeVehicleInteriorGlow(mode, nightGlow);
  VEHICLE_INTERIOR_LIGHT_UNIFORM.value = g;
  if (Math.abs(g - lastEffectiveGlow) < 0.002) {
    return g;
  }
  lastEffectiveGlow = g;
  applySharedVehicleMaterials(g);
  return g;
}

/** Re-applies the latest mode using the most recent solar `nightGlow` (for instant Settings UI response). */
export function setVehicleInteriorLightMode3D(mode: VehicleInteriorLightMode): number {
  return setGlobalVehicleInteriorLight3D(mode, lastNightGlow);
}

/**
 * Patches the cached GLB template of `city-bus-voxel.glb` ONCE so:
 * 1. `Voxel_body`'s hollow interior cabin (seats, handrails, aisle floor, inner walls) glows warmly from within
 *    strictly inside `|x| < 1.33, y ∈ [0.38, 2.86], |z| < 5.75` without washing out exterior painted bus panels!
 * 2. `Voxel_window_glass` catches a soft warm interior cabin sheen when interior lights are ON.
 */
export function patchCityBusAssetInteriorMaterials3D(busTemplateScene: THREE.Object3D): void {
  if (busTemplateScene.userData?.interiorLightPatched) return;
  busTemplateScene.userData.interiorLightPatched = true;

  busTemplateScene.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    const nextMats = mats.map((m) => {
      if (!(m instanceof THREE.MeshStandardMaterial)) return m;
      if (m.name === 'Voxel_window_glass' || m.transparent) {
        m.depthWrite = false;
        BUS_GLASS_MATS.add(m);
        return m;
      }
      // Clone ONLY for Voxel_body so wheels/exterior doors never inherit cabin-space interior glow
      if (obj.name.startsWith('Voxel_body') && !m.userData?.busCabinShaderPatched) {
        const cabinMat = m.clone();
        cabinMat.userData.busCabinShaderPatched = true;
        cabinMat.customProgramCacheKey = () => 'pk_city_bus_cabin_interior_lit_v1';
        cabinMat.onBeforeCompile = (shader) => {
          shader.uniforms.uVehicleInteriorGlow = VEHICLE_INTERIOR_LIGHT_UNIFORM;
          shader.vertexShader = shader.vertexShader
            .replace(
              '#include <common>',
              `#include <common>
varying vec3 vBusLocalPos;
varying vec3 vBusLocalNorm;`,
            )
            .replace(
              '#include <begin_vertex>',
              `#include <begin_vertex>
vBusLocalPos = position;
vBusLocalNorm = normal;`,
            );
          shader.fragmentShader = shader.fragmentShader
            .replace(
              '#include <common>',
              `#include <common>
uniform float uVehicleInteriorGlow;
varying vec3 vBusLocalPos;
varying vec3 vBusLocalNorm;`,
            )
            .replace(
              '#include <fog_fragment>',
              `if (uVehicleInteriorGlow > 0.01) {
  float inX = 1.0 - smoothstep(1.24, 1.33, abs(vBusLocalPos.x));
  float inY = smoothstep(0.36, 0.48, vBusLocalPos.y) * (1.0 - smoothstep(2.74, 2.86, vBusLocalPos.y));
  float inZ = 1.0 - smoothstep(5.35, 5.75, abs(vBusLocalPos.z));
  float facingOutSide = step(1.20, abs(vBusLocalPos.x)) * step(0.5, sign(vBusLocalPos.x) * vBusLocalNorm.x);
  float cabinMask = inX * inY * inZ * (1.0 - facingOutSide);
  if (cabinMask > 0.01) {
    float ceilingFalloff = mix(0.72, 1.24, clamp((vBusLocalPos.y - 0.45) / 2.30, 0.0, 1.0));
    vec3 warmLit = diffuseColor.rgb * vec3(1.12, 1.03, 0.85) * ceilingFalloff * 0.92;
    vec3 targetCol = max(gl_FragColor.rgb, warmLit) + vec3(0.085, 0.068, 0.036) * ceilingFalloff;
    gl_FragColor.rgb = mix(gl_FragColor.rgb, targetCol, cabinMask * uVehicleInteriorGlow);
  }
}
#include <fog_fragment>`,
            );
        };
        return cabinMat;
      }
      return m;
    });
    obj.material = Array.isArray(obj.material) ? nextMats : nextMats[0];
  });

  applySharedVehicleMaterials(VEHICLE_INTERIOR_LIGHT_UNIFORM.value);
}

let SHARED_BUS_STRIP_GEO: THREE.BufferGeometry | null = null;
function getBusInteriorStripGeometry(): THREE.BufferGeometry {
  if (SHARED_BUS_STRIP_GEO) return SHARED_BUS_STRIP_GEO;
  const g = new THREE.Group();
  // Two overhead passenger-cabin ceiling LED light strips + front cockpit dome strip in unscaled bus-asset coordinates
  for (const xOff of [-0.48, 0.48]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.055, 9.2), BUS_CABIN_STRIP_MAT);
    bar.position.set(xOff, 2.74, -0.25);
    g.add(bar);
  }
  const frontBar = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.055, 0.16), BUS_CABIN_STRIP_MAT);
  frontBar.position.set(0, 2.74, 4.95);
  g.add(frontBar);
  mergeStaticMeshesInGroup3D(g);
  const mergedMesh = g.children[0] as THREE.Mesh | undefined;
  SHARED_BUS_STRIP_GEO = mergedMesh?.geometry ?? new THREE.BoxGeometry(0.96, 0.055, 9.2);
  return SHARED_BUS_STRIP_GEO;
}

let SHARED_BUS_SPILL_GEO: THREE.PlaneGeometry | null = null;
let SHARED_CAR_SPILL_GEO: THREE.PlaneGeometry | null = null;

/**
 * Mounts glowing ceiling LED bars inside a scaled `Preview_city_bus` cabin and a warm curbside
 * doorway/window light spill on the pavement underneath it.
 */
export function mountCityBusInteriorLights3D(
  holder: THREE.Object3D,
  scaledBusGroup: THREE.Object3D,
): void {
  const strips = new THREE.Mesh(getBusInteriorStripGeometry(), BUS_CABIN_STRIP_MAT);
  strips.name = 'Bus_cabin_light_strips';
  strips.position.z = -0.1125;
  strips.castShadow = false;
  strips.receiveShadow = false;
  scaledBusGroup.add(strips);

  if (!SHARED_BUS_SPILL_GEO) {
    SHARED_BUS_SPILL_GEO = new THREE.PlaneGeometry(CITY_BUS_WIDTH * 1.55, CITY_BUS_LENGTH * 0.96);
    SHARED_BUS_SPILL_GEO.rotateX(-Math.PI / 2);
  }
  const spill = new THREE.Mesh(SHARED_BUS_SPILL_GEO, BUS_CABIN_SPILL_MAT);
  spill.name = 'Bus_cabin_ground_spill';
  spill.position.set(0, 0.08, 0);
  spill.renderOrder = 6;
  spill.castShadow = false;
  spill.receiveShadow = false;
  holder.add(spill);
}

/**
 * Mounts a subtle warm cabin-window ground glow underneath a moving `.vox` taxi, car, SUV, or van.
 */
export function attachVehicleCabinGroundSpill3D(
  vehicleGroup: THREE.Object3D,
  spanLength = 4.6,
): void {
  if (!SHARED_CAR_SPILL_GEO) {
    SHARED_CAR_SPILL_GEO = new THREE.PlaneGeometry(1, 1);
    SHARED_CAR_SPILL_GEO.rotateX(-Math.PI / 2);
  }
  const spill = new THREE.Mesh(SHARED_CAR_SPILL_GEO, VEHICLE_CABIN_SPILL_MAT);
  spill.name = 'Vehicle_cabin_ground_spill';
  spill.position.set(0, 0.06, 0);
  spill.scale.set(spanLength * 0.92, 1, spanLength * 0.82);
  spill.renderOrder = 6;
  spill.castShadow = false;
  spill.receiveShadow = false;
  vehicleGroup.add(spill);
}
