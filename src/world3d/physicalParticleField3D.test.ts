import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import {
  createPhysicalParticleField3D,
  PARTICLE_KIND,
} from './physicalParticleField3D';

describe('PhysicalParticleField3D — Real Matter Physics, Force Fields & Elemental Emergence', () => {
  it('settles shattered boulder debris on terrain and lets Psychic skills grab & hurl real rocks at enemies', () => {
    const scene = new THREE.Scene();
    const field = createPhysicalParticleField3D(scene);

    field.spawnBoulderShatter({
      x: 0,
      y: 0.2,
      z: 0,
      scale: 1.2,
      biome: 'verdant_forest',
    });
    expect(field.getActiveCount()).toBeGreaterThanOrEqual(0);

    // Let rock chunks fall & settle onto flat terrain (y = 0)
    for (let step = 0; step < 50; step++) {
      field.tick({
        dt: 0.04,
        density: 'high',
        windX: 0,
        windZ: 0,
        getHeight: () => 0,
      });
    }
    expect(field.getSettledDebrisCount()).toBeGreaterThan(10);

    // Cast Psychic skill near settled debris -> grabs real boulders from ground & launches toward enemy!
    const castRes = field.castSkillParticleOperator({
      skillType: 'psychic',
      fromX: 0,
      fromY: 0,
      fromZ: 0,
      toX: 6,
      toY: 0.5,
      toZ: 0,
      power: 50,
      ownerFollowerId: 'p1',
    });
    expect(castRes.grabbedDebris).toBeGreaterThan(10);
    expect(castRes.fieldKind).toBe('telekinesis');

    // Advance past phase-1 lift (0.38s) into phase-2 launch -> real particles physically strike the enemy!
    let totalHits = 0;
    for (let step = 0; step < 30; step++) {
      const res = field.tick({
        dt: 0.035,
        density: 'high',
        windX: 0,
        windZ: 0,
        getHeight: () => 0,
        enemies: [{ id: 42, x: 6, y: 0, z: 0, radius: 1.2 }],
      });
      totalHits += res.hits.length;
    }
    expect(totalHits).toBeGreaterThan(0);

    field.dispose();
  });

  it('produces emergent Fire Tornado (Wind + Fire), Steam Burst (Fire + Water) and Flash Freeze (Ice + Water)', () => {
    const scene = new THREE.Scene();
    const field = createPhysicalParticleField3D(scene);

    // 1. Seed burning flames + cast Flying Vortex -> emergent Fire Tornado!
    field.spawnBurst({
      x: 2,
      y: 0.5,
      z: 0,
      kind: PARTICLE_KIND.FIRE,
      count: 18,
      speedMin: 0.2,
      speedMax: 1.0,
      upBias: 0.5,
      lifeMin: 2.0,
      lifeMax: 3.0,
    });
    field.castSkillParticleOperator({
      skillId: 'twister',
      skillType: 'flying',
      fromX: 0,
      fromY: 0,
      fromZ: 0,
      toX: 2.2,
      toY: 0,
      toZ: 0,
      power: 45,
    });

    let sawFireTornado = false;
    for (let i = 0; i < 16; i++) {
      const res = field.tick({
        dt: 0.03,
        density: 'high',
        windX: 0,
        windZ: 0,
        getHeight: () => 0,
      });
      if (res.reactions.some((r) => r.kind === 'fire_tornado')) {
        sawFireTornado = true;
      }
    }
    expect(sawFireTornado).toBe(true);

    // 2. Collide Fire + Water in same cell -> Steam Vaporization!
    field.clearAll();
    field.spawnBurst({
      x: 0,
      y: 1,
      z: 0,
      kind: PARTICLE_KIND.FIRE,
      count: 12,
      speedMin: 0.1,
      speedMax: 0.3,
      upBias: 0.1,
      lifeMin: 2.0,
      lifeMax: 2.5,
    });
    field.spawnBurst({
      x: 0,
      y: 1,
      z: 0,
      kind: PARTICLE_KIND.WATER,
      count: 12,
      speedMin: 0.1,
      speedMax: 0.3,
      upBias: 0.1,
      lifeMin: 2.0,
      lifeMax: 2.5,
    });
    const steamTick = field.tick({
      dt: 0.02,
      density: 'high',
      windX: 0,
      windZ: 0,
      getHeight: () => 0,
    });
    expect(steamTick.reactions.some((r) => r.kind === 'steam_burst')).toBe(true);

    // 3. Ice Freeze Wave over Water droplets -> Flash Freeze into Ice shards!
    field.clearAll();
    field.spawnBurst({
      x: 5,
      y: 0.4,
      z: 0,
      kind: PARTICLE_KIND.WATER,
      count: 14,
      speedMin: 0.1,
      speedMax: 0.4,
      upBias: 0.2,
      lifeMin: 3.0,
      lifeMax: 4.0,
    });
    field.castSkillParticleOperator({
      skillType: 'ice',
      fromX: 0,
      fromY: 0.5,
      fromZ: 0,
      toX: 5,
      toY: 0.4,
      toZ: 0,
      power: 45,
    });
    const freezeTick = field.tick({
      dt: 0.03,
      density: 'high',
      windX: 0,
      windZ: 0,
      getHeight: () => 0,
    });
    expect(freezeTick.reactions.some((r) => r.kind === 'flash_freeze')).toBe(true);

    field.dispose();
  });
});
