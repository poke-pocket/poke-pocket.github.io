import { describe, expect, it } from 'vitest';
import { NATURE_ORDER } from './catalog/naturesAndMetrics';
import {
  NATURE_BEHAVIOR_3D,
  resolveNatureBehavior3D,
  rollWildPokemonNature3D,
} from './pokemonNatureAI3D';
import { rollSafeZoneReaction3D } from './enemyMovementAI3D';

describe('pokemonNatureAI3D', () => {
  it('defines distinct behavioral profiles for all 8 canonical Pokémon natures', () => {
    for (const n of NATURE_ORDER) {
      const prof = resolveNatureBehavior3D(n);
      expect(prof.id).toBe(n);
      expect(prof.idleLines.length).toBeGreaterThanOrEqual(2);
    }

    // Adamant pushes forward aggressively; Timid tucks behind trainer & backpedals early
    expect(NATURE_BEHAVIOR_3D.adamant.forwardLeadBias).toBeGreaterThan(0.8);
    expect(NATURE_BEHAVIOR_3D.adamant.idealCombatDistMul).toBeLessThan(0.8);
    expect(NATURE_BEHAVIOR_3D.adamant.lowHpBraveDmgBonus).toBeGreaterThan(0);

    expect(NATURE_BEHAVIOR_3D.timid.forwardLeadBias).toBeLessThan(-1.0);
    expect(NATURE_BEHAVIOR_3D.timid.skittishBackpedalDist).toBeGreaterThan(4.5);
    expect(NATURE_BEHAVIOR_3D.timid.idealCombatDistMul).toBeGreaterThan(1.3);

    // Gentle clings close; Relaxed moves slowly & naps; Jolly/Naughty bounce energetically; Naive scouts loot; Serious boosts focus crit
    expect(NATURE_BEHAVIOR_3D.gentle.followDistMul).toBeLessThan(0.7);
    expect(NATURE_BEHAVIOR_3D.gentle.idleVfx).toBe('heart');
    expect(NATURE_BEHAVIOR_3D.relaxed.speedMul).toBeLessThan(0.85);
    expect(NATURE_BEHAVIOR_3D.relaxed.idleQuirk).toBe('nap_doze');
    expect(NATURE_BEHAVIOR_3D.jolly.hopMul).toBeGreaterThan(1.4);
    expect(NATURE_BEHAVIOR_3D.naughty.wanderRadius).toBeGreaterThan(3.0);
    expect(NATURE_BEHAVIOR_3D.naive.lootCuriosityRadius).toBeGreaterThan(6.0);
    expect(NATURE_BEHAVIOR_3D.serious.focusCritBonus).toBeGreaterThan(0.04);
  });

  it('biases wild nature rolls by temperament while preserving full diversity', () => {
    let seed = 4242;
    const rng = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    const seenAggro = new Set<string>();
    const seenDocile = new Set<string>();
    for (let i = 0; i < 120; i++) {
      seenAggro.add(rollWildPokemonNature3D('aggressive', rng));
      seenDocile.add(rollWildPokemonNature3D('docile', rng));
    }
    expect(seenAggro.size).toBe(8);
    expect(seenDocile.size).toBe(8);
  });

  it('shifts safe-zone reactions significantly between Adamant and Timid wild Pokémon', () => {
    const sampleBolts = (nature: 'adamant' | 'timid') => {
      let seed = 9001;
      const rng = () => {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
      };
      let bolts = 0;
      for (let i = 0; i < 200; i++) {
        const rx = rollSafeZoneReaction3D({
          species: 'rattata',
          nature,
          zoneKind: 'safe_camp',
          zoneCenterX: 0,
          zoneCenterZ: 0,
          zoneRadius: 8,
          enemyX: 10,
          enemyZ: 0,
          rng,
        });
        if (rx.kind === 'skittish_bolt') bolts++;
      }
      return bolts;
    };
    expect(sampleBolts('timid')).toBeGreaterThan(sampleBolts('adamant') * 3);
  });
});
