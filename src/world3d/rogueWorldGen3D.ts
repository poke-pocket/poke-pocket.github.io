import * as THREE from 'three';
import type { BiomeId } from '../data/textures3d/biomePalettesAndWater';

/**
 * Infinite Physically Realistic Procedural World Generator for Random Adventure Mode (`随机冒险模式`):
 *
 * Unlike finite island generators, this engine spans a **truly infinite seamless world `(-∞, +∞)²`**:
 *  1. Infinite Tectonic Plates (Deterministic 3x3 Voronoi cell search at 2,048u plate scale with
 *     organic 3-octave domain warping + drift vectors — ZERO island borders, ZERO repetition!):
 *     -> Endless continents, ocean basins, straits, continental shelves, coastal cordilleras,
 *        continent-continent alpine mountain ranges (up to ~94u), and subduction volcanic island arcs!
 *  2. Infinite Planetary Climate Bands + Adiabatic Altitude Lapse Rate:
 *     -> Smooth planetary latitude wave (North Polar -> Temperate -> Subtropical -> Tropical -> cycling
 *        smoothly across infinite travel!) + high-altitude snow peaks at ANY latitude!
 *  3. On-Demand Streamed Infinite Hydrological Super-Tiles (4,096u core + 512u overlap halo = 160x160):
 *     -> Each visited 4km x 4km region runs Barnes (2014) Priority-Flood depression filling,
 *        Prevailing Wind Orographic Rain-Shadow advection, D8 River Flow Accumulation, riparian
 *        bank irrigation, Laplacian-smoothed vector river polylines, and geographic landmarks!
 *     -> LRU-cached (up to 24 tiles) with bit-for-bit identical macro terrain across seams.
 *  4. Dynamic Sliding-Window 256x256 RGBA GPU Climate DataTexture:
 *     -> Automatically re-centers on the player whenever they travel > 1,200u, so 3D ground biomes,
 *        flora, wild Pokémon spawns, and the infinite 2D Topographic World Map match 100% forever!
 */

export const ROGUE_GRID_N = 256;
export const ROGUE_CELL_SIZE = 32; // 256 * 32 = 8,192u sliding climate window
export const ROGUE_WORLD_SPAN = ROGUE_GRID_N * ROGUE_CELL_SIZE;
export const ROGUE_HALF_SPAN = ROGUE_WORLD_SPAN * 0.5;
export const ROGUE_WATER_LEVEL = 0.0;

// Infinite streamed hydrology super-tile parameters (4,096u core + 512u halo on each side -> 160x160 grid!)
export const ROGUE_TILE_CELL = 32;
export const ROGUE_TILE_CORE_CELLS = 128;
export const ROGUE_TILE_HALO_CELLS = 16;
export const ROGUE_TILE_N = ROGUE_TILE_CORE_CELLS + ROGUE_TILE_HALO_CELLS * 2; // 160
export const ROGUE_TILE_CORE_SPAN = ROGUE_TILE_CORE_CELLS * ROGUE_TILE_CELL; // 4,096 world units
const MAX_CACHED_HYDRO_TILES = 36;
const PLATE_CELL_SIZE = 2048;
const RIVER_FLUX_THRESHOLD = 42.0;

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

export interface RogueHydroTile {
  key: string;
  tx: number;
  tz: number;
  originAx: number; // tx * ROGUE_TILE_CORE_SPAN
  originAz: number; // tz * ROGUE_TILE_CORE_SPAN
  elev: Float32Array;
  cont: Float32Array;
  temp: Float32Array;
  moist: Float32Array;
  volc: Float32Array;
  flux: Float32Array;
  lakeDepth: Float32Array;
  riverSegments: RogueRiverSegment[];
  riverCellHead: Int32Array;
  riverNodeSeg: Int32Array;
  riverNodeNext: Int32Array;
  landmarks: RogueWorldLandmark[];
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
  /** Current world-space center of the 256x256 sliding GPU climate DataTexture */
  texCenterX: number;
  texCenterZ: number;
  /** Initial 8,192u snapshot fields around spawn (kept for diagnostics & unit tests) */
  elev: Float32Array;
  cont: Float32Array;
  temp: Float32Array;
  moist: Float32Array;
  volc: Float32Array;
  flux: Float32Array;
  lakeDepth: Float32Array;
  riverSegments: RogueRiverSegment[];
  /** On-demand LRU cache of infinite streamed hydrology super-tiles */
  tileCache: Map<string, RogueHydroTile>;
  /** Packed RGBA Uint8Array (256x256x4) for GPU DataTexture: R=temp, G=moist, B=volc, A=cont01 */
  climateRgba: Uint8Array;
  /** Lazily created Three.js DataTexture */
  climateTex: THREE.DataTexture | null;
  /** Initial geographic landmarks near spawn */
  landmarks: RogueWorldLandmark[];
  /** Diagnostic summary statistics for initial 8,192u region */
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
// INFINITE ANALYTICAL TECTONIC + PLANETARY CLIMATE FIELD (`(-∞, +∞)²`)
// ============================================================================
interface MacroSample {
  elev: number;
  cont: number;
  volc: number;
  temp: number;
  baseMoist: number;
  latFrac: number;
}

/**
 * Pure analytical infinite tectonic plate & planetary climate evaluation for ANY `(ax, az) ∈ ℝ²`.
 * Zero island border, zero wrapping/repetition, C¹-continuous everywhere!
 */
function evaluateInfiniteRogueMacro(ax: number, az: number, seedInt: number): MacroSample {
  const sWarp = seedInt + 17;
  const sCont = seedInt + 109;
  const sEros = seedInt + 257;
  const sRidge = seedInt + 503;
  const sDetail = seedInt + 821;
  const sVolc = seedInt + 1229;

  // Normalized world units matching our original 8,192u continent/mountain wavelengths
  const nx = ax / ROGUE_WORLD_SPAN;
  const nz = az / ROGUE_WORLD_SPAN;

  // 1. Domain-warped infinite Voronoi tectonic plates (PLATE_CELL_SIZE = 2,048u)
  const warpX = fbm2D(nx * 4.0 + 2.3, nz * 4.0 - 1.7, 3, sWarp) * 680.0;
  const warpZ = fbm2D(nx * 4.0 - 6.1, nz * 4.0 + 4.9, 3, sWarp + 31) * 680.0;
  const wx = ax + warpX;
  const wz = az + warpZ;

  const cx = Math.floor(wx / PLATE_CELL_SIZE);
  const cz = Math.floor(wz / PLATE_CELL_SIZE);

  let bestD1 = 1e18;
  let bestD2 = 1e18;
  let p1X = 0;
  let p1Z = 0;
  let p1Vx = 0;
  let p1Vz = 0;
  let p1Cont = false;
  let p1Base = 0;

  let p2X = 0;
  let p2Z = 0;
  let p2Vx = 0;
  let p2Vz = 0;
  let p2Cont = false;
  let p2Base = 0;

  for (let dz = -1; dz <= 1; dz++) {
    const gz = cz + dz;
    for (let dx = -1; dx <= 1; dx++) {
      const gx = cx + dx;
      const rx = hash2DSeeded(gx, gz, seedInt + 11);
      const rz = hash2DSeeded(gx, gz, seedInt + 29);
      const px = (gx + 0.16 + rx * 0.68) * PLATE_CELL_SIZE;
      const pz = (gz + 0.16 + rz * 0.68) * PLATE_CELL_SIZE;
      const ddx = wx - px;
      const ddz = wz - pz;
      const dSq = ddx * ddx + ddz * ddz;
      if (dSq < bestD2) {
        const ang = hash2DSeeded(gx, gz, seedInt + 47) * Math.PI * 2;
        const spd = 0.45 + hash2DSeeded(gx, gz, seedInt + 73) * 0.55;
        // ~58% continental plates & ~42% oceanic plates across the ENTIRE infinite world!
        const isCont = hash2DSeeded(gx, gz, seedInt + 97) < 0.58;
        const hRoll = hash2DSeeded(gx, gz, seedInt + 131);
        const baseH = isCont ? 0.28 + hRoll * 0.36 : -0.78 - hRoll * 0.26;
        if (dSq < bestD1) {
          bestD2 = bestD1;
          p2X = p1X;
          p2Z = p1Z;
          p2Vx = p1Vx;
          p2Vz = p1Vz;
          p2Cont = p1Cont;
          p2Base = p1Base;

          bestD1 = dSq;
          p1X = px;
          p1Z = pz;
          p1Vx = Math.cos(ang) * spd;
          p1Vz = Math.sin(ang) * spd;
          p1Cont = isCont;
          p1Base = baseH;
        } else {
          bestD2 = dSq;
          p2X = px;
          p2Z = pz;
          p2Vx = Math.cos(ang) * spd;
          p2Vz = Math.sin(ang) * spd;
          p2Cont = isCont;
          p2Base = baseH;
        }
      }
    }
  }

  const d1 = Math.sqrt(bestD1);
  const d2 = Math.sqrt(bestD2);
  const bDist = (d2 - d1) / PLATE_CELL_SIZE; // 0 right on tectonic fault boundary

  // Softly blend continentalness across passive plate margins
  const blendT = smoothstep(0.0, 0.34, bDist);
  const plateCont = p1Base * (0.5 + 0.5 * blendT) + p2Base * (0.5 - 0.5 * blendT);

  // Multi-scale fractal continental noise (creates bays, peninsulas, straits & archipelagos everywhere!)
  const contNoise = fbm2D(nx * 5.0 + 7.1, nz * 5.0 - 4.3, 4, sCont);
  const islandNoise = fbm2D(nx * 14.0 - 3.2, nz * 14.0 + 8.6, 3, sCont + 71);
  let cVal = plateCont + contNoise * 0.44 + islandNoise * 0.14;

  // Tectonic boundary stress (convergence > 0 = collision/subduction, < 0 = rift)
  const dirX = p2X - p1X;
  const dirZ = p2Z - p1Z;
  const dirLen = Math.hypot(dirX, dirZ) || 1;
  const convergence = ((p1Vx - p2Vx) * dirX + (p1Vz - p2Vz) * dirZ) / dirLen;

  const beltMask = 1.0 - smoothstep(0.0, 0.34, bDist);
  const narrowBelt = 1.0 - smoothstep(0.0, 0.17, bDist);

  const wnx = wx / ROGUE_WORLD_SPAN;
  const wnz = wz / ROGUE_WORLD_SPAN;
  const ridgeVal = ridgedFbm2D(wnx * 9.5 + 4.1, wnz * 9.5 - 6.7, 4, sRidge);
  const spineVal = ridgedFbm2D(wnx * 4.8 - 11.2, wnz * 4.8 + 9.4, 3, sRidge + 43);

  let tectonicLift = 0;
  let volcanoVal = 0;

  if (p1Cont && p2Cont) {
    // Continent-Continent collision -> Towering Alpine / Himalayan Mountain Ranges!
    const coll = Math.max(0.28, convergence * 0.92 + 0.36);
    tectonicLift = beltMask * coll * (0.50 + ridgeVal * 0.96 + spineVal * 0.46);
  } else if (p1Cont !== p2Cont) {
    // Ocean-Continent subduction -> Coastal Cordilleras + Subduction Volcanic Arc!
    const sub = Math.max(0.22, convergence * 0.85 + 0.25);
    const onLandSide = p1Cont ? 1.0 : 0.35;
    tectonicLift = beltMask * sub * onLandSide * (0.36 + ridgeVal * 0.78);
    const volcHotspot = ridgedFbm2D(wnx * 13.0 + 3.4, wnz * 13.0 - 5.2, 3, sVolc);
    volcanoVal = narrowBelt * sub * smoothstep(0.44, 0.78, volcHotspot) * onLandSide;
  } else if (convergence > 0.06) {
    // Ocean-Ocean subduction -> Curved Volcanic Island Arcs & Archipelagos!
    const arcNoise = ridgedFbm2D(wnx * 12.5 - 8.1, wnz * 12.5 + 3.9, 3, sVolc + 19);
    const islandArc = narrowBelt * smoothstep(0.40, 0.74, arcNoise) * (0.45 + convergence * 0.65);
    cVal += islandArc * 0.95;
    tectonicLift += islandArc * 0.40;
    volcanoVal = Math.max(volcanoVal, islandArc * smoothstep(0.52, 0.82, arcNoise) * 1.18);
  }

  // Secondary intraplate mountain ridges (gives broad continents realistic interior mountain chains!)
  const erosion = clamp01(0.5 + fbm2D(nx * 4.6 + 15.2, nz * 4.6 - 12.8, 3, sEros) * 0.85);
  const inlandMask = smoothstep(0.14, 0.55, cVal);
  const intraplateMtn = inlandMask * (1.0 - smoothstep(0.18, 0.58, erosion)) * smoothstep(0.36, 0.82, spineVal);
  const mtnTotal = clamp01(tectonicLift * 0.84 + intraplateMtn * 0.68);
  const volc = clamp01(volcanoVal);

  // Minecraft 1.18+ Spline-inspired Elevation Mapping:
  let h: number;
  if (cVal < 0) {
    const shelfT = smoothstep(0.0, -0.22, cVal);
    const abyssT = smoothstep(-0.18, -0.88, cVal);
    h = -(shelfT * 3.4 + abyssT * 11.2) + fbm2D(nx * 16.0, nz * 16.0, 2, sDetail) * 0.6;
  } else {
    const coastRise = Math.pow(cVal, 1.18) * 10.5;
    const hillNoise = fbm2D(nx * 14.0 + 4.4, nz * 14.0 - 7.7, 3, sDetail);
    const hillAmp = (1.0 - erosion * 0.62) * (1.8 + inlandMask * 5.2);
    const plainHills = coastRise + hillNoise * hillAmp;

    const peakShape = Math.pow(mtnTotal, 1.38) * (44.0 + ridgeVal * 52.0);
    const volcCone = volc > 0.45 ? Math.pow(volc, 1.5) * 28.0 : 0;

    const basinNoise = fbm2D(nx * 9.2 - 5.1, nz * 9.2 + 11.3, 3, sDetail + 59);
    const lakeDip =
      inlandMask *
      smoothstep(0.42, 0.78, erosion) *
      (1.0 - smoothstep(0.05, 0.25, mtnTotal)) *
      smoothstep(-0.28, -0.58, basinNoise) *
      6.8;

    h = 0.25 + plainHills + peakShape + volcCone - lakeDip;
  }

  // 2. Infinite Planetary Latitude & Analytical Baseline Climate
  // Smooth periodic planetary latitude wave: around az=0 North is Polar/Cold & South is Tropical/Warm,
  // and traveling indefinitely North/South smoothly cycles through climate belts forever!
  const latWarp = fbm2D(nx * 2.2 + 1.1, nz * 2.2 - 2.3, 2, seedInt + 409) * 0.08;
  const latFrac = clamp01(0.5 + 0.48 * Math.sin((az / ROGUE_WORLD_SPAN) * Math.PI * 0.88) + latWarp);

  const baseLatTemp = clamp01(0.04 + latFrac * 0.94);
  const altCool = h > 0 ? clamp01(h / 74.0) * 0.68 : 0;
  const maritime = h <= 0 ? 0.22 : (1.0 - smoothstep(0.0, 0.22, cVal)) * 0.14;
  const temp = clamp01((baseLatTemp - altCool) * (1.0 - maritime) + 0.48 * maritime);

  const subtropicalDry = Math.exp(-Math.pow((latFrac - 0.69) / 0.13, 2));
  const tropicalWet = smoothstep(0.76, 0.96, latFrac);
  const macroMoistNoise = fbm2D(nx * 3.1 - 4.7, nz * 3.1 + 5.2, 3, seedInt + 613);
  const coastalHumid = h <= 0 ? 0.9 : 1.0 - smoothstep(0.05, 0.65, cVal) * 0.42;
  const baseMoist =
    h <= 0
      ? 0.9
      : clamp01(
          coastalHumid * (0.68 + tropicalWet * 0.28) * (1.0 - subtropicalDry * 0.52) +
            macroMoistNoise * 0.24 -
            smoothstep(24.0, 62.0, h) * 0.12,
        );

  return { elev: h, cont: cVal, volc, temp, baseMoist, latFrac };
}

// ============================================================================
// ON-DEMAND STREAMED HYDROLOGICAL SUPER-TILE SOLVER (160x160 = 4,096u + 512u HALO)
// ============================================================================
const DX8 = [-1, 0, 1, -1, 1, -1, 0, 1];
const DZ8 = [-1, -1, -1, 0, 0, 1, 1, 1];

function buildHydroTile(
  tx: number,
  tz: number,
  seedInt: number,
  anchorX: number,
  anchorZ: number,
): RogueHydroTile {
  const N = ROGUE_TILE_N;
  const total = N * N;
  const originAx = tx * ROGUE_TILE_CORE_SPAN;
  const originAz = tz * ROGUE_TILE_CORE_SPAN;
  const startAx = originAx - ROGUE_TILE_HALO_CELLS * ROGUE_TILE_CELL;
  const startAz = originAz - ROGUE_TILE_HALO_CELLS * ROGUE_TILE_CELL;

  const elev = new Float32Array(total);
  const cont = new Float32Array(total);
  const volc = new Float32Array(total);
  const temp = new Float32Array(total);
  const baseMoist = new Float32Array(total);
  const latField = new Float32Array(total);

  // 1. Sample exact infinite analytical tectonic terrain & baseline climate on tile + halo
  for (let iz = 0; iz < N; iz++) {
    const az = startAz + iz * ROGUE_TILE_CELL;
    const rowOff = iz * N;
    for (let ix = 0; ix < N; ix++) {
      const ax = startAx + ix * ROGUE_TILE_CELL;
      const idx = rowOff + ix;
      const m = evaluateInfiniteRogueMacro(ax, az, seedInt);
      elev[idx] = m.elev;
      cont[idx] = m.cont;
      volc[idx] = m.volc;
      temp[idx] = m.temp;
      baseMoist[idx] = m.baseMoist;
      latField[idx] = m.latFrac;
    }
  }

  // 2. Barnes (2014) Priority-Flood Depression Filling & Cycle-Free Drainage Graph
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

  // 3. Prevailing Wind Orographic Precipitation & Leeward Rain Shadows
  const moistRaw = new Float32Array(total);
  for (let iz = 0; iz < N; iz++) {
    const rowOff = iz * N;
    const midLat = latField[rowOff + (N >> 1)];
    const isTradeWind = midLat > 0.66;
    const startX = isTradeWind ? N - 1 : 0;
    const endX = isTradeWind ? -1 : N;
    const stepX = isTradeWind ? -1 : 1;

    // Seed upstream air humidity from physical analytical moisture at halo entry (ensures seamless cross-tile climate!)
    let airMoist = Math.max(0.32, Math.min(0.96, baseMoist[rowOff + startX] * 1.15));
    let prevElev = Math.max(0, elev[rowOff + startX]);

    for (let ix = startX; ix !== endX; ix += stepX) {
      const idx = rowOff + ix;
      const h = elev[idx];
      const latF = latField[idx];
      const subtropicalDry = Math.exp(-Math.pow((latF - 0.69) / 0.13, 2));
      const tropicalWet = smoothstep(0.76, 0.96, latF);
      if (h <= ROGUE_WATER_LEVEL) {
        airMoist = Math.min(1.0, airMoist + (h < -3.0 ? 0.14 : 0.09));
        moistRaw[idx] = 0.88;
        prevElev = 0;
      } else {
        const uphill = Math.max(0, h - prevElev);
        const isMountainBarrier = smoothstep(10.0, 26.0, h) * smoothstep(1.2, 5.5, uphill);
        const orographicDump = Math.min(
          airMoist * 0.65,
          isMountainBarrier * (0.18 + uphill * 0.025) + smoothstep(24.0, 65.0, h) * 0.045,
        );
        const precipBase = airMoist * (0.72 + tropicalWet * 0.28) * (1.0 - subtropicalDry * 0.54);
        const localRain = clamp01(precipBase + orographicDump * 1.45);
        // Blend smoothly with continuous analytical moisture so tile boundaries never show climate seams!
        moistRaw[idx] = clamp01(localRain * 0.72 + baseMoist[idx] * 0.28);

        const leewardDry = orographicDump * 0.85 + 0.0046 + subtropicalDry * 0.0062;
        airMoist = Math.max(0.10, airMoist - leewardDry);
        prevElev = h;
      }
    }
  }

  // Smooth wind moisture (2 box-blur passes)
  const moist = new Float32Array(total);
  const moistTmp = new Float32Array(total);
  moist.set(moistRaw);
  for (let pass = 0; pass < 2; pass++) {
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

  // 4. Gravity-Driven D8 River Flow Accumulation & Riparian Irrigation
  const landIndices: number[] = [];
  const flux = new Float32Array(total);
  for (let i = 0; i < total; i++) {
    if (elev[i] > ROGUE_WATER_LEVEL) {
      landIndices.push(i);
      const snowmelt = elev[i] > 30 ? 0.55 : 0;
      flux[i] = Math.max(0.08, moist[i] * 1.15 + snowmelt);
    }
  }
  landIndices.sort((a, b) => filledElev[b] - filledElev[a]);
  for (let k = 0; k < landIndices.length; k++) {
    const u = landIndices[k];
    const v = drainTarget[u];
    if (v >= 0) flux[v] += flux[u];
  }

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

  // 5. Smoothed Vector River Extraction + O(1) Spatial Index
  const nodePosX = new Float32Array(total);
  const nodePosZ = new Float32Array(total);
  const isRiverNode = new Uint8Array(total);
  for (let i = 0; i < total; i++) {
    const ix = i % N;
    const iz = (i - ix) / N;
    const ax = startAx + ix * ROGUE_TILE_CELL;
    const az = startAz + iz * ROGUE_TILE_CELL;
    // Global anchored coordinates for meander jitter -> identical across overlapping tiles!
    const gix = Math.round(ax / ROGUE_TILE_CELL);
    const giz = Math.round(az / ROGUE_TILE_CELL);
    const jx = fbm2D(gix * 0.24 + 3.1, giz * 0.24 - 1.9, 2, seedInt + 1409) * ROGUE_TILE_CELL * 0.42;
    const jz = fbm2D(gix * 0.24 - 5.3, giz * 0.24 + 4.2, 2, seedInt + 1511) * ROGUE_TILE_CELL * 0.42;
    nodePosX[i] = ax - anchorX + jx;
    nodePosZ[i] = az - anchorZ + jz;
    if (elev[i] > ROGUE_WATER_LEVEL && flux[i] >= RIVER_FLUX_THRESHOLD) {
      isRiverNode[i] = 1;
    }
  }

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
    // Taper smoothly from slender headwater streams up to broad coastal estuaries!
    const base = 3.2 + Math.sqrt(Math.max(0, f - RIVER_FLUX_THRESHOLD + 6)) * 0.65;
    const estuaryBoost = 1.0 + (1.0 - smoothstep(0.0, 5.5, cellElev)) * 0.65;
    return Math.min(24.0, base * estuaryBoost);
  };

  for (let i = 0; i < total; i++) {
    if (!isRiverNode[i]) continue;
    const ix = i % N;
    const iz = (i - ix) / N;
    // Keep segments inside core + inner 6-cell margin for seamless cross-tile carving (avoids outer solver edge!)
    if (ix < 6 || ix >= N - 6 || iz < 6 || iz >= N - 6) continue;
    const v = drainTarget[i];
    if (v < 0) continue;
    if (elev[i] > 52 && flux[i] < RIVER_FLUX_THRESHOLD * 2.2) continue;

    riverSegments.push({
      x1: nodePosX[i],
      z1: nodePosZ[i],
      x2: nodePosX[v],
      z2: nodePosZ[v],
      halfWidth1: riverWidthFor(flux[i], elev[i]),
      halfWidth2: riverWidthFor(Math.max(flux[i], flux[v]), Math.max(0, elev[v])),
      depth: Math.min(3.8, 1.85 + Math.sqrt(flux[i]) * 0.05),
    });
  }

  // O(1) spatial hash index over the 160x160 tile grid
  const riverCellHead = new Int32Array(total).fill(-1);
  const segNodeSegList: number[] = [];
  const segNodeNextList: number[] = [];
  for (let si = 0; si < riverSegments.length; si++) {
    const seg = riverSegments[si];
    const pad = Math.max(seg.halfWidth1, seg.halfWidth2) * 2.8 + 26;
    const minGx = Math.max(0, Math.floor((Math.min(seg.x1, seg.x2) + anchorX - pad - startAx) / ROGUE_TILE_CELL));
    const maxGx = Math.min(N - 1, Math.floor((Math.max(seg.x1, seg.x2) + anchorX + pad - startAx) / ROGUE_TILE_CELL));
    const minGz = Math.max(0, Math.floor((Math.min(seg.z1, seg.z2) + anchorZ - pad - startAz) / ROGUE_TILE_CELL));
    const maxGz = Math.min(N - 1, Math.floor((Math.max(seg.z1, seg.z2) + anchorZ + pad - startAz) / ROGUE_TILE_CELL));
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

  // 6. Discover authentic geographic landmarks inside this tile's core region
  const landmarks: RogueWorldLandmark[] = [];
  const addLm = (lm: RogueWorldLandmark, minSpacing: number) => {
    if (landmarks.some((o) => o.kind === lm.kind && Math.hypot(o.x - lm.x, o.z - lm.z) < minSpacing)) return;
    landmarks.push(lm);
  };
  const h0 = ROGUE_TILE_HALO_CELLS;
  const h1 = ROGUE_TILE_N - ROGUE_TILE_HALO_CELLS;
  const peakNames = ['苍穹主峰', '寒脊雪山', '断云山脉', '星辉绝岭'];
  const estuaryNames = ['奔涌大河口', '碧波三角洲', '潮汐入海湾', '青川河口'];
  const volcNames = ['红莲火山口', '熔岩岛弧'];
  const lakeNames = ['镜湖水域', '翠谷明湖', '静谧内湖'];

  for (let k = 0; k < landIndices.length && landmarks.filter((l) => l.kind === 'peak').length < 2; k++) {
    const idx = landIndices[k];
    if (elev[idx] < 38) break;
    const ix = idx % N;
    const iz = (idx - ix) / N;
    if (ix < h0 || ix >= h1 || iz < h0 || iz >= h1) continue;
    const wx = Math.round(startAx + ix * ROGUE_TILE_CELL - anchorX);
    const wz = Math.round(startAz + iz * ROGUE_TILE_CELL - anchorZ);
    const nameIdx = Math.abs(tx * 7 + tz * 13 + landmarks.length) % peakNames.length;
    addLm(
      { id: `pk_${tx}_${tz}_${landmarks.length}`, kind: 'peak', label: peakNames[nameIdx], x: wx, z: wz, elev: elev[idx] },
      780,
    );
  }
  for (let iz = h0; iz < h1; iz += 2) {
    for (let ix = h0; ix < h1; ix += 2) {
      const i = iz * N + ix;
      if (isRiverNode[i] && landmarks.filter((l) => l.kind === 'estuary').length < 2) {
        const v = drainTarget[i];
        if (v >= 0 && elev[v] <= ROGUE_WATER_LEVEL && flux[i] >= RIVER_FLUX_THRESHOLD * 1.35) {
          const wx = Math.round(startAx + ix * ROGUE_TILE_CELL - anchorX);
          const wz = Math.round(startAz + iz * ROGUE_TILE_CELL - anchorZ);
          const nameIdx = Math.abs(tx * 11 + tz * 5 + landmarks.length) % estuaryNames.length;
          addLm(
            { id: `es_${tx}_${tz}_${landmarks.length}`, kind: 'estuary', label: estuaryNames[nameIdx], x: wx, z: wz, elev: 0 },
            640,
          );
        }
      } else if (volc[i] > 0.7 && elev[i] > 6 && landmarks.filter((l) => l.kind === 'volcano').length < 1) {
        const wx = Math.round(startAx + ix * ROGUE_TILE_CELL - anchorX);
        const wz = Math.round(startAz + iz * ROGUE_TILE_CELL - anchorZ);
        const nameIdx = Math.abs(tx + tz) % volcNames.length;
        addLm(
          { id: `vc_${tx}_${tz}`, kind: 'volcano', label: volcNames[nameIdx], x: wx, z: wz, elev: elev[i] },
          700,
        );
      } else if (elev[i] < -0.4 && cont[i] > 0.14 && landmarks.filter((l) => l.kind === 'lake').length < 1) {
        const wx = Math.round(startAx + ix * ROGUE_TILE_CELL - anchorX);
        const wz = Math.round(startAz + iz * ROGUE_TILE_CELL - anchorZ);
        const nameIdx = Math.abs(tx * 3 + tz * 7) % lakeNames.length;
        addLm(
          { id: `lk_${tx}_${tz}`, kind: 'lake', label: lakeNames[nameIdx], x: wx, z: wz, elev: elev[i] },
          600,
        );
      }
    }
  }

  return {
    key: `${tx},${tz}`,
    tx,
    tz,
    originAx,
    originAz,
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
    landmarks,
  };
}

function getOrBuildHydroTile(world: RogueWorldMap, tx: number, tz: number, allowBuild = true): RogueHydroTile | null {
  const key = `${tx},${tz}`;
  const hit = world.tileCache.get(key);
  if (hit) {
    // Refresh LRU order
    world.tileCache.delete(key);
    world.tileCache.set(key, hit);
    return hit;
  }
  if (!allowBuild) return null;
  const tile = buildHydroTile(tx, tz, world.seedInt, world.anchorX, world.anchorZ);
  world.tileCache.set(key, tile);
  if (world.tileCache.size > MAX_CACHED_HYDRO_TILES) {
    const oldestKey = world.tileCache.keys().next().value;
    if (oldestKey !== undefined) {
      world.tileCache.delete(oldestKey);
    }
  }
  return tile;
}

// ============================================================================
// INITIAL WORLD BOOTSTRAP & SLIDING GPU CLIMATE TEXTURE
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

function packClimateWindowRgba(
  world: RogueWorldMap,
  centerX: number,
  centerZ: number,
  alsoFillSnapshot = false,
): void {
  const N = world.gridN;
  const total = N * N;
  const minWx = centerX - ROGUE_HALF_SPAN;
  const minWz = centerZ - ROGUE_HALF_SPAN;
  const rgba = world.climateRgba;

  let oceanCells = 0;
  let mountainCells = 0;
  let maxElevation = -999;
  let minElevation = 999;
  const biomeCounts: Partial<Record<RoguePhysicalBiomeId, number>> = {};

  for (let iz = 0; iz < N; iz++) {
    const wz = minWz + (iz + 0.5) * ROGUE_CELL_SIZE;
    const rowOff = iz * N;
    for (let ix = 0; ix < N; ix++) {
      const wx = minWx + (ix + 0.5) * ROGUE_CELL_SIZE;
      const idx = rowOff + ix;
      const ax = wx + world.anchorX;
      const az = wz + world.anchorZ;
      const tx = Math.floor(ax / ROGUE_TILE_CORE_SPAN);
      const tz = Math.floor(az / ROGUE_TILE_CORE_SPAN);
      const tile = getOrBuildHydroTile(world, tx, tz, true)!;
      const gx = (ax - tile.originAx) / ROGUE_TILE_CELL + ROGUE_TILE_HALO_CELLS;
      const gz = (az - tile.originAz) / ROGUE_TILE_CELL + ROGUE_TILE_HALO_CELLS;

      const h = bilerpField(tile.elev, ROGUE_TILE_N, gx, gz);
      const c = bilerpField(tile.cont, ROGUE_TILE_N, gx, gz);
      const t = bilerpField(tile.temp, ROGUE_TILE_N, gx, gz);
      const m = bilerpField(tile.moist, ROGUE_TILE_N, gx, gz);
      const v = bilerpField(tile.volc, ROGUE_TILE_N, gx, gz);

      const p4 = idx * 4;
      rgba[p4] = Math.round(clamp01(t) * 255);
      rgba[p4 + 1] = Math.round(clamp01(m) * 255);
      rgba[p4 + 2] = Math.round(clamp01(v) * 255);
      rgba[p4 + 3] = Math.round(clamp01((c + 1.0) * 0.5) * 255);

      if (alsoFillSnapshot) {
        const fl = bilerpField(tile.flux, ROGUE_TILE_N, gx, gz);
        const ld = bilerpField(tile.lakeDepth, ROGUE_TILE_N, gx, gz);
        world.elev[idx] = h;
        world.cont[idx] = c;
        world.temp[idx] = t;
        world.moist[idx] = m;
        world.volc[idx] = v;
        world.flux[idx] = fl;
        world.lakeDepth[idx] = ld;

        if (h < ROGUE_WATER_LEVEL) oceanCells++;
        if (h >= 24.0) mountainCells++;
        if (h > maxElevation) maxElevation = h;
        if (h < minElevation) minElevation = h;

        const pb = classifyRoguePhysicalBiome(h, t, m, v, c, fl >= RIVER_FLUX_THRESHOLD && h > 0, ld > 0.85);
        biomeCounts[pb] = (biomeCounts[pb] ?? 0) + 1;
      }
    }
  }

  world.texCenterX = centerX;
  world.texCenterZ = centerZ;
  if (world.climateTex) {
    world.climateTex.needsUpdate = true;
  }

  if (alsoFillSnapshot) {
    world.stats = {
      oceanFraction: oceanCells / total,
      mountainFraction: mountainCells / total,
      riverSegmentCount: world.riverSegments.length,
      maxElevation,
      minElevation,
      biomeCounts,
    };
  }
}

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

  // 1. Smart Geographic Spawn Anchor inside the central [-2048, +2048] zone (guarantees dry scenic spawn!)
  let anchorX = 0;
  let anchorZ = 0;
  let bestScore = -1e9;
  for (let az = -2048; az <= 2048; az += 96) {
    for (let ax = -2048; ax <= 2048; ax += 96) {
      const m = evaluateInfiniteRogueMacro(ax, az, seedInt);
      if (m.elev < 1.6 || m.elev > 15.0) continue;
      const eE = evaluateInfiniteRogueMacro(ax + 48, az, seedInt).elev;
      const eW = evaluateInfiniteRogueMacro(ax - 48, az, seedInt).elev;
      const eS = evaluateInfiniteRogueMacro(ax, az + 48, seedInt).elev;
      const eN = evaluateInfiniteRogueMacro(ax, az - 48, seedInt).elev;
      if (Math.min(eE, eW, eS, eN) < 0.45) continue;
      const slope = Math.max(Math.abs(eE - m.elev), Math.abs(eW - m.elev), Math.abs(eS - m.elev), Math.abs(eN - m.elev));
      if (slope > 5.0) continue;

      const pb = classifyRoguePhysicalBiome(m.elev, m.temp, m.baseMoist, m.volc, m.cont);
      const gb = physicalBiomeToGameBiome(pb);
      let score = 0;
      if (preferredBiome) {
        if (gb === preferredBiome) score += 26;
        else if (preferredBiome === 'storm_coast' && m.cont < 0.26) score += 22;
        else if (preferredBiome === 'cinnabar_isle' && m.volc > 0.35) score += 24;
      }
      // Prefer moderate temperate mid-latitude near spawn so North is cooler & South is warmer!
      score -= Math.abs(az) * 0.004;
      score -= Math.abs(ax) * 0.0015;
      score -= slope * 1.4;
      score += hash2DSeeded(ax, az, seedInt + 777) * 2.5;
      if (score > bestScore) {
        bestScore = score;
        anchorX = ax;
        anchorZ = az;
      }
    }
  }

  const world: RogueWorldMap = {
    seedKey: `${ox}:${oz}:${preferredBiome ?? 'auto'}`,
    seedInt,
    preferredBiome,
    gridN: N,
    cellSize: ROGUE_CELL_SIZE,
    anchorX,
    anchorZ,
    texCenterX: 0,
    texCenterZ: 0,
    elev: new Float32Array(total),
    cont: new Float32Array(total),
    temp: new Float32Array(total),
    moist: new Float32Array(total),
    volc: new Float32Array(total),
    flux: new Float32Array(total),
    lakeDepth: new Float32Array(total),
    riverSegments: [],
    tileCache: new Map(),
    climateRgba: new Uint8Array(total * 4),
    climateTex: null,
    landmarks: [],
    stats: {
      oceanFraction: 0,
      mountainFraction: 0,
      riverSegmentCount: 0,
      maxElevation: 0,
      minElevation: 0,
      biomeCounts: {},
    },
  };

  // Pre-warm the 4 tiles around spawn (covering the initial 8,192u window) & populate rivers, landmarks, climate texture & stats
  const minTx = Math.floor((anchorX - ROGUE_HALF_SPAN) / ROGUE_TILE_CORE_SPAN);
  const maxTx = Math.floor((anchorX + ROGUE_HALF_SPAN - 1) / ROGUE_TILE_CORE_SPAN);
  const minTz = Math.floor((anchorZ - ROGUE_HALF_SPAN) / ROGUE_TILE_CORE_SPAN);
  const maxTz = Math.floor((anchorZ + ROGUE_HALF_SPAN - 1) / ROGUE_TILE_CORE_SPAN);
  for (let tz = minTz; tz <= maxTz; tz++) {
    for (let tx = minTx; tx <= maxTx; tx++) {
      const tile = getOrBuildHydroTile(world, tx, tz, true)!;
      for (const seg of tile.riverSegments) {
        if (
          Math.abs(seg.x1) <= ROGUE_HALF_SPAN &&
          Math.abs(seg.z1) <= ROGUE_HALF_SPAN
        ) {
          world.riverSegments.push(seg);
        }
      }
      for (const lm of tile.landmarks) {
        if (Math.abs(lm.x) <= ROGUE_HALF_SPAN && Math.abs(lm.z) <= ROGUE_HALF_SPAN) {
          world.landmarks.push(lm);
        }
      }
    }
  }

  packClimateWindowRgba(world, 0, 0, true);
  return world;
}

// ============================================================================
// INFINITE O(1) RUNTIME SAMPLING (HEIGHT + CLIMATE + RIVERS + SLIDING GPU TEX)
// ============================================================================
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

/** Fast O(1) infinite world-space elevation + smoothed vector river carving for 3D chunks & physics */
export function sampleRogueHeight3D(
  world: RogueWorldMap,
  wx: number,
  wz: number,
  allowBuildTile = true,
): number {
  const ax = wx + world.anchorX;
  const az = wz + world.anchorZ;
  const tx = Math.floor(ax / ROGUE_TILE_CORE_SPAN);
  const tz = Math.floor(az / ROGUE_TILE_CORE_SPAN);
  const tile = getOrBuildHydroTile(world, tx, tz, allowBuildTile);

  let h: number;
  if (tile) {
    const gx = (ax - tile.originAx) / ROGUE_TILE_CELL + ROGUE_TILE_HALO_CELLS;
    const gz = (az - tile.originAz) / ROGUE_TILE_CELL + ROGUE_TILE_HALO_CELLS;
    h = bilerpField(tile.elev, ROGUE_TILE_N, gx, gz);
  } else {
    h = evaluateInfiniteRogueMacro(ax, az, world.seedInt).elev;
  }

  // Fine-scale sub-cell micro-relief so 3D walking ground, coastlines & mountain crags look razor-detailed!
  if (h > -2.5) {
    const detail = fbm2D(ax * 0.022 + 3.7, az * 0.022 - 2.9, 3, world.seedInt + 2027);
    const mtnAmp = 1.0 + smoothstep(14.0, 52.0, h) * 3.4;
    const coastFade = smoothstep(-2.5, 1.8, h);
    h += detail * 1.15 * mtnAmp * coastFade;
  }

  // O(1) Vector River Channel & Scenic Canyon/Floodplain Carving from streamed tile!
  if (tile) {
    const gx = (ax - tile.originAx) / ROGUE_TILE_CELL + ROGUE_TILE_HALO_CELLS;
    const gz = (az - tile.originAz) / ROGUE_TILE_CELL + ROGUE_TILE_HALO_CELLS;
    const cellX = Math.max(0, Math.min(ROGUE_TILE_N - 1, Math.floor(gx)));
    const cellZ = Math.max(0, Math.min(ROGUE_TILE_N - 1, Math.floor(gz)));
    let node = tile.riverCellHead[cellZ * ROGUE_TILE_N + cellX];
    if (node !== -1) {
      let bestRiverCarve = 0;
      let bestValleyBlend = 0;
      let bestTargetBedY = -2.0;

      while (node !== -1) {
        const seg = tile.riverSegments[tile.riverNodeSeg[node]];
        const vx = seg.x2 - seg.x1;
        const vz = seg.z2 - seg.z1;
        const lenSq = vx * vx + vz * vz;
        const t = lenSq > 1e-4 ? clamp01(((wx - seg.x1) * vx + (wz - seg.z1) * vz) / lenSq) : 0;
        const qx = seg.x1 + vx * t;
        const qz = seg.z1 + vz * t;
        const offX = wx - qx;
        const offZ = wz - qz;
        const d = Math.hypot(offX, offZ);
        const sideSign = offX * -vz + offZ * vx >= 0 ? 1 : -1;
        const baseHw = seg.halfWidth1 + (seg.halfWidth2 - seg.halfWidth1) * t;
        // Organic river width variation: natural narrow rapids, broad pools & asymmetric bank coves (0.68x..1.42x)
        const poolWave =
          Math.sin(qx * 0.015 + qz * 0.013) * 0.24 +
          Math.cos(qx * 0.037 - qz * 0.031 + sideSign * 1.3) * 0.14 +
          Math.sin(qx * 0.082 + qz * 0.074 - sideSign * 0.9) * 0.06;
        const hw = Math.max(3.6, baseHw * Math.max(0.65, 1.0 + poolWave));
        const valleyHalfW = hw * 2.5 + Math.min(44.0, Math.max(0, h) * 1.35);

        if (d < valleyHalfW) {
          const vBlend = 1.0 - smoothstep(hw * 0.92, valleyHalfW, d);
          if (vBlend > bestValleyBlend) bestValleyBlend = vBlend;
          if (d < hw * 1.15) {
            const cBlend = 1.0 - smoothstep(hw * 0.42, hw * 1.15, d);
            if (cBlend > bestRiverCarve) {
              bestRiverCarve = cBlend;
              bestTargetBedY = -seg.depth;
            }
          }
        }
        node = tile.riverNodeNext[node];
      }

      if (bestValleyBlend > 0) {
        const bankTarget = Math.min(h, 0.35);
        h = h * (1 - bestValleyBlend * 0.92) + bankTarget * (bestValleyBlend * 0.92);
      }
      if (bestRiverCarve > 0) {
        h = Math.min(h, h * (1 - bestRiverCarve) + bestTargetBedY * bestRiverCarve);
      }
    }
  }

  // Tiny safety cushion right at spawn `(0, 0)` so feet are never wet
  const spawnD = Math.hypot(wx, wz);
  if (spawnD < 14 && h < 0.55) {
    const safeT = 1.0 - smoothstep(6.0, 14.0, spawnD);
    h = h * (1 - safeT) + Math.max(h, 0.65) * safeT;
  }

  return h;
}

/** Full O(1) infinite physical geography + climate + biome sample at ANY `(wx, wz)` */
export function sampleRogueGeography3D(
  world: RogueWorldMap,
  wx: number,
  wz: number,
  allowBuildTile = true,
): RogueSample3D {
  const ax = wx + world.anchorX;
  const az = wz + world.anchorZ;
  const tx = Math.floor(ax / ROGUE_TILE_CORE_SPAN);
  const tz = Math.floor(az / ROGUE_TILE_CORE_SPAN);
  const tile = getOrBuildHydroTile(world, tx, tz, allowBuildTile);
  const elev = sampleRogueHeight3D(world, wx, wz, allowBuildTile);

  let macroElev: number;
  let baseTemp: number;
  let moist: number;
  let volc: number;
  let cont: number;

  if (tile) {
    const gx = (ax - tile.originAx) / ROGUE_TILE_CELL + ROGUE_TILE_HALO_CELLS;
    const gz = (az - tile.originAz) / ROGUE_TILE_CELL + ROGUE_TILE_HALO_CELLS;
    macroElev = bilerpField(tile.elev, ROGUE_TILE_N, gx, gz);
    baseTemp = bilerpField(tile.temp, ROGUE_TILE_N, gx, gz);
    moist = bilerpField(tile.moist, ROGUE_TILE_N, gx, gz);
    volc = bilerpField(tile.volc, ROGUE_TILE_N, gx, gz);
    cont = bilerpField(tile.cont, ROGUE_TILE_N, gx, gz);
  } else {
    const m = evaluateInfiniteRogueMacro(ax, az, world.seedInt);
    macroElev = m.elev;
    baseTemp = m.temp;
    moist = m.baseMoist;
    volc = m.volc;
    cont = m.cont;
  }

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

/** Returns all smoothed vector river segments from infinite tiles intersecting a 2D map viewport rect! */
export function getRogueRiversInRect3D(
  world: RogueWorldMap,
  minWx: number,
  minWz: number,
  maxWx: number,
  maxWz: number,
  maxNewTiles = 2,
): RogueRiverSegment[] {
  const minTx = Math.floor((minWx + world.anchorX) / ROGUE_TILE_CORE_SPAN);
  const maxTx = Math.floor((maxWx + world.anchorX) / ROGUE_TILE_CORE_SPAN);
  const minTz = Math.floor((minWz + world.anchorZ) / ROGUE_TILE_CORE_SPAN);
  const maxTz = Math.floor((maxWz + world.anchorZ) / ROGUE_TILE_CORE_SPAN);
  // Avoid scanning hundreds of tiles if zoomed out to planetary scale
  if ((maxTx - minTx + 1) * (maxTz - minTz + 1) > 25) {
    const out: RogueRiverSegment[] = [];
    for (const tile of world.tileCache.values()) {
      for (const seg of tile.riverSegments) out.push(seg);
    }
    return out;
  }
  const out: RogueRiverSegment[] = [];
  let built = 0;
  for (let tz = minTz; tz <= maxTz; tz++) {
    for (let tx = minTx; tx <= maxTx; tx++) {
      const key = `${tx},${tz}`;
      const already = world.tileCache.has(key);
      const tile = getOrBuildHydroTile(world, tx, tz, already || built < maxNewTiles);
      if (tile) {
        if (!already) built++;
        for (const seg of tile.riverSegments) out.push(seg);
      }
    }
  }
  return out;
}

/** Returns discovered geographic landmarks across all currently cached infinite tiles! */
export function getRogueLoadedLandmarks3D(world: RogueWorldMap): RogueWorldLandmark[] {
  const out: RogueWorldLandmark[] = [];
  for (const tile of world.tileCache.values()) {
    for (const lm of tile.landmarks) out.push(lm);
  }
  return out.length > 0 ? out : world.landmarks;
}

/**
 * Slides the 256x256 GPU Climate DataTexture window seamlessly onto the player's current world position
 * whenever they move > 1,200u from the previous window center -> infinite 3D biome rendering!
 */
export function syncRogueClimateWindow3D(
  world: RogueWorldMap,
  focusX: number,
  focusZ: number,
): boolean {
  if (Math.hypot(focusX - world.texCenterX, focusZ - world.texCenterZ) < 1200) {
    return false;
  }
  // Snap to 128u increments so texture texels never shimmer while sliding
  const snappedX = Math.round(focusX / 128) * 128;
  const snappedZ = Math.round(focusZ / 128) * 128;
  packClimateWindowRgba(world, snappedX, snappedZ, false);
  return true;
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
  const minX = world.texCenterX - ROGUE_HALF_SPAN;
  const minZ = world.texCenterZ - ROGUE_HALF_SPAN;
  const invSpan = 1.0 / ROGUE_WORLD_SPAN;
  return [minX, minZ, invSpan, invSpan];
}

// Module-level active rogue world map singleton (persisted across Vite HMR so terrain/map never desync!)
const ROGUE_MAP_GLOBAL_KEY = '__POKE_POCKET_ROGUE_MAP_STATE_V1__';
const gRogueMap = globalThis as unknown as Record<string, { world: RogueWorldMap | null } | undefined>;
const PERSISTED_ROGUE_MAP =
  gRogueMap[ROGUE_MAP_GLOBAL_KEY] ?? (gRogueMap[ROGUE_MAP_GLOBAL_KEY] = { world: null });
let activeRogueWorldMap: RogueWorldMap | null = PERSISTED_ROGUE_MAP.world;

export function getActiveRogueWorldMap3D(): RogueWorldMap | null {
  return activeRogueWorldMap;
}

export function setActiveRogueWorldMap3D(world: RogueWorldMap | null): void {
  if (activeRogueWorldMap && activeRogueWorldMap !== world && activeRogueWorldMap.climateTex) {
    activeRogueWorldMap.climateTex.dispose();
    activeRogueWorldMap.climateTex = null;
  }
  activeRogueWorldMap = world;
  PERSISTED_ROGUE_MAP.world = world;
}
