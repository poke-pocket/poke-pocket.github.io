import {
  clearTerrainHeightCache3D,
  getRawNaturalTerrainHeight3D,
  getTerrainHeight3D,
  isNearAnyRoadOrRailForFlora3D,
  urbanGroundWeight3D,
  type PokemonType18,
} from '../data/survivorsTactics';
import type { BiomeId } from '../data/worldTextures3D';
import type { DestructibleWorldPropRef } from '../components/arena3d/arenaFloraStreamer3D';
import {
  PARTICLE_KIND,
  type PhysicalParticleField3D,
} from './physicalParticleField3D';
import { resolveMoveStyleProfile3D } from './moveVisualSignature3D';
import {
  evaluateObjectDestruction3D,
  resolveSoilMaterialForBiome,
  type CraterKind,
  type DestructionWeatherContext,
  type TerrainDeformationRegion,
  type WorldDestructionManager3D,
} from './worldDestructionState3D';
import type {
  SurfaceAccumulationKind,
  WorldSurfaceAccumulation3D,
} from './worldSurfaceAccumulation3D';
import type { TerrainTunnelManager3D } from './terrainTunnelCarve3D';

export type SkillTrailMode3D =
  | 'none'
  | 'fire_trail'
  | 'ice_trail'
  | 'water_trail'
  | 'water_wave'
  | 'beam_furrow'
  | 'gale_corridor'
  | 'rock_line'
  | 'electric_trail'
  | 'vine_path'
  | 'sludge_trail'
  | 'blade_line'
  | 'shadow_trail'
  | 'prism_trail'
  | 'swarm_trail'
  | 'shock_corridor';

export type SkillTargetingMode3D = 'fixed_line' | 'fixed_melee' | 'clamped_aoe';

export interface SkillCastTrajectory3D {
  mode: SkillTargetingMode3D;
  /** Authoritative attack range in meters (fixed for linear beams/streams/melee; max cast radius for ground AoE) */
  rangeM: number;
  /** Horizontal half-width (meters) of the swept collision corridor or impact zone */
  hitWidthM: number;
  /** Resolved 3D endpoint of the skill cast */
  endX: number;
  endY: number;
  endZ: number;
  /** Unit horizontal aim direction */
  dirX: number;
  dirZ: number;
}

export interface SkillScaleTierProfile3D {
  /** Authentic move range tier multiplier (Cataclysmic AoE ~1.5-1.85x vs Focused/Linear ~0.95-1.15x) */
  rangeMult: number;
  /** Optional directional ground path trail mode swept from caster -> target */
  trailMode: SkillTrailMode3D;
  /** Whether directional impacts against rising hillsides shear a 3D slope notch & voxel overhang */
  directionalSlopeCarve: boolean;
}

export interface WorldSkillImpactContext {
  worldDestruction: WorldDestructionManager3D;
  physicalParticles: PhysicalParticleField3D;
  /** Optional real 3D snow/water surface accumulation layer (keeps snowdrifts & water pools separate from solid ground bedrock!) */
  surfaceAccumulation?: WorldSurfaceAccumulation3D;
  /** Optional real 3D walkable mountain tunnel carver for Flash Cannon / Solar Beam / Hyper Beam! */
  terrainTunnels?: TerrainTunnelManager3D;
  destructibleProps: Map<string, DestructibleWorldPropRef>;
  syncDestructiblePropVisual: (id: string) => void;
  refreshTerrainVerticesLocal: (bounds?: TerrainDeformationRegion) => void;
  invalidateSplatWorld?: () => void;
  invalidateSplatTerrain?: () => void;
  isInsideAnyTownPlaza: (x: number, z: number, pad?: number) => boolean;
  /** Optional override for standalone scenes (e.g. Demo World Combat Lab); defaults to main game getTerrainHeight3D */
  getTerrainHeight?: (x: number, z: number) => number;
  /** Optional natural undeformed base terrain height sampler for 3D cliff vertical-reach isolation */
  getBaseTerrainHeight?: (x: number, z: number) => number;
  /** Optional override for protected-zone weight (0..1); defaults to main game road/plaza/urban weight */
  getUrbanProtection?: (x: number, z: number) => number;
  /** Optional override to skip global height cache clear in standalone scenes */
  clearHeightCache?: () => void;
  weather: DestructionWeatherContext;
  biome: BiomeId;
  snowCover: number;
}

export interface SkillEffectIntensityConfig3D {
  /** 地形破坏强度 (0 = 关闭地形形变, 1 = 标准, 2.5 = 极限破坏/填埋) */
  terrainIntensity: number;
  /** 技能特效与范围倍率 (0.5 ~ 2.5) */
  scaleMultiplier: number;
  /** 物理粒子与碎屑数量强度 (0 = 关闭额外碎屑, 1 = 标准, 2.5 = 爆发碎屑) */
  particleIntensity: number;
  /** 天气与环境气象联动强度 (0 = 技能不改变天气, 1 = 标准, 2.0 = 强烈天象变化) */
  weatherIntensity: number;
  /** 树木与巨石破坏伤害倍率 (0 = 场景无敌, 1 = 标准, 3.0 = 瞬间粉碎) */
  propDamageMultiplier: number;
  /** 点击施法默认蓄力倍率 (1.0 ~ 2.2) */
  chargeMultiplier: number;
  /** 技能特有 3D 模型实体数量倍率（如雪矛/陨石/冰凌/石刺/电弧/金币数量） */
  entityCountMultiplier: number;
  /** 技能特有 3D 模型实体密度倍率（越高越紧凑密集、连发更快；越低越分散广域） */
  entityDensityMultiplier: number;
  /** 技能特有 3D 模型实体单体大小/粗细倍率（独立缩放单个雪矛/陨石/石刺/电弧尺寸） */
  entitySizeMultiplier: number;
}

export const DEFAULT_SKILL_EFFECT_INTENSITY_CONFIG_3D: SkillEffectIntensityConfig3D = {
  terrainIntensity: 1.0,
  scaleMultiplier: 1.0,
  particleIntensity: 1.0,
  weatherIntensity: 1.0,
  propDamageMultiplier: 1.0,
  chargeMultiplier: 1.0,
  entityCountMultiplier: 1.0,
  entityDensityMultiplier: 1.0,
  entitySizeMultiplier: 1.0,
};

export interface WorldSkillImpactResult {
  craterCarved: boolean;
  deformationKind: CraterKind | null;
  deformationDepth: number;
  accumulatedKind: SurfaceAccumulationKind | null;
  meltedSnow: boolean;
  frozenWater: boolean;
  sludgeIgnited?: boolean;
  sludgeCleared?: boolean;
  mudFromSand?: boolean;
  driedMud?: boolean;
  floraRevived?: number;
  protectedBlocked: boolean;
  /** True when a directional skill struck a rising hillside and carved a directional slope notch into the terrain */
  hillsideCarved: boolean;
  /** True when a beam cannon bored a real walkable 3D mountain tunnel */
  tunnelCarved: boolean;
  /** True when the carved tunnel punches all the way out the far side of the hill */
  tunnelThroughHill: boolean;
  /** Length in meters of the carved 3D mountain tunnel (0 if none) */
  tunnelLengthM: number;
  /** True when Earthquake/Fissure tore a real 3D volumetric zigzag rift chasm with offset plate shear */
  riftCarved?: boolean;
  /** Length in meters of the torn 3D tectonic chasm (0 if none) */
  riftLengthM?: number;
  /** Vertical plate-step offset (hanging wall heave + footwall drop) across the fault in meters */
  riftPlateStepM?: number;
  /** True when Rock Slide / Stone Edge physically packed & filled an open 3D chasm or tunnel with rock rubble */
  riftFilled?: boolean;
  /** Length in meters of swept directional ground trail left along caster -> target (0 if radial-only) */
  trailLengthM: number;
  /** Effective final scale multiplier applied to destruction & surface accumulation */
  effectiveScale: number;
  spawnedParticles: number;
  propsDamaged: number;
  propsDestroyed: number;
  treesIgnited: number;
  treesExtinguished: number;
  bouldersShattered: number;
  grabbedDebris: number;
  sampleResistNote: string;
}

export const LANDFORM_KIND_LABEL_ZH: Record<CraterKind, string> = {
  tectonic_quake: '随机板块起伏与锯齿断层裂缝',
  rock_mound: '多峰乱石堆积隆起',
  water_trench: '定向水流冲刷浅沟与泥沙堤',
  ice_glacier: '冻胀冰脊隆起',
  shock_crack: '星形放射地面裂纹',
  meteor_gouge: '斜向陨石犁沟与前方喷溅土堤',
  telekinetic_rip: '念力浮土起伏涟漪',
  slope_cut: '沿方向切开山坡断口与滑坡碎石',
  beam_trench: '沿光束全线犁出灼烧深沟',
  root_heave: '破土荆棘根系顶土隆起',
  slash_gouge: '钢刃 / 虫镰交错斩痕深槽',
  abyss_scar: '暗渊引力撕裂洼槽',
  impact: '不规则震裂洼地',
  fissure: '地裂断层',
  melt: '融洼',
  erupt: '龟裂熔岩纹',
};

/**
 * Classifies every Pokémon move into its authentic physical range tier, directional ground-trail behavior,
 * and hillside cliff-carving eligibility so AoE cataclysms (`earthquake`, `blizzard`, `surf`, `draco_meteor`)
 * span genuinely wider areas than focused/linear attacks (`ice_beam`, `flamethrower`, `close_combat`)!
 */
export function resolveSkillScaleTier3D(
  skillId: string | undefined,
  skillType: PokemonType18,
): SkillScaleTierProfile3D {
  const id = (skillId ?? '').toLowerCase();

  // 1. Cataclysmic Wide-Area Moves (1.48x .. 1.82x authentic footprint)
  if (id === 'blizzard' || id === 'sheer_cold') {
    return { rangeMult: 1.82, trailMode: 'none', directionalSlopeCarve: false };
  }
  if (id === 'surf' || id === 'muddy_water' || id === 'origin_pulse') {
    return { rangeMult: 1.72, trailMode: 'water_wave', directionalSlopeCarve: false };
  }
  if (id === 'earthquake' || id === 'fissure' || id === 'magnitude' || id === 'precipice_blades') {
    return { rangeMult: 1.66, trailMode: 'none', directionalSlopeCarve: false };
  }
  if (id === 'draco_meteor' || id === 'eruption' || id === 'heat_wave' || id === 'lava_plume' || id === 'overheat') {
    return { rangeMult: 1.58, trailMode: id === 'draco_meteor' ? 'beam_furrow' : 'fire_trail', directionalSlopeCarve: true };
  }
  if (id === 'hurricane' || id === 'gust' || id === 'air_cutter' || id === 'bleakwind_storm') {
    return { rangeMult: 1.56, trailMode: 'gale_corridor', directionalSlopeCarve: false };
  }
  if (id === 'twister' || id === 'whirlwind' || id === 'sparkly_swirl') {
    return { rangeMult: 1.48, trailMode: 'none', directionalSlopeCarve: false };
  }
  if (id === 'fire_spin' || id === 'magma_storm' || id === 'whirlpool' || id === 'sand_tomb') {
    return {
      rangeMult: id === 'magma_storm' ? 1.56 : 1.36,
      trailMode: 'none',
      directionalSlopeCarve: false,
    };
  }
  if (id === 'discharge' || id === 'thunder') {
    return { rangeMult: 1.42, trailMode: 'electric_trail', directionalSlopeCarve: false };
  }

  // 2. Focused Linear Beams, Streams & High-Momentum Directional Strikes (0.94x .. 1.18x + Ground Path Trails!)
  if (id === 'flamethrower' || id === 'fire_blast' || id === 'incinerate' || id === 'flame_wheel' || id === 'ember') {
    return { rangeMult: 1.02, trailMode: 'fire_trail', directionalSlopeCarve: id === 'fire_blast' };
  }
  if (id === 'ice_beam' || id === 'aurora_beam' || id === 'icy_wind' || id === 'freeze_dry') {
    return { rangeMult: 0.94, trailMode: 'ice_trail', directionalSlopeCarve: false };
  }
  if (id === 'hydro_pump' || id === 'water_pulse' || id === 'scald' || id === 'bubble_beam' || id === 'aqua_jet') {
    return { rangeMult: 1.04, trailMode: 'water_trail', directionalSlopeCarve: id === 'hydro_pump' };
  }
  if (
    id === 'flash_cannon' ||
    id === 'solar_beam' ||
    id === 'hyper_beam' ||
    id === 'dragon_pulse' ||
    id === 'aura_sphere' ||
    id === 'focus_blast' ||
    id === 'steel_beam'
  ) {
    return { rangeMult: 1.06, trailMode: 'beam_furrow', directionalSlopeCarve: true };
  }
  if (id === 'stone_edge' || id === 'rock_wrecker' || id === 'rock_slide' || id === 'power_gem') {
    return { rangeMult: id === 'rock_slide' ? 1.24 : 1.08, trailMode: 'rock_line', directionalSlopeCarve: id !== 'rock_slide' };
  }
  if (id === 'close_combat' || id === 'brick_break' || id === 'dynamic_punch' || id === 'mach_punch' || id === 'cross_chop') {
    return { rangeMult: 0.95, trailMode: 'none', directionalSlopeCarve: true };
  }
  if (id === 'thunderbolt' || id === 'volt_tackle' || id === 'zap_cannon') {
    return { rangeMult: 0.92, trailMode: 'none', directionalSlopeCarve: false };
  }
  if (id === 'psychic_nova' || id === 'psychic' || id === 'psyshock') {
    return { rangeMult: 1.22, trailMode: 'none', directionalSlopeCarve: true };
  }

  // 3. Fallback by Pokémon elemental type
  switch (skillType) {
    case 'ground':
      return { rangeMult: 1.38, trailMode: 'none', directionalSlopeCarve: true };
    case 'fire':
      return { rangeMult: 1.05, trailMode: 'fire_trail', directionalSlopeCarve: false };
    case 'ice':
      return { rangeMult: 1.05, trailMode: 'ice_trail', directionalSlopeCarve: false };
    case 'water':
      return { rangeMult: 1.1, trailMode: 'water_trail', directionalSlopeCarve: false };
    case 'flying':
      return { rangeMult: 1.35, trailMode: 'gale_corridor', directionalSlopeCarve: false };
    case 'electric':
      return { rangeMult: 1.02, trailMode: 'electric_trail', directionalSlopeCarve: false };
    case 'rock':
    case 'fighting':
    case 'dragon':
      return { rangeMult: 1.1, trailMode: 'beam_furrow', directionalSlopeCarve: true };
    case 'steel':
      return { rangeMult: 1.14, trailMode: 'blade_line', directionalSlopeCarve: true };
    case 'grass':
      return { rangeMult: 1.24, trailMode: 'vine_path', directionalSlopeCarve: false };
    case 'poison':
      return { rangeMult: 1.22, trailMode: 'sludge_trail', directionalSlopeCarve: false };
    case 'ghost':
    case 'dark':
      return { rangeMult: 1.18, trailMode: 'shadow_trail', directionalSlopeCarve: skillType === 'dark' };
    case 'fairy':
      return { rangeMult: 1.22, trailMode: 'prism_trail', directionalSlopeCarve: false };
    case 'bug':
      return { rangeMult: 1.16, trailMode: 'swarm_trail', directionalSlopeCarve: false };
    case 'normal':
      return { rangeMult: 1.18, trailMode: 'shock_corridor', directionalSlopeCarve: true };
    default:
      return { rangeMult: 1.0, trailMode: 'none', directionalSlopeCarve: false };
  }
}

/**
 * Resolves a skill's authoritative attack range & 3D endpoint from a caster origin and user aim/click point:
 * - Linear beams, streams, waves & gales (`flash_cannon`, `solar_beam`, `hyper_beam`, `hydro_pump`, `ice_beam`,
 *   `flamethrower`, `thunderbolt`, `stone_edge`, `surf`, `hurricane`): **FIXED attack distance** — clicking ONLY
 *   defines the firing direction, and EVERY target/prop/mountain collided along the entire range is hit!
 * - Melee close-quarters moves (`close_combat`, `brick_break`, etc.): **FIXED short melee reach (~4.5m)** in the
 *   aimed direction (never teleports 25m across the map!).
 * - Ground-targeted AoE / domain / sky-drop moves (`earthquake`, `blizzard`, `twister`, `rock_slide`, etc.):
 *   targets the clicked ground point clamped within max cast range.
 */
export function resolveSkillCastTrajectory3D(params: {
  skillId?: string;
  skillType: PokemonType18;
  fromX: number;
  fromY: number;
  fromZ: number;
  aimX: number;
  aimY?: number;
  aimZ: number;
  scaleBoost?: number;
  getTerrainHeight?: (wx: number, wz: number) => number;
}): SkillCastTrajectory3D {
  const { skillId, skillType, fromX, fromY, fromZ, aimX, aimZ, getTerrainHeight } = params;
  const id = (skillId ?? '').toLowerCase();
  const boost = Math.max(0.55, Math.min(2.5, params.scaleBoost ?? 1.0));
  const rangeBoost = Math.max(0.72, Math.min(1.85, 0.45 + 0.55 * boost));

  const rawDx = aimX - fromX;
  const rawDz = aimZ - fromZ;
  const rawDist = Math.hypot(rawDx, rawDz);
  const dirX = rawDist > 0.08 ? rawDx / rawDist : 0;
  const dirZ = rawDist > 0.08 ? rawDz / rawDist : -1;

  let mode: SkillTargetingMode3D = 'clamped_aoe';
  let baseRangeM = 34.0;
  let hitWidthM = 3.2;

  if (
    id === 'flash_cannon' ||
    id === 'solar_beam' ||
    id === 'hyper_beam' ||
    id === 'steel_beam'
  ) {
    mode = 'fixed_line';
    baseRangeM = 20.0;
    hitWidthM = 1.85;
  } else if (
    id === 'hydro_pump' ||
    id === 'ice_beam' ||
    id === 'aurora_beam'
  ) {
    mode = 'fixed_line';
    baseRangeM = 17.5;
    hitWidthM = 1.65;
  } else if (
    id === 'flamethrower' ||
    id === 'fire_blast' ||
    id === 'incinerate'
  ) {
    mode = 'fixed_line';
    baseRangeM = 14.5;
    hitWidthM = 1.75;
  } else if (
    id === 'surf' ||
    id === 'muddy_water' ||
    id === 'hurricane' ||
    id === 'gust' ||
    id === 'air_cutter'
  ) {
    mode = 'fixed_line';
    baseRangeM = 19.0;
    hitWidthM = 3.1;
  } else if (
    id === 'thunderbolt' ||
    id === 'discharge' ||
    id === 'zap_cannon'
  ) {
    // Free target selection: player can click any visible target/point on the battlefield!
    mode = 'clamped_aoe';
    baseRangeM = 60.0;
    hitWidthM = 2.6;
  } else if (
    id === 'stone_edge' ||
    id === 'rock_wrecker'
  ) {
    // Free target selection: crystal stone spires erupt cleanly from caster up to the exact clicked target!
    mode = 'clamped_aoe';
    baseRangeM = 28.0;
    hitWidthM = 2.2;
  } else if (
    id === 'fireball' ||
    id === 'aura_sphere' ||
    id === 'focus_blast' ||
    id === 'water_pulse' ||
    id === 'scald' ||
    id === 'dragon_pulse' ||
    id === 'moonblast' ||
    id === 'shadow_star' ||
    id === 'shadow_ball' ||
    id === 'sludge_bomb' ||
    id === 'energy_ball' ||
    id === 'dark_ruin' ||
    id === 'giga_drain' ||
    id === 'razor_leaf' ||
    id === 'swift_volley' ||
    id === 'bug_buzz' ||
    id === 'dazzling_gleam'
  ) {
    mode = 'clamped_aoe';
    baseRangeM = 48.0;
    hitWidthM = 2.3;
  } else if (
    skillType === 'fighting' ||
    id === 'close_combat' ||
    id === 'brick_break' ||
    id === 'dynamic_punch' ||
    id === 'mach_punch' ||
    id === 'cross_chop' ||
    id === 'rock_smash' ||
    id === 'brave_bird' ||
    id === 'volt_tackle'
  ) {
    mode = 'fixed_melee';
    baseRangeM = 4.6;
    hitWidthM = 2.45;
  }

  const rangeM = Math.round(baseRangeM * rangeBoost * 10) / 10;
  const hitWidthScaled = hitWidthM * Math.max(0.8, Math.min(1.8, Math.sqrt(boost)));

  if (mode === 'fixed_line') {
    const endX = fromX + dirX * rangeM;
    const endZ = fromZ + dirZ * rangeM;
    const hasExplicitAimY = typeof params.aimY === 'number' && Number.isFinite(params.aimY);
    const groundAtAim = getTerrainHeight ? getTerrainHeight(aimX, aimZ) + 0.55 : fromY;
    const aimTargetY = hasExplicitAimY ? (params.aimY as number) : groundAtAim;
    const isAerialAim = hasExplicitAimY && aimTargetY > groundAtAim + 0.75;
    const maxSlopeUp = isAerialAim ? 1.35 : 0.34;
    const maxSlopeDown = isAerialAim ? -0.65 : -0.28;
    const slope =
      rawDist >= 1.5
        ? Math.max(maxSlopeDown, Math.min(maxSlopeUp, (aimTargetY - fromY) / rawDist))
        : 0;
    const endY = fromY + slope * rangeM;
    return { mode, rangeM, hitWidthM: hitWidthScaled, endX, endY, endZ, dirX, dirZ };
  }

  if (mode === 'fixed_melee') {
    const clampedDist = Math.max(2.0, Math.min(rangeM, rawDist > 0.1 ? rawDist : rangeM));
    const endX = fromX + dirX * clampedDist;
    const endZ = fromZ + dirZ * clampedDist;
    const endY = getTerrainHeight ? getTerrainHeight(endX, endZ) + 0.45 : fromY;
    return { mode, rangeM: clampedDist, hitWidthM: hitWidthScaled, endX, endY, endZ, dirX, dirZ };
  }

  // Ground/air targeted AoE, lightning, or sky-drop: preserve explicit 3D elevation (flying targets in sky!)
  const clampedDist = Math.min(rangeM, rawDist);
  const endX = fromX + dirX * clampedDist;
  const endZ = fromZ + dirZ * clampedDist;
  const hasExplicitAimY = typeof params.aimY === 'number' && Number.isFinite(params.aimY);
  const endY = hasExplicitAimY
    ? rawDist <= rangeM + 0.05 || rawDist < 0.05
      ? (params.aimY as number)
      : fromY + ((params.aimY as number) - fromY) * (clampedDist / rawDist)
    : getTerrainHeight
      ? getTerrainHeight(endX, endZ) + 0.4
      : fromY;
  return { mode, rangeM: clampedDist, hitWidthM: hitWidthScaled, endX, endY, endZ, dirX, dirZ };
}

/**
 * Resolves the realistic 3D vertical reach (meters above/below impact elevation) for a Pokémon skill:
 * - Close-range melee / Fighting strikes (`close_combat`, `brick_break`, etc.): tight ~2.55m vertical envelope
 *   so punching at the bottom of a cliff NEVER affects clifftops high overhead (and vice versa).
 * - Seismic earthquakes, sky-fall meteors, lightning strikes & towering tornadoes: taller vertical column (~5.5m–9.0m).
 * - Localized elemental beams, flames, ice, water & rock blasts: moderate ~2.6m–4.0m envelope.
 */
export function resolveSkillVerticalReach3D(
  skillId: string | undefined,
  skillType: PokemonType18,
  horizontalRadius: number,
): number {
  const id = (skillId ?? '').toLowerCase();
  if (
    skillType === 'fighting' ||
    id === 'close_combat' ||
    id === 'brick_break' ||
    id === 'dynamic_punch' ||
    id === 'mach_punch' ||
    id === 'cross_chop' ||
    id === 'rock_smash'
  ) {
    return 2.55;
  }
  if (
    id === 'earthquake' ||
    id === 'fissure' ||
    id === 'magnitude' ||
    id === 'precipice_blades' ||
    id === 'draco_meteor' ||
    id === 'thunder' ||
    id === 'twister' ||
    id === 'whirlwind'
  ) {
    return Math.min(9.0, Math.max(5.5, horizontalRadius * 0.85));
  }
  return Math.min(4.0, Math.max(2.6, horizontalRadius * 0.56));
}

/**
 * Resolves the physically realistic terrain landform morphology for a given Pokémon skill type.
 * Returns `null` for types that naturally affect surface/foliage/particles rather than deforming bedrock
 * (e.g. Fire scorches/ignites, Electric chars/conducts, Flying scours/whips gusts — NO fake round craters!).
 */
export function resolveSkillLandformProfile3D(params: {
  skillId?: string;
  skillType: PokemonType18;
  rawPower: number;
  areaMult: number;
  heavyImpact: boolean;
  soilEffectiveDamage: number;
  weather: DestructionWeatherContext;
}): { kind: CraterKind; radius: number; depth: number; spawnEjecta: boolean } | null {
  const { skillId, skillType, rawPower, areaMult, heavyImpact, soilEffectiveDamage } = params;
  const moveId = (skillId ?? '').toLowerCase();
  // Pure status / support moves (rawPower <= 0) NEVER dig rocky craters into the ground — even on charged clicks!
  if (rawPower <= 0) {
    return null;
  }
  // Twister / Fire Spin / Magma Storm / Whirlpool are vortex domains — NEVER dig a rocky crater pit!
  if (
    moveId === 'twister' ||
    moveId === 'whirlwind' ||
    moveId === 'sparkly_swirl' ||
    moveId === 'fire_spin' ||
    moveId === 'magma_storm' ||
    moveId === 'whirlpool'
  ) {
    return null;
  }
  // Colossal overhead hammer/slam & nuclear explosion moves carve massive radial shock fractures!
  if (
    moveId === 'explosion' ||
    moveId === 'self_destruct' ||
    moveId === 'gigaton_hammer' ||
    moveId === 'heavy_slam' ||
    moveId === 'wood_hammer' ||
    moveId === 'body_slam'
  ) {
    const area = Math.min(3.2, Math.max(0.55, areaMult));
    const isNuke = moveId === 'explosion' || moveId === 'self_destruct';
    return {
      kind: isNuke ? 'impact' : 'shock_crack',
      radius: Math.max(2.6, Math.min(15.5, (isNuke ? 4.4 : 2.9) * area)),
      depth: Math.max(0.55, Math.min(3.4, (isNuke ? 1.55 : 0.9) * (0.72 + area * 0.28))),
      spawnEjecta: true,
    };
  }
  // Sand Tomb & Dig carve localized bowl pits — NEVER continental tectonic earthquakes!
  if (moveId === 'sand_tomb' || moveId === 'dig') {
    const area = Math.min(3.2, Math.max(0.55, areaMult));
    const isDig = moveId === 'dig';
    return {
      kind: 'impact',
      radius: Math.max(2.2, Math.min(11.5, (isDig ? 2.4 : 3.3) * area)),
      depth: Math.max(0.55, Math.min(2.2, (isDig ? 0.85 : 0.95) * (0.72 + area * 0.28))),
      spawnEjecta: true,
    };
  }
  // Fast melee flurries like Bone Rush never tear open continental tectonic faults!
  if (moveId === 'bone_rush') {
    return null;
  }

  const heavyScale = heavyImpact ? 1.24 : 1.0;
  // Lifted upper ceiling (0.55 .. 3.2) so cataclysmic AoE moves, high-level/giant Pokémon, charge-up & Lab slider scale cleanly!
  const area = Math.min(3.2, Math.max(0.55, areaMult));
  const depthScale = Math.min(2.15, Math.max(0.65, 0.72 + area * 0.28));

  // Sand & Mud biome-transforming moves reshape the surface into real walkable 3D sand dunes or glistening 3D mud bogs
  // via `worldSurfaceAccumulation3D` — NEVER cracking bedrock like generic Earthquake!
  if (
    moveId === 'sandstorm' ||
    moveId === 'sand_tomb' ||
    moveId === 'sandsear_storm' ||
    moveId === 'scorching_sands' ||
    moveId === 'sand_attack' ||
    moveId === 'shore_up' ||
    moveId === 'mud_bomb' ||
    moveId === 'mud_shot' ||
    moveId === 'mud_slap' ||
    moveId === 'mud_sport' ||
    moveId === 'muddy_water' ||
    moveId === 'rototiller'
  ) {
    return null;
  }

  // Style-authentic terrain landform routing BEFORE falling back to elemental type!
  // Prevents non-quake Ground moves (`千箭齐发`, `断崖之剑`, `热沙风暴`, `千波激荡`, `泥巴射击`, `掷泥`, `骨棒`)
  // or non-meteor Dragon/Rock/Grass/Steel moves from all carving identical Earthquake canyons or mounds!
  const styleProf = resolveMoveStyleProfile3D({ skillId: moveId, skillType, rawPower });
  if (styleProf.subStyle !== 'default') {
    switch (styleProf.subStyle) {
      case 'blade_cleave':
      case 'x_scissor_cleave':
      case 'drill_horn':
        if (skillType === 'ice' || skillType === 'water') return null;
        if (moveId.includes('kick')) return null;
        if (rawPower < 55 && !heavyImpact) return null;
        return {
          kind: 'slash_gouge',
          radius: Math.max(2.0, Math.min(13.0, (2.2 + Math.sqrt(rawPower) * 0.16) * area)),
          depth: Math.max(0.36, Math.min(2.4, (0.36 + rawPower * 0.0065) * heavyScale * depthScale)),
          spawnEjecta: true,
        };
      case 'anvil_slam':
      case 'seismic_stomp':
      case 'timber_smash':
        if (skillType === 'ice' || skillType === 'water') return null;
        if (rawPower < 45 && !heavyImpact) return null;
        return {
          kind: 'shock_crack',
          radius: Math.max(2.1, Math.min(13.5, (2.3 + Math.sqrt(rawPower) * 0.16) * area)),
          depth: Math.max(0.4, Math.min(2.6, (0.38 + rawPower * 0.0072) * heavyScale * depthScale)),
          spawnEjecta: true,
        };
      case 'nuclear_explosion':
      case 'volcanic_eruption':
      case 'thermal_supernova':
      case 'v_emblem_dive':
        if (skillType === 'ice' || skillType === 'water') return null;
        return {
          kind: 'meteor_gouge',
          radius: Math.max(2.4, Math.min(15.0, (2.6 + Math.sqrt(Math.max(40, rawPower)) * 0.17) * area)),
          depth: Math.max(0.45, Math.min(3.2, (0.42 + rawPower * 0.0082) * heavyScale * depthScale)),
          spawnEjecta: true,
        };
      case 'artillery_cannon':
        if (rawPower < 50 && !heavyImpact) return null;
        return {
          kind: 'beam_trench',
          radius: Math.max(1.9, Math.min(12.5, (2.0 + Math.sqrt(rawPower) * 0.14) * area)),
          depth: Math.max(0.38, Math.min(2.4, (0.36 + rawPower * 0.0062) * heavyScale * depthScale)),
          spawnEjecta: true,
        };
      case 'flame_pillar_ring':
        if (skillType === 'rock') {
          return {
            kind: 'rock_mound',
            radius: Math.max(2.1, Math.min(13.5, (2.3 + Math.sqrt(rawPower) * 0.17) * area)),
            depth: Math.max(0.45, Math.min(2.6, (0.42 + rawPower * 0.0075) * heavyScale * depthScale)),
            spawnEjecta: true,
          };
        }
        if (skillType === 'ground') {
          return {
            kind: 'impact',
            radius: Math.max(2.2, Math.min(12.5, (2.4 + Math.sqrt(rawPower) * 0.16) * area)),
            depth: Math.max(0.42, Math.min(2.2, (0.38 + rawPower * 0.0062) * heavyScale * depthScale)),
            spawnEjecta: true,
          };
        }
        return null;
      case 'star_volley':
      case 'seed_barrage':
      case 'gunk_boulder':
      case 'blazing_orb_bomb':
        if (rawPower < 70 && !heavyImpact) return null;
        if (skillType === 'water' || skillType === 'ice') return null;
        return {
          kind: 'impact',
          radius: Math.max(1.8, Math.min(10.5, (2.0 + Math.sqrt(rawPower) * 0.13) * area)),
          depth: Math.max(0.3, Math.min(1.8, (0.28 + rawPower * 0.0052) * heavyScale * depthScale)),
          spawnEjecta: true,
        };
      case 'abyssal_pulse':
      case 'melody_wave':
      case 'prism_starburst':
      case 'fiery_orbit_dance':
        if (skillType === 'psychic' || skillType === 'ground' || skillType === 'dragon') {
          return {
            kind: 'telekinetic_rip',
            radius: Math.max(1.9, Math.min(11.5, (2.1 + Math.sqrt(rawPower) * 0.14) * area)),
            depth: Math.max(0.26, Math.min(1.4, (0.26 + rawPower * 0.0042) * heavyScale * depthScale)),
            spawnEjecta: false,
          };
        }
        return null;
      case 'sky_lightning_strike':
      case 'electric_arc_nova':
      case 'electric_web_field':
      case 'electric_ball_arc':
      case 'elemental_heat_sweep':
      case 'petal_storm':
      case 'leaf_boomerang':
      case 'pollen_burst':
      case 'acid_mist':
      case 'bubble_stream':
      case 'scald_steam':
      case 'gold_coin_rain':
      case 'life_siphon':
      case 'fang_chomp':
      case 'whip_lash':
      case 'speed_dash':
      case 'play_rough_tumble':
      case 'toxic_stabs':
      case 'status_weather':
      case 'status_heal':
      case 'status_barrier':
      case 'status_buff':
      case 'status_hex':
        return null;
      default:
        break;
    }
  }

  switch (skillType) {
    case 'ground': {
      // STRICTLY genuine Earthquake / Fissure / Magnitude moves tear open wide multi-plate tectonic chasms!
      if (soilEffectiveDamage < 14) return null;
      const isTrueQuake = moveId === 'earthquake' || moveId === 'fissure' || moveId === 'magnitude';
      return {
        kind: isTrueQuake ? 'tectonic_quake' : 'shock_crack',
        radius: Math.max(2.4, Math.min(16.5, ((isTrueQuake ? 3.1 : 2.3) + Math.sqrt(soilEffectiveDamage) * (isTrueQuake ? 0.19 : 0.15)) * area)),
        depth: Math.max(0.42, Math.min(3.6, (0.42 + soilEffectiveDamage * (isTrueQuake ? 0.0095 : 0.0068)) * heavyScale * depthScale)),
        spawnEjecta: true,
      };
    }
    case 'rock': {
      // Rock Slide / Stone Edge: deposits piled angular rock mounds RISING UP above ground!
      if (rawPower < 26) return null;
      return {
        kind: 'rock_mound',
        radius: Math.max(1.9, Math.min(13.5, (2.1 + Math.sqrt(rawPower) * 0.17) * area)),
        depth: Math.max(0.45, Math.min(2.8, (0.45 + rawPower * 0.0085) * heavyScale * depthScale)),
        spawnEjecta: true,
      };
    }
    case 'water':
    case 'ice':
      // Water (Hydro Pump / Surf) & Ice (Blizzard / Ice Beam) accumulate REAL separate 3D water sheets &
      // snowdrifts ON TOP of the untouched ground via `worldSurfaceAccumulation3D` — NEVER faking snow
      // or water by lifting dirt/grass bedrock vertices!
      return null;
    case 'fighting': {
      // Rock Smash / Close Combat: star-shaped radial ground fractures + buckled turf!
      if (soilEffectiveDamage < 16) return null;
      return {
        kind: 'shock_crack',
        radius: Math.max(1.9, Math.min(11.5, (2.1 + Math.sqrt(soilEffectiveDamage) * 0.15) * area)),
        depth: Math.max(0.38, Math.min(2.4, (0.34 + soilEffectiveDamage * 0.0075) * heavyScale * depthScale)),
        spawnEjecta: true,
      };
    }
    case 'dragon': {
      // Draco Meteor / Dragon Pulse: directional oblique skid gouge + forward plow ridge!
      if (soilEffectiveDamage < 18) return null;
      return {
        kind: 'meteor_gouge',
        radius: Math.max(2.0, Math.min(14.5, (2.2 + Math.sqrt(soilEffectiveDamage) * 0.16) * area)),
        depth: Math.max(0.42, Math.min(3.1, (0.38 + soilEffectiveDamage * 0.0085) * heavyScale * depthScale)),
        spawnEjecta: true,
      };
    }
    case 'steel': {
      // Steel beams carve oblique scorch gouges; ONLY genuine blade/claw/sword moves carve `slash_gouge`,
      // while blunt steel slams/punches/gyro-balls crack earth radially (`shock_crack`)!
      if (moveId === 'flash_cannon' || moveId === 'steel_beam') {
        if (soilEffectiveDamage < 18) return null;
        return {
          kind: 'meteor_gouge',
          radius: Math.max(2.0, Math.min(14.5, (2.2 + Math.sqrt(soilEffectiveDamage) * 0.16) * area)),
          depth: Math.max(0.42, Math.min(3.1, (0.38 + soilEffectiveDamage * 0.0085) * heavyScale * depthScale)),
          spawnEjecta: true,
        };
      }
      if (rawPower < 40 && !heavyImpact) return null;
      const isSteelBlade =
        moveId === 'behemoth_blade' ||
        moveId === 'steel_wing' ||
        moveId === 'metal_claw' ||
        moveId === 'smart_strike' ||
        moveId === 'tachyon_cutter' ||
        moveId === 'sunsteel_strike' ||
        moveId.includes('blade') ||
        moveId.includes('slash') ||
        moveId.includes('claw') ||
        moveId.includes('cut');
      return {
        kind: isSteelBlade ? 'slash_gouge' : 'shock_crack',
        radius: Math.max(2.2, Math.min(13.5, (2.4 + Math.sqrt(rawPower) * 0.18) * area)),
        depth: Math.max(0.42, Math.min(2.6, (0.4 + rawPower * 0.0075) * heavyScale * depthScale)),
        spawnEjecta: true,
      };
    }
    case 'grass': {
      // Grass (non-Solar Beam): living roots heave upward out of soil into organic `root_heave` ridges!
      if (moveId === 'solar_beam' || (rawPower < 45 && !heavyImpact)) return null;
      return {
        kind: 'root_heave',
        radius: Math.max(2.2, Math.min(13.0, (2.4 + Math.sqrt(rawPower) * 0.17) * area)),
        depth: Math.max(0.36, Math.min(2.1, (0.34 + rawPower * 0.0055) * heavyScale * depthScale)),
        spawnEjecta: true,
      };
    }
    case 'dark': {
      // Dark: jagged angular obsidian `abyss_scar` rift depression!
      if (rawPower < 50 && !heavyImpact) return null;
      return {
        kind: 'abyss_scar',
        radius: Math.max(2.1, Math.min(13.0, (2.3 + Math.sqrt(rawPower) * 0.16) * area)),
        depth: Math.max(0.38, Math.min(2.5, (0.36 + rawPower * 0.0068) * heavyScale * depthScale)),
        spawnEjecta: true,
      };
    }
    case 'ghost': {
      // Heavy Ghost rifts: eerie dimensional ground crust ripples (`telekinetic_rip`)
      if (rawPower < 65 && !heavyImpact) return null;
      return {
        kind: 'telekinetic_rip',
        radius: Math.max(2.0, Math.min(11.5, (2.1 + Math.sqrt(rawPower) * 0.15) * area)),
        depth: Math.max(0.3, Math.min(1.6, (0.3 + rawPower * 0.0046) * heavyScale * depthScale)),
        spawnEjecta: false,
      };
    }
    case 'bug': {
      // Strictly genuine Bug horn/scissor/claw slashes carve crisscross blade gashes — NEVER sonic Bug Buzz!
      const isHeavySlashBug =
        moveId === 'megahorn' ||
        moveId === 'x_scissor' ||
        moveId === 'first_impression' ||
        moveId === 'lunge' ||
        moveId === 'fury_cutter' ||
        moveId === 'fell_stinger';
      if (!isHeavySlashBug) return null;
      return {
        kind: 'slash_gouge',
        radius: Math.max(1.9, Math.min(11.5, (2.1 + Math.sqrt(rawPower) * 0.15) * area)),
        depth: Math.max(0.32, Math.min(1.9, (0.32 + rawPower * 0.0055) * heavyScale * depthScale)),
        spawnEjecta: true,
      };
    }
    case 'normal': {
      // Heavy Normal supersonic impacts (`giga_impact`, `boomburst`, `explosion`, `body_slam`, `double_edge`) crack earth!
      if (rawPower < 85 && !heavyImpact) return null;
      return {
        kind: 'shock_crack',
        radius: Math.max(2.2, Math.min(14.0, (2.5 + Math.sqrt(rawPower) * 0.17) * area)),
        depth: Math.max(0.4, Math.min(2.6, (0.38 + rawPower * 0.0072) * heavyScale * depthScale)),
        spawnEjecta: true,
      };
    }
    case 'psychic': {
      // Psychic: telekinetic lifted crust ripples (NO deep pit!)
      if (rawPower < 34 && !heavyImpact) return null;
      return {
        kind: 'telekinetic_rip',
        radius: Math.max(1.8, Math.min(11.0, (2.0 + Math.sqrt(rawPower) * 0.14) * area)),
        depth: Math.max(0.28, Math.min(1.5, (0.28 + rawPower * 0.0045) * heavyScale * depthScale)),
        spawnEjecta: false,
      };
    }
    default:
      // Fire, Electric, Flying, Poison (deposits 3D sludge!), Fairy (purifies & shimmers!):
      // Affect surface/accumulation/foliage rather than digging fake round craters!
      return null;
  }
}

/**
 * Executes real physical particle skill manipulation + dynamic material-resistance
 * flora/boulder destruction + tiered-range terrain carving + swept directional ground path trails
 * + 3D MagicaVoxel hillside cliff-breach carving!
 */
export function applySkillToWorldDestruction3D(
  ctx: WorldSkillImpactContext,
  params: {
    skillId?: string;
    skillType: PokemonType18;
    fromX: number;
    fromY: number;
    fromZ: number;
    targetX: number;
    targetY: number;
    targetZ: number;
    rawPower: number;
    areaMult?: number;
    /** Dynamic scaling factor from Pokémon level (defaults to 1.0) */
    levelScale?: number;
    /** Dynamic scaling factor from Pokémon physical body size (defaults to 1.0) */
    sizeScale?: number;
    /** Dynamic scaling factor from hold-to-charge or Lab power slider (defaults to 1.0) */
    chargeMult?: number;
    ownerFollowerId?: string;
    heavyImpact?: boolean;
    /** Optional fine-grained effect intensity multipliers (terrain / particle / prop damage) */
    effectConfig?: Partial<SkillEffectIntensityConfig3D>;
  },
): WorldSkillImpactResult {
  const {
    worldDestruction,
    physicalParticles,
    surfaceAccumulation,
    terrainTunnels,
    destructibleProps,
    syncDestructiblePropVisual,
    refreshTerrainVerticesLocal,
    invalidateSplatWorld,
    invalidateSplatTerrain,
    isInsideAnyTownPlaza,
    weather,
    biome,
    snowCover,
  } = ctx;

  const {
    skillId,
    skillType,
    fromX,
    fromY,
    fromZ,
    targetX,
    targetY,
    targetZ,
    rawPower,
    areaMult = 1.0,
    levelScale = 1.0,
    sizeScale = 1.0,
    chargeMult = 1.0,
    ownerFollowerId,
    heavyImpact = false,
    effectConfig,
  } = params;

  const safeMult = (v: number | undefined, fallback: number) =>
    typeof v === 'number' && Number.isFinite(v) ? Math.max(0, v) : fallback;
  const terrainIntensity = safeMult(effectConfig?.terrainIntensity, 1.0);
  const particleIntensity = safeMult(effectConfig?.particleIntensity, 1.0);
  const propDamageMult = safeMult(effectConfig?.propDamageMultiplier, 1.0);

  const sampleHeight = (wx: number, wz: number) =>
    ctx.getTerrainHeight ? ctx.getTerrainHeight(wx, wz) : getTerrainHeight3D(wx, wz);

  const sampleBaseHeight = (wx: number, wz: number) =>
    ctx.getBaseTerrainHeight
      ? ctx.getBaseTerrainHeight(wx, wz)
      : ctx.getTerrainHeight
        ? ctx.getTerrainHeight(wx, wz)
        : getRawNaturalTerrainHeight3D(wx, wz);

  const sampleUrbanProt = (wx: number, wz: number) =>
    ctx.getUrbanProtection
      ? Math.max(0, Math.min(1, ctx.getUrbanProtection(wx, wz)))
      : (() => {
          const inPlaza = isInsideAnyTownPlaza(wx, wz, 3.2);
          const onRoad = isNearAnyRoadOrRailForFlora3D(wx, wz, 2.2);
          return inPlaza || onRoad ? 1.0 : Math.min(1.0, urbanGroundWeight3D(wx, wz));
        })();

  const tier = resolveSkillScaleTier3D(skillId, skillType);
  // Subtle organic per-cast variance (±9%) so consecutive casts on the same spot never look copy-pasted!
  const castScaleVariance = 0.92 + Math.random() * 0.17;
  const effectiveScale = Math.max(
    0.35,
    areaMult * levelScale * sizeScale * chargeMult * tier.rangeMult * castScaleVariance,
  );
  const scaledPower = rawPower * Math.max(0.7, 0.72 + chargeMult * 0.28);

  const baseTargetY = sampleBaseHeight(targetX, targetZ);
  const impactY = Number.isFinite(targetY) ? targetY : sampleHeight(targetX, targetZ);
  // Detect whether the impact occurs INSIDE a carved underground cave/tunnel beneath a solid mountain roof!
  // When `terrainTunnels` is active, query the exact 3D voxel roof overhead so deep open-air chasms aren't mistaken for caves!
  const targetUnderMountainRoof = terrainTunnels
    ? terrainTunnels.isActorInsideTunnel(targetX, targetZ, impactY - 0.35)
    : baseTargetY - impactY > 2.35;
  const stampAnchorY = targetUnderMountainRoof ? impactY : baseTargetY;
  const surfAtTarget = worldDestruction.sampleSurfaceState(targetX, targetZ, stampAnchorY);
  const accumAtTarget = surfaceAccumulation?.sampleDepthAt(targetX, targetZ);
  const isWetAtTarget =
    !targetUnderMountainRoof &&
    (surfAtTarget.wet > 0.2 || weather.wetness > 0.35 || (accumAtTarget?.water ?? 0) > 0.03);

  // 1. Cast Real Physical Particle Operator (Persistent 4.5s Twister Vortex, Fixed-Direction Hurricane Gale, Psychic/Rock lift, etc.)
  const opRes =
    particleIntensity > 0.01
      ? physicalParticles.castSkillParticleOperator({
          skillId,
          skillType,
          fromX,
          fromY,
          fromZ,
          toX: targetX,
          toY: targetY,
          toZ: targetZ,
          power: scaledPower * Math.max(0.4, particleIntensity),
          areaMult: effectiveScale * Math.max(0.5, 0.4 + particleIntensity * 0.6),
          ownerFollowerId,
          isWetAtTarget,
          biome,
          snowCover,
        })
      : { spawned: 0, grabbedDebris: 0 };

  // 2. Check Urban / Safe Deck Protection (City roads, plazas, building foundations & demo deck stay level & safe!)
  const urbanProt = sampleUrbanProt(targetX, targetZ);

  const castDx = targetX - fromX;
  const castDz = targetZ - fromZ;
  const castDist = Math.hypot(castDx, castDz);
  const castDirAngle = Math.atan2(castDz, castDx);
  // Keep beam_trench & directional lines true to aim while adding slight natural angle variance to radial landforms!
  const landformDirAngle =
    tier.trailMode === 'beam_furrow' || tier.trailMode === 'water_wave'
      ? castDirAngle
      : castDirAngle + (Math.random() - 0.5) * 0.28;
  const ndx = castDist > 0.05 ? castDx / castDist : 0;
  const ndz = castDist > 0.05 ? castDz / castDist : -1;

  // 3. Paint Persistent Elemental Surface Stamp (ONLY on exposed exterior ground — NEVER onto a mountain roof overhead when attacking inside a cave!)
  // Scale surface scar strength realistically by move power/category (weak single-target pokes & pure status moves leave minimal or zero ground scars!)
  const lowPowerSkill = (scaledPower < 46 && !heavyImpact) || rawPower <= 0;
  const stampR = (2.0 + Math.min(1.8, scaledPower * 0.013)) * effectiveScale * (lowPowerSkill ? 0.45 : 1.0);
  const stampVReach = resolveSkillVerticalReach3D(skillId, skillType, stampR);
  if (!targetUnderMountainRoof && !lowPowerSkill) {
    if (skillType === 'fire') {
      worldDestruction.addSurfaceStamp({
        x: targetX,
        y: baseTargetY,
        z: targetZ,
        radius: stampR * (heavyImpact ? 1.15 : 0.88),
        verticalReach: stampVReach,
        kind: 'scorch',
        intensity: Math.min(0.95, 0.48 + scaledPower * 0.005),
      });
    } else if (skillType === 'ice') {
      worldDestruction.addSurfaceStamp({
        x: targetX,
        y: baseTargetY,
        z: targetZ,
        radius: stampR * (skillId === 'blizzard' || skillId === 'sheer_cold' ? 1.12 : 0.78),
        verticalReach: stampVReach,
        kind: 'ice',
        intensity: Math.min(0.95, 0.52 + scaledPower * 0.005),
      });
    } else if (skillType === 'water') {
      worldDestruction.addSurfaceStamp({
        x: targetX,
        y: baseTargetY,
        z: targetZ,
        radius: stampR * (skillId === 'surf' || skillId === 'muddy_water' ? 1.14 : 0.82),
        verticalReach: stampVReach,
        kind: 'wet',
        intensity: Math.min(0.95, 0.52 + scaledPower * 0.005),
      });
    } else if (skillType === 'electric') {
      // Lightning leaves only a compact target scorch (expands naturally if ground is wet & conducts)!
      worldDestruction.addSurfaceStamp({
        x: targetX,
        y: baseTargetY,
        z: targetZ,
        radius: stampR * (isWetAtTarget ? 0.88 : 0.52),
        verticalReach: stampVReach,
        kind: 'scorch',
        intensity: isWetAtTarget ? 0.52 : 0.34,
      });
    } else if (skillType === 'dark' || skillType === 'ghost') {
      // Dark & Ghost leave a shadowed spectral char mark on ground!
      worldDestruction.addSurfaceStamp({
        x: targetX,
        y: baseTargetY,
        z: targetZ,
        radius: stampR * (skillType === 'dark' ? 0.86 : 0.72),
        verticalReach: stampVReach,
        kind: 'scorch',
        intensity: skillType === 'dark' ? 0.62 : 0.42,
      });
    } else if (skillType === 'poison') {
      // Poison leaves slick damp corrosive sheen beneath its 3D bubbling sludge pool
      worldDestruction.addSurfaceStamp({
        x: targetX,
        y: baseTargetY,
        z: targetZ,
        radius: stampR * 0.85,
        verticalReach: stampVReach,
        kind: 'wet',
        intensity: 0.56,
      });
    }
  } else if (targetUnderMountainRoof && !lowPowerSkill) {
    // Inside a cave: blast a subtle 3D rock pocket & emit elemental sparks RIGHT inside the cavern instead of on the roof!
    terrainTunnels?.tryCarveVoxelPocket({
      x: targetX,
      y: impactY + 0.55,
      z: targetZ,
      radius: Math.max(1.3, Math.min(3.4, 1.5 * Math.min(1.8, effectiveScale))),
    });
  }

  // 3A. True 3D Ray-to-Ground Contact Swept Path Trails along `(fromX, fromY, fromZ) -> (targetX, targetY, targetZ)`!
  // Only affects exposed exterior ground where the 3D beam physically contacts it — NEVER flies high over valleys
  // AND NEVER stamps onto a mountaintop roof 10m overhead when firing inside an underground cave!
  let trailLengthM = 0;
  let meltedSnow = false;
  let frozenWater = false;
  let sludgeIgnited = false;
  let sludgeCleared = false;
  let mudFromSand = false;
  let driedMud = false;
  let floraRevived = 0;
  const trailWidthScale = Math.max(0.75, Math.min(2.2, Math.sqrt(effectiveScale)));
  const rayContactCeiling =
    tier.trailMode === 'water_wave' || tier.trailMode === 'gale_corridor'
      ? 2.4 * Math.min(1.6, trailWidthScale)
      : 1.65 * Math.min(1.6, trailWidthScale);
  const evalRayGroundContact = (
    t: number,
    wx: number,
    wz: number,
  ): { contact: number; gy: number; rayY: number; underground: boolean } => {
    const rayY = fromY + (targetY - fromY) * t;
    const gy = sampleHeight(wx, wz);
    const clearance = rayY - gy;
    // If ray is genuinely beneath a solid mountain roof (inside a carved cave!), do NOT paint roof stamps!
    const underCave = terrainTunnels
      ? terrainTunnels.isActorInsideTunnel(wx, wz, rayY - 0.45)
      : clearance < -2.1;
    if (underCave) {
      return { contact: 0, gy, rayY, underground: true };
    }
    if (clearance >= rayContactCeiling) {
      return { contact: 0, gy, rayY, underground: false };
    }
    // Full 1.0 when grazing/intersecting terrain (<= 0.35m); smoothly fades to 0 at `rayContactCeiling`!
    const contact =
      clearance <= 0.35
        ? 1.0
        : Math.max(0, Math.min(1, 1 - (clearance - 0.35) / Math.max(0.35, rayContactCeiling - 0.35)));
    return { contact, gy, rayY, underground: false };
  };

  if (rawPower > 0 && tier.trailMode !== 'none' && castDist >= 2.2) {
    const stepSpacing = tier.trailMode === 'water_wave' ? 2.2 : 1.65;
    const stepCount = Math.min(12, Math.max(2, Math.floor(castDist / stepSpacing)));
    let contactedSteps = 0;
    for (let si = 0; si < stepCount; si++) {
      const t = 0.16 + (si / Math.max(1, stepCount - 1)) * 0.74;
      const wx = fromX + castDx * t;
      const wz = fromZ + castDz * t;
      if (sampleUrbanProt(wx, wz) >= 0.85) continue;

      const { contact, gy } = evalRayGroundContact(t, wx, wz);
      if (contact <= 0.08) continue; // Beam is too high above empty valley/pit -> zero ground effect!
      contactedSteps++;
      const stepBaseY = sampleBaseHeight(wx, wz);
      const stepVReach = Math.min(3.2, Math.max(2.2, trailWidthScale * 1.75));

      if (tier.trailMode === 'fire_trail') {
        worldDestruction.addSurfaceStamp({
          x: wx,
          y: stepBaseY,
          z: wz,
          radius: (0.95 + 0.55 * contact) * trailWidthScale,
          verticalReach: stepVReach,
          kind: 'scorch',
          intensity: 0.72 * contact,
        });
        if (surfaceAccumulation) {
          const rx = surfaceAccumulation.applyElementalReaction({
            kind: 'fire',
            x: wx,
            z: wz,
            radius: 1.85 * trailWidthScale * (0.5 + 0.5 * contact),
            power: scaledPower * 0.75 * contact,
          });
          if (rx.meltedSnow > 0.02) meltedSnow = true;
          if (rx.ignitedSludge > 0.02) sludgeIgnited = true;
          if (rx.driedMud > 0.02) driedMud = true;
        }
      } else if (tier.trailMode === 'ice_trail') {
        worldDestruction.addSurfaceStamp({
          x: wx,
          y: stepBaseY,
          z: wz,
          radius: (0.9 + 0.48 * contact) * trailWidthScale,
          verticalReach: stepVReach,
          kind: 'ice',
          intensity: 0.8 * contact,
        });
        if (surfaceAccumulation) {
          const rx = surfaceAccumulation.applyElementalReaction({
            kind: 'ice',
            x: wx,
            z: wz,
            radius: 1.75 * trailWidthScale * (0.5 + 0.5 * contact),
            power: scaledPower * 0.75 * contact,
          });
          if (rx.frozenWater > 0.02) frozenWater = true;
          surfaceAccumulation.addDeposit({
            kind: 'snow',
            x: wx,
            z: wz,
            radius: 1.15 * trailWidthScale,
            thickness: Math.max(0.09, 0.15 * contact * Math.min(1.5, trailWidthScale)),
            dirAngle: castDirAngle,
          });
        }
      } else if (tier.trailMode === 'water_trail' || tier.trailMode === 'water_wave') {
        const isWave = tier.trailMode === 'water_wave';
        worldDestruction.addSurfaceStamp({
          x: wx,
          y: stepBaseY,
          z: wz,
          radius: (isWave ? 2.8 : 1.5) * trailWidthScale * (0.6 + 0.4 * contact),
          verticalReach: stepVReach,
          kind: 'wet',
          intensity: 0.74 * contact,
        });
        if (surfaceAccumulation) {
          const wrx = surfaceAccumulation.applyElementalReaction({
            kind: 'water',
            x: wx,
            z: wz,
            radius: (isWave ? 2.6 : 1.5) * trailWidthScale,
            power: scaledPower * 0.7 * contact,
          });
          if (wrx.washedSludge > 0.02) sludgeCleared = true;
          if (wrx.mudFromSand > 0.02) mudFromSand = true;
          surfaceAccumulation.addDeposit({
            kind: 'water',
            x: wx,
            z: wz,
            radius: (isWave ? 2.6 : 1.3) * trailWidthScale,
            thickness: Math.max(0.09, (isWave ? 0.2 : 0.12) * contact),
            dirAngle: castDirAngle,
          });
        }
      } else if (tier.trailMode === 'beam_furrow') {
        worldDestruction.addSurfaceStamp({
          x: wx,
          y: stepBaseY,
          z: wz,
          radius: (1.0 + 0.6 * contact) * trailWidthScale,
          verticalReach: stepVReach,
          kind: 'scorch',
          intensity: 0.76 * contact,
        });
        physicalParticles.spawnBurst({
          x: wx,
          y: gy + 0.22,
          z: wz,
          kind: skillType === 'grass' ? PARTICLE_KIND.ENERGY : PARTICLE_KIND.EARTH,
          count: Math.max(2, Math.round(4 * contact)),
          speedMin: 2.8,
          speedMax: 6.4,
          upBias: 3.4,
          spread: 0.65,
          radiusMin: 0.09,
          radiusMax: 0.16,
          lifeMin: 0.9,
          lifeMax: 1.8,
          palette:
            skillType === 'grass'
              ? [0xd8ff88, 0x69db4c, 0x8b6f47]
              : [0xe8f4ff, 0xa8c8e8, 0x7b654a, 0xffaa44],
        });
      } else if (tier.trailMode === 'electric_trail') {
        worldDestruction.addSurfaceStamp({
          x: wx,
          y: stepBaseY,
          z: wz,
          radius: (0.85 + 0.35 * contact) * trailWidthScale,
          verticalReach: stepVReach,
          kind: 'scorch',
          intensity: 0.42 * contact,
        });
      } else if (tier.trailMode === 'gale_corridor') {
        // Hurricane kicks up downwind leaves/dust/snow right off the ground corridor where wind grazes terrain!
        physicalParticles.spawnBurst({
          x: wx,
          y: gy + 0.3,
          z: wz,
          kind: snowCover > 0.35 ? PARTICLE_KIND.ICE : PARTICLE_KIND.LEAF,
          count: Math.max(2, Math.round(4 * contact)),
          speedMin: 10.5,
          speedMax: 17.5,
          upBias: 0.85,
          dirX: ndx,
          dirY: 0.06,
          dirZ: ndz,
          spread: 0.24,
          radiusMin: 0.08,
          radiusMax: 0.14,
          lifeMin: 0.65,
          lifeMax: 1.15,
          palette: snowCover > 0.35 ? [0xe8faff, 0xb8eeff] : [0x67b854, 0x99d964, 0xd8f5ff],
        });
      } else if (tier.trailMode === 'rock_line') {
        physicalParticles.spawnBurst({
          x: wx,
          y: gy + 0.2,
          z: wz,
          kind: PARTICLE_KIND.EARTH,
          count: Math.max(2, Math.round(3 * contact)),
          speedMin: 2.5,
          speedMax: 5.5,
          upBias: 2.2,
          dirX: ndx,
          dirY: 0.2,
          dirZ: ndz,
          spread: 0.5,
          radiusMin: 0.08,
          radiusMax: 0.14,
          lifeMin: 1.4,
          lifeMax: 2.6,
          palette: [0x8b6f47, 0xa08868, 0x6f5a44],
        });
      } else if (tier.trailMode === 'vine_path') {
        physicalParticles.spawnBurst({
          x: wx,
          y: gy + 0.22,
          z: wz,
          kind: PARTICLE_KIND.LEAF,
          count: Math.max(2, Math.round(4 * contact)),
          speedMin: 2.2,
          speedMax: 5.4,
          upBias: 2.8,
          spread: 0.75,
          radiusMin: 0.09,
          radiusMax: 0.17,
          lifeMin: 1.4,
          lifeMax: 2.8,
          palette: [0x2b8a3e, 0x51cf66, 0x94d82d, 0xffe066],
        });
      } else if (tier.trailMode === 'sludge_trail') {
        worldDestruction.addSurfaceStamp({
          x: wx,
          y: stepBaseY,
          z: wz,
          radius: 1.15 * trailWidthScale * (0.6 + 0.4 * contact),
          verticalReach: stepVReach,
          kind: 'wet',
          intensity: 0.52 * contact,
        });
        if (surfaceAccumulation && terrainIntensity > 0.01 && si % 2 === 0) {
          surfaceAccumulation.addDeposit({
            kind: 'sludge',
            x: wx,
            z: wz,
            radius: 1.25 * trailWidthScale,
            thickness: Math.max(0.09, 0.14 * contact * Math.min(1.8, terrainIntensity)),
            dirAngle: castDirAngle,
          });
        }
      } else if (tier.trailMode === 'blade_line') {
        physicalParticles.spawnBurst({
          x: wx,
          y: gy + 0.25,
          z: wz,
          kind: PARTICLE_KIND.ROCK,
          count: Math.max(2, Math.round(4 * contact)),
          speedMin: 3.4,
          speedMax: 7.2,
          upBias: 2.6,
          dirX: ndx,
          dirY: 0.22,
          dirZ: ndz,
          spread: 0.55,
          radiusMin: 0.08,
          radiusMax: 0.14,
          lifeMin: 0.75,
          lifeMax: 1.5,
          palette: [0xffffff, 0xdbeafe, 0x94a3b8, 0x60a5fa],
        });
      } else if (tier.trailMode === 'shadow_trail') {
        worldDestruction.addSurfaceStamp({
          x: wx,
          y: stepBaseY,
          z: wz,
          radius: 0.95 * trailWidthScale * (0.55 + 0.45 * contact),
          verticalReach: stepVReach,
          kind: 'scorch',
          intensity: 0.45 * contact,
        });
      } else if (tier.trailMode === 'prism_trail') {
        physicalParticles.spawnBurst({
          x: wx,
          y: gy + 0.35,
          z: wz,
          kind: PARTICLE_KIND.ENERGY,
          count: Math.max(2, Math.round(3 * contact)),
          speedMin: 1.4,
          speedMax: 3.8,
          upBias: 2.6,
          spread: 0.9,
          radiusMin: 0.08,
          radiusMax: 0.15,
          lifeMin: 0.9,
          lifeMax: 1.8,
          palette: [0xffdeeb, 0xf783ac, 0xfff3bf, 0xffffff],
        });
      } else if (tier.trailMode === 'swarm_trail') {
        physicalParticles.spawnBurst({
          x: wx,
          y: gy + 0.35,
          z: wz,
          kind: PARTICLE_KIND.LEAF,
          count: Math.max(2, Math.round(4 * contact)),
          speedMin: 4.5,
          speedMax: 9.2,
          upBias: 1.8,
          dirX: ndx,
          dirY: 0.12,
          dirZ: ndz,
          spread: 0.72,
          radiusMin: 0.07,
          radiusMax: 0.13,
          lifeMin: 0.9,
          lifeMax: 1.7,
          palette: [0x82c91e, 0xd8f5a2, 0xfcc419],
        });
      } else if (tier.trailMode === 'shock_corridor') {
        physicalParticles.spawnBurst({
          x: wx,
          y: gy + 0.22,
          z: wz,
          kind: PARTICLE_KIND.EARTH,
          count: Math.max(2, Math.round(4 * contact)),
          speedMin: 4.0,
          speedMax: 9.5,
          upBias: 2.4,
          spread: 0.95,
          radiusMin: 0.08,
          radiusMax: 0.15,
          lifeMin: 0.8,
          lifeMax: 1.6,
          palette: [0xffffff, 0xe7e5e4, 0xa8a29e, 0x8b6f47],
        });
      }
    }
    if (contactedSteps > 0) {
      trailLengthM = Math.round((castDist * (contactedSteps / stepCount)) * 10) / 10;
    }
  }

  // 3B. Real Non-Bedrock 3D Surface Accumulation Layers (Snow, Sand Dunes, Water, Mud Bogs, Toxic Sludge!)
  let accumulatedKind: SurfaceAccumulationKind | null = null;
  const idLowAccum = (skillId ?? '').toLowerCase();
  const isSandMove =
    idLowAccum === 'sandstorm' ||
    idLowAccum === 'sand_tomb' ||
    idLowAccum === 'sandsear_storm' ||
    idLowAccum === 'scorching_sands' ||
    idLowAccum === 'sand_attack' ||
    idLowAccum === 'shore_up' ||
    idLowAccum === 'dig';
  const isMudMove =
    idLowAccum === 'mud_bomb' ||
    idLowAccum === 'mud_shot' ||
    idLowAccum === 'mud_slap' ||
    idLowAccum === 'mud_sport' ||
    idLowAccum === 'muddy_water' ||
    idLowAccum === 'rototiller';
  const isSurfaceWeatherStatus =
    idLowAccum === 'hail' ||
    idLowAccum === 'snowscape' ||
    idLowAccum === 'rain_dance' ||
    idLowAccum === 'sandstorm' ||
    idLowAccum === 'sand_attack' ||
    idLowAccum === 'shore_up' ||
    idLowAccum === 'mud_sport' ||
    idLowAccum === 'rototiller';

  if (surfaceAccumulation && !targetUnderMountainRoof && (!lowPowerSkill || isSurfaceWeatherStatus || isSandMove || isMudMove)) {
    const heavyScale = heavyImpact ? 1.24 : 1.0;
    const isCasterSurfaceAnchor =
      idLowAccum === 'sandstorm' ||
      idLowAccum === 'shore_up' ||
      idLowAccum === 'mud_sport' ||
      idLowAccum === 'rototiller' ||
      idLowAccum === 'hail' ||
      idLowAccum === 'snowscape' ||
      idLowAccum === 'rain_dance';
    const depX = isCasterSurfaceAnchor ? fromX : targetX;
    const depZ = isCasterSurfaceAnchor ? fromZ : targetZ;
    const effectiveSurfacePower = Math.max(55, scaledPower);

    if (isMudMove) {
      if (terrainIntensity > 0.01) {
        const isBroadMud = idLowAccum === 'muddy_water' || idLowAccum === 'mud_sport' || idLowAccum === 'rototiller';
        const mudScaleR = isBroadMud ? 1.15 : idLowAccum === 'mud_slap' ? 0.62 : 0.85;
        const mudScaleH = isBroadMud ? 1.1 : idLowAccum === 'mud_slap' ? 0.65 : 0.88;
        surfaceAccumulation.addDeposit({
          kind: 'mud',
          x: depX,
          z: depZ,
          radius: Math.max(1.8, (2.6 + Math.sqrt(effectiveSurfacePower) * 0.22) * effectiveScale * mudScaleR * (0.7 + terrainIntensity * 0.3)),
          thickness: Math.max(0.14, (0.2 + effectiveSurfacePower * 0.0036) * heavyScale * mudScaleH * terrainIntensity),
          dirAngle: castDirAngle,
        });
        accumulatedKind = 'mud';
      }
      if (skillType === 'water') {
        const washRx = surfaceAccumulation.applyElementalReaction({
          kind: 'water',
          x: depX,
          z: depZ,
          radius: Math.min(15.0, 3.8 * effectiveScale),
          power: effectiveSurfacePower,
        });
        if (washRx.washedSludge > 0.02) sludgeCleared = true;
        if (washRx.mudFromSand > 0.02) mudFromSand = true;
      }
    } else if (isSandMove) {
      if (terrainIntensity > 0.01) {
        const isDuneStorm = idLowAccum === 'sandstorm' || idLowAccum === 'sandsear_storm' || idLowAccum === 'sand_tomb';
        const sandScaleR = isDuneStorm ? 1.18 : idLowAccum === 'sand_attack' ? 0.68 : 0.86;
        const sandScaleH = isDuneStorm ? 1.05 : idLowAccum === 'dig' ? 0.82 : 0.62;
        surfaceAccumulation.addDeposit({
          kind: 'sand',
          x: depX,
          z: depZ,
          radius: Math.max(1.9, (2.7 + Math.sqrt(effectiveSurfacePower) * 0.22) * effectiveScale * sandScaleR * (0.7 + terrainIntensity * 0.3)),
          thickness: Math.max(0.16, (0.22 + effectiveSurfacePower * 0.0042) * heavyScale * sandScaleH * terrainIntensity),
          dirAngle: castDirAngle,
        });
        accumulatedKind = 'sand';
      }
    } else if (skillType === 'ice') {
      const rx = surfaceAccumulation.applyElementalReaction({
        kind: 'ice',
        x: depX,
        z: depZ,
        radius: Math.min(14.5, 3.4 * effectiveScale),
        power: effectiveSurfacePower,
      });
      if (rx.frozenWater > 0.02) frozenWater = true;
      const coldBoost = weather.tempC <= 4 ? 1.22 : 1.0;
      const isSnowstormMove = idLowAccum === 'blizzard' || idLowAccum === 'sheer_cold' || idLowAccum === 'hail' || idLowAccum === 'snowscape';
      const iceScaleR = isSnowstormMove ? 1.0 : 0.56;
      const iceScaleH = isSnowstormMove ? 1.0 : 0.46;
      if (terrainIntensity > 0.01) {
        surfaceAccumulation.addDeposit({
          kind: 'snow',
          x: depX,
          z: depZ,
          radius: Math.max(1.6, (2.4 + Math.sqrt(effectiveSurfacePower) * 0.19) * effectiveScale * iceScaleR * (0.7 + terrainIntensity * 0.3)),
          thickness: Math.max(0.11, (0.2 + effectiveSurfacePower * 0.0044) * heavyScale * coldBoost * iceScaleH * terrainIntensity),
          dirAngle: castDirAngle,
        });
        accumulatedKind = 'snow';
      }
    } else if (skillType === 'water') {
      const wetBoost = 1 + weather.wetness * 0.28;
      const isFloodMove = idLowAccum === 'surf' || idLowAccum === 'origin_pulse' || idLowAccum === 'rain_dance';
      const waterScaleR = isFloodMove ? 1.0 : 0.62;
      const waterScaleH = isFloodMove ? 1.0 : 0.55;
      const washRx = surfaceAccumulation.applyElementalReaction({
        kind: 'water',
        x: depX,
        z: depZ,
        radius: Math.min(15.0, 3.8 * effectiveScale),
        power: effectiveSurfacePower,
      });
      if (washRx.washedSludge > 0.02) sludgeCleared = true;
      if (washRx.mudFromSand > 0.02) mudFromSand = true;
      if (terrainIntensity > 0.01) {
        surfaceAccumulation.addDeposit({
          kind: 'water',
          x: depX,
          z: depZ,
          radius: Math.max(1.8, (2.7 + Math.sqrt(effectiveSurfacePower) * 0.21) * effectiveScale * waterScaleR * (0.7 + terrainIntensity * 0.3)),
          thickness: Math.max(0.1, (0.16 + effectiveSurfacePower * 0.0036) * heavyScale * wetBoost * waterScaleH * terrainIntensity),
          dirAngle: castDirAngle,
        });
        accumulatedKind = 'water';
      }
    } else if (skillType === 'poison') {
      const acidRx = surfaceAccumulation.applyElementalReaction({
        kind: 'poison',
        x: targetX,
        z: targetZ,
        radius: Math.min(14.0, 3.4 * effectiveScale),
        power: scaledPower,
      });
      if (acidRx.meltedSnow > 0.02) meltedSnow = true;
      const isMireWave = idLowAccum === 'sludge_wave' || idLowAccum === 'gunk_shot' || idLowAccum === 'belch';
      const sludgeScaleR = isMireWave ? 1.08 : 0.72;
      const sludgeScaleH = isMireWave ? 1.05 : 0.65;
      if (terrainIntensity > 0.01) {
        surfaceAccumulation.addDeposit({
          kind: 'sludge',
          x: targetX,
          z: targetZ,
          radius: Math.max(1.8, (2.5 + Math.sqrt(scaledPower) * 0.2) * effectiveScale * sludgeScaleR * (0.7 + terrainIntensity * 0.3)),
          thickness: Math.max(0.11, (0.18 + scaledPower * 0.0035) * heavyScale * sludgeScaleH * terrainIntensity),
          dirAngle: castDirAngle,
        });
        accumulatedKind = 'sludge';
      }
    } else if (skillType === 'fairy') {
      // Fairy moonlight purifies toxic sludge pools into shimmering rose-gold starlight!
      const pureRx = surfaceAccumulation.applyElementalReaction({
        kind: 'fairy',
        x: targetX,
        z: targetZ,
        radius: Math.min(16.0, 4.2 * effectiveScale),
        power: scaledPower,
      });
      if (pureRx.purifiedSludge > 0.02) sludgeCleared = true;
    } else if (skillType === 'fire') {
      const rx = surfaceAccumulation.applyElementalReaction({
        kind: 'fire',
        x: targetX,
        z: targetZ,
        radius: Math.min(15.0, 3.6 * effectiveScale),
        power: scaledPower,
      });
      if (rx.meltedSnow > 0.02) meltedSnow = true;
      if (rx.ignitedSludge > 0.02) sludgeIgnited = true;
      if (rx.driedMud > 0.02) driedMud = true;
    }
  }

  // 4. Skill-Authentic Walkable 3D Terrain Landform Deformation + Directional Hillside Cliff Carving!
  let craterCarved = false;
  let deformationKind: CraterKind | null = null;
  let deformationDepth = 0;
  let protectedBlocked = false;
  let hillsideCarved = false;
  let tunnelCarved = false;
  let tunnelThroughHill = false;
  let tunnelLengthM = 0;
  let riftCarved = false;
  let riftLengthM = 0;
  let riftPlateStepM = 0;
  let riftFilled = false;

  const soilMat = urbanProt >= 0.85 ? 'protected_urban' : resolveSoilMaterialForBiome(biome, snowCover);
  const soilEval = evaluateObjectDestruction3D({
    rawPower: scaledPower,
    skillType,
    material: soilMat,
    weather,
  });

  const landformProfile = resolveSkillLandformProfile3D({
    skillId,
    skillType,
    rawPower: scaledPower,
    areaMult: effectiveScale,
    heavyImpact,
    soilEffectiveDamage:
      soilMat === 'protected_urban'
        ? evaluateObjectDestruction3D({
            rawPower: scaledPower,
            skillType,
            material: resolveSoilMaterialForBiome(biome, snowCover),
            weather,
          }).effectiveDamage
        : soilEval.effectiveDamage,
    weather,
  });

  // Detect directional strike into a rising hillside/cliff flank along (ndx, ndz)!
  const canSlopeCarve =
    rawPower > 0 &&
    urbanProt < 0.85 &&
    castDist >= 1.2 &&
    tier.directionalSlopeCarve;
  let slopeRise = 0;
  if (canSlopeCarve) {
    const hBehind = sampleHeight(targetX - ndx * 2.4, targetZ - ndz * 2.4);
    const hCenter = sampleHeight(targetX, targetZ);
    const hAhead = sampleHeight(targetX + ndx * 3.4, targetZ + ndz * 3.4);
    const hAheadFar = sampleHeight(targetX + ndx * 6.0, targetZ + ndz * 6.0);
    slopeRise = Math.max(hAhead - hBehind, hAheadFar - hCenter);
  }

  const isFullLineBeamCarve =
    tier.trailMode === 'beam_furrow' &&
    castDist >= 2.6 &&
    (skillId === 'flash_cannon' ||
      skillId === 'solar_beam' ||
      skillId === 'hyper_beam' ||
      skillId === 'steel_beam' ||
      skillId === 'dragon_pulse');

  const useDirectionalSlopeCut = canSlopeCarve && slopeRise >= 1.8 && !isFullLineBeamCarve && !targetUnderMountainRoof;

  if (terrainIntensity <= 0.01) {
    // User explicitly disabled terrain deformation (`terrainIntensity = 0`) — skip all landform carving/filling!
  } else if ((landformProfile || useDirectionalSlopeCut || isFullLineBeamCarve) && urbanProt >= 0.85) {
    protectedBlocked = true;
    worldDestruction.addSurfaceStamp({
      x: targetX,
      y: baseTargetY,
      z: targetZ,
      radius: 2.6,
      verticalReach: stampVReach,
      kind: 'scorch',
      intensity: 0.42,
    });
  } else {
    let appliedBounds: TerrainDeformationRegion | null = null;

    if (isFullLineBeamCarve) {
      // FIRST: if the high-energy beam hits a real rising hill/mountain, bore a TRUE walkable 3D tunnel right through it
      // (keeping the grassy mountain roof & trees intact overhead!)
      const tunRes = terrainTunnels?.tryCarveMountainTunnel({
        fromX,
        fromY,
        fromZ,
        targetX,
        targetY,
        targetZ,
        radius: 2.0 * Math.min(2.0, effectiveScale),
        power: scaledPower,
        skillType,
        biome,
        skillId,
        maxRangeM: Math.max(10.0, castDist),
        getUrbanProtection: sampleUrbanProt,
      });
      if (tunRes?.carved && tunRes.tunnel) {
        tunnelCarved = true;
        tunnelThroughHill = tunRes.tunnel.throughHill;
        tunnelLengthM = Math.round(tunRes.tunnel.length * 10) / 10;
        invalidateSplatTerrain?.();
        // Paint subtle scorched approach ground stamps outside entry (and exit if through-hill)
        worldDestruction.addSurfaceStamp({
          x: tunRes.tunnel.entryX - ndx * 1.1,
          y: tunRes.tunnel.entryY,
          z: tunRes.tunnel.entryZ - ndz * 1.1,
          radius: tunRes.tunnel.radiusX * 1.15,
          verticalReach: 2.8,
          kind: 'scorch',
          intensity: 0.72,
        });
        if (tunRes.tunnel.throughHill) {
          worldDestruction.addSurfaceStamp({
            x: tunRes.tunnel.exitX + ndx * 1.1,
            y: tunRes.tunnel.exitY,
            z: tunRes.tunnel.exitZ + ndz * 1.1,
            radius: tunRes.tunnel.radiusX * 1.15,
            verticalReach: 2.8,
            kind: 'scorch',
            intensity: 0.72,
          });
        }
      } else {
        // Open-air ground: probe 3D ray altitude vs terrain height along the beam!
        // ONLY contiguous segments where the 3D beam actually touches or skims close to the earth carve `beam_trench` —
        // flying high over a deep valley or crater leaves the empty valley floor completely untouched!
        const startDist = Math.min(1.5, castDist * 0.15);
        const endDist = castDist + 0.8;
        const probeCount = Math.min(24, Math.max(6, Math.ceil((endDist - startDist) / 1.15)));
        const baseBeamDepth = Math.max(
          0.55,
          Math.min(1.85, (0.58 + scaledPower * 0.0068) * Math.min(1.75, 0.72 + effectiveScale * 0.28)),
        );

        let segStartDist = -1;
        let segEndDist = -1;
        let segContactSum = 0;
        let segSamples = 0;

        const flushBeamSegment = () => {
          if (segStartDist < 0 || segSamples <= 0) return;
          const segLen = Math.max(2.2, segEndDist - segStartDist);
          const midDist = (segStartDist + segEndDist) * 0.5;
          const midX = fromX + ndx * midDist;
          const midZ = fromZ + ndz * midDist;
          const midProt = Math.max(urbanProt, sampleUrbanProt(midX, midZ));
          const avgContact = segContactSum / segSamples;
          if (midProt < 0.85 && avgContact > 0.12) {
            const beamRes = worldDestruction.addCrater({
              x: midX,
              y: sampleBaseHeight(midX, midZ),
              z: midZ,
              radius: Math.min(17.5, Math.max(1.35, segLen * 0.5)),
              verticalReach: 3.0,
              depth: Math.max(0.22, baseBeamDepth * (0.45 + 0.55 * avgContact) * terrainIntensity),
              kind: 'beam_trench',
              biome,
              urbanProtection: midProt,
              dirAngle: castDirAngle,
              seed: Math.random() * 97,
            });
            if (beamRes.applied && beamRes.bounds && beamRes.crater) {
              craterCarved = true;
              deformationKind = 'beam_trench';
              deformationDepth = Math.max(deformationDepth, beamRes.crater.depth);
              if (!appliedBounds) {
                appliedBounds = { ...beamRes.bounds };
              } else {
                appliedBounds.minX = Math.min(appliedBounds.minX, beamRes.bounds.minX);
                appliedBounds.maxX = Math.max(appliedBounds.maxX, beamRes.bounds.maxX);
                appliedBounds.minZ = Math.min(appliedBounds.minZ, beamRes.bounds.minZ);
                appliedBounds.maxZ = Math.max(appliedBounds.maxZ, beamRes.bounds.maxZ);
              }
            }
          }
          segStartDist = -1;
          segEndDist = -1;
          segContactSum = 0;
          segSamples = 0;
        };

        for (let pi = 0; pi <= probeCount; pi++) {
          const dAlong = startDist + ((endDist - startDist) * pi) / probeCount;
          const t = Math.min(1.0, dAlong / Math.max(0.1, castDist));
          const wx = fromX + ndx * dAlong;
          const wz = fromZ + ndz * dAlong;
          const { contact } = evalRayGroundContact(t, wx, wz);
          if (contact > 0.12 && sampleUrbanProt(wx, wz) < 0.85) {
            if (segStartDist < 0) segStartDist = dAlong;
            segEndDist = dAlong;
            segContactSum += contact;
            segSamples++;
          } else {
            flushBeamSegment();
          }
        }
        flushBeamSegment();
      }
    } else if (useDirectionalSlopeCut) {
      const cutRadius = Math.max(2.4, (2.6 + Math.sqrt(scaledPower) * 0.14) * effectiveScale);
      const cutDepth = Math.max(0.55, (0.72 + Math.min(1.8, slopeRise * 0.35) + scaledPower * 0.006) * terrainIntensity);
      const slopeRes = worldDestruction.addCrater({
        x: targetX,
        y: baseTargetY,
        z: targetZ,
        radius: cutRadius,
        verticalReach: resolveSkillVerticalReach3D(skillId, skillType, cutRadius),
        depth: cutDepth,
        kind: 'slope_cut',
        biome,
        urbanProtection: urbanProt,
        dirAngle: castDirAngle,
        seed: Math.random() * 97,
      });
      if (slopeRes.applied && slopeRes.bounds && slopeRes.crater) {
        craterCarved = true;
        hillsideCarved = true;
        deformationKind = 'slope_cut';
        deformationDepth = slopeRes.crater.depth;
        appliedBounds = slopeRes.bounds;
      }
      // If punching/blasting near an existing 3D volumetric carved cliff chunk, chip real 3D rock out of it too!
      terrainTunnels?.tryCarveVoxelPocket({
        x: targetX,
        y: impactY,
        z: targetZ,
        radius: Math.max(1.6, Math.min(3.4, cutRadius * 0.65)),
      });

      // Burst directional landslide rock chunks tumbling back down the slope toward the player!
      const gy = sampleHeight(targetX, targetZ);
      physicalParticles.spawnBurst({
        x: targetX,
        y: gy + 1.1,
        z: targetZ,
        kind: PARTICLE_KIND.ROCK,
        count: 26,
        speedMin: 3.5,
        speedMax: 9.2,
        upBias: 3.4,
        dirX: -ndx,
        dirY: 0.35,
        dirZ: -ndz,
        spread: 0.68,
        radiusMin: 0.12,
        radiusMax: 0.24,
        lifeMin: 2.2,
        lifeMax: 4.4,
        palette: [0x786e60, 0x5c5347, 0x9b8f7e, 0x453e38],
        canDamageEnemy: true,
        damageVal: Math.max(5, Math.round(scaledPower * 0.16)),
        ownerFollowerId,
      });
    } else if (landformProfile && !targetUnderMountainRoof) {
      // Earthquake / Fissure / Heavy Ground: tear a REAL 3D volumetric zigzag chasm + asymmetric plate shear (uplifted hanging wall + dropped footwall + tilted crust slabs!)
      // instead of a soft 2.5D rubber depression!
      const riftRes =
        landformProfile.kind === 'tectonic_quake' && terrainTunnels
          ? terrainTunnels.tryCarveTectonicRift({
              x: targetX,
              y: baseTargetY,
              z: targetZ,
              dirX: ndx,
              dirZ: ndz,
              radius: landformProfile.radius,
              power: scaledPower,
              biome,
              skillId,
              intensity: terrainIntensity,
              getUrbanProtection: sampleUrbanProt,
            })
          : null;

      if (riftRes?.carved) {
        craterCarved = true;
        riftCarved = true;
        riftLengthM = riftRes.lengthM;
        riftPlateStepM = riftRes.plateStepM;
        deformationKind = 'tectonic_quake';
        deformationDepth = riftRes.depthM;
        invalidateSplatTerrain?.();
        if (particleIntensity > 0.01) {
          const gy = sampleHeight(targetX, targetZ);
          physicalParticles.spawnCraterEjecta({
            x: targetX,
            y: gy + 0.18,
            z: targetZ,
            radius: Math.min(8.0, landformProfile.radius * 0.85),
            depth: riftRes.depthM * Math.max(0.4, Math.min(1.8, particleIntensity)),
            biome,
            snowCover,
            canDamageEnemy: true,
            damageVal: Math.max(4, Math.round(scaledPower * 0.16)),
            ownerFollowerId,
          });
        }
      } else {
        const scaledCraterDepth = landformProfile.depth * terrainIntensity;
        const res = worldDestruction.addCrater({
          x: targetX,
          y: baseTargetY,
          z: targetZ,
          radius: landformProfile.radius,
          verticalReach: resolveSkillVerticalReach3D(skillId, skillType, landformProfile.radius),
          depth: scaledCraterDepth,
          kind: landformProfile.kind,
          biome,
          urbanProtection: urbanProt,
          dirAngle: landformDirAngle,
          seed: Math.random() * 97,
        });
        if (res.applied && res.bounds && res.crater) {
          craterCarved = true;
          deformationKind = res.crater.kind;
          deformationDepth = res.crater.depth;
          appliedBounds = res.bounds;
          if (
            landformProfile.kind === 'shock_crack' ||
            landformProfile.kind === 'meteor_gouge' ||
            landformProfile.kind === 'tectonic_quake'
          ) {
            terrainTunnels?.tryCarveVoxelPocket({
              x: targetX,
              y: impactY,
              z: targetZ,
              radius: Math.max(1.5, Math.min(3.6, landformProfile.radius * 0.55 * Math.min(1.5, terrainIntensity))),
            });
          }
          if (landformProfile.spawnEjecta && particleIntensity > 0.01) {
            const gy = sampleHeight(targetX, targetZ);
            physicalParticles.spawnCraterEjecta({
              x: targetX,
              y: gy + 0.15,
              z: targetZ,
              radius: res.crater.radius,
              depth: Math.abs(res.crater.depth) * Math.max(0.4, Math.min(1.8, particleIntensity)),
              biome,
              snowCover,
              canDamageEnemy: true,
              damageVal: Math.max(4, Math.round(scaledPower * 0.16)),
              ownerFollowerId,
            });
          }
        }
      }
    }

    if (appliedBounds) {
      if (ctx.clearHeightCache) ctx.clearHeightCache();
      else clearTerrainHeightCache3D();
      refreshTerrainVerticesLocal(appliedBounds);
      invalidateSplatTerrain?.();
    }

    // Additive rock/earth mound moves (Rock Slide / Stone Edge / Rock Wrecker) also physically pack & fill open 3D chasms or tunnels!
    if (
      landformProfile &&
      !targetUnderMountainRoof &&
      (landformProfile.depth < 0 ||
        landformProfile.kind === 'rock_mound' ||
        skillId === 'rock_slide' ||
        skillId === 'stone_edge' ||
        skillId === 'rock_wrecker')
    ) {
      const fillHeight = Math.max(1.05, Math.abs(landformProfile.depth || 0.9) * 1.65 * terrainIntensity);
      const fillRadius = Math.max(2.8, landformProfile.radius * 1.08);
      if (
        terrainTunnels?.tryFillVoxelMound({
          x: targetX,
          z: targetZ,
          radius: fillRadius,
          height: fillHeight,
        })
      ) {
        riftFilled = true;
        craterCarved = true;
        invalidateSplatTerrain?.();
      }
    }
  }

  // 5. Dynamic Material-Resistance Destruction of Nearby Trees, Voxel Boulders & Bushes
  //    (Evaluates BOTH impact zone AND swept directional beam/wave/gale corridor!)
  const hitR = (heavyImpact ? 4.4 : 3.2) * effectiveScale;
  const hitRSq = hitR * hitR;
  const checkLineCorridor = tier.trailMode !== 'none' && castDist >= 2.2;
  const corridorHalfW = (tier.trailMode === 'gale_corridor' || tier.trailMode === 'water_wave' ? 3.2 : 1.75) * trailWidthScale;
  const corridorHalfWSq = corridorHalfW * corridorHalfW;
  const corridorReach = tier.trailMode === 'gale_corridor' ? castDist + 5.0 : castDist;

  let propsDamaged = 0;
  let propsDestroyed = 0;
  let treesIgnited = 0;
  let treesExtinguished = 0;
  let bouldersShattered = 0;
  let treeMeshChanged = false;
  let sampleResistNote = '';

  const nImpX = ndx * 4.4;
  const nImpZ = ndz * 4.4;
  const propVertReach = resolveSkillVerticalReach3D(skillId, skillType, hitR);

  for (const prop of destructibleProps.values()) {
    if (rawPower <= 0 || propDamageMult <= 0.01) break;
    if (!prop.rootObj.visible || prop.rootObj.userData?.destroyed) continue;
    const dx = prop.x - targetX;
    const dz = prop.z - targetZ;
    const dSq = dx * dx + dz * dz;

    let falloff = 0;
    if (dSq <= hitRSq) {
      // True 3D vertical interval distance check: punching at the base of a cliff (y≈1m)
      // NEVER destroys trees, bushes, or boulders perched high up on the clifftop (y≈8m)!
      const propBottomY = prop.y;
      const propTopY = prop.y + Math.max(1.2, prop.height);
      const vGap =
        impactY < propBottomY
          ? propBottomY - impactY
          : impactY > propTopY
            ? impactY - propTopY
            : 0;
      if (vGap < propVertReach) {
        const horizFalloff = 1 - (Math.sqrt(dSq) / Math.max(0.5, hitR)) * 0.45;
        const flatBand = propVertReach * 0.42;
        const vertFalloff =
          vGap <= flatBand
            ? 1.0
            : 1.0 - (vGap - flatBand) / Math.max(0.25, propVertReach - flatBand);
        falloff = horizFalloff * vertFalloff;
      }
    } else if (checkLineCorridor) {
      const px = prop.x - fromX;
      const pz = prop.z - fromZ;
      const proj = px * ndx + pz * ndz;
      if (proj >= 0.35 && proj <= corridorReach + 0.9) {
        const perpX = px - ndx * proj;
        const perpZ = pz - ndz * proj;
        const pSq = perpX * perpX + perpZ * perpZ;
        if (pSq <= corridorHalfWSq) {
          // Verify real 3D vertical intersection so a beam flying high over a deep valley doesn't hit bushes far below!
          const rayT = Math.max(0, Math.min(1, proj / Math.max(0.25, castDist)));
          const rayY = fromY + (targetY - fromY) * rayT;
          const propTop = prop.y + Math.max(1.2, prop.height) + corridorHalfW * 0.55;
          if (rayY >= prop.y - 0.8 && rayY <= propTop) {
            falloff = 0.88 * (1 - (Math.sqrt(pSq) / Math.max(0.4, corridorHalfW)) * 0.42);
          }
        }
      }
    }
    if (falloff <= 0) continue;

    const dmgRes = worldDestruction.damageProp({
      id: prop.id,
      kind: prop.kind,
      material: prop.material,
      x: prop.x,
      z: prop.z,
      scale: prop.scale,
      rawPower: scaledPower * falloff * (heavyImpact ? 1.42 : 1.0) * propDamageMult,
      skillType,
      weather,
    });

    if (dmgRes.evalResult.effectiveDamage > 0.5 || dmgRes.justIgnited || dmgRes.justExtinguished) {
      propsDamaged++;
      if (prop.billboardObj) {
        prop.billboardObj.userData.shakeTimer = 0.45;
      }
      syncDestructiblePropVisual(prop.id);

      const matName =
        prop.material === 'tree_wood'
          ? '树木'
          : prop.material === 'rock_basalt'
            ? '玄武岩'
            : prop.material === 'rock_glacier'
              ? '冰川硬岩'
              : prop.kind === 'rock'
                ? '巨石'
                : '灌木';
      sampleResistNote = `${matName}（属性×${dmgRes.evalResult.typeMult.toFixed(1)} 天气×${dmgRes.evalResult.weatherMult.toFixed(1)}${dmgRes.evalResult.shatterBonus ? ' 脆化×1.55!' : ''}${dmgRes.justDefoliated ? ' 枝叶吹落!' : ''} → 扣${Math.round(dmgRes.evalResult.effectiveDamage)}）`;

      if (prop.kind === 'tree') {
        treeMeshChanged = true;
      }

      if (dmgRes.justDefoliated) {
        // First strong blow strips the tree's lush foliage into swirling leaves while leaving the bare trunk standing!
        const leafPal =
          skillType === 'fire'
            ? [0xff6b24, 0xffaa33, 0x3b2c26, 0x6b4b32]
            : prop.paletteKind === 'sakura'
              ? [0xffb7d5, 0xf28db8, 0xffe4ef]
              : prop.paletteKind === 'autumn'
                ? [0xe67700, 0xf59f00, 0xc94a18]
                : prop.paletteKind === 'pine'
                  ? [0x2b5c42, 0x3f7a58, 0x56966a]
                  : [0x4c9e44, 0x6dc254, 0x8cd866, 0x3a7a36];
        physicalParticles.spawnBurst({
          x: prop.x,
          y: prop.y + prop.height * 0.68,
          z: prop.z,
          kind: PARTICLE_KIND.LEAF,
          count: 24,
          speedMin: 2.2,
          speedMax: 7.4,
          dirX: ndx * 0.7,
          dirY: 0.25,
          dirZ: ndz * 0.7,
          upBias: 2.6,
          spread: 1.45,
          radiusMin: 0.1,
          radiusMax: 0.2,
          lifeMin: 1.4,
          lifeMax: 2.9,
          palette: leafPal,
        });
      }

      if (dmgRes.justIgnited) {
        treesIgnited++;
        if (prop.kind === 'tree') treeMeshChanged = true;
        physicalParticles.spawnBurst({
          x: prop.x,
          y: prop.y + prop.height * 0.45,
          z: prop.z,
          kind: PARTICLE_KIND.FIRE,
          count: 16,
          speedMin: 1.5,
          speedMax: 4.0,
          upBias: 3.4,
          lifeMin: 0.9,
          lifeMax: 1.8,
          palette: [0xff4d1a, 0xff8a1f, 0xffd046],
        });
      } else if (dmgRes.justExtinguished) {
        treesExtinguished++;
        if (prop.kind === 'tree') treeMeshChanged = true;
        physicalParticles.spawnBurst({
          x: prop.x,
          y: prop.y + prop.height * 0.4,
          z: prop.z,
          kind: PARTICLE_KIND.STEAM,
          count: 18,
          speedMin: 1.2,
          speedMax: 3.2,
          upBias: 3.6,
          lifeMin: 1.0,
          lifeMax: 2.0,
          palette: [0xf1f5f9, 0xdce8f4, 0xffffff],
        });
      }

      if (dmgRes.justDestroyed) {
        propsDestroyed++;
        if (prop.kind === 'tree') {
          treeMeshChanged = true;
          physicalParticles.spawnTreeCanopyShatter({
            x: prop.x,
            y: prop.y,
            z: prop.z,
            width: prop.width,
            height: prop.height,
            paletteKind: prop.paletteKind ?? 'emerald',
            burning: skillType === 'fire' || dmgRes.justIgnited,
            impulseX: nImpX,
            impulseZ: nImpZ,
          });
          if (skillType === 'fire') {
            worldDestruction.addSurfaceStamp({
              x: prop.x,
              y: sampleBaseHeight(prop.x, prop.z),
              z: prop.z,
              radius: 2.8,
              verticalReach: 2.8,
              kind: 'scorch',
              intensity: 0.82,
            });
          }
        } else if (prop.kind === 'rock') {
          bouldersShattered++;
          physicalParticles.spawnBoulderShatter({
            x: prop.x,
            y: prop.y,
            z: prop.z,
            scale: prop.scale,
            biome: prop.biome,
            shatteredByIce: dmgRes.justShattered || skillType === 'ice',
            impulseX: nImpX,
            impulseZ: nImpZ,
          });
        } else {
          // Bush / shrub burst into flying leaves or embers!
          physicalParticles.spawnBurst({
            x: prop.x,
            y: prop.y + 0.5,
            z: prop.z,
            kind: skillType === 'fire' ? PARTICLE_KIND.FIRE : PARTICLE_KIND.LEAF,
            count: 22,
            speedMin: 2.0,
            speedMax: 5.5,
            upBias: 3.2,
            lifeMin: 2.5,
            lifeMax: 4.8,
            palette: skillType === 'fire' ? [0xff5a1a, 0xffa834, 0x2a2220] : [0x3d9948, 0x6ec94e, 0x9ce65c],
          });
        }
      } else if (dmgRes.evalResult.effectiveDamage >= 6) {
        // Chip off real tactile wood/leaf/stone splinters on partial hits!
        physicalParticles.spawnBurst({
          x: prop.x,
          y: prop.y + prop.height * 0.42,
          z: prop.z,
          kind: prop.kind === 'rock' ? PARTICLE_KIND.ROCK : PARTICLE_KIND.LEAF,
          count: 8,
          speedMin: 1.8,
          speedMax: 4.8,
          upBias: 2.6,
          lifeMin: 2.4,
          lifeMax: 4.6,
          palette: prop.kind === 'rock' ? [0x88847c, 0xa8a296, 0x68645e] : [0x49a64c, 0x82cf55, 0x5c3928],
        });
      }
    }
  }

  // Grass, Fairy & Status-Heal ecological synergy: revive damaged/felled forest trees & extinguish burning flora!
  const isHealStatus =
    rawPower <= 0 &&
    (skillId === 'heal_bell' ||
      skillId === 'synthesis' ||
      skillId === 'floral_healing' ||
      skillId === 'jungle_healing' ||
      skillId === 'rain_dance');
  if ((skillType === 'grass' || skillType === 'fairy' || isHealStatus) && !targetUnderMountainRoof) {
    const nurRes = worldDestruction.nurtureFloraNear({
      x: targetX,
      z: targetZ,
      radius: Math.max(4.5, 4.2 * effectiveScale),
      boost: skillType === 'grass' || isHealStatus ? Math.min(0.85, 0.42 + scaledPower * 0.003) : 0.35,
      extinguishOnly: skillType === 'fairy' && !isHealStatus,
    });
    floraRevived = nurRes.revivedIds.length;
    treesExtinguished += nurRes.extinguishedIds.length;
    for (const rid of nurRes.revivedIds) {
      syncDestructiblePropVisual(rid);
      treeMeshChanged = true;
    }
    for (const eid of nurRes.extinguishedIds) {
      syncDestructiblePropVisual(eid);
      treeMeshChanged = true;
    }
  }

  if (treeMeshChanged) {
    invalidateSplatWorld?.();
  }

  return {
    craterCarved,
    deformationKind,
    deformationDepth,
    accumulatedKind,
    meltedSnow,
    frozenWater,
    sludgeIgnited,
    sludgeCleared,
    mudFromSand,
    driedMud,
    floraRevived,
    protectedBlocked,
    hillsideCarved,
    tunnelCarved,
    tunnelThroughHill,
    tunnelLengthM,
    riftCarved,
    riftLengthM,
    riftPlateStepM,
    riftFilled,
    trailLengthM,
    effectiveScale,
    spawnedParticles: opRes.spawned,
    propsDamaged,
    propsDestroyed,
    treesIgnited,
    treesExtinguished,
    bouldersShattered,
    grabbedDebris: opRes.grabbedDebris,
    sampleResistNote,
  };
}
