import { SPECIES_CATALOG } from './catalog';
import type { SpeciesId } from '../types/pet';

// ==================== 1. CLASSIC POKÉMON STAT STAGES (-4 .. +6) ====================
export const MIN_STAT_STAGE = -4;
export const MAX_STAT_STAGE = 6;

export function clampStatStage3D(stage: number): number {
  return Math.max(MIN_STAT_STAGE, Math.min(MAX_STAT_STAGE, Math.round(stage)));
}

/**
 * Action-balanced Pokémon stat-stage multiplier:
 * - Positive stages (+1..+6): +15% per stage (up to +90% at +6)
 * - Negative stages (-1..-4): classic diminishing curve (1 / (1 + |s| * 0.18), down to ~0.58x at -4)
 */
export function getStatStageMultiplier3D(stage: number): number {
  const s = clampStatStage3D(stage);
  if (s >= 0) return Number((1 + s * 0.15).toFixed(3));
  return Number((1 / (1 + Math.abs(s) * 0.18)).toFixed(3));
}

export function formatStatStageBadge3D(icon: string, stage: number): string {
  const s = clampStatStage3D(stage);
  return `${icon}${s > 0 ? `+${s}` : s}`;
}

// ==================== 2. FOLLOWER STATUS AILMENTS & CURE ====================
export type FollowerAilmentKind = 'burn' | 'poison' | 'paralyze' | 'sleep';

export interface FollowerAilmentMeta {
  kind: FollowerAilmentKind;
  shortIcon: string;
  label: string;
  color: string;
  defaultDurationSec: number;
}

export const FOLLOWER_AILMENT_META: Record<FollowerAilmentKind, FollowerAilmentMeta> = {
  burn: {
    kind: 'burn',
    shortIcon: '🔥',
    label: '灼伤',
    color: '#ff922b',
    defaultDurationSec: 7.5,
  },
  poison: {
    kind: 'poison',
    shortIcon: '☠️',
    label: '中毒',
    color: '#ae3ec9',
    defaultDurationSec: 8.5,
  },
  paralyze: {
    kind: 'paralyze',
    shortIcon: '⚡',
    label: '麻痹',
    color: '#ffd43b',
    defaultDurationSec: 6.5,
  },
  sleep: {
    kind: 'sleep',
    shortIcon: '💤',
    label: '睡眠',
    color: '#9775fa',
    defaultDurationSec: 3.0,
  },
};

/** Determines whether an enemy's elemental attack inflicts a status ailment on a follower. */
export function rollEnemyInflictedAilment3D(
  attackerElement: string,
  rng: () => number = Math.random,
): FollowerAilmentKind | null {
  const chanceByEl: Record<string, { kind: FollowerAilmentKind; prob: number }> = {
    fire: { kind: 'burn', prob: 0.14 },
    poison: { kind: 'poison', prob: 0.16 },
    ghost: { kind: 'poison', prob: 0.12 },
    electric: { kind: 'paralyze', prob: 0.14 },
    grass: { kind: 'sleep', prob: 0.1 },
    psychic: { kind: 'sleep', prob: 0.1 },
    fairy: { kind: 'sleep', prob: 0.09 },
  };
  const cfg = chanceByEl[attackerElement];
  if (!cfg) return null;
  return rng() < cfg.prob ? cfg.kind : null;
}

// ==================== 3. LONG-DURATION TRAVEL MEAL BUFFS (5 MIN) ====================
export type TravelMealBuffId = 'spicy_curry' | 'lucky_dessert' | 'herb_tea';

export interface TravelMealBuffDef {
  id: TravelMealBuffId;
  label: string;
  shortLabel: string;
  icon: string;
  color: string;
  durationSec: number;
  atkMult: number;
  critBonus: number;
  dmgReduction: number;
  coinMult: number;
  shinyRateMult: number;
  regenPerSec: number;
  desc: string;
}

export const TRAVEL_MEAL_BUFFS: Record<TravelMealBuffId, TravelMealBuffDef> = {
  spicy_curry: {
    id: 'spicy_curry',
    label: '🍛 辣味战斗咖喱',
    shortLabel: '🍛辣味咖喱',
    icon: '/sprites/items/lava-cookie.png',
    color: '#ff6b35',
    durationSec: 300,
    atkMult: 1.15,
    critBonus: 0.08,
    dmgReduction: 0,
    coinMult: 1.0,
    shinyRateMult: 1.0,
    regenPerSec: 0,
    desc: '5 分钟全队攻击 +15%、暴击 +8%',
  },
  lucky_dessert: {
    id: 'lucky_dessert',
    label: '🍰 幸运莓果甜品',
    shortLabel: '🍰幸运甜品',
    icon: '/sprites/items/big-malasada.png',
    color: '#ffd43b',
    durationSec: 300,
    atkMult: 1.0,
    critBonus: 0,
    dmgReduction: 0,
    coinMult: 1.35,
    shinyRateMult: 2.0,
    regenPerSec: 0.4,
    desc: '5 分钟掉落金币 +35%、异色遭遇率 ×2、缓慢回血',
  },
  herb_tea: {
    id: 'herb_tea',
    label: '🍵 芳香花草茶套餐',
    shortLabel: '🍵花草茶',
    icon: '/sprites/items/moomoo-milk.png',
    color: '#51cf66',
    durationSec: 300,
    atkMult: 1.05,
    critBonus: 0,
    dmgReduction: 0.12,
    coinMult: 1.1,
    shinyRateMult: 1.0,
    regenPerSec: 1.2,
    desc: '5 分钟减伤 +12%、持续回血、异常免疫抗性提升',
  },
};

// ==================== 4. QUICK-USE BATTLE ITEMS (FOR 45° EXPANDABLE PICKER) ====================
export type QuickBattleItemId = 'super_potion' | 'lum_cure' | 'power_candy' | 'spicy_meal' | 'lucky_meal';

export interface QuickBattleItemDef {
  id: QuickBattleItemId;
  shortName: string;
  tag: string;
  sprite: string;
  accent: string;
  desc: string;
  /** Uses shared heal charges if true; otherwise uses coins or cooldown */
  usesHealCharge?: boolean;
  coinCost?: number;
  cdSec: number;
}

export const QUICK_BATTLE_ITEMS_3D: QuickBattleItemDef[] = [
  {
    id: 'super_potion',
    shortName: '好伤药',
    tag: '回血',
    sprite: '/sprites/items/super-potion.png',
    accent: '#51cf66',
    desc: '消耗 1 瓶伤药：主角与全队立即回复 45% 生命值',
    usesHealCharge: true,
    cdSec: 12,
  },
  {
    id: 'lum_cure',
    shortName: '木子果解药',
    tag: '解控',
    sprite: '/sprites/items/lum-berry.png',
    accent: '#66d9e8',
    desc: '立即净化全队灼伤/中毒/麻痹/睡眠并回复 18% 生命值',
    coinCost: 15,
    cdSec: 10,
  },
  {
    id: 'power_candy',
    shortName: '力量强化糖',
    tag: '强化',
    sprite: '/sprites/items/rare-candy.png',
    accent: '#ffa94d',
    desc: '激活 8 秒力量强化（全队攻击 +35%、攻击阶 +1、充能加速）',
    cdSec: 24,
  },
  {
    id: 'spicy_meal',
    shortName: '辣味咖喱',
    tag: '攻料理',
    sprite: '/sprites/items/lava-cookie.png',
    accent: '#ff6b35',
    desc: '花费 35G 享用 5 分钟长效料理：全队攻击 +15%、暴击 +8%',
    coinCost: 35,
    cdSec: 8,
  },
  {
    id: 'lucky_meal',
    shortName: '幸运甜品',
    tag: '运料理',
    sprite: '/sprites/items/big-malasada.png',
    accent: '#ffd43b',
    desc: '花费 40G 享用 5 分钟长效甜品：金币 +35%、异色遭遇率 ×2',
    coinCost: 40,
    cdSec: 8,
  },
];

// ==================== 5. POKÉMON SIGNATURE ABILITY AURAS ====================
export type PokemonAbilityId =
  | 'static'
  | 'blaze'
  | 'torrent'
  | 'overgrow'
  | 'healer'
  | 'thick_fat'
  | 'intimidate'
  | 'speed_boost'
  | 'adaptability'
  | 'magic_guard';

export interface PokemonAbilityDef {
  id: PokemonAbilityId;
  name: string;
  icon: string;
  desc: string;
}

export const POKEMON_ABILITIES_3D: Record<PokemonAbilityId, PokemonAbilityDef> = {
  static: {
    id: 'static',
    name: '静电',
    icon: '⚡',
    desc: '被近战命中时 35% 概率反麻痹对手',
  },
  blaze: {
    id: 'blaze',
    name: '猛火',
    icon: '🔥',
    desc: '生命 ≤ 45% 时全招式威力 +38%',
  },
  torrent: {
    id: 'torrent',
    name: '激流',
    icon: '💧',
    desc: '生命 ≤ 45% 时全招式威力 +38%',
  },
  overgrow: {
    id: 'overgrow',
    name: '茂盛',
    icon: '🌿',
    desc: '生命 ≤ 45% 时全招式威力 +38%',
  },
  healer: {
    id: 'healer',
    name: '治愈之心',
    icon: '💗',
    desc: '每 7 秒自动净化一名队友的异常状态并小幅回血',
  },
  thick_fat: {
    id: 'thick_fat',
    name: '厚脂肪',
    icon: '🧊',
    desc: '受到伤害额外减免 22%，且免疫灼伤',
  },
  intimidate: {
    id: 'intimidate',
    name: '威吓',
    icon: '🦁',
    desc: '每 9 秒震慑 12m 内敌群，使其攻击阶 -1',
  },
  speed_boost: {
    id: 'speed_boost',
    name: '加速',
    icon: '💨',
    desc: '技能冷却额外加快 12%',
  },
  adaptability: {
    id: 'adaptability',
    name: '适应力',
    icon: '✨',
    desc: '本系招式威力额外提升 +14%',
  },
  magic_guard: {
    id: 'magic_guard',
    name: '魔法防守',
    icon: '🔮',
    desc: '免疫中毒与灼伤持续伤害',
  },
};

const SIGNATURE_ABILITY_MAP: Partial<Record<SpeciesId, PokemonAbilityId>> = {
  pikachu: 'static',
  voltorb: 'static',
  electabuzz: 'static',
  shinx: 'intimidate',
  charmander: 'blaze',
  vulpix: 'blaze',
  ponyta: 'blaze',
  magmar: 'blaze',
  squirtle: 'torrent',
  poliwag: 'torrent',
  horsea: 'torrent',
  staryu: 'torrent',
  bulbasaur: 'overgrow',
  chikorita: 'overgrow',
  oddish: 'overgrow',
  bellsprout: 'overgrow',
  chansey: 'healer',
  clefairy: 'healer',
  jigglypuff: 'healer',
  ralts: 'healer',
  togepi: 'healer',
  sylveon: 'healer',
  munchlax: 'thick_fat',
  lapras: 'thick_fat',
  marill: 'thick_fat',
  growlithe: 'intimidate',
  houndour: 'intimidate',
  absol: 'intimidate',
  bagon: 'intimidate',
  ekans: 'intimidate',
  magikarp: 'intimidate',
  eevee: 'adaptability',
  porygon: 'adaptability',
  dratini: 'adaptability',
  gible: 'adaptability',
  abra: 'magic_guard',
  mew: 'magic_guard',
  celebi: 'magic_guard',
  jirachi: 'magic_guard',
  gastly: 'magic_guard',
  scyther: 'speed_boost',
  pidgey: 'speed_boost',
  sneasel: 'speed_boost',
};

export function resolvePokemonAbility3D(species: SpeciesId): PokemonAbilityDef {
  const sig = SIGNATURE_ABILITY_MAP[species];
  if (sig) return POKEMON_ABILITIES_3D[sig];
  const el: string = SPECIES_CATALOG[species]?.element ?? 'normal';
  if (el === 'electric') return POKEMON_ABILITIES_3D.static;
  if (el === 'fire') return POKEMON_ABILITIES_3D.blaze;
  if (el === 'water') return POKEMON_ABILITIES_3D.torrent;
  if (el === 'grass') return POKEMON_ABILITIES_3D.overgrow;
  if (el === 'fairy') return POKEMON_ABILITIES_3D.healer;
  if (el === 'psychic' || el === 'ghost') return POKEMON_ABILITIES_3D.magic_guard;
  if (el === 'dragon') return POKEMON_ABILITIES_3D.intimidate;
  if (el === 'ice') return POKEMON_ABILITIES_3D.thick_fat;
  return POKEMON_ABILITIES_3D.adaptability;
}
