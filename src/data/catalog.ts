import type { GrowthStage, SpeciesId } from '../types/pet';
import { SPECIES_CATALOG_PART1, type SpeciesMeta } from './catalog/speciesKanto';
import { SPECIES_CATALOG_PART2, POKEDEX_ORDER as BASE_POKEDEX_ORDER } from './catalog/speciesRegional';
import { EXPANSION_SPECIES_CATALOG, EXPANSION_POKEDEX_IDS } from './catalog/speciesExpansion';
import {
  NATIONAL_DEX_CATALOG,
  NATIONAL_DEX_POKEDEX_IDS,
  getDexGenerationByNo,
} from './catalog/speciesNationalDex';

export * from './catalog/naturesAndMetrics';
export type { SpeciesMeta };
export { getDexGenerationByNo };
export const SPECIES_CATALOG = {
  ...SPECIES_CATALOG_PART1,
  ...SPECIES_CATALOG_PART2,
  ...EXPANSION_SPECIES_CATALOG,
  ...NATIONAL_DEX_CATALOG,
} as Record<SpeciesId, SpeciesMeta>;

// Keep Kanto core order intact first, then sort Gen 2–9 entries by canonical National Pokédex number
const KANTO_PREFIX_COUNT = 81; // #001 Bulbasaur .. #151 Mew (including Munchlax next to Snorlax)
const kantoOrder = BASE_POKEDEX_ORDER.slice(0, KANTO_PREFIX_COUNT);
const regionalOrder = [
  ...BASE_POKEDEX_ORDER.slice(KANTO_PREFIX_COUNT),
  ...EXPANSION_POKEDEX_IDS,
  ...NATIONAL_DEX_POKEDEX_IDS,
].sort(
  (a, b) => {
    const na = Number.parseInt(SPECIES_CATALOG[a].dexNo.replace('#', ''), 10) || 9999;
    const nb = Number.parseInt(SPECIES_CATALOG[b].dexNo.replace('#', ''), 10) || 9999;
    return na - nb;
  },
);
export const POKEDEX_ORDER: SpeciesId[] = [...kantoOrder, ...regionalOrder];
export * from './catalog/itemsAndThemes';

export {
  ACHIEVEMENTS,
  buildAchievementContext,
  type AchievementCategory,
  type AchievementEvalContext,
  type AchievementMeta,
} from './achievements';

export const MAX_POKEMON_LEVEL = 100;

export function getGrowthStage(level: number, species?: SpeciesId): GrowthStage {
  const levels = species ? SPECIES_CATALOG[species].evoLevels : { teen: 16, adult: 36 };
  if (level >= levels.adult) return 'adult';
  if (level >= levels.teen) return 'teen';
  return 'baby';
}

export function getPokemonStageName(species: SpeciesId, level: number): string {
  const stage = getGrowthStage(level, species);
  return SPECIES_CATALOG[species].stageNames[stage];
}

export function getPokemonDexNo(species: SpeciesId, level: number): string {
  const stage = getGrowthStage(level, species);
  return SPECIES_CATALOG[species].stageDexNos[stage];
}

export function getPokemonCryId(species: SpeciesId, level = 5): number {
  const dexStr = getPokemonDexNo(species, level).replace('#', '');
  return Number.parseInt(dexStr, 10) || 25;
}

export function getNextEvolutionHint(species: SpeciesId, level: number): string {
  const meta = SPECIES_CATALOG[species];
  const stage = getGrowthStage(level, species);
  if (species === 'mew') return '幻之宝可梦';
  if (stage === 'baby') {
    return `Lv.${meta.evoLevels.teen} 进化为${meta.stageNames.teen}`;
  }
  if (stage === 'teen' && meta.evoLevels.adult > meta.evoLevels.teen) {
    return `Lv.${meta.evoLevels.adult} 进化为${meta.stageNames.adult}`;
  }
  return '最终进化';
}

export function getStageLabel(stage: GrowthStage): string {
  if (stage === 'adult') return '最终形态';
  if (stage === 'teen') return '一阶进化';
  return '初始形态';
}

export function getXpForNextLevel(level: number): number {
  if (level >= MAX_POKEMON_LEVEL) return 999999;
  return 240 + level * 85 + Math.round(level * level * 7.5);
}

const FLYING_CAPABLE_SPECIES = new Set<string>([
  'gastly',
  'scyther',
  'magnemite',
  'mew',
  'mewtwo',
  'latias',
  'latios',
  'rayquaza',
  'lugia',
  'hooh',
  'giratina',
  'arceus',
  'reshiram',
  'zekrom',
  'kyurem',
  'lunala',
  'eternatus',
  'koraidon',
  'miraidon',
  'cresselia',
  'darkrai',
  'deoxys',
  'celebi',
  'jirachi',
  'victini',
  'genesect',
  'roaringmoon',
  'ironjugulis',
  'ironmoth',
]);

/** True if this Pokémon can naturally surf / cross deep water. */
export function canPokemonSurf(species: SpeciesId): boolean {
  const meta = SPECIES_CATALOG[species];
  if (!meta) return false;
  return meta.element === 'water' || meta.typeLabel.includes('水');
}

/** True if this Pokémon (at the given growth stage) can naturally fly / soar in 3D. */
export function canPokemonFly(species: SpeciesId, stage: GrowthStage = 'adult'): boolean {
  const meta = SPECIES_CATALOG[species];
  if (!meta) return false;
  if (meta.typeLabel.includes('飞行')) return true;
  if (FLYING_CAPABLE_SPECIES.has(species)) return true;
  if (
    stage === 'adult' &&
    (species === 'charmander' ||
      species === 'dratini' ||
      species === 'bagon' ||
      species === 'gible' ||
      species === 'deino' ||
      species === 'caterpie' ||
      species === 'weedle' ||
      species === 'wurmple')
  ) {
    return true;
  }
  if (
    stage !== 'baby' &&
    (species === 'magikarp' ||
      species === 'trapinch' ||
      species === 'venonat' ||
      species === 'cascoon' ||
      species === 'dreepy' ||
      species === 'larvesta')
  ) {
    return true;
  }
  return false;
}

