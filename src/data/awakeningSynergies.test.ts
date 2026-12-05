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

  it('strictly gates Terastal, Mega & Gigantamax cards behind Pet Lv, Stage, Bond, Badges & Run Progress', () => {
    // 1. Early Lv.3 run with a fresh Lv.1 Bond Lv.1 Lapras must NEVER roll Gigantamax or Terastal!
    const earlyChoices = buildDynamicLevelChoices({
      followers: [
        {
          id: 'f_lapras_early',
          species: 'lapras',
          name: '海歌姬',
          stage: 'adult',
          level: 1,
          bondLevel: 1,
          role: 'tank',
          skills: ['surf'],
        },
      ],
      passiveLevels: {},
      banishedIds: new Set(),
      runLevel: 3,
      maxAwakeningSlots: 2,
      trainerRankLevel: 1,
      badgeCount: 0,
      bossesDefeated: 0,
      lang: 'zh',
      rng: () => 0.05,
    });
    expect(earlyChoices.some((c) => c.kind === 'awaken_follower')).toBe(false);

    // 2. Mid-run Lv.5 with Pet Lv.6 + Bond Lv.3 + 2 moves gracefully unlocks Terastal (NOT Gigantamax yet!)
    const midChoices = buildDynamicLevelChoices({
      followers: [
        {
          id: 'f_lapras_mid',
          species: 'lapras',
          name: '海歌姬',
          stage: 'adult',
          level: 6,
          bondLevel: 3,
          role: 'tank',
          skills: ['surf', 'ice_beam'],
        },
      ],
      passiveLevels: {},
      banishedIds: new Set(),
      runLevel: 5,
      maxAwakeningSlots: 1,
      trainerRankLevel: 1,
      badgeCount: 0,
      bossesDefeated: 0,
      lang: 'zh',
      rng: () => 0.05,
    });
    const midAwake = midChoices.find((c) => c.kind === 'awaken_follower');
    expect(midAwake?.awakeningKind).toBe('terastal');

    // 3. Mature Lv.18 Adult Charizard + Bond Lv.5 + Rank 2 + 3 moves at Run Lv.7 unlocks Mega Evolution!
    const megaChoices = buildDynamicLevelChoices({
      followers: [
        {
          id: 'f_zard',
          species: 'charmander',
          name: '喷火龙',
          stage: 'adult',
          level: 18,
          bondLevel: 5,
          role: 'dps',
          skills: ['flamethrower', 'ember', 'dragon_claw'],
        },
      ],
      passiveLevels: {},
      banishedIds: new Set(),
      runLevel: 7,
      maxAwakeningSlots: 1,
      trainerRankLevel: 2,
      badgeCount: 0,
      bossesDefeated: 0,
      lang: 'zh',
      rng: () => 0.1,
    });
    const megaCard = megaChoices.find((c) => c.kind === 'awaken_follower');
    expect(megaCard?.awakeningKind).toBe('mega');

    // 4. Gigantamax Lapras stays locked at Run Lv.9 if no boss defeated yet, then unlocks once Boss KO >= 1 (or Run Lv.12+)!
    const gmaxBlockedNoBoss = buildDynamicLevelChoices({
      followers: [
        {
          id: 'f_lapras_gmax',
          species: 'lapras',
          name: '海歌姬',
          stage: 'adult',
          level: 22,
          bondLevel: 5,
          preferredAwakeningForm: 'lapras_gmax',
          role: 'tank',
          skills: ['surf', 'ice_beam', 'blizzard'],
        },
      ],
      passiveLevels: {},
      banishedIds: new Set(),
      runLevel: 9,
      maxAwakeningSlots: 1,
      trainerRankLevel: 3,
      badgeCount: 1,
      bossesDefeated: 0,
      lang: 'zh',
      rng: () => 0.05,
    });
    expect(gmaxBlockedNoBoss.some((c) => c.awakeningKind === 'gmax')).toBe(false);

    const gmaxUnlocked = buildDynamicLevelChoices({
      followers: [
        {
          id: 'f_lapras_gmax',
          species: 'lapras',
          name: '海歌姬',
          stage: 'adult',
          level: 22,
          bondLevel: 5,
          preferredAwakeningForm: 'lapras_gmax',
          role: 'tank',
          skills: ['surf', 'ice_beam', 'blizzard'],
        },
      ],
      passiveLevels: {},
      banishedIds: new Set(),
      runLevel: 10,
      maxAwakeningSlots: 1,
      trainerRankLevel: 3,
      badgeCount: 1,
      bossesDefeated: 1,
      lang: 'zh',
      rng: () => 0.05,
    });
    expect(gmaxUnlocked.some((c) => c.awakeningKind === 'gmax')).toBe(true);
    expect(AWAKENING_PACT_CATALOG.length).toBe(6);
  });
});
