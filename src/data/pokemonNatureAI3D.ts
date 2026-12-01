import { NATURE_ORDER } from './catalog/naturesAndMetrics';
import type { NatureId } from '../types/pet';

export type NatureIdleQuirkKind3D =
  | 'flex_stomp'   // 固执: 握拳踏步展示斗志
  | 'happy_hop'    // 爽朗: 开心连跳
  | 'heart_nuzzle' // 温顺: 贴近主角冒出爱心蹭蹭
  | 'shy_peek'     // 胆小: 躲在主角身后偷瞄
  | 'nap_doze'     // 悠闲: 原地打盹冒出小瞌睡
  | 'prank_spin'   // 调皮: 四处探头恶作剧乱蹦
  | 'alert_stance' // 认真: 笔直立正警戒四周
  | 'sniff_wander'; // 天真: 东张西望嗅嗅地面/贪吃找果子

export interface NatureBehaviorProfile3D {
  id: NatureId;
  name: string;
  shortTag: string;
  /** Multiplier for follow distance around the trainer */
  followDistMul: number;
  /** Forward (+) or behind (-) trainer positioning bias in meters */
  forwardLeadBias: number;
  /** Movement stride speed multiplier for followers */
  speedMul: number;
  /** Bounce/hop visual height multiplier while moving */
  hopMul: number;
  /** Combat ideal spacing multiplier (<1 pushes in, >1 keeps distance) */
  idealCombatDistMul: number;
  /** If an enemy enters within this distance (m), follower actively retreats back */
  skittishBackpedalDist: number;
  /** Radius (m) within which out-of-combat follower excitedly detours to scoop nearby loot */
  lootCuriosityRadius: number;
  /** Out-of-combat idle wander radius around rest spot */
  wanderRadius: number;
  /** Seconds between idle wandering shifts */
  wanderIntervalSec: number;
  /** Idle personality quirk animation & callout */
  idleQuirk: NatureIdleQuirkKind3D;
  idleVfx: 'heart' | 'sleep' | 'spark' | 'star' | 'none';
  idleLines: string[];
  calloutColor: string;
  /** Subtle authentic combat flavor bonus */
  lowHpBraveDmgBonus: number;
  focusCritBonus: number;
  /** Wild Pokémon movement & encounter modifiers */
  wildAggroRangeMul: number;
  wildSpeedMul: number;
  wildPreferStill: boolean;
  /** Safe-zone boundary reaction weight deltas */
  safeZoneWeightBias: {
    stare_outside?: number;
    impatient_linger?: number;
    hop_and_scurry?: number;
    curious_tilt?: number;
    taunt_pace?: number;
    skittish_bolt?: number;
  };
}

export const NATURE_BEHAVIOR_3D: Record<NatureId, NatureBehaviorProfile3D> = {
  adamant: {
    id: 'adamant',
    name: '固执',
    shortTag: '固执·冲锋',
    followDistMul: 1.12,
    forwardLeadBias: 1.25,
    speedMul: 1.05,
    hopMul: 0.82,
    idealCombatDistMul: 0.72,
    skittishBackpedalDist: 0,
    lootCuriosityRadius: 0,
    wanderRadius: 1.2,
    wanderIntervalSec: 6.2,
    idleQuirk: 'flex_stomp',
    idleVfx: 'spark',
    idleLines: ['哼，绝不退缩！', '正面迎击！', '再来一场！'],
    calloutColor: '#ff6b6b',
    lowHpBraveDmgBonus: 0.12,
    focusCritBonus: 0,
    wildAggroRangeMul: 1.24,
    wildSpeedMul: 1.04,
    wildPreferStill: false,
    safeZoneWeightBias: { stare_outside: 22, taunt_pace: 18, skittish_bolt: -6 },
  },
  jolly: {
    id: 'jolly',
    name: '爽朗',
    shortTag: '爽朗·跃动',
    followDistMul: 1.06,
    forwardLeadBias: 0.85,
    speedMul: 1.15,
    hopMul: 1.55,
    idealCombatDistMul: 0.96,
    skittishBackpedalDist: 0,
    lootCuriosityRadius: 4.5,
    wanderRadius: 2.6,
    wanderIntervalSec: 3.4,
    idleQuirk: 'happy_hop',
    idleVfx: 'star',
    idleLines: ['好开心呀♪', '前面有好玩的！', '出发冒险吧！'],
    calloutColor: '#ffd43b',
    lowHpBraveDmgBonus: 0,
    focusCritBonus: 0.02,
    wildAggroRangeMul: 1.0,
    wildSpeedMul: 1.14,
    wildPreferStill: false,
    safeZoneWeightBias: { hop_and_scurry: 20, curious_tilt: 10 },
  },
  gentle: {
    id: 'gentle',
    name: '温顺',
    shortTag: '温顺·贴身',
    followDistMul: 0.62,
    forwardLeadBias: -0.25,
    speedMul: 0.96,
    hopMul: 0.85,
    idealCombatDistMul: 1.12,
    skittishBackpedalDist: 3.1,
    lootCuriosityRadius: 0,
    wanderRadius: 0.85,
    wanderIntervalSec: 7.4,
    idleQuirk: 'heart_nuzzle',
    idleVfx: 'heart',
    idleLines: ['蹭蹭你~', '一直陪着你♪', '别受伤哦~'],
    calloutColor: '#f783ac',
    lowHpBraveDmgBonus: 0,
    focusCritBonus: 0,
    wildAggroRangeMul: 0.72,
    wildSpeedMul: 0.88,
    wildPreferStill: true,
    safeZoneWeightBias: { curious_tilt: 22, impatient_linger: 8, taunt_pace: -8 },
  },
  timid: {
    id: 'timid',
    name: '胆小',
    shortTag: '胆小·警惕',
    followDistMul: 0.84,
    forwardLeadBias: -1.5,
    speedMul: 1.1,
    hopMul: 1.15,
    idealCombatDistMul: 1.42,
    skittishBackpedalDist: 5.4,
    lootCuriosityRadius: 0,
    wanderRadius: 0.9,
    wanderIntervalSec: 5.5,
    idleQuirk: 'shy_peek',
    idleVfx: 'none',
    idleLines: ['躲在你后面…', '刚才那是什么声音?!', '小心一点呀…'],
    calloutColor: '#74c0fc',
    lowHpBraveDmgBonus: 0,
    focusCritBonus: 0.03,
    wildAggroRangeMul: 0.68,
    wildSpeedMul: 1.12,
    wildPreferStill: false,
    safeZoneWeightBias: { skittish_bolt: 28, hop_and_scurry: 16, stare_outside: -14, taunt_pace: -10 },
  },
  relaxed: {
    id: 'relaxed',
    name: '悠闲',
    shortTag: '悠闲·小憩',
    followDistMul: 1.22,
    forwardLeadBias: -0.95,
    speedMul: 0.78,
    hopMul: 0.45,
    idealCombatDistMul: 1.02,
    skittishBackpedalDist: 0,
    lootCuriosityRadius: 0,
    wanderRadius: 0.45,
    wanderIntervalSec: 9.5,
    idleQuirk: 'nap_doze',
    idleVfx: 'sleep',
    idleLines: ['呼…歇会儿~', '不急嘛，慢慢走…', '晒太阳好舒服…'],
    calloutColor: '#69db7c',
    lowHpBraveDmgBonus: 0,
    focusCritBonus: 0,
    wildAggroRangeMul: 0.7,
    wildSpeedMul: 0.74,
    wildPreferStill: true,
    safeZoneWeightBias: { impatient_linger: 18, stare_outside: 12, skittish_bolt: -6 },
  },
  naughty: {
    id: 'naughty',
    name: '调皮',
    shortTag: '调皮·整活',
    followDistMul: 1.32,
    forwardLeadBias: 1.4,
    speedMul: 1.12,
    hopMul: 1.46,
    idealCombatDistMul: 0.9,
    skittishBackpedalDist: 0,
    lootCuriosityRadius: 5.6,
    wanderRadius: 3.3,
    wanderIntervalSec: 2.8,
    idleQuirk: 'prank_spin',
    idleVfx: 'star',
    idleLines: ['略略略~抓不到！', '嘿嘿，捣蛋去！', '看我的恶作剧！'],
    calloutColor: '#ffa94d',
    lowHpBraveDmgBonus: 0.04,
    focusCritBonus: 0.02,
    wildAggroRangeMul: 1.16,
    wildSpeedMul: 1.09,
    wildPreferStill: false,
    safeZoneWeightBias: { hop_and_scurry: 24, taunt_pace: 18, skittish_bolt: -4 },
  },
  serious: {
    id: 'serious',
    name: '认真',
    shortTag: '认真·列阵',
    followDistMul: 0.92,
    forwardLeadBias: 0.3,
    speedMul: 1.06,
    hopMul: 0.72,
    idealCombatDistMul: 1.0,
    skittishBackpedalDist: 0,
    lootCuriosityRadius: 0,
    wanderRadius: 0.55,
    wanderIntervalSec: 8.2,
    idleQuirk: 'alert_stance',
    idleVfx: 'none',
    idleLines: ['保持阵型。', '全神贯注。', '已锁定破绽。'],
    calloutColor: '#b197fc',
    lowHpBraveDmgBonus: 0,
    focusCritBonus: 0.06,
    wildAggroRangeMul: 1.08,
    wildSpeedMul: 1.04,
    wildPreferStill: true,
    safeZoneWeightBias: { stare_outside: 18, impatient_linger: 12, hop_and_scurry: -8 },
  },
  naive: {
    id: 'naive',
    name: '天真',
    shortTag: '天真·好奇',
    followDistMul: 1.16,
    forwardLeadBias: 0.5,
    speedMul: 1.04,
    hopMul: 1.38,
    idealCombatDistMul: 0.98,
    skittishBackpedalDist: 0,
    lootCuriosityRadius: 7.5,
    wanderRadius: 3.0,
    wanderIntervalSec: 3.2,
    idleQuirk: 'sniff_wander',
    idleVfx: 'star',
    idleLines: ['哇！亮晶晶的！', '有甜果的香味~', '那个是什么呀？'],
    calloutColor: '#66d9e8',
    lowHpBraveDmgBonus: 0,
    focusCritBonus: 0,
    wildAggroRangeMul: 0.88,
    wildSpeedMul: 0.98,
    wildPreferStill: false,
    safeZoneWeightBias: { curious_tilt: 26, hop_and_scurry: 16, taunt_pace: -6 },
  },
};

export function resolveNatureBehavior3D(nature?: NatureId): NatureBehaviorProfile3D {
  if (nature && NATURE_BEHAVIOR_3D[nature]) {
    return NATURE_BEHAVIOR_3D[nature];
  }
  return NATURE_BEHAVIOR_3D.jolly;
}

export function rollWildPokemonNature3D(
  temperament?: 'docile' | 'territorial' | 'aggressive',
  rng: () => number = Math.random,
): NatureId {
  const weights: Record<NatureId, number> = {
    adamant: 12,
    jolly: 14,
    gentle: 12,
    timid: 12,
    relaxed: 12,
    naughty: 13,
    serious: 12,
    naive: 13,
  };
  if (temperament === 'aggressive') {
    weights.adamant += 14;
    weights.naughty += 10;
    weights.serious += 6;
    weights.gentle -= 6;
    weights.timid -= 6;
  } else if (temperament === 'docile') {
    weights.gentle += 14;
    weights.relaxed += 12;
    weights.naive += 10;
    weights.timid += 8;
    weights.adamant -= 8;
  }
  const total = NATURE_ORDER.reduce((sum, n) => sum + Math.max(1, weights[n]), 0);
  let pick = rng() * total;
  for (const n of NATURE_ORDER) {
    pick -= Math.max(1, weights[n]);
    if (pick <= 0) return n;
  }
  return 'jolly';
}
