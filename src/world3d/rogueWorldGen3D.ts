import * as THREE from 'three';
import type { BiomeId } from '../data/textures3d/biomePalettesAndWater';

/**
 * Physically Realistic Procedural World Generator for Random Adventure Mode (`随机冒险模式`):
 *
 * Pipeline (inspired by Red Blob Games mapgen4, Minecraft 1.18+ Continentalness/Erosion/PV,
 * Barnes 2014 Priority-Flood Hydrology, and Earth Hadley/Ferrel Wind + Whittaker Biomes):
 *  1. Tectonic Plates (18 Voronoi plates with domain-warped arcs + drift vectors)
 *     -> Continental landmasses, deep ocean basins, continental shelves, coastal cordilleras,
 *        continent-continent alpine mountain ranges, and subduction volcanic island arcs!
 *  2. Barnes Priority-Flood Depression Filling & Cycle-Free Downhill Drainage Graph
 *     -> Guaranteed mountain-to-ocean river routing + natural inland basin lakes.
 *  3. Physical Atmospheric Circulation (Latitude gradient + Adiabatic altitude lapse rate
 *     + Prevailing Westerlies & Trade Winds with Orographic Precipitation & Leeward Rain Shadows)
 *     -> Authentic Polar Ice/Tundra, Boreal Taiga, Temperate Forests & Plains, Tropical Rainforests,
 *        Subtropical & Rain-Shadow Deserts, Alpine Snow Peaks, and Tectonic Volcanic Calderas.
 *  4. Gravity-Driven D8 River Flow Accumulation + Smoothed Vector River Polyline Carving
 *     -> Continuous meandering rivers & tributaries widening into coastal estuaries/deltas!
 *  5. 1:1 Shared Climate DataTexture (256x256 RGBA) uploaded directly to the 3D Terrain Shader
 *     so 3D Ground, 3D Flora, Wild Pokémon Spawns, and 2D Topographic Map match 100%!
 */

export const ROGUE_GRID_N = 256;
export const ROGUE_CELL_SIZE = 32; // 256 * 32 = 8,192 world units across!
export const ROGUE_WORLD_SPAN = ROGUE_GRID_N * ROGUE_CELL_SIZE;
export const ROGUE_HALF_SPAN = ROGUE_WORLD_SPAN * 0.5;
export const ROGUE_WATER_LEVEL = 0.0;

export type RoguePhysicalBiomeId =
  | 'deep_ocean'
  | 'shallow_ocean'
  | 'river'
  | 'inland_lake'
  | 'beach'
  | 'polar_ice'
  | 'alpine_snow'
  | 'tundra'
  | 'alpine_rock'
  | 'taiga'
  | 'temperate_forest'
  | 'temperate_grassland'
  | 'tropical_rainforest'
  | 'savanna'
  | 'desert'
  | 'cold_desert'
  | 'volcanic_caldera';

export interface RogueWorldLandmark {
  id: string;
  kind: 'peak' | 'estuary' | 'lake' | 'volcano' | 'coast';
  label: string;
  x: number;
  z: number;
  elev: number;
}

export interface RogueRiverSegment {
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  halfWidth1: number;
  halfWidth2: number;
  depth: number;
}

export interface RogueWorldMap {
  seedKey: string;
  seedInt: number;
  preferredBiome: BiomeId | null;
  gridN: number;
  cellSize: number;
  /** World-space shift so `(0, 0)` places the player at a scenic dry starting spot */
  anchorX: number;
  anchorZ: number;
  /** Macro heightfield in 3D world units (ocean < 0, peaks up to ~92u) */
  elev: Float32Array;
  /** Continentalness [-1 ocean .. +1 deep inland] */
  cont: Float32Array;
  /** Physical temperature [0 polar/alpine .. 1 equatorial] */
  temp: Float32Array;
  /** Physical moisture/precipitation [0 arid rain-shadow .. 1 humid rainforest] */
  moist: Float32Array;
  /** Tectonic volcanic arc intensity [0 .. 1] */
  volc: Float32Array;
  /** Accumulated hydrological river flux (cells) */
  flux: Float32Array;
  /** Inland lake depression depth (> 0 for genuine lakes) */
  lakeDepth: Float32Array;
  /** Smoothed vector river segments in player-relative world coordinates */
  riverSegments: RogueRiverSegment[];
  /** Flat spatial linked-list index (gridN * gridN) into riverSegments for O(1) lookup */
  riverCellHead: Int32Array;
  riverNodeSeg: Int32Array;
  riverNodeNext: Int32Array;
  /** Packed RGBA Uint8Array (256x256x4) for GPU DataTexture: R=temp, G=moist, B=volc, A=cont01 */
  climateRgba: Uint8Array;
  /** Lazily created Three.js DataTexture */
  climateTex: THREE.DataTexture | null;
  /** Discovered geographic landmarks for the 2D World Map */
  landmarks: RogueWorldLandmark[];
  /** Diagnostic summary statistics */
  stats: {
    oceanFraction: number;
    mountainFraction: number;
    riverSegmentCount: number;
    maxElevation: number;
    minElevation: number;
    biomeCounts: Partial<Record<RoguePhysicalBiomeId, number>>;
  };
}

// ============================================================================
// FAST DETERMINISTIC SEEDED NOISE & MATH HELPERS
// ============================================================================
function mulberry32(seed: number): () => number {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(e0: number, e1: number, x: number): number {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
}

function hash2DSeeded(ix: number, iz: number, seed: number): number {
  let n = Math.imul(ix | 0, 374761393) + Math.imul(iz | 0, 668265263) + Math.imul(seed | 0, 1442695041);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function valueNoise2D(x: number, z: number, seed: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * fx * (fx * (fx * 6 - 15) + 10);
  const uz = fz * fz * fz * (fz * (fz * 6 - 15) + 10);
  const a = hash2DSeeded(ix, iz, seed);
  const b = hash2DSeeded(ix + 1, iz, seed);
  const c = hash2DSeeded(ix, iz + 1, seed);
  const d = hash2DSeeded(ix + 1, iz + 1, seed);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

const OCT_C = 0.8;
const OCT_S = 0.6;

function fbm2D(x: number, z: number, octaves: number, seed: number): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let px = x;
  let pz = z;
  for (let i = 0; i < octaves; i++) {
    sum += (valueNoise2D(px, pz, seed + i * 1013) * 2 - 1) * amp;
    norm += amp;
    const nx = (px * OCT_C - pz * OCT_S) * 2.03 + 13.7;
    const nz = (px * OCT_S + pz * OCT_C) * 2.03 - 9.1;
    px = nx;
    pz = nz;
    amp *= 0.5;
  }
  return sum / norm;
}

function ridgedFbm2D(x: number, z: number, octaves: number, seed: number): number {
  let sum = 0;
  let amp = 0.56;
  let norm = 0;
  let weight = 1.0;
  let px = x;
  let pz = z;
  for (let i = 0; i < octaves; i++) {
    const n = valueNoise2D(px, pz, seed + i * 1619) * 2 - 1;
    let ridge = 1.0 - Math.abs(n);
    ridge = ridge * ridge * weight;
    weight = clamp01(ridge * 1.85);
    sum += ridge * amp;
    norm += amp;
    const nx = (px * OCT_C - pz * OCT_S) * 2.07 - 6.3;
    const nz = (px * OCT_S + pz * OCT_C) * 2.07 + 15.9;
    px = nx;
    pz = nz;
    amp *= 0.5;
  }
  return sum / norm;
}

// ============================================================================
// MIN-HEAP FOR BARNES (2014) PRIORITY-FLOOD HYDROLOGY
// ============================================================================
class CellMinHeap {
  private keys: Float32Array;
  private vals: Int32Array;
  size = 0;

  constructor(capacity: number) {
    this.keys = new Float32Array(capacity);
    this.vals = new Int32Array(capacity);
  }

  push(key: number, val: number): void {
    let i = this.size++;
    const keys = this.keys;
    const vals = this.vals;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (keys[p] <= key) break;
      keys[i] = keys[p];
      vals[i] = vals[p];
      i = p;
    }
    keys[i] = key;
    vals[i] = val;
  }

  pop(): number {
    const keys = this.keys;
    const vals = this.vals;
    const top = vals[0];
    const n = --this.size;
    if (n > 0) {
      const lastK = keys[n];
      const lastV = vals[n];
      let i = 0;
      const half = n >> 1;
      while (i < half) {
        let c = (i << 1) + 1;
        const r = c + 1;
        if (r < n && keys[r] < keys[c]) c = r;
        if (lastK <= keys[c]) break;
        keys[i] = keys[c];
        vals[i] = vals[c];
        i = c;
      }
      keys[i] = lastK;
      vals[i] = lastV;
    }
    return top;
  }
}

// ============================================================================
// WHITTAKER PHYSICAL BIOME CLASSIFICATION (1:1 CPU, SHADER & 2D MAP!)
// ============================================================================
export function classifyRoguePhysicalBiome(
  elev: number,
  temp: number,
  moist: number,
  volc: number,
  cont: number,
  isRiver = false,
  isLake = false,
): RoguePhysicalBiomeId {
  if (elev < ROGUE_WATER_LEVEL) {
    if (isRiver) return 'river';
    if (isLake) return 'inland_lake';
    return elev < -3.8 ? 'deep_ocean' : 'shallow_ocean';
  }
  if (volc > 0.56 && elev > 1.2) {
    return 'volcanic_caldera';
  }
  if (elev > 44 && temp < 0.32) {
    return 'alpine_snow';
  }
  if (temp < 0.17) {
    return 'polar_ice';
  }
  if (elev < 1.65 && cont < 0.20 && temp >= 0.23 && !isRiver) {
    return 'beach';
  }
  if (temp < 0.28) {
    return elev > 30 ? 'alpine_snow' : 'tundra';
  }
  if (elev > 34 && moist < 0.48) {
    return 'alpine_rock';
  }
  if (temp < 0.44) {
    if (moist < 0.24) return 'cold_desert';
    if (moist < 0.36) return 'temperate_grassland';
    return 'taiga';
  }
  if (temp < 0.68) {
    if (moist < 0.27) return 'desert';
    if (moist < 0.45) return 'temperate_grassland';
    return 'temperate_forest';
  }
  // Warm subtropical & tropical belt (temp >= 0.68)
  if (moist < 0.30) return 'desert';
  if (moist < 0.56) return 'savanna';
  return 'tropical_rainforest';
}

export function physicalBiomeToGameBiome(pb: RoguePhysicalBiomeId): BiomeId {
  switch (pb) {
    case 'polar_ice':
    case 'alpine_snow':
    case 'tundra':
      return 'sky_glacier';
    case 'desert':
    case 'cold_desert':
    case 'savanna':
    case 'alpine_rock':
      return 'rocky_desert';
    case 'volcanic_caldera':
      return 'cinnabar_isle';
    case 'deep_ocean':
    case 'shallow_ocean':
    case 'beach':
    case 'river':
    case 'inland_lake':
      return 'storm_coast';
    case 'taiga':
    case 'temperate_forest':
    case 'temperate_grassland':
    case 'tropical_rainforest':
    default:
      return 'verdant_forest';
  }
}

export const PHYSICAL_BIOME_LABELS_ZH: Record<RoguePhysicalBiomeId, string> = {
  deep_ocean: '深海海域',
  shallow_ocean: '浅海大陆架',
  river: '奔流河道',
  inland_lake: '内陆湖泊',
  beach: '白沙海岸',
  polar_ice: '极地冰原',
  alpine_snow: '高山雪峰',
  tundra: '寒带冻原',
  alpine_rock: '峻岭岩脉',
  taiga: '北方针叶林',
  temperate_forest: '温带森林',
  temperate_grassland: '温带草原',
  tropical_rainforest: '热带雨林',
  savanna: '稀树草原',
  desert: '雨影沙漠',
  cold_desert: '戈壁荒漠',
  volcanic_caldera: '火山岛弧',
};

// ============================================================================
// CORE PHYSICAL WORLD GENERATOR (256x256 MACRO + VECTOR RIVERS)
// ============================================================================
interface TectonicPlate {
  x: number;
  z: number;
  vx: number;
  vz: number;
  isContinental: boolean;
  baseHeight: number;
}

const DX8 = [-1, 0, 1, -1, 1, -1, 0, 1];
const DZ8 = [-1, -1, -1, 0, 0, 1, 1, 1];

export function generateRogueWorldMap(
  ox: number,
  oz: number,
  preferredBiome: BiomeId | null = null,
): RogueWorldMap {
  const N = ROGUE_GRID_N;
  const total = N * N;
  const seedInt =
    ((Math.imul((ox | 0) ^ 0x517cc1b7, 2654435761) ^ Math.imul((oz | 0) ^ 0x2f6e2b1, 2246822519)) >>> 0) ||
    133791;
  const rand = mulberry32(seedInt);

  // -------------------------------------------------------------------------
  // 1. TECTONIC PLATES (18 Stratified Plates: Continents, Oceans, Drift Vectors)
  // -------------------------------------------------------------------------
  const plates: TectonicPlate[] = [];
  const pCols = 4;
  const pRows = 4;
  for (let pr = 0; pr < pRows; pr++) {
    for (let pc = 0; pc < pCols; pc++) {
      const px = (pc + 0.18 + rand() * 0.64) / pCols;
      const pz = (pr + 0.18 + rand() * 0.64) / pRows;
      const edgeDist = Math.min(px, 1 - px, pz, 1 - pz);
      // Inner plates bias continental so 2-3 coherent landmasses + inland seas form inside vast surrounding oceans
      const isContinental = edgeDist > 0.16 && (edgeDist > 0.24 ? rand() < 0.78 : rand() < 0.45);
      const ang = rand() * Math.PI * 2;
      const spd = 0.45 + rand() * 0.55;
      plates.push({
        x: px,
        z: pz,
        vx: Math.cos(ang) * spd,
        vz: Math.sin(ang) * spd,
        isContinental,
        baseHeight: isContinental ? 0.34 + rand() * 0.34 : -0.72 - rand() * 0.28,
      });
    }
  }
  // Guarantee at least 6 continental plates and 6 oceanic plates for rich oceans + continents
  let landPlates = plates.filter((p) => p.isContinental).length;
  for (const p of plates) {
    if (landPlates >= 7) break;
    if (!p.isContinental && Math.hypot(p.x - 0.5, p.z - 0.5) < 0.36) {
      p.isContinental = true;
      p.baseHeight = 0.42 + rand() * 0.25;
      landPlates++;
    }
  }
  // Add 2 extra sub-plates near center-west & center-east to guarantee lively tectonic mountain collision arcs
  for (let k = 0; k < 2; k++) {
    const px = 0.30 + k * 0.40 + (rand() - 0.5) * 0.12;
    const pz = 0.32 + rand() * 0.36;
    const ang = rand() * Math.PI * 2;
    plates.push({
      x: px,
      z: pz,
      vx: Math.cos(ang) * 0.92,
      vz: Math.sin(ang) * 0.92,
      isContinental: true,
      baseHeight: 0.48 + rand() * 0.22,
    });
  }

  const elev = new Float32Array(total);
  const cont = new Float32Array(total);
  const volc = new Float32Array(total);
  const mountainWeight = new Float32Array(total);

  const sWarp = seedInt + 17;
  const sCont = seedInt + 109;
  const sEros = seedInt + 257;
  const sRidge = seedInt + 503;
  const sDetail = seedInt + 821;
  const sVolc = seedInt + 1229;

  // -------------------------------------------------------------------------
  // 2. MACRO CONTINENTALNESS, TECTONIC MOUNTAIN RANGES & VOLCANIC ARCS
  // -------------------------------------------------------------------------
  for (let iz = 0; iz < N; iz++) {
    const nz = iz / (N - 1); // [0..1]
    const rowOff = iz * N;
    for (let ix = 0; ix < N; ix++) {
      const nx = ix / (N - 1); // [0..1]
      const idx = rowOff + ix;

      // Domain-warp tectonic coordinates so plate arcs, coastlines & mountain chains sweep organically!
      const wx = nx + fbm2D(nx * 4.2 + 2.3, nz * 4.2 - 1.7, 3, sWarp) * 0.085;
      const wz = nz + fbm2D(nx * 4.2 - 6.1, nz * 4.2 + 4.9, 3, sWarp + 31) * 0.085;

      let bestD1 = 1e9;
      let bestD2 = 1e9;
      let p1Idx = 0;
      let p2Idx = 1;
      for (let pi = 0; pi < plates.length; pi++) {
        const p = plates[pi];
        const dx = wx - p.x;
        const dz = wz - p.z;
        const dSq = dx * dx + dz * dz;
        if (dSq < bestD1) {
          bestD2 = bestD1;
          p2Idx = p1Idx;
          bestD1 = dSq;
          p1Idx = pi;
        } else if (dSq < bestD2) {
          bestD2 = dSq;
          p2Idx = pi;
        }
      }

      const p1 = plates[p1Idx];
      const p2 = plates[p2Idx];
      const d1 = Math.sqrt(bestD1);
      const d2 = Math.sqrt(bestD2);
      const bDist = d2 - d1; // 0 right on tectonic fault boundary

      // Softly blend plate continentalness across passive margins
      const blendT = smoothstep(0.0, 0.095, bDist);
      const plateCont = p1.baseHeight * (0.5 + 0.5 * blendT) + p2.baseHeight * (0.5 - 0.5 * blendT);

      // Edge ocean falloff so world forms grand continents & archipelagos surrounded by true open ocean
      const edgeX = Math.max(0, Math.abs(nx - 0.5) - 0.34) / 0.16;
      const edgeZ = Math.max(0, Math.abs(nz - 0.5) - 0.34) / 0.16;
      const edgeRim = smoothstep(0.0, 1.0, Math.hypot(edgeX, edgeZ));

      // Multi-scale fractal continental noise (creates bays, peninsulas, straits & offshore islands!)
      const contNoise = fbm2D(nx * 5.2 + 7.1, nz * 5.2 - 4.3, 4, sCont);
      const islandNoise = fbm2D(nx * 14.5 - 3.2, nz * 14.5 + 8.6, 3, sCont + 71);
      let cVal = plateCont + contNoise * 0.44 + islandNoise * 0.14 - edgeRim * 1.15;

      // Tectonic boundary stress (convergence > 0 = collision/subduction, < 0 = rift)
      const dirX = p2.x - p1.x;
      const dirZ = p2.z - p1.z;
      const dirLen = Math.hypot(dirX, dirZ) || 1;
      const convergence = ((p1.vx - p2.vx) * dirX + (p1.vz - p2.vz) * dirZ) / dirLen;

      const beltMask = 1.0 - smoothstep(0.0, 0.092, bDist);
      const narrowBelt = 1.0 - smoothstep(0.0, 0.044, bDist);

      let tectonicLift = 0;
      let volcanoVal = 0;
      const ridgeVal = ridgedFbm2D(wx * 9.5 + 4.1, wz * 9.5 - 6.7, 4, sRidge);
      const spineVal = ridgedFbm2D(wx * 4.8 - 11.2, wz * 4.8 + 9.4, 3, sRidge + 43);

      if (p1.isContinental && p2.isContinental) {
        // Continent-Continent collision -> Towering Alpine/Himalayan Mountain Ranges!
        const coll = Math.max(0.28, convergence * 0.9 + 0.35);
        tectonicLift = beltMask * coll * (0.48 + ridgeVal * 0.95 + spineVal * 0.45);
      } else if (p1.isContinental !== p2.isContinental) {
        // Ocean-Continent subduction -> Coastal Mountain Cordilleras + Volcanic Arc!
        const sub = Math.max(0.22, convergence * 0.85 + 0.25);
        const onLandSide = p1.isContinental ? 1.0 : 0.35;
        tectonicLift = beltMask * sub * onLandSide * (0.36 + ridgeVal * 0.78);
        const volcHotspot = ridgedFbm2D(wx * 13.0 + 3.4, wz * 13.0 - 5.2, 3, sVolc);
        volcanoVal = narrowBelt * sub * smoothstep(0.46, 0.80, volcHotspot) * onLandSide;
      } else {
        // Ocean-Ocean subduction -> Curved Volcanic Island Arcs & Archipelagos!
        if (convergence > 0.08 && edgeRim < 0.75) {
          const arcNoise = ridgedFbm2D(wx * 12.5 - 8.1, wz * 12.5 + 3.9, 3, sVolc + 19);
          const islandArc = narrowBelt * smoothstep(0.42, 0.76, arcNoise) * (0.45 + convergence * 0.65);
          cVal += islandArc * 0.95;
          tectonicLift += islandArc * 0.38;
          volcanoVal = Math.max(volcanoVal, islandArc * smoothstep(0.55, 0.84, arcNoise) * 1.15);
        }
      }

      // Secondary intraplate mountain ridges (so even broad continental interiors have scenic chains!)
      const erosion = clamp01(0.5 + fbm2D(nx * 4.6 + 15.2, nz * 4.6 - 12.8, 3, sEros) * 0.85);
      const inlandMask = smoothstep(0.14, 0.55, cVal);
      const intraplateMtn = inlandMask * (1.0 - smoothstep(0.18, 0.58, erosion)) * smoothstep(0.36, 0.82, spineVal);
      const mtnTotal = clamp01(tectonicLift * 0.82 + intraplateMtn * 0.68);
      mountainWeight[idx] = mtnTotal;

      // Guarantee at least one dramatic volcanic caldera peak in the world (for 红莲火山 region!)
      cont[idx] = cVal;
      volc[idx] = clamp01(volcanoVal);

      // Minecraft 1.18+ Spline-inspired Elevation Mapping:
      //  - cVal < 0: Continental shelf -> Deep Ocean (-14u)
      //  - cVal >= 0: Beaches -> Gentle plains/plateaus (erosion-controlled) -> Towering ridged mountain chains (up to ~92u!)
      let h: number;
      if (cVal < 0) {
        // Continental shelf (-0.2 .. -3.5) dropping into abyssal ocean (-4 .. -14)
        const shelfT = smoothstep(0.0, -0.22, cVal);
        const abyssT = smoothstep(-0.18, -0.88, cVal);
        h = -(shelfT * 3.4 + abyssT * 11.2) + fbm2D(nx * 16, nz * 16, 2, sDetail) * 0.6;
      } else {
        // Lowland plains & foothills + rolling hills + sharp tectonic mountain spines
        const coastRise = Math.pow(cVal, 1.18) * 10.5;
        const hillNoise = fbm2D(nx * 14.0 + 4.4, nz * 14.0 - 7.7, 3, sDetail);
        const hillAmp = (1.0 - erosion * 0.62) * (1.8 + inlandMask * 5.2);
        const plainHills = coastRise + hillNoise * hillAmp;

        // Sharp, dramatic mountain range relief (rising from 24u foothills up to 65-94u alpine peaks!)
        const peakShape = Math.pow(mtnTotal, 1.38) * (42.0 + ridgeVal * 52.0);
        // Volcanic cone sharpness
        const volcCone = volc[idx] > 0.45 ? Math.pow(volc[idx], 1.5) * 28.0 : 0;

        // Occasional inland lowland depressions (so natural inland lakes form in basins!)
        const basinNoise = fbm2D(nx * 9.2 - 5.1, nz * 9.2 + 11.3, 3, sDetail + 59);
        const lakeDip =
          inlandMask *
          smoothstep(0.42, 0.78, erosion) *
          (1.0 - smoothstep(0.05, 0.25, mtnTotal)) *
          smoothstep(-0.28, -0.58, basinNoise) *
          6.8;

        h = 0.25 + plainHills + peakShape + volcCone - lakeDip;
      }

      elev[idx] = h;
    }
  }

  // Ensure a distinct tectonic volcanic caldera hotspot exists on dry coastal/island land so 红莲火山 always has a true home!
  let maxVolcVal = 0;
  let bestVolcCand = -1;
  let bestVolcScore = -1e9;
  for (let i = 0; i < total; i++) {
    if (volc[i] > maxVolcVal) maxVolcVal = volc[i];
    if (elev[i] > 2.5 && elev[i] < 24 && cont[i] > 0.04 && cont[i] < 0.32) {
      const ix = i % N;
      const iz = (i - ix) / N;
      const sc = mountainWeight[i] * 2.0 + (iz / N) * 0.8 + hash2DSeeded(ix, iz, seedInt + 999) * 0.3;
      if (sc > bestVolcScore) {
        bestVolcScore = sc;
        bestVolcCand = i;
      }
    }
  }
  if (maxVolcVal < 0.72 && bestVolcCand >= 0) {
    const vcx = bestVolcCand % N;
    const vcz = (bestVolcCand - vcx) / N;
    const rad = 11;
    for (let dz = -rad; dz <= rad; dz++) {
      const zz = vcz + dz;
      if (zz < 1 || zz >= N - 1) continue;
      for (let dx = -rad; dx <= rad; dx++) {
        const xx = vcx + dx;
        if (xx < 1 || xx >= N - 1) continue;
        const d = Math.hypot(dx, dz);
        if (d > rad) continue;
        const w = 1.0 - smoothstep(2.0, rad, d);
        const ii = zz * N + xx;
        volc[ii] = Math.max(volc[ii], w * 0.96);
        if (elev[ii] > -2.0) {
          // Caldera ring ridge + slightly sunken crater rim!
          const rim = Math.exp(-Math.pow((d - 3.6) / 2.2, 2)) * 22.0;
          elev[ii] = Math.max(elev[ii], 2.5) + rim + w * 8.0;
        }
      }
    }
  }

  // -------------------------------------------------------------------------
  // 3. BARNES (2014) PRIORITY-FLOOD HYDROLOGY & DRAINAGE GRAPH
  // -------------------------------------------------------------------------
  const visited = new Uint8Array(total);
  const filledElev = new Float32Array(total);
  const lakeDepth = new Float32Array(total);
  const drainTarget = new Int32Array(total).fill(-1);
  const heap = new CellMinHeap(total + 4);

  for (let iz = 0; iz < N; iz++) {
    const rowOff = iz * N;
    for (let ix = 0; ix < N; ix++) {
      const idx = rowOff + ix;
      const isBorder = ix === 0 || ix === N - 1 || iz === 0 || iz === N - 1;
      if (isBorder || elev[idx] <= ROGUE_WATER_LEVEL) {
        visited[idx] = 1;
        filledElev[idx] = elev[idx];
        heap.push(elev[idx], idx);
      }
    }
  }

  while (heap.size > 0) {
    const u = heap.pop();
    const ux = u % N;
    const uz = (u - ux) / N;
    const uElev = filledElev[u];
    for (let dir = 0; dir < 8; dir++) {
      const vx = ux + DX8[dir];
      const vz = uz + DZ8[dir];
      if (vx < 0 || vx >= N || vz < 0 || vz >= N) continue;
      const v = vz * N + vx;
      if (visited[v]) continue;
      visited[v] = 1;
      drainTarget[v] = u;
      const rawV = elev[v];
      if (rawV < uElev + 0.002) {
        filledElev[v] = uElev + 0.002;
        lakeDepth[v] = Math.max(0, uElev - rawV);
      } else {
        filledElev[v] = rawV;
      }
      heap.push(filledElev[v], v);
    }
  }

  // -------------------------------------------------------------------------
  // 4. PHYSICAL ATMOSPHERIC CIRCULATION:
  //    - Latitude Climate Belts (North Polar -> Temperate -> Subtropical -> Tropical)
  //    - Adiabatic Altitude Lapse Rate (Snow-capped alpine ranges at ANY latitude!)
  //    - Prevailing Wind Moisture Advection + Orographic Rain + Leeward Rain Shadow!
  // -------------------------------------------------------------------------
  const temp = new Float32Array(total);
  const moistRaw = new Float32Array(total);

  // 4A. Prevailing Wind Pass (Westerlies W->E in North/Mid-Latitudes, Trade Winds E->W in Tropics!)
  for (let iz = 0; iz < N; iz++) {
    const latFrac = iz / (N - 1); // 0 = North Pole/Subarctic, 0.5 = Temperate, 0.72 = Subtropical, 0.95 = Equatorial
    const rowOff = iz * N;
    const isTradeWind = latFrac > 0.66;
    // Hadley cell subtropical high-pressure dry belt (~latFrac 0.60..0.78)
    const subtropicalDry = Math.exp(-Math.pow((latFrac - 0.69) / 0.13, 2));
    const tropicalWet = smoothstep(0.76, 0.96, latFrac);

    // Sweep primary wind direction + slight diagonal mixing from neighboring row
    let airMoist = 0.92;
    let prevElev = 0;
    const startX = isTradeWind ? N - 1 : 0;
    const endX = isTradeWind ? -1 : N;
    const stepX = isTradeWind ? -1 : 1;

    for (let ix = startX; ix !== endX; ix += stepX) {
      const idx = rowOff + ix;
      const h = elev[idx];
      if (h <= ROGUE_WATER_LEVEL) {
        // Evaporative recharge over oceans & inland seas!
        airMoist = Math.min(1.0, airMoist + (h < -3.0 ? 0.14 : 0.09));
        moistRaw[idx] = 0.88;
        prevElev = 0;
      } else {
        const uphill = Math.max(0, h - prevElev);
        // Only genuine hills/mountain barriers (h > 10u, uphill > 1.2u) trigger orographic rain-shadow depletion;
        // gentle lowland plains allow humid maritime winds to nourish coastal & inland temperate forests!
        const isMountainBarrier = smoothstep(10.0, 26.0, h) * smoothstep(1.2, 5.5, uphill);
        const orographicDump = Math.min(
          airMoist * 0.65,
          isMountainBarrier * (0.18 + uphill * 0.025) + smoothstep(24.0, 65.0, h) * 0.045,
        );
        const precipBase = airMoist * (0.72 + tropicalWet * 0.28) * (1.0 - subtropicalDry * 0.56);
        const localRain = clamp01(precipBase + orographicDump * 1.45);
        moistRaw[idx] = localRain;

        // Gradual continental drying across plains + sharp rain-shadow stripping behind mountain chains!
        const leewardDry = orographicDump * 0.85 + 0.0048 + subtropicalDry * 0.0065;
        airMoist = Math.max(0.10, airMoist - leewardDry);
        prevElev = h;
      }
    }
  }

  // Secondary cross-breeze blend (softens horizontal banding & adds realistic coastal maritime penetration)
  const moist = new Float32Array(total);
  const moistTmp = new Float32Array(total);
  // 3 passes of 3x3 box blur on moisture so rain shadows & humid fronts form silky geographical regions
  moist.set(moistRaw);
  for (let pass = 0; pass < 3; pass++) {
    for (let iz = 0; iz < N; iz++) {
      const r0 = Math.max(0, iz - 1) * N;
      const r1 = iz * N;
      const r2 = Math.min(N - 1, iz + 1) * N;
      for (let ix = 0; ix < N; ix++) {
        const x0 = Math.max(0, ix - 1);
        const x2 = Math.min(N - 1, ix + 1);
        moistTmp[r1 + ix] =
          (moist[r0 + x0] +
            moist[r0 + ix] +
            moist[r0 + x2] +
            moist[r1 + x0] +
            moist[r1 + ix] * 2 +
            moist[r1 + x2] +
            moist[r2 + x0] +
            moist[r2 + ix] +
            moist[r2 + x2]) *
          0.1;
      }
    }
    moist.set(moistTmp);
  }

  // Subtle macro-climate variability so biomes feel organic (never noisy blotches!)
  for (let iz = 0; iz < N; iz++) {
    const latFrac = iz / (N - 1);
    const rowOff = iz * N;
    for (let ix = 0; ix < N; ix++) {
      const nx = ix / (N - 1);
      const idx = rowOff + ix;
      const h = elev[idx];
      const latWarp = fbm2D(nx * 2.4 + 1.1, latFrac * 2.4 - 2.3, 2, seedInt + 409) * 0.08;
      // Smooth latitude curve: North = 0.04 (Polar Ice), Mid = 0.52 (Temperate), South = 0.92 (Tropical)
      const baseLatTemp = clamp01(0.04 + (latFrac + latWarp) * 0.94);
      // Adiabatic Altitude Lapse Rate: high mountains cool rapidly -> alpine snow peaks!
      const altCool = h > 0 ? clamp01(h / 74.0) * 0.68 : 0;
      // Ocean thermal inertia moderates coastal extremes
      const maritime = h <= 0 ? 0.22 : (1.0 - smoothstep(0.0, 0.22, cont[idx])) * 0.14;
      const rawT = baseLatTemp - altCool;
      temp[idx] = clamp01(rawT * (1.0 - maritime) + 0.48 * maritime);

      const mVar = fbm2D(nx * 3.1 - 4.7, latFrac * 3.1 + 5.2, 2, seedInt + 613) * 0.08;
      moist[idx] = clamp01(moist[idx] + mVar);
    }
  }

  // -------------------------------------------------------------------------
  // 5. GRAVITY-DRIVEN D8 RIVER FLOW ACCUMULATION & RIPARIAN HUMIDITY
  // -------------------------------------------------------------------------
  const landIndices: number[] = [];
  const flux = new Float32Array(total);
  for (let i = 0; i < total; i++) {
    if (elev[i] > ROGUE_WATER_LEVEL) {
      landIndices.push(i);
      // Rainfall + Alpine snowmelt feeds rivers!
      const snowmelt = elev[i] > 30 ? 0.55 : 0;
      flux[i] = Math.max(0.08, moist[i] * 1.15 + snowmelt);
    }
  }
  // Sort highest -> lowest by Priority-Flood filled elevation
  landIndices.sort((a, b) => filledElev[b] - filledElev[a]);

  for (let k = 0; k < landIndices.length; k++) {
    const u = landIndices[k];
    const v = drainTarget[u];
    if (v >= 0) {
      flux[v] += flux[u];
    }
  }

  // Riparian humidity boost: rivers irrigate adjacent banks (creates lush river valleys & desert oases!)
  const RIVER_FLUX_THRESHOLD = 28.0;
  for (let i = 0; i < total; i++) {
    if (elev[i] > 0 && flux[i] >= RIVER_FLUX_THRESHOLD) {
      const ix = i % N;
      const iz = (i - ix) / N;
      const boost = Math.min(0.32, Math.sqrt(flux[i] / RIVER_FLUX_THRESHOLD) * 0.14);
      for (let dz = -2; dz <= 2; dz++) {
        const zz = iz + dz;
        if (zz < 0 || zz >= N) continue;
        for (let dx = -2; dx <= 2; dx++) {
          const xx = ix + dx;
          if (xx < 0 || xx >= N) continue;
          const d = Math.hypot(dx, dz);
          if (d <= 2.3) {
            const j = zz * N + xx;
            moist[j] = clamp01(moist[j] + boost * (1 - d / 2.6));
          }
        }
      }
    }
  }

  // -------------------------------------------------------------------------
  // 6. SMART GEOGRAPHIC SPAWN ANCHOR (Center `(0, 0)` in an authentic dry spot!)
  // -------------------------------------------------------------------------
  let anchorGx = N * 0.5;
  let anchorGz = N * 0.5;
  let bestAnchorScore = -1e9;
  for (let iz = 24; iz < N - 24; iz += 2) {
    for (let ix = 24; ix < N - 24; ix += 2) {
      const idx = iz * N + ix;
      const h = elev[idx];
      // Must be comfortable dry land (not underwater, not steep alpine cliff, not mid-river)
      if (h < 1.3 || h > 15.5) continue;
      if (flux[idx] >= RIVER_FLUX_THRESHOLD * 0.6) continue;
      // Check local slope & ensure dry surroundings
      const hE = elev[idx + 1];
      const hW = elev[idx - 1];
      const hS = elev[idx + N];
      const hN = elev[idx - N];
      if (Math.min(hE, hW, hS, hN) < 0.35) continue;
      const slope = Math.max(Math.abs(hE - h), Math.abs(hW - h), Math.abs(hS - h), Math.abs(hN - h));
      if (slope > 5.0) continue;

      const pb = classifyRoguePhysicalBiome(h, temp[idx], moist[idx], volc[idx], cont[idx]);
      const gb = physicalBiomeToGameBiome(pb);
      let score = 0;

      // Prefer matching the rolled gameplay biome authentically!
      if (preferredBiome) {
        if (gb === preferredBiome) score += 26;
        else if (preferredBiome === 'storm_coast' && cont[idx] < 0.24) score += 22;
        else if (preferredBiome === 'cinnabar_isle' && volc[idx] > 0.38) score += 24;
      }

      // Bonus for scenic proximity to BOTH a river AND ocean/mountains within ~12-30 cells!
      let hasNearRiver = false;
      let hasNearCoast = false;
      let hasNearMtn = false;
      for (let sr = -18; sr <= 18; sr += 6) {
        const rz = iz + sr;
        if (rz < 2 || rz >= N - 2) continue;
        for (let sc = -18; sc <= 18; sc += 6) {
          const rx = ix + sc;
          if (rx < 2 || rx >= N - 2) continue;
          const sIdx = rz * N + rx;
          if (flux[sIdx] >= RIVER_FLUX_THRESHOLD) hasNearRiver = true;
          if (elev[sIdx] < -1.0) hasNearCoast = true;
          if (elev[sIdx] > 32.0) hasNearMtn = true;
        }
      }
      if (hasNearRiver) score += 7;
      if (hasNearCoast) score += preferredBiome === 'storm_coast' ? 14 : 6;
      if (hasNearMtn) score += preferredBiome === 'sky_glacier' ? 10 : 5;
      // Slight preference toward central landmass (not edge of world) + gentle terrain
      score -= Math.hypot(ix - N * 0.5, iz - N * 0.5) * 0.05;
      score -= slope * 1.4;
      score += hash2DSeeded(ix, iz, seedInt + 777) * 2.5;

      if (score > bestAnchorScore) {
        bestAnchorScore = score;
        anchorGx = ix;
        anchorGz = iz;
      }
    }
  }
  const anchorX = (anchorGx - N * 0.5) * ROGUE_CELL_SIZE;
  const anchorZ = (anchorGz - N * 0.5) * ROGUE_CELL_SIZE;

  // -------------------------------------------------------------------------
  // 7. SMOOTHED VECTOR RIVER EXTRACTION + O(1) SPATIAL INDEX
  // -------------------------------------------------------------------------
  // Compute smoothed world-space positions for river nodes (prevents 45/90 deg grid stair-steps!)
  const nodePosX = new Float32Array(total);
  const nodePosZ = new Float32Array(total);
  const isRiverNode = new Uint8Array(total);
  for (let i = 0; i < total; i++) {
    const ix = i % N;
    const iz = (i - ix) / N;
    const baseWx = (ix - N * 0.5) * ROGUE_CELL_SIZE - anchorX;
    const baseWz = (iz - N * 0.5) * ROGUE_CELL_SIZE - anchorZ;
    // Organic meander jitter per cell
    const jx = fbm2D(ix * 0.24 + 3.1, iz * 0.24 - 1.9, 2, seedInt + 1409) * ROGUE_CELL_SIZE * 0.42;
    const jz = fbm2D(ix * 0.24 - 5.3, iz * 0.24 + 4.2, 2, seedInt + 1511) * ROGUE_CELL_SIZE * 0.42;
    nodePosX[i] = baseWx + jx;
    nodePosZ[i] = baseWz + jz;
    if (elev[i] > ROGUE_WATER_LEVEL && flux[i] >= RIVER_FLUX_THRESHOLD) {
      isRiverNode[i] = 1;
    }
  }

  // Laplacian polyline smoothing (2 passes) along upstream -> node -> downstream river chains!
  const upstreamMain = new Int32Array(total).fill(-1);
  for (let i = 0; i < total; i++) {
    if (!isRiverNode[i]) continue;
    const v = drainTarget[i];
    if (v >= 0 && (upstreamMain[v] < 0 || flux[i] > flux[upstreamMain[v]])) {
      upstreamMain[v] = i;
    }
  }
  const smoothX = new Float32Array(nodePosX);
  const smoothZ = new Float32Array(nodePosZ);
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < total; i++) {
      if (!isRiverNode[i]) continue;
      const dn = drainTarget[i];
      const up = upstreamMain[i];
      if (dn >= 0 && up >= 0) {
        smoothX[i] = nodePosX[i] * 0.5 + (nodePosX[up] + nodePosX[dn]) * 0.25;
        smoothZ[i] = nodePosZ[i] * 0.5 + (nodePosZ[up] + nodePosZ[dn]) * 0.25;
      }
    }
    nodePosX.set(smoothX);
    nodePosZ.set(smoothZ);
  }

  const riverSegments: RogueRiverSegment[] = [];
  const riverWidthFor = (f: number, cellElev: number): number => {
    const base = 3.8 + Math.sqrt(Math.max(0, f - RIVER_FLUX_THRESHOLD + 12)) * 0.62;
    // Broaden gracefully into wide river estuaries right as the river approaches sea level!
    const estuaryBoost = 1.0 + (1.0 - smoothstep(0.0, 5.5, cellElev)) * 0.72;
    return Math.min(28.0, base * estuaryBoost);
  };

  for (let i = 0; i < total; i++) {
    if (!isRiverNode[i]) continue;
    const v = drainTarget[i];
    if (v < 0) continue;
    // Skip carving rivers directly across extreme 60m+ summits (headwaters start below alpine peaks)
    if (elev[i] > 52 && flux[i] < RIVER_FLUX_THRESHOLD * 2.2) continue;

    const hw1 = riverWidthFor(flux[i], elev[i]);
    const hw2 = riverWidthFor(Math.max(flux[i], flux[v]), Math.max(0, elev[v]));
    const depth = Math.min(3.6, 1.55 + Math.sqrt(flux[i]) * 0.045);

    riverSegments.push({
      x1: nodePosX[i],
      z1: nodePosZ[i],
      x2: nodePosX[v],
      z2: nodePosZ[v],
      halfWidth1: hw1,
      halfWidth2: hw2,
      depth,
    });
  }

  // Insert smoothed river segments into a flat O(1) spatial hash grid (aligned with N x N macro grid)
  const riverCellHead = new Int32Array(total).fill(-1);
  const segNodeSegList: number[] = [];
  const segNodeNextList: number[] = [];

  for (let si = 0; si < riverSegments.length; si++) {
    const seg = riverSegments[si];
    const pad = Math.max(seg.halfWidth1, seg.halfWidth2) * 2.8 + 26;
    const minGx = Math.max(0, Math.floor((Math.min(seg.x1, seg.x2) - pad + anchorX) / ROGUE_CELL_SIZE + N * 0.5));
    const maxGx = Math.min(N - 1, Math.floor((Math.max(seg.x1, seg.x2) + pad + anchorX) / ROGUE_CELL_SIZE + N * 0.5));
    const minGz = Math.max(0, Math.floor((Math.min(seg.z1, seg.z2) - pad + anchorZ) / ROGUE_CELL_SIZE + N * 0.5));
    const maxGz = Math.min(N - 1, Math.floor((Math.max(seg.z1, seg.z2) + pad + anchorZ) / ROGUE_CELL_SIZE + N * 0.5));
    for (let gz = minGz; gz <= maxGz; gz++) {
      const rOff = gz * N;
      for (let gx = minGx; gx <= maxGx; gx++) {
        const cIdx = rOff + gx;
        const nodeIdx = segNodeSegList.length;
        segNodeSegList.push(si);
        segNodeNextList.push(riverCellHead[cIdx]);
        riverCellHead[cIdx] = nodeIdx;
      }
    }
  }
  const riverNodeSeg = new Int32Array(segNodeSegList);
  const riverNodeNext = new Int32Array(segNodeNextList);

  // -------------------------------------------------------------------------
  // 8. PACK 256x256 RGBA CLIMATE DATA TEXTURE + DISCOVER LANDMARKS & STATS
  // -------------------------------------------------------------------------
  const climateRgba = new Uint8Array(total * 4);
  let oceanCells = 0;
  let mountainCells = 0;
  let maxElevation = -999;
  let minElevation = 999;
  const biomeCounts: Partial<Record<RoguePhysicalBiomeId, number>> = {};

  for (let i = 0; i < total; i++) {
    const h = elev[i];
    if (h < ROGUE_WATER_LEVEL) oceanCells++;
    if (h >= 24.0) mountainCells++;
    if (h > maxElevation) maxElevation = h;
    if (h < minElevation) minElevation = h;

    const pb = classifyRoguePhysicalBiome(
      h,
      temp[i],
      moist[i],
      volc[i],
      cont[i],
      Boolean(isRiverNode[i]),
      lakeDepth[i] > 0.85,
    );
    biomeCounts[pb] = (biomeCounts[pb] ?? 0) + 1;

    const p4 = i * 4;
    climateRgba[p4] = Math.round(clamp01(temp[i]) * 255);
    climateRgba[p4 + 1] = Math.round(clamp01(moist[i]) * 255);
    climateRgba[p4 + 2] = Math.round(clamp01(volc[i]) * 255);
    climateRgba[p4 + 3] = Math.round(clamp01((cont[i] + 1.0) * 0.5) * 255);
  }

  // Discover real geographic landmarks (highest peaks, major river mouths, volcanic calderas, inland lakes)
  const landmarks: RogueWorldLandmark[] = [];
  const addUniqueLandmark = (lm: RogueWorldLandmark, minSpacing: number) => {
    if (landmarks.some((o) => o.kind === lm.kind && Math.hypot(o.x - lm.x, o.z - lm.z) < minSpacing)) return;
    landmarks.push(lm);
  };

  // Top mountain peaks
  const peakNames = ['苍穹主峰', '寒脊雪山', '断云山脉', '星辉绝岭'];
  for (let k = 0; k < landIndices.length && landmarks.filter((l) => l.kind === 'peak').length < 4; k++) {
    const idx = landIndices[k];
    if (elev[idx] < 36) break;
    const ix = idx % N;
    const iz = (idx - ix) / N;
    const wx = Math.round((ix - N * 0.5) * ROGUE_CELL_SIZE - anchorX);
    const wz = Math.round((iz - N * 0.5) * ROGUE_CELL_SIZE - anchorZ);
    const count = landmarks.filter((l) => l.kind === 'peak').length;
    addUniqueLandmark(
      { id: `peak_${count}`, kind: 'peak', label: peakNames[count] ?? '高山峻岭', x: wx, z: wz, elev: elev[idx] },
      780,
    );
  }

  // Major river estuaries (highest flux cells touching the ocean!)
  const estuaryCands: { idx: number; f: number }[] = [];
  for (let i = 0; i < total; i++) {
    if (!isRiverNode[i]) continue;
    const v = drainTarget[i];
    if (v >= 0 && elev[v] <= ROGUE_WATER_LEVEL && flux[i] >= RIVER_FLUX_THRESHOLD * 1.4) {
      estuaryCands.push({ idx: i, f: flux[i] });
    }
  }
  estuaryCands.sort((a, b) => b.f - a.f);
  const estuaryNames = ['奔涌大河口', '碧波三角洲', '潮汐入海湾', '青川河口'];
  for (const ec of estuaryCands) {
    if (landmarks.filter((l) => l.kind === 'estuary').length >= 4) break;
    const ix = ec.idx % N;
    const iz = (ec.idx - ix) / N;
    const wx = Math.round((ix - N * 0.5) * ROGUE_CELL_SIZE - anchorX);
    const wz = Math.round((iz - N * 0.5) * ROGUE_CELL_SIZE - anchorZ);
    const count = landmarks.filter((l) => l.kind === 'estuary').length;
    addUniqueLandmark(
      { id: `estuary_${count}`, kind: 'estuary', label: estuaryNames[count] ?? '河口湾', x: wx, z: wz, elev: 0 },
      620,
    );
  }

  // Volcanic calderas
  const volcNames = ['红莲火山口', '熔岩岛弧'];
  for (let i = 0; i < total; i += 3) {
    if (landmarks.filter((l) => l.kind === 'volcano').length >= 2) break;
    if (volc[i] > 0.72 && elev[i] > 6) {
      const ix = i % N;
      const iz = (i - ix) / N;
      const wx = Math.round((ix - N * 0.5) * ROGUE_CELL_SIZE - anchorX);
      const wz = Math.round((iz - N * 0.5) * ROGUE_CELL_SIZE - anchorZ);
      const count = landmarks.filter((l) => l.kind === 'volcano').length;
      addUniqueLandmark(
        { id: `volcano_${count}`, kind: 'volcano', label: volcNames[count] ?? '活火山口', x: wx, z: wz, elev: elev[i] },
        680,
      );
    }
  }

  // Inland lakes (deep basins)
  const lakeNames = ['镜湖水域', '翠谷明湖', '静谧内湖'];
  for (let i = 0; i < total; i += 4) {
    if (landmarks.filter((l) => l.kind === 'lake').length >= 3) break;
    if (elev[i] < -0.4 && cont[i] > 0.14) {
      const ix = i % N;
      const iz = (i - ix) / N;
      const wx = Math.round((ix - N * 0.5) * ROGUE_CELL_SIZE - anchorX);
      const wz = Math.round((iz - N * 0.5) * ROGUE_CELL_SIZE - anchorZ);
      const count = landmarks.filter((l) => l.kind === 'lake').length;
      addUniqueLandmark(
        { id: `rlake_${count}`, kind: 'lake', label: lakeNames[count] ?? '内陆湖泊', x: wx, z: wz, elev: elev[i] },
        560,
      );
    }
  }

  return {
    seedKey: `${ox}:${oz}:${preferredBiome ?? 'auto'}`,
    seedInt,
    preferredBiome,
    gridN: N,
    cellSize: ROGUE_CELL_SIZE,
    anchorX,
    anchorZ,
    elev,
    cont,
    temp,
    moist,
    volc,
    flux,
    lakeDepth,
    riverSegments,
    riverCellHead,
    riverNodeSeg,
    riverNodeNext,
    climateRgba,
    climateTex: null,
    landmarks,
    stats: {
      oceanFraction: oceanCells / total,
      mountainFraction: mountainCells / total,
      riverSegmentCount: riverSegments.length,
      maxElevation,
      minElevation,
      biomeCounts,
    },
  };
}

// ============================================================================
// FAST O(1) RUNTIME SAMPLING (HEIGHT + CLIMATE + RIVER MASK + GPU TEXTURE)
// ============================================================================
function bilerpField(field: Float32Array, N: number, gx: number, gz: number): number {
  const cx = Math.max(0, Math.min(N - 1.001, gx));
  const cz = Math.max(0, Math.min(N - 1.001, gz));
  const x0 = Math.floor(cx);
  const z0 = Math.floor(cz);
  const fx = cx - x0;
  const fz = cz - z0;
  const r0 = z0 * N + x0;
  const r1 = r0 + N;
  const v00 = field[r0];
  const v10 = field[r0 + 1];
  const v01 = field[r1];
  const v11 = field[r1 + 1];
  return (v00 + (v10 - v00) * fx) * (1 - fz) + (v01 + (v11 - v01) * fx) * fz;
}

export interface RogueSample3D {
  elev: number;
  temp: number;
  moist: number;
  volc: number;
  cont: number;
  isRiver: boolean;
  isLake: boolean;
  physicalBiome: RoguePhysicalBiomeId;
  gameBiome: BiomeId;
}

/** Fast O(1) world-space elevation + smoothed vector river carving for 3D chunks & physics */
export function sampleRogueHeight3D(world: RogueWorldMap, wx: number, wz: number): number {
  const N = world.gridN;
  const gx = (wx + world.anchorX) / world.cellSize + N * 0.5;
  const gz = (wz + world.anchorZ) / world.cellSize + N * 0.5;

  // Beyond the 8,192u world atlas -> seamless open deep ocean horizon!
  if (gx <= 0.5 || gx >= N - 1.5 || gz <= 0.5 || gz >= N - 1.5) {
    const outX = Math.max(0, 0.5 - gx, gx - (N - 1.5));
    const outZ = Math.max(0, 0.5 - gz, gz - (N - 1.5));
    const edgeElev = bilerpField(world.elev, N, gx, gz);
    const fade = smoothstep(0.0, 4.0, Math.hypot(outX, outZ));
    return edgeElev * (1 - fade) + -12.5 * fade;
  }

  let h = bilerpField(world.elev, N, gx, gz);

  // Add fine-scale sub-cell micro-relief so 3D walking ground, coastlines & mountain crags look razor-detailed!
  const ax = wx + world.anchorX;
  const az = wz + world.anchorZ;
  if (h > -2.5) {
    const detail = fbm2D(ax * 0.022 + 3.7, az * 0.022 - 2.9, 3, world.seedInt + 2027);
    const mtnAmp = 1.0 + smoothstep(14.0, 52.0, h) * 3.4;
    const coastFade = smoothstep(-2.5, 1.8, h);
    h += detail * 1.15 * mtnAmp * coastFade;
  }

  // O(1) Vector River Channel & Scenic Canyon/Floodplain Carving!
  const cellX = Math.max(0, Math.min(N - 1, Math.floor(gx)));
  const cellZ = Math.max(0, Math.min(N - 1, Math.floor(gz)));
  let node = world.riverCellHead[cellZ * N + cellX];
  if (node !== -1) {
    let bestRiverCarve = 0;
    let bestValleyBlend = 0;
    let bestTargetBedY = -2.0;

    while (node !== -1) {
      const seg = world.riverSegments[world.riverNodeSeg[node]];
      const vx = seg.x2 - seg.x1;
      const vz = seg.z2 - seg.z1;
      const lenSq = vx * vx + vz * vz;
      const t = lenSq > 1e-4 ? clamp01(((wx - seg.x1) * vx + (wz - seg.z1) * vz) / lenSq) : 0;
      const qx = seg.x1 + vx * t;
      const qz = seg.z1 + vz * t;
      const d = Math.hypot(wx - qx, wz - qz);
      const hw = seg.halfWidth1 + (seg.halfWidth2 - seg.halfWidth1) * t;
      const valleyHalfW = hw * 2.5 + Math.min(44.0, Math.max(0, h) * 1.35);

      if (d < valleyHalfW) {
        const vBlend = 1.0 - smoothstep(hw * 0.92, valleyHalfW, d);
        if (vBlend > bestValleyBlend) bestValleyBlend = vBlend;
        if (d < hw * 1.12) {
          const cBlend = 1.0 - smoothstep(hw * 0.25, hw * 1.12, d);
          if (cBlend > bestRiverCarve) {
            bestRiverCarve = cBlend;
            bestTargetBedY = -seg.depth;
          }
        }
      }
      node = world.riverNodeNext[node];
    }

    if (bestValleyBlend > 0) {
      // Gently slope banks & mountain gorges down toward river bank elevation (+0.35u)
      const bankTarget = Math.min(h, 0.35);
      h = h * (1 - bestValleyBlend * 0.92) + bankTarget * (bestValleyBlend * 0.92);
    }
    if (bestRiverCarve > 0) {
      // Carve crisp water-filled riverbed channel below WATER_LEVEL_3D!
      h = Math.min(h, h * (1 - bestRiverCarve) + bestTargetBedY * bestRiverCarve);
    }
  }

  // Tiny micro-safety cushion right at spawn `(0, 0)` so feet are never wet even from micro-noise
  const spawnD = Math.hypot(wx, wz);
  if (spawnD < 14 && h < 0.55) {
    const safeT = 1.0 - smoothstep(6.0, 14.0, spawnD);
    h = h * (1 - safeT) + Math.max(h, 0.65) * safeT;
  }

  return h;
}

/** Full O(1) physical geography + climate + biome sample at `(wx, wz)` */
export function sampleRogueGeography3D(world: RogueWorldMap, wx: number, wz: number): RogueSample3D {
  const N = world.gridN;
  const gx = (wx + world.anchorX) / world.cellSize + N * 0.5;
  const gz = (wz + world.anchorZ) / world.cellSize + N * 0.5;
  const elev = sampleRogueHeight3D(world, wx, wz);

  if (gx <= 0.5 || gx >= N - 1.5 || gz <= 0.5 || gz >= N - 1.5) {
    return {
      elev,
      temp: 0.45,
      moist: 0.9,
      volc: 0,
      cont: -0.95,
      isRiver: false,
      isLake: false,
      physicalBiome: 'deep_ocean',
      gameBiome: 'storm_coast',
    };
  }

  const macroElev = bilerpField(world.elev, N, gx, gz);
  const baseTemp = bilerpField(world.temp, N, gx, gz);
  const moist = bilerpField(world.moist, N, gx, gz);
  const volc = bilerpField(world.volc, N, gx, gz);
  const cont = bilerpField(world.cont, N, gx, gz);
  // Refine temperature with exact micro-height difference (keeps snowlines crisp on peaks!)
  const temp = clamp01(baseTemp - (elev - macroElev) * 0.0085);

  const isRiver = elev < ROGUE_WATER_LEVEL && macroElev > 0.25 && cont > -0.02;
  const isLake = elev < ROGUE_WATER_LEVEL && !isRiver && cont > 0.14;
  const physicalBiome = classifyRoguePhysicalBiome(elev, temp, moist, volc, cont, isRiver, isLake);

  return {
    elev,
    temp,
    moist,
    volc,
    cont,
    isRiver,
    isLake,
    physicalBiome,
    gameBiome: physicalBiomeToGameBiome(physicalBiome),
  };
}

/** Returns (and lazily creates) the 256x256 RGBA DataTexture for the 3D terrain shader */
export function getRogueClimateTexture3D(world: RogueWorldMap): THREE.DataTexture {
  if (!world.climateTex) {
    const tex = new THREE.DataTexture(world.climateRgba, world.gridN, world.gridN, THREE.RGBAFormat);
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearFilter;
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.flipY = false;
    tex.needsUpdate = true;
    world.climateTex = tex;
  }
  return world.climateTex;
}

/** Returns shader uniform vec4 `(originX, originZ, invSpanX, invSpanZ)` mapping world `(wx, wz)` -> climate UV */
export function getRogueClimateUvBounds3D(world: RogueWorldMap): [number, number, number, number] {
  const minX = -ROGUE_HALF_SPAN - world.anchorX - world.cellSize * 0.5;
  const minZ = -ROGUE_HALF_SPAN - world.anchorZ - world.cellSize * 0.5;
  const invSpan = 1.0 / ROGUE_WORLD_SPAN;
  return [minX, minZ, invSpan, invSpan];
}

// Module-level active rogue world map singleton (zero circular deps across tactics/shader/map!)
let activeRogueWorldMap: RogueWorldMap | null = null;

export function getActiveRogueWorldMap3D(): RogueWorldMap | null {
  return activeRogueWorldMap;
}

export function setActiveRogueWorldMap3D(world: RogueWorldMap | null): void {
  if (activeRogueWorldMap && activeRogueWorldMap !== world && activeRogueWorldMap.climateTex) {
    activeRogueWorldMap.climateTex.dispose();
    activeRogueWorldMap.climateTex = null;
  }
  activeRogueWorldMap = world;
}
