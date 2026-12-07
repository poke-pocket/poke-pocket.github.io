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
import { resolveMoveCasterMotion3D, resolveMoveStyleProfile3D } from './moveVisualSignature3D';
import { applySkillToWorldDestruction3D, resolveSkillLandformProfile3D } from './worldSkillInteraction3D';
import { createWorldSurfaceAccumulation3D } from './worldSurfaceAccumulation3D';
import { createWorldDestructionManager3D } from './worldDestructionState3D';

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

  it('strictly separates hammer moves vs hammer-free stomps, V-Create vs Bolt Strike, and parameterized Electric arcs & caster zones', () => {
    // Non-hammer stomps/slams MUST NOT use giant hammer (`anvil_slam`)
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.bulldoze).subStyle).toBe('seismic_stomp');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.body_slam).subStyle).toBe('seismic_stomp');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.high_horsepower).subStyle).toBe('seismic_stomp');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.headlong_rush).subStyle).toBe('seismic_stomp');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.supercell_slam).subStyle).toBe('seismic_stomp');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.icicle_crash).subStyle).toBe('seismic_stomp');
    // Only true hammer/club moves keep `anvil_slam`
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.gigaton_hammer).subStyle).toBe('anvil_slam');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.ice_hammer).subStyle).toBe('anvil_slam');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.bone_club).subStyle).toBe('anvil_slam');

    // ONLY `v_create` uses the literal "V" emblem!
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.v_create).subStyle).toBe('v_emblem_dive');
    const boltStrike = resolveMoveStyleProfile3D(SURVIVOR_SKILLS.bolt_strike);
    expect(boltStrike.subStyle).toBe('sky_lightning_strike');
    expect(resolveMoveCasterMotion3D(SURVIVOR_SKILLS.bolt_strike)).toBe('none');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.catastropika).subStyle).toBe('comet_dash');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.dragon_ascent).subStyle).toBe('comet_dash');

    // Caster-anchored / following Electric zones & distinct per-move arc thickness/colors
    const electroweb = resolveMoveStyleProfile3D(SURVIVOR_SKILLS.electroweb);
    const discharge = resolveMoveStyleProfile3D(SURVIVOR_SKILLS.discharge);
    const electricTerrain = resolveMoveStyleProfile3D(SURVIVOR_SKILLS.electric_terrain);
    const thunderShock = resolveMoveStyleProfile3D(SURVIVOR_SKILLS.thunder_shock);
    const thunderbolt = resolveMoveStyleProfile3D(SURVIVOR_SKILLS.thunderbolt);

    expect(electroweb.subStyle).toBe('electric_web_field');
    expect(electroweb.anchorMode).toBe('caster_follow');
    expect(discharge.subStyle).toBe('electric_arc_nova');
    expect(discharge.anchorMode).toBe('caster_follow');
    expect(electricTerrain.subStyle).toBe('electric_web_field');
    expect(electricTerrain.anchorMode).toBe('caster_fixed');

    // Per-move arc thickness & colors MUST vary authentically by move personality
    expect(electroweb.electricArc!.thickness).toBeLessThan(thunderShock.electricArc!.thickness);
    expect(thunderShock.electricArc!.thickness).toBeLessThan(discharge.electricArc!.thickness);
    expect(discharge.electricArc!.thickness).toBeLessThan(boltStrike.electricArc!.thickness);
    expect(thunderbolt.electricArc!.haloHex).not.toBe(boltStrike.electricArc!.haloHex);
    expect(electroweb.electricArc!.haloHex).not.toBe(thunderbolt.electricArc!.haloHex);
  });

  it('deposits walkable 3D sand dunes & glossy 3D mud bogs from Ground moves and converts sand+water into mud', () => {
    const scene = new THREE.Scene();
    const particles = createPhysicalParticleField3D(scene);
    const accum = createWorldSurfaceAccumulation3D({
      root: scene,
      particles,
      getTerrainHeight: () => 0,
      span: 40,
      segs: 40,
    });
    const destr = createWorldDestructionManager3D();
    const weather = { weatherKind: 'clear' as const, wetness: 0, snowCover: 0, heatDry: 0.2, tempC: 24 };

    const impactCtx = {
      worldDestruction: destr,
      physicalParticles: particles,
      surfaceAccumulation: accum,
      destructibleProps: new Map(),
      syncDestructiblePropVisual: () => {},
      refreshTerrainVerticesLocal: () => {},
      isInsideAnyTownPlaza: () => false,
      getTerrainHeight: () => 0,
      getBaseTerrainHeight: () => 0,
      getUrbanProtection: () => 0,
      clearHeightCache: () => {},
      weather,
      biome: 'verdant_forest' as const,
      snowCover: 0,
    };

    // Sand moves deposit real 3D walkable golden sand dunes (NO Earthquake fissures!)
    const sandRes = applySkillToWorldDestruction3D(impactCtx, {
      skillId: 'sandsear_storm',
      skillType: 'ground',
      fromX: 0,
      fromY: 0.6,
      fromZ: 6,
      targetX: 0,
      targetY: 0,
      targetZ: 0,
      rawPower: 100,
    });
    expect(sandRes.accumulatedKind).toBe('sand');
    expect(sandRes.craterCarved).toBe(false);
    // Advance accumulation animation so the sand dune settles
    for (let i = 0; i < 20; i++) accum.tick(0.1, i * 0.1, weather, 'permanent');
    expect(accum.sampleDepthAt(0, 0).sand).toBeGreaterThan(0.1);
    expect(accum.sampleWalkableSnowOffset(0, 0)).toBeGreaterThan(0.05);

    // Water hitting the sand dune converts sand into a real 3D mud bog!
    const wetRes = applySkillToWorldDestruction3D(impactCtx, {
      skillId: 'water_gun',
      skillType: 'water',
      fromX: 0,
      fromY: 0.6,
      fromZ: 6,
      targetX: 0,
      targetY: 0,
      targetZ: 0,
      rawPower: 60,
    });
    expect(wetRes.mudFromSand).toBe(true);
    for (let i = 0; i < 20; i++) accum.tick(0.1, 2 + i * 0.1, weather, 'permanent');
    expect(accum.sampleDepthAt(0, 0).mud).toBeGreaterThan(0.02);

    // Direct Mud moves (`mud_bomb`, `mud_sport`) deposit glistening 3D mud bogs without cracking earth!
    const mudRes = applySkillToWorldDestruction3D(impactCtx, {
      skillId: 'mud_bomb',
      skillType: 'ground',
      fromX: 8,
      fromY: 0.6,
      fromZ: 8,
      targetX: 8,
      targetY: 0,
      targetZ: 4,
      rawPower: 65,
    });
    expect(mudRes.accumulatedKind).toBe('mud');
    expect(mudRes.craterCarved).toBe(false);
    for (let i = 0; i < 20; i++) accum.tick(0.1, 4 + i * 0.1, weather, 'permanent');
    expect(accum.sampleDepthAt(8, 4).mud).toBeGreaterThan(0.03);

    // Fire hitting mud steams & dries it!
    const dryRes = applySkillToWorldDestruction3D(impactCtx, {
      skillId: 'flamethrower',
      skillType: 'fire',
      fromX: 8,
      fromY: 0.6,
      fromZ: 8,
      targetX: 8,
      targetY: 0,
      targetZ: 4,
      rawPower: 90,
    });
    expect(dryRes.driedMud).toBe(true);

    accum.dispose();
    particles.dispose();
  });
});
