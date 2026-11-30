import type { BiomeId } from '../data/worldTextures3D';
import type { RoguePhysicalBiomeId } from './rogueWorldGen3D';

export type WildTreeSizeTier = 'sapling' | 'young' | 'mature' | 'tall' | 'ancient';
export type WildBoulderSizeTier = 'pebble' | 'medium' | 'large' | 'crag';
export type WildUnderstoryPropKind =
  | 'bush'
  | 'stump'
  | 'tall_grass'
  | 'grass_tuft'
  | 'flower'
  | 'mushroom'
  | 'lily_pad'
  | 'reed';

export interface WildTreeScaleResult {
  scaleX: number;
  scaleY: number;
  tier: WildTreeSizeTier;
  swayAmp: number;
  swayFreq: number;
  berryYRatio: number;
  berryScale: number;
}

export interface WildBoulderScaleResult {
  scaleX: number;
  scaleY: number;
  scaleZ: number;
  tier: WildBoulderSizeTier;
}

export interface WildPropScaleResult {
  width: number;
  height: number;
}

export interface ParkGreenerySizeResult {
  treeW: number;
  treeH: number;
  flowerW: number;
  flowerH: number;
  bushW: number;
  bushH: number;
  showCompanionBush: boolean;
}

/** High-entropy deterministic hash -> [0, 1) for organic non-periodic nature sizing. */
export function floraHash01(gx: number, gz: number, salt = 0): number {
  let h = (Math.imul(gx | 0, 374761393) + Math.imul(gz | 0, 668265263) + Math.imul(salt | 0, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = (h ^ (h >>> 16)) >>> 0;
  return h / 4294967296;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Computes rich, ecologically grounded multi-tier tree scales:
 * - Mixes saplings (`0.50–0.74×`), young (`0.76–0.98×`), mature (`1.00–1.34×`),
 *   tall canopy (`1.38–1.86×`), and monumental ancient giants (`1.92–2.65×`).
 * - Deep forest cores (`groveNoise > 0.85`) naturally foster taller & more ancient trees,
 *   while edges favor younger regrowth.
 * - Adapts cleanly to biome ecology (rainforests taller, savanna broader, deserts/tundra hardier,
 *   high alpine slopes tapering into krummholz).
 */
export function computeWildTreeScale3D(params: {
  gx: number;
  gz: number;
  gy: number;
  biome: BiomeId;
  physicalBiome?: RoguePhysicalBiomeId | null;
  isRogueWorld?: boolean;
  groveNoise?: number;
}): WildTreeScaleResult {
  const { gx, gz, gy, biome, physicalBiome = null, isRogueWorld = false, groveNoise = 0.5 } = params;

  const uBase = floraHash01(gx, gz, 11);
  const uSub = floraHash01(gx, gz, 29);
  const uAspect = floraHash01(gx, gz, 47);

  // Forest interior slightly shifts age distribution toward mature / ancient giants,
  // while woodland fringes have more saplings & young trees.
  const groveBias = clamp((groveNoise - 0.35) * 0.12, -0.07, 0.14);
  const uTier = clamp(uBase + groveBias, 0, 0.9999);

  let tier: WildTreeSizeTier;
  let baseScaleY: number;
  let tierWidthBias = 1.0;

  if (uTier < 0.14) {
    tier = 'sapling';
    baseScaleY = lerp(0.50, 0.74, uSub);
    tierWidthBias = 0.96;
  } else if (uTier < 0.38) {
    tier = 'young';
    baseScaleY = lerp(0.76, 0.98, uSub);
    tierWidthBias = 0.98;
  } else if (uTier < 0.70) {
    tier = 'mature';
    baseScaleY = lerp(1.00, 1.34, uSub);
    tierWidthBias = 1.0;
  } else if (uTier < 0.90) {
    tier = 'tall';
    baseScaleY = lerp(1.38, 1.86, uSub);
    tierWidthBias = 1.02;
  } else {
    tier = 'ancient';
    baseScaleY = lerp(1.92, 2.65, Math.pow(uSub, 0.85));
    tierWidthBias = 1.07; // Monumental elders have sturdier, broader crowns
  }

  // Biome & physical geography multipliers
  let biomeHeightMult = 1.0;
  let biomeWidthMult = 1.0;
  if (physicalBiome) {
    switch (physicalBiome) {
      case 'tropical_rainforest':
        biomeHeightMult = 1.22;
        biomeWidthMult = 1.08;
        break;
      case 'temperate_forest':
      case 'taiga':
        biomeHeightMult = 1.10;
        biomeWidthMult = 1.0;
        break;
      case 'savanna':
      case 'temperate_grassland':
        biomeHeightMult = 0.90;
        biomeWidthMult = 1.12;
        break;
      case 'tundra':
      case 'cold_desert':
      case 'desert':
        biomeHeightMult = 0.76;
        biomeWidthMult = 0.94;
        break;
      case 'beach':
        biomeHeightMult = 1.02;
        biomeWidthMult = 0.96;
        break;
      case 'volcanic_caldera':
        biomeHeightMult = 1.06;
        biomeWidthMult = 1.02;
        break;
      default:
        break;
    }
  } else {
    switch (biome) {
      case 'verdant_forest':
        biomeHeightMult = 1.08;
        biomeWidthMult = 1.03;
        break;
      case 'storm_coast':
        biomeHeightMult = 1.04;
        biomeWidthMult = 0.98;
        break;
      case 'rocky_desert':
        biomeHeightMult = 0.78;
        biomeWidthMult = 0.94;
        break;
      case 'sky_glacier':
      case 'cinnabar_isle':
        biomeHeightMult = 1.06;
        biomeWidthMult = 1.0;
        break;
    }
  }

  // Alpine treeline krummholz taper on high mountain slopes
  let altitudeMult = 1.0;
  if (isRogueWorld && gy > 20) {
    altitudeMult = clamp(1.0 - ((gy - 20) / 22) * 0.38, 0.62, 1.0);
  } else if (!isRogueWorld && gy > 160) {
    altitudeMult = clamp(1.0 - ((gy - 160) / 220) * 0.36, 0.64, 1.0);
  }

  const aspectJitter = lerp(0.89, 1.13, uAspect);
  const scaleY = clamp(baseScaleY * biomeHeightMult * altitudeMult, 0.46, 2.85);
  const scaleX = clamp(scaleY * tierWidthBias * biomeWidthMult * aspectJitter, 0.46, 2.95);

  // Larger ancient trees sway slower and heavier; saplings flutter brisker
  const sizeNorm = clamp((scaleY - 0.5) / 2.2, 0, 1);
  const swayAmp = lerp(0.036, 0.013, sizeNorm);
  const swayFreq = lerp(2.15, 1.05, sizeNorm) + (uAspect - 0.5) * 0.22;

  return {
    scaleX,
    scaleY,
    tier,
    swayAmp,
    swayFreq,
    berryYRatio: 0.41,
    berryScale: clamp(0.95 + (scaleY - 0.85) * 0.22, 0.88, 1.52),
  };
}

/**
 * Computes rich multi-tier 3D voxel boulder proportions (from mossy stones to cliffside crags),
 * with independent X/Y/Z aspect variation so neighboring rocks never look copy-pasted.
 */
export function computeWildBoulderScale3D(params: {
  gx: number;
  gz: number;
  gy: number;
  slope: number;
  isMineable?: boolean;
}): WildBoulderScaleResult {
  const { gx, gz, gy, slope, isMineable = false } = params;
  const uBase = floraHash01(gx, gz, 73);
  const uSub = floraHash01(gx, gz, 97);
  const uX = floraHash01(gx, gz, 131);
  const uY = floraHash01(gx, gz, 157);
  const uZ = floraHash01(gx, gz, 191);

  // Steeper ridges and highlands favor larger rocky outcrops & crags
  const ridgeBias = clamp((slope - 0.20) * 0.45 + (gy > 18 ? 0.08 : 0), 0, 0.22);
  const uTier = clamp(uBase + ridgeBias, 0, 0.9999);

  let tier: WildBoulderSizeTier;
  let base: number;
  if (uTier < 0.20 && !isMineable) {
    tier = 'pebble';
    base = lerp(0.52, 0.78, uSub);
  } else if (uTier < 0.62) {
    tier = 'medium';
    base = lerp(0.84, 1.24, uSub);
  } else if (uTier < 0.88) {
    tier = 'large';
    base = lerp(1.28, 1.78, uSub);
  } else {
    tier = 'crag';
    base = lerp(1.84, 2.48, uSub);
  }

  const scaleX = clamp(base * lerp(0.85, 1.18, uX), 0.48, 2.75);
  const scaleY = clamp(base * lerp(0.80, 1.24, uY), 0.45, 2.85);
  const scaleZ = clamp(base * lerp(0.85, 1.18, uZ), 0.48, 2.75);
  return { scaleX, scaleY, scaleZ, tier };
}

/**
 * Computes rich natural size variety for bushes, stumps, tall grass, flowers, mushrooms,
 * lily pads, and shoreline cattail reeds.
 */
export function computeWildPropScale3D(
  kind: WildUnderstoryPropKind,
  gx: number,
  gz: number,
  subIdx = 0,
): WildPropScaleResult {
  const saltBase = subIdx * 37;
  const u = floraHash01(gx, gz, 211 + saltBase);
  const u2 = floraHash01(gx, gz, 263 + saltBase);

  switch (kind) {
    case 'bush': {
      // Mix compact low shrubs (1.05m) with lush wide wild thickets (3.15m)
      const s = u < 0.25 ? lerp(1.02, 1.50, u2) : u < 0.78 ? lerp(1.52, 2.38, u2) : lerp(2.42, 3.15, u2);
      const aspect = lerp(0.80, 1.02, u);
      return { width: s, height: s * aspect };
    }
    case 'stump': {
      // Small felled sapling stumps up to massive ancient hollow logs
      const s = u < 0.72 ? lerp(1.05, 1.78, u2) : lerp(1.82, 2.62, u2);
      return { width: s * lerp(0.95, 1.12, u), height: s * lerp(0.82, 1.0, u2) };
    }
    case 'tall_grass': {
      const s = lerp(0.98, 2.36, Math.pow(u, 0.92));
      return { width: s * lerp(0.92, 1.12, u2), height: s * lerp(0.82, 1.04, u) };
    }
    case 'grass_tuft': {
      const s = lerp(0.78, 1.78, u);
      return { width: s * lerp(0.95, 1.15, u2), height: s * lerp(0.80, 0.98, u2) };
    }
    case 'flower': {
      const s = lerp(0.92, 2.18, u);
      return { width: s * lerp(0.94, 1.10, u2), height: s * lerp(0.74, 0.92, u) };
    }
    case 'mushroom': {
      // Tiny forest caps up to plump giant toadstools
      const s = u < 0.80 ? lerp(0.90, 1.68, u2) : lerp(1.74, 2.28, u2);
      return { width: s * lerp(0.92, 1.12, u), height: s * lerp(0.92, 1.10, u2) };
    }
    case 'lily_pad': {
      const s = u < 0.78 ? lerp(0.82, 1.68, u2) : lerp(1.74, 2.42, u2);
      return { width: s, height: s };
    }
    case 'reed': {
      const s = lerp(1.08, 2.95, u);
      return { width: s * lerp(0.86, 1.06, u2), height: s * lerp(1.04, 1.24, u2) };
    }
  }
}

/**
 * Computes varied urban park greenery dimensions scaled harmoniously with each park's footprint,
 * mixing ornamental trees, mature shade trees, and grand centerpiece park elders.
 */
export function computeParkGreenerySize3D(params: {
  parkIndex: number;
  cornerIndex: number;
  styleIdx: number;
  parkWidth: number;
  parkDepth: number;
}): ParkGreenerySizeResult {
  const { parkIndex, cornerIndex, styleIdx, parkWidth, parkDepth } = params;
  const uTree = floraHash01(parkIndex * 7 + styleIdx, cornerIndex * 13 + 5, 311);
  const uAspect = floraHash01(parkIndex * 11 + cornerIndex, styleIdx * 17 + 3, 353);
  const uFl = floraHash01(parkIndex * 5 + cornerIndex, styleIdx + 9, 389);

  // Larger parks can support grander centerpiece shade trees
  const parkSpan = Math.min(parkWidth, parkDepth);
  const parkBoost = clamp(0.86 + (parkSpan - 22) * 0.012, 0.82, 1.22);

  // Corner mix: ornamental young (4.8–6.5m), mature shade (6.8–9.4m), grand park elder (9.8–12.6m)
  let baseH: number;
  if (uTree < 0.25) {
    baseH = lerp(4.8, 6.5, uAspect);
  } else if (uTree < 0.76) {
    baseH = lerp(6.8, 9.4, uAspect);
  } else {
    baseH = lerp(9.8, 12.6, uAspect);
  }

  const treeH = clamp(baseH * parkBoost, 4.4, 13.6);
  const treeW = treeH * lerp(0.76, 0.90, uAspect);

  const flowerW = lerp(1.32, 2.46, uFl);
  const flowerH = flowerW * lerp(0.78, 0.96, uAspect);

  const bushW = lerp(1.45, 2.65, uAspect);
  const bushH = bushW * lerp(0.78, 0.94, uFl);

  return {
    treeW,
    treeH,
    flowerW,
    flowerH,
    bushW,
    bushH,
    showCompanionBush: uFl > 0.42,
  };
}
