import { describe, expect, it } from 'vitest';
import { DIFFICULTIES } from './survivorsTactics';
import { computeDynamicDifficultyCurve3D, computeSquadStrength3D } from './dynamicDifficulty3D';

const getDiff = (id: 'easy' | 'normal' | 'hard' | 'nightmare') =>
  DIFFICULTIES.find((d) => d.id === id)!;

describe('Squad-Adaptive Dynamic Difficulty Curve 3D', () => {
  it('starts low & calm for a solo Lv.1-5 starter so 1 Pokemon is never swarmed by hordes', () => {
    const normal = getDiff('normal');
    const soloLv1 = computeDynamicDifficultyCurve3D({
      followers: [{ level: 1, stage: 'baby', skillsCount: 1 }],
      baseAtk: 20,
      runLevel: 1,
      elapsedSec: 5,
      regionIdx: 0,
      diffMeta: normal,
      difficultyId: 'normal',
      isRogueMode: true,
    });

    expect(soloLv1.maxWildCap).toBeLessThanOrEqual(9);
    expect(soloLv1.maxWildCap).toBeGreaterThanOrEqual(6);
    expect(soloLv1.normalBatchSize).toBe(1);
    expect(soloLv1.spawnIntervalSec).toBeGreaterThanOrEqual(2.0);
    expect(soloLv1.surgeUnlockSec).toBeGreaterThanOrEqual(60);
    expect(soloLv1.surgeBatchSize).toBeLessThanOrEqual(3);
    expect(soloLv1.enemyHpScale).toBeLessThan(0.6);
    expect(soloLv1.enemyDmgScale).toBeLessThan(0.65);
    expect(soloLv1.trainerMaxActiveCap).toBe(1);
    expect(soloLv1.rescuePoacherCount).toBe(1);
    expect(soloLv1.trainerIntervalMult).toBeGreaterThan(1.3);
    expect(soloLv1.guardianDelayMult).toBeGreaterThan(1.4);
  });

  it('smoothly raises curve starting point as squad size, pet level, evolution & awakenings grow', () => {
    const normal = getDiff('normal');
    const solo = computeDynamicDifficultyCurve3D({
      followers: [{ level: 5, stage: 'baby', skillsCount: 1 }],
      baseAtk: 22,
      runLevel: 1,
      elapsedSec: 10,
      regionIdx: 0,
      diffMeta: normal,
      difficultyId: 'normal',
      isRogueMode: true,
    });
    const trio = computeDynamicDifficultyCurve3D({
      followers: [
        { level: 14, stage: 'teen', skillsCount: 2, skillUpgradeTotal: 2 },
        { level: 12, stage: 'teen', skillsCount: 2, skillUpgradeTotal: 1 },
        { level: 10, stage: 'baby', skillsCount: 2 },
      ],
      baseAtk: 26,
      runLevel: 4,
      elapsedSec: 10,
      regionIdx: 0,
      diffMeta: normal,
      difficultyId: 'normal',
      isRogueMode: true,
    });
    const fullVeteran = computeDynamicDifficultyCurve3D({
      followers: Array.from({ length: 6 }, () => ({
        level: 28,
        stage: 'adult' as const,
        skillsCount: 4,
        skillUpgradeTotal: 5,
        isAlpha: true,
        isAwakened: true,
      })),
      baseAtk: 34,
      runLevel: 8,
      elapsedSec: 10,
      regionIdx: 0,
      diffMeta: normal,
      difficultyId: 'normal',
      isRogueMode: true,
    });

    expect(solo.squad.curveStartFactor).toBeLessThan(trio.squad.curveStartFactor);
    expect(trio.squad.curveStartFactor).toBeLessThan(fullVeteran.squad.curveStartFactor);

    expect(solo.maxWildCap).toBeLessThan(trio.maxWildCap);
    expect(trio.maxWildCap).toBeLessThan(fullVeteran.maxWildCap);
    expect(fullVeteran.maxWildCap).toBeGreaterThanOrEqual(26);

    expect(solo.spawnIntervalSec).toBeGreaterThan(trio.spawnIntervalSec);
    expect(trio.spawnIntervalSec).toBeGreaterThan(fullVeteran.spawnIntervalSec);

    expect(solo.enemyHpScale).toBeLessThan(trio.enemyHpScale);
    expect(trio.enemyHpScale).toBeLessThan(fullVeteran.enemyHpScale);
    expect(fullVeteran.trainerMaxActiveCap).toBe(3);
  });

  it('preserves strict difficulty ordering easy < normal < hard < nightmare for any squad', () => {
    const squad = [
      { level: 10, stage: 'teen' as const, skillsCount: 2 },
      { level: 10, stage: 'teen' as const, skillsCount: 2 },
    ];
    const evalTier = (id: 'easy' | 'normal' | 'hard' | 'nightmare') =>
      computeDynamicDifficultyCurve3D({
        followers: squad,
        baseAtk: 24,
        runLevel: 3,
        elapsedSec: 45,
        regionIdx: 0,
        diffMeta: getDiff(id),
        difficultyId: id,
        isRogueMode: true,
      });

    const easy = evalTier('easy');
    const normal = evalTier('normal');
    const hard = evalTier('hard');
    const nightmare = evalTier('nightmare');

    expect(easy.enemyHpScale).toBeLessThan(normal.enemyHpScale);
    expect(normal.enemyHpScale).toBeLessThan(hard.enemyHpScale);
    expect(hard.enemyHpScale).toBeLessThan(nightmare.enemyHpScale);

    expect(easy.maxWildCap).toBeLessThan(normal.maxWildCap);
    expect(normal.maxWildCap).toBeLessThan(hard.maxWildCap);
    expect(hard.maxWildCap).toBeLessThan(nightmare.maxWildCap);

    // Fainted teammates soften live effective squad strength
    const healthyStr = computeSquadStrength3D({
      followers: [
        { level: 15, stage: 'adult', skillsCount: 3, fainted: false },
        { level: 15, stage: 'adult', skillsCount: 3, fainted: false },
      ],
      baseAtk: 25,
      runLevel: 4,
    });
    const halfFaintedStr = computeSquadStrength3D({
      followers: [
        { level: 15, stage: 'adult', skillsCount: 3, fainted: false },
        { level: 15, stage: 'adult', skillsCount: 3, fainted: true },
      ],
      baseAtk: 25,
      runLevel: 4,
    });
    expect(halfFaintedStr.curveStartFactor).toBeLessThan(healthyStr.curveStartFactor);
  });
});
