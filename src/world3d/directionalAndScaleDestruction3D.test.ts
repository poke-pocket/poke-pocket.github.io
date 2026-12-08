import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { SURVIVOR_SKILLS } from '../data/survivorsTactics';
import { createPhysicalParticleField3D } from './physicalParticleField3D';
import { createTerrainTunnelManager3D } from './terrainTunnelCarve3D';
import {
  createSkillAtmosphereController3D,
  resolveSkillAtmosphereProfile3D,
  SKILL_CLOUD_CANOPY_MAX_OPACITY,
  SKILL_CLOUD_CANOPY_MIN_ALTITUDE_M,
  SKILL_CLOUD_CANOPY_MIN_RING_RADIUS_M,
} from './skillAtmosphereWeather3D';
import {
  createPhysicalSkillVfx3D,
  getSkillCastRootDurationSec3D,
} from './physicalSkillVfx3D';
import {
  createWorldDestructionManager3D,
  type DestructionWeatherContext,
} from './worldDestructionState3D';
import {
  applySkillToWorldDestruction3D,
  resolveSkillCastTrajectory3D,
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

  it('carves a continuous full-line beam_trench along Flash Cannon trajectory and seamless slope_cut on rising hillsides without protruding boxes', () => {
    const scene = new THREE.Scene();
    const destruction = createWorldDestructionManager3D('test_beam_and_slope');
    const particles = createPhysicalParticleField3D(scene);
    const childrenBefore = scene.children.length;

    // 1. Flash Cannon slices a continuous recessed `beam_trench` ALL THE WAY from (0,0) -> (14,0)!
    const beamRes = applySkillToWorldDestruction3D(
      {
        worldDestruction: destruction,
        physicalParticles: particles,
        destructibleProps: new Map(),
        syncDestructiblePropVisual: () => {},
        refreshTerrainVerticesLocal: () => {},
        isInsideAnyTownPlaza: () => false,
        getTerrainHeight: () => 0.5,
        getUrbanProtection: () => 0,
        clearHeightCache: () => {},
        weather: CLEAR_WEATHER,
        biome: 'verdant_forest',
        snowCover: 0,
      },
      {
        skillId: 'flash_cannon',
        skillType: 'steel',
        fromX: 0,
        fromY: 1.0,
        fromZ: 0,
        targetX: 14,
        targetY: 0.5,
        targetZ: 0,
        rawPower: 85,
        heavyImpact: true,
      },
    );
    expect(beamRes.craterCarved).toBe(true);
    expect(beamRes.deformationKind).toBe('beam_trench');
    destruction.tickRecovery(0.9, CLEAR_WEATHER, 'permanent');
    // Recessed furrow must be carved along the ENTIRE beam line (near start, midpoint, AND near target)!
    expect(destruction.sampleCraterOffset(4.0, 0)).toBeLessThan(-0.35);
    expect(destruction.sampleCraterOffset(7.5, 0)).toBeLessThan(-0.35);
    expect(destruction.sampleCraterOffset(12.0, 0)).toBeLessThan(-0.35);

    // 2. Close Combat hitting a steep rising hillside carves a seamless `slope_cut` with ZERO protruding foreign meshes!
    const getHillHeight = (wx: number) => (wx <= 4 ? 0.5 : 0.5 + (wx - 4) * 0.95);
    const hillDestruction = createWorldDestructionManager3D('test_hillside');
    const slopeRes = applySkillToWorldDestruction3D(
      {
        worldDestruction: hillDestruction,
        physicalParticles: particles,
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
        skillId: 'close_combat',
        skillType: 'fighting',
        fromX: 0,
        fromY: 1.0,
        fromZ: 0,
        targetX: 6,
        targetY: getHillHeight(6),
        targetZ: 0,
        rawPower: 95,
        heavyImpact: true,
      },
    );

    expect(slopeRes.hillsideCarved).toBe(true);
    expect(slopeRes.deformationKind).toBe('slope_cut');
    // No foreign protruding voxel cube meshes added on top of the terrain!
    expect(scene.children.length).toBe(childrenBefore);

    hillDestruction.tickRecovery(0.8, CLEAR_WEATHER, 'permanent');
    expect(hillDestruction.sampleCraterOffset(7.0, 0)).toBeLessThan(-0.4); // carved into cliff ahead
    expect(hillDestruction.sampleCraterOffset(3.2, 0)).toBeGreaterThan(0.05); // landslide rubble at slope foot!

    // 3. Persistent 5.0s elemental trap domains (`fire_spin` / `whirlpool` / `sand_tomb`) stay anchored, emit particles & pull targets past 3.5s!
    particles.clearAll();
    const spinRes = particles.castSkillParticleOperator({
      skillId: 'fire_spin',
      skillType: 'fire',
      fromX: 0,
      fromY: 1,
      fromZ: 0,
      toX: 8,
      toY: 0.5,
      toZ: 0,
      power: 65,
      areaMult: 1.3,
    });
    expect(spinRes.fieldKind).toBe('vortex');
    let pulledAt4s = false;
    for (let step = 0; step < 82; step++) {
      const tRes = particles.tick({
        dt: 0.05,
        density: 'high',
        windX: 0,
        windZ: 0,
        getHeight: () => 0.5,
        enemies: [{ id: 9, x: 11.5, y: 0.5, z: 0.5, radius: 0.8 }],
      });
      if (step === 80) {
        const imp = tRes.actorImpulses.find((a) => a.enemyId === 9 && a.kind === 'vortex');
        if (imp && imp.dx < -0.01) pulledAt4s = true;
      }
    }
    expect(pulledAt4s).toBe(true);
    expect(particles.getActiveCount()).toBeGreaterThan(5);

    particles.dispose();
    hillDestruction.dispose();
    destruction.dispose();
  });

  it('only carves & scorches terrain where a 3D beam physically contacts/grazes the ground — skipping empty air above deep valleys', () => {
    const scene = new THREE.Scene();
    const destruction = createWorldDestructionManager3D('test_canyon_clearance');
    const particles = createPhysicalParticleField3D(scene);

    // Terrain profile: elevated launch ridge (x <= 3, y = 4.0), DEEP 7m valley (4 <= x <= 14, y = -3.0), far ridge (x >= 15, y = 4.0)!
    const getCanyonHeight = (wx: number) => (wx >= 4 && wx <= 14 ? -3.0 : 4.0);

    applySkillToWorldDestruction3D(
      {
        worldDestruction: destruction,
        physicalParticles: particles,
        destructibleProps: new Map(),
        syncDestructiblePropVisual: () => {},
        refreshTerrainVerticesLocal: () => {},
        isInsideAnyTownPlaza: () => false,
        getTerrainHeight: getCanyonHeight,
        getUrbanProtection: () => 0,
        clearHeightCache: () => {},
        weather: CLEAR_WEATHER,
        biome: 'verdant_forest',
        snowCover: 0,
      },
      {
        skillId: 'flash_cannon',
        skillType: 'steel',
        fromX: 0,
        fromY: 4.6,
        fromZ: 0,
        targetX: 18,
        targetY: 4.5,
        targetZ: 0,
        rawPower: 90,
        heavyImpact: true,
      },
    );

    destruction.tickRecovery(0.9, CLEAR_WEATHER, 'permanent');
    // Middle of the deep valley (x = 9, beam is 7.5m above the valley floor!): MUST be 100% untouched!
    expect(destruction.sampleCraterOffset(9, 0)).toBeCloseTo(0, 4);
    expect(destruction.sampleSurfaceState(9, 0).scorch).toBe(0);
    // Far ridge where the beam actually grazes/impacts the ground (x = 16.5): MUST be carved!
    expect(destruction.sampleCraterOffset(16.5, 0)).toBeLessThan(-0.3);

    particles.dispose();
    destruction.dispose();
  });

  it('carves a real 3D volumetric Surface Nets tunnel with uneven natural rock floor and ZERO floating floor over the ocean', () => {
    const scene = new THREE.Scene();
    const destruction = createWorldDestructionManager3D('test_tunnel');
    const particles = createPhysicalParticleField3D(scene);

    // Coastal mountain ridge: flat y = 1.0m on approach (x <= 4), mountain peaking at y = 7.2m across x in [4..16],
    // dropping straight into DEEP OCEAN (y = -2.5m) for x >= 17!
    const getCoastalMountainHeight = (wx: number) => {
      if (wx <= 4) return 1.0;
      if (wx < 16) {
        const t = (wx - 4) / 12;
        return 1.0 + Math.sin(t * Math.PI) * 6.2;
      }
      if (wx < 17) return 1.0 - (wx - 16) * 3.5;
      return -2.5;
    };

    const tunnels = createTerrainTunnelManager3D({
      root: scene,
      getTerrainHeight: getCoastalMountainHeight,
      particles,
    });

    const res = applySkillToWorldDestruction3D(
      {
        worldDestruction: destruction,
        physicalParticles: particles,
        terrainTunnels: tunnels,
        destructibleProps: new Map(),
        syncDestructiblePropVisual: () => {},
        refreshTerrainVerticesLocal: () => {},
        isInsideAnyTownPlaza: () => false,
        getTerrainHeight: getCoastalMountainHeight,
        getBaseTerrainHeight: getCoastalMountainHeight,
        getUrbanProtection: () => 0,
        clearHeightCache: () => {},
        weather: CLEAR_WEATHER,
        biome: 'verdant_forest',
        snowCover: 0,
      },
      {
        skillId: 'flash_cannon',
        skillType: 'steel',
        fromX: 0,
        fromY: 1.8,
        fromZ: 0,
        targetX: 20,
        targetY: 1.8,
        targetZ: 0,
        rawPower: 90,
        heavyImpact: true,
      },
    );

    expect(res.tunnelCarved).toBe(true);
    expect(res.tunnelThroughHill).toBe(true);
    expect(res.tunnelLengthM).toBeGreaterThan(8.0);
    expect(tunnels.getTunnelCount()).toBe(1);

    // 1. Real 3D uneven natural rock tunnel floor (NOT a flat rigid plank!) + intact mountain roof overhead!
    const floorSamples: number[] = [];
    for (let sx = 7.0; sx <= 13.0; sx += 0.6) {
      const fy = tunnels.sampleWalkableFloor(sx, 0, 1.5);
      expect(fy).not.toBeNull();
      expect(fy!).toBeGreaterThan(-0.6);
      expect(fy!).toBeLessThan(2.6);
      floorSamples.push(fy!);
    }
    const minFloor = Math.min(...floorSamples);
    const maxFloor = Math.max(...floorSamples);
    // Floor MUST be naturally bumpy/uneven rock rather than a perfectly flat 0.000m artificial tube plank!
    expect(maxFloor - minFloor).toBeGreaterThan(0.05);

    // Walking on top of the mountain roof (y=7.0) stays cleanly on the grassy hilltop!
    const roofY = tunnels.sampleWalkableFloor(10, 0, 7.0);
    expect(roofY).not.toBeNull();
    expect(roofY!).toBeGreaterThan(6.4);

    // 2. ZERO floating floor protruding over the ocean (x = 18.5..20, where real terrain is underwater -2.5m)!
    const oceanFloor = tunnels.sampleWalkableFloor(19.0, 0, 1.5);
    expect(oceanFloor === null || oceanFloor < -0.5).toBe(true);

    // 3. Real 3D density-gradient side-wall collision keeps actor inside carved rock cavity
    const p = { x: 10, z: 2.6 };
    expect(tunnels.resolveTunnelWallCollisions(p, 0.54, 1.2)).toBe(true);
    expect(Math.abs(p.z)).toBeLessThan(2.6);

    // 4. Volumetric chunk uniforms pack hole box & toggle overhead cutaway ONLY when solid mountain rock sits above head!
    const payloadOut = tunnels.getPortalUniformPayload({ x: 0, y: 1.0, z: 0 });
    expect(payloadOut.count).toBe(1);
    expect(payloadOut.boxes[0].z).toBeGreaterThan(payloadOut.boxes[0].x + 8);
    expect(payloadOut.cutaway.w).toBe(0);
    const payloadIn = tunnels.getPortalUniformPayload({ x: 10, y: 1.3, z: 0 });
    expect(payloadIn.cutaway.w).toBe(1);

    // 5. Real watertight Surface Nets mesh with `aVoxelCarved` attribute & ZERO floating triangles over the ocean!
    const chunkMesh = tunnels.group.children[0] as THREE.Mesh;
    const pos = chunkMesh.geometry.attributes.position as THREE.BufferAttribute;
    const carvedAttr = chunkMesh.geometry.attributes.aVoxelCarved as THREE.BufferAttribute;
    expect(pos.count).toBeGreaterThan(150);
    expect(carvedAttr).toBeDefined();
    expect(carvedAttr.count).toBe(pos.count);
    let carvedVerts = 0;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      if (carvedAttr.getX(i) > 0.4) carvedVerts++;
      // Over the deep ocean (x >= 18.2), NO mesh vertex may float above water level!
      if (vx >= 18.2) {
        expect(vy).toBeLessThan(0.1);
      }
    }
    expect(carvedVerts).toBeGreaterThan(30);

    tunnels.dispose();
    expect(tunnels.getTunnelCount()).toBe(0);
    particles.dispose();
    destruction.dispose();
  });

  it('uses fixed attack distance for Flash Cannon (click sets direction only) and hits ALL props collided along the full fixed range', () => {
    const scene = new THREE.Scene();
    const destruction = createWorldDestructionManager3D('test_fixed_range');
    const particles = createPhysicalParticleField3D(scene);

    // 1. Clicking 3m away OR 48m away in +X BOTH fire the exact same 20.0m fixed-range Flash Cannon!
    const nearClick = resolveSkillCastTrajectory3D({
      skillId: 'flash_cannon',
      skillType: 'steel',
      fromX: 0,
      fromY: 1.2,
      fromZ: 0,
      aimX: 3.0,
      aimZ: 0,
      scaleBoost: 1.0,
      getTerrainHeight: () => 0.5,
    });
    const farClick = resolveSkillCastTrajectory3D({
      skillId: 'flash_cannon',
      skillType: 'steel',
      fromX: 0,
      fromY: 1.2,
      fromZ: 0,
      aimX: 48.0,
      aimZ: 0,
      scaleBoost: 1.0,
      getTerrainHeight: () => 0.5,
    });
    expect(nearClick.mode).toBe('fixed_line');
    expect(nearClick.rangeM).toBeCloseTo(20.0, 1);
    expect(farClick.rangeM).toBeCloseTo(20.0, 1);
    expect(nearClick.endX).toBeCloseTo(20.0, 1);
    expect(farClick.endX).toBeCloseTo(20.0, 1);

    // Close Combat clamps to short melee reach even when clicking 30m away!
    const meleeClick = resolveSkillCastTrajectory3D({
      skillId: 'close_combat',
      skillType: 'fighting',
      fromX: 0,
      fromY: 1.2,
      fromZ: 0,
      aimX: 30.0,
      aimZ: 0,
      scaleBoost: 1.0,
      getTerrainHeight: () => 0.5,
    });
    expect(meleeClick.mode).toBe('fixed_melee');
    expect(meleeClick.rangeM).toBeLessThanOrEqual(4.65);

    // 2. Place 3 boulders along the 20m beam (at 3.5m, 11.0m, 18.5m), 1 past range (26m), and 1 high on a clifftop (y=8.5m)
    const makeRock = (id: string, x: number, y: number, z: number) => ({
      id,
      kind: 'rock' as const,
      material: 'rock_weathered' as const,
      biome: 'rocky_desert' as const,
      x,
      y,
      z,
      scale: 1,
      width: 1.4,
      height: 1.8,
      colliderRadius: 0.9,
      rootObj: new THREE.Group(),
      baseScaleX: 1,
      baseScaleY: 1,
      baseScaleZ: 1,
    });
    const props = new Map([
      ['rock_near', makeRock('rock_near', 3.5, 0.5, 0.2)],
      ['rock_mid', makeRock('rock_mid', 11.0, 0.5, -0.3)],
      ['rock_far', makeRock('rock_far', 18.5, 0.5, 0.1)],
      ['rock_out_of_range', makeRock('rock_out_of_range', 26.5, 0.5, 0)],
      ['rock_high_cliff', makeRock('rock_high_cliff', 11.0, 8.5, 0)],
    ]);

    applySkillToWorldDestruction3D(
      {
        worldDestruction: destruction,
        physicalParticles: particles,
        destructibleProps: props,
        syncDestructiblePropVisual: () => {},
        refreshTerrainVerticesLocal: () => {},
        isInsideAnyTownPlaza: () => false,
        getTerrainHeight: () => 0.5,
        getBaseTerrainHeight: () => 0.5,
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
        fromY: 1.2,
        fromZ: 0,
        targetX: nearClick.endX,
        targetY: nearClick.endY,
        targetZ: nearClick.endZ,
        rawPower: 85,
        heavyImpact: true,
      },
    );

    // ALL 3 boulders inside the 20m fixed range MUST be damaged!
    expect(destruction.getPropRecord('rock_near')).toBeDefined();
    expect(destruction.getPropRecord('rock_mid')).toBeDefined();
    expect(destruction.getPropRecord('rock_far')).toBeDefined();
    // Out-of-range (26.5m) & high-cliff (y=8.5m) boulders MUST remain completely untouched!
    expect(destruction.getPropRecord('rock_out_of_range')).toBeUndefined();
    expect(destruction.getPropRecord('rock_high_cliff')).toBeUndefined();

    particles.dispose();
    destruction.dispose();
  });

  it('isolates cliff-bottom attacks (Fighting, stamps, snow/water & force fields) from clifftops high overhead and vice versa', () => {
    const scene = new THREE.Scene();
    const destruction = createWorldDestructionManager3D('test_cliff_isolation');
    const particles = createPhysicalParticleField3D(scene);

    // Steep vertical cliff step: cliff bottom (x < 5) at y = 1.0m, high clifftop (x >= 5) at y = 8.0m!
    const getCliffBaseHeight = (wx: number) => (wx < 5 ? 1.0 : 8.0);
    const getCliffLiveHeight = (wx: number, wz: number) => {
      const base = getCliffBaseHeight(wx);
      return base + destruction.sampleCraterOffset(wx, wz, base);
    };

    const accum = createWorldSurfaceAccumulation3D({
      root: scene,
      particles,
      getTerrainHeight: getCliffLiveHeight,
      span: 80,
      segs: 40,
    });

    // Place boulders & trees right on BOTH sides of the cliff step (only ~2m horizontally apart, 7m vertically apart!)
    const makeProp = (
      id: string,
      kind: 'tree' | 'rock',
      x: number,
      y: number,
      z: number,
      height: number,
    ) => ({
      id,
      kind,
      material: kind === 'rock' ? ('rock_weathered' as const) : ('tree_wood' as const),
      biome: 'rocky_desert' as const,
      x,
      y,
      z,
      scale: 1,
      width: 1.5,
      height,
      colliderRadius: 0.9,
      rootObj: new THREE.Group(),
      baseScaleX: 1,
      baseScaleY: 1,
      baseScaleZ: 1,
    });

    const props = new Map([
      ['bottom_rock', makeProp('bottom_rock', 'rock', 4.2, 1.0, 0, 1.6)],
      ['top_rock', makeProp('top_rock', 'rock', 5.8, 8.0, 0, 1.6)],
      ['top_tree', makeProp('top_tree', 'tree', 6.2, 8.0, 0.5, 4.5)],
    ]);

    // 1. Cast Close Combat (`近身战`) at the cliff bottom (x=4, y=1.0)
    applySkillToWorldDestruction3D(
      {
        worldDestruction: destruction,
        physicalParticles: particles,
        surfaceAccumulation: accum,
        destructibleProps: props,
        syncDestructiblePropVisual: () => {},
        refreshTerrainVerticesLocal: () => {},
        isInsideAnyTownPlaza: () => false,
        getTerrainHeight: getCliffLiveHeight,
        getBaseTerrainHeight: getCliffBaseHeight,
        getUrbanProtection: () => 0,
        clearHeightCache: () => {},
        weather: CLEAR_WEATHER,
        biome: 'rocky_desert',
        snowCover: 0,
      },
      {
        skillId: 'close_combat',
        skillType: 'fighting',
        fromX: 1.5,
        fromY: 1.4,
        fromZ: 0,
        targetX: 4.0,
        targetY: 1.4,
        targetZ: 0,
        rawPower: 95,
        heavyImpact: true,
      },
    );

    destruction.tickRecovery(0.8, CLEAR_WEATHER, 'permanent');

    // Cliff-bottom terrain & boulder MUST be affected:
    expect(Math.abs(destruction.sampleCraterOffset(4.0, 0, getCliffBaseHeight(4.0)))).toBeGreaterThan(0.25);
    expect(destruction.getPropRecord('bottom_rock')).toBeDefined();
    expect(destruction.getPropRecord('bottom_rock')!.hp).toBeLessThan(
      destruction.getPropRecord('bottom_rock')!.maxHp,
    );

    // Clifftop terrain (x=6, y=8.0) & clifftop rock/tree MUST be 100% untouched!
    expect(destruction.sampleCraterOffset(6.0, 0, getCliffBaseHeight(6.0))).toBe(0);
    expect(destruction.getPropRecord('top_rock')).toBeUndefined();
    expect(destruction.getPropRecord('top_tree')).toBeUndefined();

    // 2. Cast Blizzard & Hydro Pump & Flamethrower at cliff bottom (x=4, y=1.0):
    //    Surface stamps + 3D snow/water accumulation must stay at cliff bottom and NEVER teleport onto clifftop (x=6, y=8.0)!
    for (const [skillId, skillType] of [
      ['flamethrower', 'fire'],
      ['blizzard', 'ice'],
      ['hydro_pump', 'water'],
    ] as const) {
      applySkillToWorldDestruction3D(
        {
          worldDestruction: destruction,
          physicalParticles: particles,
          surfaceAccumulation: accum,
          destructibleProps: props,
          syncDestructiblePropVisual: () => {},
          refreshTerrainVerticesLocal: () => {},
          isInsideAnyTownPlaza: () => false,
          getTerrainHeight: getCliffLiveHeight,
          getBaseTerrainHeight: getCliffBaseHeight,
          getUrbanProtection: () => 0,
          clearHeightCache: () => {},
          weather: CLEAR_WEATHER,
          biome: 'verdant_forest',
          snowCover: 0,
        },
        {
          skillId,
          skillType,
          fromX: 1.5,
          fromY: 1.4,
          fromZ: 0,
          targetX: 4.0,
          targetY: 1.2,
          targetZ: 0,
          rawPower: 85,
        },
      );
    }

    destruction.tickRecovery(0.8, CLEAR_WEATHER, 'permanent');
    accum.tick(1.0, 1.0, CLEAR_WEATHER, 'permanent');
    accum.syncToTerrain();
    destruction.syncSurfaceMapAround(4.0, 0, true, (wx) => getCliffBaseHeight(wx));

    // Bottom has real wet/snow/water, clifftop (x=6, y=8.0) has EXACTLY 0!
    const bottomSurf = destruction.sampleSurfaceState(4.0, 0, getCliffBaseHeight(4.0));
    const topSurf = destruction.sampleSurfaceState(6.0, 0, getCliffBaseHeight(6.0));
    expect(bottomSurf.scorch + bottomSurf.ice + bottomSurf.wet).toBeGreaterThan(0.3);
    expect(topSurf.scorch).toBe(0);
    expect(topSurf.ice).toBe(0);
    expect(topSurf.wet).toBe(0);

    const bottomAccum = accum.sampleDepthAt(4.0, 0);
    const topAccum = accum.sampleDepthAt(6.0, 0);
    expect(bottomAccum.snow).toBeGreaterThan(0.08);
    expect(bottomAccum.water).toBeGreaterThan(0.03);
    expect(topAccum.snow).toBe(0);
    expect(topAccum.water).toBe(0);

    // 3. Force fields at cliff bottom (sand_tomb vortex at fresh z=12, y=1.0) must NOT pull/push enemies perched on the clifftop!
    particles.clearAll();
    particles.castSkillParticleOperator({
      skillId: 'sand_tomb',
      skillType: 'ground',
      fromX: 1.5,
      fromY: 1.4,
      fromZ: 12.0,
      toX: 4.0,
      toY: 1.0,
      toZ: 12.0,
      power: 80,
      areaMult: 1.2,
    });
    const tickRes = particles.tick({
      dt: 0.05,
      density: 'high',
      windX: 0,
      windZ: 0,
      getHeight: getCliffLiveHeight,
      enemies: [
        { id: 101, x: 2.5, y: 1.0, z: 12.0, radius: 0.7 }, // cliff bottom: MUST be pulled!
        { id: 102, x: 5.8, y: 8.0, z: 12.0, radius: 0.7 }, // clifftop 7m higher: MUST NOT be pulled!
      ],
    });
    expect(tickRes.actorImpulses.some((imp) => imp.enemyId === 101)).toBe(true);
    expect(tickRes.actorImpulses.some((imp) => imp.enemyId === 102)).toBe(false);

    // 4. Reverse direction: casting Close Combat ON TOP of the cliff (x=6.2, y=8.0) must NOT hit a fresh boulder down at the cliff bottom!
    const bottomRock2 = makeProp('bottom_rock_2', 'rock', 4.0, 1.0, 6.0, 1.6);
    const topProps = new Map([['bottom_rock_2', bottomRock2]]);
    applySkillToWorldDestruction3D(
      {
        worldDestruction: destruction,
        physicalParticles: particles,
        surfaceAccumulation: accum,
        destructibleProps: topProps,
        syncDestructiblePropVisual: () => {},
        refreshTerrainVerticesLocal: () => {},
        isInsideAnyTownPlaza: () => false,
        getTerrainHeight: getCliffLiveHeight,
        getBaseTerrainHeight: getCliffBaseHeight,
        getUrbanProtection: () => 0,
        clearHeightCache: () => {},
        weather: CLEAR_WEATHER,
        biome: 'rocky_desert',
        snowCover: 0,
      },
      {
        skillId: 'close_combat',
        skillType: 'fighting',
        fromX: 8.5,
        fromY: 8.4,
        fromZ: 6.0,
        targetX: 6.0,
        targetY: 8.4,
        targetZ: 6.0,
        rawPower: 95,
        heavyImpact: true,
      },
    );
    destruction.tickRecovery(0.8, CLEAR_WEATHER, 'permanent');
    expect(destruction.sampleCraterOffset(4.0, 6.0, getCliffBaseHeight(4.0))).toBe(0);
    expect(destruction.getPropRecord('bottom_rock_2')).toBeUndefined();

    accum.dispose();
    particles.dispose();
    destruction.dispose();
  });

  it('guarantees zero missing ground on merged chunks, 45m tall cliffs, crater refreshes, and camera-angle occlusion cutaway', () => {
    const root = new THREE.Group();
    let craterDropAtBorder = 0;

    // 45m tall steep alpine ridge along x in [4..28] with flat tundra apron for x < 4 and x > 28
    const getAlpineCliffHeight = (wx: number, wz: number) => {
      const ridge =
        wx >= 3 && wx <= 28
          ? Math.min(45, Math.max(0, Math.sin(((wx - 3) / 25) * Math.PI) * 45))
          : 0.5;
      const borderCrater = Math.hypot(wx - 2.0, wz - 0.0) < 4.5 ? craterDropAtBorder : 0;
      return 0.5 + ridge + borderCrater;
    };

    const tunnels = createTerrainTunnelManager3D({
      root,
      getTerrainHeight: getAlpineCliffHeight,
    });

    // 1. First Flash Cannon carves into the 45m tall cliff
    const first = tunnels.tryCarveMountainTunnel({
      fromX: -2,
      fromY: 1.5,
      fromZ: 0,
      targetX: 18,
      targetY: 1.5,
      targetZ: 0,
      radius: 2.3,
      power: 80,
      skillType: 'steel',
      biome: 'sky_glacier',
      skillId: 'flash_cannon',
      maxRangeM: 20,
    });
    expect(first.carved).toBe(true);

    // 2. Second overlapping Flash Cannon triggers chunk merge + low newly-carved voxel count -> MUST NEVER produce an empty 0-triangle chunk!
    tunnels.tryCarveMountainTunnel({
      fromX: -1.6,
      fromY: 1.5,
      fromZ: 0.25,
      targetX: 18.4,
      targetY: 1.5,
      targetZ: 0.25,
      radius: 2.3,
      power: 80,
      skillType: 'steel',
      biome: 'sky_glacier',
      skillId: 'flash_cannon',
      maxRangeM: 20,
    });

    const payload = tunnels.getPortalUniformPayload(null);
    expect(payload.count).toBeGreaterThanOrEqual(1);

    let totalTriangles = 0;
    let maxVertY = -Infinity;
    let minVertY = Infinity;
    tunnels.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        expect(obj.frustumCulled).toBe(false);
        const idx = obj.geometry.getIndex();
        const pos = obj.geometry.getAttribute('position');
        expect(idx?.count ?? 0).toBeGreaterThan(200);
        totalTriangles += (idx?.count ?? 0) / 3;
        if (pos) {
          for (let i = 0; i < pos.count; i++) {
            const y = pos.getY(i);
            if (y > maxVertY) maxVertY = y;
            if (y < minVertY) minVertY = y;
          }
        }
      }
    });
    expect(totalTriangles).toBeGreaterThan(150);
    // 45m tall summit MUST be fully meshed (never cut off at 31m!)
    expect(maxVertY).toBeGreaterThan(42.0);
    expect(minVertY).toBeLessThan(2.0);

    // 3. Deforming the heightfield nearby and calling refreshChunksInBounds keeps chunk heights synced cleanly
    craterDropAtBorder = -1.6;
    tunnels.refreshChunksInBounds({ minX: -4, maxX: 8, minZ: -6, maxZ: 6 });
    const afterRefreshPayload = tunnels.getPortalUniformPayload(null);
    expect(afterRefreshPayload.count).toBe(payload.count);

    // 4. Camera-angle occlusion cutaway:
    //    Put Red inside the carved tunnel (x=8, z=0) on the walkable rock floor
    const floorY = tunnels.sampleWalkableFloor(8.0, 0.0, 1.5);
    expect(floorY).not.toBeNull();
    const actorPos = { x: 8.0, y: floorY!, z: 0.0 };
    expect(tunnels.isActorInsideTunnel(actorPos.x, actorPos.z, actorPos.y)).toBe(true);

    // 4a. Camera looking straight INTO the open tunnel mouth from outside (-3, floorY + 1.0, 0):
    //     Unobstructed line of sight -> cutaway MUST stay OFF (w === 0, 100% solid mountain roof!)
    const clearCamPayload = tunnels.getPortalUniformPayload(actorPos, {
      x: -3.0,
      y: actorPos.y + 1.0,
      z: 0.0,
    });
    expect(clearCamPayload.cutaway.w).toBe(0);

    // 4b. Camera orbiting ABOVE/BEHIND the solid mountain ridge (8, 30, 12):
    //     Solid mountain rock blocks the camera's view of Red -> cutaway activates at Red's chest height!
    const occludedCamPayload = tunnels.getPortalUniformPayload(actorPos, {
      x: 8.0,
      y: 30.0,
      z: 12.0,
    });
    expect(occludedCamPayload.cutaway.w).toBeGreaterThan(0.5);
    expect(occludedCamPayload.cutaway.x).toBeCloseTo(actorPos.x, 3);
    expect(occludedCamPayload.cutaway.y).toBeCloseTo(actorPos.y + 0.9, 2);
    expect(occludedCamPayload.cutaway.z).toBeCloseTo(actorPos.z, 3);

    // 4c. Standing OUTSIDE on top of the 45m ridge right near the chunk -> cutaway MUST stay OFF (zero false hilltop sky hole!)
    const ridgeTopY = getAlpineCliffHeight(15.0, 0.0);
    const outsideHillPayload = tunnels.getPortalUniformPayload(
      { x: 15.0, y: ridgeTopY, z: 0.0 },
      { x: 15.0, y: ridgeTopY - 2.0, z: 12.0 },
    );
    expect(outsideHillPayload.cutaway.w).toBe(0);

    tunnels.dispose();
  });

  it('drives authentic temporary weather shifts (Blizzard/Thunder/Surf/Fire), fires Thunderbolt from Pokémon, strips tree leaves first, and isolates cave-interior attacks from the mountain roof', () => {
    const root = new THREE.Group();

    // 1. Skill-driven weather & atmosphere controller
    const atm = createSkillAtmosphereController3D(root);
    const kind = atm.triggerFromSkill({
      skillId: 'blizzard',
      skillType: 'ice',
      x: 0,
      y: 0,
      z: 0,
      dirX: 1,
      dirZ: 0,
      scaleBoost: 1.2,
    });
    expect(kind).toBe('blizzard');
    // Step into full Blizzard sustain
    for (let i = 0; i < 16; i++) atm.tick(0.05, i * 0.05, { x: 0, y: 1, z: 0 });
    const bliz = atm.getSnapshot();
    expect(bliz.active).toBe(true);
    expect(bliz.dominantKind).toBe('blizzard');
    expect(bliz.snowCoverBoost).toBeGreaterThan(0.75);
    expect(bliz.windSwayBoost).toBeGreaterThan(2.0);
    expect(bliz.fogRangeMult).toBeLessThan(0.45);
    expect(bliz.tempDeltaC).toBeLessThanOrEqual(-12);

    // Naturally clears back to normal weather after storm finishes
    for (let i = 0; i < 140; i++) atm.tick(0.08, 1 + i * 0.08, { x: 0, y: 1, z: 0 });
    expect(atm.getSnapshot().active).toBe(false);
    atm.dispose();

    // 2. Thunderbolt fires directly FROM Pokémon (`from -> to`), while Thunder drops from sky cloud
    const particles = createPhysicalParticleField3D(root as unknown as THREE.Scene);
    const vfx = createPhysicalSkillVfx3D(root, particles, () => 0);
    vfx.castMoveVfx({
      skillId: 'thunderbolt',
      skillType: 'electric',
      from: new THREE.Vector3(0, 1.2, 0),
      to: new THREE.Vector3(14, 1.2, 0),
    });
    let tbMaxY = -Infinity;
    let tbMinX = Infinity;
    let tbMaxX = -Infinity;
    root.traverse((o) => {
      if (o.name === 'PhysicalSkillVfx_lightning_strike') {
        o.traverse((child) => {
          if (child instanceof THREE.Mesh && child.visible) {
            if (child.position.y > tbMaxY) tbMaxY = child.position.y;
            if (child.position.x < tbMinX) tbMinX = child.position.x;
            if (child.position.x > tbMaxX) tbMaxX = child.position.x;
          }
        });
      }
    });
    expect(tbMinX).toBeLessThan(2.5); // Starts right at Pokémon (`from.x = 0`)!
    expect(tbMaxX).toBeGreaterThan(11.0); // Reaches target (`to.x = 14`)!
    expect(tbMaxY).toBeLessThan(5.0); // NOT dropping from a 15m sky pillar!
    vfx.clearAll();

    vfx.castMoveVfx({
      skillId: 'thunder',
      skillType: 'electric',
      from: new THREE.Vector3(0, 1.2, 0),
      to: new THREE.Vector3(10, 1.2, 0),
    });
    let skyMaxY = -Infinity;
    root.traverse((o) => {
      if (o.name === 'PhysicalSkillVfx_lightning_strike') {
        o.traverse((child) => {
          if (child instanceof THREE.Mesh && child.visible && child.position.y > skyMaxY) {
            skyMaxY = child.position.y;
          }
        });
      }
    });
    expect(skyMaxY).toBeGreaterThan(12.0); // True sky bolt from overhead storm cloud!
    vfx.dispose();

    // 3. Progressive 2-stage tree destruction: first strong hit strips LEAVES ONLY (bare trunk remains!), second hit shatters trunk
    const destruction = createWorldDestructionManager3D('progressive_tree_test');
    const hit1 = destruction.damageProp({
      id: 'tree_oak_1',
      kind: 'tree',
      material: 'tree_wood',
      x: 5,
      z: 5,
      scale: 1,
      rawPower: 120,
      skillType: 'fire',
      weather: CLEAR_WEATHER,
    });
    expect(hit1.justDefoliated).toBe(true);
    expect(hit1.justDestroyed).toBe(false);
    expect(hit1.record.leafIntegrity).toBe(0);
    expect(hit1.record.status).not.toBe('destroyed');
    expect(hit1.record.hp).toBeGreaterThan(0);

    const hit2 = destruction.damageProp({
      id: 'tree_oak_1',
      kind: 'tree',
      material: 'tree_wood',
      x: 5,
      z: 5,
      scale: 1,
      rawPower: 120,
      skillType: 'fire',
      weather: CLEAR_WEATHER,
    });
    expect(hit2.justDestroyed).toBe(true);
    expect(hit2.record.status).toBe('destroyed');

    // 4. Cave-interior attack isolation: casting Flamethrower inside a carved mountain cave MUST NOT scorch the mountaintop roof overhead!
    const getHillH = (wx: number) =>
      wx >= 3 && wx <= 24 ? 0.5 + Math.sin(((wx - 3) / 21) * Math.PI) * 14 : 0.5;
    const tunnels = createTerrainTunnelManager3D({ root, getTerrainHeight: getHillH });
    const carved = tunnels.tryCarveMountainTunnel({
      fromX: 0,
      fromY: 1.5,
      fromZ: 0,
      targetX: 20,
      targetY: 1.5,
      targetZ: 0,
      radius: 2.3,
      power: 80,
      skillType: 'steel',
      biome: 'verdant_forest',
      skillId: 'flash_cannon',
      maxRangeM: 20,
    });
    expect(carved.carved).toBe(true);
    const caveFloor = tunnels.sampleWalkableFloor(10, 0, 1.5)!;
    expect(tunnels.isActorInsideTunnel(10, 0, caveFloor)).toBe(true);

    const accum = createWorldSurfaceAccumulation3D({
      root,
      particles,
      getTerrainHeight: getHillH,
      span: 60,
      segs: 32,
    });
    applySkillToWorldDestruction3D(
      {
        worldDestruction: destruction,
        physicalParticles: particles,
        surfaceAccumulation: accum,
        terrainTunnels: tunnels,
        destructibleProps: new Map(),
        syncDestructiblePropVisual: () => {},
        refreshTerrainVerticesLocal: () => {},
        isInsideAnyTownPlaza: () => false,
        getTerrainHeight: getHillH,
        getBaseTerrainHeight: getHillH,
        getUrbanProtection: () => 0,
        clearHeightCache: () => {},
        weather: CLEAR_WEATHER,
        biome: 'verdant_forest',
        snowCover: 0,
      },
      {
        skillId: 'flamethrower',
        skillType: 'fire',
        fromX: 8,
        fromY: caveFloor + 0.8,
        fromZ: 0,
        targetX: 14,
        targetY: caveFloor + 0.8,
        targetZ: 0,
        rawPower: 90,
      },
    );
    const roofAt12 = getHillH(12);
    const roofSurf = destruction.sampleSurfaceState(12, 0, roofAt12);
    expect(roofSurf.scorch).toBe(0);
    expect(destruction.sampleCraterOffset(12, 0, roofAt12)).toBe(0);

    accum.dispose();
    tunnels.dispose();
    particles.dispose();
    destruction.dispose();
  });

  it('tracks moving Pokémon emitters in real time, differentiates environmental weather tiers (including zero-impact moves), and lets Thunderbolt freely target any point', () => {
    // 1. Thunderbolt free target selection (NO forced fixed range lock!)
    const tbClose = resolveSkillCastTrajectory3D({
      skillId: 'thunderbolt',
      skillType: 'electric',
      fromX: 0,
      fromY: 1,
      fromZ: 0,
      aimX: 6,
      aimZ: 0,
      getTerrainHeight: () => 0,
    });
    expect(tbClose.mode).toBe('clamped_aoe');
    expect(tbClose.endX).toBeCloseTo(6, 2);

    const tbFar = resolveSkillCastTrajectory3D({
      skillId: 'thunderbolt',
      skillType: 'electric',
      fromX: 0,
      fromY: 1,
      fromZ: 0,
      aimX: 38,
      aimZ: 0,
      getTerrainHeight: () => 0,
    });
    expect(tbFar.mode).toBe('clamped_aoe');
    expect(tbFar.endX).toBeCloseTo(38, 2);

    // 2. Differentiated 4-tier atmospheric impact: pure physical/focused moves have ZERO weather impact
    expect(resolveSkillAtmosphereProfile3D('close_combat', 'fighting', 120)).toBeNull();
    expect(resolveSkillAtmosphereProfile3D('stone_edge', 'rock', 100)).toBeNull();
    expect(resolveSkillAtmosphereProfile3D('flash_cannon', 'steel', 80)).toBeNull();
    expect(resolveSkillAtmosphereProfile3D('tackle', 'normal', 40)).toBeNull();
    expect(resolveSkillAtmosphereProfile3D('ember', 'fire', 40)).toBeNull();

    const flameProf = resolveSkillAtmosphereProfile3D('flamethrower', 'fire', 90);
    expect(flameProf?.tier).toBe('micro');
    expect(flameProf?.allowWeatherBanner).toBe(false);
    expect(flameProf?.allowCloudCanopy).toBe(false);

    const tbProf = resolveSkillAtmosphereProfile3D('thunderbolt', 'electric', 90);
    expect(tbProf?.tier).toBe('micro');
    expect(tbProf?.allowWeatherBanner).toBe(false);
    expect(tbProf?.particleDensity).toBe(0); // Thunderbolt never spawns fake rain!

    const surfProf = resolveSkillAtmosphereProfile3D('surf', 'water', 90);
    expect(surfProf?.tier).toBe('regional');
    expect(surfProf?.allowCloudCanopy).toBe(false);

    const blizProf = resolveSkillAtmosphereProfile3D('blizzard', 'ice', 110);
    expect(blizProf?.tier).toBe('cataclysm');
    expect(blizProf?.allowWeatherBanner).toBe(true);
    expect(blizProf?.allowCloudCanopy).toBe(true);
    expect(blizProf!.climateScale).toBeGreaterThan(flameProf!.climateScale * 4);

    // 3. Live caster tracking: moving Pokémon carries Flamethrower's nozzle AND Thunderbolt's origin!
    const root = new THREE.Group();
    const particles = createPhysicalParticleField3D(root as unknown as THREE.Scene);
    const vfx = createPhysicalSkillVfx3D(root, particles, () => 0);

    const casterPos = new THREE.Vector3(0, 1.2, 0);
    vfx.castMoveVfx({
      skillId: 'flamethrower',
      skillType: 'fire',
      from: casterPos.clone(),
      to: new THREE.Vector3(0, 1.2, -14),
      getCasterPos: (out) => {
        out.copy(casterPos);
        return true;
      },
    });
    // Move Pokémon 8m sideways while Flamethrower is active -> mouth nozzle moves to X=8, Z=2 - 0.58 (cleanly in front of face!)
    casterPos.set(8.0, 1.2, 2.0);
    vfx.tick(0.05);
    const flameGroup = root.children.find((c) => c.name === 'PhysicalSkillVfx_fire_jet');
    expect(flameGroup).toBeTruthy();
    const flameTube = flameGroup!.children[0] as THREE.Mesh;
    expect(flameTube.position.x).toBeGreaterThan(7.4);
    expect(flameTube.position.x).toBeLessThan(8.2);
    expect(flameTube.position.z).toBeLessThan(1.6); // Offset cleanly in front of mouth (-Z) so it never covers Pokémon's back!
    expect(flameTube.position.z).toBeGreaterThan(1.2);
    vfx.clearAll();

    // 4. Heavy channeled/seismic skills root the Pokémon firmly in place while agile moves allow moving!
    expect(getSkillCastRootDurationSec3D('flash_cannon', 'steel')).toBeGreaterThan(1.2);
    expect(getSkillCastRootDurationSec3D('solar_beam', 'grass')).toBeGreaterThan(1.2);
    expect(getSkillCastRootDurationSec3D('blizzard', 'ice')).toBeGreaterThan(1.0);
    expect(getSkillCastRootDurationSec3D('earthquake', 'ground')).toBeGreaterThan(1.0);
    expect(getSkillCastRootDurationSec3D('flamethrower', 'fire')).toBe(0);
    expect(getSkillCastRootDurationSec3D('thunderbolt', 'electric')).toBe(0);
    expect(getSkillCastRootDurationSec3D('ice_beam', 'ice')).toBe(0);

    // Thunderbolt source follows moving Pokémon while target flash stays pinned on chosen target (15, 1.2, 0)!
    casterPos.set(0, 1.2, 0);
    vfx.castMoveVfx({
      skillId: 'thunderbolt',
      skillType: 'electric',
      from: casterPos.clone(),
      to: new THREE.Vector3(15, 1.2, 0),
      getCasterPos: (out) => {
        out.copy(casterPos);
        return true;
      },
    });
    casterPos.set(0, 1.2, 7.5);
    vfx.tick(0.05);
    const boltGroup = root.children.find((c) => c.name === 'PhysicalSkillVfx_lightning_strike');
    expect(boltGroup).toBeTruthy();
    let maxZ = -Infinity;
    let maxX = -Infinity;
    boltGroup!.traverse((child) => {
      if (child instanceof THREE.Mesh && child.visible) {
        if (child.position.z > maxZ) maxZ = child.position.z;
        if (child.position.x > maxX) maxX = child.position.x;
      }
    });
    expect(maxZ).toBeGreaterThan(6.5); // Source moved to Z=7.5 with Pokémon!
    expect(maxX).toBeGreaterThan(13.5); // Target stayed locked on X=15!

    vfx.dispose();
    particles.dispose();
  });

  it('tears a real 3D volumetric tectonic rift chasm with asymmetric plate shear (uplifted hanging wall + dropped footwall + deep chasm + tilted crust slabs)', () => {
    const root = new THREE.Group();
    const particles = createPhysicalParticleField3D(root as unknown as THREE.Scene);
    const tunnels = createTerrainTunnelManager3D({
      root,
      particles,
      getTerrainHeight: () => 2.0,
    });

    const rift = tunnels.tryCarveTectonicRift({
      x: 0,
      y: 2.0,
      z: 0,
      dirX: 1,
      dirZ: 0,
      radius: 5.2,
      power: 100,
      biome: 'verdant_forest',
      skillId: 'earthquake',
    });

    expect(rift.carved).toBe(true);
    expect(rift.carvedVoxels).toBeGreaterThan(60);
    expect(rift.lengthM).toBeGreaterThan(9.0);
    expect(rift.depthM).toBeGreaterThan(1.8);
    expect(rift.plateStepM).toBeGreaterThan(1.0);

    // Sample across the torn fault zone: verify REAL 3D tearing (uplifted hanging wall > 2.4m, deep chasm < 0.9m)!
    let maxY = -Infinity;
    let minY = Infinity;
    let deepestX = 0;
    let deepestZ = 0;
    for (let sx = -5; sx <= 5; sx += 0.6) {
      for (let sz = -5; sz <= 5; sz += 0.6) {
        const y = tunnels.sampleWalkableFloor(sx, sz, 6.0);
        if (y !== null) {
          if (y > maxY) maxY = y;
          if (y < minY) {
            minY = y;
            deepestX = sx;
            deepestZ = sz;
          }
        }
      }
    }
    expect(maxY).toBeGreaterThan(2.4); // Hanging wall genuinely heaved UP above flat 2.0m ground!
    expect(minY).toBeLessThan(0.95); // Torn chasm genuinely ripped deep below 2.0m ground!

    // 1. Climb-out guarantee: an actor standing at the deepest point of an open-air chasm is NEVER trapped by tunnel wall collision!
    const climbProbe = { x: deepestX + 0.9, z: deepestZ + 0.9 };
    expect(tunnels.resolveTunnelWallCollisions(climbProbe, 0.54, minY)).toBe(false);
    const rimClimbY = tunnels.sampleWalkableFloor(deepestX + 1.8, deepestZ + 1.8, minY);
    expect(rimClimbY).not.toBeNull();
    expect(rimClimbY!).toBeGreaterThan(minY + 0.4);

    // 2. Rock Slide volumetric filling: piling rock rubble onto the deepest chasm point genuinely fills & raises it back to >= 2.0m!
    const filled1 = tunnels.tryFillVoxelMound({ x: deepestX, z: deepestZ, radius: 3.8, height: 1.4 });
    expect(filled1).toBe(true);
    const afterFill1Y = tunnels.sampleWalkableFloor(deepestX, deepestZ, 8.0)!;
    expect(afterFill1Y).toBeGreaterThan(minY + 0.8);
    tunnels.tryFillVoxelMound({ x: deepestX, z: deepestZ, radius: 3.8, height: 1.4 });
    const afterFill2Y = tunnels.sampleWalkableFloor(deepestX, deepestZ, 8.0)!;
    expect(afterFill2Y).toBeGreaterThan(2.0); // Chasm completely filled & mounded above original 2.0m ground!

    // 3. Natural recovery: `+60s` / `tickRecovery` smoothly heals & removes the rift, slabs, and voxel chunk!
    const slabGroup = root.getObjectByName('Tectonic_Rift_Crust_Slabs');
    expect(slabGroup).toBeTruthy();
    expect(slabGroup!.children.length).toBeGreaterThan(0);

    expect(tunnels.tickRecovery(60, { wetness: 0, snowCover: 0 }, 'permanent')).toBe(false);
    expect(tunnels.tickRecovery(60, { wetness: 0, snowCover: 0 }, 'normal')).toBe(true);
    tunnels.tickRecovery(420, { wetness: 0.2, snowCover: 0 }, 'normal');
    expect(slabGroup!.children.length).toBe(0);
    expect(tunnels.getTunnelCount()).toBe(0);
    expect(tunnels.getPortalUniformPayload().count).toBe(0);

    tunnels.dispose();
    particles.dispose();
  });

  it('progressively propagates a 3D tectonic rift outward across tick(dt) and scales opening duration slower for higher intensities', () => {
    const sampleMinDepth = (mgr: ReturnType<typeof createTerrainTunnelManager3D>) => {
      let minY = Infinity;
      for (let sx = -8; sx <= 8; sx += 0.8) {
        for (let sz = -8; sz <= 8; sz += 0.8) {
          const y = mgr.sampleWalkableFloor(sx, sz, 10.0);
          if (y !== null && y < minY) minY = y;
        }
      }
      return 2.0 - minY;
    };

    // Standard 1.0x quake opens progressively over ~1.1s
    const rootA = new THREE.Group();
    const particlesA = createPhysicalParticleField3D(rootA as unknown as THREE.Scene);
    const tunnelsA = createTerrainTunnelManager3D({ root: rootA, particles: particlesA, getTerrainHeight: () => 2.0 });
    tunnelsA.tryCarveTectonicRift({
      x: 0,
      y: 2.0,
      z: 0,
      dirX: 1,
      dirZ: 0,
      radius: 5.2,
      power: 100,
      biome: 'sky_glacier',
      skillId: 'earthquake',
      intensity: 1.0,
      animateOpen: true,
    });
    const initA = sampleMinDepth(tunnelsA);
    const earlyShakeA = tunnelsA.getActiveDeformationShake();
    tunnelsA.tick(0.35, 0.35);
    const earlyA = sampleMinDepth(tunnelsA);
    tunnelsA.tick(0.5, 0.85);
    const midA = sampleMinDepth(tunnelsA);
    const peakShakeA = tunnelsA.getActiveDeformationShake();
    tunnelsA.tick(1.5, 2.35);
    const finalA = sampleMinDepth(tunnelsA);
    const endShakeA = tunnelsA.getActiveDeformationShake();
    // Hairline-crack-first escalation + live synchronized camera shake & FOV punch (subtle start -> strong mid peak -> zero after settle!)
    expect(initA).toBeLessThan(0.08);
    expect(earlyShakeA.shake).toBeGreaterThan(0.05);
    expect(peakShakeA.shake).toBeGreaterThan(earlyShakeA.shake + 0.3);
    expect(peakShakeA.fovPunch).toBeGreaterThan(0.2);
    expect(endShakeA.shake).toBe(0);
    expect(endShakeA.fovPunch).toBe(0);
    expect(earlyA).toBeGreaterThan(initA);
    expect(earlyA).toBeLessThan(finalA * 0.45);
    expect(midA).toBeGreaterThan(earlyA + 0.2);
    expect(finalA).toBeGreaterThan(midA + 0.1);
    expect(finalA).toBeGreaterThan(1.0);

    // High-intensity 4.0x quake unfolds MUCH more slowly in fractional progress over the same 0.85s window (weighty cataclysmic shift!)
    const rootB = new THREE.Group();
    const particlesB = createPhysicalParticleField3D(rootB as unknown as THREE.Scene);
    const tunnelsB = createTerrainTunnelManager3D({ root: rootB, particles: particlesB, getTerrainHeight: () => 2.0 });
    tunnelsB.tryCarveTectonicRift({
      x: 0,
      y: 2.0,
      z: 0,
      dirX: 1,
      dirZ: 0,
      radius: 5.2,
      power: 100,
      biome: 'sky_glacier',
      skillId: 'earthquake',
      intensity: 4.0,
      animateOpen: true,
    });
    tunnelsB.tick(0.85, 0.85);
    const earlyB = sampleMinDepth(tunnelsB);
    tunnelsB.tick(6.0, 6.85);
    const finalB = sampleMinDepth(tunnelsB);
    expect(finalB).toBeGreaterThan(finalA);
    // At t=0.85s, the 4x cataclysm has reached a SMALLER fraction of its final depth than the 1x quake (slower, heavier opening speed!)
    expect(earlyB / Math.max(0.1, finalB)).toBeLessThan(midA / Math.max(0.1, finalA));

    tunnelsA.dispose();
    particlesA.dispose();
    tunnelsB.dispose();
    particlesB.dispose();
  });

  it('never spawns low-altitude dark opaque storm cloud canopies that obstruct the battlefield ground plane', () => {
    const root = new THREE.Group();
    const atm = createSkillAtmosphereController3D(root);
    const focus = { x: 10, y: 2, z: -8 };

    // 1. Check SkillAtmosphereController3D for all cloud-bearing meteorological skills
    const canopySkills: Array<{ id: string; type: 'dragon' | 'electric' | 'flying' | 'ice' | 'ghost' | 'dark' }> = [
      { id: 'draco_meteor', type: 'dragon' },
      { id: 'thunder', type: 'electric' },
      { id: 'hurricane', type: 'flying' },
      { id: 'blizzard', type: 'ice' },
      { id: 'shadow_force', type: 'ghost' },
      { id: 'dark_void', type: 'dark' },
    ];

    for (const sk of canopySkills) {
      atm.clearAll();
      atm.triggerFromSkill({
        skillId: sk.id,
        skillType: sk.type,
        rawPower: 130,
        x: focus.x,
        y: focus.y,
        z: focus.z,
        dirX: 1,
        dirZ: 0,
        scaleBoost: 1.5,
      });
      // Advance into peak sustain
      for (let i = 0; i < 14; i++) atm.tick(0.05, i * 0.05, focus);

      let checkedRimClouds = 0;
      atm.group.traverse((obj) => {
        if (!(obj instanceof THREE.Mesh) || !obj.visible) return;
        if (!obj.name.startsWith('SkillWeather_HighCloudRim_')) return;
        checkedRimClouds += 1;
        const altAboveFocus = obj.position.y - focus.y;
        const radialDist = Math.hypot(obj.position.x - focus.x, obj.position.z - focus.z);
        const mat = obj.material as THREE.MeshLambertMaterial;
        expect(altAboveFocus).toBeGreaterThanOrEqual(SKILL_CLOUD_CANOPY_MIN_ALTITUDE_M - 0.1);
        expect(radialDist).toBeGreaterThanOrEqual(SKILL_CLOUD_CANOPY_MIN_RING_RADIUS_M - 2.0);
        expect(mat.opacity).toBeLessThanOrEqual(SKILL_CLOUD_CANOPY_MAX_OPACITY + 0.01);
        expect(mat.depthWrite).toBe(false);
      });
      expect(checkedRimClouds).toBeGreaterThan(0);
    }
    atm.dispose();

    // 2. Check PhysicalSkillVfx3D sky-lightning moves (`thunder`, `bolt_strike`) & `magma_storm`
    const vfxRoot = new THREE.Group();
    const particles = createPhysicalParticleField3D(vfxRoot as unknown as THREE.Scene);
    const vfx = createPhysicalSkillVfx3D(vfxRoot, particles, () => 2.0);

    for (const sk of [
      { id: 'thunder', type: 'electric' as const },
      { id: 'bolt_strike', type: 'electric' as const },
      { id: 'thunderbolt', type: 'electric' as const },
    ]) {
      vfx.clearAll();
      vfx.castMoveVfx({
        skillId: sk.id,
        skillType: sk.type,
        from: new THREE.Vector3(0, 3.0, 0),
        to: new THREE.Vector3(12, 3.0, 0),
        areaMult: 1.8,
      });
      vfx.tick(0.22);

      vfxRoot.traverse((obj) => {
        if (!(obj instanceof THREE.Mesh) || !obj.visible) return;
        if (!obj.name.includes('HighRimCloud')) return;
        const mat = obj.material as THREE.MeshLambertMaterial;
        const radialFromTarget = Math.hypot(obj.position.x - 12, obj.position.z - 0);
        // Must stay strictly high (>= 24m above groundY=2), open ring (no center plug), airy translucent!
        expect(obj.position.y).toBeGreaterThanOrEqual(26.0);
        expect(radialFromTarget).toBeGreaterThanOrEqual(2.0);
        expect(mat.opacity).toBeLessThanOrEqual(0.36);
        expect(mat.depthWrite).toBe(false);
        expect(obj.userData.pixelStyleAlwaysNative).toBe(true);
      });
    }

    // 3. Verify `synthesis` & `spotlight` sunlit god-rays NEVER become opaque beige vertical pillars
    //    in stylized pixel mode (`pixelStyleAlwaysNative = true`, airy alpha <= 0.16, slender radius, front-side only)!
    vfx.clearAll();
    vfx.castMoveVfx({
      skill: SURVIVOR_SKILLS.synthesis,
      skillId: 'synthesis',
      skillType: 'grass',
      from: new THREE.Vector3(3.2, 2.0, -2.2),
      to: new THREE.Vector3(3.2, 2.0, -2.2),
      areaMult: 1.4,
    });
    vfx.tick(0.95);
    let synthRaysChecked = 0;
    vfxRoot.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh) || !obj.visible) return;
      if (!obj.name.startsWith('CelestialHeal_GodRay_')) return;
      synthRaysChecked += 1;
      const mat = obj.material as THREE.MeshPhongMaterial;
      expect(obj.userData.pixelStyleAlwaysNative).toBe(true);
      expect(mat.depthWrite).toBe(false);
      expect(mat.side).toBe(THREE.FrontSide);
      expect(mat.opacity).toBeLessThanOrEqual(0.14);
      expect(obj.scale.x).toBeLessThanOrEqual(0.75);
    });
    expect(synthRaysChecked).toBeGreaterThan(0);

    // Verify no dark opaque overhead disk blocks the ground during `draco_meteor` or `magma_storm`
    for (const sk of [
      { id: 'draco_meteor', type: 'dragon' as const },
      { id: 'magma_storm', type: 'fire' as const },
    ]) {
      vfx.clearAll();
      vfx.castMoveVfx({
        skillId: sk.id,
        skillType: sk.type,
        from: new THREE.Vector3(0, 3.0, 0),
        to: new THREE.Vector3(10, 2.0, 0),
        areaMult: 1.5,
      });
      vfx.tick(0.35);
      vfxRoot.traverse((obj) => {
        if (!(obj instanceof THREE.Mesh) || !obj.visible) return;
        const mat = obj.material as THREE.Material & { color?: THREE.Color; opacity?: number };
        if (!mat || !mat.color) return;
        const lum = mat.color.r * 0.299 + mat.color.g * 0.587 + mat.color.b * 0.114;
        const isDark = lum < 0.26;
        const isWideHoveringSlab = obj.scale.x >= 2.2 && obj.position.y >= 10 && obj.position.y <= 22;
        if (isDark && isWideHoveringSlab) {
          expect(mat.opacity ?? 1).toBeLessThanOrEqual(0.36);
        }
      });
    }

    vfx.dispose();
    particles.dispose();
  });
});
