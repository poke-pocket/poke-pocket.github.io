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

  it('populates instanced aVel motion streaks, cools FIRE into dark soot smoke, and kicks up bounce dust on hard landings', () => {
    const scene = new THREE.Scene();
    const field = createPhysicalParticleField3D(scene);

    // 1. Fast airborne ELECTRIC sparks populate `aVel` attribute for motion streaks
    field.spawnBurst({
      x: 0,
      y: 2.0,
      z: 0,
      kind: PARTICLE_KIND.ELECTRIC,
      count: 6,
      speedMin: 12,
      speedMax: 16,
      upBias: 1.0,
      dirX: 1,
      dirY: 0,
      dirZ: 0,
      spread: 0.1,
      lifeMin: 1.5,
      lifeMax: 1.5,
    });
    field.tick({ dt: 0.02, density: 'high', windX: 0, windZ: 0, getHeight: () => 0 });
    const geo = field.mesh.geometry as THREE.InstancedBufferGeometry;
    const velAttr = geo.getAttribute('aVel') as THREE.InstancedBufferAttribute;
    expect(velAttr).toBeDefined();
    const speed0 = Math.hypot(velAttr.array[0], velAttr.array[1], velAttr.array[2]);
    expect(speed0).toBeGreaterThan(5.0);
    // Partial GPU buffer upload range must tightly bound active instances (never uploading all 7,000 unused slots!)
    expect(velAttr.updateRanges.length).toBe(1);
    expect(velAttr.updateRanges[0].start).toBe(0);
    expect(velAttr.updateRanges[0].count).toBe(geo.instanceCount * 3);
    expect(velAttr.updateRanges[0].count).toBeLessThan(100);

    // 2. Blackbody thermal cooling: FIRE starts incandescent (high emissive, warm bright) and cools to dark soot smoke near end of life
    field.clearAll();
    field.spawnBurst({
      x: 0,
      y: 1.5,
      z: 0,
      kind: PARTICLE_KIND.FIRE,
      count: 4,
      speedMin: 0.2,
      speedMax: 0.3,
      upBias: 0.5,
      lifeMin: 1.0,
      lifeMax: 1.0,
      colorHex: 0xff6b1a,
    });
    field.tick({ dt: 0.05, density: 'high', windX: 0, windZ: 0, getHeight: () => 0 });
    const specAttr = geo.getAttribute('aSpec') as THREE.InstancedBufferAttribute;
    const colAttr = geo.getAttribute('aColor') as THREE.InstancedBufferAttribute;
    const earlyEmissive = specAttr.array[1];
    const earlyShape = specAttr.array[2];
    const earlyR = colAttr.array[0];
    expect(earlyShape).toBe(4.0); // Volumetric licking flame tongue shape
    expect(earlyEmissive).toBeGreaterThan(0.8);
    expect(earlyR).toBeGreaterThan(0.85);

    for (let i = 0; i < 18; i++) {
      field.tick({ dt: 0.05, density: 'high', windX: 0, windZ: 0, getHeight: () => 0 });
    }
    const lateEmissive = specAttr.array[1];
    const lateR = colAttr.array[0];
    expect(lateEmissive).toBeLessThan(earlyEmissive * 0.5);
    expect(lateR).toBeLessThan(earlyR * 0.65);

    // 3. Hard-landing ROCK particle spawns a secondary ground micro-dust puff on terrain collision
    field.clearAll();
    field.spawnBurst({
      x: 0,
      y: 0.25,
      z: 0,
      kind: PARTICLE_KIND.ROCK,
      count: 2,
      speedMin: 10,
      speedMax: 11,
      upBias: -9.5,
      dirX: 0,
      dirY: -1,
      dirZ: 0,
      spread: 0.01,
      radiusMin: 0.14,
      radiusMax: 0.14,
      lifeMin: 2.0,
      lifeMax: 2.0,
    });
    // Advance past age > 0.06 while falling downward to hit ground hard
    field.tick({ dt: 0.04, density: 'high', windX: 0, windZ: 0, getHeight: () => -10 });
    field.tick({ dt: 0.04, density: 'high', windX: 0, windZ: 0, getHeight: () => -10 });
    expect(field.getActiveCount()).toBe(2);
    // Now ground meets the falling rocks hard -> spawns micro-dust puffs!
    field.tick({ dt: 0.04, density: 'high', windX: 0, windZ: 0, getHeight: () => 2.0 });
    field.tick({ dt: 0.02, density: 'high', windX: 0, windZ: 0, getHeight: () => 2.0 });
    expect(field.getActiveCount()).toBeGreaterThan(2);

    field.dispose();
  });
});
