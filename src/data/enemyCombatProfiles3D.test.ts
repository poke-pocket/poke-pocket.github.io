import { describe, expect, it } from 'vitest';
import { SPECIES_CATALOG } from './catalog';
import { DIFFICULTIES, ENEMY_TRAINER_ROSTER } from './survivorsTactics';
import {
  COMBAT_PROFILE_SPECIES_SETS,
  pickBossPattern3D,
  pickEnemyAttackStyle3D,
  resolveEnemyCombatProfile3D,
} from './enemyCombatProfiles3D';
import type { SpeciesId } from '../types/pet';

describe('enemyCombatProfiles3D & trainer squads', () => {
  it('assigns authentic non-generic projectile sprites across all catalog species', () => {
    const allSpecies = Object.keys(SPECIES_CATALOG) as SpeciesId[];
    expect(allSpecies.length).toBeGreaterThan(20);
    for (const sp of allSpecies) {
      const prof = resolveEnemyCombatProfile3D(sp, 'adult');
      expect((prof.projFramesKey as string)).not.toBe('enemyOrb');
      expect(prof.projSpeed).toBeGreaterThan(5);
      expect(prof.lungeSpeedMult).toBeGreaterThan(2);
    }
  });

  it('gives iconic species distinctive signature styles (lunge, lob, telegraph, barrage)', () => {
    const machop = resolveEnemyCombatProfile3D('machop', 'teen');
    expect(machop.primaryStyle).toBe('lunge');
    expect(machop.projFramesKey).toBe('fightingFist');

    const onix = resolveEnemyCombatProfile3D('onix', 'adult');
    expect(onix.primaryStyle).toBe('lunge');
    expect(onix.lungeStyle).toBe('slam');
    expect(onix.telegraphKind).toBe('crag_slam');
    expect(onix.projFramesKey).toBe('rockBoulder');

    const lapras = resolveEnemyCombatProfile3D('lapras', 'adult');
    expect(lapras.projFramesKey).toBe('iceCrystal');
    expect(lapras.telegraphKind).toBe('ice_burst');

    const pidgey = resolveEnemyCombatProfile3D('pidgey', 'teen');
    expect(pidgey.lungeStyle).toBe('aerial');
    expect(pidgey.projFramesKey).toBe('windCrescent');

    const pikachu = resolveEnemyCombatProfile3D('pikachu', 'adult');
    expect(pikachu.telegraphKind).toBe('thunderbolt');
    expect(pikachu.lungeStyle).toBe('volt');
    expect(pikachu.projFramesKey).toBe('electricOrb');

    const oddish = resolveEnemyCombatProfile3D('oddish', 'teen');
    expect(oddish.primaryStyle).toBe('lob');
    expect(oddish.projFramesKey).toBe('poisonGlob');
    expect(oddish.projGravity).toBeGreaterThan(8);
  });

  it('falls back cleanly when lunge or telegraph cannot fire', () => {
    const machop = resolveEnemyCombatProfile3D('machop', 'teen');
    expect(pickEnemyAttackStyle3D(machop, 6.0, 0.1, false)).toBe('lunge');
    // Out of lunge range -> falls back to secondary fighting shockwave barrage
    expect(pickEnemyAttackStyle3D(machop, 15.0, 0.1, false)).toBe('barrage');

    const pikachu = resolveEnemyCombatProfile3D('pikachu', 'teen');
    // Telegraph already active -> uses volt lunge in range or electric barrage at distance
    expect(pickEnemyAttackStyle3D(pikachu, 7.0, 0.1, true)).toBe('lunge');
    expect(pickEnemyAttackStyle3D(pikachu, 15.0, 0.1, true)).toBe('barrage');
  });

  it('rotates Boss patterns across fan, lunge/telegraph, and elemental nova', () => {
    const onix = resolveEnemyCombatProfile3D('onix', 'adult');
    expect(pickBossPattern3D(onix, 1, 8.0, false)).toBe('signature_fan');
    expect(pickBossPattern3D(onix, 2, 8.0, false)).toBe('signature_lunge');
    expect(pickBossPattern3D(onix, 3, 8.0, false)).toBe('signature_nova');
  });

  it('provides valid multi-Pokémon squads for every enemy trainer in ENEMY_TRAINER_ROSTER', () => {
    expect(ENEMY_TRAINER_ROSTER.length).toBeGreaterThanOrEqual(7);
    for (const tr of ENEMY_TRAINER_ROSTER) {
      expect(tr.squad.length).toBeGreaterThanOrEqual(2);
      expect(tr.maxActive).toBeGreaterThanOrEqual(1);
      for (const m of tr.squad) {
        expect(SPECIES_CATALOG[m.species]).toBeDefined();
      }
    }
  });

  it('contains zero invalid or evolved-form dead species IDs in all curated combat profile sets', () => {
    for (const [setName, spSet] of Object.entries(COMBAT_PROFILE_SPECIES_SETS)) {
      for (const id of spSet) {
        expect(SPECIES_CATALOG[id as SpeciesId], `Dead species ID "${id}" in ${setName}`).toBeDefined();
      }
    }
  });

  it('orders DIFFICULTIES monotonically from relaxed Easy to intense Nightmare', () => {
    expect(DIFFICULTIES.map((d) => d.id)).toEqual(['easy', 'normal', 'hard', 'nightmare']);
    for (let i = 0; i < DIFFICULTIES.length - 1; i++) {
      const a = DIFFICULTIES[i];
      const b = DIFFICULTIES[i + 1];
      expect(a.enemyHpMult).toBeLessThan(b.enemyHpMult);
      expect(a.enemyDmgMult).toBeLessThan(b.enemyDmgMult);
      expect(a.spawnRateMult).toBeLessThan(b.spawnRateMult);
      expect(a.maxWildCap).toBeLessThan(b.maxWildCap);
      expect(a.enemySpeedMult).toBeLessThan(b.enemySpeedMult);
      expect(a.enemyAttackCdMult).toBeGreaterThan(b.enemyAttackCdMult);
      expect(a.guardianDelayMult).toBeGreaterThan(b.guardianDelayMult);
    }
    expect(DIFFICULTIES[0].playerRegenPerSec).toBeGreaterThan(DIFFICULTIES[1].playerRegenPerSec);
  });
});
