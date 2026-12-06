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

export interface WorldSkillImpactContext {
  worldDestruction: WorldDestructionManager3D;
  physicalParticles: PhysicalParticleField3D;
  /** Optional real 3D snow/water surface accumulation layer (keeps snowdrifts & water pools separate from solid ground bedrock!) */
  surfaceAccumulation?: WorldSurfaceAccumulation3D;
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
  impact: '不规则震裂洼地',
  fissure: '地裂断层',
  melt: '融洼',
  erupt: '龟裂熔岩纹',
};

/**
 * Resolves the physically realistic terrain landform morphology for a given Pokémon skill type.
 * Returns `null` for types that naturally affect surface/foliage/particles rather than deforming bedrock
 * (e.g. Fire scorches/ignites, Electric chars/conducts, Flying scours/whips vortices — NO fake round craters!).
 */
export function resolveSkillLandformProfile3D(params: {
  skillType: PokemonType18;
  rawPower: number;
  areaMult: number;
  heavyImpact: boolean;
  soilEffectiveDamage: number;
  weather: DestructionWeatherContext;
}): { kind: CraterKind; radius: number; depth: number; spawnEjecta: boolean } | null {
  const { skillType, rawPower, areaMult, heavyImpact, soilEffectiveDamage } = params;
  const heavyScale = heavyImpact ? 1.28 : 1.0;
  const area = Math.min(1.45, Math.max(0.85, areaMult));

  switch (skillType) {
    case 'ground': {
      // Earthquake: wide multi-plate tectonic heave/subsidence + jagged fault fissure
      if (soilEffectiveDamage < 14) return null;
      return {
        kind: 'tectonic_quake',
        radius: Math.max(3.2, Math.min(6.0, (3.1 + Math.sqrt(soilEffectiveDamage) * 0.19) * area)),
        depth: Math.max(0.55, Math.min(2.15, (0.42 + soilEffectiveDamage * 0.0095) * heavyScale)),
        spawnEjecta: true,
      };
    }
    case 'rock': {
      // Rock Slide / Stone Edge: deposits piled angular rock mounds RISING UP above ground!
      if (rawPower < 26) return null;
      return {
        kind: 'rock_mound',
        radius: Math.max(2.3, Math.min(4.6, (2.1 + Math.sqrt(rawPower) * 0.17) * area)),
        depth: Math.max(0.55, Math.min(1.65, (0.45 + rawPower * 0.0085) * heavyScale)),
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
        radius: Math.max(2.3, Math.min(4.4, (2.1 + Math.sqrt(soilEffectiveDamage) * 0.15) * area)),
        depth: Math.max(0.4, Math.min(1.45, (0.34 + soilEffectiveDamage * 0.0075) * heavyScale)),
        spawnEjecta: true,
      };
    }
    case 'dragon':
    case 'steel': {
      // Draco Meteor / Heavy Steel Slam: directional oblique skid gouge + forward plow ridge!
      if (soilEffectiveDamage < 18) return null;
      return {
        kind: 'meteor_gouge',
        radius: Math.max(2.5, Math.min(4.8, (2.2 + Math.sqrt(soilEffectiveDamage) * 0.16) * area)),
        depth: Math.max(0.45, Math.min(1.9, (0.38 + soilEffectiveDamage * 0.0085) * heavyScale)),
        spawnEjecta: true,
      };
    }
    case 'psychic': {
      // Psychic: telekinetic lifted crust ripples (NO deep pit!)
      if (rawPower < 34 && !heavyImpact) return null;
      return {
        kind: 'telekinetic_rip',
        radius: Math.max(2.2, Math.min(4.0, (2.0 + Math.sqrt(rawPower) * 0.14) * area)),
        depth: Math.max(0.32, Math.min(0.88, (0.28 + rawPower * 0.0045) * heavyScale)),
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
 * flora/boulder destruction + real walkable terrain crater carving & elemental surface stamps!
 */
export function applySkillToWorldDestruction3D(
  ctx: WorldSkillImpactContext,
  params: {
    skillType: PokemonType18;
    fromX: number;
    fromY: number;
    fromZ: number;
    targetX: number;
    targetY: number;
    targetZ: number;
    rawPower: number;
    areaMult?: number;
    ownerFollowerId?: string;
    heavyImpact?: boolean;
  },
): WorldSkillImpactResult {
  const {
    worldDestruction,
    physicalParticles,
    surfaceAccumulation,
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
    skillType,
    fromX,
    fromY,
    fromZ,
    targetX,
    targetY,
    targetZ,
    rawPower,
    areaMult = 1.0,
    ownerFollowerId,
    heavyImpact = false,
  } = params;

  const surfAtTarget = worldDestruction.sampleSurfaceState(targetX, targetZ);
  const accumAtTarget = surfaceAccumulation?.sampleDepthAt(targetX, targetZ);
  const isWetAtTarget =
    surfAtTarget.wet > 0.2 || weather.wetness > 0.35 || (accumAtTarget?.water ?? 0) > 0.03;

  // 1. Cast Real Physical Particle Operator (Vortex suction, Psychic/Rock debris lift, Fire/Water/Ice/Electric streams!)
  const opRes = physicalParticles.castSkillParticleOperator({
    skillType,
    fromX,
    fromY,
    fromZ,
    toX: targetX,
    toY: targetY,
    toZ: targetZ,
    power: rawPower,
    areaMult,
    ownerFollowerId,
    isWetAtTarget,
    biome,
    snowCover,
  });

  // 2. Check Urban / Safe Deck Protection (City roads, plazas, building foundations & demo deck stay level & safe!)
  const urbanProt = ctx.getUrbanProtection
    ? Math.max(0, Math.min(1, ctx.getUrbanProtection(targetX, targetZ)))
    : (() => {
        const inPlaza = isInsideAnyTownPlaza(targetX, targetZ, 3.2);
        const onRoad = isNearAnyRoadOrRailForFlora3D(targetX, targetZ, 2.2);
        return inPlaza || onRoad ? 1.0 : Math.min(1.0, urbanGroundWeight3D(targetX, targetZ));
      })();

  // 3. Paint Persistent Elemental Surface Stamp (Organic irregular Scorch / Ice / Wet patches!)
  const stampR = Math.min(5.4, (2.1 + Math.min(1.9, rawPower * 0.013)) * Math.min(1.5, areaMult));
  if (skillType === 'fire') {
    worldDestruction.addSurfaceStamp({
      x: targetX,
      z: targetZ,
      radius: stampR * (heavyImpact ? 1.2 : 1.0),
      kind: 'scorch',
      intensity: Math.min(0.95, 0.58 + rawPower * 0.005),
    });
  } else if (skillType === 'ice') {
    worldDestruction.addSurfaceStamp({
      x: targetX,
      z: targetZ,
      radius: stampR * 1.12,
      kind: 'ice',
      intensity: Math.min(0.95, 0.62 + rawPower * 0.005),
    });
  } else if (skillType === 'water') {
    worldDestruction.addSurfaceStamp({
      x: targetX,
      z: targetZ,
      radius: stampR * 1.18,
      kind: 'wet',
      intensity: Math.min(0.95, 0.6 + rawPower * 0.005),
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

  // 4. Skill-Authentic Walkable 3D Terrain Landform Deformation (Plates, Mounds, Trenches, Ice Ridges, Star Cracks, Gouges!)
  let craterCarved = false;
  let deformationKind: CraterKind | null = null;
  let deformationDepth = 0;
  let protectedBlocked = false;

  const soilMat = urbanProt >= 0.85 ? 'protected_urban' : resolveSoilMaterialForBiome(biome, snowCover);
  const soilEval = evaluateObjectDestruction3D({
    rawPower,
    skillType,
    material: soilMat,
    weather,
  });

  const landformProfile = resolveSkillLandformProfile3D({
    skillType,
    rawPower,
    areaMult,
    heavyImpact,
    soilEffectiveDamage:
      soilMat === 'protected_urban'
        ? evaluateObjectDestruction3D({
            rawPower,
            skillType,
            material: resolveSoilMaterialForBiome(biome, snowCover),
            weather,
          }).effectiveDamage
        : soilEval.effectiveDamage,
    weather,
  });

  const castDirAngle = Math.atan2(targetZ - fromZ, targetX - fromX);

  // 3B. Real Non-Bedrock 3D Surface Accumulation Layers (Piled Snowdrifts & Pooled Water Sheets + Elemental Reactions!)
  let accumulatedKind: SurfaceAccumulationKind | null = null;
  let meltedSnow = false;
  let frozenWater = false;
  if (surfaceAccumulation) {
    const accArea = Math.min(1.5, Math.max(0.85, areaMult));
    const heavyScale = heavyImpact ? 1.26 : 1.0;
    if (skillType === 'ice') {
      const rx = surfaceAccumulation.applyElementalReaction({
        kind: 'ice',
        x: targetX,
        z: targetZ,
        radius: 3.6 * accArea,
        power: rawPower,
      });
      if (rx.frozenWater > 0.02) frozenWater = true;
      const coldBoost = weather.tempC <= 4 ? 1.25 : 1.0;
      surfaceAccumulation.addDeposit({
        kind: 'snow',
        x: targetX,
        z: targetZ,
        radius: Math.max(2.8, Math.min(6.4, (2.6 + Math.sqrt(rawPower) * 0.2) * accArea)),
        thickness: Math.max(0.24, Math.min(0.88, (0.22 + rawPower * 0.0046) * heavyScale * coldBoost)),
        dirAngle: castDirAngle,
      });
      accumulatedKind = 'snow';
    } else if (skillType === 'water') {
      const wetBoost = 1 + weather.wetness * 0.28;
      surfaceAccumulation.addDeposit({
        kind: 'water',
        x: targetX,
        z: targetZ,
        radius: Math.max(3.2, Math.min(7.2, (2.9 + Math.sqrt(rawPower) * 0.22) * accArea)),
        thickness: Math.max(0.18, Math.min(0.68, (0.16 + rawPower * 0.0036) * heavyScale * wetBoost)),
        dirAngle: castDirAngle,
      });
      accumulatedKind = 'water';
    } else if (skillType === 'fire') {
      const rx = surfaceAccumulation.applyElementalReaction({
        kind: 'fire',
        x: targetX,
        z: targetZ,
        radius: 3.8 * accArea,
        power: rawPower,
      });
      if (rx.meltedSnow > 0.02) meltedSnow = true;
    }
  }

  if (landformProfile && urbanProt >= 0.85) {
    protectedBlocked = true;
    worldDestruction.addSurfaceStamp({ x: targetX, z: targetZ, radius: 2.6, kind: 'scorch', intensity: 0.42 });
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
      if (ctx.clearHeightCache) ctx.clearHeightCache();
      else clearTerrainHeightCache3D();
      refreshTerrainVerticesLocal(res.bounds);
      invalidateSplatTerrain?.();
      if (landformProfile.spawnEjecta) {
        const gy = ctx.getTerrainHeight ? ctx.getTerrainHeight(targetX, targetZ) : getTerrainHeight3D(targetX, targetZ);
        physicalParticles.spawnCraterEjecta({
          x: targetX,
          y: gy + 0.15,
          z: targetZ,
          radius: res.crater.radius,
          depth: res.crater.depth,
          biome,
          snowCover,
          canDamageEnemy: true,
          damageVal: Math.max(4, Math.round(rawPower * 0.16)),
          ownerFollowerId,
        });
      }
    }
  }

  // 5. Dynamic Material-Resistance Destruction of Nearby Trees, Voxel Boulders & Bushes!
  const hitR = (heavyImpact ? 4.8 : 3.4) * Math.min(1.5, areaMult);
  const hitRSq = hitR * hitR;
  let propsDamaged = 0;
  let propsDestroyed = 0;
  let treesIgnited = 0;
  let treesExtinguished = 0;
  let bouldersShattered = 0;
  let treeMeshChanged = false;
  let sampleResistNote = '';

  const impDirX = targetX - fromX;
  const impDirZ = targetZ - fromZ;
  const impLen = Math.max(0.25, Math.hypot(impDirX, impDirZ));
  const nImpX = (impDirX / impLen) * 4.2;
  const nImpZ = (impDirZ / impLen) * 4.2;

  for (const prop of destructibleProps.values()) {
    if (!prop.rootObj.visible || prop.rootObj.userData?.destroyed) continue;
    const dx = prop.x - targetX;
    const dz = prop.z - targetZ;
    const dSq = dx * dx + dz * dz;
    if (dSq > hitRSq) continue;

    const falloff = 1 - Math.sqrt(dSq) / Math.max(0.5, hitR) * 0.45;
    const dmgRes = worldDestruction.damageProp({
      id: prop.id,
      kind: prop.kind,
      material: prop.material,
      x: prop.x,
      z: prop.z,
      scale: prop.scale,
      rawPower: rawPower * falloff * (heavyImpact ? 1.45 : 1.0),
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
