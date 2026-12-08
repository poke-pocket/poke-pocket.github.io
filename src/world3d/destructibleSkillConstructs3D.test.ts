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
import {
  resolveMoveCasterMotion3D,
  resolveMoveStyleProfile3D,
  resolveSkillEntityLabelsZh,
} from './moveVisualSignature3D';
import { createPhysicalSkillVfx3D, resolveSkillVfxArchetype3D } from './physicalSkillVfx3D';
import { applySkillToWorldDestruction3D, resolveSkillLandformProfile3D } from './worldSkillInteraction3D';
import { createWorldSurfaceAccumulation3D } from './worldSurfaceAccumulation3D';
import { createWorldDestructionManager3D } from './worldDestructionState3D';
import { createBranchingLightningTree3D, writeFractalLightningBolt } from './fractalLightning3D';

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
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.dragon_ascent).subStyle).toBe('aerial_dive_plunge');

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

  it('builds fractal multi-tier branching lightning trees, invokes shatter SFX callback on ice/stone break, and keeps glacial_lance free of slash_gouge', () => {
    // 1. Fractal midpoint-displacement bolt + multi-tier branching tree (trunk + primary core/halo forks + sub-twigs!)
    const scene = new THREE.Scene();
    const geos: THREE.BufferGeometry[] = [];
    const allocBoltGeo = (n: number) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 5 * 3), 3));
      geos.push(g);
      return g;
    };
    let updates = 0;
    const tree = createBranchingLightningTree3D({
      group: new THREE.Group(),
      allocBoltGeo,
      updateBoltGeo: () => {
        updates++;
      },
      coreMat: new THREE.MeshBasicMaterial(),
      haloMat: new THREE.MeshBasicMaterial(),
      trunkVerts: 17,
      forkCount: 6,
      forkVerts: 7,
      subTwigsPerFork: 2,
      twigVerts: 5,
    });
    tree.rebuild(new THREE.Vector3(0, 14, 0), new THREE.Vector3(0, 0, 0), {
      seed: 42.5,
      baseCoreRadius: 0.12,
      haloRatio: 2.2,
      jaggedAmp: 1.5,
      taperMode: 'sky_down',
    });
    // Trunk (2) + 6 primary forks * 2 (12) + up to 12 sub-twigs >= 18 geometry updates!
    expect(updates).toBeGreaterThanOrEqual(18);
    expect(geos.length).toBe(2 + 6 * 2 + 6 * 2);

    const pts = Array.from({ length: 17 }, () => new THREE.Vector3());
    const cr = new Array<number>(17).fill(0);
    const hr = new Array<number>(17).fill(0);
    writeFractalLightningBolt(pts, cr, hr, new THREE.Vector3(0, 12, 0), new THREE.Vector3(0, 0, 0), {
      seed: 7.3,
      baseCoreRadius: 0.1,
      haloRatio: 2.2,
      jaggedAmp: 1.4,
      taperMode: 'sky_down',
    });
    // Mid-bolt vertices deviate sharply off the straight vertical line!
    const lateralDev = pts.slice(1, -1).reduce((acc, p) => acc + Math.hypot(p.x, p.z), 0);
    expect(lateralDev).toBeGreaterThan(2.5);
    for (const g of geos) g.dispose();

    // 2. Ice & Stone shatter callback fires cleanly when constructs shatter!
    const shatterEvents: { kind: string; intensity: number }[] = [];
    const particles = createPhysicalParticleField3D(scene);
    const mgr = createDestructibleSkillConstructManager3D(scene, particles, {
      onShatter: (kind, intensity) => shatterEvents.push({ kind, intensity }),
    });
    mgr.spawnForSkill({
      skillId: 'icicle_spear',
      skillType: 'ice',
      rawPower: 75,
      fromX: 0,
      fromZ: 6,
      targetX: 0,
      targetZ: 0,
      getGroundY: () => 0,
    });
    mgr.spawnForSkill({
      skillId: 'stone_edge',
      skillType: 'rock',
      rawPower: 100,
      fromX: 8,
      fromZ: 6,
      targetX: 8,
      targetZ: 0,
      getGroundY: () => 0,
    });
    for (let i = 0; i < 6; i++) mgr.tick(0.05, () => 0, 22);
    mgr.applySkillDamage({ x: 0, z: 0, radius: 5, damage: 60, skillType: 'fire' });
    mgr.applySkillDamage({ x: 8, z: 0, radius: 5, damage: 120, skillType: 'fighting' });
    expect(shatterEvents.some((e) => e.kind === 'ice_spire')).toBe(true);
    expect(shatterEvents.some((e) => e.kind === 'stone_spike')).toBe(true);
    mgr.dispose();
    particles.dispose();

    // 3. `glacial_lance` (雪矛) MUST NOT carve steel/bug `slash_gouge` dirt trenches!
    const lanceLandform = resolveSkillLandformProfile3D({
      skillId: 'glacial_lance',
      skillType: 'ice',
      rawPower: 120,
      soilEffectiveDamage: 120,
      areaMult: 1.0,
      heavyImpact: true,
      weather: { weatherKind: 'clear', wetness: 0, snowCover: 0, heatDry: 0.2, tempC: 22 },
    });
    expect(lanceLandform).toBeNull();
  });

  it('supports per-skill entity count/density/size config labels & 3D entity scaling, and eliminates giant barrier spheres for mist/aurora/wall/protect', () => {
    // 1. Dynamic context-aware Chinese labels for per-skill entity tuning
    expect(resolveSkillEntityLabelsZh(SURVIVOR_SKILLS.glacial_lance)).toEqual({
      noun: '雪矛',
      countLabel: '雪矛数量',
      densityLabel: '雪矛密度',
      sizeLabel: '雪矛大小',
    });
    expect(resolveSkillEntityLabelsZh(SURVIVOR_SKILLS.draco_meteor)).toEqual({
      noun: '陨石',
      countLabel: '陨石数量',
      densityLabel: '陨石密度',
      sizeLabel: '陨石大小',
    });
    expect(resolveSkillEntityLabelsZh(SURVIVOR_SKILLS.mist)).toEqual({
      noun: '雾团',
      countLabel: '雾团数量',
      densityLabel: '雾气密度',
      sizeLabel: '雾团大小',
    });
    expect(resolveSkillEntityLabelsZh(SURVIVOR_SKILLS.aurora_veil).noun).toBe('极光幕');
    expect(resolveSkillEntityLabelsZh(SURVIVOR_SKILLS.light_screen).noun).toBe('光墙');

    // 2. Destructible constructs scale count with entityCountMult
    const scene = new THREE.Scene();
    const particles = createPhysicalParticleField3D(scene);
    const mgr = createDestructibleSkillConstructManager3D(scene, particles);
    const baseCount = mgr.spawnForSkill({
      skillId: 'glacial_lance',
      skillType: 'ice',
      rawPower: 120,
      fromX: 0,
      fromZ: 6,
      targetX: 0,
      targetZ: 0,
      entityCountMult: 1.0,
      getGroundY: () => 0,
    });
    const scaledCount = mgr.spawnForSkill({
      skillId: 'glacial_lance',
      skillType: 'ice',
      rawPower: 120,
      fromX: 14,
      fromZ: 6,
      targetX: 14,
      targetZ: 0,
      entityCountMult: 3.0,
      entityDensityMult: 1.5,
      entitySizeMult: 1.4,
      getGroundY: () => 0,
    });
    expect(scaledCount).toBeGreaterThan(baseCount);

    // 3. PhysicalSkillVfx3D scales `glacial_lance` spear meshes & `draco_meteor` meteor hits with entityCountMult
    const vfxRoot = new THREE.Group();
    scene.add(vfxRoot);
    const vfx = createPhysicalSkillVfx3D(vfxRoot, particles, () => 0);
    const countMeshes = (obj: THREE.Object3D): number => {
      let n = 0;
      obj.traverse((ch) => {
        if (ch instanceof THREE.Mesh) n++;
      });
      return n;
    };

    vfx.castMoveVfx({
      skill: SURVIVOR_SKILLS.glacial_lance,
      from: new THREE.Vector3(0, 1, 6),
      to: new THREE.Vector3(0, 1, 0),
      entityCountMult: 1.0,
      getSurfaceHeight: () => 0,
    });
    const baseLanceMeshes = countMeshes(vfxRoot);
    vfx.clearAll();

    vfx.castMoveVfx({
      skill: SURVIVOR_SKILLS.glacial_lance,
      from: new THREE.Vector3(0, 1, 6),
      to: new THREE.Vector3(0, 1, 0),
      entityCountMult: 4.0,
      entityDensityMult: 1.6,
      entitySizeMult: 1.5,
      getSurfaceHeight: () => 0,
    });
    const quadLanceMeshes = countMeshes(vfxRoot);
    expect(quadLanceMeshes).toBeGreaterThan(baseLanceMeshes * 2.5);
    vfx.clearAll();

    let meteorImpactsBase = 0;
    vfx.castMoveVfx({
      skill: SURVIVOR_SKILLS.draco_meteor,
      from: new THREE.Vector3(0, 1, 8),
      to: new THREE.Vector3(0, 1, 0),
      entityCountMult: 1.0,
      getSurfaceHeight: () => 0,
      onSubImpact: () => {
        meteorImpactsBase++;
      },
    });
    for (let i = 0; i < 65; i++) vfx.tick(0.05);
    expect(meteorImpactsBase).toBe(5);
    vfx.clearAll();

    let meteorImpactsDouble = 0;
    vfx.castMoveVfx({
      skill: SURVIVOR_SKILLS.draco_meteor,
      from: new THREE.Vector3(0, 1, 8),
      to: new THREE.Vector3(0, 1, 0),
      entityCountMult: 2.0,
      entityDensityMult: 1.5,
      entitySizeMult: 1.4,
      getSurfaceHeight: () => 0,
      onSubImpact: () => {
        meteorImpactsDouble++;
      },
    });
    for (let i = 0; i < 65; i++) vfx.tick(0.05);
    expect(meteorImpactsDouble).toBe(10);
    vfx.clearAll();

    // 4. `mist` (白雾), `aurora_veil`, `light_screen`, `protect` MUST NEVER spawn giant sphere (`IcosahedronGeometry` / `SphereGeometry`) domes!
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.mist).styleTagZh).toBe('寒霜白雾弥漫');
    for (const moveId of ['mist', 'haze', 'aurora_veil', 'light_screen', 'protect'] as const) {
      vfx.clearAll();
      vfx.castMoveVfx({
        skill: SURVIVOR_SKILLS[moveId],
        from: new THREE.Vector3(0, 1, 4),
        to: new THREE.Vector3(0, 1, 0),
        getSurfaceHeight: () => 0,
      });
      vfx.tick(0.35);
      let hasGiantSphere = false;
      vfxRoot.traverse((ch) => {
        if (ch instanceof THREE.Mesh) {
          const isSphereLike =
            ch.geometry instanceof THREE.IcosahedronGeometry || ch.geometry instanceof THREE.SphereGeometry;
          if (isSphereLike && Math.max(ch.scale.x, ch.scale.y, ch.scale.z) > 0.6) {
            // Billow fog clouds are flattened horizontally (y <= 0.45 * x), never a big round dome ball!
            const aspect = ch.scale.y / Math.max(0.001, Math.max(ch.scale.x, ch.scale.z));
            if (aspect > 0.55) {
              hasGiantSphere = true;
            }
          }
        }
      });
      expect(hasGiantSphere, `${moveId} should not render a giant round barrier sphere`).toBe(false);
    }

    vfx.dispose();
    mgr.dispose();
    particles.dispose();
  });

  it('enforces AGENTS.md 6-rule audit invariants across all 865 moves (100% electric arcs, zero status/false-slash terrain bugs, authentic snow avalanche & hazards, zero meteorGeo domes)', () => {
    const allSkills = Object.values(SURVIVOR_SKILLS);

    // 1. Every Electric move MUST define a bespoke ElectricArcSpec3D (including thunderclap, charge_beam, magnetic_flux, aura_wheel)
    const elecWithoutArc = allSkills.filter((s) => s.pokemonType === 'electric' && !resolveMoveStyleProfile3D(s).electricArc);
    expect(elecWithoutArc.map((s) => s.id)).toEqual([]);
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.thunderclap).subStyle).toBe('sky_lightning_strike');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.freeze_shock).electricArc).toBeDefined();

    // 2. Pure status moves (rawPower <= 0) NEVER dig bedrock craters even with heavyImpact = true!
    for (const s of allSkills) {
      if ((s.rawPower || 0) <= 0) {
        const lf = resolveSkillLandformProfile3D({
          skillId: s.id,
          skillType: s.pokemonType,
          rawPower: 0,
          soilEffectiveDamage: 0,
          areaMult: 1.5,
          heavyImpact: true,
          weather: { weatherKind: 'clear', wetness: 0, snowCover: 0, heatDry: 0.2, tempC: 22 },
        });
        expect(lf, `${s.id} status move must not carve terrain`).toBeNull();
      }
    }

    // 3. Non-blade moves (Bug Buzz, kicks, Gyro Ball, Bullet Punch, Glacial Lance) NEVER trigger slash_gouge,
    //    and non-quake Ground moves (Dig, Bone Rush, Stomping Tantrum) NEVER trigger tectonic_quake!
    for (const id of ['bug_buzz', 'double_kick', 'mega_kick', 'blaze_kick', 'gyro_ball', 'bullet_punch', 'meteor_mash', 'glacial_lance'] as const) {
      const s = SURVIVOR_SKILLS[id];
      const lf = resolveSkillLandformProfile3D({
        skillId: s.id,
        skillType: s.pokemonType,
        rawPower: s.rawPower,
        soilEffectiveDamage: s.rawPower,
        areaMult: 1,
        heavyImpact: true,
        weather: { weatherKind: 'clear', wetness: 0, snowCover: 0, heatDry: 0.2, tempC: 22 },
      });
      expect(lf?.kind, `${id} should not carve slash_gouge`).not.toBe('slash_gouge');
    }
    for (const id of ['dig', 'bone_rush', 'stomping_tantrum'] as const) {
      const s = SURVIVOR_SKILLS[id];
      const lf = resolveSkillLandformProfile3D({
        skillId: s.id,
        skillType: s.pokemonType,
        rawPower: s.rawPower,
        soilEffectiveDamage: s.rawPower,
        areaMult: 1,
        heavyImpact: true,
        weather: { weatherKind: 'clear', wetness: 0, snowCover: 0, heatDry: 0.2, tempC: 22 },
      });
      expect(lf?.kind, `${id} should not trigger tectonic_quake`).not.toBe('tectonic_quake');
    }

    // 4. Authentic routing & spatial anchor modes for Avalanche, Ice Shard, Sinister Arrow Raid, Aromatherapy/Mist, Rooms, Terrains & Hazards
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.ice_shard).subStyle).toBe('star_volley');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.sinister_arrow_raid).subStyle).toBe('star_volley');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.stomping_tantrum).subStyle).toBe('seismic_stomp');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.aromatic_mist).anchorMode).toBe('caster_fixed');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.trick_room).anchorMode).toBe('caster_fixed');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.gravity).anchorMode).toBe('caster_fixed');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.lava_plume).anchorMode).toBe('caster_follow');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.taunt).subStyle).toBe('seal_taunt_disrupt');

    // 5. Casting Dark Pulse, Close Combat, Avalanche, Cotton Guard, Spikes, Stealth Rock, Sticky Web, Grassy/Psychic Terrain
    //    spawns zero giant IcosahedronGeometry barrier spheres and scales cleanly with entityCountMult!
    const scene = new THREE.Scene();
    const particles = createPhysicalParticleField3D(scene);
    const vfxRoot = new THREE.Group();
    scene.add(vfxRoot);
    const vfx = createPhysicalSkillVfx3D(vfxRoot, particles, () => 0);

    for (const id of ['dark_pulse', 'close_combat', 'avalanche', 'cotton_guard', 'aromatic_mist', 'spikes', 'stealth_rock', 'sticky_web', 'grassy_terrain', 'psychic_terrain', 'sand_attack', 'giga_drain'] as const) {
      vfx.clearAll();
      const arch = vfx.castMoveVfx({
        skill: SURVIVOR_SKILLS[id],
        from: new THREE.Vector3(0, 1, 5),
        to: new THREE.Vector3(0, 1, 0),
        entityCountMult: 2.0,
        entityDensityMult: 1.4,
        entitySizeMult: 1.3,
        getSurfaceHeight: () => 0,
      });
      if (id === 'avalanche') expect(arch).toBe('rock_slide');
      vfx.tick(0.35);
      let hasIcoSphere = false;
      vfxRoot.traverse((ch) => {
        if (ch instanceof THREE.Mesh && ch.geometry instanceof THREE.IcosahedronGeometry) {
          hasIcoSphere = true;
        }
      });
      expect(hasIcoSphere, `${id} should never instantiate IcosahedronGeometry meteorGeo`).toBe(false);
    }

    vfx.dispose();
    particles.dispose();
  });

  it('attaches organic ground light pools, contact occlusion shadows, glossy specular materials & lingering physical aftermath cleanly', () => {
    const scene = new THREE.Scene();
    const particles = createPhysicalParticleField3D(scene);
    const vfxRoot = new THREE.Group();
    scene.add(vfxRoot);
    const vfx = createPhysicalSkillVfx3D(vfxRoot, particles, () => 0);

    // 1. `glacial_lance` attaches glossy MeshPhongMaterial spears + ground light pool + contact occlusion shadow + fracture cracks + Mach shockwave
    vfx.castMoveVfx({
      skill: SURVIVOR_SKILLS.glacial_lance,
      from: new THREE.Vector3(0, 1, 6),
      to: new THREE.Vector3(0, 1, 0),
      getSurfaceHeight: () => 0,
    });
    vfx.tick(0.45);
    let hasGroundLight = false;
    let hasContactShadow = false;
    let hasGroundFracture = false;
    let hasMachShockwave = false;
    let hasGlossySpecular = false;
    vfxRoot.traverse((ch) => {
      if (ch instanceof THREE.Mesh) {
        if (ch.name === 'realismGroundLightPool') hasGroundLight = true;
        if (ch.name === 'realismContactShadow') hasContactShadow = true;
        if (ch.name === 'realismGroundFracture') hasGroundFracture = true;
        if (ch.name === 'realismMachShockwave') hasMachShockwave = true;
        if (ch.material instanceof THREE.MeshPhongMaterial) hasGlossySpecular = true;
      }
    });
    expect(hasGroundLight).toBe(true);
    expect(hasContactShadow).toBe(true);
    expect(hasGroundFracture).toBe(true);
    expect(hasMachShockwave).toBe(true);
    expect(hasGlossySpecular).toBe(true);
    expect(vfx.getActiveSkillLights().length).toBeGreaterThan(0);

    // 2. Lingering aftermath emits frost mist particles during peak & tail decay
    particles.clearAll();
    for (let i = 0; i < 30; i++) {
      vfx.tick(0.05);
    }
    particles.tick({ dt: 0.02, density: 'high', windX: 0, windZ: 0, getHeight: () => 0 });
    expect(particles.getActiveCount()).toBeGreaterThan(0);

    // 3. Fire move emits scorch smoke + embers aftermath and attaches ground light pool
    vfx.clearAll();
    particles.clearAll();
    vfx.castMoveVfx({
      skill: SURVIVOR_SKILLS.fire_blast,
      from: new THREE.Vector3(0, 1, 6),
      to: new THREE.Vector3(0, 1, 0),
      getSurfaceHeight: () => 0,
    });
    let fireHasLight = false;
    vfxRoot.traverse((ch) => {
      if (ch instanceof THREE.Mesh && ch.name === 'realismGroundLightPool') fireHasLight = true;
    });
    expect(fireHasLight).toBe(true);
    for (let i = 0; i < 45; i++) vfx.tick(0.05);
    particles.tick({ dt: 0.02, density: 'high', windX: 0, windZ: 0, getHeight: () => 0 });
    expect(particles.getActiveCount()).toBeGreaterThan(0);

    // 4. Clean disposal leaves zero leaked children on vfxRoot
    vfx.dispose();
    expect(vfxRoot.children.length).toBe(0);
    particles.dispose();
  });

  it('gives Reflect, Light Screen, Protect, King Shield, Burning Bulwark, Aurora Veil & Trick Room distinct architectural beveled glass/hex visuals and kinetic deflection', () => {
    const reflectProf = resolveMoveStyleProfile3D(SURVIVOR_SKILLS.reflect_screen);
    const lightProf = resolveMoveStyleProfile3D(SURVIVOR_SKILLS.light_screen);
    const protectProf = resolveMoveStyleProfile3D(SURVIVOR_SKILLS.protect_barrier);
    const kingsProf = resolveMoveStyleProfile3D(SURVIVOR_SKILLS.kings_shield);

    // Distinct palettes & style tags — never generic identical light-blue barriers!
    expect(reflectProf.styleTagZh).toBe('镜面棱晶反射壁');
    expect(lightProf.styleTagZh).toBe('圣光折射棱镜墙');
    expect(protectProf.styleTagZh).toBe('六棱硬光守御盾');
    expect(kingsProf.styleTagZh).toBe('王权纹章金盾');
    expect(reflectProf.paletteOverride).not.toEqual(lightProf.paletteOverride);
    expect(reflectProf.paletteOverride).not.toEqual(protectProf.paletteOverride);
    expect(reflectProf.anchorMode).toBe('caster_fixed');
    expect(lightProf.anchorMode).toBe('caster_fixed');
    expect(protectProf.anchorMode).toBe('caster_follow');
    expect(resolveSkillEntityLabelsZh(SURVIVOR_SKILLS.reflect_screen).noun).toBe('镜壁');

    const scene = new THREE.Scene();
    const particles = createPhysicalParticleField3D(scene);
    const vfxRoot = new THREE.Group();
    scene.add(vfxRoot);
    const vfx = createPhysicalSkillVfx3D(vfxRoot, particles, () => 0);

    // Every optical wall, hex shield, and spatial room uses real beveled ExtrudeGeometry panes/hex tiles (ZERO spheres!)
    for (const id of ['reflect_screen', 'light_screen', 'wide_guard', 'protect_barrier', 'kings_shield', 'burning_bulwark', 'trick_room'] as const) {
      vfx.clearAll();
      vfx.castMoveVfx({
        skill: SURVIVOR_SKILLS[id],
        from: new THREE.Vector3(0, 1, 5),
        to: new THREE.Vector3(0, 1, 0),
        getSurfaceHeight: () => 0,
      });
      vfx.tick(0.35);
      let extrudeCount = 0;
      let icoCount = 0;
      vfxRoot.traverse((ch) => {
        if (ch instanceof THREE.Mesh) {
          if (ch.geometry instanceof THREE.ExtrudeGeometry) extrudeCount++;
          if (ch.geometry instanceof THREE.IcosahedronGeometry) icoCount++;
        }
      });
      expect(extrudeCount, `${id} should render real beveled ExtrudeGeometry glass/hex panels`).toBeGreaterThanOrEqual(3);
      expect(icoCount, `${id} must never instantiate giant IcosahedronGeometry barrier spheres`).toBe(0);
    }

    vfx.dispose();
    particles.dispose();
  });

  it('enforces 865-move de-homogenization invariants, semantic routing accuracy, and leak-free disposal across all specialty VFX families', () => {
    const allSkills = Object.values(SURVIVOR_SKILLS);
    expect(allSkills.length).toBeGreaterThanOrEqual(860);

    // 1. Verify full 865-move catalog has zero giant homogenized catch-all buckets
    const buckets = new Map<string, string[]>();
    for (const s of allSkills) {
      const arch = resolveSkillVfxArchetype3D({
        skillId: s.id,
        skillType: s.pokemonType,
        behavior: s.behavior,
        damageClass: s.damageClass,
        category: s.category,
        rawPower: s.rawPower,
        hitCount: s.hitCount,
        drainPct: s.drainPct,
        healPct: s.healPct,
        ailment: s.ailment,
        priority: s.priority,
      });
      const prof = resolveMoveStyleProfile3D(s);
      const key = `${arch}::${prof.subStyle}`;
      if (!buckets.has(key)) buckets.set(key, []);
      buckets.get(key)!.push(s.id);
    }

    expect(buckets.size).toBeGreaterThanOrEqual(115);
    const maxBucketSize = Math.max(...[...buckets.values()].map((list) => list.length));
    expect(maxBucketSize).toBeLessThanOrEqual(28);
    expect(buckets.get('status_aura_ritual::status_hex')?.length ?? 0).toBe(0);
    expect(buckets.get('status_aura_ritual::status_buff')?.length ?? 0).toBe(0);
    expect(buckets.get('status_aura_ritual::status_heal')?.length ?? 0).toBe(0);

    // 2. Semantic family spot-checks (ensuring zero regressions back into generic blobs or mismatched motifs)
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.spider_web).subStyle).toBe('web_silk_trap');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.sticky_web).subStyle).toBe('web_silk_trap');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.string_shot).subStyle).toBe('web_silk_trap');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.toxic_thread).subStyle).toBe('web_silk_trap');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.silk_trap).subStyle).toBe('web_silk_trap');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.will_o_wisp).subStyle).toBe('spectral_wisp_curse');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.sleep_powder).subStyle).toBe('spore_powder_cloud');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.sing).subStyle).toBe('acoustic_status_wave');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.spotlight).subStyle).toBe('gaze_intimidate_lock');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.attract).subStyle).toBe('charm_heart_aura');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.whirlwind).subStyle).toBe('gale_repel_gust');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.tar_shot).subStyle).toBe('liquid_tar_toxic_splash');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.thunder_wave).subStyle).toBe('electric_status_arc');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.leech_seed).subStyle).toBe('ground_hazard_traps');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.hypnosis).subStyle).toBe('psychic_sleep_hypnosis');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.double_team).subStyle).toBe('phantom_clone_dash');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.minimize).subStyle).toBe('spatial_shrink_pulse');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.substitute).subStyle).toBe('decoy_substitute_pop');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.iron_defense).subStyle).toBe('armor_shell_fortify');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.shift_gear).subStyle).toBe('wind_speed_surge');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.dragon_dance).subStyle).toBe('elemental_dance_ritual');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.shell_smash).subStyle).toBe('martial_power_surge');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.geomancy).subStyle).toBe('celestial_meditation');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.grassy_terrain).subStyle).toBe('botanical_growth');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.trick_room).subStyle).toBe('spatial_room_matrix');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.teleport).subStyle).toBe('warp_teleport');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.transform).subStyle).toBe('holo_transform');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.splash).subStyle).toBe('playful_celebrate');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.aqua_ring).subStyle).toBe('aqua_heal_ring');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.synthesis).subStyle).toBe('celestial_heal_beam');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.heal_bell).subStyle).toBe('chime_heal_wave');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.rest).subStyle).toBe('sleep_rest_bubbles');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.recover).subStyle).toBe('cellular_regen');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.double_kick).subStyle).toBe('martial_kick_arc');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.blaze_kick).subStyle).toBe('martial_kick_arc');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.metal_claw).subStyle).toBe('claw_rake_slash');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.wing_attack).subStyle).toBe('wing_gust_cleave');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.egg_bomb).subStyle).toBe('specialty_throw_bomb');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.octazooka).subStyle).toBe('specialty_throw_bomb');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.present).subStyle).toBe('specialty_throw_bomb');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.anchor_shot).subStyle).toBe('specialty_throw_bomb');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.salt_cure).subStyle).toBe('specialty_throw_bomb');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.aura_sphere).subStyle).toBe('energy_orb_sphere');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.snipe_shot).subStyle).toBe('energy_orb_sphere');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.iron_tail).subStyle).toBe('tail_sweep_slam');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.aqua_tail).subStyle).toBe('tail_sweep_slam');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.lick).subStyle).toBe('spectral_tongue_lick');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.brick_break).subStyle).toBe('karate_palm_chop');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.counter).subStyle).toBe('counter_parry_burst');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.brave_bird).subStyle).toBe('aerial_dive_plunge');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.waterfall).subStyle).toBe('aquatic_surge_dash');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.seismic_toss).subStyle).toBe('martial_throw_slam');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.signal_beam).subStyle).toBe('tri_element_beam');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.psyblade).subStyle).toBe('blade_cleave');

    // 3. End-to-end lifecycle & leak-free disposal stress-test across ALL 38 newly added specialty families
    const scene = new THREE.Scene();
    const particles = createPhysicalParticleField3D(scene);
    const vfxRoot = new THREE.Group();
    scene.add(vfxRoot);
    const vfx = createPhysicalSkillVfx3D(vfxRoot, particles, () => 0);
    const baseChildren = vfxRoot.children.length;

    const representativeIds = [
      'spider_web', 'sticky_web', 'string_shot', 'toxic_thread', 'silk_trap',
      'sleep_powder', 'will_o_wisp', 'sing', 'spotlight', 'lock_on', 'leer', 'attract',
      'whirlwind', 'tar_shot', 'octolock', 'thunder_wave', 'leech_seed', 'hypnosis', 'yawn',
      'taunt', 'disable', 'trick', 'double_team', 'minimize', 'substitute', 'iron_defense',
      'shift_gear', 'dragon_dance', 'swords_dance', 'shell_smash', 'geomancy', 'growth',
      'teleport', 'transform', 'splash', 'aqua_ring', 'synthesis', 'wish', 'rest', 'recover',
      'double_kick', 'metal_claw', 'wing_attack', 'egg_bomb', 'octazooka', 'present',
      'anchor_shot', 'salt_cure', 'aura_sphere', 'snipe_shot', 'iron_tail', 'lick',
      'brick_break', 'counter', 'brave_bird', 'waterfall', 'seismic_toss', 'bonemerang', 'gear_grind',
    ] as const;

    for (const id of representativeIds) {
      vfx.castMoveVfx({
        skill: SURVIVOR_SKILLS[id],
        from: new THREE.Vector3(0, 1, 5),
        to: new THREE.Vector3(0, 1, 0),
        getSurfaceHeight: () => 0,
      });
      // Advance through full actor lifetime cleanly
      for (let step = 0; step < 90; step++) {
        vfx.tick(0.05);
      }
      expect(vfx.getActiveCount(), `${id} actor should cleanly finish & dispose`).toBe(0);
      expect(vfxRoot.children.length, `${id} must leak zero scene children`).toBe(baseChildren);
    }

    vfx.dispose();
    particles.dispose();
  });
});
