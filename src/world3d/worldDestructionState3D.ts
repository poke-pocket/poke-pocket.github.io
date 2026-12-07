import * as THREE from 'three';
import type { PokemonType18 } from '../data/survivorsTactics';
import type { BiomeId } from '../data/worldTextures3D';
import type { WeatherKind } from '../utils/weatherSystem';

/**
 * World Destruction, Dynamic Material Resistance, Real Terrain Crater Heightfield,
 * Real-Time Surface State Map (Scorch / Ice / Wet / Crater) & Natural Weather-Time Recovery Engine.
 *
 * Persistence model:
 * - Stores ONLY lightweight sparse delta records (craters, surface stamps, destroyed/damaged props)
 *   indexed by 64m spatial chunks so 1,000+ craters & 2,000+ felled trees take only ~40KB!
 * - Evaluates destruction resistance dynamically from:
 *     Material Tier × Object Scale × Pokémon 18-Type Effectiveness × Live Weather × Prior Status (brittle/soaked/burning).
 * - Protects urban roads, town plazas & building foundations from heightfield collapse (zero save softlocks!).
 */

export type WorldDestructionRecoverySpeed = 'slow' | 'normal' | 'fast' | 'permanent';

export type DestructibleMaterialKind =
  | 'turf'
  | 'shrub'
  | 'tree_wood'
  | 'rock_weathered'
  | 'rock_basalt'
  | 'rock_glacier'
  | 'soil_soft'
  | 'soil_rocky'
  | 'soil_volcanic'
  | 'protected_urban';

export type PropDestructionKind = 'tree' | 'rock' | 'bush';
export type PropDestructionStatus = 'intact' | 'damaged' | 'burning' | 'frozen' | 'brittle' | 'soaked' | 'destroyed';
export type SurfaceStampKind = 'scorch' | 'ice' | 'wet' | 'crater_rim';
export type CraterKind =
  | 'tectonic_quake' // Ground: random tilted tectonic plates heaving/subsiding + jagged fault rift
  | 'rock_mound' // Rock: jagged multi-peak fallen rock pile rising UP out of terrain
  | 'water_trench' // Water: winding directional hydro-erosion channel + silted banks
  | 'ice_glacier' // Ice: raised frost-heave crystalline chevron ridges
  | 'shock_crack' // Fighting / Heavy Normal: star-shaped radiating fractures + buckled turf lips
  | 'meteor_gouge' // Dragon/Steel: elongated oblique skid gouge + forward plow ridge
  | 'telekinetic_rip' // Psychic/Ghost: lifted fractured soil ripples
  | 'slope_cut' // Directional hillside shear cut + downslope landslide talus
  | 'beam_trench' // Flash Cannon / Solar Beam: full-line seared linear canyon furrow from caster -> target!
  | 'root_heave' // Grass: organic twisting subterranean root ridges heaving soil UPWARD!
  | 'slash_gouge' // Steel / Bug heavy cuts: crisp parallel V-shaped blade gashes carved into earth!
  | 'abyss_scar' // Dark: jagged angular obsidian rift depression with raised shadow lip!
  | 'impact' // Legacy save fallback (organic fractured depression)
  | 'fissure' // Legacy save alias -> tectonic_quake
  | 'melt'
  | 'erupt';

export interface DestructionWeatherContext {
  weatherKind: WeatherKind;
  wetness: number; // 0..1 (rain/storm)
  snowCover: number; // 0..1 (snow/blizzard)
  heatDry: number; // 0..1 (hot sun)
  tempC: number; // Celsius
}

export interface TerrainCraterRecord {
  id: string;
  x: number;
  /** Optional base terrain elevation (meters) at impact center for 3D cliff vertical-reach isolation */
  y?: number;
  z: number;
  radius: number;
  /** Optional vertical reach (meters) above/below `y` beyond which deformation attenuates to 0 */
  verticalReach?: number;
  depth: number;
  originalDepth: number;
  rimHeight: number;
  kind: CraterKind;
  biome: BiomeId;
  /** Optional directional axis in radians (travel vector from caster to target) for oriented landforms */
  dirAngle?: number;
  /** Deterministic seed for organic fault angles, rock peaks & non-circular domain warping */
  seed?: number;
  /** Runtime kinetic deformation animation state (0 -> 1 over animDuration sec; omitted from snapshots) */
  animProgress?: number;
  animDuration?: number;
  animFromRatio?: number;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface SurfaceStampRecord {
  id: string;
  x: number;
  /** Optional base terrain elevation (meters) at stamp center for 3D cliff vertical-reach isolation */
  y?: number;
  z: number;
  radius: number;
  /** Optional vertical reach (meters) above/below `y` beyond which surface painting attenuates to 0 */
  verticalReach?: number;
  kind: SurfaceStampKind;
  intensity: number; // 0..1
  /** Runtime spread animation progress (0 -> 1 over ~0.38s; omitted from snapshots) */
  animProgress?: number;
  animDuration?: number;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface DestructiblePropRecord {
  id: string;
  kind: PropDestructionKind;
  material: DestructibleMaterialKind;
  x: number;
  z: number;
  scale: number;
  hp: number;
  maxHp: number;
  status: PropDestructionStatus;
  /** Progressive foliage canopy integrity for trees (`1` = full lush crown, `0` = stripped bare woody trunk & branches!) */
  leafIntegrity?: number;
  burnTimer: number;
  regrowProgress: number; // 0 = destroyed stump/rubble, 1 = fully regrown
  createdAtMs: number;
  updatedAtMs: number;
}

export interface WorldDestructionSnapshotV1 {
  version: 1;
  worldScope: string;
  savedAtMs: number;
  craters: TerrainCraterRecord[];
  stamps: SurfaceStampRecord[];
  props: DestructiblePropRecord[];
}

export interface MaterialResistanceEval {
  material: DestructibleMaterialKind;
  tier: number; // 0 (fragile turf) .. 4 (hard basalt/glacier), 99 (urban protected)
  effectiveDamage: number;
  typeMult: number;
  weatherMult: number;
  statusMult: number;
  ignites: boolean;
  extinguishes: boolean;
  freezes: boolean;
  soaks: boolean;
  shatterBonus: boolean;
  groundDigMult: number;
}

const CHUNK_SIZE = 64;
const MAX_WORLD_CRATERS = 640;
const MAX_WORLD_STAMPS = 640;
const MAX_WORLD_PROPS = 1200;

export const DESTRUCT_MAP_RES = 128;
export const DESTRUCT_MAP_SPAN_M = 96; // 96m x 96m centered around player -> 0.75m/texel!

const MATERIAL_BASE_TIER: Record<DestructibleMaterialKind, number> = {
  turf: 0,
  shrub: 1,
  tree_wood: 2,
  rock_weathered: 3,
  rock_glacier: 4,
  rock_basalt: 4,
  soil_soft: 1,
  soil_rocky: 2,
  soil_volcanic: 3,
  protected_urban: 99,
};

const MATERIAL_BASE_HP: Record<DestructibleMaterialKind, number> = {
  turf: 12,
  shrub: 26,
  tree_wood: 108,
  rock_weathered: 112,
  rock_glacier: 138,
  rock_basalt: 175,
  soil_soft: 36,
  soil_rocky: 68,
  soil_volcanic: 115,
  protected_urban: 999999,
};

/**
 * Pokémon 18-Type Structural Effectiveness Matrix against real environmental materials!
 * Not fixed HP — fire burns forests fast, fighting/ground/steel shatter boulders,
 * water extinguishes fires & softens dirt, ice makes boulders brittle!
 */
export function getTypeDestructionMultiplier(
  skillType: PokemonType18,
  material: DestructibleMaterialKind,
): number {
  if (material === 'protected_urban') return 0;

  if (material === 'turf' || material === 'shrub' || material === 'tree_wood') {
    switch (skillType) {
      case 'fire':
        return 2.4;
      case 'flying':
      case 'bug':
      case 'ice':
      case 'steel':
        return 1.65;
      case 'dragon':
      case 'fighting':
      case 'poison':
        return 1.25;
      case 'water':
        return 0.25; // Water nurtures & extinguishes wood rather than destroying it
      case 'grass':
      case 'fairy':
        return 0.35;
      default:
        return 0.95;
    }
  }

  if (material === 'rock_weathered' || material === 'rock_basalt') {
    const basaltHardness = material === 'rock_basalt' ? 0.82 : 1.0;
    switch (skillType) {
      case 'fighting':
      case 'ground':
      case 'steel':
        return 2.25 * basaltHardness;
      case 'water':
      case 'rock':
      case 'grass':
        return 1.55 * basaltHardness;
      case 'dragon':
      case 'psychic':
        return 1.3 * basaltHardness;
      case 'ice':
        return 1.15 * basaltHardness; // Freezes & cracks stone (makes brittle!)
      case 'fire':
      case 'electric':
      case 'flying':
      case 'normal':
      case 'poison':
      case 'bug':
        return 0.38 * basaltHardness;
      default:
        return 0.72 * basaltHardness;
    }
  }

  if (material === 'rock_glacier') {
    switch (skillType) {
      case 'fire':
      case 'fighting':
      case 'steel':
      case 'rock':
        return 2.35;
      case 'ground':
      case 'dragon':
        return 1.45;
      case 'ice':
      case 'water':
        return 0.28;
      default:
        return 0.75;
    }
  }

  // Ground soil / terrain crater carving multipliers
  const soilHardness = material === 'soil_soft' ? 1.28 : material === 'soil_volcanic' ? 0.62 : 0.92;
  switch (skillType) {
    case 'ground':
      return 2.3 * soilHardness;
    case 'rock':
    case 'fighting':
    case 'dragon':
    case 'steel':
      return 1.65 * soilHardness;
    case 'fire':
    case 'electric':
    case 'dark':
    case 'psychic':
      return 1.15 * soilHardness;
    case 'water':
      return 0.9 * soilHardness;
    case 'ice':
      return 0.55 * soilHardness;
    case 'grass':
    case 'fairy':
    case 'bug':
      return 0.25 * soilHardness;
    default:
      return 0.75 * soilHardness;
  }
}

export function resolveSoilMaterialForBiome(
  biome: BiomeId,
  snowCover = 0,
): DestructibleMaterialKind {
  if (biome === 'cinnabar_isle') return 'soil_volcanic';
  if (biome === 'rocky_desert' || biome === 'storm_coast' || snowCover >= 0.45) return 'soil_soft';
  if (biome === 'sky_glacier') return 'soil_rocky';
  return 'soil_soft';
}

export function resolveRockMaterialForBiome(biome: BiomeId): DestructibleMaterialKind {
  if (biome === 'cinnabar_isle') return 'rock_basalt';
  if (biome === 'sky_glacier') return 'rock_glacier';
  return 'rock_weathered';
}

export function computePropMaxHp3D(material: DestructibleMaterialKind, scale = 1): number {
  const base = MATERIAL_BASE_HP[material] ?? 60;
  const clampedScale = Math.max(0.55, Math.min(2.6, scale));
  return Math.round(base * (0.62 + clampedScale * 0.48));
}

/**
 * Dynamic Object Resistance Evaluator:
 * Combines base material tier, 18-type effectiveness, live weather (rain/sun/snow),
 * and prior combat status (brittle ice-cracked stone, soaked wet wood, burning trees).
 */
export function evaluateObjectDestruction3D(params: {
  rawPower: number;
  skillType: PokemonType18;
  material: DestructibleMaterialKind;
  weather: DestructionWeatherContext;
  priorStatus?: PropDestructionStatus;
}): MaterialResistanceEval {
  const { rawPower, skillType, material, weather, priorStatus = 'intact' } = params;
  const tier = MATERIAL_BASE_TIER[material];

  if (material === 'protected_urban') {
    return {
      material,
      tier,
      effectiveDamage: 0,
      typeMult: 0,
      weatherMult: 1,
      statusMult: 1,
      ignites: false,
      extinguishes: skillType === 'water',
      freezes: skillType === 'ice',
      soaks: skillType === 'water',
      shatterBonus: false,
      groundDigMult: 0,
    };
  }

  const typeMult = getTypeDestructionMultiplier(skillType, material);
  const isWoodLike = material === 'turf' || material === 'shrub' || material === 'tree_wood';
  const isRockLike = material === 'rock_weathered' || material === 'rock_basalt' || material === 'rock_glacier';
  const isSoilLike = material === 'soil_soft' || material === 'soil_rocky' || material === 'soil_volcanic';

  let weatherMult = 1.0;
  if (isWoodLike && skillType === 'fire') {
    // Rain protects forests from fire; dry heat makes trees ignite dramatically faster!
    if (weather.wetness > 0.2) weatherMult *= Math.max(0.38, 1.0 - weather.wetness * 0.65);
    if (weather.heatDry > 0.15 || weather.tempC >= 30) {
      weatherMult *= 1.0 + Math.max(weather.heatDry, (weather.tempC - 26) / 16) * 0.72;
    }
  } else if (isRockLike) {
    // Freezing temperatures make stone frost-brittle against kinetic & thermal-shock attacks!
    if ((weather.snowCover > 0.2 || weather.tempC <= 2) && (skillType === 'fighting' || skillType === 'steel' || skillType === 'fire' || skillType === 'ground')) {
      weatherMult *= 1.32;
    }
  } else if (isSoilLike) {
    // Wet ground softens mud for deeper crater excavation!
    if (weather.wetness > 0.2) weatherMult *= 1.0 + weather.wetness * 0.38;
    if (weather.tempC <= -4 && material !== 'soil_volcanic') weatherMult *= 0.82; // Frozen permafrost
  }

  let statusMult = 1.0;
  let shatterBonus = false;
  if (priorStatus === 'brittle' || priorStatus === 'frozen') {
    if (skillType === 'fighting' || skillType === 'steel' || skillType === 'fire' || skillType === 'rock' || skillType === 'ground') {
      statusMult *= 1.55; // Thermal-shock / frozen brittle shatter!
      shatterBonus = true;
    }
  } else if (priorStatus === 'soaked') {
    if (skillType === 'fire') statusMult *= 0.45;
    if (skillType === 'ice' || skillType === 'electric') {
      statusMult *= 1.4;
      shatterBonus = true;
    }
  } else if (priorStatus === 'burning') {
    if (skillType === 'flying' || skillType === 'fire') statusMult *= 1.35; // Wind fans flames!
    if (skillType === 'water') statusMult *= 0.2; // Extinguishes instead of damaging
  }

  const effectiveDamage = Math.max(0, rawPower * typeMult * weatherMult * statusMult);
  const ignites =
    skillType === 'fire' &&
    isWoodLike &&
    weather.wetness < 0.72 &&
    priorStatus !== 'soaked' &&
    effectiveDamage >= 12;
  const extinguishes = skillType === 'water' || (skillType === 'ice' && priorStatus === 'burning');
  const freezes = skillType === 'ice' && weather.tempC < 38;
  const soaks = skillType === 'water';

  const groundDigMult = isSoilLike ? typeMult * weatherMult : getTypeDestructionMultiplier(skillType, 'soil_rocky');

  return {
    material,
    tier,
    effectiveDamage,
    typeMult,
    weatherMult,
    statusMult,
    ignites,
    extinguishes,
    freezes,
    soaks,
    shatterBonus,
    groundDigMult,
  };
}

function chunkKeyFor(x: number, z: number): string {
  return `${Math.floor(x / CHUNK_SIZE)},${Math.floor(z / CHUNK_SIZE)}`;
}

function smoothstep01(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

function deterministicSeed(c: TerrainCraterRecord): number {
  if (typeof c.seed === 'number' && Number.isFinite(c.seed)) return c.seed;
  const raw = Math.sin(c.x * 12.9898 + c.z * 78.233 + c.radius * 37.719) * 43758.5453;
  return (raw - Math.floor(raw)) * 100;
}

function organicDomainEnvelope(dx: number, dz: number, radius: number, seed: number): number {
  const d = Math.hypot(dx, dz);
  const outer = radius * 1.45;
  if (d >= outer) return 0;
  const ang = Math.atan2(dz, dx);
  const warp =
    1.0 +
    0.18 * Math.sin(ang * 3 + seed * 1.13) +
    0.12 * Math.cos(ang * 5 - seed * 1.71) +
    0.07 * Math.sin(ang * 7 + seed * 2.43);
  const effR = Math.max(0.4, radius * warp);
  return 1.0 - smoothstep01(d / (effR * 1.28));
}

/**
 * Evaluates a single skill-authentic terrain deformation's signed height offset (in meters) at world `(wx, wz)`:
 * - `tectonic_quake` / `fissure` (地震): tilted random tectonic plates heaving UP & dropping DOWN + sharp zig-zag fault rift!
 * - `rock_mound` (岩崩): multi-peak jagged angular rock pile RISING UP above ground!
 * - `water_trench` (水炮): winding directional hydro-erosion wash channel + silted mud levees!
 * - `ice_glacier` (急冻): frost-heaved angular crystalline ice ridges RISING UP!
 * - `shock_crack` (格斗碎岩): 5-ray star-shaped radial ground fractures + buckled turf lips!
 * - `meteor_gouge` (流星群/钢系重砸): elongated oblique skid trench + asymmetric forward plow mound!
 * - `telekinetic_rip` (精神强念): broken-chord telekinetic lifted crust ripples!
 */
function defaultCraterAnimDuration(kind: CraterKind): number {
  switch (kind) {
    case 'tectonic_quake':
    case 'fissure':
      return 0.72;
    case 'rock_mound':
      return 0.58;
    case 'water_trench':
      return 0.6;
    case 'ice_glacier':
      return 0.64;
    case 'shock_crack':
      return 0.14;
    case 'meteor_gouge':
      return 0.11;
    case 'impact':
      return 0.26;
    case 'telekinetic_rip':
      return 0.68;
    case 'slope_cut':
      return 0.26;
    case 'beam_trench':
      return 0.52;
    case 'root_heave':
      return 0.76;
    case 'slash_gouge':
      return 0.22;
    case 'abyss_scar':
      return 0.42;
    default:
      return 0.24;
  }
}

function defaultStampAnimDuration(kind: SurfaceStampKind): number {
  if (kind === 'ice') return 0.44;
  if (kind === 'wet') return 0.38;
  return 0.06;
}

/**
 * Default 3D vertical reach (meters above/below impact elevation) for each landform kind
 * so cliff-bottom strikes (e.g. Fighting `shock_crack` / `slope_cut`) never bleed onto clifftops overhead!
 */
export function defaultCraterVerticalReach(kind: CraterKind, radius: number): number {
  switch (kind) {
    case 'shock_crack':
    case 'slope_cut':
      return Math.min(3.0, Math.max(2.2, radius * 0.58));
    case 'beam_trench':
      return Math.min(3.4, Math.max(2.4, radius * 0.35));
    case 'tectonic_quake':
    case 'fissure':
      return Math.min(9.0, Math.max(5.0, radius * 0.82));
    default:
      return Math.min(4.2, Math.max(2.6, radius * 0.65));
  }
}

export function defaultStampVerticalReach(radius: number): number {
  return Math.min(3.8, Math.max(2.2, radius * 0.52));
}

function evalVerticalReachAttenuation(
  originY: number | undefined,
  sampleY: number | undefined,
  vReach: number,
): number {
  if (originY === undefined || sampleY === undefined || !Number.isFinite(originY) || !Number.isFinite(sampleY)) {
    return 1.0;
  }
  const dy = Math.abs(sampleY - originY);
  const limit = Math.max(0.8, vReach);
  if (dy >= limit) return 0;
  const flatBand = limit * 0.42;
  if (dy <= flatBand) return 1.0;
  return 1.0 - smoothstep01((dy - flatBand) / Math.max(0.25, limit - flatBand));
}

/**
 * Evaluates each skill landform's spatially-propagating kinetic animation factor (`0 -> 1` with organic easing /
 * seismic rumble / directional sweep / damped overshoot settle) so terrain NEVER snaps abruptly in 1 frame!
 */
export function evalCraterKineticFactor(
  kind: CraterKind,
  progress: number,
  fromRatio: number,
  dx: number,
  dz: number,
  lx: number,
  r: number,
): number {
  if (progress >= 1) return 1;
  const t = Math.max(0, Math.min(1, progress));
  const d = Math.hypot(dx, dz);

  // Spatial wave propagation delay (tight impulsive punch for meteor/impact/shock_crack; progressive sweep for quakes/beams/roots!)
  let delay = 0;
  if (kind === 'meteor_gouge') {
    const along01 = Math.max(0, Math.min(1, (lx / Math.max(0.5, r * 1.4) + 1) * 0.5));
    delay = along01 * 0.12;
  } else if (kind === 'impact' || kind === 'shock_crack') {
    delay = Math.min(0.14, (d / Math.max(0.5, r * 1.3)) * 0.14);
  } else if (
    kind === 'water_trench' ||
    kind === 'ice_glacier' ||
    kind === 'slope_cut' ||
    kind === 'beam_trench' ||
    kind === 'slash_gouge' ||
    kind === 'root_heave'
  ) {
    const along01 = Math.max(0, Math.min(1, (lx / Math.max(0.5, r * (kind === 'beam_trench' ? 1.05 : 1.4)) + 1) * 0.5));
    delay = along01 * (kind === 'beam_trench' ? 0.52 : kind === 'root_heave' ? 0.48 : 0.32);
  } else if (kind === 'tectonic_quake' || kind === 'fissure') {
    delay = Math.min(0.36, (d / Math.max(0.5, r * 1.45)) * 0.36);
  } else if (kind === 'abyss_scar') {
    delay = Math.min(0.38, (d / Math.max(0.5, r * 1.25)) * 0.38);
  } else if (kind === 'rock_mound') {
    delay = Math.min(0.32, (d / Math.max(0.5, r * 1.35)) * 0.32);
  } else {
    delay = Math.min(0.24, (d / Math.max(0.5, r * 1.3)) * 0.24);
  }

  const lt = Math.max(0, Math.min(1, (t - delay) / Math.max(0.15, 1 - delay)));
  let curve: number;

  if (kind === 'tectonic_quake' || kind === 'fissure') {
    // Hairline tremor -> slowly intensifying ease-in-out upheaval -> heavy damped rocky settle (NEVER pops on frame 1!)
    if (lt < 0.22) {
      const p = lt / 0.22;
      curve = 0.06 * p * p + Math.sin(p * Math.PI * 3) * 0.025 * p;
    } else if (lt < 0.82) {
      const p = (lt - 0.22) / 0.60;
      const s = p * p * (3 - 2 * p);
      curve = 0.06 + Math.pow(s, 1.35) * 0.99;
    } else {
      const p = (lt - 0.82) / 0.18;
      curve = 1.0 + 0.05 * Math.exp(-p * 3.5) * Math.cos(p * Math.PI * 2.0);
    }
  } else if (kind === 'meteor_gouge') {
    // Hypervelocity kinetic punch: slams ~80% depth within the opening 2 frames under the impact flash, tiny crisp settle!
    const punch = 1 - Math.pow(1 - lt, 4.2);
    const snap = Math.sin(lt * Math.PI) * 0.065 * (1 - lt);
    curve = Math.min(1.06, punch + snap);
  } else if (kind === 'impact') {
    // Fast explosive punch: slams ~60% depth within opening 80ms under blast flash, finishes crisply!
    curve = 1 - Math.pow(1 - lt, 2.2);
  } else if (kind === 'shock_crack') {
    // Instant brittle radial shatter outward from strike impact point!
    curve = 1 - Math.pow(1 - lt, 3.4);
  } else if (kind === 'rock_mound') {
    // Gradual cascading boulder-piling S-curve (starts softly as first rocks land, piles steadily into full scree mound!)
    const s = lt * lt * (3 - 2 * lt);
    curve = Math.pow(s, 1.3);
  } else if (kind === 'slope_cut' || kind === 'slash_gouge') {
    // Crisp high-energy shear cut
    curve = 1 - Math.pow(1 - lt, 2.6);
  } else if (kind === 'beam_trench') {
    // Smooth forward beam-carving propagation
    const s = lt * lt * (3 - 2 * lt);
    curve = Math.pow(s, 1.15);
  } else if (kind === 'root_heave') {
    // Organic subterranean root surge rising steadily through soil with gentle elastic settle
    const s = lt * lt * (3 - 2 * lt);
    curve = Math.pow(s, 1.32) + Math.sin(lt * Math.PI) * 0.045 * lt;
  } else if (kind === 'abyss_scar') {
    // Gravitational collapse inward before snapping into deep dark fissure
    const s = lt * lt * (3 - 2 * lt);
    curve = Math.pow(s, 1.42);
  } else if (kind === 'ice_glacier') {
    // Organic crystalline freeze buildup with gentle icy snap at peak
    const s = lt * lt * (3 - 2 * lt);
    curve = Math.pow(s, 1.35) + Math.sin(lt * Math.PI) * 0.04 * lt;
  } else if (kind === 'telekinetic_rip') {
    // Smooth eerie levitation S-curve
    curve = 0.5 - 0.5 * Math.cos(lt * Math.PI);
  } else {
    // Water erosion / generic impact: smooth organic S-curve escalation
    const s = lt * lt * (3 - 2 * lt);
    curve = Math.pow(s, 1.2);
  }

  return fromRatio + (1 - fromRatio) * curve;
}

export function evalSingleCraterOffset(
  c: TerrainCraterRecord,
  wx: number,
  wz: number,
  baseGroundY?: number,
): number {
  const dx = wx - c.x;
  const dz = wz - c.z;
  const r = Math.max(0.4, c.radius);
  const maxSpan = r * 1.65;
  const dSq = dx * dx + dz * dz;
  if (dSq >= maxSpan * maxSpan) return 0;

  const vAtten = evalVerticalReachAttenuation(
    c.y,
    baseGroundY,
    c.verticalReach ?? defaultCraterVerticalReach(c.kind, r),
  );
  if (vAtten <= 0.0005) return 0;

  const seed = deterministicSeed(c);
  const dir = c.dirAngle ?? 0;
  const cosA = Math.cos(-dir);
  const sinA = Math.sin(-dir);
  const lx = dx * cosA - dz * sinA;
  const lz = dx * sinA + dz * cosA;
  const depth = c.depth;
  const kind = c.kind;

  const animScale =
    c.animProgress !== undefined && c.animProgress < 1
      ? evalCraterKineticFactor(kind, c.animProgress, c.animFromRatio ?? 0, dx, dz, lx, r)
      : 1;
  if (Math.abs(animScale) < 0.0005) return 0;

  let rawOffset = 0;

  if (kind === 'tectonic_quake' || kind === 'fissure') {
    const env = organicDomainEnvelope(dx, dz, r * 1.15, seed);
    if (env <= 0.001) return 0;

    const a0 = dir + (seed % 3.14);
    const a1 = a0 + 1.12 + ((seed * 0.37) % 0.32);
    const a2 = a0 + 2.24 + ((seed * 0.53) % 0.28);

    const c0 = Math.cos(a0), s0 = Math.sin(a0);
    const c1 = Math.cos(a1), s1 = Math.sin(a1);
    const c2 = Math.cos(a2), s2 = Math.sin(a2);

    const along0 = -dx * s0 + dz * c0;
    const along1 = -dx * s1 + dz * c1;
    const along2 = -dx * s2 + dz * c2;

    const p0 = dx * c0 + dz * s0 + Math.sin(along0 * 0.92 + seed) * 0.52 + Math.cos(along0 * 1.85 - seed) * 0.2;
    const p1 = dx * c1 + dz * s1 + Math.sin(along1 * 0.84 + seed * 1.9) * 0.44 - 0.55;
    const p2 = dx * c2 + dz * s2 + Math.cos(along2 * 0.78 - seed * 1.3) * 0.38 + 0.48;

    const w0 = Math.tanh(p0 * 1.85);
    const w1 = Math.tanh(p1 * 1.65);
    const w2 = Math.tanh(p2 * 1.55);

    const slabLift =
      (w0 * 0.48 + w1 * -0.36 + w2 * 0.3 + w0 * w1 * -0.44 + w1 * w2 * 0.32) * depth * 0.96;
    const slabTilt = ((lx * w0 - lz * w1) / Math.max(1.2, r)) * depth * 0.24;

    const mainRift = -depth * 1.08 * Math.exp(-(p0 * p0) / Math.max(0.32, r * r * 0.048));
    const subRift = -depth * 0.48 * Math.exp(-(p1 * p1) / Math.max(0.24, r * r * 0.032)) * (p0 > 0 ? 1 : 0.25);

    rawOffset = (slabLift + slabTilt + mainRift + subRift) * env;
  } else if (kind === 'rock_mound') {
    const env = organicDomainEnvelope(dx, dz, r, seed);
    if (env <= 0.001) return 0;

    let mound = 0;
    const peakCount = 5;
    for (let i = 0; i < peakCount; i++) {
      const ang = seed * 1.3 + i * 1.28 + Math.sin(seed + i * 2.7) * 0.35;
      const distOff = i === 0 ? r * 0.12 : r * (0.28 + ((i * 0.19 + seed * 0.07) % 0.38));
      const px = Math.cos(ang) * distOff;
      const pz = Math.sin(ang) * distOff;
      const peakR = r * (i === 0 ? 0.56 : 0.32 + (i % 3) * 0.08);
      const pdx = dx - px;
      const pdz = dz - pz;
      const pAng = Math.atan2(pdz, pdx);
      const facet = 1 + 0.22 * Math.cos(pAng * 3 + seed + i * 1.7) + 0.12 * Math.sin(pAng * 5 - i);
      const pd = Math.hypot(pdx, pdz) / Math.max(0.3, peakR * facet);
      if (pd < 1) {
        const h = Math.pow(1 - pd, 1.25) * depth * (i === 0 ? 1.05 : 0.68 + (i % 2) * 0.24);
        if (h > mound) mound = h;
      }
    }
    const d = Math.hypot(dx, dz);
    const scuff = -depth * 0.14 * Math.exp(-Math.pow((d - r * 0.86) / (r * 0.22), 2));
    rawOffset = (mound + scuff) * env;
  } else if (kind === 'water_trench') {
    const halfLen = r * 1.42;
    if (Math.abs(lx) >= halfLen) return 0;
    const lenT = 1.0 - smoothstep01(Math.abs(lx) / halfLen);
    const meander = Math.sin(lx * 0.72 + seed) * r * 0.16;
    const lat = Math.abs(lz - meander);
    const chanW = r * (0.34 + 0.08 * Math.sin(lx * 0.5 - seed));
    if (lat >= chanW * 2.4) return 0;

    if (lat < chanW) {
      const cT = Math.cos((lat / chanW) * Math.PI * 0.5);
      rawOffset = -depth * 0.68 * cT * cT * lenT;
    } else {
      const bankT = 1.0 - smoothstep01((lat - chanW) / (chanW * 1.35));
      const crest = Math.sin(bankT * Math.PI);
      rawOffset = depth * 0.22 * crest * lenT;
    }
  } else if (kind === 'ice_glacier') {
    const halfLen = r * 1.32;
    if (Math.abs(lx) >= halfLen || Math.abs(lz) >= r * 0.92) return 0;
    const lenT = 1.0 - smoothstep01(Math.abs(lx) / halfLen);
    const latT = 1.0 - smoothstep01(Math.abs(lz) / (r * 0.88));
    const chevron = Math.abs(Math.sin(lx * 1.15 - Math.abs(lz) * 1.35 + seed));
    const spine = Math.pow(chevron, 0.75) * 0.65 + 0.35;
    rawOffset = depth * 0.62 * spine * lenT * latT;
  } else if (kind === 'shock_crack') {
    const env = organicDomainEnvelope(dx, dz, r * 1.08, seed);
    if (env <= 0.001) return 0;
    const d = Math.hypot(dx, dz);
    const ang = Math.atan2(dz, dx);
    let crack = 0;
    let buckle = 0;
    for (let k = 0; k < 5; k++) {
      const rayA = dir + k * ((Math.PI * 2) / 5) + Math.sin(seed + k * 2.1) * 0.26;
      const kink = Math.sin(d * 1.25 + seed + k) * 0.14;
      let diff = ang - (rayA + kink);
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      const perp = Math.abs(Math.sin(diff)) * d;
      if (Math.cos(diff) > 0 && d < r * 1.18) {
        const rayFade = 1 - smoothstep01(d / (r * 1.15));
        const cVal = Math.exp(-(perp * perp) / 0.16) * rayFade;
        if (cVal > crack) crack = cVal;
        const bVal = Math.exp(-Math.pow((perp - 0.52) / 0.26, 2)) * rayFade;
        if (bVal > buckle) buckle = bVal;
      }
    }
    const centerDent = d < r * 0.38 ? Math.pow(1 - d / (r * 0.38), 1.6) * 0.55 : 0;
    rawOffset = (-depth * Math.max(centerDent, crack * 0.78) + depth * buckle * 0.3) * env;
  } else if (kind === 'meteor_gouge') {
    // Steep fractured impact crater pit + ragged upturned side ejecta collar + bold forward plow ridge (keeps entry rear open!)
    const u = lx / (r * 1.48);
    const v = lz / (r * 0.78);
    const eSq = u * u + v * v;
    if (eSq >= 1.38 * 1.38) return 0;
    const e = Math.sqrt(eSq);
    const ang = Math.atan2(v, u);
    const rough = 1 + 0.16 * Math.sin(ang * 5 + seed) + 0.09 * Math.cos(ang * 7 - seed * 1.3);
    const ne = e / rough;
    const gougeU = (lx + r * 0.18) / (r * 1.02);
    const gougeV = lz / (r * 0.62);
    const gD = Math.hypot(gougeU, gougeV) / (1 + 0.11 * Math.sin(ang * 6 + seed));
    // Steep fractured pit walls & slightly terraced rocky floor (not a soft marshmallow spoon dent!)
    const wall = gD < 1 ? Math.pow(Math.cos(gD * Math.PI * 0.5), 1.12) : 0;
    const floorJagged = gD < 0.75 ? 1 + 0.09 * Math.sin(lx * 2.4 + seed) * Math.cos(lz * 2.3 - seed) : 1;
    const trench = gD < 1 ? -depth * 1.04 * wall * floorJagged : 0;
    // Displaced forward soil plow mound ahead along +lx
    const plowU = (lx - r * 0.85) / (r * 0.64);
    const plowV = lz / (r * 0.8);
    const pD = Math.hypot(plowU, plowV);
    const plowTeeth = 0.84 + 0.22 * Math.sin(ang * 7 + seed * 1.7);
    const plow = pD < 1 ? depth * 0.62 * plowTeeth * Math.pow(Math.cos(pD * Math.PI * 0.5), 1.25) : 0;
    // Jagged upturned crater rim collar along the sides & front (leaving rear entry low so sky trajectory reads cleanly!)
    const frontMask = smoothstep01((lx / r + 0.55) / 0.75);
    const rimTeeth = 0.76 + 0.28 * Math.sin(ang * 8 - seed * 0.9);
    const sideBank =
      ne > 0.7 && ne < 1.22
        ? depth * 0.3 * rimTeeth * frontMask * Math.sin(((ne - 0.7) / 0.52) * Math.PI)
        : 0;
    rawOffset = trench + plow + sideBank;
  } else if (kind === 'telekinetic_rip') {
    const env = organicDomainEnvelope(dx, dz, r * 1.05, seed);
    if (env <= 0.001) return 0;
    const d = Math.hypot(dx, dz);
    const ang = Math.atan2(dz, dx);
    const ripple = Math.sin(d * 1.55 - seed + Math.sin(ang * 3 + seed) * 1.1);
    const clod = Math.cos(dx * 0.9 + seed) * Math.sin(dz * 0.95 - seed);
    rawOffset = depth * (ripple * 0.34 + clod * 0.22) * env;
  } else if (kind === 'slope_cut') {
    // Directional horizontal wedge carved into a rising hillside + downslope landslide talus pile!
    const cutU = (lx - r * 0.32) / (r * 1.08);
    const cutV = lz / (r * 0.78);
    const cutD = Math.hypot(cutU, cutV);
    const jag = 1 + 0.14 * Math.sin(Math.atan2(cutV, cutU) * 5 + seed);
    const nCutD = cutD / jag;
    const wedgeCut = nCutD < 1 ? -depth * 1.15 * Math.pow(Math.cos(nCutD * Math.PI * 0.5), 1.55) : 0;

    // Landslide rubble apron dumped slightly behind/downslope of the strike face
    const talusU = (lx + r * 0.85) / (r * 0.76);
    const talusV = lz / (r * 0.96);
    const talusD = Math.hypot(talusU, talusV);
    const talusPile = talusD < 1 ? depth * 0.42 * Math.pow(Math.cos(talusD * Math.PI * 0.5), 1.35) : 0;

    // Fractured lateral rock shoulders framing the directional notch
    const lat = Math.abs(lz);
    const sideBank =
      lx > -r * 0.4 && lx < r * 1.15 && lat > r * 0.62 && lat < r * 1.15
        ? depth * 0.18 * Math.sin(((lat - r * 0.62) / (r * 0.53)) * Math.PI) * (1 - Math.abs(lx - r * 0.35) / (r * 0.9))
        : 0;
    rawOffset = wedgeCut + talusPile + sideBank;
  } else if (kind === 'beam_trench') {
    // Full-line laser/cannon furrow carved cleanly along the ENTIRE caster -> target beam segment!
    // `r` stores half the beam path length; trench width scales organically with depth.
    const halfLen = Math.max(1.8, r);
    const endFadeSpan = Math.min(2.0, halfLen * 0.28);
    const distPastEnd = Math.abs(lx) - (halfLen - endFadeSpan);
    if (Math.abs(lx) >= halfLen + 0.8) return 0;
    const lenEnv =
      distPastEnd <= 0
        ? 1.0
        : 1.0 - smoothstep01(distPastEnd / Math.max(0.35, endFadeSpan + 0.8));

    // Organic slight thermal wander & rocky edge jaggedness so every beam scar feels unique!
    const wander = Math.sin(lx * 0.62 + seed) * 0.18 + Math.cos(lx * 1.35 - seed * 1.4) * 0.08;
    const lat = Math.abs(lz - wander);
    const trenchW = Math.max(0.85, Math.min(2.3, 0.78 + depth * 0.58 + Math.sin(lx * 0.95 + seed) * 0.14));
    if (lat >= trenchW * 2.35) return 0;

    if (lat < trenchW) {
      const u = lat / trenchW;
      // Crisp deep laser-cut U-groove with slightly deeper terminal blast pocket near +halfLen!
      const tipBoost = lx > halfLen * 0.45 ? 1.18 : 1.0;
      rawOffset = -depth * tipBoost * Math.pow(Math.cos(u * Math.PI * 0.5), 1.35) * lenEnv;
    } else {
      // Buckled seared ridge shoulders along both sides of the sliced trench
      const bankT = (lat - trenchW) / (trenchW * 1.35);
      const ridge = Math.sin(Math.min(1, bankT) * Math.PI);
      rawOffset = depth * 0.28 * ridge * lenEnv;
    }
  } else if (kind === 'root_heave') {
    // Grass: organic irregular wandering subterranean root ridges (randomized count/curvatures per seed!)
    const env = organicDomainEnvelope(dx, dz, r * 1.18, seed);
    if (env <= 0.001) return 0;
    const d = Math.hypot(dx, dz);
    const ang = Math.atan2(dz, dx);
    const rayCount = 3 + (Math.floor(seed * 7.3) % 3); // 3..5 uneven root branches
    let rootRidge = 0;
    for (let k = 0; k < rayCount; k++) {
      const baseA = dir + Math.sin(seed * 1.7 + k * 2.63) * Math.PI;
      const twist =
        Math.sin(d * (0.95 + (k % 2) * 0.38) + seed * 1.3 + k * 2.1) * 0.34 +
        Math.cos(d * 1.9 - seed + k) * 0.14;
      let diff = ang - (baseA + twist);
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      const perp = Math.abs(Math.sin(diff)) * d;
      const rayReach = r * (0.82 + ((seed * 0.23 + k * 0.31) % 0.45));
      if (d < rayReach) {
        const lenFade = 1 - smoothstep01(d / rayReach);
        const ridge = Math.exp(-(perp * perp) / Math.max(0.16, r * r * (0.02 + (k % 3) * 0.008))) * lenFade;
        const hScale = 0.68 + ((seed * 0.19 + k * 0.27) % 0.36);
        if (ridge * hScale > rootRidge) rootRidge = ridge * hScale;
      }
    }
    const centerCrown = d < r * 0.44 ? Math.pow(1 - d / (r * 0.44), 1.45) * 0.62 : 0;
    const knotNoise = Math.sin(dx * 1.4 + seed) * Math.cos(dz * 1.35 - seed * 1.2) * 0.12;
    rawOffset = depth * (Math.max(centerCrown, rootRidge * 0.92) + knotNoise * rootRidge) * env;
  } else if (kind === 'slash_gouge') {
    // Steel / Heavy Bug: 2–4 chaotic crisscrossing jagged blade trenches (unique asymmetric angles & lengths per seed!)
    const maxSpanR = r * 1.45;
    if (Math.abs(lx) >= maxSpanR || Math.abs(lz) >= maxSpanR) return 0;
    const gashCount = 2 + (Math.floor(seed * 5.7) % 3); // 2..4 asymmetric blade slashes
    let cutDepth = 0;
    let burr = 0;
    for (let k = 0; k < gashCount; k++) {
      const gAng = k === 0 ? 0 : Math.sin(seed * 2.1 + k * 3.17) * 0.95;
      const ca = Math.cos(gAng);
      const sa = Math.sin(gAng);
      const offX = k === 0 ? 0 : Math.sin(seed * 1.3 + k * 2.4) * r * 0.32;
      const offZ = k === 0 ? 0 : Math.cos(seed * 1.7 - k * 2.9) * r * 0.42;
      const gx = (lx - offX) * ca - (lz - offZ) * sa;
      const gz = (lx - offX) * sa + (lz - offZ) * ca;
      const halfLen = r * (k === 0 ? 1.32 : 0.78 + ((seed * 0.17 + k * 0.29) % 0.55));
      if (Math.abs(gx) >= halfLen) continue;
      const lenEnv = 1.0 - smoothstep01(Math.abs(gx) / halfLen);
      const curveOffset =
        k === 0
          ? Math.sin(gx * 0.75) * Math.cos(seed * 1.37) * r * 0.085
          : Math.sin(gx * 0.7 + seed + k * 1.8) * r * 0.08;
      const lat = Math.abs(gz - curveOffset);
      const bladeW = Math.max(0.22, r * (k === 0 ? 0.12 : 0.085 + (k % 2) * 0.025));
      if (lat < bladeW) {
        const g = (1 - lat / bladeW) * (k === 0 ? 1.0 : 0.72) * lenEnv;
        if (g > cutDepth) cutDepth = g;
      } else if (lat < bladeW * 2.4) {
        const b = Math.sin(((lat - bladeW) / (bladeW * 1.4)) * Math.PI) * 0.32 * lenEnv;
        if (b > burr) burr = b;
      }
    }
    const netBurr = burr * Math.max(0, 1 - cutDepth * 1.6);
    rawOffset = -depth * 0.96 * cutDepth + depth * netBurr;
  } else if (kind === 'abyss_scar') {
    // Dark: ragged asymmetric fractured obsidian rift + crooked radiating shadow teeth
    const env = organicDomainEnvelope(dx, dz, r * 1.18, seed);
    if (env <= 0.001) return 0;
    const d = Math.hypot(dx, dz);
    const ang = Math.atan2(dz, dx);
    const fang =
      1 +
      0.3 * Math.sin(ang * 3 + seed * 1.4) +
      0.22 * Math.cos(ang * 5 - seed * 1.9) +
      0.14 * Math.sin(ang * 8 + seed * 0.7);
    const nd = d / Math.max(0.35, r * 0.82 * fang);
    const voidBowl = nd < 1 ? -depth * 0.96 * Math.pow(1 - nd * nd, 1.35) : 0;
    const rimTooth = nd >= 0.68 && nd < 1.34 ? depth * 0.36 * Math.sin(((nd - 0.68) / 0.66) * Math.PI) : 0;
    rawOffset = (voidBowl + rimTooth) * env;
  } else {
    const d = Math.hypot(dx, dz);
    const ang = Math.atan2(dz, dx);
    const warp = 1 + 0.16 * Math.sin(ang * 3 + seed) + 0.1 * Math.cos(ang * 5 - seed * 1.5);
    const nr = d / Math.max(0.3, r * warp);
    if (nr >= 1.38) return 0;
    if (nr < 0.92) {
      const bowl = Math.cos((nr / 0.92) * Math.PI * 0.5);
      rawOffset = -depth * bowl * bowl + smoothstep01((nr - 0.62) / 0.3) * c.rimHeight * 0.65;
    } else {
      const rimT = 1.0 - smoothstep01((nr - 0.92) / 0.46);
      rawOffset = c.rimHeight * rimT;
    }
  }

  return rawOffset * animScale * vAtten;
}

export interface TerrainDeformationRegion {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface WorldDestructionManager3D {
  worldScope: string;
  revision: number;
  dirtyForSave: boolean;
  /** GPU 128x128 RGBA DataTexture (R=scorch, G=ice, B=wet, A=0.5 + craterRelief) */
  surfaceMapTex: THREE.DataTexture;
  surfaceMapBounds: THREE.Vector4; // (originX, originZ, invSpan, active)
  /** Active lookup collections */
  getCraterCount: () => number;
  getStampCount: () => number;
  getPropCount: () => number;
  getAllCraters: () => readonly TerrainCraterRecord[];
  getAllStamps: () => readonly SurfaceStampRecord[];
  getPropRecord: (id: string) => DestructiblePropRecord | undefined;
  /** Sample combined crater height offset at `(wx, wz)` in O(1) via chunk buckets (optional `baseGroundY` enables 3D cliff vertical isolation) */
  sampleCraterOffset: (wx: number, wz: number, baseGroundY?: number) => number;
  /** Sample combined surface status at `(wx, wz)` (for gameplay slipperiness, conductivity, fire spread; optional `baseGroundY` enables 3D cliff isolation) */
  sampleSurfaceState: (
    wx: number,
    wz: number,
    baseGroundY?: number,
  ) => { scorch: number; ice: number; wet: number; craterDepth: number };
  /** Carve or deepen a real terrain crater; returns modified world bounds if applied */
  addCrater: (params: {
    x: number;
    /** Optional base terrain elevation (meters) at impact center for 3D cliff vertical isolation */
    y?: number;
    z: number;
    radius: number;
    /** Optional vertical reach (meters) above/below `y` */
    verticalReach?: number;
    depth: number;
    kind?: CraterKind;
    biome: BiomeId;
    urbanProtection?: number; // 0 = pure wilderness, 1 = protected city road/foundation
    dirAngle?: number;
    seed?: number;
    /** Set true to skip kinetic rise/carve animation (defaults to false for smooth kinetic curve) */
    instant?: boolean;
    nowMs?: number;
  }) => { applied: boolean; crater: TerrainCraterRecord | null; bounds: TerrainDeformationRegion | null };
  /** Paint a persistent surface stamp (scorch / ice / wet / crater_rim) */
  addSurfaceStamp: (params: {
    x: number;
    /** Optional base terrain elevation (meters) at stamp center for 3D cliff vertical isolation */
    y?: number;
    z: number;
    radius: number;
    /** Optional vertical reach (meters) above/below `y` */
    verticalReach?: number;
    kind: SurfaceStampKind;
    intensity?: number;
    nowMs?: number;
  }) => SurfaceStampRecord;
  /** Apply elemental damage to a world tree/rock/bush with dynamic material × type × weather resistance */
  damageProp: (params: {
    id: string;
    kind: PropDestructionKind;
    material: DestructibleMaterialKind;
    x: number;
    z: number;
    scale: number;
    rawPower: number;
    skillType: PokemonType18;
    weather: DestructionWeatherContext;
    nowMs?: number;
  }) => {
    record: DestructiblePropRecord;
    evalResult: MaterialResistanceEval;
    justDestroyed: boolean;
    justDefoliated: boolean;
    justIgnited: boolean;
    justExtinguished: boolean;
    justShattered: boolean;
  };
  /** Revive / accelerate regrowth of damaged or felled trees & bushes and extinguish wildfires (Grass / Fairy synergy!) */
  nurtureFloraNear: (params: {
    x: number;
    z: number;
    radius: number;
    boost?: number;
    extinguishOnly?: boolean;
    nowMs?: number;
  }) => { revivedIds: string[]; extinguishedIds: string[] };
  /** Step natural weather & time recovery (works live AND retroactively on load!) */
  tickRecovery: (
    dtSec: number,
    weather: DestructionWeatherContext,
    recoverySpeed: WorldDestructionRecoverySpeed,
    nowMs?: number,
  ) => {
    terrainChanged: boolean;
    changedBounds?: TerrainDeformationRegion;
    animationSettled: boolean;
    /** Live camera shake intensity (0..1.5) generated by actively deforming craters/rock-mounds/quakes this frame */
    activeDeformationShake: number;
    propsChanged: string[];
    burningProps: DestructiblePropRecord[];
  };
  /** Rebake the 128x128 GPU surface state DataTexture centered on the player when moved or modified */
  syncSurfaceMapAround: (
    playerX: number,
    playerZ: number,
    force?: boolean,
    getBaseHeight?: (wx: number, wz: number) => number,
  ) => boolean;
  /** Export compact delta snapshot for IndexedDB & SaveBundle export */
  exportSnapshot: (nowMs?: number) => WorldDestructionSnapshotV1;
  /** Load snapshot & retroactively apply weather/time healing since savedAtMs */
  importSnapshot: (
    snap: WorldDestructionSnapshotV1 | null | undefined,
    weather: DestructionWeatherContext,
    recoverySpeed: WorldDestructionRecoverySpeed,
    nowMs?: number,
  ) => void;
  /** Clear all destruction in this world scope */
  resetAll: () => void;
  dispose: () => void;
}

const RECOVERY_SPEED_MULT: Record<WorldDestructionRecoverySpeed, number> = {
  permanent: 0,
  slow: 0.45,
  normal: 1.0,
  fast: 2.6,
};

/** Global active crater sampler bridge so `getTerrainHeight3D(wx, wz)` reads real craters with O(1) zero-alloc overhead! */
let activeGlobalDestructionManager: WorldDestructionManager3D | null = null;

export function setActiveWorldDestructionManager3D(mgr: WorldDestructionManager3D | null): void {
  activeGlobalDestructionManager = mgr;
}

export function getActiveWorldDestructionManager3D(): WorldDestructionManager3D | null {
  return activeGlobalDestructionManager;
}

export function sampleActiveTerrainCraterOffset3D(wx: number, wz: number, baseGroundY?: number): number {
  const mgr = activeGlobalDestructionManager;
  if (!mgr) return 0;
  return mgr.sampleCraterOffset(wx, wz, baseGroundY);
}

export function createWorldDestructionManager3D(worldScope = 'overland'): WorldDestructionManager3D {
  const craters: TerrainCraterRecord[] = [];
  const stamps: SurfaceStampRecord[] = [];
  const props = new Map<string, DestructiblePropRecord>();

  const craterBuckets = new Map<string, TerrainCraterRecord[]>();
  const stampBuckets = new Map<string, SurfaceStampRecord[]>();

  const texData = new Uint8Array(DESTRUCT_MAP_RES * DESTRUCT_MAP_RES * 4);
  // Initialize Alpha channel to 128 (0.5 = zero relief)
  for (let i = 3; i < texData.length; i += 4) {
    texData[i] = 128;
  }
  const surfaceMapTex = new THREE.DataTexture(
    texData,
    DESTRUCT_MAP_RES,
    DESTRUCT_MAP_RES,
    THREE.RGBAFormat,
    THREE.UnsignedByteType,
  );
  surfaceMapTex.magFilter = THREE.LinearFilter;
  surfaceMapTex.minFilter = THREE.LinearFilter;
  surfaceMapTex.wrapS = THREE.ClampToEdgeWrapping;
  surfaceMapTex.wrapT = THREE.ClampToEdgeWrapping;
  surfaceMapTex.needsUpdate = true;

  const surfaceMapBounds = new THREE.Vector4(0, 0, 1 / DESTRUCT_MAP_SPAN_M, 0);

  let revision = 0;
  let lastBakedRev = -1;
  let lastBakeOriginX = Number.NaN;
  let lastBakeOriginZ = Number.NaN;
  let nextSeq = 1;

  const addToBucket = <T extends { x: number; z: number; radius: number }>(
    map: Map<string, T[]>,
    item: T,
  ) => {
    const pad = item.radius * 1.45;
    const minCx = Math.floor((item.x - pad) / CHUNK_SIZE);
    const maxCx = Math.floor((item.x + pad) / CHUNK_SIZE);
    const minCz = Math.floor((item.z - pad) / CHUNK_SIZE);
    const maxCz = Math.floor((item.z + pad) / CHUNK_SIZE);
    for (let cz = minCz; cz <= maxCz; cz++) {
      for (let cx = minCx; cx <= maxCx; cx++) {
        const key = `${cx},${cz}`;
        let list = map.get(key);
        if (!list) {
          list = [];
          map.set(key, list);
        }
        list.push(item);
      }
    }
  };

  const rebuildBuckets = () => {
    craterBuckets.clear();
    for (let i = 0; i < craters.length; i++) addToBucket(craterBuckets, craters[i]);
    stampBuckets.clear();
    for (let i = 0; i < stamps.length; i++) addToBucket(stampBuckets, stamps[i]);
  };

  const sampleCraterOffset = (wx: number, wz: number, baseGroundY?: number): number => {
    if (craters.length === 0) return 0;
    const list = craterBuckets.get(chunkKeyFor(wx, wz));
    if (!list || list.length === 0) return 0;
    let sum = 0;
    for (let i = 0; i < list.length; i++) {
      sum += evalSingleCraterOffset(list[i], wx, wz, baseGroundY);
    }
    // Unlimited additive terrain stacking (only guard against non-finite values!)
    return Number.isFinite(sum) ? sum : 0;
  };

  const sampleSurfaceState = (wx: number, wz: number, baseGroundY?: number) => {
    let scorch = 0;
    let ice = 0;
    let wet = 0;
    const list = stampBuckets.get(chunkKeyFor(wx, wz));
    if (list) {
      for (let i = 0; i < list.length; i++) {
        const s = list[i];
        const dx = wx - s.x;
        const dz = wz - s.z;
        const rSq = s.radius * s.radius;
        const dSq = dx * dx + dz * dz;
        if (dSq >= rSq) continue;
        const vAtten = evalVerticalReachAttenuation(
          s.y,
          baseGroundY,
          s.verticalReach ?? defaultStampVerticalReach(s.radius),
        );
        if (vAtten <= 0.0005) continue;
        const w = (1 - smoothstep01(Math.sqrt(dSq) / s.radius)) * s.intensity * vAtten;
        if (s.kind === 'scorch') scorch = Math.max(scorch, w);
        else if (s.kind === 'ice') ice = Math.max(ice, w);
        else if (s.kind === 'wet') wet = Math.max(wet, w);
      }
    }
    const offset = sampleCraterOffset(wx, wz, baseGroundY);
    return {
      scorch,
      ice,
      wet,
      craterDepth: offset < 0 ? -offset : 0,
    };
  };

  const addSurfaceStamp: WorldDestructionManager3D['addSurfaceStamp'] = ({
    x,
    y,
    z,
    radius,
    verticalReach,
    kind,
    intensity = 0.85,
    nowMs = Date.now(),
  }) => {
    const r = Math.max(0.75, Math.min(18.0, radius));
    const clampedI = Math.max(0.1, Math.min(1.0, intensity));
    const roundedY = typeof y === 'number' && Number.isFinite(y) ? Math.round(y * 100) / 100 : undefined;
    const effVReach =
      typeof verticalReach === 'number' && Number.isFinite(verticalReach)
        ? Math.round(Math.max(1.2, Math.min(12.0, verticalReach)) * 100) / 100
        : undefined;
    const cancelVLimit = effVReach ?? defaultStampVerticalReach(r);

    // Elemental cancellation on overlapping existing stamps (respecting 3D cliff height separation!)
    // Fire melts ice & dries wet; Water extinguishes scorch; Ice freezes wet!
    const nearby = stampBuckets.get(chunkKeyFor(x, z));
    if (nearby) {
      for (let i = 0; i < nearby.length; i++) {
        const s = nearby[i];
        const d = Math.hypot(s.x - x, s.z - z);
        if (d > s.radius + r) continue;
        if (roundedY !== undefined && s.y !== undefined) {
          const vLim = Math.max(cancelVLimit, s.verticalReach ?? defaultStampVerticalReach(s.radius));
          if (Math.abs(s.y - roundedY) >= vLim) continue;
        }
        if (kind === 'scorch' && s.kind === 'ice') {
          s.intensity = Math.max(0, s.intensity - clampedI * 0.85);
          s.updatedAtMs = nowMs;
        } else if (kind === 'wet' && s.kind === 'scorch') {
          s.intensity = Math.max(0, s.intensity - clampedI * 0.65);
          s.updatedAtMs = nowMs;
        } else if (kind === 'ice' && s.kind === 'wet') {
          s.kind = 'ice';
          s.intensity = Math.min(1, Math.max(s.intensity, clampedI));
          s.updatedAtMs = nowMs;
        }
      }
    }

    // Merge into existing close stamp of same kind on the same elevation tier to keep memory super compact
    if (nearby) {
      for (let i = 0; i < nearby.length; i++) {
        const s = nearby[i];
        if (s.kind !== kind) continue;
        if (roundedY !== undefined && s.y !== undefined && Math.abs(s.y - roundedY) > 1.8) continue;
        if (Math.hypot(s.x - x, s.z - z) < Math.min(s.radius, r) * 0.52) {
          s.radius = Math.min(18.0, Math.max(s.radius, r * 1.04));
          s.intensity = Math.min(1.0, Math.max(s.intensity, clampedI));
          s.updatedAtMs = nowMs;
          mgr.revision += 1;
          mgr.dirtyForSave = true;
          return s;
        }
      }
    }

    const stamp: SurfaceStampRecord = {
      id: `st_${nowMs.toString(36)}_${nextSeq++}`,
      x: Math.round(x * 10) / 10,
      ...(roundedY !== undefined ? { y: roundedY } : {}),
      z: Math.round(z * 10) / 10,
      radius: Math.round(r * 10) / 10,
      ...(effVReach !== undefined ? { verticalReach: effVReach } : {}),
      kind,
      intensity: clampedI,
      animProgress: 0,
      animDuration: defaultStampAnimDuration(kind),
      createdAtMs: nowMs,
      updatedAtMs: nowMs,
    };
    stamps.push(stamp);
    if (stamps.length > MAX_WORLD_STAMPS) {
      stamps.splice(0, stamps.length - MAX_WORLD_STAMPS);
      rebuildBuckets();
    } else {
      addToBucket(stampBuckets, stamp);
    }
    mgr.revision += 1;
    mgr.dirtyForSave = true;
    return stamp;
  };

  const addCrater: WorldDestructionManager3D['addCrater'] = ({
    x,
    y,
    z,
    radius,
    verticalReach,
    depth,
    kind = 'impact',
    biome,
    urbanProtection = 0,
    dirAngle,
    seed,
    instant = false,
    nowMs = Date.now(),
  }) => {
    const roundedY = typeof y === 'number' && Number.isFinite(y) ? Math.round(y * 100) / 100 : undefined;
    const effVReach =
      typeof verticalReach === 'number' && Number.isFinite(verticalReach)
        ? Math.round(Math.max(1.2, verticalReach) * 100) / 100
        : undefined;
    const prot = Math.max(0, Math.min(1, urbanProtection));
    if (prot >= 0.85) {
      addSurfaceStamp({
        x,
        y: roundedY,
        z,
        radius: Math.min(radius, 3.2),
        verticalReach: effVReach,
        kind: 'scorch',
        intensity: 0.45,
        nowMs,
      });
      return { applied: false, crater: null, bounds: null };
    }

    const safeDepth = Number.isFinite(depth) ? depth : 0.8;
    const safeRadius = Number.isFinite(radius) ? radius : 2.5;
    let effDepth = Math.max(0.22, safeDepth * (1 - prot));
    let effRadius = Math.max(1.25, safeRadius * (1 - prot * 0.4));
    // Volume-conserving granular repose spread when stacking rock mounds on the same spot
    // so repeated Rock Slides form broad natural scree hills instead of thin spikes!
    if (kind === 'rock_mound') {
      const existingLift = Math.max(0, sampleCraterOffset(x, z, roundedY));
      if (existingLift > 0.25) {
        effRadius = effRadius * (1 + Math.min(2.2, existingLift * 0.22));
        effDepth = Math.max(0.26, effDepth / (1 + existingLift * 0.14));
      }
    }
    const rimHeight = Math.min(Math.max(0.6, effDepth * 0.24), effDepth * 0.35);

    // Deterministic fallback seed when caller omits `seed` (live skill casts pass a random seed for organic variety!)
    const chosenSeed =
      typeof seed === 'number' && Number.isFinite(seed)
        ? Math.round(seed * 100) / 100
        : Math.round((((nowMs * 0.001 + nextSeq * 7.31 + x * 0.37 + z * 0.61) % 97) + 97) % 97 * 100) / 100;

    const crater: TerrainCraterRecord = {
      id: `cr_${nowMs.toString(36)}_${nextSeq++}`,
      x: Math.round(x * 10) / 10,
      ...(roundedY !== undefined ? { y: roundedY } : {}),
      z: Math.round(z * 10) / 10,
      radius: Math.round(effRadius * 10) / 10,
      ...(effVReach !== undefined ? { verticalReach: effVReach } : {}),
      depth: Math.round(effDepth * 100) / 100,
      originalDepth: Math.round(effDepth * 100) / 100,
      rimHeight: Math.round(rimHeight * 100) / 100,
      kind,
      biome,
      dirAngle: typeof dirAngle === 'number' && Number.isFinite(dirAngle) ? Math.round(dirAngle * 1000) / 1000 : 0,
      seed: chosenSeed,
      animProgress: instant ? 1 : 0,
      animDuration:
        kind === 'meteor_gouge' || kind === 'impact' || kind === 'shock_crack'
          ? defaultCraterAnimDuration(kind) * (1 + Math.min(0.45, Math.max(0, effDepth - 1.4) * 0.12))
          : defaultCraterAnimDuration(kind) *
            (1 +
              (effDepth > 1.4 ? Math.min(2.8, (effDepth - 1.4) * 0.32) : 0) +
              (effRadius > 6.5 ? Math.min(1.8, (effRadius - 6.5) * 0.06) : 0)),
      animFromRatio: 0,
      createdAtMs: nowMs,
      updatedAtMs: nowMs,
    };

    craters.push(crater);
    if (craters.length > MAX_WORLD_CRATERS) {
      // Coalesce oldest overflow entry into a nearby settled crater of the same kind on the same elevation tier
      // so stacked mountains/canyons never vanish or hit a ceiling even after 640+ casts!
      const oldest = craters.shift()!;
      let mergedIntoExisting = false;
      for (let i = 0; i < craters.length; i++) {
        const target = craters[i];
        if (
          target.kind === oldest.kind &&
          (target.animProgress === undefined || target.animProgress >= 1) &&
          (target.y === undefined || oldest.y === undefined || Math.abs(target.y - oldest.y) <= 2.4) &&
          Math.hypot(target.x - oldest.x, target.z - oldest.z) <= Math.max(target.radius, oldest.radius) * 0.75
        ) {
          target.depth = Math.round((target.depth + oldest.depth) * 100) / 100;
          target.originalDepth = Math.max(target.originalDepth, target.depth);
          target.radius = Math.max(target.radius, oldest.radius);
          target.rimHeight = Math.min(2.4, target.depth * 0.24);
          mergedIntoExisting = true;
          break;
        }
      }
      if (!mergedIntoExisting && oldest.depth > 0.06) {
        // Fallback: keep bounding array size clean when distant craters roll off
      }
      rebuildBuckets();
    } else {
      addToBucket(craterBuckets, crater);
    }

    mgr.revision += 1;
    mgr.dirtyForSave = true;
    const pad = crater.radius * 1.7;
    return {
      applied: true,
      crater,
      bounds: { minX: crater.x - pad, maxX: crater.x + pad, minZ: crater.z - pad, maxZ: crater.z + pad },
    };
  };

  const damageProp: WorldDestructionManager3D['damageProp'] = ({
    id,
    kind,
    material,
    x,
    z,
    scale,
    rawPower,
    skillType,
    weather,
    nowMs = Date.now(),
  }) => {
    let rec = props.get(id);
    if (!rec) {
      const maxHp = computePropMaxHp3D(material, scale);
      rec = {
        id,
        kind,
        material,
        x: Math.round(x * 10) / 10,
        z: Math.round(z * 10) / 10,
        scale: Math.round(scale * 100) / 100,
        hp: maxHp,
        maxHp,
        status: 'intact',
        ...(kind === 'tree' ? { leafIntegrity: 1 } : {}),
        burnTimer: 0,
        regrowProgress: 1,
        createdAtMs: nowMs,
        updatedAtMs: nowMs,
      };
      props.set(id, rec);
      if (props.size > MAX_WORLD_PROPS) {
        const oldestKey = props.keys().next().value;
        if (oldestKey) props.delete(oldestKey);
      }
    }

    const evalResult = evaluateObjectDestruction3D({
      rawPower,
      skillType,
      material: rec.material,
      weather,
      priorStatus: rec.status,
    });

    if (rec.status === 'destroyed') {
      return {
        record: rec,
        evalResult,
        justDestroyed: false,
        justDefoliated: false,
        justIgnited: false,
        justExtinguished: false,
        justShattered: false,
      };
    }

    let justIgnited = false;
    let justExtinguished = false;
    let justDestroyed = false;
    let justDefoliated = false;

    if (evalResult.extinguishes && rec.status === 'burning') {
      rec.status = 'soaked';
      rec.burnTimer = 0;
      justExtinguished = true;
    } else if (evalResult.ignites && rec.status !== 'burning') {
      rec.status = 'burning';
      rec.burnTimer = 5.5;
      justIgnited = true;
    } else if (evalResult.freezes) {
      rec.status = rec.kind === 'rock' ? 'brittle' : 'frozen';
    } else if (evalResult.soaks) {
      rec.status = 'soaked';
    }

    const prevLeaf = rec.kind === 'tree' ? (rec.leafIntegrity ?? 1) : 0;
    let nextHp = Math.max(0, rec.hp - evalResult.effectiveDamage);

    // Progressive 2-stage tree destruction: first strong hit strips/blasts the LEAVES OFF leaving a bare woody trunk
    // instead of instantly vanishing the whole tree in 1 frame; subsequent blows or sustained fire shatter the trunk!
    if (rec.kind === 'tree') {
      const trunkReserveHp = Math.max(12, Math.round(rec.maxHp * 0.38));
      if (prevLeaf > 0.12 && nextHp <= trunkReserveHp) {
        nextHp = trunkReserveHp;
      }
      const nextLeaf =
        nextHp <= trunkReserveHp + 2
          ? 0
          : Math.max(0, Math.min(1, (nextHp - trunkReserveHp) / Math.max(1, rec.maxHp - trunkReserveHp)));
      rec.leafIntegrity = Math.round(nextLeaf * 100) / 100;
      if (prevLeaf > 0.12 && rec.leafIntegrity <= 0.12) {
        justDefoliated = true;
      }
    }

    rec.hp = nextHp;
    rec.updatedAtMs = nowMs;

    if (rec.hp <= 0) {
      rec.status = 'destroyed';
      if (rec.kind === 'tree') rec.leafIntegrity = 0;
      rec.burnTimer = 0;
      rec.regrowProgress = 0;
      justDestroyed = true;
    } else if (rec.status === 'intact' && rec.hp < rec.maxHp * 0.85) {
      rec.status = 'damaged';
    }

    mgr.revision += 1;
    mgr.dirtyForSave = true;

    return {
      record: rec,
      evalResult,
      justDestroyed,
      justDefoliated,
      justIgnited,
      justExtinguished,
      justShattered: justDestroyed && evalResult.shatterBonus,
    };
  };

  const nurtureFloraNear: WorldDestructionManager3D['nurtureFloraNear'] = ({
    x,
    z,
    radius,
    boost = 0.48,
    extinguishOnly = false,
    nowMs = Date.now(),
  }) => {
    const rSq = Math.max(1, radius * radius);
    const revivedIds: string[] = [];
    const extinguishedIds: string[] = [];
    const effBoost = Math.max(0.15, Math.min(1.0, boost));
    for (const [id, rec] of props) {
      if (rec.kind !== 'tree' && rec.kind !== 'bush') continue;
      const dx = rec.x - x;
      const dz = rec.z - z;
      if (dx * dx + dz * dz > rSq) continue;
      let changed = false;
      if (rec.status === 'burning') {
        rec.status = rec.hp < rec.maxHp * 0.85 ? 'damaged' : 'intact';
        rec.burnTimer = 0;
        extinguishedIds.push(id);
        changed = true;
      }
      if (!extinguishOnly) {
        if (rec.status === 'destroyed') {
          rec.regrowProgress = Math.min(1, rec.regrowProgress + effBoost);
          if (rec.regrowProgress >= 1) {
            rec.status = 'intact';
            rec.hp = rec.maxHp;
            if (rec.kind === 'tree') rec.leafIntegrity = 1;
          }
          revivedIds.push(id);
          changed = true;
        } else if (rec.hp < rec.maxHp || (rec.kind === 'tree' && (rec.leafIntegrity ?? 1) < 0.98)) {
          rec.hp = Math.min(rec.maxHp, rec.hp + rec.maxHp * effBoost);
          if (rec.kind === 'tree') {
            rec.leafIntegrity = Math.min(1, (rec.leafIntegrity ?? 0) + effBoost);
          }
          if (rec.hp >= rec.maxHp * 0.92) {
            rec.status = 'intact';
          }
          revivedIds.push(id);
          changed = true;
        }
      }
      if (changed) {
        rec.updatedAtMs = nowMs;
        mgr.revision += 1;
        mgr.dirtyForSave = true;
      }
    }
    return { revivedIds, extinguishedIds };
  };

  const tickRecovery: WorldDestructionManager3D['tickRecovery'] = (
    dtSec,
    weather,
    recoverySpeed,
    nowMs = Date.now(),
  ) => {
    const speedMult = RECOVERY_SPEED_MULT[recoverySpeed] ?? 1.0;
    let terrainChanged = false;
    let fullTerrainRebuild = false;
    let animationSettled = false;
    let activeDeformationShake = 0;
    let animMinX = Infinity;
    let animMaxX = -Infinity;
    let animMinZ = Infinity;
    let animMaxZ = -Infinity;
    const propsChanged: string[] = [];
    const burningProps: DestructiblePropRecord[] = [];

    // 0. Step smooth kinetic landform & surface stamp animations (runs even in 'permanent' recovery mode!)
    if (dtSec > 0) {
      for (let i = 0; i < craters.length; i++) {
        const c = craters[i];
        if (c.animProgress !== undefined && c.animProgress < 1) {
          const dur = Math.max(0.05, c.animDuration ?? defaultCraterAnimDuration(c.kind));
          c.animProgress = Math.min(1, c.animProgress + dtSec / dur);
          terrainChanged = true;
          mgr.revision += 1;
          const pad = c.radius * 1.7;
          if (c.x - pad < animMinX) animMinX = c.x - pad;
          if (c.x + pad > animMaxX) animMaxX = c.x + pad;
          if (c.z - pad < animMinZ) animMinZ = c.z - pad;
          if (c.z + pad > animMaxZ) animMaxZ = c.z + pad;
          const wave = Math.sin(c.animProgress * Math.PI);
          // Only genuine heavy bedrock upheaval landforms emit seismic ground rumble — light root lifts, blade gashes,
          // shallow dents, or abyssal rifts should NEVER rattle the camera like an earthquake!
          const isSeismicLandform =
            c.kind === 'tectonic_quake' ||
            c.kind === 'impact' ||
            c.kind === 'meteor_gouge' ||
            c.kind === 'rock_mound' ||
            c.kind === 'shock_crack' ||
            c.kind === 'slope_cut';
          if (isSeismicLandform && Math.abs(c.depth) >= 0.55) {
            const craterShake =
              wave * Math.min(1.25, 0.14 + Math.log1p(Math.max(0, Math.abs(c.depth) - 0.35)) * 0.38);
            if (craterShake > activeDeformationShake) activeDeformationShake = craterShake;
          }
          if (c.animProgress >= 1) {
            c.animFromRatio = 1;
            animationSettled = true;
          }
        }
      }
      for (let i = 0; i < stamps.length; i++) {
        const s = stamps[i];
        if (s.animProgress !== undefined && s.animProgress < 1) {
          const dur = Math.max(0.04, s.animDuration ?? defaultStampAnimDuration(s.kind));
          s.animProgress = Math.min(1, s.animProgress + dtSec / dur);
          mgr.revision += 1;
        }
      }
    }

    // 1. Live burning trees always tick down even in 'permanent' mode (active fire burns until felled or rain puts it out!)
    for (const [id, p] of props) {
      if (p.status === 'burning') {
        if (weather.wetness > 0.55) {
          p.status = 'soaked';
          p.burnTimer = 0;
          propsChanged.push(id);
          mgr.revision += 1;
          mgr.dirtyForSave = true;
          continue;
        }
        const burnDps = (8.5 + weather.heatDry * 6.5) * (p.kind === 'bush' ? 1.8 : 1.0);
        p.hp = Math.max(0, p.hp - burnDps * dtSec);
        p.burnTimer -= dtSec;
        burningProps.push(p);
        if (p.hp <= 0) {
          p.status = 'destroyed';
          p.burnTimer = 0;
          p.regrowProgress = 0;
          p.updatedAtMs = nowMs;
          propsChanged.push(id);
          addSurfaceStamp({ x: p.x, z: p.z, radius: p.kind === 'tree' ? 2.6 : 1.5, kind: 'scorch', intensity: 0.78, nowMs });
          mgr.revision += 1;
          mgr.dirtyForSave = true;
        } else if (p.burnTimer <= 0) {
          p.status = 'damaged';
          propsChanged.push(id);
        }
      }
    }

    if (speedMult <= 0 || dtSec <= 0) {
      const changedBounds =
        terrainChanged && !fullTerrainRebuild && Number.isFinite(animMinX)
          ? { minX: animMinX, maxX: animMaxX, minZ: animMinZ, maxZ: animMaxZ }
          : undefined;
      return { terrainChanged, changedBounds, animationSettled, activeDeformationShake, propsChanged, burningProps };
    }

    // 2. Surface Stamps Natural Weather & Time Recovery
    let stampsPruned = false;
    for (let i = stamps.length - 1; i >= 0; i--) {
      const s = stamps[i];
      let decayPerSec = 0;
      if (s.kind === 'scorch') {
        // Scorched ash heals in ~5-6 min naturally, 3.5x faster in rain, 2x faster in snow!
        const rainBoost = 1 + weather.wetness * 2.5 + weather.snowCover * 1.1;
        decayPerSec = (1 / 340) * rainBoost * speedMult;
      } else if (s.kind === 'ice') {
        // Ice persists in freezing weather, melts rapidly in warm sun!
        if (weather.tempC <= 0 || weather.snowCover > 0.45) {
          decayPerSec = (1 / 900) * speedMult;
        } else {
          const meltBoost = 1 + Math.max(0, weather.tempC - 10) * 0.14 + weather.heatDry * 2.2;
          decayPerSec = (1 / 160) * meltBoost * speedMult;
        }
      } else if (s.kind === 'wet') {
        // Wet puddles linger in rain, evaporate fast in warm sun!
        if (weather.wetness > 0.4) {
          decayPerSec = (1 / 420) * speedMult;
        } else {
          const dryBoost = 1 + weather.heatDry * 2.4 + Math.max(0, weather.tempC - 16) * 0.08;
          decayPerSec = (1 / 130) * dryBoost * speedMult;
        }
      } else {
        decayPerSec = (1 / 600) * speedMult;
      }

      const nextI = s.intensity - decayPerSec * dtSec;
      if (nextI <= 0.03) {
        stamps.splice(i, 1);
        stampsPruned = true;
        mgr.revision += 1;
        mgr.dirtyForSave = true;
      } else if (Math.abs(nextI - s.intensity) > 0.0005) {
        s.intensity = nextI;
        mgr.revision += 1;
      }
    }

    // 3. Terrain Craters: Long-term natural erosion & rain/snow sedimentation (~28-40 min normal, faster in storms)
    let cratersPruned = false;
    const erosionBoost = 1 + weather.wetness * 0.85 + weather.snowCover * 0.65;
    const craterHealPerSec = (1 / 1800) * erosionBoost * speedMult;
    for (let i = craters.length - 1; i >= 0; i--) {
      const c = craters[i];
      const prevDepth = c.depth;
      c.depth = Math.max(0, c.depth - c.originalDepth * craterHealPerSec * dtSec);
      c.rimHeight = Math.min(0.52, c.depth * 0.24);
      if (c.depth <= 0.06) {
        craters.splice(i, 1);
        cratersPruned = true;
        terrainChanged = true;
        fullTerrainRebuild = true;
        mgr.revision += 1;
        mgr.dirtyForSave = true;
      } else if (Math.floor(prevDepth * 14) !== Math.floor(c.depth * 14)) {
        terrainChanged = true;
        fullTerrainRebuild = true;
        mgr.revision += 1;
      }
    }

    if (stampsPruned || cratersPruned) {
      rebuildBuckets();
    }

    // 4. Destroyed Flora & Boulders: Natural Regrowth & Weathering Recovery!
    const plantGrowthBoost = 1 + weather.wetness * 1.15 + (weather.tempC >= 12 && weather.tempC <= 30 ? 0.35 : 0);
    for (const [id, p] of props) {
      if (p.status === 'destroyed') {
        const regrowDurationSec = p.kind === 'bush' ? 110 : p.kind === 'tree' ? 210 : 480;
        const rate = (1 / regrowDurationSec) * (p.kind === 'rock' ? 1.0 : plantGrowthBoost) * speedMult;
        const prevStep = Math.floor(p.regrowProgress * 10);
        p.regrowProgress = Math.min(1, p.regrowProgress + rate * dtSec);
        if (p.regrowProgress >= 1) {
          props.delete(id); // Fully recovered to original natural state!
          propsChanged.push(id);
          mgr.revision += 1;
          mgr.dirtyForSave = true;
        } else if (Math.floor(p.regrowProgress * 10) !== prevStep) {
          propsChanged.push(id);
          mgr.dirtyForSave = true;
        }
      } else if (p.status === 'damaged' || p.status === 'soaked' || p.status === 'frozen' || p.status === 'brittle') {
        // Slowly heal minor surface status, cracks & stripped tree foliage over ~100s
        const prevLeafBucket = p.kind === 'tree' ? Math.floor((p.leafIntegrity ?? 1) * 5) : 0;
        p.hp = Math.min(p.maxHp, p.hp + (p.maxHp / 120) * speedMult * dtSec);
        if (p.kind === 'tree') {
          const trunkReserve = p.maxHp * 0.38;
          p.leafIntegrity = Math.max(0, Math.min(1, (p.hp - trunkReserve) / Math.max(1, p.maxHp - trunkReserve)));
          if (Math.floor(p.leafIntegrity * 5) !== prevLeafBucket) {
            propsChanged.push(id);
            mgr.dirtyForSave = true;
          }
        }
        if (p.hp >= p.maxHp) {
          props.delete(id);
          propsChanged.push(id);
          mgr.dirtyForSave = true;
        }
      }
    }

    const changedBounds =
      terrainChanged && !fullTerrainRebuild && Number.isFinite(animMinX)
        ? { minX: animMinX, maxX: animMaxX, minZ: animMinZ, maxZ: animMaxZ }
        : undefined;
    return { terrainChanged, changedBounds, animationSettled, activeDeformationShake, propsChanged, burningProps };
  };

  /**
   * Rebakes the 128×128 player-centered Surface State DataTexture (0.75m/texel over 96m×96m):
   *   R = Scorch / Char / Ash (0..255)
   *   G = Ice / Frost glaze (0..255)
   *   B = Wet / Mud / Cracked rock (0..255)
   *   A = Crater height relief encoded around 128 (`0..127` = bowl depth, `128` = flat, `129..255` = rim height)
   */
  const syncSurfaceMapAround = (
    playerX: number,
    playerZ: number,
    force = false,
    getBaseHeight?: (wx: number, wz: number) => number,
  ): boolean => {
    const snapStep = 4.5; // Re-center only every 4.5m moved or whenever revision changes!
    const originX = Math.round(playerX / snapStep) * snapStep - DESTRUCT_MAP_SPAN_M * 0.5;
    const originZ = Math.round(playerZ / snapStep) * snapStep - DESTRUCT_MAP_SPAN_M * 0.5;

    const hasAny = craters.length > 0 || stamps.length > 0;
    if (!hasAny) {
      if (surfaceMapBounds.w !== 0) {
        texData.fill(0);
        for (let i = 3; i < texData.length; i += 4) texData[i] = 128;
        surfaceMapTex.needsUpdate = true;
        surfaceMapBounds.set(originX, originZ, 1 / DESTRUCT_MAP_SPAN_M, 0);
        lastBakedRev = mgr.revision;
        return true;
      }
      return false;
    }

    if (
      !force &&
      mgr.revision === lastBakedRev &&
      originX === lastBakeOriginX &&
      originZ === lastBakeOriginZ
    ) {
      return false;
    }

    lastBakedRev = mgr.revision;
    lastBakeOriginX = originX;
    lastBakeOriginZ = originZ;

    // Reset RGBA buffer (A = 128 neutral)
    texData.fill(0);
    for (let i = 3; i < texData.length; i += 4) texData[i] = 128;

    const maxX = originX + DESTRUCT_MAP_SPAN_M;
    const maxZ = originZ + DESTRUCT_MAP_SPAN_M;
    const texelPerM = DESTRUCT_MAP_RES / DESTRUCT_MAP_SPAN_M;
    const mPerTexel = DESTRUCT_MAP_SPAN_M / DESTRUCT_MAP_RES;

    // 1. Rasterize nearby surface stamps into R, G, B
    for (let si = 0; si < stamps.length; si++) {
      const s = stamps[si];
      if (s.x + s.radius < originX || s.x - s.radius > maxX || s.z + s.radius < originZ || s.z - s.radius > maxZ) {
        continue;
      }
      const ch = s.kind === 'scorch' ? 0 : s.kind === 'ice' ? 1 : 2;
      const minTx = Math.max(0, Math.floor((s.x - s.radius - originX) * texelPerM));
      const maxTx = Math.min(DESTRUCT_MAP_RES - 1, Math.ceil((s.x + s.radius - originX) * texelPerM));
      const minTz = Math.max(0, Math.floor((s.z - s.radius - originZ) * texelPerM));
      const maxTz = Math.min(DESTRUCT_MAP_RES - 1, Math.ceil((s.z + s.radius - originZ) * texelPerM));

      const stampAnim =
        s.animProgress !== undefined && s.animProgress < 1
          ? 1 - Math.pow(1 - Math.max(0, Math.min(1, s.animProgress)), 3)
          : 1;
      const liveRadius = s.radius * (0.22 + 0.78 * stampAnim);
      const liveIntensity = s.intensity * (0.3 + 0.7 * stampAnim);
      const stampSeed = (s.x * 13.7 + s.z * 29.3 + si * 7.1) % 62.8;
      for (let tz = minTz; tz <= maxTz; tz++) {
        const wz = originZ + (tz + 0.5) * mPerTexel;
        const dz = wz - s.z;
        const rowOff = tz * DESTRUCT_MAP_RES * 4;
        for (let tx = minTx; tx <= maxTx; tx++) {
          const wx = originX + (tx + 0.5) * mPerTexel;
          const dx = wx - s.x;
          const dist = Math.hypot(dx, dz);
          const ang = Math.atan2(dz, dx);
          const organicR =
            liveRadius *
            (0.92 +
              0.17 * Math.sin(ang * 3 + stampSeed) +
              0.11 * Math.cos(ang * 5 - stampSeed * 1.4) +
              0.06 * Math.sin(ang * 7 + stampSeed * 2.2));
          if (dist >= organicR) continue;
          const vAtten =
            getBaseHeight && s.y !== undefined
              ? evalVerticalReachAttenuation(
                  s.y,
                  getBaseHeight(wx, wz),
                  s.verticalReach ?? defaultStampVerticalReach(s.radius),
                )
              : 1.0;
          if (vAtten <= 0.001) continue;
          const w = (1 - smoothstep01(dist / Math.max(0.25, organicR))) * liveIntensity * vAtten;
          const v = Math.min(255, Math.round(w * 255));
          const idx = rowOff + tx * 4 + ch;
          if (v > texData[idx]) texData[idx] = v;
        }
      }
    }

    // 2. Rasterize nearby terrain landforms into Alpha relief channel
    for (let ci = 0; ci < craters.length; ci++) {
      const c = craters[ci];
      const outer = c.radius * 1.65;
      if (c.x + outer < originX || c.x - outer > maxX || c.z + outer < originZ || c.z - outer > maxZ) {
        continue;
      }
      const minTx = Math.max(0, Math.floor((c.x - outer - originX) * texelPerM));
      const maxTx = Math.min(DESTRUCT_MAP_RES - 1, Math.ceil((c.x + outer - originX) * texelPerM));
      const minTz = Math.max(0, Math.floor((c.z - outer - originZ) * texelPerM));
      const maxTz = Math.min(DESTRUCT_MAP_RES - 1, Math.ceil((c.z + outer - originZ) * texelPerM));

      for (let tz = minTz; tz <= maxTz; tz++) {
        const wz = originZ + (tz + 0.5) * mPerTexel;
        const rowOff = tz * DESTRUCT_MAP_RES * 4;
        for (let tx = minTx; tx <= maxTx; tx++) {
          const wx = originX + (tx + 0.5) * mPerTexel;
          const baseY = getBaseHeight && c.y !== undefined ? getBaseHeight(wx, wz) : undefined;
          const off = evalSingleCraterOffset(c, wx, wz, baseY);
          if (off === 0) continue;
          const idxA = rowOff + tx * 4 + 3;
          const prevMeters = ((texData[idxA] - 128) / 127) * 2.5;
          const nextMeters = Math.max(-2.5, Math.min(2.5, prevMeters + off));
          texData[idxA] = Math.max(0, Math.min(255, Math.round(128 + (nextMeters / 2.5) * 127)));
        }
      }
    }

    surfaceMapTex.needsUpdate = true;
    surfaceMapBounds.set(originX, originZ, 1 / DESTRUCT_MAP_SPAN_M, 1.0);
    return true;
  };

  const exportSnapshot = (nowMs = Date.now()): WorldDestructionSnapshotV1 => ({
    version: 1,
    worldScope: mgr.worldScope,
    savedAtMs: nowMs,
    craters: craters.map(({ animProgress: _ap, animDuration: _ad, animFromRatio: _af, ...rest }) => ({ ...rest })),
    stamps: stamps.map(({ animProgress: _ap, animDuration: _ad, ...rest }) => ({ ...rest })),
    props: Array.from(props.values()).map((p) => ({ ...p })),
  });

  const importSnapshot: WorldDestructionManager3D['importSnapshot'] = (
    snap,
    weather,
    recoverySpeed,
    nowMs = Date.now(),
  ) => {
    craters.length = 0;
    stamps.length = 0;
    props.clear();

    if (snap && snap.version === 1) {
      if (Array.isArray(snap.craters)) {
        for (const c of snap.craters.slice(-MAX_WORLD_CRATERS)) {
          if (Number.isFinite(c.x) && Number.isFinite(c.z) && Number.isFinite(c.radius) && Number.isFinite(c.depth)) {
            craters.push({ ...c, animProgress: 1, animFromRatio: 1 });
          }
        }
      }
      if (Array.isArray(snap.stamps)) {
        for (const s of snap.stamps.slice(-MAX_WORLD_STAMPS)) {
          if (Number.isFinite(s.x) && Number.isFinite(s.z) && Number.isFinite(s.radius) && Number.isFinite(s.intensity)) {
            stamps.push({ ...s, animProgress: 1 });
          }
        }
      }
      if (Array.isArray(snap.props)) {
        for (const p of snap.props.slice(-MAX_WORLD_PROPS)) {
          if (p && typeof p.id === 'string' && Number.isFinite(p.x) && Number.isFinite(p.z)) {
            props.set(p.id, { ...p });
          }
        }
      }
      rebuildBuckets();

      // Retroactively apply natural weather/time healing for elapsed real time since last save!
      const elapsedSec = Math.max(0, Math.min(86400 * 3, (nowMs - (snap.savedAtMs || nowMs)) / 1000));
      if (elapsedSec >= 5 && recoverySpeed !== 'permanent') {
        tickRecovery(elapsedSec, weather, recoverySpeed, nowMs);
      }
    } else {
      rebuildBuckets();
    }

    mgr.revision += 1;
    mgr.dirtyForSave = false;
  };

  const resetAll = () => {
    craters.length = 0;
    stamps.length = 0;
    props.clear();
    craterBuckets.clear();
    stampBuckets.clear();
    mgr.revision += 1;
    mgr.dirtyForSave = true;
    texData.fill(0);
    for (let i = 3; i < texData.length; i += 4) texData[i] = 128;
    surfaceMapTex.needsUpdate = true;
    surfaceMapBounds.w = 0;
    lastBakedRev = -1;
  };

  const dispose = () => {
    surfaceMapTex.dispose();
    if (activeGlobalDestructionManager === mgr) {
      activeGlobalDestructionManager = null;
    }
  };

  const mgr: WorldDestructionManager3D = {
    worldScope,
    revision,
    dirtyForSave: false,
    surfaceMapTex,
    surfaceMapBounds,
    getCraterCount: () => craters.length,
    getStampCount: () => stamps.length,
    getPropCount: () => props.size,
    getAllCraters: () => craters,
    getAllStamps: () => stamps,
    getPropRecord: (id: string) => props.get(id),
    sampleCraterOffset,
    sampleSurfaceState,
    addCrater,
    addSurfaceStamp,
    damageProp,
    nurtureFloraNear,
    tickRecovery,
    syncSurfaceMapAround,
    exportSnapshot,
    importSnapshot,
    resetAll,
    dispose,
  };

  return mgr;
}
