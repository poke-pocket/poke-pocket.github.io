import type { BiomeId } from '../data/textures3d/biomePalettesAndWater';
import type { RoguePhysicalBiomeId } from './rogueWorldGen3D';

export type FloraAltitudeZone =
  | 'lowland'
  | 'montane'
  | 'subalpine_treeline'
  | 'alpine_meadow'
  | 'nival_barren';

export type FloraTreeGuild =
  | 'all'
  | 'conifer_hardy'
  | 'broadleaf_lush'
  | 'savanna_open'
  | 'arid_cactus'
  | 'coastal_palm'
  | 'volcanic_spire';

export interface FloraCommunityRecipe {
  label: string;
  tree: number;
  shrub: number;
  tallGrass: number;
  grassTuft: number;
  flower: number;
  mushroom: number;
  stump: number;
  rock: number;
  aquatic: number;
  allowBerryTree: boolean;
  treeGuild: FloraTreeGuild;
}

export interface ResolvedFloraCommunity3D {
  altitudeZone: FloraAltitudeZone;
  communityLabel: string;
  /** Effective density multipliers (0 = strictly forbidden in this habitat) */
  tree: number;
  shrub: number;
  tallGrass: number;
  grassTuft: number;
  flower: number;
  mushroom: number;
  stump: number;
  rock: number;
  aquatic: number;
  allowBerryTree: boolean;
  treeGuild: FloraTreeGuild;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / Math.max(1e-5, edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Ecological plant community recipes across all 17 physical geography biomes.
 * Controls EVERY vegetation & geology layer independently (trees, shrubs, tall grass,
 * grass tufts, wildflowers, mushrooms, stumps, boulders, and shoreline aquatic flora)
 * so deserts, polar ice, alpine meadows, steppes, rainforests, and calderas feel authentically distinct!
 */
export const PHYSICAL_BIOME_FLORA_RECIPES: Record<RoguePhysicalBiomeId, FloraCommunityRecipe> = {
  deep_ocean: {
    label: '深海海域',
    tree: 0, shrub: 0, tallGrass: 0, grassTuft: 0, flower: 0, mushroom: 0, stump: 0, rock: 0, aquatic: 0,
    allowBerryTree: false, treeGuild: 'coastal_palm',
  },
  shallow_ocean: {
    label: '浅海礁湾',
    tree: 0, shrub: 0, tallGrass: 0, grassTuft: 0, flower: 0, mushroom: 0, stump: 0, rock: 0.4, aquatic: 0.25,
    allowBerryTree: false, treeGuild: 'coastal_palm',
  },
  river: {
    label: '溪流河岸',
    tree: 0.72, shrub: 1.15, tallGrass: 1.25, grassTuft: 1.1, flower: 1.05, mushroom: 0.85, stump: 0.65, rock: 0.85, aquatic: 1.45,
    allowBerryTree: true, treeGuild: 'broadleaf_lush',
  },
  inland_lake: {
    label: '湖畔湿地',
    tree: 0.78, shrub: 1.25, tallGrass: 1.2, grassTuft: 1.15, flower: 1.15, mushroom: 0.95, stump: 0.7, rock: 0.75, aquatic: 1.6,
    allowBerryTree: true, treeGuild: 'broadleaf_lush',
  },
  beach: {
    label: '海滨沙岸',
    tree: 0.14, shrub: 0.12, tallGrass: 0.18, grassTuft: 0.32, flower: 0.08, mushroom: 0, stump: 0.15, rock: 0.75, aquatic: 0.3,
    allowBerryTree: false, treeGuild: 'coastal_palm',
  },
  polar_ice: {
    label: '极地冰原',
    tree: 0, shrub: 0, tallGrass: 0, grassTuft: 0, flower: 0, mushroom: 0, stump: 0, rock: 1.25, aquatic: 0,
    allowBerryTree: false, treeGuild: 'conifer_hardy',
  },
  alpine_snow: {
    label: '高山雪线',
    tree: 0, shrub: 0, tallGrass: 0, grassTuft: 0, flower: 0, mushroom: 0, stump: 0, rock: 1.55, aquatic: 0,
    allowBerryTree: false, treeGuild: 'conifer_hardy',
  },
  alpine_rock: {
    label: '高山裸岩',
    tree: 0, shrub: 0.04, tallGrass: 0.05, grassTuft: 0.18, flower: 0.08, mushroom: 0, stump: 0, rock: 1.85, aquatic: 0,
    allowBerryTree: false, treeGuild: 'conifer_hardy',
  },
  tundra: {
    label: '高寒苔原',
    tree: 0.06, shrub: 0.22, tallGrass: 0.45, grassTuft: 0.85, flower: 0.42, mushroom: 0.12, stump: 0.08, rock: 1.45, aquatic: 0.1,
    allowBerryTree: false, treeGuild: 'conifer_hardy',
  },
  taiga: {
    label: '亚寒带针叶林',
    tree: 1.32, shrub: 0.95, tallGrass: 0.65, grassTuft: 0.8, flower: 0.45, mushroom: 1.45, stump: 1.25, rock: 1.1, aquatic: 0.65,
    allowBerryTree: true, treeGuild: 'conifer_hardy',
  },
  temperate_forest: {
    label: '温带阔叶林',
    tree: 1.28, shrub: 1.22, tallGrass: 0.92, grassTuft: 0.95, flower: 1.08, mushroom: 1.28, stump: 1.15, rock: 0.85, aquatic: 1.0,
    allowBerryTree: true, treeGuild: 'broadleaf_lush',
  },
  temperate_grassland: {
    label: '温带开阔草原',
    tree: 0.12, shrub: 0.35, tallGrass: 1.58, grassTuft: 1.48, flower: 1.45, mushroom: 0.18, stump: 0.15, rock: 0.72, aquatic: 0.95,
    allowBerryTree: true, treeGuild: 'savanna_open',
  },
  tropical_rainforest: {
    label: '热带雨林',
    tree: 1.56, shrub: 1.65, tallGrass: 1.32, grassTuft: 1.15, flower: 1.3, mushroom: 1.82, stump: 1.38, rock: 0.65, aquatic: 1.45,
    allowBerryTree: true, treeGuild: 'broadleaf_lush',
  },
  savanna: {
    label: '稀树草原',
    tree: 0.18, shrub: 0.38, tallGrass: 1.42, grassTuft: 1.35, flower: 0.62, mushroom: 0.05, stump: 0.2, rock: 0.95, aquatic: 0.5,
    allowBerryTree: true, treeGuild: 'savanna_open',
  },
  desert: {
    label: '干旱荒漠',
    tree: 0.09, shrub: 0.08, tallGrass: 0.04, grassTuft: 0.14, flower: 0, mushroom: 0, stump: 0, rock: 1.45, aquatic: 0,
    allowBerryTree: false, treeGuild: 'arid_cactus',
  },
  cold_desert: {
    label: '高寒戈壁',
    tree: 0.05, shrub: 0.12, tallGrass: 0.12, grassTuft: 0.28, flower: 0.05, mushroom: 0, stump: 0, rock: 1.68, aquatic: 0,
    allowBerryTree: false, treeGuild: 'arid_cactus',
  },
  volcanic_caldera: {
    label: '火山熔岩坡',
    tree: 0.10, shrub: 0, tallGrass: 0, grassTuft: 0.06, flower: 0, mushroom: 0, stump: 0, rock: 1.85, aquatic: 0,
    allowBerryTree: false, treeGuild: 'volcanic_spire',
  },
};

const GAME_BIOME_FLORA_FALLBACK: Record<BiomeId, FloraCommunityRecipe> = {
  verdant_forest: PHYSICAL_BIOME_FLORA_RECIPES.temperate_forest,
  rocky_desert: PHYSICAL_BIOME_FLORA_RECIPES.desert,
  storm_coast: {
    label: '风暴海岸',
    tree: 0.62, shrub: 0.72, tallGrass: 0.95, grassTuft: 1.05, flower: 0.75, mushroom: 0.35, stump: 0.55, rock: 1.15, aquatic: 0.85,
    allowBerryTree: true, treeGuild: 'coastal_palm',
  },
  sky_glacier: PHYSICAL_BIOME_FLORA_RECIPES.taiga,
  cinnabar_isle: PHYSICAL_BIOME_FLORA_RECIPES.volcanic_caldera,
};

/**
 * Classifies vertical mountain altitude zonation cleanly in both Random World (`0..94u`)
 * and Real/Care World (`0..400u+`), producing smooth transitions from lowland forests
 * through subalpine treelines into windswept alpine meadows and nival rocky peaks!
 */
export function resolveFloraAltitudeZone3D(gy: number, isRogueWorld: boolean): FloraAltitudeZone {
  if (isRogueWorld) {
    if (gy >= 36.0) return 'nival_barren';
    if (gy >= 23.0) return 'alpine_meadow';
    if (gy >= 15.0) return 'subalpine_treeline';
    if (gy >= 8.5) return 'montane';
    return 'lowland';
  }
  if (gy >= 295.0) return 'nival_barren';
  if (gy >= 205.0) return 'alpine_meadow';
  if (gy >= 135.0) return 'subalpine_treeline';
  if (gy >= 72.0) return 'montane';
  return 'lowland';
}

/**
 * Resolves the complete ecological plant community profile for any 3D world cell,
 * combining physical biome, altitude vertical zonation (including alpine meadow treeline drop-off),
 * moisture, and terrain slope.
 */
export function resolveFloraEcologyAt3D(params: {
  gy: number;
  slope: number;
  biome: BiomeId;
  physicalBiome?: RoguePhysicalBiomeId | null;
  isRogueWorld: boolean;
  /** Normalized moisture [0..1] when available (from Rogue hydrology); defaults to 0.5 */
  moisture?: number;
  /** Normalized temperature [0..1] when available; defaults to 0.5 */
  temperature?: number;
}): ResolvedFloraCommunity3D {
  const {
    gy,
    slope,
    biome,
    physicalBiome = null,
    isRogueWorld,
    moisture = 0.5,
    temperature = 0.5,
  } = params;

  const base = physicalBiome
    ? PHYSICAL_BIOME_FLORA_RECIPES[physicalBiome]
    : GAME_BIOME_FLORA_FALLBACK[biome] ?? PHYSICAL_BIOME_FLORA_RECIPES.temperate_forest;

  const altitudeZone = resolveFloraAltitudeZone3D(gy, isRogueWorld);

  // Smooth elevation treeline & vertical vegetation zonation curves!
  // Random World: treeline thins smoothly from gy=15..28 -> alpine meadow gy=23..35 -> barren >=36
  // Care World:   treeline thins smoothly from gy=135..220 -> alpine meadow gy=205..290 -> barren >=295
  const altTreeFade = isRogueWorld
    ? 1.0 - smoothstep(14.0, 29.0, gy) * 0.93
    : 1.0 - smoothstep(130.0, 235.0, gy) * 0.93;
  const altNivalCut = isRogueWorld
    ? 1.0 - smoothstep(32.5, 37.5, gy)
    : 1.0 - smoothstep(268.0, 305.0, gy);

  // Alpine meadow band (gy 22..34 in Rogue, 195..285 in Care):
  // Trees become ultra-sparse isolated gnarled conifers while alpine grass & wildflowers flourish!
  const alpineMeadowBand = isRogueWorld
    ? smoothstep(18.0, 24.5, gy) * (1.0 - smoothstep(31.5, 36.5, gy))
    : smoothstep(170.0, 215.0, gy) * (1.0 - smoothstep(260.0, 300.0, gy));

  // Moisture & slope micro-habitat modifiers
  const mNorm = clamp(moisture, 0, 1);
  const moistTreeMul = 0.62 + mNorm * 0.76; // arid 0.62x -> humid 1.38x
  const moistUnderstoryMul = 0.58 + mNorm * 0.84;
  const slopeTreeMul = 1.0 - smoothstep(0.24, 0.56, slope) * 0.72;
  const slopeGrassMul = 1.0 - smoothstep(0.32, 0.60, slope) * 0.55;
  const slopeRockBoost = 1.0 + smoothstep(0.18, 0.52, slope) * 0.95;

  // Cold-temperature treeline penalty (in cold climates, treeline starts even lower!)
  const coldTreePenalty = temperature < 0.28 ? 0.55 + (temperature / 0.28) * 0.45 : 1.0;

  let tree = base.tree * altTreeFade * altNivalCut * moistTreeMul * slopeTreeMul * coldTreePenalty;
  // Above hard nival barren line, strictly ZERO trees & soft flora!
  if (altitudeZone === 'nival_barren') {
    tree = 0;
  } else if (altitudeZone === 'alpine_meadow') {
    // High-altitude grassland / alpine meadow: cap trees to ultra-sparse isolated krummholz (<= 0.08x)!
    tree = Math.min(tree, 0.08);
  }

  let shrub = base.shrub * (1.0 - alpineMeadowBand * 0.55) * altNivalCut * moistUnderstoryMul * slopeGrassMul;
  let tallGrass = base.tallGrass * (1.0 + alpineMeadowBand * 0.52) * altNivalCut * (0.72 + mNorm * 0.56) * slopeGrassMul;
  let grassTuft = base.grassTuft * (1.0 + alpineMeadowBand * 0.62) * altNivalCut * slopeGrassMul;
  let flower = base.flower * (1.0 + alpineMeadowBand * 0.58) * altNivalCut * (0.7 + mNorm * 0.6) * slopeGrassMul;
  let mushroom = base.mushroom * (1.0 - alpineMeadowBand * 0.85) * altNivalCut * (0.4 + mNorm * 1.25) * slopeTreeMul;
  let stump = base.stump * altTreeFade * altNivalCut * slopeTreeMul;
  const rock = base.rock * (1.0 + alpineMeadowBand * 0.42 + (altitudeZone === 'nival_barren' ? 0.55 : 0)) * slopeRockBoost;
  const aquatic = altitudeZone === 'nival_barren' ? 0 : base.aquatic * (temperature < 0.22 ? 0.1 : 1.0);

  // Even on normally wooded slopes, entering alpine_meadow brings out alpine grasses/wildflowers (unless desert/ice/volcano)
  const isBarrenHostile =
    physicalBiome === 'polar_ice' ||
    physicalBiome === 'alpine_snow' ||
    physicalBiome === 'desert' ||
    physicalBiome === 'volcanic_caldera';
  if (altitudeZone === 'alpine_meadow' && !isBarrenHostile) {
    tallGrass = Math.max(tallGrass, 0.85 * slopeGrassMul);
    grassTuft = Math.max(grassTuft, 1.05 * slopeGrassMul);
    flower = Math.max(flower, 0.92 * slopeGrassMul);
  }

  if (altitudeZone === 'nival_barren') {
    shrub = 0;
    tallGrass = 0;
    grassTuft = 0;
    flower = 0;
    mushroom = 0;
    stump = 0;
  }

  const treeGuild: FloraTreeGuild =
    altitudeZone === 'subalpine_treeline' || altitudeZone === 'alpine_meadow'
      ? base.treeGuild === 'arid_cactus' || base.treeGuild === 'volcanic_spire'
        ? base.treeGuild
        : 'conifer_hardy'
      : base.treeGuild;

  const communityLabel =
    altitudeZone === 'nival_barren'
      ? '高寒雪峰碎石带'
      : altitudeZone === 'alpine_meadow' && !isBarrenHostile
        ? '高山草甸带'
        : altitudeZone === 'subalpine_treeline' && !isBarrenHostile
          ? '亚高山稀疏林线'
          : base.label;

  return {
    altitudeZone,
    communityLabel,
    tree: clamp(tree, 0, 2.0),
    shrub: clamp(shrub, 0, 2.0),
    tallGrass: clamp(tallGrass, 0, 2.2),
    grassTuft: clamp(grassTuft, 0, 2.2),
    flower: clamp(flower, 0, 2.2),
    mushroom: clamp(mushroom, 0, 2.0),
    stump: clamp(stump, 0, 1.8),
    rock: clamp(rock, 0, 2.4),
    aquatic: clamp(aquatic, 0, 2.0),
    allowBerryTree: base.allowBerryTree && altitudeZone !== 'alpine_meadow' && altitudeZone !== 'nival_barren',
    treeGuild,
  };
}

/**
 * Selects an ecologically authentic tree sprite index from `localTexCell.treeSprites`
 * matching the resolved `FloraTreeGuild` (e.g., hardy pines/birches at subalpine treelines
 * instead of warm cherry blossoms or weeping willows).
 */
export function pickEcologicalTreeSpriteIdx3D(
  biome: BiomeId,
  guild: FloraTreeGuild,
  spriteCount: number,
  speciesPatch: number,
  h2: number,
): number {
  if (spriteCount <= 1) return 0;
  // In verdant_forest: [0:Oak, 1:Pine, 2:Berry, 3:Elder, 4:Sapling, 5:Blossom, 6:Maple, 7:Willow, 8:Birch, 9:Wisteria]
  let candidates: number[] | null = null;
  if (biome === 'verdant_forest' && spriteCount >= 10) {
    if (guild === 'conifer_hardy') candidates = [1, 4, 8, 1];
    else if (guild === 'savanna_open') candidates = [0, 3, 4, 8];
    else if (guild === 'broadleaf_lush') candidates = [0, 2, 3, 5, 6, 7, 8, 9];
  } else if (biome === 'rocky_desert' && spriteCount >= 5) {
    // [0:Cactus0, 1:Cactus1, 2:Maple, 3:Cactus0, 4:Sapling]
    if (guild === 'arid_cactus') candidates = [0, 1, 3];
  } else if (biome === 'sky_glacier' && spriteCount >= 6) {
    // [0:Pine, 1:IceSpire, 2:Birch, 3:IceSpire2, 4:Pine, 5:Sapling]
    if (guild === 'conifer_hardy') candidates = [0, 2, 4, 5];
  }
  if (candidates && candidates.length > 0) {
    const domPos = Math.floor(((speciesPatch + 1.0) * 0.5) * candidates.length * 1.99) % candidates.length;
    const pos = h2 < 85 ? domPos : (domPos + 1) % candidates.length;
    return candidates[pos] % spriteCount;
  }
  const domIdx = Math.floor(((speciesPatch + 1.0) * 0.5) * spriteCount * 1.99) % spriteCount;
  return h2 < 85 ? domIdx : (domIdx + 1) % spriteCount;
}
