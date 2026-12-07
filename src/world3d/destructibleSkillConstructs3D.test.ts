import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { SURVIVOR_SKILLS } from '../data/survivorsTactics';
import { createPhysicalParticleField3D } from './physicalParticleField3D';
import {
  createDestructibleSkillConstructManager3D,
  createSculptedCraggyRockGeometry,
  createSculptedCrystalSpireGeometry,
  resolveSkillConstructSpec3D,
} from './destructibleSkillConstructs3D';
import { resolveMoveStyleProfile3D } from './moveVisualSignature3D';
import { resolveSkillLandformProfile3D } from './worldSkillInteraction3D';

describe('DestructibleSkillConstructs3D & 18-Type Authentic Projectile/Landform Routing', () => {
  it('builds rich multi-ring vertex-colored sculpted crystal & craggy rock meshes (not primitive cones)', () => {
    const crystal = createSculptedCrystalSpireGeometry({ seed: 1.5, sides: 7 });
    const rock = createSculptedCraggyRockGeometry({ seed: 3.1, sides: 8 });
    expect(crystal.getAttribute('position').count).toBeGreaterThanOrEqual(120);
    expect(crystal.getAttribute('color').count).toBe(crystal.getAttribute('position').count);
    expect(rock.getAttribute('position').count).toBeGreaterThanOrEqual(140);
    expect(rock.getAttribute('color').count).toBe(rock.getAttribute('position').count);
    crystal.dispose();
    rock.dispose();
  });

  it('spawns low-hardness colliding ice spires & stone spikes that block actors, shatter on bumps or skill hits, and naturally fade', () => {
    const scene = new THREE.Scene();
    const particles = createPhysicalParticleField3D(scene);
    const mgr = createDestructibleSkillConstructManager3D(scene, particles);

    // Ice spires are fragile (low default hardness) while Rock Tomb barriers are slightly sturdier
    const iceSpec = resolveSkillConstructSpec3D({ skillId: 'icicle_spear', skillType: 'ice', rawPower: 75 });
    const tombSpec = resolveSkillConstructSpec3D({ skillId: 'rock_tomb', skillType: 'rock', rawPower: 60 });
    expect(iceSpec?.kind).toBe('ice_spire');
    expect(iceSpec?.hp).toBeLessThanOrEqual(32);
    expect(tombSpec?.kind).toBe('stone_spike');
    expect(tombSpec?.hp).toBeGreaterThan(iceSpec!.hp);
    expect(tombSpec?.hp).toBeLessThanOrEqual(80);

    // Spawn sculpted ice spires around (0, 0)
    const spawned = mgr.spawnForSkill({
      skillId: 'icicle_crash',
      skillType: 'ice',
      rawPower: 85,
      fromX: 0,
      fromZ: 6,
      targetX: 0,
      targetZ: 0,
      getGroundY: () => 0,
    });
    expect(spawned).toBeGreaterThanOrEqual(3);
    expect(mgr.getActiveCount()).toBe(spawned);

    // Step eruption so spires are live and past the 0.14s spawn grace window
    for (let i = 0; i < 6; i++) mgr.tick(0.05, () => 0, 22);

    // Probe collision against one spire & bump it until it shatters cleanly!
    const container = scene.children.find((c) => c.name === 'destructibleSkillConstructs3D')!;
    const firstSpire = container.children[0];
    const probePos = { x: firstSpire.position.x + 0.15, z: firstSpire.position.z + 0.1 };
    const col1 = mgr.resolveCollisions(probePos, 0.7, 0.2, { damageOnBump: 18, impactSpeed: 5.5 });
    expect(col1.hit).toBe(true);
    // High-speed bump or 2nd bump breaks fragile ice spire cleanly into tumbling shards
    if (col1.shatteredCount === 0) {
      mgr.tick(0.3, () => 0, 22);
      const col2 = mgr.resolveCollisions(
        { x: firstSpire.position.x + 0.1, z: firstSpire.position.z },
        0.7,
        0.2,
        { damageOnBump: 18 },
      );
      expect(col2.shatteredCount).toBeGreaterThanOrEqual(1);
    }
    expect(mgr.getShardCount()).toBeGreaterThan(0);

    // Any skill hit cleanly shatters remaining constructs in radius
    const brokenBySkill = mgr.applySkillDamage({
      x: 0,
      z: 0,
      radius: 5.5,
      damage: 45,
      skillType: 'fire',
    });
    expect(brokenBySkill).toBeGreaterThanOrEqual(1);
    expect(mgr.getActiveCount()).toBe(0);

    // Shattered shard chunks bounce, settle, and fade away cleanly with zero leaked meshes!
    for (let i = 0; i < 95; i++) mgr.tick(0.05, () => 0, 22);
    expect(mgr.getShardCount()).toBe(0);
    expect(container.children.length).toBe(0);

    mgr.dispose();
    particles.dispose();
  });

  it('routes icicle_spear, thousand_arrows, glacial_lance, rock_blast & ground moves to authentic projectiles/landforms (no Earthquake fissures for arrows)', () => {
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.icicle_spear).subStyle).toBe('star_volley');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.thousand_arrows).subStyle).toBe('star_volley');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.thousand_waves).subStyle).toBe('abyssal_pulse');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.precipice_blades).subStyle).toBe('blade_cleave');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.sandsear_storm).subStyle).toBe('elemental_heat_sweep');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.glacial_lance).subStyle).toBe('drill_horn');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.rock_blast).subStyle).toBe('gunk_boulder');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.bonemerang).subStyle).toBe('leaf_boomerang');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.water_shuriken).subStyle).toBe('star_volley');

    const clearWeather = {
      weatherKind: 'clear' as const,
      wetness: 0,
      snowCover: 0,
      heatDry: 0.2,
      tempC: 22,
    };

    // Non-quake ground moves MUST NOT carve tectonic_quake Earthquake canyons!
    const arrowLandform = resolveSkillLandformProfile3D({
      skillId: 'thousand_arrows',
      skillType: 'ground',
      rawPower: 90,
      soilEffectiveDamage: 120,
      areaMult: 1.0,
      heavyImpact: true,
      weather: clearWeather,
    });
    expect(arrowLandform?.kind).not.toBe('tectonic_quake');

    const sandstormLandform = resolveSkillLandformProfile3D({
      skillId: 'sandsear_storm',
      skillType: 'ground',
      rawPower: 100,
      soilEffectiveDamage: 120,
      areaMult: 1.0,
      heavyImpact: true,
      weather: clearWeather,
    });
    expect(sandstormLandform).toBeNull();

    // True Earthquake still produces tectonic_quake!
    const eqLandform = resolveSkillLandformProfile3D({
      skillId: 'earthquake',
      skillType: 'ground',
      rawPower: 100,
      soilEffectiveDamage: 120,
      areaMult: 1.0,
      heavyImpact: true,
      weather: clearWeather,
    });
    expect(eqLandform?.kind).toBe('tectonic_quake');
  });
});
