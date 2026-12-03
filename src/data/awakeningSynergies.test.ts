import { describe, expect, it } from 'vitest';
import { AWAKENING_PACT_CATALOG, evaluateAwakeningSynergies } from './awakeningSynergies';
import { buildDynamicLevelChoices } from './runSkillUpgrades3D';
import { computeMetaCombatBonuses, createInitialMetaProgress } from './metaProgression';

describe('Awakening Synergies, Trainer Progression & Level-Up Draft', () => {
  it('activates hidden Trinity Resonance when Mega + G-Max + Terastal are on the field together', () => {
    const res = evaluateAwakeningSynergies(
      [
        { awakeningKind: 'mega', permanentAwakened: true },
        { awakeningKind: 'gmax', permanentAwakened: true },
        { awakeningKind: 'terastal', permanentAwakened: true },
        { isAlpha: true, awakeningKind: 'mega', permanentAwakened: true },
      ],
      ['trinity_harmony', 'gmax_fortress', 'tera_prism_chain'],
      'zh',
    );
    expect(res.hasTrinity).toBe(true);
    expect(res.megaCount).toBe(2);
    expect(res.gmaxCount).toBe(1);
    expect(res.teraCount).toBe(1);
    expect(res.alphaCount).toBe(1);
    expect(res.dmgMult).toBeGreaterThan(1.7);
    expect(res.cdMult).toBeLessThan(0.85);
    expect(res.keystoneNovaEvery).toBe(2);
    expect(res.teraShatterChance).toBe(0.75);
    expect(res.activeBadges.some((b) => b.id === 'trinity_resonance')).toBe(true);
    expect(res.activeBadges.some((b) => b.id === 'dual_mega')).toBe(true);
    expect(res.activeBadges.some((b) => b.id === 'alpha_dominion')).toBe(true);
  });

  it('scales Awakening Slots and bonuses from both Trainer Rank and Lab Upgrades', () => {
    const baseMeta = createInitialMetaProgress();
    const baseBonuses = computeMetaCombatBonuses(baseMeta);
    expect(baseBonuses.awakeningSlots).toBe(1);
    expect(baseBonuses.awakeningDurationSec).toBe(10);

    const upgradedMeta = {
      ...baseMeta,
      unlockedBadges: ['boulder_badge', 'cascade_badge', 'thunder_badge'],
      labLevels: {
        mega_resonance: 3,
        awakening_slots: 2,
        alpha_radar: 2,
        trinity_catalyst: 2,
      },
    };
    const upBonuses = computeMetaCombatBonuses(upgradedMeta);
    expect(upBonuses.awakeningSlots).toBe(6); // Rank Lv.4 (4) + Lab (2) capped at 6
    expect(upBonuses.awakeningDurationSec).toBe(18.5); // 14 + 3*1.5
    expect(upBonuses.awakeningDmgBonus).toBeCloseTo(0.3, 5); // 0.12 + 3*0.06
    expect(upBonuses.alphaSpawnRateBonus).toBeCloseTo(0.05, 5);
    expect(upBonuses.awakeningProcDmgMult).toBeCloseTo(1.3, 5);
  });

  it('guarantees an Awakening Draft card on Trainer Level-Up milestones when slots remain', () => {
    const choices = buildDynamicLevelChoices({
      followers: [
        {
          id: 'f_zard',
          species: 'charmander',
          name: '喷火龙',
          stage: 'adult',
          level: 1,
          role: 'dps',
          skills: ['flamethrower'],
        },
      ],
      passiveLevels: {},
      banishedIds: new Set(),
      runLevel: 3,
      maxAwakeningSlots: 1,
      lang: 'zh',
      rng: () => 0.1,
    });
    expect(choices.some((c) => c.kind === 'awaken_follower')).toBe(true);
    expect(AWAKENING_PACT_CATALOG.length).toBe(6);
  });
});
