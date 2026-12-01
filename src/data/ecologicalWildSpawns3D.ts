import type { PokemonElement, SpeciesId } from '../types/pet';
import type { RoguePhysicalBiomeId } from '../world3d/rogueWorldGen3D';
import type { BiomeId } from './worldTextures3D';
import type { DayNightPhase } from '../utils/solarDayNight3D';
import type { WeatherKind } from '../utils/weatherSystem';
import type { MonsterQuality } from '../components/arena3d/arenaTypesAndProps';
import { SPECIES_CATALOG } from './catalog';

export type WildEcologyStageId = 1 | 2 | 3 | 4;

export interface WildEcologyStageMeta {
  stage: WildEcologyStageId;
  label: string;
  announcement: string;
  /** Probability of spawning a cohesive same-species pack vs individual roamers */
  packChance: number;
  /** Max species tier unlocked in this stage (1..4) */
  maxTier: WildEcologyStageId;
  /** Base stage distribution weights for non-leader spawns */
  babyWeight: number;
  teenWeight: number;
  adultWeight: number;
  /** Chance a pack spawns with an Alpha leader */
  alphaLeaderChance: number;
}

export const WILD_ECOLOGY_STAGES: Record<WildEcologyStageId, WildEcologyStageMeta> = {
  1: {
    stage: 1,
    label: '初探原野',
    announcement: '🌿 初探原野：周边以温顺的一阶常见宝可梦与小型族群为主。',
    packChance: 0.52,
    maxTier: 1,
    babyWeight: 0.86,
    teenWeight: 0.14,
    adultWeight: 0.0,
    alphaLeaderChance: 0.15,
  },
  2: {
    stage: 2,
    label: '深入领地',
    announcement: '🌲 原野生态演进 · 深入领地：领地型宝可梦、二阶进化体与首领带队族群开始活跃！',
    packChance: 0.58,
    maxTier: 2,
    babyWeight: 0.52,
    teenWeight: 0.42,
    adultWeight: 0.06,
    alphaLeaderChance: 0.42,
  },
  3: {
    stage: 3,
    label: '荒野狂潮',
    announcement: '⛰️ 原野生态演进 · 荒野狂潮：三阶进化强敌、重型猛兽与准神族群现身荒野！',
    packChance: 0.62,
    maxTier: 3,
    babyWeight: 0.25,
    teenWeight: 0.48,
    adultWeight: 0.27,
    alphaLeaderChance: 0.65,
  },
  4: {
    stage: 4,
    label: '异象终局',
    announcement: '⚡ 原野生态演进 · 异象终局：高阶族群倾巢而出，罕见气候传说宝可梦亦开始游弋！',
    packChance: 0.68,
    maxTier: 4,
    babyWeight: 0.14,
    teenWeight: 0.42,
    adultWeight: 0.44,
    alphaLeaderChance: 0.82,
  },
};

/**
 * Resolves the active wild ecology progression stage (1..4) from run elapsed seconds & trainer run level.
 * Stage 1: 0:00–2:30 · Stage 2: 2:30–6:00 · Stage 3: 6:00–10:30 · Stage 4: 10:30+
 */
export function resolveWildEcologyStage3D(elapsedSec: number, runLevel = 1): WildEcologyStageMeta {
  const effectiveSec = Math.max(0, elapsedSec) + Math.max(0, runLevel - 1) * 14;
  if (effectiveSec >= 630) return WILD_ECOLOGY_STAGES[4];
  if (effectiveSec >= 360) return WILD_ECOLOGY_STAGES[3];
  if (effectiveSec >= 150) return WILD_ECOLOGY_STAGES[2];
  return WILD_ECOLOGY_STAGES[1];
}

interface TieredHabitatTable {
  tier1: string[];
  tier2: string[];
  tier3: string[];
  tier4: string[];
}

/**
 * Curated fine-grained ecological habitat tables across all 17 physical geography biomes.
 * Filtered dynamically against `SPECIES_CATALOG` so every species is 100% valid.
 */
export const PHYSICAL_BIOME_HABITATS: Record<RoguePhysicalBiomeId, TieredHabitatTable> = {
  deep_ocean: {
    tier1: ['tentacool', 'horsea', 'shellder', 'goldeen', 'remoraid', 'finneon'],
    tier2: ['magikarp', 'staryu', 'seel', 'slowpoke', 'chinchou', 'carvanha', 'wailmer'],
    tier3: ['lapras', 'omanyte', 'kabuto', 'relicanth', 'dondozo', 'dratini'],
    tier4: ['lapras', 'dratini', 'lugia', 'kyogre'],
  },
  shallow_ocean: {
    tier1: ['poliwag', 'tentacool', 'horsea', 'goldeen', 'krabby', 'wingull'],
    tier2: ['magikarp', 'staryu', 'shellder', 'psyduck', 'squirtle', 'slowpoke'],
    tier3: ['lapras', 'seel', 'wailmer', 'omanyte', 'kabuto'],
    tier4: ['lapras', 'dratini', 'suicune'],
  },
  river: {
    tier1: ['poliwag', 'psyduck', 'goldeen', 'wooper', 'barboach', 'buizel'],
    tier2: ['magikarp', 'lotad', 'squirtle', 'slowpoke', 'mudkip', 'oshawott', 'totodile'],
    tier3: ['dratini', 'lapras', 'staryu', 'goomy'],
    tier4: ['dratini', 'suicune'],
  },
  inland_lake: {
    tier1: ['poliwag', 'psyduck', 'goldeen', 'wooper', 'marill', 'surskit'],
    tier2: ['magikarp', 'squirtle', 'slowpoke', 'mudkip', 'horsea', 'staryu'],
    tier3: ['lapras', 'dratini', 'feebas', 'goomy'],
    tier4: ['dratini', 'lapras', 'suicune'],
  },
  beach: {
    tier1: ['krabby', 'psyduck', 'poliwag', 'wingull', 'pidgey', 'rattata'],
    tier2: ['squirtle', 'staryu', 'shellder', 'slowpoke', 'sandygast', 'eevee'],
    tier3: ['lapras', 'exeggcute', 'tauros', 'aerodactyl'],
    tier4: ['zapdos', 'lapras', 'dratini'],
  },
  polar_ice: {
    tier1: ['seel', 'shellder', 'snorunt', 'snom', 'delibird', 'smoochum'],
    tier2: ['swinub', 'spheal', 'sneasel', 'jynx', 'bergmite', 'cetoddle', 'cubchoo'],
    tier3: ['lapras', 'frigibax', 'regice', 'glaceon'],
    tier4: ['articuno', 'chienpao', 'lapras'],
  },
  alpine_snow: {
    tier1: ['snorunt', 'seel', 'zubat', 'clefairy', 'delibird', 'snom'],
    tier2: ['swinub', 'spheal', 'sneasel', 'jynx', 'snover', 'bergmite', 'absol', 'vulpix'],
    tier3: ['lapras', 'aerodactyl', 'frigibax', 'dratini'],
    tier4: ['articuno', 'mew', 'dratini'],
  },
  tundra: {
    tier1: ['rattata', 'spearow', 'zubat', 'geodude', 'delibird', 'snorunt'],
    tier2: ['swinub', 'spheal', 'sneasel', 'machop', 'rhyhorn', 'snover', 'teddiursa', 'eevee'],
    tier3: ['lapras', 'onix', 'munchlax', 'tauros'],
    tier4: ['articuno', 'zapdos', 'dratini'],
  },
  alpine_rock: {
    tier1: ['geodude', 'machop', 'sandshrew', 'zubat', 'spearow', 'roggenrola'],
    tier2: ['cubone', 'rhyhorn', 'onix', 'mankey', 'aron', 'larvitar', 'skarmory'],
    tier3: ['aerodactyl', 'hitmonlee', 'hitmonchan', 'beldum', 'bagon', 'dratini'],
    tier4: ['zapdos', 'moltres', 'larvitar', 'mewtwo'],
  },
  taiga: {
    tier1: ['pidgey', 'weedle', 'caterpie', 'rattata', 'oddish', 'hoothoot'],
    tier2: ['teddiursa', 'vulpix', 'pikachu', 'scyther', 'heracross', 'eevee', 'turtwig'],
    tier3: ['munchlax', 'pinsir', 'sneasel', 'gastly', 'riolu'],
    tier4: ['articuno', 'dratini', 'mew'],
  },
  temperate_forest: {
    tier1: ['caterpie', 'weedle', 'pidgey', 'oddish', 'bellsprout', 'paras'],
    tier2: ['bulbasaur', 'pikachu', 'venonat', 'clefairy', 'jigglypuff', 'eevee', 'farfetchd'],
    tier3: ['scyther', 'pinsir', 'heracross', 'munchlax', 'tangela', 'ralts'],
    tier4: ['celebi', 'mew', 'dratini'],
  },
  temperate_grassland: {
    tier1: ['pidgey', 'rattata', 'meowth', 'nidoran', 'jigglypuff', 'spearow', 'sentret'],
    tier2: ['eevee', 'pikachu', 'growlithe', 'ponyta', 'doduo', 'clefairy', 'bulbasaur'],
    tier3: ['tauros', 'kangaskhan', 'munchlax', 'scyther', 'chansey', 'riolu'],
    tier4: ['mew', 'dratini', 'zapdos'],
  },
  tropical_rainforest: {
    tier1: ['oddish', 'bellsprout', 'caterpie', 'paras', 'shroomish', 'wurmple'],
    tier2: ['lotad', 'exeggcute', 'bulbasaur', 'tangela', 'venonat', 'treecko', 'pikachu', 'ekans'],
    tier3: ['scyther', 'pinsir', 'heracross', 'slakoth', 'axew'],
    tier4: ['mew', 'rayquaza', 'dratini'],
  },
  savanna: {
    tier1: ['doduo', 'rattata', 'meowth', 'spearow', 'ekans', 'mankey'],
    tier2: ['ponyta', 'growlithe', 'rhyhorn', 'electabuzz', 'vulpix', 'charmander'],
    tier3: ['tauros', 'kangaskhan', 'onix', 'hitmonlee', 'axew'],
    tier4: ['moltres', 'zapdos', 'dratini'],
  },
  desert: {
    tier1: ['sandshrew', 'diglett', 'ekans', 'geodude', 'sandile', 'cacnea'],
    tier2: ['cubone', 'trapinch', 'vulpix', 'ponyta', 'rhyhorn', 'hippopotas', 'charmander', 'growlithe'],
    tier3: ['onix', 'gible', 'larvitar', 'kangaskhan', 'tyrunt'],
    tier4: ['moltres', 'gible', 'dratini'],
  },
  cold_desert: {
    tier1: ['sandshrew', 'geodude', 'spearow', 'diglett', 'rattata', 'dwebble'],
    tier2: ['cubone', 'rhyhorn', 'ponyta', 'machop', 'magnemite', 'aron', 'skarmory'],
    tier3: ['onix', 'larvitar', 'beldum', 'aerodactyl'],
    tier4: ['articuno', 'zapdos', 'mewtwo'],
  },
  volcanic_caldera: {
    tier1: ['vulpix', 'slugma', 'geodude', 'koffing', 'grimer', 'ekans'],
    tier2: ['charmander', 'growlithe', 'ponyta', 'rhyhorn', 'torkoal', 'torchic'],
    tier3: ['magmar', 'onix', 'larvitar', 'gastly', 'bagon'],
    tier4: ['moltres', 'mewtwo', 'dratini'],
  },
};

/** Weather-featured species that naturally surge into the ecosystem during active weather events */
export const WEATHER_FEATURED_SPECIES: Record<WeatherKind, { tier1: string[]; tier2: string[]; tier3: string[]; tier4: string[] }> = {
  rain: {
    tier1: ['poliwag', 'psyduck', 'wooper', 'lotad', 'oddish'],
    tier2: ['squirtle', 'mudkip', 'buizel', 'staryu', 'slowpoke'],
    tier3: ['lapras', 'goomy', 'dratini'],
    tier4: ['kyogre', 'suicune', 'lapras'],
  },
  storm: {
    tier1: ['pikachu', 'voltorb', 'magnemite', 'pidgey', 'spearow'],
    tier2: ['electabuzz', 'jolteon', 'mareep', 'shinx', 'wingull'],
    tier3: ['aerodactyl', 'dratini', 'skarmory'],
    tier4: ['zapdos', 'rayquaza', 'dratini'],
  },
  snow: {
    tier1: ['swinub', 'spheal', 'snorunt', 'seel', 'shellder'],
    tier2: ['sneasel', 'jynx', 'bergmite', 'snover', 'cetoddle'],
    tier3: ['lapras', 'frigibax', 'glaceon'],
    tier4: ['articuno', 'chienpao', 'lapras'],
  },
  hail: {
    tier1: ['shellder', 'swinub', 'snorunt', 'geodude'],
    tier2: ['sneasel', 'jynx', 'bergmite', 'aron'],
    tier3: ['lapras', 'frigibax', 'onix'],
    tier4: ['articuno', 'regice', 'lapras'],
  },
  windy: {
    tier1: ['pidgey', 'spearow', 'doduo', 'hoppip', 'swablu'],
    tier2: ['scyther', 'farfetchd', 'starly', 'skarmory', 'fletchling'],
    tier3: ['aerodactyl', 'dratini', 'bagon', 'hawlucha'],
    tier4: ['zapdos', 'rayquaza', 'dratini'],
  },
  cloudy: {
    tier1: ['machop', 'koffing', 'grimer', 'clefairy', 'jigglypuff'],
    tier2: ['abra', 'gastly', 'mankey', 'venonat', 'ralts'],
    tier3: ['hitmonlee', 'hitmonchan', 'riolu', 'munchlax'],
    tier4: ['mewtwo', 'mew', 'dratini'],
  },
  clear: {
    tier1: ['vulpix', 'oddish', 'pidgey', 'eevee', 'caterpie'],
    tier2: ['charmander', 'growlithe', 'ponyta', 'bulbasaur', 'pikachu'],
    tier3: ['magmar', 'tauros', 'scyther', 'torchic'],
    tier4: ['moltres', 'mew', 'dratini'],
  },
};

/** Day-night featured species that surge at dawn, dusk, or under starlight */
export const SOLAR_FEATURED_SPECIES: Record<DayNightPhase, { tier1: string[]; tier2: string[]; tier3: string[]; tier4: string[] }> = {
  dawn: {
    tier1: ['pidgey', 'caterpie', 'oddish', 'clefairy', 'eevee'],
    tier2: ['bulbasaur', 'pikachu', 'jigglypuff', 'ponyta', 'ralts'],
    tier3: ['scyther', 'chansey', 'dratini'],
    tier4: ['mew', 'celebi'],
  },
  day: {
    tier1: ['pidgey', 'rattata', 'geodude', 'machop', 'poliwag'],
    tier2: ['charmander', 'squirtle', 'bulbasaur', 'growlithe', 'pikachu'],
    tier3: ['tauros', 'onix', 'kangaskhan', 'munchlax'],
    tier4: ['moltres', 'zapdos'],
  },
  dusk: {
    tier1: ['vulpix', 'zubat', 'meowth', 'gastly', 'eevee'],
    tier2: ['growlithe', 'abra', 'drowzee', 'sneasel', 'gastly'],
    tier3: ['dratini', 'absol', 'magmar', 'misdreavus'],
    tier4: ['mewtwo', 'moltres'],
  },
  night: {
    tier1: ['gastly', 'zubat', 'meowth', 'venonat', 'oddish', 'clefairy'],
    tier2: ['abra', 'drowzee', 'jigglypuff', 'sneasel', 'misdreavus', 'duskull', 'koffing'],
    tier3: ['gastly', 'absol', 'ralts', 'zorua', 'mimikyu'],
    tier4: ['mewtwo', 'mew', 'articuno'],
  },
};

const WATER_BIOMES = new Set<RoguePhysicalBiomeId>(['deep_ocean', 'shallow_ocean', 'river', 'inland_lake']);

const ICE_SPECIES_SET = new Set<string>([
  'lapras', 'shellder', 'seel', 'jynx', 'articuno', 'swinub', 'sneasel', 'spheal',
  'snorunt', 'snover', 'glaceon', 'bergmite', 'snom', 'cetoddle', 'frigibax', 'chienpao', 'regice',
]);

const FLYING_SPECIES_SET = new Set<string>([
  'pidgey', 'spearow', 'zubat', 'farfetchd', 'doduo', 'aerodactyl', 'scyther',
  'hoothoot', 'wingull', 'swablu', 'starly', 'skarmory', 'fletchling', 'zapdos', 'moltres', 'articuno', 'rayquaza',
]);

const NOCTURNAL_SPECIES_SET = new Set<string>([
  'gastly', 'zubat', 'meowth', 'clefairy', 'jigglypuff', 'abra', 'drowzee',
  'venonat', 'oddish', 'sneasel', 'misdreavus', 'duskull', 'hoothoot', 'absol', 'zorua', 'mimikyu', 'mewtwo',
]);

export function mapFallbackBiomeToPhysical(biome: BiomeId, inWater: boolean): RoguePhysicalBiomeId {
  if (inWater) return biome === 'storm_coast' ? 'shallow_ocean' : 'inland_lake';
  switch (biome) {
    case 'rocky_desert':
      return 'desert';
    case 'storm_coast':
      return 'beach';
    case 'sky_glacier':
      return 'alpine_snow';
    case 'cinnabar_isle':
      return 'volcanic_caldera';
    default:
      return 'temperate_forest';
  }
}

function isCatalogSpecies(id: string): id is SpeciesId {
  return Boolean(SPECIES_CATALOG[id as SpeciesId]);
}

const ULTRA_BEAST_SPECIES = new Set<string>([
  'nihilego', 'buzzwole', 'pheromosa', 'xurkitree', 'celesteela', 'kartana',
  'guzzlord', 'poipole', 'naganadel', 'stakataka', 'blacephalon',
]);

const PARADOX_SPECIES = new Set<string>([
  'greattusk', 'screamtail', 'brutebonnet', 'fluttermane', 'slitherwing', 'sandyshocks',
  'irontreads', 'ironbundle', 'ironhands', 'ironjugulis', 'ironmoth', 'ironthorns',
  'roaringmoon', 'ironvaliant', 'walkingwake', 'ironleaves', 'gougingfire', 'ragingbolt',
  'ironboulder', 'ironcrown',
]);

const PSEUDO_AND_APEX_SPECIES = new Set<string>([
  'dratini', 'larvitar', 'bagon', 'beldum', 'gible', 'deino', 'goomy', 'jangmoo', 'dreepy', 'frigibax',
  'aerodactyl', 'lapras', 'munchlax', 'onix', 'scyther', 'pinsir', 'tauros', 'kangaskhan',
  'magmar', 'electabuzz', 'heracross', 'skarmory', 'absol', 'riolu', 'axew', 'tyrunt', 'duraludon', 'dondozo',
]);

const STANDALONE_EVOLVED_TIER2 = new Set<string>([
  'crobat', 'slowking', 'steelix', 'scizor', 'kingdra', 'blissey', 'politoed', 'bellossom',
  'magnezone', 'lickilicky', 'rhyperior', 'tangrowth', 'electivire', 'magmortar', 'gallade',
  'runerigus', 'spiritomb', 'sneasler', 'perrserker', 'appletun',
]);

export type SpeciesSocialKind = 'herd' | 'symbiotic' | 'solitary' | 'pair';

/** Gregarious herd/flock/school species that naturally gather in tight groups (cattle, sheep, birds, fish, rodents) */
const HERD_SPECIES = new Set<string>([
  'tauros', 'miltank', 'mareep', 'wooloo', 'swinub', 'lechonk', 'deerling', 'stantler', 'skiddo', 'mudbray', 'ponyta', 'blitzle',
  'pidgey', 'spearow', 'zubat', 'wingull', 'taillow', 'swablu', 'starly', 'pidove', 'fletchling', 'pikipek', 'rookidee', 'wattrel',
  'combee', 'caterpie', 'weedle', 'ledyba', 'wurmple', 'hoppip',
  'magikarp', 'goldeen', 'horsea', 'poliwag', 'tentacool', 'remoraid', 'finneon', 'spheal', 'wishiwashi', 'barboach',
  'rattata', 'sentret', 'zigzagoon', 'bidoof', 'lillipup', 'pikachu', 'oddish', 'wooper', 'exeggcute', 'diglett', 'magnemite',
]);

/** Solitary apex predators & rare loners that patrol solo or at most in pairs rather than crowding into big packs */
const SOLITARY_SPECIES = new Set<string>([
  'scyther', 'pinsir', 'heracross', 'kangaskhan', 'aerodactyl', 'absol', 'munchlax', 'lapras',
  'dratini', 'larvitar', 'bagon', 'beldum', 'gible', 'deino', 'dreepy', 'frigibax', 'dondozo',
  'zangoose', 'seviper', 'skarmory', 'onix', 'hitmonlee', 'hitmonchan', 'magmar', 'electabuzz',
]);

/** Ecological symbiotic companion pairs/groups that naturally co-occur together in the wild */
export const SYMBIOTIC_COMPANION_GROUPS: ReadonlyArray<readonly string[]> = [
  ['tauros', 'miltank'],
  ['nidoran', 'nidoranf'],
  ['plusle', 'minun'],
  ['volbeat', 'illumise'],
  ['remoraid', 'mantyke'],
  ['caterpie', 'weedle'],
  ['oddish', 'bellsprout'],
  ['combee', 'oddish', 'sunkern'],
  ['shroomish', 'paras'],
  ['pidgey', 'spearow'],
  ['starly', 'fletchling'],
  ['wingull', 'wattrel'],
  ['geodude', 'zubat'],
  ['diglett', 'sandshrew'],
  ['spheal', 'seel'],
  ['swinub', 'snorunt'],
  ['poliwag', 'wooper'],
  ['psyduck', 'lotad'],
  ['krabby', 'wingull'],
  ['vulpix', 'growlithe'],
  ['clefairy', 'jigglypuff'],
  ['gastly', 'zubat'],
  ['meowth', 'rattata'],
  ['pikachu', 'pachirisu'],
  ['eevee', 'vulpix'],
  ['mareep', 'wooloo'],
];

const SYMBIOTIC_LOOKUP = (() => {
  const m = new Map<string, string[]>();
  for (const grp of SYMBIOTIC_COMPANION_GROUPS) {
    for (const sp of grp) {
      const others = grp.filter((o) => o !== sp);
      const prev = m.get(sp) ?? [];
      for (const o of others) {
        if (!prev.includes(o)) prev.push(o);
      }
      m.set(sp, prev);
    }
  }
  return m;
})();

const FLIGHTLESS_WING_SPECIES = new Set<string>(['doduo', 'eiscue', 'piplup', 'torchic']);

const LEVITATING_AND_WINGED_SPECIES = new Set<string>([
  'gastly', 'magnemite', 'koffing', 'unown', 'bronzor', 'cryogonal', 'chingling', 'celebi', 'mew',
  'solrock', 'lunatone', 'baltoy', 'shuppet', 'duskull', 'misdreavus', 'drifloon', 'beldum', 'porygon',
  'latias', 'latios', 'rayquaza', 'giratina', 'cresselia', 'deoxys', 'jirachi', 'victini', 'scyther',
  'combee', 'ledyba', 'yanma', 'hoppip', 'zubat', 'hoothoot', 'pidgey', 'spearow', 'wingull', 'taillow',
  'swablu', 'starly', 'pidove', 'fletchling', 'pikipek', 'rookidee', 'wattrel', 'skarmory', 'aerodactyl',
  'zapdos', 'articuno', 'moltres', 'lugia', 'hooh', 'chatot', 'mothim', 'volbeat', 'illumise', 'tropius',
]);

const ADULT_FLIER_SPECIES = new Set<string>([
  'charmander', 'dratini', 'bagon', 'caterpie', 'weedle', 'venonat', 'wurmple', 'trapinch', 'nincada',
  'surskit', 'larvesta', 'deino', 'dreepy',
]);

/**
 * Classifies whether a Pokémon species/stage naturally flies or levitates in the 3D sky!
 * Covers all Flying-type species (excluding flightless birds like Doduo), classic levitators,
 * and winged adult evolutions (Charizard, Dragonite, Butterfree, Beedrill, Flygon, etc.).
 */
export function isAerialSpecies3D(
  species: SpeciesId,
  stage: 'baby' | 'teen' | 'adult' = 'baby',
): boolean {
  const spKey = String(species);
  if (FLIGHTLESS_WING_SPECIES.has(spKey)) return false;
  if (LEVITATING_AND_WINGED_SPECIES.has(spKey)) return true;
  if (stage === 'adult' && ADULT_FLIER_SPECIES.has(spKey)) return true;
  const trait = SPECIES_CATALOG[species]?.trait ?? '';
  return trait.includes('飞行');
}

/** Classifies a species' natural social grouping instinct: gregarious herd, symbiotic companion, solitary apex, or casual pair. */
export function classifySpeciesSocialEcology3D(species: SpeciesId): SpeciesSocialKind {
  const spKey = String(species);
  if (classifySpeciesMinEcologyTier3D(species) >= 4 || SOLITARY_SPECIES.has(spKey)) return 'solitary';
  const hasSymbiotic = SYMBIOTIC_LOOKUP.has(spKey);
  if (HERD_SPECIES.has(spKey)) return hasSymbiotic ? 'herd' : 'herd';
  if (hasSymbiotic) return 'symbiotic';
  return 'pair';
}

/** Returns valid catalog symbiotic companions for a species that are unlocked at the current ecology stage. */
export function getSymbioticPartners3D(species: SpeciesId, maxStage: WildEcologyStageId): SpeciesId[] {
  const raw = SYMBIOTIC_LOOKUP.get(String(species));
  if (!raw || raw.length === 0) return [];
  const res: SpeciesId[] = [];
  for (const id of raw) {
    if (!isCatalogSpecies(id)) continue;
    if (classifySpeciesMinEcologyTier3D(id) <= maxStage) {
      res.push(id);
    }
  }
  return res;
}

const AERIAL_SKY_FLOCK_POOL: Record<DayNightPhase, { tier1: string[]; tier2: string[]; tier3: string[] }> = {
  dawn: {
    tier1: ['pidgey', 'spearow', 'taillow', 'swablu', 'fletchling', 'hoppip', 'ledyba'],
    tier2: ['starly', 'wingull', 'rookidee', 'combee', 'magnemite'],
    tier3: ['skarmory', 'aerodactyl', 'scyther'],
  },
  day: {
    tier1: ['pidgey', 'spearow', 'wingull', 'taillow', 'swablu', 'fletchling', 'hoppip'],
    tier2: ['starly', 'rookidee', 'combee', 'wattrel', 'magnemite'],
    tier3: ['aerodactyl', 'skarmory', 'scyther'],
  },
  dusk: {
    tier1: ['zubat', 'hoothoot', 'pidgey', 'spearow', 'drifloon'],
    tier2: ['gastly', 'misdreavus', 'starly', 'wingull', 'magnemite'],
    tier3: ['aerodactyl', 'skarmory', 'duskull'],
  },
  night: {
    tier1: ['zubat', 'hoothoot', 'gastly', 'drifloon', 'shuppet'],
    tier2: ['misdreavus', 'duskull', 'magnemite', 'koffing'],
    tier3: ['aerodactyl', 'lunatone', 'skarmory'],
  },
};

/**
 * Classifies the minimum ecology progression stage (1..4) required before a species can appear in the wild:
 * - Stage 4 (`10:30+`): ALL `SSR` Legendaries, Mythicals, and Ultra Beasts (Arceus, Mewtwo, Rayquaza, Kartana, Pheromosa, etc.)
 * - Stage 3 (`6:00+`): Paradox Pokémon (`悖谬宝可梦`), Pseudo-Legendaries, and heavy apex species
 * - Stage 2 (`2:30+`): `SR` rare / starter / standalone final-evolution species
 * - Stage 1 (`0:00+`): Authentic common `'R'` wild Pokémon!
 */
export function classifySpeciesMinEcologyTier3D(species: SpeciesId): WildEcologyStageId {
  const spKey = String(species);
  const meta = SPECIES_CATALOG[species];
  if (!meta) return 1;
  if (meta.rarity === 'SSR' || ULTRA_BEAST_SPECIES.has(spKey)) return 4;
  const trait = meta.trait ?? '';
  if (trait.includes('悖谬') || trait.includes('究极') || PARADOX_SPECIES.has(spKey)) return 3;
  if (PSEUDO_AND_APEX_SPECIES.has(spKey)) return 3;
  if (meta.rarity === 'SR' || STANDALONE_EVOLVED_TIER2.has(spKey)) return 2;
  return 1;
}

function computeEnvironmentalWeight(
  species: SpeciesId,
  weather: WeatherKind,
  dayPhase: DayNightPhase,
  inWater: boolean,
): number {
  const spKey = String(species);
  const el: PokemonElement = SPECIES_CATALOG[species]?.element ?? 'normal';
  let w = 1.0;

  if (inWater) {
    if (el === 'water') w *= 3.0;
    else if (ICE_SPECIES_SET.has(spKey)) w *= 1.8;
    else if (el === 'dragon') w *= 1.3;
    else w *= 0.2;
  }

  // Weather affinity weighting
  if (weather === 'rain') {
    if (el === 'water') w *= 2.8;
    else if (el === 'grass') w *= 1.9;
    else if (el === 'electric') w *= 1.45;
    else if (el === 'fire') w *= 0.45;
  } else if (weather === 'storm') {
    if (el === 'electric') w *= 3.4;
    else if (FLYING_SPECIES_SET.has(spKey) || el === 'water') w *= 2.0;
    else if (el === 'dragon') w *= 1.5;
    else if (el === 'fire') w *= 0.5;
  } else if (weather === 'snow' || weather === 'hail') {
    if (ICE_SPECIES_SET.has(spKey)) w *= 3.4;
    else if (el === 'water' || el === 'ghost') w *= 1.35;
    else if (el === 'grass' || el === 'fire') w *= 0.55;
  } else if (weather === 'windy') {
    if (FLYING_SPECIES_SET.has(spKey)) w *= 2.7;
    else if (el === 'dragon' || el === 'psychic') w *= 1.65;
  } else if (weather === 'cloudy') {
    if (el === 'ghost' || el === 'psychic' || el === 'fairy') w *= 1.65;
  } else if (weather === 'clear' && (dayPhase === 'day' || dayPhase === 'dawn')) {
    if (el === 'fire' || el === 'grass') w *= 1.85;
    else if (el === 'normal') w *= 1.25;
  }

  // Day-night phase affinity weighting
  if (dayPhase === 'night') {
    if (el === 'ghost' || NOCTURNAL_SPECIES_SET.has(spKey)) w *= 3.1;
    else if (el === 'psychic' || el === 'fairy') w *= 1.8;
    else if (el === 'grass' && !NOCTURNAL_SPECIES_SET.has(spKey)) w *= 0.65;
  } else if (dayPhase === 'dusk') {
    if (el === 'ghost' || el === 'fire' || el === 'dragon' || NOCTURNAL_SPECIES_SET.has(spKey)) w *= 1.85;
  } else if (dayPhase === 'dawn') {
    if (el === 'grass' || el === 'fairy' || FLYING_SPECIES_SET.has(spKey)) w *= 1.7;
  } else {
    // Daytime
    if (el === 'ghost') w *= 0.45;
  }

  return Math.max(0.1, w);
}

export interface EcologicalCandidateEntry {
  species: SpeciesId;
  weight: number;
  tier: WildEcologyStageId;
}

/**
 * Builds the weighted ecological candidate pool for a given `(physicalBiome, weather, dayPhase, stage, inWater)` tuple.
 */
export function buildEcologicalSpawnPool3D(params: {
  physicalBiome: RoguePhysicalBiomeId;
  weather: WeatherKind;
  dayPhase: DayNightPhase;
  stage: WildEcologyStageId;
  inWater: boolean;
  fallbackWildPool?: SpeciesId[];
  rng?: () => number;
}): EcologicalCandidateEntry[] {
  const { physicalBiome, weather, dayPhase, stage, inWater, fallbackWildPool, rng = Math.random } = params;
  const effectiveBiome: RoguePhysicalBiomeId =
    inWater && !WATER_BIOMES.has(physicalBiome) ? 'inland_lake' : physicalBiome;
  const habitat = PHYSICAL_BIOME_HABITATS[effectiveBiome] ?? PHYSICAL_BIOME_HABITATS.temperate_forest;
  const wFeat = WEATHER_FEATURED_SPECIES[weather] ?? WEATHER_FEATURED_SPECIES.clear;
  const sFeat = SOLAR_FEATURED_SPECIES[dayPhase] ?? SOLAR_FEATURED_SPECIES.day;

  const weightBySpecies = new Map<SpeciesId, { weight: number; tier: WildEcologyStageId }>();
  const addList = (list: string[], tier: WildEcologyStageId, baseWeight: number) => {
    for (const rawId of list) {
      if (!isCatalogSpecies(rawId)) continue;
      // Enforce strict minimum ecology stage by rarity / Paradox / Pseudo-Legendary / SSR classification!
      const effectiveTier = Math.max(tier, classifySpeciesMinEcologyTier3D(rawId)) as WildEcologyStageId;
      if (effectiveTier > stage) continue;
      const tierMul =
        effectiveTier === stage
          ? 1.45
          : effectiveTier === stage - 1
            ? 1.05
            : effectiveTier === 4
              ? 0.35
              : 0.72;
      const rarityCap = effectiveTier === 4 ? 0.16 : effectiveTier === 3 ? 0.68 : 1.0;
      const envMul = computeEnvironmentalWeight(rawId, weather, dayPhase, inWater);
      const contrib = baseWeight * tierMul * rarityCap * envMul;
      const prev = weightBySpecies.get(rawId);
      if (prev) {
        prev.weight += contrib;
        prev.tier = Math.min(prev.tier, effectiveTier) as WildEcologyStageId;
      } else {
        weightBySpecies.set(rawId, { weight: contrib, tier: effectiveTier });
      }
    }
  };

  // 1. Primary physical terrain habitat (strongest driver!)
  addList(habitat.tier1, 1, 10.0);
  addList(habitat.tier2, 2, 9.5);
  addList(habitat.tier3, 3, 8.5);
  addList(habitat.tier4, 4, 3.2);

  // 2. Active weather surge species (rain, storm, snow, hail, wind, sun)
  const weatherBase = weather === 'clear' ? 3.5 : 7.8;
  addList(wFeat.tier1, 1, weatherBase);
  addList(wFeat.tier2, 2, weatherBase * 0.95);
  addList(wFeat.tier3, 3, weatherBase * 0.85);
  addList(wFeat.tier4, 4, weatherBase * 0.32);

  // 3. Day-night phase ecology (nocturnal ghosts/psychics at night, birds/fairies at dawn, etc.)
  const solarBase = dayPhase === 'night' ? 8.2 : dayPhase === 'dusk' || dayPhase === 'dawn' ? 5.6 : 3.2;
  addList(sFeat.tier1, 1, solarBase);
  addList(sFeat.tier2, 2, solarBase * 0.95);
  addList(sFeat.tier3, 3, solarBase * 0.8);
  addList(sFeat.tier4, 4, solarBase * 0.28);

  // 3B. Open-sky aerial flocks & soaring Pokémon (ensures the 3D sky feels alive across biomes!)
  if (!inWater) {
    const aerialPool = AERIAL_SKY_FLOCK_POOL[dayPhase] ?? AERIAL_SKY_FLOCK_POOL.day;
    const skyBase = weather === 'windy' ? 5.4 : weather === 'clear' ? 3.9 : 2.8;
    addList(aerialPool.tier1, 1, skyBase);
    addList(aerialPool.tier2, 2, skyBase * 0.9);
    addList(aerialPool.tier3, 3, skyBase * 0.72);
  }

  // 4. Randomly sample up to 8 stage-appropriate regional National Dex species (STRICTLY excluding SSR/UBs & locked higher tiers!)
  if (fallbackWildPool && fallbackWildPool.length > 0 && !inWater) {
    const eligibleFallback = fallbackWildPool.filter((sp) => {
      if (!isCatalogSpecies(sp)) return false;
      const spTier = classifySpeciesMinEcologyTier3D(sp);
      return spTier < 4 && spTier <= stage;
    });
    const sampleCount = Math.min(8, eligibleFallback.length);
    for (let s = 0; s < sampleCount; s++) {
      const sp = eligibleFallback[Math.floor(rng() * eligibleFallback.length)];
      if (!weightBySpecies.has(sp)) {
        const spTier = classifySpeciesMinEcologyTier3D(sp);
        const envMul = computeEnvironmentalWeight(sp, weather, dayPhase, inWater);
        weightBySpecies.set(sp, { weight: 1.45 * envMul, tier: spTier });
      }
    }
  }

  return Array.from(weightBySpecies.entries()).map(([species, v]) => ({
    species,
    weight: v.weight,
    tier: v.tier,
  }));
}

function pickWeightedCandidate(pool: EcologicalCandidateEntry[], rng: () => number): EcologicalCandidateEntry {
  const total = pool.reduce((acc, c) => acc + c.weight, 0);
  if (total <= 0) return pool[0];
  let r = rng() * total;
  for (const c of pool) {
    r -= c.weight;
    if (r <= 0) return c;
  }
  return pool[pool.length - 1];
}

function rollEvolutionStageForEcology(
  stageMeta: WildEcologyStageMeta,
  speciesTier: WildEcologyStageId,
  isLeader: boolean,
  rng: () => number,
): 'baby' | 'teen' | 'adult' {
  if (isLeader) {
    if (stageMeta.stage >= 3 || speciesTier >= 3) return rng() < 0.62 ? 'adult' : 'teen';
    if (stageMeta.stage >= 2) return rng() < 0.78 ? 'teen' : 'adult';
    return 'teen';
  }
  const r = rng();
  const adultBoost = speciesTier >= 3 ? 0.14 : 0;
  const adultCut = Math.min(0.75, stageMeta.adultWeight + adultBoost);
  if (r < adultCut) return 'adult';
  if (r < adultCut + stageMeta.teenWeight) return 'teen';
  return 'baby';
}

function rollQualityForEcology(
  stageMeta: WildEcologyStageMeta,
  isLeader: boolean,
  rng: () => number,
): MonsterQuality {
  if (isLeader) {
    if (stageMeta.stage === 1) return 'uncommon';
    if (stageMeta.stage === 2) return rng() < 0.25 ? 'elite' : 'uncommon';
    if (stageMeta.stage === 3) {
      const rL = rng();
      return rL < 0.10 ? 'epic' : rL < 0.70 ? 'elite' : 'uncommon';
    }
    const rL4 = rng();
    return rL4 < 0.22 ? 'epic' : rL4 < 0.90 ? 'elite' : 'uncommon';
  }
  const r = rng();
  const epicC = stageMeta.stage === 4 ? 0.018 : stageMeta.stage === 3 ? 0.010 : stageMeta.stage === 2 ? 0.003 : 0;
  const eliteC = stageMeta.stage === 4 ? 0.065 : stageMeta.stage === 3 ? 0.045 : stageMeta.stage === 2 ? 0.025 : 0;
  const uncommonC = stageMeta.stage === 1 ? 0.08 : stageMeta.stage === 2 ? 0.12 : stageMeta.stage === 3 ? 0.14 : 0.15;
  if (r < epicC) return 'epic';
  if (r < epicC + eliteC) return 'elite';
  if (r < epicC + eliteC + uncommonC) return 'uncommon';
  return 'normal';
}

export interface PlannedWildSpawn3D {
  species: SpeciesId;
  forcedStage: 'baby' | 'teen' | 'adult';
  forcedQuality: MonsterQuality;
  isAquatic: boolean;
  /** True when this Pokémon naturally flies/levitates in the 3D sky */
  isAerial: boolean;
  /** Social ecology formation that produced this spawn */
  socialGroupKind: 'herd' | 'symbiotic' | 'solitary' | 'roamer';
  /** Local horizontal offset (meters) around the batch anchor */
  offsetX: number;
  offsetZ: number;
  isPackLeader: boolean;
}

/**
 * Plans a coherent ecological wild Pokémon spawn batch honoring each species' true social instinct:
 * - Gregarious herds/flocks/schools (Tauros, Mareep, Pidgey, Wingull, Magikarp) gather in tight packs
 * - Symbiotic companions (Tauros+Miltank, Plusle+Minun, Nidoran♂+♀, Oddish+Bellsprout) co-occur together
 * - Solitary apex species (Scyther, Absol, Kangaskhan, Legendaries) roam solo instead of crowding
 * - Aerial species spawn with `isAerial: true` to soar & fight dynamically in 3D airspace!
 */
export function planEcologicalSpawnBatch3D(params: {
  physicalBiome: RoguePhysicalBiomeId;
  weather: WeatherKind;
  dayPhase: DayNightPhase;
  elapsedSec: number;
  runLevel: number;
  inWater: boolean;
  count: number;
  isSurge: boolean;
  fallbackWildPool?: SpeciesId[];
  rng?: () => number;
}): { stageMeta: WildEcologyStageMeta; spawns: PlannedWildSpawn3D[] } {
  const {
    physicalBiome,
    weather,
    dayPhase,
    elapsedSec,
    runLevel,
    inWater,
    count,
    isSurge,
    fallbackWildPool,
    rng = Math.random,
  } = params;

  const stageMeta = resolveWildEcologyStage3D(elapsedSec, runLevel);
  const pool = buildEcologicalSpawnPool3D({
    physicalBiome,
    weather,
    dayPhase,
    stage: stageMeta.stage,
    inWater,
    fallbackWildPool,
    rng,
  });

  if (pool.length === 0) {
    return { stageMeta, spawns: [] };
  }

  const spawns: PlannedWildSpawn3D[] = [];
  const safeCount = Math.max(1, Math.min(8, Math.round(count)));

  const leadFirst = pickWeightedCandidate(pool, rng);
  const leadSocial = classifySpeciesSocialEcology3D(leadFirst.species);
  const effectivePackChance =
    leadSocial === 'herd'
      ? Math.max(0.84, stageMeta.packChance)
      : leadSocial === 'symbiotic'
        ? Math.max(0.76, stageMeta.packChance)
        : leadSocial === 'solitary'
          ? 0.0
          : stageMeta.packChance;

  const usePack = isSurge || (safeCount >= 2 && rng() < effectivePackChance);
  if (usePack) {
    const packCount = isSurge && safeCount >= 4 ? 2 : 1;
    const perPack = Math.ceil(safeCount / packCount);
    for (let p = 0; p < packCount; p++) {
      const lead = p === 0 ? leadFirst : pickWeightedCandidate(pool, rng);
      const social = classifySpeciesSocialEcology3D(lead.species);
      const symPartners = getSymbioticPartners3D(lead.species, stageMeta.stage).filter((pid) => {
        // Keep water batches aquatic-compatible
        if (!inWater) return true;
        return SPECIES_CATALOG[pid]?.element === 'water' || isAerialSpecies3D(pid, 'baby');
      });
      // Decide whether this group is a pure herd/pack OR an ecological symbiotic mixed community!
      const formSymbiotic =
        symPartners.length > 0 &&
        (social === 'symbiotic' ? rng() < 0.72 : rng() > 0.68);
      const hasAlpha = rng() < stageMeta.alphaLeaderChance;
      const rawMembers = Math.min(perPack, safeCount - spawns.length);
      // Solitary apex predators never clone into huge 4-member packs (cap at 1, or 2 during surges)
      const members = social === 'solitary' ? Math.min(rawMembers, isSurge ? 2 : 1) : rawMembers;
      const groupKind: PlannedWildSpawn3D['socialGroupKind'] =
        social === 'solitary' ? 'solitary' : formSymbiotic ? 'symbiotic' : 'herd';

      for (let m = 0; m < members; m++) {
        const isLeader = m === 0 && hasAlpha;
        const memberSpecies =
          formSymbiotic && m > 0 && m % 2 === 1
            ? symPartners[(m - 1) % symPartners.length]
            : lead.species;
        const memberTier =
          memberSpecies === lead.species
            ? lead.tier
            : classifySpeciesMinEcologyTier3D(memberSpecies);
        const forcedStage = rollEvolutionStageForEcology(stageMeta, memberTier, isLeader, rng);
        const spreadAng = (m / Math.max(1, members)) * Math.PI * 2 + rng() * 0.7;
        const spreadR = m === 0 ? 0 : (social === 'herd' ? 1.85 : 2.2) + rng() * 1.7;
        const isAerial = isAerialSpecies3D(memberSpecies, forcedStage);
        spawns.push({
          species: memberSpecies,
          forcedStage,
          forcedQuality: rollQualityForEcology(stageMeta, isLeader, rng),
          isAquatic: inWater && !isAerial,
          isAerial,
          socialGroupKind: groupKind,
          offsetX: Math.cos(spreadAng) * spreadR + (packCount > 1 ? (p === 0 ? -3.0 : 3.0) : 0),
          offsetZ: Math.sin(spreadAng) * spreadR + (packCount > 1 ? (p === 0 ? -2.2 : 2.2) : 0),
          isPackLeader: isLeader,
        });
      }
    }
  } else {
    // Solitary apex / scattered habitat roamers
    for (let i = 0; i < safeCount; i++) {
      const picked = i === 0 ? leadFirst : pickWeightedCandidate(pool, rng);
      const social = classifySpeciesSocialEcology3D(picked.species);
      const forcedStage = rollEvolutionStageForEcology(stageMeta, picked.tier, false, rng);
      const ang = (i / Math.max(1, safeCount)) * Math.PI * 2 + rng() * 1.1;
      const rad = i === 0 ? 0 : 3.2 + rng() * 3.0;
      const isAerial = isAerialSpecies3D(picked.species, forcedStage);
      spawns.push({
        species: picked.species,
        forcedStage,
        forcedQuality: rollQualityForEcology(stageMeta, false, rng),
        isAquatic: inWater && !isAerial,
        isAerial,
        socialGroupKind: social === 'solitary' ? 'solitary' : 'roamer',
        offsetX: Math.cos(ang) * rad,
        offsetZ: Math.sin(ang) * rad,
        isPackLeader: false,
      });
    }
  }

  return { stageMeta, spawns };
}
