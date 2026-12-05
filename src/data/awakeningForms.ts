import type { AppLanguage, GrowthStage, PokemonElement, SpeciesId } from '../types/pet';
import { SPECIES_CATALOG } from './catalog';

export type AwakeningKind = 'mega' | 'primal' | 'bond' | 'gmax' | 'terastal';

export type TeraType18 =
  | 'fire'
  | 'water'
  | 'electric'
  | 'grass'
  | 'ice'
  | 'fighting'
  | 'poison'
  | 'ground'
  | 'flying'
  | 'psychic'
  | 'bug'
  | 'rock'
  | 'ghost'
  | 'dragon'
  | 'dark'
  | 'steel'
  | 'fairy'
  | 'normal';

export interface AwakeningFormDef {
  /** Stable preference ID persisted on PetRecord.preferredAwakeningForm */
  formKey: string;
  kind: AwakeningKind;
  /** Official PokeAPI form ID under /sprites/pokemon/forms/{spriteId}.png (omitted for Terastal) */
  spriteId?: number;
  name: { zh: string; en: string; ja: string };
  shortLabel: { zh: string; en: string; ja: string };
  perk: { zh: string; en: string; ja: string };
  auraColor: string;
  auraHex: number;
  /** 3D sprite scale multiplier while awakened */
  scaleMult: number;
  /** Skill damage multiplier while awakened */
  dmgMult: number;
  /** Skill cooldown multiplier while awakened (<1 = faster casts) */
  cdMult: number;
  /** Optional bonus team shield duration (seconds) granted on transform */
  teamShieldSec?: number;
  /** Optional bonus team heal percentage (0..1) on transform */
  teamHealPct?: number;
  /** Optional override Tera Crown type for Terastal forms */
  teraType?: TeraType18;
}

export interface TeraTypeMeta {
  id: TeraType18;
  zh: string;
  en: string;
  ja: string;
  hex: number;
  color: string;
  crownColor: string;
}

export const TERA_TYPE_META: Record<TeraType18, TeraTypeMeta> = {
  fire: { id: 'fire', zh: '火', en: 'Fire', ja: 'ほのお', hex: 0xff6b35, color: '#ff6b35', crownColor: '#ffd43b' },
  water: { id: 'water', zh: '水', en: 'Water', ja: 'みず', hex: 0x339af0, color: '#339af0', crownColor: '#a5d8ff' },
  electric: { id: 'electric', zh: '电', en: 'Electric', ja: 'でんき', hex: 0xffd43b, color: '#ffd43b', crownColor: '#fff3bf' },
  grass: { id: 'grass', zh: '草', en: 'Grass', ja: 'くさ', hex: 0x51cf66, color: '#51cf66', crownColor: '#b2f2bb' },
  ice: { id: 'ice', zh: '冰', en: 'Ice', ja: 'こおり', hex: 0x66d9e8, color: '#66d9e8', crownColor: '#e3fafc' },
  fighting: { id: 'fighting', zh: '格斗', en: 'Fighting', ja: 'かくとう', hex: 0xe8590c, color: '#e8590c', crownColor: '#ffd8a8' },
  poison: { id: 'poison', zh: '毒', en: 'Poison', ja: 'どく', hex: 0xae3ec9, color: '#ae3ec9', crownColor: '#eebefa' },
  ground: { id: 'ground', zh: '地面', en: 'Ground', ja: 'じめん', hex: 0xd99b43, color: '#d99b43', crownColor: '#ffe8cc' },
  flying: { id: 'flying', zh: '飞行', en: 'Flying', ja: 'ひこう', hex: 0x74c0fc, color: '#74c0fc', crownColor: '#e7f5ff' },
  psychic: { id: 'psychic', zh: '超能', en: 'Psychic', ja: 'エスパー', hex: 0xf06595, color: '#f06595', crownColor: '#ffdeeb' },
  bug: { id: 'bug', zh: '虫', en: 'Bug', ja: 'むし', hex: 0x94d82d, color: '#94d82d', crownColor: '#d8f5a2' },
  rock: { id: 'rock', zh: '岩石', en: 'Rock', ja: 'いわ', hex: 0xb08968, color: '#b08968', crownColor: '#ede0d4' },
  ghost: { id: 'ghost', zh: '幽灵', en: 'Ghost', ja: 'ゴースト', hex: 0x7950f2, color: '#7950f2', crownColor: '#d0bfff' },
  dragon: { id: 'dragon', zh: '龙', en: 'Dragon', ja: 'ドラゴン', hex: 0x5c7cfa, color: '#5c7cfa', crownColor: '#bac8ff' },
  dark: { id: 'dark', zh: '恶', en: 'Dark', ja: 'あく', hex: 0x5f3dc4, color: '#5f3dc4', crownColor: '#b197fc' },
  steel: { id: 'steel', zh: '钢', en: 'Steel', ja: 'はがね', hex: 0xadb5bd, color: '#adb5bd', crownColor: '#f1f3f5' },
  fairy: { id: 'fairy', zh: '妖精', en: 'Fairy', ja: 'フェアリー', hex: 0xf783ac, color: '#f783ac', crownColor: '#ffdeeb' },
  normal: { id: 'normal', zh: '一般', en: 'Normal', ja: 'ノーマル', hex: 0xced4da, color: '#ced4da', crownColor: '#ffffff' },
};

const ZH_TYPE_TO_TERA: [string, TeraType18][] = [
  ['火', 'fire'],
  ['水', 'water'],
  ['电', 'electric'],
  ['草', 'grass'],
  ['冰', 'ice'],
  ['格斗', 'fighting'],
  ['毒', 'poison'],
  ['地面', 'ground'],
  ['飞行', 'flying'],
  ['超能', 'psychic'],
  ['虫', 'bug'],
  ['岩石', 'rock'],
  ['幽灵', 'ghost'],
  ['龙', 'dragon'],
  ['恶', 'dark'],
  ['钢', 'steel'],
  ['妖精', 'fairy'],
  ['一般', 'normal'],
];

export function resolveSpeciesTeraType(species: SpeciesId): TeraType18 {
  const cat = SPECIES_CATALOG[species];
  const label = cat?.typeLabel ?? '';
  const primaryToken = label.split('/')[0]?.trim() ?? '';
  for (const [zh, id] of ZH_TYPE_TO_TERA) {
    if (primaryToken.includes(zh)) return id;
  }
  const el: PokemonElement = cat?.element ?? 'normal';
  return el as TeraType18;
}

type FormSeed = {
  formKey: string;
  kind: Exclude<AwakeningKind, 'terastal'>;
  spriteId: number;
  zh: string;
  en: string;
  ja: string;
  shortZh: string;
  shortEn: string;
  shortJa: string;
  hex: number;
  perkZh?: string;
  perkEn?: string;
  perkJa?: string;
  shield?: number;
  heal?: number;
};

function makeForm(s: FormSeed): AwakeningFormDef {
  const hexStr = '#' + s.hex.toString(16).padStart(6, '0');
  const isGmax = s.kind === 'gmax';
  const isPrimal = s.kind === 'primal';
  const isBond = s.kind === 'bond';
  return {
    formKey: s.formKey,
    kind: s.kind,
    spriteId: s.spriteId,
    name: { zh: s.zh, en: s.en, ja: s.ja },
    shortLabel: { zh: s.shortZh, en: s.shortEn, ja: s.shortJa },
    perk: {
      zh:
        s.perkZh ??
        (isGmax
          ? '超极巨压场体型 · 技能范围与伤害 +50% · 全队极巨护盾'
          : isPrimal
            ? '始源伟力解放 · 全招式伤害 +55% · 冷却 -30%'
            : isBond
              ? '羁绊共鸣觉醒 · 攻速飙升 · 伤害 +50% · 冷却 -32%'
              : 'Mega 超进化共鸣 · 伤害 +48% · 冷却 -28%'),
      en:
        s.perkEn ??
        (isGmax
          ? 'Colossal G-Max form · +50% DMG & AoE · Team Max Shield'
          : isPrimal
            ? 'Primal Power unleashed · +55% DMG · -30% Cooldown'
            : isBond
              ? 'Battle Bond surge · +50% DMG · -32% Cooldown'
              : 'Mega Evolution resonance · +48% DMG · -28% Cooldown'),
      ja:
        s.perkJa ??
        (isGmax
          ? 'キョダイマックス巨大化・技威力 +50%・全体シールド付与'
          : isPrimal
            ? 'ゲンシカイキ解放・技威力 +55%・クールタイム -30%'
            : isBond
              ? 'キズナへんげ覚醒・技威力 +50%・クールタイム -32%'
              : 'メガシンカ共鳴・技威力 +48%・クールタイム -28%'),
    },
    auraColor: hexStr,
    auraHex: s.hex,
    scaleMult: isGmax ? 1.72 : isPrimal ? 1.34 : 1.26,
    dmgMult: isPrimal ? 1.55 : isGmax ? 1.5 : isBond ? 1.5 : 1.48,
    cdMult: isBond ? 0.68 : isPrimal ? 0.7 : isGmax ? 0.78 : 0.72,
    teamShieldSec: s.shield ?? (isGmax ? 5.0 : undefined),
    teamHealPct: s.heal,
  };
}

/**
 * Authentic Official Forms Registry keyed by base SpeciesId.
 * Every spriteId is verified present on disk in public/sprites/pokemon/forms/{id}.png (+ shiny/).
 * Species with multiple entries (e.g. Charizard X / Y / G-Max, Mewtwo Y / X, Gengar Mega / G-Max)
 * expose a 1-tap Form Selector in the Handheld Party Detail panel!
 */
export const SPECIES_AWAKENING_FORMS: Partial<Record<SpeciesId, AwakeningFormDef[]>> = {
  // === KANTO ===
  charmander: [
    makeForm({ formKey: 'charizard_mega_x', kind: 'mega', spriteId: 10034, zh: '超级喷火龙 X', en: 'Mega Charizard X', ja: 'メガリザードンX', shortZh: 'Mega X', shortEn: 'Mega X', shortJa: 'メガX', hex: 0x38bdf8, perkZh: '苍蓝龙炎缠绕 · 火龙双系伤害 +52% · 冷却 -28%', perkEn: 'Blue dragon flames · +52% Fire/Dragon DMG · -28% CD', perkJa: '蒼い龍炎を纏う・技威力 +52%・CT -28%' }),
    makeForm({ formKey: 'charizard_mega_y', kind: 'mega', spriteId: 10035, zh: '超级喷火龙 Y', en: 'Mega Charizard Y', ja: 'メガリザードンY', shortZh: 'Mega Y', shortEn: 'Mega Y', shortJa: 'メガY', hex: 0xff6b35, perkZh: '日照烈焰爆发 · 大范围灼烧伤害 +52% · 冷却 -28%', perkEn: 'Drought solar blaze · +52% Fire AoE · -28% CD', perkJa: 'ひでり烈火解放・技威力 +52%・CT -28%' }),
    makeForm({ formKey: 'charizard_gmax', kind: 'gmax', spriteId: 10196, zh: '超极巨喷火龙', en: 'G-Max Charizard', ja: 'キョダイリザードン', shortZh: '超极巨', shortEn: 'G-Max', shortJa: 'キョダイ', hex: 0xff4d4f, shield: 5.5 }),
  ],
  bulbasaur: [
    makeForm({ formKey: 'venusaur_mega', kind: 'mega', spriteId: 10033, zh: '超级妙蛙花', en: 'Mega Venusaur', ja: 'メガフシギバナ', shortZh: 'Mega', shortEn: 'Mega', shortJa: 'メガ', hex: 0x40c057, heal: 0.14, shield: 4.0 }),
    makeForm({ formKey: 'venusaur_gmax', kind: 'gmax', spriteId: 10195, zh: '超极巨妙蛙花', en: 'G-Max Venusaur', ja: 'キョダイフシギバナ', shortZh: '超极巨', shortEn: 'G-Max', shortJa: 'キョダイ', hex: 0x2f9e44, heal: 0.16, shield: 5.5 }),
  ],
  squirtle: [
    makeForm({ formKey: 'blastoise_mega', kind: 'mega', spriteId: 10036, zh: '超级水箭龟', en: 'Mega Blastoise', ja: 'メガカメックス', shortZh: 'Mega', shortEn: 'Mega', shortJa: 'メガ', hex: 0x228be6 }),
    makeForm({ formKey: 'blastoise_gmax', kind: 'gmax', spriteId: 10197, zh: '超极巨水箭龟', en: 'G-Max Blastoise', ja: 'キョダイカメックス', shortZh: '超极巨', shortEn: 'G-Max', shortJa: 'キョダイ', hex: 0x1c7ed6, shield: 6.0 }),
  ],
  pikachu: [
    makeForm({ formKey: 'pikachu_gmax', kind: 'gmax', spriteId: 10199, zh: '超极巨皮卡丘', en: 'G-Max Pikachu', ja: 'キョダイピカチュウ', shortZh: '超极巨', shortEn: 'G-Max', shortJa: 'キョダイ', hex: 0xffd43b, perkZh: '超极巨万雷轰顶 · 雷电范围与伤害 +52% · 全队极巨护盾', perkEn: 'G-Max Volt Crash · +52% Electric DMG · Team Shield', perkJa: 'キョダイバンライ・雷撃威力 +52%・全体シールド' }),
    makeForm({ formKey: 'raichu_mega_x', kind: 'mega', spriteId: 10304, zh: '超级雷丘 X', en: 'Mega Raichu X', ja: 'メガライチュウX', shortZh: 'Mega X', shortEn: 'Mega X', shortJa: 'メガX', hex: 0xfab005 }),
    makeForm({ formKey: 'raichu_mega_y', kind: 'mega', spriteId: 10305, zh: '超级雷丘 Y', en: 'Mega Raichu Y', ja: 'メガライチュウY', shortZh: 'Mega Y', shortEn: 'Mega Y', shortJa: 'メガY', hex: 0xff922b }),
  ],
  eevee: [
    makeForm({ formKey: 'eevee_gmax', kind: 'gmax', spriteId: 10205, zh: '超极巨伊布', en: 'G-Max Eevee', ja: 'キョダイイーブイ', shortZh: '超极巨', shortEn: 'G-Max', shortJa: 'キョダイ', hex: 0xff922b, heal: 0.12 }),
  ],
  lapras: [
    makeForm({ formKey: 'lapras_gmax', kind: 'gmax', spriteId: 10204, zh: '超极巨拉普拉斯', en: 'G-Max Lapras', ja: 'キョダイラプラス', shortZh: '超极巨', shortEn: 'G-Max', shortJa: 'キョダイ', hex: 0x22b8cf, shield: 7.5, heal: 0.1, perkZh: '超极巨极光旋律 · 全队强力极光幕护盾 · 冰水伤害 +50%', perkEn: 'G-Max Resonance · Full Team Aurora Veil Shield +50% DMG', perkJa: 'キョダイセンリツ・味方全体にオーロラベール＆威力 +50%' }),
  ],
  munchlax: [
    makeForm({ formKey: 'snorlax_gmax', kind: 'gmax', spriteId: 10206, zh: '超极巨卡比兽', en: 'G-Max Snorlax', ja: 'キョダイカビゴン', shortZh: '超极巨', shortEn: 'G-Max', shortJa: 'キョダイ', hex: 0x20c997, heal: 0.18, shield: 6.0 }),
  ],
  gastly: [
    makeForm({ formKey: 'gengar_mega', kind: 'mega', spriteId: 10038, zh: '超级耿鬼', en: 'Mega Gengar', ja: 'メガゲンガー', shortZh: 'Mega', shortEn: 'Mega', shortJa: 'メガ', hex: 0xae3ec9 }),
    makeForm({ formKey: 'gengar_gmax', kind: 'gmax', spriteId: 10202, zh: '超极巨耿鬼', en: 'G-Max Gengar', ja: 'キョダイゲンガー', shortZh: '超极巨', shortEn: 'G-Max', shortJa: 'キョダイ', hex: 0x9c36b5, shield: 5.0 }),
  ],
  dratini: [
    makeForm({ formKey: 'dragonite_mega', kind: 'mega', spriteId: 10281, zh: '超级快龙', en: 'Mega Dragonite', ja: 'メガカイリュー', shortZh: 'Mega', shortEn: 'Mega', shortJa: 'メガ', hex: 0x5c7cfa, perkZh: '圣翼苍龙形态 · 龙系神速爆发 +52% · 冷却 -28%', perkEn: 'Angelic Mega Dragonite · +52% Dragon DMG · -28% CD', perkJa: 'メガカイリュー覚醒・ドラゴン威力 +52%・CT -28%' }),
  ],
  mewtwo: [
    makeForm({ formKey: 'mewtwo_mega_y', kind: 'mega', spriteId: 10044, zh: '超级超梦 Y', en: 'Mega Mewtwo Y', ja: 'メガミュウツーY', shortZh: 'Mega Y', shortEn: 'Mega Y', shortJa: 'メガY', hex: 0x9775fa }),
    makeForm({ formKey: 'mewtwo_mega_x', kind: 'mega', spriteId: 10043, zh: '超级超梦 X', en: 'Mega Mewtwo X', ja: 'メガミュウツーX', shortZh: 'Mega X', shortEn: 'Mega X', shortJa: 'メガX', hex: 0x7950f2 }),
  ],
  caterpie: [makeForm({ formKey: 'butterfree_gmax', kind: 'gmax', spriteId: 10198, zh: '超极巨巴大蝶', en: 'G-Max Butterfree', ja: 'キョダイバタフリー', shortZh: '超极巨', shortEn: 'G-Max', shortJa: 'キョダイ', hex: 0x82c91e })],
  weedle: [makeForm({ formKey: 'beedrill_mega', kind: 'mega', spriteId: 10090, zh: '超级大针蜂', en: 'Mega Beedrill', ja: 'メガスピアー', shortZh: 'Mega', shortEn: 'Mega', shortJa: 'メガ', hex: 0xfab005 })],
  pidgey: [makeForm({ formKey: 'pidgeot_mega', kind: 'mega', spriteId: 10073, zh: '超级大比鸟', en: 'Mega Pidgeot', ja: 'メガピジョット', shortZh: 'Mega', shortEn: 'Mega', shortJa: 'メガ', hex: 0x4dabf7 })],
  clefairy: [makeForm({ formKey: 'clefable_mega', kind: 'mega', spriteId: 10278, zh: '超级皮可西', en: 'Mega Clefable', ja: 'メガピクシー', shortZh: 'Mega', shortEn: 'Mega', shortJa: 'メガ', hex: 0xf783ac, heal: 0.16 })],
  meowth: [makeForm({ formKey: 'meowth_gmax', kind: 'gmax', spriteId: 10200, zh: '超极巨喵喵', en: 'G-Max Meowth', ja: 'キョダイニャース', shortZh: '超极巨', shortEn: 'G-Max', shortJa: 'キョダイ', hex: 0xfab005 })],
  abra: [makeForm({ formKey: 'alakazam_mega', kind: 'mega', spriteId: 10037, zh: '超级胡地', en: 'Mega Alakazam', ja: 'メガフーディン', shortZh: 'Mega', shortEn: 'Mega', shortJa: 'メガ', hex: 0xbe4bdb })],
  machop: [makeForm({ formKey: 'machamp_gmax', kind: 'gmax', spriteId: 10201, zh: '超极巨怪力', en: 'G-Max Machamp', ja: 'キョダイカイリキー', shortZh: '超极巨', shortEn: 'G-Max', shortJa: 'キョダイ', hex: 0xe03131 })],
  bellsprout: [makeForm({ formKey: 'victreebel_mega', kind: 'mega', spriteId: 10279, zh: '超级大食花', en: 'Mega Victreebel', ja: 'メガウツボット', shortZh: 'Mega', shortEn: 'Mega', shortJa: 'メガ', hex: 0x51cf66 })],
  slowpoke: [makeForm({ formKey: 'slowbro_mega', kind: 'mega', spriteId: 10071, zh: '超级呆壳兽', en: 'Mega Slowbro', ja: 'メガヤドラン', shortZh: 'Mega', shortEn: 'Mega', shortJa: 'メガ', hex: 0xf06595, shield: 5.5 })],
  onix: [makeForm({ formKey: 'steelix_mega', kind: 'mega', spriteId: 10072, zh: '超级大钢蛇', en: 'Mega Steelix', ja: 'メガハガネール', shortZh: 'Mega', shortEn: 'Mega', shortJa: 'メガ', hex: 0x868e96, shield: 5.5 })],
  krabby: [makeForm({ formKey: 'kingler_gmax', kind: 'gmax', spriteId: 10203, zh: '超极巨巨钳蟹', en: 'G-Max Kingler', ja: 'キョダイキングラー', shortZh: '超极巨', shortEn: 'G-Max', shortJa: 'キョダイ', hex: 0x228be6 })],
  kangaskhan: [makeForm({ formKey: 'kangaskhan_mega', kind: 'mega', spriteId: 10039, zh: '超级袋兽', en: 'Mega Kangaskhan', ja: 'メガガルーラ', shortZh: 'Mega', shortEn: 'Mega', shortJa: 'メガ', hex: 0xd99b43 })],
  staryu: [makeForm({ formKey: 'starmie_mega', kind: 'mega', spriteId: 10280, zh: '超级宝石海星', en: 'Mega Starmie', ja: 'メガスターミー', shortZh: 'Mega', shortEn: 'Mega', shortJa: 'メガ', hex: 0x7950f2 })],
  scyther: [makeForm({ formKey: 'scizor_mega', kind: 'mega', spriteId: 10046, zh: '超级巨钳螳螂', en: 'Mega Scizor', ja: 'メガハッサム', shortZh: 'Mega', shortEn: 'Mega', shortJa: 'メガ', hex: 0xe03131 })],
  pinsir: [makeForm({ formKey: 'pinsir_mega', kind: 'mega', spriteId: 10040, zh: '超级凯罗斯', en: 'Mega Pinsir', ja: 'メガカイロス', shortZh: 'Mega', shortEn: 'Mega', shortJa: 'メガ', hex: 0x94d82d })],
  magikarp: [makeForm({ formKey: 'gyarados_mega', kind: 'mega', spriteId: 10041, zh: '超级暴鲤龙', en: 'Mega Gyarados', ja: 'メガギャラドス', shortZh: 'Mega', shortEn: 'Mega', shortJa: 'メガ', hex: 0x1971c2 })],
  aerodactyl: [makeForm({ formKey: 'aerodactyl_mega', kind: 'mega', spriteId: 10042, zh: '超级化石翼龙', en: 'Mega Aerodactyl', ja: 'メガプテラ', shortZh: 'Mega', shortEn: 'Mega', shortJa: 'メガ', hex: 0x8d6e63 })],

  // === JOHTO ===
  chikorita: [makeForm({ formKey: 'meganium_mega', kind: 'mega', spriteId: 10282, zh: '超级大竺葵', en: 'Mega Meganium', ja: 'メガメガニウム', shortZh: 'Mega', shortEn: 'Mega', shortJa: 'メガ', hex: 0x51cf66, heal: 0.16 })],
  totodile: [makeForm({ formKey: 'feraligatr_mega', kind: 'mega', spriteId: 10283, zh: '超级大力鳄', en: 'Mega Feraligatr', ja: 'メガオーダイル', shortZh: 'Mega', shortEn: 'Mega', shortJa: 'メガ', hex: 0x228be6 })],
  mareep: [makeForm({ formKey: 'ampharos_mega', kind: 'mega', spriteId: 10045, zh: '超级电龙', en: 'Mega Ampharos', ja: 'メガデンリュウ', shortZh: 'Mega', shortEn: 'Mega', shortJa: 'メガ', hex: 0xffd43b })],
  heracross: [makeForm({ formKey: 'heracross_mega', kind: 'mega', spriteId: 10047, zh: '超级赫拉克罗斯', en: 'Mega Heracross', ja: 'メガヘラクロス', shortZh: 'Mega', shortEn: 'Mega', shortJa: 'メガ', hex: 0x3b5bdb })],
  skarmory: [makeForm({ formKey: 'skarmory_mega', kind: 'mega', spriteId: 10284, zh: '超级盔甲鸟', en: 'Mega Skarmory', ja: 'メガエアームド', shortZh: 'Mega', shortEn: 'Mega', shortJa: 'メガ', hex: 0xadb5bd, shield: 5.0 })],
  houndour: [makeForm({ formKey: 'houndoom_mega', kind: 'mega', spriteId: 10048, zh: '超级黑鲁加', en: 'Mega Houndoom', ja: 'メガヘルガー', shortZh: 'Mega', shortEn: 'Mega', shortJa: 'メガ', hex: 0xff5924 })],
  larvitar: [makeForm({ formKey: 'tyranitar_mega', kind: 'mega', spriteId: 10049, zh: '超级班基拉斯', en: 'Mega Tyranitar', ja: 'メガバンギラス', shortZh: 'Mega', shortEn: 'Mega', shortJa: 'メガ', hex: 0x5c940d, shield: 4.5 })],

  // === HOENN ===
  treecko: [makeForm({ formKey: 'sceptile_mega', kind: 'mega', spriteId: 10065, zh: '超级蜥蜴王', en: 'Mega Sceptile', ja: 'メガジュカイン', shortZh: 'Mega', shortEn: 'Mega', shortJa: 'メガ', hex: 0x40c057 })],
  torchic: [makeForm({ formKey: 'blaziken_mega', kind: 'mega', spriteId: 10050, zh: '超级火焰鸡', en: 'Mega Blaziken', ja: 'メガバシャーモ', shortZh: 'Mega', shortEn: 'Mega', shortJa: 'メガ', hex: 0xff5924 })],
  mudkip: [makeForm({ formKey: 'swampert_mega', kind: 'mega', spriteId: 10064, zh: '超级巨沼怪', en: 'Mega Swampert', ja: 'メガラグラージ', shortZh: 'Mega', shortEn: 'Mega', shortJa: 'メガ', hex: 0x228be6 })],
  ralts: [
    makeForm({ formKey: 'gardevoir_mega', kind: 'mega', spriteId: 10051, zh: '超级沙奈朵', en: 'Mega Gardevoir', ja: 'メガサーナイト', shortZh: '沙奈朵', shortEn: 'Gardevoir', shortJa: 'サーナイト', hex: 0xf783ac, heal: 0.14 }),
    makeForm({ formKey: 'gallade_mega', kind: 'mega', spriteId: 10068, zh: '超级艾路雷朵', en: 'Mega Gallade', ja: 'メガエルレイド', shortZh: '艾路雷朵', shortEn: 'Gallade', shortJa: 'エルレイド', hex: 0x20c997 }),
  ],
  sableye: [makeForm({ formKey: 'sableye_mega', kind: 'mega', spriteId: 10066, zh: '超级勾魂眼', en: 'Mega Sableye', ja: 'メガヤミラミ', shortZh: 'Mega', shortEn: 'Mega', shortJa: 'メガ', hex: 0x7950f2, shield: 5.5 })],
  mawile: [makeForm({ formKey: 'mawile_mega', kind: 'mega', spriteId: 10052, zh: '超级大嘴娃', en: 'Mega Mawile', ja: 'メガクチート', shortZh: 'Mega', shortEn: 'Mega', shortJa: 'メガ', hex: 0xf06595 })],
  aron: [makeForm({ formKey: 'aggron_mega', kind: 'mega', spriteId: 10053, zh: '超级波士可多拉', en: 'Mega Aggron', ja: 'メガボスゴドラ', shortZh: 'Mega', shortEn: 'Mega', shortJa: 'メガ', hex: 0x868e96, shield: 6.0 })],
  meditite: [makeForm({ formKey: 'medicham_mega', kind: 'mega', spriteId: 10054, zh: '超级恰雷姆', en: 'Mega Medicham', ja: 'メガチャーレム', shortZh: 'Mega', shortEn: 'Mega', shortJa: 'メガ', hex: 0xf06595 })],
  electrike: [makeForm({ formKey: 'manectric_mega', kind: 'mega', spriteId: 10055, zh: '超级雷电兽', en: 'Mega Manectric', ja: 'メガライボルト', shortZh: 'Mega', shortEn: 'Mega', shortJa: 'メガ', hex: 0xffd43b })],
  carvanha: [makeForm({ formKey: 'sharpedo_mega', kind: 'mega', spriteId: 10070, zh: '超级巨牙鲨', en: 'Mega Sharpedo', ja: 'メガサメハダー', shortZh: 'Mega', shortEn: 'Mega', shortJa: 'メガ', hex: 0x1971c2 })],
  numel: [makeForm({ formKey: 'camerupt_mega', kind: 'mega', spriteId: 10087, zh: '超级喷火驼', en: 'Mega Camerupt', ja: 'メガバクーダ', shortZh: 'Mega', shortEn: 'Mega', shortJa: 'メガ', hex: 0xe8590c })],
  swablu: [makeForm({ formKey: 'altaria_mega', kind: 'mega', spriteId: 10067, zh: '超级七夕青鸟', en: 'Mega Altaria', ja: 'メガチルタリス', shortZh: 'Mega', shortEn: 'Mega', shortJa: 'メガ', hex: 0x74c0fc, heal: 0.12 })],
  shuppet: [makeForm({ formKey: 'banette_mega', kind: 'mega', spriteId: 10056, zh: '超级诅咒娃娃', en: 'Mega Banette', ja: 'メガジュペッタ', shortZh: 'Mega', shortEn: 'Mega', shortJa: 'メガ', hex: 0x7950f2 })],
  absol: [makeForm({ formKey: 'absol_mega', kind: 'mega', spriteId: 10057, zh: '超级阿勃梭鲁', en: 'Mega Absol', ja: 'メガアブソル', shortZh: 'Mega', shortEn: 'Mega', shortJa: 'メガ', hex: 0xe5dbff })],
  snorunt: [
    makeForm({ formKey: 'glalie_mega', kind: 'mega', spriteId: 10074, zh: '超级冰鬼护', en: 'Mega Glalie', ja: 'メガオニゴーリ', shortZh: '冰鬼护', shortEn: 'Glalie', shortJa: 'オニゴーリ', hex: 0x66d9e8 }),
    makeForm({ formKey: 'froslass_mega', kind: 'mega', spriteId: 10285, zh: '超级雪妖女', en: 'Mega Froslass', ja: 'メガユキメノコ', shortZh: '雪妖女', shortEn: 'Froslass', shortJa: 'ユキメノコ', hex: 0x99e9f2 }),
  ],
  bagon: [makeForm({ formKey: 'salamence_mega', kind: 'mega', spriteId: 10089, zh: '超级暴飞龙', en: 'Mega Salamence', ja: 'メガボーマンダ', shortZh: 'Mega', shortEn: 'Mega', shortJa: 'メガ', hex: 0x339af0 })],
  beldum: [makeForm({ formKey: 'metagross_mega', kind: 'mega', spriteId: 10076, zh: '超级巨金怪', en: 'Mega Metagross', ja: 'メガメタグロス', shortZh: 'Mega', shortEn: 'Mega', shortJa: 'メガ', hex: 0x4dabf7, shield: 4.5 })],
  latias: [makeForm({ formKey: 'latias_mega', kind: 'mega', spriteId: 10062, zh: '超级拉帝亚斯', en: 'Mega Latias', ja: 'メガラティアス', shortZh: 'Mega', shortEn: 'Mega', shortJa: 'メガ', hex: 0xda77f2 })],
  latios: [makeForm({ formKey: 'latios_mega', kind: 'mega', spriteId: 10063, zh: '超级拉帝欧斯', en: 'Mega Latios', ja: 'メガラティオス', shortZh: 'Mega', shortEn: 'Mega', shortJa: 'メガ', hex: 0x748ffc })],
  kyogre: [makeForm({ formKey: 'kyogre_primal', kind: 'primal', spriteId: 10077, zh: '原始盖欧卡', en: 'Primal Kyogre', ja: 'ゲンシカイオーガ', shortZh: '原始回归', shortEn: 'Primal', shortJa: 'ゲンシ', hex: 0x1c7ed6, shield: 5.0 })],
  groudon: [makeForm({ formKey: 'groudon_primal', kind: 'primal', spriteId: 10078, zh: '原始固拉多', en: 'Primal Groudon', ja: 'ゲンシグラードン', shortZh: '原始回归', shortEn: 'Primal', shortJa: 'ゲンシ', hex: 0xff4d4f })],
  rayquaza: [makeForm({ formKey: 'rayquaza_mega', kind: 'mega', spriteId: 10079, zh: '超级裂空座', en: 'Mega Rayquaza', ja: 'メガレックウザ', shortZh: 'Mega', shortEn: 'Mega', shortJa: 'メガ', hex: 0x20c997, perkZh: '画龙点睛德尔塔气流 · 全招式伤害 +56% · 冷却 -32%', perkEn: 'Delta Stream Ascent · +56% DMG · -32% CD', perkJa: 'ガリョウテンセイ覚醒・技威力 +56%・CT -32%' })],

  // === SINNOH ===
  buneary: [makeForm({ formKey: 'lopunny_mega', kind: 'mega', spriteId: 10088, zh: '超级长耳兔', en: 'Mega Lopunny', ja: 'メガミミロップ', shortZh: 'Mega', shortEn: 'Mega', shortJa: 'メガ', hex: 0xf783ac })],
  gible: [
    makeForm({ formKey: 'garchomp_mega', kind: 'mega', spriteId: 10058, zh: '超级烈咬陆鲨', en: 'Mega Garchomp', ja: 'メガガブリアス', shortZh: 'Mega', shortEn: 'Mega', shortJa: 'メガ', hex: 0x5c7cfa }),
    makeForm({ formKey: 'garchomp_mega_z', kind: 'mega', spriteId: 10309, zh: '超级烈咬陆鲨 Z', en: 'Mega Garchomp Z', ja: 'メガガブリアスZ', shortZh: 'Mega Z', shortEn: 'Mega Z', shortJa: 'メガZ', hex: 0x3b5bdb }),
  ],
  riolu: [
    makeForm({ formKey: 'lucario_mega', kind: 'mega', spriteId: 10059, zh: '超级路卡利欧', en: 'Mega Lucario', ja: 'メガルカリオ', shortZh: 'Mega', shortEn: 'Mega', shortJa: 'メガ', hex: 0x4dabf7, perkZh: '适应力波导全开 · 波导与格斗连击 +52% · 冷却 -30%', perkEn: 'Adaptability Aura · +52% DMG · -30% Cooldown', perkJa: 'てきおうりょく波動解放・技威力 +52%・CT -30%' }),
    makeForm({ formKey: 'lucario_mega_z', kind: 'mega', spriteId: 10310, zh: '超级路卡利欧 Z', en: 'Mega Lucario Z', ja: 'メガルカリオZ', shortZh: 'Mega Z', shortEn: 'Mega Z', shortJa: 'メガZ', hex: 0xf03e3e }),
  ],
  snover: [makeForm({ formKey: 'abomasnow_mega', kind: 'mega', spriteId: 10060, zh: '超级暴雪王', en: 'Mega Abomasnow', ja: 'メガユキノオー', shortZh: 'Mega', shortEn: 'Mega', shortJa: 'メガ', hex: 0x66d9e8 })],
  darkrai: [makeForm({ formKey: 'darkrai_mega', kind: 'mega', spriteId: 10312, zh: '超级达克莱伊', en: 'Mega Darkrai', ja: 'メガダークライ', shortZh: 'Mega', shortEn: 'Mega', shortJa: 'メガ', hex: 0x7048e8 })],

  // === UNOVA ===
  tepig: [makeForm({ formKey: 'emboar_mega', kind: 'mega', spriteId: 10286, zh: '超级炎武王', en: 'Mega Emboar', ja: 'メガエンブオー', shortZh: 'Mega', shortEn: 'Mega', shortJa: 'メガ', hex: 0xff5924 })],
  drilbur: [makeForm({ formKey: 'excadrill_mega', kind: 'mega', spriteId: 10287, zh: '超级龙头地鼠', en: 'Mega Excadrill', ja: 'メガドリュウズ', shortZh: 'Mega', shortEn: 'Mega', shortJa: 'メガ', hex: 0xd99b43 })],
  audino: [makeForm({ formKey: 'audino_mega', kind: 'mega', spriteId: 10069, zh: '超级差不多娃娃', en: 'Mega Audino', ja: 'メガタブンネ', shortZh: 'Mega', shortEn: 'Mega', shortJa: 'メガ', hex: 0xffb3c1, heal: 0.2 })],
  litwick: [makeForm({ formKey: 'chandelure_mega', kind: 'mega', spriteId: 10291, zh: '超级水晶灯火灵', en: 'Mega Chandelure', ja: 'メガシャンデラ', shortZh: 'Mega', shortEn: 'Mega', shortJa: 'メガ', hex: 0x9775fa })],

  // === KALOS ===
  chespin: [makeForm({ formKey: 'chesnaught_mega', kind: 'mega', spriteId: 10292, zh: '超级布里卡隆', en: 'Mega Chesnaught', ja: 'メガブリガロン', shortZh: 'Mega', shortEn: 'Mega', shortJa: 'メガ', hex: 0x40c057, shield: 5.5 })],
  fennekin: [makeForm({ formKey: 'delphox_mega', kind: 'mega', spriteId: 10293, zh: '超级妖火红狐', en: 'Mega Delphox', ja: 'メガマフォクシー', shortZh: 'Mega', shortEn: 'Mega', shortJa: 'メガ', hex: 0xff6b35 })],
  froakie: [
    makeForm({ formKey: 'greninja_ash', kind: 'bond', spriteId: 10117, zh: '小智版甲贺忍蛙', en: 'Ash-Greninja', ja: 'サトシゲッコウガ', shortZh: '羁绊变身', shortEn: 'Battle Bond', shortJa: 'キズナ', hex: 0x339af0, perkZh: '羁绊变身 · 巨大飞水手里剑连发 +52% · 冷却 -32%', perkEn: 'Battle Bond · Giant Water Shuriken +52% DMG · -32% CD', perkJa: 'キズナへんげ・巨大みずしゅりけん威力 +52%・CT -32%' }),
    makeForm({ formKey: 'greninja_mega', kind: 'mega', spriteId: 10294, zh: '超级甲贺忍蛙', en: 'Mega Greninja', ja: 'メガゲッコウガ', shortZh: 'Mega', shortEn: 'Mega', shortJa: 'メガ', hex: 0x1c7ed6 }),
  ],
  hawlucha: [makeForm({ formKey: 'hawlucha_mega', kind: 'mega', spriteId: 10300, zh: '超级摔角鹰人', en: 'Mega Hawlucha', ja: 'メガルチャブル', shortZh: 'Mega', shortEn: 'Mega', shortJa: 'メガ', hex: 0xff6b6b })],
  zygarde: [
    makeForm({ formKey: 'zygarde_complete', kind: 'bond', spriteId: 10120, zh: '基格尔德·完全体', en: 'Zygarde Complete', ja: 'ジガルデ・パーフェクト', shortZh: '完全体', shortEn: 'Complete', shortJa: 'パーフェクト', hex: 0x20c997, shield: 6.5 }),
    makeForm({ formKey: 'zygarde_mega', kind: 'mega', spriteId: 10301, zh: '超级基格尔德', en: 'Mega Zygarde', ja: 'メガジガルデ', shortZh: 'Mega', shortEn: 'Mega', shortJa: 'メガ', hex: 0x51cf66 }),
  ],
  diancie: [makeForm({ formKey: 'diancie_mega', kind: 'mega', spriteId: 10075, zh: '超级蒂安希', en: 'Mega Diancie', ja: 'メガディアンシー', shortZh: 'Mega', shortEn: 'Mega', shortJa: 'メガ', hex: 0xf783ac })],

  // === ALOLA & GALAR ===
  drampa: [makeForm({ formKey: 'drampa_mega', kind: 'mega', spriteId: 10302, zh: '超级老翁龙', en: 'Mega Drampa', ja: 'メガジジーロン', shortZh: 'Mega', shortEn: 'Mega', shortJa: 'メガ', hex: 0x74c0fc })],
  necrozma: [makeForm({ formKey: 'necrozma_ultra', kind: 'primal', spriteId: 10157, zh: '究极奈克洛兹玛', en: 'Ultra Necrozma', ja: 'ウルトラネクロズマ', shortZh: '究极爆发', shortEn: 'Ultra Burst', shortJa: 'ウルトラ', hex: 0xffe066, perkZh: '究极爆发 · 焚天灭世炽光爆 +56% · 冷却 -30%', perkEn: 'Ultra Burst · Light That Burns the Sky +56% DMG', perkJa: 'ウルトラバースト・天焦がす滅亡の光 +56%' })],
  grookey: [makeForm({ formKey: 'rillaboom_gmax', kind: 'gmax', spriteId: 10209, zh: '超极巨轰擂金刚猩', en: 'G-Max Rillaboom', ja: 'キョダイゴリランダー', shortZh: '超极巨', shortEn: 'G-Max', shortJa: 'キョダイ', hex: 0x40c057 })],
  scorbunny: [makeForm({ formKey: 'cinderace_gmax', kind: 'gmax', spriteId: 10210, zh: '超极巨闪焰王牌', en: 'G-Max Cinderace', ja: 'キョダイエースバーン', shortZh: '超极巨', shortEn: 'G-Max', shortJa: 'キョダイ', hex: 0xff5924 })],
  sobble: [makeForm({ formKey: 'inteleon_gmax', kind: 'gmax', spriteId: 10211, zh: '超极巨千面避役', en: 'G-Max Inteleon', ja: 'キョダイインテレオン', shortZh: '超极巨', shortEn: 'G-Max', shortJa: 'キョダイ', hex: 0x339af0 })],
  rookidee: [makeForm({ formKey: 'corviknight_gmax', kind: 'gmax', spriteId: 10212, zh: '超极巨钢铠鸦', en: 'G-Max Corviknight', ja: 'キョダイアーマーガア', shortZh: '超极巨', shortEn: 'G-Max', shortJa: 'キョダイ', hex: 0x868e96, shield: 6.0 })],
  blipbug: [makeForm({ formKey: 'orbeetle_gmax', kind: 'gmax', spriteId: 10213, zh: '超极巨以欧路普', en: 'G-Max Orbeetle', ja: 'キョダイイオルブ', shortZh: '超极巨', shortEn: 'G-Max', shortJa: 'キョダイ', hex: 0xf06595 })],
  chewtle: [makeForm({ formKey: 'drednaw_gmax', kind: 'gmax', spriteId: 10214, zh: '超极巨暴噬龟', en: 'G-Max Drednaw', ja: 'キョダイカジリガメ', shortZh: '超极巨', shortEn: 'G-Max', shortJa: 'キョダイ', hex: 0x228be6 })],
  rolycoly: [makeForm({ formKey: 'coalossal_gmax', kind: 'gmax', spriteId: 10215, zh: '超极巨巨炭山', en: 'G-Max Coalossal', ja: 'キョダイセキタンザン', shortZh: '超极巨', shortEn: 'G-Max', shortJa: 'キョダイ', hex: 0xe8590c })],
  applin: [
    makeForm({ formKey: 'flapple_gmax', kind: 'gmax', spriteId: 10216, zh: '超极巨苹裹龙', en: 'G-Max Flapple', ja: 'キョダイアップリュー', shortZh: '苹裹龙', shortEn: 'Flapple', shortJa: 'アップリュー', hex: 0x82c91e }),
    makeForm({ formKey: 'appletun_gmax', kind: 'gmax', spriteId: 10217, zh: '超极巨丰蜜龙', en: 'G-Max Appletun', ja: 'キョダイタルップル', shortZh: '丰蜜龙', shortEn: 'Appletun', shortJa: 'タルップル', hex: 0x51cf66, heal: 0.14 }),
  ],
  silicobra: [makeForm({ formKey: 'sandaconda_gmax', kind: 'gmax', spriteId: 10218, zh: '超极巨沙螺蟒', en: 'G-Max Sandaconda', ja: 'キョダイサダイジャ', shortZh: '超极巨', shortEn: 'G-Max', shortJa: 'キョダイ', hex: 0xd99b43 })],
  toxel: [makeForm({ formKey: 'toxtricity_gmax', kind: 'gmax', spriteId: 10219, zh: '超极巨颤弦蝾螈', en: 'G-Max Toxtricity', ja: 'キョダイストリンダー', shortZh: '超极巨', shortEn: 'G-Max', shortJa: 'キョダイ', hex: 0xae3ec9 })],
  sizzlipede: [makeForm({ formKey: 'centiskorch_gmax', kind: 'gmax', spriteId: 10220, zh: '超极巨焚焰蚣', en: 'G-Max Centiskorch', ja: 'キョダイマルヤクデ', shortZh: '超极巨', shortEn: 'G-Max', shortJa: 'キョダイ', hex: 0xff5924 })],
  hatenna: [makeForm({ formKey: 'hatterene_gmax', kind: 'gmax', spriteId: 10221, zh: '超极巨布莉姆温', en: 'G-Max Hatterene', ja: 'キョダイブリムオン', shortZh: '超极巨', shortEn: 'G-Max', shortJa: 'キョダイ', hex: 0xf783ac, heal: 0.14 })],
  impidimp: [makeForm({ formKey: 'grimmsnarl_gmax', kind: 'gmax', spriteId: 10222, zh: '超极巨长毛巨魔', en: 'G-Max Grimmsnarl', ja: 'キョダイオーロンゲ', shortZh: '超极巨', shortEn: 'G-Max', shortJa: 'キョダイ', hex: 0x7048e8 })],
  milcery: [makeForm({ formKey: 'alcremie_gmax', kind: 'gmax', spriteId: 10223, zh: '超极巨霜奶仙', en: 'G-Max Alcremie', ja: 'キョダイマホイップ', shortZh: '超极巨', shortEn: 'G-Max', shortJa: 'キョダイ', hex: 0xffb3c1, heal: 0.22 })],
  cufant: [makeForm({ formKey: 'copperajah_gmax', kind: 'gmax', spriteId: 10224, zh: '超极巨大王铜象', en: 'G-Max Copperajah', ja: 'キョダイダイオウドウ', shortZh: '超极巨', shortEn: 'G-Max', shortJa: 'キョダイ', hex: 0x20c997, shield: 6.0 })],
  duraludon: [makeForm({ formKey: 'duraludon_gmax', kind: 'gmax', spriteId: 10225, zh: '超极巨铝钢龙', en: 'G-Max Duraludon', ja: 'キョダイジュラルドン', shortZh: '超极巨', shortEn: 'G-Max', shortJa: 'キョダイ', hex: 0x748ffc, shield: 5.5 })],
  kubfu: [
    makeForm({ formKey: 'urshifu_single_gmax', kind: 'gmax', spriteId: 10226, zh: '超极巨武道熊师·一击', en: 'G-Max Urshifu (Single)', ja: 'キョダイウーラオス(一撃)', shortZh: '一击流', shortEn: 'Single', shortJa: '一撃', hex: 0xe03131 }),
    makeForm({ formKey: 'urshifu_rapid_gmax', kind: 'gmax', spriteId: 10227, zh: '超极巨武道熊师·连击', en: 'G-Max Urshifu (Rapid)', ja: 'キョダイウーラオス(連撃)', shortZh: '连击流', shortEn: 'Rapid', shortJa: '連撃', hex: 0x339af0 }),
  ],
  zacian: [makeForm({ formKey: 'zacian_crowned', kind: 'bond', spriteId: 10188, zh: '苍响·剑之王', en: 'Zacian Crowned', ja: 'ザシアン(けんのおう)', shortZh: '剑之王', shortEn: 'Crowned', shortJa: '剣の王', hex: 0x38bdf8 })],
  zamazenta: [makeForm({ formKey: 'zamazenta_crowned', kind: 'bond', spriteId: 10189, zh: '藏玛然特·盾之王', en: 'Zamazenta Crowned', ja: 'ザマゼンタ(たてのおう)', shortZh: '盾之王', shortEn: 'Crowned', shortJa: '盾の王', hex: 0xf03e3e, shield: 7.0 })],
};

/** Universal Terastallization form synthesized dynamically for ANY of the 590+ species! */
export function buildTerastalFormDef(species: SpeciesId): AwakeningFormDef {
  const teraType = resolveSpeciesTeraType(species);
  const tm = TERA_TYPE_META[teraType];
  return {
    formKey: 'terastal',
    kind: 'terastal',
    name: {
      zh: `太晶·${tm.zh}`,
      en: `Tera ${tm.en}`,
      ja: `テラス・${tm.ja}`,
    },
    shortLabel: {
      zh: `太晶${tm.zh}`,
      en: `Tera ${tm.en}`,
      ja: `テラス`,
    },
    perk: {
      zh: `太晶结晶化 · ${tm.zh}系晶冠共鸣 · 全招式伤害 +40% · 冷却 -22%`,
      en: `Terastallization · ${tm.en} Crystal Crown · +40% STAB DMG · -22% CD`,
      ja: `テラスタル結晶化・${tm.ja}テラスクラウン・威力 +40%・CT -22%`,
    },
    auraColor: tm.color,
    auraHex: tm.hex,
    scaleMult: 1.15,
    dmgMult: 1.4,
    cdMult: 0.78,
    teraType,
  };
}

/** Returns all selectable awakening forms for a species (official Mega/Primal/Bond/G-Max + universal Terastal). */
export function getAvailableAwakeningForms(species: SpeciesId): AwakeningFormDef[] {
  const official = SPECIES_AWAKENING_FORMS[species] ?? [];
  return [...official, buildTerastalFormDef(species)];
}

/**
 * Resolves the active awakening transformation when Squad Awakening / Salvo triggers.
 * - Baby/unevolved forms of multi-stage species gracefully Terastallize (authentic to Pokémon!),
 *   unless they are iconic single-stage/base forms (Pikachu, Eevee, Meowth, Lapras, etc.).
 * - Also requires Bond Lv.5+ (`unlocksMega`) when `bondLevel` is provided, matching BOND_MILESTONES!
 * - Adult forms use the pet's selected preferredFormKey, or auto-pick their #1 signature Mega/Primal/Bond/G-Max!
 */
const BASE_STAGE_CAN_GMAX = new Set<SpeciesId>(['pikachu', 'eevee', 'meowth', 'lapras', 'kubfu']);

export interface AwakeningRuleRequirements {
  minPetLevel: number;
  minBondLevel: number;
  minRunLevel: number;
  minSkills: number;
  minSkillUpgrades: number;
  requiresAdultStage: boolean;
  requiresBadgeOrResonance: boolean;
  /** For G-Max: requires defeating at least 1 boss/trainer/guardian in-run, OR reaching this late run level */
  requiresBossOrLateRunLevel: number | null;
}

export interface AwakeningEligibilityInput {
  species: SpeciesId;
  stage: GrowthStage;
  petLevel: number;
  bondLevel: number;
  runLevel: number;
  skillsCount: number;
  skillUpgradeTotal: number;
  trainerRankLevel: number;
  badgeCount: number;
  megaResonanceLv: number;
  bossesDefeatedInRun: number;
}

export interface AwakeningEligibilityResult {
  eligible: boolean;
  metaReady: boolean;
  requirements: AwakeningRuleRequirements;
  checks: {
    stageOk: boolean;
    petLevelOk: boolean;
    bondLevelOk: boolean;
    trainerQualOk: boolean;
    runLevelOk: boolean;
    skillsOk: boolean;
    bossOrLateOk: boolean;
  };
}

/**
 * Tiered canonical progression gates across all 3 awakening systems:
 * - Terastal (入门觉醒): Pet Lv.5 · Bond Lv.2 · Run Lv.5 · ≥2 skills or ≥1 upgrade
 * - Mega / Battle Bond (王牌觉醒): Adult/Single-Stage · Pet Lv.15 · Bond Lv.5 · Rank Lv.2 / Badge / Resonance · Run Lv.7 · ≥3 skills or ≥2 upgrades
 * - Primal / Ultra (传说回归): Pet Lv.20 · Bond Lv.5 · ≥1 Badge or Resonance · Run Lv.8 · ≥3 skills or ≥2 upgrades
 * - Gigantamax (终极超极巨): Adult or canonical G-Max base · Pet Lv.20 · Bond Lv.5 · ≥1 Badge or Resonance · Run Lv.9 · ≥3 skills or ≥3 upgrades · Boss/Trainer KO or Run Lv.12+
 */
export function getAwakeningRequirements(kind: AwakeningKind): AwakeningRuleRequirements {
  switch (kind) {
    case 'terastal':
      return {
        minPetLevel: 5,
        minBondLevel: 2,
        minRunLevel: 5,
        minSkills: 2,
        minSkillUpgrades: 1,
        requiresAdultStage: false,
        requiresBadgeOrResonance: false,
        requiresBossOrLateRunLevel: null,
      };
    case 'mega':
    case 'bond':
      return {
        minPetLevel: 15,
        minBondLevel: 5,
        minRunLevel: 7,
        minSkills: 3,
        minSkillUpgrades: 2,
        requiresAdultStage: true,
        requiresBadgeOrResonance: true,
        requiresBossOrLateRunLevel: null,
      };
    case 'primal':
      return {
        minPetLevel: 20,
        minBondLevel: 5,
        minRunLevel: 8,
        minSkills: 3,
        minSkillUpgrades: 2,
        requiresAdultStage: true,
        requiresBadgeOrResonance: true,
        requiresBossOrLateRunLevel: null,
      };
    case 'gmax':
      return {
        minPetLevel: 20,
        minBondLevel: 5,
        minRunLevel: 9,
        minSkills: 3,
        minSkillUpgrades: 3,
        requiresAdultStage: true,
        requiresBadgeOrResonance: true,
        requiresBossOrLateRunLevel: 12,
      };
  }
}

export function isSpeciesStageEligibleForAwakening(
  species: SpeciesId,
  stage: GrowthStage,
  kind: AwakeningKind,
): boolean {
  if (kind === 'terastal') return true;
  if (stage === 'adult') return true;
  const cat = SPECIES_CATALOG[species];
  const isSingleStage = Boolean(
    cat &&
      cat.stageNames.baby === cat.stageNames.adult &&
      cat.stageNames.teen === cat.stageNames.adult,
  );
  if (isSingleStage) return true;
  if (kind === 'gmax' && BASE_STAGE_CAN_GMAX.has(species)) return true;
  return false;
}

export function evaluateAwakeningEligibility(
  form: Pick<AwakeningFormDef, 'kind'>,
  input: AwakeningEligibilityInput,
): AwakeningEligibilityResult {
  const req = getAwakeningRequirements(form.kind);
  const stageOk = !req.requiresAdultStage || isSpeciesStageEligibleForAwakening(input.species, input.stage, form.kind);
  const petLevelOk = input.petLevel >= req.minPetLevel;
  const bondLevelOk = input.bondLevel >= req.minBondLevel;
  const trainerQualOk = !req.requiresBadgeOrResonance
    ? true
    : form.kind === 'mega' || form.kind === 'bond'
      ? input.trainerRankLevel >= 2 || input.badgeCount >= 1 || input.megaResonanceLv >= 1
      : input.badgeCount >= 1 || input.megaResonanceLv >= 1;
  const runLevelOk = input.runLevel >= req.minRunLevel;
  const skillsOk = input.skillsCount >= req.minSkills || input.skillUpgradeTotal >= req.minSkillUpgrades;
  const bossOrLateOk =
    req.requiresBossOrLateRunLevel === null
      ? true
      : input.bossesDefeatedInRun >= 1 || input.runLevel >= req.requiresBossOrLateRunLevel;

  const metaReady = stageOk && petLevelOk && bondLevelOk && trainerQualOk;
  const eligible = metaReady && runLevelOk && skillsOk && bossOrLateOk;
  return {
    eligible,
    metaReady,
    requirements: req,
    checks: {
      stageOk,
      petLevelOk,
      bondLevelOk,
      trainerQualOk,
      runLevelOk,
      skillsOk,
      bossOrLateOk,
    },
  };
}

export function formatAwakeningConditionsShort(lang: AppLanguage, kind: AwakeningKind): string {
  const req = getAwakeningRequirements(kind);
  if (lang === 'en') {
    const parts = [`Pet Lv.${req.minPetLevel}`, `Bond Lv.${req.minBondLevel}`];
    if (req.requiresBadgeOrResonance) {
      parts.push(kind === 'mega' || kind === 'bond' ? 'Rank 2 / Badge' : '1 Badge / Lab');
    }
    parts.push(`Run Lv.${req.minRunLevel} & ${req.minSkills} Moves`);
    if (req.requiresBossOrLateRunLevel !== null) {
      parts.push(`Boss KO or Run Lv.${req.requiresBossOrLateRunLevel}`);
    }
    return parts.join(' · ');
  }
  if (lang === 'ja') {
    const parts = [`仲間Lv.${req.minPetLevel}`, `絆Lv.${req.minBondLevel}`];
    if (req.requiresBadgeOrResonance) {
      parts.push(kind === 'mega' || kind === 'bond' ? 'ランク2/バッジ' : 'バッジ1/共鳴');
    }
    parts.push(`戦Lv.${req.minRunLevel}・技${req.minSkills}`);
    if (req.requiresBossOrLateRunLevel !== null) {
      parts.push(`ボス撃破/戦Lv.${req.requiresBossOrLateRunLevel}`);
    }
    return parts.join('・');
  }
  const parts = [`伙伴Lv.${req.minPetLevel}`, `亲密Lv.${req.minBondLevel}`];
  if (req.requiresBadgeOrResonance) {
    parts.push(kind === 'mega' || kind === 'bond' ? '进阶/徽章/共鸣' : '道馆徽章/共鸣');
  }
  parts.push(`局内Lv.${req.minRunLevel}+${req.minSkills}招`);
  if (req.requiresBossOrLateRunLevel !== null) {
    parts.push(`击败首领或局内Lv.${req.requiresBossOrLateRunLevel}`);
  }
  return parts.join(' · ');
}

export function resolveActiveAwakeningForm(
  species: SpeciesId,
  stage: GrowthStage,
  preferredFormKey?: string,
  bondLevel?: number,
): AwakeningFormDef {
  const tera = buildTerastalFormDef(species);
  if (preferredFormKey === 'terastal') return tera;
  if (typeof bondLevel === 'number' && bondLevel < 5) return tera;
  const official = SPECIES_AWAKENING_FORMS[species];
  if (!official || official.length === 0) return tera;

  const picked = preferredFormKey ? official.find((f) => f.formKey === preferredFormKey) : undefined;
  const target = picked ?? official[0];
  if (!isSpeciesStageEligibleForAwakening(species, stage, target.kind)) {
    return tera;
  }
  return target;
}

export function getAwakeningFormSpriteUrl(form: AwakeningFormDef, isShiny = false): string | null {
  if (!form.spriteId) return null;
  return isShiny
    ? `/sprites/pokemon/forms/shiny/${form.spriteId}.png`
    : `/sprites/pokemon/forms/${form.spriteId}.png`;
}

export function getAwakeningKindIcon(kind: AwakeningKind): string {
  switch (kind) {
    case 'mega':
      return '🧬';
    case 'primal':
      return '🌋';
    case 'bond':
      return '⚡';
    case 'gmax':
      return '☁️';
    case 'terastal':
      return '💎';
  }
}

export function getAwakeningKindLabel(lang: AppLanguage, kind: AwakeningKind): string {
  if (lang === 'en') {
    switch (kind) {
      case 'mega': return 'MEGA EVO';
      case 'primal': return 'PRIMAL';
      case 'bond': return 'BOND';
      case 'gmax': return 'G-MAX';
      case 'terastal': return 'TERASTAL';
    }
  }
  if (lang === 'ja') {
    switch (kind) {
      case 'mega': return 'メガシンカ';
      case 'primal': return 'ゲンシカイキ';
      case 'bond': return 'キズナ変身';
      case 'gmax': return 'キョダイ';
      case 'terastal': return 'テラスタル';
    }
  }
  switch (kind) {
    case 'mega': return '超级进化';
    case 'primal': return '原始回归';
    case 'bond': return '羁绊觉醒';
    case 'gmax': return '超极巨化';
    case 'terastal': return '太晶化';
  }
}
