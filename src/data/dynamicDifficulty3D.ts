import type { DifficultyId, DifficultyMeta } from './survivorsTactics';
import type { GrowthStage } from '../types/pet';

export interface SquadStrengthFollowerInput {
  level: number;
  stage: GrowthStage;
  skillsCount: number;
  skillUpgradeTotal?: number;
  isAlpha?: boolean;
  isAwakened?: boolean;
  fainted?: boolean;
}

export interface SquadStrengthSummary {
  /** Effective number of followers contributing to the difficulty curve (living weighted higher than fainted) */
  effectiveSquadSize: number;
  /** Raw follower count in party (1..6) */
  partySize: number;
  /** Average pet level across party */
  avgPetLevel: number;
  /** Continuous composite power score (~0.38 for 1× Lv.1 baby -> ~14+ for 6× Lv.30 awakened team) */
  totalPower: number;
  /**
   * Normalized starting position along the difficulty curve:
   * - ~0.36..0.46 for a solo Lv.1–5 starter (calm opening, small cap, 1-by-1 spawns)
   * - ~0.68..0.95 for a 2–3 Pokémon mid-tier squad
   * - ~1.15..1.65 for a 4–6 Pokémon high-level / awakened veteran squad
   */
  curveStartFactor: number;
}

export interface DynamicDifficultySnapshot3D {
  squad: SquadStrengthSummary;
  /** Dynamic concurrent non-boss wild cap (scales gently from 6–8 for solo starter up to diffMeta.maxWildCap+ for full squads) */
  maxWildCap: number;
  /** Interval in seconds between wild spawn waves */
  spawnIntervalSec: number;
  /** Normal wild pack batch size (1 for solo starters -> 2..3 for larger/stronger squads) */
  normalBatchSize: number;
  /** Elapsed seconds before the first Rogue surge ring can trigger */
  surgeUnlockSec: number;
  /** Number of wild Pokémon spawned during a Rogue surge ring */
  surgeBatchSize: number;
  /** Combined wild enemy HP multiplier (squad curve start × time curve × region × difficulty) */
  enemyHpScale: number;
  /** Combined enemy damage multiplier (incorporates squad curve start, region & difficulty) */
  enemyDmgScale: number;
  /** Combined enemy move speed multiplier (slightly calmer for solo low-level starters) */
  enemySpeedScale: number;
  /** Base time curve (smooth quadratic progression over elapsed time) */
  timeCurve: number;
  /** Multiplier on Trainer / Team Rocket spawn cooldown (> 1 = calmer for solo/weak squads) */
  trainerIntervalMult: number;
  /** Max active Pokémon a wild trainer / Rocket grunt can field simultaneously (never 3v1ing a solo starter!) */
  trainerMaxActiveCap: number;
  /** Multiplier on Rescue ambush delay & max poachers */
  rescueDelayMult: number;
  rescuePoacherCount: number;
  /** Multiplier on Guardian boss delay & HP scaling */
  guardianDelayMult: number;
  guardianHpScale: number;
}

const STAGE_POWER_MULT: Record<GrowthStage, number> = {
  baby: 0.82,
  teen: 1.02,
  adult: 1.24,
};

/**
 * Evaluates the live player squad's true combat strength from party size, pet levels,
 * evolution stages, skill depth, Alpha status, Awakening forms & Trainer base ATK.
 */
export function computeSquadStrength3D(params: {
  followers: SquadStrengthFollowerInput[];
  baseAtk: number;
  runLevel: number;
  atkMult?: number;
}): SquadStrengthSummary {
  const { followers, baseAtk, runLevel, atkMult = 1.0 } = params;
  const partySize = Math.max(1, followers.length);

  if (followers.length === 0) {
    return {
      effectiveSquadSize: 1,
      partySize: 1,
      avgPetLevel: 1,
      totalPower: 0.4,
      curveStartFactor: 0.38,
    };
  }

  let totalPower = 0;
  let effectiveSquadSize = 0;
  let levelSum = 0;

  for (const f of followers) {
    const lv = Math.max(1, f.level);
    levelSum += lv;
    const lvMult = 0.48 + Math.min(1.55, (lv - 1) * 0.042);
    const stageMult = STAGE_POWER_MULT[f.stage] ?? 1.0;
    const skillMult =
      1 +
      Math.max(0, f.skillsCount - 1) * 0.13 +
      Math.max(0, f.skillUpgradeTotal ?? 0) * 0.05;
    const alphaMult = f.isAlpha ? 1.16 : 1.0;
    const awakeMult = f.isAwakened ? 1.3 : 1.0;
    const aliveWeight = f.fainted ? 0.35 : 1.0;

    totalPower += lvMult * stageMult * skillMult * alphaMult * awakeMult * aliveWeight;
    effectiveSquadSize += aliveWeight;
  }

  // Factor in trainer meta attack investment lightly (kept bounded so fresh players stay calm)
  const trainerAtkFactor = Math.max(0.75, Math.min(1.45, (baseAtk / 24) * Math.sqrt(Math.max(0.6, atkMult))));
  const runProgressBoost = Math.max(0, runLevel - 1) * 0.055;
  const weightedPower = totalPower * (0.72 + 0.28 * trainerAtkFactor);

  // Smooth sublinear power-to-difficulty mapping:
  //   0.38 (1× Lv.1 baby)      -> ~0.37
  //   0.52 (1× Lv.5 starter)   -> ~0.42
  //   1.98 (2× Lv.10 duo)      -> ~0.80
  //   3.29 (3× Lv.12-14 trio)  -> ~1.01
  //   9.50 (4× Lv.20 squad)    -> ~1.59
  //  20.0+ (6× Lv.28 awakened) -> ~1.85
  const baseStart = 0.10 + Math.pow(Math.max(0.15, weightedPower), 0.46) * 0.43;
  const curveStartFactor = Math.max(0.35, Math.min(1.85, baseStart + runProgressBoost));

  return {
    effectiveSquadSize: Math.max(1, effectiveSquadSize),
    partySize,
    avgPetLevel: levelSum / followers.length,
    totalPower: weightedPower,
    curveStartFactor,
  };
}

/**
 * Computes the complete live difficulty snapshot anchored by the player's squad size & strength!
 * - Solo low-level starter: starts low on the curve (6–8 max wilds, 1-by-1 calm spawns, ~0.5x HP, delayed trainers/bosses)
 * - Full high-level veteran squad: starts directly in mid/late action (high wild caps, multi-packs, punchy bosses)
 */
export function computeDynamicDifficultyCurve3D(params: {
  followers: SquadStrengthFollowerInput[];
  baseAtk: number;
  runLevel: number;
  atkMult?: number;
  elapsedSec: number;
  regionIdx: number;
  diffMeta: DifficultyMeta;
  difficultyId: DifficultyId;
  isRogueMode: boolean;
}): DynamicDifficultySnapshot3D {
  const {
    followers,
    baseAtk,
    runLevel,
    atkMult = 1.0,
    elapsedSec,
    regionIdx,
    diffMeta,
    difficultyId,
    isRogueMode,
  } = params;

  const squad = computeSquadStrength3D({ followers, baseAtk, runLevel, atkMult });
  const cf = squad.curveStartFactor;
  const regionMult = 1 + Math.max(0, regionIdx) * 0.18;

  // Smooth time escalation (slower early ramp for solo weak squads so players have breathing room to catch & level up)
  const rampDivisor = cf < 0.65 ? 74 : cf < 1.0 ? 60 : 50;
  const timeCurve = isRogueMode
    ? 1 + elapsedSec / rampDivisor + Math.pow(elapsedSec / 170, 2)
    : 1 + elapsedSec / (rampDivisor + 14) + Math.pow(elapsedSec / 210, 2);

  // 1. Dynamic Concurrent Wild Cap:
  //    Never flood a single starter with 30+ enemies!
  //    Grows cleanly with both squad size/power AND elapsed run minutes.
  const timeCapAdd = Math.min(10, Math.floor(elapsedSec / 24));
  const rawRogueCap = Math.round(
    diffMeta.maxWildCap * Math.min(1.22, 0.05 + cf * 0.56) + timeCapAdd * Math.min(1, cf + 0.10),
  );
  const maxWildCap = isRogueMode
    ? Math.max(6, Math.min(Math.round(diffMeta.maxWildCap * 1.25), rawRogueCap))
    : Math.max(4, Math.min(10, Math.round(3 + cf * 5.2)));

  // 2. Dynamic Spawn Interval & Batch Size:
  //    Solo Lv.1-5 starter: 1 monster every ~2.2-2.6s; full 6-mon veteran squad: 2-3 monsters every ~0.9-1.2s!
  const squadPaceMult = Math.max(0.42, Math.min(1.38, 0.28 + cf * 0.72));
  const effectiveSpawnRate = Math.max(0.32, diffMeta.spawnRateMult * squadPaceMult);
  const spawnIntervalSec = isRogueMode
    ? Math.max(0.58, (1.28 - Math.min(0.42, elapsedSec * 0.0024)) / effectiveSpawnRate)
    : Math.max(2.0, 4.4 / Math.max(0.45, effectiveSpawnRate));

  const normalBatchSize = !isRogueMode
    ? cf >= 0.95
      ? 2
      : 1
    : cf < 0.62
      ? elapsedSec > 105 && difficultyId !== 'easy'
        ? 2
        : 1
      : cf < 1.02
        ? elapsedSec > 60 && difficultyId !== 'easy'
          ? 2
          : difficultyId === 'nightmare'
            ? 2
            : 1
        : elapsedSec > 45 && difficultyId !== 'easy'
          ? 3
          : 2;

  // 3. Surge Ring Timing & Count:
  const surgeUnlockSec = cf < 0.62 ? 68 : cf < 0.95 ? 46 : 28;
  const baseSurge = difficultyId === 'easy' ? 3 : difficultyId === 'normal' ? 4 : 6;
  const surgeBatchSize = Math.max(2, Math.min(baseSurge, Math.round(baseSurge * Math.min(1.1, 0.34 + cf * 0.62))));

  // 4. Dynamic Enemy HP, Damage & Speed Scaling:
  //    Floor is NO LONGER clamped at 1.0 — weak solo starters fight fair, crisp ~0.48-0.58x HP enemies!
  const hpSquadMult = Math.max(0.45, Math.min(2.1, 0.24 + cf * 0.78));
  const dmgSquadMult = Math.max(0.58, Math.min(1.55, 0.42 + cf * 0.52));
  const speedSquadMult = Math.max(0.84, Math.min(1.12, 0.78 + cf * 0.22));

  const enemyHpScale = timeCurve * hpSquadMult * regionMult * diffMeta.enemyHpMult;
  const enemyDmgScale = dmgSquadMult * regionMult * diffMeta.enemyDmgMult;
  const enemySpeedScale = speedSquadMult * diffMeta.enemySpeedMult;

  // 5. Dynamic Wild Trainer / Rocket / Rescue / Guardian Pacing:
  const trainerIntervalMult = Math.max(0.82, Math.min(1.75, 1.82 - cf * 0.78));
  const trainerMaxActiveCap = Math.max(1, Math.min(3, squad.partySize));
  const rescueDelayMult = Math.max(0.85, Math.min(1.65, 1.72 - cf * 0.68));
  const rescuePoacherCount = squad.partySize <= 1 && cf < 0.72 ? 1 : 2;
  const guardianDelayMult = diffMeta.guardianDelayMult * Math.max(0.88, Math.min(1.65, 1.72 - cf * 0.68));
  const guardianHpScale = Math.max(0.50, Math.min(1.85, 0.34 + cf * 0.68)) * regionMult * diffMeta.enemyHpMult;

  return {
    squad,
    maxWildCap,
    spawnIntervalSec,
    normalBatchSize,
    surgeUnlockSec,
    surgeBatchSize,
    enemyHpScale,
    enemyDmgScale,
    enemySpeedScale,
    timeCurve,
    trainerIntervalMult,
    trainerMaxActiveCap,
    rescueDelayMult,
    rescuePoacherCount,
    guardianDelayMult,
    guardianHpScale,
  };
}
