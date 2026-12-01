import { SPECIES_CATALOG } from './catalog';
import type { PokemonType18 } from './survivorsTactics';
import type { SpeciesId } from '../types/pet';

export type ReactiveElement = 'water' | 'electric' | 'ice' | 'fire' | 'grass' | 'poison';
export type ElementalReactionKind = 'electro_charged' | 'shatter_crit' | 'wildfire_burst';
export type PledgeFieldKind = 'rainbow_pledge' | 'fire_sea_pledge' | 'swamp_pledge';
export type TacticalHazardKind = 'thunder_crystal' | 'blazing_resin' | 'sleep_spore';

export interface ElementalPrimeState {
  element: ReactiveElement;
  timer: number;
}

export interface ElementalReactionResult {
  kind: ElementalReactionKind;
  label: string;
  color: string;
  colorHex: number;
  bonusMult: number;
  aoeRadius?: number;
  chainTargets?: number;
  paralyzeSec?: number;
  burnSec?: number;
  vulnerableSec?: number;
  bondGain: number;
}

export interface PledgeFieldMeta {
  kind: PledgeFieldKind;
  label: string;
  desc: string;
  color: string;
  colorHex: number;
  durationSec: number;
  radius: number;
}

export const PLEDGE_FIELD_META: Record<PledgeFieldKind, PledgeFieldMeta> = {
  rainbow_pledge: {
    kind: 'rainbow_pledge',
    label: '🌈 彩虹誓约场',
    desc: '全队伤害 +22%、异常触发率大幅提升',
    color: '#ff8787',
    colorHex: 0xff8787,
    durationSec: 10,
    radius: 8.5,
  },
  fire_sea_pledge: {
    kind: 'fire_sea_pledge',
    label: '🔥 火海誓约场',
    desc: '场内敌群持续受到灼烧与火海溅射伤害',
    color: '#ff922b',
    colorHex: 0xff922b,
    durationSec: 10,
    radius: 8.0,
  },
  swamp_pledge: {
    kind: 'swamp_pledge',
    label: '🌿 沼泽誓约场',
    desc: '场内敌群大幅减速并陷入破绽易伤',
    color: '#51cf66',
    colorHex: 0x51cf66,
    durationSec: 10,
    radius: 8.2,
  },
};

export const TYPE18_SHORT_ZH: Record<PokemonType18, string> = {
  normal: '普',
  fire: '火',
  water: '水',
  grass: '草',
  electric: '电',
  ice: '冰',
  fighting: '斗',
  poison: '毒',
  ground: '地',
  flying: '飞',
  psychic: '超',
  bug: '虫',
  rock: '岩',
  ghost: '幽',
  dragon: '龙',
  dark: '恶',
  steel: '钢',
  fairy: '妖',
  stellar: '星',
};

const WEAKNESSES_BY_DEFENDER_TYPE: Record<PokemonType18, PokemonType18[]> = {
  normal: ['fighting'],
  fire: ['water', 'ground', 'rock'],
  water: ['electric', 'grass'],
  grass: ['fire', 'ice', 'poison', 'flying', 'bug'],
  electric: ['ground'],
  ice: ['fire', 'fighting', 'rock', 'steel'],
  fighting: ['flying', 'psychic', 'fairy'],
  poison: ['ground', 'psychic'],
  ground: ['water', 'grass', 'ice'],
  flying: ['electric', 'ice', 'rock'],
  psychic: ['bug', 'ghost', 'dark'],
  bug: ['fire', 'flying', 'rock'],
  rock: ['water', 'grass', 'fighting', 'ground', 'steel'],
  ghost: ['ghost', 'dark'],
  dragon: ['ice', 'dragon', 'fairy'],
  dark: ['fighting', 'bug', 'fairy'],
  steel: ['fire', 'fighting', 'ground'],
  fairy: ['poison', 'steel'],
  stellar: ['dragon', 'fairy'],
};

function toReactivePrime(type: PokemonType18): ReactiveElement | null {
  if (
    type === 'water' ||
    type === 'electric' ||
    type === 'ice' ||
    type === 'fire' ||
    type === 'grass' ||
    type === 'poison'
  ) {
    return type;
  }
  return null;
}

/**
 * Evaluates real-time Elemental Reactions on enemy hit:
 * - Water + Electric => ⚡ 感电连锁 (Chain lightning + brief paralysis)
 * - Ice/Slow + Fighting/Rock/Steel/Fire => ❄️ 碎冰重击 (Shatter bonus + vulnerable)
 * - Grass/Poison + Fire => 🔥 燃爆火海 (Explosive AoE blast + burn)
 */
export function evaluateElementalReaction3D(
  currentPrime: ElementalPrimeState | undefined,
  incomingType: PokemonType18,
  isTargetSlowed = false,
): { reaction: ElementalReactionResult | null; nextPrime: ElementalPrimeState | undefined } {
  const primed = currentPrime && currentPrime.timer > 0 ? currentPrime.element : undefined;

  if (
    (primed === 'water' && incomingType === 'electric') ||
    (primed === 'electric' && incomingType === 'water')
  ) {
    return {
      reaction: {
        kind: 'electro_charged',
        label: '⚡ 感电连锁!',
        color: '#3bc9db',
        colorHex: 0x3bc9db,
        bonusMult: 0.45,
        chainTargets: 3,
        paralyzeSec: 1.8,
        bondGain: 6,
      },
      nextPrime: undefined,
    };
  }

  if (
    (primed === 'ice' || isTargetSlowed) &&
    (incomingType === 'fighting' || incomingType === 'rock' || incomingType === 'steel' || incomingType === 'fire')
  ) {
    return {
      reaction: {
        kind: 'shatter_crit',
        label: '❄️ 碎冰重击!',
        color: '#74c0fc',
        colorHex: 0x74c0fc,
        bonusMult: 0.52,
        vulnerableSec: 4.0,
        bondGain: 6,
      },
      nextPrime: undefined,
    };
  }

  if (
    ((primed === 'grass' || primed === 'poison') && incomingType === 'fire') ||
    (primed === 'fire' && (incomingType === 'grass' || incomingType === 'poison'))
  ) {
    return {
      reaction: {
        kind: 'wildfire_burst',
        label: '🔥 燃爆火海!',
        color: '#ff6b35',
        colorHex: 0xff6b35,
        bonusMult: 0.48,
        aoeRadius: 5.2,
        burnSec: 3.6,
        bondGain: 6,
      },
      nextPrime: undefined,
    };
  }

  const nextEl = toReactivePrime(incomingType);
  if (nextEl) {
    return { reaction: null, nextPrime: { element: nextEl, timer: 5.0 } };
  }
  return { reaction: null, nextPrime: currentPrime };
}

/**
 * Checks whether two DIFFERENT followers casting Water/Fire/Grass within 4.5s trigger a Pokémon Pledge Field!
 */
export function evaluatePledgeCombo3D(
  prevCast: { followerId: string; type: PokemonType18; atSec: number } | undefined,
  curFollowerId: string,
  curType: PokemonType18,
  nowSec: number,
): PledgeFieldKind | null {
  if (!prevCast || prevCast.followerId === curFollowerId) return null;
  if (nowSec - prevCast.atSec > 4.5) return null;
  const pair = new Set<PokemonType18>([prevCast.type, curType]);
  if (pair.has('water') && pair.has('fire')) return 'rainbow_pledge';
  if (pair.has('fire') && pair.has('grass')) return 'fire_sea_pledge';
  if (pair.has('grass') && pair.has('water')) return 'swamp_pledge';
  return null;
}

export interface EnemyShieldInit3D {
  shieldMax: number;
  shieldHp: number;
  weakTypes: PokemonType18[];
}

/**
 * Computes weakness-shield pips and true Pokémon super-effective weakness types for Boss / Epic / Ace foes.
 */
export function initEnemyShield3D(
  species: SpeciesId,
  tier: 'boss' | 'epic' | 'ace',
): EnemyShieldInit3D {
  const spMeta = SPECIES_CATALOG[species];
  const baseEl = (spMeta?.element ?? 'normal') as PokemonType18;
  const rawWeaks = WEAKNESSES_BY_DEFENDER_TYPE[baseEl] ?? ['fighting', 'rock'];
  const weakTypes: PokemonType18[] = rawWeaks.slice(0, 3);
  const shieldMax = tier === 'boss' ? 6 : tier === 'epic' ? 4 : 3;
  return {
    shieldMax,
    shieldHp: shieldMax,
    weakTypes,
  };
}

export function applyShieldShred3D(params: {
  shieldHp: number;
  weakTypes: PokemonType18[];
  incomingType: PokemonType18;
  isTelegraphInterrupt?: boolean;
}): { nextShieldHp: number; broken: boolean; wasWeakness: boolean; wasInterrupt: boolean } {
  if (params.shieldHp <= 0) {
    return { nextShieldHp: 0, broken: false, wasWeakness: false, wasInterrupt: false };
  }
  const wasWeakness = params.weakTypes.includes(params.incomingType);
  const wasInterrupt = Boolean(params.isTelegraphInterrupt);
  const shred = wasWeakness ? (wasInterrupt ? 3.0 : 2.0) : wasInterrupt ? 1.5 : 0.45;
  const nextShieldHp = Math.max(0, Number((params.shieldHp - shred).toFixed(2)));
  return {
    nextShieldHp,
    broken: nextShieldHp <= 0,
    wasWeakness,
    wasInterrupt,
  };
}

export function formatWeakTypesBadge3D(weakTypes: PokemonType18[]): string {
  return weakTypes.slice(0, 2).map((t) => TYPE18_SHORT_ZH[t] ?? t).join('/');
}

/**
 * Terrain, High-Ground & Weather Combat Modifiers.
 */
export function computeTerrainCombatBonus3D(params: {
  attackerY: number;
  targetY: number;
  skillType: PokemonType18;
  isRainOrNearWater: boolean;
  isAerialDive?: boolean;
}): { dmgMult: number; critBonus: number; tag?: string } {
  let dmgMult = 1.0;
  let critBonus = 0;
  let tag: string | undefined;

  if (params.attackerY - params.targetY >= 1.4) {
    dmgMult *= 1.15;
    critBonus += 0.12;
    tag = '⛰️ 高地压制';
  }
  if (params.isAerialDive) {
    dmgMult *= 1.18;
    tag = '🦅 高空俯冲';
  }
  if (params.isRainOrNearWater) {
    if (params.skillType === 'water') {
      dmgMult *= 1.15;
      tag = tag ?? '🌊 水域增幅';
    } else if (params.skillType === 'electric') {
      dmgMult *= 1.12;
      tag = tag ?? '⛈️ 导电增幅';
    }
  }
  return { dmgMult, critBonus, tag };
}

/**
 * Mercy Mode (`手下留情`): clamps damage so catchable wild Pokémon stop at 1 HP instead of fainting!
 */
export function computeMercyClampedDamage3D(params: {
  mercyMode: boolean;
  currentHp: number;
  incomingDmg: number;
  isBoss?: boolean;
  isTrainer?: boolean;
  isTrainerPet?: boolean;
  isStreetDuel?: boolean;
  isRescueTarget?: boolean;
  knockedOut?: boolean;
}): { dmg: number; clampedToOne: boolean } {
  if (
    !params.mercyMode ||
    params.isBoss ||
    params.isTrainer ||
    params.isTrainerPet ||
    params.isStreetDuel ||
    params.isRescueTarget ||
    params.knockedOut ||
    params.currentHp <= 0
  ) {
    return { dmg: params.incomingDmg, clampedToOne: false };
  }
  if (params.currentHp <= 1) {
    return { dmg: 0, clampedToOne: true };
  }
  if (params.currentHp - params.incomingDmg < 1) {
    return { dmg: Math.max(0, Math.floor(params.currentHp - 1)), clampedToOne: true };
  }
  return { dmg: params.incomingDmg, clampedToOne: false };
}

export interface TacticalHazardMeta {
  kind: TacticalHazardKind;
  label: string;
  color: string;
  colorHex: number;
  radius: number;
  desc: string;
}

export const TACTICAL_HAZARD_META: Record<TacticalHazardKind, TacticalHazardMeta> = {
  thunder_crystal: {
    kind: 'thunder_crystal',
    label: '⚡ 雷电晶石',
    color: '#ffe066',
    colorHex: 0xffe066,
    radius: 6.8,
    desc: '击碎释放范围落雷并麻痹周围敌群',
  },
  blazing_resin: {
    kind: 'blazing_resin',
    label: '🔥 易燃树脂',
    color: '#ff6b35',
    colorHex: 0xff6b35,
    radius: 6.4,
    desc: '引爆烈焰爆轰并灼烧周围敌群',
  },
  sleep_spore: {
    kind: 'sleep_spore',
    label: '🍄 催眠孢子菇',
    color: '#cc5de8',
    colorHex: 0xcc5de8,
    radius: 6.2,
    desc: '释放催眠孢子雾令附近敌群沉睡',
  },
};

export const RESCUE_EVENT_SPECIES_POOL: SpeciesId[] = [
  'eevee',
  'vulpix',
  'ralts',
  'dratini',
  'togepi',
  'lapras',
  'riolu',
  'chansey',
  'swablu',
  'pikachu',
  'bulbasaur',
  'charmander',
  'squirtle',
  'gible',
  'beldum',
  'absol',
];

export function pickRescueTargetSpecies3D(rng: () => number = Math.random): SpeciesId {
  const valid = RESCUE_EVENT_SPECIES_POOL.filter((id) => Boolean(SPECIES_CATALOG[id]));
  const pool = valid.length > 0 ? valid : (['eevee'] as SpeciesId[]);
  return pool[Math.floor(rng() * pool.length) % pool.length];
}
