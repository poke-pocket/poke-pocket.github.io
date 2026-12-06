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
  type DestructionWeatherContext,
  type TerrainDeformationRegion,
  type WorldDestructionManager3D,
} from './worldDestructionState3D';

export interface WorldSkillImpactContext {
  worldDestruction: WorldDestructionManager3D;
  physicalParticles: PhysicalParticleField3D;
  destructibleProps: Map<string, DestructibleWorldPropRef>;
  syncDestructiblePropVisual: (id: string) => void;
  refreshTerrainVerticesLocal: (bounds?: TerrainDeformationRegion) => void;
  invalidateSplatWorld?: () => void;
  invalidateSplatTerrain?: () => void;
  isInsideAnyTownPlaza: (x: number, z: number, pad?: number) => boolean;
  weather: DestructionWeatherContext;
  biome: BiomeId;
  snowCover: number;
}

export interface WorldSkillImpactResult {
  craterCarved: boolean;
  propsDamaged: number;
  propsDestroyed: number;
  treesIgnited: number;
  bouldersShattered: number;
  grabbedDebris: number;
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
  const isWetAtTarget = surfAtTarget.wet > 0.2 || weather.wetness > 0.35;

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

  // 2. Check Urban Protection (City roads, plazas, building foundations stay level & safe!)
  const inPlaza = isInsideAnyTownPlaza(targetX, targetZ, 3.2);
  const onRoad = isNearAnyRoadOrRailForFlora3D(targetX, targetZ, 2.2);
  const urbanProt = inPlaza || onRoad ? 1.0 : Math.min(1.0, urbanGroundWeight3D(targetX, targetZ));

  // 3. Paint Persistent Elemental Surface Stamp (Scorch / Ice / Wet)
  const stampR = Math.min(5.2, (1.9 + Math.min(1.8, rawPower * 0.012)) * Math.min(1.5, areaMult));
  if (skillType === 'fire') {
    worldDestruction.addSurfaceStamp({
      x: targetX,
      z: targetZ,
      radius: stampR,
      kind: 'scorch',
      intensity: Math.min(0.95, 0.52 + rawPower * 0.005),
    });
  } else if (skillType === 'ice') {
    worldDestruction.addSurfaceStamp({
      x: targetX,
      z: targetZ,
      radius: stampR * 1.08,
      kind: 'ice',
      intensity: Math.min(0.95, 0.58 + rawPower * 0.005),
    });
  } else if (skillType === 'water') {
    worldDestruction.addSurfaceStamp({
      x: targetX,
      z: targetZ,
      radius: stampR * 1.12,
      kind: 'wet',
      intensity: Math.min(0.95, 0.56 + rawPower * 0.005),
    });
  } else if (skillType === 'electric' && isWetAtTarget) {
    worldDestruction.addSurfaceStamp({
      x: targetX,
      z: targetZ,
      radius: stampR * 0.85,
      kind: 'scorch',
      intensity: 0.42,
    });
  }

  // 4. Carve Real Walkable 3D Terrain Crater (governed by Soil Material Hardness × Skill Type × Live Weather!)
  let craterCarved = false;
  const soilMat = urbanProt >= 0.85 ? 'protected_urban' : resolveSoilMaterialForBiome(biome, snowCover);
  const soilEval = evaluateObjectDestruction3D({
    rawPower,
    skillType,
    material: soilMat,
    weather,
  });

  const canCarveCrater =
    soilMat !== 'protected_urban' &&
    (skillType === 'ground' ||
      skillType === 'rock' ||
      skillType === 'fighting' ||
      skillType === 'dragon' ||
      skillType === 'steel' ||
      ((heavyImpact || rawPower >= 42) &&
        (skillType === 'fire' || skillType === 'electric' || skillType === 'dark' || skillType === 'psychic')));

  if (canCarveCrater && soilEval.effectiveDamage >= 22) {
    const crRadius = Math.max(
      1.6,
      Math.min(4.8, (1.5 + Math.sqrt(soilEval.effectiveDamage) * 0.17) * Math.min(1.4, areaMult)),
    );
    const crDepth = Math.max(
      0.32,
      Math.min(2.15, (0.28 + soilEval.effectiveDamage * 0.0085) * (heavyImpact ? 1.32 : 1.0)),
    );
    const crKind =
      skillType === 'fire'
        ? 'erupt'
        : skillType === 'ground'
          ? 'fissure'
          : 'impact';
    const res = worldDestruction.addCrater({
      x: targetX,
      z: targetZ,
      radius: crRadius,
      depth: crDepth,
      kind: crKind,
      biome,
      urbanProtection: urbanProt,
    });
    if (res.applied && res.bounds && res.crater) {
      craterCarved = true;
      clearTerrainHeightCache3D();
      refreshTerrainVerticesLocal(res.bounds);
      invalidateSplatTerrain?.();
      const gy = getTerrainHeight3D(targetX, targetZ);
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

  // 5. Dynamic Material-Resistance Destruction of Nearby Trees, Voxel Boulders & Bushes!
  const hitR = (heavyImpact ? 4.8 : 3.4) * Math.min(1.5, areaMult);
  const hitRSq = hitR * hitR;
  let propsDamaged = 0;
  let propsDestroyed = 0;
  let treesIgnited = 0;
  let bouldersShattered = 0;
  let treeMeshChanged = false;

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
    propsDamaged,
    propsDestroyed,
    treesIgnited,
    bouldersShattered,
    grabbedDebris: opRes.grabbedDebris,
  };
}
