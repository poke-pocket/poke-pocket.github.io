import type { AppLanguage } from '../types/pet';
import type { AwakeningKind } from './awakeningForms';

/**
 * Horizontally extensible registry of:
 * 1. In-run Awakening Build Pacts (`AWAKENING_PACT_CATALOG`) offered in Trainer Level-Up 3-pick drafts.
 * 2. Cross-system Squad Resonance Synergies (`AWAKENING_SYNERGY_DEFS` + `evaluateAwakeningSynergies`).
 *
 * Adding a new build pact or squad synergy requires only appending an entry here!
 */

export type AwakeningPactId =
  | 'keystone_overclock'
  | 'alpha_hunter'
  | 'trinity_harmony'
  | 'gmax_fortress'
  | 'tera_prism_chain'
  | 'mega_execute';

export interface AwakeningPactDef {
  id: AwakeningPactId;
  icon: string;
  color: string;
  title: { zh: string; en: string; ja: string };
  badge: { zh: string; en: string; ja: string };
  desc: { zh: string; en: string; ja: string };
}

export const AWAKENING_PACT_CATALOG: AwakeningPactDef[] = [
  {
    id: 'keystone_overclock',
    icon: '/sprites/items/kings-rock.png',
    color: '#9c36b5',
    title: { zh: '键石过载契约', en: 'Keystone Overclock Pact', ja: 'キーストーン過負荷契約' },
    badge: { zh: '觉醒流派', en: 'PACT', ja: '契約' },
    desc: {
      zh: '[U] 真形态觉醒冷却 -30%，每次发动全队立刻连射 2 次招牌绝招！',
      en: '[U] Squad Awakening CD -30%, and every activation fires a double signature salvo!',
      ja: '[U] 真形態覚醒CD -30%、発動ごとに全隊が必殺技を2連射！',
    },
  },
  {
    id: 'alpha_hunter',
    icon: '/sprites/items/vs-seeker.png',
    color: '#e03131',
    title: { zh: '头目猎手雷达', en: 'Alpha Hunter Radar', ja: 'オヤブンハンター契約' },
    badge: { zh: '猎手流派', en: 'HUNTER', ja: '狩猟' },
    desc: {
      zh: '本局野外头目刷新率 x2.5，击败头目必掉双倍战利品并立刻 +35% 羁绊能量！',
      en: 'Wild Alpha spawn rate x2.5 this run; defeating Alphas drops double loot & +35% Bond Energy!',
      ja: '本戦の野生オヤブン出現率 x2.5！撃破で戦利品2倍＆絆エネルギー +35%！',
    },
  },
  {
    id: 'trinity_harmony',
    icon: '/sprites/items/bright-powder.png',
    color: '#22b8cf',
    title: { zh: '时空合鸣增幅', en: 'Trinity Harmony Amp', ja: '時空共鳴ブースト' },
    badge: { zh: '共鸣流派', en: 'SYNERGY', ja: '共鳴' },
    desc: {
      zh: '每拥有 1 只常驻觉醒伙伴，全队伤害额外 +10%、移速 +4%（最高叠加 6 层）！',
      en: 'Each permanently awakened partner grants the whole squad +10% DMG & +4% Speed (stacks up to 6x)!',
      ja: '常駐覚醒パートナー1体ごとに全隊ダメージ+10%・移動速度+4%（最大6重）！',
    },
  },
  {
    id: 'gmax_fortress',
    icon: '/sprites/items/leftovers.png',
    color: '#d6336c',
    title: { zh: '极巨震地要塞', en: 'G-Max Tremor Fortress', ja: 'キョダイ震地要塞' },
    badge: { zh: '极巨流派', en: 'G-MAX', ja: 'キョダイ' },
    desc: {
      zh: '超极巨震地波范围 +35%、触发更快，每次震地为全队回复 4% HP 并叠加护盾！',
      en: 'G-Max Stomp radius +35% & faster triggers; each stomp heals the squad 4% HP & refreshes shields!',
      ja: 'キョダイ震地波の範囲+35%・頻度UP、発動ごとに全隊HP4%回復＆シールド更新！',
    },
  },
  {
    id: 'tera_prism_chain',
    icon: '/sprites/items/lucky-egg.png',
    color: '#15aabf',
    title: { zh: '太晶连锁折射', en: 'Tera Prism Chain', ja: 'テラス連鎖屈折' },
    badge: { zh: '太晶流派', en: 'TERA', ja: 'テラス' },
    desc: {
      zh: '太晶碎晶折光触发率升至 75%，碎晶范围扩大并每次额外充能 +5% 羁绊！',
      en: 'Tera Prism Shatter chance rises to 75% with wider refraction and +5% extra Bond charge!',
      ja: 'テラス砕晶屈折の発動率が75%に上昇、範囲拡大＆絆充電+5%追加！',
    },
  },
  {
    id: 'mega_execute',
    icon: '/sprites/items/scope-lens.png',
    color: '#f08c00',
    title: { zh: '键石连斩处决', en: 'Keystone Finisher', ja: 'キーストーン連斬' },
    badge: { zh: '超进流派', en: 'MEGA', ja: 'メガ' },
    desc: {
      zh: 'Mega/原始/羁绊伙伴对残血（≤35%）或破盾敌伤害 +35%，每 2 招即触发键石余震！',
      en: 'Mega/Primal/Bond partners deal +35% DMG to low-HP (≤35%) or broken foes, triggering Keystone Nova every 2 casts!',
      ja: 'メガ/ゲンシ/キズナ味方の低HP(35%以下)・ブレイク特効+35%、2回ごとに鍵石余震！',
    },
  },
];

export type AwakeningSynergyId =
  | 'dual_mega'
  | 'twin_gmax'
  | 'prism_choir'
  | 'trinity_resonance'
  | 'alpha_dominion'
  | 'full_awakening';

export interface ActiveAwakeningSynergyBadge {
  id: AwakeningSynergyId;
  label: string;
  color: string;
}

export interface ComputedAwakeningSynergyState {
  megaCount: number;
  gmaxCount: number;
  teraCount: number;
  alphaCount: number;
  totalAwakened: number;
  permanentCount: number;
  hasTrinity: boolean;
  /** Squad-wide multiplicative damage bonus from synergies + pacts */
  dmgMult: number;
  /** Squad-wide cooldown multiplier (<1 = faster) */
  cdMult: number;
  /** Squad-wide crit chance bonus */
  critBonus: number;
  /** Squad-wide speed bonus */
  speedBonus: number;
  /** Squad-wide boss/elite damage bonus */
  bossDmgBonus: number;
  /** Squad-wide passive HP regen fraction per second (e.g. 0.02 = 2%/s) */
  regenPctPerSec: number;
  /** Keystone Nova casts-per-trigger threshold (default 3, 2 with synergy/pact) */
  keystoneNovaEvery: number;
  /** G-Max Stomp radius multiplier */
  gmaxStompRadiusMult: number;
  /** G-Max Stomp interval (seconds) */
  gmaxStompIntervalSec: number;
  /** Tera Prism Shatter proc chance (0..1) */
  teraShatterChance: number;
  /** Tera Prism Shatter max bounce targets */
  teraShatterTargets: number;
  /** Active compact pixel HUD badges (zero emojis!) */
  activeBadges: ActiveAwakeningSynergyBadge[];
}

export interface SynergyFollowerSample {
  fainted?: boolean;
  isAlpha?: boolean;
  awakeningKind?: AwakeningKind | null;
  permanentAwakened?: boolean;
}

export function evaluateAwakeningSynergies(
  followers: SynergyFollowerSample[],
  activePacts: Set<AwakeningPactId> | AwakeningPactId[],
  lang: AppLanguage = 'zh',
): ComputedAwakeningSynergyState {
  const pactSet = activePacts instanceof Set ? activePacts : new Set(activePacts);
  let megaCount = 0;
  let gmaxCount = 0;
  let teraCount = 0;
  let alphaCount = 0;
  let totalAwakened = 0;
  let permanentCount = 0;

  for (const f of followers) {
    if (f.fainted) continue;
    if (f.isAlpha) alphaCount += 1;
    if (f.permanentAwakened) permanentCount += 1;
    if (f.awakeningKind) {
      totalAwakened += 1;
      if (f.awakeningKind === 'gmax') gmaxCount += 1;
      else if (f.awakeningKind === 'terastal') teraCount += 1;
      else megaCount += 1; // mega | primal | bond
    }
  }

  const hasDualMega = megaCount >= 2;
  const hasTwinGmax = gmaxCount >= 2;
  const hasPrismChoir = teraCount >= 2;
  const hasTrinity = megaCount >= 1 && gmaxCount >= 1 && teraCount >= 1;
  const hasAlphaDominion = alphaCount >= 1;
  const hasFullAwakening = totalAwakened >= 6;

  let dmgMult = 1.0;
  let cdMult = 1.0;
  let critBonus = 0;
  let speedBonus = 0;
  let bossDmgBonus = 0;
  let regenPctPerSec = 0;

  if (hasDualMega) {
    critBonus += 0.15;
  }
  if (hasTwinGmax) {
    regenPctPerSec += 0.018;
  }
  if (hasPrismChoir) {
    cdMult *= 0.85;
  }
  if (hasTrinity) {
    dmgMult *= 1.28;
    cdMult *= 0.82;
  }
  if (hasAlphaDominion) {
    bossDmgBonus += 0.12;
  }
  if (hasFullAwakening) {
    dmgMult *= 1.12;
    speedBonus += 0.15;
  }

  if (pactSet.has('trinity_harmony') && permanentCount > 0) {
    const stacks = Math.min(6, permanentCount);
    dmgMult *= 1 + stacks * 0.1;
    speedBonus += stacks * 0.04;
  }

  const keystoneNovaEvery = hasDualMega || pactSet.has('mega_execute') ? 2 : 3;
  const gmaxStompRadiusMult = (hasTwinGmax ? 1.3 : 1.0) * (pactSet.has('gmax_fortress') ? 1.35 : 1.0);
  const gmaxStompIntervalSec = pactSet.has('gmax_fortress') ? 2.6 : 3.5;
  const teraShatterChance = pactSet.has('tera_prism_chain') ? 0.75 : 0.42;
  const teraShatterTargets = hasPrismChoir ? 5 : 3;

  const l = (zh: string, en: string, ja: string) => (lang === 'en' ? en : lang === 'ja' ? ja : zh);
  const activeBadges: ActiveAwakeningSynergyBadge[] = [];
  if (hasTrinity) {
    activeBadges.push({
      id: 'trinity_resonance',
      label: l('三位一体共鸣', 'TRINITY RESONANCE', '三位一体共鳴'),
      color: '#ffd43b',
    });
  }
  if (hasFullAwakening) {
    activeBadges.push({
      id: 'full_awakening',
      label: l('六星全员觉醒', '6/6 FULL AWAKEN', '6/6全隊覚醒'),
      color: '#f06595',
    });
  }
  if (hasDualMega) {
    activeBadges.push({
      id: 'dual_mega',
      label: l(`双键石(${megaCount})`, `MEGA x${megaCount}`, `メガ共鳴(${megaCount})`),
      color: '#da77f2',
    });
  }
  if (hasTwinGmax) {
    activeBadges.push({
      id: 'twin_gmax',
      label: l(`极巨要塞(${gmaxCount})`, `G-MAX x${gmaxCount}`, `キョダイ要塞(${gmaxCount})`),
      color: '#ff4d6d',
    });
  }
  if (hasPrismChoir) {
    activeBadges.push({
      id: 'prism_choir',
      label: l(`双棱镜(${teraCount})`, `TERA x${teraCount}`, `テラス共鳴(${teraCount})`),
      color: '#66d9e8',
    });
  }
  if (hasAlphaDominion) {
    activeBadges.push({
      id: 'alpha_dominion',
      label: l(`霸主威压(${alphaCount})`, `ALPHA x${alphaCount}`, `オヤブン威圧(${alphaCount})`),
      color: '#fa5252',
    });
  }

  return {
    megaCount,
    gmaxCount,
    teraCount,
    alphaCount,
    totalAwakened,
    permanentCount,
    hasTrinity,
    dmgMult,
    cdMult,
    critBonus,
    speedBonus,
    bossDmgBonus,
    regenPctPerSec,
    keystoneNovaEvery,
    gmaxStompRadiusMult,
    gmaxStompIntervalSec,
    teraShatterChance,
    teraShatterTargets,
    activeBadges,
  };
}
