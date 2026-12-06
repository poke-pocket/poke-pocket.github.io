import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createPhysicalParticleField3D } from './physicalParticleField3D';
import { PIXEL_STYLE_CAT_KEY } from './pixelStylePipeline3D';
import { createVoxelHillCarveManager3D } from './voxelHillCarve3D';
import {
  createWorldDestructionManager3D,
  type DestructionWeatherContext,
} from './worldDestructionState3D';
import {
  applySkillToWorldDestruction3D,
  resolveSkillLandformProfile3D,
  resolveSkillScaleTier3D,
} from './worldSkillInteraction3D';
import { createWorldSurfaceAccumulation3D } from './worldSurfaceAccumulation3D';

const CLEAR_WEATHER: DestructionWeatherContext = {
  weatherKind: 'clear',
  wetness: 0,
  snowCover: 0,
  heatDry: 0.2,
  tempC: 22,
};

describe('Directional Skill Destruction, Hurricane vs Twister Physics, Tiered Scaling & 3D Voxel Cliff Carving', () => {
  it('splits Hurricane into fixed-direction downwind gale_push and Twister into a persistent 4.5s suction vortex', () => {
    const scene = new THREE.Scene();
    const field = createPhysicalParticleField3D(scene);

    // 1. Hurricane blows target strictly downwind (+X)
    const hurRes = field.castSkillParticleOperator({
      skillId: 'hurricane',
      skillType: 'flying',
      fromX: 0,
      fromY: 1,
      fromZ: 0,
      toX: 8,
      toY: 1,
      toZ: 0,
      power: 90,
      areaMult: 1.4,
    });
    expect(hurRes.fieldKind).toBe('gale_push');
    const tickGale = field.tick({
      dt: 0.05,
      density: 'high',
      windX: 0,
      windZ: 0,
      getHeight: () => 0,
      enemies: [{ id: 1, x: 3, y: 0, z: 0, radius: 0.8 }],
    });
    const galeImp = tickGale.actorImpulses.find((imp) => imp.enemyId === 1);
    expect(galeImp).toBeDefined();
    expect(galeImp!.kind).toBe('gale_push');
    expect(galeImp!.dx).toBeGreaterThan(0.15);

    field.clearAll();

    // 2. Twister spawns a persistent 4.5s vortex that pulls nearby targets inward even after 3.2s!
    const twRes = field.castSkillParticleOperator({
      skillId: 'twister',
      skillType: 'dragon',
      fromX: 0,
      fromY: 1,
      fromZ: 0,
      toX: 8,
      toY: 1,
      toZ: 0,
      power: 75,
      areaMult: 1.4,
    });
    expect(twRes.fieldKind).toBe('vortex');

    let pulledAtT3 = false;
    for (let step = 0; step < 66; step++) {
      const res = field.tick({
        dt: 0.05,
        density: 'high',
        windX: 0,
        windZ: 0,
        getHeight: () => 0,
        enemies: [{ id: 2, x: 16, y: 0, z: 0.5, radius: 0.8 }],
      });
      if (step === 64) {
        const pullImp = res.actorImpulses.find((imp) => imp.enemyId === 2 && imp.kind === 'vortex');
        if (pullImp && Math.hypot(pullImp.dx, pullImp.dz) > 0.01) {
          pulledAtT3 = true;
        }
      }
    }
    expect(pulledAtT3).toBe(true);
    field.dispose();
  });

  it('gives cataclysmic AoE moves wider authentic radii than focused moves and scales cleanly past 6m when boosted', () => {
    const quakeTier = resolveSkillScaleTier3D('earthquake', 'ground');
    const blizzardTier = resolveSkillScaleTier3D('blizzard', 'ice');
    const iceBeamTier = resolveSkillScaleTier3D('ice_beam', 'ice');
    const closeCombatTier = resolveSkillScaleTier3D('close_combat', 'fighting');

    expect(blizzardTier.rangeMult).toBeGreaterThan(iceBeamTier.rangeMult * 1.5);
    expect(quakeTier.rangeMult).toBeGreaterThan(closeCombatTier.rangeMult * 1.5);

    const normalQuake = resolveSkillLandformProfile3D({
      skillId: 'earthquake',
      skillType: 'ground',
      rawPower: 90,
      areaMult: quakeTier.rangeMult,
      heavyImpact: true,
      soilEffectiveDamage: 120,
      weather: CLEAR_WEATHER,
    })!;
    const giantChargedQuake = resolveSkillLandformProfile3D({
      skillId: 'earthquake',
      skillType: 'ground',
      rawPower: 90,
      areaMult: quakeTier.rangeMult * 1.8,
      heavyImpact: true,
      soilEffectiveDamage: 120,
      weather: CLEAR_WEATHER,
    })!;

    expect(giantChargedQuake.radius).toBeGreaterThan(normalQuake.radius);
    expect(giantChargedQuake.radius).toBeGreaterThan(10.0);
  });

  it('leaves swept directional ground path trails along from->to for linear moves like Flamethrower and Ice Beam', () => {
    const scene = new THREE.Scene();
    const destruction = createWorldDestructionManager3D('test_trails');
    const particles = createPhysicalParticleField3D(scene);
    const accum = createWorldSurfaceAccumulation3D({
      root: scene,
      particles,
      getTerrainHeight: () => 0,
      span: 80,
      segs: 40,
    });

    const fireRes = applySkillToWorldDestruction3D(
      {
        worldDestruction: destruction,
        physicalParticles: particles,
        surfaceAccumulation: accum,
        destructibleProps: new Map(),
        syncDestructiblePropVisual: () => {},
        refreshTerrainVerticesLocal: () => {},
        isInsideAnyTownPlaza: () => false,
        getTerrainHeight: () => 0,
        getUrbanProtection: () => 0,
        clearHeightCache: () => {},
        weather: CLEAR_WEATHER,
        biome: 'verdant_forest',
        snowCover: 0,
      },
      {
        skillId: 'flamethrower',
        skillType: 'fire',
        fromX: 0,
        fromY: 1,
        fromZ: 0,
        targetX: 12,
        targetY: 0.4,
        targetZ: 0,
        rawPower: 80,
      },
    );
    expect(fireRes.trailLengthM).toBeGreaterThanOrEqual(11.5);
    destruction.tickRecovery(0.6, CLEAR_WEATHER, 'permanent');
    // Midpoint (x=6, z=0) between caster and target must be scorched by the directional flame trail!
    expect(destruction.sampleSurfaceState(6, 0).scorch).toBeGreaterThan(0.35);

    const iceRes = applySkillToWorldDestruction3D(
      {
        worldDestruction: destruction,
        physicalParticles: particles,
        surfaceAccumulation: accum,
        destructibleProps: new Map(),
        syncDestructiblePropVisual: () => {},
        refreshTerrainVerticesLocal: () => {},
        isInsideAnyTownPlaza: () => false,
        getTerrainHeight: () => 0,
        getUrbanProtection: () => 0,
        clearHeightCache: () => {},
        weather: CLEAR_WEATHER,
        biome: 'verdant_forest',
        snowCover: 0,
      },
      {
        skillId: 'ice_beam',
        skillType: 'ice',
        fromX: 0,
        fromY: 1,
        fromZ: 10,
        targetX: 12,
        targetY: 0.4,
        targetZ: 10,
        rawPower: 80,
      },
    );
    expect(iceRes.trailLengthM).toBeGreaterThanOrEqual(11.5);
    destruction.tickRecovery(0.6, CLEAR_WEATHER, 'permanent');
    expect(destruction.sampleSurfaceState(6, 10).ice).toBeGreaterThan(0.4);

    accum.dispose();
    particles.dispose();
    destruction.dispose();
  });

  it('carves a directional slope_cut notch and 3D MagicaVoxel cliff overhang when striking a rising hillside', () => {
    const scene = new THREE.Scene();
    // Rising cliff hillside along +X: flat for x <= 4, rising sharply for x > 4!
    const getHillHeight = (wx: number) => (wx <= 4 ? 0.5 : 0.5 + (wx - 4) * 0.95);
    const destruction = createWorldDestructionManager3D('test_hillside');
    const particles = createPhysicalParticleField3D(scene);
    const voxelCarve = createVoxelHillCarveManager3D(scene, getHillHeight);

    const res = applySkillToWorldDestruction3D(
      {
        worldDestruction: destruction,
        physicalParticles: particles,
        voxelHillCarve: voxelCarve,
        destructibleProps: new Map(),
        syncDestructiblePropVisual: () => {},
        refreshTerrainVerticesLocal: () => {},
        isInsideAnyTownPlaza: () => false,
        getTerrainHeight: getHillHeight,
        getUrbanProtection: () => 0,
        clearHeightCache: () => {},
        weather: CLEAR_WEATHER,
        biome: 'rocky_desert',
        snowCover: 0,
      },
      {
        skillId: 'flash_cannon',
        skillType: 'steel',
        fromX: 0,
        fromY: 1.0,
        fromZ: 0,
        targetX: 6,
        targetY: getHillHeight(6),
        targetZ: 0,
        rawPower: 90,
        heavyImpact: true,
      },
    );

    expect(res.hillsideCarved).toBe(true);
    expect(res.deformationKind).toBe('slope_cut');
    expect(voxelCarve.getActiveCount()).toBe(1);

    const breachMesh = voxelCarve.group.children[0] as THREE.Mesh;
    expect(breachMesh).toBeDefined();
    expect(breachMesh.userData[PIXEL_STYLE_CAT_KEY]).toBe('terrain');
    expect(breachMesh.userData.noGround).toBe(true);

    // Kinetic pop-in scales up cleanly and slope_cut carves ahead while piling talus behind!
    for (let s = 0; s < 8; s++) voxelCarve.tick(0.05);
    expect(breachMesh.scale.x).toBeCloseTo(1.0, 2);
    destruction.tickRecovery(0.8, CLEAR_WEATHER, 'permanent');
    expect(destruction.sampleCraterOffset(7.0, 0)).toBeLessThan(-0.4); // carved into cliff ahead
    expect(destruction.sampleCraterOffset(3.2, 0)).toBeGreaterThan(0.05); // landslide rubble at slope foot!

    voxelCarve.dispose();
    expect(voxelCarve.getActiveCount()).toBe(0);
    particles.dispose();
    destruction.dispose();
  });
});
