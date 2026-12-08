import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { SURVIVOR_SKILLS, type SurvivorSkillId } from '../data/survivorsTactics';
import {
  resolveMoveCasterMotion3D,
  resolveMoveImpactImpulse3D,
  resolveMoveStyleProfile3D,
} from './moveVisualSignature3D';
import {
  resolveEnemyCombatProfile3D,
  resolveEnemySkillVfxSpec3D,
} from '../data/enemyCombatProfiles3D';
import { resolveSkillSfxKind } from '../utils/sound';
import { createPhysicalParticleField3D } from './physicalParticleField3D';
import { PIXEL_STYLE_CAT_KEY } from './pixelStylePipeline3D';
import {
  createPhysicalSkillVfx3D,
  resolveSkillCameraStyle3D,
  resolveSkillVfxArchetype3D,
  type CameraFxMotionStyle3D,
  type PhysicalSkillVfxArchetype,
} from './physicalSkillVfx3D';

const SIGNATURE_CASES: [SurvivorSkillId, PhysicalSkillVfxArchetype][] = [
  ['flamethrower', 'fire_jet'],
  ['hydro_pump', 'water_jet'],
  ['surf', 'surf_wave'],
  ['ice_beam', 'ice_spears'],
  ['blizzard', 'ice_spears'],
  ['thunderbolt', 'lightning_strike'],
  ['earthquake', 'tectonic_quake'],
  ['rock_slide', 'rock_slide'],
  ['stone_edge', 'stone_edge'],
  ['hurricane', 'gale_stream'],
  ['twister', 'wind_vortex'],
  ['fire_spin', 'elemental_trap_vortex'],
  ['whirlpool', 'elemental_trap_vortex'],
  ['sand_tomb', 'elemental_trap_vortex'],
  ['magma_storm', 'elemental_trap_vortex'],
  ['draco_meteor', 'draco_meteor'],
  ['close_combat', 'kinetic_strike'],
  ['psychic_nova', 'psychic_telekinesis'],
  ['flash_cannon', 'energy_beam'],
  ['solar_beam', 'energy_beam'],
  ['hyper_beam', 'energy_beam'],
  ['frenzy_plant', 'thorn_vine_surge'],
  ['sludge_wave', 'venom_mire_burst'],
  ['shadow_star', 'spectral_rift_wisp'],
  ['dark_pulse', 'abyssal_void_slash'],
  ['moonblast', 'lunar_prism_bloom'],
  ['bug_buzz', 'chitin_swarm_spiral'],
  ['behemoth_blade', 'steel_blade_barrage'],
  ['giga_impact', 'sonic_shockwave_burst'],
  // Cross-type universal signature archetypes & iconic sub-style variants:
  ['crunch', 'fang_chomp'],
  ['fire_fang', 'fang_chomp'],
  ['giga_drain', 'life_siphon'],
  ['leech_life', 'life_siphon'],
  ['sunny_day', 'status_aura_ritual'],
  ['rain_dance', 'status_aura_ritual'],
  ['swords_dance', 'status_aura_ritual'],
  ['protect_barrier', 'status_aura_ritual'],
  ['heal_bell', 'status_aura_ritual'],
  ['will_o_wisp', 'status_aura_ritual'],
  ['fire_blast', 'signature_strike'],
  ['eruption', 'signature_strike'],
  ['make_it_rain', 'signature_strike'],
  ['gigaton_hammer', 'signature_strike'],
  ['explosion', 'signature_strike'],
  ['tri_attack', 'signature_strike'],
  ['swift_volley', 'signature_strike'],
  ['bubble_beam', 'signature_strike'],
  ['petal_blizzard', 'signature_strike'],
  ['x_scissor', 'signature_strike'],
  ['megahorn', 'signature_strike'],
  ['boomburst', 'signature_strike'],
  ['play_rough', 'signature_strike'],
  ['dazzling_gleam', 'signature_strike'],
];

describe('PhysicalSkillVfx3D — Shared Cinematic Physical Skill VFX & Elemental SFX', () => {
  it('resolves every real move to its authentic physical archetype and distinct valid SFX kind', () => {
    for (const [skillId, expectedArchetype] of SIGNATURE_CASES) {
      const meta = SURVIVOR_SKILLS[skillId];
      expect(meta).toBeDefined();
      expect(
        resolveSkillVfxArchetype3D({
          skillId: meta.id,
          skillType: meta.pokemonType,
          behavior: meta.behavior,
          damageClass: meta.damageClass,
          category: meta.category,
          rawPower: meta.rawPower,
          hitCount: meta.hitCount,
          drainPct: meta.drainPct,
          healPct: meta.healPct,
          ailment: meta.ailment,
          priority: meta.priority,
        }),
      ).toBe(expectedArchetype);

      const sfx = resolveSkillSfxKind({
        skillId: meta.id,
        skillType: meta.pokemonType,
        behavior: meta.behavior,
      });
      expect(sfx).not.toBe('confirm');
      expect(typeof sfx).toBe('string');
      expect(sfx.length).toBeGreaterThan(0);
    }

    expect(resolveSkillSfxKind({ skillId: 'thunderbolt', skillType: 'electric' })).toBe('thunder');
    expect(resolveSkillSfxKind({ skillId: 'earthquake', skillType: 'ground' })).toBe('quake');
    expect(resolveSkillSfxKind({ skillId: 'flamethrower', skillType: 'fire' })).toBe('fireball');
    expect(resolveSkillSfxKind({ skillId: 'hydro_pump', skillType: 'water' })).toBe('water');
    expect(resolveSkillSfxKind({ skillId: 'ice_beam', skillType: 'ice' })).toBe('ice');
    expect(resolveSkillSfxKind({ skillId: 'hurricane', skillType: 'flying' })).toBe('wind');
    expect(resolveSkillSfxKind({ skillId: 'twister', skillType: 'dragon' })).toBe('wind');
    expect(resolveSkillSfxKind({ skillId: 'draco_meteor', skillType: 'dragon' })).toBe('meteor');
  });

  it('spawns multi-part terrain-aware VFX with particle emission, camera shake & zero leaked scene children after expiry', () => {
    const scene = new THREE.Scene();
    const particles = createPhysicalParticleField3D(scene);
    const baseChildren = scene.children.length;

    const vfx = createPhysicalSkillVfx3D(scene, particles, (x, z) => 0.35 + Math.sin(x * 0.2 + z * 0.2) * 0.2);
    // Pooled lights added once at creation
    const withLightsChildren = scene.children.length;
    expect(withLightsChildren).toBeGreaterThan(baseChildren);

    let maxShakeObserved = 0;

    for (const [skillId] of SIGNATURE_CASES) {
      const meta = SURVIVOR_SKILLS[skillId];
      vfx.castMoveVfx({
        skill: meta,
        from: new THREE.Vector3(0, 1.0, 6),
        to: new THREE.Vector3(0, 0.5, -2),
        heavy: true,
        areaMult: 1.2,
      });
      expect(vfx.getActiveCount()).toBe(1);

      // Every spawned mesh/group must be tagged 'vfx' and excluded from ground raycast
      const addedGroup = scene.children[scene.children.length - 1];
      expect(addedGroup.userData.noGround).toBe(true);
      expect(addedGroup.userData[PIXEL_STYLE_CAT_KEY]).toBe('vfx');

      // Step through full extended animation duration (up to 6.0s for 5.5s persistent domain skills!)
      const totalSteps =
        skillId === 'twister' ||
        skillId === 'fire_spin' ||
        skillId === 'whirlpool' ||
        skillId === 'sand_tomb' ||
        skillId === 'magma_storm'
          ? 116
          : skillId === 'blizzard'
            ? 82
            : skillId === 'hurricane' || skillId === 'draco_meteor' || skillId === 'explosion' || skillId === 'eruption'
              ? 88
              : 66;
      let skillMaxShake = 0;
      let skillMaxAbsFov = 0;
      let skillMaxAbsDx = 0;
      let skillMaxAbsDy = 0;
      let skillMinDy = 0;
      let skillMaxDz = 0;
      let skillMaxAbsRoll = 0;
      let skillMinFov = 0;
      let skillMaxFov = 0;
      let lateHalfMaxShake = 0;
      let observedStyle: CameraFxMotionStyle3D = 'none';

      for (let step = 0; step < totalSteps; step++) {
        vfx.tick(0.05);
        const pose = vfx.consumeCameraPose();
        const sh = vfx.consumeCameraShake();
        const fv = vfx.consumeCameraFovPunch();
        if (pose.style !== 'none') observedStyle = pose.style;
        skillMaxShake = Math.max(skillMaxShake, sh);
        skillMaxAbsFov = Math.max(skillMaxAbsFov, Math.abs(fv), Math.abs(pose.fovDelta));
        skillMaxAbsDx = Math.max(skillMaxAbsDx, Math.abs(pose.dx));
        skillMaxAbsDy = Math.max(skillMaxAbsDy, Math.abs(pose.dy));
        skillMinDy = Math.min(skillMinDy, pose.dy);
        skillMaxDz = Math.max(skillMaxDz, pose.dz);
        skillMaxAbsRoll = Math.max(skillMaxAbsRoll, Math.abs(pose.rollZ));
        skillMinFov = Math.min(skillMinFov, pose.fovDelta);
        skillMaxFov = Math.max(skillMaxFov, pose.fovDelta);
        if (step >= Math.floor(totalSteps * 0.5)) {
          lateHalfMaxShake = Math.max(lateHalfMaxShake, sh);
        }
        maxShakeObserved = Math.max(maxShakeObserved, sh);
        if (
          (skillId === 'twister' ||
            skillId === 'fire_spin' ||
            skillId === 'whirlpool' ||
            skillId === 'sand_tomb' ||
            skillId === 'magma_storm') &&
          step === 80
        ) {
          // Persistent domain skills must still be active at t = 4.0s!
          expect(vfx.getActiveCount()).toBe(1);
        }
        if (skillId === 'blizzard' && step === 50) {
          // Blizzard storm must still be active at t = 2.5s!
          expect(vfx.getActiveCount()).toBe(1);
        }
      }

      // Selective camera discipline: calm moves MUST stay completely still, while active styles must remain genuinely distinct!
      if (
        skillId === 'swords_dance' ||
        skillId === 'heal_bell' ||
        skillId === 'protect_barrier' ||
        skillId === 'will_o_wisp' ||
        skillId === 'giga_drain' ||
        skillId === 'leech_life' ||
        skillId === 'make_it_rain' ||
        skillId === 'bubble_beam' ||
        skillId === 'swift_volley' ||
        skillId === 'flamethrower' ||
        skillId === 'ice_beam' ||
        skillId === 'sludge_wave' ||
        skillId === 'petal_blizzard' ||
        skillId === 'bug_buzz' ||
        skillId === 'x_scissor' ||
        skillId === 'play_rough' ||
        skillId === 'fire_spin' ||
        skillId === 'fire_fang'
      ) {
        expect(observedStyle).toBe('none');
        expect(skillMaxShake).toBe(0);
        expect(skillMaxAbsDx).toBe(0);
        expect(skillMaxAbsDy).toBe(0);
        expect(skillMaxAbsRoll).toBe(0);
        expect(skillMaxAbsFov).toBe(0);
      } else if (
        skillId === 'psychic_nova' ||
        skillId === 'moonblast' ||
        skillId === 'rain_dance' ||
        skillId === 'sunny_day' ||
        skillId === 'dark_pulse' ||
        skillId === 'shadow_star' ||
        skillId === 'dazzling_gleam'
      ) {
        // Psychic / Lunar / Weather lens breathing: strictly ZERO position shake, non-zero smooth FOV breath!
        expect(observedStyle).toBe('psychic_warp');
        expect(skillMaxShake).toBe(0);
        expect(skillMaxAbsDx).toBe(0);
        expect(skillMaxAbsDy).toBe(0);
        expect(skillMaxAbsFov).toBeGreaterThan(0.25);
      } else if (skillId === 'surf' || skillId === 'hurricane' || skillId === 'twister' || skillId === 'blizzard') {
        // Ocean / Gale sway: smooth roll banking, ZERO high-freq jitter shake!
        expect(observedStyle).toBe('ocean_sway');
        expect(skillMaxShake).toBe(0);
        expect(skillMaxAbsRoll).toBeGreaterThan(0.008);
      } else if (skillId === 'gigaton_hammer' || skillId === 'draco_meteor' || skillId === 'rock_slide') {
        // Vertical slam: crisp downward dy plunge with zero horizontal wobble!
        expect(observedStyle).toBe('vertical_slam');
        expect(skillMinDy).toBeLessThan(-0.12);
        expect(skillMaxAbsDx).toBe(0);
      } else if (skillId === 'thunderbolt') {
        // Electric snap: razor-sharp flash stutter early, dead still in the second half!
        expect(observedStyle).toBe('electric_snap');
        expect(skillMaxShake).toBeGreaterThan(0.2);
        expect(lateHalfMaxShake).toBe(0);
      } else if (
        skillId === 'crunch' ||
        skillId === 'close_combat' ||
        skillId === 'hydro_pump' ||
        skillId === 'behemoth_blade' ||
        skillId === 'tri_attack' ||
        skillId === 'boomburst'
      ) {
        // Directional kick along cast vector (from z=6 -> to z=-2, so dirZ = -1, kickback pushes +dz!)
        expect(observedStyle).toBe('directional_kick');
        expect(skillMaxDz).toBeGreaterThan(0.06);
        expect(skillMaxAbsDx).toBe(0);
      } else if (skillId === 'flash_cannon' || skillId === 'hyper_beam' || skillId === 'fire_blast') {
        // Beam recoil: calm FOV pull-in on charge + wide recoil bloom on fire!
        expect(observedStyle).toBe('beam_recoil');
        expect(skillMinFov).toBeLessThan(-0.3);
        expect(skillMaxFov).toBeGreaterThan(0.6);
      } else if (skillId === 'explosion' || skillId === 'eruption') {
        // Seismic rumble: genuine multi-axis tectonic ground roll!
        expect(observedStyle).toBe('seismic_rumble');
        expect(skillMaxShake).toBeGreaterThan(0.4);
        expect(skillMaxAbsRoll).toBeGreaterThan(0.008);
      }

      expect(vfx.getLastCastDurationSec()).toBeGreaterThan(0.5);
      expect(vfx.getActiveCount()).toBe(0);
      expect(vfx.consumeCameraShake()).toBe(0);
      expect(vfx.consumeCameraFovPunch()).toBe(0);
      expect(vfx.consumeCameraPose().style).toBe('none');
      expect(scene.children.length).toBe(withLightsChildren);
    }

    // Spot-check exported style resolver directly
    expect(resolveSkillCameraStyle3D({ archetype: 'status_aura_ritual', subStyle: 'status_buff', damageClass: 'status' })).toBe('none');
    expect(resolveSkillCameraStyle3D({ archetype: 'status_aura_ritual', subStyle: 'status_weather', damageClass: 'status' })).toBe('psychic_warp');
    expect(resolveSkillCameraStyle3D({ archetype: 'tectonic_quake', skillId: 'earthquake', rawPower: 100 })).toBe('seismic_rumble');

    expect(maxShakeObserved).toBeGreaterThan(0.5);
    particles.tick({
      dt: 0.016,
      density: 'high',
      windX: 0,
      windZ: 0,
      getHeight: () => 0.35,
    });
    expect(particles.getActiveCount()).toBeGreaterThan(20);

    vfx.dispose();
    expect(scene.children.length).toBe(baseChildren);
    particles.dispose();
  });

  it('unifies wild, elite, trainer-duel & boss Pokémon onto the shared physicalSkillVfx pipeline with tiered camera & terrain scaling', () => {
    const scene = new THREE.Scene();
    const particles = createPhysicalParticleField3D(scene);
    const vfx = createPhysicalSkillVfx3D(scene, particles, () => 0);

    // 1. Wild Boss Charizard telegraph fire meteor -> resolves to real Fire Blast (`signature_strike`) with full terrain/atmosphere + distance-attenuated camera!
    const zardProf = resolveEnemyCombatProfile3D('charmander', 'adult');
    const bossNear = resolveEnemySkillVfxSpec3D({
      species: 'charmander',
      stage: 'adult',
      profile: zardProf,
      mode: 'telegraph',
      telegraphKind: 'fire_meteor',
      isBoss: true,
      distToPlayer: 7,
    });
    expect(bossNear.enemyTier).toBe('boss');
    expect(bossNear.skillId).toBe('fire_blast');
    expect(bossNear.allowTerrain).toBe(true);
    expect(bossNear.allowAtmosphere).toBe(true);
    expect(bossNear.heavyImpact).toBe(true);
    expect(bossNear.cameraWeight).toBeGreaterThan(0.25);
    expect(bossNear.cameraWeight).toBeLessThanOrEqual(0.55);

    const bossFar = resolveEnemySkillVfxSpec3D({
      species: 'charmander',
      stage: 'adult',
      profile: zardProf,
      mode: 'telegraph',
      telegraphKind: 'fire_meteor',
      isBoss: true,
      distToPlayer: 32,
    });
    expect(bossFar.cameraWeight).toBe(0);

    // 2. Rival Trainer / Elite Pokémon -> full terrain/atmosphere parity with moderate scale
    const pikaProf = resolveEnemyCombatProfile3D('pikachu', 'teen');
    const trainerSpec = resolveEnemySkillVfxSpec3D({
      species: 'pikachu',
      stage: 'teen',
      profile: pikaProf,
      mode: 'telegraph',
      telegraphKind: 'thunderbolt',
      isTrainerPet: true,
      distToPlayer: 8,
    });
    expect(trainerSpec.enemyTier).toBe('elite');
    expect(trainerSpec.skillId).toBe('thunderbolt');
    expect(trainerSpec.allowTerrain).toBe(true);
    expect(trainerSpec.allowAtmosphere).toBe(true);

    // 3. Common wild Pokémon -> same physicalSkillVfx visuals, compact scale, ZERO camera hijack, no bedrock crater spam
    const commonSpec = resolveEnemySkillVfxSpec3D({
      species: 'pikachu',
      stage: 'baby',
      profile: pikaProf,
      mode: 'barrage',
      quality: 'common',
      distToPlayer: 5,
    });
    expect(commonSpec.enemyTier).toBe('common');
    expect(commonSpec.areaMult).toBeLessThan(0.8);
    expect(commonSpec.allowTerrain).toBe(false);
    expect(commonSpec.allowAtmosphere).toBe(false);
    expect(commonSpec.cameraWeight).toBe(0);

    // 4. Verify `cameraWeight: 0` casts full 3D VFX with STRICTLY ZERO camera shake or FOV punch!
    vfx.castMoveVfx({
      skill: SURVIVOR_SKILLS.explosion,
      from: new THREE.Vector3(0, 1, 5),
      to: new THREE.Vector3(0, 0.5, 0),
      heavy: true,
      areaMult: 0.7,
      cameraWeight: 0,
    });
    expect(vfx.getActiveCount()).toBe(1);
    for (let s = 0; s < 80; s++) {
      vfx.tick(0.05);
      const pose = vfx.consumeCameraPose();
      expect(vfx.consumeCameraShake()).toBe(0);
      expect(vfx.consumeCameraFovPunch()).toBe(0);
      expect(pose.dx).toBe(0);
      expect(pose.dy).toBe(0);
      expect(pose.dz).toBe(0);
      expect(pose.fovDelta).toBe(0);
    }
    expect(vfx.getActiveCount()).toBe(0);

    vfx.dispose();
    particles.dispose();
  });

  it('gives Fire moves and all 18 types wide visual silhouette diversity instead of collapsing onto 1 shared beam/jet', () => {
    const fireMoves = Object.values(SURVIVOR_SKILLS).filter((m) => m.pokemonType === 'fire');
    expect(fireMoves.length).toBeGreaterThanOrEqual(40);

    const bucketCounts = new Map<string, number>();
    for (const m of fireMoves) {
      const arch = resolveSkillVfxArchetype3D({
        skillId: m.id,
        skillType: m.pokemonType,
        behavior: m.behavior,
        damageClass: m.damageClass,
        category: m.category,
        rawPower: m.rawPower,
        hitCount: m.hitCount,
        drainPct: m.drainPct,
        healPct: m.healPct,
        ailment: m.ailment,
        priority: m.priority,
      });
      const prof = resolveMoveStyleProfile3D(m);
      const key = `${arch}:${prof.subStyle}`;
      bucketCounts.set(key, (bucketCounts.get(key) ?? 0) + 1);
    }

    // Previously 22/44 Fire moves collapsed onto `fire_jet:default`; now we have 18+ distinct visual silhouettes!
    expect(bucketCounts.size).toBeGreaterThanOrEqual(18);
    expect(Math.max(...bucketCounts.values())).toBeLessThanOrEqual(6);

    // Spot-check signature Fire identities & palettes
    expect(resolveSkillVfxArchetype3D({ skillId: 'armor_cannon', skillType: 'fire', rawPower: 120 })).toBe('energy_beam');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.blue_flare).subStyle).toBe('sacred_flame');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.blue_flare).paletteOverride?.[1]).toBe(0x38bdf8);
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.v_create).subStyle).toBe('v_emblem_dive');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.pyro_ball).subStyle).toBe('blazing_orb_bomb');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.flame_wheel).subStyle).toBe('flame_wheel_roll');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.fire_lash).subStyle).toBe('whip_lash');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.blast_burn).subStyle).toBe('flame_pillar_ring');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.heat_wave).subStyle).toBe('elemental_heat_sweep');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.incinerate).subStyle).toBe('elemental_heat_sweep');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.shell_trap).subStyle).toBe('landmine_trap_detonate');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.fire_punch).subStyle).toBe('elemental_fist_barrage');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.burning_bulwark).subStyle).toBe('status_barrier');

    // Run every new signature builder end-to-end and verify zero leaked scene children
    const scene = new THREE.Scene();
    const particles = createPhysicalParticleField3D(scene);
    const vfx = createPhysicalSkillVfx3D(scene, particles, () => 0.25);
    const baseChildren = scene.children.length;

    const newSignatureIds: SurvivorSkillId[] = [
      'v_create',
      'blue_flare',
      'sacred_fire',
      'overheat',
      'burn_up',
      'blast_burn',
      'shell_trap',
      'armor_cannon',
      'pyro_ball',
      'fusion_flare',
      'flame_wheel',
      'fire_lash',
      'heat_wave',
      'incinerate',
      'fiery_dance',
      'mystical_fire',
      'fire_punch',
      'ember',
      'burning_bulwark',
    ];
    for (const id of newSignatureIds) {
      const meta = SURVIVOR_SKILLS[id];
      expect(meta).toBeDefined();
      vfx.castMoveVfx({
        skill: meta,
        from: new THREE.Vector3(0, 1.0, 6),
        to: new THREE.Vector3(0, 0.5, -2),
        heavy: true,
        areaMult: 1.1,
      });
      expect(vfx.getActiveCount()).toBe(1);
      for (let s = 0; s < 85; s++) {
        vfx.tick(0.05);
      }
      expect(vfx.getActiveCount()).toBe(0);
      expect(scene.children.length).toBe(baseChildren);
    }

    vfx.dispose();
    particles.dispose();
  });

  it('enforces max orb budget cap, accelerates decay when crowded, applies particle impulses, and preserves move diversity & caster motion', () => {
    // 1. Electric & cross-type move diversity + zero archetype shadowing
    const electricAtks = Object.values(SURVIVOR_SKILLS).filter(
      (m) => m.pokemonType === 'electric' && m.damageClass !== 'status',
    );
    const elecBuckets = new Map<string, number>();
    for (const m of electricAtks) {
      const arch = resolveSkillVfxArchetype3D({
        skillId: m.id,
        skillType: m.pokemonType,
        behavior: m.behavior,
        damageClass: m.damageClass,
        category: m.category,
        rawPower: m.rawPower,
        hitCount: m.hitCount,
        drainPct: m.drainPct,
        healPct: m.healPct,
        ailment: m.ailment,
        priority: m.priority,
      });
      const prof = resolveMoveStyleProfile3D(m);
      const k = `${arch}:${prof.subStyle}`;
      elecBuckets.set(k, (elecBuckets.get(k) ?? 0) + 1);
    }
    expect(elecBuckets.size).toBeGreaterThanOrEqual(15);
    expect(Math.max(...elecBuckets.values())).toBeLessThanOrEqual(8);

    // Iconic moves resolve to distinct archetypes, caster motion & knockback impulse profiles
    expect(resolveSkillVfxArchetype3D({ ...SURVIVOR_SKILLS.volt_tackle, skillId: 'volt_tackle', skillType: 'electric' })).toBe('signature_strike');
    expect(resolveSkillVfxArchetype3D({ ...SURVIVOR_SKILLS.electro_drift, skillId: 'electro_drift', skillType: 'electric' })).toBe('signature_strike');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.electro_drift).subStyle).toBe('comet_dash');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.trop_kick).subStyle).toBe('martial_kick_arc');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.wood_hammer).subStyle).toBe('timber_smash');
    expect(resolveMoveStyleProfile3D(SURVIVOR_SKILLS.splintered_stormshards).subStyle).toBe('flame_pillar_ring');

    expect(resolveMoveCasterMotion3D(SURVIVOR_SKILLS.electro_drift)).toBe('dash_through');
    expect(resolveMoveCasterMotion3D(SURVIVOR_SKILLS.volt_tackle)).toBe('dash_through');
    expect(resolveMoveCasterMotion3D(SURVIVOR_SKILLS.wood_hammer)).toBe('leap_slam');
    expect(resolveMoveCasterMotion3D(SURVIVOR_SKILLS.trop_kick)).toBe('melee_rush');
    expect(resolveMoveCasterMotion3D(SURVIVOR_SKILLS.flame_wheel)).toBe('spin_roll');
    expect(resolveMoveCasterMotion3D(SURVIVOR_SKILLS.thunderbolt)).toBe('none');

    expect(resolveMoveImpactImpulse3D(SURVIVOR_SKILLS.explosion).mode).toBe('radial_blast');
    expect(resolveMoveImpactImpulse3D(SURVIVOR_SKILLS.surf).mode).toBe('directional_push');
    expect(resolveMoveImpactImpulse3D(SURVIVOR_SKILLS.twister).mode).toBe('vortex_pull');
    expect(resolveMoveImpactImpulse3D(SURVIVOR_SKILLS.wood_hammer).mode).toBe('quake_toss');

    // 2. Orb cap eviction & crowd-accelerated decay
    const scene = new THREE.Scene();
    const particles = createPhysicalParticleField3D(scene);
    const vfx = createPhysicalSkillVfx3D(scene, particles, () => 0);
    const baseChildren = scene.children.length;

    vfx.setMaxOrbBudget(95);
    expect(vfx.getMaxOrbBudget()).toBe(95);
    for (let i = 0; i < 6; i++) {
      vfx.castMoveVfx({
        skill: SURVIVOR_SKILLS.fire_blast,
        from: new THREE.Vector3(0, 1, 6),
        to: new THREE.Vector3(i * 1.5 - 3, 0.5, -2),
        heavy: true,
        areaMult: 1.0,
      });
    }
    expect(vfx.getActiveOrbCount()).toBeLessThanOrEqual(95);

    // Raise cap moderately so 4 orb actors coexist above 30% load and trigger accelerated decay!
    vfx.clearAll();
    vfx.setMaxOrbBudget(200);
    for (let i = 0; i < 4; i++) {
      vfx.castMoveVfx({
        skill: SURVIVOR_SKILLS.pyro_ball,
        from: new THREE.Vector3(0, 1, 6),
        to: new THREE.Vector3(i - 1.5, 0.5, -2),
        heavy: true,
        areaMult: 1.0,
      });
    }
    vfx.tick(0.05);
    expect(vfx.getCurrentDecayRate()).toBeGreaterThan(1.1);
    for (let step = 0; step < 65; step++) {
      vfx.tick(0.05);
    }
    expect(vfx.getActiveCount()).toBe(0);
    expect(vfx.getActiveOrbCount()).toBe(0);
    expect(scene.children.length).toBe(baseChildren);

    // 3. PhysicalParticleField3D impulse knocks & lifts nearby particles/orbs!
    particles.setMaxParticles(180);
    expect(particles.getMaxParticles()).toBe(180);
    particles.spawnBurst({
      x: 0,
      y: 0.4,
      z: 0,
      kind: 1,
      count: 40,
      speedMin: 0.2,
      speedMax: 0.6,
      upBias: 0.1,
      lifeMin: 2.5,
      lifeMax: 3.5,
    });
    particles.tick({ dt: 0.05, density: 'high', windX: 0, windZ: 0, getHeight: () => 0 });
    const kicked = particles.applyImpulse({
      x: 0,
      y: 0.3,
      z: 0,
      radius: 6.5,
      strength: 12,
      lift: 5,
      dirX: 1,
      dirZ: 0,
      mode: 'radial_blast',
    });
    expect(kicked).toBeGreaterThanOrEqual(20);

    vfx.dispose();
    particles.dispose();
  });

  it('enforces volumetric 3D anti-sticker guard across all 865 moves (zero flat planes, zero Tier S/A flatness)', () => {
    const gObj = globalThis as unknown as { document?: unknown };
    const hadDoc = Object.prototype.hasOwnProperty.call(gObj, 'document');
    const prevDoc = gObj.document;
    if (!hadDoc) {
      gObj.document = {};
    }

    try {
      const scene = new THREE.Scene();
      const particles = createPhysicalParticleField3D(scene);
      const vfx = createPhysicalSkillVfx3D(scene, particles, () => 0);
      const baseChildren = scene.children.length;

      const allSkills = Object.values(SURVIVOR_SKILLS);
      expect(allSkills.length).toBeGreaterThanOrEqual(865);

      const flatPlaneOffenders: string[] = [];
      const unlitStreamOffenders: string[] = [];
      const highFlatnessOffenders: string[] = [];

      for (const skill of allSkills) {
        vfx.clearAll();
        vfx.castMoveVfx({
          skill,
          from: new THREE.Vector3(0, 1.0, 4),
          to: new THREE.Vector3(0, 0.5, -2),
          heavy: false,
          areaMult: 1.0,
        });
        vfx.tick(0.24);
        vfx.tick(0.22);

        const group = scene.children[scene.children.length - 1];
        let total = 0;
        let flatPlanes = 0;
        let openShells = 0;
        let unlitBasic = 0;
        let unlitUv = 0;
        let lit3D = 0;

        group?.traverse((obj) => {
          if (!(obj instanceof THREE.Mesh) || !obj.visible) return;
          const geo = obj.geometry;
          const mat = obj.material as THREE.Material & {
            fragmentShader?: string;
            uniforms?: Record<string, { value: unknown }>;
            customProgramCacheKey?: () => string;
          };
          const isGroundDecal =
            geo instanceof THREE.PlaneGeometry &&
            mat instanceof THREE.ShaderMaterial &&
            typeof mat.fragmentShader === 'string' &&
            mat.fragmentShader.includes('gdFbm');
          if (isGroundDecal) return;

          total++;
          if (geo instanceof THREE.PlaneGeometry) {
            flatPlanes++;
          } else if (
            (geo instanceof THREE.CylinderGeometry || geo instanceof THREE.ConeGeometry) &&
            Boolean((geo as THREE.CylinderGeometry).parameters?.openEnded)
          ) {
            openShells++;
          }

          if (mat instanceof THREE.MeshBasicMaterial) {
            unlitBasic++;
          } else if (mat instanceof THREE.MeshPhongMaterial || mat instanceof THREE.MeshLambertMaterial) {
            lit3D++;
          } else if (mat instanceof THREE.ShaderMaterial) {
            const frag = typeof mat.fragmentShader === 'string' ? mat.fragmentShader : '';
            const uMode = mat.uniforms?.uMode?.value;
            if (frag.includes('uMode') && typeof uMode === 'number' && uMode >= 1.5 && !frag.includes('LIT_3D_V2')) {
              unlitUv++;
            } else {
              lit3D++;
            }
          }
        });

        if (flatPlanes > 0) {
          flatPlaneOffenders.push(`${skill.id}(${flatPlanes})`);
        }
        if (unlitUv > 0) {
          unlitStreamOffenders.push(`${skill.id}(${unlitUv})`);
        }
        if (total > 0) {
          const flatRatio = flatPlanes / total;
          const shellRatio = openShells / total;
          const basicRatio = unlitBasic / total;
          const unlitUvRatio = unlitUv / total;
          const litRatio = lit3D / total;
          const score = Math.max(
            0,
            Math.round(flatRatio * 55 + shellRatio * 38 + unlitUvRatio * 34 + basicRatio * 28 - litRatio * 14),
          );
          if (score >= 32) {
            highFlatnessOffenders.push(`${skill.id}:${score}`);
          }
        }
      }

      vfx.clearAll();
      expect(vfx.getActiveCount()).toBe(0);
      expect(scene.children.length).toBe(baseChildren);
      expect(flatPlaneOffenders).toEqual([]);
      expect(unlitStreamOffenders).toEqual([]);
      expect(highFlatnessOffenders).toEqual([]);

      vfx.dispose();
      particles.dispose();
    } finally {
      if (!hadDoc) {
        delete gObj.document;
      } else {
        gObj.document = prevDoc;
      }
    }
  });
});
