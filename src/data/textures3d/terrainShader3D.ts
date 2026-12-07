import * as THREE from 'three';
import {
  getActiveGeoTerrainOrigin,
  worldToGeo,
  worldYToRealMeters3D,
} from '../geoTerrain3D';
import { BIOME_PALETTES, type BiomeId, type BiomeTextureSet } from './biomePalettesAndWater';
import { nearestUrbanRegions, type UrbanRegion } from '../../world3d/urbanGround3D';
import {
  getActiveRogueWorldMap3D,
  getRogueClimateTexture3D,
  getRogueClimateUvBounds3D,
  sampleRogueGeography3D,
  syncRogueClimateWindow3D,
} from '../../world3d/rogueWorldGen3D';

let fallbackRogueClimateTex: THREE.DataTexture | null = null;
function getFallbackRogueClimateTex(): THREE.DataTexture {
  if (!fallbackRogueClimateTex) {
    const data = new Uint8Array([128, 128, 0, 128]);
    fallbackRogueClimateTex = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat);
    fallbackRogueClimateTex.needsUpdate = true;
  }
  return fallbackRogueClimateTex;
}

export const BIOME_ORDER_LIST: BiomeId[] = [
  'verdant_forest',
  'rocky_desert',
  'storm_coast',
  'sky_glacier',
  'cinnabar_isle',
];

let realEarthBiomeModeActive = true;
let liveSnowWeatherWeight = 0.0;

/** Keep the closest city footprints and their parks in the terrain shader. */
export function syncUrbanTerrainUniforms3D(material:THREE.ShaderMaterial,regions:readonly UrbanRegion[],x:number,z:number):void{
 const cities=nearestUrbanRegions([...regions],x,z),zones=material.uniforms.uUrbanZones.value as THREE.Vector4[],parks=material.uniforms.uUrbanParks.value as THREE.Vector4[];
 for(const v of zones)v.set(0,0,0,0);for(const v of parks)v.set(0,0,0,0);
 let parkIndex=0;
 for(let i=0;i<cities.length&&i<zones.length;i++){
  const c=cities[i];zones[i].set(c.x,c.z,c.innerRadius,c.outerRadius);
  for(const p of c.parks){if(parkIndex>=parks.length)break;parks[parkIndex++].set(p.x,p.z,p.halfW,p.halfD)}
 }
}

/** Keeps CPU flora/spawn biome queries and GPU terrain shader uniforms synced with Real-Earth vs Rogue mode & live weather surface effects */
export function syncTerrainGeoUniforms3D(
  terrainMat: THREE.ShaderMaterial | null | undefined,
  isRealEarthMode: boolean,
  snowWeatherFactor = 0,
  weatherSurface?: {
    wetness?: number;
    lightScale?: number;
    hailSpecks?: number;
    heatDry?: number;
    timeSec?: number;
  },
  focusX?: number,
  focusZ?: number,
): void {
  realEarthBiomeModeActive = isRealEarthMode;
  liveSnowWeatherWeight = Math.max(0, Math.min(1, snowWeatherFactor));
  if (!terrainMat?.uniforms) return;
  const origin = getActiveGeoTerrainOrigin();
  if (origin && terrainMat.uniforms.uGeoOrigin?.value instanceof THREE.Vector4) {
    const kmPerDegLng = Math.max(12, 111.32 * Math.cos((origin.originLat * Math.PI) / 180));
    const degLatPerUnit = 1 / (origin.unitsPerKm * 111.32);
    const degLngPerUnit = 1 / (origin.unitsPerKm * kmPerDegLng);
    terrainMat.uniforms.uGeoOrigin.value.set(
      origin.originLat,
      origin.originLng,
      degLatPerUnit,
      degLngPerUnit,
    );
  }
  if (terrainMat.uniforms.uRealEarthParams?.value instanceof THREE.Vector2) {
    terrainMat.uniforms.uRealEarthParams.value.set(
      isRealEarthMode && Boolean(origin) ? 1.0 : 0.0,
      liveSnowWeatherWeight,
    );
  }
  const rogueWorld = !origin ? getActiveRogueWorldMap3D() : null;
  if (terrainMat.uniforms.uRogueClimateActive) {
    terrainMat.uniforms.uRogueClimateActive.value = rogueWorld ? 1.0 : 0.0;
  }
  if (rogueWorld) {
    if (focusX !== undefined && focusZ !== undefined) {
      syncRogueClimateWindow3D(rogueWorld, focusX, focusZ);
    }
    if (terrainMat.uniforms.uRogueClimateTex) {
      terrainMat.uniforms.uRogueClimateTex.value = getRogueClimateTexture3D(rogueWorld);
    }
    if (terrainMat.uniforms.uRogueClimateBounds?.value instanceof THREE.Vector4) {
      const [bx, bz, invX, invZ] = getRogueClimateUvBounds3D(rogueWorld);
      terrainMat.uniforms.uRogueClimateBounds.value.set(bx, bz, invX, invZ);
    }
  }
  if (weatherSurface && terrainMat.uniforms.uWeatherGround?.value instanceof THREE.Vector4) {
    const cur = terrainMat.uniforms.uWeatherGround.value;
    cur.set(
      liveSnowWeatherWeight,
      weatherSurface.wetness ?? cur.y,
      weatherSurface.lightScale ?? cur.z,
      weatherSurface.hailSpecks ?? cur.w,
    );
  }
  if (weatherSurface?.heatDry !== undefined && terrainMat.uniforms.uHeatDry) {
    terrainMat.uniforms.uHeatDry.value = Math.max(0, Math.min(1, weatherSurface.heatDry));
  }
  if (weatherSurface?.timeSec !== undefined && terrainMat.uniforms.uTime) {
    terrainMat.uniforms.uTime.value = weatherSurface.timeSec;
  }
}

function buildInitialGeoOriginVec4(): THREE.Vector4 {
  const origin = getActiveGeoTerrainOrigin();
  if (!origin) return new THREE.Vector4(31.23, 121.47, 1 / (100 * 111.32), 1 / (100 * 95.18));
  const kmPerDegLng = Math.max(12, 111.32 * Math.cos((origin.originLat * Math.PI) / 180));
  return new THREE.Vector4(
    origin.originLat,
    origin.originLng,
    1 / (origin.unitsPerKm * 111.32),
    1 / (origin.unitsPerKm * kmPerDegLng),
  );
}

function biomeClimateTargets(biome: BiomeId): [number, number] {
  switch (biome) {
    case 'sky_glacier':
      return [0.12, 0.55];
    case 'rocky_desert':
      return [0.85, 0.16];
    case 'cinnabar_isle':
      return [0.92, 0.72];
    case 'storm_coast':
      return [0.48, 0.88];
    default:
      return [0.46, 0.48];
  }
}

function computeRealEarthSnowlineMeters(lat: number, nLng: number, bWarp: number): number {
  const absLat = Math.abs(lat);
  const inTibetanOrHengduan =
    lat >= 26.2 + bWarp * 0.3 &&
    lat <= 38.5 + bWarp * 0.35 &&
    nLng >= 77.0 + bWarp * 0.4 &&
    nLng <= 104.5 + bWarp * 0.5;
  if (inTibetanOrHengduan) return 4050;
  const inTianshanQilian =
    lat >= 36.0 && lat <= 50.0 && nLng >= 72.0 && nLng <= 103.0;
  if (inTianshanQilian) return 3450;
  const isJapanMaritime = lat > 32 && lat < 45 && nLng > 128 && nLng < 147;
  if (isJapanMaritime) return 2900;
  return Math.max(1450, 3750 - Math.max(0, absLat - 33) * 110);
}

export function getSeamlessBiomeAt3D(
  wx: number,
  wz: number,
  wy: number,
  baseBiome: BiomeId,
): BiomeId {
  // 1. REAL-EARTH GEOGRAPHIC BIOME CLASSIFICATION (Matches 2D Topographic Map 1:1 — zero random snow/lava on plains!)
  const origin = realEarthBiomeModeActive ? getActiveGeoTerrainOrigin() : null;
  if (origin) {
    const geo = worldToGeo(wx, wz, origin);
    if (geo) {
      const lat = geo.lat;
      const nLng = ((((geo.lng + 180) % 360) + 360) % 360) - 180;
      const absLat = Math.abs(lat);
      const realElevM = Math.max(0, worldYToRealMeters3D(wy));
      const bWarp =
        Math.sin(lat * 0.65 + nLng * 0.45) * 0.9 +
        Math.cos(nLng * 0.72 - lat * 0.5) * 0.6;

      // Active volcanic craters ONLY (Sakurajima, Mt. Aso, Kilauea, Etna — ~2.4km crater rim)
      const dVolc = Math.min(
        Math.hypot(lat - 31.585, (nLng - 130.657) * 0.85),
        Math.hypot(lat - 32.884, (nLng - 131.084) * 0.84),
        Math.hypot(lat - 19.406, (nLng + 155.283) * 0.94),
        Math.hypot(lat - 37.751, (nLng - 14.993) * 0.79),
      );
      if (dVolc < 0.022 && realElevM > 180) {
        return 'cinnabar_isle';
      }

      // True high-altitude snowlines, polar latitudes, or active snowfall weather
      const snowLineM = computeRealEarthSnowlineMeters(lat, nLng, bWarp);
      if (realElevM >= snowLineM || absLat >= 58 || liveSnowWeatherWeight >= 0.6) {
        return 'sky_glacier';
      }

      // Real-world arid desert & Gobi basins (Taklamakan, Junggar, Gobi, Qaidam, Sahara/Arabia, Central Asia, Outback, US SW)
      const inTaklamakan = lat >= 36.2 && lat <= 41.9 && nLng >= 75.5 && nLng <= 92.2 + bWarp * 0.5 && realElevM < 2200;
      const inJunggar = lat >= 43.8 && lat <= 46.8 && nLng >= 84.0 && nLng <= 91.5 + bWarp * 0.5 && realElevM < 1300;
      const inGobi = lat >= 37.6 + bWarp * 0.4 && lat <= 45.2 && nLng >= 92.2 + bWarp * 0.5 && nLng <= 109.5 + bWarp * 0.6 && realElevM < 2200;
      const inQaidam = lat >= 35.8 && lat <= 39.2 && nLng >= 90.2 && nLng <= 98.8 + bWarp * 0.4 && realElevM < 3350;
      const inSaharaArabia = lat >= 14.0 && lat <= 33.5 && nLng >= -17.0 && nLng <= 60.0 && realElevM < 2200;
      const inCentralAsia = lat >= 36.5 && lat <= 47.0 && nLng >= 52.0 && nLng <= 75.5 && realElevM < 1200;
      const inAusOutback = lat >= -31.5 && lat <= -19.0 && nLng >= 115.0 && nLng <= 142.0 && realElevM < 1200;
      const inUsSouthwest = lat >= 27.0 && lat <= 37.5 && nLng >= -117.5 && nLng <= -103.5 && realElevM < 1900;
      if (
        inTaklamakan ||
        inJunggar ||
        inGobi ||
        inQaidam ||
        inSaharaArabia ||
        inCentralAsia ||
        inAusOutback ||
        inUsSouthwest
      ) {
        return 'rocky_desert';
      }

      // Low-lying sandy beach margin right beside sea/water level
      if (wy > -0.38 && wy < 0.68) {
        return 'storm_coast';
      }

      return 'verdant_forest';
    }
  }

  // 2. PHYSICALLY SIMULATED RANDOM ADVENTURE WORLD (`vampire_rogue` Whittaker climate!)
  const rogueWorld = getActiveRogueWorldMap3D();
  if (rogueWorld) {
    return sampleRogueGeography3D(rogueWorld, wx, wz).gameBiome;
  }

  // 3. Legacy fallback if neither Real-Earth nor Rogue World is active
  const dist = Math.hypot(wx, wz);
  const spawnBlend = Math.max(0, Math.min(1, (dist - 140) / 150));
  const [baseT, baseM] = biomeClimateTargets(baseBiome);

  const rawT =
    0.5 +
    0.34 * Math.sin(wx * 0.0040 + wz * 0.0026 + 0.6) +
    0.22 * Math.cos(wx * 0.0021 - wz * 0.0044 + 1.4);
  const rawM =
    0.5 +
    0.34 * Math.cos(wx * 0.0036 - wz * 0.0030 + 2.1) +
    0.22 * Math.sin(wx * 0.0024 + wz * 0.0042 - 0.8);

  const temp = baseT * (1 - spawnBlend) + Math.max(0, Math.min(1, rawT)) * spawnBlend;
  const moist = baseM * (1 - spawnBlend) + Math.max(0, Math.min(1, rawM)) * spawnBlend;

  if (wy > 305.0 && temp < 0.68) return 'sky_glacier';
  if (temp < 0.25) return 'sky_glacier';
  if (temp > 0.77 && moist >= 0.48) return 'cinnabar_isle';
  if (temp > 0.71 && moist < 0.48) return 'rocky_desert';
  if (moist > 0.73 && wy < 2.2) return 'storm_coast';
  return 'verdant_forest';
}

let fallbackDestructTex: THREE.DataTexture | null = null;
function getFallbackDestructTex(): THREE.DataTexture {
  if (fallbackDestructTex) return fallbackDestructTex;
  const data = new Uint8Array([0, 0, 0, 128]);
  const tex = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  fallbackDestructTex = tex;
  return tex;
}

export interface TerrainSkillLight3D {
  x: number;
  y: number;
  z: number;
  radius: number;
  r: number;
  g: number;
  b: number;
  intensity: number;
}

export function syncTerrainSkillLights3D(
  mat: THREE.ShaderMaterial | null | undefined,
  lights: readonly TerrainSkillLight3D[] | null | undefined,
): void {
  if (!mat?.uniforms) return;
  const posArr = mat.uniforms.uSkillLightPos?.value as THREE.Vector4[] | undefined;
  const colArr = mat.uniforms.uSkillLightCol?.value as THREE.Vector4[] | undefined;
  if (!posArr || !colArr) return;
  const count = Math.min(posArr.length, colArr.length);
  const srcLen = lights ? Math.min(count, lights.length) : 0;
  if (mat.uniforms.uSkillLightCount) {
    mat.uniforms.uSkillLightCount.value = srcLen;
  }
  for (let i = 0; i < srcLen; i++) {
    const l = lights![i];
    posArr[i].set(l.x, l.y, l.z, Math.max(0.1, l.radius));
    colArr[i].set(l.r, l.g, l.b, Math.max(0, l.intensity));
  }
  for (let i = srcLen; i < count; i++) {
    posArr[i].set(0, -999, 0, 1.0);
    colArr[i].set(0, 0, 0, 0);
  }
}

export function syncTerrainDestructionUniforms3D(
  mat: THREE.ShaderMaterial | null | undefined,
  tex: THREE.DataTexture | null | undefined,
  bounds: THREE.Vector4 | null | undefined,
): void {
  if (!mat?.uniforms) return;
  if (mat.uniforms.uDestructMap) {
    mat.uniforms.uDestructMap.value = tex ?? getFallbackDestructTex();
  }
  if (mat.uniforms.uDestructBounds && bounds) {
    mat.uniforms.uDestructBounds.value.copy(bounds);
  }
}

export function syncTerrainTunnelUniforms3D(
  mat: THREE.ShaderMaterial | null | undefined,
  payload: {
    boxes: THREE.Vector4[];
    count: number;
    cutaway: THREE.Vector4;
  } | null | undefined,
): void {
  if (!mat?.uniforms) return;
  if (!payload) {
    if (mat.uniforms.uVoxelBoxCount) mat.uniforms.uVoxelBoxCount.value = 0;
    if (mat.uniforms.uTunnelCutaway) mat.uniforms.uTunnelCutaway.value.set(0, -999, 0, 0);
    return;
  }
  if (mat.uniforms.uVoxelBoxCount) {
    mat.uniforms.uVoxelBoxCount.value = payload.count;
  }
  if (mat.uniforms.uVoxelBoxes) {
    const arr = mat.uniforms.uVoxelBoxes.value as THREE.Vector4[];
    for (let i = 0; i < Math.min(arr.length, payload.boxes.length); i++) {
      arr[i].copy(payload.boxes[i]);
    }
  }
  if (mat.uniforms.uTunnelCutaway) {
    mat.uniforms.uTunnelCutaway.value.copy(payload.cutaway);
  }
}

/**
 * Creates a live-linked volumetric 3D voxel-chunk terrain material sharing ALL weather, biome,
 * texture, lighting & fog uniform references with the host heightfield `terrainMat` (zero color/lighting seam!).
 */
export function createVoxelChunkMaterialFromTerrain3D(
  baseTerrainMat: THREE.ShaderMaterial,
): THREE.ShaderMaterial {
  const sharedUniforms: Record<string, THREE.IUniform> = {};
  for (const key of Object.keys(baseTerrainMat.uniforms)) {
    sharedUniforms[key] = baseTerrainMat.uniforms[key];
  }
  sharedUniforms.uIsVoxelChunk = { value: 1.0 };
  return new THREE.ShaderMaterial({
    uniforms: sharedUniforms,
    defines: { VOXEL_TERRAIN_CHUNK: '' },
    vertexShader: baseTerrainMat.vertexShader,
    fragmentShader: baseTerrainMat.fragmentShader,
    side: THREE.DoubleSide,
  });
}

export function createSculptedTerrainMaterial(
  biome: BiomeId,
  texSet: BiomeTextureSet,
  sectorSize: number,
): THREE.ShaderMaterial {
  const pal = BIOME_PALETTES[biome];
  const [baseT, baseM] = biomeClimateTargets(biome);
  const hasGeo = Boolean(getActiveGeoTerrainOrigin()) && realEarthBiomeModeActive;
  const initRogueWorld = !hasGeo ? getActiveRogueWorldMap3D() : null;
  const initRogueBounds = initRogueWorld ? getRogueClimateUvBounds3D(initRogueWorld) : [0, 0, 1 / 8192, 1 / 8192];
  const initFogSrgb = new THREE.Color();
  new THREE.Color(pal.fogHex).getRGB(initFogSrgb, THREE.SRGBColorSpace);
  return new THREE.ShaderMaterial({
    uniforms: {
      uGroundTex: { value: texSet.ground },
      uCliffTex: { value: texSet.cliff },
      uRoadTex: { value: texSet.road },
      uFogColor: { value: new THREE.Color().setRGB(initFogSrgb.r, initFogSrgb.g, initFogSrgb.b) },
      uGrassLipColor: { value: new THREE.Color(pal.groundColors[2]) },
      uBaseClimate: { value: new THREE.Vector2(baseT, baseM) },
      uGeoOrigin: { value: buildInitialGeoOriginVec4() },
      uRealEarthParams: { value: new THREE.Vector2(hasGeo ? 1.0 : 0.0, liveSnowWeatherWeight) },
      uRogueClimateTex: { value: initRogueWorld ? getRogueClimateTexture3D(initRogueWorld) : getFallbackRogueClimateTex() },
      uRogueClimateBounds: { value: new THREE.Vector4(initRogueBounds[0], initRogueBounds[1], initRogueBounds[2], initRogueBounds[3]) },
      uRogueClimateActive: { value: initRogueWorld ? 1.0 : 0.0 },
      uWeatherGround: { value: new THREE.Vector4(liveSnowWeatherWeight, 0.0, 1.0, 0.0) },
      uHeatDry: { value: 0.0 },
      uTime: { value: 0.0 },
      uFogNear: { value: 56.0 },
      uFogFar: { value: 3800.0 },
      uSectorSize: { value: sectorSize },
      uSunDir: { value: new THREE.Vector3(0.54, 0.78, 0.44).normalize() },
      uUrbanZones: { value: Array.from({length:8},()=>new THREE.Vector4()) },
      uUrbanParks: { value: Array.from({length:16},()=>new THREE.Vector4()) },
      uDestructMap: { value: getFallbackDestructTex() },
      uDestructBounds: { value: new THREE.Vector4(0, 0, 1 / 96, 0) },
      uVoxelBoxes: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, 0, 0)) },
      uVoxelBoxCount: { value: 0.0 },
      uIsVoxelChunk: { value: 0.0 },
      uTunnelCutaway: { value: new THREE.Vector4(0, -999, 0, 0) },
      uSkillLightCount: { value: 0.0 },
      uSkillLightPos: { value: Array.from({ length: 4 }, () => new THREE.Vector4(0, -999, 0, 1.0)) },
      uSkillLightCol: { value: Array.from({ length: 4 }, () => new THREE.Vector4(0, 0, 0, 0)) },
    },
    vertexShader: /* glsl */ `
      #ifdef VOXEL_TERRAIN_CHUNK
        attribute float aVoxelCarved;
        varying float vVoxelCarved;
      #endif
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying float vFogDepth;
      void main() {
        #ifdef VOXEL_TERRAIN_CHUNK
          vVoxelCarved = aVoxelCarved;
        #endif
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vec4 mv = viewMatrix * wp;
        vFogDepth = -mv.z;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      #ifdef VOXEL_TERRAIN_CHUNK
        varying float vVoxelCarved;
      #endif
      uniform sampler2D uGroundTex;
      uniform sampler2D uCliffTex;
      uniform sampler2D uRoadTex;
      uniform vec3 uFogColor;
      uniform vec3 uGrassLipColor;
      uniform vec2 uBaseClimate;
      uniform vec4 uGeoOrigin;
      uniform vec2 uRealEarthParams;
      uniform sampler2D uRogueClimateTex;
      uniform vec4 uRogueClimateBounds;
      uniform float uRogueClimateActive;
      uniform vec4 uWeatherGround;
      uniform float uHeatDry;
      uniform float uTime;
      uniform float uFogNear;
      uniform float uFogFar;
      uniform float uSectorSize;
      uniform vec3 uSunDir;
      uniform vec4 uUrbanZones[8];
      uniform vec4 uUrbanParks[16];
      uniform sampler2D uDestructMap;
      uniform vec4 uDestructBounds;
      uniform vec4 uVoxelBoxes[6];
      uniform float uVoxelBoxCount;
      uniform float uIsVoxelChunk;
      uniform vec4 uTunnelCutaway;
      uniform float uSkillLightCount;
      uniform vec4 uSkillLightPos[4];
      uniform vec4 uSkillLightCol[4];

      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying float vFogDepth;

      vec2 groundHash22(vec2 p) {
        p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
        return fract(sin(p) * 43758.5453123);
      }

      float groundHash12(vec2 p) {
        vec3 p3 = fract(vec3(p.xyx) * 0.1031);
        p3 += dot(p3, p3.yzx + 33.33);
        return fract((p3.x + p3.y) * p3.z);
      }

      float groundNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(groundHash12(i), groundHash12(i + vec2(1.0, 0.0)), u.x),
          mix(groundHash12(i + vec2(0.0, 1.0)), groundHash12(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      // 4-octave rotated organic FBM (ZERO periodic sin/cos blobs or grid stripes!)
      float groundFbm(vec2 p) {
        const mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
        float v = 0.0;
        float amp = 0.52;
        for (int i = 0; i < 4; i++) {
          v += amp * groundNoise(p);
          p = rot * p * 2.07 + vec2(17.3, -11.9);
          amp *= 0.48;
        }
        return clamp(v, 0.0, 1.0);
      }

      float geoBoxMask(float lat, float lng, float lat0, float lat1, float lng0, float lng1, float feather) {
        float wLat = smoothstep(lat0 - feather, lat0 + feather, lat) * (1.0 - smoothstep(lat1 - feather, lat1 + feather, lat));
        float wLng = smoothstep(lng0 - feather, lng0 + feather, lng) * (1.0 - smoothstep(lng1 - feather, lng1 + feather, lng));
        return wLat * wLng;
      }

      float tunnelBayer4(vec2 pos) {
        vec2 p = mod(floor(pos), 4.0);
        vec2 pLo = mod(p, 2.0);
        vec2 pHi = floor(p * 0.5);
        float xl = abs(pLo.x - pLo.y);
        float xh = abs(pHi.x - pHi.y);
        return (xl * 8.0 + pLo.y * 4.0 + xh * 2.0 + pHi.y) * 0.0625;
      }

      void main() {
        // === SEAMLESS HANDOFF TO REAL 3D VOLUMETRIC VOXEL TERRAIN CHUNKS ===
        // When a local mountain/cliff patch is promoted to a real 3D Surface-Nets density chunk,
        // the heightfield discards inside the inset box while the 3D volumetric chunk seamlessly takes over!
        if (uIsVoxelChunk < 0.5 && uVoxelBoxCount > 0.5) {
          for (int vi = 0; vi < 6; vi++) {
            if (float(vi) >= uVoxelBoxCount) break;
            vec4 b = uVoxelBoxes[vi]; // (minX, minZ, maxX, maxZ)
            if (vWorldPos.x > b.x && vWorldPos.x < b.z && vWorldPos.z > b.y && vWorldPos.z < b.w) {
              discard;
            }
          }
        }
        // True camera-angle perspective-cone sightline cutaway:
        // Activated ONLY when 3D rock actually occludes cameraPosition -> actorChest from the current camera angle!
        // Uses perspective-scaled cone radius (projected to actor's depth plane) so the peephole ALWAYS frames
        // the actor cleanly from any camera orbit/pitch angle — NEVER stuck overhead, NEVER bloating on near cliffs,
        // NEVER discarding rock behind the actor or below the walkable tunnel floor!
        if (uTunnelCutaway.w > 0.02) {
          vec3 actorChest = uTunnelCutaway.xyz;
          vec3 camToActor = actorChest - cameraPosition;
          float camDist = length(camToActor);
          vec3 rayDir = camToActor / max(camDist, 0.001);
          vec3 camToFrag = vWorldPos - cameraPosition;
          float proj = dot(camToFrag, rayDir);
          // Strictly between camera and actor (NEVER behind actor; NEVER below walkable floor at actorChest.y - 0.75)
          if (proj > 0.35 && proj < camDist - 0.45 && vWorldPos.y > actorChest.y - 0.75) {
            vec3 closest = cameraPosition + rayDir * proj;
            float radial = length(vWorldPos - closest);
            float coneScale = clamp(proj / max(camDist, 0.001), 0.14, 1.0);
            float projectedR = radial / coneScale;
            float cutMask = (1.0 - smoothstep(2.05, 3.65, projectedR)) * clamp(uTunnelCutaway.w, 0.0, 1.0);
            if (cutMask > 0.04 && tunnelBayer4(gl_FragCoord.xy * 0.5) < cutMask * 1.02) {
              discard;
            }
          }
        }
        float voxelCarved = 0.0;
        float chasmAbyss = 0.0;
        #ifdef VOXEL_TERRAIN_CHUNK
          voxelCarved = clamp(vVoxelCarved, 0.0, 1.0);
          chasmAbyss = clamp(vVoxelCarved - 1.0, 0.0, 1.0);
        #endif

        vec3 n = normalize(vWorldNormal);
        #ifdef VOXEL_TERRAIN_CHUNK
          if (!gl_FrontFacing) {
            n = -n;
          }
        #endif

        // Non-repeating stochastic per-tile pixel UV rotation (0/90/180/270 deg) + organic flower clumping mask
        // so grass blades & wildflowers NEVER show periodic grid repetition!
        vec2 scaledPos = vWorldPos.xz * 0.21;
        vec2 cellId = floor(scaledPos);
        vec2 localUv = fract(scaledPos) - 0.5;
        vec2 rnd = groundHash22(cellId);
        float rotIdx = floor(rnd.x * 4.0);
        if (rotIdx < 0.5) localUv = vec2(localUv.x, localUv.y);
        else if (rotIdx < 1.5) localUv = vec2(-localUv.y, localUv.x);
        else if (rotIdx < 2.5) localUv = vec2(-localUv.x, -localUv.y);
        else localUv = vec2(localUv.y, -localUv.x);
        // Snap offset to 1/64th texel grid so pixels remain 100% razor-sharp!
        vec2 pxShift = floor(rnd * 16.0) / 16.0;
        vec2 groundUv = fract(localUv + 0.5 + pxShift);
        vec3 baseTexCol = texture2D(uGroundTex, groundUv).rgb;
        // Organic meadow flower-cluster mask: suppress white flower dots outside natural blooming patches!
        float flowerMask = smoothstep(
          0.42,
          0.68,
          0.5 + 0.32 * sin(vWorldPos.x * 0.065 + vWorldPos.z * 0.048) + 0.25 * cos(vWorldPos.x * 0.041 - vWorldPos.z * 0.073)
        );
        float rawLum = dot(baseTexCol, vec3(0.3, 0.59, 0.11));
        if (rawLum > 0.68 && rnd.y > flowerMask * 0.65) {
          rawLum = 0.54;
        }
        // Smoothly fade high-frequency pixel-tile contrast beyond 54u -> 150u so mid/far ground never looks like a tiled floor texture!
        float detailFade = 1.0 - smoothstep(54.0, 150.0, vFogDepth);
        float texLuma = mix(1.0, clamp(rawLum / 0.56, 0.76, 1.22), detailFade);
        float meadowPatch = mix(0.5, sin(vWorldPos.x * 0.055 + 1.3) * cos(vWorldPos.z * 0.062 - 0.7) * 0.5 + 0.5, detailFade);

        float distSpawn = length(vWorldPos.xz);
        float realElevM = vWorldPos.y <= 30.1
          ? max(0.0, vWorldPos.y / 0.215)
          : 140.0 + (vWorldPos.y - 30.1) / 0.13;

        float wSnow = 0.0;
        float wVolcano = 0.0;
        float wDesert = 0.0;
        float wCoast = 0.0;
        float wForest = 1.0;
        float wSteppe = 0.0;
        float graniteMountainMask = 0.0;

        if (uRealEarthParams.x > 0.5) {
          // === TRUE REAL-EARTH GEOGRAPHIC CLIMATE, ALTITUDE & LATITUDE ENGINE ===
          float lat = uGeoOrigin.x - vWorldPos.z * uGeoOrigin.z;
          float rawLng = uGeoOrigin.y + vWorldPos.x * uGeoOrigin.w;
          float nLng = mod(mod(rawLng + 180.0, 360.0) + 360.0, 360.0) - 180.0;
          float absLat = abs(lat);
          float bWarp = sin(lat * 0.65 + nLng * 0.45) * 0.9 + cos(nLng * 0.72 - lat * 0.5) * 0.6;

          // 1. Real Snowlines (Tibet/Hengduan ~4050m, Tianshan ~3450m, Mt. Fuji/Japan ~2850m, Polar > 56 deg) + Live Snowfall Weather!
          float inTibetHengduan = geoBoxMask(lat, nLng, 26.2 + bWarp * 0.3, 38.5 + bWarp * 0.35, 77.0 + bWarp * 0.4, 104.5 + bWarp * 0.5, 0.8);
          float inTianshan = geoBoxMask(lat, nLng, 36.0, 50.0, 72.0, 103.0, 0.8);
          float inJapan = geoBoxMask(lat, nLng, 32.0, 45.0, 128.0, 147.0, 0.6);
          float baseSnowLineM = max(1450.0, 3750.0 - max(0.0, absLat - 33.0) * 110.0);
          float snowLineM = mix(baseSnowLineM, 2850.0, inJapan);
          snowLineM = mix(snowLineM, 3450.0, inTianshan);
          snowLineM = mix(snowLineM, 4050.0, inTibetHengduan);

          float altSnow = smoothstep(snowLineM - 160.0, snowLineM + 320.0, realElevM);
          float polarSnow = smoothstep(56.0, 64.0, absLat);
          wSnow = clamp(max(altSnow, polarSnow), 0.0, 1.0);

          // 2. Real Active Volcanic Craters ONLY (Sakurajima, Mt. Aso, Kilauea, Etna — zero lava in cities/plains!)
          float dVolc = min(
            min(length(vec2(lat - 31.585, (nLng - 130.657) * 0.85)), length(vec2(lat - 32.884, (nLng - 131.084) * 0.84))),
            min(length(vec2(lat - 19.406, (nLng + 155.283) * 0.94)), length(vec2(lat - 37.751, (nLng - 14.993) * 0.79)))
          );
          wVolcano = (1.0 - smoothstep(0.012, 0.024, dVolc)) * smoothstep(180.0, 420.0, realElevM) * (1.0 - wSnow);

          // 3. Real World Deserts & Gobi Basins (Taklamakan, Junggar, Gobi, Qaidam, Sahara/Arabia, Central Asia, Outback, US SW)
          float dTaklamakan = geoBoxMask(lat, nLng, 36.2, 41.9, 75.5, 92.2 + bWarp * 0.5, 1.1) * (1.0 - smoothstep(1950.0, 2350.0, realElevM));
          float dJunggar = geoBoxMask(lat, nLng, 43.8, 46.8, 84.0, 91.5 + bWarp * 0.5, 1.0) * (1.0 - smoothstep(1150.0, 1450.0, realElevM));
          float dGobi = geoBoxMask(lat, nLng, 37.6 + bWarp * 0.4, 45.2, 92.2 + bWarp * 0.5, 109.5 + bWarp * 0.6, 1.3) * (1.0 - smoothstep(1950.0, 2350.0, realElevM));
          float dQaidam = geoBoxMask(lat, nLng, 35.8, 39.2, 90.2, 98.8 + bWarp * 0.4, 0.9) * (1.0 - smoothstep(3150.0, 3500.0, realElevM));
          float dSahara = geoBoxMask(lat, nLng, 14.0, 33.5, -17.0, 60.0, 1.5) * (1.0 - smoothstep(2000.0, 2400.0, realElevM));
          float dCentralAsia = geoBoxMask(lat, nLng, 36.5, 47.0, 52.0, 75.5, 1.3) * (1.0 - smoothstep(1050.0, 1350.0, realElevM));
          float dOutback = geoBoxMask(lat, nLng, -31.5, -19.0, 115.0, 142.0, 1.4) * (1.0 - smoothstep(1050.0, 1350.0, realElevM));
          float dUsSw = geoBoxMask(lat, nLng, 27.0, 37.5, -117.5, -103.5, 1.2) * (1.0 - smoothstep(1700.0, 2050.0, realElevM));
          wDesert = clamp(max(max(max(dTaklamakan, dJunggar), max(dGobi, dQaidam)), max(max(dSahara, dCentralAsia), max(dOutback, dUsSw))), 0.0, 1.0) * (1.0 - wSnow) * (1.0 - wVolcano);

          // Semi-arid Loess Plateau & Inner Mongolia Steppe transition belt
          wSteppe = geoBoxMask(lat, nLng, 34.5 + bWarp * 0.3, 45.5, 103.0, 115.0 + bWarp * 0.4, 1.8) * (1.0 - wDesert) * (1.0 - wSnow);

          // 4. Natural Shoreline Sand Margin right along sea/lake/river water edge (< ~4m real elevation)
          wCoast = (1.0 - smoothstep(0.22, 0.92, vWorldPos.y)) * (1.0 - wSnow) * (1.0 - wVolcano) * (1.0 - wDesert) * 0.78;

          wForest = max(0.02, 1.0 - clamp(wSnow + wVolcano + wDesert + wCoast, 0.0, 1.0));
          float wSum = wForest + wDesert + wSnow + wVolcano + wCoast;
          wForest /= wSum; wDesert /= wSum; wSnow /= wSum; wVolcano /= wSum; wCoast /= wSum;
          graniteMountainMask = smoothstep(550.0, 1750.0, realElevM) * (1.0 - wSnow) * (1.0 - wDesert);
        } else if (uRogueClimateActive > 0.5) {
          // === PHYSICALLY SIMULATED RANDOM WORLD (Whittaker Climate + Rain-Shadow + Alpine Lapse Rate + Tectonic Volcanoes!) ===
          vec2 ruv = (vWorldPos.xz - uRogueClimateBounds.xy) * uRogueClimateBounds.zw;
          vec4 clim = texture2D(uRogueClimateTex, clamp(ruv, 0.002, 0.998));
          float temp = clim.r;
          float moist = clim.g;
          float volc = clim.b;
          float cont = clim.a * 2.0 - 1.0;

          // Sharpen alpine snowlines & mountain rock belts using exact 3D vertex elevation
          float polarSnow = 1.0 - smoothstep(0.14, 0.25, temp);
          float alpineSnow = smoothstep(38.0, 58.0, vWorldPos.y) * (1.0 - smoothstep(0.32, 0.58, temp));
          wSnow = clamp(max(polarSnow, alpineSnow), 0.0, 1.0);

          // Tectonic subduction volcanic calderas ONLY (never random noise!)
          wVolcano = smoothstep(0.46, 0.72, volc) * smoothstep(0.8, 3.2, vWorldPos.y) * (1.0 - wSnow * 0.7);

          // Subtropical & leeward rain-shadow deserts + cold Gobi/steppe transitions
          wDesert = smoothstep(0.38, 0.54, temp) * (1.0 - smoothstep(0.20, 0.34, moist)) * (1.0 - wSnow) * (1.0 - wVolcano);
          float coldGobi = smoothstep(0.24, 0.42, temp) * (1.0 - smoothstep(0.18, 0.30, moist));
          float savannaSteppe = smoothstep(0.32, 0.55, temp) * (1.0 - smoothstep(0.30, 0.52, moist));
          wSteppe = clamp(max(coldGobi, savannaSteppe), 0.0, 1.0) * (1.0 - wDesert) * (1.0 - wSnow) * (1.0 - wVolcano);

          // Authentic sandy ocean beaches & low coastal strips
          wCoast = (1.0 - smoothstep(0.22, 1.85, vWorldPos.y)) * (1.0 - smoothstep(0.06, 0.25, cont)) * (1.0 - wSnow) * (1.0 - wVolcano) * 0.92;

          wForest = max(0.02, 1.0 - clamp(wSnow + wVolcano + wDesert + wCoast, 0.0, 1.0));
          float wSum = wForest + wDesert + wSnow + wVolcano + wCoast;
          wForest /= wSum; wDesert /= wSum; wSnow /= wSum; wVolcano /= wSum; wCoast /= wSum;
          graniteMountainMask = smoothstep(18.0, 44.0, vWorldPos.y) * (1.0 - wSnow) * (1.0 - wDesert);
        } else {
          // Legacy Fantasy Secret Realm Fallback
          float spawnBlend = smoothstep(140.0, 290.0, distSpawn);
          float rawT = clamp(
            0.5 +
            0.34 * sin(vWorldPos.x * 0.0040 + vWorldPos.z * 0.0026 + 0.6) +
            0.22 * cos(vWorldPos.x * 0.0021 - vWorldPos.z * 0.0044 + 1.4),
            0.0, 1.0
          );
          float rawM = clamp(
            0.5 +
            0.34 * cos(vWorldPos.x * 0.0036 - vWorldPos.z * 0.0030 + 2.1) +
            0.22 * sin(vWorldPos.x * 0.0024 + vWorldPos.z * 0.0042 - 0.8),
            0.0, 1.0
          );
          float temp = mix(uBaseClimate.x, rawT, spawnBlend);
          float moist = mix(uBaseClimate.y, rawM, spawnBlend);

          wSnow = clamp(
            (1.0 - smoothstep(0.18, 0.34, temp)) +
            smoothstep(305.0, 415.0, vWorldPos.y) * (1.0 - smoothstep(0.62, 0.76, temp)),
            0.0, 1.0
          );
          wVolcano = smoothstep(0.72, 0.86, temp) * smoothstep(0.44, 0.58, moist);
          wDesert = smoothstep(0.66, 0.80, temp) * (1.0 - smoothstep(0.42, 0.56, moist));
          wCoast = smoothstep(0.66, 0.82, moist) * (1.0 - smoothstep(1.0, 2.8, vWorldPos.y)) * (1.0 - wSnow) * (1.0 - wVolcano);
          wForest = max(0.08, 1.0 - clamp(wSnow + wVolcano + wDesert + wCoast, 0.0, 1.0));
          float wSum = wForest + wDesert + wSnow + wVolcano + wCoast;
          wForest /= wSum; wDesert /= wSum; wSnow /= wSum; wVolcano /= wSum; wCoast /= wSum;
        }

        // Calm Painterly Inkwell-Rebirth Meadow Turf:
        // Broad, restful mossy green masses shaped by real 3D slope lighting & gentle organic FBM — ZERO noisy pixel static or camo blobs!
        vec2 warp = vec2(
          groundNoise(vWorldPos.xz * 0.06 + vec2(4.2, -7.1)),
          groundNoise(vWorldPos.xz * 0.06 + vec2(-9.5, 3.8))
        ) - 0.5;
        vec2 turfP = vWorldPos.xz + warp * 3.2;
        float meadowMacro = groundFbm(turfP * 0.048);           // Calm 20-35m meadow sunlight variation
        float softBrush   = groundNoise(turfP * 0.42 + 11.3);   // Subtle painterly 2-3m moss brush softness
        float turfNdl = clamp(dot(n, uSunDir), 0.0, 1.0);

        // Tight, harmonious botanical meadow green family (NO teal puddles — deeper forest green sits naturally on real shaded slopes!)
        float sunZone = clamp(0.36 + (meadowMacro - 0.5) * 0.34 + (softBrush - 0.5) * 0.10 + (turfNdl - 0.64) * 0.62, 0.0, 1.0);
        vec3 mossShade   = vec3(0.21, 0.44, 0.28); // rich deep forest moss green (cohesive green family, zero cyan tint!)
        vec3 mossBody    = vec3(0.29, 0.56, 0.31); // calm velvety emerald meadow base
        vec3 mossSun     = vec3(0.42, 0.67, 0.32); // warm sunlit meadow green
        vec3 mossWarm    = vec3(0.56, 0.74, 0.35); // gentle sunlit olive crest

        vec3 lowlandMeadow = mix(mossShade, mossBody, smoothstep(0.10, 0.45, sunZone));
        lowlandMeadow = mix(lowlandMeadow, mossSun, smoothstep(0.45, 0.80, sunZone));
        lowlandMeadow = mix(lowlandMeadow, mossWarm, smoothstep(0.76, 0.98, sunZone) * 0.65);
        // Keep subtle organic ground grain (~4% max contrast) so stepped pixel bands stay velvety & calm!
        lowlandMeadow *= mix(0.97, 1.03, texLuma);

        vec3 montanePine   = mix(vec3(0.16, 0.34, 0.30), vec3(0.27, 0.50, 0.33), smoothstep(0.20, 0.80, sunZone)) * mix(0.96, 1.04, texLuma);
        vec3 alpineTundra  = mix(vec3(0.34, 0.43, 0.37), vec3(0.52, 0.57, 0.41), smoothstep(0.25, 0.75, sunZone)) * mix(0.96, 1.04, texLuma);
        vec3 steppeGrass   = mix(vec3(0.48, 0.54, 0.32), vec3(0.68, 0.67, 0.38), smoothstep(0.22, 0.80, sunZone)) * mix(0.96, 1.04, texLuma);
        float montaneBlend = uRogueClimateActive > 0.5
          ? max(smoothstep(14.0, 32.0, vWorldPos.y), 1.0 - smoothstep(0.30, 0.48, texture2D(uRogueClimateTex, clamp((vWorldPos.xz - uRogueClimateBounds.xy) * uRogueClimateBounds.zw, 0.002, 0.998)).r))
          : smoothstep(160.0, 950.0, realElevM);
        float alpineBlend  = uRogueClimateActive > 0.5
          ? smoothstep(30.0, 48.0, vWorldPos.y)
          : smoothstep(1650.0, 2650.0, realElevM);
        vec3 naturalGreen  = mix(lowlandMeadow, montanePine, montaneBlend);
        naturalGreen       = mix(naturalGreen, alpineTundra, alpineBlend);
        vec3 forestGround  = mix(naturalGreen, steppeGrass, wSteppe * 0.78);

        vec3 desertGround = vec3(0.86, 0.73, 0.46) * mix(0.95, 1.05, texLuma) * mix(0.94, 1.06, meadowMacro);
        // Calm Inkwell-Rebirth Frozen-Angel Snowdrifts: smooth sweeping wind-sculpted bands, ZERO clutter or blinding whiteout!
        vec2 snowWindCoord = vec2(
          vWorldPos.x * 0.042 + vWorldPos.z * 0.064,
          -vWorldPos.x * 0.024 + vWorldPos.z * 0.018
        ) + warp * 1.1;
        float snowDriftFbm = groundFbm(snowWindCoord * 1.05);
        float snowRelief = clamp(0.18 + snowDriftFbm * 0.58 + (turfNdl - 0.65) * 0.46, 0.0, 1.0);
        vec3 snowTroughCol = vec3(0.42, 0.58, 0.77);
        vec3 snowMidCol    = vec3(0.64, 0.78, 0.90);
        vec3 snowCrestCol  = vec3(0.84, 0.91, 0.97);
        vec3 snowGround = mix(snowTroughCol, snowMidCol, smoothstep(0.22, 0.56, snowRelief));
        snowGround = mix(snowGround, snowCrestCol, smoothstep(0.58, 0.88, snowRelief));
        vec3 coastGround  = vec3(0.84, 0.78, 0.56) * mix(0.96, 1.04, texLuma);
        // Glowing molten magma veins ONLY inside real active volcanic craters (or tectonic rogue volcanoes)!
        float lavaNoise = sin(vWorldPos.x * 0.45 + sin(vWorldPos.z * 0.38) * 1.4) * cos(vWorldPos.z * 0.42);
        float lavaCrack = smoothstep(0.76, 0.94, abs(lavaNoise));
        vec3 volcanoGround = mix(vec3(0.20, 0.17, 0.21) * texLuma, vec3(1.0, 0.36, 0.08), lavaCrack * 0.92);

        vec3 grassCol =
          forestGround * wForest +
          desertGround * wDesert +
          snowGround * wSnow +
          volcanoGround * wVolcano +
          coastGround * wCoast;

        if (uRealEarthParams.x < 0.5 && uRogueClimateActive < 0.5) {
          grassCol = mix(baseTexCol * mix(0.92, 1.12, meadowPatch), grassCol, smoothstep(90.0, 180.0, distSpawn));
        }

        vec3 roadCol = texture2D(uRoadTex, vWorldPos.xz * 0.26).rgb;

        // Crisp triplanar stratified cliff walls tinted per local biome!
        vec2 cliffUvX = vec2(vWorldPos.z * 0.28, vWorldPos.y * 0.58);
        vec2 cliffUvZ = vec2(vWorldPos.x * 0.28, vWorldPos.y * 0.58);
        float blendX = abs(n.x) / (abs(n.x) + abs(n.z) + 0.0001);
        vec3 rawCliff = mix(
          texture2D(uCliffTex, cliffUvZ).rgb,
          texture2D(uCliffTex, cliffUvX).rgb,
          blendX
        );
        float cliffLuma = clamp(dot(rawCliff, vec3(0.3, 0.59, 0.11)) / 0.46, 0.65, 1.25);
        vec3 forestCliffCol = mix(vec3(0.68, 0.50, 0.34), vec3(0.58, 0.60, 0.63), graniteMountainMask * 0.85) * cliffLuma;
        vec3 biomeCliff =
          forestCliffCol * wForest +
          vec3(0.78, 0.48, 0.28) * cliffLuma * wDesert +
          vec3(0.62, 0.74, 0.88) * cliffLuma * wSnow +
          mix(vec3(0.22, 0.18, 0.23) * cliffLuma, vec3(1.0, 0.34, 0.06), lavaCrack * 0.75) * wVolcano +
          vec3(0.74, 0.66, 0.48) * cliffLuma * wCoast;
        vec3 cliffCol = (uRealEarthParams.x > 0.5 || uRogueClimateActive > 0.5) ? biomeCliff : mix(rawCliff, biomeCliff, smoothstep(18.0, 44.0, distSpawn));

        // Emphasize horizontal terrace strata bands (2.1m per stacked cliff tier)
        float strataBand = fract((vWorldPos.y - 1.8) / 2.1);
        float strataShadow = mix(0.84, 1.10, smoothstep(0.08, 0.78, strataBand));
        cliffCol *= strataShadow;

        // Subtle organic sandy footpath following low meadows (disabled in untamed Rogue wilderness)
        float trailX = sin(vWorldPos.z * 0.042) * 8.5;
        float trailZ = cos(vWorldPos.x * 0.042) * 8.5;
        float dTrail = min(abs(vWorldPos.x - trailX), abs(vWorldPos.z - trailZ));
        float roadMask = (1.0 - smoothstep(1.5, 2.7, dTrail)) * smoothstep(2.0, 0.2, abs(vWorldPos.y)) * (1.0 - uRogueClimateActive);
        vec3 flatCol = mix(grassCol, roadCol, roadMask * 0.82);

        // Built-up areas use fine pixel concrete and gradually return to the
        // natural biome beyond the city; designated parks remain vegetation.
        float urban=0.0;
        for(int i=0;i<8;i++){
          vec4 zone=uUrbanZones[i];
          if(zone.w>zone.z+1.0) urban=max(urban,1.0-smoothstep(zone.z,zone.w,length(vWorldPos.xz-zone.xy)));
        }
        if(urban>0.001){
          for(int i=0;i<16;i++){
            vec4 park=uUrbanParks[i];
            if(park.z>0.0&&park.w>0.0){vec2 edge=abs(vWorldPos.xz-park.xy)-park.zw;float outside=max(edge.x,edge.y);urban*=smoothstep(0.0,5.0,outside);}
          }
          float fine=groundHash22(floor(vWorldPos.xz/.08)).x;
          float colorVariation=groundHash22(floor(vWorldPos.xz/.28)).y;
          float aggregate=step(.975,groundHash22(floor(vWorldPos.xz/.12)+19.3).x);
          vec3 concrete=vec3(.43,.46,.45)*(0.95+fine*.045+colorVariation*.045-aggregate*.055);
          urban*=smoothstep(.04,.23,vWorldPos.y);
          flatCol=mix(flatCol,concrete,urban);
        }

        // Crisp cliff reveal on stepped risers + real 3D carved voxel rock interior + deep torn tectonic chasm abyss!
        float carvedRock = smoothstep(0.08, 0.48, voxelCarved);
        float cliffMask = max(1.0 - smoothstep(0.68, 0.88, n.y), carvedRock * 0.97);
        float rimLip = smoothstep(0.68, 0.82, n.y) * (1.0 - smoothstep(0.84, 0.94, n.y)) * (1.0 - carvedRock);
        // Subtle crushed-rock & subsoil grain on rough carved 3D cave floors/walls so carved interiors feel truly blasted!
        float carveGrain = groundHash12(floor(vec2(vWorldPos.x * 3.0 + vWorldPos.z * 3.0, vWorldPos.y * 3.2)));
        vec3 carvedCliffCol = cliffCol * mix(1.0, 0.84 + carveGrain * 0.24, carvedRock);
        if (chasmAbyss > 0.005) {
          // Crisp stratified pixel-art geological rock layers & fractured earth seams — rich readable contrast, NEVER pitch-black #000!
          float strataStep = step(0.46, fract(vWorldPos.y * 2.4 + groundHash12(floor(vWorldPos.xz * 1.4)) * 0.35));
          float rockTile = groundHash12(floor(vec2(vWorldPos.x * 2.6 - vWorldPos.z * 2.6, vWorldPos.y * 3.8)));
          vec3 slateDeep = mix(vec3(0.28, 0.25, 0.24), vec3(0.26, 0.33, 0.42), wSnow);
          vec3 strataLit = mix(cliffCol * 0.84, slateDeep * 1.24, 0.32);
          vec3 strataDark = mix(cliffCol * 0.58, slateDeep * 0.88, 0.48);
          vec3 faultWallCol = mix(strataDark, strataLit, strataStep * 0.72 + rockTile * 0.28);
          // Subtle shadowed fracture seam strictly at the narrowest bottom floor of the torn fissure
          float seamMask = smoothstep(0.62, 1.0, chasmAbyss);
          vec3 creviceCol = mix(faultWallCol, slateDeep * 0.62, seamMask * 0.60);
          carvedCliffCol = mix(carvedCliffCol, creviceCol, smoothstep(0.02, 0.42, chasmAbyss));
        }
        vec3 albedo = mix(flatCol, carvedCliffCol, cliffMask);
        #ifdef VOXEL_TERRAIN_CHUNK
          // If the tight sightline peephole clips a mountain rock edge, backfaces render as dark solid bedrock — NEVER empty sky!
          if (!gl_FrontFacing) {
            albedo = cliffCol * 0.26;
          }
        #endif
        vec3 lipCol = mix(uGrassLipColor, grassCol, smoothstep(18.0, 44.0, distSpawn));
        albedo = mix(albedo, lipCol * 1.05, rimLip * 0.62);

        // Pixel-Art Stone Riverbank / Seawall Embankment & Wet Coastal Sand right along water level (-0.35m)!
        vec2 pxWorld = floor(vWorldPos.xz * 7.5);
        float bayer2 = mod(pxWorld.x + pxWorld.y, 2.0) * 0.032 - 0.016;
        float shoreBand = 1.0 - smoothstep(-0.22, 0.48, vWorldPos.y);
        float wetStoneMask = shoreBand * (1.0 - smoothstep(0.55, 0.88, n.y));
        float bankSandMask = shoreBand * smoothstep(0.55, 0.88, n.y);
        // Pixel stone masonry courses on steep river embankments
        float bankRow = step(2.5, mod(floor(vWorldPos.y * 6.5), 3.0));
        float bankCol = step(5.4, mod(pxWorld.x + pxWorld.y + floor(vWorldPos.y * 2.2) * 3.0, 6.0));
        vec3 seawallCol = vec3(0.56, 0.59, 0.63) * (1.0 - max(bankRow, bankCol) * 0.14);
        vec3 sandyBankCol = vec3(0.86, 0.79, 0.58) * (0.94 + bayer2 * 2.0);
        albedo = mix(albedo, seawallCol, wetStoneMask * 0.86);
        albedo = mix(albedo, sandyBankCol, bankSandMask * 0.68);

        // Procedural Distant Forest Canopy Macro-Texture STRICTLY on Elevated Hills & Mountains (y > 6u, NEVER blotchy stains on flat 0m plains!)
        float hillSlopeMask = smoothstep(6.0, 24.0, vWorldPos.y);
        float farCanopyFade =
          smoothstep(75.0, 190.0, vFogDepth) *
          hillSlopeMask *
          wForest *
          (1.0 - smoothstep(2350.0, 2750.0, realElevM)) *
          smoothstep(0.58, 0.86, n.y) *
          (1.0 - roadMask);
        if (farCanopyFade > 0.005) {
          vec2 crownP = vWorldPos.xz * 0.12;
          float c1 = sin(crownP.x * 1.7 + sin(crownP.y * 1.4)) * cos(crownP.y * 1.6 - cos(crownP.x * 1.3));
          float c2 = sin(crownP.x * 3.4 - crownP.y * 2.8 + 1.7) * 0.5 + cos(crownP.x * 2.5 + crownP.y * 3.6) * 0.5;
          float crownHeight = clamp((c1 * 0.62 + c2 * 0.38) * 0.5 + 0.5, 0.0, 1.0);
          vec3 deepCanopy = vec3(0.20, 0.46, 0.24);
          vec3 litCanopy  = vec3(0.32, 0.64, 0.30);
          vec3 canopyTex  = mix(deepCanopy, litCanopy, smoothstep(0.24, 0.76, crownHeight));
          albedo = mix(albedo, canopyTex, farCanopyFade * 0.58);
        }

        // Suppress world-space checkerboard noise so Ink-Style screen-space Bayer dithering stays razor-clean & calm!
        albedo *= (1.0 + bayer2 * 0.25 * detailFade);

        // === LIVE WEATHER GROUND EFFECTS (Snow Drifts + Snowflake Sparkles, Rain Wetness & Puddles, Hail Pellets, Heat Dryness!) ===
        float wWeatherSnow = uWeatherGround.x;
        float wWet = uWeatherGround.y;
        float wLight = clamp(uWeatherGround.z, 0.36, 1.15);
        float wHail = uWeatherGround.w;
        float dryLandMask = smoothstep(-0.22, 0.06, vWorldPos.y);

        // A. Hot sun-baked meadow warmth (>= 31°C)
        if (uHeatDry > 0.01 && wWeatherSnow < 0.1) {
          vec3 dryTint = albedo * vec3(1.10, 1.01, 0.78);
          albedo = mix(albedo, dryTint, uHeatDry * 0.42 * dryLandMask * (1.0 - cliffMask * 0.5));
        }

        // B. Rain & Storm: rain-soaked darkened ground + organic reflective puddles with animated raindrop ripples!
        if (wWet > 0.01) {
          albedo *= mix(1.0, 0.72, wWet * (0.7 + 0.3 * dryLandMask));
          float puddleNoise =
            0.5 +
            0.28 * sin(vWorldPos.x * 0.22 + sin(vWorldPos.z * 0.17) * 1.4) +
            0.22 * cos(vWorldPos.z * 0.25 - cos(vWorldPos.x * 0.19) * 1.2);
          float flatEnough = smoothstep(0.90, 0.985, n.y) * dryLandMask * (1.0 - wWeatherSnow * 0.85);
          float puddleThresh = mix(0.84, 0.62, wWet);
          float puddleMask = smoothstep(puddleThresh, puddleThresh + 0.06, puddleNoise) * flatEnough * detailFade;
          if (puddleMask > 0.01) {
            // Pixel-snapped water ripple rings dancing inside puddles!
            vec2 pCell = floor(vWorldPos.xz * 0.65);
            vec2 pRnd = groundHash22(pCell);
            vec2 pLocal = fract(vWorldPos.xz * 0.65) - pRnd;
            float rDist = length(pLocal);
            float rPhase = fract(uTime * 1.35 + pRnd.x * 7.0);
            float ring = smoothstep(0.06, 0.0, abs(rDist - rPhase * 0.42)) * (1.0 - rPhase);
            vec3 skyRefl = mix(uFogColor * 0.92, vec3(0.74, 0.86, 0.96), 0.32);
            vec3 puddleCol = mix(albedo * 0.62, skyRefl, 0.68) + vec3(0.24, 0.30, 0.36) * ring * wWet;
            albedo = mix(albedo, puddleCol, puddleMask * (0.55 + 0.35 * wWet));
          }
        }

        // C. Hail: scattered crisp bright icy hailstones sitting on the ground!
        if (wHail > 0.01) {
          vec2 hailPx = floor(vWorldPos.xz * 4.5);
          vec2 hRnd = groundHash22(hailPx);
          float hailDot = step(0.975 - wHail * 0.055, hRnd.x) * dryLandMask * smoothstep(0.70, 0.92, n.y) * detailFade;
          albedo = mix(albedo, vec3(0.90, 0.97, 1.0), hailDot * 0.92);
        }

        // D. Snow & Sub-Zero Frost: organic FBM wind-sculpted snow drifts (Frozen-Angel palette — ZERO periodic stripes or whiteout!)
        if (wWeatherSnow > 0.01) {
          float driftMacro = groundFbm(vWorldPos.xz * 0.075 + vec2(3.1, -5.4));
          float pxDither = mod(pxWorld.x + pxWorld.y, 2.0) * 0.10 - 0.05;
          // At light snow (~0.45): patchy drifts with grass peeking through; at heavy snow (~1.0): full lush snow blanket!
          float flatSnowMask = smoothstep(
            1.02 - wWeatherSnow * 1.12,
            1.14 - wWeatherSnow * 1.02,
            driftMacro + pxDither * detailFade + (1.0 - roadMask * 0.22) * 0.14
          );
          // Cliffs get light snow frosting on ledges/strata tops rather than turning completely flat white; torn chasms expose raw bedrock!
          float ledgeSnowMask = smoothstep(0.42, 0.82, n.y) * wWeatherSnow;
          float totalWeatherSnow = clamp(mix(flatSnowMask, ledgeSnowMask, cliffMask) * dryLandMask * (1.0 - smoothstep(0.02, 0.38, chasmAbyss) * 0.94), 0.0, 1.0);

          // Calm Inkwell-Rebirth Frozen-Angel Snow Shading: smooth sweeping periwinkle-blue hollows -> powder-blue -> ice-white crests!
          float wRelief = clamp(snowRelief * 0.72 + driftMacro * 0.28, 0.0, 1.0);
          vec3 driftDeep = vec3(0.40, 0.56, 0.76);
          vec3 driftMid  = vec3(0.64, 0.78, 0.90);
          vec3 driftHi   = vec3(0.85, 0.92, 0.98);
          vec3 weatherSnowCol = mix(driftDeep, driftMid, smoothstep(0.22, 0.58, wRelief));
          weatherSnowCol = mix(weatherSnowCol, driftHi, smoothstep(0.58, 0.90, wRelief));
          // Sparse delicate 1px snow crystal sparkles
          vec2 spkRnd = groundHash22(floor(vWorldPos.xz * 3.2));
          float spkTwinkle = step(0.993 - wWeatherSnow * 0.005, spkRnd.x) * (0.55 + 0.45 * sin(uTime * 2.8 + spkRnd.y * 19.0)) * detailFade;
          weatherSnowCol += vec3(0.07, 0.09, 0.12) * spkTwinkle;

          albedo = mix(albedo, weatherSnowCol, totalWeatherSnow);
        }

        // === REAL-TIME PERSISTENT WORLD DESTRUCTION MAP (Scorch / Ice / Wet / Crater Relief) ===
        float surfaceWetMask = clamp(uWeatherGround.y * 0.72, 0.0, 1.0);
        float surfaceIceMask = 0.0;
        vec3 scorchEmberGlow = vec3(0.0);
        if (uDestructBounds.w > 0.5) {
          vec2 dUv = (vWorldPos.xz - uDestructBounds.xy) * uDestructBounds.z;
          if (dUv.x > 0.005 && dUv.x < 0.995 && dUv.y > 0.005 && dUv.y < 0.995) {
            vec4 dState = texture2D(uDestructMap, dUv);
            float dScorch = dState.r;
            float dIce = dState.g;
            float dWet = dState.b;
            float dRelief = (dState.a - 0.5) * 5.0;

            if (dRelief < -0.06) {
              float bowlMask = clamp(-dRelief * 1.15, 0.0, 1.0);
              float crNoise = groundHash12(floor(vWorldPos.xz * 3.5));
              float strata = groundHash12(floor(vec2(vWorldPos.x * 1.4, vWorldPos.y * 2.8 + vWorldPos.z * 1.4)));
              vec3 subsoil = mix(cliffCol * 0.56, vec3(0.24, 0.19, 0.16), 0.42 + strata * 0.25) * (0.84 + crNoise * 0.26);
              albedo = mix(albedo, subsoil, bowlMask * 0.94);
            } else if (dRelief > 0.05) {
              float rimMask = clamp(dRelief * 2.1, 0.0, 1.0);
              vec3 rimDirt = mix(cliffCol * 0.90, vec3(0.48, 0.39, 0.28), 0.45);
              albedo = mix(albedo, rimDirt, rimMask * 0.72);
            }

            if (dScorch > 0.04) {
              vec2 qScorch = floor(vWorldPos.xz * 4.5) / 4.5;
              float ashRnd = groundHash12(floor(vWorldPos.xz * 4.2));
              float crackField = 1.0 - abs(groundNoise(qScorch * 1.9 + vec2(3.1, -1.7)) * 2.0 - 1.0);
              float crackLine = pow(clamp(crackField, 0.0, 1.0), 6.0);
              vec3 charCol = mix(vec3(0.09, 0.085, 0.105), vec3(0.23, 0.20, 0.18), ashRnd * 0.65);
              albedo = mix(albedo, charCol, smoothstep(0.04, 0.70, dScorch) * 0.90);
              float emberPulse = 0.62 + 0.38 * sin(uTime * 5.2 + qScorch.x * 3.7 + qScorch.y * 4.3);
              float hotCore = smoothstep(0.32, 0.92, dScorch);
              float emberDot = step(0.952, ashRnd) * smoothstep(0.48, 0.92, dScorch) * emberPulse;
              scorchEmberGlow += vec3(1.05, 0.34, 0.05) * (crackLine * hotCore * emberPulse * 0.82 + emberDot * 0.95);
            }

            if (dWet > 0.04) {
              float wetAmt = smoothstep(0.04, 0.80, dWet);
              surfaceWetMask = max(surfaceWetMask, wetAmt);
              albedo = mix(albedo, albedo * vec3(0.56, 0.64, 0.76), wetAmt * 0.75);
            }

            if (dIce > 0.04) {
              float iceAmt = smoothstep(0.04, 0.65, dIce);
              surfaceIceMask = max(surfaceIceMask, iceAmt);
              vec3 iceView = normalize(cameraPosition - vWorldPos);
              float iceSpark = step(0.915, groundHash12(floor(vWorldPos.xz * 4.6 + iceView.xz * 2.2)));
              float iceFres = pow(1.0 - max(dot(n, iceView), 0.0), 2.5);
              vec3 iceCol = mix(vec3(0.54, 0.82, 0.98), vec3(0.90, 0.98, 1.0), 0.40 + iceSpark * 0.60 + iceFres * 0.22);
              albedo = mix(albedo, iceCol, iceAmt * 0.84);
            }
          }
        }
        // Smooth HD-2D sunlit shading modulated by live weather/overcast light scale
        // Inside carved 3D mountain caverns (carvedRock > 0.5), blend gentle cavern bounce shading so overhangs & ceilings stay crisp & readable!
        float ndl = max(dot(n, uSunDir), 0.0);
        float qNdl = mix(ndl, ndl * ndl * (3.0 - 2.0 * ndl), 0.28);
        float elevLift = mix(0.88, 1.12, clamp((vWorldPos.y + 4.0) / 16.0, 0.0, 1.0));
        vec3 sunTint = mix(vec3(0.89, 0.95, 1.06), vec3(1.05, 1.02, 0.94), qNdl * clamp(wLight, 0.4, 1.0));
        float riftAO = mix(1.0, 0.64, smoothstep(0.18, 0.96, chasmAbyss));
        float caveShading = mix(1.0, 0.78 + 0.18 * clamp(n.y * 0.5 + 0.5, 0.0, 1.0) + 0.14 * qNdl, carvedRock) * riftAO;
        vec3 lit = albedo * (0.74 + 0.38 * qNdl * wLight) * mix(0.62, 1.0, wLight) * elevLift * sunTint * caveShading;

        // Guard view-dependent specular & dynamic skill point-light math strictly behind active flags (ZERO cost when idle!)
        if (surfaceWetMask > 0.05 || surfaceIceMask > 0.05 || uSkillLightCount > 0.5) {
          vec3 viewDirW = normalize(cameraPosition - vWorldPos);
          if (surfaceWetMask > 0.05 || surfaceIceMask > 0.05) {
            vec3 sunHalf = normalize(uSunDir + viewDirW);
            float specGloss = pow(max(dot(n, sunHalf), 0.0), mix(18.0, 36.0, surfaceIceMask));
            lit += vec3(0.92, 0.97, 1.0) * specGloss * (surfaceWetMask * 0.28 + surfaceIceMask * 0.36) * wLight;
          }
          if (uSkillLightCount > 0.5) {
            // === REAL 3D DYNAMIC SKILL POINT-LIGHT BOUNCE & WET/ICE SPECULAR REFLECTIONS ===
            float glossBoost = 0.07 + surfaceWetMask * 0.46 + surfaceIceMask * 0.58;
            float specExp = mix(14.0, 34.0, clamp(surfaceWetMask + surfaceIceMask, 0.0, 1.0));
            for (int li = 0; li < 4; li++) {
              if (float(li) >= uSkillLightCount) break;
              vec4 lCol = uSkillLightCol[li];
              if (lCol.w > 0.01) {
                vec4 lPos = uSkillLightPos[li];
                vec3 toL = lPos.xyz - vWorldPos;
                float lDistSq = dot(toL, toL);
                float maxR = max(lPos.w, 0.1);
                if (lDistSq < maxR * maxR) {
                  float lDist = sqrt(lDistSq);
                  float atten = pow(clamp(1.0 - lDist / maxR, 0.0, 1.0), 1.85);
                  vec3 lDir = toL / max(lDist, 0.001);
                  float lNdl = clamp(dot(n, lDir) * 0.72 + 0.28, 0.0, 1.0);
                  vec3 lHalf = normalize(lDir + viewDirW);
                  float lSpec = pow(max(dot(n, lHalf), 0.0), specExp);
                  lit += lCol.rgb * lCol.w * atten * (albedo * lNdl * 0.85 + vec3(lSpec * glossBoost));
                }
              }
            }
          }
        }
        lit += scorchEmberGlow;
        lit += vec3(0.32, 0.09, 0.01) * lavaCrack * wVolcano;

        // Dreamy Height-Layered Atmospheric Mist Veil:
        // - Low flat plains & riverbanks (y < 12u) wrap quickly in thick dreamy mist starting right at 54u (before 3D trees cull at ~88u!)
        //   and dissolve 100% into uFogColor by 520u — ZERO flat bare grass texture or sharp horizon seam!
        // - High mountains (y > 22u..500u) keep soft ink-wash silhouettes floating above the sea of mist out to 3,800u!
        float mountainPeek = smoothstep(14.0, 95.0, vWorldPos.y);
        float plainMist = clamp(
          smoothstep(54.0, 175.0, vFogDepth) * 0.64 +
          smoothstep(145.0, 340.0, vFogDepth) * 0.26 +
          smoothstep(290.0, 520.0, vFogDepth) * 0.10,
          0.0,
          1.0
        );
        float alpineMist = clamp(
          smoothstep(85.0, 480.0, vFogDepth) * 0.62 +
          smoothstep(420.0, 1750.0, vFogDepth) * 0.28 +
          smoothstep(1500.0, 3900.0, vFogDepth) * 0.10,
          0.0,
          1.0
        );
        float mistFactor = mix(plainMist, alpineMist, mountainPeek);

        // Soft drifting foothill & meadow mist wisps around 65u..360u
        float mistSwirl = 0.5 + 0.5 * sin(vWorldPos.x * 0.011 + cos(vWorldPos.z * 0.009) * 1.6);
        float lowMistWisp =
          smoothstep(58.0, 145.0, vFogDepth) *
          (1.0 - smoothstep(320.0, 520.0, vFogDepth)) *
          (1.0 - smoothstep(4.0, 32.0, vWorldPos.y));
        mistFactor = clamp(mistFactor + lowMistWisp * mistSwirl * 0.18, 0.0, 1.0);

        vec3 finalCol = mix(lit, uFogColor, mistFactor);
        // Convert authored sRGB -> linear and let Three.js #include <colorspace_fragment> encode to sRGB on screen
        // while keeping exact linear color inside offscreen WebGLRenderTargets (zero double-gamma on snow & grass!)
        gl_FragColor = vec4(pow(max(finalCol, vec3(0.0)), vec3(2.2)), 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
}

/**
 * 360° Live-Animated 16-Bit Pixel-Art Sky Shader & Stationary Mountain Panorama Ring:
 * - Pixel-snapped (420x128) 5-band ordered Bayer 4x4 dithered sunny sky
 * - Live drifting & gently morphing 2-octave seamless periodic FBM cumulus clouds (driven by uTime)
 *   with flat windswept bottoms, directional up-right sunlight, pure white tops, soft cream mids,
 *   and cool periwinkle-lavender Bayer-dithered undersides
 * - Stationary 3-layer atmospheric pixel mountain & caldera volcano skyline + Bayer horizon mist
 * - Exposes `mesh.userData.skyUniforms = mat.uniforms` (with `uTime`) for smooth per-frame animation
 */
export function createHorizonBackdropMesh(biome: BiomeId): THREE.Group {
  const pal = BIOME_PALETTES[biome];
  const group = new THREE.Group();

  // 1. SMOOTH ATMOSPHERIC SKY DOME WITH TRUE LINEAR WORLD-SPACE WIND-PLANE CUMULUS CLOUDS (Zero circular lampshade spin!)
  const skyZenith =
    biome === 'cinnabar_isle'
      ? '#240f1e'
      : biome === 'rocky_desert'
        ? '#cf743a'
        : biome === 'storm_coast'
          ? '#3574bd'
          : biome === 'sky_glacier'
            ? '#4794e0'
            : '#4693f2';
  const skyMid =
    biome === 'cinnabar_isle'
      ? '#6b2938'
      : biome === 'rocky_desert'
        ? '#f0ac65'
        : biome === 'storm_coast'
          ? '#6aa8e3'
          : biome === 'sky_glacier'
            ? '#84c5f7'
            : '#7cc0ff';
  const skyHorizon =
    biome === 'cinnabar_isle'
      ? '#b85346'
      : biome === 'rocky_desert'
        ? '#ffe5bd'
        : biome === 'storm_coast'
          ? '#bddff7'
          : biome === 'sky_glacier'
            ? '#d9f2ff'
            : '#cfeaff';

  const cloudLit = biome === 'cinnabar_isle' ? '#ffdcc2' : '#ffffff';
  const cloudShade =
    biome === 'cinnabar_isle'
      ? '#b8685c'
      : biome === 'rocky_desert'
        ? '#edd0b2'
        : '#c9dff7';

  const skyMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uCloudScroll: { value: 0 },
      uCloudCover: { value: 0.18 },
      uCloudDarkness: { value: 0.0 },
      uWindStretch: { value: 0.0 },
      uZenith: { value: new THREE.Color(skyZenith) },
      uMid: { value: new THREE.Color(skyMid) },
      uHorizon: { value: new THREE.Color(skyHorizon) },
      uCloudLit: { value: new THREE.Color(cloudLit) },
      uCloudShade: { value: new THREE.Color(cloudShade) },
      uFogColor: { value: new THREE.Color(pal.fogHex) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uCloudScroll;
      uniform float uCloudCover;
      uniform float uCloudDarkness;
      uniform float uWindStretch;
      uniform vec3 uZenith;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      uniform vec3 uCloudLit;
      uniform vec3 uCloudShade;
      uniform vec3 uFogColor;
      varying vec3 vDir;

      float hash21(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 34.53);
        return fract(p.x * p.y);
      }

      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
          mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      // Organic multi-puff cumulus FBM on a real flat overhead sky plane
      float cloudFbm(vec2 p) {
        float v = 0.0;
        v += vnoise(p * 1.0) * 0.56;
        v += vnoise(p * 2.15 + vec2(4.3, -2.7)) * 0.28;
        v += vnoise(p * 4.4 + vec2(-1.9, 6.1)) * 0.16;
        return v;
      }

      void main() {
        vec3 d = normalize(vDir);
        float elev = clamp(d.y, 0.0, 1.0);

        // Smooth sunlit anime sky gradient + unified misty horizon band so sky & ground melt together seamlessly!
        vec3 col = mix(uHorizon, uMid, smoothstep(0.05, 0.36, elev));
        col = mix(col, uZenith, smoothstep(0.30, 0.86, elev));
        col = mix(uFogColor, col, smoothstep(0.012, 0.115, elev));

        vec3 sunDirSky = normalize(vec3(0.54, 0.62, 0.44));
        float sunDot = dot(d, sunDirSky);
        float sunVis = 1.0 - smoothstep(0.45, 0.88, clamp(uCloudCover, 0.0, 1.0));
        if (sunDot > 0.85 && sunVis > 0.01) {
          float halo = smoothstep(0.85, 0.992, sunDot) * smoothstep(0.02, 0.14, elev) * sunVis;
          col = mix(col, vec3(1.0, 0.96, 0.82), halo * 0.48);
          if (sunDot > 0.9965 && elev > 0.06) {
            col = mix(col, vec3(1.0, 0.99, 0.90), sunVis);
          }
        }

        // Real planar overhead 2-layer projection: horizon-to-zenith crisp cel-shaded pixel clouds!
        // Covers low horizon camera views (d.y > 0.015) all the way overhead with zero zenith gap!
        if (d.y > 0.015) {
          float cover = clamp(uCloudCover, 0.0, 1.0);
          float dark = clamp(uCloudDarkness, 0.0, 1.0);
          float stretch = clamp(uWindStretch, 0.0, 1.0);
          float projScale = 1.0 / (d.y + 0.24);
          vec2 skyPlane = d.xz * projScale;
          // Gently elongate clouds along the wind vector during strong wind / storms
          skyPlane.x *= mix(1.0, 0.58, stretch);
          skyPlane.y *= mix(1.0, 1.28, stretch);

          float driftClock = uCloudScroll > 0.001 ? uCloudScroll : uTime;
          vec2 wind = vec2(driftClock * 0.044, driftClock * 0.015);
          // Fine crisp pixel-snapped cloud grid (no blurry soft edges!)
          vec2 qPlane = floor((skyPlane * 0.56 + wind) * 56.0) / 56.0;

          float baseDens = cloudFbm(qPlane);
          float detailDens = cloudFbm(qPlane * 2.15 + vec2(driftClock * 0.010, -driftClock * 0.006));
          float dens = baseDens * 0.72 + detailDens * 0.28;

          // Smooth horizon entrance so clouds reach cleanly into the mist without leaving an empty blue horizon gap
          float lowFade = smoothstep(0.018, mix(0.14, 0.06, cover), d.y);
          float baseCut = mix(0.68, 0.14, cover);
          float cutoff = baseCut + (1.0 - lowFade) * mix(0.20, 0.03, cover);

          // Layer 1: Primary Cel-Shaded Cumulus / Overcast Canopy
          if (dens > cutoff) {
            float sunSample = cloudFbm(qPlane + vec2(-0.065, -0.055));
            float lit = clamp(0.54 + (dens - sunSample) * 4.5 + (d.y - 0.10) * 0.45 - dark * 0.26, 0.0, 1.0);
            vec3 cMid = mix(uCloudShade, uCloudLit, 0.58);
            vec3 cCol = lit > 0.62 ? uCloudLit : lit > 0.38 ? cMid : uCloudShade;
            float cloudAlpha = lowFade * mix(0.92, 1.0, cover);
            col = mix(col, cCol, cloudAlpha);
          }

          // Layer 2: Brooding Lower Storm / Dark-Cloud Billows (activated for 阴天/乌云密布/暴雨/雷雨!)
          if (dark > 0.25) {
            vec2 windLow = vec2(driftClock * 0.068, driftClock * 0.022);
            vec2 qLow = floor((skyPlane * 0.84 + windLow + vec2(3.7, -2.1)) * 46.0) / 46.0;
            float stormDens = cloudFbm(qLow) * 0.7 + cloudFbm(qLow * 2.0 + vec2(-driftClock * 0.012, 0.0)) * 0.3;
            float stormCut = mix(0.68, 0.36, clamp((dark - 0.25) / 0.70, 0.0, 1.0));
            if (stormDens > stormCut) {
              float belly = smoothstep(stormCut, stormCut + 0.18, stormDens);
              vec3 darkBelly = uCloudShade * mix(0.84, 0.54, dark);
              vec3 darkRim = mix(uCloudShade, uCloudLit, 0.35) * mix(0.92, 0.72, dark);
              vec3 stormCol = belly > 0.45 ? darkBelly : darkRim;
              float stormAlpha = lowFade * clamp((dark - 0.22) * 1.18, 0.0, 0.92);
              col = mix(col, stormCol, stormAlpha);
            }
          }
        }

        // Seamless lower-hemisphere mist lock
        if (d.y <= 0.012) {
          col = uFogColor;
        }

        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }
    `,
    side: THREE.BackSide,
    fog: false,
    depthWrite: false,
  });

  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(18500, 32, 24), skyMat);
  skyDome.renderOrder = -20;
  group.add(skyDome);

  // Pure open sky dome — ZERO fake surrounding mountain walls! The actual procedural 3D terrain mesh forms every hill, mountain & open plain organically.
  group.userData.skyUniforms = skyMat.uniforms;
  return group;
}

