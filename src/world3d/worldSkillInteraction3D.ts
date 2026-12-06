import {
  clearTerrainHeightCache3D,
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
import type { VoxelHillCarveManager3D } from './voxelHillCarve3D';

export type SkillTrailMode3D =
  | 'none'
  | 'fire_trail'
  | 'ice_trail'
  | 'water_trail'
  | 'water_wave'
  | 'beam_furrow'
  | 'gale_corridor'
  | 'rock_line'
  | 'electric_trail';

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
  /** Optional shared 3D MagicaVoxel hillside overhang & cliff-breach carver */
  voxelHillCarve?: VoxelHillCarveManager3D;
  destructibleProps: Map<string, DestructibleWorldPropRef>;
  syncDestructiblePropVisual: (id: string) => void;
  refreshTerrainVerticesLocal: (bounds?: TerrainDeformationRegion) => void;
  invalidateSplatWorld?: () => void;
  invalidateSplatTerrain?: () => void;
  isInsideAnyTownPlaza: (x: number, z: number, pad?: number) => boolean;
  /** Optional override for standalone scenes (e.g. Demo World Combat Lab); defaults to main game getTerrainHeight3D */
  getTerrainHeight?: (x: number, z: number) => number;
  /** Optional override for protected-zone weight (0..1); defaults to main game road/plaza/urban weight */
  getUrbanProtection?: (x: number, z: number) => number;
  /** Optional override to skip global height cache clear in standalone scenes */
  clearHeightCache?: () => void;
  weather: DestructionWeatherContext;
  biome: BiomeId;
  snowCover: number;
}

export interface WorldSkillImpactResult {
  craterCarved: boolean;
  deformationKind: CraterKind | null;
  deformationDepth: number;
  accumulatedKind: SurfaceAccumulationKind | null;
  meltedSnow: boolean;
  frozenWater: boolean;
  protectedBlocked: boolean;
  /** True when a directional skill struck a rising hillside and carved a 3D slope notch / voxel cliff overhang */
  hillsideCarved: boolean;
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
    return { rangeMult: 1.66, trailMode: 'none', directionalSlopeCarve: true };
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
    return { rangeMult: id === 'rock_slide' ? 1.24 : 1.08, trailMode: 'rock_line', directionalSlopeCarve: true };
  }
  if (id === 'close_combat' || id === 'brick_break' || id === 'dynamic_punch' || id === 'mach_punch' || id === 'cross_chop') {
    return { rangeMult: 0.95, trailMode: 'none', directionalSlopeCarve: true };
  }
  if (id === 'thunderbolt' || id === 'volt_tackle' || id === 'zap_cannon') {
    return { rangeMult: 1.0, trailMode: 'electric_trail', directionalSlopeCarve: false };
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
    case 'steel':
      return { rangeMult: 1.1, trailMode: 'beam_furrow', directionalSlopeCarve: true };
    default:
      return { rangeMult: 1.0, trailMode: 'none', directionalSlopeCarve: false };
  }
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
  // Twister is a swirling wind vortex — NEVER digs a dragon meteor pit!
  if (moveId === 'twister' || moveId === 'whirlwind' || moveId === 'sparkly_swirl') {
    return null;
  }

  const heavyScale = heavyImpact ? 1.24 : 1.0;
  // Lifted upper ceiling (0.55 .. 3.2) so cataclysmic AoE moves, high-level/giant Pokémon, charge-up & Lab slider scale cleanly!
  const area = Math.min(3.2, Math.max(0.55, areaMult));
  const depthScale = Math.min(2.15, Math.max(0.65, 0.72 + area * 0.28));

  switch (skillType) {
    case 'ground': {
      // Earthquake: wide multi-plate tectonic heave/subsidence + jagged fault fissure
      if (soilEffectiveDamage < 14) return null;
      return {
        kind: 'tectonic_quake',
        radius: Math.max(2.6, Math.min(16.5, (3.1 + Math.sqrt(soilEffectiveDamage) * 0.19) * area)),
        depth: Math.max(0.5, Math.min(3.6, (0.42 + soilEffectiveDamage * 0.0095) * heavyScale * depthScale)),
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
    case 'dragon':
    case 'steel': {
      // Draco Meteor / Flash Cannon / Heavy Steel Slam: directional oblique skid gouge + forward plow ridge!
      if (soilEffectiveDamage < 18) return null;
      return {
        kind: 'meteor_gouge',
        radius: Math.max(2.0, Math.min(14.5, (2.2 + Math.sqrt(soilEffectiveDamage) * 0.16) * area)),
        depth: Math.max(0.42, Math.min(3.1, (0.38 + soilEffectiveDamage * 0.0085) * heavyScale * depthScale)),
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
      // Fire, Electric, Flying, Grass, Poison, Bug, Fairy, Ghost, Dark, Normal:
      // Scorch / ignite / electrocute / scour foliage & particles rather than digging fake round craters!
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
  },
): WorldSkillImpactResult {
  const {
    worldDestruction,
    physicalParticles,
    surfaceAccumulation,
    voxelHillCarve,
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
  } = params;

  const sampleHeight = (wx: number, wz: number) =>
    ctx.getTerrainHeight ? ctx.getTerrainHeight(wx, wz) : getTerrainHeight3D(wx, wz);

  const sampleUrbanProt = (wx: number, wz: number) =>
    ctx.getUrbanProtection
      ? Math.max(0, Math.min(1, ctx.getUrbanProtection(wx, wz)))
      : (() => {
          const inPlaza = isInsideAnyTownPlaza(wx, wz, 3.2);
          const onRoad = isNearAnyRoadOrRailForFlora3D(wx, wz, 2.2);
          return inPlaza || onRoad ? 1.0 : Math.min(1.0, urbanGroundWeight3D(wx, wz));
        })();

  const tier = resolveSkillScaleTier3D(skillId, skillType);
  const effectiveScale = Math.max(
    0.55,
    Math.min(3.2, areaMult * levelScale * sizeScale * chargeMult * tier.rangeMult),
  );
  const scaledPower = rawPower * Math.max(0.7, Math.min(1.85, 0.72 + chargeMult * 0.28));

  const surfAtTarget = worldDestruction.sampleSurfaceState(targetX, targetZ);
  const accumAtTarget = surfaceAccumulation?.sampleDepthAt(targetX, targetZ);
  const isWetAtTarget =
    surfAtTarget.wet > 0.2 || weather.wetness > 0.35 || (accumAtTarget?.water ?? 0) > 0.03;

  // 1. Cast Real Physical Particle Operator (Persistent 4.5s Twister Vortex, Fixed-Direction Hurricane Gale, Psychic/Rock lift, etc.)
  const opRes = physicalParticles.castSkillParticleOperator({
    skillId,
    skillType,
    fromX,
    fromY,
    fromZ,
    toX: targetX,
    toY: targetY,
    toZ: targetZ,
    power: scaledPower,
    areaMult: effectiveScale,
    ownerFollowerId,
    isWetAtTarget,
    biome,
    snowCover,
  });

  // 2. Check Urban / Safe Deck Protection (City roads, plazas, building foundations & demo deck stay level & safe!)
  const urbanProt = sampleUrbanProt(targetX, targetZ);

  const castDx = targetX - fromX;
  const castDz = targetZ - fromZ;
  const castDist = Math.hypot(castDx, castDz);
  const castDirAngle = Math.atan2(castDz, castDx);
  const ndx = castDist > 0.05 ? castDx / castDist : 0;
  const ndz = castDist > 0.05 ? castDz / castDist : -1;

  // 3. Paint Persistent Elemental Surface Stamp (Organic irregular Scorch / Ice / Wet patches!)
  const stampR = Math.min(15.5, (2.0 + Math.min(1.8, scaledPower * 0.013)) * effectiveScale);
  if (skillType === 'fire') {
    worldDestruction.addSurfaceStamp({
      x: targetX,
      z: targetZ,
      radius: stampR * (heavyImpact ? 1.15 : 1.0),
      kind: 'scorch',
      intensity: Math.min(0.95, 0.58 + scaledPower * 0.005),
    });
  } else if (skillType === 'ice') {
    worldDestruction.addSurfaceStamp({
      x: targetX,
      z: targetZ,
      radius: stampR * 1.1,
      kind: 'ice',
      intensity: Math.min(0.95, 0.62 + scaledPower * 0.005),
    });
  } else if (skillType === 'water') {
    worldDestruction.addSurfaceStamp({
      x: targetX,
      z: targetZ,
      radius: stampR * 1.14,
      kind: 'wet',
      intensity: Math.min(0.95, 0.6 + scaledPower * 0.005),
    });
  } else if (skillType === 'electric') {
    // Lightning scorches ground lightly (and conducts strongly when wet) WITHOUT digging a fake pit!
    worldDestruction.addSurfaceStamp({
      x: targetX,
      z: targetZ,
      radius: stampR * (isWetAtTarget ? 0.95 : 0.72),
      kind: 'scorch',
      intensity: isWetAtTarget ? 0.56 : 0.42,
    });
  }

  // 3A. Swept Directional Ground Path Trails along caster -> target!
  // Linear/beam/wave/gale moves leave realistic directional ground marks along the entire trajectory!
  let trailLengthM = 0;
  let meltedSnow = false;
  let frozenWater = false;
  const trailWidthScale = Math.max(0.75, Math.min(2.2, Math.sqrt(effectiveScale)));

  if (tier.trailMode !== 'none' && castDist >= 2.2) {
    trailLengthM = Math.round(castDist * 10) / 10;
    const stepSpacing = tier.trailMode === 'water_wave' ? 2.4 : 2.1;
    const stepCount = Math.min(8, Math.max(2, Math.floor(castDist / stepSpacing)));
    for (let si = 0; si < stepCount; si++) {
      const t = 0.2 + (si / Math.max(1, stepCount - 1)) * 0.68;
      const wx = fromX + castDx * t;
      const wz = fromZ + castDz * t;
      if (sampleUrbanProt(wx, wz) >= 0.85) continue;

      if (tier.trailMode === 'fire_trail') {
        worldDestruction.addSurfaceStamp({
          x: wx,
          z: wz,
          radius: 1.45 * trailWidthScale,
          kind: 'scorch',
          intensity: 0.68,
        });
        if (surfaceAccumulation) {
          const rx = surfaceAccumulation.applyElementalReaction({
            kind: 'fire',
            x: wx,
            z: wz,
            radius: 1.9 * trailWidthScale,
            power: scaledPower * 0.75,
          });
          if (rx.meltedSnow > 0.02) meltedSnow = true;
        }
      } else if (tier.trailMode === 'ice_trail') {
        worldDestruction.addSurfaceStamp({
          x: wx,
          z: wz,
          radius: 1.35 * trailWidthScale,
          kind: 'ice',
          intensity: 0.78,
        });
        if (surfaceAccumulation) {
          const rx = surfaceAccumulation.applyElementalReaction({
            kind: 'ice',
            x: wx,
            z: wz,
            radius: 1.8 * trailWidthScale,
            power: scaledPower * 0.75,
          });
          if (rx.frozenWater > 0.02) frozenWater = true;
          surfaceAccumulation.addDeposit({
            kind: 'snow',
            x: wx,
            z: wz,
            radius: 1.15 * trailWidthScale,
            thickness: 0.14 * Math.min(1.5, trailWidthScale),
            dirAngle: castDirAngle,
          });
        }
      } else if (tier.trailMode === 'water_trail' || tier.trailMode === 'water_wave') {
        const isWave = tier.trailMode === 'water_wave';
        worldDestruction.addSurfaceStamp({
          x: wx,
          z: wz,
          radius: (isWave ? 2.8 : 1.5) * trailWidthScale,
          kind: 'wet',
          intensity: 0.72,
        });
        if (surfaceAccumulation) {
          surfaceAccumulation.addDeposit({
            kind: 'water',
            x: wx,
            z: wz,
            radius: (isWave ? 2.6 : 1.3) * trailWidthScale,
            thickness: isWave ? 0.2 : 0.12,
            dirAngle: castDirAngle,
          });
        }
      } else if (tier.trailMode === 'beam_furrow') {
        worldDestruction.addSurfaceStamp({
          x: wx,
          z: wz,
          radius: 1.25 * trailWidthScale,
          kind: 'scorch',
          intensity: 0.44,
        });
      } else if (tier.trailMode === 'electric_trail') {
        worldDestruction.addSurfaceStamp({
          x: wx,
          z: wz,
          radius: 1.1 * trailWidthScale,
          kind: 'scorch',
          intensity: 0.36,
        });
      } else if (tier.trailMode === 'gale_corridor') {
        // Hurricane kicks up downwind leaves/dust/snow right off the ground corridor!
        const gy = sampleHeight(wx, wz);
        physicalParticles.spawnBurst({
          x: wx,
          y: gy + 0.3,
          z: wz,
          kind: snowCover > 0.35 ? PARTICLE_KIND.ICE : PARTICLE_KIND.LEAF,
          count: 4,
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
        const gy = sampleHeight(wx, wz);
        physicalParticles.spawnBurst({
          x: wx,
          y: gy + 0.2,
          z: wz,
          kind: PARTICLE_KIND.EARTH,
          count: 3,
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
      }
    }
  }

  // 3B. Real Non-Bedrock 3D Surface Accumulation Layers (Piled Snowdrifts & Pooled Water Sheets + Elemental Reactions!)
  let accumulatedKind: SurfaceAccumulationKind | null = null;
  if (surfaceAccumulation) {
    const heavyScale = heavyImpact ? 1.24 : 1.0;
    if (skillType === 'ice') {
      const rx = surfaceAccumulation.applyElementalReaction({
        kind: 'ice',
        x: targetX,
        z: targetZ,
        radius: Math.min(14.5, 3.4 * effectiveScale),
        power: scaledPower,
      });
      if (rx.frozenWater > 0.02) frozenWater = true;
      const coldBoost = weather.tempC <= 4 ? 1.22 : 1.0;
      surfaceAccumulation.addDeposit({
        kind: 'snow',
        x: targetX,
        z: targetZ,
        radius: Math.max(2.2, Math.min(16.0, (2.4 + Math.sqrt(scaledPower) * 0.19) * effectiveScale)),
        thickness: Math.max(0.2, Math.min(1.1, (0.2 + scaledPower * 0.0044) * heavyScale * coldBoost)),
        dirAngle: castDirAngle,
      });
      accumulatedKind = 'snow';
    } else if (skillType === 'water') {
      const wetBoost = 1 + weather.wetness * 0.28;
      surfaceAccumulation.addDeposit({
        kind: 'water',
        x: targetX,
        z: targetZ,
        radius: Math.max(2.5, Math.min(17.0, (2.7 + Math.sqrt(scaledPower) * 0.21) * effectiveScale)),
        thickness: Math.max(0.16, Math.min(0.85, (0.16 + scaledPower * 0.0036) * heavyScale * wetBoost)),
        dirAngle: castDirAngle,
      });
      accumulatedKind = 'water';
    } else if (skillType === 'fire') {
      const rx = surfaceAccumulation.applyElementalReaction({
        kind: 'fire',
        x: targetX,
        z: targetZ,
        radius: Math.min(15.0, 3.6 * effectiveScale),
        power: scaledPower,
      });
      if (rx.meltedSnow > 0.02) meltedSnow = true;
    }
  }

  // 4. Skill-Authentic Walkable 3D Terrain Landform Deformation + Directional Hillside Cliff Carving!
  let craterCarved = false;
  let deformationKind: CraterKind | null = null;
  let deformationDepth = 0;
  let protectedBlocked = false;
  let hillsideCarved = false;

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
    urbanProt < 0.85 &&
    castDist >= 1.2 &&
    (tier.directionalSlopeCarve || (heavyImpact && scaledPower >= 58 && skillType !== 'flying'));
  let slopeRise = 0;
  if (canSlopeCarve) {
    const hBehind = sampleHeight(targetX - ndx * 2.4, targetZ - ndz * 2.4);
    const hCenter = sampleHeight(targetX, targetZ);
    const hAhead = sampleHeight(targetX + ndx * 3.4, targetZ + ndz * 3.4);
    const hAheadFar = sampleHeight(targetX + ndx * 6.0, targetZ + ndz * 6.0);
    slopeRise = Math.max(hAhead - hBehind, hAheadFar - hCenter);
  }

  const useDirectionalSlopeCut = canSlopeCarve && slopeRise >= 1.35;

  if ((landformProfile || useDirectionalSlopeCut) && urbanProt >= 0.85) {
    protectedBlocked = true;
    worldDestruction.addSurfaceStamp({ x: targetX, z: targetZ, radius: 2.6, kind: 'scorch', intensity: 0.42 });
  } else {
    let appliedBounds: TerrainDeformationRegion | null = null;

    if (useDirectionalSlopeCut) {
      const cutRadius = Math.max(2.4, Math.min(11.0, (2.6 + Math.sqrt(scaledPower) * 0.14) * Math.min(2.2, effectiveScale)));
      const cutDepth = Math.max(0.75, Math.min(2.8, 0.65 + Math.min(1.6, slopeRise * 0.32) + scaledPower * 0.006));
      const slopeRes = worldDestruction.addCrater({
        x: targetX,
        z: targetZ,
        radius: cutRadius,
        depth: cutDepth,
        kind: 'slope_cut',
        biome,
        urbanProtection: urbanProt,
        dirAngle: castDirAngle,
      });
      if (slopeRes.applied && slopeRes.bounds && slopeRes.crater) {
        craterCarved = true;
        hillsideCarved = true;
        deformationKind = 'slope_cut';
        deformationDepth = slopeRes.crater.depth;
        appliedBounds = slopeRes.bounds;
      }

      // Spawn genuine 3D MagicaVoxel fractured cliff overhang / hollowed notch facing the attacker!
      const voxRes = voxelHillCarve?.tryCarveHillside({
        fromX,
        fromZ,
        targetX,
        targetZ,
        radius: cutRadius,
        power: scaledPower,
        skillType,
        biome,
        skillId,
      });
      if (voxRes?.carved) {
        hillsideCarved = true;
        invalidateSplatWorld?.();
      }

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
    } else if (landformProfile) {
      const res = worldDestruction.addCrater({
        x: targetX,
        z: targetZ,
        radius: landformProfile.radius,
        depth: landformProfile.depth,
        kind: landformProfile.kind,
        biome,
        urbanProtection: urbanProt,
        dirAngle: castDirAngle,
      });
      if (res.applied && res.bounds && res.crater) {
        craterCarved = true;
        deformationKind = res.crater.kind;
        deformationDepth = res.crater.depth;
        appliedBounds = res.bounds;
        if (landformProfile.spawnEjecta) {
          const gy = sampleHeight(targetX, targetZ);
          physicalParticles.spawnCraterEjecta({
            x: targetX,
            y: gy + 0.15,
            z: targetZ,
            radius: res.crater.radius,
            depth: res.crater.depth,
            biome,
            snowCover,
            canDamageEnemy: true,
            damageVal: Math.max(4, Math.round(scaledPower * 0.16)),
            ownerFollowerId,
          });
        }
      }
    }

    if (appliedBounds) {
      if (ctx.clearHeightCache) ctx.clearHeightCache();
      else clearTerrainHeightCache3D();
      refreshTerrainVerticesLocal(appliedBounds);
      invalidateSplatTerrain?.();
    }
  }

  // 5. Dynamic Material-Resistance Destruction of Nearby Trees, Voxel Boulders & Bushes
  //    (Evaluates BOTH impact zone AND swept directional beam/wave/gale corridor!)
  const hitR = Math.min(15.5, (heavyImpact ? 4.4 : 3.2) * effectiveScale);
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

  for (const prop of destructibleProps.values()) {
    if (!prop.rootObj.visible || prop.rootObj.userData?.destroyed) continue;
    const dx = prop.x - targetX;
    const dz = prop.z - targetZ;
    const dSq = dx * dx + dz * dz;

    let falloff = 0;
    if (dSq <= hitRSq) {
      falloff = 1 - (Math.sqrt(dSq) / Math.max(0.5, hitR)) * 0.45;
    } else if (checkLineCorridor) {
      const px = prop.x - fromX;
      const pz = prop.z - fromZ;
      const proj = px * ndx + pz * ndz;
      if (proj >= 1.2 && proj <= corridorReach) {
        const perpX = px - ndx * proj;
        const perpZ = pz - ndz * proj;
        const pSq = perpX * perpX + perpZ * perpZ;
        if (pSq <= corridorHalfWSq) {
          falloff = 0.78 * (1 - (Math.sqrt(pSq) / Math.max(0.4, corridorHalfW)) * 0.45);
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
      rawPower: scaledPower * falloff * (heavyImpact ? 1.42 : 1.0),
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
      sampleResistNote = `${matName}（属性×${dmgRes.evalResult.typeMult.toFixed(1)} 天气×${dmgRes.evalResult.weatherMult.toFixed(1)}${dmgRes.evalResult.shatterBonus ? ' 脆化×1.55!' : ''} → 扣${Math.round(dmgRes.evalResult.effectiveDamage)}）`;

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
            worldDestruction.addSurfaceStamp({ x: prop.x, z: prop.z, radius: 2.8, kind: 'scorch', intensity: 0.82 });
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
    protectedBlocked,
    hillsideCarved,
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
