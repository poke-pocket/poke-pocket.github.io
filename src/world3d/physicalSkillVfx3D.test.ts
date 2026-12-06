import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { SURVIVOR_SKILLS, type SurvivorSkillId } from '../data/survivorsTactics';
import { resolveSkillSfxKind } from '../utils/sound';
import { createPhysicalParticleField3D } from './physicalParticleField3D';
import { PIXEL_STYLE_CAT_KEY } from './pixelStylePipeline3D';
import {
  createPhysicalSkillVfx3D,
  resolveSkillVfxArchetype3D,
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
      for (let step = 0; step < totalSteps; step++) {
        vfx.tick(0.05);
        const sh = vfx.consumeCameraShake();
        const fv = vfx.consumeCameraFovPunch();
        skillMaxShake = Math.max(skillMaxShake, sh);
        skillMaxAbsFov = Math.max(skillMaxAbsFov, Math.abs(fv));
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
      expect(skillMaxShake).toBeGreaterThan(0.1);
      if (skillId !== 'earthquake') {
        expect(skillMaxAbsFov).toBeGreaterThan(0.08);
      }
      expect(vfx.getLastCastDurationSec()).toBeGreaterThan(0.5);
      expect(vfx.getActiveCount()).toBe(0);
      expect(vfx.consumeCameraShake()).toBe(0);
      expect(vfx.consumeCameraFovPunch()).toBe(0);
      expect(scene.children.length).toBe(withLightsChildren);
    }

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
});
