import * as THREE from 'three';
import type { BiomeId } from '../data/worldTextures3D';
import type { PixelStylePrefs, SplatVfxDensityId } from '../types/pet';
import {
  WATER_LEVEL_3D,
  getRogueWildernessSeedVersion3D,
  isRogueWildernessMode3D,
} from '../data/survivorsTactics';
import { getActiveRogueWorldMap3D, sampleRogueGeography3D } from './rogueWorldGen3D';
import { tagSceneCategory3D } from './pixelStylePipeline3D';

/**
 * Multi-Tier Near-to-Far 3D Gaussian-Splat Ground Turf Engine (Inspired by Ink Studio `sculpt.js` `m.blade` & `Garden`/`Frozen Angel`):
 *
 * - Ring 0 (0m -> 18m, Ultra-Detail Near Field):
 *   World-locked coherent patches (`tone`, `tall`, `wear` spatial fields) of real 3D tapered grass-blade tufts
 *   (dark mossy root -> lush mid-blade -> sunlit olive-gold tip), low mossy pillows, rare sunlit wildflower tips,
 *   or sculpted 3D Frozen-Angel snow-drift cushions when snowy — swaying in travelling wind waves & gently parting
 *   under the player's footsteps!
 *
 * - Ring 1 (18m -> 34m, Mid-Field LOD Transition):
 *   Coarser low-profile tufts & moss/snow cushions that smoothly scale down to 0 between 22m -> 34m in the GPU
 *   vertex shader for 100% seamless zero-pop blending into the heightfield.
 *
 * - Ring 2 (> 34m -> 18,000m, Far Horizon):
 *   Zero extra splats — handled cleanly at maximum FPS by our 3-ring sculpted heightfield + atmospheric mist.
 *
 * Rendered in ONE single GPU draw call (`InstancedBufferGeometry` + GLSL3 shader), zero per-frame CPU rebuilds!
 */
export const MAX_TERRAIN_TURF_SPLATS = 18000;

const TURF_BUDGET_BY_DENSITY: Record<SplatVfxDensityId, number> = {
  off: 0,
  low: 5500,
  medium: 11500,
  high: 18000,
};

type SurfaceKind = 'grass' | 'savanna' | 'snow' | 'sand' | 'volcano';

interface SurfacePalette {
  rootA: number;
  rootB: number;
  midA: number;
  midB: number;
  tipA: number;
  tipB: number;
  accentA: number;
  accentB: number;
  /** 0 = upright tapered grass blade, 1 = rounded Gaussian moss/snow/pebble cushion */
  defaultShape: number;
}

const SURFACE_PALETTES: Record<SurfaceKind, SurfacePalette> = {
  // Directly inspired by Inkwell Rebirth `garden.js` PAL[15..19] + warm sunlit golden blossom accents
  grass: {
    rootA: 0x1d452e,
    rootB: 0x245233,
    midA: 0x336d37,
    midB: 0x448037,
    tipA: 0x679939,
    tipB: 0x91b442,
    accentA: 0xf4cf5e,
    accentB: 0xfff1b6,
    defaultShape: 0,
  },
  // Warm golden-olive steppe / savanna / alpine tundra tufts
  savanna: {
    rootA: 0x4a522a,
    rootB: 0x5c6330,
    midA: 0x767c38,
    midB: 0x949340,
    tipA: 0xb8b04d,
    tipB: 0xd9ca66,
    accentA: 0xf2d974,
    accentB: 0xfff3b8,
    defaultShape: 0,
  },
  // Directly inspired by Inkwell Rebirth `frozen-angel.js` PAL[4..9] soft sculpted periwinkle-to-powder drifts (zero bright polka-dot look!)
  snow: {
    rootA: 0x5275a0,
    rootB: 0x6285b0,
    midA: 0x7a9ec6,
    midB: 0x8eb1d6,
    tipA: 0xa6c6e4,
    tipB: 0xc4ddf2,
    accentA: 0xb6d3ec,
    accentB: 0xd6e9f8,
    defaultShape: 1,
  },
  // Coastal beach & sunlit desert dune tufts (harmonized warm tan-olive so blades read naturally on sand)
  sand: {
    rootA: 0x7c6a3c,
    rootB: 0x8c7946,
    midA: 0xa49252,
    midB: 0xb8a660,
    tipA: 0xcab872,
    tipB: 0xdcc984,
    accentA: 0x6e8a40,
    accentB: 0x90a850,
    defaultShape: 0,
  },
  // Volcanic basalt cushions + subtle warm ember flecks
  volcano: {
    rootA: 0x201c26,
    rootB: 0x2d2734,
    midA: 0x3c3544,
    midB: 0x4c4454,
    tipA: 0x62586b,
    tipB: 0x756a7d,
    accentA: 0xff6b24,
    accentB: 0xffa94d,
    defaultShape: 1,
  },
};

function hash2D(ix: number, iz: number): number {
  let h = Math.imul(ix | 0, 374761393) + Math.imul(iz | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function smoothNoise2D(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2D(ix, iz);
  const b = hash2D(ix + 1, iz);
  const c = hash2D(ix, iz + 1);
  const d = hash2D(ix + 1, iz + 1);
  return (a + (b - a) * ux) * (1 - uz) + (c + (d - c) * ux) * uz;
}

const TERRAIN_TURF_VERT_GLSL3 = /* glsl */ `
precision highp float;

in vec3 aRootPos;   // world-space root anchored on terrain heightfield
in vec3 aRootColor; // linear RGB at root (blends seamlessly into ground!)
in vec3 aTipColor;  // linear RGB at sunlit tip
in vec4 aSpec;      // x = width, y = height, z = leanX (-1..1), w = shapeAndSway (0..1 blade sway; >=2.0 = rounded pillow cushion)

uniform float uWindTime;
uniform float uWindStrength;
uniform vec3 uPlayerPos;
uniform vec2 uFadeRange; // x = fadeStart (21.0), y = fadeEnd (34.0)
uniform sampler2D uDestructMap;
uniform vec4 uDestructBounds; // x = originX, y = originZ, z = invSpan, w = active

out vec2 vUvLocal;     // x: -1..1 across blade width, y: 0..1 from root to tip
out vec3 vRootColor;
out vec3 vTipColor;
out float vShapeKind;  // 0 = tapered grass blade, 1 = rounded cushion splat

void main() {
  // Smooth distance LOD fade (Near = full height, Mid 21m..34m = eases smoothly to 0 into terrain mesh -> ZERO pop-in!)
  vec2 dPlayer = aRootPos.xz - uPlayerPos.xz;
  float dist = length(dPlayer);
  float lodScale = 1.0 - smoothstep(uFadeRange.x, uFadeRange.y, dist);

  vec3 rootCol = aRootColor;
  vec3 tipCol = aTipColor;
  float destructScale = 1.0;

  if (uDestructBounds.w > 0.5) {
    vec2 dUv = (aRootPos.xz - uDestructBounds.xy) * uDestructBounds.z;
    if (dUv.x > 0.005 && dUv.x < 0.995 && dUv.y > 0.005 && dUv.y < 0.995) {
      vec4 ds = texture(uDestructMap, dUv);
      float dScorch = ds.r;
      float dIce = ds.g;
      float dRelief = (ds.a - 0.5) * 5.0;
      if (dRelief < -0.22) {
        // Depressed fault rifts / trenches clear turf cleanly so blades never float over exposed rock!
        destructScale *= 1.0 - smoothstep(0.22, 0.55, -dRelief);
      } else if (dRelief > 0.34) {
        // Freshly piled rock mounds & glacier ridges push turf aside cleanly!
        destructScale *= 1.0 - smoothstep(0.34, 0.85, dRelief);
      }
      if (dScorch > 0.08) {
        float sc = smoothstep(0.08, 0.75, dScorch);
        destructScale *= (1.0 - sc * 0.62);
        rootCol = mix(rootCol, vec3(0.03, 0.028, 0.035), sc * 0.92);
        tipCol = mix(tipCol, mix(vec3(0.07, 0.06, 0.065), vec3(0.65, 0.18, 0.03), step(0.62, dScorch)), sc * 0.9);
      }
      if (dIce > 0.08) {
        float fr = smoothstep(0.08, 0.72, dIce);
        rootCol = mix(rootCol, vec3(0.22, 0.44, 0.66), fr * 0.72);
        tipCol = mix(tipCol, vec3(0.68, 0.88, 0.98), fr * 0.85);
      }
    }
  }

  float rawW = aSpec.w;
  float isCushion = step(1.5, rawW);
  float swayWeight = isCushion > 0.5 ? 0.0 : clamp(rawW, 0.0, 1.0);

  float w = aSpec.x * lodScale * destructScale;
  float h = aSpec.y * lodScale * destructScale;

  // Base quad is 1x1 centered at (0,0) -> remap to u in [-0.5, 0.5], v in [0, 1] anchored at root y = 0!
  float u = position.x;        // -0.5 .. +0.5
  float v = position.y + 0.5;  //  0.0 ..  1.0

  // Camera right vector in world space (row 0 of viewMatrix = camera X axis) for full-volume Y-upright billboards!
  vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  float camRightLen = length(camRight.xz);
  vec3 horizRight = camRightLen > 0.001 ? vec3(camRight.x / camRightLen, 0.0, camRight.z / camRightLen) : vec3(1.0, 0.0, 0.0);

  // Subtle natural blade lean + travelling Inkwell wind gust wave!
  float tipMask = v * v;
  float gustPhase = aRootPos.x * 0.26 + aRootPos.z * 0.21 - uWindTime * (1.8 + uWindStrength * 0.55);
  float gustWave = (sin(gustPhase) * 0.65 + cos(gustPhase * 1.63 + aRootPos.x * 0.4) * 0.35) * (0.14 + uWindStrength * 0.14);

  // Interactive footstep parting: blades right under Red gently lean outward!
  float footPush = (1.0 - smoothstep(0.18, 1.35, dist)) * (1.0 - isCushion) * 0.32;
  vec2 pushDir = dist > 0.001 ? (dPlayer / dist) : vec2(1.0, 0.0);

  vec3 worldPos = aRootPos;
  if (isCushion > 0.5) {
    // Low rounded 3D Gaussian cushion (moss pillow / Frozen-Angel snow mound / wildflower bud)
    worldPos.y += (v - 0.18) * h;
    worldPos += horizRight * (u * w);
  } else {
    // Upright tapered grass blade rooted cleanly 0.03m into terrain so it NEVER floats on slopes!
    worldPos.y += v * h - 0.03;
    float bendX = (aSpec.z * 0.26 * h + gustWave * swayWeight * h) * tipMask;
    worldPos += horizRight * (u * w + bendX);
    worldPos.xz += pushDir * (footPush * tipMask);
  }

  gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
  vUvLocal = vec2(u * 2.0, v);
  vRootColor = rootCol;
  vTipColor = tipCol;
  vShapeKind = isCushion;
}
`;

const TERRAIN_TURF_FRAG_GLSL3 = /* glsl */ `
precision highp float;

in vec2 vUvLocal;
in vec3 vRootColor;
in vec3 vTipColor;
in float vShapeKind;

uniform vec3 uLightGain;

out vec4 fragColor;

void main() {
  float x = vUvLocal.x; // -1..1
  float y = vUvLocal.y; //  0..1 (root -> tip)

  vec3 col;
  if (vShapeKind > 0.5) {
    // Rounded Gaussian pillow / snow-drift cushion / flower bud
    vec2 q = vec2(x, (y - 0.5) * 2.0);
    float r2 = dot(q, q);
    if (r2 > 1.0) discard;
    float g = exp(-1.7 * r2);
    if (g < 0.30) discard;
    // Soft dome highlight (top-left sunlight)
    float dome = clamp(0.55 + q.y * 0.38 - q.x * 0.16, 0.0, 1.0);
    col = mix(vRootColor, vTipColor, smoothstep(0.12, 0.88, dome));
    col *= mix(0.84, 1.14, dome);
  } else {
    // Inkwell-Rebirth tapered grass blade: fuller base -> slender sunlit pointed tip!
    float halfW = mix(0.95, 0.14, pow(clamp(y, 0.0, 1.0), 1.15));
    // Softly rounded root base so blades sit naturally in turf
    if (y < 0.10) halfW *= smoothstep(0.0, 0.10, y) * 0.45 + 0.55;
    if (abs(x) > halfW) discard;

    // Dark grounded root -> luminous sunlit tip gradient (exact Ink Studio sculpt.js m.blade look!)
    float grad = smoothstep(0.06, 0.92, y);
    col = mix(vRootColor, vTipColor, grad);
    // Crisp 1-sided sunlit sheen along left edge of blade
    float sideLit = mix(0.92, 1.10, clamp(0.5 - x * 0.5, 0.0, 1.0));
    col *= sideLit;
  }

  fragColor = vec4(max(col, vec3(0.0)) * uLightGain, 1.0);
}
`;

export interface PixelSplatTerrain3D {
  turfMesh: THREE.Mesh;
  update: (params: {
    timeSec: number;
    playerX: number;
    playerY: number;
    playerZ: number;
    config: PixelStylePrefs;
    solarPhase: 'day' | 'dusk' | 'night' | 'dawn';
    snowCover: number;
    windSway: number;
    groundLightScale: number;
    biome: BiomeId;
    isIndoor: boolean;
    getHeight: (wx: number, wz: number) => number;
    isExcluded: (wx: number, wz: number) => boolean;
    destructionMap?: THREE.DataTexture | null;
    destructionBounds?: THREE.Vector4 | null;
  }) => void;
  invalidateCache: () => void;
  getActiveCount: () => number;
  dispose: () => void;
}

export function createPixelSplatTerrain3D(scene: THREE.Scene): PixelSplatTerrain3D {
  const baseQuad = new THREE.PlaneGeometry(1, 1);
  const turfGeo = new THREE.InstancedBufferGeometry();
  turfGeo.index = baseQuad.index;
  turfGeo.attributes.position = baseQuad.attributes.position;

  const rootPosArr = new Float32Array(MAX_TERRAIN_TURF_SPLATS * 3);
  const rootColArr = new Float32Array(MAX_TERRAIN_TURF_SPLATS * 3);
  const tipColArr = new Float32Array(MAX_TERRAIN_TURF_SPLATS * 3);
  const specArr = new Float32Array(MAX_TERRAIN_TURF_SPLATS * 4);

  const rootPosAttr = new THREE.InstancedBufferAttribute(rootPosArr, 3);
  const rootColAttr = new THREE.InstancedBufferAttribute(rootColArr, 3);
  const tipColAttr = new THREE.InstancedBufferAttribute(tipColArr, 3);
  const specAttr = new THREE.InstancedBufferAttribute(specArr, 4);
  rootPosAttr.setUsage(THREE.DynamicDrawUsage);
  rootColAttr.setUsage(THREE.DynamicDrawUsage);
  tipColAttr.setUsage(THREE.DynamicDrawUsage);
  specAttr.setUsage(THREE.DynamicDrawUsage);

  turfGeo.setAttribute('aRootPos', rootPosAttr);
  turfGeo.setAttribute('aRootColor', rootColAttr);
  turfGeo.setAttribute('aTipColor', tipColAttr);
  turfGeo.setAttribute('aSpec', specAttr);
  turfGeo.instanceCount = 0;

  const fallbackDestructTex = new THREE.DataTexture(
    new Uint8Array([0, 0, 0, 128]),
    1,
    1,
    THREE.RGBAFormat,
    THREE.UnsignedByteType,
  );
  fallbackDestructTex.magFilter = THREE.LinearFilter;
  fallbackDestructTex.minFilter = THREE.LinearFilter;
  fallbackDestructTex.needsUpdate = true;

  const turfMat = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: TERRAIN_TURF_VERT_GLSL3,
    fragmentShader: TERRAIN_TURF_FRAG_GLSL3,
    depthTest: true,
    depthWrite: true,
    transparent: false,
    side: THREE.DoubleSide,
    uniforms: {
      uWindTime: { value: 0 },
      uWindStrength: { value: 1.0 },
      uPlayerPos: { value: new THREE.Vector3() },
      uFadeRange: { value: new THREE.Vector2(21.0, 34.0) },
      uLightGain: { value: new THREE.Vector3(1.0, 1.0, 1.0) },
      uDestructMap: { value: fallbackDestructTex },
      uDestructBounds: { value: new THREE.Vector4(0, 0, 1 / 96, 0) },
    },
  });

  const turfMesh = new THREE.Mesh(turfGeo, turfMat);
  turfMesh.visible = false;
  turfMesh.frustumCulled = false;
  turfMesh.castShadow = false;
  turfMesh.receiveShadow = false;
  turfMesh.name = 'pixelSplatNearGroundTurf';
  tagSceneCategory3D(turfMesh, 'terrain');
  scene.add(turfMesh);
  baseQuad.dispose();

  const tmpRootCol = new THREE.Color();
  const tmpTipCol = new THREE.Color();

  let lastBakeX = Number.NaN;
  let lastBakeZ = Number.NaN;
  let lastBudget = -1;
  let lastSnowBucket = -1;
  let lastBiome: BiomeId | '' = '';
  let lastRogueVer = -1;
  let activeCount = 0;

  const classifySurface = (
    wx: number,
    wz: number,
    y: number,
    biome: BiomeId,
    snowCover: number,
    rogueWorld: ReturnType<typeof getActiveRogueWorldMap3D>,
  ): SurfaceKind => {
    if (snowCover >= 0.42) return 'snow';
    if (rogueWorld) {
      const sample = sampleRogueGeography3D(rogueWorld, wx, wz, false);
      switch (sample.physicalBiome) {
        case 'polar_ice':
        case 'alpine_snow':
          return 'snow';
        case 'volcanic_caldera':
          return 'volcano';
        case 'beach':
        case 'desert':
        case 'cold_desert':
          return 'sand';
        case 'savanna':
        case 'tundra':
          return 'savanna';
        default:
          return y < WATER_LEVEL_3D + 0.68 ? 'sand' : 'grass';
      }
    }
    if (biome === 'sky_glacier') return 'snow';
    if (biome === 'cinnabar_isle' && y > 4.0) return 'volcano';
    if (biome === 'rocky_desert') return 'sand';
    if (y < WATER_LEVEL_3D + 0.66) return 'sand';
    return 'grass';
  };

  const writeTurfInstance = (
    idx: number,
    x: number,
    y: number,
    z: number,
    rootHex: number,
    tipHex: number,
    width: number,
    height: number,
    leanX: number,
    shapeAndSway: number,
    toneShift: number,
  ) => {
    const o3 = idx * 3;
    const o4 = idx * 4;
    rootPosArr[o3] = x;
    rootPosArr[o3 + 1] = y;
    rootPosArr[o3 + 2] = z;

    tmpRootCol.setHex(rootHex);
    tmpTipCol.setHex(tipHex);
    // Subtle coherent spatial tone shift so tufts blend organically into the terrain underneath!
    const gain = 0.90 + toneShift * 0.22;
    rootColArr[o3] = Math.min(1, tmpRootCol.r * gain);
    rootColArr[o3 + 1] = Math.min(1, tmpRootCol.g * gain);
    rootColArr[o3 + 2] = Math.min(1, tmpRootCol.b * gain);

    tipColArr[o3] = Math.min(1, tmpTipCol.r * gain);
    tipColArr[o3 + 1] = Math.min(1, tmpTipCol.g * gain);
    tipColArr[o3 + 2] = Math.min(1, tmpTipCol.b * gain);

    specArr[o4] = width;
    specArr[o4 + 1] = height;
    specArr[o4 + 2] = leanX;
    specArr[o4 + 3] = shapeAndSway;
  };

  const rebakeAround = (
    centerX: number,
    centerZ: number,
    budget: number,
    biome: BiomeId,
    snowCover: number,
    getHeight: (wx: number, wz: number) => number,
    isExcluded: (wx: number, wz: number) => boolean,
  ) => {
    const rogueWorld = isRogueWildernessMode3D() ? getActiveRogueWorldMap3D() : null;
    const nearRadius = budget >= 15000 ? 19.5 : budget >= 9000 ? 17.5 : 14.5;
    const midRadius = budget >= 15000 ? 34.0 : budget >= 9000 ? 30.0 : 25.0;
    const nearStep = budget >= 15000 ? 0.68 : budget >= 9000 ? 0.78 : 0.92;
    const midStep = nearStep * 1.9;

    turfMat.uniforms.uFadeRange.value.set(nearRadius + 2.0, midRadius);

    let count = 0;

    // Helper to stamp a coherent Inkwell-Rebirth ground patch at a world-locked cell
    const emitRing = (
      rMin: number,
      rMax: number,
      step: number,
      isNearRing: boolean,
    ) => {
      const gxMin = Math.floor((centerX - rMax) / step);
      const gxMax = Math.ceil((centerX + rMax) / step);
      const gzMin = Math.floor((centerZ - rMax) / step);
      const gzMax = Math.ceil((centerZ + rMax) / step);
      const rMinSq = rMin * rMin;
      const rMaxSq = rMax * rMax;

      for (let gz = gzMin; gz <= gzMax && count < budget; gz++) {
        for (let gx = gxMin; gx <= gxMax && count < budget; gx++) {
          const jx = (hash2D(gx * 3 + 11, gz * 5 - 7) - 0.5) * step * 0.84;
          const jz = (hash2D(gx * 7 - 19, gz * 3 + 23) - 0.5) * step * 0.84;
          const wx = (gx + 0.5) * step + jx;
          const wz = (gz + 0.5) * step + jz;

          const dx = wx - centerX;
          const dz = wz - centerZ;
          const dSq = dx * dx + dz * dz;
          if (dSq < rMinSq || dSq > rMaxSq) continue;

          // Inkwell `sculpt.js` wear clearing mask: creates natural painterly tufts with calm breathing room!
          const wear = smoothNoise2D(wx * 0.38 + 21.1, wz * 0.38 + 2.3);
          const cellRnd = hash2D(gx * 13 + 5, gz * 17 + 9);
          if (wear > 0.56 && cellRnd < (wear - 0.56) * 2.4) continue;
          if (!isNearRing && cellRnd > 0.58) continue;

          if (isExcluded(wx, wz)) continue;

          const y = getHeight(wx, wz);
          if (y <= WATER_LEVEL_3D + 0.24) continue;

          // Skip steep rocky cliff walls so grass/snow tufts only grow on natural meadows & gentle slopes
          const hX = getHeight(wx + 0.55, wz);
          const hZ = getHeight(wx, wz + 0.55);
          const slope = Math.hypot(hX - y, hZ - y);
          if (slope > 0.34) continue;

          const surface = classifySurface(wx, wz, y, biome, snowCover, rogueWorld);
          const pal = SURFACE_PALETTES[surface];

          // Exact Inkwell `sculpt.js` coherent spatial `tone` and `tall` patch fields!
          const tone = smoothNoise2D(wx * 0.19 + 11.3, wz * 0.19 + 4.1);
          const tall = smoothNoise2D(wx * 0.34 + 3.7, wz * 0.34 + 8.9);

          const useBright = tone > 0.52;
          const rootHex = useBright ? pal.rootB : pal.rootA;
          const midHex = useBright ? pal.midB : pal.midA;
          const tipHex = tone > 0.62 ? pal.tipB : tone > 0.36 ? pal.tipA : midHex;

          if (pal.defaultShape === 1 || (!isNearRing && cellRnd < 0.45)) {
            // In snow, keep cushions clustered into broad, flat, low-profile sculptural drifts (never tiny scattered dots!)
            if (surface === 'snow' && (wear > 0.44 || (!isNearRing && cellRnd > 0.35))) continue;
            const rad =
              surface === 'snow'
                ? (isNearRing ? 0.54 : 0.72) + tall * 0.36
                : (isNearRing ? 0.28 : 0.42) + tall * 0.24;
            const hgt = surface === 'snow' ? 0.11 + tall * 0.08 : 0.20 + tall * 0.18;
            const isAccent = surface === 'volcano' && cellRnd > 0.94;
            writeTurfInstance(
              count++,
              wx,
              y,
              wz,
              isAccent ? pal.accentA : rootHex,
              isAccent ? pal.accentB : tipHex,
              rad,
              hgt,
              0,
              2.0, // rounded cushion mode
              tone,
            );
            continue;
          }

          // Sparse desert / beach dune tufts are naturally more open than lush meadows
          if (surface === 'sand' && wear > 0.40) continue;

          // Ring 0 (Near): Lush 2-3 blade fanned Inkwell grass tuft (dark root -> bright sunlit tip!)
          // Ring 1 (Mid): Single slightly wider tuft for seamless zero-pop distance handoff
          const bladeCount = isNearRing ? (tall > 0.54 ? 3 : 2) : 1;
          const baseH = (0.24 + tall * 0.26) * (surface === 'sand' ? 0.85 : 1.0);
          const baseW = isNearRing ? 0.13 + (1 - tall) * 0.05 : 0.22 + tall * 0.06;

          for (let b = 0; b < bladeCount && count < budget; b++) {
            const r1 = hash2D(gx * 29 + b * 7, gz * 31 + b * 13);
            const r2 = hash2D(gx * 41 + b * 11, gz * 37 + b * 19);
            const fanT = bladeCount === 1 ? 0 : (b / (bladeCount - 1) - 0.5) * 2.0; // -1, 0, +1
            const offX = fanT * 0.11 + (r1 - 0.5) * 0.08;
            const offZ = (r2 - 0.5) * 0.11;
            const hScale = fanT === 0 ? 1.08 : 0.82 + r1 * 0.24;
            const lean = fanT * (0.48 + r2 * 0.35) + (r1 - 0.5) * 0.22;
            const bladeTip = r2 > 0.45 ? tipHex : midHex;

            writeTurfInstance(
              count++,
              wx + offX,
              y,
              wz + offZ,
              rootHex,
              bladeTip,
              baseW * (0.86 + r2 * 0.28),
              baseH * hScale,
              lean,
              0.78 + r1 * 0.22,
              tone,
            );
          }

          // Occasional Inkwell `Garden` sunlit golden wildflower / mossy cream bud right in sunny near-field clumps!
          if (isNearRing && surface === 'grass' && tone > 0.64 && cellRnd > 0.945 && count < budget) {
            writeTurfInstance(
              count++,
              wx,
              y + baseH * 0.72,
              wz,
              pal.accentA,
              pal.accentB,
              0.16,
              0.14,
              0,
              2.0,
              0.85,
            );
          }
        }
      }
    };

    // Emit Near Ultra-Detail Ring FIRST so high-detail tufts always win the budget around the player!
    emitRing(0, nearRadius, nearStep, true);
    // Emit Mid Transition Ring SECOND (smoothly fades out 21m -> 34m into the heightfield!)
    emitRing(nearRadius, midRadius, midStep, false);

    activeCount = count;
    turfGeo.instanceCount = count;
    rootPosAttr.needsUpdate = true;
    rootColAttr.needsUpdate = true;
    tipColAttr.needsUpdate = true;
    specAttr.needsUpdate = true;
  };

  return {
    turfMesh,
    getActiveCount: () => activeCount,
    update({
      timeSec,
      playerX,
      playerY,
      playerZ,
      config,
      solarPhase,
      snowCover,
      windSway,
      groundLightScale,
      biome,
      isIndoor,
      getHeight,
      isExcluded,
      destructionMap,
      destructionBounds,
    }) {
      const enabled =
        !isIndoor &&
        config.preset !== 'off' &&
        config.targets.terrain &&
        config.volumetricSplatWorld !== false;

      if (!enabled) {
        turfMesh.visible = false;
        return;
      }

      const budget = TURF_BUDGET_BY_DENSITY[config.splatVfxDensity] ?? 11500;
      if (budget <= 0) {
        turfMesh.visible = false;
        return;
      }

      turfMesh.visible = true;
      turfMat.uniforms.uWindTime.value = timeSec;
      turfMat.uniforms.uWindStrength.value = Math.max(0.35, Math.min(3.2, windSway));
      turfMat.uniforms.uPlayerPos.value.set(playerX, playerY, playerZ);
      turfMat.uniforms.uDestructMap.value = destructionMap ?? fallbackDestructTex;
      if (destructionBounds) {
        turfMat.uniforms.uDestructBounds.value.copy(destructionBounds);
      } else {
        turfMat.uniforms.uDestructBounds.value.w = 0;
      }

      // Sync solar & overcast lighting smoothly with terrainShader3D so blades match ground luminance 1:1!
      const gBright = Math.max(0.45, Math.min(1.12, 0.58 + 0.44 * groundLightScale));
      if (solarPhase === 'night') {
        turfMat.uniforms.uLightGain.value.set(0.50 * gBright, 0.58 * gBright, 0.80 * gBright);
      } else if (solarPhase === 'dusk' || solarPhase === 'dawn') {
        turfMat.uniforms.uLightGain.value.set(1.06 * gBright, 0.88 * gBright, 0.78 * gBright);
      } else {
        turfMat.uniforms.uLightGain.value.set(1.0 * gBright, 1.02 * gBright, 0.96 * gBright);
      }

      const snowBucket = Math.round(Math.max(0, Math.min(1, snowCover)) * 4);
      const rogueVer = isRogueWildernessMode3D() ? getRogueWildernessSeedVersion3D() : -1;
      const movedSq =
        Number.isNaN(lastBakeX)
          ? 1e9
          : (playerX - lastBakeX) * (playerX - lastBakeX) + (playerZ - lastBakeZ) * (playerZ - lastBakeZ);

      if (
        movedSq > 12.25 || // > 3.5m movement triggers world-locked chunk rebake (~once every 0.8s while sprinting!)
        budget !== lastBudget ||
        snowBucket !== lastSnowBucket ||
        biome !== lastBiome ||
        rogueVer !== lastRogueVer
      ) {
        lastBakeX = playerX;
        lastBakeZ = playerZ;
        lastBudget = budget;
        lastSnowBucket = snowBucket;
        lastBiome = biome;
        lastRogueVer = rogueVer;
        rebakeAround(playerX, playerZ, budget, biome, snowCover, getHeight, isExcluded);
      }
    },
    invalidateCache() {
      lastBakeX = Number.NaN;
      lastBakeZ = Number.NaN;
    },
    dispose() {
      scene.remove(turfMesh);
      turfGeo.dispose();
      turfMat.dispose();
      fallbackDestructTex.dispose();
    },
  };
}
