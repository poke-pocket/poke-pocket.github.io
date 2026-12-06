import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createPhysicalParticleField3D } from './physicalParticleField3D';
import { createTerrainTunnelManager3D } from './terrainTunnelCarve3D';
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

  it('bores a real walkable through-hill 3D mountain tunnel with Flash Cannon without poking above the hilltop', () => {
    const scene = new THREE.Scene();
    const destruction = createWorldDestructionManager3D('test_tunnel');
    const particles = createPhysicalParticleField3D(scene);

    // Smooth hill ridge peaking at y = 7.0m across x in [5..17], flat y = 1.0m outside!
    const getHillRidgeHeight = (wx: number) => {
      if (wx <= 5 || wx >= 17) return 1.0;
      const t = (wx - 5) / 12;
      return 1.0 + Math.sin(t * Math.PI) * 6.0;
    };

    const tunnels = createTerrainTunnelManager3D({
      root: scene,
      getTerrainHeight: getHillRidgeHeight,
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
        getTerrainHeight: getHillRidgeHeight,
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
        fromY: 1.65,
        fromZ: 0,
        targetX: 11,
        targetY: getHillRidgeHeight(11),
        targetZ: 0,
        rawPower: 90,
        heavyImpact: true,
      },
    );

    expect(res.tunnelCarved).toBe(true);
    expect(res.tunnelThroughHill).toBe(true);
    expect(res.tunnelLengthM).toBeGreaterThan(7.5);
    expect(tunnels.getTunnelCount()).toBe(1);

    // 1. Walkable tunnel floor vs hilltop roof separation
    const insideFloor = tunnels.sampleWalkableFloor(11, 0, 1.05);
    expect(insideFloor).not.toBeNull();
    expect(insideFloor!).toBeCloseTo(1.0, 1);
    // Walking on top of the mountain roof (y=7.0) stays on the hilltop!
    expect(tunnels.sampleWalkableFloor(11, 0, 6.8)).toBeNull();

    // 2. Side-wall collision keeps walking player inside tunnel bore
    const p = { x: 11, z: 2.3 };
    expect(tunnels.resolveTunnelWallCollisions(p, 0.54, 1.05)).toBe(true);
    expect(Math.abs(p.z)).toBeLessThan(2.0);

    // 3. Portal uniforms pack BOTH entry & exit mouths and toggle roof cutaway when inside tunnel
    const payloadOut = tunnels.getPortalUniformPayload({ x: 0, y: 1.0, z: 0 });
    expect(payloadOut.count).toBe(2);
    expect(payloadOut.cutaway.w).toBe(0);
    const payloadIn = tunnels.getPortalUniformPayload({ x: 11, y: 1.05, z: 0 });
    expect(payloadIn.cutaway.w).toBe(1);

    // 4. Zero poke-through: interior tunnel liner vertices in the mountain stay strictly below the hill surface!
    const linerMesh = tunnels.group.children[0] as THREE.Mesh;
    const pos = linerMesh.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      if (vx > 7 && vx < 15) {
        expect(vy).toBeLessThanOrEqual(getHillRidgeHeight(vx));
      }
    }

    tunnels.dispose();
    expect(tunnels.getTunnelCount()).toBe(0);
    particles.dispose();
    destruction.dispose();
  });
});
