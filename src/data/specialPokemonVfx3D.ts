import type { MonsterQuality } from '../components/arena3d/arenaTypesAndProps';
import type { PetSkinId, PokemonElement, SpeciesId } from '../types/pet';
import { SPECIES_CATALOG } from './catalog';
import type { EnemyParticleKey } from './enemyCombatProfiles3D';
import { getSkinDef } from './metaProgression';

export type SpecialPokemonVfxKind =
  | 'shiny'
  | 'ultra_beast'
  | 'paradox_past'
  | 'paradox_future'
  | 'legendary'
  | 'regional_skin'
  | 'boss'
  | 'epic'
  | 'elite';

export interface SpecialPokemonVfxProfile3D {
  kind: SpecialPokemonVfxKind;
  /** Primary continuous ambient particle texture key in vfxAtlas */
  primaryParticle: EnemyParticleKey;
  /** Optional secondary accent particle key interleaved with primary */
  secondaryParticle?: EnemyParticleKey;
  /** Seconds between ambient particle emissions */
  intervalSec: number;
  /** Particles spawned per emission tick */
  count: number;
  /** Horizontal scatter velocity */
  spreadSpeed: number;
  /** Particle sprite size */
  size: number;
  /** Upward lift velocity */
  liftSpeed: number;
  /** Gravity pull (smaller = floatier/ethereal) */
  gravity: number;
  /** Primary glow / ring accent color hex */
  accentHex: number;
  /** Whether spawning in the wild triggers a dramatic entry shockwave/column */
  entryBurst: boolean;
  /** Optional aura column burst for Mythical/UB/Boss entrances */
  entryColumn: boolean;
}

const ULTRA_BEAST_SET = new Set<string>([
  'nihilego', 'buzzwole', 'pheromosa', 'xurkitree', 'celesteela', 'kartana',
  'guzzlord', 'poipole', 'naganadel', 'stakataka', 'blacephalon',
]);

const FUTURE_PARADOX_SET = new Set<string>([
  'irontreads', 'ironbundle', 'ironhands', 'ironjugulis', 'ironmoth', 'ironthorns',
  'ironvaliant', 'ironleaves', 'ironboulder', 'ironcrown', 'miraidon',
]);

const PAST_PARADOX_SET = new Set<string>([
  'greattusk', 'screamtail', 'brutebonnet', 'fluttermane', 'slitherwing', 'sandyshocks',
  'roaringmoon', 'walkingwake', 'gougingfire', 'ragingbolt', 'koraidon',
]);

const ICE_HINT_SET = new Set<string>([
  'articuno', 'regice', 'chienpao', 'lapras', 'glaceon', 'swinub', 'spheal', 'snorunt',
  'cryogonal', 'bergmite', 'snom', 'cetoddle', 'frigibax', 'kyurem', 'calyrex',
]);

export function elementToParticleKey3D(species: SpeciesId, element: PokemonElement): EnemyParticleKey {
  const spKey = String(species);
  const trait = SPECIES_CATALOG[species]?.trait ?? '';
  if (ICE_HINT_SET.has(spKey) || trait.includes('冰')) return 'iceShard';
  switch (element) {
    case 'fire':
      return 'emberPuff';
    case 'water':
      return 'waterDrop';
    case 'electric':
      return 'electricSpark';
    case 'grass':
      return 'leafPetal';
    case 'ghost':
      return 'shadowWisp';
    case 'psychic':
    case 'fairy':
      return 'heartSpark';
    case 'dragon':
    default:
      return 'starGlint';
  }
}

function skinToParticles(skinId: PetSkinId): { primary: EnemyParticleKey; secondary: EnemyParticleKey; hex: number } {
  const def = getSkinDef(skinId);
  const key = `${skinId} ${def.name}`.toLowerCase();
  const hex = def.tintHex3D && def.tintHex3D !== 0xffffff ? def.tintHex3D : 0xffd43b;
  if (/sakura|blossom|peach|rose|pink|樱|桃|花|恋|粉/.test(key)) {
    return { primary: 'heartSpark', secondary: 'leafPetal', hex };
  }
  if (/frost|ice|snow|glacier|aqua|ocean|sea|azure|porcelain|冰|雪|霜|海|蓝|沧|瓷/.test(key)) {
    return { primary: 'iceShard', secondary: 'waterDrop', hex };
  }
  if (/flame|crimson|fire|lava|magma|vermilion|ember|solar|red|焰|赤|朱|火|熔|阳/.test(key)) {
    return { primary: 'emberPuff', secondary: 'starGlint', hex };
  }
  if (/volt|thunder|neon|gold|cyber|雷|电|霓|金|光/.test(key)) {
    return { primary: 'electricSpark', secondary: 'starGlint', hex };
  }
  if (/shadow|void|night|obsidian|dark|ink|影|夜|幽|墨|暗/.test(key)) {
    return { primary: 'shadowWisp', secondary: 'starGlint', hex };
  }
  if (/jade|emerald|bamboo|forest|green|翠|竹|森|玉|青/.test(key)) {
    return { primary: 'leafPetal', secondary: 'starGlint', hex };
  }
  return { primary: 'starGlint', secondary: 'heartSpark', hex };
}

/**
 * Resolves the tailored 3D pixel-particle aura profile for any special Pokémon
 * (Shiny, Ultra Beast, Past/Future Paradox, SSR Legendary/Mythical, Regional/Mythic Skin,
 * Boss, Epic, or Elite). Returns `null` for regular ordinary wild Pokémon so the scene stays clean!
 */
export function resolveSpecialPokemonVfx3D(params: {
  species: SpeciesId;
  isShiny?: boolean;
  skinId?: PetSkinId;
  quality?: MonsterQuality;
  isBoss?: boolean;
  bossPhase2?: boolean;
  isMega?: boolean;
}): SpecialPokemonVfxProfile3D | null {
  const {
    species,
    isShiny = false,
    skinId,
    quality = 'normal',
    isBoss = false,
    bossPhase2 = false,
    isMega = false,
  } = params;

  const spKey = String(species);
  const meta = SPECIES_CATALOG[species];
  const element: PokemonElement = meta?.element ?? 'normal';
  const elPart = elementToParticleKey3D(species, element);
  const trait = meta?.trait ?? '';
  const hasCustomSkin = Boolean(skinId && skinId !== 'classic' && skinId !== 'shiny');
  const effectiveShiny = isShiny || skinId === 'shiny';

  // 1. Shiny (iconic golden starlight + sparkling electricity)
  if (effectiveShiny) {
    return {
      kind: 'shiny',
      primaryParticle: 'starGlint',
      secondaryParticle: 'electricSpark',
      intervalSec: isBoss ? 0.24 : 0.34,
      count: isBoss ? 3 : 2,
      spreadSpeed: 2.4,
      size: 0.72,
      liftSpeed: 3.1,
      gravity: 2.8,
      accentHex: 0xffd43b,
      entryBurst: true,
      entryColumn: isBoss || meta?.rarity === 'SSR',
    };
  }

  // 2. Ultra Beasts (interdimensional violet shadow wisps + crackling plasma arcs)
  if (ULTRA_BEAST_SET.has(spKey)) {
    return {
      kind: 'ultra_beast',
      primaryParticle: 'shadowWisp',
      secondaryParticle: 'electricSpark',
      intervalSec: 0.32,
      count: 2,
      spreadSpeed: 2.7,
      size: 0.76,
      liftSpeed: 3.0,
      gravity: 2.2,
      accentHex: 0xae3ec9,
      entryBurst: true,
      entryColumn: true,
    };
  }

  // 3. Paradox Pokémon (Future cyber electric/ice vs Past primal ember/star)
  if (FUTURE_PARADOX_SET.has(spKey)) {
    return {
      kind: 'paradox_future',
      primaryParticle: 'electricSpark',
      secondaryParticle: 'iceShard',
      intervalSec: 0.36,
      count: 2,
      spreadSpeed: 2.6,
      size: 0.7,
      liftSpeed: 2.8,
      gravity: 2.4,
      accentHex: 0x4dabf7,
      entryBurst: true,
      entryColumn: false,
    };
  }
  if (PAST_PARADOX_SET.has(spKey) || trait.includes('悖谬')) {
    return {
      kind: 'paradox_past',
      primaryParticle: 'emberPuff',
      secondaryParticle: 'starGlint',
      intervalSec: 0.36,
      count: 2,
      spreadSpeed: 2.5,
      size: 0.74,
      liftSpeed: 3.1,
      gravity: 2.6,
      accentHex: 0xff6b35,
      entryBurst: true,
      entryColumn: false,
    };
  }

  // 4. SSR Legendaries & Mythicals (divine starlight paired with elemental signature!)
  if (meta?.rarity === 'SSR') {
    return {
      kind: 'legendary',
      primaryParticle: 'starGlint',
      secondaryParticle: elPart === 'starGlint' ? 'heartSpark' : elPart,
      intervalSec: isBoss ? 0.25 : 0.36,
      count: 2,
      spreadSpeed: 2.5,
      size: 0.74,
      liftSpeed: 3.2,
      gravity: 2.2,
      accentHex: 0xffe066,
      entryBurst: true,
      entryColumn: true,
    };
  }

  // 5. Regional / Mythic Skin (themed petals, frost, embers, sparks, wisps!)
  if (hasCustomSkin && skinId) {
    const sk = skinToParticles(skinId);
    return {
      kind: 'regional_skin',
      primaryParticle: sk.primary,
      secondaryParticle: sk.secondary,
      intervalSec: 0.42,
      count: 2,
      spreadSpeed: 2.2,
      size: 0.68,
      liftSpeed: 2.7,
      gravity: 2.6,
      accentHex: sk.hex,
      entryBurst: true,
      entryColumn: false,
    };
  }

  // 6. Guardian Bosses & Mega-Evolved Forms (elemental aura, intensifies in Phase 2!)
  if (isBoss || isMega) {
    return {
      kind: 'boss',
      primaryParticle: elPart,
      secondaryParticle: 'starGlint',
      intervalSec: bossPhase2 ? 0.22 : 0.36,
      count: bossPhase2 ? 3 : 2,
      spreadSpeed: bossPhase2 ? 3.4 : 2.6,
      size: bossPhase2 ? 0.82 : 0.72,
      liftSpeed: bossPhase2 ? 3.8 : 3.0,
      gravity: 3.2,
      accentHex: bossPhase2 ? 0xff5924 : 0xf59f00,
      entryBurst: true,
      entryColumn: true,
    };
  }

  // 7. Epic Wild Pokémon (strong elemental + starlight aura)
  if (quality === 'epic') {
    return {
      kind: 'epic',
      primaryParticle: elPart,
      secondaryParticle: 'starGlint',
      intervalSec: 0.44,
      count: 2,
      spreadSpeed: 2.2,
      size: 0.68,
      liftSpeed: 2.8,
      gravity: 3.0,
      accentHex: 0xffd43b,
      entryBurst: true,
      entryColumn: false,
    };
  }

  // 8. Elite Wild Pokémon (subtle crisp elemental sparks)
  if (quality === 'elite') {
    return {
      kind: 'elite',
      primaryParticle: elPart,
      intervalSec: 0.72,
      count: 1,
      spreadSpeed: 1.8,
      size: 0.6,
      liftSpeed: 2.4,
      gravity: 3.2,
      accentHex: 0x748ffc,
      entryBurst: false,
      entryColumn: false,
    };
  }

  return null;
}
